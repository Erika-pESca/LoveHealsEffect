export interface Pono15DayReport {
  windowStart: string;
  windowEnd: string;
  daysLogged: number;
  avgWater: number | null;
  topMoods: Array<{ id: string; label: string; count: number }>;
  medAdherencePct: number | null;
  topSymptoms: Array<{ name: string; count: number }>;
  recentEntries: any[];
  recentVisits: any[];
  upcomingVisits: any[];
  resourcesUsed: Array<{ title: string; kind: string; completed: boolean }>;
  circlesJoined: Array<{ title: string; date: string }>;
  healerNotes: Array<{ date: string; healer: string; observed: string; advised: string }>;
  documentInsights: Array<{ titulo: string; fecha: string; resumen: string; keywords: string[] }>;
  questionsDoctor: string[];
  questionsHealer: string[];
}

const MOOD_LABELS: Record<string, { es: string; en: string }> = {
  radiante: { es: "Radiante", en: "Radiant" },
  tranquila: { es: "Tranquila", en: "Calm" },
  cansada: { es: "Cansada", en: "Tired" },
  ansiosa: { es: "Ansiosa", en: "Anxious" },
  triste: { es: "Triste", en: "Sad" },
  dolor: { es: "Con molestias", en: "In discomfort" },
};

const TYPE_LABELS: Record<string, { es: string; en: string }> = {
  meditacion_audio: { es: "Meditación", en: "Meditation" },
  musicoterapia: { es: "Musicoterapia", en: "Music therapy" },
  spotify: { es: "Música y frecuencias", en: "Music & frequencies" },
  video_bam: { es: "Movimiento BAM", en: "BAM Movement" },
  libro: { es: "Libro", en: "Book" },
  podcast: { es: "Podcast", en: "Podcast" },
  tapping_eft: { es: "Tapping EFT", en: "EFT Tapping" },
  guia_autocuidado: { es: "Cocina / Guía", en: "Kitchen / Guide" },
  guia_pdf: { es: "Guía PDF", en: "PDF Guide" },
};

const SYMPTOM_LIST = [
  "dolor",
  "náuseas",
  "nauseas",
  "fatiga",
  "cansancio",
  "fiebre",
  "mareo",
  "insomnio",
  "ansiedad",
  "hinchazón",
  "hinchazon",
  "neuropatía",
  "neuropatia",
  "falta de apetito",
  "dolor de cabeza",
  "sofocos",
  "nausea",
  "pain",
  "fatigue",
  "insomnia",
];

function toDateKey(d: Date): string {
  return d.toLocaleDateString("en-CA");
}

function addDaysKey(baseKey: string, delta: number): string {
  const d = new Date(`${baseKey}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

/**
 * Script local PONO (100% sin API externa): consolida los últimos 15 días de la paciente
 * cruzando bienestar diario (ánimo, agua, medicinas), participación en recursos, citas,
 * documentos analizados localmente y evolución registrada por los sanadores.
 */
export function buildPono15DayReport(params: {
  ficha: any;
  timeline: any[];
  healerSessions?: any[];
  resources?: any[];
  isEs: boolean;
}): Pono15DayReport {
  const { ficha, timeline = [], healerSessions = [], resources = [], isEs } = params;
  const windowEnd = toDateKey(new Date());
  const windowStart = addDaysKey(windowEnd, -14); // últimos 15 días incluyendo hoy

  // 1. Bienestar diario (últimos 15 días)
  const diary =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? ficha.bienestar_diario
      : {};

  let daysLogged = 0;
  let waterSum = 0;
  let waterDays = 0;
  const moodCounts: Record<string, number> = {};
  let totalMedChecks = 0;
  let doneMedChecks = 0;
  const medsCount = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios.length
    : 0;

  for (const [key, val] of Object.entries(diary)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    if (key < windowStart || key > windowEnd) continue;
    const dayObj = val as any;
    if (!dayObj || typeof dayObj !== "object") continue;

    daysLogged++;
    if (typeof dayObj.water === "number" && dayObj.water > 0) {
      waterSum += dayObj.water;
      waterDays++;
    }
    if (dayObj.mood) {
      moodCounts[String(dayObj.mood)] = (moodCounts[String(dayObj.mood)] || 0) + 1;
    }
    if (dayObj.habits && typeof dayObj.habits === "object" && medsCount > 0) {
      const medEntries = Object.entries(dayObj.habits).filter(([hk]) =>
        hk.startsWith("med-")
      );
      if (medEntries.length > 0) {
        totalMedChecks += medEntries.length;
        doneMedChecks += medEntries.filter(([, v]) => Boolean(v)).length;
      }
    }
  }

  const avgWater =
    waterDays > 0 ? Math.round((waterSum / waterDays) * 10) / 10 : null;
  const medAdherencePct =
    totalMedChecks > 0 ? Math.round((doneMedChecks / totalMedChecks) * 100) : null;

  const topMoods = Object.entries(moodCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({
      id,
      label: MOOD_LABELS[id]?.[isEs ? "es" : "en"] || id,
      count,
    }));

  // 2. Bitácora clínica y síntomas (últimos 15 días)
  const recentEntries = (Array.isArray(timeline) ? timeline : [])
    .filter((e) => {
      const d = String(e.fecha || "").slice(0, 10);
      return d >= windowStart && d <= windowEnd;
    })
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 8);

  const symCounts: Record<string, number> = {};
  recentEntries.forEach((e) => {
    const tags: string[] = Array.isArray(e.etiquetas) ? e.etiquetas : [];
    const blob = `${e.titulo || ""} ${e.detalle || ""} ${tags.join(" ")}`.toLowerCase();
    SYMPTOM_LIST.forEach((sym) => {
      if (blob.includes(sym)) {
        symCounts[sym] = (symCounts[sym] || 0) + 1;
      }
    });
  });
  const topSymptoms = Object.entries(symCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      count,
    }));

  // 3. Citas médicas recientes (15 días) y próximas
  const allVisits = Array.isArray(ficha?.citas_medicas) ? ficha.citas_medicas : [];
  const recentVisits = allVisits
    .filter((c: any) => {
      const d = String(c.fecha || "").slice(0, 10);
      return d >= windowStart && d <= windowEnd;
    })
    .sort((a: any, b: any) => String(b.fecha).localeCompare(String(a.fecha)));
  const upcomingVisits = allVisits
    .filter((c: any) => String(c.fecha || "").slice(0, 10) > windowEnd)
    .sort((a: any, b: any) => String(a.fecha).localeCompare(String(b.fecha)))
    .slice(0, 3);

  // 4. Participación en recursos (meditaciones, libros, videos, recetas)
  const resState = diary?._recursos_estado;
  const progressMap =
    resState?.progress && typeof resState.progress === "object"
      ? (resState.progress as Record<string, any>)
      : {};

  const resourcesUsed: Array<{ title: string; kind: string; completed: boolean }> = [];
  for (const [rid, entry] of Object.entries(progressMap)) {
    const updatedDay = entry?.updatedAt ? String(entry.updatedAt).slice(0, 10) : "";
    if (updatedDay && updatedDay < windowStart) continue;
    const found = (resources || []).find(
      (r: any) => String(r.id || r.titulo_es) === String(rid)
    );
    if (found) {
      const kindMeta = TYPE_LABELS[found.tipo_contenido];
      resourcesUsed.push({
        title: isEs ? found.titulo_es : found.titulo_en || found.titulo_es,
        kind: kindMeta ? (isEs ? kindMeta.es : kindMeta.en) : found.tipo_contenido || "",
        completed: Boolean(entry?.completed),
      });
    }
  }

  // Healing Circles en los que se inscribió en últimos 15 días o próximos
  const circlesJoined: Array<{ title: string; date: string }> = [];
  (healerSessions || [])
    .filter((s: any) => s.estado_cita !== "cancelada")
    .forEach((s: any) => {
      const rawLoc = String(s.enlace_o_lugar || "");
      if (!/^\[CIRCLE:\d+\]/.test(rawLoc)) return;
      const cleanLoc = rawLoc.replace(/^\[CIRCLE:\d+\]\s*/, "").split(" | ")[0];
      const d = String(s.fecha_sesion || "").slice(0, 10);
      if (d >= windowStart) {
        circlesJoined.push({ title: cleanLoc, date: d });
      }
    });

  // 5. Notas y evolución escrita por sanadores
  const healerNotes = (healerSessions || [])
    .filter(
      (s: any) =>
        s.estado_cita === "completada" &&
        (s.estado_observado_paciente || s.recomendaciones_dadas || s.transcripcion_o_notas)
    )
    .sort((a: any, b: any) =>
      String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || ""))
    )
    .slice(0, 4)
    .map((s: any) => ({
      date: String(s.fecha_sesion || "").slice(0, 10),
      healer: String(s.enlace_o_lugar || "").replace(/^\[CIRCLE:\d+\]\s*/, "").split(" | ")[0],
      observed: String(s.estado_observado_paciente || s.transcripcion_o_notas || "").trim(),
      advised: String(s.recomendaciones_dadas || "").trim(),
    }));

  // 6. Documentos subidos y analizados localmente
  const docs = Array.isArray(ficha?.documentos_oncologo) ? ficha.documentos_oncologo : [];
  const documentInsights = docs.slice(0, 4).map((d: any) => ({
    titulo: String(d.titulo || d.archivoNombre || "Documento"),
    fecha: String(d.fecha || "").slice(0, 10),
    resumen: String(d.resumenExtraido || d.notas || "").trim(),
    keywords: Array.isArray(d.hallazgosClave) ? d.hallazgosClave : [],
  }));

  // 7. Preguntas sugeridas dinámicas según datos reales de los 15 días
  const questionsDoctor: string[] = [];
  if (topSymptoms.length > 0) {
    questionsDoctor.push(
      isEs
        ? `En los últimos 15 días presenté ${topSymptoms
            .slice(0, 2)
            .map((s) => s.name.toLowerCase())
            .join(" y ")}. ¿Es esperado en mi etapa actual o requiere ajuste?`
        : `Over the past 15 days I noticed ${topSymptoms
            .slice(0, 2)
            .map((s) => s.name.toLowerCase())
            .join(" and ")}. Is this expected or does it need adjustment?`
    );
  }
  if (medsCount > 0) {
    questionsDoctor.push(
      isEs
        ? `¿Debo mantener o ajustar alguna dosis de mis ${medsCount} medicamentos actuales${
            Array.isArray(ficha?.suplementos) && ficha.suplementos.length > 0
              ? " y su compatibilidad con mis suplementos"
              : ""
          }?`
        : `Should I keep or adjust any dose of my ${medsCount} current medications${
            Array.isArray(ficha?.suplementos) && ficha.suplementos.length > 0
              ? " and their compatibility with my supplements"
              : ""
          }?`
    );
  }
  if (documentInsights.some((d: any) => d.resumen)) {
    questionsDoctor.push(
      isEs
        ? "Según los últimos resultados/documentos adjuntos, ¿qué valores debemos vigilar en el próximo control?"
        : "Based on my latest uploaded labs/documents, which values should we monitor next?"
    );
  }
  questionsDoctor.push(
    isEs
      ? "¿Qué señales de alerta debo vigilar en las próximas 2 semanas?"
      : "What warning signs should I watch for over the next 2 weeks?"
  );

  const questionsHealer: string[] = [];
  if (topMoods.some((m) => m.id === "ansiosa" || m.id === "cansada" || m.id === "triste")) {
    questionsHealer.push(
      isEs
        ? `Últimamente me he sentido con días de ${topMoods[0].label.toLowerCase()}. ¿Qué práctica suave me recomiendas para estos días?`
        : `Lately I've had ${topMoods[0].label.toLowerCase()} days. What gentle practice do you recommend?`
    );
  }
  if (avgWater !== null && avgWater < 6) {
    questionsHealer.push(
      isEs
        ? `Mi promedio de hidratación fue de ${avgWater} vasos/día. ¿Qué infusiones o rutinas me ayudan a hidratarme mejor?`
        : `My hydration averaged ${avgWater} glasses/day. What teas or routines can help?`
    );
  }
  questionsHealer.push(
    isEs
      ? resourcesUsed.length > 0
        ? `Estuve practicando ${resourcesUsed[0].title}. ¿Con qué recurso me sugieres continuar esta semana?`
        : "¿Qué meditación, audio o rutina BAM se adapta mejor a mi energía actual?"
      : resourcesUsed.length > 0
        ? `I've been using ${resourcesUsed[0].title}. Which resource should I continue with this week?`
        : "Which meditation, audio, or BAM routine fits my current energy best?"
  );

  return {
    windowStart,
    windowEnd,
    daysLogged,
    avgWater,
    topMoods,
    medAdherencePct,
    topSymptoms,
    recentEntries,
    recentVisits,
    upcomingVisits,
    resourcesUsed,
    circlesJoined,
    healerNotes,
    documentInsights,
    questionsDoctor: questionsDoctor.slice(0, 4),
    questionsHealer: questionsHealer.slice(0, 4),
  };
}
