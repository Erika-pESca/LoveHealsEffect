export type CategoryLayout = "tracks" | "videos" | "books" | "guides";

export type CategoryIconKey =
  | "headphones"
  | "wind"
  | "video"
  | "book"
  | "mic"
  | "music"
  | "sparkles"
  | "utensils"
  | "heart"
  | "sun";

export interface ResourceCategoryDef {
  id: string;
  dbId?: number;
  types: string[];
  es: string;
  en: string;
  descEs: string;
  descEn: string;
  helpsEs: string;
  helpsEn: string;
  tagsEs: string[];
  tagsEn: string[];
  img: string;
  iconKey: CategoryIconKey;
  accent: string;
  layout: CategoryLayout;
  isDefault?: boolean;
  hidden?: boolean;
}

export const DEFAULT_RESOURCE_CATEGORIES: ResourceCategoryDef[] = [
  {
    id: "spotify",
    types: ["spotify"],
    es: "Música y frecuencias",
    en: "Music & frequencies",
    descEs: "Pistas y paisajes sonoros propios de nuestros sanadores",
    descEn: "Soundscapes & tracks curated by our healers",
    helpsEs:
      "Acompañarte durante tus sesiones de quimioterapia o salas de espera, bajar la ansiedad del cuerpo y ayudarte a conciliar un sueño profundo en casa.",
    helpsEn:
      "Support you during chemotherapy or waiting rooms, calm body anxiety, and help you fall into deep, restorative sleep at home.",
    tagsEs: ["Calma en quimio", "Bajar ansiedad", "Dormir mejor", "Ánimo suave"],
    tagsEn: ["Chemo calm", "Lower anxiety", "Better sleep", "Gentle mood"],
    img: "/img/meditation-calm.jpg",
    iconKey: "headphones",
    accent: "#239BA2",
    layout: "tracks",
    isDefault: true,
  },
  {
    id: "meditaciones",
    types: ["meditacion_audio"],
    es: "Meditaciones",
    en: "Meditations",
    descEs: "Audios guiados de autosanación",
    descEn: "Guided self-healing audios",
    helpsEs:
      "Regular las palpitaciones y el miedo antes de exámenes o consultas médicas, reconectar con tu respiración y cultivar calma mental.",
    helpsEn:
      "Regulate racing thoughts and fear before scans or medical visits, reconnect with your breath, and cultivate inner calm.",
    tagsEs: ["Antes de citas médicas", "Calmar el miedo", "Respiración guiada"],
    tagsEn: ["Before appointments", "Calm fear", "Guided breath"],
    img: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80",
    iconKey: "wind",
    accent: "#7A4FD1",
    layout: "tracks",
    isDefault: true,
  },
  {
    id: "videos",
    types: ["video_bam"],
    es: "Movimiento BAM",
    en: "BAM Movement",
    descEs: "Videos de movimiento consciente",
    descEn: "Mindful movement videos",
    helpsEs:
      "Recuperar movilidad suave en brazos, pecho y hombros tras cirugía o quimio, apoyar el drenaje linfático y soltar la rigidez sin dolor.",
    helpsEn:
      "Gently restore mobility in arms, chest, and shoulders post-surgery or chemo, support lymphatic flow, and release stiffness safely.",
    tagsEs: ["Drenaje linfático", "Movilidad post-cirugía", "Cero impacto"],
    tagsEn: ["Lymphatic flow", "Post-surgery mobility", "Zero impact"],
    img: "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80",
    iconKey: "video",
    accent: "#DC5678",
    layout: "videos",
    isDefault: true,
  },
  {
    id: "libros",
    types: ["libro"],
    es: "Libros",
    en: "Books",
    descEs: "Lecturas que recomiendan nuestros sanadores",
    descEn: "Reads our healers recommend",
    helpsEs:
      "Comprender tu proceso con esperanza, aprender hábitos integrativos respaldados por sobrevivientes y sentirte acompañada en cada etapa.",
    helpsEn:
      "Understand your journey with hope, learn integrative habits backed by survivors, and feel accompanied at every stage.",
    tagsEs: ["Esperanza realista", "Hábitos anticáncer", "Historias reales"],
    tagsEn: ["Grounded hope", "Anticancer habits", "Real stories"],
    img: "/img/academy-lesson.jpg",
    iconKey: "book",
    accent: "#B98A00",
    layout: "books",
    isDefault: true,
  },
  {
    id: "podcast",
    types: ["podcast"],
    es: "Podcast",
    en: "Podcast",
    descEs: "Conversaciones Love Heals",
    descEn: "Love Heals conversations",
    helpsEs:
      "Escuchar conversaciones honestas sobre el diagnóstico, el descanso familiar, los límites sanos y cómo cuidar sin agotarse.",
    helpsEn:
      "Listen to honest conversations about diagnosis, family rest, healthy boundaries, and how to care without burning out.",
    tagsEs: ["Historias que inspiran", "Cuidadores", "Preguntas reales"],
    tagsEn: ["Inspiring stories", "Caregivers", "Real questions"],
    img: "/img/love-circle.jpg",
    iconKey: "mic",
    accent: "#C94A6A",
    layout: "tracks",
    isDefault: true,
  },
  {
    id: "musicoterapia",
    types: ["musicoterapia"],
    es: "Musicoterapia",
    en: "Music therapy",
    descEs: "Frecuencias y cuencos de cuarzo",
    descEn: "Quartz bowls & healing frequencies",
    helpsEs:
      "Descansar el sistema nervioso mediante cuencos de cuarzo, frecuencias armónicas y paisajes sonoros de Hawái cuando no tienes energía para hablar.",
    helpsEn:
      "Rest your nervous system with crystal singing bowls, harmonic frequencies, and Hawaiian soundscapes when words feel too heavy.",
    tagsEs: ["Cuencos de cuarzo", "432 Hz", "Descanso profundo"],
    tagsEn: ["Crystal bowls", "432 Hz", "Deep rest"],
    img: "/img/sound-healing.jpg",
    iconKey: "music",
    accent: "#239BA2",
    layout: "tracks",
    isDefault: true,
  },
  {
    id: "tapping",
    types: ["tapping_eft"],
    es: "Tapping y respiración",
    en: "Tapping & breath",
    descEs: "Liberación emocional suave",
    descEn: "Gentle emotional release",
    helpsEs:
      "Liberar picos de angustia, incertidumbre o insomnio en pocos minutos estimulando puntos suaves de acupresión con tu propia mano.",
    helpsEn:
      "Ease sudden waves of worry, uncertainty, or sleeplessness in minutes using gentle acupressure tapping.",
    tagsEs: ["Alivio rápido", "Miedo nocturno", "EFT guiado"],
    tagsEn: ["Fast relief", "Nighttime worry", "Guided EFT"],
    img: "/img/tapping-eft.jpg",
    iconKey: "sparkles",
    accent: "#7A4FD1",
    layout: "videos",
    isDefault: true,
  },
  {
    id: "cocina",
    types: ["guia_autocuidado"],
    es: "Cocina saludable",
    en: "Healthy cooking",
    descEs: "Recetas y alimentación con amor",
    descEn: "Recipes and loving nutrition",
    helpsEs:
      "Aliviar náuseas y falta de apetito con caldos antiinflamatorios, infusiones digestivas y preparaciones sencillas para ti y tu cuidador.",
    helpsEn:
      "Ease nausea and low appetite with anti-inflammatory broths, digestive teas, and simple recipes for you and your caregiver.",
    tagsEs: ["Aliviar náuseas", "Caldos e infusiones", "Fácil para el cuidador"],
    tagsEn: ["Ease nausea", "Broths & teas", "Easy for caregivers"],
    img: "/img/healthy-cooking.jpg",
    iconKey: "utensils",
    accent: "#5C8D67",
    layout: "videos",
    isDefault: true,
  },
  {
    id: "guias",
    types: ["guia_pdf"],
    es: "Guías descargables",
    en: "Downloadable guides",
    descEs: "PDFs prácticos para tu proceso",
    descEn: "Practical PDFs for your journey",
    helpsEs:
      "Tener a la mano listas prácticas para tu primera quimio, preguntas para el oncólogo y pasos claros para las primeras semanas en casa.",
    helpsEn:
      "Keep handy checklists for your first chemo, questions for your oncologist, and clear steps for your first weeks at home.",
    tagsEs: ["Listas paso a paso", "Para imprimir o guardar", "Paciente y cuidador"],
    tagsEn: ["Step-by-step lists", "Print or save", "Patient & caregiver"],
    img: "/img/academy-lesson.jpg",
    iconKey: "book",
    accent: "#262322",
    layout: "guides",
    isDefault: true,
  },
];

/**
 * Fusiona las tarjetas de categorías por defecto con las ediciones/nuevas tarjetas
 * guardadas por el Administrador en `sanadores_y_contenidos` (`tipo_registro = "categoria_recurso"`).
 */
export function mergeResourceCategories(
  dbRows: any[] = [],
  includeHidden = false
): ResourceCategoryDef[] {
  const catRows = (dbRows || []).filter(
    (r) =>
      r &&
      (r.nivel === "__CAT_RECURSO__" || r.tipo_registro === "categoria_recurso")
  );
  const byCatId = new Map<string, any>();
  for (const row of catRows) {
    const meta =
      row.disponibilidad_horaria && typeof row.disponibilidad_horaria === "object"
        ? row.disponibilidad_horaria
        : {};
    const cid = String(meta.categoryId || row.tipo_contenido || "").trim();
    if (cid) byCatId.set(cid, row);
  }

  const mergedDefaults: ResourceCategoryDef[] = [];
  for (const def of DEFAULT_RESOURCE_CATEGORIES) {
    const override = byCatId.get(def.id);
    if (!override) {
      mergedDefaults.push(def);
      continue;
    }
    byCatId.delete(def.id);
    const meta =
      override.disponibilidad_horaria && typeof override.disponibilidad_horaria === "object"
        ? override.disponibilidad_horaria
        : {};
    const hidden = override.estado === "inactivo";
    if (hidden && !includeHidden) continue;

    mergedDefaults.push({
      ...def,
      dbId: Number(override.id),
      es: override.titulo_es || def.es,
      en: override.titulo_en || override.titulo_es || def.en,
      helpsEs: override.descripcion_es || def.helpsEs,
      helpsEn: override.descripcion_en || override.descripcion_es || def.helpsEn,
      descEs: meta.subtitulo_es || def.descEs,
      descEn: meta.subtitulo_en || def.descEn,
      img: override.imagen_url || def.img,
      iconKey: (meta.iconKey as CategoryIconKey) || def.iconKey,
      accent: meta.accent || def.accent,
      layout: (meta.layout as CategoryLayout) || def.layout,
      types: Array.isArray(meta.types) && meta.types.length > 0 ? meta.types : def.types,
      hidden,
    });
  }

  // Categorías nuevas creadas por el Admin
  const customCats: ResourceCategoryDef[] = [];
  for (const [cid, row] of byCatId.entries()) {
    const meta =
      row.disponibilidad_horaria && typeof row.disponibilidad_horaria === "object"
        ? row.disponibilidad_horaria
        : {};
    const hidden = row.estado === "inactivo";
    if (hidden && !includeHidden) continue;

    customCats.push({
      id: cid,
      dbId: Number(row.id),
      types:
        Array.isArray(meta.types) && meta.types.length > 0
          ? meta.types
          : [cid],
      es: row.titulo_es || "Nueva categoría",
      en: row.titulo_en || row.titulo_es || "New category",
      descEs: meta.subtitulo_es || row.titulo_es || "",
      descEn: meta.subtitulo_en || row.titulo_en || "",
      helpsEs: row.descripcion_es || "",
      helpsEn: row.descripcion_en || row.descripcion_es || "",
      tagsEs: Array.isArray(meta.tagsEs) ? meta.tagsEs : [],
      tagsEn: Array.isArray(meta.tagsEn) ? meta.tagsEn : [],
      img: row.imagen_url || "/img/meditation-calm.jpg",
      iconKey: (meta.iconKey as CategoryIconKey) || "sparkles",
      accent: meta.accent || "#239BA2",
      layout: (meta.layout as CategoryLayout) || "guides",
      isDefault: false,
      hidden,
    });
  }

  return [...mergedDefaults, ...customCats];
}
