import zlib from "zlib";
import { extractDocxText } from "@/lib/lector-documentos";

export type RichTableCell = {
  text: string;
  colSpan?: number;
  shaded?: boolean;
  bold?: boolean;
  bgHex?: string;
  textHex?: string;
  align?: "left" | "center" | "right";
};

export type RichDocumentBlock =
  | {
      type: "styled_heading";
      text: string;
      level: "notice" | "title" | "subtitle" | "doc_title";
      align: "left" | "center" | "right";
      colorHex?: string;
    }
  | {
      type: "section_bar";
      title: string;
      bgHex?: string;
      textHex?: string;
    }
  | {
      type: "rich_table";
      colWidths: number[];
      rows: RichTableCell[][];
    }
  | {
      type: "paragraph";
      text: string;
      bold?: boolean;
    }
  | {
      type: "bullets";
      items: string[];
    }
  | {
      type: "footer";
      leftText: string;
      rightText?: string;
    };

export interface RichDocumentPage {
  pageNumber: number;
  blocks: RichDocumentBlock[];
}

/* ========================================================================== */
/*  UTILIDADES DE MATRICES, COLORES Y DECODIFICACIÓN PDF                      */
/* ========================================================================== */

type Mat2D = [number, number, number, number, number, number];

function mulMat(m1: Mat2D, m2: Mat2D): Mat2D {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMat(m: Mat2D, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

type Rgb = [number, number, number]; // 0..1

function rgbLuminance(rgb: Rgb): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

function rgbToHex([r, g, b]: Rgb): string {
  const clamp = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`.toUpperCase();
}

const CP1252_EXTRA: Record<number, string> = {
  0x80: "€",
  0x82: "‚",
  0x83: "ƒ",
  0x84: "„",
  0x85: "…",
  0x86: "†",
  0x87: "‡",
  0x88: "ˆ",
  0x89: "‰",
  0x8a: "Š",
  0x8b: "‹",
  0x8c: "Œ",
  0x8e: "Ž",
  0x91: "‘",
  0x92: "’",
  0x93: "“",
  0x94: "”",
  0x95: "•",
  0x96: "–",
  0x97: "—",
  0x98: "˜",
  0x99: "™",
  0x9a: "š",
  0x9b: "›",
  0x9c: "œ",
  0x9e: "ž",
  0x9f: "Ÿ",
};

function decodePdfBytes(bytes: number[]): string {
  // Detectar UTF-16BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  // Intentar UTF-8 si hay secuencias multibyte válidas (ej. 0xC3 0xAD -> í)
  const buf = Buffer.from(bytes);
  const utf8 = buf.toString("utf8");
  if (!utf8.includes("\uFFFD") && bytes.some((b) => b >= 0xc2 && b <= 0xf4)) {
    return utf8;
  }
  let out = "";
  for (const b of bytes) {
    if (CP1252_EXTRA[b]) out += CP1252_EXTRA[b];
    else out += String.fromCharCode(b);
  }
  return out;
}

function unescapePdfLiteralToBytes(raw: string): number[] {
  const bytes: number[] = [];
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch !== "\\") {
      bytes.push(raw.charCodeAt(i) & 0xff);
      i++;
      continue;
    }
    i++;
    if (i >= raw.length) break;
    const esc = raw[i];
    if (esc >= "0" && esc <= "7") {
      let oct = esc;
      i++;
      for (let k = 0; k < 2 && i < raw.length && raw[i] >= "0" && raw[i] <= "7"; k++) {
        oct += raw[i++];
      }
      bytes.push(parseInt(oct, 8) & 0xff);
      continue;
    }
    if (esc === "\r") {
      i++;
      if (raw[i] === "\n") i++;
      continue;
    }
    if (esc === "\n") {
      i++;
      continue;
    }
    const map: Record<string, number> = {
      n: 10,
      r: 13,
      t: 9,
      b: 8,
      f: 12,
      "(": 40,
      ")": 41,
      "\\": 92,
    };
    bytes.push(map[esc] ?? (esc.charCodeAt(0) & 0xff));
    i++;
  }
  return bytes;
}

function decodeLiteralWithCmap(
  raw: string,
  cmap?: Map<string, string>
): string {
  const bytes = unescapePdfLiteralToBytes(raw);
  if (cmap && cmap.size > 0) {
    const sampleKey = cmap.keys().next().value || "";
    const step = sampleKey.length === 4 && bytes.length % 2 === 0 ? 2 : 1;
    let mapped = "";
    let hits = 0;
    for (let i = 0; i + step <= bytes.length; i += step) {
      const hex =
        step === 2
          ? ((bytes[i] << 8) | bytes[i + 1])
              .toString(16)
              .toUpperCase()
              .padStart(4, "0")
          : bytes[i].toString(16).toUpperCase().padStart(2, "0");
      const hit = cmap.get(hex);
      if (hit !== undefined) {
        mapped += hit;
        hits++;
      } else if (step === 1) {
        mapped += CP1252_EXTRA[bytes[i]] ?? String.fromCharCode(bytes[i]);
      }
    }
    if (hits > 0) return mapped;
  }
  return decodePdfBytes(bytes);
}

function decodeHexWithCmap(hexRaw: string, cmap?: Map<string, string>): string {
  const clean = hexRaw.replace(/\s+/g, "").toUpperCase();
  if (!clean) return "";
  const padded = clean.length % 2 === 0 ? clean : `${clean}0`;
  if (cmap && cmap.size > 0) {
    const sampleKey = cmap.keys().next().value || "";
    const step = sampleKey.length === 4 && padded.length % 4 === 0 ? 4 : 2;
    let mapped = "";
    let hits = 0;
    for (let i = 0; i + step <= padded.length; i += step) {
      const tok = padded.slice(i, i + step);
      const hit = cmap.get(tok);
      if (hit !== undefined) {
        mapped += hit;
        hits++;
      } else if (step === 2) {
        const b = parseInt(tok, 16);
        mapped += CP1252_EXTRA[b] ?? String.fromCharCode(b);
      }
    }
    if (hits > 0) return mapped;
  }
  const bytes: number[] = [];
  for (let i = 0; i + 2 <= padded.length; i += 2) {
    bytes.push(parseInt(padded.slice(i, i + 2), 16));
  }
  return decodePdfBytes(bytes);
}

function parseToUnicodeCMap(src: string): Map<string, string> {
  const cmap = new Map<string, string>();
  const hexToUnicode = (hexStr: string): string => {
    const clean = hexStr.replace(/\s+/g, "");
    if (!clean) return "";
    const buf = Buffer.from(
      clean.length % 2 === 0 ? clean : `0${clean}`,
      "hex"
    );
    if (buf.length >= 2 && buf.length % 2 === 0) {
      let out = "";
      for (let i = 0; i + 1 < buf.length; i += 2) {
        out += String.fromCharCode((buf[i] << 8) | buf[i + 1]);
      }
      return out;
    }
    return decodePdfBytes(Array.from(buf));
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
    const rangeRegex =
      /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(?:<([0-9A-Fa-f]+)>|\[([^\]]+)\])/g;
    let rm: RegExpExecArray | null;
    while ((rm = rangeRegex.exec(m[1])) !== null) {
      const start = parseInt(rm[1], 16);
      const end = parseInt(rm[2], 16);
      const keyLen = rm[1].length;
      if (Number.isNaN(start) || Number.isNaN(end) || end - start > 1024) {
        continue;
      }
      if (rm[3] !== undefined) {
        const dstStart = parseInt(rm[3], 16);
        for (let c = start; c <= end; c++) {
          cmap.set(
            c.toString(16).toUpperCase().padStart(keyLen, "0"),
            String.fromCodePoint(dstStart + (c - start))
          );
        }
      } else if (rm[4] !== undefined) {
        const arrMatches = rm[4].match(/<([0-9A-Fa-f]+)>/g) || [];
        for (let c = start; c <= end && c - start < arrMatches.length; c++) {
          const itemHex = arrMatches[c - start].slice(1, -1);
          cmap.set(
            c.toString(16).toUpperCase().padStart(keyLen, "0"),
            hexToUnicode(itemHex)
          );
        }
      }
    }
  }

  return cmap;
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

function inflateStream(rawBody: string, dict: string): Buffer | null {
  let buf: Buffer = Buffer.from(rawBody, "latin1");
  if (/ASCII85Decode|\/A85\b/i.test(dict)) {
    buf = decodeAscii85(rawBody);
  } else if (/ASCIIHexDecode|\/AHx\b/i.test(dict)) {
    const gt = rawBody.indexOf(">");
    const clean = (gt !== -1 ? rawBody.slice(0, gt) : rawBody).replace(
      /[^0-9A-Fa-f]/g,
      ""
    );
    buf = Buffer.from(clean.length % 2 === 0 ? clean : `${clean}0`, "hex");
  }

  if (!/FlateDecode|\/Fl\b/i.test(dict)) {
    return buf;
  }

  const trimmed =
    buf.length > 2 && (buf[0] === 0x0d || buf[0] === 0x0a)
      ? buf.subarray(buf[0] === 0x0d && buf[1] === 0x0a ? 2 : 1)
      : buf;

  for (const candidate of [buf, trimmed]) {
    try {
      return zlib.inflateSync(candidate);
    } catch {
      try {
        return zlib.inflateRawSync(candidate);
      } catch {
        // continue
      }
    }
  }
  return null;
}

/* ========================================================================== */
/*  PARSER DE OBJETOS PDF Y STREAMS POR PÁGINA                                */
/* ========================================================================== */

interface PdfObjectEntry {
  dict: string;
  stream: Buffer | null;
}

interface FontMeta {
  isBold: boolean;
  cmap?: Map<string, string>;
}

function parsePdfObjects(buffer: Buffer): Map<number, PdfObjectEntry> {
  const latin = buffer.toString("latin1");
  const objMap = new Map<number, PdfObjectEntry>();
  const objRegex = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;

  while ((m = objRegex.exec(latin)) !== null) {
    const id = parseInt(m[1], 10);
    const body = m[2];
    const streamMatch = body.match(
      /^([\s\S]*?)stream(?:\r\n|\n|\r)([\s\S]*?)(?:\r\n|\n|\r)?endstream/
    );
    if (streamMatch) {
      const dict = streamMatch[1];
      const inflated = inflateStream(streamMatch[2], dict);
      objMap.set(id, { dict, stream: inflated });
    } else {
      objMap.set(id, { dict: body, stream: null });
    }
  }

  // Expandir Object Streams comprimidos (/Type /ObjStm, PDF 1.5+)
  for (const [, entry] of Array.from(objMap.entries())) {
    if (!/\/Type\s*\/ObjStm\b/.test(entry.dict) || !entry.stream) continue;
    const firstMatch = entry.dict.match(/\/First\s+(\d+)/);
    const nMatch = entry.dict.match(/\/N\s+(\d+)/);
    if (!firstMatch || !nMatch) continue;
    const firstOffset = parseInt(firstMatch[1], 10);
    const count = parseInt(nMatch[1], 10);
    const text = entry.stream.toString("latin1");
    const headerNums = text
      .slice(0, firstOffset)
      .trim()
      .split(/\s+/)
      .map((x) => parseInt(x, 10));
    for (let i = 0; i < count && i * 2 + 1 < headerNums.length; i++) {
      const subObjId = headerNums[i * 2];
      const relOffset = headerNums[i * 2 + 1];
      const nextRelOffset =
        i + 1 < count && (i + 1) * 2 + 1 < headerNums.length
          ? headerNums[(i + 1) * 2 + 1]
          : text.length - firstOffset;
      const subBody = text.slice(
        firstOffset + relOffset,
        firstOffset + nextRelOffset
      );
      if (!objMap.has(subObjId)) {
        objMap.set(subObjId, { dict: subBody, stream: null });
      }
    }
  }

  return objMap;
}

function resolveFontMapForPage(
  pageDict: string,
  inheritedResources: string,
  objMap: Map<number, PdfObjectEntry>,
  globalFallbackCmap: Map<string, string>
): Map<string, FontMeta> {
  const fonts = new Map<string, FontMeta>();

  const extractResourcesText = (src: string): string => {
    const resRef = src.match(/\/Resources\s+(\d+)\s+\d+\s+R/);
    if (resRef) {
      return objMap.get(parseInt(resRef[1], 10))?.dict || src;
    }
    return src;
  };

  const combinedRes = `${extractResourcesText(inheritedResources)}\n${extractResourcesText(pageDict)}`;

  // Resolver subdiccionario /Font si es referencia indirecta
  let fontSection = combinedRes;
  const fontDictRef = combinedRes.match(/\/Font\s+(\d+)\s+\d+\s+R/);
  if (fontDictRef) {
    fontSection +=
      "\n" + (objMap.get(parseInt(fontDictRef[1], 10))?.dict || "");
  }

  const fontRefRegex = /\/(F\w+|\w+F\w*|TT\d+|C\d+_\d+)\s+(\d+)\s+\d+\s+R/g;
  let fm: RegExpExecArray | null;
  while ((fm = fontRefRegex.exec(fontSection)) !== null) {
    const alias = fm[1];
    const fontObj = objMap.get(parseInt(fm[2], 10));
    if (!fontObj) continue;
    const fDict = fontObj.dict;
    const baseMatch = fDict.match(/\/BaseFont\s*\/([^\s/<>\[\]()]+)/);
    const baseName = baseMatch ? baseMatch[1] : "";
    const isBold = /bold|bd|semibold|demi|heavy|black/i.test(baseName);

    let cmap: Map<string, string> | undefined;
    const uniRef = fDict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    if (uniRef) {
      const uniObj = objMap.get(parseInt(uniRef[1], 10));
      if (uniObj?.stream) {
        const parsed = parseToUnicodeCMap(uniObj.stream.toString("latin1"));
        if (parsed.size > 0) cmap = parsed;
      }
    }
    fonts.set(alias, {
      isBold,
      cmap: cmap || (globalFallbackCmap.size > 0 ? globalFallbackCmap : undefined),
    });
  }

  return fonts;
}

/* ========================================================================== */
/*  TOKENIZADOR E INTÉRPRETE 2D DE CONTENIDO DE PÁGINA PDF                    */
/* ========================================================================== */

type PdfToken =
  | { kind: "num"; val: number }
  | { kind: "name"; val: string }
  | { kind: "str"; val: string }
  | { kind: "hex"; val: string }
  | { kind: "arr"; items: PdfToken[] }
  | { kind: "op"; val: string };

function tokenizeContentStream(src: string): PdfToken[] {
  const tokens: PdfToken[] = [];
  let i = 0;
  const n = src.length;

  const isWs = (c: string) =>
    c === " " || c === "\n" || c === "\r" || c === "\t" || c === "\f" || c === "\0";
  const isDelim = (c: string) =>
    c === "(" ||
    c === ")" ||
    c === "<" ||
    c === ">" ||
    c === "[" ||
    c === "]" ||
    c === "{" ||
    c === "}" ||
    c === "/" ||
    c === "%";

  const readOne = (): PdfToken | null => {
    while (i < n) {
      const ch = src[i];
      if (isWs(ch)) {
        i++;
        continue;
      }
      if (ch === "%") {
        while (i < n && src[i] !== "\n" && src[i] !== "\r") i++;
        continue;
      }
      break;
    }
    if (i >= n) return null;

    const ch = src[i];

    // Literal string (...) con paréntesis anidados balanceados
    if (ch === "(") {
      i++;
      let depth = 1;
      let start = i;
      let out = "";
      while (i < n && depth > 0) {
        const c = src[i];
        if (c === "\\") {
          i += 2;
          continue;
        }
        if (c === "(") depth++;
        else if (c === ")") {
          depth--;
          if (depth === 0) {
            out = src.slice(start, i);
            i++;
            break;
          }
        }
        i++;
      }
      return { kind: "str", val: out };
    }

    // Dict << ... >> o Hex string <...>
    if (ch === "<") {
      if (src[i + 1] === "<") {
        i += 2;
        let depth = 1;
        while (i < n && depth > 0) {
          if (src[i] === "<" && src[i + 1] === "<") {
            depth++;
            i += 2;
          } else if (src[i] === ">" && src[i + 1] === ">") {
            depth--;
            i += 2;
          } else {
            i++;
          }
        }
        return { kind: "op", val: "<<dict>>" };
      }
      i++;
      const start = i;
      while (i < n && src[i] !== ">") i++;
      const hex = src.slice(start, i);
      if (i < n) i++;
      return { kind: "hex", val: hex };
    }

    if (ch === ">") {
      i++;
      return readOne();
    }

    // Array [...]
    if (ch === "[") {
      i++;
      const items: PdfToken[] = [];
      while (i < n) {
        while (i < n && isWs(src[i])) i++;
        if (i >= n || src[i] === "]") {
          i++;
          break;
        }
        const sub = readOne();
        if (sub) items.push(sub);
      }
      return { kind: "arr", items };
    }

    if (ch === "]") {
      i++;
      return readOne();
    }

    // Name /Foo
    if (ch === "/") {
      i++;
      const start = i;
      while (i < n && !isWs(src[i]) && !isDelim(src[i])) i++;
      return { kind: "name", val: src.slice(start, i) };
    }

    // Number or Operator
    const start = i;
    while (i < n && !isWs(src[i]) && !isDelim(src[i])) i++;
    const word = src.slice(start, i);
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(word)) {
      return { kind: "num", val: parseFloat(word) };
    }
    return { kind: "op", val: word };
  };

  while (i < n) {
    const tok = readOne();
    if (!tok) break;
    if (tok.kind === "op" && tok.val === "<<dict>>") continue;
    tokens.push(tok);
  }
  return tokens;
}

interface SpatialTextRun {
  text: string;
  x: number;
  endX: number;
  topY: number;
  fontSize: number;
  isBold: boolean;
  rgb: Rgb;
}

interface SpatialRect {
  x: number;
  topY: number;
  w: number;
  h: number;
  fillRgb?: Rgb;
  stroked?: boolean;
}

interface HSegment {
  y: number;
  x1: number;
  x2: number;
}

interface VSegment {
  x: number;
  y1: number;
  y2: number;
}

function interpretPageStream(
  streamText: string,
  pageWidth: number,
  pageHeight: number,
  fonts: Map<string, FontMeta>,
  fallbackCmap: Map<string, string>
): {
  runs: SpatialTextRun[];
  rects: SpatialRect[];
  hLines: HSegment[];
  vLines: VSegment[];
} {
  const tokens = tokenizeContentStream(streamText);
  const runs: SpatialTextRun[] = [];
  const rects: SpatialRect[] = [];
  const hLines: HSegment[] = [];
  const vLines: VSegment[] = [];

  interface GState {
    ctm: Mat2D;
    fillRgb: Rgb;
    strokeRgb: Rgb;
    fontAlias: string;
    fontSize: number;
  }

  let gs: GState = {
    ctm: [1, 0, 0, 1, 0, 0],
    fillRgb: [0, 0, 0],
    strokeRgb: [0, 0, 0],
    fontAlias: "",
    fontSize: 10,
  };
  const gsStack: GState[] = [];

  let textMat: Mat2D = [1, 0, 0, 1, 0, 0];
  let lineMat: Mat2D = [1, 0, 0, 1, 0, 0];
  let leading = 12;

  let curPathPt: [number, number] | null = null;
  let pendingRects: Array<{ x: number; topY: number; w: number; h: number }> = [];
  let pendingSegments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

  const toTopY = (pdfY: number) => pageHeight - pdfY;

  const args: PdfToken[] = [];

  const getNum = (idx: number, def = 0): number => {
    const t = args[idx];
    return t && t.kind === "num" ? t.val : def;
  };

  const emitText = (decoded: string) => {
    const cleaned = decoded.replace(/\s+/g, " ");
    if (!cleaned.trim()) return;
    const M = mulMat(gs.ctm, textMat);
    const px = M[4];
    const py = M[5];
    const scaleY = Math.hypot(M[2], M[3]) || Math.hypot(M[0], M[1]) || 1;
    const effSize = Math.max(5, Math.abs(gs.fontSize * scaleY));
    const topY = toTopY(py);

    const fontMeta = fonts.get(gs.fontAlias);
    const isBold = Boolean(fontMeta?.isBold);
    const estWidth = cleaned.length * effSize * 0.48;

    runs.push({
      text: cleaned,
      x: px,
      endX: px + estWidth,
      topY,
      fontSize: effSize,
      isBold,
      rgb: [...gs.fillRgb] as Rgb,
    });

    // Avanzar cursor horizontal en espacio de texto por si hay otro Tj seguido
    const adv = cleaned.length * (gs.fontSize || 1) * 0.48;
    textMat = mulMat(textMat, [1, 0, 0, 1, adv, 0]);
  };

  const decodeTokenString = (tok: PdfToken): string => {
    const cmap = fonts.get(gs.fontAlias)?.cmap || (fallbackCmap.size > 0 ? fallbackCmap : undefined);
    if (tok.kind === "str") return decodeLiteralWithCmap(tok.val, cmap);
    if (tok.kind === "hex") return decodeHexWithCmap(tok.val, cmap);
    return "";
  };

  const flushPath = (doFill: boolean, doStroke: boolean) => {
    // Si un polígono cerrado m -> l -> l -> l se rellena con `f`/`B`, reconstruir su SpatialRect
    if (doFill && pendingRects.length === 0 && pendingSegments.length >= 3) {
      const xs = pendingSegments.flatMap((s) => [s.x1, s.x2]);
      const ys = pendingSegments.flatMap((s) => [s.y1, s.y2]);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      if (maxX - minX > 2 && maxY - minY > 2) {
        pendingRects.push({
          x: minX,
          topY: minY,
          w: maxX - minX,
          h: maxY - minY,
        });
      }
    }

    for (const r of pendingRects) {
      rects.push({
        ...r,
        fillRgb: doFill ? ([...gs.fillRgb] as Rgb) : undefined,
        stroked: doStroke,
      });
      if (doStroke) {
        hLines.push({ y: r.topY, x1: r.x, x2: r.x + r.w });
        hLines.push({ y: r.topY + r.h, x1: r.x, x2: r.x + r.w });
        vLines.push({ x: r.x, y1: r.topY, y2: r.topY + r.h });
        vLines.push({ x: r.x + r.w, y1: r.topY, y2: r.topY + r.h });
      }
    }
    if (doStroke) {
      for (const seg of pendingSegments) {
        if (Math.abs(seg.y1 - seg.y2) <= 1.5 && Math.abs(seg.x2 - seg.x1) >= 12) {
          hLines.push({
            y: (seg.y1 + seg.y2) / 2,
            x1: Math.min(seg.x1, seg.x2),
            x2: Math.max(seg.x1, seg.x2),
          });
        } else if (Math.abs(seg.x1 - seg.x2) <= 1.5 && Math.abs(seg.y2 - seg.y1) >= 8) {
          vLines.push({
            x: (seg.x1 + seg.x2) / 2,
            y1: Math.min(seg.y1, seg.y2),
            y2: Math.max(seg.y1, seg.y2),
          });
        }
      }
    }
    pendingRects = [];
    pendingSegments = [];
    curPathPt = null;
  };

  for (const tok of tokens) {
    if (tok.kind !== "op") {
      args.push(tok);
      continue;
    }

    const op = tok.val;
    switch (op) {
      case "q":
        gsStack.push({
          ctm: [...gs.ctm] as Mat2D,
          fillRgb: [...gs.fillRgb] as Rgb,
          strokeRgb: [...gs.strokeRgb] as Rgb,
          fontAlias: gs.fontAlias,
          fontSize: gs.fontSize,
        });
        break;
      case "Q":
        if (gsStack.length > 0) gs = gsStack.pop()!;
        break;
      case "cm":
        if (args.length >= 6) {
          const m: Mat2D = [
            getNum(0, 1),
            getNum(1, 0),
            getNum(2, 0),
            getNum(3, 1),
            getNum(4, 0),
            getNum(5, 0),
          ];
          gs.ctm = mulMat(gs.ctm, m);
        }
        break;
      case "rg":
        if (args.length >= 3) {
          gs.fillRgb = [
            getNum(args.length - 3),
            getNum(args.length - 2),
            getNum(args.length - 1),
          ];
        }
        break;
      case "RG":
        if (args.length >= 3) {
          gs.strokeRgb = [
            getNum(args.length - 3),
            getNum(args.length - 2),
            getNum(args.length - 1),
          ];
        }
        break;
      case "g":
        if (args.length >= 1) {
          const v = getNum(args.length - 1);
          gs.fillRgb = [v, v, v];
        }
        break;
      case "G":
        if (args.length >= 1) {
          const v = getNum(args.length - 1);
          gs.strokeRgb = [v, v, v];
        }
        break;
      case "k":
        if (args.length >= 4) {
          const c = getNum(args.length - 4);
          const m = getNum(args.length - 3);
          const y = getNum(args.length - 2);
          const k = getNum(args.length - 1);
          gs.fillRgb = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];
        }
        break;
      case "sc":
      case "scn": {
        const nums = args.filter((a) => a.kind === "num") as Array<{ kind: "num"; val: number }>;
        if (nums.length === 3) {
          gs.fillRgb = [nums[0].val, nums[1].val, nums[2].val];
        } else if (nums.length === 1) {
          gs.fillRgb = [nums[0].val, nums[0].val, nums[0].val];
        } else if (nums.length === 4) {
          const [c, m, y, k] = nums.map((x) => x.val);
          gs.fillRgb = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)];
        }
        break;
      }
      case "BT":
        textMat = [1, 0, 0, 1, 0, 0];
        lineMat = [1, 0, 0, 1, 0, 0];
        break;
      case "Tf":
        if (args.length >= 2) {
          const fTok = args[args.length - 2];
          const sTok = args[args.length - 1];
          if (fTok.kind === "name") gs.fontAlias = fTok.val;
          if (sTok.kind === "num") gs.fontSize = sTok.val;
        }
        break;
      case "TL":
        if (args.length >= 1) leading = getNum(args.length - 1);
        break;
      case "Tm":
        if (args.length >= 6) {
          const base = args.length - 6;
          lineMat = [
            getNum(base, 1),
            getNum(base + 1, 0),
            getNum(base + 2, 0),
            getNum(base + 3, 1),
            getNum(base + 4, 0),
            getNum(base + 5, 0),
          ];
          textMat = [...lineMat] as Mat2D;
        }
        break;
      case "Td":
        if (args.length >= 2) {
          const tx = getNum(args.length - 2);
          const ty = getNum(args.length - 1);
          lineMat = mulMat(lineMat, [1, 0, 0, 1, tx, ty]);
          textMat = [...lineMat] as Mat2D;
        }
        break;
      case "TD":
        if (args.length >= 2) {
          const tx = getNum(args.length - 2);
          const ty = getNum(args.length - 1);
          leading = -ty;
          lineMat = mulMat(lineMat, [1, 0, 0, 1, tx, ty]);
          textMat = [...lineMat] as Mat2D;
        }
        break;
      case "T*":
        lineMat = mulMat(lineMat, [1, 0, 0, 1, 0, -leading]);
        textMat = [...lineMat] as Mat2D;
        break;
      case "Tj":
        if (args.length >= 1) {
          emitText(decodeTokenString(args[args.length - 1]));
        }
        break;
      case "'":
        lineMat = mulMat(lineMat, [1, 0, 0, 1, 0, -leading]);
        textMat = [...lineMat] as Mat2D;
        if (args.length >= 1) {
          emitText(decodeTokenString(args[args.length - 1]));
        }
        break;
      case '"':
        lineMat = mulMat(lineMat, [1, 0, 0, 1, 0, -leading]);
        textMat = [...lineMat] as Mat2D;
        if (args.length >= 1) {
          emitText(decodeTokenString(args[args.length - 1]));
        }
        break;
      case "TJ":
        if (args.length >= 1 && args[args.length - 1].kind === "arr") {
          const arr = (args[args.length - 1] as { kind: "arr"; items: PdfToken[] }).items;
          let bufStr = "";
          for (const item of arr) {
            if (item.kind === "str" || item.kind === "hex") {
              bufStr += decodeTokenString(item);
            } else if (item.kind === "num") {
              if (item.val < -140 && !bufStr.endsWith(" ")) {
                bufStr += " ";
              }
            }
          }
          emitText(bufStr);
        }
        break;
      case "re":
        if (args.length >= 4) {
          const b = args.length - 4;
          const rx = getNum(b);
          const ry = getNum(b + 1);
          const rw = getNum(b + 2);
          const rh = getNum(b + 3);
          const [p1x, p1y] = applyMat(gs.ctm, rx, ry);
          const [p2x, p2y] = applyMat(gs.ctm, rx + rw, ry + rh);
          const xMin = Math.min(p1x, p2x);
          const xMax = Math.max(p1x, p2x);
          const tMin = Math.min(toTopY(p1y), toTopY(p2y));
          const tMax = Math.max(toTopY(p1y), toTopY(p2y));
          if (xMax - xMin > 1 && tMax - tMin > 0.5) {
            // Si es una línea muy delgada dibujada como rectángulo relleno (común en PDFs de Word/HTML)
            if (tMax - tMin <= 2.2 && xMax - xMin >= 15) {
              hLines.push({ y: (tMin + tMax) / 2, x1: xMin, x2: xMax });
            } else if (xMax - xMin <= 2.2 && tMax - tMin >= 8) {
              vLines.push({ x: (xMin + xMax) / 2, y1: tMin, y2: tMax });
            } else {
              pendingRects.push({
                x: xMin,
                topY: tMin,
                w: xMax - xMin,
                h: tMax - tMin,
              });
            }
          }
        }
        break;
      case "m":
        if (args.length >= 2) {
          const [px, py] = applyMat(
            gs.ctm,
            getNum(args.length - 2),
            getNum(args.length - 1)
          );
          curPathPt = [px, toTopY(py)];
        }
        break;
      case "l":
        if (args.length >= 2 && curPathPt) {
          const [px, py] = applyMat(
            gs.ctm,
            getNum(args.length - 2),
            getNum(args.length - 1)
          );
          const ny = toTopY(py);
          pendingSegments.push({
            x1: curPathPt[0],
            y1: curPathPt[1],
            x2: px,
            y2: ny,
          });
          curPathPt = [px, ny];
        }
        break;
      case "f":
      case "F":
      case "f*":
        flushPath(true, false);
        break;
      case "S":
      case "s":
        flushPath(false, true);
        break;
      case "B":
      case "B*":
      case "b":
      case "b*":
        flushPath(true, true);
        break;
      case "n":
        flushPath(false, false);
        break;
      default:
        break;
    }

    args.length = 0;
  }

  return { runs, rects, hLines, vLines };
}

/* ========================================================================== */
/*  RECONSTRUCCIÓN VISUAL DE TABLAS, BARRAS DE SECCIÓN Y ENCABEZADOS          */
/* ========================================================================== */

function snapSortedValues(vals: number[], tol = 3): number[] {
  if (vals.length === 0) return [];
  const sorted = [...vals].sort((a, b) => a - b);
  const clusters: number[][] = [[sorted[0]]];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const lastCluster = clusters[clusters.length - 1];
    if (cur - lastCluster[lastCluster.length - 1] <= tol) {
      lastCluster.push(cur);
    } else {
      clusters.push([cur]);
    }
  }
  return clusters.map(
    (c) => c.reduce((acc, v) => acc + v, 0) / c.length
  );
}

interface TableZone {
  topY: number;
  bottomY: number;
  leftX: number;
  rightX: number;
  rowEdges: number[];
  vSegments: VSegment[];
}

function detectTableZones(
  hLines: HSegment[],
  vLines: VSegment[],
  rects: SpatialRect[],
  sectionBars: SpatialRect[]
): TableZone[] {
  // Excluir rectángulos que son barras de sección oscuras o el fondo completo de página
  const tableCellRects = rects.filter((r) => {
    if (r.w > 540 && r.h > 700) return false;
    if (sectionBars.includes(r)) return false;
    return r.h >= 10 && r.h <= 220 && r.w >= 25 && r.w <= 540;
  });

  const allH: HSegment[] = [...hLines];
  const allV: VSegment[] = [...vLines];

  // Si un PDF dibuja celdas sombreadas sin líneas explícitas, sus bordes aportan geometría
  for (const r of tableCellRects) {
    if (r.fillRgb && rgbLuminance(r.fillRgb) < 0.985) {
      allH.push({ y: r.topY, x1: r.x, x2: r.x + r.w });
      allH.push({ y: r.topY + r.h, x1: r.x, x2: r.x + r.w });
      allV.push({ x: r.x, y1: r.topY, y2: r.topY + r.h });
      allV.push({ x: r.x + r.w, y1: r.topY, y2: r.topY + r.h });
    }
  }

  if (allV.length < 2 || allH.length < 2) return [];

  // Agrupar segmentos verticales que se solapan o tocan verticalmente en bandas de tabla
  const sortedV = [...allV].sort((a, b) => a.y1 - b.y1);
  const bands: Array<{ y1: number; y2: number; vs: VSegment[] }> = [];

  for (const v of sortedV) {
    // No cruzar a través de una barra de sección oscura
    const last = bands[bands.length - 1];
    const crossesSection =
      last &&
      sectionBars.some(
        (sb) => sb.topY >= last.y2 - 2 && sb.topY <= v.y1 + 2
      );
    if (last && !crossesSection && v.y1 <= last.y2 + 5) {
      last.y2 = Math.max(last.y2, v.y2);
      last.vs.push(v);
    } else {
      bands.push({ y1: v.y1, y2: v.y2, vs: [v] });
    }
  }

  const zones: TableZone[] = [];
  for (const band of bands) {
    const distinctXs = snapSortedValues(
      band.vs.map((v) => v.x),
      3.5
    );
    // Una tabla real tiene al menos 3 bordes verticales (izquierdo, divisor central, derecho => >= 2 columnas)
    if (distinctXs.length < 3) continue;

    const leftX = distinctXs[0];
    const rightX = distinctXs[distinctXs.length - 1];
    if (rightX - leftX < 140) continue;

    const bandH = allH.filter(
      (h) =>
        h.y >= band.y1 - 4 &&
        h.y <= band.y2 + 4 &&
        Math.min(h.x2, rightX) - Math.max(h.x1, leftX) >= (rightX - leftX) * 0.35
    );
    const rowEdges = snapSortedValues(
      [band.y1, band.y2, ...bandH.map((h) => h.y)],
      3.5
    );
    if (rowEdges.length < 2) continue;

    zones.push({
      topY: rowEdges[0],
      bottomY: rowEdges[rowEdges.length - 1],
      leftX,
      rightX,
      rowEdges,
      vSegments: band.vs,
    });
  }

  return zones;
}

function buildRichTableFromZone(
  zone: TableZone,
  tableRuns: SpatialTextRun[],
  rects: SpatialRect[]
): RichDocumentBlock | null {
  const masterCols = snapSortedValues(
    [zone.leftX, zone.rightX, ...zone.vSegments.map((v) => v.x)],
    4
  ).filter((x) => x >= zone.leftX - 2 && x <= zone.rightX + 2);

  if (masterCols.length < 3) return null;
  const totalW = masterCols[masterCols.length - 1] - masterCols[0];
  if (totalW <= 0) return null;

  const colWidths = [];
  for (let c = 0; c < masterCols.length - 1; c++) {
    colWidths.push(
      Math.max(
        6,
        Math.round(((masterCols[c + 1] - masterCols[c]) / totalW) * 100)
      )
    );
  }

  const rows: RichTableCell[][] = [];

  for (let r = 0; r < zone.rowEdges.length - 1; r++) {
    const rTop = zone.rowEdges[r];
    const rBot = zone.rowEdges[r + 1];
    if (rBot - rTop < 6) continue;

    // Ver qué divisores verticales existen realmente en esta fila (soporta celdas combinadas colSpan)
    const activeEdges: Array<{ x: number; colIdx: number }> = [
      { x: masterCols[0], colIdx: 0 },
    ];
    for (let c = 1; c < masterCols.length - 1; c++) {
      const colX = masterCols[c];
      const hasDivider = zone.vSegments.some(
        (v) =>
          Math.abs(v.x - colX) <= 4.5 &&
          Math.min(v.y2, rBot) - Math.max(v.y1, rTop) >= (rBot - rTop) * 0.45
      );
      if (hasDivider) {
        activeEdges.push({ x: colX, colIdx: c });
      }
    }
    activeEdges.push({
      x: masterCols[masterCols.length - 1],
      colIdx: masterCols.length - 1,
    });

    const rowCells: RichTableCell[] = [];
    for (let e = 0; e < activeEdges.length - 1; e++) {
      const cLeft = activeEdges[e].x;
      const cRight = activeEdges[e + 1].x;
      const colSpan = activeEdges[e + 1].colIdx - activeEdges[e].colIdx;

      // Buscar runs de texto cuyo punto base caiga dentro de esta celda
      const cellRuns = tableRuns.filter((tr) => {
        const cx = tr.x + Math.min(12, (tr.endX - tr.x) * 0.25);
        const cy = tr.topY - tr.fontSize * 0.3;
        return (
          cx >= cLeft - 4 &&
          cx <= cRight + 4 &&
          cy >= rTop - 3 &&
          cy <= rBot + 3
        );
      });

      // Ordenar por línea vertical (topY) y luego horizontal (x)
      cellRuns.sort((a, b) =>
        Math.abs(a.topY - b.topY) <= 3.5 ? a.x - b.x : a.topY - b.topY
      );

      // Unir líneas dentro de la misma celda limpiamente
      const linesInCell: string[] = [];
      let curY: number | null = null;
      let curLineParts: string[] = [];
      for (const cr of cellRuns) {
        if (curY === null || Math.abs(cr.topY - curY) <= 3.5) {
          curLineParts.push(cr.text.trim());
          if (curY === null) curY = cr.topY;
        } else {
          if (curLineParts.length) linesInCell.push(curLineParts.join(" "));
          curLineParts = [cr.text.trim()];
          curY = cr.topY;
        }
      }
      if (curLineParts.length) linesInCell.push(curLineParts.join(" "));
      const cellText = linesInCell.join(" ").replace(/\s+/g, " ").trim();

      // Detectar si la celda tiene sombreado de fondo en el PDF original
      const cellMidX = (cLeft + cRight) / 2;
      const cellMidY = (rTop + rBot) / 2;
      const bgRect = rects.find(
        (rc) =>
          rc.fillRgb &&
          rgbLuminance(rc.fillRgb) < 0.985 &&
          cellMidX >= rc.x - 2 &&
          cellMidX <= rc.x + rc.w + 2 &&
          cellMidY >= rc.topY - 2 &&
          cellMidY <= rc.topY + rc.h + 2
      );

      const allBold =
        cellRuns.length > 0 && cellRuns.every((cr) => cr.isBold);
      const bgHex = bgRect?.fillRgb ? rgbToHex(bgRect.fillRgb) : undefined;
      const shaded = Boolean(bgHex) || (r === 0 && allBold && activeEdges.length >= 4);

      rowCells.push({
        text: cellText,
        ...(colSpan > 1 ? { colSpan } : {}),
        ...(shaded ? { shaded: true } : {}),
        ...(allBold ? { bold: true } : {}),
        ...(bgHex ? { bgHex } : {}),
      });
    }

    if (rowCells.some((c) => c.text.length > 0)) {
      rows.push(rowCells);
    }
  }

  if (rows.length === 0) return null;
  return {
    type: "rich_table",
    colWidths,
    rows,
  };
}

function buildPageBlocks(
  pageNumber: number,
  pageWidth: number,
  pageHeight: number,
  parsed: {
    runs: SpatialTextRun[];
    rects: SpatialRect[];
    hLines: HSegment[];
    vLines: VSegment[];
  }
): RichDocumentPage {
  const { runs, rects, hLines, vLines } = parsed;

  // 1. Identificar barras de sección oscuras (ej. rectángulo azul marino #143F6B con texto blanco)
  const sectionBars = rects.filter(
    (r) =>
      r.fillRgb &&
      rgbLuminance(r.fillRgb) < 0.45 &&
      r.w >= 180 &&
      r.h >= 12 &&
      r.h <= 40
  );

  // 2. Identificar zonas de tabla con bordes / celdas sombreadas
  const tableZones = detectTableZones(hLines, vLines, rects, sectionBars);

  const usedRuns = new Set<SpatialTextRun>();
  const timedItems: Array<{ topY: number; block: RichDocumentBlock }> = [];

  // Extraer bloques de barra de sección oscura
  for (const sb of sectionBars) {
    const barRuns = runs.filter((tr) => {
      const cy = tr.topY - tr.fontSize * 0.3;
      return (
        tr.x >= sb.x - 6 &&
        tr.x <= sb.x + sb.w + 6 &&
        cy >= sb.topY - 4 &&
        cy <= sb.topY + sb.h + 4
      );
    });
    if (barRuns.length > 0) {
      barRuns.sort((a, b) => a.x - b.x);
      barRuns.forEach((r) => usedRuns.add(r));
      const title = barRuns
        .map((r) => r.text.trim())
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (title) {
        timedItems.push({
          topY: sb.topY,
          block: {
            type: "section_bar",
            title,
            bgHex: sb.fillRgb ? rgbToHex(sb.fillRgb) : "#143F6B",
            textHex: rgbToHex(barRuns[0].rgb),
          },
        });
      }
    }
  }

  // Extraer bloques de tablas
  for (const tz of tableZones) {
    const zoneRuns = runs.filter((tr) => {
      if (usedRuns.has(tr)) return false;
      const cy = tr.topY - tr.fontSize * 0.3;
      return (
        tr.x >= tz.leftX - 8 &&
        tr.x <= tz.rightX + 8 &&
        cy >= tz.topY - 4 &&
        cy <= tz.bottomY + 4
      );
    });
    const tbl = buildRichTableFromZone(tz, zoneRuns, rects);
    if (tbl) {
      zoneRuns.forEach((r) => usedRuns.add(r));
      timedItems.push({ topY: tz.topY, block: tbl });
    }
  }

  // 3. Agrupar runs restantes en líneas visuales (fuera de tablas y barras)
  const freeRuns = runs
    .filter((r) => !usedRuns.has(r))
    .sort((a, b) =>
      Math.abs(a.topY - b.topY) <= 3 ? a.x - b.x : a.topY - b.topY
    );

  interface VisualLine {
    topY: number;
    minX: number;
    maxX: number;
    fontSize: number;
    isBold: boolean;
    rgb: Rgb;
    runs: SpatialTextRun[];
    text: string;
  }

  const vLinesList: VisualLine[] = [];
  for (const r of freeRuns) {
    const last = vLinesList[vLinesList.length - 1];
    if (last && Math.abs(r.topY - last.topY) <= 3.2) {
      last.runs.push(r);
      last.minX = Math.min(last.minX, r.x);
      last.maxX = Math.max(last.maxX, r.endX);
      last.fontSize = Math.max(last.fontSize, r.fontSize);
      last.isBold = last.isBold && r.isBold;
    } else {
      vLinesList.push({
        topY: r.topY,
        minX: r.x,
        maxX: r.endX,
        fontSize: r.fontSize,
        isBold: r.isBold,
        rgb: r.rgb,
        runs: [r],
        text: "",
      });
    }
  }

  for (const vl of vLinesList) {
    vl.runs.sort((a, b) => a.x - b.x);
    vl.text = vl.runs
      .map((x) => x.text.trim())
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const firstContentTopY =
    timedItems.length > 0
      ? Math.min(...timedItems.map((t) => t.topY))
      : pageHeight * 0.25;

  let paraBuffer: {
    topY: number;
    lastY: number;
    fontSize: number;
    bold: boolean;
    lines: string[];
  } | null = null;
  let bulletBuffer: { topY: number; items: string[] } | null = null;

  const flushPara = () => {
    if (paraBuffer && paraBuffer.lines.length > 0) {
      timedItems.push({
        topY: paraBuffer.topY,
        block: {
          type: "paragraph",
          text: paraBuffer.lines.join(" "),
          ...(paraBuffer.bold ? { bold: true } : {}),
        },
      });
    }
    paraBuffer = null;
  };

  const flushBullets = () => {
    if (bulletBuffer && bulletBuffer.items.length > 0) {
      timedItems.push({
        topY: bulletBuffer.topY,
        block: { type: "bullets", items: bulletBuffer.items },
      });
    }
    bulletBuffer = null;
  };

  for (const vl of vLinesList) {
    if (!vl.text) continue;

    // Pie de página en la parte inferior
    if (vl.topY >= pageHeight - 62 && vl.fontSize <= 9.2) {
      flushPara();
      flushBullets();
      if (vl.runs.length >= 2) {
        const sorted = [...vl.runs].sort((a, b) => a.x - b.x);
        const lastRun = sorted[sorted.length - 1];
        const prevRun = sorted[sorted.length - 2];
        if (lastRun.x - prevRun.endX > 60) {
          timedItems.push({
            topY: vl.topY,
            block: {
              type: "footer",
              leftText: sorted
                .slice(0, -1)
                .map((r) => r.text.trim())
                .join(" "),
              rightText: lastRun.text.trim(),
            },
          });
          continue;
        }
      }
      timedItems.push({
        topY: vl.topY,
        block: { type: "footer", leftText: vl.text },
      });
      continue;
    }

    // Encabezados superiores centrados o destacados antes del primer bloque
    const centerOffset = Math.abs((vl.minX + vl.maxX) / 2 - pageWidth / 2);
    const isCentered = centerOffset < 75 && vl.maxX - vl.minX < pageWidth * 0.82;
    const isRedNotice =
      vl.rgb[0] > 0.55 && vl.rgb[1] < 0.25 && vl.rgb[2] < 0.25;

    if (
      vl.topY < firstContentTopY + 5 &&
      (isCentered || isRedNotice || vl.fontSize >= 12.5)
    ) {
      flushPara();
      flushBullets();
      const level: "notice" | "title" | "subtitle" | "doc_title" = isRedNotice
        ? "notice"
        : vl.fontSize >= 14.5
        ? "title"
        : vl.isBold
        ? "doc_title"
        : "subtitle";
      timedItems.push({
        topY: vl.topY,
        block: {
          type: "styled_heading",
          text: vl.text,
          level,
          align: isCentered ? "center" : "left",
          colorHex: rgbToHex(vl.rgb),
        },
      });
      continue;
    }

    // Encabezado de sección numerado sin barra de fondo (ej. "6. RECOMENDACIONES")
    if (
      vl.isBold &&
      /^\d{1,2}\.\s+\S+/.test(vl.text) &&
      vl.text.length <= 95
    ) {
      flushPara();
      flushBullets();
      timedItems.push({
        topY: vl.topY,
        block: {
          type: "section_bar",
          title: vl.text,
          bgHex: "#143F6B",
          textHex: "#FFFFFF",
        },
      });
      continue;
    }

    // Viñetas
    if (/^[•\-–▪]\s+/.test(vl.text)) {
      flushPara();
      const cleanItem = vl.text.replace(/^[•\-–▪]\s+/, "").trim();
      if (!bulletBuffer) {
        bulletBuffer = { topY: vl.topY, items: [cleanItem] };
      } else {
        bulletBuffer.items.push(cleanItem);
      }
      continue;
    }

    flushBullets();

    // Agrupar líneas consecutivas de un mismo párrafo narrativo
    if (
      paraBuffer &&
      vl.topY - paraBuffer.lastY <= Math.max(16, vl.fontSize * 1.65) &&
      paraBuffer.bold === vl.isBold &&
      !timedItems.some(
        (ti) => ti.topY > paraBuffer!.lastY && ti.topY < vl.topY
      )
    ) {
      paraBuffer.lines.push(vl.text);
      paraBuffer.lastY = vl.topY;
    } else {
      flushPara();
      paraBuffer = {
        topY: vl.topY,
        lastY: vl.topY,
        fontSize: vl.fontSize,
        bold: vl.isBold,
        lines: [vl.text],
      };
    }
  }

  flushPara();
  flushBullets();

  timedItems.sort((a, b) => a.topY - b.topY);

  return {
    pageNumber,
    blocks: timedItems.map((t) => t.block),
  };
}

/* ========================================================================== */
/*  EXTRACTOR PRINCIPAL PARA PDF, DOCX Y TEXTO                                */
/* ========================================================================== */

export function extractPdfStructuredPages(buffer: Buffer): RichDocumentPage[] {
  const objMap = parsePdfObjects(buffer);
  const globalCmap = new Map<string, string>();

  for (const [, entry] of objMap.entries()) {
    if (!entry.stream) continue;
    const s = entry.stream.toString("latin1");
    if (s.includes("beginbfchar") || s.includes("beginbfrange")) {
      const parsed = parseToUnicodeCMap(s);
      for (const [k, v] of parsed.entries()) {
        if (!globalCmap.has(k)) globalCmap.set(k, v);
      }
    }
  }

  // Buscar todos los objetos /Type /Page en orden
  const pageEntries: Array<{ id: number; dict: string }> = [];
  let rootPagesResources = "";
  let defaultWidth = 595.28;
  let defaultHeight = 841.89;

  for (const [id, entry] of objMap.entries()) {
    if (/\/Type\s*\/Pages\b/.test(entry.dict)) {
      rootPagesResources += "\n" + entry.dict;
      const mb = entry.dict.match(
        /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/
      );
      if (mb) {
        defaultWidth = Math.abs(parseFloat(mb[3]) - parseFloat(mb[1])) || 595.28;
        defaultHeight = Math.abs(parseFloat(mb[4]) - parseFloat(mb[2])) || 841.89;
      }
    } else if (/\/Type\s*\/Page\b(?!s)/.test(entry.dict)) {
      pageEntries.push({ id, dict: entry.dict });
    }
  }

  const pages: RichDocumentPage[] = [];

  if (pageEntries.length > 0) {
    pageEntries.forEach((pe, idx) => {
      const mb = pe.dict.match(
        /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/
      );
      const pw = mb
        ? Math.abs(parseFloat(mb[3]) - parseFloat(mb[1])) || defaultWidth
        : defaultWidth;
      const ph = mb
        ? Math.abs(parseFloat(mb[4]) - parseFloat(mb[2])) || defaultHeight
        : defaultHeight;

      const contentIds: number[] = [];
      const arrMatch = pe.dict.match(/\/Contents\s*\[([\s\S]*?)\]/);
      if (arrMatch) {
        const refRegex = /(\d+)\s+\d+\s+R/g;
        let rm: RegExpExecArray | null;
        while ((rm = refRegex.exec(arrMatch[1])) !== null) {
          contentIds.push(parseInt(rm[1], 10));
        }
      } else {
        const singleMatch = pe.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
        if (singleMatch) contentIds.push(parseInt(singleMatch[1], 10));
      }

      const streamParts: string[] = [];
      for (const cid of contentIds) {
        const cObj = objMap.get(cid);
        if (cObj?.stream) {
          streamParts.push(cObj.stream.toString("latin1"));
        }
      }
      if (streamParts.length === 0) return;

      const fonts = resolveFontMapForPage(
        pe.dict,
        rootPagesResources,
        objMap,
        globalCmap
      );
      const interpreted = interpretPageStream(
        streamParts.join("\n"),
        pw,
        ph,
        fonts,
        globalCmap
      );
      const built = buildPageBlocks(idx + 1, pw, ph, interpreted);
      if (built.blocks.length > 0) {
        pages.push(built);
      }
    });
  }

  // Respaldo si el PDF no expuso objetos /Page estándar
  if (pages.length === 0) {
    let pNum = 1;
    for (const [, entry] of objMap.entries()) {
      if (!entry.stream) continue;
      if (/\/Subtype\s*\/Image/i.test(entry.dict)) continue;
      const s = entry.stream.toString("latin1");
      if (!s.includes("BT") && !s.includes("Tj") && !s.includes("TJ")) continue;
      if (s.includes("beginbfchar") || s.includes("beginbfrange")) continue;
      const interpreted = interpretPageStream(
        s,
        defaultWidth,
        defaultHeight,
        new Map(),
        globalCmap
      );
      const built = buildPageBlocks(
        pNum,
        defaultWidth,
        defaultHeight,
        interpreted
      );
      if (built.blocks.length > 0) {
        pages.push(built);
        pNum++;
      }
    }
  }

  return pages;
}

/* ========================================================================== */
/*  PARSER DE TABLAS Y PÁRRAFOS PARA ARCHIVOS WORD (.DOCX)                    */
/* ========================================================================== */

function readDocxXmlFromZip(buffer: Buffer): string {
  const minEocd = Math.max(0, buffer.length - 65557);
  let eocd = -1;
  for (let i = buffer.length - 22; i >= minEocd; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return "";
  const cdSize = buffer.readUInt32LE(eocd + 12);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const cdEnd = Math.min(buffer.length, cdOffset + cdSize);

  let pos = cdOffset;
  while (pos + 46 <= cdEnd) {
    if (buffer.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(pos + 10);
    const compSize = buffer.readUInt32LE(pos + 20);
    const nameLen = buffer.readUInt16LE(pos + 28);
    const extraLen = buffer.readUInt16LE(pos + 30);
    const commentLen = buffer.readUInt16LE(pos + 32);
    const localOffset = buffer.readUInt32LE(pos + 42);
    const name = buffer.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    if (name === "word/document.xml") {
      const lfNameLen = buffer.readUInt16LE(localOffset + 26);
      const lfExtraLen = buffer.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + lfNameLen + lfExtraLen;
      const slice = buffer.subarray(start, start + compSize);
      const raw = method === 8 ? zlib.inflateRawSync(slice) : slice;
      return raw.toString("utf8");
    }
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return "";
}

function extractTextFromDocxNode(xmlChunk: string): string {
  const parts: string[] = [];
  const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = tRegex.exec(xmlChunk)) !== null) {
    parts.push(
      m[1]
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
    );
  }
  return parts.join("").replace(/\s+/g, " ").trim();
}

export function extractDocxStructuredPages(buffer: Buffer): RichDocumentPage[] {
  const xml = readDocxXmlFromZip(buffer);
  if (!xml) {
    const plain = extractDocxText(buffer);
    if (!plain.trim()) return [];
    return [
      {
        pageNumber: 1,
        blocks: plain
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((text) => ({ type: "paragraph" as const, text })),
      },
    ];
  }

  const blocks: RichDocumentBlock[] = [];
  const tokenRegex = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/g;
  let m: RegExpExecArray | null;

  while ((m = tokenRegex.exec(xml)) !== null) {
    const chunk = m[0];
    if (chunk.startsWith("<w:tbl")) {
      const rows: RichTableCell[][] = [];
      let maxCols = 0;
      const trRegex = /<w:tr\b[\s\S]*?<\/w:tr>/g;
      let trM: RegExpExecArray | null;
      let rIdx = 0;
      while ((trM = trRegex.exec(chunk)) !== null) {
        const rowCells: RichTableCell[] = [];
        const tcRegex = /<w:tc\b[\s\S]*?<\/w:tc>/g;
        let tcM: RegExpExecArray | null;
        while ((tcM = tcRegex.exec(trM[0])) !== null) {
          const tcXml = tcM[0];
          const text = extractTextFromDocxNode(tcXml);
          const spanM = tcXml.match(/<w:gridSpan\s+w:val="(\d+)"/);
          const colSpan = spanM ? parseInt(spanM[1], 10) : 1;
          const shdM = tcXml.match(/<w:shd\b[^>]*w:fill="([0-9A-Fa-f]{6})"/);
          const bgHex =
            shdM && shdM[1].toUpperCase() !== "FFFFFF"
              ? `#${shdM[1].toUpperCase()}`
              : undefined;
          const bold = /<w:b\b(?![^>]*w:val="false")/.test(tcXml);
          rowCells.push({
            text,
            ...(colSpan > 1 ? { colSpan } : {}),
            ...(bgHex || rIdx === 0 ? { shaded: Boolean(bgHex) } : {}),
            ...(bgHex ? { bgHex } : {}),
            ...(bold ? { bold: true } : {}),
          });
        }
        if (rowCells.some((c) => c.text.length > 0)) {
          maxCols = Math.max(
            maxCols,
            rowCells.reduce((acc, c) => acc + (c.colSpan || 1), 0)
          );
          rows.push(rowCells);
          rIdx++;
        }
      }
      if (rows.length > 0 && maxCols > 0) {
        blocks.push({
          type: "rich_table",
          colWidths: new Array(maxCols).fill(Math.round(100 / maxCols)),
          rows,
        });
      }
      continue;
    }

    const text = extractTextFromDocxNode(chunk);
    if (!text) continue;
    const isHeading =
      /<w:pStyle\s+w:val="Heading/i.test(chunk) ||
      (/^\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ]/.test(text) && text.length <= 90);
    const isCentered = /<w:jc\s+w:val="center"/i.test(chunk);
    const isBold = /<w:b\b(?![^>]*w:val="false")/.test(chunk);

    if (isHeading) {
      blocks.push({
        type: "section_bar",
        title: text,
        bgHex: "#143F6B",
        textHex: "#FFFFFF",
      });
    } else if (isCentered && blocks.length < 5) {
      blocks.push({
        type: "styled_heading",
        text,
        level: isBold ? "title" : "subtitle",
        align: "center",
      });
    } else {
      blocks.push({
        type: "paragraph",
        text,
        ...(isBold ? { bold: true } : {}),
      });
    }
  }

  return blocks.length > 0 ? [{ pageNumber: 1, blocks }] : [];
}
