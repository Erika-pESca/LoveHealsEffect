import fs from "fs";
import path from "path";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import { formatearLitros } from "@/lib/hidratacion-diaria";

export interface PonoLivingMemory {
  identidadYDiagnostico: string;
  procesoActual: string;
  avancesClave: string[];
  updatedAt: string;
}

export interface PonoNotebookMessage {
  id: string;
  role: "user" | "assistant";
  authorRole?: "paciente" | "cuidador";
  authorName?: string;
  text: string;
  idioma_origen?: "en" | "es";
  traducciones?: {
    en?: string;
    es?: string;
    [locale: string]: string | undefined;
  };
  createdAt: string;
  citedSources?: string[];
  savedAsAdvance?: boolean;
  attachedDocTitle?: string;
}

export interface PonoNotebookState {
  memoriaViva: PonoLivingMemory;
  mensajes: PonoNotebookMessage[];
}

const STAGE_LABELS: Record<string, { es: string; en: string }> = {
  diagnostico: { es: "Diagnóstico", en: "Diagnosis" },
  tratamiento_activo: { es: "Tratamiento activo", en: "Active treatment" },
  cirugia_recuperacion: { es: "Cirugía y recuperación", en: "Surgery & recovery" },
  post_tratamiento: { es: "Post-tratamiento", en: "Post-treatment" },
};

function readGeminiKey(): string {
  const fromEnv = (process.env.GEMINI_API_KEY || "").trim();
  if (fromEnv && !fromEnv.includes("tu-api-key")) return fromEnv;
  for (const file of [".env.local", ".env"]) {
    try {
      const full = path.join(process.cwd(), file);
      if (!fs.existsSync(full)) continue;
      const raw = fs.readFileSync(full, "utf8");
      const m = raw.match(/^GEMINI_API_KEY=(.+)$/m);
      if (m?.[1]) {
        const cleaned = m[1].trim().replace(/^["']|["']$/g, "");
        if (cleaned && !cleaned.includes("tu-api-key")) return cleaned;
      }
    } catch {
      // ignore
    }
  }
  return "";
}

function cleanLine(val: unknown, maxLen = 280): string {
  const s = String(val || "").replace(/\s+/g, " ").trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1).trim()}…`;
}

export function getInitialNotebookState(ficha: any, isEs = true): PonoNotebookState {
  const diary =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? ficha.bienestar_diario
      : {};
  const raw = diary._pono_notebook;

  const stageObj = STAGE_LABELS[ficha?.etapa_actual] || STAGE_LABELS.diagnostico;
  const stageText = isEs ? stageObj.es : stageObj.en;

  const defaultIdentidad = ficha?.historia_medica
    ? cleanLine(
        `${ficha.nombre_paciente || "Paciente"} · Etapa: ${stageText}. ${ficha.historia_medica}`,
        320
      )
    : "";

  const meds: any[] = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const defaultProceso =
    meds.length > 0
      ? cleanLine(
          `Etapa ${stageText}. Medicación activa: ${meds
            .slice(0, 5)
            .map((m) => `${m.nombre}${m.dosis ? ` ${m.dosis}` : ""}`)
            .join(", ")}.`,
          260
        )
      : `Etapa actual: ${stageText}.`;

  const savedMem = raw?.memoriaViva;
  const memoriaViva: PonoLivingMemory = {
    identidadYDiagnostico: cleanLine(
      savedMem?.identidadYDiagnostico || defaultIdentidad,
      360
    ),
    procesoActual: cleanLine(savedMem?.procesoActual || defaultProceso, 300),
    avancesClave: Array.isArray(savedMem?.avancesClave)
      ? savedMem.avancesClave
          .map((x: unknown) => cleanLine(x, 160))
          .filter(Boolean)
          .slice(0, 8)
      : [],
    updatedAt: savedMem?.updatedAt || new Date().toISOString(),
  };

  const mensajes: PonoNotebookMessage[] = Array.isArray(raw?.mensajes)
    ? raw.mensajes
        .filter((m: any) => m && (m.role === "user" || m.role === "assistant") && m.text)
        .slice(-30)
    : [];

  return { memoriaViva, mensajes };
}

/**
 * Selecciona los scripts de documentos más útiles sin saturar ni confundir a Pono
 * aunque la paciente suba decenas de estudios a lo largo de meses:
 * - Siempre incluye los 5 documentos más recientes ordenados por fecha.
 * - Si hay más de 5, busca hasta 5 documentos adicionales que coincidan con las palabras
 *   de la consulta del usuario (ej. "biopsia", "hemoglobina", "mamografía", fechas, fármacos).
 */
export function selectRelevantDocumentScripts(docs: any[], query: string): {
  selected: any[];
  totalCount: number;
} {
  const list = Array.isArray(docs) ? [...docs] : [];
  const sorted = list.sort((a, b) =>
    String(b?.fecha || "").localeCompare(String(a?.fecha || ""))
  );

  if (sorted.length <= 8) {
    return { selected: sorted, totalCount: sorted.length };
  }

  const recent = sorted.slice(0, 5);
  const recentIds = new Set(recent.map((d, idx) => d.id ?? `idx-${idx}`));

  const tokens = String(query || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const restScored = sorted
    .slice(5)
    .map((doc, i) => {
      const hay = [
        doc.titulo,
        doc.tipo,
        doc.fecha,
        doc.notas,
        doc.resumenExtraido,
        ...(Array.isArray(doc.hallazgosClave) ? doc.hallazgosClave : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

      let score = 0;
      for (const tk of tokens) {
        if (hay.includes(tk)) score += 3;
      }
      return { doc, score, key: doc.id ?? `rest-${i}` };
    })
    .filter((x) => x.score > 0 && !recentIds.has(x.key))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.doc);

  return {
    selected: [...recent, ...restScored],
    totalCount: sorted.length,
  };
}

export function buildUnifiedNotebookScript(params: {
  ficha: any;
  healerSessions: any[];
  notebook: PonoNotebookState;
  query: string;
  isEs: boolean;
}): string {
  const { ficha, healerSessions, notebook, query, isEs } = params;
  const stageObj = STAGE_LABELS[ficha?.etapa_actual] || STAGE_LABELS.diagnostico;
  const stageLabel = isEs ? stageObj.es : stageObj.en;

  const meds: any[] = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const sups: any[] = Array.isArray(ficha?.suplementos) ? ficha.suplementos : [];
  const contacts: any[] = Array.isArray(ficha?.contactos_personales)
    ? ficha.contactos_personales
    : [];
  const docs: any[] = Array.isArray(ficha?.documentos_oncologo)
    ? ficha.documentos_oncologo
    : [];
  const timeline: any[] = Array.isArray(ficha?.bitacora_clinica)
    ? ficha.bitacora_clinica
    : [];

  const report15d = buildPono15DayReport({
    ficha,
    timeline,
    healerSessions,
    resources: [],
    isEs,
  });

  const { selected: selectedDocs, totalCount: totalDocs } = selectRelevantDocumentScripts(
    docs,
    query
  );

  const docsText =
    selectedDocs.length === 0
      ? "Ningún documento o imagen subido todavía."
      : selectedDocs
          .map((d, idx) => {
            const summary = cleanLine(
              d.resumenExtraido || d.notas || "Archivo adjunto sin texto extraído",
              280
            );
            const tags =
              Array.isArray(d.hallazgosClave) && d.hallazgosClave.length > 0
                ? ` [Clave: ${d.hallazgosClave.slice(0, 5).join(", ")}]`
                : "";
            return `  • [Doc ${idx + 1} · ${d.fecha || "s/f"} · ${d.titulo || d.archivoNombre || "Estudio"} (${d.tipo || "Clínico"})]: ${summary}${tags}`;
          })
          .join("\n");

  const manualHealerLogs = report15d.healerNotes.slice(0, 4);
  const healerText =
    manualHealerLogs.length === 0
      ? "Sin resúmenes manuales de sanadores registrados aún."
      : manualHealerLogs
          .map(
            (h) =>
              `  • [${h.date} · Sanador ${h.healer}]: Observado: ${cleanLine(
                h.observed || h.notes,
                180
              )}${h.advised ? ` | Recomendación: ${cleanLine(h.advised, 160)}` : ""}`
          )
          .join("\n");

  const recentBitacora = [...timeline]
    .sort((a, b) => String(b?.fecha || "").localeCompare(String(a?.fecha || "")))
    .slice(0, 6)
    .map(
      (e) =>
        `  • [${e.fecha || "s/f"} · ${e.tipo || "nota"}] ${cleanLine(e.titulo, 90)}${
          e.detalle ? `: ${cleanLine(e.detalle, 150)}` : ""
        }`
    )
    .join("\n");

  const advancesList =
    notebook.memoriaViva.avancesClave.length > 0
      ? notebook.memoriaViva.avancesClave.map((a) => `  • ${a}`).join("\n")
      : "  • Aún en construcción conforme la paciente comparta avances o suba estudios.";

  return [
    `=== 1. QUIÉN ES LA PACIENTE, DIAGNÓSTICO Y PROCESO ===`,
    `- Nombre: ${ficha?.nombre_paciente || "Paciente"}`,
    `- Etapa actual: ${stageLabel}`,
    `- Historia / Diagnóstico registrado: ${cleanLine(ficha?.historia_medica, 350) || "No especificado aún"}`,
    notebook.memoriaViva.identidadYDiagnostico
      ? `- Memoria de identidad y diagnóstico (Pono): ${notebook.memoriaViva.identidadYDiagnostico}`
      : "",
    notebook.memoriaViva.procesoActual
      ? `- Proceso actual consolidado: ${notebook.memoriaViva.procesoActual}`
      : "",
    `- Alergias: ${cleanLine(ficha?.alergias, 180) || "Ninguna registrada"}`,
    `- Alimentación: ${cleanLine(ficha?.datos_nutricionales, 180) || "Sin pauta registrada"}`,
    `- Medicinas activas (${meds.length}): ${
      meds.length > 0
        ? meds
            .map((m) => `${m.nombre}${m.dosis ? ` ${m.dosis}` : ""}${m.horario ? ` (${m.horario})` : ""}`)
            .join("; ")
        : "Ninguna registrada"
    }`,
    sups.length > 0
      ? `- Suplementos: ${sups.map((s) => `${s.nombre}${s.dosis ? ` ${s.dosis}` : ""}`).join("; ")}`
      : "",
    contacts.length > 0
      ? `- Médicos tratantes: ${contacts.map((c) => `${c.nombre} (${c.rol || "Médico"})`).join(", ")}`
      : "",
    ``,
    `=== 2. AVANCES CONSOLIDADOS Y ÚLTIMOS 15 DÍAS ===`,
    `- Indicadores recientes (15d): Ánimo predominante: ${
      report15d.topMoods[0]?.label || "Sin registro"
    } (${report15d.daysLogged}/15 días) | Agua media: ${
      report15d.avgWater !== null
        ? `${report15d.avgWater}/8 vasos (${formatearLitros(report15d.avgWater)})`
        : "Sin registro"
    } | Cumplimiento medicación: ${
      report15d.medAdherencePct !== null ? `${report15d.medAdherencePct}%` : "Sin registro"
    }`,
    `- Avances clave guardados en memoria:`,
    advancesList,
    recentBitacora ? `- Últimas notas en bitácora:\n${recentBitacora}` : "",
    ``,
    `=== 3. SCRIPTS DE DOCUMENTOS E IMÁGENES SUBIDOS (${selectedDocs.length} mostrados de ${totalDocs} totales) ===`,
    docsText,
    ``,
    `=== 4. RESÚMENES ESCRITOS MANUALMENTE POR SANADORES ===`,
    healerText,
  ]
    .filter(Boolean)
    .join("\n");
}

function fallbackNotebookReply(params: {
  message: string;
  ficha: any;
  healerSessions: any[];
  notebook: PonoNotebookState;
  today: string;
  isEs: boolean;
}): {
  reply: string;
  citedSources: string[];
  isNewAdvanceOrFact: boolean;
  structuredEntry: {
    shouldSaveTimeline: boolean;
    tipo: string;
    titulo: string;
    detalle: string;
    fecha: string;
    detectedDiagnosis?: string;
  } | null;
  updatedMemory: PonoLivingMemory;
} {
  const { message, ficha, healerSessions, notebook, today, isEs } = params;
  const q = message.trim();
  const lower = q.toLowerCase();
  const docs: any[] = Array.isArray(ficha?.documentos_oncologo) ? ficha.documentos_oncologo : [];
  const meds: any[] = Array.isArray(ficha?.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const report15d = buildPono15DayReport({
    ficha,
    timeline: Array.isArray(ficha?.bitacora_clinica) ? ficha.bitacora_clinica : [],
    healerSessions,
    resources: [],
    isEs,
  });

  const isQuestion =
    /[?¿]/.test(q) ||
    /^(que|qué|cual|cuál|cuales|cuáles|como|cómo|cuando|cuándo|quien|quién|resumen|dime|muestrame|muéstrame|explica|what|which|how|when|summary|show|tell)\b/i.test(
      lower
    );

  // Si la usuaria está contando un avance, síntoma, diagnóstico o cita (no haciendo pregunta)
  if (!isQuestion && q.length >= 8) {
    let tipo = "nota";
    if (/(diagnos|diagnóstic|biopsia|etapa|estadio|carcinoma)/i.test(q)) tipo = "etapa";
    else if (/(dolor|cansanc|fatiga|náusea|nausea|dorm|sueñ|ansied|mejor|ánimo|animo)/i.test(q))
      tipo = "sintoma";
    else if (/(oncólog|oncolog|doctor|médic|medic|cita|consulta|control)/i.test(q)) tipo = "cita";
    else if (/(pastilla|dosis|tamoxifeno|letrozol|quimio|radio|medicament)/i.test(q))
      tipo = "medicamento";

    const shortNote = cleanLine(q, 140);
    const nextAdvances = [`[${today}] ${shortNote}`, ...notebook.memoriaViva.avancesClave].slice(
      0,
      8
    );
    const isDiag = /(diagnos|diagnóstic|carcinoma|etapa\s+[i1234v])/i.test(q);

    return {
      reply: isEs
        ? `✓ Guardado en tu bitácora (${today}): «${shortNote}».\nYa quedó integrado para tus resúmenes de médicos y sanadores.`
        : `✓ Saved to your log (${today}): "${shortNote}".\nIt is now integrated for your doctor and healer summaries.`,
      citedSources: [],
      isNewAdvanceOrFact: true,
      structuredEntry: {
        shouldSaveTimeline: true,
        tipo,
        titulo: cleanLine(q, 70),
        detalle: cleanLine(q, 240),
        fecha: today,
        detectedDiagnosis: isDiag && !ficha?.historia_medica ? cleanLine(q, 260) : undefined,
      },
      updatedMemory: {
        identidadYDiagnostico:
          isDiag && !notebook.memoriaViva.identidadYDiagnostico
            ? cleanLine(q, 320)
            : notebook.memoriaViva.identidadYDiagnostico,
        procesoActual: notebook.memoriaViva.procesoActual,
        avancesClave: nextAdvances,
        updatedAt: new Date().toISOString(),
      },
    };
  }

  // Respuestas rápidas deterministas si Gemini no está disponible
  const cited: string[] = [];
  const bullets: string[] = [];

  if (/(sanador|kelsie|omar|holístic|holistic)/i.test(lower)) {
    if (report15d.healerNotes.length > 0) {
      for (const h of report15d.healerNotes.slice(0, 2)) {
        cited.push(`Sanador · ${h.healer}`);
        bullets.push(
          `• **${h.healer} (${h.date}):** ${cleanLine(h.observed || h.notes, 130)}${
            h.advised ? ` — Recomendó: ${cleanLine(h.advised, 110)}` : ""
          }`
        );
      }
    } else {
      bullets.push(
        isEs
          ? "• Aún no hay notas manuales cerradas por tus sanadores."
          : "• No manual healer session notes recorded yet."
      );
    }
  }

  if (/(estudio|documento|examen|pdf|laboratorio|receta|archivo|exam|lab|study)/i.test(lower)) {
    if (docs.length > 0) {
      for (const d of docs.slice(0, 3)) {
        cited.push(d.titulo || "Estudio");
        bullets.push(
          `• **${d.titulo}** (${d.fecha || "s/f"}): ${cleanLine(
            d.resumenExtraido || d.notas || d.tipo,
            150
          )}`
        );
      }
    } else {
      bullets.push(
        isEs
          ? "• Todavía no has subido estudios o documentos en Fuentes."
          : "• You haven't uploaded any studies or documents in Sources yet."
      );
    }
  }

  if (bullets.length === 0) {
    const stageObj = STAGE_LABELS[ficha?.etapa_actual] || STAGE_LABELS.diagnostico;
    bullets.push(
      `• **${isEs ? "Proceso" : "Stage"}:** ${isEs ? stageObj.es : stageObj.en}${
        ficha?.historia_medica ? ` — ${cleanLine(ficha.historia_medica, 130)}` : ""
      }`
    );
    if (meds.length > 0) {
      bullets.push(
        `• **${isEs ? "Medicinas activas" : "Active meds"}:** ${meds
          .slice(0, 4)
          .map((m) => `${m.nombre}${m.dosis ? ` (${m.dosis})` : ""}`)
          .join(", ")}`
      );
    }
    if (notebook.memoriaViva.avancesClave.length > 0) {
      bullets.push(
        `• **${isEs ? "Último avance" : "Latest advance"}:** ${notebook.memoriaViva.avancesClave[0]}`
      );
    } else if (docs[0]) {
      cited.push(docs[0].titulo || "Estudio");
      bullets.push(
        `• **${isEs ? "Último estudio" : "Latest study"} (${docs[0].titulo}):** ${cleanLine(
          docs[0].resumenExtraido || docs[0].notas || docs[0].tipo,
          140
        )}`
      );
    }
    if (report15d.healerNotes[0]) {
      cited.push(`Sanador · ${report15d.healerNotes[0].healer}`);
      bullets.push(
        `• **${isEs ? "Sanador" : "Healer"} (${report15d.healerNotes[0].healer}):** ${cleanLine(
          report15d.healerNotes[0].advised || report15d.healerNotes[0].observed,
          130
        )}`
      );
    }
  }

  return {
    reply: bullets.slice(0, 4).join("\n"),
    citedSources: cited.slice(0, 3),
    isNewAdvanceOrFact: false,
    structuredEntry: null,
    updatedMemory: notebook.memoriaViva,
  };
}

export async function processNotebookChatTurn(params: {
  message: string;
  ficha: any;
  healerSessions: any[];
  notebook: PonoNotebookState;
  today: string;
  isEs: boolean;
  speakerRole?: "paciente" | "cuidador";
  speakerName?: string;
}) {
  const {
    message,
    ficha,
    healerSessions,
    notebook,
    today,
    isEs,
    speakerRole = "paciente",
    speakerName = "",
  } = params;
  const apiKey = readGeminiKey();
  if (!apiKey || apiKey.length < 12) {
    return fallbackNotebookReply(params);
  }

  const unifiedScript = buildUnifiedNotebookScript({
    ficha,
    healerSessions,
    notebook,
    query: message,
    isEs,
  });

  const recentChat = notebook.mensajes
    .slice(-6)
    .map((m) => {
      const who =
        m.role === "assistant"
          ? "Pono"
          : m.authorRole === "cuidador"
            ? `Cuidador${m.authorName ? ` (${m.authorName})` : ""}`
            : `Paciente${m.authorName ? ` (${m.authorName})` : ""}`;
      return `${who}: ${cleanLine(m.text, 220)}`;
    })
    .join("\n");

  const speakerLabel =
    speakerRole === "cuidador"
      ? `el/la CUIDADOR(A)${speakerName ? ` (${speakerName})` : ""} acompañando a "${ficha?.nombre_paciente || "la paciente"}"`
      : `la PACIENTE${speakerName ? ` (${speakerName})` : ""}`;

  const langLabel = isEs ? "español" : "inglés";
  const prompt = `Eres PONO, la bitácora inteligente compartida de "${ficha?.nombre_paciente || "la paciente"}" y su cuidador en Love Heals Effect.
Actualmente te está escribiendo: ${speakerLabel}.
Tu misión es funcionar como una fuente centralizada de apoyo para la paciente y su familia: recordar quién es la paciente, cómo fue diagnosticada, su proceso, los scripts de documentos/imágenes subidos y las notas de sus sanadores, dando respuestas RÁPIDAS, CORTAS y EXACTAS.

REGLAS ESTRICTAS DE SEGURIDAD Y BREVEDAD:
1. PROHIBIDO inventar diagnósticos, recomendar tratamientos médicos o dosis, actuar como profesional de la salud o reemplazar al médico. Solo organizas y consultas la información proporcionada por la paciente, su familia y sus documentos.
2. PROHIBIDO escribir textos largos: responde en MÁXIMO 3 a 5 viñetas cortas ("• ...") o 2 a 3 líneas directas (máximo 450 caracteres en total).
3. Usa ÚNICAMENTE datos exactos presentes en el EXPEDIENTE UNIFICADO o en lo que acaban de escribir. Si algo no está en sus documentos ni en su ficha, dilo en 1 sola frase clara.
4. Dirígete con calidez directamente a quien te escribe hoy (${speakerRole === "cuidador" ? "el cuidador" : "la paciente"}).
5. Si quien escribe cuenta un avance nuevo, cómo se sintió hoy, cómo fue diagnosticada, un resultado o una cita (no solo una pregunta), marca "isNewAdvanceOrFact": true, llena "structuredEntry" y actualiza "updatedMemory" sin perder quién es ni su diagnóstico base (máx 7 puntos en "avancesClave").
6. Redacta todo en ${langLabel}.

EXPEDIENTE UNIFICADO (SCRIPTS DE DOCUMENTOS + FICHA + SANADORES):
${unifiedScript}

${recentChat ? `CONVERSACIÓN RECIENTE:\n${recentChat}\n` : ""}
MENSAJE ACTUAL (${today}):
"""${message}"""

Responde ESTRICTAMENTE en JSON válido:
{
  "reply": "Respuesta corta, clara y exacta (usa saltos de línea y viñetas • cortas si listas puntos).",
  "citedSources": ["Nombres cortos de los estudios o sanadores citados en la respuesta, máx 3, o []"],
  "isNewAdvanceOrFact": boolean,
  "structuredEntry": {
    "shouldSaveTimeline": boolean,
    "tipo": "sintoma" | "cita" | "procedimiento" | "medicamento" | "etapa" | "nota",
    "titulo": "Título breve (máx 65 caracteres)",
    "detalle": "Resumen exacto en 1 línea (máx 200 caracteres)",
    "fecha": "${today}",
    "detectedDiagnosis": "Solo si acaba de explicar su diagnóstico inicial y antes estaba vacío, resúmelo en 1 línea; si no, cadena vacía"
  },
  "updatedMemory": {
    "identidadYDiagnostico": "1-2 líneas exactas recordando quién es la paciente y cómo fue diagnosticada",
    "procesoActual": "1-2 líneas sobre su etapa y tratamiento activo actual",
    "avancesClave": ["Máx 7 avances/hitos fechados muy concisos, del más reciente al más antiguo"]
  }
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(9000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );

    if (!res.ok) return fallbackNotebookReply(params);
    const json = await res.json();
    const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
    const textPart =
      parts.filter((p) => !p?.thought && typeof p?.text === "string").pop() || parts[0];
    const raw = String(textPart?.text || "").trim();
    if (!raw) return fallbackNotebookReply(params);

    const parsed = JSON.parse(
      raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()
    );
    const reply = String(parsed?.reply || "").trim();
    if (!reply) return fallbackNotebookReply(params);

    const validTipos = ["sintoma", "cita", "procedimiento", "medicamento", "etapa", "nota"];
    const isNew = Boolean(parsed?.isNewAdvanceOrFact);
    const se = parsed?.structuredEntry;

    const updatedMemRaw = parsed?.updatedMemory;
    const updatedMemory: PonoLivingMemory = {
      identidadYDiagnostico: cleanLine(
        updatedMemRaw?.identidadYDiagnostico || notebook.memoriaViva.identidadYDiagnostico,
        360
      ),
      procesoActual: cleanLine(
        updatedMemRaw?.procesoActual || notebook.memoriaViva.procesoActual,
        300
      ),
      avancesClave: Array.isArray(updatedMemRaw?.avancesClave)
        ? updatedMemRaw.avancesClave
            .map((x: unknown) => cleanLine(x, 160))
            .filter(Boolean)
            .slice(0, 8)
        : notebook.memoriaViva.avancesClave,
      updatedAt: new Date().toISOString(),
    };

    return {
      reply: reply.slice(0, 750),
      citedSources: Array.isArray(parsed?.citedSources)
        ? parsed.citedSources
            .map((s: unknown) => cleanLine(s, 55))
            .filter(Boolean)
            .slice(0, 3)
        : [],
      isNewAdvanceOrFact: isNew,
      structuredEntry:
        isNew && se?.shouldSaveTimeline && se?.titulo
          ? {
              shouldSaveTimeline: true,
              tipo: validTipos.includes(String(se.tipo)) ? String(se.tipo) : "nota",
              titulo: cleanLine(se.titulo, 75),
              detalle: cleanLine(se.detalle || message, 220),
              fecha: /^\d{4}-\d{2}-\d{2}$/.test(String(se.fecha))
                ? String(se.fecha)
                : today,
              detectedDiagnosis: se.detectedDiagnosis
                ? cleanLine(se.detectedDiagnosis, 280)
                : undefined,
            }
          : null,
      updatedMemory,
    };
  } catch {
    return fallbackNotebookReply(params);
  }
}

export function buildDocUploadedAssistantNote(params: {
  doc: any;
  notebook: PonoNotebookState;
  isEs: boolean;
}): {
  assistantMessage: PonoNotebookMessage;
  updatedMemory: PonoLivingMemory;
} {
  const { doc, notebook, isEs } = params;
  const title = cleanLine(doc.titulo || doc.archivoNombre || "Documento", 80);
  const dateStr = doc.fecha || new Date().toISOString().slice(0, 10);
  const summary = cleanLine(doc.resumenExtraido || doc.notas || "", 220);

  const text = summary
    ? isEs
      ? `📄 Fuente agregada: **${title}** (${dateStr}).\n• **Datos leídos:** ${summary}\nYa puedes preguntarme sobre este archivo o incluirlo en tus informes.`
      : `📄 Source added: **${title}** (${dateStr}).\n• **Extracted notes:** ${summary}\nYou can now ask me about it or include it in your reports.`
    : isEs
      ? `📄 Fuente agregada: **${title}** (${dateStr}). Ya quedó guardada en tu bitácora.`
      : `📄 Source added: **${title}** (${dateStr}). It is now saved in your notebook.`;

  const advanceLine = summary
    ? `[${dateStr} · ${title}] ${cleanLine(summary, 115)}`
    : `[${dateStr}] Estudio adjunto: ${title}`;

  const nextAdvances = [
    advanceLine,
    ...notebook.memoriaViva.avancesClave.filter((a) => !a.includes(title)),
  ].slice(0, 8);

  return {
    assistantMessage: {
      id: `msg-${Date.now()}-doc`,
      role: "assistant",
      text,
      createdAt: new Date().toISOString(),
      citedSources: [title],
      attachedDocTitle: title,
    },
    updatedMemory: {
      ...notebook.memoriaViva,
      avancesClave: nextAdvances,
      updatedAt: new Date().toISOString(),
    },
  };
}
