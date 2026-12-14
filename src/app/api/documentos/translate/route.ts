import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import {
  getMimeTypeFromFilename,
  getSessionFromRequest,
  getUploadsDir,
  resolveUserFichaId,
} from "@/lib/local-documents";
import { downloadBufferFromR2 } from "@/lib/almacenamiento-nube";
import { extractDocumentFullText } from "@/lib/lector-documentos";
import {
  extractDocxStructuredPages,
  extractPdfStructuredPages,
  type RichDocumentBlock,
  type RichDocumentPage,
} from "@/lib/formato-documento-bilingue";
import { detectRecordTextLanguage } from "@/lib/registros-bilingues";
import { traducirLista } from "@/lib/traductor";

export const dynamic = "force-dynamic";

export type { RichDocumentBlock, RichDocumentPage };

function isPureNonTranslatableCell(raw: string): boolean {
  const s = (raw || "").trim();
  if (!s || s.length < 2) return true;
  if (
    /^[\d\s.,:%$+\-/·•()[\]|<>]+$/.test(s) ||
    /^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$/.test(s) ||
    /^[A-Z]{1,4}-\d{2,}/i.test(s) ||
    /^https?:\/\//i.test(s)
  ) {
    return true;
  }
  return false;
}

function collectSampleTextFromPages(pages: RichDocumentPage[]): string {
  const parts: string[] = [];
  for (const p of pages) {
    for (const b of p.blocks) {
      if (b.type === "styled_heading") parts.push(b.text);
      else if (b.type === "section_bar") parts.push(b.title);
      else if (b.type === "paragraph") parts.push(b.text);
      else if (b.type === "rich_table") {
        for (const row of b.rows) {
          for (const c of row) {
            if (c.text) parts.push(c.text);
          }
        }
      }
      if (parts.join(" ").length > 1000) return parts.join(" ");
    }
  }
  return parts.join(" ");
}

async function translateStructuredPages(
  pages: RichDocumentPage[],
  sourceLang: "en" | "es",
  targetLang: "en" | "es"
): Promise<RichDocumentPage[]> {
  if (sourceLang === targetLang || pages.length === 0) return pages;

  const cloned: RichDocumentPage[] = JSON.parse(JSON.stringify(pages));
  const uniqueStrings: string[] = [];
  const indexByStr = new Map<string, number>();
  const bindings: Array<{ strIdx: number; apply: (tr: string) => void }> = [];

  const enqueue = (text: string, apply: (tr: string) => void) => {
    const clean = (text || "").trim();
    if (isPureNonTranslatableCell(clean)) return;
    let idx = indexByStr.get(clean);
    if (idx === undefined) {
      idx = uniqueStrings.length;
      uniqueStrings.push(clean);
      indexByStr.set(clean, idx);
    }
    bindings.push({ strIdx: idx, apply });
  };

  for (const page of cloned) {
    for (const block of page.blocks) {
      if (block.type === "styled_heading") {
        enqueue(block.text, (tr) => {
          block.text = tr;
        });
      } else if (block.type === "section_bar") {
        enqueue(block.title, (tr) => {
          block.title = tr;
        });
      } else if (block.type === "rich_table") {
        for (const row of block.rows) {
          for (const cell of row) {
            enqueue(cell.text, (tr) => {
              cell.text = tr;
            });
          }
        }
      } else if (block.type === "paragraph") {
        enqueue(block.text, (tr) => {
          block.text = tr;
        });
      } else if (block.type === "bullets") {
        block.items.forEach((item, idx) => {
          enqueue(item, (tr) => {
            block.items[idx] = tr;
          });
        });
      } else if (block.type === "footer") {
        enqueue(block.leftText, (tr) => {
          block.leftText = tr;
        });
        if (block.rightText) {
          enqueue(block.rightText, (tr) => {
            block.rightText = tr;
          });
        }
      }
    }
  }

  if (uniqueStrings.length > 0) {
    const solved = await traducirLista(uniqueStrings, sourceLang, targetLang);
    for (const b of bindings) {
      const tr = (solved[b.strIdx] || "").trim();
      if (tr) b.apply(tr);
    }
  }

  return cloned;
}

function buildFallbackPagesFromPlainText(fullText: string): RichDocumentPage[] {
  const clean = fullText.trim();
  if (!clean) return [];
  const withBreaks = clean.replace(
    /\s+(?=\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ]{3,})/g,
    "\n"
  );
  const blocks: RichDocumentBlock[] = [];
  for (const rawLine of withBreaks.split(/\n+/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const secMatch = line.match(/^(\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ\s/()-]{3,55})(?:\s+([\s\S]+))?$/);
    if (secMatch && secMatch[1] === secMatch[1].toUpperCase()) {
      blocks.push({
        type: "section_bar",
        title: secMatch[1].trim(),
        bgHex: "#143F6B",
        textHex: "#FFFFFF",
      });
      if (secMatch[2]?.trim()) {
        blocks.push({ type: "paragraph", text: secMatch[2].trim() });
      }
    } else {
      blocks.push({ type: "paragraph", text: line });
    }
  }
  return blocks.length > 0 ? [{ pageNumber: 1, blocks }] : [];
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "No autorizado" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawUrl = String(body.archivoRuta || "").trim();
    const fileName = String(
      body.archivoNombre || body.titulo || "documento.pdf"
    ).trim();
    const mimeType = String(
      body.mimeType || getMimeTypeFromFilename(fileName)
    ).trim();
    const targetLang: "en" | "es" = body.targetLang === "es" ? "es" : "en";

    if (!rawUrl) {
      return NextResponse.json(
        { ok: false, error: "Ruta de documento requerida" },
        { status: 400 }
      );
    }

    let buffer: Buffer | null = null;

    if (rawUrl.startsWith("r2-private://")) {
      const key = rawUrl.slice("r2-private://".length).replace(/^\/+/, "");
      if (session.rol === "paciente" || session.rol === "cuidador") {
        const fichaId = await resolveUserFichaId(session);
        if (!fichaId || !key.startsWith(`ficha-${fichaId}/`)) {
          return NextResponse.json(
            { ok: false, error: "No autorizado para ver este documento." },
            { status: 403 }
          );
        }
      }
      const dl = await downloadBufferFromR2({ bucketType: "private", key });
      buffer = dl.buffer;
    } else if (rawUrl.startsWith("/api/documentos/")) {
      const parts = rawUrl.split("?")[0].split("/").filter(Boolean);
      const fichaId = Number(parts[2] || 0);
      const storedName = decodeURIComponent(parts[3] || "");
      if (session.rol === "paciente" || session.rol === "cuidador") {
        const ownFichaId = await resolveUserFichaId(session);
        if (!ownFichaId || Number(ownFichaId) !== fichaId) {
          return NextResponse.json(
            { ok: false, error: "No autorizado para ver este documento." },
            { status: 403 }
          );
        }
      }
      if (fichaId && storedName) {
        const filePath = path.join(
          getUploadsDir(fichaId),
          path.basename(storedName)
        );
        buffer = await fs.readFile(filePath);
      }
    } else if (/^https?:\/\//i.test(rawUrl)) {
      const upstream = await fetch(rawUrl);
      if (upstream.ok) {
        buffer = Buffer.from(await upstream.arrayBuffer());
      }
    }

    if (!buffer) {
      return NextResponse.json(
        { ok: false, error: "No se pudo leer el archivo original." },
        { status: 404 }
      );
    }

    const lowerName = fileName.toLowerCase();
    let pages: RichDocumentPage[] = [];

    if (mimeType === "application/pdf" || lowerName.endsWith(".pdf")) {
      pages = extractPdfStructuredPages(buffer);
    } else if (
      lowerName.endsWith(".docx") ||
      mimeType.includes("wordprocessingml")
    ) {
      pages = extractDocxStructuredPages(buffer);
    }

    if (pages.length === 0) {
      const fullText = await extractDocumentFullText(
        buffer,
        fileName,
        mimeType,
        targetLang
      );
      pages = buildFallbackPagesFromPlainText(fullText);
    }

    const sampleText = collectSampleTextFromPages(pages);
    const detected = detectRecordTextLanguage(sampleText);
    const sourceLang: "en" | "es" =
      detected === "neutral"
        ? targetLang === "en"
          ? "es"
          : "en"
        : detected;

    const translatedPages = await translateStructuredPages(
      pages,
      sourceLang,
      targetLang
    );

    return NextResponse.json({
      ok: true,
      sourceLang,
      targetLang,
      pages: translatedPages,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error traduciendo el documento." },
      { status: 500 }
    );
  }
}
