import { traducirLista } from "@/lib/traductor";
import { detectCmsTextLanguage, type DetectedCmsLang } from "@/lib/validador-idioma-cms";

export type RecordLocale = "en" | "es";

export interface BilingualMap<T = Record<string, any>> {
  en?: T;
  es?: T;
  [locale: string]: T | undefined;
}

const CLINICAL_ES_REGEX =
  /\b(tableta|tabletas|comprimido|comprimidos|cápsula|capsula|cápsulas|capsulas|gotas|jarabe|ampolla|desayuno|almuerzo|cena|comida|comidas|alimento|alimentos|ayunas|fiebre|mareo|mareos|vómito|vomito|vómitos|náusea|nausea|náuseas|nauseas|cabeza|estómago|estomago|esposo|esposa|hermana|hermano|madre|mamá|padre|papá|hija|hijo|pareja|amiga|amigo|acompañante|principal|inicial|intermedio|avanzado|mañana|mañanas|tarde|tardes|noche|noches|clínica|clinica|consulta|control|chequeo|receta|estudio|examen|exámenes|laboratorio|sangre|oncología|oncologia|oncólogo|oncologo|doctora|emergencia|urgencias|leve|leves|moderado|moderada|intenso|intensa|mejoría|mejoria|estable|tomar|antes|después|despues|cada|horas|minutos|vasos|agua|caminata|pausa|sueño|apetito|ánimo|animo|fatiga|cansancio|subido|pendiente|vinculado|abierto|resuelto|revisión)\b/gi;

const CLINICAL_EN_REGEX =
  /\b(tablet|tablets|pill|pills|capsule|capsules|drops|syrup|breakfast|lunch|dinner|meal|meals|food|empty|stomach|fever|dizziness|dizzy|vomiting|nausea|headache|husband|wife|sister|brother|mother|mom|father|dad|daughter|son|partner|friend|companion|primary|beginner|initial|intermediate|advanced|morning|mornings|afternoon|afternoons|evening|evenings|night|nights|clinic|appointment|visit|checkup|prescription|study|exam|labs|blood|oncology|oncologist|emergency|mild|moderate|severe|intense|improvement|improving|stable|take|taken|before|after|every|hours|minutes|glasses|water|walk|pause|appetite|mood|uploaded|linked|open|resolved|review)\b/gi;

function isNonTranslatableToken(raw: string): boolean {
  const clean = raw.trim();
  if (!clean || clean.length < 2) return true;
  if (
    /^https?:\/\//i.test(clean) ||
    clean.startsWith("/") ||
    clean.startsWith("__") ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ||
    /^\d{4}-\d{2}-\d{2}/.test(clean) ||
    /^\d{1,2}:\d{2}(\s*[ap]\.?m\.?)?$/i.test(clean) ||
    /^[\d\s.,:%$+\-/·•()[\]|]+$/.test(clean) ||
    /^\d+(\.\d+)?\s*(mg|mcg|g|kg|ml|l|ui|iu|%|oz)\b$/i.test(clean)
  ) {
    return true;
  }
  return false;
}

/**
 * Detecta si un texto clínico o de cuidado está en español ("es"), inglés ("en") o es neutro.
 */
export function detectRecordTextLanguage(text: string): DetectedCmsLang {
  const clean = (text || "").trim();
  if (isNonTranslatableToken(clean)) return "neutral";

  const base = detectCmsTextLanguage(clean);
  let esExtra = (clean.match(CLINICAL_ES_REGEX) || []).length * 2;
  let enExtra = (clean.match(CLINICAL_EN_REGEX) || []).length * 2;
  if (/[áéíóúüñ¿¡]/i.test(clean)) esExtra += 2;

  if (base === "es") esExtra += 3;
  if (base === "en") enExtra += 3;

  if (esExtra === 0 && enExtra === 0) return "neutral";
  if (esExtra > enExtra) return "es";
  if (enExtra > esExtra) return "en";
  return base;
}

export function resolveHintLocale(rawHint?: unknown): RecordLocale {
  const clean = String(rawHint || "")
    .trim()
    .toLowerCase();
  return clean === "es" ? "es" : "en";
}

/**
 * Construye `traducciones: { en: {...}, es: {...} }` para cualquier conjunto de campos
 * (strings o arreglos de strings), detectando automáticamente el idioma de cada campo
 * y traduciendo en un solo lote al otro idioma.
 * Reutiliza traducciones previas si el campo no cambió.
 */
export async function buildBilingualTraducciones(
  fields: Record<string, string | string[] | null | undefined>,
  options?: {
    hintLang?: RecordLocale;
    existingTraducciones?: BilingualMap<Record<string, any>> | null;
  }
): Promise<{
  idioma_origen: RecordLocale;
  traducciones: { en: Record<string, any>; es: Record<string, any> };
}> {
  const hint = options?.hintLang || "en";
  const prevEn =
    options?.existingTraducciones?.en &&
    typeof options.existingTraducciones.en === "object"
      ? { ...options.existingTraducciones.en }
      : {};
  const prevEs =
    options?.existingTraducciones?.es &&
    typeof options.existingTraducciones.es === "object"
      ? { ...options.existingTraducciones.es }
      : {};

  const outEn: Record<string, any> = { ...prevEn };
  const outEs: Record<string, any> = { ...prevEs };

  let countEn = 0;
  let countEs = 0;

  const enToEsJobs: Array<{ text: string; apply: (tr: string) => void }> = [];
  const esToEnJobs: Array<{ text: string; apply: (tr: string) => void }> = [];

  const processSingleString = (
    rawVal: string,
    prevValEn: unknown,
    prevValEs: unknown,
    assign: (enVal: string, esVal: string) => void,
    assignAsyncOpposite: (targetLang: RecordLocale, tr: string) => void
  ) => {
    const clean = (rawVal || "").trim();
    if (!clean) {
      assign("", "");
      return;
    }

    if (isNonTranslatableToken(clean)) {
      assign(clean, clean);
      return;
    }

    // Reutilizar traducción previa si el texto coincide exactamente con alguno de los dos idiomas ya traducidos
    if (
      typeof prevValEn === "string" &&
      typeof prevValEs === "string" &&
      prevValEn.trim() &&
      prevValEs.trim()
    ) {
      if (
        clean === prevValEn.trim() &&
        prevValEn.trim() !== prevValEs.trim()
      ) {
        countEn += 1;
        assign(prevValEn.trim(), prevValEs.trim());
        return;
      }
      if (
        clean === prevValEs.trim() &&
        prevValEn.trim() !== prevValEs.trim()
      ) {
        countEs += 1;
        assign(prevValEn.trim(), prevValEs.trim());
        return;
      }
    }

    const detected = detectRecordTextLanguage(clean);
    const sourceLang: RecordLocale =
      detected === "neutral" ? hint : detected;

    if (sourceLang === "en") {
      countEn += 1;
      assign(clean, clean);
      enToEsJobs.push({
        text: clean,
        apply: (tr) => assignAsyncOpposite("es", (tr || "").trim() || clean),
      });
    } else {
      countEs += 1;
      assign(clean, clean);
      esToEnJobs.push({
        text: clean,
        apply: (tr) => assignAsyncOpposite("en", (tr || "").trim() || clean),
      });
    }
  };

  for (const [key, rawValue] of Object.entries(fields)) {
    if (rawValue === undefined) continue;
    if (rawValue === null) {
      outEn[key] = "";
      outEs[key] = "";
      continue;
    }

    if (Array.isArray(rawValue)) {
      const enArr: string[] = new Array(rawValue.length).fill("");
      const esArr: string[] = new Array(rawValue.length).fill("");
      outEn[key] = enArr;
      outEs[key] = esArr;
      const pEnArr = Array.isArray(prevEn[key]) ? prevEn[key] : [];
      const pEsArr = Array.isArray(prevEs[key]) ? prevEs[key] : [];

      rawValue.forEach((item, idx) => {
        processSingleString(
          String(item ?? ""),
          pEnArr[idx],
          pEsArr[idx],
          (vEn, vEs) => {
            enArr[idx] = vEn;
            esArr[idx] = vEs;
          },
          (targetLang, tr) => {
            if (targetLang === "en") enArr[idx] = tr;
            else esArr[idx] = tr;
          }
        );
      });
      continue;
    }

    processSingleString(
      String(rawValue),
      prevEn[key],
      prevEs[key],
      (vEn, vEs) => {
        outEn[key] = vEn;
        outEs[key] = vEs;
      },
      (targetLang, tr) => {
        if (targetLang === "en") outEn[key] = tr;
        else outEs[key] = tr;
      }
    );
  }

  if (enToEsJobs.length > 0) {
    const solved = await traducirLista(
      enToEsJobs.map((j) => j.text),
      "en",
      "es"
    );
    enToEsJobs.forEach((j, idx) => j.apply(solved[idx] ?? j.text));
  }

  if (esToEnJobs.length > 0) {
    const solved = await traducirLista(
      esToEnJobs.map((j) => j.text),
      "es",
      "en"
    );
    esToEnJobs.forEach((j, idx) => j.apply(solved[idx] ?? j.text));
  }

  const idioma_origen: RecordLocale =
    countEs > countEn ? "es" : countEn > countEs ? "en" : hint;

  return {
    idioma_origen,
    traducciones: {
      en: outEn,
      es: outEs,
    },
  };
}

/* ========================================================================== */
/*  HELPERS DE GUARDADO BILINGÜE POR ENTIDAD COMPARTIDA                       */
/* ========================================================================== */

export async function enrichBitacoraEntryBilingue<T extends Record<string, any>>(
  entry: T,
  prevEntry?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<T & { idioma_origen: RecordLocale; traducciones: BilingualMap }> {
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    {
      titulo: entry.titulo ?? "",
      detalle: entry.detalle ?? "",
      lugar: entry.lugar ?? "",
      notas: entry.notas ?? "",
      etiquetas: Array.isArray(entry.etiquetas) ? entry.etiquetas : [],
    },
    {
      hintLang,
      existingTraducciones: prevEntry?.traducciones,
    }
  );
  return {
    ...entry,
    idioma_origen,
    traducciones,
  };
}

export async function enrichMedicationBilingue<T extends Record<string, any>>(
  med: T,
  prevMed?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<T & { idioma_origen: RecordLocale; traducciones: BilingualMap }> {
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    {
      indicaciones: med.indicaciones ?? "",
      contraindicaciones: med.contraindicaciones ?? "",
      notas: med.notas ?? "",
    },
    {
      hintLang,
      existingTraducciones: prevMed?.traducciones,
    }
  );
  return {
    ...med,
    idioma_origen,
    traducciones,
  };
}

export async function enrichAppointmentBilingue<T extends Record<string, any>>(
  appt: T,
  prevAppt?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<T & { idioma_origen: RecordLocale; traducciones: BilingualMap }> {
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    {
      titulo: appt.titulo ?? "",
      lugar: appt.lugar ?? "",
      notas: appt.notas ?? "",
    },
    {
      hintLang,
      existingTraducciones: prevAppt?.traducciones,
    }
  );
  return {
    ...appt,
    idioma_origen,
    traducciones,
  };
}

export async function enrichDocumentBilingue<T extends Record<string, any>>(
  doc: T,
  prevDoc?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<T & { idioma_origen: RecordLocale; traducciones: BilingualMap }> {
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    {
      titulo: doc.titulo ?? "",
      tipo: doc.tipo ?? "",
      notas: doc.notas ?? "",
      resumenExtraido: doc.resumenExtraido ?? "",
      hallazgosClave: Array.isArray(doc.hallazgosClave)
        ? doc.hallazgosClave
        : [],
    },
    {
      hintLang,
      existingTraducciones: prevDoc?.traducciones,
    }
  );
  return {
    ...doc,
    idioma_origen,
    traducciones,
  };
}

export async function enrichContactBilingue<T extends Record<string, any>>(
  contact: T,
  prevContact?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<T & { idioma_origen: RecordLocale; traducciones: BilingualMap }> {
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    {
      rol: contact.rol ?? "",
      notas: contact.notas ?? "",
    },
    {
      hintLang,
      existingTraducciones: prevContact?.traducciones,
    }
  );
  return {
    ...contact,
    idioma_origen,
    traducciones,
  };
}

export async function buildFichaPacienteTraducciones(
  patch: {
    historia_medica?: string;
    alergias?: string;
    datos_nutricionales?: string;
    resumen_ia_pono?: string;
  },
  existingFicha?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<{ en: Record<string, any>; es: Record<string, any> }> {
  const { traducciones } = await buildBilingualTraducciones(patch, {
    hintLang,
    existingTraducciones: existingFicha?.traducciones,
  });
  return traducciones;
}

export async function buildFichaCuidadorTraducciones(
  patch: {
    relacion_familiar?: string;
    nivel_experiencia?: string;
    habitos_autocuidado?: string;
    horarios_disponibles?: string;
    areas_de_interes?: string;
  },
  existingFc?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<{ en: Record<string, any>; es: Record<string, any> }> {
  const { traducciones } = await buildBilingualTraducciones(patch, {
    hintLang,
    existingTraducciones: existingFc?.traducciones,
  });
  return traducciones;
}

export async function buildSesionSanadorTraducciones(
  patch: {
    estado_observado_paciente?: string;
    patrones_detectados?: string;
    recomendaciones_dadas?: string;
    transcripcion_o_notas?: string;
  },
  existingSession?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<{ en: Record<string, any>; es: Record<string, any> }> {
  const cleanPatch = { ...patch };
  if (
    typeof cleanPatch.patrones_detectados === "string" &&
    cleanPatch.patrones_detectados.startsWith("__CHAT__:")
  ) {
    delete cleanPatch.patrones_detectados;
  }
  const { traducciones } = await buildBilingualTraducciones(cleanPatch, {
    hintLang,
    existingTraducciones: existingSession?.traducciones,
  });
  return traducciones;
}

export async function buildTicketTraducciones(
  patch: {
    asunto?: string;
    descripcion?: string;
    respuesta_admin?: string;
  },
  existingTicket?: Record<string, any> | null,
  hintLang?: RecordLocale
): Promise<{ en: Record<string, any>; es: Record<string, any> }> {
  const { traducciones } = await buildBilingualTraducciones(patch, {
    hintLang,
    existingTraducciones: existingTicket?.traducciones,
  });
  return traducciones;
}

export async function buildChatMessageTraducciones(
  text: string,
  hintLang?: RecordLocale
): Promise<{
  idioma_origen: RecordLocale;
  traducciones: { en: string; es: string };
}> {
  const clean = (text || "").trim();
  if (!clean) {
    return {
      idioma_origen: hintLang || "en",
      traducciones: { en: "", es: "" },
    };
  }
  const { idioma_origen, traducciones } = await buildBilingualTraducciones(
    { text: clean },
    { hintLang }
  );
  return {
    idioma_origen,
    traducciones: {
      en: String(traducciones.en.text || clean),
      es: String(traducciones.es.text || clean),
    },
  };
}
