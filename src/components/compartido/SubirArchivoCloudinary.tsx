"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  CloudUpload,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

interface SubirArchivoCloudinaryProps {
  isEs: boolean;
  label?: string;
  accept?: string;
  folder?: string;
  currentUrl?: string;
  /** Cuando es true, sube videos cortos (.mp4/.webm) directo a Cloudflare R2 en vez de Bunny Stream para fondos <video loop> */
  preferDirectFile?: boolean;
  onUploaded: (result: {
    url: string;
    duration?: number | null;
    thumbnailUrl?: string | null;
  }) => void;
}

function encodeBase64Utf8(value: string): string {
  try {
    return btoa(unescape(encodeURIComponent(value)));
  } catch {
    return btoa(value);
  }
}

function isVideoFile(file: File): boolean {
  if (file.type.toLowerCase().startsWith("video/")) return true;
  return /\.(mp4|mov|webm|m4v|avi|mkv)$/i.test(file.name);
}

function readLocalMediaDuration(file: File): Promise<number | null> {
  if (
    typeof window === "undefined" ||
    (!file.type.startsWith("video/") && !file.type.startsWith("audio/"))
  ) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const el = document.createElement(
      file.type.startsWith("video/") ? "video" : "audio"
    );
    const timer = setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    }, 3000);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      clearTimeout(timer);
      const dur =
        Number.isFinite(el.duration) && el.duration > 0
          ? Math.round(el.duration)
          : null;
      URL.revokeObjectURL(objectUrl);
      resolve(dur);
    };
    el.onerror = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    el.src = objectUrl;
  });
}

const DIRECT_SERVER_LIMIT_BYTES = 4 * 1024 * 1024; // 4 MB (respeta el límite de 4.5 MB de Vercel; archivos mayores van directo a R2)

export function SubirArchivoCloudinary({
  isEs,
  label,
  accept = "video/*,audio/*,application/pdf,image/*",
  folder = "love-heals-effect/recursos",
  currentUrl,
  preferDirectFile = false,
  onUploaded,
}: SubirArchivoCloudinaryProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [uploadedName, setUploadedName] = useState("");

  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeAbortRef = useRef<(() => void) | null>(null);
  const cancelledRef = useRef(false);
  const pendingBunnyVideoIdRef = useRef<string | null>(null);
  const sessionUploadedUrlRef = useRef<string | null>(null);

  const resetFileInput = () => {
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const cleanupRemoteMedia = (params: { url?: string | null; videoId?: string | null }) => {
    const cleanUrl = String(params.url || "").trim();
    const cleanVid = String(params.videoId || "").trim();
    if (!cleanUrl && !cleanVid) return;
    void fetch("/api/media/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: cleanUrl || undefined, videoId: cleanVid || undefined }),
    }).catch(() => undefined);
  };

  const handleCancelUpload = () => {
    cancelledRef.current = true;
    activeAbortRef.current?.();
    activeAbortRef.current = null;

    if (pendingBunnyVideoIdRef.current) {
      cleanupRemoteMedia({ videoId: pendingBunnyVideoIdRef.current });
      pendingBunnyVideoIdRef.current = null;
    }

    setUploading(false);
    setProgress(0);
    setError("");
    setStatusNote(isEs ? "Subida cancelada." : "Upload canceled.");
    resetFileInput();
  };

  const handleRemoveUploaded = () => {
    // Si el archivo se subió en esta sesión o es de nuestra nube R2/Bunny, limpiarlo en segundo plano
    const targetUrl = sessionUploadedUrlRef.current || currentUrl || "";
    if (
      targetUrl &&
      (targetUrl.includes("r2.dev") || targetUrl.includes("iframe.mediadelivery.net/embed/"))
    ) {
      cleanupRemoteMedia({ url: targetUrl });
    }
    sessionUploadedUrlRef.current = null;
    setUploadedName("");
    setError("");
    setStatusNote(isEs ? "Archivo quitado." : "File removed.");
    resetFileInput();
    onUploaded({ url: "", duration: null, thumbnailUrl: null });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    cancelledRef.current = false;
    pendingBunnyVideoIdRef.current = null;
    setError("");
    setStatusNote("");
    setUploading(true);
    setProgress(6);

    const fetchCtrl = new AbortController();
    activeAbortRef.current = () => fetchCtrl.abort();

    try {
      const localDurationPromise = readLocalMediaDuration(file);

      // Si había un archivo recién subido en esta misma ventana y lo está reemplazando, limpiamos el anterior
      const prevSessionUrl = sessionUploadedUrlRef.current;

      // 1. Imágenes, portadas, PDFs, audios (o videos directos <= 4 MB) -> POST /api/media/upload (mismo origen = cero errores CORS y progreso real)
      if ((!isVideoFile(file) || preferDirectFile) && file.size <= DIRECT_SERVER_LIMIT_BYTES) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", folder);

        const serverRes = await new Promise<any>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          activeAbortRef.current = () => xhr.abort();
          xhr.open("POST", "/api/media/upload");
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setProgress(Math.max(8, Math.round((ev.loaded / ev.total) * 100)));
            }
          };
          xhr.onload = () => {
            try {
              const json = JSON.parse(xhr.responseText || "{}");
              if (xhr.status >= 200 && xhr.status < 300 && json.ok && json.url) {
                resolve(json);
              } else {
                reject(new Error(json?.error || "No se pudo subir el archivo."));
              }
            } catch {
              reject(new Error("Respuesta inválida del servidor al subir."));
            }
          };
          xhr.onerror = () => reject(new Error("Error de red al subir el archivo."));
          xhr.onabort = () => reject(new Error("__ABORTED__"));
          xhr.send(formData);
        });

        const localDuration = await localDurationPromise;
        if (prevSessionUrl && prevSessionUrl !== serverRes.url) {
          cleanupRemoteMedia({ url: prevSessionUrl });
        }
        sessionUploadedUrlRef.current = serverRes.url;
        setUploadedName(file.name);
        onUploaded({
          url: serverRes.url,
          duration: serverRes.duration || localDuration || null,
        });
        resetFileInput();
        return;
      }

      // 2. Videos (Bunny Stream TUS o R2 directo si preferDirectFile=true) o archivos mayores a 4 MB hacia R2
      const directParam = preferDirectFile ? "&preferDirect=1" : "";
      const [localDuration, sigRes] = await Promise.all([
        localDurationPromise,
        fetch(
          `/api/media/upload?folder=${encodeURIComponent(folder)}&fileName=${encodeURIComponent(file.name)}&contentType=${encodeURIComponent(file.type || "application/octet-stream")}&title=${encodeURIComponent(file.name.replace(/\.[^.]+$/, ""))}${directParam}`,
          { signal: fetchCtrl.signal }
        ),
      ]);
      const sig = await sigRes.json();
      if (!sigRes.ok || !sig.ok) {
        throw new Error(sig.error || "No se pudo autorizar la subida.");
      }

      if (sig.provider === "bunny") {
        pendingBunnyVideoIdRef.current = String(sig.videoId);
        const uploadMetadata = `filename ${encodeBase64Utf8(file.name)},filetype ${encodeBase64Utf8(file.type || "video/mp4")}`;
        const createRes = await fetch(sig.tusEndpoint, {
          method: "POST",
          signal: fetchCtrl.signal,
          headers: {
            AuthorizationSignature: sig.signature,
            AuthorizationExpire: String(sig.expirationTime),
            VideoId: sig.videoId,
            LibraryId: String(sig.libraryId),
            "Tus-Resumable": "1.0.0",
            "Upload-Length": String(file.size),
            "Upload-Metadata": uploadMetadata,
          },
        });
        if (!createRes.ok) {
          throw new Error("Bunny Stream no pudo iniciar la carga del video.");
        }
        const rawLoc = createRes.headers.get("Location") || "";
        const uploadTarget = rawLoc.startsWith("http")
          ? rawLoc
          : `https://video.bunnycdn.com${rawLoc}`;

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          activeAbortRef.current = () => xhr.abort();
          xhr.open("PATCH", uploadTarget);
          xhr.setRequestHeader("AuthorizationSignature", sig.signature);
          xhr.setRequestHeader("AuthorizationExpire", String(sig.expirationTime));
          xhr.setRequestHeader("VideoId", sig.videoId);
          xhr.setRequestHeader("LibraryId", String(sig.libraryId));
          xhr.setRequestHeader("Tus-Resumable", "1.0.0");
          xhr.setRequestHeader("Upload-Offset", "0");
          xhr.setRequestHeader("Content-Type", "application/offset+octet-stream");
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setProgress(Math.max(8, Math.round((ev.loaded / ev.total) * 100)));
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`Error subiendo video a Bunny Stream (${xhr.status})`));
            }
          };
          xhr.onerror = () => reject(new Error("Error de red al subir el video."));
          xhr.onabort = () => reject(new Error("__ABORTED__"));
          xhr.send(file);
        });

        pendingBunnyVideoIdRef.current = null;
        if (prevSessionUrl && prevSessionUrl !== sig.embedUrl) {
          cleanupRemoteMedia({ url: prevSessionUrl });
        }
        sessionUploadedUrlRef.current = sig.embedUrl;
        setUploadedName(file.name);
        onUploaded({
          url: sig.embedUrl,
          duration: localDuration,
          thumbnailUrl: sig.thumbnailUrl || null,
        });
        resetFileInput();
        return;
      }

      if (sig.provider === "r2") {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          activeAbortRef.current = () => xhr.abort();
          xhr.open("PUT", sig.uploadUrl);
          xhr.setRequestHeader(
            "Content-Type",
            sig.contentType || file.type || "application/octet-stream"
          );
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              setProgress(Math.max(8, Math.round((ev.loaded / ev.total) * 100)));
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve();
            } else {
              reject(new Error(`Error subiendo archivo a Cloudflare R2 (${xhr.status})`));
            }
          };
          xhr.onerror = () =>
            reject(
              new Error(
                "No se pudo conectar directo a R2 (verifica CORS del bucket o intenta con un archivo menor a 45 MB)."
              )
            );
          xhr.onabort = () => reject(new Error("__ABORTED__"));
          xhr.send(file);
        });

        if (prevSessionUrl && prevSessionUrl !== sig.publicUrl) {
          cleanupRemoteMedia({ url: prevSessionUrl });
        }
        sessionUploadedUrlRef.current = sig.publicUrl;
        setUploadedName(file.name);
        onUploaded({
          url: sig.publicUrl,
          duration: localDuration,
        });
        resetFileInput();
        return;
      }
    } catch (err: any) {
      if (
        cancelledRef.current ||
        err?.name === "AbortError" ||
        err?.message === "__ABORTED__"
      ) {
        return;
      }
      if (pendingBunnyVideoIdRef.current) {
        cleanupRemoteMedia({ videoId: pendingBunnyVideoIdRef.current });
        pendingBunnyVideoIdRef.current = null;
      }
      setError(
        err?.message ||
        (isEs ? "No se pudo subir el archivo." : "Could not upload file.")
      );
      resetFileInput();
    } finally {
      activeAbortRef.current = null;
      if (!cancelledRef.current) {
        setUploading(false);
      }
    }
  };

  const hasCurrentFile = Boolean(
    uploadedName ||
    (currentUrl &&
      currentUrl.trim() &&
      !currentUrl.startsWith("/img/"))
  );

  return (
    <div className="space-y-2 rounded-2xl border border-dashed border-[#239BA2]/35 bg-[#F4FBF9] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-[#261C14]">
            {label ||
              (isEs
                ? "Subir video, audio, imagen o PDF propio"
                : "Upload video, audio, image or PDF")}
          </p>
          <p className="text-[11px] text-[#261C14]/60">
            {isEs
              ? "Se reproducirá dentro de Love Heals Effect sin salir a páginas externas."
              : "Plays directly inside Love Heals Effect without external redirects."}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {uploading ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-3.5 py-2 text-xs font-bold text-white shadow-sm">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>{progress}%</span>
              </span>
              <button
                type="button"
                onClick={handleCancelUpload}
                className="inline-flex items-center gap-1 rounded-full bg-[#FCECEE] px-3 py-2 text-xs font-bold text-[#C94A6A] ring-1 ring-[#C94A6A]/25 transition hover:bg-[#C94A6A] hover:text-white active:scale-95"
              >
                <X className="h-3.5 w-3.5" />
                <span>{isEs ? "Cancelar" : "Cancel"}</span>
              </button>
            </>
          ) : (
            <>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#239BA2] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#1b7f85] active:scale-95">
                {hasCurrentFile ? (
                  <RefreshCw className="h-3.5 w-3.5" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" />
                )}
                <span>
                  {hasCurrentFile
                    ? isEs
                      ? "Cambiar archivo"
                      : "Replace file"
                    : isEs
                      ? "Elegir archivo"
                      : "Choose file"}
                </span>
                <input
                  ref={inputRef}
                  type="file"
                  accept={accept}
                  disabled={uploading}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {hasCurrentFile && (
                <button
                  type="button"
                  onClick={handleRemoveUploaded}
                  title={isEs ? "Quitar archivo subido" : "Remove uploaded file"}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#C94A6A] ring-1 ring-[#C94A6A]/25 transition hover:bg-[#FCECEE] active:scale-95"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{isEs ? "Quitar" : "Remove"}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#239BA2]/15">
          <div
            className="h-full rounded-full bg-[#239BA2] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {hasCurrentFile && !uploading && (
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#239BA2]">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {uploadedName
              ? `${isEs ? "Archivo cargado:" : "Uploaded:"} ${uploadedName}`
              : isEs
                ? "Archivo listo en la nube"
                : "File ready in cloud storage"}
          </span>
        </p>
      )}

      {statusNote && !uploading && !hasCurrentFile && !error && (
        <p className="text-[11px] font-medium text-[#261C14]/55">{statusNote}</p>
      )}

      {error && <p className="text-[11px] font-semibold text-[#C94A6A]">{error}</p>}
    </div>
  );
}
