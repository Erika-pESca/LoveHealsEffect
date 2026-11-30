export interface Pono15DayReport {
  windowStart: string;
  windowEnd: string;
  daysLogged: number;
  waterDays: number;
  waterGoalDays: number;
  avgWater: number | null;
  topMoods: Array<{ id: string; label: string; count: number }>;
  medAdherencePct: number | null;
  topSymptoms: Array<{ name: string; count: number }>;
  recentEntries: any[];
  recentVisits: Array<{ fecha: string; titulo: string; lugar: string; hora?: string }>;
  upcomingVisits: any[];
  resourcesUsed: Array<{
    title: string;
    kind: string;
    categoryKey: "meditacion" | "lectura" | "alimentacion" | "movimiento" | "otro";
    completed: boolean;
  }>;
  resourcesSummary: {
    meditacion: number;
    lectura: number;
    alimentacion: number;
    movimiento: number;
  };
  circlesJoined: Array<{ title: string; date: string }>;
  healerNotes: Array<{
    id?: number | string;
    date: string;
    healer: string;
    observed: string;
    patterns: string;
    advised: string;
    notes: string;
  }>;
  documentInsights: Array<{
    titulo: string;
    tipo: string;
    fecha: string;
    resumen: string;
    keywords: string[];
  }>;
  questionsDoctor: string[];
  questionsHealer: string[];
}

const MOOD_LABELS: Record<string, { es: string; en: string }> = {
  radiante: { es: "Con buena energía", en: "Good energy" },
  tranquila: { es: "Tranquila / Estable", en: "Calm / Stable" },
  cansada: { es: "Fatiga / Cansancio", en: "Fatigue / Tiredness" },
  ansiosa: { es: "Ansiedad / Inquietud", en: "Anxiety / Restlessness" },
  triste: { es: "Ánimo bajo", en: "Low mood" },
  dolor: { es: "Con malestar físico", en: "Physical discomfort" },
};

const TYPE_LABELS: Record<
  string,
  {
    es: string;
    en: string;
    cat: "meditacion" | "lectura" | "alimentacion" | "movimiento" | "otro";
  }
> = {
  meditacion_audio: { es: "Meditación guiada", en: "Guided meditation", cat: "meditacion" },
  musicoterapia: { es: "Musicoterapia", en: "Music therapy", cat: "meditacion" },
  spotify: { es: "Frecuencias / Audio", en: "Audio / Frequencies", cat: "meditacion" },
  podcast: { es: "Podcast", en: "Podcast", cat: "meditacion" },
  libro: { es: "Libro", en: "Book", cat: "lectura" },
  libro_pdf: { es: "Libro / PDF", en: "Book / PDF", cat: "lectura" },
  guia_pdf: { es: "Guía de lectura", en: "Reading guide", cat: "lectura" },
  guia_autocuidado: { es: "Alimentación y autocuidado", en: "Nutrition & self-care", cat: "alimentacion" },
  video_bam: { es: "Movimiento consciente BAM", en: "BAM Movement", cat: "movimiento" },
  tapping_eft: { es: "Regulación / Tapping EFT", en: "EFT Tapping", cat: "movimiento" },
};

const SYMPTOM_LIST = [
  "dolor",
  "náuseas",
  "nauseas",
  "vómito",
  "vomito",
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
  "estreñimiento",
  "diarrea",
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
 * Motor PONO por Script Local (0 llamadas a APIs externas):
 * Consolida el reconteo exacto de los últimos 15 días de la paciente:
 * perfil, citas realizadas, estado emocional diario, hidratación (vasos/día),
 * adherencia de medicación, recursos practicados, documentos leídos y evolución de sanadores.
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
  const windowStart = addDaysKey(windowEnd, -14); // Ventana exacta de 15 días

  // 1. Reconteo diario (hidratación, estado emocional y medicación)
  const diary =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? ficha.bienestar_diario
      : {};

  let daysLogged = 0;
  let waterSum = 0;
  let waterDays = 0;
  let waterGoalDays = 0;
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
      if (dayObj.water >= 6) waterGoalDays++;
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
    .map(([id, count]) => ({
      id,
      label: MOOD_LABELS[id]?.[isEs ? "es" : "en"] || id,
      count,
    }));

  // 2. Registros de evolución y síntomas en los últimos 15 días (excluyendo recordatorios futuros)
  const recentEntries = (Array.isArray(timeline) ? timeline : [])
    .filter((e) => {
      const d = String(e.fecha || "").slice(0, 10);
      return d >= windowStart && d <= windowEnd;
    })
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 10);

  const symCounts: Record<string, number> = {};
  recentEntries.forEach((e) => {
    const tags: string[] = Array.isArray(e.etiquetas) ? e.etiquetas : [];
    const blob = `${e.titulo || ""} ${e.detalle || ""} ${tags.join(" ")}`.toLowerCase();
    SYMPTOM_LIST.forEach((sym) => {
      if (blob.includes(sym)) {
        const canonical =
          sym === "nauseas"
            ? "náuseas"
            : sym === "vomito"
              ? "vómito"
              : sym === "hinchazon"
                ? "hinchazón"
                : sym === "neuropatia"
                  ? "neuropatía"
                  : sym;
        symCounts[canonical] = (symCounts[canonical] || 0) + 1;
      }
    });
  });

  const topSymptoms = Object.entries(symCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      count,
    }));

  // 3. Citas médicas REALIZADAS (pasadas o hasta hoy), sin mezclar recordatorios futuros
  const allVisits = Array.isArray(ficha?.citas_medicas) ? ficha.citas_medicas : [];
  const recentVisits = allVisits
    .filter((c: any) => {
      const d = String(c.fecha || "").slice(0, 10);
      return Boolean(d) && d <= windowEnd;
    })
    .sort((a: any, b: any) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 5)
    .map((c: any) => ({
      fecha: String(c.fecha || "").slice(0, 10),
      titulo: String(c.titulo || "Consulta médica"),
      lugar: String(c.lugar || ""),
      hora: c.hora ? String(c.hora) : undefined,
    }));

  const upcomingVisits = allVisits
    .filter((c: any) => String(c.fecha || "").slice(0, 10) > windowEnd)
    .sort((a: any, b: any) => String(a.fecha).localeCompare(String(b.fecha)))
    .slice(0, 3);

  // 4. Participación en recursos (meditaciones, libros, alimentación/recetas, movimiento BAM)
  const resState = diary?._recursos_estado;
  const progressMap =
    resState?.progress && typeof resState.progress === "object"
      ? (resState.progress as Record<string, any>)
      : {};

  const resourcesUsed: Pono15DayReport["resourcesUsed"] = [];
  const resourcesSummary = {
    meditacion: 0,
    lectura: 0,
    alimentacion: 0,
    movimiento: 0,
  };

  for (const [rid, entry] of Object.entries(progressMap)) {
    const updatedDay = entry?.updatedAt ? String(entry.updatedAt).slice(0, 10) : "";
    if (updatedDay && updatedDay < windowStart) continue;
    const found = (resources || []).find(
      (r: any) => String(r.id || r.titulo_es) === String(rid)
    );
    if (found) {
      const kindMeta = TYPE_LABELS[found.tipo_contenido];
      const cat = kindMeta?.cat || "otro";
      if (cat !== "otro") {
        resourcesSummary[cat]++;
      }
      resourcesUsed.push({
        title: isEs ? found.titulo_es : found.titulo_en || found.titulo_es,
        kind: kindMeta ? (isEs ? kindMeta.es : kindMeta.en) : found.tipo_contenido || "Recurso",
        categoryKey: cat,
        completed: Boolean(entry?.completed),
      });
    }
  }

  // Círculos de sanación asistidos (solo fechas realizadas <= hoy)
  const circlesJoined: Array<{ title: string; date: string }> = [];
  (healerSessions || [])
    .filter((s: any) => s.estado_cita !== "cancelada")
    .forEach((s: any) => {
      const rawLoc = String(s.enlace_o_lugar || "");
      if (!/^\[CIRCLE:\d+\]/.test(rawLoc) && !/circle/i.test(rawLoc)) return;
      const cleanLoc = rawLoc.replace(/^\[CIRCLE:\d+\]\s*/, "").split(" | ")[0];
      const d = String(s.fecha_sesion || "").slice(0, 10);
      if (d && d <= windowEnd && d >= addDaysKey(windowEnd, -30)) {
        circlesJoined.push({ title: cleanLoc, date: d });
      }
    });

  // 5. Evolución y notas clínicas/holísticas registradas por los Sanadores
  const healerNotes = (healerSessions || [])
    .filter(
      (s: any) =>
        s.estado_cita === "completada" &&
        (s.estado_observado_paciente ||
          s.patrones_detectados ||
          s.recomendaciones_dadas ||
          s.transcripcion_o_notas)
    )
    .sort((a: any, b: any) =>
      String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || ""))
    )
    .slice(0, 5)
    .map((s: any) => ({
      id: s.id,
      date: String(s.fecha_sesion || "").slice(0, 10),
      healer: String(s.enlace_o_lugar || "Sanador")
        .replace(/^\[CIRCLE:\d+\]\s*/, "")
        .split(" | ")[0],
      observed: String(s.estado_observado_paciente || "").trim(),
      patterns: String(s.patrones_detectados || "").trim(),
      advised: String(s.recomendaciones_dadas || "").trim(),
      notes: String(s.transcripcion_o_notas || "").trim(),
    }));

  // 6. Documentos clínicos leídos por el script local
  const docs = Array.isArray(ficha?.documentos_oncologo) ? ficha.documentos_oncologo : [];
  const documentInsights: Pono15DayReport["documentInsights"] = docs.slice(0, 6).map((d: any) => ({
    titulo: String(d.titulo || d.archivoNombre || "Documento clínico"),
    tipo: String(d.tipo || "Estudio / Nota médica"),
    fecha: String(d.fecha || "").slice(0, 10),
    resumen: String(d.resumenExtraido || d.notas || "").trim(),
    keywords: Array.isArray(d.hallazgosClave) ? d.hallazgosClave : [],
  }));

  // 7. Puntos de consulta sugeridos según hallazgos reales de los 15 días
  const questionsDoctor: string[] = [];
  if (topSymptoms.length > 0) {
    questionsDoctor.push(
      isEs
        ? `En los últimos 15 días registré ${topSymptoms
            .slice(0, 2)
            .map((s) => `${s.name.toLowerCase()} (${s.count} reg.)`)
            .join(" y ")}. ¿Requiere ajuste de soporte o es esperado en mi etapa?`
        : `Over the past 15 days I recorded ${topSymptoms
            .slice(0, 2)
            .map((s) => `${s.name.toLowerCase()} (${s.count}x)`)
            .join(" and ")}. Is this expected or does it require adjustment?`
    );
  }
  if (medsCount > 0) {
    questionsDoctor.push(
      isEs
        ? `Confirmar continuidad y dosificación del esquema actual (${medsCount} medicamentos activos)${
            Array.isArray(ficha?.suplementos) && ficha.suplementos.length > 0
              ? " y su compatibilidad con los suplementos reportados."
              : "."
          }`
        : `Confirm continuation and dosage of the current regimen (${medsCount} active medications).`
    );
  }
  if (documentInsights.some((d) => d.resumen)) {
    questionsDoctor.push(
      isEs
        ? "Revisar los parámetros reportados en los estudios adjuntos más recientes y definir fecha del próximo control."
        : "Review parameters in the latest uploaded lab/clinical documents and confirm next follow-up date."
    );
  }
  questionsDoctor.push(
    isEs
      ? "Definir signos de alarma específicos a vigilar durante los próximos 15 días."
      : "Clarify specific warning signs to monitor over the next 15 days."
  );

  const questionsHealer: string[] = [];
  if (topMoods.length > 0) {
    questionsHealer.push(
      isEs
        ? `Durante estos 15 días predominó el estado «${topMoods[0].label}» (${topMoods[0].count} días). ¿Qué práctica de regulación se recomienda priorizar?`
        : `Over the past 15 days «${topMoods[0].label}» was predominant (${topMoods[0].count} days). Which regulation practice should be prioritized?`
    );
  }
  if (avgWater !== null) {
    questionsHealer.push(
      isEs
        ? `El promedio de hidratación fue de ${avgWater} vasos/día. Revisar pautas de hidratación y alimentación antiinflamatoria.`
        : `Daily hydration averaged ${avgWater} glasses/day. Review hydration and anti-inflammatory nutrition guidelines.`
    );
  }
  questionsHealer.push(
    isEs
      ? "Acordar el plan de prácticas integrativas (meditación, lectura, movimiento suave) para las próximas dos semanas."
      : "Agree on the integrative practice plan (meditation, reading, gentle movement) for the next two weeks."
  );

  return {
    windowStart,
    windowEnd,
    daysLogged,
    waterDays,
    waterGoalDays,
    avgWater,
    topMoods,
    medAdherencePct,
    topSymptoms,
    recentEntries,
    recentVisits,
    upcomingVisits,
    resourcesUsed,
    resourcesSummary,
    circlesJoined,
    healerNotes,
    documentInsights,
    questionsDoctor: questionsDoctor.slice(0, 4),
    questionsHealer: questionsHealer.slice(0, 4),
  };
}

/**
 * Genera el texto ejecutivo formal de 15 días (100% por script local, sin API externa)
 * para almacenar en `ficha_paciente.resumen_ia_pono` y mostrar en el Portal del Sanador.
 */
export function buildFormal15DaySummaryText(params: {
  ficha: any;
  timeline?: any[];
  healerSessions?: any[];
  resources?: any[];
  caregiverName?: string | null;
  isEs?: boolean;
}): string {
  const isEs = params.isEs !== false;
  const { ficha, caregiverName } = params;
  const timeline =
    params.timeline ||
    (Array.isArray(ficha?.bitacora_clinica) ? ficha.bitacora_clinica : []);
  const report = buildPono15DayReport({
    ficha,
    timeline,
    healerSessions: params.healerSessions || [],
    resources: params.resources || [],
    isEs,
  });

  const stageMap: Record<string, string> = {
    diagnostico: "Diagnóstico",
    tratamiento_activo: "Tratamiento activo",
    cirugia_recuperacion: "Cirugía y recuperación",
    post_tratamiento: "Post-tratamiento",
  };

  const meds = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
        .map((m: any) => `${m.nombre}${m.dosis ? ` (${m.dosis})` : ""}`)
        .join(", ")
    : "";

  const lines: string[] = [];
  lines.push(
    `INFORME CONSOLIDADO DE 15 DÍAS (${report.windowStart} a ${report.windowEnd})`
  );
  lines.push(
    `1. PERFIL: ${ficha?.nombre_paciente || "Paciente"} · Etapa: ${
      stageMap[ficha?.etapa_actual] || ficha?.etapa_actual || "Diagnóstico"
    }${caregiverName ? ` · Cuidador vinculado: ${caregiverName}` : ""}.${
      ficha?.alergias ? ` Alergias: ${ficha.alergias}.` : ""
    }`
  );

  const moodText =
    report.topMoods.length > 0
      ? report.topMoods.map((m) => `${m.label} (${m.count}d)`).join(", ")
      : "Sin registros diarios en el periodo";
  const waterText =
    report.avgWater !== null
      ? `${report.avgWater}/8 vasos/día (${report.waterGoalDays} días en meta)`
      : "Sin registro de agua";
  const medAdhText =
    report.medAdherencePct !== null
      ? ` · Adherencia medicación: ${report.medAdherencePct}%`
      : "";

  lines.push(
    `2. RECONTEO DIARIO (15 DÍAS): Estado emocional: ${moodText} · Hidratación: ${waterText}${medAdhText}.`
  );

  if (ficha?.datos_nutricionales) {
    lines.push(`3. ALIMENTACIÓN Y PAUTAS: ${ficha.datos_nutricionales}`);
  }

  if (meds) {
    lines.push(`4. MEDICACIÓN ACTIVA: ${meds}.`);
  }

  if (report.resourcesUsed.length > 0 || report.circlesJoined.length > 0) {
    const parts: string[] = [];
    if (report.resourcesSummary.meditacion > 0)
      parts.push(`Meditación/Audio (${report.resourcesSummary.meditacion})`);
    if (report.resourcesSummary.lectura > 0)
      parts.push(`Libros/Guías (${report.resourcesSummary.lectura})`);
    if (report.resourcesSummary.alimentacion > 0)
      parts.push(`Alimentación (${report.resourcesSummary.alimentacion})`);
    if (report.resourcesSummary.movimiento > 0)
      parts.push(`Movimiento/BAM (${report.resourcesSummary.movimiento})`);
    if (report.circlesJoined.length > 0)
      parts.push(`Círculos asistidos (${report.circlesJoined.length})`);
    lines.push(
      `5. PARTICIPACIÓN EN RECURSOS: ${parts.join(", ")} — ${report.resourcesUsed
        .slice(0, 3)
        .map((r) => r.title)
        .join("; ")}.`
    );
  }

  if (report.recentVisits.length > 0) {
    lines.push(
      `6. CITAS MÉDICAS TENIDAS: ${report.recentVisits
        .slice(0, 3)
        .map((v) => `${v.titulo} (${v.fecha})`)
        .join("; ")}.`
    );
  }

  if (report.documentInsights.some((d) => d.resumen)) {
    const topDoc = report.documentInsights.find((d) => d.resumen)!;
    lines.push(
      `7. LECTURA DE DOCUMENTOS: ${topDoc.titulo} (${topDoc.fecha}) → ${topDoc.resumen}`
    );
  }

  if (report.healerNotes.length > 0) {
    const latest = report.healerNotes[0];
    lines.push(
      `8. ÚLTIMA EVOLUCIÓN DEL SANADOR [${latest.date}]: ${
        latest.observed || latest.notes
      }${latest.advised ? ` | Plan: ${latest.advised}` : ""}`
    );
  }

  return lines.join("\n");
}
