"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Headphones, Pencil, Play, Plus, Sparkles, Trash2, Video } from "lucide-react";
import { TYPE_META } from "@/components/paciente/types";
import { getResourcePhotoUrl } from "@/components/compartido/ReproductorRecursos";

interface ContenidosSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  published: any[];
  runAction: (action: string, payload: Record<string, any>, message: string) => Promise<boolean>;
  onPreview?: (item: any) => void;
}

type FilterKey = "todos" | "audio" | "lectura" | "video" | "encuentros";

function matchesFilter(tipo: string, filter: FilterKey): boolean {
  if (filter === "todos") return true;
  if (filter === "audio") {
    return ["meditacion_audio", "musicoterapia", "spotify", "podcast"].includes(tipo);
  }
  if (filter === "lectura") {
    return ["libro", "libro_pdf", "guia_pdf", "guia_autocuidado"].includes(tipo);
  }
  if (filter === "video") {
    return ["video_bam", "tapping_eft"].includes(tipo);
  }
  if (filter === "encuentros") {
    return ["workshop", "love_circle"].includes(tipo);
  }
  return true;
}

export function ContenidosSection({
  t,
  isEs,
  openSheet,
  published,
  runAction,
  onPreview,
}: ContenidosSectionProps) {
  const [filter, setFilter] = useState<FilterKey>("todos");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const audienceLabel = (pub?: string) => {
    if (pub === "paciente") return t("Solo Paciente", "Patient only");
    if (pub === "cuidador") return t("Solo Cuidador", "Caregiver only");
    return t("Paciente y Cuidador", "Patient & Caregiver");
  };

  const filtered = useMemo(
    () => published.filter((item) => matchesFilter(item.tipo_contenido || "", filter)),
    [published, filter]
  );

  const filters: Array<{ id: FilterKey; label: string }> = [
    { id: "todos", label: t("Todos", "All") },
    { id: "audio", label: t("Meditación y audio", "Meditation & audio") },
    { id: "lectura", label: t("Libros y guías", "Books & guides") },
    { id: "video", label: t("Movimiento BAM", "BAM movement") },
    { id: "encuentros", label: t("Círculos / talleres", "Circles / workshops") },
  ];

  const openNew = () =>
    openSheet("publish", { tipo: "video_bam", publico: "ambos", duracion: "15 min" });

  return (
    <main className="mt-6 space-y-6 pb-20 text-[#1E192B]">
      {/* Cabecera limpia con botón proporcionado */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#1E192B]">
            {isEs ? "Mis " : "My "}
            <span className="font-serif font-normal italic text-[#ec3657]">
              {isEs ? "recursos publicados" : "published resources"}
            </span>
          </h2>
          <p className="mt-1 text-sm text-[#1E192B]/60">
            {t(
              "Organiza tus meditaciones, lecturas, videos y guías disponibles para pacientes y cuidadores.",
              "Manage your meditations, readings, videos and guides for patients and caregivers."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-[#c42342] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#4c0eb3] active:scale-[0.98] sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>{t("Publicar recurso", "Publish resource")}</span>
        </button>
      </div>

      {/* Barra de filtros sutil */}
      {published.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E192B]/8 pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${filter === f.id
                    ? "bg-[#4c0eb3] text-white"
                    : "bg-white text-[#1E192B]/65 ring-1 ring-[#1E192B]/8 hover:text-[#1E192B]"
                  }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-[#1E192B]/50">
            {filtered.length} {filtered.length === 1 ? t("recurso", "resource") : t("recursos", "resources")}
          </span>
        </div>
      )}

      {/* Grilla editorial de recursos */}
      {published.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#1E192B]/15 bg-white/80 p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDECEF] text-[#c42342]">
            <Sparkles className="h-5 w-5" />
          </div>
          <p className="mt-3 text-base font-bold text-[#1E192B]">
            {t("Tu biblioteca aún está vacía", "Your library is empty")}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#1E192B]/60">
            {t(
              "Publica tu primera meditación, libro recomendado, guía o clase BAM para que aparezca en el panel de tus pacientes.",
              "Publish your first meditation, book, guide or BAM class so it appears in your patients' panel."
            )}
          </p>
          <button
            type="button"
            onClick={openNew}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#c42342]"
          >
            <Plus className="h-3.5 w-3.5" />
            {t("Crear primer recurso", "Create first resource")}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center ring-1 ring-[#1E192B]/6">
          <p className="text-sm font-semibold text-[#1E192B]/70">
            {t("No hay recursos en esta categoría todavía.", "No resources in this category yet.")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const meta = TYPE_META[item.tipo_contenido] || TYPE_META.guia_autocuidado;
            const rawImg = String(item.imagen_url || "");
            const isColorBook = item.tipo_contenido === "libro" && rawImg.startsWith("color:");
            const bookColor = isColorBook ? rawImg.slice(6) : "#ec3657";
            const photo = getResourcePhotoUrl(item);
            const title = isEs ? item.titulo_es : item.titulo_en || item.titulo_es;
            const desc = isEs ? item.descripcion_es : item.descripcion_en || item.descripcion_es;
            const isConfirming = confirmDeleteId === item.id;

            const TypeIcon = matchesFilter(item.tipo_contenido || "", "audio")
              ? Headphones
              : matchesFilter(item.tipo_contenido || "", "video")
                ? Video
                : BookOpen;

            return (
              <article
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-[#1E192B]/6 transition hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(30, 25, 43,0.09)]"
              >
                {/* Portada */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#FAF8F5]">
                  {isColorBook ? (
                    <div
                      className="flex h-full w-full items-center justify-center p-5"
                      style={{ background: `linear-gradient(135deg, ${bookColor}22, ${bookColor}10)` }}
                    >
                      <div
                        className="relative flex h-32 w-24 flex-col justify-between overflow-hidden rounded-r-xl rounded-l-xs p-3 text-white shadow-md"
                        style={{ background: `linear-gradient(145deg, ${bookColor}, #1E192B)` }}
                      >
                        <span className="absolute inset-y-0 left-0 w-1.5 bg-black/25" />
                        <span className="pl-1 text-[8px] font-bold uppercase tracking-wider opacity-80">
                          {isEs ? "Libro" : "Book"}
                        </span>
                        <span className="line-clamp-3 pl-1 font-serif text-[11px] font-bold leading-snug">
                          {title}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <img
                      src={photo}
                      alt={title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    />
                  )}

                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#1E192B] shadow-xs backdrop-blur-xs">
                    <TypeIcon className="h-3 w-3 text-[#c42342]" />
                    {isEs ? meta.es : meta.en}
                  </span>

                  {item.duracion && (
                    <span className="absolute bottom-3 right-3 rounded-full bg-[#4c0eb3]/75 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                      {item.duracion}
                    </span>
                  )}
                </div>

                {/* Contenido */}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-[#0e32f0]">
                    <span>{audienceLabel(item.publico_objetivo)}</span>
                    <span
                      className={
                        item.es_gratuito === false
                          ? "rounded-full bg-[#FFF5B8] px-2 py-0.5 text-[10px] font-bold text-[#7A5D00]"
                          : "text-[#1E192B]/45"
                      }
                    >
                      {item.es_gratuito === false
                        ? Number(item.costo_usd || 0) > 0
                          ? `$${Number(item.costo_usd)} USD`
                          : t("De pago", "Paid")
                        : t("Gratuito", "Free")}
                    </span>
                  </div>

                  <h3 className="mt-1.5 line-clamp-1 text-base font-bold text-[#1E192B]">
                    {title}
                  </h3>

                  <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-[#1E192B]/65">
                    {desc || t("Sin descripción adicional.", "No additional description.")}
                  </p>

                  {/* Pie de acciones */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#1E192B]/6 pt-3">
                    {onPreview ? (
                      <button
                        type="button"
                        onClick={() => onPreview(item)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-[#1E192B] transition hover:bg-[#4c0eb3] hover:text-white"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{t("Vista previa", "Preview")}</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await runAction(
                              "delete_content",
                              { id: item.id },
                              t("Recurso eliminado", "Removed")
                            );
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-full bg-[#c42342] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#4c0eb3]"
                        >
                          {t("Confirmar", "Confirm")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#1E192B]/70"
                        >
                          {t("Cancelar", "Cancel")}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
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
                              moodTags: Array.isArray(item.etiquetas_emocionales) && item.etiquetas_emocionales.length > 0
                                ? item.etiquetas_emocionales.join(",")
                                : Array.isArray(item.disponibilidad_horaria?.mood_tags)
                                  ? item.disponibilidad_horaria.mood_tags.join(",")
                                  : "",
                              desc: item.descripcion_es || "",
                              descEn: item.descripcion_en || "",
                              fecha: item.fecha_evento ? String(item.fecha_evento).slice(0, 16) : "",
                              es_gratuito: item.es_gratuito === false ? "false" : "true",
                              costo_usd: item.costo_usd ? String(item.costo_usd) : "",
                            })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/55 transition hover:bg-[#FAF8F5] hover:text-[#1E192B]"
                          aria-label={t("Editar", "Edit")}
                          title={t("Editar", "Edit")}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/45 transition hover:bg-[#FDECEF] hover:text-[#c42342]"
                          aria-label={t("Eliminar", "Delete")}
                          title={t("Eliminar", "Delete")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
