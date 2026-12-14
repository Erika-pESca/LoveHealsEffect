/**
 * Validador e identificador bilingüe (EN <-> ES) para los bloques del Web CMS.
 *
 * Regla principal:
 * - Detecta si cada texto editado está en inglés ("en"), español ("es") o es neutro ("neutral").
 * - Ubica siempre el texto en inglés dentro del campo `en` y el texto en español dentro de `es`,
 *   incluso si el administrador escribió español teniendo activa la pestaña de inglés (o viceversa).
 * - Traduce en lote el idioma par faltante o desactualizado para que ambos idiomas queden
 *   sincronizados en la tabla `web_cms`.
 */

export type DetectedCmsLang = "en" | "es" | "neutral";

export interface CmsLanguageValidationStats {
  detectedEn: number;
  detectedEs: number;
  reroutedToEn: number;
  reroutedToEs: number;
  swappedPairs: number;
  translatedToEn: number;
  translatedToEs: number;
}

const PROTECTED_NEUTRAL_EXACT = new Set([
  "en",
  "es",
  "es + en",
  "am",
  "pm",
  "love heals",
  "love heals effect",
  "love heals · effect",
  "· effect",
  "pono",
  "pono ia",
  "pono ai",
  "aloha",
  "o'ahu",
  "maui",
  "hawai'i",
  "hawaii",
  "honolulu",
  "omar & kelsey",
  "omar & kelsie",
  "kelsie reynolds",
  "omar melero",
  "zoom",
  "google meet",
  "whatsapp",
  "instagram",
  "spotify",
  "pdf",
  "usd",
  "hst",
  "admin",
  "online",
]);

const ES_WORDS_REGEX =
  /\b(el|la|los|las|un|una|unos|unas|de|del|al|para|con|sin|por|tu|tus|su|sus|mi|mis|nuestro|nuestra|nuestros|nuestras|como|sobre|entre|hasta|desde|este|esta|estos|estas|todo|todos|toda|todas|más|muy|pero|porque|cuando|donde|quien|quienes|qué|cómo|cuál|sí|también|aún|todavía|aquí|allí|hoy|ayer|mañana|siempre|nunca|cada|otro|otra|otros|otras|nuevo|nueva|nuevos|nuevas|mejor|solo|sólo|somos|eres|estás|estamos|estoy|tienes|tenemos|puedes|podemos|quieres|queremos|hacer|hacia|durante|mediante|según|guía|guías|sanación|sanador|sanadores|cuidado|cuidados|cuidador|cuidadores|paciente|pacientes|respiración|música|meditación|meditaciones|libro|libros|encuentro|encuentros|círculo|círculos|taller|talleres|sesión|sesiones|salud|apoyo|bienestar|acompañamiento|equipo|familia|familias|certificado|certificada|certificados|certificadas|gratis|gratuito|gratuita|gratuitos|gratuitas|cuerpo|mente|corazón|práctica|prácticas|uniendo|clínico|clínica|clínicos|clínicas|holístico|holística|holísticos|holísticas|gracias|hola|bienvenido|bienvenida|bienvenidos|bienvenidas|buenos|buenas|días|tardes|noches|dolor|cansancio|ansiedad|sueño|notas|historia|médica|médico|médicas|médicos|alergias|ninguna|ninguno|pendiente|pendientes|activo|activa|activos|activas|completada|completado|programada|programado|guardar|guardado|guardados|cambios|cancelar|eliminar|editar|crear|subir|volver|abrir|cerrar|ver|buscar|filtrar|inicio|registro|registrarme|entrar|iniciar|salir|perfil|recursos|bitácora|recordatorios|mensajes|soporte|usuarios|pagos|inscritos|horario|horarios|presencial|dirección|enlace|correo|contraseña|recuperar|teléfono|nombre|descripción|título|etapa|diagnóstico|tratamiento|cirugía|recuperación|sonoterapia|paliativo|paliativos|quimioterapia|radioterapia|receta|recetas|ejercicio|ejercicios|descanso|esperanza|calma|paz|amor|fuerza|nosotros|empezar|empieza|explorar|continuar|siguiente|anterior|enviar|aceptar|rechazar|confirmar|descargar|compartir|copiar|leer|semanal|mensual|diario|diaria|grupal|emocional|emocionales|espiritual|espirituales|enfermedad|personas|viven|quienes|aman|cuidan|cuenta|tengo|espacio|esencia|derechos|reservados)\b/gi;

const EN_WORDS_REGEX =
  /\b(the|and|for|with|without|your|our|their|his|her|from|into|about|between|through|under|over|this|that|these|those|all|any|some|more|most|very|but|because|when|where|who|what|which|how|yes|also|still|yet|here|there|today|yesterday|tomorrow|always|never|each|every|other|another|new|best|only|just|are|you|we|they|have|has|can|will|would|should|could|being|living|ones|guide|guides|healing|healer|healers|care|caregiver|caregivers|patient|patients|breathing|breathwork|music|meditation|meditations|book|books|gathering|gatherings|circle|circles|workshop|workshops|session|sessions|health|support|Supporting|wellness|accompaniment|team|family|families|certified|free|body|mind|heart|practice|practices|bridging|joining|uniting|clinical|holistic|compassionate|integrative|thanks|thank|hello|welcome|good|morning|afternoon|evening|pain|fatigue|anxiety|sleep|notes|history|medical|allergies|none|pending|active|completed|scheduled|save|saved|changes|cancel|delete|edit|create|upload|back|open|close|view|search|filter|home|register|sign|login|reset|recovery|profile|resources|reminders|messages|users|payments|registered|schedule|schedules|address|link|email|password|phone|name|description|title|stage|diagnosis|treatment|surgery|recovery|explore|space|start|loved|illness|gentle|guided|caring|community|people|sound|palliative|chemotherapy|radiation|recipe|recipes|exercise|exercises|stretching|rest|hope|calm|peace|love|strength|courage|continue|next|previous|submit|send|accept|decline|confirm|download|share|copy|read|learn|weekly|monthly|daily|group|emotional|spiritual|overview|settings|account|appointments|documents|summary|details|status|rights|reserved|essence|choose|role|first|time)\b/gi;

const ES_SUFFIX_REGEX =
  /\b[a-záéíóúüñ]{3,}(ción|sión|miento|mientos|dades|terapia|terapias|logía|logías|ando|iendo|arse|erse|irse|mente)\b/gi;

const EN_SUFFIX_REGEX =
  /\b[a-z]{3,}(tion|sion|ment|ments|ness|ship|ships|fulness|lessness|therapy|therapies|ology|ologies|ing)\b/gi;

const EN_CONTRACTION_REGEX = /\b(you're|we're|they're|don't|doesn't|didn't|can't|won't|it's|we'll|you'll|that's|what's|let's)\b/gi;

export function detectCmsTextLanguage(text: string): DetectedCmsLang {
  const clean = (text || "").trim();
  if (!clean || clean.length < 2) return "neutral";
  if (PROTECTED_NEUTRAL_EXACT.has(clean.toLowerCase())) return "neutral";

  if (
    /^https?:\/\//i.test(clean) ||
    clean.startsWith("/") ||
    clean.startsWith("#") ||
    clean.startsWith("__") ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ||
    /^\d{1,2}:\d{2}(\s*[ap]\.?m\.?)?$/i.test(clean) ||
    /^[\d\s.,:%$+\-/·•()[\]|→←]+$/.test(clean)
  ) {
    return "neutral";
  }

  let esScore = 0;
  let enScore = 0;

  if (/[áéíóúüñ¿¡]/i.test(clean)) {
    esScore += 3;
  }

  if (EN_CONTRACTION_REGEX.test(clean)) {
    enScore += 3;
  }

  const esMatches = clean.match(ES_WORDS_REGEX);
  if (esMatches) esScore += esMatches.length * 2;

  const enMatches = clean.match(EN_WORDS_REGEX);
  if (enMatches) enScore += enMatches.length * 2;

  const esSuffixes = clean.match(ES_SUFFIX_REGEX);
  if (esSuffixes) esScore += esSuffixes.length;

  const enSuffixes = clean.match(EN_SUFFIX_REGEX);
  if (enSuffixes) enScore += enSuffixes.length;

  if (esScore === 0 && enScore === 0) return "neutral";
  if (esScore > enScore) return "es";
  if (enScore > esScore) return "en";
  return /[áéíóúüñ¿¡]/i.test(clean) ? "es" : "neutral";
}

function isBiPair(val: any): val is { es: string; en: string } {
  return (
    Boolean(val) &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    Object.keys(val).length === 2 &&
    typeof val.es === "string" &&
    typeof val.en === "string"
  );
}

export interface ValidateCmsBlockOptions {
  preferredLang: "en" | "es";
  autoTranslate: boolean;
  dualLang?: boolean;
  translateBatch: (
    texts: string[],
    sourceLang: "es" | "en",
    targetLang: "es" | "en"
  ) => Promise<string[]>;
  fallbackBlock?: any;
}

/**
 * Recorre todos los campos bilingües de un bloque del CMS, valida el idioma real
 * escrito por el administrador, reubica si escribió español en el campo de inglés
 * (o inglés en el campo de español), y traduce en lote el idioma complementario.
 */
export async function validateAndRouteCmsBlock<T>(
  draftBlock: T,
  prevBlock: T | undefined,
  options: ValidateCmsBlockOptions
): Promise<{ block: T; stats: CmsLanguageValidationStats }> {
  const {
    preferredLang,
    autoTranslate,
    dualLang = false,
    translateBatch,
    fallbackBlock,
  } = options;

  const cloned: any = JSON.parse(JSON.stringify(draftBlock));
  const stats: CmsLanguageValidationStats = {
    detectedEn: 0,
    detectedEs: 0,
    reroutedToEn: 0,
    reroutedToEs: 0,
    swappedPairs: 0,
    translatedToEn: 0,
    translatedToEs: 0,
  };

  const enToEsJobs: Array<{
    text: string;
    fallbackText?: string;
    apply: (tr: string) => void;
  }> = [];
  const esToEnJobs: Array<{
    text: string;
    fallbackText?: string;
    apply: (tr: string) => void;
  }> = [];

  function queueTranslation(
    sourceLang: "en" | "es",
    sourceText: string,
    fallbackText: string | undefined,
    onResolved: (translated: string) => void
  ) {
    const cleanSrc = sourceText.trim();
    if (!cleanSrc) {
      onResolved("");
      return;
    }
    const job = {
      text: cleanSrc,
      fallbackText: fallbackText?.trim(),
      apply: (tr: string) => {
        const cleanTr = (tr || "").trim();
        if (cleanTr && cleanTr.toLowerCase() !== cleanSrc.toLowerCase()) {
          onResolved(cleanTr);
        } else if (
          job.fallbackText &&
          job.fallbackText.toLowerCase() !== cleanSrc.toLowerCase()
        ) {
          onResolved(job.fallbackText);
        } else {
          onResolved(cleanTr || job.fallbackText || cleanSrc);
        }
      },
    };

    if (sourceLang === "en") {
      stats.translatedToEs += 1;
      enToEsJobs.push(job);
    } else {
      stats.translatedToEn += 1;
      esToEnJobs.push(job);
    }
  }

  function routeSingleSource(
    node: { es: string; en: string },
    candidateText: string,
    editedSlot: "en" | "es",
    shouldTranslateOpposite: boolean,
    fbNode?: { es?: string; en?: string }
  ) {
    const detected = detectCmsTextLanguage(candidateText);
    const actualLang: "en" | "es" =
      detected === "neutral" ? editedSlot : detected;

    if (actualLang === "en") {
      stats.detectedEn += 1;
      node.en = candidateText;
      const wasRerouted = editedSlot === "es" && detected === "en";
      if (wasRerouted) {
        stats.reroutedToEn += 1;
      }
      if (shouldTranslateOpposite || wasRerouted || !node.es.trim()) {
        queueTranslation("en", candidateText, fbNode?.es, (tr) => {
          node.es = tr;
        });
      }
    } else {
      stats.detectedEs += 1;
      node.es = candidateText;
      const wasRerouted = editedSlot === "en" && detected === "es";
      if (wasRerouted) {
        stats.reroutedToEs += 1;
      }
      if (shouldTranslateOpposite || wasRerouted || !node.en.trim()) {
        queueTranslation("es", candidateText, fbNode?.en, (tr) => {
          node.en = tr;
        });
      }
    }
  }

  function walk(node: any, prevNode: any, fbNode: any) {
    if (!node || typeof node !== "object") return;

    if (Array.isArray(node)) {
      const prevArr = Array.isArray(prevNode) ? prevNode : [];
      const fbArr = Array.isArray(fbNode) ? fbNode : [];
      node.forEach((item, idx) => walk(item, prevArr[idx], fbArr[idx]));
      return;
    }

    if (isBiPair(node)) {
      const en = (node.en || "").trim();
      const es = (node.es || "").trim();
      const prevEn = isBiPair(prevNode) ? (prevNode.en || "").trim() : "";
      const prevEs = isBiPair(prevNode) ? (prevNode.es || "").trim() : "";
      const fbPair = isBiPair(fbNode) ? fbNode : undefined;

      const enChanged = en !== prevEn;
      const esChanged = es !== prevEs;

      if (!dualLang) {
        // Modo edición en un solo idioma (con detección inteligente EN/ES)
        if (preferredLang === "en" && enChanged && !en) {
          node.en = "";
          node.es = "";
          return;
        }
        if (preferredLang === "es" && esChanged && !es) {
          node.en = "";
          node.es = "";
          return;
        }

        if (enChanged || esChanged) {
          const editedSlot: "en" | "es" =
            enChanged && !esChanged
              ? "en"
              : esChanged && !enChanged
              ? "es"
              : preferredLang;
          const candidateText = editedSlot === "en" ? en : es;
          if (!candidateText) {
            node.en = "";
            node.es = "";
            return;
          }
          routeSingleSource(
            node,
            candidateText,
            editedSlot,
            autoTranslate,
            fbPair
          );
          return;
        }

        // Campo no editado en este guardado: sanar solo si quedó incompleto o invertido
        if (en && !es) {
          routeSingleSource(node, en, "en", true, fbPair);
        } else if (es && !en) {
          routeSingleSource(node, es, "es", true, fbPair);
        } else if (en && es && en === es) {
          const det = detectCmsTextLanguage(en);
          if (det === "en") {
            queueTranslation("en", en, fbPair?.es, (tr) => {
              node.es = tr;
            });
          } else if (det === "es") {
            queueTranslation("es", es, fbPair?.en, (tr) => {
              node.en = tr;
            });
          }
        } else if (en && es) {
          const detEn = detectCmsTextLanguage(en);
          const detEs = detectCmsTextLanguage(es);
          if (detEn === "es" && detEs === "en") {
            node.en = es;
            node.es = en;
            stats.swappedPairs += 1;
          }
        }
        return;
      }

      // Modo Dual (el Admin abrió ambos campos EN y ES)
      if (!en && !es) {
        node.en = "";
        node.es = "";
        return;
      }
      if (en && !es) {
        routeSingleSource(node, en, "en", true, fbPair);
        return;
      }
      if (es && !en) {
        routeSingleSource(node, es, "es", true, fbPair);
        return;
      }

      const detEn = detectCmsTextLanguage(en);
      const detEs = detectCmsTextLanguage(es);

      if (detEn === "es" && detEs === "en") {
        // Ambos idiomas fueron escritos al revés
        node.en = es;
        node.es = en;
        stats.swappedPairs += 1;
        return;
      }

      if (enChanged && !esChanged && detEn === "es") {
        routeSingleSource(node, en, "en", true, fbPair);
        return;
      }

      if (esChanged && !enChanged && detEs === "en") {
        routeSingleSource(node, es, "es", true, fbPair);
        return;
      }

      if (en === es && detEn !== "neutral") {
        routeSingleSource(node, en, detEn, true, fbPair);
        return;
      }

      node.en = en;
      node.es = es;
      return;
    }

    // Caso especial: Cinta en movimiento (Marquee: wordsEn / wordsEs separadas por " · ")
    if (typeof node.wordsEn === "string" && typeof node.wordsEs === "string") {
      const wEn = node.wordsEn.trim();
      const wEs = node.wordsEs.trim();
      const prevWEn =
        prevNode && typeof prevNode.wordsEn === "string"
          ? prevNode.wordsEn.trim()
          : "";
      const prevWEs =
        prevNode && typeof prevNode.wordsEs === "string"
          ? prevNode.wordsEs.trim()
          : "";

      const enChanged = wEn !== prevWEn;
      const esChanged = wEs !== prevWEs;

      const translateMarqueePhrases = (
        sourceLang: "en" | "es",
        rawList: string,
        fallbackJoined?: string
      ) => {
        const parts = rawList
          .split("·")
          .map((p) => p.trim())
          .filter(Boolean);
        const fbParts = (fallbackJoined || "")
          .split("·")
          .map((p) => p.trim())
          .filter(Boolean);

        if (parts.length === 0) {
          node.wordsEn = "";
          node.wordsEs = "";
          return;
        }

        const resolvedParts = [...parts];
        parts.forEach((part, idx) => {
          queueTranslation(
            sourceLang,
            part,
            fbParts[idx],
            (translatedPart) => {
              resolvedParts[idx] = translatedPart || part;
              const joined = resolvedParts.join(" · ");
              if (sourceLang === "en") {
                node.wordsEs = joined;
              } else {
                node.wordsEn = joined;
              }
            }
          );
        });
      };

      if (!dualLang && (enChanged || esChanged)) {
        const editedSlot: "en" | "es" =
          enChanged && !esChanged
            ? "en"
            : esChanged && !enChanged
            ? "es"
            : preferredLang;
        const candidate = editedSlot === "en" ? wEn : wEs;
        if (!candidate) {
          node.wordsEn = "";
          node.wordsEs = "";
          return;
        }
        const det = detectCmsTextLanguage(candidate);
        const actualLang: "en" | "es" = det === "neutral" ? editedSlot : det;
        if (actualLang === "en") {
          stats.detectedEn += 1;
          node.wordsEn = candidate;
          const wasRerouted = editedSlot === "es" && det === "en";
          if (wasRerouted) stats.reroutedToEn += 1;
          if (autoTranslate || wasRerouted || !wEs) {
            translateMarqueePhrases("en", candidate, fbNode?.wordsEs);
          }
        } else {
          stats.detectedEs += 1;
          node.wordsEs = candidate;
          const wasRerouted = editedSlot === "en" && det === "es";
          if (wasRerouted) stats.reroutedToEs += 1;
          if (autoTranslate || wasRerouted || !wEn) {
            translateMarqueePhrases("es", candidate, fbNode?.wordsEn);
          }
        }
        return;
      }

      if (dualLang) {
        const detEn = detectCmsTextLanguage(wEn);
        const detEs = detectCmsTextLanguage(wEs);
        if (wEn && wEs && detEn === "es" && detEs === "en") {
          node.wordsEn = wEs;
          node.wordsEs = wEn;
          stats.swappedPairs += 1;
        } else if (wEn && !wEs) {
          const lang = detEn === "es" ? "es" : "en";
          if (lang === "es") {
            node.wordsEs = wEn;
            stats.reroutedToEs += 1;
            translateMarqueePhrases("es", wEn, fbNode?.wordsEn);
          } else {
            node.wordsEn = wEn;
            translateMarqueePhrases("en", wEn, fbNode?.wordsEs);
          }
        } else if (wEs && !wEn) {
          const lang = detEs === "en" ? "en" : "es";
          if (lang === "en") {
            node.wordsEn = wEs;
            stats.reroutedToEn += 1;
            translateMarqueePhrases("en", wEs, fbNode?.wordsEs);
          } else {
            node.wordsEs = wEs;
            translateMarqueePhrases("es", wEs, fbNode?.wordsEn);
          }
        }
      }
      return;
    }

    Object.keys(node).forEach((k) => {
      walk(node[k], prevNode?.[k], fbNode?.[k]);
    });
  }

  walk(cloned, prevBlock, fallbackBlock);

  if (enToEsJobs.length > 0) {
    const solved = await translateBatch(
      enToEsJobs.map((j) => j.text),
      "en",
      "es"
    );
    enToEsJobs.forEach((job, idx) => {
      job.apply(solved[idx] ?? job.text);
    });
  }

  if (esToEnJobs.length > 0) {
    const solved = await translateBatch(
      esToEnJobs.map((j) => j.text),
      "es",
      "en"
    );
    esToEnJobs.forEach((job, idx) => {
      job.apply(solved[idx] ?? job.text);
    });
  }

  return { block: cloned as T, stats };
}
