"use client";

import React from "react";
import {
  BookOpen,
  Calendar,
  ExternalLink,
  Eye,
  EyeOff,
  Headphones,
  Heart,
  LayoutGrid,
  Mic,
  Music,
  Pencil,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Utensils,
  Video,
  Wind,
} from "lucide-react";
import { PrimaryButton } from "@/components/panel/ui";
import { TYPE_META } from "@/components/paciente/types";
import { getResourcePhotoUrl } from "@/components/compartido/ReproductorRecursos";
import {
  mergeResourceCategories,
  type CategoryIconKey,
} from "@/lib/categorias-recursos";
import { DARK } from "./types";

const ADMIN_CAT_ICONS: Record<CategoryIconKey, React.ComponentType<{ className?: string }>> = {
  headphones: Headphones,
  wind: Wind,
  video: Video,
  book: BookOpen,
  mic: Mic,
  music: Music,
  sparkles: Sparkles,
  utensils: Utensils,
  heart: Heart,
  sun: Sun,
};

interface ContenidosSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  contents: any[];
  users?: any[];
  circleRegistrations?: any[];
  onViewAttendees?: (circle: any) => void;
  runAction: (action: string, payload: Record<string, any>, message: string) => Promise<any>;
}

export function ContenidosSection({
  t,
  isEs,
  openSheet,
  contents,
  users = [],
  circleRegistrations = [],
  onViewAttendees,
  runAction,
}: ContenidosSectionProps) {
  const circles = contents
    .filter(
      (c: any) =>
        c.tipo_registro === "workshop" ||
        c.tipo_contenido === "love_circle" ||
        c.tipo_contenido === "workshop"
    )
    .sort((a: any, b: any) =>
      String(a.fecha_evento || "").localeCompare(String(b.fecha_evento || ""))
    );

  const libraryItems = contents.filter(
    (c: any) =>
      c.tipo_registro !== "perfil_sanador" &&
      c.tipo_registro !== "categoria_recurso" &&
      c.nivel !== "__CAT_RECURSO__" &&
      c.nivel !== "__WEB_CMS__" &&
      !String(c.nivel || "").startsWith("__") &&
      c.tipo_registro !== "workshop" &&
      c.tipo_contenido !== "love_circle" &&
      c.tipo_contenido !== "workshop"
  );

  const categoryCards = mergeResourceCategories(contents, true);

  const audienceLabel = (pub?: string) => {
    if (pub === "paciente") return t("Solo Pacientes", "Patients only");
    if (pub === "cuidador") return t("Solo Cuidadores", "Caregivers only");
    return t("Pacientes y Cuidadores", "Patients & Caregivers");
  };

  const fmtEventDate = (iso?: string) => {
    if (!iso) return t("Por definir", "TBD");
    try {
      return new Date(iso).toLocaleString(isEs ? "es-ES" : "en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return String(iso).slice(0, 16).replace("T", " ");
    }
  };

  return (
    <main className="mt-6 space-y-8">
      {/* ===================== 1. HEALING CIRCLES (KELSIE & OMAR) ===================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0e32f0]/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#0e32f0]">
              <Sparkles className="h-3.5 w-3.5" />
              {t("Exclusivo Admin · Encuentros en Vivo", "Admin Exclusive · Live Gatherings")}
            </span>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.025em] leading-tight text-espresso">
              Healing Circles
            </h2>
            <p className="mt-1 text-sm text-espresso/60">
              {t(
                "Programa los encuentros por Meet o Zoom, agrega video o portada e inspecciona quiénes se han inscrito y su bitácora.",
                "Schedule Meet or Zoom circles, add a promo video or cover, and inspect registered attendees and their logs."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openSheet("healing-circle", {
                tipo: "love_circle",
                publico: "ambos",
                nivel: "",
                duracion: "60 min",
                anfitrion: "Kelsie & Omar",
              })
            }
            className="inline-flex items-center gap-2 rounded-full bg-[#0e32f0] px-5 py-3 text-xs font-extrabold text-white shadow-md transition hover:bg-[#4c0eb3] active:scale-95"
          >
            <Plus className="h-4 w-4" />
            {t("Programar Healing Circle", "Schedule Healing Circle")}
          </button>
        </div>

        {circles.length === 0 ? (
          <div className="rounded-[28px] bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF2FF] text-[#0e32f0]">
              <Calendar className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-espresso">
              {t(
                "Todavía no hay Healing Circles programados",
                "No Healing Circles scheduled yet"
              )}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-espresso/60">
              {t(
                "Crea tu primer encuentro con su fecha, enlace de Google Meet o Zoom, portada o video de invitación para que pacientes y cuidadores empiecen a inscribirse.",
                "Create your first gathering with its date, Google Meet or Zoom link, cover or promo video so patients and caregivers can sign up."
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {circles.map((c: any) => {
              const regs = circleRegistrations.filter(
                (r) => Number(r.circleId) === Number(c.id)
              );
              const photo = c.imagen_url || "/img/love-circle.jpg";
              const promoVideo = c.disponibilidad_horaria?.video_promo_url || "";
              const host = c.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[28px] bg-white shadow-sm ring-1 ring-espresso/6"
                >
                  <div>
                    <div className="relative h-40 w-full overflow-hidden bg-espresso/10">
                      <img
                        src={photo}
                        alt={c.titulo_es}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                      <div className="absolute left-3 right-3 top-3 flex flex-wrap items-center justify-between gap-1.5">
                        <span className="rounded-full bg-[#0e32f0] px-2.5 py-1 text-[10px] font-extrabold text-white">
                          {c.nivel || "Healing Circle"}
                        </span>
                        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-espresso">
                          📅 {fmtEventDate(c.fecha_evento)}
                        </span>
                      </div>
                      <div className="absolute bottom-3 left-3.5 right-3.5">
                        <h3 className="line-clamp-1 text-base font-bold text-white">
                          {isEs ? c.titulo_es : c.titulo_en || c.titulo_es}
                        </h3>
                        <p className="text-[11px] text-white/85">
                          {host} · {audienceLabel(c.publico_objetivo)}
                          {promoVideo ? ` · 🎬 ${t("Con video", "With video")}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="p-4">
                      {c.descripcion_es && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-espresso/70">
                          {isEs ? c.descripcion_es : c.descripcion_en || c.descripcion_es}
                        </p>
                      )}

                      {c.media_url && c.media_url.startsWith("http") && (
                        <a
                          href={c.media_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0e32f0] hover:underline"
                        >
                          <Video className="h-3.5 w-3.5" />
                          {t("Abrir sala Meet / Zoom", "Open Meet / Zoom room")}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-espresso/8 bg-[#FAF8F5] px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onViewAttendees?.(c)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                    >
                      <Users className="h-3.5 w-3.5" />
                      {regs.length}{" "}
                      {regs.length === 1
                        ? t("inscrito · Ver lista", "registered · View")
                        : t("inscritos · Ver lista", "registered · View")}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          openSheet("healing-circle", {
                            editId: String(c.id),
                            tipo: c.tipo_contenido || "love_circle",
                            publico: c.publico_objetivo || "ambos",
                            nivel: c.nivel || "",
                            tituloEs: isEs ? c.titulo_es : c.titulo_en || c.titulo_es,
                            descEs: isEs ? c.descripcion_es : c.descripcion_en || c.descripcion_es,
                            fecha: c.fecha_evento ? String(c.fecha_evento).slice(0, 16) : "",
                            duracion: c.duracion || "60 min",
                            anfitrion: c.disponibilidad_horaria?.anfitrion || "Kelsie & Omar",
                            url: c.media_url || "",
                            imagenUrl: c.imagen_url || "",
                            videoPromoUrl: c.disponibilidad_horaria?.video_promo_url || "",
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-espresso/70 shadow-2xs transition hover:bg-espresso/10"
                        aria-label={t("Editar", "Edit")}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            "delete_cms_content",
                            { id: c.id },
                            t("Encuentro eliminado", "Circle removed")
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FDECEF] text-[#c42342] transition hover:bg-[#c42342] hover:text-white"
                        aria-label={t("Eliminar", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===================== 2. TARJETAS DE CATEGORÍAS EN RECURSOS ===================== */}
      <section className="space-y-4 border-t border-espresso/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#c42342]">
              <LayoutGrid className="h-3.5 w-3.5" />
              {t("Portadas y textos en Recursos", "Resource Category Cards")}
            </span>
            <h3 className="mt-2 text-xl font-bold text-espresso">
              {t("Tarjetas que ven Pacientes y Cuidadores", "Cards shown to Patients & Caregivers")}
            </h3>
            <p className="text-xs text-espresso/60">
              {t(
                "Edita la portada, título y descripción de cada tarjeta o agrega una categoría nueva.",
                "Edit the cover, title and description of each card, or add a new category."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              openSheet("resource-category", {
                categoryId: "",
                dbId: "",
                isDefault: "0",
                titulo: "",
                descripcion: "",
                imagen_url: "/img/meditation-calm.jpg",
                iconKey: "sparkles",
                accent: "#0e32f0",
                layout: "guides",
              })
            }
            className="inline-flex items-center gap-2 rounded-full bg-[#ec3657] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#4c0eb3] active:scale-95"
          >
            <Plus className="h-4 w-4" />
            {t("Nueva tarjeta", "New card")}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {categoryCards.map((cat) => {
            const Icon = ADMIN_CAT_ICONS[cat.iconKey] || Sparkles;
            const catCount = libraryItems.filter((r: any) =>
              cat.types.includes(r.tipo_contenido)
            ).length;
            return (
              <div
                key={cat.id}
                className={`group flex flex-col overflow-hidden rounded-[24px] bg-white shadow-xs ring-1 ring-espresso/8 transition ${
                  cat.hidden ? "opacity-55 grayscale-[40%]" : ""
                }`}
              >
                <div className="relative h-36 w-full overflow-hidden">
                  <img
                    src={cat.img}
                    alt={isEs ? cat.es : cat.en}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  <span
                    className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-md"
                    style={{ backgroundColor: cat.accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-espresso">
                    {catCount} {t("rec.", "res.")}
                  </span>
                  <div className="absolute inset-x-3 bottom-2.5">
                    <p className="truncate text-sm font-bold text-white">
                      {isEs ? cat.es : cat.en}
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5 space-y-3">
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-espresso/70">
                    {isEs ? cat.helpsEs : cat.helpsEn}
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-espresso/5">
                    <button
                      type="button"
                      onClick={() =>
                        openSheet("resource-category", {
                          categoryId: cat.id,
                          dbId: cat.dbId ? String(cat.dbId) : "",
                          isDefault: cat.isDefault ? "1" : "0",
                          titulo: isEs ? cat.es : cat.en,
                          descripcion: isEs ? cat.helpsEs : cat.helpsEn,
                          imagen_url: cat.img,
                          iconKey: cat.iconKey,
                          accent: cat.accent,
                          layout: cat.layout,
                          types: cat.types.join(","),
                        })
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FAF8F5] py-2 text-xs font-bold text-espresso transition hover:bg-[#0e32f0] hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      {t("Editar", "Edit")}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          "delete_resource_category",
                          {
                            categoryId: cat.id,
                            dbId: cat.dbId,
                            isDefault: cat.isDefault,
                            restore: Boolean(cat.hidden),
                            fallbackData: cat,
                          },
                          cat.isDefault
                            ? cat.hidden
                              ? t("Tarjeta visible de nuevo", "Card visible again")
                              : t("Tarjeta ocultada", "Card hidden")
                            : t("Tarjeta eliminada", "Card deleted")
                        )
                      }
                      title={
                        cat.isDefault
                          ? cat.hidden
                            ? t("Mostrar tarjeta", "Show card")
                            : t("Ocultar tarjeta", "Hide card")
                          : t("Eliminar tarjeta", "Delete card")
                      }
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                        cat.isDefault
                          ? "bg-[#FAF8F5] text-espresso/60 hover:bg-espresso/10"
                          : "bg-[#FDECEF] text-[#c42342] hover:bg-[#c42342] hover:text-white"
                      }`}
                    >
                      {cat.isDefault ? (
                        cat.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ===================== 3. RECURSOS DE LA BIBLIOTECA ===================== */}
      <section className="space-y-4 border-t border-espresso/10 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-espresso">
              {t("Recursos publicados en la Biblioteca", "Published Library Resources")}
            </h3>
            <p className="text-xs text-espresso/60">
              {t(
                "Todos los videos, audios, libros y guías activos en la plataforma.",
                "All active videos, audio tracks, books and guides on the platform."
              )}
            </p>
          </div>
          <PrimaryButton
            color={DARK}
            onClick={() => openSheet("cms", { tipo: "guia_autocuidado", publico: "ambos" })}
          >
            <Plus className="h-4 w-4" />
            {t("Publicar recurso general", "Publish general resource")}
          </PrimaryButton>
        </div>

        <div className="space-y-2.5">
          {libraryItems.length === 0 ? (
            <p className="rounded-3xl bg-white p-6 text-center text-xs text-espresso/55 shadow-2xs">
              {t("Aún no hay recursos publicados en la biblioteca.", "No library resources published yet.")}
            </p>
          ) : (
            libraryItems.map((c: any) => {
              const meta = TYPE_META[c.tipo_contenido] || TYPE_META.guia_autocuidado;
              const photo = getResourcePhotoUrl(c);
              const authorUser = users.find(
                (u: any) => Number(u.id) === Number(c.sanador_usuario_id)
              );
              return (
                <div
                  key={c.id}
                  className="flex items-center gap-3.5 rounded-[24px] bg-white p-3 shadow-xs"
                >
                  <img
                    src={photo}
                    alt={c.titulo_es}
                    className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-espresso/50">
                        {isEs ? meta.es : meta.en} · {audienceLabel(c.publico_objetivo)}
                        {authorUser?.nombre ? ` · ${authorUser.nombre}` : ""}
                      </span>
                      {c.es_gratuito === false && Number(c.costo_usd || 0) > 0 && (
                        <span className="rounded-full bg-[#FFF7E6] px-2 py-0.5 text-[10px] font-extrabold text-[#9A6700]">
                          ${Number(c.costo_usd).toFixed(2).replace(/\.00$/, "")} USD
                        </span>
                      )}
                    </div>
                    <p className="truncate text-sm font-bold text-espresso">
                      {isEs ? c.titulo_es : c.titulo_en || c.titulo_es}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openSheet("cms", {
                        editId: String(c.id),
                        tipo: c.tipo_contenido || "guia_autocuidado",
                        publico: c.publico_objetivo || "ambos",
                        tituloEs: c.titulo_es || "",
                        descEs: c.descripcion_es || "",
                        url: c.media_url || "",
                        imagenUrl: c.imagen_url || "",
                        duracion: c.duracion || "",
                        nivel: c.nivel || "",
                        moodTags: Array.isArray(c.etiquetas_emocionales) && c.etiquetas_emocionales.length > 0
                          ? c.etiquetas_emocionales.join(",")
                          : Array.isArray(c.disponibilidad_horaria?.mood_tags)
                            ? c.disponibilidad_horaria.mood_tags.join(",")
                            : "",
                        es_gratuito: c.es_gratuito === false ? "false" : "true",
                        costo_usd: c.costo_usd ? String(c.costo_usd) : "",
                      })
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/70 transition hover:bg-[#0e32f0] hover:text-white"
                    aria-label={t("Editar", "Edit")}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(
                        "delete_cms_content",
                        { id: c.id },
                        t("Contenido eliminado", "Removed")
                      )
                    }
                    className="p-2 text-espresso/35 transition hover:text-[#c42342]"
                    aria-label={t("Eliminar", "Delete")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
