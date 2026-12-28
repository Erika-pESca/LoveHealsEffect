import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { notifyBookingInWhatsAppChat } from "@/lib/chat-repository";
import {
  createInvitationToken,
  SESSION_COOKIE_NAME,
  verifyRoleSessionFromCookies,
  verifySessionToken,
} from "@/lib/auth";
import {
  sendCaregiverInvitationEmail,
  sendHealingCircleCompanionEmail,
  sendHealingCircleConfirmationEmail,
} from "@/lib/email";
import { comparePassword, hashPassword } from "@/lib/auth";
import { validatePassword } from "@/lib/validation";
import { deleteLocalDocument } from "@/lib/local-documents";
import { deleteFromR2 } from "@/lib/almacenamiento-nube";
import {
  aiBriefing,
  aiConsultSummary,
  aiRecommend,
  aiStructureEntry,
} from "@/lib/pono-ai";
import { esRecursoVigenteParaUsuario } from "@/lib/eventos-vigencia";
import { validateHealerSlotAvailability } from "@/lib/validar-disponibilidad-sanador";
import {
  consolidarDiasCerradosHidratacion,
  vasosALitrosNumero,
} from "@/lib/hidratacion-diaria";
import {
  resolveSessionParticipantIds,
  syncMedicalApptToGoogle,
  syncRoutineItemToGoogle,
  syncSessionToGoogleParticipants,
} from "@/lib/google-calendar";
import {
  buildFichaPacienteTraducciones,
  buildSesionSanadorTraducciones,
  buildTicketTraducciones,
  enrichAppointmentBilingue,
  enrichBitacoraEntryBilingue,
  enrichContactBilingue,
  enrichDocumentBilingue,
  enrichMedicationBilingue,
  resolveHintLocale,
} from "@/lib/registros-bilingues";

/** Recursos premium de muestra (se usan solo mientras Omar y Kelsie no publiquen los reales). */
const PAID_RESOURCES = [
  {
    id: 401,
    tipo_registro: "contenido",
    tipo_contenido: "academia_lhe",
    titulo_es: "Academia LHE · Lección 1: Reconectando con la Sabiduría de tu Cuerpo",
    titulo_en: "LHE Academy · Lesson 1: Reconnecting with Your Body's Wisdom",
    descripcion_es:
      "Primera lección del curso anual Love Heals Effect. Práctica semanal paso a paso de sanación individual (Individual Healing).",
    descripcion_en:
      "First lesson of the Love Heals Effect annual course. Step-by-step weekly individual healing practice.",
    media_url: "https://open.spotify.com",
    imagen_url: "/img/academy-lesson.jpg",
    duracion: "20 min",
    instructor: "Kelsie Reynolds",
    nivel: "Sanación Individual",
    categoria_doc: "academy_paid",
    publico_objetivo: "paciente",
    es_gratuito: false,
    costo_usd: 10,
  },
  {
    id: 402,
    tipo_registro: "contenido",
    tipo_contenido: "meditacion_audio",
    titulo_es: "Visualización Cuántica de Regeneración y Células Madre",
    titulo_en: "Quantum Stem Cell & Cellular Regeneration Visualization",
    descripcion_es:
      "Meditación guiada profunda de 25 minutos con frecuencias binaurales 528 Hz para apoyar tu sistema inmune durante el tratamiento activo.",
    descripcion_en:
      "Deep 25-minute guided meditation with 528 Hz binaural frequencies to support your immune system during active treatment.",
    media_url: "https://open.spotify.com",
    imagen_url: "/img/meditation-calm.jpg",
    duracion: "25 min",
    instructor: "Omar Melero",
    nivel: "Sanación Profunda",
    categoria_doc: "academy_paid",
    publico_objetivo: "paciente",
    es_gratuito: false,
    costo_usd: 10,
  },
  {
    id: 403,
    tipo_registro: "contenido",
    tipo_contenido: "video_bam",
    titulo_es: "Serie BAM Avanzada: 4 Semanas de Movimiento Consciente",
    titulo_en: "Advanced BAM Series: 4 Weeks of Mindful Movement",
    descripcion_es:
      "Secuencias progresivas diseñadas por Kelsie para recuperar rango articular, drenaje linfático y flexibilidad con amor y respeto a tus tiempos.",
    descripcion_en:
      "Progressive mindful movement sequences to regain range of motion, lymphatic flow, and flexibility.",
    media_url: "https://www.youtube.com",
    imagen_url: "/img/bam-movement.jpg",
    duracion: "30 min",
    instructor: "Kelsie Reynolds",
    nivel: "Restaurativo Pro",
    categoria_doc: "academy_paid",
    publico_objetivo: "paciente",
    es_gratuito: false,
    costo_usd: 10,
  },
  {
    id: 404,
    tipo_registro: "workshop",
    tipo_contenido: "workshop",
    titulo_es: "Peers Healing Live Webinar · Práctica entre Pares",
    titulo_en: "Peers Healing Live Webinar · Peer Practice",
    descripcion_es:
      "Encuentro mensual en vivo para pacientes de la membresía: práctica compartida de respiración, coaching grupal y preguntas con Omar y Kelsie.",
    descripcion_en:
      "Monthly live gathering for members: shared breathwork, peer coaching, and Q&A with Omar and Kelsie.",
    media_url: "https://zoom.us",
    imagen_url: "/img/love-circle.jpg",
    duracion: "45 min",
    instructor: "Omar Melero & Kelsie Reynolds",
    nivel: "Práctica en Pares",
    categoria_doc: "academy_paid",
    fecha_evento: "2026-12-05T18:00:00Z",
    publico_objetivo: "paciente",
    es_gratuito: false,
    costo_usd: 10,
  },
];

/* ------------------------------------------------------------------ */
/*  Datos clínicos y holísticos de ejemplo (Mi Camino / tab=salud)     */
/* ------------------------------------------------------------------ */

const SAMPLE_HISTORIA =
  "Diagnosticada en septiembre de 2026 con Carcinoma Ductal Infiltrante (CDI) en mama izquierda, Estadio IIA (ER+, PR+, HER2-). Actualmente en ciclo de tratamiento integrativo combinando quimioterapia adyuvante con prácticas de movimiento suave BAM, meditación diaria y coaching holístico en Love Heals Effect junto a mi familia.";

const SAMPLE_ALERGIAS =
  "Alergia confirmada a Penicilina (urticaria y dificultad respiratoria leve). Sensibilidad leve al contraste yodado en tomografías. Sin alergias alimentarias conocidas.";

const SAMPLE_NUTRICION =
  "Protocolo antiinflamatorio rico en vegetales crucíferos, cúrcuma, caldos nutritivos y té de jengibre para evitar náuseas. Meta diaria de hidratación: 2.5 litros de agua estructurada. Sin ultraprocesados ni azúcares refinados.";

const SAMPLE_MEDICAMENTOS = [
  {
    id: 1,
    nombre: "Tamoxifeno",
    dosis: "20 mg",
    horario: "1 tableta cada mañana con el desayuno",
    indicaciones: "Terapia hormonal, tomar con abundante agua",
  },
  {
    id: 2,
    nombre: "Ondansetrón",
    dosis: "8 mg",
    horario: "Cada 12 horas (según pauta médica)",
    indicaciones: "Prevención de náuseas post-quimioterapia",
  },
  {
    id: 3,
    nombre: "Dexametasona",
    dosis: "4 mg",
    horario: "Mañanas días 1 a 3 del ciclo",
    indicaciones: "Antiinflamatorio y soporte médico",
  },
];

const SAMPLE_SUPLEMENTOS = [
  {
    nombre: "Vitamina D3 + K2",
    dosis: "5000 UI",
    horario: "Al mediodía con almuerzo graso saludable",
  },
  {
    nombre: "Omega 3 EPA/DHA de alta pureza",
    dosis: "2000 mg",
    horario: "Noches con la cena",
  },
  {
    nombre: "Magnesio Glicinato",
    dosis: "400 mg",
    horario: "30 minutos antes de dormir para descanso profundo",
  },
  {
    nombre: "Melatonina Liposomal",
    dosis: "5 mg",
    horario: "Noches, soporte celular y sueño reparador",
  },
];

const SAMPLE_CONTACTOS = [
  {
    nombre: "Dra. Sarah Jenkins",
    rol: "Oncóloga Médica",
    telefono: "(808) 691-1000",
    email: "sjenkins@queensmedical.org",
  },
  {
    nombre: "Dr. Michael Chen",
    rol: "Cirujano Oncológico",
    telefono: "(808) 983-6000",
    email: "mchen@kapiolani.org",
  },
  {
    nombre: "Dra. Maya Lin",
    rol: "Medicina Integrativa y Acupuntura",
    telefono: "(808) 523-8888",
    email: "mlin@honoluluholistic.org",
  },
  {
    nombre: "Kelsie Reynolds",
    rol: "Holistic Breast Cancer Coach & BAM",
    telefono: "(808) 728-1920",
    email: "kelsie@lovehealscoaching.com",
  },
];

const SAMPLE_DOCUMENTOS = [
  {
    titulo: "Informe de Patología e Inmunohistoquímica",
    tipo: "Biopsia / Patología",
    fecha: "2026-09-18",
    notas:
      "Receptores de estrógeno 95%, progesterona 80%, Ki-67 15%. Estadio IIA.",
    archivo_url: "#",
  },
  {
    titulo: "Analítica de Sangre Completa y Perfil Hepático",
    tipo: "Laboratorio Clínico",
    fecha: "2026-11-12",
    notas:
      "Hemograma dentro de parámetros normales pre-infusión. Neutrófilos estables.",
    archivo_url: "#",
  },
  {
    titulo: "Receta Médica y Pauta de Soporte Quimioterápico",
    tipo: "Receta Médica",
    fecha: "2026-11-15",
    notas: "Firmada por Dra. Sarah Jenkins (Oncología Queen's Honolulu)",
    archivo_url: "#",
  },
  {
    titulo: "Plan de Cuidados Holísticos y Guía Nutricional LHE",
    tipo: "Guía Integrativa",
    fecha: "2026-11-01",
    notas: "Plan personalizado coordinado con Kelsie Reynolds y Omar",
    archivo_url: "#",
  },
];

const SAMPLE_BITACORA = [
  {
    id: 1,
    fecha: "2026-11-22",
    tipo: "cita",
    titulo: "Consulta de seguimiento con Oncología Médica",
    detalle:
      "Revisión de analítica sanguínea previa al ciclo. Neutrófilos y plaquetas en niveles estables para continuar tratamiento. Tolerancia favorable; se autorizan caminatas suaves y movimiento BAM.",
    medico: "Dra. Sarah Jenkins",
    lugar: "Queen's Medical Center, Honolulu",
    etiquetas: ["oncología", "laboratorio", "seguimiento"],
    origen: "manual",
    creado_en: "2026-11-22T10:30:00Z",
  },
  {
    id: 2,
    fecha: "2026-11-21",
    tipo: "sintoma",
    titulo: "Cansancio leve por la tarde y náusea matutina suave",
    detalle:
      "Disminuyó tras infusión tibia de jengibre, hidratación con electrolitos y 10 minutos de respiración 4-7-8. Buen apetito al mediodía y descanso reparador por la noche.",
    medico: "",
    lugar: "Casa",
    etiquetas: ["fatiga", "náuseas", "autocuidado"],
    origen: "manual",
    creado_en: "2026-11-21T14:15:00Z",
  },
  {
    id: 3,
    fecha: "2026-11-19",
    tipo: "procedimiento",
    titulo: "Ecografía mamaria de control y hemograma completo",
    detalle:
      "Respuesta tumoral favorable con reducción milimétrica observada en mama izquierda. Ganglios axilares sin variaciones adversas y valores hepáticos dentro de rango normal.",
    medico: "Dr. Michael Chen",
    lugar: "Kapi'olani Medical Center",
    etiquetas: ["ecografía", "hemograma", "control"],
    origen: "manual",
    creado_en: "2026-11-19T11:00:00Z",
  },
  {
    id: 4,
    fecha: "2026-11-17",
    tipo: "sanador",
    titulo: "Sesión 1 a 1 de movimiento BAM y cuencos con Kelsie",
    detalle:
      "Liberación miofascial suave de hombro y plexo solar, respiración consciente y baño de sonido con cuencos tibetanos. Sensación de calma profunda y mejor movilidad del brazo.",
    medico: "Kelsie Reynolds",
    lugar: "Love Heals Zoom (Honolulu)",
    etiquetas: ["BAM", "sonoterapia", "sanación"],
    origen: "manual",
    creado_en: "2026-11-17T17:00:00Z",
  },
  {
    id: 5,
    fecha: "2026-11-15",
    tipo: "medicamento",
    titulo: "Inicio de Tamoxifeno 20 mg y ajuste de Magnesio nocturno",
    detalle:
      "Toma de Tamoxifeno cada mañana con el desayuno y Magnesio Glicinato 400 mg antes de dormir para mejorar la calidad del sueño. Sin efectos adversos relevantes en los primeros días.",
    medico: "Dra. Sarah Jenkins",
    lugar: "Queen's Medical Center, Honolulu",
    etiquetas: ["tamoxifeno", "magnesio", "dosis"],
    origen: "manual",
    creado_en: "2026-11-15T09:00:00Z",
  },
  {
    id: 6,
    fecha: "2026-11-13",
    tipo: "nota",
    titulo: "Reflexión semanal y organización con mi cuidador",
    detalle:
      "Coordinamos los horarios de comidas antiinflamatorias y las dos citas de la próxima semana. Me sentí muy acompañada en el Love Circle del jueves; quiero repetir la meditación de gratitud.",
    medico: "",
    lugar: "Casa",
    etiquetas: ["gratitud", "familia", "love-circle"],
    origen: "manual",
    creado_en: "2026-11-13T19:20:00Z",
  },
  {
    id: 7,
    fecha: "2026-11-10",
    tipo: "sanador",
    titulo: "Acompañamiento emocional familiar con Omar",
    detalle:
      "Conversación abierta sobre cómo distribuir tareas en casa durante los días de mayor fatiga y herramientas prácticas de autorregulación para evitar sobrecarga.",
    medico: "Omar Melero",
    lugar: "Love Heals Zoom (Honolulu)",
    etiquetas: ["coaching", "célula-familiar", "apoyo"],
    origen: "manual",
    creado_en: "2026-11-10T16:00:00Z",
  },
  {
    id: 8,
    fecha: "2026-11-08",
    tipo: "sintoma",
    titulo: "Ligera rigidez en hombro izquierdo al despertar",
    detalle:
      "Cedió tras estiramientos suaves de 5 minutos y compresa tibia. Anotar para comentarlo en la próxima sesión de fisioterapia y BAM.",
    medico: "Dra. Maya Lin",
    lugar: "Casa",
    etiquetas: ["movilidad", "estiramientos"],
    origen: "manual",
    creado_en: "2026-11-08T08:45:00Z",
  },
];

const SAMPLE_CITAS = [
  {
    id: 100,
    titulo: "Control de laboratorio pre-ciclo",
    fecha: "2026-11-26",
    hora: "08:30 AM",
    lugar: "Queen's Medical Center · Laboratorio Central",
    medico: "Dra. Sarah Jenkins",
    notas: "Asistir en ayuno ligero con hidratación; resultados compartidos con tu oncóloga.",
  },
  {
    id: 101,
    titulo: "Consulta mensual con Dra. Jenkins (Oncología)",
    fecha: "2026-12-04",
    hora: "10:00 AM",
    lugar: "Queen's Medical Center - Consultorio 402",
    medico: "Dra. Sarah Jenkins",
    notas: "Llevar analítica reciente y tus preguntas anotadas para la consulta.",
  },
  {
    id: 102,
    titulo: "Sesión de Acupuntura y Regulación Nerviosa",
    fecha: "2026-12-08",
    hora: "03:30 PM",
    lugar: "Honolulu Holistic Center con Dra. Maya Lin",
    medico: "Dra. Maya Lin",
    notas: "Ropa cómoda de algodón e hidratación tibia después de la sesión.",
  },
];

const SAMPLE_HEALER_SESSIONS = [
  {
    id: 9001,
    sanador_usuario_id: 3,
    asistente_rol: "paciente",
    modalidad: "online",
    fecha_sesion: "2026-11-29T18:00:00-10:00",
    es_sesion_gratuita_mensual: true,
    enlace_o_lugar: "Love Circle for Patients · Respirar en paz y soltar tensión (Kelsie & Omar)",
    zoom_url: "https://zoom.us/j/lovehealseffect-circle",
    estado_cita: "confirmada",
    sample: true,
  },
  {
    id: 9002,
    sanador_usuario_id: 3,
    asistente_rol: "paciente",
    modalidad: "online",
    fecha_sesion: "2026-12-02T11:00:00-10:00",
    es_sesion_gratuita_mensual: true,
    enlace_o_lugar: "Sesión mensual gratuita 1 a 1 de Coaching y BAM con Kelsie Reynolds",
    zoom_url: "https://zoom.us/j/lovehealseffect-coaching",
    estado_cita: "programada",
    sample: true,
  },
];

/**
 * Biblioteca semilla por colección (Spotify, podcast, libros, guías...).
 * Según el ANEXO: "El sanador publica contenido gratuito (música, podcast, libros y guías)"
 * y "Perfil gratuito de Spotify de Love Heals". Se usa solo para los tipos que aún no
 * existan en la base de datos, así la galería nunca queda vacía en el piloto.
 */
const LIBRARY_SEED = [
  // ---------- Spotify ----------
  { id: 501, tipo_contenido: "spotify", titulo_es: "Calma para tus días de quimio", titulo_en: "Calm for your chemo days", descripcion_es: "Playlist suave para acompañarte durante la infusión y el descanso posterior.", descripcion_en: "Gentle playlist for infusion time and the rest afterwards.", media_url: "https://open.spotify.com/search/healing%20calm%20piano", imagen_url: "/img/meditation-calm.jpg", duracion: "1 h 12 min", instructor: "Kelsie Reynolds", nivel: "24 canciones" },
  { id: 502, tipo_contenido: "spotify", titulo_es: "Aloha Sleep · Océano de O'ahu", titulo_en: "Aloha Sleep · O'ahu Ocean", descripcion_es: "Sonidos del mar de Hawái y música ambiental para dormir profundo.", descripcion_en: "Hawaiian ocean sounds and ambient music for deep sleep.", media_url: "https://open.spotify.com/search/ocean%20sleep%20hawaii", imagen_url: "/img/sound-healing.jpg", duracion: "58 min", instructor: "Omar Melero", nivel: "18 canciones" },
  { id: 503, tipo_contenido: "spotify", titulo_es: "Frecuencias 432 Hz para descansar", titulo_en: "432 Hz frequencies to rest", descripcion_es: "Cuencos y tonos sostenidos para bajar el ritmo del sistema nervioso.", descripcion_en: "Bowls and sustained tones to slow the nervous system.", media_url: "https://open.spotify.com/search/432%20hz%20healing", imagen_url: "/img/sound-healing.jpg", duracion: "45 min", instructor: "Omar Melero", nivel: "12 canciones" },
  { id: 504, tipo_contenido: "spotify", titulo_es: "Mañanas suaves · Música para tu BAM", titulo_en: "Soft mornings · Music for your BAM", descripcion_es: "Ritmos lentos para acompañar tu movimiento consciente diario.", descripcion_en: "Slow rhythms for your daily mindful movement.", media_url: "https://open.spotify.com/search/gentle%20morning%20yoga", imagen_url: "/img/bam-movement.jpg", duracion: "35 min", instructor: "Kelsie Reynolds", nivel: "10 canciones" },
  // ---------- Podcast ----------
  { id: 511, tipo_contenido: "podcast", titulo_es: "Ep. 1 · Lo que nadie te dice del diagnóstico", titulo_en: "Ep. 1 · What no one tells you about diagnosis", descripcion_es: "Kelsie comparte su historia como sobreviviente y cómo nació Love Heals Effect.", descripcion_en: "Kelsie shares her survivor story and how Love Heals Effect was born.", media_url: "https://open.spotify.com/search/breast%20cancer%20podcast", imagen_url: "/img/love-circle.jpg", duracion: "32 min", instructor: "Kelsie Reynolds & Omar Melero", nivel: "Episodio 1" },
  { id: 512, tipo_contenido: "podcast", titulo_es: "Ep. 2 · Cuidar sin agotarse", titulo_en: "Ep. 2 · Caring without burning out", descripcion_es: "Omar habla con cuidadores sobre límites, descanso y pedir ayuda.", descripcion_en: "Omar talks with caregivers about limits, rest and asking for help.", media_url: "https://open.spotify.com/search/caregiver%20podcast", imagen_url: "/img/love-circle.jpg", duracion: "28 min", instructor: "Omar Melero", nivel: "Episodio 2" },
  { id: 513, tipo_contenido: "podcast", titulo_es: "Ep. 3 · Comer con amor durante el tratamiento", titulo_en: "Ep. 3 · Eating with love during treatment", descripcion_es: "Ideas sencillas para cuando no hay apetito o hay náuseas.", descripcion_en: "Simple ideas for when appetite is low or nausea shows up.", media_url: "https://open.spotify.com/search/nutrition%20cancer%20podcast", imagen_url: "/img/healthy-cooking.jpg", duracion: "25 min", instructor: "Kelsie Reynolds", nivel: "Episodio 3" },
  // ---------- Libros ----------
  { id: 521, tipo_contenido: "libro", titulo_es: "Radical Remission", titulo_en: "Radical Remission", autor: "Kelly A. Turner", color: "#ec3657", descripcion_es: "Los 9 factores comunes en personas que superaron el cáncer contra todo pronóstico.", descripcion_en: "The 9 common factors among people who beat the odds.", media_url: "https://www.amazon.com/s?k=Radical+Remission+Kelly+Turner", duracion: "336 págs", instructor: "Kelsie Reynolds", nivel: "Recomendado" },
  { id: 522, tipo_contenido: "libro", titulo_es: "Anticáncer", titulo_en: "Anticancer: A New Way of Life", autor: "David Servan-Schreiber", color: "#0e32f0", descripcion_es: "Hábitos de alimentación, movimiento y emoción que apoyan al cuerpo.", descripcion_en: "Food, movement and emotional habits that support the body.", media_url: "https://www.amazon.com/s?k=Anticancer+Servan-Schreiber", duracion: "400 págs", instructor: "Omar Melero", nivel: "Recomendado" },
  { id: 523, tipo_contenido: "libro", titulo_es: "The Cancer Journals", titulo_en: "The Cancer Journals", autor: "Audre Lorde", color: "#7A4FD1", descripcion_es: "Un diario honesto y poderoso sobre vivir el cáncer de mama.", descripcion_en: "An honest, powerful journal about living with breast cancer.", media_url: "https://www.amazon.com/s?k=The+Cancer+Journals+Audre+Lorde", duracion: "96 págs", instructor: "Kelsie Reynolds", nivel: "Recomendado" },
  { id: 524, tipo_contenido: "libro", titulo_es: "Crazy Sexy Cancer Tips", titulo_en: "Crazy Sexy Cancer Tips", autor: "Kris Carr", color: "#E8A23A", descripcion_es: "Consejos prácticos y con humor para atravesar el tratamiento.", descripcion_en: "Practical, funny tips for getting through treatment.", media_url: "https://www.amazon.com/s?k=Crazy+Sexy+Cancer+Tips", duracion: "208 págs", instructor: "Kelsie Reynolds", nivel: "Recomendado" },
  // ---------- Guías descargables ----------
  { id: 531, tipo_contenido: "guia_pdf", titulo_es: "Guía para tu primera quimioterapia", titulo_en: "Guide for your first chemo", descripcion_es: "Qué llevar, qué preguntar y cómo cuidarte los días siguientes.", descripcion_en: "What to bring, what to ask and how to care for yourself after.", media_url: "#guia-quimio", imagen_url: "/img/academy-lesson.jpg", duracion: "8 págs", instructor: "Kelsie Reynolds", nivel: "PDF" },
  { id: 532, tipo_contenido: "guia_pdf", titulo_es: "Guía del cuidador: primeras 4 semanas", titulo_en: "Caregiver guide: first 4 weeks", descripcion_es: "Organización, señales de alerta y autocuidado para quien acompaña.", descripcion_en: "Organization, warning signs and self-care for companions.", media_url: "#guia-cuidador", imagen_url: "/img/love-circle.jpg", duracion: "12 págs", instructor: "Omar Melero", nivel: "PDF" },
  { id: 533, tipo_contenido: "guia_pdf", titulo_es: "Recetario alcalino Love Heals", titulo_en: "Love Heals alkaline recipe book", descripcion_es: "Caldos, batidos e infusiones fáciles para días de poco apetito.", descripcion_en: "Easy broths, smoothies and teas for low-appetite days.", media_url: "#recetario", imagen_url: "/img/healthy-cooking.jpg", duracion: "10 págs", instructor: "Kelsie Reynolds", nivel: "PDF" },
  // ---------- Extras para colecciones existentes ----------
  { id: 541, tipo_contenido: "meditacion_audio", titulo_es: "Respiración 4-7-8 para dormir", titulo_en: "4-7-8 breathing for sleep", descripcion_es: "Audio corto para soltar el día y conciliar el sueño.", descripcion_en: "Short audio to let go of the day and fall asleep.", media_url: "https://open.spotify.com/search/478%20breathing", imagen_url: "/img/meditation-calm.jpg", duracion: "8 min", instructor: "Omar Melero", nivel: "Para dormir" },
  { id: 542, tipo_contenido: "video_bam", titulo_es: "BAM de hombros y brazos tras cirugía", titulo_en: "BAM for shoulders & arms after surgery", descripcion_es: "Movimientos muy suaves para recuperar rango sin dolor.", descripcion_en: "Very gentle moves to regain range without pain.", media_url: "https://www.youtube.com/results?search_query=gentle+arm+exercises+after+mastectomy", imagen_url: "/img/bam-movement.jpg", duracion: "12 min", instructor: "Kelsie Reynolds", nivel: "Post-cirugía" },
].map((r) => ({
  ...r,
  tipo_registro: "contenido",
  categoria_doc: "support_free",
  publico_objetivo: "ambos",
  es_gratuito: true,
}));

function mergeResources(dbResources: any[]) {
  let base: any[];
  if (dbResources.length > 0) {
    const ids = new Set(dbResources.map((r: any) => r.id));
    const types = new Set(dbResources.map((r: any) => r.tipo_contenido));
    base = [
      ...dbResources,
      ...LIBRARY_SEED.filter((r) => !types.has(r.tipo_contenido) && !ids.has(r.id)),
    ];
  } else {
    base = [...DEFAULT_RESOURCES, ...LIBRARY_SEED];
  }
  const hasPaid = base.some((r: any) => r.es_gratuito === false);
  return hasPaid ? base : [...base, ...PAID_RESOURCES];
}

const DEFAULT_HEALERS = [
  {
    id: 101,
    sanador_usuario_id: 3,
    tipo_registro: "perfil_sanador",
    especialidad: "Kelsie Reynolds · Holistic Breast Cancer Coach & BAM",
    short_bio_es:
      "Cofundadora de Love Heals Effect en Honolulu. Especialista en acompañamiento emocional para pacientes, Body Awareness Movement (BAM) y círculos de sanación.",
    short_bio_en:
      "Co-founder of Love Heals Effect in Honolulu. Specialist in emotional accompaniment for patients, Body Awareness Movement (BAM), and healing circles.",
    tarifa_hora_usd: 85,
    modalidades: "ambas",
    disponibilidad_horaria: {
      dias: "Lunes a Viernes",
      horas: "9:00 AM - 4:00 PM HST",
    },
    es_sanador_interno: true,
  },
  {
    id: 102,
    sanador_usuario_id: 3,
    tipo_registro: "perfil_sanador",
    especialidad: "Omar Melero · Integrative Coach & Caregiver Circle Lead",
    short_bio_es:
      "Cofundador de Love Heals Effect. Facilitador de resiliencia familiar, regulación del sistema nervioso, meditación guiada y grupos de soporte en Hawái.",
    short_bio_en:
      "Co-founder of Love Heals Effect. Family resilience facilitator, nervous system regulation, guided meditation, and support groups in Hawaii.",
    tarifa_hora_usd: 85,
    modalidades: "ambas",
    disponibilidad_horaria: {
      dias: "Martes a Sábado",
      horas: "10:00 AM - 5:00 PM HST",
    },
    es_sanador_interno: true,
  },
];

const DEFAULT_RESOURCES = [
  {
    id: 201,
    tipo_registro: "contenido",
    tipo_contenido: "video_bam",
    titulo_es: "Suavizando el Cuerpo tras Quimioterapia (BAM · 15 min)",
    titulo_en: "Softening the Body Post-Chemo (15-min BAM)",
    descripcion_es:
      "Movimiento consciente suave guiado por Kelsie para liberar tensión linfática y reconectar con tu respiración sin esfuerzo.",
    descripcion_en:
      "Gentle conscious movement guided by Kelsie to release lymphatic tension and reconnect with your breath effortlessly.",
    media_url: "https://www.youtube.com/watch?v=inpok4MKVLM",
    imagen_url: "/img/bam-movement.jpg",
    duracion: "15 min",
    instructor: "Kelsie Reynolds",
    nivel: "Nivel Suave",
    categoria_doc: "support_free",
    publico_objetivo: "paciente",
    es_gratuito: true,
  },
  {
    id: 202,
    tipo_registro: "contenido",
    tipo_contenido: "meditacion_audio",
    titulo_es: "Meditación Aloha: Calma antes de tu Cita Oncológica",
    titulo_en: "Aloha Meditation: Calm Before Your Oncology Visit",
    descripcion_es:
      "Audio guiado de 10 minutos para regular la ansiedad, calmar palpitaciones y centrarte antes de exámenes o consultas médicas.",
    descripcion_en:
      "10-minute guided audio to regulate anxiety and feel grounded before medical consultations.",
    media_url: "https://open.spotify.com",
    imagen_url: "/img/meditation-calm.jpg",
    duracion: "10 min",
    instructor: "Kelsie Reynolds",
    nivel: "Calma Rápida",
    categoria_doc: "support_free",
    publico_objetivo: "ambos",
    es_gratuito: true,
  },
  {
    id: 203,
    tipo_registro: "contenido",
    tipo_contenido: "musicoterapia",
    titulo_es: "Cuencos Sonoros y Brisa de O'ahu (432 Hz)",
    titulo_en: "Sound Bowls & O'ahu Ocean Breeze (432 Hz)",
    descripcion_es:
      "Sesión de musicoterapia restaurativa grabada en la costa de Oahu. Ideal para relajación vespertina o conciliar el sueño profundo.",
    descripcion_en:
      "Restorative sound therapy recorded on the Oahu coast. Ideal for deep sleep and cellular ease.",
    media_url: "https://open.spotify.com",
    imagen_url: "/img/sound-healing.jpg",
    duracion: "20 min",
    instructor: "Omar Melero",
    nivel: "Relajación Total",
    categoria_doc: "support_free",
    publico_objetivo: "ambos",
    es_gratuito: true,
  },
  {
    id: 204,
    tipo_registro: "contenido",
    tipo_contenido: "guia_autocuidado",
    titulo_es: "Cocina Saludable: Caldos Antiinflamatorios e Infusiones",
    titulo_en: "Healthy Cooking: Anti-inflammatory Broths & Teas",
    descripcion_es:
      "Guía y video práctico con recetas de caldos de cúrcuma y jengibre, alimentos alcalinos y batidos para aliviar náuseas.",
    descripcion_en:
      "Simple culinary video and recipes of turmeric-ginger broths and alkalizing smoothies to ease nausea.",
    media_url: "#guia-nutricion",
    imagen_url: "/img/healthy-cooking.jpg",
    duracion: "12 min",
    instructor: "Dra. Maya Lin & Kelsie",
    nivel: "Nutrición Fácil",
    categoria_doc: "support_free",
    publico_objetivo: "ambos",
    es_gratuito: true,
  },
  {
    id: 205,
    tipo_registro: "contenido",
    tipo_contenido: "tapping_eft",
    titulo_es: "Tapping EFT para Calmar el Miedo y la Incertidumbre",
    titulo_en: "EFT Tapping to Calm Fear & Uncertainty",
    descripcion_es:
      "Técnica de Liberación Emocional guiada para reducir la carga de estrés y reprogramar el sistema nervioso en momentos difíciles.",
    descripcion_en:
      "Guided Emotional Freedom Technique to release emotional stress and ground yourself in moments of uncertainty.",
    media_url: "https://www.youtube.com",
    imagen_url: "/img/tapping-eft.jpg",
    duracion: "14 min",
    instructor: "Omar Melero",
    nivel: "Regulación Emocional",
    categoria_doc: "support_free",
    publico_objetivo: "ambos",
    es_gratuito: true,
  },
  {
    id: 206,
    tipo_registro: "workshop",
    tipo_contenido: "love_circle",
    titulo_es: "Love Circle for Patients · Círculo Semanal con Kelsie y Omar",
    titulo_en: "Love Circle for Patients · Weekly Circle with Kelsie & Omar",
    descripcion_es:
      "Espacio íntimo y 100% gratuito de contención entre mujeres en tratamiento y sobrevivientes (Zoom en vivo desde Honolulu).",
    descripcion_en:
      "Free intimate support circle for breast cancer patients and survivors (Live Zoom from Honolulu).",
    media_url: "https://zoom.us",
    imagen_url: "/img/love-circle.jpg",
    duracion: "60 min",
    instructor: "Kelsie Reynolds & Omar Melero",
    nivel: "Comunidad en Vivo",
    categoria_doc: "support_free",
    fecha_evento: "2026-11-28T18:00:00Z",
    publico_objetivo: "paciente",
    es_gratuito: true,
  },
];

async function resolvePatientAndFicha(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "paciente");

  let user: any = null;

  if (session?.userId) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, nombre, correo, telefono, rol, nivel_suscripcion, idioma_preferido, estado"
      )
      .eq("id", session.userId)
      .maybeSingle();
    if (data) user = data;
  }

  if (!user || user.rol !== "paciente") {
    return { user: null, ficha: null };
  }

  let { data: ficha } = await supabaseAdmin
    .from("ficha_paciente")
    .select("*")
    .eq("paciente_usuario_id", user.id)
    .maybeSingle();

  if (!ficha) {
    const { data: createdFicha } = await supabaseAdmin
      .from("ficha_paciente")
      .insert({
        _seeded: true,
        _sessions_seeded: true,
        nombre_familia: `Familia de ${user.nombre.split(" ")[0]}`,
        paciente_usuario_id: user.id,
        nombre_paciente: user.nombre,
        correo_invitacion_paciente: user.correo,
        etapa_actual: "diagnostico",
        historia_medica: "",
        alergias: "",
        datos_nutricionales: "",
        bienestar_diario: { [`_welcome_pending_${user.id}`]: true },
        bitacora_clinica: [],
        suplementos: [],
        resultados_laboratorio: [],
        medicamentos_y_horarios: [],
        citas_medicas: [],
        documentos_oncologo: [],
        contactos_personales: [],
        registrado_por: "paciente",
      })
      .select("*")
      .single();

    ficha = createdFicha || {
      id: 1,
      _seeded: true,
      _sessions_seeded: true,
      nombre_familia: `Familia de ${user.nombre.split(" ")[0]}`,
      paciente_usuario_id: user.id,
      cuidador_usuario_id: null,
      nombre_paciente: user.nombre,
      correo_invitacion_paciente: user.correo,
      correo_invitacion_cuidador: "",
      etapa_actual: "diagnostico",
      historia_medica: "",
      alergias: "",
      datos_nutricionales: "",
      bienestar_diario: {},
      bitacora_clinica: [],
      suplementos: [],
      resultados_laboratorio: [],
      medicamentos_y_horarios: [],
      citas_medicas: [],
      documentos_oncologo: [],
      contactos_personales: [],
    };
  }

  return { user, ficha };
}

/**
 * Lee las tablas relacionales escalables (rutinas_bienestar_paciente y bienestar_diario_registros)
 * con respaldo silencioso si aún no se ha ejecutado la migración SQL en Supabase.
 */
async function readScalableWellness(fichaId: number): Promise<{
  bodyMovements: any[] | null;
  dailyRows: any[] | null;
}> {
  try {
    const [rutinasRes, diarioRes] = await Promise.all([
      supabaseAdmin
        .from("rutinas_bienestar_paciente")
        .select("*")
        .eq("ficha_paciente_id", fichaId)
        .eq("activo", true)
        .order("id", { ascending: true }),
      supabaseAdmin
        .from("bienestar_diario_registros")
        .select("*")
        .eq("ficha_paciente_id", fichaId)
        .order("fecha", { ascending: false })
        .limit(180),
    ]);

    const bodyMovements = !rutinasRes.error && Array.isArray(rutinasRes.data)
      ? rutinasRes.data
          .filter((r: any) => r.categoria === "movimiento")
          .map((r: any) => ({
            id: r.id,
            nombre: r.nombre,
            dosis: r.dosis_o_meta || "",
            indicaciones: r.indicaciones || "",
            frecuencia: r.frecuencia || "1x",
            horarios: Array.isArray(r.horarios) && r.horarios.length > 0 ? r.horarios : ["08:00 AM"],
            horario: Array.isArray(r.horarios) && r.horarios.length > 0 ? r.horarios.join(" · ") : "08:00 AM",
            repeticion: r.repeticion || "todos",
            dias_semana: Array.isArray(r.dias_semana) ? r.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
            fecha_inicio: r.fecha_inicio || null,
            duracion_dias: r.duracion_dias ?? null,
          }))
      : null;

    const dailyRows = !diarioRes.error && Array.isArray(diarioRes.data) ? diarioRes.data : null;
    return { bodyMovements, dailyRows };
  } catch {
    return { bodyMovements: null, dailyRows: null };
  }
}

async function syncRutinaCategoriaToSql(
  fichaId: number,
  patientUserId: number | null | undefined,
  categoria: "medicamento" | "suplemento" | "movimiento",
  items: any[]
): Promise<void> {
  try {
    const del = await supabaseAdmin
      .from("rutinas_bienestar_paciente")
      .delete()
      .eq("ficha_paciente_id", fichaId)
      .eq("categoria", categoria);
    if (del.error) return;
    if (!Array.isArray(items) || items.length === 0) return;

    const rows = items.map((m: any) => ({
      ficha_paciente_id: fichaId,
      paciente_usuario_id: patientUserId || null,
      categoria,
      nombre: String(m.nombre || "").slice(0, 250),
      dosis_o_meta: String(m.dosis || "").slice(0, 140),
      indicaciones: String(m.indicaciones || ""),
      frecuencia: String(m.frecuencia || "1x"),
      horarios: Array.isArray(m.horarios) && m.horarios.length > 0 ? m.horarios : [m.horario || "08:00 AM"],
      repeticion: m.repeticion || "todos",
      dias_semana: Array.isArray(m.dias_semana) ? m.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      fecha_inicio: m.fecha_inicio ? String(m.fecha_inicio).slice(0, 10) : null,
      duracion_dias: m.duracion_dias ? Number(m.duracion_dias) : null,
      activo: true,
    }));
    await supabaseAdmin.from("rutinas_bienestar_paciente").insert(rows);
  } catch {
    // Silencioso si la tabla relacional aún no existe en Supabase
  }
}

async function syncDailyRecordToSql(
  fichaId: number,
  patientUserId: number | null | undefined,
  fecha: string,
  dayEntry: Record<string, any>,
  defaultSleepGoal = 8
): Promise<void> {
  try {
    await supabaseAdmin.from("bienestar_diario_registros").upsert(
      {
        ficha_paciente_id: fichaId,
        paciente_usuario_id: patientUserId || null,
        fecha,
        mood: String(dayEntry?.mood || ""),
        water: Number(dayEntry?.water || 0),
        litros: Number(dayEntry?.litros || 0),
        sleep_hours: dayEntry?.sleep !== undefined && dayEntry?.sleep !== null ? Number(dayEntry.sleep) : null,
        sleep_goal: Number(dayEntry?.sleepGoal || defaultSleepGoal || 8),
        habits_checks: dayEntry?.habits && typeof dayEntry.habits === "object" ? dayEntry.habits : {},
        practicas: Array.isArray(dayEntry?.practicas) ? dayEntry.practicas : [],
        actualizado_en: new Date().toISOString(),
      },
      { onConflict: "ficha_paciente_id,fecha" }
    );
  } catch {
    // Silencioso si la tabla relacional aún no existe en Supabase
  }
}

export async function GET(req: NextRequest) {
  try {
    const { user, ficha } = await resolvePatientAndFicha(req);
    if (!user || !ficha) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como paciente" },
        { status: 401 }
      );
    }

    // Consultas secundarias en paralelo para máxima velocidad de respuesta
    const [
      cuidadorUserRes,
      fichaCuidadorRes,
      allHealerRowsRes,
      healerUsersRes,
      sessionsDataRes,
      ticketsDataRes,
      occupiedSessionsRes,
    ] = await Promise.all([
      ficha.cuidador_usuario_id
        ? supabaseAdmin
          .from("usuarios")
          .select("id, nombre, correo, telefono")
          .eq("id", ficha.cuidador_usuario_id)
          .maybeSingle()
        : Promise.resolve({ data: null }),
      ficha.cuidador_usuario_id
        ? supabaseAdmin
          .from("ficha_cuidador")
          .select("relacion_familiar, horarios_disponibles, estado_vinculo, traducciones")
          .eq("ficha_paciente_id", ficha.id)
          .maybeSingle()
        : Promise.resolve({ data: null }),
      supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      supabaseAdmin
        .from("usuarios")
        .select("id, nombre")
        .in("rol", ["sanador", "admin"]),
      supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", ficha.id),
      supabaseAdmin
        .from("tickets_feedback")
        .select("*")
        .eq("usuario_id", user.id),
      supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("sanador_usuario_id, fecha_sesion, estado_cita, enlace_o_lugar")
        .in("estado_cita", ["programada", "reprogramada"]),
    ]);

    let caregiver = {
      linked: false,
      nombre: null as string | null,
      correo: ficha.correo_invitacion_cuidador || null,
      relacion: null as string | null,
      horarios: null as string | null,
      estado_vinculo: ficha.correo_invitacion_cuidador
        ? "invitacion_pendiente"
        : "sin_vincular",
    };

    const cuidadorUser = cuidadorUserRes?.data;
    const fichaCuidador = fichaCuidadorRes?.data;

    if (cuidadorUser) {
      caregiver = {
        linked: true,
        nombre: cuidadorUser.nombre,
        correo: cuidadorUser.correo,
        relacion: fichaCuidador?.relacion_familiar || "Familiar / Acompañante",
        horarios: fichaCuidador?.horarios_disponibles || "",
        estado_vinculo: "vinculado",
        ...(fichaCuidador?.traducciones
          ? { traducciones: fichaCuidador.traducciones }
          : {}),
      } as any;
    }

    // Sanadores y contenidos gratuitos
    const rows = Array.isArray(allHealerRowsRes?.data) ? allHealerRowsRes.data : [];
    const healerUsers = Array.isArray(healerUsersRes?.data) ? healerUsersRes.data : [];
    const healerNameById = new Map<number, string>();
    healerUsers.forEach((u: any) => {
      if (u?.id && u?.nombre) healerNameById.set(Number(u.id), String(u.nombre));
    });
    const dbHealers = rows
      .filter((r) => r.tipo_registro === "perfil_sanador")
      .map((h: any) => ({
        ...h,
        healerName: healerNameById.get(Number(h.sanador_usuario_id)) || "",
      }));
    dbHealers.forEach((h: any) => {
      if (h?.sanador_usuario_id && !healerNameById.has(Number(h.sanador_usuario_id)) && h?.especialidad) {
        healerNameById.set(Number(h.sanador_usuario_id), String(h.especialidad).split("·")[0].trim());
      }
    });
    const dbResources = rows
      .filter(
        (r) =>
          (r.tipo_registro === "contenido" || r.tipo_registro === "workshop") &&
          r.nivel !== "__CAT_RECURSO__" &&
          r.nivel !== "__WEB_CMS__" &&
          !String(r.nivel || "").startsWith("__") &&
          (r.publico_objetivo === "paciente" || r.publico_objetivo === "ambos") &&
          esRecursoVigenteParaUsuario(r)
      )
      .map((r) => ({
        ...r,
        instructor:
          r.instructor ||
          healerNameById.get(Number(r.sanador_usuario_id)) ||
          "Love Heals Effect",
      }));

    const healers = dbHealers.length > 0 ? dbHealers : DEFAULT_HEALERS;
    const resources = [...dbResources].sort(
      (a: any, b: any) => Number(b.id || 0) - Number(a.id || 0)
    );
    const resourceCategories = rows.filter(
      (r) => r.nivel === "__CAT_RECURSO__" || r.tipo_registro === "categoria_recurso"
    );

    // Cupos 1 a 1 ya ocupados de los sanadores (sin exponer datos de otros pacientes)
    const occupiedHealerSlots = (Array.isArray(occupiedSessionsRes?.data)
      ? occupiedSessionsRes.data
      : []
    )
      .filter(
        (s: any) => !/\[CIRCLE:\d+\]/i.test(String(s?.enlace_o_lugar || ""))
      )
      .map((s: any) => ({
        sanador_usuario_id: Number(s.sanador_usuario_id),
        fecha_sesion: s.fecha_sesion,
      }));

    // Citas con sanadores (citas_y_bitacora_sanador)
    const sessionsData = sessionsDataRes?.data;
    const healerSessions = Array.isArray(sessionsData) ? sessionsData : [];

    // Tickets de soporte / feedback enviados por la paciente
    const ticketsData = ticketsDataRes?.data;
    const tickets = Array.isArray(ticketsData) ? ticketsData : [];

    const rawBitacora = Array.isArray(ficha.bitacora_clinica)
      ? ficha.bitacora_clinica
      : Array.isArray(ficha.resultados_laboratorio)
        ? ficha.resultados_laboratorio
        : [];

    const todayLocal = new Date().toLocaleDateString("en-CA");
    const [{ diary: consolidatedDiary, changed: diaryClosedChanged }, scalable] =
      await Promise.all([
        Promise.resolve(
          consolidarDiasCerradosHidratacion(ficha.bienestar_diario, todayLocal)
        ),
        readScalableWellness(ficha.id),
      ]);

    if (Array.isArray(scalable.dailyRows)) {
      for (const row of scalable.dailyRows) {
        const fk = String(row.fecha || "").slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(fk)) continue;
        const cur = consolidatedDiary[fk] || {};
        consolidatedDiary[fk] = {
          ...cur,
          ...(row.mood ? { mood: row.mood } : {}),
          ...(typeof row.water === "number" && (cur.water === undefined || row.water > 0)
            ? { water: row.water, litros: Number(row.litros || 0) }
            : {}),
          ...(row.sleep_hours !== null && row.sleep_hours !== undefined
            ? { sleep: Number(row.sleep_hours) }
            : {}),
          ...(row.sleep_goal !== null && row.sleep_goal !== undefined
            ? { sleepGoal: Number(row.sleep_goal) }
            : {}),
          habits: {
            ...(cur.habits || {}),
            ...(row.habits_checks && typeof row.habits_checks === "object" ? row.habits_checks : {}),
          },
        };
      }
    }

    if (diaryClosedChanged) {
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: consolidatedDiary })
        .eq("id", ficha.id);
    }

    const fallbackMovements = Array.isArray(consolidatedDiary._body_movements)
      ? consolidatedDiary._body_movements
      : [];
    const bodyMovements =
      Array.isArray(scalable.bodyMovements) && scalable.bodyMovements.length > 0
        ? scalable.bodyMovements
        : fallbackMovements;
    const sleepGoal = Number(consolidatedDiary._sleep_goal || 8);

    // Sincronización automática (sin preguntar) de medicinas pendientes a Google Calendar (alerta 10 min antes)
    const rawMedsList = Array.isArray(ficha.medicamentos_y_horarios)
      ? [...ficha.medicamentos_y_horarios]
      : [];
    const medsNeedGoogleSync = rawMedsList.some(
      (m: any) => m && m.nombre && (!Array.isArray(m.google_event_ids) || m.google_event_ids.length === 0)
    );
    if (medsNeedGoogleSync) {
      const uid = ficha.paciente_usuario_id || user.id;
      const isEsUser = user.idioma_preferido !== "en";
      void (async () => {
        try {
          let changed = false;
          for (let i = 0; i < rawMedsList.length; i++) {
            const m = rawMedsList[i];
            if (!m?.nombre || (Array.isArray(m.google_event_ids) && m.google_event_ids.length > 0)) {
              continue;
            }
            const gids = await syncRoutineItemToGoogle({
              userId: uid,
              kind: "med",
              item: m,
              today: todayLocal,
              isEs: isEsUser,
              mode: "upsert",
            });
            if (gids.length > 0) {
              rawMedsList[i] = { ...m, google_event_ids: gids };
              changed = true;
            }
          }
          if (changed) {
            await supabaseAdmin
              .from("ficha_paciente")
              .update({ medicamentos_y_horarios: rawMedsList })
              .eq("id", ficha.id);
          }
        } catch {
          // Silencioso si el usuario aún no ha conectado Google Calendar
        }
      })();
    }

    return NextResponse.json({
      ok: true,
      user,
      bodyMovements,
      sleepGoal,
      ficha: {
        ...ficha,
        etapa_actual: ficha.etapa_actual || "diagnostico",
        historia_medica: ficha.historia_medica || "",
        alergias: ficha.alergias || "",
        datos_nutricionales: ficha.datos_nutricionales || "",
        bienestar_diario: consolidatedDiary,
        bitacora_clinica: rawBitacora,
        suplementos: Array.isArray(ficha.suplementos) ? ficha.suplementos : [],
        resultados_laboratorio: rawBitacora,
        medicamentos_y_horarios: Array.isArray(ficha.medicamentos_y_horarios)
          ? ficha.medicamentos_y_horarios
          : [],
        citas_medicas: Array.isArray(ficha.citas_medicas)
          ? ficha.citas_medicas.filter(
            (c: any) =>
              !(
                c?.gcalPrivate &&
                Number(c?.gcalOwnerId || 0) !== Number(user.id)
              )
          )
          : [],
        documentos_oncologo: Array.isArray(ficha.documentos_oncologo)
          ? ficha.documentos_oncologo
          : [],
        contactos_personales: Array.isArray(ficha.contactos_personales)
          ? ficha.contactos_personales
          : [],
      },
      caregiver,
      healers,
      resources,
      resourceCategories,
      healerSessions,
      occupiedHealerSlots,
      tickets,
    });
  } catch (error) {
    console.error("Error en GET /api/paciente/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error cargando el panel de la paciente" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body;
    const { user, ficha } = await resolvePatientAndFicha(req);
    if (!user || !ficha) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como paciente" },
        { status: 401 }
      );
    }

    const hintLang = resolveHintLocale(
      payload?.locale || req.cookies.get("lhe_lang")?.value || user.idioma_preferido
    );

    // ---- Línea de tiempo clínica (bitácora): eventos automáticos ----
    const today = new Date().toLocaleDateString("en-CA");
    const timeline: any[] = Array.isArray(ficha.bitacora_clinica)
      ? [...ficha.bitacora_clinica]
      : Array.isArray(ficha.resultados_laboratorio)
        ? [...ficha.resultados_laboratorio]
        : [];

    const pushTimeline = async (entry: Record<string, any>) => {
      const enriched = await enrichBitacoraEntryBilingue(
        {
          id: Date.now() + Math.floor(Math.random() * 1000),
          fecha: today,
          medico: "",
          lugar: "",
          detalle: "",
          etiquetas: [],
          origen: "auto",
          creado_en: new Date().toISOString(),
          ...entry,
        },
        null,
        hintLang
      );
      timeline.unshift(enriched);
      const { error: err } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: timeline.slice(0, 500) })
        .eq("id", ficha.id);
      if (err) {
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ resultados_laboratorio: timeline.slice(0, 500) })
          .eq("id", ficha.id);
      }
    };
    const STAGE_LABEL: Record<string, string> = {
      diagnostico: "Diagnóstico",
      tratamiento_activo: "Tratamiento activo",
      cirugia_recuperacion: "Cirugía y recuperación",
      post_tratamiento: "Post-tratamiento",
    };

    if (action === "update_stage" && payload.etapa_actual !== ficha.etapa_actual) {
      await pushTimeline({
        tipo: "etapa",
        titulo: `Etapa: ${STAGE_LABEL[payload.etapa_actual] || payload.etapa_actual}`,
        detalle: `Pasó de ${STAGE_LABEL[ficha.etapa_actual] || ficha.etapa_actual} a ${STAGE_LABEL[payload.etapa_actual] || payload.etapa_actual
          }`,
      });
    }
    if (action === "add_medication") {
      await pushTimeline({
        tipo: "medicamento",
        titulo: `Inicia ${payload.nombre}`,
        detalle: [payload.dosis, payload.horario, payload.indicaciones]
          .filter(Boolean)
          .join(" · "),
        etiquetas: [String(payload.nombre || "").toLowerCase()],
      });
    }
    if (action === "delete_medication") {
      const m = (ficha.medicamentos_y_horarios || [])[payload.index];
      if (m) {
        await pushTimeline({
          tipo: "medicamento",
          titulo: `Suspende ${m.nombre}`,
          detalle: `${m.dosis || ""} ${m.horario ? `· ${m.horario}` : ""}`.trim(),
          etiquetas: [String(m.nombre || "").toLowerCase()],
        });
      }
    }
    if (action === "add_supplement") {
      await pushTimeline({
        tipo: "medicamento",
        titulo: `Inicia suplemento ${payload.nombre}`,
        detalle: [payload.dosis, payload.horario].filter(Boolean).join(" · "),
      });
    }
    if (action === "add_document") {
      await pushTimeline({
        tipo: "documento",
        titulo: payload.titulo,
        detalle: payload.notas || payload.tipo || "",
      });
    }
    if (action === "add_medical_appointment") {
      await pushTimeline({
        tipo: "cita",
        fecha: String(payload.fecha || today).slice(0, 10),
        titulo: payload.titulo,
        lugar: payload.lugar || "",
        detalle: `Programada${payload.hora ? ` · ${payload.hora}` : ""}`,
      });
    }
    if (action === "book_healer_session") {
      await pushTimeline({
        tipo: "sanador",
        fecha: String(payload.fecha_sesion || today).slice(0, 10),
        titulo: "Sesión con sanador reservada",
        detalle: payload.enlace_o_lugar || "",
      });
    }

    // ---- Bitácora manual ----
    if (action === "add_bitacora") {
      await pushTimeline({
        fecha: String(payload.fecha || today).slice(0, 10),
        tipo: payload.tipo || "nota",
        titulo: String(payload.titulo || "Nota").slice(0, 120),
        detalle: payload.detalle || "",
        medico: payload.medico || "",
        lugar: payload.lugar || "",
        etiquetas: Array.isArray(payload.etiquetas) ? payload.etiquetas : [],
        origen: "manual",
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_bitacora") {
      const updated = await Promise.all(
        timeline.map(async (e) => {
          if (e.id !== payload.id) return e;
          return enrichBitacoraEntryBilingue(
            {
              ...e,
              fecha: String(payload.fecha || e.fecha || today).slice(0, 10),
              tipo: payload.tipo || e.tipo || "nota",
              titulo: String(payload.titulo || e.titulo || "Note").slice(0, 120),
              detalle: payload.detalle ?? e.detalle ?? "",
              medico: payload.medico ?? e.medico ?? "",
              lugar: payload.lugar ?? e.lugar ?? "",
              etiquetas: Array.isArray(payload.etiquetas)
                ? payload.etiquetas
                : e.etiquetas || [],
            },
            e,
            hintLang
          );
        })
      );
      const { error: err } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: updated })
        .eq("id", ficha.id);
      if (err) {
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ resultados_laboratorio: updated })
          .eq("id", ficha.id);
      }
      return NextResponse.json({ ok: true, timeline: updated });
    }

    if (action === "delete_bitacora") {
      const kept = timeline.filter((e) => e.id !== payload.id);
      const { error: err } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: kept })
        .eq("id", ficha.id);
      if (err) {
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ resultados_laboratorio: kept })
          .eq("id", ficha.id);
      }
      return NextResponse.json({ ok: true, timeline: kept });
    }

    // ---- Perfil: datos, contraseña y cambio de cuidador ----
    if (action === "update_profile") {
      const nombre = String(payload.nombre ?? user.nombre ?? "").trim();
      if (!nombre) {
        return NextResponse.json(
          { ok: false, error: "El nombre no puede estar vacío" },
          { status: 400 }
        );
      }
      const updates: Record<string, any> = { nombre };
      if (payload.telefono !== undefined) updates.telefono = String(payload.telefono);
      if (payload.idioma === "es" || payload.idioma === "en") {
        updates.idioma_preferido = payload.idioma;
      }
      await supabaseAdmin.from("usuarios").update(updates).eq("id", user.id);

      const fichaPatch: Record<string, any> = { nombre_paciente: nombre };
      if (payload.avatar_url !== undefined) {
        const diaryObj: Record<string, any> =
          ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
            ? { ...ficha.bienestar_diario }
            : {};
        diaryObj._profile_avatar = String(payload.avatar_url || "");
        fichaPatch.bienestar_diario = diaryObj;
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update(fichaPatch)
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "change_password") {
      const { data: row } = await supabaseAdmin
        .from("usuarios")
        .select("id, password_hash")
        .eq("id", user.id)
        .maybeSingle();
      const okCurrent =
        row && (await comparePassword(String(payload.actual || ""), row.password_hash));
      if (!okCurrent) {
        return NextResponse.json(
          { ok: false, error: "La contraseña actual no es correcta" },
          { status: 400 }
        );
      }
      const check = validatePassword(String(payload.nueva || ""));
      if (!check.valid) {
        return NextResponse.json(
          { ok: false, error: check.error || "Contraseña no válida" },
          { status: 400 }
        );
      }
      await supabaseAdmin
        .from("usuarios")
        .update({ password_hash: await hashPassword(String(payload.nueva)) })
        .eq("id", user.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "unlink_caregiver") {
      await supabaseAdmin
        .from("ficha_cuidador")
        .delete()
        .eq("ficha_paciente_id", ficha.id);
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ cuidador_usuario_id: null, correo_invitacion_cuidador: "" })
        .eq("id", ficha.id);
      await pushTimeline({
        tipo: "nota",
        titulo: "Cambio de cuidador",
        detalle: "Se desvinculó al cuidador anterior",
      });
      return NextResponse.json({ ok: true });
    }

    // Check-in diario: ánimo, hábitos cumplidos y vasos/litros de agua (clave = fecha YYYY-MM-DD)
    if (action === "update_daily") {
      const todayLocal = new Date().toLocaleDateString("en-CA");
      const date = String(payload.date || todayLocal);
      const { diary } = consolidarDiasCerradosHidratacion(
        ficha.bienestar_diario,
        todayLocal
      );
      const prev = diary[date] || {};
      const next: Record<string, any> = { ...prev };
      if (payload.mood !== undefined) next.mood = payload.mood;
      if (payload.water !== undefined) {
        const vasos = Math.max(0, Math.min(16, Number(payload.water) || 0));
        next.water = vasos;
        next.litros = vasosALitrosNumero(vasos);
        next.waterUpdatedAt = new Date().toISOString();
        if (date < todayLocal) {
          next.cierreDiaGuardado = true;
        }
      }
      if (payload.waterGoal !== undefined) {
        const wGoal = Math.max(4, Math.min(16, Number(payload.waterGoal) || 8));
        next.waterGoal = wGoal;
        diary._water_goal = wGoal;
      }
      if (payload.sleep !== undefined) {
        const hrs = Math.max(0, Math.min(24, Math.round((Number(payload.sleep) || 0) * 2) / 2));
        next.sleep = hrs;
        next.sleepUpdatedAt = new Date().toISOString();
      }
      if (payload.sleepGoal !== undefined) {
        const goal = Math.max(4, Math.min(14, Number(payload.sleepGoal) || 8));
        next.sleepGoal = goal;
        diary._sleep_goal = goal;
      }
      if (payload.habits) {
        const prevHabits: Record<string, boolean> =
          prev.habits && typeof prev.habits === "object" ? { ...prev.habits } : {};
        const incoming: Record<string, boolean> =
          payload.habits && typeof payload.habits === "object" ? payload.habits : {};
        for (const [k, v] of Object.entries(incoming)) {
          // Una vez completado el logro del día, no se permite revertir a false
          if (k.startsWith("logro_") && prevHabits[k] === true && v === false) {
            continue;
          }
          prevHabits[k] = Boolean(v);
        }
        next.habits = prevHabits;
      }
      diary[date] = next;

      // Conservar solo los últimos 120 días en JSONB (la tabla SQL guarda historial ilimitado)
      const keys = Object.keys(diary)
        .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
        .sort();
      if (keys.length > 120) {
        keys.slice(0, keys.length - 120).forEach((k) => delete diary[k]);
      }

      const [{ error }] = await Promise.all([
        supabaseAdmin
          .from("ficha_paciente")
          .update({ bienestar_diario: diary })
          .eq("id", ficha.id),
        syncDailyRecordToSql(
          ficha.id,
          ficha.paciente_usuario_id || user.id,
          date,
          next,
          Number(diary._sleep_goal || 8)
        ),
      ]);

      if (error) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "No se pudo guardar. Ejecuta el ALTER TABLE de bienestar_diario en database/schema.sql",
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "mark_welcome_seen") {
      const curDiary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      curDiary[`_welcome_seen_${user.id}`] = true;
      curDiary[`_welcome_pending_${user.id}`] = false;
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: curDiary })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "toggle_favorite_resource") {
      const resourceId = String(payload.resourceId || "");
      if (!resourceId) {
        return NextResponse.json({ ok: false, error: "ID inválido" }, { status: 400 });
      }
      const diary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      const state = diary._recursos_estado && typeof diary._recursos_estado === "object"
        ? { ...diary._recursos_estado }
        : { favorites: [], progress: {} };
      const favs: string[] = Array.isArray(state.favorites) ? [...state.favorites] : [];
      const exists = favs.includes(resourceId);
      state.favorites = exists ? favs.filter((id) => id !== resourceId) : [resourceId, ...favs];
      diary._recursos_estado = state;
      await supabaseAdmin.from("ficha_paciente").update({ bienestar_diario: diary }).eq("id", ficha.id);
      return NextResponse.json({ ok: true, state });
    }

    if (action === "save_resource_progress") {
      const resourceId = String(payload.resourceId || "");
      if (!resourceId) {
        return NextResponse.json({ ok: false, error: "ID inválido" }, { status: 400 });
      }
      const diary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      const state = diary._recursos_estado && typeof diary._recursos_estado === "object"
        ? { ...diary._recursos_estado }
        : { favorites: [], progress: {} };
      const progress = state.progress && typeof state.progress === "object" ? { ...state.progress } : {};
      progress[resourceId] = {
        ...(progress[resourceId] || {}),
        seconds: Number(payload.seconds || 0),
        duration: Number(payload.duration || 0),
        completed: Boolean(payload.completed),
        updatedAt: new Date().toISOString(),
      };
      state.progress = progress;
      diary._recursos_estado = state;

      // Registrar participación diaria exacta (para saber qué días practicó cada recurso)
      const dayKey = new Date().toLocaleDateString("en-CA");
      const dayEntry = diary[dayKey] && typeof diary[dayKey] === "object" ? { ...diary[dayKey] } : {};
      const dayPracticas: string[] = Array.isArray(dayEntry.practicas) ? [...dayEntry.practicas] : [];
      if (!dayPracticas.includes(resourceId)) {
        dayPracticas.push(resourceId);
      }
      dayEntry.practicas = dayPracticas;
      diary[dayKey] = dayEntry;

      await supabaseAdmin.from("ficha_paciente").update({ bienestar_diario: diary }).eq("id", ficha.id);
      return NextResponse.json({ ok: true, state });
    }

    if (action === "update_stage") {
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ etapa_actual: payload.etapa_actual })
        .eq("id", ficha.id);

      return NextResponse.json({ ok: true });
    }

    if (action === "update_medical_info") {
      const nextHistoria = payload.historia_medica ?? ficha.historia_medica;
      const nextAlergias = payload.alergias ?? ficha.alergias;
      const nextNutri =
        payload.datos_nutricionales ?? ficha.datos_nutricionales;
      const traducciones = await buildFichaPacienteTraducciones(
        {
          historia_medica: nextHistoria,
          alergias: nextAlergias,
          datos_nutricionales: nextNutri,
        },
        ficha,
        hintLang
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          nombre_familia: payload.nombre_familia ?? ficha.nombre_familia,
          historia_medica: nextHistoria,
          alergias: nextAlergias,
          datos_nutricionales: nextNutri,
          traducciones,
        })
        .eq("id", ficha.id);

      return NextResponse.json({ ok: true });
    }

    if (action === "add_medication") {
      const current = Array.isArray(ficha.medicamentos_y_horarios)
        ? [...ficha.medicamentos_y_horarios]
        : [];
      const horarios = Array.isArray(payload.horarios) && payload.horarios.length > 0
        ? payload.horarios
        : [payload.horario || "08:00 AM"];
      const newMed = await enrichMedicationBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          dosis: payload.dosis || "",
          horario: horarios.join(" · "),
          horarios,
          frecuencia: payload.frecuencia || "1x",
          repeticion: payload.repeticion || "todos",
          dias_semana: Array.isArray(payload.dias_semana) ? payload.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
          duracion_dias: payload.duracion_dias ? Number(payload.duracion_dias) : null,
          fecha_inicio: payload.fecha_inicio || today,
          indicaciones: payload.indicaciones || "",
          contraindicaciones: payload.contraindicaciones || "",
          medico: payload.medico || "",
        },
        null,
        hintLang
      );
      const googleIds = await syncRoutineItemToGoogle({
        userId: ficha.paciente_usuario_id || user.id,
        kind: "med",
        item: newMed,
        today,
        isEs: hintLang === "es",
        mode: "upsert",
      }).catch(() => []);
      if (googleIds.length > 0) (newMed as any).google_event_ids = googleIds;

      const updated = [...current, newMed];
      const { error: medErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: updated })
        .eq("id", ficha.id);
      if (medErr) {
        return NextResponse.json(
          { ok: false, error: medErr.message || "No se pudo guardar la medicina" },
          { status: 500 }
        );
      }
      await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "medicamento", updated);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_medication") {
      const current = Array.isArray(ficha.medicamentos_y_horarios)
        ? [...ficha.medicamentos_y_horarios]
        : [];
      const idx = Number(payload.index);
      if (current[idx]) {
        const horarios = Array.isArray(payload.horarios) && payload.horarios.length > 0
          ? payload.horarios
          : payload.horario
            ? [payload.horario]
            : current[idx].horarios || [current[idx].horario || "08:00 AM"];
        current[idx] = await enrichMedicationBilingue(
          {
            ...current[idx],
            nombre: payload.nombre ?? current[idx].nombre,
            dosis: payload.dosis ?? current[idx].dosis,
            horario: horarios.join(" · "),
            horarios,
            frecuencia: payload.frecuencia ?? current[idx].frecuencia ?? "1x",
            repeticion: payload.repeticion ?? current[idx].repeticion ?? "todos",
            dias_semana: Array.isArray(payload.dias_semana) ? payload.dias_semana : current[idx].dias_semana,
            duracion_dias: payload.duracion_dias !== undefined ? (payload.duracion_dias ? Number(payload.duracion_dias) : null) : current[idx].duracion_dias,
            indicaciones: payload.indicaciones ?? current[idx].indicaciones,
            contraindicaciones:
              payload.contraindicaciones ?? current[idx].contraindicaciones ?? "",
            medico: payload.medico ?? current[idx].medico ?? "",
          },
          current[idx],
          hintLang
        );
        const googleIds = await syncRoutineItemToGoogle({
          userId: ficha.paciente_usuario_id || user.id,
          kind: "med",
          item: current[idx],
          today,
          isEs: hintLang === "es",
          mode: "upsert",
        }).catch(() => current[idx].google_event_ids || []);
        if (googleIds.length > 0) current[idx].google_event_ids = googleIds;
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ medicamentos_y_horarios: current })
          .eq("id", ficha.id);
        await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "medicamento", current);
      }
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_medication") {
      const current = Array.isArray(ficha.medicamentos_y_horarios)
        ? [...ficha.medicamentos_y_horarios]
        : [];
      const removedMed = current[Number(payload.index)];
      if (removedMed) {
        await syncRoutineItemToGoogle({
          userId: ficha.paciente_usuario_id || user.id,
          kind: "med",
          item: removedMed,
          today,
          isEs: hintLang === "es",
          mode: "delete",
        }).catch(() => []);
      }
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      const { error: medErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: updated })
        .eq("id", ficha.id);
      if (medErr) {
        return NextResponse.json(
          { ok: false, error: medErr.message || "No se pudo guardar la medicina" },
          { status: 500 }
        );
      }
      await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "medicamento", updated);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "add_supplement") {
      const current = Array.isArray(ficha.suplementos)
        ? [...ficha.suplementos]
        : [];
      const horarios = Array.isArray(payload.horarios) && payload.horarios.length > 0
        ? payload.horarios
        : [payload.horario || "01:00 PM"];
      const newSup = await enrichMedicationBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          dosis: payload.dosis || "",
          horario: horarios.join(" · "),
          horarios,
          frecuencia: payload.frecuencia || "1x",
          repeticion: payload.repeticion || "todos",
          dias_semana: Array.isArray(payload.dias_semana) ? payload.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
          duracion_dias: payload.duracion_dias ? Number(payload.duracion_dias) : null,
          fecha_inicio: payload.fecha_inicio || today,
          indicaciones: payload.indicaciones || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newSup];
      const { error: suppErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ suplementos: updated })
        .eq("id", ficha.id);
      if (suppErr) {
        return NextResponse.json(
          { ok: false, error: suppErr.message || "No se pudo guardar el suplemento" },
          { status: 500 }
        );
      }
      await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "suplemento", updated);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_supplement") {
      const current = Array.isArray(ficha.suplementos)
        ? [...ficha.suplementos]
        : [];
      const idx = Number(payload.index);
      if (current[idx]) {
        const horarios = Array.isArray(payload.horarios) && payload.horarios.length > 0
          ? payload.horarios
          : payload.horario
            ? [payload.horario]
            : current[idx].horarios || [current[idx].horario || "01:00 PM"];
        current[idx] = await enrichMedicationBilingue(
          {
            ...current[idx],
            nombre: payload.nombre ?? current[idx].nombre,
            dosis: payload.dosis ?? current[idx].dosis,
            horario: horarios.join(" · "),
            horarios,
            frecuencia: payload.frecuencia ?? current[idx].frecuencia ?? "1x",
            repeticion: payload.repeticion ?? current[idx].repeticion ?? "todos",
            dias_semana: Array.isArray(payload.dias_semana) ? payload.dias_semana : current[idx].dias_semana,
            duracion_dias: payload.duracion_dias !== undefined ? (payload.duracion_dias ? Number(payload.duracion_dias) : null) : current[idx].duracion_dias,
            indicaciones: payload.indicaciones ?? current[idx].indicaciones,
          },
          current[idx],
          hintLang
        );
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ suplementos: current })
          .eq("id", ficha.id);
        await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "suplemento", current);
      }
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_supplement") {
      const current = Array.isArray(ficha.suplementos)
        ? [...ficha.suplementos]
        : [];
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      const { error: suppErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ suplementos: updated })
        .eq("id", ficha.id);
      if (suppErr) {
        return NextResponse.json(
          { ok: false, error: suppErr.message || "No se pudo guardar el suplemento" },
          { status: 500 }
        );
      }
      await syncRutinaCategoriaToSql(ficha.id, ficha.paciente_usuario_id || user.id, "suplemento", updated);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "add_body_movement") {
      const curDiary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      const current = Array.isArray(curDiary._body_movements)
        ? [...curDiary._body_movements]
        : [];
      const horarios =
        Array.isArray(payload.horarios) && payload.horarios.length > 0
          ? payload.horarios
          : [payload.horario || "09:00 AM"];
      const newMov = await enrichMedicationBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          dosis: payload.dosis || "",
          horario: horarios.join(" · "),
          horarios,
          frecuencia: payload.frecuencia || "1x",
          repeticion: payload.repeticion || "todos",
          dias_semana: Array.isArray(payload.dias_semana)
            ? payload.dias_semana
            : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
          duracion_dias: payload.duracion_dias ? Number(payload.duracion_dias) : null,
          fecha_inicio: payload.fecha_inicio || today,
          indicaciones: payload.indicaciones || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newMov];
      curDiary._body_movements = updated;
      await Promise.all([
        supabaseAdmin
          .from("ficha_paciente")
          .update({ bienestar_diario: curDiary })
          .eq("id", ficha.id),
        syncRutinaCategoriaToSql(
          ficha.id,
          ficha.paciente_usuario_id || user.id,
          "movimiento",
          updated
        ),
      ]);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_body_movement") {
      const curDiary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      const current = Array.isArray(curDiary._body_movements)
        ? [...curDiary._body_movements]
        : [];
      const idx = Number(payload.index);
      if (current[idx]) {
        const horarios =
          Array.isArray(payload.horarios) && payload.horarios.length > 0
            ? payload.horarios
            : payload.horario
              ? [payload.horario]
              : current[idx].horarios || [current[idx].horario || "09:00 AM"];
        current[idx] = await enrichMedicationBilingue(
          {
            ...current[idx],
            nombre: payload.nombre ?? current[idx].nombre,
            dosis: payload.dosis ?? current[idx].dosis,
            horario: horarios.join(" · "),
            horarios,
            frecuencia: payload.frecuencia ?? current[idx].frecuencia ?? "1x",
            repeticion: payload.repeticion ?? current[idx].repeticion ?? "todos",
            dias_semana: Array.isArray(payload.dias_semana)
              ? payload.dias_semana
              : current[idx].dias_semana,
            duracion_dias:
              payload.duracion_dias !== undefined
                ? payload.duracion_dias
                  ? Number(payload.duracion_dias)
                  : null
                : current[idx].duracion_dias,
            indicaciones: payload.indicaciones ?? current[idx].indicaciones,
          },
          current[idx],
          hintLang
        );
        curDiary._body_movements = current;
        await Promise.all([
          supabaseAdmin
            .from("ficha_paciente")
            .update({ bienestar_diario: curDiary })
            .eq("id", ficha.id),
          syncRutinaCategoriaToSql(
            ficha.id,
            ficha.paciente_usuario_id || user.id,
            "movimiento",
            current
          ),
        ]);
      }
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_body_movement") {
      const curDiary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      const current = Array.isArray(curDiary._body_movements)
        ? [...curDiary._body_movements]
        : [];
      const updated = current.filter((_: any, idx: number) => idx !== payload.index);
      curDiary._body_movements = updated;
      await Promise.all([
        supabaseAdmin
          .from("ficha_paciente")
          .update({ bienestar_diario: curDiary })
          .eq("id", ficha.id),
        syncRutinaCategoriaToSql(
          ficha.id,
          ficha.paciente_usuario_id || user.id,
          "movimiento",
          updated
        ),
      ]);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "sync_routines_to_google") {
      const uid = ficha.paciente_usuario_id || user.id;
      const meds = Array.isArray(ficha.medicamentos_y_horarios)
        ? [...ficha.medicamentos_y_horarios]
        : [];
      for (let i = 0; i < meds.length; i++) {
        const gids = await syncRoutineItemToGoogle({
          userId: uid,
          kind: "med",
          item: meds[i],
          today,
          isEs: hintLang === "es",
          mode: "upsert",
        }).catch(() => meds[i].google_event_ids || []);
        if (gids.length > 0) meds[i] = { ...meds[i], google_event_ids: gids };
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: meds })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "update_wellness_goals") {
      const curDiary: Record<string, any> =
        ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
          ? { ...ficha.bienestar_diario }
          : {};
      if (payload.sleepGoal !== undefined) {
        curDiary._sleep_goal = Math.max(4, Math.min(14, Number(payload.sleepGoal) || 8));
      }
      if (payload.waterGoal !== undefined) {
        curDiary._water_goal = Math.max(4, Math.min(16, Number(payload.waterGoal) || 8));
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: curDiary })
        .eq("id", ficha.id);
      return NextResponse.json({
        ok: true,
        sleepGoal: curDiary._sleep_goal ?? 8,
        waterGoal: curDiary._water_goal ?? 8,
      });
    }

    if (action === "add_document") {
      const current = Array.isArray(ficha.documentos_oncologo)
        ? ficha.documentos_oncologo
        : [];
      const newDoc = await enrichDocumentBilingue(
        {
          id: Date.now(),
          titulo: payload.titulo,
          tipo:
            payload.tipo ||
            (hintLang === "es"
              ? "Receta / Nota Oncológica"
              : "Oncology Prescription / Note"),
          fecha: payload.fecha || new Date().toISOString().slice(0, 10),
          notas: payload.notas || "",
          archivoNombre: payload.archivoNombre || "documento-clinico.pdf",
          archivoStorageName: payload.archivoStorageName || "",
          archivoRuta: payload.archivoRuta || "",
          mimeType: payload.mimeType || "",
          sizeBytes: payload.sizeBytes || 0,
          resumenExtraido: payload.resumenExtraido || "",
          hallazgosClave: Array.isArray(payload.hallazgosClave)
            ? payload.hallazgosClave
            : [],
          categoriaOrigen:
            payload.categoriaOrigen === "sanador" ? "sanador" : "medico",
          subidoPor: "paciente",
        },
        null,
        hintLang
      );
      const updated = [newDoc, ...current];
      const { error: docErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ documentos_oncologo: updated })
        .eq("id", ficha.id);
      if (docErr) {
        return NextResponse.json(
          { ok: false, error: docErr.message || "No se pudo guardar el documento" },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "delete_document") {
      const current = Array.isArray(ficha.documentos_oncologo)
        ? ficha.documentos_oncologo
        : [];
      const targetDoc = current[payload.index];
      if (targetDoc?.archivoRuta?.startsWith("r2-private://") && targetDoc?.archivoStorageName) {
        await deleteFromR2({
          bucketType: "private",
          key: targetDoc.archivoStorageName,
        });
      } else if (targetDoc?.archivoStorageName) {
        await deleteLocalDocument(ficha.id, targetDoc.archivoStorageName);
      }
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      const { error: docErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({ documentos_oncologo: updated })
        .eq("id", ficha.id);
      if (docErr) {
        return NextResponse.json(
          { ok: false, error: docErr.message || "No se pudo guardar el documento" },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "add_medical_appointment") {
      const reqDate = String(payload.fecha || today).trim().slice(0, 10);
      if (reqDate < today) {
        return NextResponse.json(
          { ok: false, error: "No se pueden agendar citas en fechas anteriores a hoy." },
          { status: 400 }
        );
      }
      const current = Array.isArray(ficha.citas_medicas)
        ? ficha.citas_medicas
        : [];
      const newAppt: any = await enrichAppointmentBilingue(
        {
          id: Date.now(),
          titulo: payload.titulo,
          fecha: String(payload.fecha || today).slice(0, 10),
          hora: payload.hora || "09:00 AM",
          lugar: String(payload.lugar || "").trim(),
          medico: payload.medico || "",
          notas: payload.notas || "",
        },
        null,
        hintLang
      );
      try {
        const gcalEventMap = await syncMedicalApptToGoogle({
          ficha,
          appt: newAppt,
          mode: "upsert",
        });
        if (Object.keys(gcalEventMap).length > 0) {
          newAppt.gcalEventMap = gcalEventMap;
        }
      } catch { }
      const updated = [...current, newAppt];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: updated })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "mark_calendar_attendance") {
      const kind = payload.kind; // "med" | "ses"
      const status = payload.status; // "asistida" | "no_asistida" | "pendiente"
      if (kind === "med") {
        const current = Array.isArray(ficha.citas_medicas)
          ? [...ficha.citas_medicas]
          : [];
        let matchedAppt: any = null;
        const updated = current.map((c: any, idx: number) => {
          const matchById =
            payload.id !== undefined &&
            payload.id !== null &&
            c.id !== undefined &&
            String(c.id) === String(payload.id);
          const matchByIdx =
            payload.index !== undefined && idx === Number(payload.index);
          if (matchById || matchByIdx) {
            matchedAppt = c;
            return { ...c, asistencia: status };
          }
          return c;
        });
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ citas_medicas: updated })
          .eq("id", ficha.id);
        if (matchedAppt && (status === "asistida" || status === "no_asistida")) {
          await pushTimeline({
            tipo: "cita",
            fecha: String(matchedAppt.fecha || today).slice(0, 10),
            titulo:
              status === "asistida"
                ? `Asistió a: ${matchedAppt.titulo || "Cita médica"}`
                : `No pudo asistir a: ${matchedAppt.titulo || "Cita médica"}`,
            detalle: [matchedAppt.hora, matchedAppt.lugar, matchedAppt.medico]
              .filter(Boolean)
              .join(" · "),
            medico: matchedAppt.medico || "",
            lugar: matchedAppt.lugar || "",
          });
        }
        return NextResponse.json({ ok: true, items: updated });
      }
      if (kind === "ses" && payload.sessionId) {
        const { data: sesRow } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .select("id, enlace_o_lugar, fecha_sesion, modalidad")
          .eq("id", Number(payload.sessionId))
          .eq("ficha_paciente_id", ficha.id)
          .maybeSingle();

        const nextEstado =
          status === "asistida"
            ? "completada"
            : status === "no_asistida"
              ? "cancelada"
              : "programada";
        const { error: updErr } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update({ estado_cita: nextEstado })
          .eq("id", Number(payload.sessionId))
          .eq("ficha_paciente_id", ficha.id);

        if (updErr) {
          return NextResponse.json(
            { ok: false, error: updErr.message || "No se pudo actualizar asistencia" },
            { status: 500 }
          );
        }

        if (sesRow && (status === "asistida" || status === "no_asistida")) {
          const cleanTitle = String(sesRow.enlace_o_lugar || "Sesión con sanador")
            .replace(/^\[CIRCLE:\d+\]\s*/i, "")
            .replace(/^\[CONFIRMADA\]\s*/i, "")
            .split(" | ")[0];
          await pushTimeline({
            tipo: "sanador",
            fecha: String(sesRow.fecha_sesion || today).slice(0, 10),
            titulo:
              status === "asistida"
                ? `Asistió a: ${cleanTitle}`
                : `No pudo asistir a: ${cleanTitle}`,
            detalle: sesRow.modalidad === "presencial" ? "Modalidad presencial" : "Modalidad online",
          });
        }
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ ok: false, error: "Evento inválido" }, { status: 400 });
    }

    if (action === "delete_medical_appointment") {
      const current = Array.isArray(ficha.citas_medicas)
        ? ficha.citas_medicas
        : [];
      const removed = current.find((c: any, idx: number) => {
        if (payload.id !== undefined && payload.id !== null && c.id !== undefined) {
          return String(c.id) === String(payload.id);
        }
        return idx === Number(payload.index);
      });
      if (removed?.gcalEventMap) {
        await syncMedicalApptToGoogle({
          ficha,
          appt: removed,
          mode: "delete",
        }).catch(() => { });
      }
      const updated = current.filter((c: any, idx: number) => {
        if (payload.id !== undefined && payload.id !== null && c.id !== undefined) {
          return String(c.id) !== String(payload.id);
        }
        return idx !== Number(payload.index);
      });
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: updated })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "book_healer_session") {
      const reqDate = String(payload.fecha_sesion || "").trim().slice(0, 10);
      if (!reqDate || reqDate < today) {
        return NextResponse.json(
          { ok: false, error: "No se pueden agendar sesiones en fechas anteriores a hoy." },
          { status: 400 }
        );
      }
      let healerUserId = Number(payload.sanador_usuario_id || 0);
      if (!healerUserId) {
        const { data: firstHealer } = await supabaseAdmin
          .from("usuarios")
          .select("id")
          .eq("rol", "sanador")
          .limit(1)
          .maybeSingle();
        healerUserId = firstHealer?.id || 1;
      }

      const reqMod = payload.modalidad === "presencial" ? "presencial" : "online";
      const availCheck = await validateHealerSlotAvailability({
        healerUserId,
        fechaSesion: String(payload.fecha_sesion || ""),
        hora: payload.hora ? String(payload.hora) : undefined,
        modalidad: reqMod,
      });
      if (!availCheck.ok) {
        return NextResponse.json(
          { ok: false, error: availCheck.error },
          { status: availCheck.status }
        );
      }

      const rawHora = String(payload.hora || "").trim();
      const baseLugar =
        String(payload.enlace_o_lugar || "").trim() ||
        "Sesión con Sanador · Love Heals Effect";
      const enlaceFinal =
        rawHora && !baseLugar.includes(rawHora)
          ? `${baseLugar} · ${rawHora}`
          : baseLugar;

      const { data: conflictingRows } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("sanador_usuario_id", healerUserId)
        .eq("fecha_sesion", payload.fecha_sesion)
        .in("estado_cita", ["programada", "reprogramada"]);

      const realConflict = (conflictingRows || []).find(
        (r: any) => !/\[CIRCLE:\d+\]/i.test(String(r.enlace_o_lugar || ""))
      );

      if (realConflict) {
        if (Number(realConflict.ficha_paciente_id) === Number(ficha.id)) {
          const createdMs = realConflict.creado_en
            ? new Date(realConflict.creado_en).getTime()
            : 0;
          if (createdMs && Date.now() - createdMs < 20_000) {
            return NextResponse.json({
              ok: true,
              session: realConflict,
              deduplicated: true,
            });
          }
          return NextResponse.json(
            { ok: false, error: "Ya tienes una cita reservada en esa misma fecha y hora." },
            { status: 409 }
          );
        }
        return NextResponse.json(
          {
            ok: false,
            error:
              "Ese horario ya está reservado con este sanador. Por favor elige otra hora disponible.",
          },
          { status: 409 }
        );
      }

      const rawSesNote = String(payload.notas || payload.mensaje || "").trim();
      const sesTrad = rawSesNote
        ? await buildSesionSanadorTraducciones(
          { transcripcion_o_notas: rawSesNote },
          null,
          hintLang
        )
        : {};

      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .insert({
          ficha_paciente_id: ficha.id,
          sanador_usuario_id: healerUserId,
          reservado_por_usuario_id: user.id,
          asistente_rol: payload.rol_asistente || "paciente",
          modalidad: payload.modalidad || "online",
          fecha_sesion: payload.fecha_sesion,
          es_sesion_gratuita_mensual: true,
          enlace_o_lugar: enlaceFinal,
          transcripcion_o_notas: rawSesNote,
          ...(rawSesNote ? { traducciones: sesTrad } : {}),
          estado_cita: "programada",
        })
        .select("*")
        .single();

      if (insErr) {
        return NextResponse.json(
          { ok: false, error: insErr.message || "No se pudo guardar la reserva" },
          { status: 400 }
        );
      }

      if (inserted?.id) {
        await syncSessionToGoogleParticipants({
          sessionId: inserted.id,
          participantUserIds: resolveSessionParticipantIds({
            asistenteRol: inserted.asistente_rol,
            patientUserId: ficha.paciente_usuario_id,
            caregiverUserId: ficha.cuidador_usuario_id,
            healerUserId,
          }),
          title: enlaceFinal.split(" | ")[0] || "Sesión con Sanador · Love Heals Effect",
          description: payload.notas || payload.mensaje || "",
          location: enlaceFinal,
          fecha: String(payload.fecha_sesion || today),
          hora: rawHora || undefined,
          mode: "upsert",
        }).catch(() => { });

        await notifyBookingInWhatsAppChat({
          sessionId: inserted.id,
          requesterUserId: user.id,
          requesterName: user.nombre || ficha.nombre_paciente || "Paciente",
          requesterRole: "paciente",
          healerUserId,
          fechaSesion: String(payload.fecha_sesion || today),
          modalidad: String(payload.modalidad || "online"),
          note: rawSesNote,
        }).catch(() => { });
      }

      return NextResponse.json({ ok: true, session: inserted });
    }

    if (action === "rsvp_healing_circle") {
      const circleId = Number(payload.circleId);
      if (!circleId) {
        return NextResponse.json({ ok: false, error: "Evento inválido" }, { status: 400 });
      }
      const { data: circle } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("*")
        .eq("id", circleId)
        .maybeSingle();
      if (!circle) {
        return NextResponse.json({ ok: false, error: "Encuentro no encontrado" }, { status: 404 });
      }

      const tag = `[CIRCLE:${circle.id}]`;
      const { data: existingList } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", ficha.id);
      const already = (existingList || []).find(
        (s: any) => s.estado_cita !== "cancelada" && String(s.enlace_o_lugar || "").includes(tag)
      );
      if (already) {
        return NextResponse.json({ ok: true, session: already, alreadyRegistered: true });
      }

      const asistenteRol =
        payload.asistente_rol === "ambos" ? "ambos" : "paciente";
      const meetLink = circle.media_url || "";
      const eventDate = circle.fecha_evento || new Date().toISOString();
      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .insert({
          ficha_paciente_id: ficha.id,
          sanador_usuario_id: circle.sanador_usuario_id || 1,
          reservado_por_usuario_id: user.id,
          asistente_rol: asistenteRol,
          modalidad: "online",
          fecha_sesion: eventDate,
          es_sesion_gratuita_mensual: true,
          enlace_o_lugar: `${tag} ${circle.titulo_es}${meetLink ? ` | ${meetLink}` : ""}`,
          estado_cita: "programada",
        })
        .select("*")
        .single();

      if (insErr) {
        return NextResponse.json({ ok: false, error: insErr.message }, { status: 400 });
      }

      const fmt = new Date(eventDate).toLocaleString("es-ES", {
        weekday: "long",
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
      });

      let companionName = "";
      let companionEmail = "";
      if (asistenteRol === "ambos") {
        if (ficha.cuidador_usuario_id) {
          const { data: cgUser } = await supabaseAdmin
            .from("usuarios")
            .select("nombre, correo")
            .eq("id", ficha.cuidador_usuario_id)
            .maybeSingle();
          if (cgUser?.correo) {
            companionName = cgUser.nombre || "Tu cuidador";
            companionEmail = cgUser.correo;
          }
        }
        if (!companionEmail && ficha.correo_invitacion_cuidador) {
          companionEmail = String(ficha.correo_invitacion_cuidador).trim();
          companionName = "Tu cuidador";
        }
      }

      const hostLabel = circle.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
      await sendHealingCircleConfirmationEmail({
        userName: user.nombre,
        userEmail: user.correo,
        circleTitle: circle.titulo_es,
        circleDescription: circle.descripcion_es,
        eventDateFormatted: fmt,
        meetingLink: meetLink,
        hostName: hostLabel,
        attendingTogether: asistenteRol === "ambos",
        companionName: companionEmail ? companionName : undefined,
      });

      if (
        asistenteRol === "ambos" &&
        companionEmail &&
        companionEmail.toLowerCase() !== String(user.correo || "").toLowerCase()
      ) {
        await sendHealingCircleCompanionEmail({
          companionName,
          companionEmail,
          inviterName: user.nombre,
          inviterRoleLabel: "paciente",
          circleTitle: circle.titulo_es,
          circleDescription: circle.descripcion_es,
          eventDateFormatted: fmt,
          meetingLink: meetLink,
          hostName: hostLabel,
        });
      }

      if (inserted?.id) {
        const gParticipants =
          asistenteRol === "ambos"
            ? [ficha.paciente_usuario_id, ficha.cuidador_usuario_id]
            : [ficha.paciente_usuario_id];
        await syncSessionToGoogleParticipants({
          sessionId: inserted.id,
          participantUserIds: gParticipants,
          title: circle.titulo_es || "Love Circle · Love Heals Effect",
          description: circle.descripcion_es || "",
          location: meetLink || "Zoom · Love Heals Effect",
          fecha: String(eventDate),
          mode: "upsert",
        }).catch(() => { });
      }

      return NextResponse.json({ ok: true, session: inserted, meetingLink: meetLink });
    }

    if (action === "cancel_circle_rsvp") {
      const circleId = Number(payload.circleId);
      const tag = `[CIRCLE:${circleId}]`;
      const { data: rows } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("id, enlace_o_lugar")
        .eq("ficha_paciente_id", ficha.id);
      for (const r of rows || []) {
        if (String(r.enlace_o_lugar || "").includes(tag)) {
          await supabaseAdmin
            .from("citas_y_bitacora_sanador")
            .update({ estado_cita: "cancelada" })
            .eq("id", r.id);
          await syncSessionToGoogleParticipants({
            sessionId: r.id,
            participantUserIds: [
              ficha.paciente_usuario_id,
              ficha.cuidador_usuario_id,
            ],
            title: "Love Circle cancelado",
            fecha: today,
            mode: "delete",
          }).catch(() => { });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "reschedule_healer_session") {
      if (payload.fecha_sesion) {
        const reqDate = String(payload.fecha_sesion).trim().slice(0, 10);
        if (reqDate < today) {
          return NextResponse.json(
            { ok: false, error: "No se pueden reprogramar sesiones a fechas anteriores a hoy." },
            { status: 400 }
          );
        }
      }
      if (payload.id) {
        if (payload.fecha_sesion) {
          const { data: existingSes } = await supabaseAdmin
            .from("citas_y_bitacora_sanador")
            .select("id, sanador_usuario_id, modalidad, enlace_o_lugar")
            .eq("id", Number(payload.id))
            .maybeSingle();
          if (
            existingSes &&
            !/\[CIRCLE:\d+\]/i.test(String(existingSes.enlace_o_lugar || ""))
          ) {
            const check = await validateHealerSlotAvailability({
              healerUserId: Number(existingSes.sanador_usuario_id || 1),
              fechaSesion: String(payload.fecha_sesion),
              hora: payload.hora ? String(payload.hora) : undefined,
              modalidad:
                (payload.modalidad || existingSes.modalidad) === "presencial"
                  ? "presencial"
                  : "online",
              excludeSessionId: Number(payload.id),
            });
            if (!check.ok) {
              return NextResponse.json(
                { ok: false, error: check.error },
                { status: check.status }
              );
            }
          }
        }
        const patch: Record<string, any> = {
          estado_cita: "programada",
        };
        if (payload.fecha_sesion) patch.fecha_sesion = payload.fecha_sesion;
        if (payload.hora !== undefined) patch.hora = payload.hora;
        if (payload.enlace_o_lugar !== undefined) patch.enlace_o_lugar = payload.enlace_o_lugar;
        if (payload.modalidad !== undefined) patch.modalidad = payload.modalidad;
        if (payload.notas !== undefined) patch.transcripcion_o_notas = payload.notas;

        const { data: updatedSes } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update(patch)
          .eq("id", Number(payload.id))
          .select("*")
          .maybeSingle();

        if (updatedSes) {
          await syncSessionToGoogleParticipants({
            sessionId: updatedSes.id,
            participantUserIds: resolveSessionParticipantIds({
              asistenteRol: updatedSes.asistente_rol,
              patientUserId: ficha.paciente_usuario_id,
              caregiverUserId: ficha.cuidador_usuario_id,
              healerUserId: updatedSes.sanador_usuario_id,
            }),
            title:
              String(updatedSes.enlace_o_lugar || "Sesión con Sanador").split(" | ")[0],
            description: updatedSes.transcripcion_o_notas || "",
            location: updatedSes.enlace_o_lugar || "Love Heals Effect",
            fecha: String(updatedSes.fecha_sesion || today),
            hora: payload.hora || undefined,
            mode: "upsert",
          }).catch(() => { });

          if (updatedSes.sanador_usuario_id) {
            await notifyBookingInWhatsAppChat({
              sessionId: updatedSes.id,
              requesterUserId: user.id,
              requesterName: user.nombre || ficha.nombre_paciente || "Paciente",
              requesterRole: "paciente",
              healerUserId: Number(updatedSes.sanador_usuario_id),
              fechaSesion: String(updatedSes.fecha_sesion || today),
              modalidad: String(updatedSes.modalidad || "online"),
              note: String(updatedSes.transcripcion_o_notas || ""),
              isReschedule: true,
            }).catch(() => { });
          }
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "cancel_healer_session") {
      if (payload.id) {
        const { data: sesRow } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .select("id, sanador_usuario_id")
          .eq("id", Number(payload.id))
          .maybeSingle();

        await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .delete()
          .eq("id", Number(payload.id));

        if (sesRow) {
          await syncSessionToGoogleParticipants({
            sessionId: sesRow.id,
            participantUserIds: [
              ficha.paciente_usuario_id,
              ficha.cuidador_usuario_id,
              sesRow.sanador_usuario_id,
            ],
            title: "Sesión cancelada",
            fecha: today,
            mode: "delete",
          }).catch(() => { });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "update_medical_appointment") {
      if (payload.fecha) {
        const reqDate = String(payload.fecha).trim().slice(0, 10);
        if (reqDate < today) {
          return NextResponse.json(
            { ok: false, error: "No se pueden reprogramar citas a fechas anteriores a hoy." },
            { status: 400 }
          );
        }
      }
      const base = Array.isArray(ficha.citas_medicas) ? [...ficha.citas_medicas] : [];
      const idx = Number(payload.index);
      if (!Number.isInteger(idx) || !base[idx]) {
        return NextResponse.json(
          { ok: false, error: "No se encontró la cita médica para reprogramar." },
          { status: 404 }
        );
      }
      const nextAppt: any = await enrichAppointmentBilingue(
        {
          ...base[idx],
          titulo: payload.titulo ?? base[idx].titulo,
          fecha: payload.fecha || base[idx].fecha,
          hora: payload.hora ?? base[idx].hora,
          lugar: payload.lugar ?? base[idx].lugar,
          notas: payload.notas ?? base[idx].notas,
        },
        base[idx],
        hintLang
      );
      try {
        const gcalEventMap = await syncMedicalApptToGoogle({
          ficha,
          appt: nextAppt,
          mode: "upsert",
        });
        if (Object.keys(gcalEventMap).length > 0) {
          nextAppt.gcalEventMap = gcalEventMap;
        }
      } catch { }
      base[idx] = nextAppt;
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: base })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true, items: base });
    }

    if (action === "add_contact") {
      const current = Array.isArray(ficha.contactos_personales)
        ? ficha.contactos_personales
        : [];
      const newContact = await enrichContactBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          rol:
            payload.rol ||
            (hintLang === "es" ? "Oncólogo / Médico" : "Oncologist / Physician"),
          telefono: payload.telefono || "",
          correo: payload.correo || "",
          clinica: payload.clinica || "",
          notas: payload.notas || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newContact];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ contactos_personales: updated })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_contact") {
      const current = Array.isArray(ficha.contactos_personales)
        ? [...ficha.contactos_personales]
        : [];
      const idx = Number(payload.index);
      if (current[idx]) {
        current[idx] = await enrichContactBilingue(
          {
            ...current[idx],
            nombre: payload.nombre ?? current[idx].nombre,
            rol: payload.rol ?? current[idx].rol,
            telefono: payload.telefono ?? current[idx].telefono,
            correo: payload.correo ?? current[idx].correo,
            clinica: payload.clinica ?? current[idx].clinica ?? "",
            notas: payload.notas ?? current[idx].notas ?? "",
          },
          current[idx],
          hintLang
        );
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ contactos_personales: current })
          .eq("id", ficha.id);
      }
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_contact") {
      const current = Array.isArray(ficha.contactos_personales)
        ? ficha.contactos_personales
        : [];
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ contactos_personales: updated })
        .eq("id", ficha.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "invite_caregiver") {
      const caregiverEmail = (payload.correo || "").toLowerCase().trim();
      const caregiverName = (payload.nombre || "Familiar").trim();
      if (!caregiverEmail) {
        return NextResponse.json(
          { ok: false, error: "Ingresa el correo de tu cuidador" },
          { status: 400 }
        );
      }

      await supabaseAdmin
        .from("ficha_paciente")
        .update({ correo_invitacion_cuidador: caregiverEmail })
        .eq("id", ficha.id);

      const origin =
        req.headers.get("origin") ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000";

      const token = createInvitationToken({
        fichaId: ficha.id,
        targetEmail: caregiverEmail,
        targetRole: "cuidador",
        inviterName: user.nombre,
      });

      const inviteLink = `${origin}/auth/registro?token=${token}&rol=cuidador`;
      await sendCaregiverInvitationEmail({
        patientName: user.nombre,
        caregiverEmail,
        caregiverName,
        inviteLink,
      });

      return NextResponse.json({ ok: true, inviteLink });
    }

    if (action === "create_ticket") {
      const tkTrad = await buildTicketTraducciones(
        {
          asunto: payload.asunto || "",
          descripcion: payload.descripcion || "",
        },
        null,
        hintLang
      );
      const { data: ticket } = await supabaseAdmin
        .from("tickets_feedback")
        .insert({
          usuario_id: user.id,
          rol_usuario: "paciente",
          tipo: payload.tipo || "feedback",
          asunto: payload.asunto,
          descripcion: payload.descripcion,
          traducciones: tkTrad,
          estado: "abierto",
        })
        .select("*")
        .single();

      return NextResponse.json({ ok: true, ticket });
    }

    return NextResponse.json(
      { ok: false, error: "Acción no reconocida" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error en PATCH /api/paciente/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "No se pudo guardar el cambio" },
      { status: 500 }
    );
  }
}



/**
 * POST = funciones de PONO IA para la paciente:
 * ai_briefing · ai_recommend · ai_structure · ai_consult_summary
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = body.action;
    const payload = body.payload || {};
    const lang: "es" | "en" = payload.locale === "en" ? "en" : "es";
    const today = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.today))
      ? String(payload.today)
      : new Date().toLocaleDateString("en-CA");

    const { user, ficha } = await resolvePatientAndFicha(req);
    if (!user || !ficha) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como paciente" },
        { status: 401 }
      );
    }

    const loadResources = async () => {
      const { data } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("*");
      const rows = Array.isArray(data) ? data : [];
      const db = rows.filter(
        (r) =>
          (r.tipo_registro === "contenido" || r.tipo_registro === "workshop") &&
          r.nivel !== "__CAT_RECURSO__" &&
          r.nivel !== "__WEB_CMS__" &&
          !String(r.nivel || "").startsWith("__") &&
          (r.publico_objetivo === "paciente" || r.publico_objetivo === "ambos") &&
          esRecursoVigenteParaUsuario(r)
      );
      return db;
    };

    const loadSessions = async () => {
      const { data } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", ficha.id);
      return Array.isArray(data) ? data : [];
    };

    // La línea de tiempo incluye las sesiones completadas con sanadores
    const buildTimeline = (sessions: any[]) => {
      const manual = Array.isArray(ficha.bitacora_clinica)
        ? ficha.bitacora_clinica
        : [];
      const fromSessions = sessions
        .filter(
          (s) =>
            s.estado_cita === "completada" &&
            (s.estado_observado_paciente || s.recomendaciones_dadas)
        )
        .map((s) => ({
          id: `ses-${s.id}`,
          fecha: String(s.fecha_sesion).slice(0, 10),
          tipo: "sanador",
          titulo: s.enlace_o_lugar,
          detalle: [s.estado_observado_paciente, s.recomendaciones_dadas]
            .filter(Boolean)
            .join(" · "),
          medico: "",
          etiquetas: [],
          origen: "auto",
        }));
      return [...manual, ...fromSessions];
    };

    if (action === "ai_recommend") {
      const resources = await loadResources();
      const result = await aiRecommend({
        mood: String(payload.mood || "tranquila"),
        note: String(payload.note || ""),
        resources,
        lang,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "ai_structure") {
      const text = String(payload.text || "").trim();
      if (text.length < 3) {
        return NextResponse.json(
          { ok: false, error: "Cuéntame un poco más para poder organizarlo" },
          { status: 400 }
        );
      }
      const entry = await aiStructureEntry({ text, lang, today });
      return NextResponse.json({ ok: true, entry });
    }

    if (action === "ai_consult_summary") {
      const sessions = await loadSessions();
      let caregiverName: string | null = null;
      if (ficha.cuidador_usuario_id) {
        const { data: c } = await supabaseAdmin
          .from("usuarios")
          .select("nombre")
          .eq("id", ficha.cuidador_usuario_id)
          .maybeSingle();
        caregiverName = c?.nombre || null;
      }
      const result = await aiConsultSummary({
        audience: payload.audience === "sanador" ? "sanador" : "medico",
        ficha,
        timeline: buildTimeline(sessions),
        caregiverName,
        lang,
        today,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "ai_briefing") {
      const [resources, sessions] = await Promise.all([
        loadResources(),
        loadSessions(),
      ]);
      const result = await aiBriefing({
        name: String(user.nombre || "").split(" ")[0],
        ficha,
        sessions,
        timeline: buildTimeline(sessions),
        resources,
        lastMood: payload.lastMood || null,
        lang,
        today,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json(
      { ok: false, error: "Acción de IA no reconocida" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error en POST /api/paciente/dashboard (IA):", error);
    return NextResponse.json(
      { ok: false, error: "PONO IA no pudo responder en este momento" },
      { status: 500 }
    );
  }
}
