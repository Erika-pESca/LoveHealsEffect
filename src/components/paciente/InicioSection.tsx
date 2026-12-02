"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplets,
  Flame,
  Heart,
  HeartHandshake,
  Leaf,
  Lock,
  Pill,
  Play,
  Plus,
  Send,
  Sparkles,
  Stethoscope,
  Trophy,
  Users,
  Video,
  X,
} from "lucide-react";
import { inputCls } from "@/components/panel/ui";
import {
  dayKeyOffset,
  MOODS,
  TIMELINE_META,
  todayKey,
  TYPE_META,
} from "./types";
import {
  esRecursoVigenteParaUsuario,
  etiquetaEstadoTiempoEvento,
  evaluarVigenciaEvento,
} from "@/lib/eventos-vigencia";
import {
  evaluarRitmoHidratacion,
  formatearLitros,
} from "@/lib/hidratacion-diaria";

export interface InicioSectionProps {
  briefing: any;
  briefingLoading: boolean;
  medReminders: any[];
  medsDone: number;
  medsPct: number;
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: Record<string, any>) => void;
  otherReminders: any[];
  reminderIcon: Record<string, any>;
  onReminderClick: (r: any) => void;
  currentMood: any;
  chooseMood: (moodId: string, note?: string) => void;
  reco: any;
  recoItems: any[];
  canOpenItem: (item: any) => boolean;
  openResource: (item: any, can: boolean) => void;
  resources?: any[];
  healerSessions?: any[];
  runAction?: (action: string, payload?: any, msg?: string, options?: any) => Promise<any>;
  fv: (k: string, d?: string) => string;
  fs: (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  setForm: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  stage: any;
  timeline: any[];
  upcoming: any[];
  caregiver: any;
  water: number;
  diary?: Record<string, any>;
  streak: number;
  ficha: any;
  openSheet: (name: string, initial?: Record<string, string>) => void;
  openConsult: (audience: "medico" | "sanador") => void;
  goToTab: (tab: string) => void;
  fmtDate: (d: string) => string;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

const MED_PASTELS = [
  { bg: "bg-[#FFF1B8]", text: "text-[#8A6A00]" },
  { bg: "bg-[#FFD6E5]", text: "text-[#9E2A47]" },
  { bg: "bg-[#CFEDE8]", text: "text-[#166064]" },
  { bg: "bg-[#E7E3FF]", text: "text-[#5648B8]" },
];

export function InicioSection({
  briefing,
  briefingLoading,
  medReminders,
  medsDone,
  medsPct,
  todayHabits,
  updateDaily,
  otherReminders,
  reminderIcon,
  onReminderClick,
  currentMood,
  chooseMood,
  reco,
  recoItems,
  canOpenItem,
  openResource,
  resources = [],
  healerSessions = [],
  runAction,
  fv,
  fs,
  setForm,
  stage,
  timeline,
  upcoming,
  caregiver,
  water,
  diary = {},
  streak,
  ficha,
  openSheet,
  openConsult,
  goToTab,
  fmtDate,
  t,
  isEs,
}: InicioSectionProps) {
  /* Estado para tarjeta de logro tipo App cuando completa el 100% de sus tomas o agua */
  const [showMedsDetail, setShowMedsDetail] = useState(false);
  const [achievementModal, setAchievementModal] = useState<"meds" | "water" | null>(null);
  const [rsvpCircle, setRsvpCircle] = useState<any | null>(null);
  const [rsvpRol, setRsvpRol] = useState<"solo" | "ambos">("solo");
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevMedsPctRef = useRef<number>(medsPct);
  const prevWaterRef = useRef<number>(water);

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 20_000);
    return () => clearInterval(clock);
  }, []);

  const liveCircles = useMemo(() => {
    return (resources || [])
      .filter(
        (r: any) =>
          (r.tipo_contenido === "love_circle" ||
            r.tipo_contenido === "workshop" ||
            r.tipo_registro === "workshop") &&
          esRecursoVigenteParaUsuario(r, nowMs)
      )
      .sort((a: any, b: any) => {
        const da = a.fecha_evento ? new Date(a.fecha_evento).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.fecha_evento ? new Date(b.fecha_evento).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
  }, [resources, nowMs]);

  useEffect(() => {
    if (rsvpCircle && !esRecursoVigenteParaUsuario(rsvpCircle, nowMs)) {
      setRsvpCircle(null);
    }
  }, [rsvpCircle, nowMs]);

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  useEffect(() => {
    if (liveCircles.length <= 1 || heroPaused || rsvpCircle) return;
    const timer = setInterval(() => setHeroIdx((p) => (p + 1) % liveCircles.length), 5500);
    return () => clearInterval(timer);
  }, [liveCircles.length, heroPaused, rsvpCircle]);

  const isRegisteredInCircle = (circleId: number | string) => {
    const tag = `[CIRCLE:${circleId}]`;
    return (healerSessions || []).some(
      (s: any) => s.estado_cita !== "cancelada" && String(s.enlace_o_lugar || "").includes(tag)
    );
  };

  const formatCircleShort = (iso?: string) => {
    if (!iso) return { shortFull: isEs ? "Fecha por confirmar" : "Date TBA", time: "" };
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { shortFull: iso, time: "" };
    const weekday = d
      .toLocaleDateString(isEs ? "es-ES" : "en-US", { weekday: "short" })
      .replace(".", "")
      .toUpperCase();
    const monthShort = d
      .toLocaleDateString(isEs ? "es-ES" : "en-US", { month: "short" })
      .replace(".", "");
    const time = d.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return { shortFull: `${weekday} ${d.getDate()} ${monthShort}`, time };
  };

  useEffect(() => {
    if (medReminders.length > 0 && medsPct === 100 && prevMedsPctRef.current < 100) {
      setAchievementModal("meds");
      setShowMedsDetail(false);
      updateDaily({ habits: { logro_medicinas_hoy: true } });
    }
    prevMedsPctRef.current = medsPct;
  }, [medsPct, medReminders.length]);

  useEffect(() => {
    if (water >= 8 && prevWaterRef.current < 8) {
      setAchievementModal("water");
      updateDaily({ habits: { logro_agua_hoy: true } });
    }
    prevWaterRef.current = water;
  }, [water]);

  /* Tira semanal de 7 días */
  const weekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7;
    const labels = isEs
      ? ["L", "M", "M", "J", "V", "S", "D"]
      : ["M", "T", "W", "T", "F", "S", "S"];
    const shortNames = isEs
      ? ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return labels.map((lbl, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - dayOfWeek + idx);
      const dateKey = d.toLocaleDateString("en-CA");
      return {
        label: lbl,
        shortName: shortNames[idx],
        num: d.getDate(),
        dateKey,
        isToday: idx === dayOfWeek,
        isPast: idx < dayOfWeek,
      };
    });
  }, [isEs]);

  return (
    <main className="mt-6 space-y-6 pb-12 font-sans text-[#261C14]">
      {/* ===================================================================== */}
      {/* 1. CABECERA SERENA AURA PASTEL + RACHA + SEMANA                       */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#FFF1E6] via-[#FFF8FA] to-[#F1ECFF] p-6 shadow-xs ring-1 ring-[#261C14]/5">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#C94A6A] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#E8809A]" />
                {t("PONO · Tu día", "PONO · Your day")}
              </span>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D9F4A5]/80 px-3 py-1 text-[11px] font-bold text-[#3A5A1C]">
                  <Flame className="h-3.5 w-3.5 text-[#D97706]" />
                  {streak} {streak === 1 ? t("día de cuidado", "day streak") : t("días de cuidado", "days streak")}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-2xl font-bold leading-snug tracking-[-0.02em] text-[#261C14] sm:text-3xl">
              {isEs ? "Un paso suave hoy, " : "One gentle step today, "}
              <span className="font-serif italic font-normal text-[#E8809A]">
                {isEs ? "siempre acompañada." : "always supported."}
              </span>
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#261C14]/70">
              {briefingLoading && !briefing
                ? t("PONO está preparando tu resumen del día…", "PONO is preparing your daily summary…")
                : briefing?.message || t("Aquí tienes tus cuidados esenciales para hoy.", "Here is your essential care for today.")}
            </p>
          </div>

          {/* Tira semanal limpia */}
          <div className="flex items-center justify-between gap-2 rounded-[24px] bg-white/90 px-4 py-3 shadow-2xs sm:gap-3.5">
            {weekDays.map((d, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <span className="text-[10px] font-bold text-[#261C14]/45">{d.label}</span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition ${
                    d.isToday
                      ? "bg-gradient-to-br from-[#E8809A] to-[#D85678] text-white shadow-[0_4px_12px_rgba(232,128,154,0.35)]"
                      : d.isPast
                        ? "border-2 border-[#239BA2]/55 bg-[#EAF6F4] text-[#1E747A]"
                        : "border-2 border-[#261C14]/10 bg-[#FAF7F2] text-[#261C14]/50"
                  }`}
                >
                  {d.num}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Alertas inteligentes (solo si existen) */}
        {(briefing?.insights || []).length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(briefing?.insights || []).map((ins: any) => (
              <div
                key={ins.id}
                className="flex items-start gap-3 rounded-2xl bg-white/90 p-3.5 shadow-2xs"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF1B8] text-sm">
                  💡
                </span>
                <div className="flex-1">
                  <p className="text-xs leading-relaxed text-[#261C14]/80">{ins.text}</p>
                  {ins.action && (
                    <button
                      type="button"
                      onClick={() =>
                        ins.action === "consult"
                          ? openConsult("medico")
                          : openSheet("bitacora", { tipo: "nota", fecha: todayKey() })
                      }
                      className="mt-1 text-xs font-bold text-[#C94A6A] hover:underline"
                    >
                      {ins.action === "consult"
                        ? t("Ver resumen para la cita →", "See visit summary →")
                        : t("Contarle a PONO cómo estoy →", "Tell PONO how I feel →")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 2. CORAZÓN DEL DÍA (2 COLUMNAS ESPACIOSAS: RUTINA DIARIA + ÁNIMO)     */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Medicinas de Hoy + Hidratación */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-6">
            {/* Bloque Medicinas */}
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FCECEE] text-[#C94A6A]">
                    <Pill className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-[#261C14]">
                      {t("Tus medicinas de hoy", "Today's medications")}
                    </h3>
                    <p className="text-xs text-[#261C14]/55">
                      {medsDone} {t("de", "of")} {medReminders.length} {t("completadas", "completed")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab("alertas&sub=medicinas")}
                  className="rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#239BA2] transition hover:bg-[#EAF6F4]"
                >
                  {t("Administrar botiquín", "Manage kit")}
                </button>
              </div>

              {medReminders.length > 0 && (
                <div className="mt-3.5 h-2.5 overflow-hidden rounded-full bg-[#FAF7F2]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#E8809A] to-[#239BA2] transition-all duration-500"
                    style={{ width: `${medsPct}%` }}
                  />
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {medReminders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-[#FAF7F2] p-5 text-center">
                    <p className="text-xs font-medium text-[#261C14]/60">
                      {t("No tienes medicinas registradas para hoy.", "No medications scheduled for today.")}
                    </p>
                    <button
                      type="button"
                      onClick={() => goToTab("alertas&sub=medicinas")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#FCECEE] px-4 py-2 text-xs font-bold text-[#C94A6A] shadow-2xs ring-1 ring-[#E8809A]/25 transition hover:bg-[#E8809A] hover:text-white active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("Agregar medicinas", "Add medications")}
                    </button>
                  </div>
                ) : medsPct === 100 && !showMedsDetail ? (
                  /* TARJETA DE LOGRO DEL DÍA GUARDADO (ESTILO APP) */
                  <div className="animate-fade-in relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#EAF6F4] via-[#F4FBF9] to-[#FFF6E5] p-6 text-center shadow-xs ring-1 ring-[#239BA2]/25">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#239BA2] to-[#166064] text-white shadow-[0_10px_25px_rgba(35,155,162,0.35)]">
                      <Trophy className="h-8 w-8" />
                    </div>

                    <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#166064] shadow-2xs ring-1 ring-[#239BA2]/20">
                      <Sparkles className="h-3 w-3 text-[#D97706]" />
                      {t("Logro del día guardado", "Daily achievement saved")}
                    </div>

                    <h4 className="mt-2.5 text-lg font-extrabold tracking-[-0.02em] text-[#261C14] sm:text-xl">
                      {t("¡Lo lograste! Cumpliste tu rutina de hoy", "You did it! Today's routine completed")}
                    </h4>

                    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#261C14]/70">
                      {t(
                        "Tu registro de hoy ya quedó guardado en tu progreso. Descansa tranquila, mañana continuamos con tu misma rutina.",
                        "Today's log is saved in your progress. Rest easy, tomorrow we continue with your same routine."
                      )}
                    </p>

                    {/* Resumen de medicinas cumplidas hoy */}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      {medReminders.map((m: any) => {
                        const count = Array.isArray(m.doses) ? m.doses.length : 1;
                        return (
                          <span
                            key={`done-chip-${m.key}`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#166064] shadow-2xs ring-1 ring-[#239BA2]/20"
                          >
                            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#239BA2] text-white">
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                            {m.label}
                            <span className="text-[10px] font-bold text-[#261C14]/45">
                              ({count}/{count})
                            </span>
                          </span>
                        );
                      })}
                    </div>

                    <div className="mt-5 flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => setShowMedsDetail(true)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-4 py-1.5 text-[11px] font-bold text-[#261C14]/65 ring-1 ring-[#261C14]/10 transition hover:bg-white hover:text-[#261C14]"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                        {t("Ver o editar mis tomas de hoy", "View or edit today's doses")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {medsPct === 100 && showMedsDetail && (
                      <div className="flex items-center justify-between rounded-2xl bg-[#EAF6F4] px-4 py-2.5 text-xs font-bold text-[#166064]">
                        <span className="flex items-center gap-1.5">
                          <Trophy className="h-4 w-4 text-[#239BA2]" />
                          {t("Logro de hoy guardado · Mañana seguimos con tu misma rutina", "Today's achievement saved · Tomorrow same routine")}
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowMedsDetail(false)}
                          className="rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#166064] shadow-2xs"
                        >
                          {t("Ver tarjeta de logro", "View achievement card")}
                        </button>
                      </div>
                    )}
                    {medReminders.map((m: any, i: number) => {
                    const doses: Array<{ key: string; time: string; idx: number }> =
                      Array.isArray(m.doses) && m.doses.length > 0
                        ? m.doses
                        : [{ key: m.key, time: m.horarios?.[0] || "", idx: 0 }];
                    const isDoseTaken = (d: { key: string; idx: number }) =>
                      Boolean(
                        todayHabits[d.key] ??
                          (doses.length === 1 && m.mainKey ? todayHabits[m.mainKey] : false)
                      );
                    const takenCount = doses.filter(isDoseTaken).length;
                    const allDone = doses.length > 0 && takenCount === doses.length;
                    const medPct = doses.length > 0 ? Math.round((takenCount / doses.length) * 100) : 0;
                    const nextPending = doses.find((d) => !isDoseTaken(d));
                    const p = MED_PASTELS[i % MED_PASTELS.length];
                    const ORDINALS_ES = ["1ª toma", "2ª toma", "3ª toma", "4ª toma", "5ª toma", "6ª toma"];
                    const ORDINALS_EN = ["1st dose", "2nd dose", "3rd dose", "4th dose", "5th dose", "6th dose"];
                    const MedIcon = m.kind === "supp" ? Leaf : Pill;

                    const toggleDose = (d: { key: string; idx: number }) => {
                      const cur = isDoseTaken(d);
                      const nextVal = !cur;
                      const patchHabits: Record<string, boolean> = { [d.key]: nextVal };
                      if (m.mainKey) {
                        patchHabits[m.mainKey] = doses.every((item) =>
                          item.key === d.key ? nextVal : isDoseTaken(item)
                        );
                      }
                      updateDaily({ habits: patchHabits });
                    };

                    return (
                      <div
                        key={m.key}
                        className={`rounded-[24px] p-4 transition-all ${
                          allDone
                            ? "bg-[#EAF6F4]/70 ring-1 ring-[#239BA2]/25"
                            : "bg-[#FAF7F2] ring-1 ring-[#261C14]/6"
                        }`}
                      >
                        {/* Cabecera de la medicina única */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                                allDone ? "bg-[#239BA2] text-white" : `${p.bg} ${p.text}`
                              } transition-colors`}
                            >
                              {allDone ? <Check className="h-5 w-5" /> : <MedIcon className="h-5 w-5" />}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p
                                  className={`truncate text-sm font-extrabold text-[#261C14] sm:text-base ${
                                    allDone ? "line-through opacity-75" : ""
                                  }`}
                                >
                                  {m.label}
                                </p>
                                {m.dosis && (
                                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#C94A6A] shadow-2xs">
                                    {m.dosis}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-[#261C14]/60">
                                {m.indicaciones
                                  ? m.indicaciones
                                  : doses.length === 1
                                    ? t("1 toma programada hoy", "1 dose scheduled today")
                                    : t(`${doses.length} tomas programadas hoy`, `${doses.length} doses scheduled today`)}
                              </p>
                            </div>
                          </div>

                          {/* Aviso dinámico de próxima hora o completada */}
                          <div className="flex flex-col items-end gap-1">
                            {allDone ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#239BA2] px-3 py-1 text-[11px] font-extrabold text-white shadow-2xs">
                                <Check className="h-3 w-3" />
                                {t("¡Lo lograste! Día de hoy completado", "You did it! Completed for today")}
                              </span>
                            ) : nextPending ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#C94A6A] shadow-2xs ring-1 ring-[#E8809A]/25">
                                <Clock className="h-3 w-3 text-[#E8809A]" />
                                {t("Próxima:", "Next:")} {nextPending.time}
                              </span>
                            ) : null}
                            <span className="text-[11px] font-bold text-[#261C14]/50">
                              {takenCount} {t("de", "of")} {doses.length} {t("tomas", "doses")} ({medPct}%)
                            </span>
                          </div>
                        </div>

                        {/* Barra de progreso individual de esta medicina */}
                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/90">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              allDone
                                ? "bg-[#239BA2]"
                                : "bg-gradient-to-r from-[#E8809A] to-[#239BA2]"
                            }`}
                            style={{ width: `${medPct}%` }}
                          />
                        </div>

                        {/* Botones interactivos de cada toma con chulito y hora */}
                        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {doses.map((d, dIdx) => {
                            const taken = isDoseTaken(d);
                            const isNext = !taken && nextPending?.key === d.key;
                            const ordLabel =
                              doses.length === 1
                                ? t("Toma única", "Single dose")
                                : isEs
                                  ? ORDINALS_ES[dIdx] || `Toma ${dIdx + 1}`
                                  : ORDINALS_EN[dIdx] || `Dose ${dIdx + 1}`;
                            return (
                              <button
                                key={d.key}
                                type="button"
                                onClick={() => toggleDose(d)}
                                className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                                  taken
                                    ? "bg-[#239BA2] text-white shadow-2xs"
                                    : isNext
                                      ? "bg-white text-[#261C14] shadow-2xs ring-2 ring-[#E8809A]/55 hover:bg-[#FFF5F7]"
                                      : "bg-white/85 text-[#261C14]/80 ring-1 ring-[#261C14]/10 hover:bg-white"
                                }`}
                              >
                                <div className="min-w-0">
                                  <span
                                    className={`block text-[10px] font-extrabold uppercase tracking-wider ${
                                      taken
                                        ? "text-white/80"
                                        : isNext
                                          ? "text-[#C94A6A]"
                                          : "text-[#261C14]/45"
                                    }`}
                                  >
                                    {ordLabel}
                                    {isNext ? ` · ${t("Sigue esta", "Up next")}` : ""}
                                  </span>
                                  <span className="mt-0.5 flex items-center gap-1 text-xs font-extrabold">
                                    <Clock
                                      className={`h-3 w-3 shrink-0 ${
                                        taken ? "text-white/90" : "text-[#239BA2]"
                                      }`}
                                    />
                                    {d.time}
                                  </span>
                                </div>

                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                                    taken
                                      ? "border-white bg-white text-[#239BA2]"
                                      : isNext
                                        ? "border-[#E8809A] bg-[#FCECEE]/50"
                                        : "border-[#261C14]/20 bg-[#FAF7F2]"
                                  }`}
                                >
                                  {taken && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                  </>
                )}
              </div>
            </div>

            {/* Bloque Hidratación automatizada en vasos y litros */}
            {(() => {
              const guiaAgua = evaluarRitmoHidratacion(water, new Date(nowMs));
              const litrosHoy = formatearLitros(water);
              const pctAgua = Math.min(100, Math.round((water / 8) * 100));
              const yesterdayStr = dayKeyOffset(-1);
              const yesterdayEntry = diary?.[yesterdayStr];
              const yesterdayWater =
                typeof yesterdayEntry?.water === "number" ? yesterdayEntry.water : null;

              return (
                <div className="rounded-[24px] bg-gradient-to-br from-[#EAF6FF] via-[#E5F4FC] to-[#DEF2FA] p-4 ring-1 ring-[#63B3ED]/25 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#1B84B8] shadow-2xs">
                        <Droplets className="h-4 w-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-[#154A66]">
                          {t("Hidratación del día", "Daily hydration")}
                        </h4>
                        <p className="text-xs font-medium text-[#154A66]/80">
                          <strong>{water}/8</strong> {t("vasos", "glasses")} ·{" "}
                          <strong className="text-[#1B84B8]">{litrosHoy}</strong>{" "}
                          {t("de 2.0 L (250 ml c/u)", "of 2.0 L (250 ml each)")}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#1B84B8] shadow-2xs">
                      {pctAgua}%
                    </span>
                  </div>

                  {/* Gotas interactivas (1 a 8 vasos = 0.25 L a 2.0 L) */}
                  <div className="mt-3.5 flex justify-between gap-2">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => updateDaily({ water: water === i + 1 ? i : i + 1 })}
                        className={`flex h-11 flex-1 flex-col items-center justify-center rounded-2xl transition active:scale-90 ${
                          i < water
                            ? "bg-gradient-to-t from-[#239BA2] to-[#4DB8E8] text-white shadow-2xs"
                            : "bg-white/80 text-[#7CB5D2] hover:bg-white"
                        }`}
                        aria-label={`${i + 1} vasos (${formatearLitros(i + 1)})`}
                        title={`${i + 1} ${isEs ? "vasos" : "glasses"} · ${formatearLitros(i + 1)}`}
                      >
                        <Droplets className="h-3.5 w-3.5" />
                        <span className="mt-0.5 text-[9px] font-bold leading-none opacity-85">
                          {(i + 1) * 0.25}L
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Botones rápidos por vaso o por litros directos */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateDaily({ water: Math.min(16, water + 1) })}
                      className="inline-flex items-center gap-1 rounded-full bg-[#1B84B8] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#156B96] active:scale-95"
                    >
                      <Plus className="h-3 w-3" />
                      {t("Sumar 1 vaso (250 ml)", "Add 1 glass (250 ml)")}
                    </button>

                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { vasos: 2, label: "0.5 L" },
                        { vasos: 4, label: "1.0 L" },
                        { vasos: 6, label: "1.5 L" },
                        { vasos: 8, label: "2.0 L" },
                      ].map((opt) => (
                        <button
                          key={opt.vasos}
                          type="button"
                          onClick={() => updateDaily({ water: opt.vasos })}
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                            water === opt.vasos
                              ? "bg-[#154A66] text-white"
                              : "bg-white/85 text-[#154A66]/80 hover:bg-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Aviso inteligente de ritmo / cierre automático del día */}
                  {water >= 8 ? (
                    <div className="animate-fade-in mt-3.5 flex items-center gap-3 rounded-2xl bg-white/95 p-3.5 shadow-2xs ring-1 ring-[#239BA2]/25">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#239BA2] to-[#1B84B8] text-white shadow-2xs">
                        <Trophy className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-[#154A66]">
                          {t(
                            `¡Meta diaria cumplida (${litrosHoy})!`,
                            `Daily hydration goal met (${litrosHoy})!`
                          )}
                        </p>
                        <p className="text-[11px] text-[#154A66]/70">
                          {t(
                            "Al finalizar el día se consolida automáticamente en tu informe de 15 días.",
                            "At the end of the day it is automatically saved to your 15-day report."
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`mt-3 rounded-2xl px-3.5 py-2.5 text-xs ${
                        guiaAgua.esCierreDelDia
                          ? "bg-[#FFF9E6] text-[#6E5100] ring-1 ring-[#E8B93A]/40"
                          : "bg-white/75 text-[#154A66]/85 ring-1 ring-white"
                      }`}
                    >
                      <p className="font-bold">
                        {guiaAgua.esCierreDelDia ? "🌙 " : "💧 "}
                        {isEs ? guiaAgua.avisoTituloEs : guiaAgua.avisoTituloEn}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-85">
                        {isEs ? guiaAgua.avisoDetalleEs : guiaAgua.avisoDetalleEn}
                      </p>
                    </div>
                  )}

                  {/* Confirmación automática del cierre de ayer (o recuperación en 1 toque si olvidó anotar) */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1B84B8]/12 pt-2 text-[11px] text-[#154A66]/75">
                    {yesterdayWater !== null && yesterdayWater > 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium">
                        <Check className="h-3.5 w-3.5 text-[#239BA2]" />
                        {t(
                          `Ayer quedó guardado automáticamente: ${yesterdayWater} vasos (${formatearLitros(yesterdayWater)})`,
                          `Yesterday auto-saved: ${yesterdayWater} glasses (${formatearLitros(yesterdayWater)})`
                        )}
                      </span>
                    ) : (
                      <>
                        <span>
                          {t(
                            "¿Olvidaste anotar el agua de ayer?",
                            "Forgot to log yesterday's water?"
                          )}
                        </span>
                        <div className="flex items-center gap-1">
                          {[4, 6, 8].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => updateDaily({ date: yesterdayStr, water: v })}
                              className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#1B84B8] hover:bg-white"
                            >
                              {formatearLitros(v)} ({v}v)
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* DERECHA (5 cols): ¿Cómo te sientes hoy? + Recomendación de PONO */}
        <div className="lg:col-span-5">
          <div className="h-full rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 flex flex-col justify-between space-y-5">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#C94A6A]">
                {t("Reflexión diaria", "Daily check-in")}
              </span>
              <h3 className="mt-0.5 text-lg font-bold text-[#261C14]">
                {t("¿Cómo te sientes hoy?", "How are you feeling today?")}
              </h3>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {MOODS.map((m) => {
                  const active = currentMood?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => chooseMood(m.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-[22px] ${m.bg} px-2 py-4 transition active:scale-95 ${
                        active
                          ? "scale-[1.03] shadow-sm ring-2 ring-[#E8809A]"
                          : "opacity-90 hover:opacity-100"
                      }`}
                    >
                      <span className={`text-2xl ${active ? "animate-pop" : ""}`}>{m.emoji}</span>
                      <span className="text-[11px] font-bold text-[#261C14]/80">
                        {isEs ? m.es : m.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {reco ? (
              <div className="space-y-3 rounded-2xl bg-[#FAF7F2] p-4 animate-fade-in">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E8809A] to-[#D85678] text-white">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <p className="text-xs leading-relaxed text-[#261C14]/80">
                    {reco.loading
                      ? t("PONO está buscando lo mejor para ti…", "PONO is finding the best for you…")
                      : reco.message}
                  </p>
                </div>

                {recoItems.map((p: any) => {
                  const meta = TYPE_META[p.item.tipo_contenido] || TYPE_META.guia_autocuidado;
                  const Icon = meta.icon;
                  const can = canOpenItem(p.item);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openResource(p.item, can)}
                      className="flex w-full items-center gap-3 rounded-xl bg-white p-3 text-left shadow-2xs transition hover:shadow-sm"
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.grad} text-[#261C14]/75`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-[#261C14]">
                          {isEs ? p.item.titulo_es : p.item.titulo_en || p.item.titulo_es}
                        </span>
                        <span className="block truncate text-[11px] text-[#261C14]/55">{p.reason}</span>
                      </span>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#239BA2] text-white">
                        {can ? <Play className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}

                {!reco.loading && (
                  <form
                    className="flex gap-2 pt-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (fv("note").trim()) {
                        chooseMood(reco.mood, fv("note"));
                        setForm((p) => ({ ...p, note: "" }));
                      }
                    }}
                  >
                    <input
                      className={`${inputCls} !py-2 text-xs`}
                      placeholder={t("Cuéntame un poco más…", "Tell me a bit more…")}
                      value={fv("note")}
                      onChange={fs("note")}
                    />
                    <button
                      type="submit"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#E8809A] to-[#D85678] text-white shadow-2xs"
                      aria-label={t("Enviar", "Send")}
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#FAF7F2] p-4 text-center text-xs text-[#261C14]/60">
                {t(
                  "Toca cómo te sientes arriba y PONO te recomendará una práctica suave para este momento.",
                  "Tap how you feel above and PONO will suggest a gentle practice for this moment."
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. COMUNIDAD + ACCESOS RÁPIDOS (2 TARJETAS GRANDES Y CLARAS)          */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Healing Circle Hero sincronizado en vivo (7 cols) */}
        <div className="lg:col-span-7">
          {(() => {
            const nextCircle = liveCircles.length ? liveCircles[heroIdx % liveCircles.length] : null;
            const registered = nextCircle ? isRegisteredInCircle(nextCircle.id) : false;
            const dt = nextCircle ? formatCircleShort(nextCircle.fecha_evento) : null;
            const cTitle = nextCircle
              ? isEs
                ? nextCircle.titulo_es
                : nextCircle.titulo_en || nextCircle.titulo_es
              : t("Healing Circles en comunidad", "Community Healing Circles");
            const cDesc = nextCircle
              ? (isEs
                  ? nextCircle.descripcion_es
                  : nextCircle.descripcion_en || nextCircle.descripcion_es) ||
                t(
                  "Encuentro gratuito en vivo junto a Kelsie y Omar para compartir y sentirte acompañada.",
                  "Free live gathering with Kelsie & Omar to share and feel supported."
                )
              : t(
                  "Pronto publicaremos nuevas fechas de nuestros encuentros gratuitos en vivo junto a Kelsie y Omar.",
                  "New dates for our free live gatherings with Kelsie & Omar will be announced soon."
                );
            const host = nextCircle?.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
            const coverImg = nextCircle?.imagen_url || "/img/love-circle.jpg";

            return (
              <div
                onMouseEnter={() => setHeroPaused(true)}
                onMouseLeave={() => setHeroPaused(false)}
                className="group flex h-full flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br from-[#F9E3EC] via-[#FDEFF4] to-[#E6F4F2] p-5 shadow-xs ring-1 ring-[#261C14]/5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
              >
                <div className="relative h-48 w-full shrink-0 overflow-hidden rounded-[22px] sm:h-52 sm:w-56">
                  {(liveCircles.length ? liveCircles : [null]).map((c: any, idx: number) => {
                    const isCur = !c || c.id === nextCircle?.id;
                    return (
                      <img
                        key={c?.id ?? "fallback"}
                        src={c?.imagen_url || "/img/love-circle.jpg"}
                        alt={isCur ? cTitle : ""}
                        aria-hidden={!isCur}
                        className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out ${
                          isCur ? "opacity-100 scale-100 group-hover:scale-105" : "pointer-events-none opacity-0 scale-105"
                        }`}
                      />
                    );
                  })}
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold text-white shadow-xs ${
                      nextCircle && evaluarVigenciaEvento(nextCircle, nowMs).enCurso
                        ? "bg-[#D85678]"
                        : "bg-[#239BA2]"
                    }`}
                  >
                    {nextCircle && etiquetaEstadoTiempoEvento(evaluarVigenciaEvento(nextCircle, nowMs), isEs) ? (
                      <>{etiquetaEstadoTiempoEvento(evaluarVigenciaEvento(nextCircle, nowMs), isEs)}</>
                    ) : registered ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        {t("Inscrita", "Registered")}
                      </>
                    ) : (
                      <>
                        <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                        {t("En vivo · Gratis", "Live · Free")}
                      </>
                    )}
                  </span>
                </div>

                <div key={nextCircle?.id ?? "empty"} className="animate-fade-in mt-4 flex flex-1 flex-col justify-between sm:mt-0">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#239BA2]">
                        {nextCircle && dt
                          ? `📅 ${dt.shortFull}${dt.time ? ` · ${dt.time}` : ""} · ${host}`
                          : t("Meet / Zoom · Gratis", "Meet / Zoom · Free")}
                      </span>
                      {liveCircles.length > 1 && (
                        <span className="flex items-center gap-1 rounded-full bg-white/80 px-2 py-1">
                          {liveCircles.map((c: any, idx: number) => (
                            <button
                              key={c.id || idx}
                              type="button"
                              aria-label={`${idx + 1}`}
                              onClick={() => setHeroIdx(idx)}
                              className={`h-1.5 rounded-full transition-all duration-300 ${
                                idx === heroIdx % liveCircles.length ? "w-4 bg-[#239BA2]" : "w-1.5 bg-[#239BA2]/30 hover:bg-[#239BA2]/60"
                              }`}
                            />
                          ))}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-serif text-2xl font-bold capitalize leading-snug text-[#261C14]">
                      {cTitle}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#261C14]/70 sm:text-sm">
                      {cDesc}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {nextCircle && runAction && (
                      <button
                        type="button"
                        onClick={() => {
                          setRsvpRol("solo");
                          setRsvpCircle(nextCircle);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105 active:scale-95 ${
                          registered
                            ? "bg-gradient-to-r from-[#239BA2] to-[#1A7F86]"
                            : "bg-gradient-to-r from-[#E8809A] to-[#D85678] shadow-[0_6px_14px_rgba(232,128,154,0.3)]"
                        }`}
                      >
                        {registered ? <Video className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
                        {registered
                          ? t("Ver mi inscripción / Entrar", "View RSVP / Join")
                          : t("Inscribirme gratis", "RSVP Free")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => goToTab("recursos")}
                      className="rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#261C14] shadow-2xs transition hover:bg-[#FAF7F2]"
                    >
                      {t("Explorar recursos", "Explore resources")} →
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Tu Red y Camino (5 cols) */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#261C14]">
                {t("Tu agenda y mi camino", "Schedule & my journey")}
              </h3>
              <button
                type="button"
                onClick={() => goToTab("salud")}
                className="rounded-full bg-[#EFEAFF] px-2.5 py-0.5 text-[10px] font-bold text-[#5648B8] transition hover:brightness-95"
              >
                {stage.emoji} {isEs ? stage.es : stage.en} →
              </button>
            </div>

            <div className="space-y-2">
              {/* Próxima cita */}
              <button
                type="button"
                onClick={() => goToTab("alertas")}
                className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#CFEDE8]/65 p-3 text-left transition hover:brightness-97"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#166064]">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#166064]/75">
                      {t("Próxima cita", "Next visit")}
                    </span>
                    <p className="truncate text-xs font-bold text-[#261C14]">
                      {upcoming[0] ? `${upcoming[0].title} · ${fmtDate(upcoming[0].date)}` : t("Sin citas próximas", "No upcoming visits")}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#166064]" />
              </button>

              {/* Cuidador */}
              <button
                type="button"
                onClick={() => openSheet("caregiver", { correo: ficha?.correo_invitacion_cuidador || "" })}
                className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FCECEE]/75 p-3 text-left transition hover:brightness-97"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#C94A6A]">
                    <HeartHandshake className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#C94A6A]/75">
                      {t("Tu cuidador", "Your caregiver")}
                    </span>
                    <p className="truncate text-xs font-bold text-[#261C14]">
                      {caregiver?.linked ? `${caregiver.nombre} · ✓ ${t("Sincronizados", "Synced")}` : t("Invitar a quien te acompaña", "Invite your companion")}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#C94A6A]" />
              </button>

              {/* Último registro en Mi Camino */}
              {timeline[0] && (() => {
                const meta = TIMELINE_META[timeline[0].tipo] || TIMELINE_META.nota;
                return (
                  <button
                    type="button"
                    onClick={() => goToTab("salud")}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] p-3 text-left transition hover:bg-[#F3EDE3]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.bg} text-sm`}>
                        {meta.emoji}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                          {t("Último en bitácora", "Latest in journal")}
                        </span>
                        <p className="truncate text-xs font-bold text-[#261C14]">{timeline[0].titulo}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#261C14]/35" />
                  </button>
                );
              })()}

              {/* Recordatorio / sesión extra */}
              {otherReminders.slice(0, 1).map((r: any) => {
                const Icon = reminderIcon[r.kind] || Bell;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onReminderClick(r)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2] p-3 text-left transition hover:bg-[#F3EDE3]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#239BA2]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <p className="truncate text-xs font-bold text-[#261C14]">{r.title}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#261C14]/35" />
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => openSheet("bitacora", { tipo: "nota", fecha: todayKey() })}
                className="rounded-full bg-[#FCECEE] py-2.5 text-xs font-bold text-[#C94A6A] transition hover:bg-[#E8809A] hover:text-white active:scale-95"
              >
                + {t("Bitácora", "Journal")}
              </button>
              <button
                type="button"
                onClick={() => openConsult("medico")}
                className="inline-flex items-center justify-center gap-1 rounded-full bg-gradient-to-r from-[#4DB6B0] to-[#239BA2] py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105 active:scale-95"
              >
                <Stethoscope className="h-3.5 w-3.5" />
                {t("Preparar cita", "Prep visit")}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===================== MODAL DE LOGRO DESBLOQUEADO (ESTILO APP) ===================== */}
      {achievementModal && (
        <div className="!mt-0 fixed inset-0 z-[80] flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setAchievementModal(null)}
            className="absolute inset-0 bg-[#261C14]/55 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-sm overflow-hidden rounded-[32px] bg-white p-7 text-center shadow-[0_24px_60px_rgba(38,28,20,0.28)] animate-sheet-up">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-gradient-to-br from-[#239BA2] via-[#1B84B8] to-[#E8809A] text-white shadow-[0_14px_30px_rgba(35,155,162,0.38)]">
              <Trophy className="h-10 w-10" />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#EAF6F4] px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#166064]">
              <Award className="h-3.5 w-3.5 text-[#239BA2]" />
              {t("Logro del día guardado", "Daily achievement saved")}
            </div>

            <h3 className="mt-3 text-xl font-extrabold tracking-[-0.02em] text-[#261C14]">
              {achievementModal === "meds"
                ? t("¡Lo lograste! Rutina de hoy completada", "You did it! Today's routine completed")
                : t("¡Meta de hidratación lograda!", "Hydration goal achieved!")}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[#261C14]/70">
              {achievementModal === "meds"
                ? t(
                    "Completaste todas tus tomas programadas para hoy. Tu cumplimiento ya quedó guardado en tu progreso y mañana continuamos con tu misma rutina.",
                    "You completed all your scheduled doses for today. Your progress is saved and tomorrow we continue with your same routine."
                  )
                : t(
                    "Completaste tus 8 vasos de agua de hoy. Tu logro quedó guardado en tu progreso y mañana iniciamos de nuevo con tu misma rutina.",
                    "You completed your 8 glasses of water today. Your achievement is saved and tomorrow we start fresh with your same routine."
                  )}
            </p>

            {achievementModal === "meds" && medReminders.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-1.5 rounded-2xl bg-[#FAF7F2] p-3">
                {medReminders.map((m: any) => (
                  <span
                    key={`modal-med-${m.key}`}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#166064] shadow-2xs"
                  >
                    <Check className="h-3 w-3 text-[#239BA2]" />
                    {m.label}
                  </span>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setAchievementModal(null)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#239BA2] to-[#166064] py-3.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              {t("¡Genial, mañana seguimos!", "Awesome, see you tomorrow!")}
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL DE INSCRIPCIÓN A HEALING CIRCLE DESDE INICIO ===================== */}
      {rsvpCircle && runAction && typeof document !== "undefined" && createPortal((() => {
        const rTitle = isEs ? rsvpCircle.titulo_es : rsvpCircle.titulo_en || rsvpCircle.titulo_es;
        const rDesc = isEs ? rsvpCircle.descripcion_es : rsvpCircle.descripcion_en || rsvpCircle.descripcion_es;
        const dt = formatCircleShort(rsvpCircle.fecha_evento);
        const registered = isRegisteredInCircle(rsvpCircle.id);
        const meetLink = rsvpCircle.media_url || "";
        const host = rsvpCircle.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
        const coverImg = rsvpCircle.imagen_url || "/img/love-circle.jpg";

        return (
          <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
            <button
              type="button"
              aria-label={t("Cerrar", "Close")}
              onClick={() => setRsvpCircle(null)}
              className="fixed inset-0 bg-[#1D1612]/60 backdrop-blur-md transition-opacity"
            />
            <div className="relative z-10 w-full max-w-[460px] overflow-hidden rounded-t-[32px] bg-white shadow-[0_28px_80px_-16px_rgba(29,22,18,0.45)] ring-1 ring-white/25 sm:rounded-[32px]">
              <div className="relative h-44 w-full overflow-hidden">
                <img src={coverImg} alt={rTitle} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#18120E]/90 via-[#18120E]/45 to-black/20" />

                <div className="absolute inset-x-5 top-4 flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide backdrop-blur-md ${
                      registered ? "bg-[#239BA2] text-white shadow-sm" : "bg-white/90 text-[#155E63] shadow-sm"
                    }`}
                  >
                    {registered ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("Lugar confirmado", "Spot confirmed")}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3 text-[#239BA2]" />
                        {t("Encuentro gratuito en vivo", "Free live gathering")}
                      </>
                    )}
                  </span>

                  <button
                    type="button"
                    onClick={() => setRsvpCircle(null)}
                    aria-label={t("Cerrar", "Close")}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="absolute inset-x-5 bottom-4">
                  <h3 className="line-clamp-2 text-2xl font-bold capitalize leading-snug tracking-tight text-white">
                    {rTitle}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-white/90">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 backdrop-blur-xs">
                      <Calendar className="h-3 w-3 text-[#7CE0E6]" />
                      {dt.shortFull} {dt.time ? `· ${dt.time}` : ""}
                    </span>
                    <span className="text-white/80">
                      {t("Con", "With")} <strong className="font-semibold text-white">{host}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                {rDesc && (
                  <p className="rounded-2xl bg-[#FAF7F2] p-3.5 text-xs leading-relaxed text-[#261C14]/80 ring-1 ring-[#261C14]/5">
                    {rDesc}
                  </p>
                )}

                {registered ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#239BA2]/20 bg-[#F3FAF9] p-4">
                      <p className="text-xs font-bold text-[#145357]">
                        {t(
                          "¡Tu lugar está confirmado y agendado en tus Recordatorios!",
                          "Your spot is confirmed and saved in your Reminders!"
                        )}
                      </p>
                      {meetLink && meetLink.startsWith("http") && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#239BA2] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#1b7f85]"
                          >
                            <Video className="h-4 w-4" />
                            {/meet\.google/i.test(meetLink)
                              ? t("Entrar a Google Meet", "Open Google Meet")
                              : /zoom\.us/i.test(meetLink)
                                ? t("Entrar a Zoom", "Open Zoom")
                                : t("Entrar a la sala en vivo", "Join live room")}
                          </a>
                          <button
                            type="button"
                            onClick={() => navigator.clipboard?.writeText(meetLink)}
                            className="rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/15"
                          >
                            {t("Copiar enlace", "Copy link")}
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await runAction(
                          "cancel_circle_rsvp",
                          { circleId: rsvpCircle.id },
                          t("Inscripción cancelada", "Registration cancelled")
                        );
                        setRsvpCircle(null);
                      }}
                      className="w-full rounded-full py-2 text-xs font-bold text-[#261C14]/45 transition hover:text-[#C94A6A]"
                    >
                      {t("No podré asistir · Cancelar inscripción", "Can't make it · Cancel registration")}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <p className="mb-2 text-xs font-bold text-[#261C14]/75">
                        {t("¿Cómo deseas participar?", "How would you like to join?")}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRsvpRol("solo")}
                          className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                            rsvpRol === "solo"
                              ? "border-[#239BA2] bg-[#EFF9F8] ring-1 ring-[#239BA2]"
                              : "border-[#261C14]/10 bg-[#FAF7F2]/70 hover:bg-[#FAF7F2]"
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                              rsvpRol === "solo"
                                ? "bg-[#239BA2] text-white"
                                : "bg-white text-[#261C14]/60 ring-1 ring-[#261C14]/10"
                            }`}
                          >
                            <Heart className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-[#261C14]">
                              {t("Asistiré yo", "Just me")}
                            </p>
                            <p className="text-[11px] text-[#261C14]/55">
                              {t("Espacio personal", "Personal space")}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRsvpRol("ambos")}
                          className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                            rsvpRol === "ambos"
                              ? "border-[#239BA2] bg-[#EFF9F8] ring-1 ring-[#239BA2]"
                              : "border-[#261C14]/10 bg-[#FAF7F2]/70 hover:bg-[#FAF7F2]"
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                              rsvpRol === "ambos"
                                ? "bg-[#239BA2] text-white"
                                : "bg-white text-[#261C14]/60 ring-1 ring-[#261C14]/10"
                            }`}
                          >
                            <HeartHandshake className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-[#261C14]">
                              {t("En familia", "Together")}
                            </p>
                            <p className="text-[11px] text-[#261C14]/55">
                              {t("Paciente y Cuidador", "Patient & Caregiver")}
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    <p className="rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#261C14]/70">
                      {rsvpRol === "ambos"
                        ? t(
                            "Enviaremos el enlace de Google Meet / Zoom a tu correo y también al de tu acompañante para que puedan reunirse o conectarse juntos.",
                            "We'll email the Google Meet / Zoom link to both you and your companion so you can join together."
                          )
                        : t(
                            "Te enviaremos el enlace de Google Meet / Zoom por correo y quedará agendado en tus Recordatorios.",
                            "We'll email your Google Meet / Zoom link and save this date to your Reminders."
                          )}
                    </p>

                    <button
                      type="button"
                      disabled={rsvpSubmitting}
                      onClick={async () => {
                        setRsvpSubmitting(true);
                        try {
                          await runAction(
                            "rsvp_healing_circle",
                            {
                              circleId: rsvpCircle.id,
                              asistente_rol: rsvpRol === "ambos" ? "ambos" : "paciente",
                            },
                            t(
                              "¡Inscripción confirmada! Revisa tu correo y tus Recordatorios 🌺",
                              "Registration confirmed! Check your email and Reminders 🌺"
                            )
                          );
                        } finally {
                          setRsvpSubmitting(false);
                        }
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#239BA2] to-[#1A7F86] py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(35,155,162,0.5)] transition hover:brightness-105 disabled:opacity-60"
                    >
                      <Calendar className="h-4 w-4" />
                      {rsvpSubmitting
                        ? t("Confirmando tu lugar…", "Confirming your spot…")
                        : t("Reservar mi lugar gratis", "Reserve my free spot")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })(), document.body)}
    </main>
  );
}
