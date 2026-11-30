import zlib from "zlib";

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function readDocxDocumentXml(buffer: Buffer): string {
  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return "";

  const cdSize = buffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = buffer.readUInt32LE(eocdOffset + 16);
  const cdEnd = Math.min(buffer.length, cdOffset + cdSize);

  let pos = cdOffset;
  while (pos + 46 <= cdEnd) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(pos + 10);
    const compSize = buffer.readUInt32LE(pos + 20);
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localHeaderOffset = buffer.readUInt32LE(pos + 42);
    const entryName = buffer.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");

    if (entryName === "word/document.xml") {
      if (
        localHeaderOffset + 30 > buffer.length ||
        buffer.readUInt32LE(localHeaderOffset) !== 0x04034b50
      ) {
        return "";
      }
      const lfNameLen = buffer.readUInt16LE(localHeaderOffset + 26);
      const lfExtraLen = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lfNameLen + lfExtraLen;
      const compressed = buffer.subarray(dataStart, dataStart + compSize);
      const rawBuf = method === 8 ? zlib.inflateRawSync(compressed) : compressed;
      return rawBuf.toString("utf8");
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return "";
}

export function extractDocxText(buffer: Buffer): string {
  try {
    const xml = readDocxDocumentXml(buffer);
    if (!xml) return "";
    const paragraphs: string[] = [];
    const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
    let pMatch: RegExpExecArray | null;
    while ((pMatch = pRegex.exec(xml)) !== null) {
      const pBody = pMatch[1]
        .replace(/<w:tab\b[^>]*\/>/g, " ")
        .replace(/<w:br\b[^>]*\/>/g, "\n");
      const runs: string[] = [];
      const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(pBody)) !== null) {
        runs.push(decodeXmlEntities(tMatch[1]));
      }
      const line = runs.join("").trim();
      if (line) paragraphs.push(line);
    }
    return paragraphs.join("\n");
  } catch {
    return "";
  }
}

export function convertDocxBufferToHtml(buffer: Buffer): string {
  const text = extractDocxText(buffer);
  if (!text) return "<p>(Documento sin texto legible)</p>";
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtmlBasic(line)}</p>`)
    .join("\n");
}

const MEDICAL_KEYWORDS = [
  "hemoglobina",
  "hematocrito",
  "plaquetas",
  "leucocitos",
  "neutrófilos",
  "neutrofilos",
  "linfocitos",
  "creatinina",
  "urea",
  "glucosa",
  "bilirrubina",
  "transaminasas",
  "ast",
  "alt",
  "fosfatasa",
  "ca 15-3",
  "ca15-3",
  "cea",
  "biopsia",
  "patología",
  "patologia",
  "histopatología",
  "mamografía",
  "mamografia",
  "ecografía",
  "ecografia",
  "ultrasonido",
  "resonancia",
  "tomografía",
  "tomografia",
  "pet",
  "quimioterapia",
  "radioterapia",
  "inmunoterapia",
  "hormonoterapia",
  "cirugía",
  "cirugia",
  "mastectomía",
  "mastectomia",
  "ciclo",
  "dosis",
  "diagnóstico",
  "diagnostico",
  "epicrisis",
  "estadio",
  "receptor",
  "estrógeno",
  "progesterona",
  "her2",
  "ki-67",
  "ki67",
  "birads",
  "bi-rads",
  "tamoxifeno",
  "letrozol",
  "anastrozol",
  "exemestano",
  "paclitaxel",
  "docetaxel",
  "doxorrubicina",
  "ciclofosfamida",
  "trastuzumab",
  "ondansetrón",
  "ondansetron",
  "alergia",
  "control",
  "resultado",
  "conclusión",
  "conclusion",
  "impresión",
  "impresion",
  "hallazgos",
  "normal",
  "estable",
  "hemoglobin",
  "platelets",
  "leukocytes",
  "neutrophils",
  "biopsy",
  "pathology",
  "chemotherapy",
  "radiation",
  "diagnosis",
  "impression",
  "findings",
];

const LAB_VALUE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: "Hemoglobina",
    regex: /\b(?:hemoglobina|hgb|hb)\b[\s:=.-]*(\d{1,2}(?:[.,]\d{1,2})?\s*(?:g\/dl|g\/l)?)/i,
  },
  {
    label: "Leucocitos",
    regex: /\b(?:leucocitos|glóbulos blancos|wbc)\b[\s:=.-]*(\d{1,3}(?:[.,]\d{1,3})?\s*(?:\/mm3|x10\^3|k\/ul|mil)?)/i,
  },
  {
    label: "Neutrófilos",
    regex: /\b(?:neutrófilos|neutrofilos|anc)\b[\s:=.-]*(\d{1,3}(?:[.,]\d{1,2})?\s*(?:%|\/mm3|x10\^3)?)/i,
  },
  {
    label: "Plaquetas",
    regex: /\b(?:plaquetas|plt)\b[\s:=.-]*(\d{2,3}(?:[.,]\d{1,3})?\s*(?:\/mm3|x10\^3|mil)?)/i,
  },
  {
    label: "Glucosa",
    regex: /\b(?:glucosa|glicemia)\b[\s:=.-]*(\d{2,3}(?:[.,]\d{1,2})?\s*(?:mg\/dl)?)/i,
  },
  {
    label: "Creatinina",
    regex: /\b(?:creatinina)\b[\s:=.-]*(\d{1,2}(?:[.,]\d{1,2})?\s*(?:mg\/dl)?)/i,
  },
  {
    label: "CA 15-3",
    regex: /\b(?:ca\s*15-?3)\b[\s:=.-]*(\d{1,4}(?:[.,]\d{1,2})?\s*(?:u\/ml)?)/i,
  },
  {
    label: "Ki-67",
    regex: /\b(?:ki-?67)\b[\s:=.-]*(\d{1,3}\s*%)/i,
  },
];

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF\u0100-\u017F\n]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeHexPdfString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  const bytes = Buffer.from(
    clean.length % 2 === 0 ? clean : `${clean}0`,
    "hex"
  );
  // UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.toString("latin1");
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) =>
      String.fromCharCode(parseInt(oct, 8))
    );
}

/**
 * Extrae texto legible de un PDF 100% en Node.js sin APIs externas:
 * descomprime streams FlateDecode con zlib y lee operadores PDF literales y hexadecimales (Tj / TJ).
 */
function extractTextFromPdfBuffer(buffer: Buffer): string {
  const latin = buffer.toString("latin1");
  const chunks: string[] = [];

  const extractOperators = (src: string) => {
    const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tjRegex.exec(src)) !== null) {
      const text = unescapePdfLiteral(m[1]).trim();
      if (text) chunks.push(text);
    }

    const hexTjRegex = /<([0-9A-Fa-f\s]+)>\s*Tj/g;
    while ((m = hexTjRegex.exec(src)) !== null) {
      const text = decodeHexPdfString(m[1]).trim();
      if (text) chunks.push(text);
    }

    const tjArrRegex = /\[([^\]]+)\]\s*TJ/g;
    while ((m = tjArrRegex.exec(src)) !== null) {
      const inner = m[1];
      const tokenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>/g;
      let tm: RegExpExecArray | null;
      const lineParts: string[] = [];
      while ((tm = tokenRegex.exec(inner)) !== null) {
        if (tm[1] !== undefined) {
          lineParts.push(unescapePdfLiteral(tm[1]));
        } else if (tm[2] !== undefined) {
          lineParts.push(decodeHexPdfString(tm[2]));
        }
      }
      const joined = lineParts.join("").trim();
      if (joined) chunks.push(joined);
    }
  };

  extractOperators(latin);

  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let sm: RegExpExecArray | null;
  let streamsChecked = 0;
  while ((sm = streamRegex.exec(latin)) !== null && streamsChecked < 120) {
    streamsChecked++;
    const rawStream = Buffer.from(sm[1], "latin1");
    try {
      const inflated = zlib.inflateSync(rawStream).toString("latin1");
      extractOperators(inflated);
    } catch {
      try {
        const rawInflated = zlib.inflateRawSync(rawStream).toString("latin1");
        extractOperators(rawInflated);
      } catch {
        // Stream de imagen u otro filtro binario
      }
    }
  }

  return cleanExtractedText(chunks.join(" "));
}

/**
 * Script local de lectura clínica (0 APIs externas):
 * Analiza DOCX, PDF o texto y extrae valores clave de laboratorio, hallazgos y síntesis concisa.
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
      rawText = cleanExtractedText(extractDocxText(buffer));
    } else if (lower.endsWith(".pdf")) {
      rawText = extractTextFromPdfBuffer(buffer);
    } else if (lower.endsWith(".txt") || lower.endsWith(".csv")) {
      rawText = cleanExtractedText(buffer.toString("utf-8"));
    }
  } catch {
    rawText = "";
  }

  if (!rawText || rawText.length < 15) {
    return {
      textoExtraido: "",
      resumenExtraido: "",
      hallazgosClave: [],
    };
  }

  const lowerText = rawText.toLowerCase();

  // 1. Extraer valores estructurados de laboratorio si existen
  const structuredValues: string[] = [];
  for (const item of LAB_VALUE_PATTERNS) {
    const match = rawText.match(item.regex);
    if (match && match[1]) {
      structuredValues.push(`${item.label}: ${match[1].trim()}`);
    }
  }

  // 2. Palabras médicas detectadas
  const matchedKeywords = Array.from(
    new Set(MEDICAL_KEYWORDS.filter((kw) => lowerText.includes(kw)))
  ).slice(0, 8);

  const hallazgosClave = Array.from(
    new Set([...structuredValues, ...matchedKeywords])
  ).slice(0, 8);

  // 3. Oraciones de mayor relevancia clínica (conclusión, diagnóstico, cifras)
  const sentences = rawText
    .split(/(?<=[.!?;\n])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && s.length <= 280);

  const scored = sentences
    .map((s) => {
      const sl = s.toLowerCase();
      let score = 0;
      if (
        /(conclusi|impresi|diagnóstic|diagnostic|resultado|indicaci|plan|recomend)/i.test(
          s
        )
      ) {
        score += 5;
      }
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

  const prefixValues =
    structuredValues.length > 0 ? `[${structuredValues.join(" | ")}] ` : "";
  const bodySummary = topSentences || rawText.slice(0, 320);
  const resumenExtraido = `${prefixValues}${bodySummary}`.trim().slice(0, 420);

  return {
    textoExtraido: rawText.slice(0, 4000),
    resumenExtraido,
    hallazgosClave,
  };
}
