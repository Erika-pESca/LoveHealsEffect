"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Loader2,
  Maximize2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

export interface DocumentItem {
  id?: number | string;
  titulo: string;
  tipo: string;
  fecha: string;
  notas?: string;
  archivoNombre?: string;
  archivoRuta?: string;
  mimeType?: string;
  sizeBytes?: number;
  resumenExtraido?: string;
  hallazgosClave?: string[];
  storageProvider?: string;
}

interface DocumentCardsListProps {
  documents: DocumentItem[];
  emptyText: string;
  onDelete: (index: number) => void;
  t: (es: string, en: string) => string;
}

function formatSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function getAccessibleDocUrl(doc: DocumentItem, download = false): string {
  const raw = doc.archivoRuta || "";
  if (!raw) return "";
  if (raw.startsWith("https://res.cloudinary.com/")) {
    const name = doc.archivoNombre || doc.titulo || "documento";
    return `/api/documentos/cloud?url=${encodeURIComponent(raw)}&name=${encodeURIComponent(name)}${
      download ? "&download=1" : ""
    }`;
  }
  if (download && raw.startsWith("/api/documentos/")) {
    return `${raw}?download=1`;
  }
  return raw;
}

function isImageDoc(doc: DocumentItem): boolean {
  if (doc.mimeType?.startsWith("image/")) return true;
  return /\.(jpg|jpeg|png|webp|gif)$/i.test(
    `${doc.archivoNombre || ""} ${doc.archivoRuta || ""}`
  );
}

function isPdfDoc(doc: DocumentItem): boolean {
  if (doc.mimeType === "application/pdf") return true;
  return /\.pdf$/i.test(`${doc.archivoNombre || ""} ${doc.archivoRuta || ""}`);
}

function isDocxDoc(doc: DocumentItem): boolean {
  if (
    doc.mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return true;
  }
  return /\.docx$/i.test(`${doc.archivoNombre || ""} ${doc.archivoRuta || ""}`);
}

function matchesDocCategory(doc: DocumentItem, filter: string): boolean {
  if (filter === "todos") return true;
  const tipo = (doc.tipo || "").toLowerCase();
  if (filter === "receta")
    return tipo.includes("receta") || tipo.includes("nota") || tipo.includes("indicac");
  if (filter === "lab") return tipo.includes("lab");
  if (filter === "imagen") return tipo.includes("imagen") || tipo.includes("patolog");
  return true;
}

async function extractDocxParagraphsInBrowser(buf: ArrayBuffer): Promise<string[]> {
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);
  const minEocd = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= minEocd; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Invalid docx zip");

  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const cdEnd = Math.min(bytes.length, cdOffset + cdSize);
  const decoder = new TextDecoder("utf-8");

  let pos = cdOffset;
  while (pos + 46 <= cdEnd) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localOffset = view.getUint32(pos + 42, true);
    const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));

    if (entryName === "word/document.xml") {
      const lfNameLen = view.getUint16(localOffset + 26, true);
      const lfExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lfNameLen + lfExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compSize);

      let xmlText = "";
      if (method === 0) {
        xmlText = decoder.decode(slice);
      } else if (method === 8 && typeof DecompressionStream !== "undefined") {
        const ds = new DecompressionStream("deflate-raw");
        const stream = new Blob([slice]).stream().pipeThrough(ds);
        const decompressed = await new Response(stream).arrayBuffer();
        xmlText = decoder.decode(decompressed);
      } else {
        throw new Error("Unsupported compression");
      }

      const xmlDoc = new DOMParser().parseFromString(xmlText, "application/xml");
      const pNodes = Array.from(xmlDoc.getElementsByTagName("w:p"));
      const lines: string[] = [];
      for (const p of pNodes) {
        const tNodes = Array.from(p.getElementsByTagName("w:t"));
        const text = tNodes.map((n) => n.textContent || "").join("").trim();
        if (text) lines.push(text);
      }
      return lines;
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  throw new Error("word/document.xml not found");
}

function OriginalDocxViewer({
  url,
  title,
  heightClass,
  t,
}: {
  url: string;
  title: string;
  heightClass: string;
  t: (es: string, en: string) => string;
}) {
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fallbackHtml, setFallbackHtml] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFallbackHtml(false);
    setParagraphs([]);

    async function loadDocx() {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("fetch failed");
        const buf = await res.arrayBuffer();
        const lines = await extractDocxParagraphsInBrowser(buf);
        if (!cancelled) {
          setParagraphs(lines);
        }
      } catch {
        if (!cancelled) setFallbackHtml(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDocx();
    return () => {
      cancelled = true;
    };
  }, [url]);

  if (fallbackHtml) {
    const iframeSrc = url.startsWith("http")
      ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(url)}`
      : `${url}?preview=html`;
    return (
      <iframe
        src={iframeSrc}
        title={title}
        className={`w-full rounded-lg border border-stone-200 bg-white ${heightClass}`}
      />
    );
  }

  return (
    <div
      className={`relative w-full overflow-auto rounded-lg border border-stone-200 bg-stone-100 p-4 ${heightClass}`}
    >
      {loading ? (
        <div className="flex h-full flex-col items-center justify-center gap-2 text-xs font-medium text-stone-600">
          <Loader2 className="h-5 w-5 animate-spin text-stone-700" />
          <span>{t("Cargando documento...", "Loading document...")}</span>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl rounded-lg border border-stone-200 bg-white p-6 text-xs leading-relaxed text-stone-800 shadow-2xs space-y-2.5">
          {paragraphs.length === 0 ? (
            <p className="text-stone-500">
              {t("Documento sin texto extraíble.", "Document has no extractable text.")}
            </p>
          ) : (
            paragraphs.map((line, idx) => <p key={idx}>{line}</p>)
          )}
        </div>
      )}
    </div>
  );
}

function DocumentPreviewBody({
  doc,
  t,
  tall = false,
  fullMode = false,
}: {
  doc: DocumentItem;
  t: (es: string, en: string) => string;
  tall?: boolean;
  fullMode?: boolean;
}) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setZoomed(false);
  }, [doc.archivoRuta]);

  const heightClass = fullMode ? "h-[78vh]" : tall ? "h-[500px]" : "h-[62vh]";
  const accessibleUrl = getAccessibleDocUrl(doc, false);

  if (!doc.archivoRuta) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50 p-6 text-center">
        <FileText className="mx-auto h-8 w-8 text-stone-400" />
        <p className="mt-2 text-sm font-semibold text-stone-800">{doc.titulo}</p>
        <p className="mt-1 text-xs text-stone-500">
          {t(
            "Registro sin archivo digital adjunto.",
            "Record without an attached digital file."
          )}
        </p>
      </div>
    );
  }

  if (isImageDoc(doc)) {
    return (
      <div
        className={`relative overflow-auto rounded-lg border border-stone-200 bg-stone-900 p-4 ${
          fullMode ? "h-[78vh]" : ""
        }`}
      >
        {fullMode && (
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="sticky left-2 top-2 z-10 inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 shadow-sm"
          >
            {zoomed ? (
              <ZoomOut className="h-3.5 w-3.5" />
            ) : (
              <ZoomIn className="h-3.5 w-3.5" />
            )}
            <span>
              {zoomed
                ? t("Ajustar a pantalla", "Fit to screen")
                : t("Tamaño original", "Original size")}
            </span>
          </button>
        )}
        <div className="flex min-h-full items-center justify-center">
          <img
            src={accessibleUrl}
            alt={doc.titulo}
            className={
              zoomed
                ? "max-w-none rounded"
                : `w-auto rounded object-contain ${
                    fullMode
                      ? "max-h-[72vh]"
                      : tall
                        ? "max-h-[470px]"
                        : "max-h-[60vh]"
                  }`
            }
          />
        </div>
      </div>
    );
  }

  if (isPdfDoc(doc)) {
    return (
      <iframe
        src={`${accessibleUrl}#view=FitH`}
        title={doc.titulo}
        className={`w-full rounded-lg border border-stone-200 bg-stone-100 ${heightClass}`}
      />
    );
  }

  if (isDocxDoc(doc)) {
    return (
      <OriginalDocxViewer
        url={accessibleUrl}
        title={doc.titulo}
        heightClass={heightClass}
        t={t}
      />
    );
  }

  return (
    <div className="rounded-lg border border-stone-200 bg-stone-50 p-8 text-center">
      <FileText className="mx-auto h-9 w-9 text-stone-400" />
      <p className="mt-2.5 text-sm font-semibold text-stone-800">
        {t(
          "Vista previa no disponible para este formato.",
          "Preview not available for this format."
        )}
      </p>
      <p className="mt-1 text-xs text-stone-500">
        {t(
          "Utiliza el botón Descargar para abrir el archivo original.",
          "Use the Download button to open the original file."
        )}
      </p>
    </div>
  );
}

export function DocumentCardsList({
  documents,
  emptyText,
  onDelete,
  t,
}: DocumentCardsListProps) {
  const [typeFilter, setTypeFilter] = useState("todos");
  const [selectedKey, setSelectedKey] = useState<string | number | null>(null);
  const [mobilePreviewDoc, setMobilePreviewDoc] = useState<DocumentItem | null>(
    null
  );
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    index: number;
    doc: DocumentItem;
  } | null>(null);

  const handleDownload = async (doc: DocumentItem) => {
    if (!doc.archivoRuta || downloadingUrl === doc.archivoRuta) return;
    setDownloadingUrl(doc.archivoRuta);
    const targetUrl = getAccessibleDocUrl(doc, true);
    try {
      const res = await fetch(targetUrl);
      if (!res.ok) throw new Error("download failed");
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = doc.archivoNombre || "documento-clinico";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingUrl(null);
    }
  };

  useEffect(() => {
    if (!pendingDelete) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingDelete(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingDelete]);

  const indexedDocs = useMemo(
    () =>
      documents.map((doc, originalIndex) => ({
        doc,
        originalIndex,
        key: doc.id ?? originalIndex,
      })),
    [documents]
  );

  const filteredDocs = useMemo(
    () =>
      indexedDocs.filter(({ doc }) => matchesDocCategory(doc, typeFilter)),
    [indexedDocs, typeFilter]
  );

  useEffect(() => {
    if (filteredDocs.length === 0) {
      setSelectedKey(null);
      return;
    }
    const stillExists = filteredDocs.some((item) => item.key === selectedKey);
    if (!stillExists) {
      setSelectedKey(filteredDocs[0].key);
    }
  }, [filteredDocs, selectedKey]);

  const activeEntry =
    filteredDocs.find((item) => item.key === selectedKey) ??
    filteredDocs[0] ??
    null;

  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-8 text-center">
        <FolderOpen className="mx-auto h-8 w-8 text-stone-400" />
        <p className="mt-2 text-xs font-medium text-stone-600">{emptyText}</p>
        <p className="mt-1.5 text-[11px] italic text-stone-400">
          {t(
            "Ej: Hemograma_control.pdf, Informe_patologia.docx o foto de tu receta médica.",
            "E.g. Blood_count.pdf, Pathology_report.docx, or photo of your prescription."
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filtros formales por categoría */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-200 pb-3">
        {[
          ["todos", t("Todos", "All")],
          ["receta", t("Recetas e indicaciones", "Prescriptions & notes")],
          ["lab", t("Laboratorios", "Lab results")],
          ["imagen", t("Imagen y patología", "Imaging & pathology")],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTypeFilter(id)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              typeFilter === id
                ? "bg-stone-800 text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        {/* Lista izquierda */}
        <div className="space-y-2.5 lg:col-span-5">
          {filteredDocs.length === 0 && (
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-center text-xs text-stone-500">
              {t(
                "No hay documentos en esta categoría.",
                "No documents in this category."
              )}
            </div>
          )}

          {filteredDocs.map(({ doc: d, originalIndex, key }) => {
            const sizeLabel = formatSize(d.sizeBytes);
            const hasRealFile = Boolean(d.archivoRuta);
            const isSelected = activeEntry?.key === key;
            const summaryText = d.resumenExtraido || d.notas || "";

            return (
              <div
                key={key}
                onClick={() => setSelectedKey(key)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedKey(key);
                  }
                }}
                className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                  isSelected
                    ? "border-teal-700 bg-teal-50/40"
                    : "border-stone-200 bg-white hover:border-stone-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 shrink-0 text-stone-500" />
                      <p className="truncate text-sm font-semibold text-stone-900">
                        {d.titulo}
                      </p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {d.fecha} · {d.tipo}
                      {sizeLabel ? ` · ${sizeLabel}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPendingDelete({ index: originalIndex, doc: d });
                    }}
                    className="shrink-0 text-stone-400 hover:text-rose-700"
                    aria-label={t("Eliminar", "Delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {summaryText && (
                  <div className="mt-2 rounded-md border border-stone-200/80 bg-stone-50 px-2.5 py-2 text-[11px] leading-relaxed text-stone-700">
                    <span className="font-semibold text-stone-800">
                      {d.resumenExtraido
                        ? t("Lectura automática: ", "Auto-extracted: ")
                        : t("Nota: ", "Note: ")}
                    </span>
                    <span className="line-clamp-2">{summaryText}</span>
                  </div>
                )}

                {Array.isArray(d.hallazgosClave) && d.hallazgosClave.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {d.hallazgosClave.slice(0, 4).map((kw, idx) => (
                      <span
                        key={idx}
                        className="rounded border border-stone-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}

                {hasRealFile && (
                  <div className="mt-2.5 flex items-center gap-2 lg:hidden">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedKey(key);
                        setMobilePreviewDoc(d);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t("Ver", "View")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingUrl === d.archivoRuta}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDownload(d);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t("Descargar", "Download")}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Panel derecho de vista previa en escritorio */}
        <div className="hidden lg:block lg:col-span-7">
          {activeEntry ? (
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                    {activeEntry.doc.tipo}
                  </p>
                  <h4 className="mt-0.5 truncate text-base font-bold text-stone-900">
                    {activeEntry.doc.titulo}
                  </h4>
                  <p className="text-xs text-stone-500">
                    {activeEntry.doc.archivoNombre || t("Sin archivo", "No file")} ·{" "}
                    {activeEntry.doc.fecha}
                  </p>
                </div>

                {activeEntry.doc.archivoRuta && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobilePreviewDoc(activeEntry.doc)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>{t("Ampliar", "Expand")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingUrl === activeEntry.doc.archivoRuta}
                      onClick={() => void handleDownload(activeEntry.doc)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-900 disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t("Descargar", "Download")}</span>
                    </button>
                  </div>
                )}
              </div>

              {(activeEntry.doc.resumenExtraido || activeEntry.doc.notas) && (
                <div className="mt-3 space-y-1.5 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
                  {activeEntry.doc.resumenExtraido && (
                    <p>
                      <strong className="font-semibold text-stone-900">
                        {t("Síntesis extraída del archivo: ", "Extracted file summary: ")}
                      </strong>
                      {activeEntry.doc.resumenExtraido}
                    </p>
                  )}
                  {activeEntry.doc.notas && (
                    <p>
                      <strong className="font-semibold text-stone-900">
                        {t("Observaciones registradas: ", "Recorded notes: ")}
                      </strong>
                      {activeEntry.doc.notas}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-3">
                <DocumentPreviewBody doc={activeEntry.doc} t={t} tall />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Modal vista ampliada */}
      {mobilePreviewDoc && mobilePreviewDoc.archivoRuta && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setMobilePreviewDoc(null)}
        >
          <div
            className="flex max-h-[94vh] w-full max-w-6xl flex-col rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-3">
              <div className="min-w-0">
                <h3 className="truncate text-base font-bold text-stone-900">
                  {mobilePreviewDoc.titulo}
                </h3>
                <p className="truncate text-xs text-stone-500">
                  {mobilePreviewDoc.archivoNombre} · {mobilePreviewDoc.fecha}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(mobilePreviewDoc)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t("Descargar", "Download")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobilePreviewDoc(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-stone-200 text-stone-600 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex-1 overflow-hidden">
              <DocumentPreviewBody doc={mobilePreviewDoc} t={t} fullMode />
            </div>
          </div>
        </div>
      )}

      {/* Confirmación formal para eliminar */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setPendingDelete(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-stone-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  {t("Confirmar eliminación", "Confirm deletion")}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-600">
                  {t("Se eliminará el documento", "This will delete")}{" "}
                  <strong className="text-stone-900">
                    “{pendingDelete.doc.titulo}”
                  </strong>
                  . {t("Esta acción no se puede deshacer.", "This action cannot be undone.")}
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700"
              >
                {t("Cancelar", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = pendingDelete.index;
                  setPendingDelete(null);
                  onDelete(idx);
                }}
                className="rounded-md bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {t("Eliminar", "Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
