import fs from "fs";
import path from "path";
import zlib from "zlib";

function readGeminiKeyFromEnv(): string {
  const fromEnv = (process.env.GEMINI_API_KEY || "").trim();
  if (fromEnv && !fromEnv.includes("tu-api-key")) return fromEnv;
  for (const file of [".env.local", ".env"]) {
    try {
      const full = path.join(process.cwd(), file);
      if (!fs.existsSync(full)) continue;
      const raw = fs.readFileSync(full, "utf8");
      const m = raw.match(/^GEMINI_API_KEY=(.+)$/m);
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
  "cáncer de mama",
  "cancer de mama",
  "adherencia",
  "suplementos",
  "hidratación",
  "hidratacion",
  "meditación",
  "meditacion",
  "ansiedad",
  "cansancio",
  "sofocos",
  "sueño",
  "alergia",
  "control",
  "resultado",
  "conclusión",
  "conclusion",
  "impresión",
  "impresion",
  "hallazgos",
  "recomendaciones",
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

const LAB_VALUE_PATTERNS: Array<{
  labelEn: string;
  labelEs: string;
  regex: RegExp;
}> = [
  {
    labelEn: "Hemoglobin",
    labelEs: "Hemoglobina",
    regex: /\b(?:hemoglobin|hemoglobina|hgb|hb)\b[\s:=.-]*(\d{1,2}(?:[.,]\d{1,2})?\s*(?:g\/dl|g\/l)?)/i,
  },
  {
    labelEn: "Leukocytes (WBC)",
    labelEs: "Leucocitos",
    regex: /\b(?:leukocytes|leucocitos|white\s*blood\s*cells|glóbulos blancos|wbc)\b[\s:=.-]*(\d{1,3}(?:[.,]\d{1,3})?\s*(?:\/mm3|x10\^3|k\/ul|mil)?)/i,
  },
  {
    labelEn: "Neutrophils",
    labelEs: "Neutrófilos",
    regex: /\b(?:neutrophils|neutrófilos|neutrofilos|anc)\b[\s:=.-]*(\d{1,3}(?:[.,]\d{1,2})?\s*(?:%|\/mm3|x10\^3)?)/i,
  },
  {
    labelEn: "Platelets",
    labelEs: "Plaquetas",
    regex: /\b(?:platelets|plaquetas|plt)\b[\s:=.-]*(\d{2,3}(?:[.,]\d{1,3})?\s*(?:\/mm3|x10\^3|mil)?)/i,
  },
  {
    labelEn: "Glucose",
    labelEs: "Glucosa",
    regex: /\b(?:glucose|glucosa|glicemia)\b[\s:=.-]*(\d{2,3}(?:[.,]\d{1,2})?\s*(?:mg\/dl)?)/i,
  },
  {
    labelEn: "Creatinine",
    labelEs: "Creatinina",
    regex: /\b(?:creatinine|creatinina)\b[\s:=.-]*(\d{1,2}(?:[.,]\d{1,2})?\s*(?:mg\/dl)?)/i,
  },
  {
    labelEn: "CA 15-3",
    labelEs: "CA 15-3",
    regex: /\b(?:ca\s*15-?3)\b[\s:=.-]*(\d{1,4}(?:[.,]\d{1,2})?\s*(?:u\/ml)?)/i,
  },
  {
    labelEn: "Ki-67",
    labelEs: "Ki-67",
    regex: /\b(?:ki-?67)\b[\s:=.-]*(\d{1,3}\s*%)/i,
  },
  {
    labelEn: "Adherence",
    labelEs: "Adherencia",
    regex: /\b(?:adherence|adherencia(?:\s+a\s+la\s+\w+)?)[\s:=.-]*(\d{1,2}\s*(?:of|de)\s*\d{1,2}\s*(?:days|d[ií]as)|\d{1,3}\s*%)/i,
  },
  {
    labelEn: "Hydration",
    labelEs: "Hidratación",
    regex: /\b(?:hydration|hidrataci[oó]n(?:\s+sobre|\s+promedio)?)[\s:=.-]*(\d+(?:[.,]\d+)?\s*(?:l\/day|l\/d[ií]a|liters|litros|glasses|vasos))/i,
  },
];

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\x7f/g, "• ")
    .replace(/[^\x20-\x7E\xA0-\xFF\u0100-\u017F•\n]/g, " ")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeAscii85(input: string): Buffer {
  let str = input.replace(/\s+/g, "");
  if (str.startsWith("<~")) str = str.slice(2);
  const endIdx = str.indexOf("~>");
  if (endIdx !== -1) str = str.slice(0, endIdx);
  const out: number[] = [];
  let i = 0;
  while (i < str.length) {
    if (str[i] === "z") {
      out.push(0, 0, 0, 0);
      i++;
      continue;
    }
    const chunk: number[] = [];
    while (chunk.length < 5 && i < str.length) {
      const code = str.charCodeAt(i++);
      if (code >= 33 && code <= 117) chunk.push(code - 33);
    }
    if (chunk.length === 0) break;
    const pad = 5 - chunk.length;
    while (chunk.length < 5) chunk.push(84);
    let val = 0;
    for (let j = 0; j < 5; j++) val = val * 85 + chunk[j];
    const bytes = [
      (val >>> 24) & 0xff,
      (val >>> 16) & 0xff,
      (val >>> 8) & 0xff,
      val & 0xff,
    ];
    for (let j = 0; j < 4 - pad; j++) out.push(bytes[j]);
  }
  return Buffer.from(out);
}

function decodeAsciiHex(input: string): Buffer {
  const gtIdx = input.indexOf(">");
  const clean = (gtIdx !== -1 ? input.slice(0, gtIdx) : input).replace(/[^0-9A-Fa-f]/g, "");
  if (!clean) return Buffer.alloc(0);
  return Buffer.from(clean.length % 2 === 0 ? clean : `${clean}0`, "hex");
}

function parseToUnicodeCMap(src: string, cmap: Map<string, string>) {
  const hexToUnicode = (hexStr: string): string => {
    const clean = hexStr.replace(/\s+/g, "");
    if (!clean) return "";
    const bytes = Buffer.from(clean.length % 2 === 0 ? clean : `0${clean}`, "hex");
    let out = "";
    for (let i = 0; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out || bytes.toString("latin1");
  };

  const bfCharRegex = /beginbfchar([\s\S]*?)endbfchar/g;
  let m: RegExpExecArray | null;
  while ((m = bfCharRegex.exec(src)) !== null) {
    const pairRegex = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let pm: RegExpExecArray | null;
    while ((pm = pairRegex.exec(m[1])) !== null) {
      cmap.set(pm[1].toUpperCase(), hexToUnicode(pm[2]));
    }
  }

  const bfRangeRegex = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = bfRangeRegex.exec(src)) !== null) {
    const rangeLineRegex = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let rm: RegExpExecArray | null;
    while ((rm = rangeLineRegex.exec(m[1])) !== null) {
      const start = parseInt(rm[1], 16);
      const end = parseInt(rm[2], 16);
      const dstStart = parseInt(rm[3], 16);
      const keyLen = rm[1].length;
      if (!Number.isNaN(start) && !Number.isNaN(end) && end - start <= 512) {
        for (let c = start; c <= end; c++) {
          const keyHex = c.toString(16).toUpperCase().padStart(keyLen, "0");
          const uniCode = dstStart + (c - start);
          cmap.set(keyHex, String.fromCodePoint(uniCode));
        }
      }
    }
  }
}

function decodeHexPdfString(hex: string, cmap?: Map<string, string>): string {
  const clean = hex.replace(/\s+/g, "").toUpperCase();
  if (clean.length < 2) return "";

  if (cmap && cmap.size > 0) {
    // Probar mapeo de 4 dígitos hex (CID 2 bytes) o 2 dígitos hex (1 byte)
    const sampleKey = cmap.keys().next().value || "";
    const step = sampleKey.length === 4 && clean.length % 4 === 0 ? 4 : 2;
    let mapped = "";
    let hits = 0;
    for (let i = 0; i + step <= clean.length; i += step) {
      const token = clean.slice(i, i + step);
      const found = cmap.get(token);
      if (found !== undefined) {
        mapped += found;
        hits++;
      } else if (step === 2) {
        mapped += String.fromCharCode(parseInt(token, 16));
      }
    }
    if (hits > 0) return mapped;
  }

  const bytes = Buffer.from(
    clean.length % 2 === 0 ? clean : `${clean}0`,
    "hex"
  );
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
    .replace(/\\\r?\n/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => {
      const code = parseInt(oct, 8);
      return code === 0x7f ? "•" : String.fromCharCode(code);
    });
}

function inflatePdfBuffer(data: Buffer): string | null {
  try {
    return zlib.inflateSync(data).toString("latin1");
  } catch {
    try {
      return zlib.inflateRawSync(data).toString("latin1");
    } catch {
      return null;
    }
  }
}

/**
 * Extrae texto legible de un PDF 100% en Node.js sin APIs externas:
 * soporta ASCII85Decode, ASCIIHexDecode, FlateDecode, CMap ToUnicode y operadores Tj / TJ / '.
 */
function extractTextFromPdfBuffer(buffer: Buffer): string {
  const latin = buffer.toString("latin1");
  const decodedStreams: string[] = [];
  const cmap = new Map<string, string>();

  const objStreamRegex = /(<<[\s\S]*?>>)?\s*stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)?endstream/g;
  let sm: RegExpExecArray | null;
  let streamsChecked = 0;

  while ((sm = objStreamRegex.exec(latin)) !== null && streamsChecked < 200) {
    streamsChecked++;
    const dict = sm[1] || "";
    const rawBody = sm[2];
    if (/\/Subtype\s*\/Image/i.test(dict)) continue;

    let candidateBuf: Buffer = Buffer.from(rawBody, "latin1");
    if (/ASCII85Decode|\/A85\b/i.test(dict)) {
      candidateBuf = decodeAscii85(rawBody);
    } else if (/ASCIIHexDecode|\/AHx\b/i.test(dict)) {
      candidateBuf = decodeAsciiHex(rawBody);
    }

    let textStream: string | null = null;
    if (/FlateDecode|\/Fl\b/i.test(dict)) {
      textStream = inflatePdfBuffer(candidateBuf);
    } else {
      const triedInflate = inflatePdfBuffer(candidateBuf);
      textStream = triedInflate ?? candidateBuf.toString("latin1");
    }

    if (textStream) {
      if (textStream.includes("beginbfchar") || textStream.includes("beginbfrange")) {
        parseToUnicodeCMap(textStream, cmap);
      } else {
        decodedStreams.push(textStream);
      }
    }
  }

  const chunks: string[] = [];

  const extractOperatorsFromBlock = (block: string) => {
    const tokenRegex =
      /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|')|<([0-9A-Fa-f\s]+)>\s*Tj|\[([^\]]+)\]\s*TJ/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRegex.exec(block)) !== null) {
      if (m[1] !== undefined) {
        const text = unescapePdfLiteral(m[1]).trim();
        if (text) chunks.push(text);
      } else if (m[2] !== undefined) {
        const text = decodeHexPdfString(m[2], cmap).trim();
        if (text) chunks.push(text);
      } else if (m[3] !== undefined) {
        const inner = m[3];
        const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>/g;
        let pm: RegExpExecArray | null;
        const parts: string[] = [];
        while ((pm = partRegex.exec(inner)) !== null) {
          if (pm[1] !== undefined) parts.push(unescapePdfLiteral(pm[1]));
          else if (pm[2] !== undefined) parts.push(decodeHexPdfString(pm[2], cmap));
        }
        const joined = parts.join("").trim();
        if (joined) chunks.push(joined);
      }
    }
  };

  const processContentSource = (src: string) => {
    const btRegex = /\bBT\b([\s\S]*?)\bET\b/g;
    let bm: RegExpExecArray | null;
    let foundBt = false;
    while ((bm = btRegex.exec(src)) !== null) {
      foundBt = true;
      extractOperatorsFromBlock(bm[1]);
    }
    if (!foundBt) {
      extractOperatorsFromBlock(src);
    }
  };

  for (const ds of decodedStreams) {
    processContentSource(ds);
  }

  if (chunks.length === 0) {
    processContentSource(latin);
  }

  // Filtrar líneas internas de prueba genérica si son disclaimers puros de plantilla
  return cleanExtractedText(chunks.join(" "));
}

async function extractWithPonoVision(
  buffer: Buffer,
  filename: string,
  mimeType?: string,
  lang: "en" | "es" = "en"
): Promise<{
  resumenExtraido: string;
  hallazgosClave: string[];
  categoriaOrigen: "medico" | "sanador";
} | null> {
  const apiKey = readGeminiKeyFromEnv();
  if (!apiKey || apiKey.length < 12) return null;
  if (buffer.length > 8 * 1024 * 1024) return null;

  const lower = filename.toLowerCase();
  const effectiveMime =
    mimeType ||
    (lower.endsWith(".pdf")
      ? "application/pdf"
      : lower.endsWith(".png")
        ? "image/png"
        : lower.endsWith(".webp")
          ? "image/webp"
          : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
            ? "image/jpeg"
            : "");

  if (
    !effectiveMime.startsWith("image/") &&
    effectiveMime !== "application/pdf"
  ) {
    return null;
  }

  const isEs = lang === "es";
  const prompt = isEs
    ? `Eres PONO, el asistente inteligente de Love Heals Effect.
Lee este archivo subido por la paciente o su cuidador (foto de receta médica, resultado de laboratorio, orden oncológica, biopsia, PDF escaneado o guía de sanador).
NUNCA inventes valores ilegibles ni emitas diagnósticos propios; extrae únicamente lo escrito con exactitud (incluyendo fechas, nombres de médicos, medicamentos con dosis y cifras exactas).
Responde en Español ESTRICTAMENTE en JSON válido:
{
  "categoriaOrigen": "medico" o "sanador",
  "resumenExtraido": "Script compacto y exacto en español (máximo 300 caracteres) con fecha del estudio si aparece, tipo de documento, valores/fármacos clave y conclusión literal.",
  "hallazgosClave": ["máximo 6 etiquetas cortas en español como valores de laboratorio, fármacos o hallazgos"]
}`
    : `You are PONO, the smart clinical-holistic assistant for Love Heals Effect.
Read this uploaded file from a patient or caregiver (photo of prescription, lab results, oncology order, biopsy, scanned PDF, or healer guide), regardless of whether the original file is in English or Spanish.
NEVER invent unreadable values or issue medical diagnoses; extract only what is explicitly written (including dates, doctor names, medications with dosages, and exact lab numbers).
Respond in US English STRICTLY as valid JSON:
{
  "categoriaOrigen": "medico" or "sanador",
  "resumenExtraido": "Compact, accurate summary in English (max 300 chars) with study date if shown, document type, key values/medications, and literal conclusion.",
  "hallazgosClave": ["up to 6 short tags in English such as lab values, medications, or key findings"]
}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: effectiveMime,
                    data: buffer.toString("base64"),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.15,
          },
        }),
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;

    const json = await res.json();
    const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
    const textPart =
      parts.filter((p) => !p?.thought && typeof p?.text === "string").pop() ||
      parts[0];
    const raw = String(textPart?.text || "").trim();
    if (!raw) return null;

    const parsed = JSON.parse(
      raw.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim()
    );
    const resumen = String(parsed?.resumenExtraido || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 320);
    if (!resumen) return null;

    return {
      resumenExtraido: resumen,
      hallazgosClave: Array.isArray(parsed?.hallazgosClave)
        ? parsed.hallazgosClave
            .slice(0, 6)
            .map((x: any) => String(x).trim().slice(0, 40))
            .filter(Boolean)
        : [],
      categoriaOrigen: parsed?.categoriaOrigen === "sanador" ? "sanador" : "medico",
    };
  } catch {
    return null;
  }
}

/**
 * Motor híbrido de lectura de archivos (Script local + Visión PONO para fotos y PDFs escaneados):
 * 1) Extrae al instante DOCX/PDF con texto embebido sin gastar cuota.
 * 2) Si es imagen (.jpg/.png/.webp) o PDF escaneado sin texto, usa PONO Vision una sola vez al subirlo
 *    y guarda únicamente el script compacto (<= 240 chars) clasificado por origen ("medico" | "sanador").
 */
export async function analyzeUploadedDocument(
  buffer: Buffer,
  filename: string,
  mimeType?: string,
  lang: "en" | "es" = "en"
): Promise<{
  textoExtraido: string;
  resumenExtraido: string;
  hallazgosClave: string[];
  categoriaOrigen: "medico" | "sanador";
}> {
  const isEs = lang === "es";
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

  // Si es una imagen o un PDF escaneado sin capa de texto -> usar visión multimodal de PONO una sola vez
  if (!rawText || rawText.length < 20) {
    const visionResult = await extractWithPonoVision(
      buffer,
      filename,
      mimeType,
      lang
    );
    if (visionResult) {
      return {
        textoExtraido: visionResult.resumenExtraido,
        resumenExtraido: visionResult.resumenExtraido,
        hallazgosClave: visionResult.hallazgosClave,
        categoriaOrigen: visionResult.categoriaOrigen,
      };
    }
    return {
      textoExtraido: "",
      resumenExtraido: "",
      hallazgosClave: [],
      categoriaOrigen: "medico",
    };
  }

  const lowerText = rawText.toLowerCase();
  const isHolisticDoc =
    /(sanador|sanadora|healer|meditaci|meditation|coaching|respiraci|breathwork|cuencos|sound\s*bowl|c[ií]rculo de sanaci|healing\s*circle)/i.test(
      rawText
    ) &&
    !/(hemoglobina|hemoglobin|leucocitos|leukocytes|plaquetas|platelets|biopsia|biopsy|patolog|pathology|receta|prescription|f[oó]rmula m[eé]dica)/i.test(
      rawText
    );
  const categoriaOrigen: "medico" | "sanador" = isHolisticDoc ? "sanador" : "medico";

  // 1. Extraer valores estructurados de laboratorio si existen
  const structuredValues: string[] = [];
  for (const item of LAB_VALUE_PATTERNS) {
    const match = rawText.match(item.regex);
    if (match && match[1]) {
      const label = isEs ? item.labelEs : item.labelEn;
      structuredValues.push(`${label}: ${match[1].trim()}`);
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
    .filter(
      (s) =>
        s.length >= 16 &&
        s.length <= 280 &&
        !/DOCUMENTO DE PRUEBA|No sustituye criterio/i.test(s)
    );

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
    structuredValues.length > 0 ? `[${structuredValues.slice(0, 4).join(" | ")}] ` : "";
  const bodySummary = topSentences || rawText.slice(0, 220);
  const resumenExtraido = `${prefixValues}${bodySummary}`.trim().slice(0, 320);

  return {
    textoExtraido: rawText.slice(0, 1200),
    resumenExtraido,
    hallazgosClave,
    categoriaOrigen,
  };
}

/**
 * Extrae el texto completo legible de un documento (PDF, DOCX, TXT o imagen/escaneo con PONO Vision)
 * para mostrar una vista traducida limpia cuando el usuario consulta el documento en otro idioma.
 */
export async function extractDocumentFullText(
  buffer: Buffer,
  filename: string,
  mimeType?: string,
  lang: "en" | "es" = "en"
): Promise<string> {
  const lower = (filename || "").toLowerCase();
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

  if (rawText && rawText.length >= 20) {
    return rawText.slice(0, 14000);
  }

  const vision = await extractWithPonoVision(buffer, filename, mimeType, lang);
  return vision?.resumenExtraido || "";
}
