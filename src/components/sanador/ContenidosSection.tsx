"use client";

import React from "react";
import { Pencil, Play, Plus, Trash2 } from "lucide-react";
import { PrimaryButton } from "@/components/panel/ui";
import { TYPE_META } from "@/components/paciente/types";
import { getResourcePhotoUrl } from "@/components/compartido/ReproductorRecursos";
import { CORAL } from "./types";

interface ContenidosSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  published: any[];
  runAction: (action: string, payload: Record<string, any>, message: string) => Promise<boolean>;
  onPreview?: (item: any) => void;
}

export function ContenidosSection({
  t,
  isEs,
  openSheet,
  published,
  runAction,
  onPreview,
}: ContenidosSectionProps) {
  const audienceLabel = (pub?: string) => {
    if (pub === "paciente") return t("Solo Paciente", "Patient only");
    if (pub === "cuidador") return t("Solo Cuidador", "Caregiver only");
    return t("Paciente y Cuidador", "Patient & Caregiver");
  };

  return (
    <main className="mt-6 space-y-5">
      <div className="animate-fade-in">
        <h2 className="text-3xl font-semibold tracking-[-0.025em] leading-tight text-espresso">
          {t("Mis recursos publicados", "My published resources")}
        </h2>
        <p className="mt-1 text-sm text-espresso/60">
          {t(
            "Sube videos, audios, libros o guías. Tú eliges la categoría y si va para Paciente, Cuidador o ambos (todos gratuitos por ahora).",
            "Upload videos, audio, books or guides. Choose the category and target audience (all free for now)."
          )}
        </p>
      </div>
      <PrimaryButton
        color={CORAL}
        onClick={() => openSheet("publish", { tipo: "video_bam", publico: "ambos", duracion: "15 min" })}
      >
        <Plus className="h-5 w-5" />
        {t("Subir y publicar recurso", "Upload & publish resource")}
      </PrimaryButton>

      <div className="space-y-3">
        {published.length === 0 ? (
          <div className="rounded-[26px] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-bold text-espresso">
              {t("Aún no has publicado recursos", "You haven't published resources yet")}
            </p>
            <p className="mt-1 text-xs text-espresso/60">
              {t(
                "Usa el botón de arriba para subir un video o audio de prueba a Cloudinary y verlo al instante en Paciente o Cuidador.",
                "Use the button above to upload a test video or audio to Cloudinary."
              )}
            </p>
          </div>
        ) : (
          published.map((item) => {
            const meta = TYPE_META[item.tipo_contenido] || TYPE_META.guia_autocuidado;
            const rawImg = String(item.imagen_url || "");
            const isColorBook = item.tipo_contenido === "libro" && rawImg.startsWith("color:");
            const bookColor = isColorBook ? rawImg.slice(6) : "#DC5678";
            const photo = getResourcePhotoUrl(item);
            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 rounded-[26px] bg-white p-3.5 shadow-[0_8px_22px_rgba(80,60,90,0.07)] sm:flex-row sm:items-center"
              >
                {isColorBook ? (
                  <div
                    className="relative flex h-20 w-14 shrink-0 flex-col justify-between overflow-hidden rounded-r-xl rounded-l-xs p-2 text-white shadow-sm"
                    style={{ background: `linear-gradient(135deg, ${bookColor}, ${bookColor}CC 65%, #262322)` }}
                  >
                    <span className="absolute inset-y-0 left-0 w-1 bg-black/25" />
                    <span className="pl-1 text-[7px] font-bold uppercase opacity-80">Libro</span>
                    <span className="line-clamp-2 pl-1 font-serif text-[9px] font-bold leading-tight">
                      {item.titulo_es}
                    </span>
                  </div>
                ) : (
                  <img
                    src={photo}
                    alt={item.titulo_es}
                    className="h-20 w-full shrink-0 rounded-2xl object-cover sm:h-16 sm:w-20"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#FCECEE] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#C94A6A]">
                      {isEs ? meta.es : meta.en}
                    </span>
                    <span className="rounded-full bg-[#EAF6F4] px-2.5 py-0.5 text-[10px] font-bold text-[#239BA2]">
                      {audienceLabel(item.publico_objetivo)}
                    </span>
                    <span className="rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-semibold text-espresso/60">
                      {t("Gratuito", "Free")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold leading-snug text-espresso line-clamp-1">
                    {item.titulo_es}
                  </p>
                  {item.descripcion_es && (
                    <p className="mt-0.5 line-clamp-1 text-xs text-espresso/65">
                      {item.descripcion_es}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                  {onPreview && (
                    <button
                      type="button"
                      onClick={() => onPreview(item)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#261C14] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#239BA2]"
                    >
                      <Play className="h-3 w-3 fill-white" />
                      {t("Probar", "Preview")}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      openSheet("publish", {
                        editId: String(item.id),
                        tipo: item.tipo_contenido || "video_bam",
                        publico: item.publico_objetivo || "ambos",
                        tituloEs: item.titulo_es || "",
                        tituloEn: item.titulo_en || "",
                        url: item.media_url || "",
                        imagenUrl: item.imagen_url || "",
                        duracion: item.duracion || "15 min",
                        nivel: item.nivel || "",
                        desc: item.descripcion_es || "",
                        descEn: item.descripcion_en || "",
                        fecha: item.fecha_evento ? String(item.fecha_evento).slice(0, 16) : "",
                      })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-espresso/70 transition hover:bg-espresso/10"
                    aria-label={t("Editar", "Edit")}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        "delete_content",
                        { id: item.id },
                        t("Recurso eliminado", "Removed")
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FCECEE] text-[#C94A6A] transition hover:bg-[#C94A6A] hover:text-white"
                    aria-label={t("Eliminar", "Delete")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
