"use client";

import { CentroNotificaciones } from "@/components/compartido/CentroNotificaciones";
import { DatePickerField } from "@/components/compartido/DatePickerField";
import { MessengerChatHub } from "@/components/compartido/MessengerChatHub";
import { SoporteSugerenciasSheet } from "@/components/compartido/SoporteSugerenciasSheet";
import { AlertaCirculoEnVivo } from "@/components/compartido/AlertaCirculoEnVivo";
import {
  MiniReproductorAudio,
  ReproductorPropio,
  type ResourceProgressEntry,
  type ResourcesUserState,
} from "@/components/compartido/ReproductorRecursos";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  CalendarHeart,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Crown,
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  Globe,
  Heart,
  HelpCircle,
  KeyRound,
  Leaf,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Moon,
  Music,
  Pause,
  Phone,
  Pill,
  Play,
  Plus,
  ScanSearch,
  Send,
  Share2,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  Upload,
  User,
  UserCog,
  Users,
  Video,
  Wind,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAutoTranslateDashboardData } from "@/lib/use-auto-translate";
import {
  Card,
  Field,
  inputCls,
  PrimaryButton,
  SectionTitle,
  Sheet,
  Toast,
} from "@/components/panel/ui";
import { InicioSection } from "./InicioSection";
import { RecursosSection } from "./RecursosSection";
import { MiCaminoSection } from "./MiCaminoSection";
import { ConsultSummarySheet } from "@/components/panel/ConsultSummarySheet";
import { parseSessionChat } from "@/lib/session-chat";
import {
  ALL_HALF_HOUR_SLOTS,
  formatAvailabilityDays,
  formatAvailabilitySummary,
  getNextAvailableDateForHealer,
  getScheduleForModality,
  getUpcomingAvailableDatesForModality,
  isDateAvailableForHealer,
  isSlotPastForDate,
  parseHealerAvailability,
  slotToMinutes,
} from "@/lib/horarios-sanador";
import {
  evaluarRitmoHidratacion,
  formatearLitros,
  vasosALitrosNumero,
} from "@/lib/hidratacion-diaria";
import { WelcomeGuideModal } from "@/components/panel/BienvenidaModal";
import { RecordatoriosSection } from "./RecordatoriosSection";
import { PerfilSection } from "./PerfilSection";

/* ------------------------------------------------------------------ */
/*  Datos de apoyo (etapas, ánimos, tipos de práctica, bitácora)       */
/* ------------------------------------------------------------------ */

type EtapaKey =
  | "diagnostico"
  | "tratamiento_activo"
  | "cirugia_recuperacion"
  | "post_tratamiento";

export const STAGES: Array<{ id: EtapaKey; es: string; en: string; emoji: string }> = [
  { id: "diagnostico", es: "Diagnóstico", en: "Diagnosis", emoji: "🌱" },
  { id: "tratamiento_activo", es: "Tratamiento", en: "Treatment", emoji: "💪" },
  { id: "cirugia_recuperacion", es: "Recuperación", en: "Recovery", emoji: "🌿" },
  { id: "post_tratamiento", es: "Post-tratamiento", en: "Post-treatment", emoji: "🌺" },
];

const MOODS = [
  { id: "radiante", emoji: "😄", es: "Radiante", en: "Radiant", bg: "bg-[#FFF5B8]", msgEs: "¡Qué hermoso verte así!", msgEn: "How lovely to see you like this!" },
  { id: "tranquila", emoji: "😌", es: "Tranquila", en: "Calm", bg: "bg-[#F3EEFC]", msgEs: "Qué bien que estés en calma.", msgEn: "Great that you feel calm." },
  { id: "cansada", emoji: "😴", es: "Cansada", en: "Tired", bg: "bg-[#E4E0FA]", msgEs: "Descansar también es sanar.", msgEn: "Resting is healing too." },
  { id: "ansiosa", emoji: "😟", es: "Ansiosa", en: "Anxious", bg: "bg-[#FFE0D2]", msgEs: "Respira conmigo.", msgEn: "Breathe with me." },
  { id: "triste", emoji: "😢", es: "Triste", en: "Sad", bg: "bg-[#D9E8FB]", msgEs: "Está bien sentirlo. No estás sola.", msgEn: "It's okay to feel it. You're not alone." },
  { id: "dolor", emoji: "🤕", es: "Con molestias", en: "In discomfort", bg: "bg-[#FAD4DC]", msgEs: "Gracias por contarlo.", msgEn: "Thanks for sharing." },
];

export const TYPE_META: Record<
  string,
  { es: string; en: string; icon: React.ComponentType<{ className?: string }>; grad: string }
> = {
  video_bam: { es: "Movimiento BAM", en: "BAM Movement", icon: Video, grad: "from-[#FCD5DE] to-[#FBE9D6]" },
  meditacion_audio: { es: "Meditación", en: "Meditation", icon: Wind, grad: "from-[#F3EEFC] to-[#E4E0FA]" },
  musicoterapia: { es: "Musicoterapia", en: "Music therapy", icon: Music, grad: "from-[#E4E0FA] to-[#D9E8FB]" },
  guia_autocuidado: { es: "Guía", en: "Guide", icon: BookOpen, grad: "from-[#FFF5B8] to-[#FDE3E8]" },
  love_circle: { es: "Love Circle", en: "Love Circle", icon: Users, grad: "from-[#FDE3E8] to-[#F6E6FA]" },
  workshop: { es: "Workshop", en: "Workshop", icon: CalendarHeart, grad: "from-[#D9E8FB] to-[#F3EEFC]" },
  tapping_eft: { es: "Tapping EFT", en: "EFT Tapping", icon: Sparkles, grad: "from-[#FCD5DE] to-[#E4E0FA]" },
  spotify: { es: "Spotify", en: "Spotify", icon: Music, grad: "from-[#F3EEFC] to-[#DBE4FF]" },
  podcast: { es: "Podcast", en: "Podcast", icon: Mic, grad: "from-[#FDE3E8] to-[#E4E0FA]" },
  libro: { es: "Libro", en: "Book", icon: BookOpen, grad: "from-[#FFF5DA] to-[#FAD4DC]" },
  guia_pdf: { es: "Guía PDF", en: "PDF Guide", icon: FileText, grad: "from-[#EFEAE2] to-[#D9E8FB]" },
};

export const HABIT_COLORS = [
  "bg-[#F3EEFC]",
  "bg-[#FAD4DC]",
  "bg-[#FFF5B8]",
  "bg-[#D9E8FB]",
  "bg-[#E4E0FA]",
];

const BITACORA_TYPE_OPTIONS: Array<{
  id: string;
  es: string;
  en: string;
  descEs: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  pastelBg: string;
}> = [
    {
      id: "sintoma",
      es: "Síntoma",
      en: "Symptom",
      descEs: "Cómo se siente tu cuerpo",
      descEn: "How your body feels",
      icon: Activity,
      accent: "#C9526D",
      pastelBg: "#FFF0EC",
    },
    {
      id: "cita",
      es: "Cita médica",
      en: "Medical visit",
      descEs: "Consulta con especialista",
      descEn: "Specialist appointment",
      icon: Stethoscope,
      accent: "#0e32f0",
      pastelBg: "#EEF2FF",
    },
    {
      id: "procedimiento",
      es: "Procedimiento",
      en: "Procedure",
      descEs: "Quimio, radio o examen",
      descEn: "Chemo, radiation or exam",
      icon: Syringe,
      accent: "#0e32f0",
      pastelBg: "#E6F4F2",
    },
    {
      id: "medicamento",
      es: "Medicina",
      en: "Medication",
      descEs: "Dosis, toma o ajuste",
      descEn: "Dose or adjustment",
      icon: Pill,
      accent: "#c42342",
      pastelBg: "#FDECEF",
    },
    {
      id: "diagnostico",
      es: "Diagnóstico",
      en: "Diagnosis",
      descEs: "Resultado o estudio",
      descEn: "Result or study",
      icon: ScanSearch,
      accent: "#B8862D",
      pastelBg: "#FFFBEB",
    },
    {
      id: "documento",
      es: "Documento",
      en: "Document",
      descEs: "Receta o informe médico",
      descEn: "Prescription or report",
      icon: FileText,
      accent: "#B8862D",
      pastelBg: "#F4F2E6",
    },
    {
      id: "sanador",
      es: "Sanador",
      en: "Healer",
      descEs: "Terapia o bienestar",
      descEn: "Therapy or wellness",
      icon: Sparkles,
      accent: "#c42342",
      pastelBg: "#FFF5F7",
    },
    {
      id: "nota",
      es: "Nota personal",
      en: "Personal note",
      descEs: "Dudas o reflexiones",
      descEn: "Questions or thoughts",
      icon: ClipboardList,
      accent: "#0e32f0",
      pastelBg: "#EAF4EC",
    },
  ];

function BitacoraTypeDropdown({
  value,
  onChange,
  isEs,
}: {
  value: string;
  onChange: (val: string) => void;
  isEs: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const normalized = value === "consulta" ? "cita" : value === "quimio" ? "procedimiento" : value;
  const activeOpt =
    BITACORA_TYPE_OPTIONS.find((o) => o.id === normalized) || BITACORA_TYPE_OPTIONS[7];
  const ActiveIcon = activeOpt.icon;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border bg-[#FAF8F5] px-3.5 py-2.5 text-left transition ${open
          ? "border-[#ec3657] bg-white ring-2 ring-[#ec3657]/25"
          : "border-espresso/10 hover:border-[#ec3657]/45 hover:bg-white"
          }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-sm"
            style={{ backgroundColor: activeOpt.pastelBg, color: activeOpt.accent }}
          >
            <ActiveIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-espresso">
              {isEs ? activeOpt.es : activeOpt.en}
            </p>
            <p className="truncate text-[10px] font-medium text-espresso/55">
              {isEs ? activeOpt.descEs : activeOpt.descEn}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-espresso/45 transition-transform duration-200 ${open ? "rotate-180 text-[#ec3657]" : ""
            }`}
        />
      </button>

      {open && (
        <div className="animate-fade-in absolute left-0 right-0 top-[calc(100%+6px)] z-50 grid grid-cols-1 gap-1 rounded-2xl border border-[#ec3657]/25 bg-white p-2 shadow-[0_18px_40px_rgba(38,35,34,0.16)] sm:grid-cols-2 sm:w-[380px]">
          {BITACORA_TYPE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = opt.id === activeOpt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onChange(opt.id);
                  setOpen(false);
                }}
                className={`group flex items-center gap-2.5 rounded-xl p-2 text-left transition ${isSelected
                  ? "bg-[#FFF5F7] ring-1 ring-[#ec3657]/45"
                  : "hover:bg-[#FAF8F5]"
                  }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition group-hover:scale-105"
                  style={{ backgroundColor: opt.pastelBg, color: opt.accent }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-espresso">
                    {isEs ? opt.es : opt.en}
                  </p>
                  <p className="truncate text-[10px] text-espresso/55">
                    {isEs ? opt.descEs : opt.descEn}
                  </p>
                </div>
                {isSelected && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ec3657] text-white">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const TIMELINE_META: Record<string, { es: string; en: string; emoji: string; bg: string }> = {
  etapa: { es: "Etapa", en: "Stage", emoji: "🌱", bg: "bg-[#F3EEFC]" },
  medicamento: { es: "Medicina", en: "Medication", emoji: "💊", bg: "bg-[#FAD4DC]" },
  cita: { es: "Cita", en: "Visit", emoji: "🩺", bg: "bg-[#D9E8FB]" },
  procedimiento: { es: "Procedimiento", en: "Procedure", emoji: "🏥", bg: "bg-[#E4E0FA]" },
  sintoma: { es: "Síntoma", en: "Symptom", emoji: "🌡️", bg: "bg-[#FFE0D2]" },
  diagnostico: { es: "Diagnóstico", en: "Diagnosis", emoji: "📋", bg: "bg-[#FFF5B8]" },
  documento: { es: "Documento", en: "Document", emoji: "📄", bg: "bg-[#EFEAE2]" },
  sanador: { es: "Sanador", en: "Healer", emoji: "✨", bg: "bg-[#FFE7D6]" },
  nota: { es: "Nota", en: "Note", emoji: "📝", bg: "bg-[#F1ECF5]" },
};

export const todayKey = () => new Date().toLocaleDateString("en-CA");

export const dayKeyOffset = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-CA");
};

/* ------------------------------------------------------------------ */
/*  Reproductor de práctica guiada (respiración + onda)                */
/* ------------------------------------------------------------------ */

export function PracticePlayer({
  item,
  isEs,
  healers = [],
  onViewHealer,
  onBookHealer,
}: {
  item: any;
  isEs: boolean;
  healers?: any[];
  onViewHealer?: (name: string) => void;
  onBookHealer?: (healerId?: number) => void;
}) {
  const [playing, setPlaying] = useState(true);
  const [secs, setSecs] = useState(0);

  // Parse total duration from item.duracion (e.g. "15 min" -> 900)
  const totalSecs = useMemo(() => {
    const raw = String(item.duracion || "15 min");
    const m = parseInt(raw.match(/\d+/)?.[0] || "15", 10);
    return m * 60;
  }, [item.duracion]);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setSecs((s) => (s >= totalSecs ? totalSecs : s + 1));
    }, 1000);
    return () => clearInterval(t);
  }, [playing, totalSecs]);

  const progressPct = Math.min(100, Math.round((secs / totalSecs) * 100));

  const formatTime = (total: number) => {
    const mm = String(Math.floor(total / 60)).padStart(2, "0");
    const ss = String(total % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  };

  const inhale = Math.floor(secs / 4) % 2 === 0;
  const meta = TYPE_META[item.tipo_contenido] || TYPE_META.meditacion_audio;
  const title = isEs ? item.titulo_es : item.titulo_en || item.titulo_es;
  const desc = isEs ? item.descripcion_es : item.descripcion_en || item.descripcion_es;
  const hasLink = typeof item.media_url === "string" && item.media_url.startsWith("http");

  const photoUrl =
    item.imagen_url ||
    (item.tipo_contenido === "video_bam"
      ? "/img/bam-movement.jpg"
      : item.tipo_contenido === "tapping_eft"
        ? "/img/tapping-eft.jpg"
        : item.tipo_contenido === "guia_autocuidado"
          ? "/img/healthy-cooking.jpg"
          : item.tipo_contenido === "musicoterapia"
            ? "/img/sound-healing.jpg"
            : item.tipo_contenido === "academia_lhe"
              ? "/img/academy-lesson.jpg"
              : item.tipo_contenido === "love_circle"
                ? "/img/love-circle.jpg"
                : "/img/meditation-calm.jpg");

  const skip = (delta: number) => {
    setSecs((s) => Math.max(0, Math.min(totalSecs, s + delta)));
  };

  const isReading = item.tipo_contenido === "libro" || item.tipo_contenido === "guia_pdf";
  const rawInstructor = String(item.instructor || "Love Heals Effect");
  const primaryHealerName = /kelsie/i.test(rawInstructor)
    ? "Kelsie Reynolds"
    : /omar/i.test(rawInstructor)
      ? "Omar Melero"
      : rawInstructor.split(/&|,/)[0].trim();

  const matchedHealer = healers.find((h: any) =>
    String(h.especialidad || "").toLowerCase().includes(primaryHealerName.split(" ")[0].toLowerCase())
  );
  const healerSpecialty = matchedHealer
    ? String(matchedHealer.especialidad || "").split("·").slice(1).join(" · ").trim() || matchedHealer.especialidad
    : /kelsie/i.test(primaryHealerName)
      ? isEs
        ? "Sobreviviente · Coach holística y Movimiento BAM"
        : "Survivor · Holistic Coach & BAM Movement"
      : /omar/i.test(primaryHealerName)
        ? isEs
          ? "Coach integrativo · Sistema nervioso y cuidadores"
          : "Integrative Coach · Nervous System & Caregivers"
        : isEs
          ? "Especialista en salud holística"
          : "Holistic health specialist";
  const healerBio = matchedHealer
    ? isEs
      ? matchedHealer.short_bio_es
      : matchedHealer.short_bio_en || matchedHealer.short_bio_es
    : "";

  const healerPortrait = /kelsie/i.test(primaryHealerName)
    ? "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80"
    : /omar/i.test(primaryHealerName)
      ? "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80"
      : /maya/i.test(primaryHealerName)
        ? "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=400&q=80"
        : "";

  return (
    <div className="-mt-2 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
      {/* Columna izquierda: Portada fotográfica real + reproductor compacto */}
      <div className="space-y-3.5 lg:col-span-6">
        <div className="relative overflow-hidden rounded-[26px] bg-[#FAF8F5] shadow-sm">
          <div className="relative h-48 w-full sm:h-52">
            <img src={photoUrl} alt={title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-espresso/65 via-espresso/15 to-transparent" />

            <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
              <span className="rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-espresso shadow-sm">
                {isEs ? meta.es : meta.en}
              </span>
              <span className="rounded-full bg-[#ec3657] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                {item.duracion || "15 min"}
              </span>
            </div>

            <div className="absolute bottom-3 left-4 right-4">
              <h4 className="line-clamp-2 text-lg font-bold leading-snug text-white drop-shadow-sm sm:text-xl">
                {title}
              </h4>
              <p className="mt-0.5 truncate text-xs font-medium text-white/85">
                {item.autor
                  ? `${item.autor} · ${isEs ? "Recomendado por" : "Recommended by"} ${primaryHealerName}`
                  : item.instructor
                    ? `${isEs ? "Compartido por" : "Shared by"} ${item.instructor}`
                    : "Love Heals Effect"}
              </p>
            </div>
          </div>
        </div>

        {/* Controles interactivos de audio/video */}
        {!isReading && (
          <div className="rounded-[24px] bg-[#FAF8F5] p-4 text-center">
            <div className="space-y-1">
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const newPct = Math.max(0, Math.min(1, clickX / rect.width));
                  setSecs(Math.round(newPct * totalSecs));
                }}
                className="group relative h-2 w-full cursor-pointer overflow-hidden rounded-full bg-espresso/10 transition hover:h-2.5"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FF6B86] to-[#ec3657] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-espresso/60">
                <span>{formatTime(secs)}</span>
                <span className="font-semibold text-espresso/45">
                  {playing ? (inhale ? (isEs ? "Inhala…" : "Inhale…") : isEs ? "Exhala…" : "Exhale…") : isEs ? "En pausa" : "Paused"}
                </span>
                <span>{formatTime(totalSecs)}</span>
              </div>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-3">
              <div className="hidden h-5 flex-1 items-center justify-center gap-1 sm:flex">
                {Array.from({ length: 14 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-full w-1 origin-center animate-wave rounded-full bg-[#ec3657]/55"
                    style={{
                      animationDelay: `${(i % 7) * 0.11}s`,
                      animationPlayState: playing ? "running" : "paused",
                    }}
                  />
                ))}
              </div>

              <div className="mx-auto flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => skip(-15)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-espresso/70 shadow-sm transition active:scale-90"
                  aria-label="-15 segundos"
                >
                  <span className="text-[11px] font-bold">-15s</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#ec3657] to-[#ec3657] text-white shadow-md transition duration-200 hover:scale-105 active:scale-95"
                  aria-label={playing ? "Pausar" : "Reproducir"}
                >
                  {playing ? <Pause className="h-5 w-5 fill-white" /> : <Play className="ml-0.5 h-5 w-5 fill-white" />}
                </button>

                <button
                  type="button"
                  onClick={() => skip(15)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-espresso/70 shadow-sm transition active:scale-90"
                  aria-label="+15 segundos"
                >
                  <span className="text-[11px] font-bold">+15s</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Columna derecha: Beneficio + Sanador con retrato real + Enlace externo */}
      <div className="flex flex-col justify-between gap-3.5 lg:col-span-6">
        <div className="rounded-2xl bg-[#FAF8F5] p-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0e32f0]">
            {isEs ? "¿Qué vas a manejar / en qué te ayuda?" : "What does this help you manage?"}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-espresso/80 sm:text-sm">{desc}</p>
        </div>

        {primaryHealerName && primaryHealerName !== "Love Heals Effect" && (
          <div className="rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              {healerPortrait ? (
                <img
                  src={healerPortrait}
                  alt={primaryHealerName}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ec3657] to-[#c42342] text-base font-bold text-white">
                  {primaryHealerName.charAt(0)}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0e32f0]">
                  {isEs ? "Sanador especialista" : "Specialist healer"}
                </p>
                <p className="truncate text-sm font-bold text-espresso">{primaryHealerName}</p>
                <p className="line-clamp-1 text-[11px] font-semibold text-[#c42342]">{healerSpecialty}</p>
              </div>
            </div>
            {healerBio && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-espresso/70">{healerBio}</p>}
            {(onViewHealer || onBookHealer) && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-espresso/5 pt-2.5">
                {onViewHealer && (
                  <button
                    type="button"
                    onClick={() => onViewHealer(primaryHealerName)}
                    className="rounded-full bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-espresso transition hover:bg-espresso/10"
                  >
                    {isEs ? "Ver perfil y recursos" : "Profile & resources"}
                  </button>
                )}
                {onBookHealer && (
                  <button
                    type="button"
                    onClick={() => onBookHealer(matchedHealer?.id)}
                    className="rounded-full bg-[#ec3657] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#d86c88]"
                  >
                    {isEs ? "Reservar sesión" : "Book session"}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {hasLink && (
          <a
            href={item.media_url}
            target="_blank"
            rel="noreferrer"
            className={`flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition ${item.tipo_contenido === "spotify"
              ? "bg-[#0e32f0] text-white shadow-sm hover:brightness-105"
              : "border border-[#ec3657]/35 bg-[#FDF3EF] text-[#c42342] hover:bg-[#ec3657] hover:text-white"
              }`}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {item.tipo_contenido === "spotify"
              ? isEs
                ? "Escuchar playlist en Spotify"
                : "Listen to playlist on Spotify"
              : item.tipo_contenido === "libro"
                ? isEs
                  ? "Ver libro completo"
                  : "View full book"
                : isEs
                  ? "Abrir práctica en pantalla completa"
                  : "Open full practice"}
          </a>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Mini calendario                                                    */
/* ------------------------------------------------------------------ */

export function MiniCalendar({
  marks,
  selected,
  onSelect,
  isEs,
}: {
  marks: Record<string, { med: number; ses: number }>;
  selected: string;
  onSelect: (k: string) => void;
  isEs: boolean;
}) {
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });

  const first = new Date(cursor.y, cursor.m, 1);
  const lead = (first.getDay() + 6) % 7; // lunes primero
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: Array<number | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const monthLabel = first.toLocaleDateString(isEs ? "es-ES" : "en-US", {
    month: "long",
    year: "numeric",
  });
  const weekdays = isEs
    ? ["L", "M", "X", "J", "V", "S", "D"]
    : ["M", "T", "W", "T", "F", "S", "S"];

  const shift = (delta: number) =>
    setCursor((c) => {
      const d = new Date(c.y, c.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/70"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-base font-bold capitalize text-espresso">
          {monthLabel}
        </span>
        <button
          type="button"
          onClick={() => shift(1)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/70"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {weekdays.map((w, i) => (
          <span key={i} className="pb-1 text-[11px] font-bold text-espresso/45">
            {w}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={i} />;
          const key = `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
          const mark = marks[key];
          const isSel = key === selected;
          const isToday = key === todayKey();
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect(key)}
              className={`mx-auto flex h-10 w-10 flex-col items-center justify-center rounded-full text-sm font-semibold transition ${isSel
                ? "bg-[#ec3657] text-white shadow-md"
                : isToday
                  ? "bg-[#FDECEF] text-[#c42342]"
                  : "text-espresso hover:bg-[#FAF8F5]"
                }`}
            >
              <span className="leading-none">{day}</span>
              <span className="mt-0.5 flex h-1.5 gap-0.5">
                {mark?.med ? (
                  <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-white" : "bg-[#0e32f0]"}`} />
                ) : null}
                {mark?.ses ? (
                  <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-white/80" : "bg-[#ec3657]"}`} />
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-4 text-[11px] font-semibold text-espresso/60">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#0e32f0]" />
          {isEs ? "Cita médica" : "Medical visit"}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ec3657]" />
          {isEs ? "Sesión con sanador" : "Healer session"}
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Panel principal                                                    */
/* ------------------------------------------------------------------ */

const REFRESH_BRIEFING_ON = new Set([
  "add_medication",
  "delete_medication",
  "add_medical_appointment",
  "delete_medical_appointment",
  "book_healer_session",
  "add_bitacora",
]);

function PacienteDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale } = useLanguage();
  const isEs = locale === "es";
  const t = (es: string, en: string) => (isEs ? es : en);

  const rawTab = searchParams.get("tab") || "inicio";
  const activeTab = rawTab === "practicas" ? "recursos" : rawTab;

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [rawData, setData] = useState<any>(null);
  const data = useAutoTranslateDashboardData(rawData, locale);
  const [diary, setDiary] = useState<Record<string, any>>({});

  const [sheet, setSheet] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [apptConflict, setApptConflict] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    const key = `lhe_welcome_seen_paciente_${uid}`;
    const bDiary = data?.ficha?.bienestar_diario || {};
    const pendingInDb = bDiary[`_welcome_pending_${uid}`] === true;
    const seenInDb = bDiary[`_welcome_seen_${uid}`] === true;

    if (seenInDb) {
      localStorage.setItem(key, "1");
      return;
    }

    if (pendingInDb && !localStorage.getItem(key)) {
      localStorage.setItem(key, "1");
      setShowWelcome(true);
      fetch("/api/paciente/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => { });
    }
  }, [data?.user?.id, data?.ficha?.bienestar_diario]);

  const dismissWelcome = () => {
    const uid = data?.user?.id;
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_welcome_seen_paciente_${uid}`, "1");
      fetch("/api/paciente/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => { });
    }
    setShowWelcome(false);
  };
  const [form, setForm] = useState<Record<string, string>>({});
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docError, setDocError] = useState("");
  const [playerItem, setPlayerItem] = useState<any>(null);
  const [miniAudio, setMiniAudio] = useState<{ item: any; seconds: number } | null>(null);
  const [lockedItem, setLockedItem] = useState<any>(null);

  const [resourceFilter, setResourceFilter] = useState("todos");
  const [saludView, setSaludView] = useState<"linea" | "medicinas" | "medicos" | "ficha" | "documentos">("linea");
  const [timelineFilter, setTimelineFilter] = useState("todo");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [selectedDay, setSelectedDay] = useState(todayKey());

  // IA
  const [briefing, setBriefing] = useState<any>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [reco, setReco] = useState<any>(null);
  const [consult, setConsult] = useState<any>(null);
  const [organizing, setOrganizing] = useState(false);
  const [recording, setRecording] = useState(false);
  const recognitionRef = useRef<any>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageSeqRef = useRef(0);

  const fv = (k: string, d = "") => form[k] ?? d;
  const fs =
    (k: string) =>
      (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((p) => ({ ...p, [k]: e.target.value }));
  const openSheet = (name: string, initial: Record<string, string> = {}) => {
    setForm(initial);
    setDocFile(null);
    setDocError("");
    setSheet(name);
  };

  const showToast = (msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => setToast(null), 1900);
  };

  const fetchingRef = useRef(false);
  const lastDailyMutationAtRef = useRef(0);
  const pendingDailyMutationsRef = useRef(0);

  const fetchDashboard = async (silent = false) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch("/api/paciente/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (res.status === 401 || json.unauthorized) {
        router.replace("/auth/login?rol=paciente");
        return;
      }
      if (json.ok) {
        setData(json);
        const activeTag =
          typeof document !== "undefined" ? document.activeElement?.tagName : "";
        const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
        const hasRecentMutation =
          pendingDailyMutationsRef.current > 0 ||
          Date.now() - lastDailyMutationAtRef.current < 8000;
        if (!silent || (!isTyping && !hasRecentMutation)) {
          setDiary(json.ficha.bienestar_diario || {});
        }
      }
    } catch (err) {
      console.error("Error cargando panel de la paciente:", err);
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  };

  /** Llamada a PONO IA (POST). */
  const callAI = async (action: string, payload: Record<string, any> = {}) => {
    try {
      const res = await fetch("/api/paciente/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          payload: { locale, today: todayKey(), ...payload },
        }),
      });
      const json = await res.json();
      if (json.ok) return json;
      showToast(json.error || t("PONO IA no pudo responder", "PONO AI could not respond"));
    } catch (err) {
      console.error("Error PONO IA:", err);
    }
    return null;
  };

  const fetchBriefing = async (lastMood?: string | null) => {
    setBriefingLoading(true);
    const log = diary[todayKey()] || {};
    const res = await callAI("ai_briefing", { lastMood: lastMood ?? log.mood ?? null });
    if (res) setBriefing(res);
    setBriefingLoading(false);
  };

  useEffect(() => {
    void fetchDashboard();
    const onRefresh = () => {
      void fetchDashboard(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchDashboard(true);
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchDashboard(true);
      }
    }, 12000);
    window.addEventListener("lhe-refresh-dashboard", onRefresh);
    window.addEventListener("focus", onRefresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("lhe-refresh-dashboard", onRefresh);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && data) fetchBriefing();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, locale]);

  const runAction = async (
    action: string,
    payload: Record<string, any> = {}, message: string = "",
    options: { refetch?: boolean } = { refetch: true }
  ) => {
    const isStageUpdate = action === "update_stage" && Boolean(payload.etapa_actual);
    const prevStage = data?.ficha?.etapa_actual;
    const stageSeq = isStageUpdate ? ++stageSeqRef.current : 0;

    if (isStageUpdate) {
      setData((prev: any) =>
        prev
          ? { ...prev, ficha: { ...prev.ficha, etapa_actual: payload.etapa_actual } }
          : prev
      );
      if (message) showToast(message);
    }

    if (!isStageUpdate) setSubmittingAction(true);
    try {
      const res = await fetch("/api/paciente/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const json = await res.json();
      if (json.ok) {
        if (json.inviteLink) {
          setForm((prev) => ({ ...prev, _inviteLink: json.inviteLink }));
        }
        if (isStageUpdate) {
          // No hacemos fetchDashboard() aquí para evitar que una respuesta anterior devuelva la etapa visualmente
        } else if (
          (action === "add_document" || action === "delete_document") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? { ...prev, ficha: { ...prev.ficha, documentos_oncologo: json.items } }
              : prev
          );
        } else if (
          (action === "add_medication" ||
            action === "update_medication" ||
            action === "delete_medication") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? { ...prev, ficha: { ...prev.ficha, medicamentos_y_horarios: json.items } }
              : prev
          );
        } else if (
          (action === "add_supplement" ||
            action === "update_supplement" ||
            action === "delete_supplement") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? { ...prev, ficha: { ...prev.ficha, suplementos: json.items } }
              : prev
          );
        } else if (
          (action === "add_body_movement" ||
            action === "update_body_movement" ||
            action === "delete_body_movement") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? {
                  ...prev,
                  bodyMovements: json.items,
                  ficha: {
                    ...prev.ficha,
                    bienestar_diario: {
                      ...(prev.ficha?.bienestar_diario || {}),
                      _body_movements: json.items,
                    },
                  },
                }
              : prev
          );
          setDiary((prev: any) => ({ ...(prev || {}), _body_movements: json.items }));
        } else if (
          (action === "add_medical_appointment" ||
            action === "update_medical_appointment" ||
            action === "delete_medical_appointment" ||
            action === "mark_calendar_attendance") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? { ...prev, ficha: { ...prev.ficha, citas_medicas: json.items } }
              : prev
          );
        } else if (options.refetch !== false) {
          void fetchDashboard();
        }
        if (REFRESH_BRIEFING_ON.has(action) && (!isStageUpdate || stageSeq === stageSeqRef.current)) {
          void fetchBriefing();
        }
        if (!isStageUpdate && message) {
          setTimeout(() => showToast(message), 60);
        }
        return true;
      }
      if (isStageUpdate && prevStage && stageSeq === stageSeqRef.current) {
        setData((prev: any) =>
          prev ? { ...prev, ficha: { ...prev.ficha, etapa_actual: prevStage } } : prev
        );
      }
      showToast(json.error || t("No se pudo guardar", "Could not save"));
    } catch (err) {
      if (isStageUpdate && prevStage && stageSeq === stageSeqRef.current) {
        setData((prev: any) =>
          prev ? { ...prev, ficha: { ...prev.ficha, etapa_actual: prevStage } } : prev
        );
      }
      console.error("Error ejecutando acción:", err);
    } finally {
      if (!isStageUpdate) setSubmittingAction(false);
    }
    return false;
  };

  /** Actualiza el check-in del día de forma instantánea (optimista). */
  const updateDaily = (patch: {
    mood?: string;
    water?: number;
    waterGoal?: number;
    sleep?: number;
    sleepGoal?: number;
    habits?: Record<string, boolean>;
    date?: string;
  }) => {
    const key = patch.date || todayKey();
    setDiary((prev) => {
      const cur = prev[key] || {};
      return {
        ...prev,
        ...(patch.waterGoal !== undefined ? { _water_goal: patch.waterGoal } : {}),
        ...(patch.sleepGoal !== undefined ? { _sleep_goal: patch.sleepGoal } : {}),
        [key]: {
          ...cur,
          ...(patch.mood !== undefined ? { mood: patch.mood } : {}),
          ...(patch.water !== undefined
            ? { water: patch.water, litros: vasosALitrosNumero(patch.water) }
            : {}),
          ...(patch.waterGoal !== undefined ? { waterGoal: patch.waterGoal } : {}),
          ...(patch.sleep !== undefined ? { sleep: patch.sleep } : {}),
          ...(patch.sleepGoal !== undefined ? { sleepGoal: patch.sleepGoal } : {}),
          ...(patch.habits ? { habits: { ...(cur.habits || {}), ...patch.habits } } : {}),
        },
      };
    });
    if (patch.date && patch.date !== todayKey() && patch.water !== undefined) {
      showToast(
        t(
          `Guardado en ayer: ${patch.water} vasos (${formatearLitros(patch.water)}) 💧`,
          `Saved for yesterday: ${patch.water} glasses (${formatearLitros(patch.water)}) 💧`
        )
      );
    }
    if (patch.date && patch.date !== todayKey() && patch.sleep !== undefined) {
      showToast(
        t(
          `Sueño de ayer guardado: ${patch.sleep} h 🌙`,
          `Yesterday's sleep saved: ${patch.sleep} h 🌙`
        )
      );
    }
    lastDailyMutationAtRef.current = Date.now();
    pendingDailyMutationsRef.current += 1;
    void runAction("update_daily", { date: key, ...patch }, "", { refetch: false }).finally(
      () => {
        pendingDailyMutationsRef.current = Math.max(0, pendingDailyMutationsRef.current - 1);
        lastDailyMutationAtRef.current = Date.now();
      }
    );
  };

  /** Elige un ánimo y pide a PONO IA recursos acordes. */
  const chooseMood = async (moodId: string, note = "") => {
    if (!note) updateDaily({ mood: moodId });
    setReco({ mood: moodId, loading: true, message: "", picks: [] });
    const res = await callAI("ai_recommend", { mood: moodId, note });
    setReco(res ? { mood: moodId, loading: false, message: res.message, picks: res.picks } : { mood: moodId, loading: false, message: "", picks: [] });
  };

  const openConsult = (audience: "medico" | "sanador") => {
    setConsult({ audience });
    setSheet("consult");
  };

  const organizeWithAI = async () => {
    const text = fv("relato").trim();
    if (text.length < 3) {
      showToast(t("Cuéntame primero qué pasó", "Tell me first what happened"));
      return;
    }
    setOrganizing(true);
    const res = await callAI("ai_structure", { text });
    if (res?.entry) {
      const e = res.entry;
      setForm((p) => ({
        ...p,
        tipo: e.tipo,
        titulo: e.titulo,
        fecha: e.fecha,
        medico: e.medico || "",
        lugar: e.lugar || "",
        detalle: e.detalle,
        etiquetas: (e.etiquetas || []).join(", "),
        origen: "ia",
      }));
      showToast(t("PONO IA organizó tu bitácora ✨", "PONO AI organized your journal ✨"));
    }
    setOrganizing(false);
  };

  const toggleVoice = () => {
    if (recording) {
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      showToast(t("Tu navegador no permite dictado; escribe tu relato.", "Your browser doesn't support dictation; type your story."));
      return;
    }
    const rec = new SR();
    rec.lang = isEs ? "es-ES" : "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onstart = () => setRecording(true);
    rec.onresult = (ev: any) => {
      let txt = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) txt += `${ev.results[i][0].transcript} `;
      }
      if (txt.trim()) setForm((p) => ({ ...p, detalle: p.detalle ? `${p.detalle} ${txt.trim()}` : txt.trim() }));
    };
    rec.onerror = () => setRecording(false);
    rec.onend = () => setRecording(false);
    recognitionRef.current = rec;
    rec.start();
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/auth/login");
      router.refresh();
    }
  };

  const goToTab = (tabId: string) => {
    router.push(tabId === "inicio" ? "/paciente" : `/paciente?tab=${tabId}`, { scroll: false });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openResource = (item: any, canOpen: boolean) => {
    if (!canOpen) {
      setLockedItem(item);
      setSheet("premium");
      return;
    }
    setPlayerItem(item);
    setMiniAudio(null);
    setSheet("player");
  };

  const resourcesState: ResourcesUserState = useMemo(() => {
    const raw = diary?._recursos_estado;
    if (raw && typeof raw === "object") {
      return {
        favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
        progress: raw.progress && typeof raw.progress === "object" ? raw.progress : {},
      };
    }
    return { favorites: [], progress: {} };
  }, [diary]);

  const toggleFavoriteResource = async (resourceId: string) => {
    const isFav = resourcesState.favorites.includes(resourceId);
    const nextFavs = isFav
      ? resourcesState.favorites.filter((id) => id !== resourceId)
      : [resourceId, ...resourcesState.favorites];
    setData((prev: any) =>
      prev?.ficha
        ? {
          ...prev,
          ficha: {
            ...prev.ficha,
            bienestar_diario: {
              ...(prev.ficha.bienestar_diario || {}),
              _recursos_estado: { ...resourcesState, favorites: nextFavs },
            },
          },
        }
        : prev
    );
    showToast(isFav ? t("Quitado de favoritos", "Removed from favorites") : t("Guardado en favoritos ❤️", "Saved to favorites ❤️"));
    await fetch("/api/paciente/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_favorite_resource", payload: { resourceId } }),
    }).catch(() => undefined);
  };

  const saveResourceProgress = async (resourceId: string, entry: ResourceProgressEntry) => {
    const nextProgress = {
      ...resourcesState.progress,
      [resourceId]: { ...(resourcesState.progress[resourceId] || {}), ...entry },
    };
    setData((prev: any) =>
      prev?.ficha
        ? {
          ...prev,
          ficha: {
            ...prev.ficha,
            bienestar_diario: {
              ...(prev.ficha.bienestar_diario || {}),
              _recursos_estado: { ...resourcesState, progress: nextProgress },
            },
          },
        }
        : prev
    );
    await fetch("/api/paciente/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_resource_progress",
        payload: { resourceId, ...entry },
      }),
    }).catch(() => undefined);
  };

  /* ----------------------- Derivados y Reinicio Diario (00:00) ----------------------- */

  const [currentDateKey, setCurrentDateKey] = useState(todayKey);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = todayKey();
      setCurrentDateKey((prev) => (prev !== next ? next : prev));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const ficha = data?.ficha;
  const user = data?.user;
  const caregiver = data?.caregiver;
  const isPremium = user?.nivel_suscripcion === "pagada";

  const todayLog = diary[currentDateKey] || {};
  const todayHabits: Record<string, boolean> = todayLog.habits || {};
  const water: number = todayLog.water || 0;
  const waterGoal: number = Number(
    todayLog.waterGoal || diary._water_goal || 8
  );
  const sleep: number | null =
    typeof todayLog.sleep === "number" ? todayLog.sleep : null;
  const sleepGoal: number = Number(
    todayLog.sleepGoal || diary._sleep_goal || data?.sleepGoal || 8
  );
  const currentMood = MOODS.find((m) => m.id === todayLog.mood) || null;
  const avatarUrl: string =
    diary._profile_avatar ?? ficha?.bienestar_diario?._profile_avatar ?? "";

  const PRESET_AVATARS = useMemo(
    () => [
      {
        id: "hibisco",
        labelEs: "Hibisco",
        labelEn: "Hibiscus",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FAD4DC"/><stop offset="100%" stop-color="#FF6B86"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌺</text></svg>`
        )}`,
      },
      {
        id: "loto",
        labelEs: "Flor de Loto",
        labelEn: "Lotus",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FDE3E8"/><stop offset="100%" stop-color="#E4E0FA"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌸</text></svg>`
        )}`,
      },
      {
        id: "naturaleza",
        labelEs: "Calma Verde",
        labelEn: "Green Calm",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F3EEFC"/><stop offset="100%" stop-color="#76C7BD"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌿</text></svg>`
        )}`,
      },
      {
        id: "mariposa",
        labelEs: "Renacer",
        labelEn: "Rebirth",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E7E3FF"/><stop offset="100%" stop-color="#B8A9F5"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🦋</text></svg>`
        )}`,
      },
      {
        id: "sol",
        labelEs: "Luz Aloha",
        labelEn: "Aloha Sun",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF5B8"/><stop offset="100%" stop-color="#F7C97E"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">✨</text></svg>`
        )}`,
      },
    ],
    []
  );

  const resizeImageToAvatar = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const size = 256;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas no disponible"));
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        img.onerror = () => reject(new Error("Imagen inválida"));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
      reader.readAsDataURL(file);
    });

  const medReminders = useMemo(() => {
    if (!ficha) return [];
    const dayMap = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
    const todayDow = dayMap[new Date().getDay()];
    const todayStr = todayKey();
    const list: Array<{
      key: string;
      mainKey: string;
      kind: "med" | "supp";
      label: string;
      dosis: string;
      indicaciones: string;
      sub: string;
      horarios: string[];
      doses: Array<{ key: string; time: string; idx: number }>;
    }> = [];

    const pushItems = (items: any[], prefix: "med" | "supp") => {
      items.forEach((m: any, i: number) => {
        if (
          m.repeticion === "dias_semana" &&
          Array.isArray(m.dias_semana) &&
          m.dias_semana.length > 0 &&
          !m.dias_semana.includes(todayDow)
        ) {
          return;
        }
        if (m.repeticion === "por_dias" && m.fecha_inicio && m.duracion_dias) {
          const start = new Date(`${String(m.fecha_inicio).slice(0, 10)}T12:00:00`);
          const now = new Date(`${todayStr}T12:00:00`);
          const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays < 0 || diffDays >= Number(m.duracion_dias)) return;
        }
        const id = m.id ?? i;
        const horarios: string[] =
          Array.isArray(m.horarios) && m.horarios.length > 0
            ? m.horarios
            : [m.horario || "08:00 AM"];
        const doses = horarios.map((h, dIdx) => ({
          key: `${prefix}-${id}-${dIdx}`,
          time: h,
          idx: dIdx,
        }));
        list.push({
          key: `${prefix}-${id}`,
          mainKey: `${prefix}-${id}`,
          kind: prefix,
          label: m.nombre,
          dosis: m.dosis || "",
          indicaciones: m.indicaciones || "",
          sub: `${m.dosis || ""}${horarios.length ? ` · ${horarios.join(" · ")}` : ""}`,
          horarios,
          doses,
        });
      });
    };

    pushItems(ficha.medicamentos_y_horarios || [], "med");
    pushItems(ficha.suplementos || [], "supp");
    return list;
  }, [ficha]);

  const movementReminders = useMemo(() => {
    const rawMovements = Array.isArray(data?.bodyMovements) && data.bodyMovements.length > 0
      ? data.bodyMovements
      : Array.isArray(diary?._body_movements)
        ? diary._body_movements
        : [];
    const dayMap = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
    const todayDow = dayMap[new Date().getDay()];
    const todayStr = todayKey();
    const list: Array<{
      key: string;
      mainKey: string;
      kind: "mov";
      label: string;
      dosis: string;
      indicaciones: string;
      sub: string;
      horarios: string[];
      doses: Array<{ key: string; time: string; idx: number }>;
    }> = [];

    rawMovements.forEach((m: any, i: number) => {
      if (
        m.repeticion === "dias_semana" &&
        Array.isArray(m.dias_semana) &&
        m.dias_semana.length > 0 &&
        !m.dias_semana.includes(todayDow)
      ) {
        return;
      }
      if (m.repeticion === "por_dias" && m.fecha_inicio && m.duracion_dias) {
        const start = new Date(`${String(m.fecha_inicio).slice(0, 10)}T12:00:00`);
        const now = new Date(`${todayStr}T12:00:00`);
        const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays >= Number(m.duracion_dias)) return;
      }
      const id = m.id ?? i;
      const horarios: string[] =
        Array.isArray(m.horarios) && m.horarios.length > 0
          ? m.horarios
          : [m.horario || "09:00 AM"];
      const doses = horarios.map((h, dIdx) => ({
        key: `mov-${id}-${dIdx}`,
        time: h,
        idx: dIdx,
      }));
      list.push({
        key: `mov-${id}`,
        mainKey: `mov-${id}`,
        kind: "mov",
        label: m.nombre,
        dosis: m.dosis || "",
        indicaciones: m.indicaciones || "",
        sub: `${m.dosis || ""}${horarios.length ? ` · ${horarios.join(" · ")}` : ""}`,
        horarios,
        doses,
      });
    });

    return list;
  }, [data?.bodyMovements, diary?._body_movements]);

  const { medsDone, medsPct } = useMemo(() => {
    if (!medReminders.length) return { medsDone: 0, medsPct: 0 };
    let completedMeds = 0;
    let totalDoses = 0;
    let takenDoses = 0;
    medReminders.forEach((m) => {
      const doses = m.doses || [];
      totalDoses += doses.length;
      let medTakenCount = 0;
      doses.forEach((d) => {
        const isTaken = Boolean(
          todayHabits[d.key] ?? (doses.length === 1 ? todayHabits[m.mainKey] : false)
        );
        if (isTaken) {
          takenDoses++;
          medTakenCount++;
        }
      });
      if (doses.length > 0 && medTakenCount === doses.length) {
        completedMeds++;
      }
    });
    return {
      medsDone: completedMeds,
      medsPct: totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0,
    };
  }, [medReminders, todayHabits]);

  const dayHasActivity = (key: string) => {
    const l = diary[key];
    if (!l) return false;
    return Boolean(l.mood) || (l.water || 0) > 0 || Object.values(l.habits || {}).some(Boolean);
  };

  const streak = useMemo(() => {
    let n = 0;
    let offset = dayHasActivity(dayKeyOffset(0)) ? 0 : -1;
    while (dayHasActivity(dayKeyOffset(offset)) && n < 365) {
      n++;
      offset--;
    }
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diary]);

  const resources: any[] = data?.resources || [];
  const canOpenItem = (r: any) => r.es_gratuito !== false || isPremium;

  /** Línea de tiempo personal de la paciente (las notas de sanadores se gestionan por separado en la BD). */
  const timeline = useMemo(() => {
    if (!ficha) return [];
    return [...(ficha.bitacora_clinica || [])].sort(
      (a: any, b: any) =>
        String(b.fecha).localeCompare(String(a.fecha)) ||
        String(b.creado_en || "").localeCompare(String(a.creado_en || ""))
    );
  }, [ficha]);

  const doctors = useMemo(() => {
    if (!ficha) return [];
    const map = new Map<string, { name: string; count: number; last: string; rol: string; telefono: string }>();
    timeline.forEach((e: any) => {
      const n = String(e.medico || "").trim();
      if (!n) return;
      const k = n.toLowerCase();
      const cur = map.get(k) || { name: n, count: 0, last: "", rol: "", telefono: "" };
      cur.count++;
      if (String(e.fecha) > cur.last) cur.last = String(e.fecha);
      map.set(k, cur);
    });
    (ficha.contactos_personales || []).forEach((c: any) => {
      if (!/(onc|\bdr|dra\b|doctor|médic|medic|cirujan|clínic|clinic|nutri)/i.test(`${c.rol} ${c.nombre}`)) return;
      const k = String(c.nombre).trim().toLowerCase();
      const cur = map.get(k) || { name: String(c.nombre), count: 0, last: "", rol: "", telefono: "" };
      cur.rol = c.rol;
      cur.telefono = c.telefono;
      map.set(k, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.last.localeCompare(a.last));
  }, [ficha, timeline]);

  const visibleTimeline = timeline.filter((e: any) => {
    if (timelineFilter !== "todo" && e.tipo !== timelineFilter) return false;
    if (doctorFilter && String(e.medico || "").toLowerCase() !== doctorFilter.toLowerCase()) return false;
    return true;
  });

  const { marks, eventsByDay, upcoming } = useMemo(() => {
    const marks: Record<string, { med: number; ses: number }> = {};
    const eventsByDay: Record<string, any[]> = {};
    if (!ficha || !data) return { marks, eventsByDay, upcoming: [] as any[] };
    const push = (key: string, ev: any, kind: "med" | "ses") => {
      marks[key] = marks[key] || { med: 0, ses: 0 };
      marks[key][kind]++;
      (eventsByDay[key] = eventsByDay[key] || []).push(ev);
    };
    (ficha.citas_medicas || []).forEach((c: any, idx: number) => {
      if (c.asistencia === "asistida" || c.asistencia === "no_asistida") return;
      push(
        String(c.fecha).slice(0, 10),
        {
          kind: "med",
          id: c.id,
          idx,
          title: c.titulo,
          sub: `${c.hora || ""}${c.hora && c.lugar ? " · " : ""}${c.lugar || ""}`.trim(),
          hora: c.hora || "",
          lugar: c.lugar || "",
          medico: c.medico || "",
          notas: c.notas || "",
          asistencia: c.asistencia || "pendiente",
          date: String(c.fecha).slice(0, 10),
        },
        "med"
      );
    });
    (data.healerSessions || [])
      .filter((s: any) => s.estado_cita !== "cancelada" && s.estado_cita !== "completada")
      .forEach((s: any) => {
        const rawTime = String(s.fecha_sesion || "");
        const parsedDate = rawTime ? new Date(rawTime) : null;
        const hasValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
        const localDay = hasValidDate
          ? parsedDate.toLocaleDateString("en-CA")
          : rawTime.slice(0, 10);
        const timePart = hasValidDate
          ? parsedDate.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          })
          : rawTime.includes("T")
            ? rawTime.slice(11, 16)
            : "";
        const rawLoc = String(s.enlace_o_lugar || "");
        const confirmedByHealer = /\[CONFIRMADA\]/i.test(rawLoc);
        const circleMatch = rawLoc.match(/^\[CIRCLE:(\d+)\]\s*/);
        const isCircle = Boolean(circleMatch);
        const circleId = circleMatch ? Number(circleMatch[1]) : undefined;
        const cleanLoc = rawLoc
          .replace(/^\[CIRCLE:\d+\]\s*/i, "")
          .replace(/^\[CONFIRMADA\]\s*/i, "");
        const [cleanTitle, extractedLink] = cleanLoc.split(" | ");
        const healerMessage =
          s.estado_cita !== "completada" ? String(s.recomendaciones_dadas || "").trim() : "";
        const chatCount = parseSessionChat(s).length;
        const hProf = (data?.healers || []).find(
          (h: any) => Number(h.sanador_usuario_id) === Number(s.sanador_usuario_id)
        );
        const rawSpec = String(hProf?.especialidad || "");
        const healerName =
          hProf?.healerName || rawSpec.split("·")[0].trim() || (isEs ? "Sanador" : "Healer");
        const healerSpecialty = rawSpec.includes("·")
          ? rawSpec.split("·").slice(1).join("·").trim()
          : rawSpec;
        const healerAvatar = String(hProf?.imagen_url || "");
        push(
          localDay,
          {
            kind: "ses",
            sessionId: s.id,
            isCircle,
            circleId,
            confirmedByHealer,
            healerMessage,
            chatCount,
            healerName,
            healerSpecialty,
            healerAvatar,
            sample: Boolean(s.sample),
            title: cleanTitle || s.enlace_o_lugar,
            hora: timePart,
            sub: `${s.modalidad === "presencial" ? (isEs ? "Presencial Honolulu" : "In-person Honolulu") : isCircle ? (isEs ? "Encuentro en vivo" : "Live gathering") : "Meet / Zoom en vivo"}`,
            modalidad: s.modalidad || "online",
            estado: s.estado_cita || "programada",
            gratis: Boolean(s.es_sesion_gratuita_mensual),
            zoomUrl: (extractedLink || "").trim() || s.zoom_url || "",
            date: localDay,
          },
          "ses"
        );
      });
    const today = todayKey();
    const upcoming = Object.entries(eventsByDay)
      .filter(([k]) => k >= today)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, evs]) => evs);
    return { marks, eventsByDay, upcoming };
  }, [ficha, data]);

  const fmtDate = (d: string) =>
    new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString(isEs ? "es-ES" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

  /* ----------------------- Centro de Notificaciones y Menú de Perfil ----------------------- */
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [readNotifs, setReadNotifs] = useState<Record<string, boolean>>({});
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(`lhe_notifs_read_paciente_${uid}_${todayKey()}`);
      if (saved) setReadNotifs(JSON.parse(saved));
    } catch {
      /* ignore */
    }
  }, [data?.user?.id]);

  useEffect(() => {
    if (!notifOpen && !profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [notifOpen, profileMenuOpen]);

  const to24hMinutes = (time12: string): number => {
    const clean = (time12 || "").trim().toUpperCase();
    const m = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (!m) return 8 * 60;
    let h = Number(m[1]) % 12;
    const min = Number(m[2]);
    if (m[3] === "PM") h += 12;
    return h * 60 + min;
  };

  const notifications = useMemo(() => {
    const items: Array<{
      id: string;
      kind: "dose" | "appt" | "mood" | "water";
      title: string;
      subtitle: string;
      badge: string;
      urgent?: boolean;
      doseKey?: string;
      mainKey?: string;
      allDoseKeys?: string[];
      actionUrl?: string;
      actionLabel?: string;
      tabTarget: string;
    }> = [];

    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const ORDINALS_ES = ["1ª toma", "2ª toma", "3ª toma", "4ª toma", "5ª toma", "6ª toma"];
    const ORDINALS_EN = ["1st dose", "2nd dose", "3rd dose", "4th dose", "5th dose", "6th dose"];

    // 1. Tomas de medicinas y suplementos pendientes hoy
    medReminders.forEach((m) => {
      const doses = m.doses || [];
      const allDoseKeys = doses.map((d) => d.key);
      doses.forEach((d, idx) => {
        const isTaken = Boolean(
          todayHabits[d.key] ?? (doses.length === 1 ? todayHabits[m.mainKey] : false)
        );
        if (isTaken) return;
        const doseMins = to24hMinutes(d.time);
        const isDueNow = nowMins >= doseMins;
        const ord =
          doses.length === 1
            ? isEs ? "Toma del día" : "Daily dose"
            : isEs
              ? ORDINALS_ES[idx] || `Toma ${idx + 1}`
              : ORDINALS_EN[idx] || `Dose ${idx + 1}`;
        items.push({
          id: `notif-dose-${d.key}`,
          kind: "dose",
          title: `${m.label}${m.dosis ? ` · ${m.dosis}` : ""}`,
          subtitle: `${ord} · ${d.time}${m.indicaciones ? ` (${m.indicaciones})` : ""}`,
          badge: isDueNow
            ? isEs ? `⏰ Es hora · ${d.time}` : `⏰ Due now · ${d.time}`
            : d.time,
          urgent: isDueNow,
          doseKey: d.key,
          mainKey: m.mainKey,
          allDoseKeys,
          tabTarget: "alertas&sub=medicinas",
        });
      });
    });

    // 2. Confirmaciones y mensajes de sanadores + próximas citas
    const today = todayKey();
    const tomorrow = dayKeyOffset(1);
    const nowMs = Date.now();

    upcoming
      .filter((ev: any) => ev.kind === "ses" && (ev.confirmedByHealer || ev.healerMessage))
      .forEach((ev: any) => {
        const isToday = ev.date === today;
        const isTomorrow = ev.date === tomorrow;
        const dateBadge = isToday
          ? isEs ? "Hoy" : "Today"
          : isTomorrow
            ? isEs ? "Mañana" : "Tomorrow"
            : fmtDate(ev.date);
        const hasHttpLink = Boolean(ev.zoomUrl && /^https?:\/\//i.test(ev.zoomUrl));
        items.push({
          id: `notif-healer-${ev.sessionId}-${(ev.healerMessage || "").length}-${(ev.zoomUrl || "").length}`,
          kind: "appt",
          title: `${isEs ? "Sesión confirmada" : "Confirmed session"} · ${ev.title}`,
          subtitle: ev.healerMessage
            ? `${ev.healerMessage}${ev.hora ? ` · ${ev.hora}` : ""}`
            : `${isEs ? "Tu sanador confirmó la cita" : "Your healer confirmed the session"}${ev.hora ? ` · ${ev.hora}` : ""}`,
          badge: `${isEs ? "Confirmada" : "Confirmed"} · ${dateBadge}`,
          urgent: true,
          actionUrl: hasHttpLink ? ev.zoomUrl : undefined,
          actionLabel: hasHttpLink ? (isEs ? "Entrar a la sesión" : "Join session") : undefined,
          tabTarget: "alertas",
        });
      });

    upcoming.slice(0, 6).forEach((ev: any, idx: number) => {
      if (ev.kind === "ses" && (ev.confirmedByHealer || ev.healerMessage)) return;
      const isToday = ev.date === today;
      const isTomorrow = ev.date === tomorrow;
      let dateBadge = isToday
        ? isEs ? "Hoy" : "Today"
        : isTomorrow
          ? isEs ? "Mañana" : "Tomorrow"
          : fmtDate(ev.date);
      let isUrgent = isToday;
      let actionUrl: string | undefined;
      let actionLabel: string | undefined;

      if (ev.isCircle) {
        const rawSession = (data?.healerSessions || []).find((s: any) => s.id === ev.sessionId);
        const eventMs = rawSession?.fecha_sesion ? new Date(rawSession.fecha_sesion).getTime() : NaN;
        if (!Number.isNaN(eventMs)) {
          const minsLeft = Math.round((eventMs - nowMs) / 60000);
          if (minsLeft <= 15 && minsLeft >= -30) {
            isUrgent = true;
            dateBadge =
              minsLeft <= 0
                ? isEs ? "🔴 En vivo" : "🔴 Live"
                : isEs ? `⏰ En ${minsLeft} min` : `⏰ In ${minsLeft}m`;
            actionUrl = ev.zoomUrl;
            actionLabel = isEs ? "Entrar a la sala" : "Join live room";
          }
        }
      }

      items.push({
        id: `notif-ev-${ev.date}-${ev.title}-${idx}`,
        kind: "appt",
        title: ev.title,
        subtitle: ev.sub || (ev.kind === "med" ? (isEs ? "Cita médica" : "Medical visit") : "Healing Circle / Sanador"),
        badge: dateBadge,
        urgent: isUrgent,
        actionUrl,
        actionLabel,
        tabTarget: "alertas",
      });
    });

    // 3. Bienestar diario (ánimo e hidratación)
    if (!currentMood) {
      items.push({
        id: `notif-mood-${today}`,
        kind: "mood",
        title: isEs ? "¿Cómo te sientes hoy?" : "How are you feeling today?",
        subtitle: isEs
          ? "Cuéntale a PONO tu ánimo del día para recibir acompañamiento."
          : "Share your mood with PONO for personalized support.",
        badge: isEs ? "Hoy" : "Today",
        tabTarget: "inicio",
      });
    }
    const guiaAgua = evaluarRitmoHidratacion(water, now);
    if (!guiaAgua.alDiaConRitmo || (guiaAgua.esCierreDelDia && water < 8)) {
      items.push({
        id: `notif-water-${today}-${guiaAgua.checkpointId || "dia"}`,
        kind: "water",
        title: guiaAgua.esCierreDelDia
          ? isEs
            ? "🌙 Cierre del día · Confirma tu agua"
            : "🌙 End of day · Confirm your water"
          : isEs
            ? "Recuerda hidratarte 💧"
            : "Remember to hydrate 💧",
        subtitle: isEs
          ? `Llevas ${water}/8 vasos (${formatearLitros(water)} de 2.0 L). Al finalizar el día se guarda automáticamente.`
          : `You've logged ${water}/8 glasses (${formatearLitros(water)} of 2.0 L). Auto-saved at midnight.`,
        badge: `${formatearLitros(water)} / 2L`,
        urgent: guiaAgua.esCierreDelDia && water === 0,
        tabTarget: "inicio",
      });
    }

    return items;
  }, [medReminders, todayHabits, upcoming, currentMood, water, isEs]);

  // Avisos automáticos suaves de hidratación y cierre nocturno (sin duplicar en el mismo bloque horario)
  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    const checkHydrationCheckpoint = () => {
      const now = new Date();
      const today = todayKey();
      const guia = evaluarRitmoHidratacion(water, now);
      if (!guia.checkpointId || guia.alDiaConRitmo) return;
      const alertKey = `lhe_water_checkpoint_${uid}_${today}_${guia.checkpointId}`;
      if (!localStorage.getItem(alertKey)) {
        localStorage.setItem(alertKey, "1");
        showToast(
          guia.esCierreDelDia
            ? isEs
              ? `🌙 Cierre del día: llevas ${water} vasos (${formatearLitros(water)}). Confirma tu agua antes de medianoche.`
              : `🌙 End of day: ${water} glasses (${formatearLitros(water)}) logged. Confirm before midnight.`
            : isEs
              ? `💧 Pausa de hidratación: llevas ${formatearLitros(water)} (${water}/8 vasos hoy)`
              : `💧 Hydration check: ${formatearLitros(water)} (${water}/8 glasses today)`
        );
      }
    };
    const timer = setInterval(checkHydrationCheckpoint, 35000);
    return () => clearInterval(timer);
  }, [data?.user?.id, water, isEs]);

  // Alerta automática en vivo cuando llega la hora de una toma pendiente
  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined" || !medReminders.length) return;
    const checkDueDoses = () => {
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const today = todayKey();
      for (const m of medReminders) {
        for (const d of m.doses || []) {
          const isTaken = Boolean(
            todayHabits[d.key] ?? (m.doses.length === 1 ? todayHabits[m.mainKey] : false)
          );
          if (isTaken) continue;
          const doseMins = to24hMinutes(d.time);
          // Si estamos dentro de la ventana de la hora programada
          if (nowMins >= doseMins && nowMins - doseMins <= 90) {
            const alertKey = `lhe_dose_alert_${uid}_${today}_${d.key}`;
            if (!localStorage.getItem(alertKey)) {
              localStorage.setItem(alertKey, "1");
              showToast(
                isEs
                  ? `⏰ Hora de tu toma: ${m.label} (${d.time})`
                  : `⏰ Time for your dose: ${m.label} (${d.time})`
              );
              break;
            }
          }
        }
      }
    };
    const timer = setInterval(checkDueDoses, 25000);
    return () => clearInterval(timer);
  }, [data?.user?.id, medReminders, todayHabits, isEs]);

  const unreadNotifCount = notifications.filter((n) => !readNotifs[n.id]).length;

  const markAllNotifsRead = () => {
    const uid = data?.user?.id;
    const next: Record<string, boolean> = { ...readNotifs };
    notifications.forEach((n) => {
      next[n.id] = true;
    });
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_paciente_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  const markSingleNotifRead = (id: string) => {
    const uid = data?.user?.id;
    const next = { ...readNotifs, [id]: true };
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_paciente_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  if (loading || !data || !ficha) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF8F4] px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-2xl text-white shadow-lg">
            🌺
          </div>
          <p className="text-lg font-bold text-espresso">
            {t("Preparando tu espacio…", "Preparing your space…")}
          </p>
        </div>
      </div>
    );
  }

  const firstName = String(user.nombre || "").split(" ")[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t("Buenos días", "Good morning") : hour < 19 ? t("Buenas tardes", "Good afternoon") : t("Buenas noches", "Good evening");
  const stage = STAGES.find((s) => s.id === ficha.etapa_actual) || STAGES[0];

  const filteredResources = resources.filter((r) => {
    if (resourceFilter === "todos") return true;
    if (resourceFilter === "gratis") return r.es_gratuito !== false;
    if (resourceFilter === "premium") return r.es_gratuito === false;
    return r.tipo_contenido === resourceFilter;
  });

  const healers: any[] = data.healers || [];
  const recoItems = (reco?.picks || [])
    .map((p: any) => ({ ...p, item: resources.find((r) => Number(r.id) === Number(p.id)) }))
    .filter((p: any) => p.item);

  const otherReminders = (briefing?.reminders || []).filter((r: any) => r.kind !== "med");
  const reminderIcon: Record<string, React.ComponentType<{ className?: string }>> = {
    cita: Stethoscope,
    sesion: CalendarHeart,
    practica: Wind,
    bitacora: BookOpen,
  };

  const onReminderClick = (r: any) => {
    if (r.kind === "practica") {
      const item = resources.find((x) => x.id === r.resourceId);
      if (item) openResource(item, canOpenItem(item));
    } else if (r.kind === "cita" || r.kind === "sesion") goToTab("alertas");
    else if (r.kind === "bitacora") openSheet("bitacora", { tipo: "nota", fecha: todayKey() });
  };

  /* ----------------------- Render ----------------------- */

  return (
    <div
      className={`min-h-screen bg-gradient-to-b from-[#FFF1EA] via-[#FBF6FF] to-[#EEF2FF] ${
        activeTab === "salud" ? "pb-28 lg:h-screen lg:overflow-hidden lg:pb-0" : "pb-44"
      }`}
    >
      <Toast message={toast} />

      <div className="mx-auto w-full max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 transition-all">
        {/* ENCABEZADO */}
        <header className="flex items-center justify-between pt-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                openSheet("profile", {
                  nombre: user.nombre || "",
                  correo: user.correo || "",
                  telefono: user.telefono || "",
                  idioma: user.idioma_preferido || locale,
                  avatar_url: avatarUrl,
                })
              }
              className="group relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-lg font-bold text-white shadow-md ring-2 ring-white"
              aria-label={t("Mi foto de perfil", "My profile photo")}
              title={t("Cambiar foto de perfil", "Change profile photo")}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
              ) : (
                firstName.charAt(0)
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-[#1E192B]/40 opacity-0 transition group-hover:opacity-100">
                <Camera className="h-4 w-4 text-white" />
              </span>
            </button>
            <div>
              <p className="text-xs font-medium text-espresso/55">{greeting}</p>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] leading-tight text-espresso">
                Aloha, {firstName} 🌺
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full bg-white p-0.5 text-[10px] font-bold shadow-sm">
              {(["en", "es"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-full px-2.5 py-1.5 transition ${locale === l ? "bg-[#4c0eb3] text-white" : "text-espresso/55"}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Botón de Notificaciones con Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${notifOpen
                  ? "bg-[#4c0eb3] text-white"
                  : "bg-white text-espresso/75 hover:bg-[#FDECEF] hover:text-[#c42342]"
                  }`}
                aria-label={t("Notificaciones", "Notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#ec3657] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <CentroNotificaciones
                  items={notifications}
                  readMap={readNotifs}
                  isEs={isEs}
                  variant="paciente"
                  doseActionLabel={t("Tomada", "Taken")}
                  onMarkAll={markAllNotifsRead}
                  onOpen={(n) => {
                    markSingleNotifRead(n.id);
                    setNotifOpen(false);
                    goToTab(n.tabTarget);
                  }}
                  onDose={(n) => {
                    markSingleNotifRead(n.id);
                    const patchHabits: Record<string, boolean> = { [n.doseKey!]: true };
                    if (n.mainKey && Array.isArray(n.allDoseKeys)) {
                      patchHabits[n.mainKey] = n.allDoseKeys.every((k) =>
                        k === n.doseKey ? true : Boolean(todayHabits[k])
                      );
                    }
                    updateDaily({ habits: patchHabits });
                    showToast(t("¡Toma registrada con éxito! 💊", "Dose logged! 💊"));
                  }}
                  onWater={(n) => {
                    markSingleNotifRead(n.id);
                    const nextW = Math.min(16, water + 1);
                    updateDaily({ water: nextW });
                    showToast(
                      t(
                        `+1 vaso registrado (${nextW}/8 · ${formatearLitros(nextW)}) 💧`,
                        `+1 glass logged (${nextW}/8 · ${formatearLitros(nextW)}) 💧`
                      )
                    );
                  }}
                  onGoKit={() => {
                    setNotifOpen(false);
                    goToTab("alertas&sub=medicinas");
                  }}
                  onGoAgenda={() => {
                    setNotifOpen(false);
                    goToTab("alertas");
                  }}
                />
              )}
            </div>

            {/* Ícono de Perfil con Ventana Emergente tipo App */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full shadow-sm transition active:scale-95 ${profileMenuOpen || activeTab === "perfil"
                  ? "bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-white ring-2 ring-[#ec3657]"
                  : "bg-white text-espresso/75 hover:bg-[#FDECEF] hover:text-[#c42342]"
                  }`}
                aria-label={t("Menú de perfil", "Profile menu")}
                title={t("Mi cuenta y ajustes", "My account & settings")}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>

              {profileMenuOpen && (
                <div className="animate-fade-in absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] sm:w-[320px] overflow-hidden rounded-[28px] border border-[#1E192B]/8 bg-white shadow-[0_22px_50px_rgba(30, 25, 43,0.18)]">
                  {/* Cabecera con datos del usuario y cambio rápido de foto */}
                  <div className="border-b border-[#1E192B]/8 bg-gradient-to-br from-[#FFF5F7] via-[#FAF8F5] to-[#EEF2FF] p-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          openSheet("profile", {
                            nombre: user.nombre || "",
                            correo: user.correo || "",
                            telefono: user.telefono || "",
                            idioma: user.idioma_preferido || locale,
                            avatar_url: avatarUrl,
                          });
                        }}
                        className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-base font-extrabold text-white shadow-sm ring-2 ring-white"
                        title={t("Cambiar foto de perfil", "Change profile photo")}
                      >
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
                        ) : (
                          firstName.charAt(0)
                        )}
                        <span className="absolute bottom-0 right-0 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#4c0eb3] text-white ring-1 ring-white">
                          <Camera className="h-2.5 w-2.5" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#1E192B]">
                          {user.nombre}
                        </p>
                        <p className="truncate text-[11px] text-[#1E192B]/60">
                          {user.correo}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#1E192B]/80 shadow-2xs">
                            <span>{stage.emoji}</span>
                            {isEs ? stage.es : stage.en}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${isPremium
                              ? "bg-[#FFF5B8] text-[#7A5D00]"
                              : "bg-white/90 text-[#0e32f0]"
                              }`}
                          >
                            {isPremium ? "✨ Premium" : t("Plan Gratuito", "Free Plan")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Selector rápido de Idioma adentro de la ventana emergente */}
                  <div className="border-b border-[#1E192B]/6 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#1E192B]/75">
                        <Globe className="h-3.5 w-3.5 text-[#0e32f0]" />
                        {t("Idioma de la app", "App language")}
                      </span>
                      <div className="inline-flex rounded-full bg-[#FAF8F5] p-0.5 ring-1 ring-[#1E192B]/8">
                        {(
                          [
                            { id: "es", label: "Español" },
                            { id: "en", label: "English" },
                          ] as const
                        ).map((lang) => (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => setLocale(lang.id)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${locale === lang.id
                              ? "bg-[#4c0eb3] text-white shadow-2xs"
                              : "text-[#1E192B]/60 hover:text-[#1E192B]"
                              }`}
                          >
                            {lang.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Opciones rápidas de la cuenta */}
                  <div className="p-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("perfil");
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
                          <User className="h-3.5 w-3.5" />
                        </span>
                        {t("Ver mi perfil completo", "View full profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSheet("profile", {
                          nombre: user.nombre || "",
                          correo: user.correo || "",
                          telefono: user.telefono || "",
                          idioma: user.idioma_preferido || locale,
                          avatar_url: avatarUrl,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#0e32f0]">
                          <Camera className="h-3.5 w-3.5" />
                        </span>
                        {t("Foto de perfil y mis datos", "Profile photo & details")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSheet("password");
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFF5B8] text-[#7A5D00]">
                          <KeyRound className="h-3.5 w-3.5" />
                        </span>
                        {t("Cambiar contraseña", "Change password")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setSheet("membership");
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFF5B8] text-[#B98A00]">
                          <Crown className="h-3.5 w-3.5" />
                        </span>
                        {t("Mi membresía familiar", "Family membership")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSheet("help", { tipo: "feedback" });
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#E7E3FF] text-[#5648B8]">
                          <HelpCircle className="h-3.5 w-3.5" />
                        </span>
                        {t("Soporte y sugerencias", "Support & suggestions")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>
                  </div>

                  {/* Botón de Cerrar Sesión */}
                  <div className="border-t border-[#1E192B]/8 bg-[#FAF8F5] p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FDECEF] py-2.5 text-xs font-extrabold text-[#c42342] transition hover:bg-[#ec3657] hover:text-white active:scale-98"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t("Cerrar sesión", "Sign out")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <AlertaCirculoEnVivo
          userId={user?.id}
          healerSessions={data?.healerSessions || []}
          isEs={isEs}
        />

        {/* ===================== RESUMEN (INICIO) ===================== */}
        {activeTab === "inicio" && (
          <InicioSection
            briefing={briefing}
            briefingLoading={briefingLoading}
            medReminders={medReminders}
            medsDone={medsDone}
            medsPct={medsPct}
            todayHabits={todayHabits}
            updateDaily={updateDaily}
            otherReminders={otherReminders}
            reminderIcon={reminderIcon}
            onReminderClick={onReminderClick}
            currentMood={currentMood}
            chooseMood={chooseMood}
            reco={reco}
            recoItems={recoItems}
            canOpenItem={canOpenItem}
            openResource={openResource}
            resources={resources}
            healerSessions={data?.healerSessions || []}
            runAction={runAction}
            fv={fv}
            fs={fs}
            setForm={setForm}
            stage={stage}
            timeline={timeline}
            upcoming={upcoming}
            caregiver={caregiver}
            water={water}
            waterGoal={waterGoal}
            sleep={sleep}
            sleepGoal={sleepGoal}
            movementReminders={movementReminders}
            diary={diary}
            streak={streak}
            ficha={ficha}
            openSheet={openSheet}
            openConsult={openConsult}
            goToTab={goToTab}
            fmtDate={fmtDate}
            t={t}
            isEs={isEs}
          />
        )}

        {/* ===================== RECURSOS ===================== */}
        {(activeTab === "recursos" || activeTab === "practicas") && (
          <RecursosSection
            resources={resources}
            resourceCategories={data?.resourceCategories || []}
            healers={healers}
            healerSessions={data?.healerSessions || []}
            resourceFilter={resourceFilter}
            setResourceFilter={setResourceFilter}
            isPremium={isPremium}
            openSheet={openSheet}
            canOpenItem={canOpenItem}
            openResource={openResource}
            runAction={runAction}
            resourcesState={resourcesState}
            fmtDate={fmtDate}
            t={t}
            isEs={isEs}
          />
        )}

        {/* ===================== MI CAMINO ===================== */}
        {activeTab === "salud" && (
          <MiCaminoSection
            ficha={ficha}
            saludView={saludView}
            setSaludView={setSaludView}
            timelineFilter={timelineFilter}
            setTimelineFilter={setTimelineFilter}
            doctorFilter={doctorFilter}
            setDoctorFilter={setDoctorFilter}
            visibleTimeline={visibleTimeline}
            doctors={doctors}
            healerSessions={data?.healerSessions || []}
            resources={resources}
            todayHabits={todayHabits}
            updateDaily={updateDaily}
            openSheet={openSheet}
            openConsult={openConsult}
            runAction={runAction}
            fmtDate={fmtDate}
            t={t}
            isEs={isEs}
          />
        )}

        {/* ===================== RECORDATORIOS ===================== */}
        {activeTab === "alertas" && (
          <RecordatoriosSection
            t={t}
            isEs={isEs}
            ficha={ficha}
            caregiver={caregiver}
            medReminders={medReminders}
            medsDone={medsDone}
            medsPct={medsPct}
            water={water}
            waterGoal={waterGoal}
            sleep={sleep}
            sleepGoal={sleepGoal}
            diary={diary}
            bodyMovements={
              Array.isArray(data?.bodyMovements) && data.bodyMovements.length > 0
                ? data.bodyMovements
                : Array.isArray(diary?._body_movements)
                  ? diary._body_movements
                  : []
            }
            otherReminders={otherReminders}
            todayHabits={todayHabits}
            updateDaily={updateDaily}
            onReminderClick={onReminderClick}
            reminderIcon={reminderIcon}
            marks={marks}
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            eventsByDay={eventsByDay}
            upcoming={upcoming}
            healerSessions={data.healerSessions || []}
            resources={resources}
            audienceVariant="paciente"
            fmtDate={fmtDate}
            runAction={runAction}
            openSheet={openSheet}
            goToTab={goToTab}
            healers={healers}
          />
        )}

        {/* ===================== PERFIL ===================== */}
        {activeTab === "perfil" && (
          <PerfilSection
            t={t}
            isEs={isEs}
            locale={locale}
            setLocale={setLocale}
            user={user}
            firstName={firstName}
            avatarUrl={avatarUrl}
            stage={stage}
            ficha={ficha}
            isPremium={isPremium}
            streak={streak}
            timeline={timeline}
            upcoming={upcoming}
            caregiver={caregiver}
            openSheet={openSheet}
            data={data}
            handleLogout={handleLogout}
          />
        )}
      </div>

      {/* ===================== HOJAS ===================== */}

      <Sheet
        open={sheet === "player"}
        onClose={() => {
          setSheet(null);
          setPlayerItem(null);
        }}
        maxWidth="max-w-5xl"
      >
        {playerItem && (() => {
          const sameType = (resources || []).filter(
            (r: any) =>
              r.tipo_contenido === playerItem.tipo_contenido &&
              String(r.id) !== String(playerItem.id)
          );
          const nextItem = sameType[0] || null;
          const pid = String(playerItem.id || playerItem.titulo_es);
          return (
            <ReproductorPropio
              key={pid}
              item={playerItem}
              isEs={isEs}
              healers={healers}
              isFavorite={resourcesState.favorites.includes(pid)}
              savedProgress={resourcesState.progress[pid]}
              nextItem={nextItem}
              onToggleFavorite={toggleFavoriteResource}
              onSaveProgress={saveResourceProgress}
              onPlayNext={(next) => openResource(next, canOpenItem(next))}
              onMinimizeAudio={(item, currentSec) => {
                setSheet(null);
                setPlayerItem(null);
                setMiniAudio({ item, seconds: currentSec });
              }}
              onViewHealer={(name) => {
                setSheet(null);
                setPlayerItem(null);
                setResourceFilter(`healer:${name}`);
                goToTab("recursos");
              }}
              onBookHealer={(healerId) => {
                setPlayerItem(null);
                openSheet("book", healerId ? { healer: String(healerId) } : {});
              }}
            />
          );
        })()}
      </Sheet>

      {miniAudio && (
        <MiniReproductorAudio
          item={miniAudio.item}
          initialSeconds={miniAudio.seconds}
          isEs={isEs}
          onExpand={() => {
            const it = miniAudio.item;
            setMiniAudio(null);
            openResource(it, true);
          }}
          onClose={() => setMiniAudio(null)}
          onSaveProgress={saveResourceProgress}
        />
      )}

      {/* Contenido premium bloqueado */}
      <Sheet open={sheet === "premium" && !!lockedItem} onClose={() => setSheet(null)} title={t("Contenido Premium", "Premium content")}>
        {lockedItem && (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#FFF5B8] text-[#B98A00]"><Crown className="h-9 w-9" /></div>
            <h4 className="text-lg font-bold text-espresso">{isEs ? lockedItem.titulo_es : lockedItem.titulo_en || lockedItem.titulo_es}</h4>
            <p className="text-sm leading-relaxed text-espresso/70">{isEs ? lockedItem.descripcion_es : lockedItem.descripcion_en || lockedItem.descripcion_es}</p>
            <p className="rounded-2xl bg-[#FAF8F5] p-3 text-xs text-espresso/70">{t("Incluido en la membresía familiar de $10 USD/mes (paciente + cuidador).", "Included in the $10 USD/month family membership (patient + caregiver).")}</p>
            <PrimaryButton onClick={async () => { const ok = await runAction("create_ticket", { tipo: "soporte", asunto: "Activar membresía premium", descripcion: `Quiero acceder a: ${lockedItem.titulo_es}` }, t("¡Listo! El equipo te contactará para activar tu membresía.", "Done! The team will contact you to activate your membership.")); if (ok) setSheet(null); }}>
              <Crown className="h-4 w-4" />
              {t("Quiero activar mi membresía", "I want to activate my membership")}
            </PrimaryButton>
          </div>
        )}
      </Sheet>

      <Sheet open={sheet === "membership"} onClose={() => setSheet(null)} title={t("Membresía", "Membership")}>
        <div className="space-y-4">
          <div className={`rounded-3xl p-5 ${isPremium ? "bg-[#FFF5B8]" : "bg-[#FAF8F5]"}`}>
            <p className="flex items-center gap-2 text-sm font-bold text-espresso">{isPremium && <Crown className="h-4 w-4 text-[#B98A00]" />}{isPremium ? t("Tienes Premium ✨", "You have Premium ✨") : t("Estás en el plan gratuito", "You're on the free plan")}</p>
            <ul className="mt-3 space-y-1.5 text-xs text-espresso/75">
              <li>✓ {t("Recursos gratuitos, Love Circles y tu sesión mensual de coaching", "Free resources, Love Circles and your monthly coaching session")}</li>
              <li>{isPremium ? "✓" : "★"} {t("Meditaciones y series avanzadas, seminarios con invitados", "Advanced meditations and series, seminars with guests")}</li>
              <li>{isPremium ? "✓" : "★"} {t("Paciente + cuidador por $10 USD/mes", "Patient + caregiver for $10 USD/month")}</li>
            </ul>
          </div>
          {!isPremium && (
            <PrimaryButton onClick={async () => { const ok = await runAction("create_ticket", { tipo: "soporte", asunto: "Activar membresía premium", descripcion: "Quiero activar la membresía familiar de $10 USD/mes." }, t("¡Listo! El equipo te contactará.", "Done! The team will contact you.")); if (ok) setSheet(null); }}>
              <Crown className="h-4 w-4" />
              {t("Quiero activar mi membresía", "I want to activate my membership")}
            </PrimaryButton>
          )}
        </div>
      </Sheet>

      {/* ===================== MODAL DE INSCRIPCIÓN GRATUITA A LOVE CIRCLES ===================== */}
      <Sheet
        open={sheet === "circle_rsvp"}
        onClose={() => setSheet(null)}
        title={t("Inscripción Gratuita · Love Circles", "Free RSVP · Love Circles")}
      >
        <div className="space-y-4">
          <div className="rounded-3xl bg-gradient-to-br from-[#DBE4FF] via-[#E8F6F3] to-[#FDE3E8] p-4 text-espresso">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0e32f0] text-white">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0e32f0]">
                  {t("Support · 100% Gratuito en Vivo", "Support · 100% Free Live")}
                </p>
                <h4 className="text-base font-bold">
                  {t("Love Circle for Patients · Kelsie & Omar", "Love Circle for Patients · Kelsie & Omar")}
                </h4>
              </div>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-espresso/75">
              {t(
                "Un espacio seguro en Honolulu para conocernos, respirar juntas y recibir contención comunitaria sin costo. Modalidad virtual por Zoom.",
                "A safe space in Honolulu to meet us, breathe together, and receive community support at no cost. Online via Zoom."
              )}
            </p>
          </div>

          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const dateSelected = fv("fecha_circle") || "2026-11-29T18:00:00-10:00";
              const ok = await runAction(
                "book_healer_session",
                {
                  modalidad: "online",
                  fecha_sesion: dateSelected,
                  es_sesion_gratuita_mensual: true,
                  enlace_o_lugar: "https://zoom.us/j/lovehealseffect-circle (Healing Circle con Kelsie & Omar)",
                  asistente: fv("nombre", user?.nombre || "Erika"),
                  correo: fv("correo", user?.correo || ""),
                  rol_asistente: fv("rol_asistente", "paciente"),
                  mensaje: fv("mensaje_circle", ""),
                },
                t("¡Inscripción confirmada! Te esperamos con amor en Zoom.", "RSVP confirmed! We look forward to seeing you on Zoom.")
              );
              if (ok) {
                setSheet("circle_success");
              }
            }}
          >
            <Field label={t("Elige tu fecha de asistencia", "Choose your attendance date")}>
              <select
                className={inputCls}
                value={fv("fecha_circle", "2026-11-29T18:00:00-10:00")}
                onChange={fs("fecha_circle")}
              >
                <option value="2026-11-29T18:00:00-10:00">
                  {t("Sábado 29 Noviembre · 6:00 PM HST (Respirando Paz y Soltando Tensión)", "Sat Nov 29 · 6:00 PM HST (Breathing Peace & Releasing Tension)")}
                </option>
                <option value="2026-12-06T18:00:00-10:00">
                  {t("Sábado 6 Diciembre · 6:00 PM HST (Pacientes y Cuidadores: Sistema Nervioso)", "Sat Dec 6 · 6:00 PM HST (Patients & Caregivers: Nervous System)")}
                </option>
                <option value="2026-12-13T18:00:00-10:00">
                  {t("Sábado 13 Diciembre · 6:00 PM HST (Tapping EFT y Cuencos de Cuarzo)", "Sat Dec 13 · 6:00 PM HST (EFT Tapping & Quartz Bowls)")}
                </option>
                <option value="2026-12-20T18:00:00-10:00">
                  {t("Sábado 20 Diciembre · 6:00 PM HST (Cierre de Ciclo, Esperanza y Gratitud)", "Sat Dec 20 · 6:00 PM HST (Closing Cycle, Hope & Gratitude)")}
                </option>
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t("Tu Nombre", "Your Name")}>
                <input
                  required
                  className={inputCls}
                  value={fv("nombre", user?.nombre || "")}
                  onChange={fs("nombre")}
                  placeholder="Tu nombre"
                />
              </Field>
              <Field label={t("Tu Correo", "Your Email")}>
                <input
                  required
                  type="email"
                  className={inputCls}
                  value={fv("correo", user?.correo || "")}
                  onChange={fs("correo")}
                  placeholder="tu@correo.com"
                />
              </Field>
            </div>

            <Field label={t("¿Quién asiste a la sesión?", "Who is attending?")}>
              <select
                className={inputCls}
                value={fv("rol_asistente", "paciente")}
                onChange={fs("rol_asistente")}
              >
                <option value="paciente">{t("Asisto como paciente / sobreviviente", "Attending as patient / survivor")}</option>
                <option value="cuidador">{t("Asisto como cuidador / acompañante", "Attending as caregiver / companion")}</option>
                <option value="duo">{t("Asistiremos paciente y cuidador juntos", "Patient and caregiver attending together")}</option>
              </select>
            </Field>

            <Field label={t("¿Hay algo que quieras que sepamos antes de empezar? (Opcional)", "Anything you'd like us to know before we begin? (Optional)")}>
              <textarea
                className={`${inputCls} h-20 resize-none py-2`}
                placeholder={t("Ej. Es mi primera vez, estoy en semana post-quimio, o simplemente quiero escuchar...", "E.g. It's my first time, recovering from chemo, or just want to listen...")}
                value={fv("mensaje_circle")}
                onChange={fs("mensaje_circle")}
              />
            </Field>

            <div className="rounded-2xl bg-[#FFF6D6] p-3 text-xs text-espresso/80">
              <p className="flex items-center gap-1.5 font-bold text-[#7A5D00]">
                <span>🌿</span>
                {t("Evento 100% Libre de Costo · Sin Compromiso", "100% Free Event · No Strings Attached")}
              </p>
              <p className="mt-1 leading-relaxed">
                {t(
                  "En Love Heals Effect creemos que ninguna mujer ni familia debe transitar el cáncer a solas. Todos nuestros círculos comunitarios son gratuitos.",
                  "At Love Heals Effect we believe no woman or family should walk through cancer alone. All our community circles are free."
                )}
              </p>
            </div>

            <PrimaryButton type="submit">
              {t("Confirmar mi inscripción gratuita", "Confirm my free RSVP")}
            </PrimaryButton>
          </form>
        </div>
      </Sheet>

      {/* ===================== CONFIRMACIÓN EXITOSA DE INSCRIPCIÓN ===================== */}
      <Sheet
        open={sheet === "circle_success"}
        onClose={() => setSheet(null)}
        title={t("¡Lugar Reservado!", "Spot Reserved!")}
      >
        <div className="space-y-4 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EEFC] text-3xl">
            🌸
          </span>
          <h4 className="text-xl font-semibold tracking-[-0.025em] text-espresso">
            {t("¡Nos alegra profundamente recibirte!", "We are deeply grateful to welcome you!")}
          </h4>
          <p className="text-sm leading-relaxed text-espresso/75">
            {t(
              "Tu lugar gratuito está confirmado para el Círculo de Sanación por Zoom. Te enviamos la confirmación con recordatorio a tu correo.",
              "Your free spot is confirmed for the Healing Circle on Zoom. A confirmation with reminder has been sent to your email."
            )}
          </p>

          <div className="rounded-2xl border border-espresso/10 bg-[#FAF8F5] p-4 text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0e32f0]">
              {t("Enlace directo de acceso", "Direct Zoom Link")}
            </p>
            <p className="mt-1 text-xs font-bold text-espresso select-all break-all">
              https://zoom.us/j/lovehealseffect-circle
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText("https://zoom.us/j/lovehealseffect-circle");
                  showToast(t("Enlace de Zoom copiado", "Zoom link copied"));
                }}
                className="flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-espresso shadow-sm"
              >
                <Copy className="h-3.5 w-3.5" />
                {t("Copiar enlace", "Copy link")}
              </button>
              <a
                href="https://zoom.us/j/lovehealseffect-circle"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-[#0e32f0] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("Entrar a Zoom", "Open Zoom")}
              </a>
            </div>
          </div>

          <PrimaryButton onClick={() => setSheet(null)}>
            {t("Entendido, ¡muchas gracias!", "Got it, thank you!")}
          </PrimaryButton>
        </div>
      </Sheet>

      {/* ===================== CONOCER A KELSIE & OMAR ===================== */}
      <Sheet
        open={sheet === "meet_founders"}
        onClose={() => setSheet(null)}
        title={t("Conoce a Kelsie & Omar", "Meet Kelsie & Omar")}
      >
        <div className="space-y-5">
          <div className="rounded-3xl bg-gradient-to-br from-[#FFF5DA] via-[#FFEADB] to-[#FDE3E8] p-5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
              {t("Nuestra Misión en Honolulu", "Our Mission in Honolulu")}
            </span>
            <h3 className="mt-1 text-xl font-semibold tracking-[-0.025em] text-espresso">
              Filling “The Gap”
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-espresso/80">
              {t(
                "Love Heals Effect nació de una necesidad profunda: cerrar la brecha entre el frío tratamiento oncológico y el bienestar real del ser humano. Ofrecemos educación, círculos de contención comunitaria y prácticas holísticas para que ninguna paciente ni familia camine sola.",
                "Love Heals Effect was born from a deep need: filling the gap between cold cancer treatments and true human well-being. We offer education, community support circles, and holistic practices so no patient or family walks alone."
              )}
            </p>
          </div>

          {/* Kelsie */}
          <div className="rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#ec3657] to-[#c42342] text-lg font-bold text-white">
                K
              </span>
              <div>
                <h4 className="text-base font-bold text-espresso">Kelsie Reynolds</h4>
                <p className="text-xs text-[#c42342] font-semibold">
                  Co-Founder · Holistic Breast Cancer Coach & BAM Specialist
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-espresso/75">
              {t(
                "Sobreviviente de cáncer de mama en Honolulu, Hawái. Tras su propio diagnóstico y recuperación, Kelsie desarrolló el método Body Awareness Movement (BAM), una práctica suave para descongestionar el sistema linfático, recuperar el rango de movimiento y reconectar con el cuerpo sin dolor.",
                "Breast cancer survivor in Honolulu, Hawaii. Following her diagnosis and recovery, Kelsie developed the Body Awareness Movement (BAM) method, gentle movement to decompress lymph nodes and restore bodily trust."
              )}
            </p>
          </div>

          {/* Omar */}
          <div className="rounded-2xl border border-espresso/10 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#0e32f0] to-[#4c0eb3] text-lg font-bold text-white">
                O
              </span>
              <div>
                <h4 className="text-base font-bold text-espresso">Omar Melero</h4>
                <p className="text-xs text-[#0e32f0] font-semibold">
                  Co-Founder · Integrative Coach & Caregiver Resilience Lead
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-espresso/75">
              {t(
                "Facilitador integrativo en Hawái. Omar lidera los círculos familiares y de cuidadores, enfocándose en la regulación del sistema nervioso, respiración diafragmática y herramientas prácticas para sostener a quien está cuidando sin agotarse en el camino.",
                "Integrative coach in Hawaii. Omar leads family and caregiver circles, focusing on nervous system regulation, diaphragmatic breathwork, and practical resilience tools."
              )}
            </p>
          </div>

          <PrimaryButton onClick={() => setSheet("circle_rsvp")}>
            <Users className="h-4 w-4" />
            {t("Inscribirme gratis a su próximo círculo", "RSVP for free to their next circle")}
          </PrimaryButton>
        </div>
      </Sheet>

      {/* Resumen para la cita (IA) */}
      <ConsultSummarySheet
        open={sheet === "consult"}
        onClose={() => setSheet(null)}
        audience={consult?.audience === "sanador" ? "sanador" : "medico"}
        onChangeAudience={(aud) => setConsult({ audience: aud })}
        patientName={data?.user?.nombre || t("Paciente", "Patient")}
        ficha={ficha}
        timeline={timeline}
        healerSessions={data?.healerSessions || []}
        resources={resources}
        onToast={showToast}
        t={t}
        isEs={isEs}
      />

      {/* Bitácora: crear o editar entrada */}
      <Sheet
        open={sheet === "bitacora"}
        onClose={() => {
          recognitionRef.current?.stop();
          setRecording(false);
          setSheet(null);
        }}
        title={
          fv("id")
            ? t("Editar entrada de bitácora", "Edit journal entry")
            : t("Agregar a mi bitácora", "Add to my journal")
        }
      >
        <form
          className="space-y-3.5"
          onSubmit={async (e) => {
            e.preventDefault();
            const isEditing = Boolean(fv("id"));
            const ok = await runAction(
              isEditing ? "update_bitacora" : "add_bitacora",
              {
                ...(isEditing ? { id: fv("id") } : {}),
                tipo: fv("tipo", "nota"),
                titulo: fv("titulo") || fv("detalle").slice(0, 60) || t("Nota clínica", "Clinical note"),
                detalle: fv("detalle"),
                fecha: fv("fecha", todayKey()),
                medico: fv("medico"),
                lugar: fv("lugar"),
                etiquetas: fv("etiquetas")
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
              },
              isEditing
                ? t("Entrada actualizada", "Entry updated")
                : t("Guardado en tu bitácora", "Saved to your journal")
            );
            if (ok) setSheet(null);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Tipo", "Type")}>
              <BitacoraTypeDropdown
                value={fv("tipo", "nota")}
                onChange={(val) => setForm((p) => ({ ...p, tipo: val }))}
                isEs={isEs}
              />
            </Field>
            <Field label={t("Fecha", "Date")}>
              <input
                type="date"
                className={inputCls}
                value={fv("fecha", todayKey())}
                onChange={fs("fecha")}
              />
            </Field>
          </div>

          <Field label={t("Título", "Title")}>
            <input
              required
              className={inputCls}
              value={fv("titulo")}
              onChange={fs("titulo")}
              placeholder={t("Ej. Control con oncología o síntoma del día", "E.g. Oncology checkup or symptom")}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Médico / Especialista", "Doctor / Specialist")}>
              <input
                className={inputCls}
                value={fv("medico")}
                onChange={fs("medico")}
                placeholder="Dra. López"
              />
            </Field>
            <Field label={t("Lugar", "Place")}>
              <input
                className={inputCls}
                value={fv("lugar")}
                onChange={fs("lugar")}
                placeholder={t("Clínica o casa", "Clinic or home")}
              />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-espresso/80">
                {t("Detalle", "Details")}
              </span>
              <button
                type="button"
                onClick={toggleVoice}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${recording
                  ? "animate-pulse bg-[#c42342] text-white"
                  : "bg-[#EEF2FF] text-[#0e32f0] hover:bg-[#d2eae8]"
                  }`}
              >
                {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{recording ? t("Detener dictado", "Stop dictation") : t("Dictar por voz", "Voice dictate")}</span>
              </button>
            </div>
            <textarea
              rows={3}
              className={inputCls}
              value={fv("detalle")}
              onChange={fs("detalle")}
              placeholder={t(
                "Describe síntomas, indicaciones del médico o cómo te sentiste…",
                "Describe symptoms, doctor notes, or how you felt…"
              )}
            />
          </div>

          <Field label={t("Etiquetas (separadas por coma)", "Tags (comma separated)")}>
            <input
              className={inputCls}
              value={fv("etiquetas")}
              onChange={fs("etiquetas")}
              placeholder="náuseas, tamoxifeno, descanso"
            />
          </Field>

          <PrimaryButton type="submit">
            {fv("id")
              ? t("Guardar cambios", "Save changes")
              : t("Guardar en mi bitácora", "Save to my journal")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "add-med"} onClose={() => setSheet(null)} title={t("Agregar", "Add")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const isMed = fv("kind", "med") === "med";
            const ok = await runAction(
              isMed ? "add_medication" : "add_supplement",
              { nombre: fv("nombre"), dosis: fv("dosis") || "1 dosis", horario: fv("horario") || "08:00 AM", indicaciones: fv("indicaciones") },
              isMed ? t("Medicina agregada", "Medication added") : t("Suplemento agregado", "Supplement added")
            );
            if (ok) setSheet(null);
          }}
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF8F5] p-1.5">
            {([["med", t("Medicina", "Medication")], ["sup", t("Suplemento", "Supplement")]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setForm((p) => ({ ...p, kind: id }))} className={`rounded-full py-2 text-xs font-bold ${fv("kind", "med") === id ? "bg-[#4c0eb3] text-white" : "text-espresso/60"}`}>{label}</button>
            ))}
          </div>
          <Field label={t("Nombre", "Name")}>
            <input required className={inputCls} value={fv("nombre")} onChange={fs("nombre")} placeholder={t("Ej. Tamoxifeno", "E.g. Tamoxifen")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Dosis", "Dose")}><input className={inputCls} value={fv("dosis")} onChange={fs("dosis")} placeholder="20 mg" /></Field>
            <Field label={t("Hora", "Time")}><input className={inputCls} value={fv("horario")} onChange={fs("horario")} placeholder="8:00 AM" /></Field>
          </div>
          {fv("kind", "med") === "med" && (
            <Field label={t("Indicaciones (opcional)", "Instructions (optional)")}>
              <input className={inputCls} value={fv("indicaciones")} onChange={fs("indicaciones")} placeholder={t("Tomar con alimentos", "Take with food")} />
            </Field>
          )}
          <PrimaryButton type="submit">{t("Guardar", "Save")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "edit-ficha"} onClose={() => setSheet(null)} title={t("Mi ficha de salud", "My health chart")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction("update_medical_info", { historia_medica: fv("historia"), alergias: fv("alergias"), datos_nutricionales: fv("nutricion") }, t("Ficha actualizada", "Chart updated"));
            if (ok) setSheet(null);
          }}
        >
          <Field label={t("Mi diagnóstico e historia de cómo me he sentido", "My diagnosis, story & how I've felt")}>
            <textarea
              rows={4}
              className={inputCls}
              value={fv("historia")}
              onChange={fs("historia")}
              placeholder={t(
                "Ej: Diagnosticada en septiembre de 2025 con carcinoma ductal infiltrante en mama izquierda, Estadio IIA. Actualmente en tratamiento con hormonoterapia...",
                "E.g. Diagnosed in September 2025 with invasive ductal carcinoma in left breast, Stage IIA. Currently on hormone therapy..."
              )}
            />
          </Field>
          <Field label={t("Alergias y cuidados", "Allergies & cautions")}>
            <textarea
              rows={3}
              className={`${inputCls} resize-y`}
              value={fv("alergias")}
              onChange={fs("alergias")}
              placeholder={t(
                "Ej: Alergia a penicilina y sensibilidad al contraste yodado",
                "E.g. Penicillin allergy and sensitivity to iodinated contrast"
              )}
            />
          </Field>
          <Field label={t("Alimentación e hidratación", "Nutrition & hydration")}>
            <textarea
              rows={3}
              className={`${inputCls} resize-y`}
              value={fv("nutricion")}
              onChange={fs("nutricion")}
              placeholder={t(
                "Ej: Dieta antiinflamatoria, caldos e infusión de jengibre · 8 vasos de agua/día",
                "E.g. Anti-inflammatory diet, broths & ginger tea · 8 glasses of water/day"
              )}
            />
          </Field>
          <PrimaryButton type="submit">{t("Guardar cambios", "Save changes")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "add-doc"} onClose={() => setSheet(null)} title={t("Subir documento", "Upload document")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setDocError("");
            if (!docFile) {
              setDocError(t("Adjunta un archivo PDF, Word o imagen (máx. 10 MB).", "Please attach a PDF, Word, or image file (max 10 MB)."));
              return;
            }
            setDocUploading(true);
            try {
              const fd = new FormData();
              fd.append("file", docFile);
              fd.append("lang", isEs ? "es" : "en");
              const upRes = await fetch("/api/documentos/upload", { method: "POST", body: fd });
              const upData = await upRes.json();
              if (!upRes.ok || !upData.ok) {
                setDocError(upData.error || t("No se pudo subir el archivo.", "Could not upload file."));
                return;
              }
              const finalTipo =
                fv("tipo") === "Otro"
                  ? fv("tipoOtro").trim() || t("Otro documento", "Other document")
                  : fv("tipo");
              const ok = await runAction(
                "add_document",
                {
                  titulo: fv("titulo"),
                  tipo: finalTipo,
                  notas: fv("notas"),
                  archivoNombre: upData.archivoNombre,
                  archivoStorageName: upData.archivoStorageName,
                  archivoRuta: upData.archivoRuta,
                  mimeType: upData.mimeType,
                  sizeBytes: upData.sizeBytes,
                  resumenExtraido: upData.resumenExtraido || "",
                  hallazgosClave: upData.hallazgosClave || [],
                  categoriaOrigen: upData.categoriaOrigen || "medico",
                },
                t("Documento guardado", "Document saved")
              );
              if (ok) {
                setDocFile(null);
                setSheet(null);
              }
            } catch {
              setDocError(t("Error de conexión al subir el archivo.", "Connection error while uploading."));
            } finally {
              setDocUploading(false);
            }
          }}
        >
          <Field label={t("Título", "Title")}><input required className={inputCls} value={fv("titulo")} onChange={fs("titulo")} placeholder={t("Ej. Hemograma pre-quimio", "E.g. Pre-chemo blood count")} /></Field>
          <Field label={t("Tipo", "Type")}>
            <select className={inputCls} value={fv("tipo")} onChange={fs("tipo")}>
              <option value="Receta / Indicaciones del Oncólogo">{t("Receta / indicaciones", "Prescription / notes")}</option>
              <option value="Resultado de Laboratorio">{t("Laboratorio", "Lab result")}</option>
              <option value="Estudio de Imagen / Patología">{t("Imagen / patología", "Imaging / pathology")}</option>
              <option value="Otro">{t("Otro (especificar)", "Other (specify)")}</option>
            </select>
          </Field>
          {fv("tipo") === "Otro" && (
            <Field label={t("Especifica el tipo de documento", "Specify document type")}>
              <input
                required
                className={inputCls}
                value={fv("tipoOtro")}
                onChange={fs("tipoOtro")}
                placeholder={t("Ej. Epicrisis, Historia clínica, Autorización…", "E.g. Discharge summary, Medical record…")}
              />
            </Field>
          )}
          <label
            className={`flex cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-4 transition ${docFile
              ? "border-2 border-[#0e32f0] bg-[#EEF2FF] shadow-2xs"
              : "flex-col justify-center gap-1.5 border-2 border-dashed border-[#0e32f0]/35 bg-[#F4FAF9] py-5 text-center hover:border-[#0e32f0]/65 hover:bg-[#EEF2FF]/70"
              }`}
          >
            {docFile ? (
              <>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0e32f0] text-white shadow-xs">
                  <Check className="h-5 w-5 stroke-[3]" />
                </span>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
                    {t("Archivo adjunto correctamente", "File attached successfully")}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-[#1E192B]">
                    {docFile.name}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#4c0eb3]/80">
                    {docFile.size >= 1024 * 1024
                      ? `${(docFile.size / (1024 * 1024)).toFixed(1)} MB`
                      : `${Math.max(1, Math.round(docFile.size / 1024))} KB`}{" "}
                    · {t("Toca aquí si deseas cambiarlo", "Tap here to replace")}
                  </p>
                </div>
              </>
            ) : (
              <>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0e32f0] shadow-2xs">
                  <Upload className="h-5 w-5" />
                </span>
                <span className="text-xs font-bold text-[#4c0eb3]">
                  {t("Seleccionar archivo PDF, Word o imagen (máx. 10 MB)", "Select PDF, Word or image file (max 10 MB)")}
                </span>
                <span className="text-[11px] font-normal text-[#1E192B]/60">
                  {t(
                    "El sistema lee automáticamente el contenido para tus informes de 30 días.",
                    "Text and key lab values are automatically extracted for your 30-day reports."
                  )}
                </span>
              </>
            )}
            <input
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setDocError("");
                if (file) {
                  setDocFile(file);
                  setForm((p) => ({ ...p, archivo: file.name }));
                }
              }}
            />
          </label>
          {docError && (
            <p className="rounded-xl bg-[#FDECEF] px-3 py-2 text-xs font-semibold text-[#c42342]">
              {docError}
            </p>
          )}
          <Field label={t("Lo más importante que dijo el médico", "Key points from the doctor")}><textarea rows={3} className={inputCls} value={fv("notas")} onChange={fs("notas")} /></Field>
          <PrimaryButton type="submit" disabled={docUploading}>
            {docUploading ? t("Subiendo archivo...", "Uploading file...") : t("Guardar documento", "Save document")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet
        open={sheet === "add-cita"}
        onClose={() => {
          setApptConflict(null);
          setSheet(null);
        }}
        title={t("Nueva cita médica", "New medical visit")}
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingAction) return;

            const normTime = (s: string) => String(s || "").trim().toUpperCase().replace(/\s+/g, " ");
            const targetDate = fv("fecha");
            const targetTime = normTime(fv("hora") || "09:00 AM");
            const targetTitle = fv("titulo").trim().toLowerCase();

            const existingSameSlot = (ficha.citas_medicas || []).find(
              (c: any) =>
                String(c.fecha || "") === targetDate &&
                normTime(c.hora || "") === targetTime
            );

            if (existingSameSlot) {
              const isExactSame =
                String(existingSameSlot.titulo || "").trim().toLowerCase() === targetTitle;
              if (isExactSame) {
                setApptConflict(
                  t(
                    `Ya tienes registrada esta misma cita «${existingSameSlot.titulo}» el ${fmtDate(targetDate)} a las ${existingSameSlot.hora}.`,
                    `You already have «${existingSameSlot.titulo}» on ${fmtDate(targetDate)} at ${existingSameSlot.hora}.`
                  )
                );
                return;
              }
              if (fv("_forceOverlap") !== "1") {
                setApptConflict(
                  t(
                    `Ya tienes la cita «${existingSameSlot.titulo}» el ${fmtDate(targetDate)} a las ${existingSameSlot.hora}. ¿Deseas asignar esta cita en esa misma fecha y hora?`,
                    `You already have «${existingSameSlot.titulo}» on ${fmtDate(targetDate)} at ${existingSameSlot.hora}. Schedule at the same date and time?`
                  )
                );
                return;
              }
            }

            setApptConflict(null);
            const ok = await runAction(
              "add_medical_appointment",
              {
                titulo: fv("titulo").trim(),
                fecha: targetDate,
                hora: fv("hora") || "09:00 AM",
                lugar: fv("lugar").trim(),
              },
              t("Cita agregada al calendario", "Visit added to calendar")
            );
            if (ok) {
              setSelectedDay(targetDate);
              setSheet(null);
            }
          }}
        >
          <Field label={t("Motivo", "Reason")}>
            <input
              required
              className={inputCls}
              value={fv("titulo")}
              onChange={(e) => {
                setApptConflict(null);
                setForm((p) => ({ ...p, titulo: e.target.value, _forceOverlap: "0" }));
              }}
              placeholder={t("Control con oncología", "Oncology check-up")}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Fecha", "Date")}>
              <DatePickerField
                value={fv("fecha")}
                minDate={todayKey()}
                accent="rose"
                isEs={isEs}
                onChange={(val) => {
                  setApptConflict(null);
                  setForm((p) => ({ ...p, fecha: val, _forceOverlap: "0" }));
                }}
              />
            </Field>
            <Field label={t("Hora", "Time")}>
              <select
                className={inputCls}
                value={fv("hora") || "09:00 AM"}
                onChange={(e) => {
                  setApptConflict(null);
                  setForm((p) => ({ ...p, hora: e.target.value, _forceOverlap: "0" }));
                }}
              >
                {[
                  "07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM",
                  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM",
                  "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM",
                  "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
                  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM",
                  "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM",
                  "07:00 PM", "07:30 PM", "08:00 PM",
                ].map((slot) => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t("Lugar", "Place")}>
            <input
              className={inputCls}
              value={fv("lugar")}
              onChange={fs("lugar")}
              placeholder="Queen's Medical Center"
            />
          </Field>

          {apptConflict && (
            <div className="rounded-2xl border border-[#C98A2C]/35 bg-[#FFFBEB] p-3.5 space-y-2.5">
              <p className="text-xs font-bold leading-relaxed text-[#7A5D00]">
                {apptConflict}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setApptConflict(null)}
                  className="rounded-full bg-white py-2 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/10"
                >
                  {t("Cambiar fecha/hora", "Change date/time")}
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={async () => {
                    setApptConflict(null);
                    const targetDate = fv("fecha");
                    const ok = await runAction(
                      "add_medical_appointment",
                      {
                        titulo: fv("titulo").trim(),
                        fecha: targetDate,
                        hora: fv("hora") || "09:00 AM",
                        lugar: fv("lugar").trim(),
                      },
                      t("Cita agregada al calendario", "Visit added to calendar")
                    );
                    if (ok) {
                      setSelectedDay(targetDate);
                      setSheet(null);
                    }
                  }}
                  className="rounded-full bg-[#C98A2C] py-2 text-xs font-bold text-white shadow-xs disabled:opacity-60"
                >
                  {t("Sí, asignar igual", "Yes, schedule anyway")}
                </button>
              </div>
            </div>
          )}

          <PrimaryButton
            type="submit"
            disabled={submittingAction}
            color="from-[#4c0eb3] to-[#0e32f0]"
          >
            {submittingAction
              ? t("Guardando cita...", "Saving visit...")
              : t("Agregar cita", "Add visit")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "book"} onClose={() => setSheet(null)} title={t("Reservar con un sanador", "Book with a healer")} maxWidth="max-w-3xl">
        {(() => {
          const selectedHealer =
            healers.find((x) => String(x.id) === fv("healer")) || healers[0];
          const healerAvail = parseHealerAvailability(
            selectedHealer?.disponibilidad_horaria
          );
          const healerMod = String(
            selectedHealer?.modalidades || "ambas"
          ).toLowerCase();
          const allowsOnline = healerMod !== "presencial";
          const allowsPresencial = healerMod !== "online";
          const currentMod: "online" | "presencial" =
            fv("modalidad", allowsOnline ? "online" : "presencial") === "presencial" &&
              allowsPresencial
              ? "presencial"
              : allowsOnline
                ? "online"
                : "presencial";

          const modSchedule = getScheduleForModality(healerAvail, currentMod);
          const healerSlots =
            modSchedule.franjas.length > 0
              ? modSchedule.franjas
              : ALL_HALF_HOUR_SLOTS;

          const defaultBookDate = getNextAvailableDateForHealer(
            healerAvail,
            todayKey(),
            currentMod
          );
          const datePicked = fv("fecha") || defaultBookDate;
          const dayIsAvailable = isDateAvailableForHealer(
            datePicked,
            healerAvail,
            currentMod
          );
          const nextAvailableDate = getNextAvailableDateForHealer(
            healerAvail,
            datePicked,
            currentMod
          );
          const upcomingValidDates = getUpcomingAvailableDatesForModality(
            healerAvail,
            currentMod,
            5,
            todayKey()
          );

          // Calcular cupos ya reservados con este sanador en la fecha elegida
          const occupiedMinutesOnDate = new Set<number>();
          (data?.occupiedHealerSlots || []).forEach((occ: any) => {
            if (
              Number(occ?.sanador_usuario_id) !==
              Number(selectedHealer?.sanador_usuario_id)
            ) {
              return;
            }
            const dt = new Date(occ.fecha_sesion);
            if (Number.isNaN(dt.getTime())) return;
            if (dt.toLocaleDateString("en-CA") === datePicked) {
              occupiedMinutesOnDate.add(dt.getHours() * 60 + dt.getMinutes());
            }
          });

          const isSlotOccupied = (slot: string) =>
            occupiedMinutesOnDate.has(slotToMinutes(slot)) ||
            isSlotPastForDate(datePicked, slot);

          const freeHealerSlots = healerSlots.filter((s) => !isSlotOccupied(s));
          const currentHourVal =
            healerSlots.includes(fv("hora")) && !isSlotOccupied(fv("hora"))
              ? fv("hora")
              : freeHealerSlots[0] || "";

          return (
            <form
              className="space-y-3 overflow-x-hidden"
              onSubmit={async (e) => {
                e.preventDefault();
                if (submittingAction) return;
                if (!dayIsAvailable) {
                  setToast(
                    t(
                      `En modalidad ${currentMod === "presencial" ? "Presencial" : "Online"} atiende: ${formatAvailabilityDays(healerAvail, true, currentMod)}. Elige un día disponible.`,
                      `For ${currentMod === "presencial" ? "In-person" : "Online"} sessions, available on: ${formatAvailabilityDays(healerAvail, false, currentMod)}.`
                    )
                  );
                  return;
                }
                if (!currentHourVal) {
                  setToast(
                    t(
                      "Todos los horarios de este día ya están reservados. Elige otra fecha.",
                      "All slots on this day are already booked. Please choose another date."
                    )
                  );
                  return;
                }
                const h = selectedHealer;
                const name =
                  h?.healerName ||
                  String(h?.especialidad || "Love Heals").split("·")[0].trim();
                const horaPicked = currentHourVal;
                const customTitle = fv("titulo").trim();

                const timeMatch = horaPicked
                  .trim()
                  .toUpperCase()
                  .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
                let hh = 10;
                let mm = 0;
                if (timeMatch) {
                  hh = Number(timeMatch[1]);
                  mm = Number(timeMatch[2]);
                  if (timeMatch[3] === "PM" && hh < 12) hh += 12;
                  if (timeMatch[3] === "AM" && hh === 12) hh = 0;
                }
                const isoTime = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
                const localDateObj = new Date(`${datePicked}T${isoTime}`);
                const fechaSesionIso = !Number.isNaN(localDateObj.getTime())
                  ? localDateObj.toISOString()
                  : `${datePicked}T${isoTime}`;

                const ok = await runAction(
                  "book_healer_session",
                  {
                    sanador_usuario_id: h?.sanador_usuario_id || 3,
                    modalidad: currentMod,
                    rol_asistente: fv("rol_asistente", "paciente"),
                    fecha_sesion: fechaSesionIso,
                    hora: horaPicked,
                    es_sesion_gratuita_mensual: true,
                    enlace_o_lugar:
                      customTitle ||
                      `${t("Sesión con", "Session with")} ${name} (${currentMod === "online" ? t("Online", "Online") : t("Presencial", "In person")})`,
                    notas: fv("notas"),
                  },
                  t(
                    "¡Cita reservada! El sanador ya puede verla en su agenda.",
                    "Session booked! The healer can now see it in their schedule."
                  )
                );
                if (ok) {
                  setSelectedDay(datePicked);
                  setSheet(null);
                }
              }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
                <div className="min-w-0 space-y-3">
                  <div className="space-y-2">
                    {healers.map((h) => {
                      const active = String(h.id) === String(selectedHealer?.id);
                      const rawSpec = String(h.especialidad || "");
                      const name =
                        h.healerName ||
                        rawSpec.split("·")[0].trim() ||
                        t("Sanador", "Healer");
                      const specialty = rawSpec.includes("·")
                        ? rawSpec.split("·").slice(1).join("·").trim()
                        : h.healerName
                          ? rawSpec
                          : "";
                      const cardAvail = parseHealerAvailability(h.disponibilidad_horaria);
                      const hModRaw = String(h.modalidades || "ambas").toLowerCase();
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            const nextMod: "online" | "presencial" =
                              hModRaw === "presencial" ? "presencial" : "online";
                            const targetSched = getScheduleForModality(cardAvail, nextMod);
                            const curFecha = fv("fecha", todayKey());
                            const nextFecha = isDateAvailableForHealer(
                              curFecha,
                              cardAvail,
                              nextMod
                            )
                              ? curFecha
                              : getNextAvailableDateForHealer(
                                cardAvail,
                                curFecha,
                                nextMod
                              );
                            setForm((p) => ({
                              ...p,
                              healer: String(h.id),
                              fecha: nextFecha,
                              hora: targetSched.franjas[0] || ALL_HALF_HOUR_SLOTS[0],
                              modalidad: nextMod,
                            }));
                          }}
                          className={`flex w-full min-w-0 items-start gap-3 overflow-hidden rounded-2xl border-2 p-3 text-left transition ${active
                            ? "border-[#ec3657] bg-[#FDECEF]/60"
                            : "border-transparent bg-[#FAF8F5]"
                            }`}
                        >
                          {h.imagen_url ? (
                            <img
                              src={h.imagen_url}
                              alt={name}
                              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#ec3657] to-[#ec3657] text-base font-bold text-white">
                              {name.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-bold text-espresso">
                                {name}
                              </span>
                              <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#4c0eb3]">
                                {t("Gratuita", "Free")}
                              </span>
                            </span>
                            {specialty && (
                              <span className="block truncate text-[11px] font-semibold text-[#4c0eb3]">
                                {specialty}
                              </span>
                            )}
                            <span className="mt-1 flex w-full min-w-0 items-start gap-1 text-[11px] font-medium leading-snug text-espresso/75">
                              <Clock className="mt-0.5 h-3 w-3 shrink-0 text-[#ec3657]" />
                              <span className="min-w-0 flex-1 whitespace-normal break-words">
                                {formatAvailabilitySummary(cardAvail, isEs, hModRaw)}
                              </span>
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selector de modalidad con cambio automático de fecha y horarios */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF8F5] p-1.5">
                    {([
                      ["online", "Online", allowsOnline],
                      ["presencial", t("En persona", "In person"), allowsPresencial],
                    ] as const).map(([id, label, enabled]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={!enabled}
                        onClick={() => {
                          const nextSched = getScheduleForModality(healerAvail, id);
                          const curFecha = fv("fecha", todayKey());
                          const validFecha = isDateAvailableForHealer(
                            curFecha,
                            healerAvail,
                            id
                          )
                            ? curFecha
                            : getNextAvailableDateForHealer(
                              healerAvail,
                              todayKey(),
                              id
                            );
                          setForm((p) => ({
                            ...p,
                            modalidad: id,
                            fecha: validFecha,
                            hora: nextSched.franjas[0] || ALL_HALF_HOUR_SLOTS[0],
                          }));
                        }}
                        className={`rounded-full py-2 text-xs font-bold transition ${currentMod === id
                          ? "bg-[#4c0eb3] text-white"
                          : enabled
                            ? "text-espresso/60 hover:text-espresso"
                            : "cursor-not-allowed text-espresso/30 line-through"
                          }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <Field label={t("¿Quién asiste?", "Who is attending?")}>
                    <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF8F5] p-1.5">
                      {(
                        [
                          ["paciente", t("Solo yo (paciente)", "Just me (patient)")],
                          ["ambos", t("Yo y mi cuidador", "Me & caregiver")],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, rol_asistente: id }))
                          }
                          className={`truncate rounded-full py-2 px-3 text-xs font-bold transition ${fv("rol_asistente", "paciente") === id
                            ? "bg-[#4c0eb3] text-white"
                            : "text-espresso/60 hover:text-espresso"
                            }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </Field>
                </div>

                <div className="min-w-0 space-y-3">

                  <Field
                    label={t(
                      `Fecha ${currentMod === "presencial" ? "Presencial" : "Online"} (atiende: ${formatAvailabilityDays(healerAvail, true, currentMod)})`,
                      `${currentMod === "presencial" ? "In-person" : "Online"} date (available: ${formatAvailabilityDays(healerAvail, false, currentMod)})`
                    )}
                  >
                    <DatePickerField
                      value={datePicked}
                      minDate={todayKey()}
                      isDateDisabled={(d) =>
                        !isDateAvailableForHealer(d, healerAvail, currentMod)
                      }
                      accent="rose"
                      isEs={isEs}
                      onChange={(val) => setForm((p) => ({ ...p, fecha: val }))}
                    />

                    {/* Atajos rápidos en 1 clic a los próximos días válidos de esta modalidad */}
                    {upcomingValidDates.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-espresso/45">
                          {t("Próximos días:", "Upcoming days:")}
                        </span>
                        {upcomingValidDates.map((dKey) => {
                          const activeDay = dKey === datePicked;
                          const lbl = new Date(`${dKey}T12:00:00`).toLocaleDateString(
                            isEs ? "es-ES" : "en-US",
                            { weekday: "short", day: "numeric", month: "short" }
                          );
                          return (
                            <button
                              key={dKey}
                              type="button"
                              onClick={() =>
                                setForm((p) => ({ ...p, fecha: dKey }))
                              }
                              className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize transition ${activeDay
                                ? "bg-[#0e32f0] text-white shadow-2xs"
                                : "bg-[#FAF8F5] text-espresso/75 hover:bg-[#EEF2FF]"
                                }`}
                            >
                              {lbl}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {!dayIsAvailable && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F2C6B6] bg-[#FFF5F0] px-3 py-2 text-xs text-espresso/80">
                        <span>
                          {t(
                            `En modalidad ${currentMod === "presencial" ? "Presencial" : "Online"} no atiende el día seleccionado.`,
                            `Not available for ${currentMod === "presencial" ? "In-person" : "Online"} sessions on this day.`
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, fecha: nextAvailableDate }))
                          }
                          className="rounded-full bg-[#ec3657] px-3 py-1 text-[11px] font-bold text-white transition hover:brightness-105"
                        >
                          {t("Ir al próximo día disponible", "Next available day")}
                        </button>
                      </div>
                    )}
                  </Field>

                  {dayIsAvailable ? (
                    <Field
                      label={t(
                        `Horarios ${currentMod === "presencial" ? "Presenciales" : "Online"} disponibles`,
                        `Available ${currentMod === "presencial" ? "In-person" : "Online"} times`
                      )}
                    >
                      <div className="flex flex-wrap gap-2">
                        {healerSlots.map((slot) => {
                          const occupied = isSlotOccupied(slot);
                          const active = !occupied && currentHourVal === slot;
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={occupied}
                              onClick={() => setForm((p) => ({ ...p, hora: slot }))}
                              className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${occupied
                                ? "cursor-not-allowed bg-[#FAF8F5] text-espresso/35 line-through ring-1 ring-espresso/8"
                                : active
                                  ? "bg-gradient-to-r from-[#ec3657] to-[#C84A6B] text-white shadow-sm"
                                  : "bg-[#FAF8F5] text-espresso/75 hover:bg-[#F3ECE2]"
                                }`}
                            >
                              {slot}
                              {occupied ? ` · ${t("Ocupado", "Booked")}` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                  ) : (
                    <div className="rounded-2xl border border-[#F2C6B6] bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-semibold text-[#c42342]">
                      {t(
                        "No hay horarios disponibles porque el sanador no trabaja este día.",
                        "No time slots available because the healer does not work on this day."
                      )}
                    </div>
                  )}

                  <Field
                    label={t(
                      "Motivo o nota para tu sanador (opcional)",
                      "Note for your healer (optional)"
                    )}
                  >
                    <textarea
                      rows={2}
                      className={`${inputCls} resize-none`}
                      value={fv("notas")}
                      onChange={fs("notas")}
                      placeholder={t(
                        "Ej. Respiración, manejo de ansiedad, acompañamiento BAM...",
                        "E.g. Breathwork, anxiety relief, BAM support..."
                      )}
                    />
                  </Field>
                </div>
              </div>

              <PrimaryButton
                type="submit"
                disabled={submittingAction || !dayIsAvailable || !currentHourVal}
              >
                {submittingAction
                  ? t("Reservando cita...", "Booking session...")
                  : t("Confirmar reserva gratuita", "Confirm free booking")}
              </PrimaryButton>
            </form>
          );
        })()}
      </Sheet>

      {/* Mis datos y foto de perfil */}
      <Sheet open={sheet === "profile"} onClose={() => setSheet(null)} title={t("Mi foto y datos personales", "My photo & personal details")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const chosenAvatar = fv("avatar_url");
            setDiary((prev) => ({ ...prev, _profile_avatar: chosenAvatar }));
            const ok = await runAction(
              "update_profile",
              {
                nombre: fv("nombre"),
                telefono: fv("telefono"),
                idioma: fv("idioma") || locale,
                avatar_url: chosenAvatar,
              },
              t("Perfil actualizado con éxito", "Profile updated")
            );
            if (ok) {
              if (fv("idioma") === "es" || fv("idioma") === "en") setLocale(fv("idioma") as "es" | "en");
              setSheet(null);
            }
          }}
        >
          {/* Selector visual de foto de perfil */}
          <div className="rounded-3xl bg-[#FAF8F5] p-4 text-center space-y-3 ring-1 ring-espresso/6">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-3xl font-extrabold text-white shadow-md ring-4 ring-white">
              {fv("avatar_url") ? (
                <img
                  src={fv("avatar_url")}
                  alt="Avatar"
                  className="h-full w-full object-cover"
                />
              ) : (
                (fv("nombre") || firstName || "A").charAt(0)
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#380987] active:scale-95">
                <Camera className="h-3.5 w-3.5" />
                <span>{t("Subir mi foto", "Upload my photo")}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await resizeImageToAvatar(file);
                      setForm((p) => ({ ...p, avatar_url: dataUrl }));
                    } catch {
                      showToast(t("No se pudo procesar la imagen", "Could not process image"));
                    }
                  }}
                />
              </label>

              {fv("avatar_url") && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, avatar_url: "" }))}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/30 transition hover:bg-[#FDECEF]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("Usar inicial", "Use initial")}
                </button>
              )}
            </div>

            {/* Galería rápida de avatares ilustrados de Aloha */}
            <div className="pt-1">
              <p className="text-[11px] font-bold text-espresso/55">
                {t("O elige un avatar de nuestra colección:", "Or pick an avatar from our collection:")}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                {PRESET_AVATARS.map((av) => {
                  const selected = fv("avatar_url") === av.url;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatar_url: av.url }))}
                      className={`h-11 w-11 overflow-hidden rounded-full transition active:scale-95 ${selected
                        ? "ring-3 ring-[#0e32f0] scale-105 shadow-sm"
                        : "opacity-85 ring-2 ring-white hover:opacity-100"
                        }`}
                      title={isEs ? av.labelEs : av.labelEn}
                    >
                      <img src={av.url} alt={av.id} className="h-full w-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <Field label={t("Nombre", "Name")}><input required className={inputCls} value={fv("nombre")} onChange={fs("nombre")} /></Field>
          <Field label={t("Teléfono", "Phone")}><input className={inputCls} value={fv("telefono")} onChange={fs("telefono")} /></Field>
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF8F5] p-1.5">
            {([["es", "Español"], ["en", "English"]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setForm((p) => ({ ...p, idioma: id }))} className={`rounded-full py-2 text-xs font-bold ${fv("idioma") === id ? "bg-[#4c0eb3] text-white" : "text-espresso/60"}`}>{label}</button>
            ))}
          </div>
          <p className="text-xs text-espresso/55">{t("Correo", "Email")}: {user.correo}</p>
          <PrimaryButton type="submit">{t("Guardar cambios", "Save changes")}</PrimaryButton>
        </form>
      </Sheet>

      {/* Cambiar contraseña */}
      <Sheet open={sheet === "password"} onClose={() => setSheet(null)} title={t("Cambiar contraseña", "Change password")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (fv("nueva") !== fv("repetir")) {
              showToast(t("Las contraseñas nuevas no coinciden", "The new passwords don't match"));
              return;
            }
            const ok = await runAction("change_password", { actual: fv("actual"), nueva: fv("nueva") }, t("Contraseña actualizada", "Password updated"));
            if (ok) setSheet(null);
          }}
        >
          <Field label={t("Contraseña actual", "Current password")}><input required type="password" className={inputCls} value={fv("actual")} onChange={fs("actual")} /></Field>
          <Field label={t("Nueva contraseña", "New password")}><input required type="password" className={inputCls} value={fv("nueva")} onChange={fs("nueva")} /></Field>
          <Field label={t("Repite la nueva contraseña", "Repeat new password")}><input required type="password" className={inputCls} value={fv("repetir")} onChange={fs("repetir")} /></Field>
          <p className="text-xs text-espresso/55">{t("Debe incluir al menos una mayúscula y un número.", "It must include at least one capital letter and one number.")}</p>
          <PrimaryButton type="submit"><KeyRound className="h-4 w-4" />{t("Actualizar contraseña", "Update password")}</PrimaryButton>
        </form>
      </Sheet>

      {/* Cuidador: ver, cambiar o invitar */}
      <Sheet open={sheet === "caregiver"} onClose={() => setSheet(null)} title={t("Mi cuidador", "My caregiver")}>
        {caregiver.linked ? (
          <div className="space-y-4">
            <div className="rounded-3xl bg-[#EEF2FF] p-5 text-sm text-espresso">
              <p className="font-bold">✓ {t("Vinculada con", "Linked with")} {caregiver.nombre}</p>
              <p className="mt-1 text-xs text-espresso/65">{caregiver.correo} · {caregiver.relacion}</p>
              <p className="mt-3 text-xs text-espresso/65">{t("Comparten tu calendario, medicinas y documentos.", "You share calendar, medications and documents.")}</p>
            </div>
            {fv("confirm") === "1" ? (
              <div className="rounded-3xl bg-[#FDECEF] p-4">
                <p className="text-sm font-bold text-[#c42342]">{t("¿Seguro que quieres cambiar de cuidador?", "Are you sure you want to change caregiver?")}</p>
                <p className="mt-1 text-xs text-espresso/70">{t("Se desvinculará a tu cuidador actual; podrás invitar a otra persona enseguida.", "Your current caregiver will be unlinked; you can invite someone else right away.")}</p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setForm((p) => ({ ...p, confirm: "0" }))} className="rounded-full border border-espresso/15 py-2.5 text-xs font-bold text-espresso/70">{t("Cancelar", "Cancel")}</button>
                  <button type="button" onClick={() => runAction("unlink_caregiver", {}, t("Cuidador desvinculado", "Caregiver unlinked"))} className="rounded-full bg-[#c42342] py-2.5 text-xs font-bold text-white">{t("Sí, cambiar", "Yes, change")}</button>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setForm((p) => ({ ...p, confirm: "1" }))} className="w-full rounded-full border border-[#c42342]/40 py-3 text-sm font-bold text-[#c42342]">{t("Cambiar de cuidador", "Change caregiver")}</button>
            )}
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              await runAction("invite_caregiver", { correo: fv("correo"), nombre: fv("nombre") }, t("Invitación lista para enviar", "Invitation ready"));
            }}
          >
            <p className="text-sm text-espresso/70">{t("Tu cuidador tendrá su propio acceso y verá lo mismo que tú.", "Your caregiver gets their own login and sees what you see.")}</p>
            <Field label={t("Nombre", "Name")}><input className={inputCls} value={fv("nombre")} onChange={fs("nombre")} /></Field>
            <Field label={t("Correo", "Email")}><input required type="email" className={inputCls} value={fv("correo")} onChange={fs("correo")} /></Field>
            <PrimaryButton type="submit"><Send className="h-4 w-4" />{t("Enviar invitación por correo", "Send email invitation")}</PrimaryButton>

            {fv("_inviteLink") && (
              <div className="rounded-2xl border border-[#25D366]/30 bg-[#F2FBF5] p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-[#1B6B38]">
                  {t("✓ Invitación generada. También puedes enviarla por WhatsApp:", "✓ Invitation ready. You can also send it via WhatsApp:")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      isEs
                        ? `Hola ${fv("nombre") || "familia"} 🤍 Te invito a unirte a mi espacio familiar en Love Heals Effect. Regístrate aquí: ${fv("_inviteLink")}`
                        : `Hi ${fv("nombre") || "there"} 🤍 Join my family space on Love Heals Effect. Register here: ${fv("_inviteLink")}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-95"
                  >
                    <span>{t("Enviar por WhatsApp", "Send via WhatsApp")}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(fv("_inviteLink"));
                      showToast(t("Enlace copiado", "Link copied"));
                    }}
                    className="inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-xs font-bold text-espresso ring-1 ring-espresso/15"
                  >
                    {t("Copiar enlace", "Copy link")}
                  </button>
                </div>
              </div>
            )}
          </form>
        )}
      </Sheet>

      <Sheet open={sheet === "contacts"} onClose={() => setSheet(null)} title={t("Mis contactos y médicos", "My contacts & doctors")}>
        <div className="space-y-2.5">
          {ficha.contactos_personales.map((c: any, idx: number) => (
            <div key={idx} className="flex items-center gap-3 rounded-2xl bg-[#FAF8F5] px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3EEFC] text-[#0e32f0]"><Phone className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-espresso">{c.nombre}</p>
                <p className="truncate text-xs text-espresso/60">{c.rol} · {c.telefono}</p>
              </div>
              <button type="button" onClick={() => runAction("delete_contact", { index: idx }, t("Contacto eliminado", "Removed"))} className="text-espresso/35 hover:text-[#c42342]" aria-label={t("Eliminar", "Delete")}><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction("add_contact", { nombre: fv("nombre"), rol: fv("rol"), telefono: fv("telefono") }, t("Contacto guardado", "Contact saved"));
            if (ok) setForm({ rol: "Oncólogo / Clínica" });
          }}
        >
          <input required className={inputCls} placeholder={t("Nombre (ej. Dra. Lee)", "Name")} value={fv("nombre")} onChange={fs("nombre")} />
          <div className="grid grid-cols-2 gap-3">
            <input className={inputCls} placeholder={t("Rol (ej. Oncólogo)", "Role")} value={fv("rol")} onChange={fs("rol")} />
            <input className={inputCls} placeholder={t("Teléfono", "Phone")} value={fv("telefono")} onChange={fs("telefono")} />
          </div>
          <PrimaryButton type="submit"><Plus className="h-4 w-4" />{t("Agregar", "Add")}</PrimaryButton>
        </form>
      </Sheet>

      <SoporteSugerenciasSheet
        open={sheet === "help"}
        onClose={() => setSheet(null)}
        t={t}
        isEs={isEs}
        tickets={data?.tickets || []}
        onSubmitTicket={(payload) =>
          runAction(
            "create_ticket",
            payload,
            t("¡Gracias! Tu mensaje llegó al equipo.", "Thank you! Your message reached the team.")
          )
        }
      />

      <WelcomeGuideModal
        open={showWelcome}
        onClose={dismissWelcome}
        role="paciente"
        userName={user?.nombre || ""}
        isEs={isEs}
      />

      {/* Ventana emergente obligatoria en Inicio tras pasar 30 min desde la hora acordada */}
      {(() => {
        if (activeTab !== "inicio" || sheet || showWelcome) return null;
        const nowMs = Date.now();
        const graceMs = 30 * 60 * 1000;

        const pastHealerSes = (data?.healerSessions || []).find((s: any) => {
          if (s.sample) return false;
          if (s.estado_cita !== "programada" && s.estado_cita !== "reprogramada") return false;
          const rawLoc = String(s.enlace_o_lugar || "");
          const isAccepted = /\[CONFIRMADA\]/i.test(rawLoc) || /\[CIRCLE:\d+\]/i.test(rawLoc);
          if (!isAccepted) return false;
          const ms = new Date(s.fecha_sesion).getTime();
          return !Number.isNaN(ms) && ms + graceMs <= nowMs;
        });

        let pastMedAppt: any = null;
        if (!pastHealerSes) {
          (ficha?.citas_medicas || []).forEach((c: any, idx: number) => {
            if (pastMedAppt) return;
            if (c.asistencia && c.asistencia !== "pendiente") return;
            const dateStr = String(c.fecha || "").slice(0, 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
            const [yy, mm, dd] = dateStr.split("-").map(Number);
            let hh = 23;
            let min = 59;
            const hMatch = String(c.hora || "").trim().toUpperCase().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
            if (hMatch) {
              hh = Number(hMatch[1]);
              min = Number(hMatch[2]);
              if (hMatch[3] === "PM" && hh < 12) hh += 12;
              if (hMatch[3] === "AM" && hh === 12) hh = 0;
            }
            const ms = new Date(yy, mm - 1, dd, hh, min).getTime();
            if (!Number.isNaN(ms) && ms + graceMs <= nowMs) {
              pastMedAppt = { ...c, _idx: idx };
            }
          });
        }

        if (!pastHealerSes && !pastMedAppt) return null;

        const isSes = Boolean(pastHealerSes);
        const hProf = isSes
          ? (healers || []).find((h: any) => Number(h.sanador_usuario_id) === Number(pastHealerSes.sanador_usuario_id))
          : null;
        const counterpartName = isSes
          ? hProf?.healerName || String(hProf?.especialidad || "").split("·")[0].trim() || t("Tu sanador", "Your healer")
          : pastMedAppt.medico || pastMedAppt.lugar || t("Consulta médica", "Medical visit");
        const cleanTitle = isSes
          ? String(pastHealerSes.enlace_o_lugar || "")
            .replace(/^\[CIRCLE:\d+\]\s*/i, "")
            .replace(/^\[CONFIRMADA\]\s*/i, "")
            .split(" | ")[0]
          : pastMedAppt.titulo;
        const dateLabel = isSes
          ? `${fmtDate(String(pastHealerSes.fecha_sesion).slice(0, 10))} · ${new Date(pastHealerSes.fecha_sesion).toLocaleTimeString(isEs ? "es-ES" : "en-US", { hour: "numeric", minute: "2-digit", hour12: true })}`
          : `${fmtDate(String(pastMedAppt.fecha).slice(0, 10))}${pastMedAppt.hora ? ` · ${pastMedAppt.hora}` : ""}`;

        const submitAttendance = async (status: "asistida" | "no_asistida") => {
          await runAction(
            "mark_calendar_attendance",
            isSes
              ? { kind: "ses", sessionId: pastHealerSes.id, status }
              : { kind: "med", id: pastMedAppt.id, index: pastMedAppt._idx, status },
            status === "asistida"
              ? t("Asistencia registrada en tu bitácora", "Attendance logged in your journal")
              : t("Registrado en tu bitácora", "Logged in your journal")
          );
        };

        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1E192B]/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-[30px] bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                {hProf?.imagen_url ? (
                  <img
                    src={hProf.imagen_url}
                    alt={counterpartName}
                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
                  />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-base font-bold text-white">
                    {counterpartName.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                    {t("Confirmación de asistencia", "Attendance check-in")}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-[#1E192B]">
                    {t("¿Pudiste asistir a esta reunión?", "Were you able to attend this meeting?")}
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FAF8F5] p-4 space-y-1">
                <p className="text-sm font-bold text-[#1E192B]">{cleanTitle}</p>
                <p className="text-xs font-semibold text-[#c42342]">{counterpartName}</p>
                <p className="text-xs text-[#1E192B]/60">{dateLabel}</p>
              </div>

              <p className="text-xs leading-relaxed text-[#1E192B]/65">
                {t(
                  "Tu respuesta se guarda automáticamente en tu bitácora para mantener tus informes al día.",
                  "Your answer is automatically saved to your journal to keep your reports up to date."
                )}
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => void submitAttendance("no_asistida")}
                  className="rounded-full border border-[#1E192B]/15 bg-white py-3 text-xs font-bold text-[#1E192B]/75 transition hover:bg-[#FDECEF] hover:text-[#c42342] disabled:opacity-50"
                >
                  {t("No pude asistir", "Could not attend")}
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={() => void submitAttendance("asistida")}
                  className="rounded-full bg-[#0e32f0] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#4c0eb3] disabled:opacity-50"
                >
                  {t("Sí, asistí", "Yes, I attended")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      <MessengerChatHub
        rol="paciente"
        isEs={isEs}
        onBookingAccepted={() => void fetchDashboard()}
      />
    </div>
  );
}

export function PacienteDashboard() {
  return (
    <Suspense fallback={null}>
      <PacienteDashboardInner />
    </Suspense>
  );
}
