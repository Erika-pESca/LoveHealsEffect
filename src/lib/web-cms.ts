export type WebCmsBlockKey =
  | "hero"
  | "marquee"
  | "story"
  | "team"
  | "library"
  | "bitacora"
  | "login"
  | "register"
  | "recover"
  | "navbar"
  | "footer"
  | "seo";

export interface BilingualText {
  es: string;
  en: string;
}

export interface HeroCmsBlock {
  visible: boolean;
  mediaType: "image" | "video";
  image: string;
  badge: BilingualText;
  titleLine1: BilingualText;
  titleLine2: BilingualText;
  titleAccent: BilingualText;
  titleLine4: BilingualText;
  description: BilingualText;
  primaryCtaText: BilingualText;
  primaryCtaHref: string;
  secondaryCtaText: BilingualText;
  secondaryCtaHref: string;
}

export interface MarqueeCmsBlock {
  visible: boolean;
  wordsEs: string; // separated by " · "
  wordsEn: string; // separated by " · "
}

export interface StorySlideItem {
  id: string;
  visible?: boolean;
  number: string;
  image: string;
  label: BilingualText;
  title: BilingualText;
  accent: BilingualText;
  titleEnd: BilingualText;
  text: BilingualText;
  bullet1: BilingualText;
  bullet2: BilingualText;
  bullet3: BilingualText;
  tag: BilingualText;
}

export interface StoryCmsBlock {
  visible: boolean;
  badge: BilingualText;
  headingStart: BilingualText;
  headingAccent: BilingualText;
  ctaText: BilingualText;
  ctaHref: string;
  slides: StorySlideItem[];
}

export interface TeamPillarItem {
  id: string;
  visible: boolean;
  iconKey:
    | "sparkles"
    | "music"
    | "users"
    | "heart"
    | "wind"
    | "utensils"
    | "headphones"
    | "sun"
    | "book"
    | "mic";
  image: string;
  tag: BilingualText;
  team: BilingualText;
  title: BilingualText;
  desc: BilingualText;
  certLabel: BilingualText;
  href?: string;
}

export interface TeamCmsBlock {
  visible: boolean;
  badge: BilingualText;
  headingStart: BilingualText;
  headingAccent: BilingualText;
  description: BilingualText;
  items: TeamPillarItem[];
}

export interface LibraryShowcaseItem {
  id: string;
  visible?: boolean;
  image: string;
  mediaKind: "audio" | "video";
  badge: BilingualText;
  title: BilingualText;
  meta: BilingualText;
  href?: string;
}

export interface LibraryCmsBlock {
  visible: boolean;
  badge: BilingualText;
  headingStart: BilingualText;
  headingAccent: BilingualText;
  description: BilingualText;
  items: LibraryShowcaseItem[];
}

export interface BitacoraFeatureCard {
  title: BilingualText;
  desc: BilingualText;
}

export interface BitacoraCmsBlock {
  visible: boolean;
  badge: BilingualText;
  headingStart: BilingualText;
  headingAccent: BilingualText;
  description: BilingualText;
  cards: [BitacoraFeatureCard, BitacoraFeatureCard, BitacoraFeatureCard];
  mockupCustomImage: string; // si se sube una imagen aquí, reemplaza la tarjeta interactiva derecha
  mockupTitle: BilingualText;
  mockupSubtitle: BilingualText;
  mockupStatus: BilingualText;
  mockupMedTitle: BilingualText;
  mockupMedSub: BilingualText;
  mockupMedBadge: BilingualText;
  mockupVisitTitle: BilingualText;
  mockupVisitSub: BilingualText;
  mockupVisitBadge: BilingualText;
  mockupNoteTitle: BilingualText;
  mockupNoteSub: BilingualText;
  mockupFooterText: BilingualText;
  quoteBadge: BilingualText;
  quoteStart: BilingualText;
  quoteAccent: BilingualText;
  quoteAuthor: BilingualText;
  ctaText: BilingualText;
  ctaHref: string;
}

export interface LoginCmsBlock {
  bgMediaUrl: string;
  bgMediaType: "video" | "image";
  badge: BilingualText;
  title: BilingualText;
  subtitle: BilingualText;
  patientTab: BilingualText;
  caregiverTab: BilingualText;
  emailPlaceholder: BilingualText;
  submitBtn: BilingualText;
  noAccountText: BilingualText;
  createAccountText: BilingualText;
  healerBadge: BilingualText;
  healerTitle: BilingualText;
  healerSubtitle: BilingualText;
  adminBadge: BilingualText;
  adminTitle: BilingualText;
  adminSubtitle: BilingualText;
}

export interface RegisterCmsBlock {
  badge: BilingualText;
  title: BilingualText;
  subtitle: BilingualText;
  chooseRoleTitle: BilingualText;
  patientTag: BilingualText;
  patientTitle: BilingualText;
  patientDesc: BilingualText;
  caregiverTag: BilingualText;
  caregiverTitle: BilingualText;
  caregiverDesc: BilingualText;
}

export interface RecoverCmsBlock {
  title: BilingualText;
  subtitle: BilingualText;
  submitBtn: BilingualText;
}

export interface NavbarCmsBlock {
  logoUrl: string;
  brandName: string;
  brandAccent: string;
  ctaText: BilingualText;
  ctaHref: string;
  link1: BilingualText;
  link1Href: string;
  link2: BilingualText;
  link2Href: string;
  link3: BilingualText;
  link3Href: string;
  link4: BilingualText;
  link4Href: string;
  link5: BilingualText;
  link5Href: string;
}

export interface FooterCmsBlock {
  visible: boolean;
  subtitle: BilingualText;
  copyright: BilingualText;
  homeLabel: BilingualText;
  loginLabel: BilingualText;
  registerLabel: BilingualText;
  healersLabel: BilingualText;
  adminLabel: BilingualText;
  showStaffLinks: boolean;
  contactEmail: string;
  contactPhone: string;
  whatsappUrl: string;
  instagramUrl: string;
}

export interface SeoCmsBlock {
  siteTitle: BilingualText;
  siteDescription: BilingualText;
  ogImageUrl: string;
}

export interface WebCmsConfig {
  hero: HeroCmsBlock;
  marquee: MarqueeCmsBlock;
  story: StoryCmsBlock;
  team: TeamCmsBlock;
  library: LibraryCmsBlock;
  bitacora: BitacoraCmsBlock;
  login: LoginCmsBlock;
  register: RegisterCmsBlock;
  recover: RecoverCmsBlock;
  navbar: NavbarCmsBlock;
  footer: FooterCmsBlock;
  seo: SeoCmsBlock;
}

export const DEFAULT_WEB_CMS: WebCmsConfig = {
  hero: {
    visible: true,
    mediaType: "image",
    image: "/img/header.jpg",
    badge: {
      es: "O'AHU · MAUI · HAWÁI · PILOTO V1.0",
      en: "O'AHU · MAUI · HAWAI'I ISLAND",
    },
    titleLine1: {
      es: "Uniendo cuidado",
      en: "Bridging clinical",
    },
    titleLine2: {
      es: "clínico y",
      en: "care and",
    },
    titleAccent: {
      es: "bienestar holístico",
      en: "holistic wellness",
    },
    titleLine4: {
      es: "en Hawái.",
      en: "in Hawaii.",
    },
    description: {
      es: "Meditaciones guiadas, prácticas suaves y una comunidad cercana para personas que viven una enfermedad — y para quienes los aman y cuidan 1:1.",
      en: "Guided meditations, gentle practices and caring community for people living with illness — and for the ones who love them.",
    },
    primaryCtaText: {
      es: "Registrarme gratis",
      en: "Explore Free Resources",
    },
    primaryCtaHref: "/auth/registro",
    secondaryCtaText: {
      es: "Ya tengo cuenta",
      en: "Sign in to my space",
    },
    secondaryCtaHref: "/auth/login",
  },

  marquee: {
    visible: true,
    wordsEs:
      "Acompañamiento Compasivo · Célula Paciente y Cuidador · Sanación Holística · Trazabilidad Compartida · Círculos de Apoyo · Honolulu Global",
    wordsEn:
      "Compassionate Care · Patient & Caregiver Cell · Holistic Healing · Shared Traceability · Support Circles · Honolulu Global",
  },

  story: {
    visible: true,
    badge: {
      es: "Nuestra esencia",
      en: "Our essence",
    },
    headingStart: {
      es: "Cuidado que sana el cuerpo",
      en: "Care that heals the body",
    },
    headingAccent: {
      es: "y el corazón.",
      en: "and the heart.",
    },
    ctaText: {
      es: "Empieza aquí",
      en: "Start here",
    },
    ctaHref: "/auth/login",
    slides: [
      {
        id: "quienes-somos",
        visible: true,
        number: "01",
        image: "/img/quienes-somos.jpg",
        label: { es: "Quiénes somos", en: "Who we are" },
        title: { es: "Una comunidad que", en: "A community that" },
        accent: { es: "abraza", en: "embraces" },
        titleEnd: { es: "cuando más se necesita.", en: "when it matters most." },
        text: {
          es: "Love Heals Effect nació en Hawái de la mano de Omar Melero Barchi y Kelsie para que ningún paciente oncológico ni su familia atraviesen el proceso en soledad. Unimos el cuidado clínico con la sanación espiritual.",
          en: "Love Heals Effect was born in Hawaii with Omar Melero Barchi and Kelsie so no cancer patient or family has to go through the journey alone. We unite clinical care with spiritual healing.",
        },
        bullet1: { es: "Nacidos en Honolulu, Hawái", en: "Born in Honolulu, Hawaii" },
        bullet2: { es: "Sanación integral y humana", en: "Whole, human healing" },
        bullet3: { es: "Comunidad cercana y gratuita", en: "Close and free community" },
        tag: { es: "Love Circles · Hawái", en: "Love Circles · Hawaii" },
      },
      {
        id: "que-hacemos",
        visible: true,
        number: "02",
        image: "/img/que-hacemos.jpg",
        label: { es: "Qué hacemos", en: "What we do" },
        title: { es: "Acompañamos con", en: "We support with" },
        accent: { es: "presencia real", en: "real presence" },
        titleEnd: { es: "y herramientas simples.", en: "and simple tools." },
        text: {
          es: "Círculos de apoyo en vivo, sesiones holísticas y de coaching, música curativa, podcasts y meditaciones guiadas. Todo desde tu celular, en el momento exacto de tu proceso.",
          en: "Live support circles, holistic and coaching sessions, healing music, podcasts and guided meditations. Everything on your phone, right when you need it.",
        },
        bullet1: { es: "Círculos de apoyo gratuitos", en: "Free support circles" },
        bullet2: { es: "Sesiones con sanadores", en: "Sessions with healers" },
        bullet3: { es: "Música, podcasts y meditaciones", en: "Music, podcasts and meditations" },
        tag: { es: "Sesiones 1:1", en: "1:1 Sessions" },
      },
      {
        id: "nuestro-objetivo",
        visible: true,
        number: "03",
        image: "/img/nuestro-objetivo.jpg",
        label: { es: "Nuestro objetivo", en: "Our goal" },
        title: { es: "Que nadie camine", en: "That no one walks" },
        accent: { es: "solo", en: "alone" },
        titleEnd: { es: "en este camino.", en: "on this path." },
        text: {
          es: "Conectamos a cada paciente con su cuidador principal en una célula familiar 1:1, para que ambos reciban apoyo emocional, seguimiento compartido y acompañamiento durante todo el proceso.",
          en: "We connect each patient with their primary caregiver in a 1:1 family cell, so both receive emotional support, shared follow-up and companionship throughout the process.",
        },
        bullet1: { es: "Célula familiar Paciente ↔ Cuidador", en: "Patient ↔ Caregiver family cell" },
        bullet2: { es: "Seguimiento compartido", en: "Shared follow-up" },
        bullet3: { es: "Apoyo para quien cuida también", en: "Support for the caregiver too" },
        tag: { es: "Paciente & Cuidador", en: "Patient & Caregiver" },
      },
    ],
  },

  team: {
    visible: true,
    badge: {
      es: "Acompañamiento Especializado",
      en: "Specialized Care Team",
    },
    headingStart: {
      es: "No estás solo en una pantalla.",
      en: "You're not alone on a screen.",
    },
    headingAccent: {
      es: "Tienes a un equipo detrás.",
      en: "You have a team beside you.",
    },
    description: {
      es: "En Love Heals Effect no navegas en una página fría: cuentas con un equipo humano multidisciplinario especializado en oncología integrativa, sonoterapia, coaching emocional y nutrición para acompañarte a ti y a tu cuidador.",
      en: "At Love Heals Effect you aren't browsing a cold website: you are supported by an integrative multidisciplinary team of sound therapists, emotional coaches, and health guides walking with you and your caregiver.",
    },
    items: [
      {
        id: "p1",
        visible: true,
        iconKey: "sparkles",
        image:
          "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=700&q=80",
        tag: { es: "Soporte Emocional", en: "Emotional Support" },
        team: {
          es: "Guiado por Coaches y Terapeutas",
          en: "Guided by Holistic Coaches & Therapists",
        },
        title: {
          es: "Terapia Emocional & Presencia",
          en: "Emotional Therapy & Presence",
        },
        desc: {
          es: "Contención humana para procesar el diagnóstico, disipar el miedo y fortalecer el ánimo de la paciente.",
          en: "Warm emotional guidance to process diagnosis, ease anxiety, and nurture inner strength.",
        },
        certLabel: { es: "Certificado", en: "Certified" },
        href: "",
      },
      {
        id: "p2",
        visible: true,
        iconKey: "music",
        image:
          "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=700&q=80",
        tag: { es: "Frecuencias & Sonido", en: "Sound & Frequencies" },
        team: {
          es: "Kelsie y Sonoterapeutas Especializados",
          en: "Kelsie & Sound Therapy Specialists",
        },
        title: {
          es: "Sonoterapia & Música Curativa",
          en: "Sound Healing & Curative Music",
        },
        desc: {
          es: "Cuencos tibetanos, frecuencias sonoras y música meditativa para aliviar el dolor y calmar el sistema nervioso.",
          en: "Tibetan sound bowls, vibrational frequencies, and healing music to soothe pain and nervous tension.",
        },
        certLabel: { es: "Certificado", en: "Certified" },
        href: "",
      },
      {
        id: "p3",
        visible: true,
        iconKey: "users",
        image:
          "https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&w=700&q=80",
        tag: { es: "Acompañamiento Humano", en: "Human Guidance" },
        team: {
          es: "Omar Melero Barchi & Kelsie",
          en: "Omar Melero Barchi & Kelsie",
        },
        title: {
          es: "Célula 1:1 & Círculos de Apoyo",
          en: "1:1 Family Cell & Support Circles",
        },
        desc: {
          es: "Encuentros semanales en vivo por Zoom y sesiones 1:1 para que el paciente y su cuidador siempre tengan a quién acudir.",
          en: "Weekly live Zoom circles and 1:1 guidance ensuring neither patient nor caregiver ever walks alone.",
        },
        certLabel: { es: "Certificado", en: "Certified" },
        href: "",
      },
      {
        id: "p4",
        visible: true,
        iconKey: "heart",
        image:
          "https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=700&q=80",
        tag: { es: "Cuerpo & Nutrición", en: "Body & Nutrition" },
        team: {
          es: "Especialistas en Salud Integrativa",
          en: "Integrative Health Specialists",
        },
        title: {
          es: "Liberación Somática & Nutrición",
          en: "Somatic Release & Nutrition",
        },
        desc: {
          es: "Técnicas de Tapping EFT, respiración profunda y cocina antiinflamatoria adaptada a tratamientos médicos.",
          en: "EFT tapping, breathwork, and clean anti-inflammatory kitchen practices tailored to medical stages.",
        },
        certLabel: { es: "Certificado", en: "Certified" },
        href: "",
      },
    ],
  },

  library: {
    visible: true,
    badge: {
      es: "Biblioteca Activa",
      en: "Active Library",
    },
    headingStart: {
      es: "Prácticas a las que",
      en: "Practices you can",
    },
    headingAccent: {
      es: "puedes volver cuando quieras.",
      en: "return to whenever you want.",
    },
    description: {
      es: "Herramientas creadas por profesionales clínicos radicados en Hawái para hacer más llevaderos los días difíciles durante el tratamiento y el cuidado de personas dependientes.",
      en: "Practices created by clinical professionals based in Hawaii to soothe hard days during medical treatment and caregiving.",
    },
    items: [
      {
        id: "meditaciones",
        visible: true,
        mediaKind: "audio",
        image:
          "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80",
        badge: { es: "PARA PACIENTES", en: "FOR PATIENTS" },
        title: {
          es: "Meditaciones de autosanación para pacientes",
          en: "Self-healing meditations for patients",
        },
        meta: {
          es: "8 audios guiados · 10–25 min",
          en: "8 guided audios · 10–25 min",
        },
        href: "/auth/registro",
      },
      {
        id: "cuidador",
        visible: true,
        mediaKind: "audio",
        image:
          "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80",
        badge: { es: "PARA CUIDADORES", en: "FOR CAREGIVERS" },
        title: {
          es: "Autorregulación del cuidador",
          en: "Caregiver self-regulation",
        },
        meta: {
          es: "6 meditaciones · 8–15 min",
          en: "6 meditations · 8–15 min",
        },
        href: "/auth/registro",
      },
      {
        id: "respiracion",
        visible: true,
        mediaKind: "video",
        image:
          "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80",
        badge: { es: "VÍDEO", en: "VIDEO" },
        title: {
          es: "Respiración consciente",
          en: "Mindful breathing",
        },
        meta: {
          es: "Práctica en vídeo · 12 min",
          en: "Video practice · 12 min",
        },
        href: "/auth/registro",
      },
      {
        id: "tapping",
        visible: true,
        mediaKind: "video",
        image:
          "https://images.unsplash.com/photo-1534885320675-b08ab1322a99?auto=format&fit=crop&w=800&q=80",
        badge: { es: "VÍDEO", en: "VIDEO" },
        title: {
          es: "Tapping (EFT)",
          en: "Tapping (EFT)",
        },
        meta: {
          es: "Práctica en vídeo · 9 min",
          en: "Video practice · 9 min",
        },
        href: "/auth/registro",
      },
      {
        id: "cocina",
        visible: true,
        mediaKind: "video",
        image:
          "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=800&q=80",
        badge: { es: "VÍDEO", en: "VIDEO" },
        title: {
          es: "Cocina saludable",
          en: "Healthy cooking",
        },
        meta: {
          es: "Serie de vídeos · 4 episodios",
          en: "Video series · 4 episodes",
        },
        href: "/auth/registro",
      },
    ],
  },

  bitacora: {
    visible: true,
    badge: {
      es: "Bitácora Médica & Trazabilidad Compartida",
      en: "Shared Medical Log & Tracking",
    },
    headingStart: {
      es: "Sabemos lo tedioso que es llevar citas, medicamentos y",
      en: "We know how exhausting it is tracking meds, appointments and",
    },
    headingAccent: {
      es: "repetir tu historia a todo el mundo.",
      en: "repeating your story to everyone.",
    },
    description: {
      es: "Al registrarte en Love Heals Effect, tú y tu cuidador cuentan con una plataforma privada para organizar el día a día: registro de dosis, calendario de consultas y una bitácora unificada que puedes compartir con tus médicos o familiares sin agotarte explicando lo mismo una y otra vez.",
      en: "When registering on Love Heals Effect, you and your caregiver get a private space to organize daily treatment: doses, appointment schedules, and a unified log you can share with physicians or family without having to explain the journey repeatedly.",
    },
    cards: [
      {
        title: { es: "Control de Medicamentos", en: "Medication Tracker" },
        desc: {
          es: "Dosis, horarios y recordatorios para que nunca se pase una toma.",
          en: "Doses, schedules and reminders so no intake is forgotten.",
        },
      },
      {
        title: { es: "Citas, Fechas & Quimios", en: "Appointments & Dates" },
        desc: {
          es: "Calendario unificado con consultas, exámenes y notas de preparación.",
          en: "Unified calendar with medical consults, labs and prep notes.",
        },
      },
      {
        title: { es: "Trazabilidad Sin Repetir", en: "No Repeating Your Story" },
        desc: {
          es: "Bitácora compartida Paciente ↔ Cuidador para mostrar en 1 clic.",
          en: "Shared patient-caregiver log ready to share in 1 click.",
        },
      },
    ],
    mockupCustomImage: "",
    mockupTitle: {
      es: "Bitácora Médica de la Célula",
      en: "Cell's Medical Log",
    },
    mockupSubtitle: {
      es: "Paciente & Cuidador 1:1",
      en: "Patient & Caregiver 1:1",
    },
    mockupStatus: {
      es: "Sincronizado",
      en: "Synced",
    },
    mockupMedTitle: {
      es: "Medicamento de la mañana",
      en: "Morning medication",
    },
    mockupMedSub: {
      es: "1 comprimido con alimentos",
      en: "1 tablet with food",
    },
    mockupMedBadge: {
      es: "Tomado 9:00 AM",
      en: "Taken 9:00 AM",
    },
    mockupVisitTitle: {
      es: "Consulta Oncológica · Dr. Kawika",
      en: "Oncology Visit · Dr. Kawika",
    },
    mockupVisitSub: {
      es: "Jueves · 10:30 AM · Hospital O'ahu",
      en: "Thursday · 10:30 AM · O'ahu",
    },
    mockupVisitBadge: {
      es: "En 2 días",
      en: "In 2 days",
    },
    mockupNoteTitle: {
      es: "📋 Historial y notas listos para llevar al médico",
      en: "📋 Log & notes ready to show your physician",
    },
    mockupNoteSub: {
      es: "Trazabilidad compartida en 1 clic · Sin repetir tu historia",
      en: "Shared log in 1 click · No repeating your history",
    },
    mockupFooterText: {
      es: "✓ Acceso completo e inmediato al registrarte",
      en: "✓ Full immediate access upon registration",
    },
    quoteBadge: {
      es: "Acompañamiento Humano en Hawái",
      en: "Human Care in Hawaii",
    },
    quoteStart: {
      es: "Saber que detrás de cada meditación y cada círculo hay personas reales cuidando de nosotros",
      en: "Knowing that behind every meditation and circle there are real caring people",
    },
    quoteAccent: {
      es: "nos quitó el miedo a caminar solos",
      en: "took away the fear of walking alone",
    },
    quoteAuthor: {
      es: "Equipo de Terapeutas, Sonoterapeutas y Coaches · Love Heals Effect",
      en: "Team of Therapists, Sound Guides & Coaches · Love Heals Effect",
    },
    ctaText: {
      es: "Empieza aquí — Es gratis",
      en: "Start here — It's free",
    },
    ctaHref: "/auth/login",
  },

  login: {
    bgMediaUrl: "/img/Waves_rolling_onto_beach_de41b66b.mp4",
    bgMediaType: "video",
    badge: {
      es: "Honolulu · Acceso QR Eventos",
      en: "Honolulu · QR Event Access",
    },
    title: {
      es: "Bienvenida de nuevo a tu espacio",
      en: "Welcome back to your care space",
    },
    subtitle: {
      es: "Ingresa con tus credenciales personales. Pacientes y Cuidadores entran a su espacio compartido.",
      en: "Sign in with your personal credentials. Patients and Caregivers enter their shared care space.",
    },
    patientTab: {
      es: "Soy la Paciente",
      en: "I am Patient",
    },
    caregiverTab: {
      es: "Soy Cuidador",
      en: "I am Caregiver",
    },
    emailPlaceholder: {
      es: "tu@correo.com",
      en: "you@example.com",
    },
    submitBtn: {
      es: "Iniciar Sesión",
      en: "Sign In",
    },
    noAccountText: {
      es: "¿Primera vez en Love Heals Effect?",
      en: "First time in Love Heals Effect?",
    },
    createAccountText: {
      es: "Crear tu Célula Familiar →",
      en: "Create your Family Cell →",
    },
    healerBadge: {
      es: "Portal Sanadores",
      en: "Healers Portal",
    },
    healerTitle: {
      es: "Acceso Sanadores",
      en: "Healer Sign In",
    },
    healerSubtitle: {
      es: "Ingresa con las credenciales asignadas por el administrador para gestionar tus sesiones y recursos.",
      en: "Sign in with the credentials assigned by the administrator to manage sessions and resources.",
    },
    adminBadge: {
      es: "Portal Admin",
      en: "Admin Portal",
    },
    adminTitle: {
      es: "Panel Administrador",
      en: "Admin Sign In",
    },
    adminSubtitle: {
      es: "Ingresa con tu cuenta de administración para gestionar usuarios, sanadores y contenidos.",
      en: "Sign in with your administrator account to manage users, healers, and content.",
    },
  },

  register: {
    badge: {
      es: "Paso 1 · Elige tu Rol",
      en: "Step 1 · Choose Role",
    },
    title: {
      es: "¿Cómo deseas unirte?",
      en: "How would you like to join?",
    },
    subtitle: {
      es: "Elige primero tu rol para personalizar tu registro y tu acompañamiento dentro de la comunidad:",
      en: "Choose your role first to personalize your registration and care within the community:",
    },
    chooseRoleTitle: {
      es: "Elegir esta opción →",
      en: "Choose this option →",
    },
    patientTag: {
      es: "Camino Personal",
      en: "Personal Path",
    },
    patientTitle: {
      es: "Soy la Paciente",
      en: "I am the Patient",
    },
    patientDesc: {
      es: "Estoy transitando un diagnóstico o tratamiento y busco acompañamiento médico integrativo, meditaciones y apoyo amoroso.",
      en: "Navigating diagnosis or cancer treatment and seeking holistic, compassionate care.",
    },
    caregiverTag: {
      es: "Familia y Apoyo",
      en: "Family & Support",
    },
    caregiverTitle: {
      es: "Soy Familiar o Cuidador",
      en: "I am a Caregiver / Family",
    },
    caregiverDesc: {
      es: "Acompaño y sostengo a un ser querido. Busco soporte emocional, autorregulación y seguimiento compartido sin quemarme.",
      en: "Supporting a loved one through illness. Seeking grounding, self-regulation, and shared care.",
    },
  },

  recover: {
    title: {
      es: "Recuperar Contraseña",
      en: "Reset Password",
    },
    subtitle: {
      es: "Ingresa el correo electrónico de tu cuenta. Te enviaremos un enlace seguro directo para definir una nueva contraseña.",
      en: "Enter your registered email. We'll send a direct secure link to set a new password.",
    },
    submitBtn: {
      es: "Enviar Enlace de Recuperación",
      en: "Send Recovery Link",
    },
  },

  navbar: {
    logoUrl: "/img/logo-horizontal-purple.png",
    brandName: "Love Heals",
    brandAccent: "· Effect",
    ctaText: { es: "Empieza aquí", en: "Start here" },
    ctaHref: "/auth/login",
    link1: { es: "Inicio", en: "Home" },
    link1Href: "/#inicio",
    link2: { es: "Quiénes somos", en: "About us" },
    link2Href: "/#que-brindamos",
    link3: { es: "Equipo", en: "Care Team" },
    link3Href: "/#equipo-especializado",
    link4: { es: "Prácticas", en: "Practices" },
    link4Href: "/#que-encuentras",
    link5: { es: "Bitácora", en: "Medical Log" },
    link5Href: "/#bitacora-trazabilidad",
  },

  footer: {
    visible: true,
    subtitle: {
      es: "Comunidad Integrativa de Acompañamiento",
      en: "Compassionate Integrative Community",
    },
    copyright: {
      es: "© 2026 Love Heals Effect. Todos los derechos reservados.",
      en: "© 2026 Love Heals Effect. All rights reserved.",
    },
    homeLabel: { es: "Inicio", en: "Home" },
    loginLabel: { es: "Entrar", en: "Login" },
    registerLabel: { es: "Registro", en: "Sign up" },
    healersLabel: { es: "Sanadores", en: "Healers" },
    adminLabel: { es: "Admin", en: "Admin" },
    showStaffLinks: true,
    contactEmail: "",
    contactPhone: "",
    whatsappUrl: "",
    instagramUrl: "",
  },

  seo: {
    siteTitle: {
      es: "Love Heals Effect | Comunidad Integrativa y Acompañamiento",
      en: "Love Heals Effect | Integrative Community & Accompaniment",
    },
    siteDescription: {
      es: "Acompañamiento emocional, holístico y práctico que conecta a Pacientes, Cuidadores y Sanadores en Honolulu y más allá.",
      en: "Comprehensive emotional, holistic, and practical accompaniment connecting Patients, Caregivers, and Healers in Honolulu and beyond.",
    },
    ogImageUrl: "/img/header.jpg",
  },
};

function deepMerge<T>(target: T, source: any): T {
  if (source === null || source === undefined) return target;
  if (Array.isArray(target)) {
    return (Array.isArray(source) && source.length > 0 ? source : target) as unknown as T;
  }
  if (typeof target === "object" && typeof source === "object") {
    const out: Record<string, any> = { ...(target as Record<string, any>) };
    for (const k of Object.keys(source)) {
      if (k in out) {
        out[k] = deepMerge(out[k], source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out as T;
  }
  if (typeof target === "string") {
    return (typeof source === "string" ? source : target) as unknown as T;
  }
  if (typeof target === "boolean") {
    return (typeof source === "boolean" ? source : target) as unknown as T;
  }
  return (source ?? target) as T;
}

export function mergeWebCmsConfig(rows: any[]): WebCmsConfig {
  const merged: WebCmsConfig = JSON.parse(JSON.stringify(DEFAULT_WEB_CMS));
  if (!Array.isArray(rows)) return merged;

  for (const row of rows) {
    if (row?.nivel !== "__WEB_CMS__") continue;
    const payload = row?.disponibilidad_horaria;
    const blockKey = (payload?.blockKey || row?.titulo_es || "") as WebCmsBlockKey;
    const blockData = payload?.data;
    if (blockKey && blockKey in merged && blockData && typeof blockData === "object") {
      (merged as any)[blockKey] = deepMerge((merged as any)[blockKey], blockData);
    }
  }
  return merged;
}

// ============================================================================
// TABLA ÚNICA `web_cms` (Opción B: `datos_compartidos` + `traducciones` JSONB)
// ============================================================================

export const WEB_CMS_CONFIG_KEY = "__config__" as const;
export const FALLBACK_DEFAULT_LOCALE = "en" as const;
export const SUPPORTED_LOCALES = ["en", "es"] as const;
export type SupportedCmsLocale = (typeof SUPPORTED_LOCALES)[number];

export interface SiteLanguageConfig {
  defaultLocale: SupportedCmsLocale;
  activeLocales: SupportedCmsLocale[];
  labels: Record<string, string>;
}

export interface WebCmsTableRow {
  id?: number;
  clave: string;
  idioma_defecto: string;
  datos_compartidos: Record<string, any>;
  traducciones: Record<string, any>;
  idioma_ultima_edicion?: string;
  actualizado_por?: string;
  actualizado_en?: string;
  creado_en?: string;
}

export const DEFAULT_SITE_LANGUAGE_CONFIG: SiteLanguageConfig = {
  defaultLocale: FALLBACK_DEFAULT_LOCALE,
  activeLocales: ["en", "es"],
  labels: {
    en: "English",
    es: "Español",
  },
};

export function normalizeCmsLocale(
  raw: unknown,
  fallback: SupportedCmsLocale = FALLBACK_DEFAULT_LOCALE
): SupportedCmsLocale {
  const clean = String(raw || "")
    .trim()
    .toLowerCase();
  if (clean === "en" || clean === "es") return clean;
  return fallback;
}

function isBilingualLeafObj(val: any): val is BilingualText {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    typeof val.en === "string" &&
    typeof val.es === "string" &&
    Object.keys(val).every((k) => typeof val[k] === "string")
  );
}

/**
 * Separa cualquier bloque de `WebCmsConfig` en:
 * - `datos_compartidos`: imágenes, videos, visibilidad, URLs, íconos, IDs (agnóstico del idioma)
 * - `traducciones`: `{ en: {...}, es: {...} }` extensible a futuros idiomas sin `ALTER TABLE`
 */
export function splitBlockForDb<K extends WebCmsBlockKey>(
  blockKey: K,
  blockData: WebCmsConfig[K],
  locales: readonly string[] = SUPPORTED_LOCALES
): {
  datos_compartidos: Record<string, any>;
  traducciones: Record<string, any>;
} {
  const template = DEFAULT_WEB_CMS[blockKey];

  if (blockKey === "marquee") {
    const m = (blockData || template) as MarqueeCmsBlock;
    const defM = template as MarqueeCmsBlock;
    const traducciones: Record<string, any> = {};
    for (const loc of locales) {
      if (loc === "en") {
        traducciones.en = { words: String(m.wordsEn ?? defM.wordsEn ?? "") };
      } else if (loc === "es") {
        traducciones.es = { words: String(m.wordsEs ?? defM.wordsEs ?? "") };
      } else {
        const dynKey = `words${loc.charAt(0).toUpperCase()}${loc.slice(1)}`;
        traducciones[loc] = {
          words: String((m as any)[dynKey] ?? m.wordsEn ?? ""),
        };
      }
    }
    return {
      datos_compartidos: {
        visible: typeof m.visible === "boolean" ? m.visible : defM.visible,
      },
      traducciones,
    };
  }

  function splitNode(
    dataNode: any,
    tplNode: any
  ): { shared: any; hasShared: boolean; byLoc: Record<string, any>; hasTrans: boolean } {
    if (isBilingualLeafObj(tplNode) || isBilingualLeafObj(dataNode)) {
      const byLoc: Record<string, any> = {};
      for (const loc of locales) {
        const v =
          dataNode && typeof dataNode === "object" && typeof dataNode[loc] === "string"
            ? dataNode[loc]
            : tplNode && typeof tplNode === "object" && typeof tplNode[loc] === "string"
            ? tplNode[loc]
            : dataNode && typeof dataNode === "object" && typeof dataNode.en === "string"
            ? dataNode.en
            : "";
        byLoc[loc] = v;
      }
      return { shared: undefined, hasShared: false, byLoc, hasTrans: true };
    }

    if (Array.isArray(tplNode) || Array.isArray(dataNode)) {
      const arr = Array.isArray(dataNode)
        ? dataNode
        : Array.isArray(tplNode)
        ? tplNode
        : [];
      const itemTpl = Array.isArray(tplNode) ? tplNode[0] : undefined;
      const sharedArr: any[] = [];
      const byLocArr: Record<string, any[]> = {};
      for (const loc of locales) byLocArr[loc] = [];
      let anyShared = false;
      let anyTrans = false;

      arr.forEach((item, idx) => {
        const sub = splitNode(
          item,
          Array.isArray(tplNode) ? tplNode[idx] ?? itemTpl : undefined
        );
        if (sub.hasShared) anyShared = true;
        if (sub.hasTrans) anyTrans = true;
        sharedArr.push(sub.hasShared ? sub.shared : {});
        for (const loc of locales) {
          byLocArr[loc].push(sub.hasTrans ? sub.byLoc[loc] : {});
        }
      });

      return {
        shared: sharedArr,
        hasShared: anyShared || arr.length === 0,
        byLoc: byLocArr,
        hasTrans: anyTrans,
      };
    }

    if (
      (tplNode && typeof tplNode === "object") ||
      (dataNode && typeof dataNode === "object")
    ) {
      const keys = new Set<string>([
        ...Object.keys(tplNode || {}),
        ...Object.keys(dataNode || {}),
      ]);
      const sharedObj: Record<string, any> = {};
      const byLocObj: Record<string, Record<string, any>> = {};
      for (const loc of locales) byLocObj[loc] = {};
      let anyShared = false;
      let anyTrans = false;

      keys.forEach((k) => {
        const dVal = dataNode ? dataNode[k] : undefined;
        const tVal = tplNode ? tplNode[k] : undefined;
        if (dVal === undefined && tVal === undefined) return;
        const sub = splitNode(dVal, tVal);
        if (sub.hasShared) {
          sharedObj[k] = sub.shared;
          anyShared = true;
        }
        if (sub.hasTrans) {
          for (const loc of locales) {
            byLocObj[loc][k] = sub.byLoc[loc];
          }
          anyTrans = true;
        }
      });

      return {
        shared: sharedObj,
        hasShared: anyShared,
        byLoc: byLocObj,
        hasTrans: anyTrans,
      };
    }

    const primitive = dataNode !== undefined ? dataNode : tplNode;
    return {
      shared: primitive,
      hasShared: primitive !== undefined,
      byLoc: {},
      hasTrans: false,
    };
  }

  const res = splitNode(blockData, template);
  const traducciones: Record<string, any> = {};
  for (const loc of locales) {
    traducciones[loc] = res.hasTrans ? res.byLoc[loc] ?? {} : {};
  }

  return {
    datos_compartidos: res.hasShared && res.shared && typeof res.shared === "object" ? res.shared : {},
    traducciones,
  };
}

/**
 * Reconstruye un bloque de `WebCmsConfig` a partir de una fila de la tabla `web_cms`.
 */
export function composeBlockFromDb<K extends WebCmsBlockKey>(
  blockKey: K,
  row?: {
    datos_compartidos?: Record<string, any> | null;
    traducciones?: Record<string, any> | null;
  } | null
): WebCmsConfig[K] {
  const template = JSON.parse(JSON.stringify(DEFAULT_WEB_CMS[blockKey]));
  if (!row) return template;

  const sharedRoot =
    row.datos_compartidos && typeof row.datos_compartidos === "object"
      ? row.datos_compartidos
      : {};
  const transRoot =
    row.traducciones && typeof row.traducciones === "object"
      ? row.traducciones
      : {};

  if (blockKey === "marquee") {
    const defM = template as MarqueeCmsBlock;
    return {
      visible:
        typeof sharedRoot.visible === "boolean" ? sharedRoot.visible : defM.visible,
      wordsEn:
        typeof transRoot?.en?.words === "string"
          ? transRoot.en.words
          : typeof sharedRoot.wordsEn === "string"
          ? sharedRoot.wordsEn
          : defM.wordsEn,
      wordsEs:
        typeof transRoot?.es?.words === "string"
          ? transRoot.es.words
          : typeof sharedRoot.wordsEs === "string"
          ? sharedRoot.wordsEs
          : defM.wordsEs,
    } as WebCmsConfig[K];
  }

  function composeNode(
    tplNode: any,
    sNode: any,
    enNode: any,
    esNode: any
  ): any {
    if (isBilingualLeafObj(tplNode)) {
      return {
        en: typeof enNode === "string" ? enNode : tplNode.en,
        es: typeof esNode === "string" ? esNode : tplNode.es,
      };
    }

    if (Array.isArray(tplNode)) {
      const itemTpl = tplNode[0];
      const hasExplicitArr =
        Array.isArray(sNode) || Array.isArray(enNode) || Array.isArray(esNode);
      if (!hasExplicitArr) return tplNode;

      const len = Math.max(
        Array.isArray(sNode) ? sNode.length : 0,
        Array.isArray(enNode) ? enNode.length : 0,
        Array.isArray(esNode) ? esNode.length : 0
      );
      if (len === 0) return tplNode;

      const outArr: any[] = [];
      for (let i = 0; i < len; i++) {
        outArr.push(
          composeNode(
            tplNode[i] ?? itemTpl,
            Array.isArray(sNode) ? sNode[i] : undefined,
            Array.isArray(enNode) ? enNode[i] : undefined,
            Array.isArray(esNode) ? esNode[i] : undefined
          )
        );
      }
      return outArr;
    }

    if (tplNode && typeof tplNode === "object") {
      const out: Record<string, any> = {};
      const tplKeys = Object.keys(tplNode);
      for (const k of tplKeys) {
        out[k] = composeNode(
          tplNode[k],
          sNode?.[k],
          enNode?.[k],
          esNode?.[k]
        );
      }

      // Preservar propiedades opcionales compartidas (ej. `href`, `visible` en slides/items)
      if (sNode && typeof sNode === "object" && !Array.isArray(sNode)) {
        for (const k of Object.keys(sNode)) {
          if (!(k in out) && sNode[k] !== undefined) {
            out[k] = sNode[k];
          }
        }
      }

      // Preservar propiedades opcionales traducibles adicionales si existen
      const extraTransKeys = new Set<string>([
        ...(enNode && typeof enNode === "object" && !Array.isArray(enNode)
          ? Object.keys(enNode)
          : []),
        ...(esNode && typeof esNode === "object" && !Array.isArray(esNode)
          ? Object.keys(esNode)
          : []),
      ]);
      extraTransKeys.forEach((k) => {
        if (!(k in out)) {
          const vEn = enNode?.[k];
          const vEs = esNode?.[k];
          if (typeof vEn === "string" || typeof vEs === "string") {
            out[k] = {
              en: typeof vEn === "string" ? vEn : typeof vEs === "string" ? vEs : "",
              es: typeof vEs === "string" ? vEs : typeof vEn === "string" ? vEn : "",
            };
          }
        }
      });

      return out;
    }

    if (typeof tplNode === "boolean") {
      return typeof sNode === "boolean" ? sNode : tplNode;
    }
    if (typeof tplNode === "number") {
      return typeof sNode === "number" ? sNode : tplNode;
    }
    if (typeof tplNode === "string") {
      return typeof sNode === "string" ? sNode : tplNode;
    }
    return sNode !== undefined ? sNode : tplNode;
  }

  return composeNode(
    template,
    sharedRoot,
    transRoot.en,
    transRoot.es
  ) as WebCmsConfig[K];
}

export function extractSiteLanguageConfigFromRow(
  configRow?: Partial<WebCmsTableRow> | null
): SiteLanguageConfig {
  if (!configRow) {
    return {
      ...DEFAULT_SITE_LANGUAGE_CONFIG,
      activeLocales: [...DEFAULT_SITE_LANGUAGE_CONFIG.activeLocales],
      labels: { ...DEFAULT_SITE_LANGUAGE_CONFIG.labels },
    };
  }

  const defaultLocale = normalizeCmsLocale(
    configRow.idioma_defecto,
    FALLBACK_DEFAULT_LOCALE
  );
  const rawActive = Array.isArray(configRow.datos_compartidos?.idiomas_activos)
    ? configRow.datos_compartidos.idiomas_activos
    : DEFAULT_SITE_LANGUAGE_CONFIG.activeLocales;

  const activeSet = new Set<SupportedCmsLocale>();
  activeSet.add(defaultLocale);
  for (const item of rawActive) {
    const clean = String(item || "")
      .trim()
      .toLowerCase();
    if (clean === "en" || clean === "es") {
      activeSet.add(clean);
    }
  }
  if (activeSet.size < 2) {
    activeSet.add("en");
    activeSet.add("es");
  }

  const labels: Record<string, string> = {
    ...DEFAULT_SITE_LANGUAGE_CONFIG.labels,
  };
  if (configRow.traducciones && typeof configRow.traducciones === "object") {
    for (const [loc, meta] of Object.entries(configRow.traducciones)) {
      if (meta && typeof meta === "object" && typeof (meta as any).nombre === "string") {
        labels[loc] = (meta as any).nombre;
      }
    }
  }

  return {
    defaultLocale,
    activeLocales: Array.from(activeSet),
    labels,
  };
}

export function composeWebCmsFromTableRows(rows: WebCmsTableRow[] | any[]): {
  config: WebCmsConfig;
  languageConfig: SiteLanguageConfig;
  customizedBlocks: WebCmsBlockKey[];
} {
  const config: WebCmsConfig = JSON.parse(JSON.stringify(DEFAULT_WEB_CMS));
  const validBlocks = new Set<WebCmsBlockKey>(
    Object.keys(DEFAULT_WEB_CMS) as WebCmsBlockKey[]
  );
  const customizedBlocks: WebCmsBlockKey[] = [];
  let configRow: WebCmsTableRow | null = null;

  if (Array.isArray(rows)) {
    for (const row of rows) {
      const clave = String(row?.clave || "").trim();
      if (!clave) continue;
      if (clave === WEB_CMS_CONFIG_KEY) {
        configRow = row as WebCmsTableRow;
        continue;
      }
      if (validBlocks.has(clave as WebCmsBlockKey)) {
        const bKey = clave as WebCmsBlockKey;
        (config as any)[bKey] = composeBlockFromDb(bKey, row);
        customizedBlocks.push(bKey);
      }
    }
  }

  return {
    config,
    languageConfig: extractSiteLanguageConfigFromRow(configRow),
    customizedBlocks,
  };
}

/**
 * Genera las filas semilla iniciales de la tabla `web_cms` (`__config__` + los 12 bloques
 * con inglés y español poblados en `traducciones` e `idioma_defecto = 'en'`).
 */
export function createInitialWebCmsRows(
  sourceConfig: WebCmsConfig = DEFAULT_WEB_CMS,
  defaultLocale: SupportedCmsLocale = FALLBACK_DEFAULT_LOCALE
): WebCmsTableRow[] {
  const now = new Date().toISOString();
  const rows: WebCmsTableRow[] = [
    {
      id: 1,
      clave: WEB_CMS_CONFIG_KEY,
      idioma_defecto: defaultLocale,
      datos_compartidos: {
        idiomas_activos: ["en", "es"],
      },
      traducciones: {
        en: { nombre: "English" },
        es: { nombre: "Español" },
      },
      idioma_ultima_edicion: defaultLocale,
      actualizado_por: "system",
      actualizado_en: now,
      creado_en: now,
    },
  ];

  const blockKeys = Object.keys(DEFAULT_WEB_CMS) as WebCmsBlockKey[];
  blockKeys.forEach((blockKey, index) => {
    const { datos_compartidos, traducciones } = splitBlockForDb(
      blockKey,
      sourceConfig[blockKey]
    );
    rows.push({
      id: index + 2,
      clave: blockKey,
      idioma_defecto: defaultLocale,
      datos_compartidos,
      traducciones,
      idioma_ultima_edicion: defaultLocale,
      actualizado_por: "system",
      actualizado_en: now,
      creado_en: now,
    });
  });

  return rows;
}
