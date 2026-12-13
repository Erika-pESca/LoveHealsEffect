/**
 * Motor de traducción automática bidireccional 100% gratuito (Español ↔ Inglés).
 * - Soporta traducción individual (`traducirBilingue`, `traducirTexto`) y por lotes (`traducirLista`)
 *   en una sola petición para evitar bloqueos por ráfaga al guardar bloques completos del sitio web.
 * - Cascada 100% gratuita ($0). No usa GEMINI_API_KEY (reservada para Pono IA):
 *   1. Glosario exacto de términos frecuentes de Love Heals Effect (instantáneo).
 *   2. Google Translate GTX por lote con idioma explícito (es -> en / en -> es).
 *   3. MyMemory Public API gratuita (sin registro ni tarjeta) como respaldo automático.
 */


const EXACT_GLOSSARY_ES_TO_EN: Record<string, string> = {
  certificado: "Certified",
  certificada: "Certified",
  inicio: "Home",
  "quiénes somos": "About us",
  "quienes somos": "About us",
  equipo: "Care Team",
  "equipo humano": "Care Team",
  prácticas: "Practices",
  practicas: "Practices",
  bitácora: "Care Log",
  bitacora: "Care Log",
  entrar: "Sign in",
  "iniciar sesión": "Sign In",
  "iniciar sesion": "Sign In",
  registro: "Sign up",
  sanador: "Healer",
  sanadores: "Healers",
  cuidador: "Caregiver",
  cuidadores: "Caregivers",
  paciente: "Patient",
  pacientes: "Patients",
  familias: "Families",
  gratis: "Free",
  "100% gratis": "100% free",
  "para pacientes": "FOR PATIENTS",
  "para cuidadores": "FOR CAREGIVERS",
  vídeo: "VIDEO",
  video: "VIDEO",
  audio: "AUDIO",
  "empieza aquí": "Start here",
  "empieza aqui": "Start here",
};

const EXACT_GLOSSARY_EN_TO_ES: Record<string, string> = {
  certified: "Certificado",
  home: "Inicio",
  "about us": "Quiénes somos",
  "care team": "Equipo",
  practices: "Prácticas",
  "care log": "Bitácora",
  "medical log": "Bitácora",
  login: "Entrar",
  "sign in": "Iniciar Sesión",
  "sign up": "Registro",
  register: "Registro",
  healer: "Sanador",
  healers: "Sanadores",
  caregiver: "Cuidador",
  caregivers: "Cuidadores",
  patient: "Paciente",
  patients: "Pacientes",
  families: "Familias",
  free: "Gratis",
  "100% free": "100% gratis",
  "start here": "Empieza aquí",
};

function matchCaseStyle(source: string, translated: string): string {
  if (!source || !translated) return translated;
  if (source === source.toUpperCase() && /[A-ZÁÉÍÓÚÑ]/.test(source)) {
    return translated.toUpperCase();
  }
  return translated;
}

function lookupGlossary(
  clean: string,
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): string | null {
  if (sourceLang === targetLang) return clean;
  const key = clean.toLowerCase();
  const hit =
    sourceLang === "es"
      ? EXACT_GLOSSARY_ES_TO_EN[key]
      : EXACT_GLOSSARY_EN_TO_ES[key];
  return hit ? matchCaseStyle(clean, hit) : null;
}

async function translateViaGoogleGtx(
  text: string,
  sourceLang: "es" | "en" | "auto",
  targetLang: "es" | "en"
): Promise<string | null> {
  const clean = (text || "").trim();
  if (!clean) return "";
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(6500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (Array.isArray(json?.[0])) {
      const joined = json[0]
        .map((chunk: any) => (Array.isArray(chunk) ? chunk[0] : ""))
        .join("")
        .trim();
      return joined || null;
    }
    return null;
  } catch {
    return null;
  }
}

async function translateViaMyMemory(
  text: string,
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): Promise<string | null> {
  const clean = (text || "").trim();
  if (!clean) return null;
  if (clean.length > 480) {
    // MyMemory acepta ~500 caracteres por petición: se traduce frase por frase.
    const chunks: string[] = [];
    for (const sentence of clean.match(/[^.!?\n]+[.!?]*\s*|\n+/g) || [clean]) {
      const last = chunks.length - 1;
      if (last >= 0 && chunks[last].length + sentence.length <= 480) {
        chunks[last] += sentence;
      } else {
        chunks.push("");
        for (const word of sentence.match(/\S+\s*|\s+/g) || []) {
          if (chunks[chunks.length - 1].length + word.length > 480) chunks.push("");
          chunks[chunks.length - 1] += word;
        }
      }
    }
    const out: string[] = [];
    for (const chunk of chunks) {
      if (!chunk.trim()) {
        out.push(chunk);
        continue;
      }
      if (chunk.trim().length > 480) return null;
      const tr = await translateViaMyMemory(chunk, sourceLang, targetLang);
      if (!tr) return null;
      const lead = chunk.match(/^\s*/)?.[0] || "";
      const trail = chunk.match(/\s*$/)?.[0] || "";
      out.push(lead + tr + trail);
    }
    return out.join("").trim();
  }
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${sourceLang}|${targetLang}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const out = String(json?.responseData?.translatedText || "").trim();
    if (!out || out.toUpperCase().includes("MYMEMORY WARNING")) return null;
    return out;
  } catch {
    return null;
  }
}

export async function traducirTexto(
  text: string,
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): Promise<string> {
  const clean = (text || "").trim();
  if (!clean || sourceLang === targetLang) return clean;

  const glossaryHit = lookupGlossary(clean, sourceLang, targetLang);
  if (glossaryHit) return glossaryHit;

  const gtx = await translateViaGoogleGtx(clean, sourceLang, targetLang);
  if (gtx && gtx.toLowerCase() !== clean.toLowerCase()) {
    return matchCaseStyle(clean, gtx);
  }

  const mm = await translateViaMyMemory(clean, sourceLang, targetLang);
  if (mm) {
    return matchCaseStyle(clean, mm);
  }

  return gtx || clean;
}

/**
 * Traduce una lista completa de textos en el menor número posible de peticiones HTTP.
 */
export async function traducirLista(
  texts: string[],
  sourceLang: "es" | "en",
  targetLang: "es" | "en"
): Promise<string[]> {
  if (texts.length === 0 || sourceLang === targetLang) return texts;

  const results: Array<string | null> = texts.map((raw) => {
    const clean = (raw || "").trim();
    if (!clean) return "";
    return lookupGlossary(clean, sourceLang, targetLang);
  });

  const pendingIndices: number[] = [];
  const pendingTexts: string[] = [];
  results.forEach((val, idx) => {
    if (val === null) {
      pendingIndices.push(idx);
      pendingTexts.push((texts[idx] || "").trim());
    }
  });

  if (pendingTexts.length === 0) {
    return results as string[];
  }

  // 1. Agrupar en lotes de ~2800 caracteres para Google GTX con separador seguro
  const SEP = "\n[[[LHE]]]\n";
  let cursor = 0;
  while (cursor < pendingTexts.length) {
    const chunkIndices: number[] = [];
    const chunkStrings: string[] = [];
    let charCount = 0;

    while (
      cursor < pendingTexts.length &&
      (chunkStrings.length === 0 ||
        charCount + pendingTexts[cursor].length + SEP.length < 2800)
    ) {
      chunkIndices.push(pendingIndices[cursor]);
      chunkStrings.push(pendingTexts[cursor]);
      charCount += pendingTexts[cursor].length + SEP.length;
      cursor++;
    }

    const joined = chunkStrings.join(SEP);
    const batchTranslated = await translateViaGoogleGtx(
      joined,
      sourceLang,
      targetLang
    );
    const parts = batchTranslated
      ? batchTranslated.split(/\s*\[\[\[LHE\]\]\]\s*/i)
      : [];

    if (parts.length === chunkStrings.length) {
      for (let i = 0; i < chunkStrings.length; i++) {
        const candidate = (parts[i] || "").trim();
        if (
          candidate &&
          candidate.toLowerCase() !== chunkStrings[i].toLowerCase()
        ) {
          results[chunkIndices[i]] = matchCaseStyle(chunkStrings[i], candidate);
        } else {
          results[chunkIndices[i]] = await traducirTexto(
            chunkStrings[i],
            sourceLang,
            targetLang
          );
        }
      }
    } else {
      // Respaldo individual controlado de a 4 a la vez (sin saturar la red)
      for (let i = 0; i < chunkStrings.length; i += 4) {
        const slice = chunkStrings.slice(i, i + 4);
        const solved = await Promise.all(
          slice.map((s) => traducirTexto(s, sourceLang, targetLang))
        );
        solved.forEach((val, offset) => {
          results[chunkIndices[i + offset]] = val;
        });
      }
    }
  }

  return results.map((val, idx) => val ?? texts[idx]);
}

export function looksSpanish(text: string): boolean {
  return (
    /[áéíóúüñ¿¡]/i.test(text) ||
    /\b(el|la|los|las|un|una|unos|unas|de|del|al|para|con|sin|por|tu|tus|su|sus|mi|mis|nuestro|nuestra|nuestros|nuestras|como|sobre|entre|hasta|desde|este|esta|estos|estas|ese|esa|que|quien|quienes|cuando|donde|guía|sanación|sanador|sanadores|cuidado|cuidador|cuidadores|paciente|pacientes|respiración|música|meditación|libro|encuentro|taller|sesión|salud|apoyo|bienestar|acompañamiento|equipo|familia|familias|certificado|gratis|cuerpo|mente|corazón|práctica|prácticas)\b/i.test(
      text
    )
  );
}

export function looksEnglish(text: string): boolean {
  return /\b(the|and|for|with|without|your|our|from|into|about|between|this|that|these|those|who|when|where|guide|healing|healer|healers|care|caregiver|caregivers|patient|patients|breathing|breathwork|music|meditation|book|gathering|circle|workshop|session|health|support|wellness|team|family|families|certified|free|body|mind|heart|practice|practices)\b/i.test(
    text
  );
}

export async function traducirBilingue(
  text: string,
  preferredSource?: "es" | "en"
): Promise<{ es: string; en: string }> {
  const clean = (text || "").trim();
  if (!clean) return { es: "", en: "" };

  const source: "es" | "en" =
    preferredSource ||
    (looksSpanish(clean) ? "es" : looksEnglish(clean) ? "en" : "es");

  if (source === "es") {
    const [en] = await traducirLista([clean], "es", "en");
    return { es: clean, en: en || clean };
  }

  const [es] = await traducirLista([clean], "en", "es");
  return { es: es || clean, en: clean };
}
