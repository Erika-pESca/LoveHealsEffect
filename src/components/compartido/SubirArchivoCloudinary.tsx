"use client";

import React, { useState } from "react";
import { CheckCircle2, CloudUpload, Loader2 } from "lucide-react";

interface SubirArchivoCloudinaryProps {
  isEs: boolean;
  label?: string;
  accept?: string;
  folder?: string;
  currentUrl?: string;
  onUploaded: (result: { url: string; duration?: number | null }) => void;
}

export function SubirArchivoCloudinary({
  isEs,
  label,
  accept = "video/*,audio/*,application/pdf,image/*",
  folder = "love-heals-effect/recursos",
  currentUrl,
  onUploaded,
}: SubirArchivoCloudinaryProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [uploadedName, setUploadedName] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setUploading(true);
    setProgress(5);

    try {
      // 1. Obtener firma segura del servidor
      const sigRes = await fetch(
        `/api/media/upload?folder=${encodeURIComponent(folder)}`
      );
      const sig = await sigRes.json();
      if (!sigRes.ok || !sig.ok) {
        throw new Error(sig.error || "No se pudo autorizar la subida.");
      }

      // 2. Subir directo a Cloudinary con barra de progreso real
      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", sig.apiKey);
      formData.append("timestamp", String(sig.timestamp));
      formData.append("folder", sig.folder);
      formData.append("signature", sig.signature);

      const result = await new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open(
          "POST",
          `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`
        );
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setProgress(Math.max(8, Math.round((ev.loaded / ev.total) * 100)));
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && json.secure_url) {
              resolve(json);
            } else {
              reject(new Error(json?.error?.message || "Error en Cloudinary"));
            }
          } catch {
            reject(new Error("Respuesta inválida de Cloudinary"));
          }
        };
        xhr.onerror = () => reject(new Error("Error de red al subir el archivo"));
        xhr.send(formData);
      });

      setUploadedName(file.name);
      onUploaded({
        url: result.secure_url,
        duration: result.duration || null,
      });
    } catch (err: any) {
      setError(
        err?.message ||
          (isEs ? "No se pudo subir el archivo." : "Could not upload file.")
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border border-dashed border-[#239BA2]/35 bg-[#F4FBF9] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#261C14]">
            {label ||
              (isEs
                ? "Subir video, audio o PDF propio (Cloudinary)"
                : "Upload video, audio or PDF (Cloudinary)")}
          </p>
          <p className="text-[11px] text-[#261C14]/60">
            {isEs
              ? "Se reproducirá dentro de Love Heals Effect sin salir a páginas externas."
              : "Plays directly inside Love Heals Effect without external redirects."}
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#239BA2] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#1b7f85] active:scale-95">
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CloudUpload className="h-3.5 w-3.5" />
          )}
          <span>
            {uploading
              ? `${progress}%`
              : isEs
                ? "Elegir archivo"
                : "Choose file"}
          </span>
          <input
            type="file"
            accept={accept}
            disabled={uploading}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {uploading && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#239BA2]/15">
          <div
            className="h-full rounded-full bg-[#239BA2] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {(uploadedName || (currentUrl && currentUrl.includes("cloudinary.com"))) &&
        !uploading && (
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#239BA2]">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {uploadedName
                ? `${isEs ? "Subido:" : "Uploaded:"} ${uploadedName}`
                : isEs
                  ? "Archivo listo en Cloudinary"
                  : "File ready on Cloudinary"}
            </span>
          </p>
        )}

      {error && <p className="text-[11px] font-semibold text-[#C94A6A]">{error}</p>}
    </div>
  );
}
