import zlib from "zlib";
import mammoth from "mammoth";

const MEDICAL_KEYWORDS = [
  "hemoglobina",
  "plaquetas",
  "leucocitos",
  "neutrófilos",
  "neutrofilos",
  "creatinina",
  "glucosa",
  "bilirrubina",
  "transaminasas",
  "ca 15-3",
  "cea",
  "biopsia",
  "patología",
  "patologia",
  "mamografía",
  "mamografia",
  "ecografía",
  "ecografia",
  "resonancia",
  "tomografía",
  "tomografia",
  "pet",
  "quimioterapia",
  "radioterapia",
  "ciclo",
  "dosis",
  "diagnóstico",
  "diagnostico",
  "estadio",
  "receptor",
  "her2",
  "ki-67",
  "ki67",
  "tamoxifeno",
  "letrozol",
  "anastrozol",
  "paclitaxel",
  "docetaxel",
  "trastuzumab",
  "alergia",
  "control",
  "resultado",
  "normal",
  "estable",
  "hemoglobin",
  "platelets",
  "biopsy",
  "pathology",
  "chemotherapy",
  "radiation",
  "diagnosis",
  "impression",
  "findings",
  "conclusion",
];

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[^\x20-\x7E\xA0-\xFF\u0100-\u017F\n]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extrae texto legible de un PDF sin depender de APIs externas:
 * descomprime streams FlateDecode con zlib y lee operadores de texto PDF (Tj / TJ).
 */
function extractTextFromPdfBuffer(buffer: Buffer): string {
  const latin = buffer.toString("latin1");
  const chunks: string[] = [];

  const extractOperators = (src: string) => {
    // Bloques BT ... ET o operadores (...) Tj / [...] TJ
    const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tjRegex.exec(src)) !== null) {
      const unescaped = m[1]
        .replace(/\\n/g, " ")
        .replace(/\\r/g, " ")
        .replace(/\\t/g, " ")
        .replace(/\\\(/g, "(")
        .replace(/\\\)/g, ")")
        .replace(/\\\\/g, "\\");
      if (unescaped.trim()) chunks.push(unescaped.trim());
    }

    const tjArrRegex = /\[([^\]]+)\]\s*TJ/g;
    while ((m = tjArrRegex.exec(src)) !== null) {
      const inner = m[1];
      const strRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      let sm: RegExpExecArray | null;
      const lineParts: string[] = [];
      while ((sm = strRegex.exec(inner)) !== null) {
        lineParts.push(
          sm[1]
            .replace(/\\\(/g, "(")
            .replace(/\\\)/g, ")")
            .replace(/\\\\/g, "\\")
        );
      }
      const joined = lineParts.join("").trim();
      if (joined) chunks.push(joined);
    }
  };

  extractOperators(latin);

  // Descomprimir streams FlateDecode
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let sm: RegExpExecArray | null;
  let streamsChecked = 0;
  while ((sm = streamRegex.exec(latin)) !== null && streamsChecked < 80) {
    streamsChecked++;
    try {
      const rawStream = Buffer.from(sm[1], "latin1");
      const inflated = zlib.inflateSync(rawStream).toString("latin1");
      extractOperators(inflated);
    } catch {
      // No era FlateDecode o estaba comprimido con otro filtro
    }
  }

  return cleanExtractedText(chunks.join(" "));
}

/**
 * Analiza un archivo subido (DOCX, PDF o texto) y devuelve un resumen clínico corto
 * y palabras clave detectadas, 100% en local sin llamadas a APIs externas.
 */
export async function analyzeUploadedDocument(
  buffer: Buffer,
  filename: string
): Promise<{
  textoExtraido: string;
  resumenExtraido: string;
  hallazgosClave: string[];
}> {
  const lower = filename.toLowerCase();
  let rawText = "";

  try {
    if (lower.endsWith(".docx")) {
      const res = await mammoth.extractRawText({ buffer });
      rawText = cleanExtractedText(res.value || "");
    } else if (lower.endsWith(".pdf")) {
      rawText = extractTextFromPdfBuffer(buffer);
    } else if (lower.endsWith(".txt") || lower.endsWith(".csv")) {
      rawText = cleanExtractedText(buffer.toString("utf-8"));
    }
  } catch {
    rawText = "";
  }

  if (!rawText || rawText.length < 20) {
    return {
      textoExtraido: "",
      resumenExtraido: "",
      hallazgosClave: [],
    };
  }

  const lowerText = rawText.toLowerCase();
  const hallazgosClave = Array.from(
    new Set(MEDICAL_KEYWORDS.filter((kw) => lowerText.includes(kw)))
  ).slice(0, 8);

  // Seleccionar las oraciones más informativas (con cifras o términos médicos)
  const sentences = rawText
    .split(/(?<=[.!?;\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18 && s.length <= 260);

  const scored = sentences
    .map((s) => {
      const sl = s.toLowerCase();
      let score = 0;
      if (/\d/.test(s)) score += 2;
      for (const kw of MEDICAL_KEYWORDS) {
        if (sl.includes(kw)) score += 3;
      }
      return { s, score };
    })
    .sort((a, b) => b.score - a.score);

  const topSentences = scored
    .slice(0, 3)
    .map((x) => x.s)
    .join(" · ");

  const resumenExtraido = (topSentences || rawText.slice(0, 340)).slice(0, 380);

  return {
    textoExtraido: rawText.slice(0, 4000),
    resumenExtraido,
    hallazgosClave,
  };
}
