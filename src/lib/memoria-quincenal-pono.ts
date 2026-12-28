import crypto from "crypto";
import fs from "fs";
import path from "path";
import { buildPono15DayReport, type Pono15DayReport } from "@/lib/pono-resumen-15d";

export interface PonoQuincenaMetrics {
  topMood: string;
  daysLogged: number;
  avgWater: number | null;
  medAdherencePct: number | null;
  practicesCount: number;
  visitsCount: number;
}

export interface PonoQuincenaSnapshot {
  periodKey: string;
  start: string;
  end: string;
  updatedAt: string;
  metrics: PonoQuincenaMetrics;
  compactSummaryEs: string;
  compactSummaryEn: string;
  memoriaMedicaEs?: string;
  memoriaSanadorEs?: string;
  memoriaMedicaEn?: string;
  memoriaSanadorEn?: string;
}

export interface PonoSessionsConsolidation {
  workedAndProgress: string;
  areasToImprove: string;
  integratedRecommendations: string;
  notesDigest?: string;
}

export interface PonoAudienceSynthesis {
  executiveSummary: string;
  comparisonWithPrevious: string;
  keyHighlights: string[];
  suggestedQuestions: string[];
  sessionsConsolidation?: PonoSessionsConsolidation;
  source: "gemini-api" | "pono-engine";
  generatedAt: string;
  previousPeriodLabel: string | null;
}

export interface PonoCachedReports {
  dataHash: string;
  es?: {
    medico?: PonoAudienceSynthesis;
    sanador?: PonoAudienceSynthesis;
  };
  en?: {
    medico?: PonoAudienceSynthesis;
    sanador?: PonoAudienceSynthesis;
  };
}

function readEnvKey(key: string): string {
  const fromEnv = (process.env[key] || "").trim();
  if (fromEnv && !fromEnv.includes("tu-api-key")) return fromEnv;
  for (const file of [".env.local", ".env"]) {
    try {
      const full = path.join(process.cwd(), file);
      if (!fs.existsSync(full)) continue;
      const raw = fs.readFileSync(full, "utf8");
      const m = raw.match(new RegExp(`^${key}=(.+)$`, "m"));
      if (m && m[1]) {
        const cleaned = m[1].trim().replace(/^["']|["']$/g, "");
        if (cleaned && !cleaned.includes("tu-api-key")) return cleaned;
      }
    } catch {
      // ignore
    }
  }
  return "";
}

export function getGeminiApiKey(): string {
  return (
    readEnvKey("GEMINI_API_KEY") ||
    readEnvKey("GOOGLE_GENERATIVE_AI_API_KEY") ||
    readEnvKey("GOOGLE_API_KEY")
  );
}

function truncateText(value: string | undefined | null, maxLen: number): string {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

function toIsoDate(d: Date): string {
  return d.toLocaleDateString("en-CA");
}

function shiftDays(iso: string, delta: number): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

/**
 * Clave calendario quincenal fija (1-15 o 16-fin de mes) para guardar cierres ordenados
 * sin acumular docenas de registros diarios.
 */
export function getCalendarQuincenaBounds(dateIso?: string): {
  periodKey: string;
  start: string;
  end: string;
} {
  const ref = dateIso ? new Date(`${dateIso.slice(0, 10)}T12:00:00`) : new Date();
  const y = ref.getFullYear();
  const m = ref.getMonth();
  const mm = String(m + 1).padStart(2, "0");
  const lastDay = new Date(y, m + 1, 0).getDate();

  return {
    periodKey: `${y}-${mm}-M`,
    start: `${y}-${mm}-01`,
    end: `${y}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

/**
 * Si aún no hay un cierre guardado de una quincena previa en la BD,
 * calcula en frío métricas ligeras de los 15 días previos (días -29 a -15) para poder comparar.
 */
function computeFallbackPreviousSnapshot(params: {
  ficha: any;
  timeline: any[];
  healerSessions: any[];
  currentStart: string;
  isEs: boolean;
}): PonoQuincenaSnapshot | null {
  const { ficha, timeline, healerSessions, currentStart, isEs } = params;
  const prevEnd = shiftDays(currentStart, -1);
  const prevStart = shiftDays(prevEnd, -29);

  const diary =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? ficha.bienestar_diario
      : {};

  const prevDates = Object.keys(diary).filter(
    (k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && k >= prevStart && k <= prevEnd
  );
  const prevEntries = (timeline || []).filter((e: any) => {
    const f = String(e?.fecha || "").slice(0, 10);
    return f >= prevStart && f <= prevEnd;
  });
  const prevSessions = (healerSessions || []).filter((s: any) => {
    const f = String(s?.fecha_sesion || "").slice(0, 10);
    return (
      f >= prevStart &&
      f <= prevEnd &&
      (s?.estado_observado_paciente || s?.recomendaciones_dadas)
    );
  });

  if (prevDates.length === 0 && prevEntries.length === 0 && prevSessions.length === 0) {
    return null;
  }

  let waterSum = 0;
  let waterDays = 0;
  const moodCounts: Record<string, number> = {};
  for (const d of prevDates) {
    const entry = diary[d] || {};
    if (entry.mood) moodCounts[entry.mood] = (moodCounts[entry.mood] || 0) + 1;
    if (typeof entry.water === "number" && entry.water > 0) {
      waterSum += entry.water;
      waterDays++;
    }
  }
  const topMoodId = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "";
  const avgWater = waterDays > 0 ? Math.round((waterSum / waterDays) * 10) / 10 : null;

  const summaryEs = truncateText(
    `Periodo ${prevStart} a ${prevEnd}: ${prevDates.length} días registrados${topMoodId ? `, ánimo frecuente ${topMoodId}` : ""
    }${avgWater !== null ? `, agua ${avgWater}/8 vasos` : ""}, ${prevEntries.length
    } notas en bitácora y ${prevSessions.length} seguimientos de sanador.`,
    300
  );
  const summaryEn = truncateText(
    `Window ${prevStart} to ${prevEnd}: ${prevDates.length} days logged${topMoodId ? `, main mood ${topMoodId}` : ""
    }${avgWater !== null ? `, water ${avgWater}/8 glasses` : ""}, ${prevEntries.length
    } journal notes and ${prevSessions.length} healer check-ins.`,
    300
  );

  return {
    periodKey: `${prevStart}_${prevEnd}`,
    start: prevStart,
    end: prevEnd,
    updatedAt: new Date().toISOString(),
    metrics: {
      topMood: topMoodId || (isEs ? "Sin registro" : "Not logged"),
      daysLogged: prevDates.length,
      avgWater,
      medAdherencePct: null,
      practicesCount: 0,
      visitsCount: prevEntries.filter((e: any) => e.tipo === "cita" || e.tipo === "consulta")
        .length,
    },
    compactSummaryEs: summaryEs,
    compactSummaryEn: summaryEn,
  };
}

/**
 * Construye el resumen ultracompacto (< 900 caracteres) que alimenta a la IA,
 * evitando enviar textos largos de PDFs o bitácoras extensas.
 */
export function buildCompact15DayInputDigest(params: {
  ficha: any;
  report: Pono15DayReport;
  previousSnapshot: PonoQuincenaSnapshot | null;
  audience: "medico" | "sanador";
  isEs: boolean;
}): string {
  const { ficha, report, previousSnapshot, audience, isEs } = params;
  const meds = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
      .slice(0, 5)
      .map(
        (m: any) =>
          `${m.nombre}${m.dosis ? ` ${m.dosis}` : ""}${m.horario ? ` (${m.horario})` : ""}`
      )
      .join(", ")
    : "";
  const sups = Array.isArray(ficha?.suplementos)
    ? ficha.suplementos
      .slice(0, 4)
      .map((s: any) => `${s.nombre}${s.dosis ? ` ${s.dosis}` : ""}`)
      .join(", ")
    : "";

  const medicalDocs = report.documentInsights
    .filter((d) => d.categoriaOrigen !== "sanador")
    .slice(0, 3)
    .map((d) => `[${d.fecha}] ${d.titulo}: ${truncateText(d.resumen, 130)}`)
    .join(" | ");

  const healerDocs = report.documentInsights
    .filter((d) => d.categoriaOrigen === "sanador")
    .slice(0, 2)
    .map((d) => `[${d.fecha}] ${d.titulo}: ${truncateText(d.resumen, 120)}`)
    .join(" | ");

  const healersCompact = report.healerNotes
    .slice(0, 6)
    .map(
      (h) =>
        `[${h.date}] ${h.healer}: trabajado_avances="${truncateText(
          h.observed || h.notes,
          140
        )}"${h.patterns ? ` por_mejorar="${truncateText(h.patterns, 120)}"` : ""}${
          h.advised ? ` recomendacion="${truncateText(h.advised, 120)}"` : ""
        }`
    )
    .join(" | ");

  const holisticNotesCompact = report.holisticEntries
    .slice(0, 6)
    .map((e) => `[${e.fecha}] ${e.titulo}${e.detalle ? `: ${truncateText(e.detalle, 90)}` : ""}`)
    .join(" | ");

  const visitsCompact = report.recentVisits
    .slice(0, 3)
    .map((v) => `${v.fecha} ${v.titulo}`)
    .join(", ");
  const missedVisitsCompact = report.missedVisits
    .slice(0, 2)
    .map((v) => `${v.fecha} ${v.titulo}`)
    .join(", ");
  const missedHealerCompact = report.missedHealerEvents
    .slice(0, 2)
    .map((v) => `${v.date} ${v.title}`)
    .join(", ");

  const totalPractices =
    report.resourcesSummary.meditacion +
    report.resourcesSummary.sanacion +
    report.resourcesSummary.coaching +
    report.resourcesSummary.movimiento +
    report.resourcesSummary.lectura +
    report.resourcesSummary.alimentacion;

  const prevMemoryLine = previousSnapshot
    ? audience === "medico"
      ? (isEs
        ? previousSnapshot.memoriaMedicaEs || previousSnapshot.compactSummaryEs
        : previousSnapshot.memoriaMedicaEn || previousSnapshot.compactSummaryEn)
      : (isEs
        ? previousSnapshot.memoriaSanadorEs || previousSnapshot.compactSummaryEs
        : previousSnapshot.memoriaSanadorEn || previousSnapshot.compactSummaryEn)
    : "";

  const notebookMem = ficha?.bienestar_diario?._pono_notebook?.memoriaViva;
  const notebookAdvances = Array.isArray(notebookMem?.avancesClave)
    ? notebookMem.avancesClave
        .slice(0, 4)
        .map((a: string) => truncateText(a, 110))
        .join(" | ")
    : "";
  const diagEffective =
    ficha?.historia_medica || notebookMem?.identidadYDiagnostico || "";

  const lines = [
    `=== [1. BLOQUE_SISTEMA_MEDICO] ===`,
    `Paciente: ${ficha?.nombre_paciente || "Paciente"} | Etapa: ${ficha?.etapa_actual || "diagnostico"}`,
    `Diagnostico: ${diagEffective ? truncateText(diagEffective, 200) : "Sin completar"}`,
    notebookAdvances ? `Avances_recientes_cuaderno_pono: ${notebookAdvances}` : "",
    `Alergias: ${ficha?.alergias ? truncateText(ficha.alergias, 100) : "Ninguna registrada"}`,
    `Medicinas_activas: ${meds ? truncateText(meds, 150) : "Sin medicinas"} | Cumplimiento_tomas_30d: ${report.medAdherencePct !== null ? `${report.medAdherencePct}%` : "sin_marcas"
    }${sups ? ` | Suplementos: ${truncateText(sups, 90)}` : ""}`,
    `Calendario_medico_30d: Asistidas=[${visitsCompact || "ninguna"}]${missedVisitsCompact ? ` | No_asistidas=[${missedVisitsCompact}]` : ""
    }`,
    `Sintomas_anotados_30d: ${report.topSymptoms.map((s) => `${s.name}(${s.count}x)`).join(", ") || "ninguno"
    }`,
    `Archivos_medicos_subidos: ${medicalDocs || "ninguno"}`,

    `=== [2. BLOQUE_HABITOS_DIARIOS] ===`,
    `Hidratacion_30d: ${report.avgWater !== null
      ? `Promedio ${report.avgWater}/8 vasos/dia (${report.avgLiters ?? Math.round(report.avgWater * 0.25 * 100) / 100} L/dia de 2.0 L; ${report.waterGoalDays} dias cumpliendo >=1.5 L)`
      : "sin_registro"
    }`,
    `Alimentacion: ${ficha?.datos_nutricionales ? truncateText(ficha.datos_nutricionales, 110) : "sin_pauta"}`,
    `Estado_emocional_30d (${report.daysLogged} dias registrados): ${report.topMoods.map((m) => `${m.label}(${m.count}d)`).join(", ") || "sin_registro"
    }`,

    `=== [3. BLOQUE_ECOSISTEMA_SANADOR] ===`,
    `Participacion_30d (Total=${totalPractices}): Meditacion=${report.resourcesSummary.meditacion}, Sanacion_y_circulos=${report.resourcesSummary.sanacion}, Clases_coaching=${report.resourcesSummary.coaching}, Movimiento_BAM=${report.resourcesSummary.movimiento}, Lectura=${report.resourcesSummary.lectura}, Alimentacion_guias=${report.resourcesSummary.alimentacion}`,
    missedHealerCompact ? `Encuentros_sanador_no_asistidos: ${missedHealerCompact}` : "",
    healersCompact ? `Bitacoras_sanadores: ${healersCompact}` : "Bitacoras_sanadores: sin_sesiones_registradas",
    holisticNotesCompact ? `Notas_personales_familia: ${holisticNotesCompact}` : "",
    healerDocs ? `Archivos_sanador: ${healerDocs}` : "",

    `=== [4. MEMORIA_30_DIAS_ANTERIORES] ===`,
    previousSnapshot
      ? `Periodo_previo (${previousSnapshot.start} a ${previousSnapshot.end}): Agua_previa=${previousSnapshot.metrics.avgWater ?? "-"
      }/8, Adherencia_previa=${previousSnapshot.metrics.medAdherencePct ?? "-"}%, Participaciones_previas=${previousSnapshot.metrics.practicesCount
      } | Resumen_guardado="${prevMemoryLine}"`
      : "Primer mes registrado en Love Heals Effect (sin mes previo para comparar).",
  ].filter(Boolean);

  return lines.join("\n").slice(0, 1950);
}

export function computeReportDataHash(params: {
  ficha: any;
  report: Pono15DayReport;
}): string {
  const { ficha, report } = params;
  const notebookMem = ficha?.bienestar_diario?._pono_notebook?.memoriaViva;
  const payload = JSON.stringify({
    windowDays: "30d-v2",
    etapa: ficha?.etapa_actual || "",
    historia: ficha?.historia_medica || notebookMem?.identidadYDiagnostico || "",
    avances: Array.isArray(notebookMem?.avancesClave) ? notebookMem.avancesClave.slice(0, 5) : [],
    alergias: ficha?.alergias || "",
    nutri: ficha?.datos_nutricionales || "",
    meds: (ficha?.medicamentos_y_horarios || []).map((m: any) => `${m.nombre}:${m.dosis}`),
    moods: report.topMoods,
    water: report.avgWater,
    adherence: report.medAdherencePct,
    symptoms: report.topSymptoms,
    visits: report.recentVisits.map((v) => `${v.fecha}:${v.titulo}`),
    missedVisits: report.missedVisits.map((v) => `${v.fecha}:${v.titulo}`),
    missedHealer: report.missedHealerEvents.map((v) => `${v.date}:${v.title}`),
    docs: report.documentInsights.map((d) => `${d.titulo}:${d.categoriaOrigen}:${d.resumen.slice(0, 60)}`),
    healers: report.healerNotes.map((h) => `${h.date}:${h.observed.slice(0, 60)}:${h.advised.slice(0, 60)}`),
    summaryCounts: report.resourcesSummary,
    circles: report.circlesJoined.map((c) => c.title),
  });
  return crypto.createHash("sha1").update(payload).digest("hex").slice(0, 16);
}

function buildDeterministicComparison(
  report: Pono15DayReport,
  prev: PonoQuincenaSnapshot | null,
  isEs: boolean
): string {
  if (!prev) {
    return isEs
      ? "Primer mes activo: este corte queda guardado como referencia base para comparar la evolución en los próximos 30 días."
      : "First active 30-day period: this summary is saved as your baseline to compare progress over the next 30 days.";
  }

  const diffs: string[] = [];
  if (report.avgWater !== null && prev.metrics.avgWater !== null) {
    const delta = Math.round((report.avgWater - prev.metrics.avgWater) * 10) / 10;
    if (delta > 0.3) {
      diffs.push(
        isEs
          ? `La hidratación subió de ${prev.metrics.avgWater} a ${report.avgWater} vasos/día`
          : `Hydration increased from ${prev.metrics.avgWater} to ${report.avgWater} glasses/day`
      );
    } else if (delta < -0.3) {
      diffs.push(
        isEs
          ? `La hidratación bajó de ${prev.metrics.avgWater} a ${report.avgWater} vasos/día`
          : `Hydration decreased from ${prev.metrics.avgWater} to ${report.avgWater} glasses/day`
      );
    } else {
      diffs.push(
        isEs
          ? `Hidratación estable alrededor de ${report.avgWater} vasos/día`
          : `Hydration remained steady around ${report.avgWater} glasses/day`
      );
    }
  }

  if (report.medAdherencePct !== null && prev.metrics.medAdherencePct !== null) {
    const dMed = report.medAdherencePct - prev.metrics.medAdherencePct;
    if (Math.abs(dMed) >= 5) {
      diffs.push(
        isEs
          ? `cumplimiento de medicación pasó de ${prev.metrics.medAdherencePct}% a ${report.medAdherencePct}%`
          : `medication adherence moved from ${prev.metrics.medAdherencePct}% to ${report.medAdherencePct}%`
      );
    } else {
      diffs.push(
        isEs
          ? `cumplimiento de medicación constante (${report.medAdherencePct}%)`
          : `steady medication adherence (${report.medAdherencePct}%)`
      );
    }
  }

  const curPractices = report.resourcesUsed.length + report.circlesJoined.length;
  if (curPractices !== prev.metrics.practicesCount) {
    diffs.push(
      isEs
        ? `participación en recursos: ${curPractices} actividades frente a ${prev.metrics.practicesCount} en el mes previo`
        : `resource practices: ${curPractices} vs ${prev.metrics.practicesCount} in the prior 30 days`
    );
  }

  if (report.topMoods[0] && prev.metrics.topMood) {
    diffs.push(
      isEs
        ? `estado predominante actual «${report.topMoods[0].label}» (antes: «${prev.metrics.topMood}»)`
        : `predominant mood «${report.topMoods[0].label}» (previously «${prev.metrics.topMood}»)`
    );
  }

  if (diffs.length === 0) {
    return isEs
      ? `Comparado con ${prev.start} – ${prev.end}: evolución general estable sin cambios bruscos reportados.`
      : `Compared to ${prev.start} – ${prev.end}: overall stable trajectory without abrupt changes.`;
  }

  const joined = diffs.join(" · ");
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ".";
}

function isNoiseEntryText(value: string | undefined | null): boolean {
  const clean = String(value || "").trim().toLowerCase();
  if (!clean || clean.length < 4) return true;
  if (/^(prueba|pruebas|test|testing|demo|na|n\/a|ninguna|sin\s*notas?)[.!\s]*$/i.test(clean)) return true;
  if (/(.)\1{4,}/.test(clean)) return true;
  return false;
}

function buildFallbackSessionsConsolidation(
  report: Pono15DayReport,
  isEs: boolean
): PonoSessionsConsolidation | undefined {
  if (report.healerNotes.length === 0 && report.holisticEntries.length === 0) {
    return undefined;
  }

  const workedParts = report.healerNotes
    .map((h) => h.observed || h.notes)
    .filter((t) => !isNoiseEntryText(t))
    .map((t) => truncateText(t, 220));

  const improveParts = report.healerNotes
    .map((h) => h.patterns)
    .filter((t) => !isNoiseEntryText(t))
    .map((t) => truncateText(t, 180));

  const recParts = report.healerNotes
    .map((h) => h.advised)
    .filter((t) => !isNoiseEntryText(t))
    .map((t) => truncateText(t, 180));

  const uniqueNotes = Array.from(
    new Set(
      report.holisticEntries
        .map((e) => `${e.titulo}${e.detalle ? ` (${truncateText(e.detalle, 80)})` : ""}`)
        .filter((t) => !isNoiseEntryText(t))
    )
  ).slice(0, 4);

  return {
    workedAndProgress:
      workedParts.length > 0
        ? workedParts.join(" ")
        : isEs
          ? `Se registraron ${report.healerNotes.length} encuentro(s) de acompañamiento en estos 30 días, sin notas detalladas de evolución.`
          : `${report.healerNotes.length} healer session(s) recorded in these 30 days without detailed progress notes.`,
    areasToImprove:
      improveParts.length > 0
        ? improveParts.join(" ")
        : isEs
          ? "Continuar monitoreando el nivel de energía, descanso y manejo emocional entre sesiones."
          : "Continue monitoring energy levels, rest, and emotional regulation between sessions.",
    integratedRecommendations:
      recParts.length > 0
        ? recParts.join(" ")
        : isEs
          ? "Mantener la constancia en las prácticas diarias de bienestar, respiración e hidratación sugeridas por el equipo."
          : "Maintain consistency with daily wellness practices, breathing, and hydration suggested by the team.",
    notesDigest:
      uniqueNotes.length > 0
        ? uniqueNotes.join(" · ")
        : undefined,
  };
}

function buildFallbackAudienceSynthesis(params: {
  audience: "medico" | "sanador";
  ficha: any;
  report: Pono15DayReport;
  prev: PonoQuincenaSnapshot | null;
  isEs: boolean;
}): PonoAudienceSynthesis {
  const { audience, ficha, report, prev, isEs } = params;
  const isDoctor = audience === "medico";
  const comparison = buildDeterministicComparison(report, prev, isEs);
  const totalPractices = report.resourcesUsed.length + report.circlesJoined.length;

  const hasAnyData =
    Boolean(ficha?.historia_medica) ||
    report.daysLogged > 0 ||
    report.avgWater !== null ||
    report.medAdherencePct !== null ||
    report.documentInsights.length > 0 ||
    report.healerNotes.length > 0 ||
    report.recentVisits.length > 0 ||
    totalPractices > 0;

  let executiveSummary = "";
  const keyHighlights: string[] = [];

  if (!hasAnyData) {
    executiveSummary = isEs
      ? isDoctor
        ? "Aún no hay registros clínicos, estudios ni medicinas cargadas en estos 30 días. A medida que la paciente o su cuidador registren medicación, síntomas o suban exámenes en PDF, aquí aparecerá el consolidado clínico listo para consulta."
        : "Aún no hay registros de ánimo, agua, prácticas ni sesiones en estos 30 días. Conforme la paciente utilice recursos, registre cómo se siente o tenga sesiones de acompañamiento, aquí se consolidará su evolución mensual."
      : isDoctor
        ? "No clinical entries, studies, or medications have been logged in these 30 days yet. As data and PDFs are added, a concise clinical synthesis will appear here."
        : "No mood, hydration, practice, or session logs in these 30 days yet. As daily habits and sessions are recorded, her 30-day integrative summary will appear here.";
  } else if (isDoctor) {
    const moodPart = report.topMoods[0]
      ? isEs
        ? `Estado general predominante: ${report.topMoods[0].label} (${report.topMoods[0].count} días).`
        : `Predominant state: ${report.topMoods[0].label} (${report.topMoods[0].count} days).`
      : "";
    const medPart =
      report.medAdherencePct !== null
        ? isEs
          ? ` Adherencia terapéutica reportada del ${report.medAdherencePct}%.`
          : ` Logged medication adherence at ${report.medAdherencePct}%.`
        : "";
    const sympPart =
      report.topSymptoms.length > 0
        ? isEs
          ? ` Síntomas referidos en casa: ${report.topSymptoms.map((s) => `${s.name} (${s.count}x)`).join(", ")}.`
          : ` Home-reported symptoms: ${report.topSymptoms.map((s) => `${s.name} (${s.count}x)`).join(", ")}.`
        : isEs
          ? " Sin síntomas agudos de alarma reportados en bitácora."
          : " No acute warning symptoms logged.";
    const docPart =
      report.documentInsights[0]?.resumen
        ? isEs
          ? ` Último estudio leído (${report.documentInsights[0].titulo}): ${truncateText(report.documentInsights[0].resumen, 150)}`
          : ` Latest analyzed study (${report.documentInsights[0].titulo}): ${truncateText(report.documentInsights[0].resumen, 150)}`
        : "";

    executiveSummary = `${moodPart}${medPart}${sympPart}${docPart}`.trim();

    if (report.recentVisits.length > 0) {
      keyHighlights.push(
        isEs
          ? `${report.recentVisits.length} consulta(s) médica(s) cumplida(s) en el periodo.`
          : `${report.recentVisits.length} completed medical visit(s) in this window.`
      );
    }
    if (report.documentInsights.length > 0) {
      keyHighlights.push(
        isEs
          ? `${report.documentInsights.length} estudio(s) adjunto(s) con lectura automática disponible.`
          : `${report.documentInsights.length} study file(s) attached and auto-parsed.`
      );
    }
    if (report.avgWater !== null) {
      keyHighlights.push(
        isEs
          ? `Hidratación domiciliaria media: ${report.avgWater}/8 vasos diarios.`
          : `Average daily hydration at home: ${report.avgWater}/8 glasses.`
      );
    }
  } else {
    const moodPart = report.topMoods.length
      ? isEs
        ? `Durante estos 30 días predominó «${report.topMoods.map((m) => `${m.label} (${m.count}d)`).join(", ")}».`
        : `Over these 30 days her main states were «${report.topMoods.map((m) => `${m.label} (${m.count}d)`).join(", ")}».`
      : isEs
        ? "Mes en seguimiento inicial sin check-ins emocionales diarios."
        : "Initial 30-day tracking window without daily mood logs.";
    const habitsPart =
      report.avgWater !== null
        ? isEs
          ? ` Hidratación media de ${report.avgWater}/8 vasos al día y ${totalPractices} práctica(s) de bienestar realizadas.`
          : ` Average hydration of ${report.avgWater}/8 glasses/day and ${totalPractices} wellness practice(s) completed.`
        : isEs
          ? ` Participó en ${totalPractices} práctica(s) de bienestar en la plataforma.`
          : ` Engaged in ${totalPractices} wellness practice(s) on the platform.`;
    const healerPart = report.healerNotes[0]
      ? isEs
        ? ` Último acompañamiento (${report.healerNotes[0].healer}): ${truncateText(
          report.healerNotes[0].observed || report.healerNotes[0].notes,
          130
        )}${report.healerNotes[0].advised
          ? ` · Enfoque actual: ${truncateText(report.healerNotes[0].advised, 110)}`
          : ""
        }`
        : ` Latest healer note (${report.healerNotes[0].healer}): ${truncateText(
          report.healerNotes[0].observed || report.healerNotes[0].notes,
          130
        )}`
      : "";

    executiveSummary = `${moodPart}${habitsPart}${healerPart}`.trim();

    if (totalPractices > 0) {
      keyHighlights.push(
        isEs
          ? `Áreas practicadas: Meditación (${report.resourcesSummary.meditacion}), Lectura (${report.resourcesSummary.lectura}), Alimentación (${report.resourcesSummary.alimentacion}), BAM (${report.resourcesSummary.movimiento}), Círculos (${report.circlesJoined.length}).`
          : `Practiced areas: Meditation (${report.resourcesSummary.meditacion}), Reading (${report.resourcesSummary.lectura}), Nutrition (${report.resourcesSummary.alimentacion}), BAM (${report.resourcesSummary.movimiento}), Circles (${report.circlesJoined.length}).`
      );
    }
    if (report.healerNotes[0]?.advised) {
      keyHighlights.push(
        isEs
          ? `Recomendación vigente del sanador: ${truncateText(report.healerNotes[0].advised, 140)}`
          : `Active healer recommendation: ${truncateText(report.healerNotes[0].advised, 140)}`
      );
    }
  }

  const sessionsConsolidation = isDoctor
    ? undefined
    : buildFallbackSessionsConsolidation(report, isEs);

  return {
    executiveSummary,
    comparisonWithPrevious: comparison,
    keyHighlights: keyHighlights.slice(0, 3),
    suggestedQuestions: isDoctor ? report.questionsDoctor : report.questionsHealer,
    ...(sessionsConsolidation ? { sessionsConsolidation } : {}),
    source: "pono-engine",
    generatedAt: new Date().toISOString(),
    previousPeriodLabel: prev ? `${prev.start} → ${prev.end}` : null,
  };
}

async function callGeminiQuincenalSynthesis(params: {
  audience: "medico" | "sanador";
  digest: string;
  previousPeriodLabel: string | null;
  isEs: boolean;
}): Promise<{
  executiveSummary: string;
  comparisonWithPrevious: string;
  keyHighlights: string[];
  suggestedQuestions: string[];
  sessionsConsolidation?: PonoSessionsConsolidation;
  compactSnapshotSummary: string;
} | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey || apiKey.length < 12) return null;

  const { audience, digest, previousPeriodLabel, isEs } = params;
  const langLabel = isEs ? "español" : "inglés";
  const audienceInstructions =
    audience === "medico"
      ? `DESTINATARIO ACTUAL: MÉDICO TRATANTE / ONCÓLOGO.
- Tono: formal, clínico, objetivo y conciso (estilo resumen médico ejecutivo). Evita lenguaje emocional o coloquial.
- Basa el informe EXCLUSIVAMENTE en [1. BLOQUE_SISTEMA_MEDICO]: diagnóstico registrado, alergias, esquema farmacológico activo y adherencia, consultas médicas cumplidas/pendientes, síntomas físicos reportados y hallazgos de documentos clínicos externos.
- NO incluyas prácticas holísticas, meditaciones, lectura ni notas de sanadores.`
      : `DESTINATARIO ACTUAL: SANADOR / ACOMPAÑAMIENTO DE SANACIÓN HOLÍSTICA.
- Tono: ejecutivo, claro e informativo (en tercera persona, sin saludar ni decir "Hola, soy PONO").
- Analiza ÚNICAMENTE lo ocurrido en estos últimos 30 días (nunca leas ni arrastres resúmenes de hace meses) y organiza tu síntesis explicando:
  1) Qué temas y sesiones se trabajaron (ej. escucha activa, meditación, alimentación consciente, manejo emocional).
  2) Qué aspectos ha mejorado la paciente.
  3) Qué aspectos quedan por fortalecer y qué se le recomienda priorizar en las próximas sesiones.
- También menciona brevemente sus hábitos diarios (ánimo, hidratación) y prácticas en la plataforma, sin emitir juicios farmacológicos ni interpretar exámenes clínicos.`;

  const prompt = `Te llamas PONO y eres el asistente inteligente oficial de acompañamiento y síntesis en esta primera versión de la plataforma Love Heals Effect.
Tu propósito es organizar con exactitud los scripts cortos guardados de la paciente cada 30 días, diferenciando claramente qué pertenece al sistema médico y qué pertenece al acompañamiento de sanadores, y comparando siempre contra la memoria de los 30 días anteriores.
REGLAS ESTRICTAS DE PONO:
1. NUNCA diagnostiques enfermedades por tu cuenta ni sugieras cambiar dosis o suspender medicamentos.
2. NUNCA inventes datos que no estén en los bloques; si casi todo está en cero o sin registro, dilo con honestidad y brevedad.
3. Redacta todo en ${langLabel}.

${audienceInstructions}

DATOS ESTRUCTURADOS DE LA PACIENTE:
${digest}

Responde ESTRICTAMENTE en JSON válido con textos concisos:
{
  "executiveSummary": "Párrafo único de 3 a 4 líneas (máx 380 caracteres) enfocado 100% en el destinatario actual.",
  "comparisonWithPrevious": "1 o 2 frases (máx 240 caracteres) comparando estos 30 días contra [4. MEMORIA_30_DIAS_ANTERIORES] (o indicando que este primer mes queda guardado como línea base).",
  "keyHighlights": ["máximo 3 puntos clave concretos (máx 120 caracteres cada uno)"],
  "suggestedQuestions": ["3 preguntas o puntos concretos para revisar en la cita/sesión"],
  ${audience === "sanador" ? `"sessionsConsolidation": {
    "workedAndProgress": "Párrafo único redactado de forma profesional (máx 380 caracteres) integrando todo lo trabajado y los avances observados en los encuentros del mes (sin listar fechas ni nombres uno por uno, e ignorando textos de prueba o sin sentido como 'pruebas' o 'fffff').",
    "areasToImprove": "Párrafo breve (máx 260 caracteres) integrando los aspectos por fortalecer durante el mes.",
    "integratedRecommendations": "Párrafo breve (máx 260 caracteres) unificando las recomendaciones clave para la paciente y el equipo de sanación (ignora textos de prueba o letras repetidas).",
    "notesDigest": "1 o 2 frases (máx 220 caracteres) resumiendo las notas personales y familiares del mes (estado de ánimo, malestares o momentos positivos), sin repetir entradas duplicadas."
  },` : ""}
  "compactSnapshotSummary": "Memoria ultracorta de 1 sola línea (máx 190 caracteres) de este bloque para guardarla en base de datos y compararla dentro de 30 días."
}`;

  const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.25,
            },
          }),
        }
      );
      clearTimeout(timer);
      if (!res.ok) continue;

      const json = await res.json();
      const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
      const textPart =
        parts.filter((p) => !p?.thought && typeof p?.text === "string").pop() ||
        parts[0];
      const rawText = String(textPart?.text || "").trim();
      if (!rawText) continue;

      const parsed = JSON.parse(
        rawText.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()
      );
      if (parsed?.executiveSummary && parsed?.comparisonWithPrevious) {
        const sc = parsed?.sessionsConsolidation;
        const sessionsConsolidation: PonoSessionsConsolidation | undefined =
          audience === "sanador" && sc && (sc.workedAndProgress || sc.areasToImprove || sc.integratedRecommendations)
            ? {
                workedAndProgress: truncateText(String(sc.workedAndProgress || ""), 420),
                areasToImprove: truncateText(String(sc.areasToImprove || ""), 280),
                integratedRecommendations: truncateText(String(sc.integratedRecommendations || ""), 280),
                notesDigest: sc.notesDigest ? truncateText(String(sc.notesDigest), 240) : undefined,
              }
            : undefined;
        return {
          executiveSummary: truncateText(parsed.executiveSummary, 420),
          comparisonWithPrevious: truncateText(
            parsed.comparisonWithPrevious,
            260
          ),
          keyHighlights: Array.isArray(parsed.keyHighlights)
            ? parsed.keyHighlights.slice(0, 3).map((x: any) => truncateText(String(x), 140))
            : [],
          suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
            ? parsed.suggestedQuestions.slice(0, 3).map((x: any) => truncateText(String(x), 150))
            : [],
          ...(sessionsConsolidation ? { sessionsConsolidation } : {}),
          compactSnapshotSummary: truncateText(
            parsed.compactSnapshotSummary || parsed.executiveSummary,
            240
          ),
        };
      }
    } catch {
      // probar siguiente modelo o fallback local
    }
  }
  void previousPeriodLabel;
  return null;
}

/**
 * Genera (o recupera de caché si nada cambió) la síntesis quincenal para Médico o Sanador,
 * y actualiza automáticamente el historial compacto de quincenas (`_pono_quincenas`, máx 6 cortes)
 * para que cada 15 días se compare contra el periodo anterior sin acumular texto infinito.
 */
export async function generateAndPersistQuincenalSynthesis(params: {
  ficha: any;
  timeline: any[];
  healerSessions: any[];
  resources: any[];
  audience: "medico" | "sanador";
  isEs: boolean;
  forceRefresh?: boolean;
}): Promise<{
  synthesis: PonoAudienceSynthesis;
  updatedDiary: Record<string, any>;
  diaryChanged: boolean;
}> {
  const {
    ficha,
    timeline,
    healerSessions,
    resources,
    audience,
    isEs,
    forceRefresh = false,
  } = params;

  const langKey = isEs ? "es" : "en";
  const diary: Record<string, any> =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? { ...ficha.bienestar_diario }
      : {};

  const report = buildPono15DayReport({
    ficha,
    timeline,
    healerSessions,
    resources,
    isEs,
  });

  const dataHash = computeReportDataHash({ ficha, report });
  const cached: PonoCachedReports | undefined = diary._pono_cache_informes;

  if (
    !forceRefresh &&
    cached &&
    cached.dataHash === dataHash &&
    cached[langKey]?.[audience]
  ) {
    return {
      synthesis: cached[langKey]![audience]!,
      updatedDiary: diary,
      diaryChanged: false,
    };
  }

  const currentBounds = getCalendarQuincenaBounds(report.windowEnd);
  const existingSnapshots: PonoQuincenaSnapshot[] = Array.isArray(diary._pono_quincenas)
    ? [...diary._pono_quincenas]
    : [];

  // Buscar el último snapshot de una quincena ANTERIOR a la actual
  const priorStored =
    existingSnapshots
      .filter((s) => s.periodKey !== currentBounds.periodKey && s.end < currentBounds.start)
      .sort((a, b) => b.end.localeCompare(a.end))[0] || null;

  const previousSnapshot =
    priorStored ||
    computeFallbackPreviousSnapshot({
      ficha,
      timeline,
      healerSessions,
      currentStart: report.windowStart,
      isEs,
    });

  const digest = buildCompact15DayInputDigest({
    ficha,
    report,
    previousSnapshot,
    audience,
    isEs,
  });

  const geminiResult = await callGeminiQuincenalSynthesis({
    audience,
    digest,
    previousPeriodLabel: previousSnapshot
      ? `${previousSnapshot.start} → ${previousSnapshot.end}`
      : null,
    isEs,
  });

  const fallback = buildFallbackAudienceSynthesis({
    audience,
    ficha,
    report,
    prev: previousSnapshot,
    isEs,
  });

  const synthesis: PonoAudienceSynthesis = geminiResult
    ? {
      executiveSummary: geminiResult.executiveSummary,
      comparisonWithPrevious: geminiResult.comparisonWithPrevious,
      keyHighlights:
        geminiResult.keyHighlights.length > 0
          ? geminiResult.keyHighlights
          : fallback.keyHighlights,
      suggestedQuestions:
        geminiResult.suggestedQuestions.length > 0
          ? geminiResult.suggestedQuestions
          : fallback.suggestedQuestions,
      ...(geminiResult.sessionsConsolidation || fallback.sessionsConsolidation
        ? { sessionsConsolidation: geminiResult.sessionsConsolidation || fallback.sessionsConsolidation }
        : {}),
      source: "gemini-api",
      generatedAt: new Date().toISOString(),
      previousPeriodLabel: previousSnapshot
        ? `${previousSnapshot.start} → ${previousSnapshot.end}`
        : null,
    }
    : fallback;

  // Actualizar el snapshot compacto de la quincena actual guardando memorias separadas (médica y sanador)
  const totalPractices =
    report.resourcesSummary.meditacion +
    report.resourcesSummary.sanacion +
    report.resourcesSummary.coaching +
    report.resourcesSummary.movimiento +
    report.resourcesSummary.lectura +
    report.resourcesSummary.alimentacion;

  const compactLine = geminiResult?.compactSnapshotSummary
    ? geminiResult.compactSnapshotSummary
    : truncateText(synthesis.executiveSummary, 190);

  const prevCurrentSnap = existingSnapshots.find(
    (s) => s.periodKey === currentBounds.periodKey
  );

  const currentSnapshot: PonoQuincenaSnapshot = {
    periodKey: currentBounds.periodKey,
    start: currentBounds.start,
    end: currentBounds.end,
    updatedAt: new Date().toISOString(),
    metrics: {
      topMood: report.topMoods[0]?.label || "",
      daysLogged: report.daysLogged,
      avgWater: report.avgWater,
      medAdherencePct: report.medAdherencePct,
      practicesCount: totalPractices,
      visitsCount: report.recentVisits.length,
    },
    compactSummaryEs: isEs
      ? compactLine
      : prevCurrentSnap?.compactSummaryEs || compactLine,
    compactSummaryEn: !isEs
      ? compactLine
      : prevCurrentSnap?.compactSummaryEn || compactLine,
    memoriaMedicaEs:
      audience === "medico" && isEs
        ? compactLine
        : prevCurrentSnap?.memoriaMedicaEs,
    memoriaSanadorEs:
      audience === "sanador" && isEs
        ? compactLine
        : prevCurrentSnap?.memoriaSanadorEs,
    memoriaMedicaEn:
      audience === "medico" && !isEs
        ? compactLine
        : prevCurrentSnap?.memoriaMedicaEn,
    memoriaSanadorEn:
      audience === "sanador" && !isEs
        ? compactLine
        : prevCurrentSnap?.memoriaSanadorEn,
  };

  const mergedSnapshots = [
    ...existingSnapshots.filter((s) => s.periodKey !== currentBounds.periodKey),
    currentSnapshot,
  ]
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(-6);

  const nextCache: PonoCachedReports =
    cached && cached.dataHash === dataHash
      ? {
        ...cached,
        [langKey]: {
          ...(cached[langKey] || {}),
          [audience]: synthesis,
        },
      }
      : {
        dataHash,
        [langKey]: {
          [audience]: synthesis,
        },
      };

  diary._pono_quincenas = mergedSnapshots;
  diary._pono_cache_informes = nextCache;

  return {
    synthesis,
    updatedDiary: diary,
    diaryChanged: true,
  };
}
