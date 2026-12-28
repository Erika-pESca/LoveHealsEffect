/**
 * Motor local puro de clasificación y recomendación por estado emocional para PONO.
 * Libre de dependencias de servidor (fs/path) para poder usarse tanto en cliente como en API.
 */
export type MoodLang = "es" | "en";

export const MOOD_TYPES: Record<string, string[]> = {
  radiante: ["video_bam", "guia_autocuidado"],
  tranquila: ["meditacion_audio", "guia_autocuidado"],
  cansada: ["musicoterapia", "meditacion_audio"],
  ansiosa: ["meditacion_audio", "musicoterapia"],
  triste: ["meditacion_audio", "love_circle"],
  dolor: ["guia_autocuidado", "meditacion_audio"],
};

export const MOOD_MSG: Record<string, Record<MoodLang, string>> = {
  radiante: {
    es: "¡Qué hermoso verte radiante! Aprovecha esa energía con algo de movimiento suave.",
    en: "How lovely to see you radiant! Use that energy with some gentle movement.",
  },
  tranquila: {
    es: "Qué bien que estés en calma. Estas prácticas ayudan a sostenerla.",
    en: "Great that you feel calm. These practices help sustain it.",
  },
  cansada: {
    es: "Descansar también es sanar. Hoy elige algo suave, sin exigirte.",
    en: "Resting is healing too. Pick something gentle today, no pressure.",
  },
  ansiosa: {
    es: "Respira conmigo. Estas prácticas están pensadas para calmar la mente.",
    en: "Breathe with me. These practices are made to calm the mind.",
  },
  triste: {
    es: "Está bien sentirlo. No estás sola; esto puede acompañarte hoy.",
    en: "It's okay to feel it. You're not alone; this can keep you company today.",
  },
  dolor: {
    es: "Gracias por contarlo. Si las molestias son nuevas o intensas, avísale a tu equipo médico. Mientras tanto, esto puede aliviar.",
    en: "Thanks for sharing. If discomfort is new or intense, tell your medical team. Meanwhile, this may help.",
  },
};

export const NOTE_KEYWORDS: Array<[RegExp, string]> = [
  [/(dormir|sueñ|insomn|noche|sleep)/i, "musicoterapia"],
  [/(náusea|nausea|comer|apetito|aliment|cocina|nutri|eat)/i, "guia_autocuidado"],
  [/(miedo|ansied|nervi|resultado|cita|scan|fear|anxi|worr)/i, "meditacion_audio"],
  [/(sola|soledad|llor|apoyo|lonely|cry|support)/i, "love_circle"],
  [/(dolor|molest|pain|ache)/i, "guia_autocuidado"],
  [/(energ|mover|rigid|cuerpo|stretch|body)/i, "video_bam"],
];

export const REASON: Record<string, Record<MoodLang, string>> = {
  video_bam: { es: "Movimiento suave que reconecta con tu cuerpo.", en: "Gentle movement that reconnects you with your body." },
  meditacion_audio: { es: "Una pausa guiada para calmar tu mente.", en: "A guided pause to calm your mind." },
  musicoterapia: { es: "Sonidos que invitan al descanso profundo.", en: "Sounds that invite deep rest." },
  guia_autocuidado: { es: "Información práctica para cuidarte mejor.", en: "Practical information to care for yourself." },
  love_circle: { es: "Comunidad: compartir con quienes te entienden.", en: "Community: share with people who understand." },
  workshop: { es: "Un espacio para aprender y acompañarte.", en: "A space to learn and feel supported." },
};

export const MOOD_TAG_REASON: Record<string, { es: string; en: string }> = {
  radiante: { es: "Recomendado para potenciar tu energía de hoy", en: "Recommended to boost today's bright energy" },
  tranquila: { es: "Ideal para acompañar tu momento de calma", en: "Ideal to accompany your calm moment" },
  cansada: { es: "Pensado para darte descanso suave cuando estás cansada", en: "Designed for gentle rest when you feel tired" },
  ansiosa: { es: "Etiquetado especialmente para calmar la ansiedad", en: "Specially tagged to ease anxiety" },
  triste: { es: "Elegido para acompañarte con ternura cuando hay tristeza", en: "Chosen to hold space gently when feeling sad" },
  dolor: { es: "Etiquetado para aliviar molestias y cuidar tu cuerpo", en: "Tagged to soothe discomfort and care for your body" },
};

export interface RankedMoodPick {
  id: number;
  reason: string;
  matchedByTag: boolean;
}

export function getResourceMoodTags(r: any): string[] {
  const fromCol = Array.isArray(r?.etiquetas_emocionales) ? r.etiquetas_emocionales : [];
  const fromMeta = Array.isArray(r?.disponibilidad_horaria?.mood_tags)
    ? r.disponibilidad_horaria.mood_tags
    : [];
  const raw = fromCol.length > 0 ? fromCol : fromMeta;
  return raw.map((t: any) => String(t).trim().toLowerCase()).filter(Boolean);
}

export function rankResourcesByMood(
  resources: any[],
  mood: string,
  note: string,
  lang: MoodLang
): RankedMoodPick[] {
  const types = MOOD_TYPES[mood] || ["meditacion_audio", "guia_autocuidado"];
  const noteTypes = NOTE_KEYWORDS.filter(([re]) => re.test(note)).map(([, t]) => t);
  const validResources = (resources || []).filter((r) => r && r.id != null);
  const hasAnyTagged = validResources.some((r) => getResourceMoodTags(r).length > 0);

  const scored = validResources
    .map((r) => {
      const explicitTags = getResourceMoodTags(r);
      const matchedByTag = explicitTags.includes(mood.toLowerCase());
      let s = matchedByTag ? 100 : 0;
      if (r.tipo_contenido === types[0]) s += 3;
      if (r.tipo_contenido === types[1]) s += 2;
      if (noteTypes.includes(r.tipo_contenido)) s += 3;
      if (s > 0 && r.es_gratuito !== false) s += 0.5;
      return { r, s, matchedByTag };
    })
    .filter((x) => (hasAnyTagged ? x.matchedByTag : x.s >= 2))
    .sort((a, b) => b.s - a.s)
    .slice(0, 10);

  return scored.map(({ r, matchedByTag }) => ({
    id: Number(r.id),
    matchedByTag,
    reason: matchedByTag
      ? MOOD_TAG_REASON[mood]?.[lang] || (REASON[r.tipo_contenido] || REASON.guia_autocuidado)[lang]
      : (REASON[r.tipo_contenido] || REASON.guia_autocuidado)[lang],
  }));
}

export function getLocalMoodRecommendation(
  mood: string,
  resources: any[],
  lang: MoodLang,
  note = ""
): { message: string; picks: RankedMoodPick[]; source: "pono-engine" } {
  return {
    message: (MOOD_MSG[mood] || MOOD_MSG.tranquila)[lang],
    picks: rankResourcesByMood(resources, mood, note, lang),
    source: "pono-engine",
  };
}
