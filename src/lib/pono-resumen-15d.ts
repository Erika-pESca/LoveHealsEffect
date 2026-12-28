import { formatearLitros, vasosALitrosNumero } from "@/lib/hidratacion-diaria";

export interface Pono15DayReport {
  windowStart: string;
  windowEnd: string;
  daysLogged: number;
  waterDays: number;
  waterGoalDays: number;
  avgWater: number | null;
  avgLiters: number | null;
  topMoods: Array<{ id: string; label: string; count: number }>;
  medAdherencePct: number | null;
  topSymptoms: Array<{ name: string; count: number }>;
  recentEntries: any[];
  clinicalEntries: any[];
  holisticEntries: any[];
  recentVisits: Array<{ fecha: string; titulo: string; lugar: string; hora?: string }>;
  missedVisits: Array<{ fecha: string; titulo: string }>;
  upcomingVisits: any[];
  resourcesUsed: Array<{
    title: string;
    kind: string;
    categoryKey:
      | "meditacion"
      | "sanacion"
      | "coaching"
      | "lectura"
      | "alimentacion"
      | "movimiento"
      | "otro";
    completed: boolean;
    timesPracticed?: number;
  }>;
  resourcesSummary: {
    meditacion: number;
    sanacion: number;
    coaching: number;
    lectura: number;
    alimentacion: number;
    movimiento: number;
  };
  circlesJoined: Array<{ title: string; date: string }>;
  missedHealerEvents: Array<{ title: string; date: string }>;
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
    categoriaOrigen: "medico" | "sanador";
  }>;
  medicalDocuments: Array<{
    titulo: string;
    tipo: string;
    fecha: string;
    resumen: string;
    keywords: string[];
    categoriaOrigen: "medico" | "sanador";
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
    cat:
      | "meditacion"
      | "sanacion"
      | "coaching"
      | "lectura"
      | "alimentacion"
      | "movimiento"
      | "otro";
  }
> = {
  meditacion_audio: { es: "Meditación guiada", en: "Guided meditation", cat: "meditacion" },
  musicoterapia: { es: "Musicoterapia y sonido", en: "Sound & music therapy", cat: "meditacion" },
  spotify: { es: "Frecuencias / Audio", en: "Audio / Frequencies", cat: "meditacion" },
  love_circle: { es: "Círculo de sanación", en: "Healing circle", cat: "sanacion" },
  academia_lhe: { es: "Clase de coaching / Academia", en: "Coaching class / Academy", cat: "coaching" },
  workshop: { es: "Taller / Clase de coaching", en: "Coaching workshop", cat: "coaching" },
  podcast: { es: "Charla / Coaching en audio", en: "Audio talk / Coaching", cat: "coaching" },
  libro: { es: "Libro", en: "Book", cat: "lectura" },
  libro_pdf: { es: "Libro / PDF", en: "Book / PDF", cat: "lectura" },
  guia_pdf: { es: "Guía de lectura", en: "Reading guide", cat: "lectura" },
  guia_autocuidado: { es: "Alimentación y autocuidado", en: "Nutrition & self-care", cat: "alimentacion" },
  video_bam: { es: "Movimiento consciente BAM", en: "BAM Movement", cat: "movimiento" },
  tapping_eft: { es: "Tapping y regulación", en: "EFT Tapping", cat: "sanacion" },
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
  const windowStart = addDaysKey(windowEnd, -29); // Ventana exacta de 30 días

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
  const medsList: any[] = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const medsCount = medsList.length;
  const dailyPracticeCounts: Record<string, number> = {};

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
    if (Array.isArray(dayObj.practicas)) {
      dayObj.practicas.forEach((rid: any) => {
        const k = String(rid);
        dailyPracticeCounts[k] = (dailyPracticeCounts[k] || 0) + 1;
      });
    }
    if (dayObj.habits && typeof dayObj.habits === "object" && medsCount > 0) {
      const habitsObj = dayObj.habits as Record<string, any>;
      const hasAnyMedTouch = Object.keys(habitsObj).some((hk) => hk.startsWith("med-"));
      if (hasAnyMedTouch) {
        medsList.forEach((m: any, idx: number) => {
          const mid = m.id ?? idx;
          const horarios: string[] =
            Array.isArray(m.horarios) && m.horarios.length > 0
              ? m.horarios
              : [m.horario || "08:00 AM"];
          if (horarios.length <= 1) {
            const k0 = `med-${mid}-0`;
            const kMain = `med-${mid}`;
            if (k0 in habitsObj || kMain in habitsObj) {
              totalMedChecks += 1;
              if (habitsObj[k0] ?? habitsObj[kMain]) doneMedChecks += 1;
            }
          } else {
            horarios.forEach((_, dIdx) => {
              const kd = `med-${mid}-${dIdx}`;
              if (kd in habitsObj || `med-${mid}` in habitsObj) {
                totalMedChecks += 1;
                if (habitsObj[kd]) doneMedChecks += 1;
              }
            });
          }
        });
      }
    }
  }

  const avgWater =
    waterDays > 0 ? Math.round((waterSum / waterDays) * 10) / 10 : null;
  const avgLiters = avgWater !== null ? vasosALitrosNumero(avgWater) : null;
  const medAdherencePct =
    totalMedChecks > 0 ? Math.round((doneMedChecks / totalMedChecks) * 100) : null;

  const topMoods = Object.entries(moodCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({
      id,
      label: MOOD_LABELS[id]?.[isEs ? "es" : "en"] || id,
      count,
    }));

  // 2. Registros de evolución y síntomas en los últimos 15 días (separados por origen clínico vs holístico)
  const CLINICAL_TYPES = new Set([
    "cita",
    "procedimiento",
    "medicamento",
    "diagnostico",
    "documento",
  ]);
  const recentEntries = (Array.isArray(timeline) ? timeline : [])
    .filter((e) => {
      const d = String(e.fecha || "").slice(0, 10);
      return d >= windowStart && d <= windowEnd;
    })
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 12);

  const clinicalEntries = recentEntries
    .filter((e) => CLINICAL_TYPES.has(String(e.tipo || "").toLowerCase()))
    .slice(0, 6);
  const holisticEntries = recentEntries
    .filter((e) => {
      const tipo = String(e.tipo || "").toLowerCase();
      if (CLINICAL_TYPES.has(tipo)) return false;
      const tit = String(e.titulo || "").toLowerCase();
      // Evitar duplicar asistencias a círculos que ya aparecen en la sección de participación
      if (tit.startsWith("asistió a:") || tit.startsWith("attended:")) return false;
      return true;
    })
    .slice(0, 4);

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

  // 3. Citas médicas REALIZADAS vs NO ASISTIDAS en el calendario, sin mezclar recordatorios futuros
  const allVisits = Array.isArray(ficha?.citas_medicas) ? ficha.citas_medicas : [];
  const recentVisits = allVisits
    .filter((c: any) => {
      const d = String(c.fecha || "").slice(0, 10);
      if (!d) return false;
      if (c.asistencia === "no_asistida") return false;
      if (c.asistencia === "asistida") return true;
      return d <= windowEnd;
    })
    .sort((a: any, b: any) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 5)
    .map((c: any) => ({
      fecha: String(c.fecha || "").slice(0, 10),
      titulo: String(c.titulo || "Consulta médica"),
      lugar: String(c.lugar || ""),
      hora: c.hora ? String(c.hora) : undefined,
    }));

  const missedVisits = allVisits
    .filter((c: any) => c.asistencia === "no_asistida")
    .sort((a: any, b: any) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 4)
    .map((c: any) => ({
      fecha: String(c.fecha || "").slice(0, 10),
      titulo: String(c.titulo || "Consulta médica"),
    }));

  const upcomingVisits = allVisits
    .filter((c: any) => String(c.fecha || "").slice(0, 10) > windowEnd && c.asistencia !== "asistida")
    .sort((a: any, b: any) => String(a.fecha).localeCompare(String(b.fecha)))
    .slice(0, 3);

  // 4. Participación en recursos (contando días/veces practicadas en estos 15 días)
  const resState = diary?._recursos_estado;
  const progressMap =
    resState?.progress && typeof resState.progress === "object"
      ? (resState.progress as Record<string, any>)
      : {};

  const resourcesUsed: Pono15DayReport["resourcesUsed"] = [];
  const resourcesSummary = {
    meditacion: 0,
    sanacion: 0,
    coaching: 0,
    lectura: 0,
    alimentacion: 0,
    movimiento: 0,
  };

  const candidateIds = new Set<string>([
    ...Object.keys(progressMap),
    ...Object.keys(dailyPracticeCounts),
  ]);

  for (const rid of candidateIds) {
    const entry = progressMap[rid];
    const updatedDay = entry?.updatedAt ? String(entry.updatedAt).slice(0, 10) : "";
    const times = dailyPracticeCounts[rid] || (updatedDay >= windowStart ? 1 : 0);
    if (times <= 0) continue;

    const found = (resources || []).find(
      (r: any) => String(r.id || r.titulo_es) === String(rid)
    );
    if (found) {
      const kindMeta = TYPE_LABELS[found.tipo_contenido];
      const cat = kindMeta?.cat || "otro";
      if (cat !== "otro") {
        resourcesSummary[cat] += times;
      }
      resourcesUsed.push({
        title: isEs ? found.titulo_es : found.titulo_en || found.titulo_es,
        kind: kindMeta ? (isEs ? kindMeta.es : kindMeta.en) : found.tipo_contenido || "Recurso",
        categoryKey: cat,
        completed: Boolean(entry?.completed),
        timesPracticed: times,
      });
    }
  }

  // Círculos y sesiones de sanación asistidos vs no asistidos en el calendario
  const circlesJoined: Array<{ title: string; date: string }> = [];
  const missedHealerEvents: Array<{ title: string; date: string }> = [];
  let healingSessionsCount = 0;
  (healerSessions || [])
    .filter((s: any) => s.estado_cita !== "cancelada")
    .forEach((s: any) => {
      const rawLoc = String(s.enlace_o_lugar || "");
      const cleanLoc = rawLoc.replace(/^\[CIRCLE:\d+\]\s*/, "").split(" | ")[0];
      const d = String(s.fecha_sesion || "").slice(0, 10);
      const isCircle = /^\[CIRCLE:\d+\]/.test(rawLoc) || /circle/i.test(rawLoc);

      if (s.estado_cita === "no_asistio") {
        if (d >= windowStart && d <= windowEnd) {
          missedHealerEvents.push({ title: cleanLoc, date: d });
        }
        return;
      }

      if (isCircle) {
        if (
          s.estado_cita === "completada" ||
          (d && d <= windowEnd && d >= addDaysKey(windowEnd, -30))
        ) {
          circlesJoined.push({ title: cleanLoc, date: d });
        }
      } else if (
        s.estado_cita === "completada" ||
        (d && d <= windowEnd && d >= windowStart)
      ) {
        healingSessionsCount++;
      }
    });

  resourcesSummary.sanacion += circlesJoined.length + healingSessionsCount;

  // 5. Evolución y notas registradas por los Sanadores ESTRICTAMENTE en los últimos 15 días (máx 4)
  const healerNotes = (healerSessions || [])
    .filter((s: any) => {
      if (s.estado_cita !== "completada") return false;
      const d = String(s.fecha_sesion || "").slice(0, 10);
      if (!d || d < windowStart || d > windowEnd) return false;
      return Boolean(
        s.estado_observado_paciente ||
          s.patrones_detectados ||
          s.recomendaciones_dadas ||
          s.transcripcion_o_notas
      );
    })
    .sort((a: any, b: any) =>
      String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || ""))
    )
    .slice(0, 4)
    .map((s: any) => ({
      id: s.id,
      date: String(s.fecha_sesion || "").slice(0, 10),
      healer: String(s.enlace_o_lugar || "Sanador")
        .replace(/^\[CIRCLE:\d+\]\s*/i, "")
        .replace(/^\[CONFIRMADA\]\s*/i, "")
        .split(" | ")[0]
        .trim(),
      observed: String(s.estado_observado_paciente || "").trim(),
      patterns: String(s.patrones_detectados || "").trim(),
      advised: String(s.recomendaciones_dadas || "").trim(),
      notes: String(s.transcripcion_o_notas || "").trim(),
    }));

  // 6. Documentos leídos por script/visión clasificados por su origen ("medico" | "sanador")
  const docs = Array.isArray(ficha?.documentos_oncologo) ? ficha.documentos_oncologo : [];
  const documentInsights: Pono15DayReport["documentInsights"] = docs.slice(0, 8).map((d: any) => ({
    titulo: String(d.titulo || d.archivoNombre || "Documento clínico"),
    tipo: String(d.tipo || "Estudio / Nota médica"),
    fecha: String(d.fecha || "").slice(0, 10),
    resumen: String(d.resumenExtraido || d.notas || "").trim(),
    keywords: Array.isArray(d.hallazgosClave) ? d.hallazgosClave : [],
    categoriaOrigen: d.categoriaOrigen === "sanador" ? "sanador" : "medico",
  }));
  const medicalDocuments = documentInsights
    .filter((d) => d.categoriaOrigen !== "sanador")
    .slice(0, 6);

  // 7. Puntos de consulta sugeridos según hallazgos reales de los 15 días
  const questionsDoctor: string[] = [];
  if (topSymptoms.length > 0) {
    questionsDoctor.push(
      isEs
        ? `En los últimos 30 días registré ${topSymptoms
            .slice(0, 2)
            .map((s) => `${s.name.toLowerCase()} (${s.count} reg.)`)
            .join(" y ")}. ¿Requiere ajuste de soporte o es esperado en mi etapa?`
        : `Over the past 30 days I recorded ${topSymptoms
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
      ? "Definir signos de alarma específicos a vigilar durante los próximos 30 días."
      : "Clarify specific warning signs to monitor over the next 30 days."
  );

  const questionsHealer: string[] = [];
  if (topMoods.length > 0) {
    questionsHealer.push(
      isEs
        ? `Durante estos 30 días predominó el estado «${topMoods[0].label}» (${topMoods[0].count} días). ¿Qué práctica de regulación se recomienda priorizar?`
        : `Over the past 30 days «${topMoods[0].label}» was predominant (${topMoods[0].count} days). Which regulation practice should be prioritized?`
    );
  }
  if (avgWater !== null) {
    questionsHealer.push(
      isEs
        ? `El promedio de hidratación fue de ${avgWater} vasos/día (${formatearLitros(avgWater)}). Revisar pautas de hidratación y alimentación antiinflamatoria.`
        : `Daily hydration averaged ${avgWater} glasses/day (${formatearLitros(avgWater)}). Review hydration and anti-inflammatory nutrition guidelines.`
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
    avgLiters,
    topMoods,
    medAdherencePct,
    topSymptoms,
    recentEntries,
    clinicalEntries,
    holisticEntries,
    recentVisits,
    missedVisits,
    upcomingVisits,
    resourcesUsed,
    resourcesSummary,
    circlesJoined,
    missedHealerEvents,
    healerNotes,
    documentInsights,
    medicalDocuments,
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
    `INFORME CONSOLIDADO DE 30 DÍAS (${report.windowStart} a ${report.windowEnd})`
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
      ? `${report.avgWater}/8 vasos/día · ${formatearLitros(report.avgWater)} (${report.waterGoalDays} días en meta)`
      : "Sin registro de agua";
  const medAdhText =
    report.medAdherencePct !== null
      ? ` · Adherencia medicación: ${report.medAdherencePct}%`
      : "";

  lines.push(
    `2. RECONTEO DIARIO (30 DÍAS): Estado emocional: ${moodText} · Hidratación: ${waterText}${medAdhText}.`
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
