"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  CalendarHeart,
  Check,
  Eye,
  FileText,
  Film,
  Globe,
  Headphones,
  Mic,
  Music,
  Play,
  Plus,
  Sparkles,
  Users,
  Utensils,
  Video,
  Wind,
  X,
} from "lucide-react";
import { SubirArchivoCloudinary } from "@/components/compartido/SubirArchivoCloudinary";
import { buildBilingualPairClient } from "@/lib/cliente-traductor";
import {
  getResourcePhotoUrl,
  ReproductorPropio,
} from "@/components/compartido/ReproductorRecursos";
import { PrimaryButton } from "@/components/panel/ui";
import { CORAL } from "./types";

interface EstudioPublicacionSanadorProps {
  isEs: boolean;
  t: (es: string, en: string) => string;
  healerName: string;
  healerSpecialty: string;
  initialValues: Record<string, string>;
  onCancel: () => void;
  onSave: (isEdit: boolean, payload: Record<string, any>) => Promise<boolean>;
}

type ResourceLayout = "videos" | "tracks" | "books" | "docs";

const CATEGORIES: Array<{
  id: string;
  es: string;
  en: string;
  hintEs: string;
  hintEn: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  layout: ResourceLayout;
  defaultCover: string;
  accept: string;
}> = [
    {
      id: "video_bam",
      es: "Movimiento BAM",
      en: "BAM Movement",
      hintEs: "Videos horizontales",
      hintEn: "Landscape videos",
      icon: Video,
      color: "#ec3657",
      layout: "videos",
      defaultCover: "/img/bam-movement.jpg",
      accept: "video/*",
    },
    {
      id: "meditacion_audio",
      es: "Meditaciones",
      en: "Meditations",
      hintEs: "Pista de audio guiada",
      hintEn: "Guided audio track",
      icon: Wind,
      color: "#6C5CE7",
      layout: "tracks",
      defaultCover: "/img/meditation-calm.jpg",
      accept: "audio/*,video/*",
    },
    {
      id: "musicoterapia",
      es: "Musicoterapia",
      en: "Music therapy",
      hintEs: "Cuencos y sonidos",
      hintEn: "Bowls & sounds",
      icon: Music,
      color: "#0e32f0",
      layout: "tracks",
      defaultCover: "/img/sound-healing.jpg",
      accept: "audio/*,video/*",
    },
    {
      id: "spotify",
      es: "Música y frecuencias",
      en: "Music & frequencies",
      hintEs: "Pista o paisaje sonoro",
      hintEn: "Track or soundscape",
      icon: Headphones,
      color: "#0e32f0",
      layout: "tracks",
      defaultCover: "/img/meditation-calm.jpg",
      accept: "audio/*,video/*",
    },
    {
      id: "tapping_eft",
      es: "Tapping y respiración",
      en: "Tapping & breathwork",
      hintEs: "Video de práctica",
      hintEn: "Practice video",
      icon: Sparkles,
      color: "#7C4DFF",
      layout: "videos",
      defaultCover: "/img/tapping-eft.jpg",
      accept: "video/*,audio/*",
    },
    {
      id: "guia_autocuidado",
      es: "Cocina saludable",
      en: "Healthy cooking",
      hintEs: "Recetas en video",
      hintEn: "Recipe videos",
      icon: Utensils,
      color: "#0e32f0",
      layout: "videos",
      defaultCover: "/img/healthy-cooking.jpg",
      accept: "video/*,application/pdf,image/*",
    },
    {
      id: "podcast",
      es: "Podcast",
      en: "Podcast",
      hintEs: "Episodio de audio",
      hintEn: "Audio episode",
      icon: Mic,
      color: "#c42342",
      layout: "tracks",
      defaultCover: "/img/love-circle.jpg",
      accept: "audio/*,video/*",
    },
    {
      id: "libro",
      es: "Libros",
      en: "Books",
      hintEs: "Portada 3D de libro",
      hintEn: "3D Book cover",
      icon: BookOpen,
      color: "#B98A00",
      layout: "books",
      defaultCover: "color:#ec3657",
      accept: "application/pdf,image/*",
    },
    {
      id: "guia_pdf",
      es: "Guías PDF",
      en: "PDF Guides",
      hintEs: "Documento descargable",
      hintEn: "Downloadable PDF",
      icon: FileText,
      color: "#1E192B",
      layout: "docs",
      defaultCover: "/img/academy-lesson.jpg",
      accept: "application/pdf",
    },
  ];

const BOOK_COLORS = [
  { hex: "#ec3657", es: "Rosa Coral", en: "Coral Rose" },
  { hex: "#0e32f0", es: "Turquesa", en: "Teal" },
  { hex: "#7A4FD1", es: "Lavanda", en: "Lavender" },
  { hex: "#E8A23A", es: "Ámbar", en: "Amber" },
  { hex: "#0e32f0", es: "Salvia", en: "Sage" },
  { hex: "#1E192B", es: "Espresso", en: "Espresso" },
];

const TRACK_COVERS = [
  { url: "/img/meditation-calm.jpg", es: "Calma", en: "Calm" },
  { url: "/img/sound-healing.jpg", es: "Cuencos", en: "Bowls" },
  { url: "/img/tapping-eft.jpg", es: "Respiración", en: "Breath" },
  { url: "/img/love-circle.jpg", es: "Conversación", en: "Talk" },
];

const VIDEO_COVERS = [
  { url: "/img/bam-movement.jpg", es: "Movimiento", en: "Movement" },
  { url: "/img/tapping-eft.jpg", es: "Tapping", en: "Tapping" },
  { url: "/img/healthy-cooking.jpg", es: "Cocina", en: "Cooking" },
  { url: "/img/love-circle.jpg", es: "Comunidad", en: "Circle" },
  { url: "/img/meditation-calm.jpg", es: "Calma", en: "Calm" },
];

const DOC_COVERS = [
  { url: "/img/academy-lesson.jpg", es: "Guía práctica", en: "Practical guide" },
  { url: "/img/healthy-cooking.jpg", es: "Recetario", en: "Recipes" },
  { url: "/img/love-circle.jpg", es: "Acompañamiento", en: "Support" },
];

function deriveCloudinaryVideoThumb(mediaUrl: string): string | null {
  if (!mediaUrl || !mediaUrl.includes("res.cloudinary.com") || !mediaUrl.includes("/video/upload/")) {
    return null;
  }
  if (/\.(mp3|m4a|wav|ogg|aac|flac)(\?|$)/i.test(mediaUrl)) return null;
  const withFrame = mediaUrl.replace("/video/upload/", "/video/upload/so_2,w_900,q_auto/");
  return withFrame.replace(/\.(mp4|webm|mov|m4v)(\?.*)?$/i, ".jpg");
}

export function EstudioPublicacionSanador({
  isEs,
  t,
  healerName,
  healerSpecialty,
  initialValues,
  onCancel,
  onSave,
}: EstudioPublicacionSanadorProps) {
  const isEdit = Boolean(initialValues.editId);

  const [tipo, setTipo] = useState(initialValues.tipo || "video_bam");
  const [publico, setPublico] = useState(initialValues.publico || "ambos");
  const [titulo, setTitulo] = useState(
    initialValues.tituloEn && !isEs
      ? initialValues.tituloEn
      : initialValues.tituloEs || initialValues.tituloEn || ""
  );
  const [descripcion, setDescripcion] = useState(
    initialValues.descEn && !isEs
      ? initialValues.descEn
      : initialValues.desc || initialValues.descEn || ""
  );
  const [duracion, setDuracion] = useState(initialValues.duracion || "");
  const [autor, setAutor] = useState(
    initialValues.tipo === "libro" ? initialValues.nivel || initialValues.autor || "" : initialValues.autor || ""
  );

  const initialTags = useMemo(
    () =>
      initialValues.tipo === "libro"
        ? []
        : (initialValues.nivel || "")
          .split("·")
          .map((s) => s.trim())
          .filter(Boolean),
    [initialValues.nivel, initialValues.tipo]
  );
  const initialMoodTags = useMemo(
    () =>
      (initialValues.moodTags || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [initialValues.moodTags]
  );
  const [moodTags, setMoodTags] = useState<string[]>(initialMoodTags);
  const [moodError, setMoodError] = useState(false);

  const MOOD_OPTIONS = useMemo(
    () => [
      { id: "radiante", emoji: "😄", es: "Radiante", en: "Radiant" },
      { id: "tranquila", emoji: "😌", es: "Tranquila", en: "Calm" },
      { id: "cansada", emoji: "😴", es: "Cansada", en: "Tired" },
      { id: "ansiosa", emoji: "😟", es: "Ansiosa", en: "Anxious" },
      { id: "triste", emoji: "😢", es: "Triste", en: "Sad" },
      { id: "dolor", emoji: "🤕", es: "Con molestias", en: "In discomfort" },
    ],
    []
  );

  const toggleMoodTag = (id: string) => {
    setMoodError(false);
    setMoodTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllMoods = () => {
    setMoodError(false);
    setMoodTags((prev) =>
      prev.length === MOOD_OPTIONS.length ? [] : MOOD_OPTIONS.map((m) => m.id)
    );
  };

  const [customTags, setCustomTags] = useState<string[]>(initialTags);
  const [tagDraft, setTagDraft] = useState("");

  const [mediaUrl, setMediaUrl] = useState(initialValues.url || "");
  const [imagenUrl, setImagenUrl] = useState(initialValues.imagenUrl || "");
  const [bookColor, setBookColor] = useState(
    initialValues.imagenUrl?.startsWith("color:")
      ? initialValues.imagenUrl.slice(6)
      : "#ec3657"
  );
  const [fechaEvento, setFechaEvento] = useState(initialValues.fecha || "");
  const [esGratuito, setEsGratuito] = useState(
    initialValues.es_gratuito !== "false"
  );
  const [costoUsd, setCostoUsd] = useState(
    initialValues.costo_usd && Number(initialValues.costo_usd) > 0
      ? String(initialValues.costo_usd)
      : ""
  );
  const [previewTab, setPreviewTab] = useState<"card" | "player">("card");
  const [saving, setSaving] = useState(false);

  const activeCat = useMemo(
    () => CATEGORIES.find((c) => c.id === tipo) || CATEGORIES[0],
    [tipo]
  );
  const layout = activeCat.layout;

  const videoAutoThumb = useMemo(() => deriveCloudinaryVideoThumb(mediaUrl), [mediaUrl]);

  const effectiveImagenUrl = useMemo(() => {
    if (layout === "books") {
      if (imagenUrl && !imagenUrl.startsWith("color:")) return imagenUrl;
      return `color:${bookColor}`;
    }
    const cleanImg = imagenUrl.startsWith("color:") ? "" : imagenUrl;
    return cleanImg || videoAutoThumb || activeCat.defaultCover;
  }, [layout, imagenUrl, bookColor, videoAutoThumb, activeCat.defaultCover]);

  const defaultDurationPlaceholder =
    layout === "books" ? "240 págs" : layout === "docs" ? "10 págs" : "15 min";

  const isLiveEvent = tipo === "love_circle" || tipo === "workshop";
  const combinedNivel = layout === "books" ? autor.trim() : customTags.join(" · ");

  const addCustomTag = () => {
    const clean = tagDraft.trim();
    if (!clean) return;
    if (!customTags.includes(clean) && customTags.length < 4) {
      setCustomTags((prev) => [...prev, clean]);
    }
    setTagDraft("");
  };

  const removeCustomTag = (tag: string) => {
    setCustomTags((prev) => prev.filter((x) => x !== tag));
  };

  const previewItem = useMemo(
    () => ({
      id: initialValues.editId || "preview",
      tipo_contenido: tipo,
      publico_objetivo: publico,
      titulo_es: titulo || (isEs ? "Sin título aún" : "Untitled"),
      titulo_en: titulo || "Untitled",
      descripcion_es: descripcion,
      descripcion_en: descripcion,
      duracion: duracion || defaultDurationPlaceholder,
      nivel: combinedNivel,
      autor: autor.trim(),
      instructor: healerName || "Love Heals Effect",
      media_url: mediaUrl,
      imagen_url: effectiveImagenUrl,
      es_gratuito: true,
    }),
    [
      initialValues.editId,
      tipo,
      publico,
      titulo,
      descripcion,
      duracion,
      defaultDurationPlaceholder,
      combinedNivel,
      autor,
      healerName,
      mediaUrl,
      effectiveImagenUrl,
      isEs,
    ]
  );

  const hasDraft = Boolean(
    layout === "books" ||
    mediaUrl.trim() ||
    titulo.trim() ||
    descripcion.trim() ||
    imagenUrl.trim() ||
    autor.trim()
  );

  const inputCls =
    "w-full rounded-2xl border border-espresso/12 bg-[#FAF8F5] px-4 py-2.5 text-sm text-espresso outline-none transition focus:border-[#0e32f0] focus:bg-white";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim() || !descripcion.trim()) return;
    if (moodTags.length === 0) {
      setMoodError(true);
      return;
    }
    setSaving(true);
    try {
      const pendingTag = tagDraft.trim();
      const finalTags =
        pendingTag && !customTags.includes(pendingTag)
          ? [...customTags, pendingTag]
          : customTags;
      const finalNivel = layout === "books" ? autor.trim() : finalTags.join(" · ");
      const parsedCost = esGratuito ? 0 : Math.max(0, Number(costoUsd || 0));

      const [biTitle, biDesc] = await Promise.all([
        buildBilingualPairClient(titulo.trim()),
        buildBilingualPairClient(descripcion.trim()),
      ]);

      const ok = await onSave(isEdit, {
        ...(isEdit ? { id: Number(initialValues.editId) } : {}),
        tipo_contenido: tipo,
        publico_objetivo: publico,
        titulo: titulo.trim(),
        titulo_es: biTitle.es,
        titulo_en: biTitle.en,
        descripcion: descripcion.trim(),
        descripcion_es: biDesc.es,
        descripcion_en: biDesc.en,
        media_url: mediaUrl.trim(),
        imagen_url: effectiveImagenUrl,
        duracion: duracion.trim() || defaultDurationPlaceholder,
        nivel: finalNivel,
        mood_tags: moodTags,
        fecha_evento: isLiveEvent && fechaEvento ? fechaEvento : null,
        es_gratuito: esGratuito,
        costo_usd: parsedCost,
      });
      if (ok) onCancel();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="-mt-1 grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* ==================== COLUMNA IZQUIERDA ==================== */}
      <div className="space-y-5 lg:col-span-7">
        {/* Paso 1: Colección */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wider text-espresso/70">
              1. {t("¿Qué tipo de recurso vas a agregar?", "What kind of resource are you adding?")}
            </label>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${esGratuito
                  ? "bg-[#EEF2FF] text-[#0e32f0]"
                  : "bg-[#FFF5B8] text-[#7A5D00]"
                }`}
            >
              {esGratuito
                ? t("Acceso Gratuito", "Free Access")
                : costoUsd && Number(costoUsd) > 0
                  ? t(`De pago · $${Number(costoUsd)} USD`, `Paid · $${Number(costoUsd)} USD`)
                  : t("De pago", "Paid")}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const selected = tipo === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setTipo(cat.id);
                    // Limpiar portada anterior si cambiaba entre libro y otros formatos
                    if (cat.layout === "books" && !imagenUrl.startsWith("color:")) {
                      setImagenUrl("");
                    } else if (cat.layout !== "books" && imagenUrl.startsWith("color:")) {
                      setImagenUrl("");
                    }
                  }}
                  className={`flex items-start gap-2.5 rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${selected
                    ? "border-[#4c0eb3] bg-[#4c0eb3] text-white shadow-sm"
                    : "border-espresso/8 bg-[#FAF8F5]/80 text-espresso hover:bg-[#FAF8F5]"
                    }`}
                >
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold">
                      {isEs ? cat.es : cat.en}
                    </span>
                    <span
                      className={`block truncate text-[10px] ${selected ? "text-white/70" : "text-espresso/55"
                        }`}
                    >
                      {isEs ? cat.hintEs : cat.hintEn}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Paso 2: Público objetivo */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-espresso/70">
            2. {t("¿Quién verá este recurso?", "Who will see this resource?")}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: "ambos",
                  es: "Paciente y Cuidador",
                  en: "Patient & Caregiver",
                  subEs: "Visible en ambos paneles",
                  subEn: "Shown in both panels",
                },
                {
                  id: "paciente",
                  es: "Solo Paciente",
                  en: "Patient only",
                  subEs: "Exclusivo del paciente",
                  subEn: "Patient panel only",
                },
                {
                  id: "cuidador",
                  es: "Solo Cuidador",
                  en: "Caregiver only",
                  subEs: "Apoyo al acompañante",
                  subEn: "Caregiver panel only",
                },
              ] as const
            ).map((opt) => {
              const active = publico === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPublico(opt.id)}
                  className={`rounded-2xl border p-3 text-left transition ${active
                    ? "border-[#0e32f0] bg-[#EEF2FF] text-[#155E63] ring-1 ring-[#0e32f0]"
                    : "border-espresso/10 bg-white text-espresso/75 hover:bg-[#FAF8F5]"
                    }`}
                >
                  <p className="text-xs font-extrabold">{isEs ? opt.es : opt.en}</p>
                  <p className="mt-0.5 text-[10px] opacity-75">{isEs ? opt.subEs : opt.subEn}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Paso 3: Archivo según el tipo de recurso */}
        <div className="space-y-2">
          <label className="block text-xs font-extrabold uppercase tracking-wider text-espresso/70">
            3.{" "}
            {layout === "books"
              ? t("PDF del libro o enlace de referencia (opcional)", "Book PDF or reference link (optional)")
              : layout === "docs"
                ? t("Subir documento PDF de la guía", "Upload PDF guide document")
                : layout === "tracks"
                  ? t("Subir archivo de audio (MP3, M4A, WAV)", "Upload audio file (MP3, M4A, WAV)")
                  : t("Subir archivo de video (MP4, MOV, WebM)", "Upload video file (MP4, MOV, WebM)")}
          </label>
          <SubirArchivoCloudinary
            isEs={isEs}
            accept={activeCat.accept}
            currentUrl={mediaUrl}
            label={
              layout === "books"
                ? t("Subir PDF del libro (opcional)", "Upload book PDF (optional)")
                : layout === "docs"
                  ? t("Subir PDF de la guía", "Upload guide PDF")
                  : layout === "tracks"
                    ? t("Subir pista de audio", "Upload audio track")
                    : t("Subir video", "Upload video")
            }
            onUploaded={({ url, duration, thumbnailUrl }) => {
              setMediaUrl(url);
              if (!url) {
                if (imagenUrl.includes(".b-cdn.net/")) setImagenUrl("");
                return;
              }
              if (duration && (layout === "videos" || layout === "tracks")) {
                const mins = Math.max(1, Math.round(Number(duration) / 60));
                setDuracion(`${mins} min`);
              }
              const autoThumb = thumbnailUrl || deriveCloudinaryVideoThumb(url);
              if (autoThumb && layout === "videos" && !imagenUrl) {
                setImagenUrl(autoThumb);
              }
            }}
          />
          <input
            className={inputCls}
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder={
              layout === "books"
                ? t("O pega un enlace al libro si deseas (opcional)", "Or paste a book link (optional)")
                : t("O pega aquí el enlace directo (https://...)", "Or paste direct URL here (https://...)")
            }
          />
        </div>

        {/* Paso 4: ADAPTADO AL FORMATO REAL DE CADA RECURSO */}
        <div className="space-y-3 rounded-3xl border border-espresso/10 bg-white p-4">
          {layout === "books" ? (
            /* -------- PORTADA 3D ESPECIAL PARA LIBROS -------- */
            <>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-espresso/75">
                  4. {t("Diseño de la portada del libro 3D", "3D Book cover design")}
                </p>
                <p className="text-[11px] text-espresso/55">
                  {t(
                    "Elige el color de la pasta del libro o sube la portada vertical original.",
                    "Choose the book spine & cover color, or upload the original vertical book cover."
                  )}
                </p>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-espresso/45">
                  {t("Color de pasta 3D:", "3D Cover color:")}
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {BOOK_COLORS.map((c) => {
                    const selected =
                      (!imagenUrl || imagenUrl.startsWith("color:")) && bookColor === c.hex;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          setBookColor(c.hex);
                          setImagenUrl(`color:${c.hex}`);
                        }}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition ${selected
                          ? "border-[#1E192B] bg-[#FAF8F5] ring-1 ring-[#1E192B]"
                          : "border-espresso/8 hover:bg-[#FAF8F5]/60"
                          }`}
                      >
                        <span
                          className="relative flex h-12 w-9 items-end rounded-r-md rounded-l-2xs p-1 shadow-sm"
                          style={{
                            background: `linear-gradient(135deg, ${c.hex}, ${c.hex}CC 65%, #1E192B)`,
                          }}
                        >
                          <span className="absolute inset-y-0 left-0 w-1 bg-black/25" />
                          {selected && <Check className="mx-auto h-3.5 w-3.5 text-white" />}
                        </span>
                        <span className="text-[10px] font-bold text-espresso/75">
                          {isEs ? c.es : c.en}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <SubirArchivoCloudinary
                isEs={isEs}
                accept="image/*"
                folder="love-heals-effect/libros"
                label={t(
                  "O subir foto de la portada del libro (opcional)",
                  "Or upload book cover image (optional)"
                )}
                currentUrl={!imagenUrl.startsWith("color:") ? imagenUrl : ""}
                onUploaded={({ url }) => setImagenUrl(url || `color:${bookColor}`)}
              />
            </>
          ) : layout === "tracks" ? (
            /* -------- CARÁTULA CUADRADA 1:1 PARA AUDIOS / MEDITACIONES / PODCAST -------- */
            <>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-espresso/75">
                  4. {t("Carátula cuadrada del audio", "Square audio cover art")}
                </p>
                <p className="text-[11px] text-espresso/55">
                  {t(
                    "Se mostrará en formato cuadrado junto a la pista de audio.",
                    "Displayed as square album art next to the audio track."
                  )}
                </p>
              </div>

              <SubirArchivoCloudinary
                isEs={isEs}
                accept="image/*"
                folder="love-heals-effect/portadas-audio"
                label={t("Subir mi propia carátula", "Upload my own cover art")}
                currentUrl={imagenUrl}
                onUploaded={({ url }) => setImagenUrl(url)}
              />

              <div>
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-espresso/45">
                  {t("O elige una carátula de ambiente:", "Or pick an ambient cover:")}
                </p>
                <div className="flex gap-2.5">
                  {TRACK_COVERS.map((preset) => {
                    const isSelected = effectiveImagenUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setImagenUrl(preset.url)}
                        className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition ${isSelected
                          ? "border-[#0e32f0] ring-2 ring-[#0e32f0]/30"
                          : "border-transparent opacity-80 hover:opacity-100"
                          }`}
                      >
                        <img src={preset.url} alt={preset.es} className="h-full w-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-bold text-white">
                          {isEs ? preset.es : preset.en}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : layout === "docs" ? (
            /* -------- PORTADA PARA GUÍAS PDF -------- */
            <>
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-espresso/75">
                  4. {t("Imagen de portada de la guía", "Guide cover image")}
                </p>
                <p className="text-[11px] text-espresso/55">
                  {t(
                    "Sube una imagen representativa para la tarjeta de tu guía PDF.",
                    "Upload a cover image for your PDF guide card."
                  )}
                </p>
              </div>

              <SubirArchivoCloudinary
                isEs={isEs}
                accept="image/*"
                folder="love-heals-effect/portadas-guias"
                label={t("Subir portada de la guía", "Upload guide cover")}
                currentUrl={imagenUrl}
                onUploaded={({ url }) => setImagenUrl(url)}
              />

              <div className="flex gap-2.5">
                {DOC_COVERS.map((preset) => {
                  const isSelected = effectiveImagenUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImagenUrl(preset.url)}
                      className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${isSelected
                        ? "border-[#1E192B] ring-2 ring-espresso/20"
                        : "border-transparent opacity-80 hover:opacity-100"
                        }`}
                    >
                      <img src={preset.url} alt={preset.es} className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-bold text-white">
                        {isEs ? preset.es : preset.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            /* -------- MINIATURA HORIZONTAL 16:9 PARA VIDEOS -------- */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-espresso/75">
                    4. {t("Miniatura horizontal del video (16:9)", "Video thumbnail (16:9)")}
                  </p>
                  <p className="text-[11px] text-espresso/55">
                    {t(
                      "Sube tu miniatura personalizada o extrae un fotograma del propio video.",
                      "Upload your custom thumbnail or grab a frame from your uploaded video."
                    )}
                  </p>
                </div>
                {videoAutoThumb && (
                  <button
                    type="button"
                    onClick={() => setImagenUrl(videoAutoThumb)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1.5 text-[11px] font-bold text-[#c42342] transition hover:brightness-95"
                  >
                    <Film className="h-3.5 w-3.5" />
                    {t("Usar fotograma del video", "Use video frame")}
                  </button>
                )}
              </div>

              <SubirArchivoCloudinary
                isEs={isEs}
                accept="image/*"
                folder="love-heals-effect/portadas-video"
                label={t("Subir mi propia miniatura", "Upload my own thumbnail")}
                currentUrl={imagenUrl}
                onUploaded={({ url }) => setImagenUrl(url)}
              />

              <div className="flex gap-2 overflow-x-auto pb-1">
                {VIDEO_COVERS.map((preset) => {
                  const isSelected = effectiveImagenUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImagenUrl(preset.url)}
                      className={`relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition ${isSelected
                        ? "border-[#c42342] ring-2 ring-[#c42342]/30"
                        : "border-transparent opacity-80 hover:opacity-100"
                        }`}
                    >
                      <img src={preset.url} alt={preset.es} className="h-full w-full object-cover" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] font-bold text-white">
                        {isEs ? preset.es : preset.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Paso 5: Información del recurso */}
        <div className="space-y-3.5 rounded-3xl border border-espresso/10 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-espresso/75">
              5. {t("Información del recurso", "Resource details")}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] px-2.5 py-1 text-[10.5px] font-semibold text-espresso/65">
              <Globe className="h-3 w-3 text-[#0e32f0]" />
              {t("Traducción automática EN ↔ ES", "Auto-translated EN ↔ ES")}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-espresso/70">
                {layout === "books"
                  ? t("Título del libro *", "Book title *")
                  : t("Título del recurso *", "Resource title *")}
              </label>
              <input
                required
                className={inputCls}
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder={
                  layout === "books"
                    ? "Ej: Radical Remission"
                    : t("Ej: Gentle Ocean Meditation", "E.g. Gentle Ocean Meditation")
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-espresso/70">
                {layout === "books" || layout === "docs"
                  ? t("Páginas", "Pages")
                  : t("Duración", "Duration")}
              </label>
              <input
                className={inputCls}
                value={duracion}
                onChange={(e) => setDuracion(e.target.value)}
                placeholder={defaultDurationPlaceholder}
              />
            </div>
          </div>

          {layout === "books" ? (
            <div>
              <label className="mb-1 block text-xs font-bold text-espresso/70">
                {t("Autor del libro *", "Book author *")}
              </label>
              <input
                required
                className={inputCls}
                value={autor}
                onChange={(e) => setAutor(e.target.value)}
                placeholder="Ej: Kelly A. Turner"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-bold text-espresso/70">
                {t(
                  "Etiquetas opcionales (si deseas agregar alguna)",
                  "Optional tags (if you wish to add any)"
                )}
              </label>
              <div className="flex gap-2">
                <input
                  className={inputCls}
                  value={tagDraft}
                  onChange={(e) => setTagDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomTag();
                    }
                  }}
                  placeholder={t(
                    "Escribe tu etiqueta y pulsa Agregar…",
                    "Type your tag and click Add…"
                  )}
                />
                <button
                  type="button"
                  onClick={addCustomTag}
                  className="inline-flex shrink-0 items-center gap-1 rounded-2xl bg-[#4c0eb3] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Agregar", "Add")}
                </button>
              </div>
              {customTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {customTags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FDECEF] px-3 py-1 text-xs font-bold text-[#c42342]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeCustomTag(tag)}
                        className="rounded-full p-0.5 hover:bg-[#c42342]/15"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="block text-xs font-bold text-espresso/85">
                {t(
                  "¿Para qué estado emocional ayuda este recurso? *",
                  "Which emotional state does this resource support? *"
                )}
              </label>
              <button
                type="button"
                onClick={selectAllMoods}
                className="text-[11px] font-bold text-[#4c0eb3] hover:underline"
              >
                {moodTags.length === MOOD_OPTIONS.length
                  ? t("Limpiar selección", "Clear selection")
                  : t("Todos los estados", "All states")}
              </button>
            </div>
            <p className="mb-2 text-[11px] text-espresso/55">
              {t(
                "PONO usará estas etiquetas para recomendar este recurso cuando la paciente elija cómo se siente hoy.",
                "PONO will use these tags to recommend this resource when the patient selects how she feels today."
              )}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_OPTIONS.map((m) => {
                const selected = moodTags.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMoodTag(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      selected
                        ? "bg-[#4c0eb3] text-white shadow-2xs ring-2 ring-[#4c0eb3]/30"
                        : "bg-[#FAF8F5] text-espresso/75 ring-1 ring-espresso/12 hover:bg-[#4c0eb3]/10"
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{isEs ? m.es : m.en}</span>
                  </button>
                );
              })}
            </div>
            {moodError && (
              <p className="mt-1.5 text-[11px] font-bold text-[#ec3657]">
                {t(
                  "Selecciona al menos un estado emocional para que PONO pueda clasificar y recomendar este recurso.",
                  "Select at least one emotional state so PONO can classify and recommend this resource."
                )}
              </p>
            )}
          </div>

          {isLiveEvent && (
            <div>
              <label className="mb-1 block text-xs font-bold text-espresso/70">
                {t("Fecha y hora del encuentro en vivo", "Live event date & time")}
              </label>
              <input
                type="datetime-local"
                className={inputCls}
                value={fechaEvento}
                onChange={(e) => setFechaEvento(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-espresso/70">
              {layout === "books"
                ? t("Reseña / Por qué recomiendas este libro *", "Book review / Why you recommend it *")
                : t("Descripción del recurso *", "Resource description *")}
            </label>
            <textarea
              required
              rows={3}
              className={inputCls}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder={
                layout === "books"
                  ? t(
                    "Cuenta qué aprenderá el lector y por qué lo recomiendas…",
                    "Share what the reader will learn and why you recommend it…"
                  )
                  : t(
                    "Cuenta brevemente de qué trata este recurso…",
                    "Briefly describe what this resource is about…"
                  )
              }
            />
          </div>

          {/* Modalidad de acceso: Gratuito o De pago con valor personalizado */}
          <div className="space-y-2.5 rounded-2xl border border-espresso/10 bg-[#FAF8F5]/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-espresso/80">
                {t("¿Este recurso es gratuito o de pago?", "Is this resource free or paid?")}
              </span>
              <div className="inline-flex rounded-full bg-white p-1 ring-1 ring-espresso/10">
                <button
                  type="button"
                  onClick={() => {
                    setEsGratuito(true);
                    setCostoUsd("");
                  }}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${esGratuito
                      ? "bg-[#0e32f0] text-white shadow-2xs"
                      : "text-espresso/60 hover:text-espresso"
                    }`}
                >
                  {t("Gratuito", "Free")}
                </button>
                <button
                  type="button"
                  onClick={() => setEsGratuito(false)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${!esGratuito
                      ? "bg-[#c42342] text-white shadow-2xs"
                      : "text-espresso/60 hover:text-espresso"
                    }`}
                >
                  {t("De pago", "Paid")}
                </button>
              </div>
            </div>

            {!esGratuito && (
              <div className="animate-fade-in space-y-1.5 pt-1">
                <label className="block text-xs font-bold text-espresso/75">
                  {t("Valor del recurso (USD) *", "Resource price (USD) *")}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-espresso/50">
                    $
                  </span>
                  <input
                    type="number"
                    required={!esGratuito}
                    min="1"
                    step="0.5"
                    className={`${inputCls} pl-8 pr-14`}
                    value={costoUsd}
                    onChange={(e) => setCostoUsd(e.target.value)}
                    placeholder="Ej: 15"
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-espresso/45">
                    USD
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed text-espresso/60">
                  {t(
                    "Los pacientes y cuidadores verán el recurso bloqueado con este valor y no podrán abrirlo hasta realizar el pago.",
                    "Patients and caregivers will see this resource locked with this price and won't be able to open it until paid."
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full bg-[#FAF8F5] px-5 py-3 text-xs font-bold text-espresso/70 transition hover:bg-espresso/10"
          >
            {t("Cancelar", "Cancel")}
          </button>
          <div className="flex-1">
            <PrimaryButton type="submit" color={CORAL} disabled={saving}>
              <Sparkles className="h-4 w-4" />
              {saving
                ? t("Traduciendo y publicando…", "Translating & publishing…")
                : isEdit
                  ? t("Guardar cambios del recurso", "Save resource changes")
                  : t("Publicar en la biblioteca", "Publish to library")}
            </PrimaryButton>
          </div>
        </div>
      </div>

      {/* ==================== COLUMNA DERECHA: VISTA PREVIA ADAPTADA AL FORMATO ==================== */}
      <div className="lg:col-span-5">
        <div className="sticky top-2 space-y-3 rounded-[28px] bg-[#FAF8F5] p-4 ring-1 ring-espresso/8">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Eye className="h-4 w-4 text-[#0e32f0]" />
              <span className="text-xs font-extrabold text-espresso">
                {t("Vista previa", "Live preview")}
              </span>
            </div>
            {hasDraft && (
              <div className="flex rounded-full bg-white p-1 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPreviewTab("card")}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${previewTab === "card" ? "bg-[#4c0eb3] text-white" : "text-espresso/60"
                    }`}
                >
                  {t("En Biblioteca", "In Library")}
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab("player")}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${previewTab === "player" ? "bg-[#4c0eb3] text-white" : "text-espresso/60"
                    }`}
                >
                  {t("Al abrir", "When opened")}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 text-[10.5px] font-bold">
            <span className="rounded-full bg-white px-2.5 py-1 text-espresso shadow-2xs">
              📂 {isEs ? activeCat.es : activeCat.en}
            </span>
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[#0e32f0]">
              👥{" "}
              {publico === "ambos"
                ? t("Paciente y Cuidador", "Patient & Caregiver")
                : publico === "paciente"
                  ? t("Solo Paciente", "Patient only")
                  : t("Solo Cuidador", "Caregiver only")}
            </span>
          </div>

          {!hasDraft ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[24px] bg-white px-5 py-14 text-center shadow-2xs ring-1 ring-espresso/5">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/40">
                <Eye className="h-5 w-5" />
              </span>
              <p className="text-sm font-bold text-espresso">
                {t("Todavía no has agregado nada", "Nothing added yet")}
              </p>
              <p className="max-w-[230px] text-xs leading-relaxed text-espresso/55">
                {t(
                  "Completa los datos a la izquierda y aquí verás su diseño real según el tipo de recurso.",
                  "Fill in the details on the left to preview its exact layout here."
                )}
              </p>
            </div>
          ) : previewTab === "player" ? (
            <div className="overflow-hidden rounded-[24px] bg-white p-3 shadow-md">
              <ReproductorPropio item={previewItem} isEs={isEs} compact />
            </div>
          ) : layout === "books" ? (
            /* -------- VISTA PREVIA REAL DE LIBRO 3D -------- */
            <div className="flex gap-4 rounded-[26px] bg-white p-4 shadow-md">
              <div className="w-24 shrink-0 sm:w-28">
                <div
                  className="relative flex aspect-[2/3] w-full flex-col justify-between overflow-hidden rounded-r-xl rounded-l-sm p-2.5 shadow-[5px_7px_16px_rgba(38,35,34,0.22)]"
                  style={{
                    background: `linear-gradient(135deg, ${bookColor}, ${bookColor}CC 60%, #1E192B)`,
                  }}
                >
                  {imagenUrl && !imagenUrl.startsWith("color:") && (
                    <>
                      <img
                        src={imagenUrl}
                        alt={titulo}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />
                    </>
                  )}
                  <span className="absolute inset-y-0 left-0 z-10 w-1.5 bg-black/25" />
                  <span className="relative z-10 pl-1 text-[8px] font-bold uppercase tracking-widest text-white/85">
                    Love Heals
                  </span>
                  <span className="relative z-10 pl-1">
                    <span className="line-clamp-3 block font-serif text-xs font-bold leading-tight text-white">
                      {previewItem.titulo_es}
                    </span>
                    <span className="mt-1 block truncate text-[9px] text-white/85">
                      {autor}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <h4 className="line-clamp-2 text-base font-semibold leading-snug text-espresso">
                    {previewItem.titulo_es}
                  </h4>
                  {autor && <p className="text-xs font-semibold text-espresso/55">{autor}</p>}
                  {descripcion && (
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-espresso/75">
                      {descripcion}
                    </p>
                  )}
                </div>
                <div className="mt-3 border-t border-espresso/8 pt-2.5 text-[11px] font-bold text-espresso">
                  {t("Recomendado por", "Recommended by")} {healerName}
                </div>
              </div>
            </div>
          ) : layout === "tracks" ? (
            /* -------- VISTA PREVIA REAL DE PISTA DE AUDIO CUADRADA -------- */
            <div className="rounded-[24px] bg-white p-4 shadow-md">
              <div className="flex items-start gap-3.5">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-espresso/5 shadow-sm">
                  <img
                    src={getResourcePhotoUrl(previewItem)}
                    alt={previewItem.titulo_es}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="text-sm font-bold text-espresso">{previewItem.titulo_es}</h4>
                    {previewItem.nivel && (
                      <span className="rounded-full bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-bold text-espresso/60">
                        {previewItem.nivel}
                      </span>
                    )}
                  </div>
                  {descripcion && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-espresso/75">
                      {descripcion}
                    </p>
                  )}
                  <p className="mt-2 truncate text-[11px] font-bold text-espresso/70">
                    {healerName}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewTab("player")}
                    className="flex h-10 w-10 items-center justify-center rounded-full text-white shadow-md"
                    style={{ backgroundColor: activeCat.color }}
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-white" />
                  </button>
                  <span className="text-[10px] font-semibold text-espresso/45">
                    {previewItem.duracion}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* -------- VISTA PREVIA DE VIDEO 16:9 O GUÍA PDF -------- */
            <div className="overflow-hidden rounded-[24px] bg-white shadow-md">
              <div className="relative aspect-video w-full overflow-hidden bg-espresso/10">
                <img
                  src={getResourcePhotoUrl(previewItem)}
                  alt={previewItem.titulo_es}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
                  {previewItem.duracion}
                </span>
                {previewItem.nivel && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-espresso shadow-xs">
                    {previewItem.nivel}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewTab("player")}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#ec3657] text-white shadow-lg transition hover:scale-110">
                    {layout === "docs" ? (
                      <FileText className="h-5 w-5" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5 fill-white" />
                    )}
                  </span>
                </button>
              </div>

              <div className="p-4">
                <h4 className="line-clamp-2 text-base font-bold leading-snug text-espresso">
                  {previewItem.titulo_es}
                </h4>
                {descripcion && (
                  <p className="mt-1.5 text-xs leading-relaxed text-espresso/75">{descripcion}</p>
                )}

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-espresso/8 pt-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ec3657] to-[#c42342] text-xs font-bold text-white">
                      {(healerName || "S").charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-espresso">{healerName}</p>
                      <p className="truncate text-[10px] text-espresso/55">
                        {healerSpecialty || t("Especialista Love Heals", "Love Heals Specialist")}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-[#c42342]">
                    {layout === "docs" ? t("Abrir guía →", "Open guide →") : t("Iniciar →", "Start →")}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
