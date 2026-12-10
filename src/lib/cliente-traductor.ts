"use client";

/**
 * Cliente híbrido de traducción automática gratuita ($0) con caché en memoria + sessionStorage:
 * 1. Consulta `/api/translate` en el servidor.
 * 2. Si el servidor local no pudo traducir alguna frase (ej. certificados SSL locales),
 *    el propio navegador la traduce por lote contra Google GTX / MyMemory CORS.
 */

const MEM_CACHE = new Map<string, string>();
const STORAGE_KEY = "lhe_auto_tr_cache_v3";
let storageLoaded = false;

const PROTECTED_EXACT = new Set([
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
  "honolulu",
  "zoom",
  "google meet",
  "whatsapp",
  "instagram",
  "spotify",
  "pdf",
  "usd",
  "hst",
  "admin",
  "login",
  "online",
]);

function loadStorageCache() {
  if (storageLoaded || typeof window === "undefined") return;
  storageLoaded = true;
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      Object.entries(parsed).forEach(([k, v]) => {
        if (typeof v === "string" && v.trim()) {
          MEM_CACHE.set(k, v);
        }
      });
    }
  } catch {
    // ignore
  }
}

function persistStorageCache() {
  if (typeof window === "undefined") return;
  try {
    const entries = Array.from(MEM_CACHE.entries()).slice(-2500);
    const serialized = JSON.stringify(Object.fromEntries(entries));
    localStorage.setItem(STORAGE_KEY, serialized);
    sessionStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // ignore
  }
}

const ES_WORDS_REGEX =
  /\b(el|la|los|las|un|una|unos|unas|de|del|al|para|con|sin|por|tu|tus|su|sus|mi|mis|nuestro|nuestra|nuestros|nuestras|como|sobre|entre|hasta|desde|este|esta|estos|estas|todo|todos|toda|todas|más|muy|pero|porque|cuando|donde|quien|quienes|qué|cómo|cuál|sí|también|aún|todavía|aquí|allí|hoy|ayer|mañana|siempre|nunca|cada|otro|otra|otros|otras|nuevo|nueva|nuevos|nuevas|mejor|solo|sólo|guía|guías|sanación|sanador|sanadores|cuidado|cuidados|cuidador|cuidadores|paciente|pacientes|respiración|música|meditación|meditaciones|libro|libros|encuentro|encuentros|círculo|círculos|taller|talleres|sesión|sesiones|salud|apoyo|bienestar|acompañamiento|equipo|familia|familias|certificado|certificada|certificados|certificadas|gratis|gratuito|gratuita|gratuitos|gratuitas|cuerpo|mente|corazón|práctica|prácticas|uniendo|clínico|clínica|clínicos|clínicas|holístico|holística|holísticos|holísticas|gracias|hola|bienvenido|bienvenida|bienvenidos|bienvenidas|buenos|buenas|días|tardes|noches|dolor|cansancio|ansiedad|sueño|notas|historia|médica|médico|médicas|médicos|alergias|ninguna|ninguno|pendiente|pendientes|activo|activa|activos|activas|completada|completado|programada|programado|guardar|guardado|guardados|cambios|cancelar|eliminar|editar|crear|subir|volver|abrir|cerrar|ver|buscar|filtrar|inicio|registro|entrar|salir|perfil|recursos|bitácora|recordatorios|mensajes|soporte|usuarios|pagos|inscritos|horario|horarios|presencial|dirección|enlace|correo|contraseña|teléfono|nombre|descripción|título|etapa|diagnóstico|tratamiento|cirugía|recuperación|sonoterapia|paliativo|paliativos|quimioterapia|radioterapia|receta|recetas|ejercicio|ejercicios|descanso|esperanza|calma|paz|amor|fuerza|nosotros|empezar|continuar|siguiente|anterior|enviar|aceptar|rechazar|confirmar|descargar|compartir|copiar|leer|semanal|mensual|diario|diaria|grupal|emocional|emocionales|espiritual|espirituales)\b/gi;

const EN_WORDS_REGEX =
  /\b(the|and|for|with|without|your|our|their|his|her|from|into|about|between|through|under|over|this|that|these|those|all|any|some|more|most|very|but|because|when|where|who|what|which|how|yes|also|still|yet|here|there|today|yesterday|tomorrow|always|never|each|every|other|another|new|best|only|just|guide|guides|healing|healer|healers|care|caregiver|caregivers|patient|patients|breathing|breathwork|music|meditation|meditations|book|books|gathering|gatherings|circle|circles|workshop|workshops|session|sessions|health|support|wellness|accompaniment|team|family|families|certified|free|body|mind|heart|practice|practices|bridging|joining|uniting|clinical|holistic|thanks|thank|hello|welcome|good|morning|afternoon|evening|pain|fatigue|anxiety|sleep|notes|history|medical|allergies|none|pending|active|completed|scheduled|save|saved|changes|cancel|delete|edit|create|upload|back|open|close|view|search|filter|home|register|sign|profile|resources|reminders|messages|users|payments|registered|schedule|schedules|address|link|email|password|phone|name|description|title|stage|diagnosis|treatment|surgery|recovery|explore|space|start|loved|ones|living|illness|gentle|guided|caring|community|people|sound|palliative|chemotherapy|radiation|recipe|recipes|exercise|exercises|stretching|rest|hope|calm|peace|love|strength|courage|about|continue|next|previous|submit|send|accept|decline|confirm|download|share|copy|read|learn|weekly|monthly|daily|group|emotional|spiritual|overview|settings|account|appointments|documents|summary|details|status)\b/gi;

const ES_SUFFIX_REGEX =
  /\b[a-záéíóúüñ]{3,}(ción|sión|miento|mientos|dades|terapia|terapias|logía|logías|ando|iendo|arse|erse|irse)\b/gi;

const EN_SUFFIX_REGEX =
  /\b[a-z]{3,}(tion|sion|ment|ments|ness|ship|ships|fulness|lessness|therapy|therapies|ology|ologies)\b/gi;

export function detectTextLanguage(text: string): "es" | "en" | "neutral" {
  const clean = (text || "").trim();
  if (!clean || clean.length < 2) return "neutral";
  if (PROTECTED_EXACT.has(clean.toLowerCase())) return "neutral";
  if (
    /^https?:\/\//i.test(clean) ||
    clean.startsWith("/") ||
    clean.startsWith("__") ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ||
    /^\d{1,2}:\d{2}(\s*[ap]\.?m\.?)?$/i.test(clean) ||
    /^[\d\s.,:%$+\-/·•()[\]|]+$/.test(clean)
  ) {
    return "neutral";
  }

  let esScore = 0;
  let enScore = 0;

  if (/[áéíóúüñ¿¡]/i.test(clean)) {
    esScore += 2;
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

export function clientLooksSpanish(text: string): boolean {
  return detectTextLanguage(text) === "es";
}

export function clientLooksEnglish(text: string): boolean {
  return detectTextLanguage(text) === "en";
}

async function browserDirectTranslateSingle(
  text: string,
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): Promise<string> {
  const clean = text.trim();
  if (!clean || sourceLang === targetLang) return text;

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.[0])) {
        const joined = json[0]
          .map((c: any) => (Array.isArray(c) ? c[0] : ""))
          .join("")
          .trim();
        if (joined && joined.toLowerCase() !== clean.toLowerCase()) {
          return joined;
        }
      }
    }
  } catch {
    // Continúa a MyMemory CORS
  }

  if (clean.length <= 480) {
    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        clean
      )}&langpair=${sourceLang}|${targetLang}`;
      const mmRes = await fetch(mmUrl);
      if (mmRes.ok) {
        const mmJson = await mmRes.json();
        const out = String(mmJson?.responseData?.translatedText || "").trim();
        if (
          out &&
          !out.toUpperCase().includes("MYMEMORY WARNING") &&
          out.toLowerCase() !== clean.toLowerCase()
        ) {
          return out;
        }
      }
    } catch {
      // ignore
    }
  }

  return text;
}

async function browserDirectTranslateBatch(
  texts: string[],
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): Promise<string[]> {
  if (texts.length === 0 || sourceLang === targetLang) return texts;
  if (texts.length === 1) {
    return [await browserDirectTranslateSingle(texts[0], sourceLang, targetLang)];
  }

  const out = [...texts];
  const SEP = "\n[[[LHE]]]\n";
  let cursor = 0;

  while (cursor < texts.length) {
    const indices: number[] = [];
    const slice: string[] = [];
    let chars = 0;

    while (
      cursor < texts.length &&
      (slice.length === 0 || chars + texts[cursor].length + SEP.length < 1800)
    ) {
      indices.push(cursor);
      slice.push(texts[cursor]);
      chars += texts[cursor].length + SEP.length;
      cursor++;
    }

    let batchOk = false;
    try {
      const joined = slice.join(SEP);
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
        joined
      )}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.[0])) {
          const full = json[0]
            .map((c: any) => (Array.isArray(c) ? c[0] : ""))
            .join("");
          const parts = full.split(/\s*\[\[\[LHE\]\]\]\s*/i);
          if (parts.length === slice.length) {
            parts.forEach((p, idx) => {
              const trimmed = p.trim();
              if (trimmed) out[indices[idx]] = trimmed;
            });
            batchOk = true;
          }
        }
      }
    } catch {
      batchOk = false;
    }

    if (!batchOk) {
      for (let i = 0; i < slice.length; i += 4) {
        const sub = slice.slice(i, i + 4);
        const solved = await Promise.all(
          sub.map((s) => browserDirectTranslateSingle(s, sourceLang, targetLang))
        );
        solved.forEach((val, offset) => {
          out[indices[i + offset]] = val;
        });
      }
    }
  }

  return out;
}

export function getCachedTranslation(
  rawText: string,
  targetLang: "en" | "es",
  sourceLang?: "en" | "es"
): string | null {
  loadStorageCache();
  const clean = (rawText || "").trim();
  if (!clean) return rawText;
  const effectiveSource = sourceLang || (targetLang === "en" ? "es" : "en");
  return MEM_CACHE.get(`${effectiveSource}->${targetLang}::${clean}`) || null;
}

export async function translateTextsHybrid(
  texts: string[],
  targetLang: "en" | "es",
  sourceLang?: "en" | "es"
): Promise<string[]> {
  if (texts.length === 0) return [];
  loadStorageCache();

  const effectiveSource: "en" | "es" =
    sourceLang || (targetLang === "en" ? "es" : "en");
  if (effectiveSource === targetLang) return texts;

  const results: Array<string | null> = new Array(texts.length).fill(null);
  const missingIndices: number[] = [];
  const missingTexts: string[] = [];

  texts.forEach((raw, idx) => {
    const clean = (raw || "").trim();
    if (!clean || PROTECTED_EXACT.has(clean.toLowerCase())) {
      results[idx] = raw;
      return;
    }
    const cacheKey = `${effectiveSource}->${targetLang}::${clean}`;
    const hit = MEM_CACHE.get(cacheKey);
    if (hit) {
      results[idx] = hit;
    } else {
      missingIndices.push(idx);
      missingTexts.push(clean);
    }
  });

  if (missingTexts.length === 0) {
    return results.map((r, i) => r ?? texts[i]);
  }

  const uniqueList: string[] = [];
  const uniqueIndexMap = new Map<string, number>();
  const itemToUniqueIdx: number[] = [];

  missingTexts.forEach((txt) => {
    let uIdx = uniqueIndexMap.get(txt);
    if (uIdx === undefined) {
      uIdx = uniqueList.length;
      uniqueIndexMap.set(txt, uIdx);
      uniqueList.push(txt);
    }
    itemToUniqueIdx.push(uIdx);
  });

  const uniqueSolved: string[] = [...uniqueList];
  let needsBrowserFallbackIndices: number[] = [];

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        texts: uniqueList,
        targetLang,
        sourceLang: effectiveSource,
      }),
    });
    const json = await res.json();
    if (res.ok && json?.ok && Array.isArray(json.translations)) {
      json.translations.forEach((tr: string, i: number) => {
        if (typeof tr === "string" && tr.trim()) {
          uniqueSolved[i] = tr.trim();
        }
      });
      if (Array.isArray(json.unchangedIndices)) {
        needsBrowserFallbackIndices = json.unchangedIndices;
      }
    } else {
      needsBrowserFallbackIndices = uniqueList.map((_, i) => i);
    }
  } catch {
    needsBrowserFallbackIndices = uniqueList.map((_, i) => i);
  }

  if (needsBrowserFallbackIndices.length > 0) {
    const fallbackInputs = needsBrowserFallbackIndices.map(
      (uIdx) => uniqueList[uIdx]
    );
    const browserOut = await browserDirectTranslateBatch(
      fallbackInputs,
      effectiveSource,
      targetLang
    );
    needsBrowserFallbackIndices.forEach((uIdx, idx) => {
      const candidate = (browserOut[idx] || "").trim();
      if (candidate) {
        uniqueSolved[uIdx] = candidate;
      }
    });
  }

  let cacheChanged = false;
  uniqueList.forEach((src, uIdx) => {
    const out = uniqueSolved[uIdx] || src;
    if (out.toLowerCase() !== src.toLowerCase()) {
      MEM_CACHE.set(`${effectiveSource}->${targetLang}::${src}`, out);
      cacheChanged = true;
    }
  });
  if (cacheChanged) {
    persistStorageCache();
  }

  missingIndices.forEach((origIdx, mIdx) => {
    const uIdx = itemToUniqueIdx[mIdx];
    results[origIdx] = uniqueSolved[uIdx] ?? texts[origIdx];
  });

  return results.map((r, i) => r ?? texts[i]);
}

export async function buildBilingualPairClient(
  rawText: string
): Promise<{ es: string; en: string }> {
  const clean = (rawText || "").trim();
  if (!clean) return { es: "", en: "" };
  const detected = detectTextLanguage(clean);
  if (detected === "en") {
    const [es] = await translateTextsHybrid([clean], "es", "en");
    return { es: (es || clean).trim(), en: clean };
  }
  const [en] = await translateTextsHybrid([clean], "en", "es");
  return { es: clean, en: (en || clean).trim() };
}
