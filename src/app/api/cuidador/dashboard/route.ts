import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { notifyBookingInWhatsAppChat } from "@/lib/chat-repository";
import {
  comparePassword,
  createInvitationToken,
  hashPassword,
  SESSION_COOKIE_NAME,
  verifyRoleSessionFromCookies,
  verifySessionToken,
} from "@/lib/auth";
import {
  sendHealingCircleCompanionEmail,
  sendHealingCircleConfirmationEmail,
  sendPatientInvitationEmail,
} from "@/lib/email";
import { validatePassword } from "@/lib/validation";
import { validateHealerSlotAvailability } from "@/lib/validar-disponibilidad-sanador";
import { deleteLocalDocument } from "@/lib/local-documents";
import { deleteFromR2 } from "@/lib/almacenamiento-nube";
import {
  aiBriefing,
  aiConsultSummary,
  aiRecommend,
  aiStructureEntry,
} from "@/lib/pono-ai";
import { esRecursoVigenteParaUsuario } from "@/lib/eventos-vigencia";
import {
  consolidarDiasCerradosHidratacion,
  vasosALitrosNumero,
} from "@/lib/hidratacion-diaria";
import {
  resolveSessionParticipantIds,
  syncMedicalApptToGoogle,
  syncSessionToGoogleParticipants,
} from "@/lib/google-calendar";
import {
  buildFichaCuidadorTraducciones,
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

const DEFAULT_CAREGIVER_RESOURCES = [
  {
    id: 301,
    tipo_registro: "workshop",
    tipo_contenido: "love_circle",
    titulo_es: "Love Circle for Caregivers · Grupo de Soporte con Omar Melero",
    titulo_en: "Love Circle for Caregivers · Support Group with Omar Melero",
    descripcion_es:
      "Espacio semanal gratuito para familiares y cuidadores: desahogo seguro, herramientas prácticas y fortaleza compartida (Zoom y Honolulu).",
    descripcion_en:
      "Free weekly space for family members and caregivers: safe sharing, practical tools, and shared strength (Zoom & Honolulu).",
    media_url: "https://zoom.us",
    imagen_url: "/img/love-circle.jpg",
    duracion: "60 min",
    instructor: "Omar Melero",
    nivel: "Comunidad en Vivo",
    categoria_doc: "support_free",
    fecha_evento: "2026-11-23T19:00:00Z",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
  {
    id: 302,
    tipo_registro: "contenido",
    tipo_contenido: "guia_autocuidado",
    titulo_es: "Guía de Cocina y Alimentación Suave para Días de Quimioterapia",
    titulo_en: "Gentle Cooking & Nutrition Guide for Chemotherapy Days",
    descripcion_es:
      "Recetas fáciles de preparar en casa: caldos minerales, batidos alcalinos y comidas que calman las náuseas sin olores fuertes.",
    descripcion_en:
      "Easy home recipes: mineral broths, alkaline smoothies, and meals that soothe nausea without strong odors.",
    media_url: "#guia-cocina-cuidador",
    imagen_url: "/img/healthy-cooking.jpg",
    duracion: "12 min",
    instructor: "Dra. Maya Lin & Kelsie",
    nivel: "Nutrición Familiar",
    categoria_doc: "support_free",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
  {
    id: 303,
    tipo_registro: "contenido",
    tipo_contenido: "meditacion_audio",
    titulo_es: "Autorregulación en 8 Minutos: Soltar el Agotamiento del Cuidador",
    titulo_en: "8-Minute Self-Regulation: Releasing Caregiver Burnout",
    descripcion_es:
      "Meditación guiada por Omar para recuperar tu centro emocional, bajar el cortisol y descansar mejor por la noche.",
    descripcion_en:
      "Guided meditation by Omar to regain your emotional center, lower cortisol, and sleep better at night.",
    media_url: "https://open.spotify.com",
    imagen_url: "/img/meditation-calm.jpg",
    duracion: "8 min",
    instructor: "Omar Melero",
    nivel: "Calma Rápida",
    categoria_doc: "support_free",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
  {
    id: 304,
    tipo_registro: "contenido",
    tipo_contenido: "guia_autocuidado",
    titulo_es: "Gestión Preventiva y Síntomas Nocturnos en Cáncer de Mama",
    titulo_en: "Preventive Care & Nighttime Symptom Guide in Breast Cancer",
    descripcion_es:
      "Qué tener listo en la mesa de noche, cuándo llamar al oncólogo y cómo acompañar el dolor o el insomnio sin angustiarte.",
    descripcion_en:
      "What to keep by the bedside, when to call the oncologist, and how to support pain or insomnia calmly.",
    media_url: "#guia-preventiva",
    imagen_url: "/img/bam-movement.jpg",
    duracion: "15 min",
    instructor: "Kelsie Reynolds",
    nivel: "Guía Esencial",
    categoria_doc: "support_free",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
  {
    id: 305,
    tipo_registro: "workshop",
    tipo_contenido: "workshop",
    titulo_es: "Tapping EFT para Soltar la Culpa y la Sobrecarga del Cuidador",
    titulo_en: "EFT Tapping to Release Caregiver Guilt & Overwhelm",
    descripcion_es:
      "Práctica guiada de puntos meridianos para aprender a delegar, respirar y sostener a tu ser querido desde la serenidad.",
    descripcion_en:
      "Guided EFT tapping to release burden and care for yourself while supporting your loved one.",
    media_url: "https://youtube.com",
    imagen_url: "/img/tapping-eft.jpg",
    duracion: "15 min",
    instructor: "Omar Melero",
    nivel: "Regulación Emocional",
    categoria_doc: "support_free",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
  {
    id: 306,
    tipo_registro: "workshop",
    tipo_contenido: "workshop",
    titulo_es: "Retiro de Resiliencia y Cuencos en Honolulu (O'ahu)",
    titulo_en: "In-Person Honolulu Workshop: Resilience & Sound Bowls Retreat",
    descripcion_es:
      "Encuentro presencial de medio día en O'ahu con Omar y Kelsie para cuidadores y parejas. Terapia de sonido y relajación profunda.",
    descripcion_en:
      "In-person retreat in Oahu with Omar and Kelsie. Sound therapy and deep nervous system recovery.",
    media_url: "https://lovehealseffect.com/retreats",
    imagen_url: "/img/sound-healing.jpg",
    duracion: "3 horas",
    instructor: "Omar Melero & Kelsie Reynolds",
    nivel: "Presencial Hawái",
    categoria_doc: "support_free",
    fecha_evento: "2026-12-12T19:00:00Z",
    publico_objetivo: "cuidador",
    es_gratuito: true,
    costo_usd: 0,
  },
];

const DEFAULT_HEALERS = [
  {
    id: 102,
    sanador_usuario_id: 3,
    tipo_registro: "perfil_sanador",
    especialidad: "Omar Melero · Integrative Coach & Caregiver Circle Lead",
    short_bio_es:
      "Cofundador de Love Heals Effect. Especialista en acompañamiento a cuidadores, resiliencia familiar, regulación del sistema nervioso y meditación.",
    short_bio_en:
      "Co-founder of Love Heals Effect. Specialist in caregiver support, family resilience, nervous system regulation, and meditation.",
    tarifa_hora_usd: 85,
    modalidades: "ambas",
  },
  {
    id: 101,
    sanador_usuario_id: 3,
    tipo_registro: "perfil_sanador",
    especialidad: "Kelsie Reynolds · Holistic Breast Cancer Coach & BAM",
    short_bio_es:
      "Cofundadora de Love Heals Effect en Honolulu. Especialista en acompañamiento emocional para pacientes, Body Awareness Movement (BAM) y sesiones conjuntas.",
    short_bio_en:
      "Co-founder of Love Heals Effect in Honolulu. Specialist in emotional accompaniment for patients, BAM, and joint family sessions.",
    tarifa_hora_usd: 85,
    modalidades: "ambas",
  },
];

async function resolveCaregiverAndFichas(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "cuidador");

  let user: any = null;

  if (session?.userId) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, nombre, correo, telefono, rol, nivel_suscripcion, idioma_preferido, estado"
      )
      .eq("id", session.userId)
      .maybeSingle();
    if (data && data.rol === "cuidador") {
      user = data;
    }
  }

  if (!user || user.rol !== "cuidador") {
    return { user: null, fichaPaciente: null, fichaCuidador: null };
  }

  // 1. Buscar la ficha_paciente vinculada a este cuidador (o la primera ficha disponible en modo demo)
  let { data: fichaPaciente } = await supabaseAdmin
    .from("ficha_paciente")
    .select("*")
    .eq("cuidador_usuario_id", user.id)
    .maybeSingle();

  if (!fichaPaciente) {
    const { data: firstFicha } = await supabaseAdmin
      .from("ficha_paciente")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (firstFicha) {
      fichaPaciente = firstFicha;
    } else {
      const { data: createdFicha } = await supabaseAdmin
        .from("ficha_paciente")
        .insert({
          nombre_familia: "Familia Kalani",
          cuidador_usuario_id: user.id,
          nombre_paciente: "Elena Kalani",
          correo_invitacion_paciente: "paciente@loveheals.com",
          etapa_actual: "tratamiento_activo",
          registrado_por: "cuidador",
        })
        .select("*")
        .single();
      fichaPaciente = createdFicha;
    }
  }

  // 2. Buscar o crear la ficha propia del cuidador (ficha_cuidador)
  let { data: fichaCuidador } = await supabaseAdmin
    .from("ficha_cuidador")
    .select("*")
    .eq("cuidador_usuario_id", user.id)
    .maybeSingle();

  if (!fichaCuidador && fichaPaciente) {
    const { data: createdFc } = await supabaseAdmin
      .from("ficha_cuidador")
      .insert({
        cuidador_usuario_id: user.id,
        ficha_paciente_id: fichaPaciente.id,
        relacion_familiar: "Familiar / Acompañante",
        nivel_experiencia: "Inicial",
        habitos_autocuidado: "",
        horarios_disponibles: "",
        areas_de_interes: "",
        estado_vinculo: fichaPaciente.paciente_usuario_id
          ? "vinculado"
          : "pendiente",
        bienestar_diario: { [`_welcome_pending_${user.id}`]: true },
      })
      .select("*")
      .single();

    fichaCuidador = createdFc || {
      id: 1,
      cuidador_usuario_id: user.id,
      ficha_paciente_id: fichaPaciente.id,
      relacion_familiar: "Familiar / Acompañante",
      nivel_experiencia: "Inicial",
      habitos_autocuidado: "",
      horarios_disponibles: "",
      areas_de_interes: "",
      estado_vinculo: "vinculado",
    };
  }

  return { user, fichaPaciente, fichaCuidador };
}

export async function GET(req: NextRequest) {
  try {
    const { user, fichaPaciente, fichaCuidador } =
      await resolveCaregiverAndFichas(req);
    if (!user || !fichaPaciente) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como cuidador" },
        { status: 401 }
      );
    }

    // Consultas secundarias en paralelo para máxima velocidad
    const [pUserRes, sessionsDataRes, ticketsDataRes, contentsRes, healerUsersRes] = await Promise.all([
      fichaPaciente?.paciente_usuario_id
        ? supabaseAdmin
          .from("usuarios")
          .select("nombre, correo, telefono")
          .eq("id", fichaPaciente.paciente_usuario_id)
          .maybeSingle()
        : Promise.resolve({ data: null }),
      supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", fichaPaciente.id),
      supabaseAdmin
        .from("tickets_feedback")
        .select("*")
        .eq("usuario_id", user.id),
      supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      supabaseAdmin.from("usuarios").select("id, nombre").eq("rol", "sanador"),
    ]);

    // Información de la paciente vinculada
    let patientInfo = {
      linked: Boolean(fichaPaciente?.paciente_usuario_id),
      nombre: fichaPaciente?.nombre_paciente || "Paciente",
      correo: fichaPaciente?.correo_invitacion_paciente || "",
      telefono: "",
    };

    const pUser = pUserRes?.data;
    if (pUser) {
      patientInfo = {
        linked: true,
        nombre: pUser.nombre,
        correo: pUser.correo,
        telefono: pUser.telefono || "",
      };
    }

    // Sesiones con sanadores de la célula familiar
    const sessionsData = sessionsDataRes?.data;
    const healerSessions = Array.isArray(sessionsData) ? sessionsData : [];

    // Tickets del cuidador
    const ticketsData = ticketsDataRes?.data;
    const tickets = Array.isArray(ticketsData) ? ticketsData : [];

    // Sanadores y recursos publicados para cuidador o ambos
    const contentRows = Array.isArray(contentsRes?.data) ? contentsRes.data : [];
    const healerUsers = Array.isArray(healerUsersRes?.data) ? healerUsersRes.data : [];
    const healerNameById = new Map<number, string>();
    healerUsers.forEach((u: any) => {
      if (u?.id && u?.nombre) healerNameById.set(Number(u.id), String(u.nombre));
    });
    const dbHealers = contentRows
      .filter((r) => r.tipo_registro === "perfil_sanador")
      .map((h: any) => ({
        ...h,
        healerName: healerNameById.get(Number(h.sanador_usuario_id)) || "",
      }));
    const dbResources = contentRows
      .filter(
        (r) =>
          (r.tipo_registro === "contenido" || r.tipo_registro === "workshop") &&
          r.nivel !== "__CAT_RECURSO__" &&
          r.nivel !== "__WEB_CMS__" &&
          !String(r.nivel || "").startsWith("__") &&
          (r.publico_objetivo === "cuidador" || r.publico_objetivo === "ambos") &&
          esRecursoVigenteParaUsuario(r)
      )
      .sort((a: any, b: any) => Number(b.id || 0) - Number(a.id || 0))
      .map((r: any) => ({
        ...r,
        instructor:
          r.instructor ||
          healerNameById.get(Number(r.sanador_usuario_id)) ||
          "Love Heals Effect",
      }));
    const mergedResources = dbResources;
    const resourceCategories = contentRows.filter(
      (r) => r.nivel === "__CAT_RECURSO__" || r.tipo_registro === "categoria_recurso"
    );

    const todayLocal = new Date().toLocaleDateString("en-CA");
    const { diary: consolidatedPatientDiary, changed: pDiaryChanged } =
      consolidarDiasCerradosHidratacion(fichaPaciente?.bienestar_diario, todayLocal);
    if (pDiaryChanged) {
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: consolidatedPatientDiary })
        .eq("id", fichaPaciente.id);
    }

    return NextResponse.json({
      ok: true,
      user,
      patientInfo,
      fichaCuidador: {
        ...fichaCuidador,
        bienestar_diario:
          fichaCuidador?.bienestar_diario &&
            typeof fichaCuidador.bienestar_diario === "object"
            ? fichaCuidador.bienestar_diario
            : {},
      },
      fichaPaciente: {
        ...fichaPaciente,
        bienestar_diario: consolidatedPatientDiary,
        bitacora_clinica: Array.isArray(fichaPaciente.bitacora_clinica)
          ? fichaPaciente.bitacora_clinica
          : [],
        suplementos: Array.isArray(fichaPaciente.suplementos)
          ? fichaPaciente.suplementos
          : [],
        medicamentos_y_horarios: Array.isArray(
          fichaPaciente.medicamentos_y_horarios
        )
          ? fichaPaciente.medicamentos_y_horarios
          : [],
        citas_medicas: Array.isArray(fichaPaciente.citas_medicas)
          ? fichaPaciente.citas_medicas.filter(
            (c: any) =>
              !(
                c?.gcalPrivate &&
                Number(c?.gcalOwnerId || 0) !== Number(user.id)
              )
          )
          : [],
        documentos_oncologo: Array.isArray(fichaPaciente.documentos_oncologo)
          ? fichaPaciente.documentos_oncologo
          : [],
        contactos_personales: Array.isArray(fichaPaciente.contactos_personales)
          ? fichaPaciente.contactos_personales
          : [],
      },
      healers: dbHealers.length > 0 ? dbHealers : DEFAULT_HEALERS,
      resources: mergedResources,
      resourceCategories,
      healerSessions,
      tickets,
    });
  } catch (error) {
    console.error("Error en GET /api/cuidador/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error cargando el panel del cuidador" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body;
    const { user, fichaPaciente, fichaCuidador } =
      await resolveCaregiverAndFichas(req);
    if (!user || !fichaPaciente) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como cuidador" },
        { status: 401 }
      );
    }

    const hintLang = resolveHintLocale(
      payload?.locale || req.cookies.get("lhe_lang")?.value || user.idioma_preferido
    );

    if (action === "mark_welcome_seen") {
      if (fichaCuidador?.id) {
        const curDiary: Record<string, any> =
          fichaCuidador.bienestar_diario &&
            typeof fichaCuidador.bienestar_diario === "object"
            ? { ...fichaCuidador.bienestar_diario }
            : {};
        curDiary[`_welcome_seen_${user.id}`] = true;
        curDiary[`_welcome_pending_${user.id}`] = false;
        await supabaseAdmin
          .from("ficha_cuidador")
          .update({ bienestar_diario: curDiary })
          .eq("id", fichaCuidador.id);
      }
      return NextResponse.json({ ok: true });
    }

    // Check-in diario del cuidador: ánimo y hábitos de autocuidado (clave = fecha)
    if (action === "update_daily") {
      const date = String(
        payload.date || new Date().toISOString().slice(0, 10)
      );
      const diary: Record<string, any> =
        fichaCuidador?.bienestar_diario &&
          typeof fichaCuidador.bienestar_diario === "object"
          ? { ...fichaCuidador.bienestar_diario }
          : {};
      const prev = diary[date] || {};
      const next: Record<string, any> = { ...prev };
      if (payload.mood !== undefined) next.mood = payload.mood;
      if (payload.habits) {
        next.habits = { ...(prev.habits || {}), ...payload.habits };
      }
      diary[date] = next;

      const keys = Object.keys(diary)
        .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
        .sort();
      if (keys.length > 120) {
        keys.slice(0, keys.length - 120).forEach((k) => delete diary[k]);
      }

      const { error } = await supabaseAdmin
        .from("ficha_cuidador")
        .update({ bienestar_diario: diary })
        .eq("id", fichaCuidador.id);

      if (error) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "No se pudo guardar. Ejecuta el ALTER TABLE de ficha_cuidador en database/schema.sql",
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "toggle_favorite_resource") {
      const resourceId = String(payload.resourceId || "");
      if (!resourceId || !fichaCuidador?.id) {
        return NextResponse.json({ ok: false, error: "ID inválido" }, { status: 400 });
      }
      const diary: Record<string, any> =
        fichaCuidador?.bienestar_diario && typeof fichaCuidador.bienestar_diario === "object"
          ? { ...fichaCuidador.bienestar_diario }
          : {};
      const state = diary._recursos_estado && typeof diary._recursos_estado === "object"
        ? { ...diary._recursos_estado }
        : { favorites: [], progress: {} };
      const favs: string[] = Array.isArray(state.favorites) ? [...state.favorites] : [];
      const exists = favs.includes(resourceId);
      state.favorites = exists ? favs.filter((id) => id !== resourceId) : [resourceId, ...favs];
      diary._recursos_estado = state;
      await supabaseAdmin.from("ficha_cuidador").update({ bienestar_diario: diary }).eq("id", fichaCuidador.id);
      return NextResponse.json({ ok: true, state });
    }

    if (action === "save_resource_progress") {
      const resourceId = String(payload.resourceId || "");
      if (!resourceId || !fichaCuidador?.id) {
        return NextResponse.json({ ok: false, error: "ID inválido" }, { status: 400 });
      }
      const diary: Record<string, any> =
        fichaCuidador?.bienestar_diario && typeof fichaCuidador.bienestar_diario === "object"
          ? { ...fichaCuidador.bienestar_diario }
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
      await supabaseAdmin.from("ficha_cuidador").update({ bienestar_diario: diary }).eq("id", fichaCuidador.id);
      return NextResponse.json({ ok: true, state });
    }

    // Agregar o eliminar entradas en la bitácora clínica compartida de la paciente
    if (action === "add_bitacora") {
      const today = new Date().toLocaleDateString("en-CA");
      const current = Array.isArray(fichaPaciente.bitacora_clinica)
        ? [...fichaPaciente.bitacora_clinica]
        : [];
      const newEntry = await enrichBitacoraEntryBilingue(
        {
          id: Date.now() + Math.floor(Math.random() * 1000),
          fecha: String(payload.fecha || today).slice(0, 10),
          tipo: payload.tipo || "nota",
          titulo: String(payload.titulo || "Caregiver note").slice(0, 120),
          detalle: payload.detalle || "",
          medico: payload.medico || "",
          lugar: payload.lugar || "",
          etiquetas: Array.isArray(payload.etiquetas) ? payload.etiquetas : [],
          origen: payload.origen === "ia" ? "ia" : "cuidador",
          creado_en: new Date().toISOString(),
        },
        null,
        hintLang
      );
      current.unshift(newEntry);
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: current.slice(0, 500) })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_bitacora") {
      const current = Array.isArray(fichaPaciente.bitacora_clinica)
        ? fichaPaciente.bitacora_clinica
        : [];
      const kept = current.filter((e: any) => e.id !== payload.id);
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: kept })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "update_patient_daily") {
      const todayLocal = new Date().toLocaleDateString("en-CA");
      const date = String(payload.date || todayLocal);
      const { diary: pDiary } = consolidarDiasCerradosHidratacion(
        fichaPaciente?.bienestar_diario,
        todayLocal
      );
      const prev = pDiary[date] || {};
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
        pDiary._water_goal = wGoal;
      }
      if (payload.sleep !== undefined) {
        const hrs = Math.max(0, Math.min(24, Math.round((Number(payload.sleep) || 0) * 2) / 2));
        next.sleep = hrs;
        next.sleepUpdatedAt = new Date().toISOString();
      }
      if (payload.sleepGoal !== undefined) {
        const sGoal = Math.max(4, Math.min(14, Number(payload.sleepGoal) || 8));
        next.sleepGoal = sGoal;
        pDiary._sleep_goal = sGoal;
      }
      if (payload.habits) {
        next.habits = { ...(prev.habits || {}), ...payload.habits };
      }
      pDiary[date] = next;
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: pDiary })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "update_bitacora") {
      const today = new Date().toLocaleDateString("en-CA");
      const current = Array.isArray(fichaPaciente.bitacora_clinica)
        ? [...fichaPaciente.bitacora_clinica]
        : [];
      const updated = await Promise.all(
        current.map(async (e: any) => {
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
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bitacora_clinica: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, timeline: updated });
    }

    if (action === "update_profile") {
      const nombre = String(payload.nombre ?? user.nombre ?? "").trim();
      if (!nombre) {
        return NextResponse.json(
          { ok: false, error: "El nombre no puede estar vacío" },
          { status: 400 }
        );
      }
      const updates: Record<string, any> = { nombre };
      if (payload.telefono !== undefined)
        updates.telefono = String(payload.telefono);
      if (payload.idioma === "es" || payload.idioma === "en") {
        updates.idioma_preferido = payload.idioma;
      }
      await supabaseAdmin.from("usuarios").update(updates).eq("id", user.id);

      if (payload.avatar_url !== undefined && fichaCuidador?.id) {
        const diaryObj: Record<string, any> =
          fichaCuidador.bienestar_diario &&
            typeof fichaCuidador.bienestar_diario === "object"
            ? { ...fichaCuidador.bienestar_diario }
            : {};
        diaryObj._profile_avatar = String(payload.avatar_url || "");
        await supabaseAdmin
          .from("ficha_cuidador")
          .update({ bienestar_diario: diaryObj })
          .eq("id", fichaCuidador.id);
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "change_password") {
      const { data: row } = await supabaseAdmin
        .from("usuarios")
        .select("id, password_hash")
        .eq("id", user.id)
        .maybeSingle();
      const okCurrent =
        row &&
        (await comparePassword(String(payload.actual || ""), row.password_hash));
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

    // 1. Actualizar perfil propio del cuidador (ficha_cuidador)
    if (action === "update_caregiver_profile") {
      if (payload.nombre) {
        await supabaseAdmin
          .from("usuarios")
          .update({
            nombre: String(payload.nombre).trim(),
            ...(payload.telefono !== undefined ? { telefono: String(payload.telefono) } : {}),
            ...(payload.idioma === "es" || payload.idioma === "en"
              ? { idioma_preferido: payload.idioma }
              : {}),
          })
          .eq("id", user.id);
      }
      const fcFields = {
        relacion_familiar:
          payload.relacion_familiar ?? fichaCuidador.relacion_familiar,
        nivel_experiencia:
          payload.nivel_experiencia ?? fichaCuidador.nivel_experiencia,
        habitos_autocuidado:
          payload.habitos_autocuidado ?? fichaCuidador.habitos_autocuidado,
        horarios_disponibles:
          payload.horarios_disponibles ?? fichaCuidador.horarios_disponibles,
        areas_de_interes:
          payload.areas_de_interes ?? fichaCuidador.areas_de_interes,
      };
      const fcPatch: Record<string, any> = {
        ...fcFields,
        traducciones: await buildFichaCuidadorTraducciones(
          fcFields,
          fichaCuidador,
          hintLang
        ),
      };
      if (payload.avatar_url !== undefined) {
        const diaryObj: Record<string, any> =
          fichaCuidador?.bienestar_diario &&
            typeof fichaCuidador.bienestar_diario === "object"
            ? { ...fichaCuidador.bienestar_diario }
            : {};
        diaryObj._profile_avatar = String(payload.avatar_url || "");
        fcPatch.bienestar_diario = diaryObj;
      }
      await supabaseAdmin
        .from("ficha_cuidador")
        .update(fcPatch)
        .eq("id", fichaCuidador.id);

      return NextResponse.json({ ok: true });
    }

    // 2. Actualizar etapa o ficha clínica de la paciente
    if (action === "update_patient_stage" || action === "update_stage") {
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ etapa_actual: payload.etapa_actual })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true });
    }

    if (
      action === "update_patient_medical_info" ||
      action === "update_medical_info"
    ) {
      const nextHistoria =
        payload.historia_medica ?? fichaPaciente.historia_medica;
      const nextAlergias = payload.alergias ?? fichaPaciente.alergias;
      const nextNutri =
        payload.datos_nutricionales ?? fichaPaciente.datos_nutricionales;
      const traducciones = await buildFichaPacienteTraducciones(
        {
          historia_medica: nextHistoria,
          alergias: nextAlergias,
          datos_nutricionales: nextNutri,
        },
        fichaPaciente,
        hintLang
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          nombre_familia: payload.nombre_familia ?? fichaPaciente.nombre_familia,
          historia_medica: nextHistoria,
          alergias: nextAlergias,
          datos_nutricionales: nextNutri,
          traducciones,
        })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true });
    }

    if (action === "add_medication") {
      const current = Array.isArray(fichaPaciente.medicamentos_y_horarios)
        ? [...fichaPaciente.medicamentos_y_horarios]
        : [];
      const horarios =
        Array.isArray(payload.horarios) && payload.horarios.length > 0
          ? payload.horarios
          : [payload.horario || "08:00 AM"];
      const newMed = await enrichMedicationBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          dosis: payload.dosis,
          horario: horarios.join(" · "),
          horarios,
          frecuencia: payload.frecuencia || "1x",
          repeticion: payload.repeticion || "todos",
          dias_semana: Array.isArray(payload.dias_semana)
            ? payload.dias_semana
            : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
          duracion_dias: payload.duracion_dias ? Number(payload.duracion_dias) : null,
          fecha_inicio:
            payload.fecha_inicio || new Date().toLocaleDateString("en-CA"),
          indicaciones: payload.indicaciones || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newMed];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_medication") {
      const current = Array.isArray(fichaPaciente.medicamentos_y_horarios)
        ? [...fichaPaciente.medicamentos_y_horarios]
        : [];
      const idx = Number(payload.index);
      if (idx >= 0 && idx < current.length) {
        const horarios =
          Array.isArray(payload.horarios) && payload.horarios.length > 0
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
            dias_semana: Array.isArray(payload.dias_semana)
              ? payload.dias_semana
              : current[idx].dias_semana || [
                "lun",
                "mar",
                "mie",
                "jue",
                "vie",
                "sab",
                "dom",
              ],
            duracion_dias:
              payload.duracion_dias !== undefined
                ? payload.duracion_dias
                  ? Number(payload.duracion_dias)
                  : null
                : current[idx].duracion_dias ?? null,
            indicaciones: payload.indicaciones ?? current[idx].indicaciones,
          },
          current[idx],
          hintLang
        );
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: current })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_medication") {
      const current = Array.isArray(fichaPaciente.medicamentos_y_horarios)
        ? [...fichaPaciente.medicamentos_y_horarios]
        : [];
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ medicamentos_y_horarios: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "add_supplement") {
      const current = Array.isArray(fichaPaciente.suplementos)
        ? [...fichaPaciente.suplementos]
        : [];
      const horarios =
        Array.isArray(payload.horarios) && payload.horarios.length > 0
          ? payload.horarios
          : [payload.horario || "01:00 PM"];
      const newSup = await enrichMedicationBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          dosis: payload.dosis,
          horario: horarios.join(" · "),
          horarios,
          frecuencia: payload.frecuencia || "1x",
          repeticion: payload.repeticion || "todos",
          dias_semana: Array.isArray(payload.dias_semana)
            ? payload.dias_semana
            : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
          duracion_dias: payload.duracion_dias ? Number(payload.duracion_dias) : null,
          fecha_inicio:
            payload.fecha_inicio || new Date().toLocaleDateString("en-CA"),
          indicaciones: payload.indicaciones || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newSup];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ suplementos: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_supplement") {
      const current = Array.isArray(fichaPaciente.suplementos)
        ? [...fichaPaciente.suplementos]
        : [];
      const idx = Number(payload.index);
      if (idx >= 0 && idx < current.length) {
        const horarios =
          Array.isArray(payload.horarios) && payload.horarios.length > 0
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
            dias_semana: Array.isArray(payload.dias_semana)
              ? payload.dias_semana
              : current[idx].dias_semana || [
                "lun",
                "mar",
                "mie",
                "jue",
                "vie",
                "sab",
                "dom",
              ],
            duracion_dias:
              payload.duracion_dias !== undefined
                ? payload.duracion_dias
                  ? Number(payload.duracion_dias)
                  : null
                : current[idx].duracion_dias ?? null,
            indicaciones: payload.indicaciones ?? current[idx].indicaciones,
          },
          current[idx],
          hintLang
        );
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ suplementos: current })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "delete_supplement") {
      const current = Array.isArray(fichaPaciente.suplementos)
        ? [...fichaPaciente.suplementos]
        : [];
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ suplementos: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "add_document") {
      const current = Array.isArray(fichaPaciente.documentos_oncologo)
        ? fichaPaciente.documentos_oncologo
        : [];
      const newDoc = await enrichDocumentBilingue(
        {
          id: Date.now(),
          titulo: payload.titulo,
          tipo:
            payload.tipo ||
            (hintLang === "es"
              ? "Receta / Nota Oncológica (Subido por Cuidador)"
              : "Oncology Prescription / Note (Uploaded by Caregiver)"),
          fecha: new Date().toISOString().slice(0, 10),
          notas: payload.notas || "",
          archivoNombre: payload.archivoNombre || "documento-paciente.pdf",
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
          subidoPor: "cuidador",
        },
        null,
        hintLang
      );
      const updated = [newDoc, ...current];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ documentos_oncologo: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "delete_document") {
      const current = Array.isArray(fichaPaciente.documentos_oncologo)
        ? fichaPaciente.documentos_oncologo
        : [];
      const targetDoc = current[payload.index];
      if (targetDoc?.archivoRuta?.startsWith("r2-private://") && targetDoc?.archivoStorageName) {
        await deleteFromR2({
          bucketType: "private",
          key: targetDoc.archivoStorageName,
        });
      } else if (targetDoc?.archivoStorageName) {
        await deleteLocalDocument(fichaPaciente.id, targetDoc.archivoStorageName);
      }
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ documentos_oncologo: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "mark_calendar_attendance") {
      const kind = payload.kind;
      const status = payload.status;
      if (kind === "med") {
        const current = Array.isArray(fichaPaciente.citas_medicas)
          ? [...fichaPaciente.citas_medicas]
          : [];
        const updated = current.map((c: any, idx: number) => {
          const matchById =
            payload.id !== undefined &&
            payload.id !== null &&
            c.id !== undefined &&
            String(c.id) === String(payload.id);
          const matchByIdx =
            payload.index !== undefined && idx === Number(payload.index);
          if (matchById || matchByIdx) {
            return { ...c, asistencia: status };
          }
          return c;
        });
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ citas_medicas: updated })
          .eq("id", fichaPaciente.id);
        return NextResponse.json({ ok: true, items: updated });
      }
      if (kind === "ses" && payload.sessionId) {
        const nextEstado =
          status === "asistida"
            ? "completada"
            : status === "no_asistida"
              ? "no_asistio"
              : "programada";
        await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update({ estado_cita: nextEstado })
          .eq("id", Number(payload.sessionId))
          .eq("ficha_paciente_id", fichaPaciente.id);
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ ok: false, error: "Evento inválido" }, { status: 400 });
    }

    if (action === "add_medical_appointment") {
      const todayStr = new Date().toLocaleDateString("en-CA");
      const reqDate = String(payload.fecha || "").trim().slice(0, 10);
      if (!reqDate || reqDate < todayStr) {
        return NextResponse.json(
          { ok: false, error: "No se pueden agendar citas en fechas anteriores a hoy." },
          { status: 400 }
        );
      }
      const current = Array.isArray(fichaPaciente.citas_medicas)
        ? fichaPaciente.citas_medicas
        : [];
      const newAppt: any = await enrichAppointmentBilingue(
        {
          id: Date.now(),
          titulo: payload.titulo,
          fecha: payload.fecha,
          hora: payload.hora || "09:30 AM",
          lugar:
            payload.lugar ||
            (hintLang === "es" ? "Clínica / Hospital" : "Clinic / Hospital"),
          medico: payload.medico || "",
          notas: payload.notas || "",
        },
        null,
        hintLang
      );
      try {
        const gcalEventMap = await syncMedicalApptToGoogle({
          ficha: fichaPaciente,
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
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "update_medical_appointment") {
      if (payload.fecha) {
        const todayStr = new Date().toLocaleDateString("en-CA");
        const reqDate = String(payload.fecha).trim().slice(0, 10);
        if (reqDate < todayStr) {
          return NextResponse.json(
            { ok: false, error: "No se pueden reprogramar citas a fechas anteriores a hoy." },
            { status: 400 }
          );
        }
      }
      const current = Array.isArray(fichaPaciente.citas_medicas)
        ? [...fichaPaciente.citas_medicas]
        : [];
      const idx = Number(payload.index);
      if (idx >= 0 && idx < current.length) {
        const nextAppt: any = await enrichAppointmentBilingue(
          {
            ...current[idx],
            titulo: payload.titulo ?? current[idx].titulo,
            fecha: payload.fecha ?? current[idx].fecha,
            hora: payload.hora ?? current[idx].hora,
            lugar: payload.lugar ?? current[idx].lugar,
            medico: payload.medico ?? current[idx].medico,
            notas: payload.notas ?? current[idx].notas,
          },
          current[idx],
          hintLang
        );
        try {
          const gcalEventMap = await syncMedicalApptToGoogle({
            ficha: fichaPaciente,
            appt: nextAppt,
            mode: "upsert",
          });
          if (Object.keys(gcalEventMap).length > 0) {
            nextAppt.gcalEventMap = gcalEventMap;
          }
        } catch { }
        current[idx] = nextAppt;
      }
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: current })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: current });
    }

    if (action === "reschedule_healer_session") {
      if (payload.fecha_sesion) {
        const todayStr = new Date().toLocaleDateString("en-CA");
        const reqDate = String(payload.fecha_sesion).trim().slice(0, 10);
        if (reqDate < todayStr) {
          return NextResponse.json(
            { ok: false, error: "No se pueden reprogramar sesiones a fechas anteriores a hoy." },
            { status: 400 }
          );
        }
      }
      const sessionId = Number(payload.id ?? payload.sessionId);
      if (sessionId && payload.fecha_sesion) {
        const { data: existingSes } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .select("id, sanador_usuario_id, modalidad, enlace_o_lugar")
          .eq("id", sessionId)
          .eq("ficha_paciente_id", fichaPaciente.id)
          .maybeSingle();
        if (
          existingSes &&
          !/\[CIRCLE:\d+\]/i.test(String(existingSes.enlace_o_lugar || ""))
        ) {
          const check = await validateHealerSlotAvailability({
            healerUserId: Number(existingSes.sanador_usuario_id || 3),
            fechaSesion: String(payload.fecha_sesion),
            hora: payload.hora ? String(payload.hora) : undefined,
            modalidad:
              (payload.modalidad || existingSes.modalidad) === "presencial"
                ? "presencial"
                : "online",
            excludeSessionId: sessionId,
          });
          if (!check.ok) {
            return NextResponse.json(
              { ok: false, error: check.error },
              { status: check.status }
            );
          }
        }
      }
      if (sessionId) {
        const { data: updatedSes } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update({
            fecha_sesion: payload.fecha_sesion,
            estado_cita: "programada",
          })
          .eq("id", sessionId)
          .eq("ficha_paciente_id", fichaPaciente.id)
          .select("*")
          .maybeSingle();

        if (updatedSes) {
          await syncSessionToGoogleParticipants({
            sessionId: updatedSes.id,
            participantUserIds: resolveSessionParticipantIds({
              asistenteRol: updatedSes.asistente_rol,
              patientUserId: fichaPaciente.paciente_usuario_id,
              caregiverUserId: fichaPaciente.cuidador_usuario_id,
              healerUserId: updatedSes.sanador_usuario_id,
            }),
            title:
              String(updatedSes.enlace_o_lugar || "Sesión con Sanador").split(" | ")[0],
            location: updatedSes.enlace_o_lugar || "Love Heals Effect",
            fecha: String(
              updatedSes.fecha_sesion || new Date().toLocaleDateString("en-CA")
            ),
            mode: "upsert",
          }).catch(() => { });

          if (updatedSes.sanador_usuario_id) {
            await notifyBookingInWhatsAppChat({
              sessionId: updatedSes.id,
              requesterUserId: user.id,
              requesterName: user.nombre || "Cuidador",
              requesterRole: "cuidador",
              healerUserId: Number(updatedSes.sanador_usuario_id),
              fechaSesion: String(
                updatedSes.fecha_sesion || new Date().toLocaleDateString("en-CA")
              ),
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
      const sessionId = Number(payload.id ?? payload.sessionId);
      if (sessionId) {
        const { data: sesRow } = await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update({ estado_cita: "cancelada" })
          .eq("id", sessionId)
          .eq("ficha_paciente_id", fichaPaciente.id)
          .select("id, sanador_usuario_id")
          .maybeSingle();

        if (sesRow) {
          await syncSessionToGoogleParticipants({
            sessionId: sesRow.id,
            participantUserIds: [
              fichaPaciente.paciente_usuario_id,
              fichaPaciente.cuidador_usuario_id,
              sesRow.sanador_usuario_id,
            ],
            title: "Sesión cancelada",
            fecha: new Date().toLocaleDateString("en-CA"),
            mode: "delete",
          }).catch(() => { });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_medical_appointment") {
      const current = Array.isArray(fichaPaciente.citas_medicas)
        ? fichaPaciente.citas_medicas
        : [];
      const removed = current[Number(payload.index)];
      if (removed?.gcalEventMap) {
        await syncMedicalApptToGoogle({
          ficha: fichaPaciente,
          appt: removed,
          mode: "delete",
        }).catch(() => { });
      }
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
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
        .eq("ficha_paciente_id", fichaPaciente.id);
      const already = (existingList || []).find(
        (s: any) => s.estado_cita !== "cancelada" && String(s.enlace_o_lugar || "").includes(tag)
      );
      if (already) {
        return NextResponse.json({ ok: true, session: already, alreadyRegistered: true });
      }

      const asistenteRol =
        payload.asistente_rol === "ambos" ? "ambos" : "cuidador";
      const meetLink = circle.media_url || "";
      const eventDate = circle.fecha_evento || new Date().toISOString();
      const { data: inserted, error: insErr } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .insert({
          ficha_paciente_id: fichaPaciente.id,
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
        if (fichaPaciente.paciente_usuario_id) {
          const { data: ptUser } = await supabaseAdmin
            .from("usuarios")
            .select("nombre, correo")
            .eq("id", fichaPaciente.paciente_usuario_id)
            .maybeSingle();
          if (ptUser?.correo) {
            companionName = ptUser.nombre || fichaPaciente.nombre_paciente || "Tu paciente";
            companionEmail = ptUser.correo;
          }
        }
        if (!companionEmail && fichaPaciente.correo_invitacion_paciente) {
          companionEmail = String(fichaPaciente.correo_invitacion_paciente).trim();
          companionName = fichaPaciente.nombre_paciente || "Tu paciente";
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
          inviterRoleLabel: "cuidador",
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
            ? [fichaPaciente.paciente_usuario_id, fichaPaciente.cuidador_usuario_id]
            : [fichaPaciente.cuidador_usuario_id];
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
        .eq("ficha_paciente_id", fichaPaciente.id);
      for (const r of rows || []) {
        if (String(r.enlace_o_lugar || "").includes(tag)) {
          await supabaseAdmin
            .from("citas_y_bitacora_sanador")
            .update({ estado_cita: "cancelada" })
            .eq("id", r.id);
          await syncSessionToGoogleParticipants({
            sessionId: r.id,
            participantUserIds: [
              fichaPaciente.paciente_usuario_id,
              fichaPaciente.cuidador_usuario_id,
            ],
            title: "Love Circle cancelado",
            fecha: new Date().toLocaleDateString("en-CA"),
            mode: "delete",
          }).catch(() => { });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "book_healer_session") {
      const healerIdNum = Number(payload.sanador_usuario_id || 3);
      const reqMod = payload.modalidad === "presencial" ? "presencial" : "online";
      const availCheck = await validateHealerSlotAvailability({
        healerUserId: healerIdNum,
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
      const rawNote = String(payload.transcripcion_o_notas || payload.notas || "").trim();
      const sesTrad = rawNote
        ? await buildSesionSanadorTraducciones(
          { transcripcion_o_notas: rawNote },
          null,
          hintLang
        )
        : {};
      const { data: inserted } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .insert({
          ficha_paciente_id: fichaPaciente.id,
          sanador_usuario_id: Number(payload.sanador_usuario_id || 3),
          reservado_por_usuario_id: user.id,
          asistente_rol: payload.asistente_rol || "cuidador",
          modalidad: payload.modalidad || "online",
          fecha_sesion: payload.fecha_sesion,
          es_sesion_gratuita_mensual: Boolean(
            payload.es_sesion_gratuita_mensual
          ),
          enlace_o_lugar:
            payload.enlace_o_lugar ||
            "Sesión con Omar Melero · Love Heals Effect",
          ...(rawNote ? { transcripcion_o_notas: rawNote, traducciones: sesTrad } : {}),
          estado_cita: "programada",
        })
        .select("*")
        .single();

      if (inserted?.id) {
        await syncSessionToGoogleParticipants({
          sessionId: inserted.id,
          participantUserIds: resolveSessionParticipantIds({
            asistenteRol: inserted.asistente_rol,
            patientUserId: fichaPaciente.paciente_usuario_id,
            caregiverUserId: fichaPaciente.cuidador_usuario_id,
            healerUserId: inserted.sanador_usuario_id,
          }),
          title:
            String(inserted.enlace_o_lugar || "Sesión con Sanador").split(" | ")[0],
          location: inserted.enlace_o_lugar || "Love Heals Effect",
          fecha: String(
            payload.fecha_sesion || new Date().toLocaleDateString("en-CA")
          ),
          mode: "upsert",
        }).catch(() => { });

        await notifyBookingInWhatsAppChat({
          sessionId: inserted.id,
          requesterUserId: user.id,
          requesterName: user.nombre || "Cuidador",
          requesterRole: "cuidador",
          healerUserId: Number(inserted.sanador_usuario_id || 0),
          fechaSesion: String(
            payload.fecha_sesion || new Date().toLocaleDateString("en-CA")
          ),
          modalidad: String(payload.modalidad || "online"),
          note: rawNote,
        }).catch(() => { });
      }

      return NextResponse.json({ ok: true, session: inserted });
    }

    if (action === "invite_patient") {
      const patientEmail = (payload.correo || "").toLowerCase().trim();
      const patientName = (payload.nombre || "Mi Paciente").trim();
      const patientStage = payload.etapa_actual || fichaPaciente.etapa_actual;

      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          nombre_paciente: patientName,
          correo_invitacion_paciente: patientEmail,
          etapa_actual: patientStage,
        })
        .eq("id", fichaPaciente.id);

      const origin =
        req.headers.get("origin") ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:3000";

      const token = createInvitationToken({
        fichaId: fichaPaciente.id,
        targetEmail: patientEmail,
        targetRole: "paciente",
        inviterName: user.nombre,
      });

      const inviteLink = `${origin}/auth/registro?token=${token}&rol=paciente`;
      await sendPatientInvitationEmail({
        caregiverName: user.nombre,
        patientEmail,
        patientName,
        inviteLink,
      });

      return NextResponse.json({ ok: true, inviteLink });
    }

    if (action === "add_contact") {
      const current = Array.isArray(fichaPaciente.contactos_personales)
        ? fichaPaciente.contactos_personales
        : [];
      const newContact = await enrichContactBilingue(
        {
          id: Date.now(),
          nombre: payload.nombre,
          rol:
            payload.rol ||
            (hintLang === "es"
              ? "Oncólogo / Emergencia"
              : "Oncologist / Emergency"),
          telefono: payload.telefono || "",
        },
        null,
        hintLang
      );
      const updated = [...current, newContact];
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ contactos_personales: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
    }

    if (action === "delete_contact") {
      const current = Array.isArray(fichaPaciente.contactos_personales)
        ? fichaPaciente.contactos_personales
        : [];
      const updated = current.filter(
        (_: any, idx: number) => idx !== payload.index
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ contactos_personales: updated })
        .eq("id", fichaPaciente.id);
      return NextResponse.json({ ok: true, items: updated });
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
          rol_usuario: "cuidador",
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
    console.error("Error en PATCH /api/cuidador/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error guardando los cambios del cuidador" },
      { status: 500 }
    );
  }
}



/**
 * POST = funciones de PONO IA compartidas con el Cuidador:
 * ai_recommend · ai_structure · ai_consult_summary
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

    const { user, fichaPaciente } = await resolveCaregiverAndFichas(req);
    if (!user || !fichaPaciente) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como cuidador" },
        { status: 401 }
      );
    }

    const hintLang = resolveHintLocale(
      payload?.locale || req.cookies.get("lhe_lang")?.value || user.idioma_preferido
    );

    if (action === "ai_recommend") {
      const result = await aiRecommend({
        mood: String(payload.mood || "tranquila"),
        note: String(payload.note || ""),
        resources: DEFAULT_CAREGIVER_RESOURCES,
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
      const { data: sessionsData } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", fichaPaciente.id);
      const sessions = Array.isArray(sessionsData) ? sessionsData : [];
      const manual = Array.isArray(fichaPaciente.bitacora_clinica)
        ? fichaPaciente.bitacora_clinica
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

      const result = await aiConsultSummary({
        audience: payload.audience === "sanador" ? "sanador" : "medico",
        ficha: fichaPaciente,
        timeline: [...manual, ...fromSessions],
        caregiverName: user.nombre,
        lang,
        today,
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "ai_briefing") {
      const { data: sessionsData } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", fichaPaciente.id);
      const sessions = Array.isArray(sessionsData) ? sessionsData : [];
      const result = await aiBriefing({
        name: String(user.nombre || "").split(" ")[0],
        ficha: fichaPaciente,
        sessions,
        timeline: Array.isArray(fichaPaciente.bitacora_clinica)
          ? fichaPaciente.bitacora_clinica
          : [],
        resources: DEFAULT_CAREGIVER_RESOURCES,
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
    console.error("Error en POST /api/cuidador/dashboard (IA):", error);
    return NextResponse.json(
      { ok: false, error: "PONO IA no pudo responder" },
      { status: 500 }
    );
  }
}
