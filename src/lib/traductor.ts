/**
 * Traductor automático bidireccional (Inglés ↔ Español).
 * Permite que los sanadores (en Hawái o habla hispana) escriban una sola vez
 * en su propio idioma y la plataforma guarde automáticamente ambas versiones (ES y EN).
 */

async function translateTo(text: string, targetLang: "es" | "en"): Promise<string> {
  const clean = (text || "").trim();
  if (!clean) return "";
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(
      clean
    )}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(1800),
    });
    if (!res.ok) return clean;
    const json = await res.json();
    if (Array.isArray(json?.[0])) {
      const joined = json[0]
        .map((chunk: any) => (Array.isArray(chunk) ? chunk[0] : ""))
        .join("")
        .trim();
      return joined || clean;
    }
    return clean;
  } catch {
    return clean;
  }
}

function looksSpanish(text: string): boolean {
  return (
    /[áéíóúüñ¿¡]/i.test(text) ||
    /\b(el|la|los|las|de|del|para|con|sin|por|tu|tus|mi|mis|como|cómo|para|sobre|entre|guía|sanación|cuidado|cuidador|paciente|respiración|música|meditación|libro|encuentro)\b/i.test(
      text
    )
  );
}

export async function traducirBilingue(text: string): Promise<{ es: string; en: string }> {
  const clean = (text || "").trim();
  if (!clean) return { es: "", en: "" };
  if (looksSpanish(clean)) {
    const en = await translateTo(clean, "en");
    return { es: clean, en: en || clean };
  }
  const [es, en] = await Promise.all([
    translateTo(clean, "es"),
    translateTo(clean, "en"),
  ]);
  return {
    es: es || clean,
    en: en || clean,
  };
}
