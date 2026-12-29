"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  Award,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Heart,
  HeartHandshake,
  Leaf,
  Pill,
  Play,
  Sparkles,
  Trophy,
  Video,
  X,
} from "lucide-react";
import { TarjetasHidratacionSueno } from "@/components/paciente/TarjetasHidratacionSueno";
import { CMOODS } from "./types";
import {
  esRecursoVigenteParaUsuario,
  etiquetaEstadoTiempoEvento,
  evaluarVigenciaEvento,
} from "@/lib/eventos-vigencia";

interface InicioSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  patientFirst: string;
  stage: { id: string; emoji: string; es: string; en: string };
  fc: any;
  fp: any;
  goToTab: (tab: string) => void;
  runAction: (action: string, payload?: any, message?: string, options?: any) => Promise<any>;
  currentMood: any;
  updateDaily: (patch: { mood?: string; habits?: Record<string, boolean> }) => void;
  patientMedReminders?: any[];
  patientMovementReminders?: any[];
  patientMedsDone?: number;
  patientMedsPct?: number;
  patientTodayHabits?: Record<string, boolean>;
  patientWater?: number;
  patientWaterGoal?: number;
  patientSleep?: number | null;
  patientSleepGoal?: number;
  patientDiary?: Record<string, any>;
  updatePatientDaily?: (patch: {
    habits?: Record<string, boolean>;
    water?: number;
    waterGoal?: number;
    sleep?: number;
    sleepGoal?: number;
    date?: string;
  }) => void;
  suggested: any;
  setPlayerItem: (item: any) => void;
  setSheet: (sheet: string | null) => void;
  doneCount: number;
  habits: any[];
  progressPct: number;
  todayHabits: Record<string, boolean>;
  streak: number;
  weekDays: { key: string; letter: string; done: boolean; isToday: boolean }[];
  upcoming: any[];
  resources?: any[];
  healerSessions?: any[];
  fmtDate: (d: string) => string;
}

export function InicioSection({
  t,
  isEs,
  patientFirst,
  stage,
  fc,
  goToTab,
  runAction,
  currentMood,
  updateDaily,
  patientMedReminders = [],
  patientMovementReminders = [],
  patientTodayHabits = {},
  patientWater = 0,
  patientWaterGoal = 8,
  patientSleep = null,
  patientSleepGoal = 8,
  patientDiary = {},
  updatePatientDaily,
  suggested,
  setPlayerItem,
  setSheet,
  habits,
  todayHabits,
  streak,
  resources = [],
  healerSessions = [],
}: InicioSectionProps) {
  const [achievementModal, setAchievementModal] = useState<
    "meds" | "supps" | "movements" | "water" | "sleep" | null
  >(null);
  const [rsvpCircle, setRsvpCircle] = useState<any | null>(null);
  const [rsvpRol, setRsvpRol] = useState<"solo" | "ambos">("solo");
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevWaterRef = useRef<number>(patientWater);
  const prevSleepRef = useRef<number>(patientSleep || 0);

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 20_000);
    return () => clearInterval(clock);
  }, []);

  const medOnlyReminders = useMemo(
    () => patientMedReminders.filter((m: any) => m.kind === "med"),
    [patientMedReminders]
  );
  const suppOnlyReminders = useMemo(
    () => patientMedReminders.filter((m: any) => m.kind === "supp"),
    [patientMedReminders]
  );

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
    const safeGoal = Math.max(4, patientWaterGoal || 8);
    if (patientWater >= safeGoal && prevWaterRef.current < safeGoal) {
      setAchievementModal("water");
      updatePatientDaily?.({ habits: { logro_agua_hoy: true } });
    }
    prevWaterRef.current = patientWater;
  }, [patientWater, patientWaterGoal]);

  useEffect(() => {
    const curSleep = patientSleep || 0;
    if (curSleep >= patientSleepGoal && prevSleepRef.current < patientSleepGoal) {
      setAchievementModal("sleep");
      updatePatientDaily?.({ habits: { logro_sueno_hoy: true } });
    }
    prevSleepRef.current = curSleep;
  }, [patientSleep, patientSleepGoal]);

  const selfCareHabits = habits.filter((h: any) => !String(h.key || "").startsWith("med-"));

  const renderQuickRoutineColumn = (params: {
    title: string;
    emptyText: string;
    items: any[];
    icon: React.ReactNode;
    topBarColor: string;
    accentBg: string;
    accentText: string;
    progressBarCls: string;
    chipDoneCls: string;
    lockKey: "logro_medicinas_hoy" | "logro_suplementos_hoy" | "logro_movimientos_hoy";
    modalKey: "meds" | "supps" | "movements";
    editHref: string;
  }) => {
    const {
      title,
      emptyText,
      items,
      icon,
      topBarColor,
      accentBg,
      accentText,
      progressBarCls,
      chipDoneCls,
      lockKey,
      modalKey,
      editHref,
    } = params;

    let totalDoses = 0;
    let takenDoses = 0;
    let completedCount = 0;
    const allDoseKeys: string[] = [];
    items.forEach((it) => {
      const doses: Array<{ key: string }> =
        Array.isArray(it.doses) && it.doses.length > 0 ? it.doses : [{ key: it.key }];
      totalDoses += doses.length;
      doses.forEach((d) => allDoseKeys.push(d.key));
      const doneInItem = doses.filter((d) =>
        Boolean(patientTodayHabits[d.key] ?? (doses.length === 1 && it.mainKey ? patientTodayHabits[it.mainKey] : false))
      ).length;
      takenDoses += doneInItem;
      if (doses.length > 0 && doneInItem === doses.length) {
        completedCount++;
      }
    });
    const pct = totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0;
    const isLocked = items.length > 0 && completedCount === items.length;

    return (
      <div className="flex flex-col justify-between overflow-hidden rounded-[28px] bg-white shadow-sm ring-1 ring-[#1E192B]/6 transition hover:shadow-md">
        <div>
          <div className="h-1.5 w-full" style={{ backgroundColor: topBarColor }} />
          <div className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${accentBg} ${accentText}`}>
                  {icon}
                </span>
                <div className="min-w-0">
                  <h4 className="truncate font-serif text-base font-semibold text-[#1E192B]">{title}</h4>
                  <p className="text-[11px] font-semibold text-[#1E192B]/55">
                    {items.length > 0
                      ? isLocked
                        ? t("Completado hoy ✓", "Completed today ✓")
                        : `${completedCount}/${items.length} ${t("completados hoy", "done today")}`
                      : t("Sin programar hoy", "None today")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => goToTab(editHref)}
                className="shrink-0 rounded-full bg-[#FAF8F5] px-3 py-1 text-[10.5px] font-bold text-[#4c0eb3] ring-1 ring-[#1E192B]/8 transition hover:bg-[#F3EEFC]"
              >
                {items.length > 0 ? t("Editar", "Edit") : t("+ Agregar", "+ Add")}
              </button>
            </div>

            {items.length > 0 && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#FAF8F5]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${progressBarCls}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            )}

            <div className="mt-3.5 space-y-2.5">
              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#1E192B]/12 bg-[#FAF8F5]/60 px-3 py-5 text-center">
                  <p className="text-[11.5px] text-[#1E192B]/55">{emptyText}</p>
                </div>
              ) : (
                items.slice(0, 4).map((m: any) => {
                  const doses: Array<{ key: string; time: string }> =
                    Array.isArray(m.doses) && m.doses.length > 0
                      ? m.doses
                      : [{ key: m.key, time: m.horarios?.[0] || "08:00 AM" }];
                  const isTaken = (dKey: string) =>
                    Boolean(patientTodayHabits[dKey] ?? (doses.length === 1 && m.mainKey ? patientTodayHabits[m.mainKey] : false));
                  const allDone = doses.every((d) => isTaken(d.key));
                  return (
                    <div
                      key={m.key}
                      className={`rounded-2xl border p-3 transition ${allDone
                        ? "border-[#4c0eb3]/18 bg-[#FAF8F5]"
                        : "border-[#1E192B]/8 bg-[#FAF8F5]/55 hover:bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#1E192B]">
                          {m.label}
                        </span>
                        {m.dosis && (
                          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1E192B]/60 ring-1 ring-[#1E192B]/8">
                            {m.dosis}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {doses.map((d) => {
                          const checked = isTaken(d.key);
                          const pillDisabled = checked && isLocked;
                          return (
                            <button
                              key={d.key}
                              type="button"
                              disabled={pillDisabled}
                              title={
                                pillDisabled
                                  ? t("Rutina completada y bloqueada hoy", "Routine completed and locked today")
                                  : undefined
                              }
                              onClick={() => {
                                if (pillDisabled) return;
                                const nextChecked = !checked;
                                const patchHabits: Record<string, boolean> = { [d.key]: nextChecked };
                                if (m.mainKey) {
                                  patchHabits[m.mainKey] = doses.every((item) =>
                                    item.key === d.key ? nextChecked : isTaken(item.key)
                                  );
                                }
                                if (nextChecked) {
                                  const willCompleteAll =
                                    allDoseKeys.length > 0 &&
                                    allDoseKeys.every((k) =>
                                      k === d.key ? true : Boolean(patientTodayHabits[k])
                                    );
                                  if (willCompleteAll) {
                                    patchHabits[lockKey] = true;
                                    updatePatientDaily?.({ habits: patchHabits });
                                    setAchievementModal(modalKey);
                                    return;
                                  }
                                }
                                updatePatientDaily?.({ habits: patchHabits });
                              }}
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-bold transition ${pillDisabled ? "cursor-default opacity-95" : "active:scale-95"
                              } ${checked
                                ? chipDoneCls
                                : "bg-white text-[#1E192B]/75 ring-1 ring-[#1E192B]/12 hover:ring-[#4c0eb3]"
                              }`}
                            >
                              <Check className={`h-3 w-3 ${checked ? "opacity-100" : "opacity-35"}`} />
                              <span>{d.time}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const nextCircle = liveCircles.length ? liveCircles[heroIdx % liveCircles.length] : null;
  const registeredInCircle = nextCircle ? isRegisteredInCircle(nextCircle.id) : false;
  const circleDt = nextCircle ? formatCircleShort(nextCircle.fecha_evento) : null;

  return (
    <main className="mt-6 space-y-6 pb-12 font-sans text-[#1E192B]">
      {/* ===================================================================== */}
      {/* 1. CABECERA SERENA CON ESPACIO FAMILIAR + BOTONES DESTACADOS           */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#F3EEFC] via-[#FAF8F5] to-[#EEF2FF] p-5 shadow-xs ring-1 ring-[#4c0eb3]/12 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#4c0eb3] shadow-2xs ring-1 ring-[#4c0eb3]/10">
                <Heart className="h-3.5 w-3.5 text-[#0e32f0]" />
                {t("Espacio familiar compartido", "Shared family space")}
              </span>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5B8] px-3 py-1 text-[11px] font-bold text-[#7A5D00]">
                  <Flame className="h-3.5 w-3.5 text-[#D97706]" />
                  {streak} {streak === 1 ? t("día cuidando", "day caring") : t("días cuidando", "days caring")}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 font-serif text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#1E192B] sm:text-3xl">
              {t("Acompañando a ", "Supporting ")}
              <span className="italic font-normal text-[#0e32f0]">
                {patientFirst}
              </span>
            </h2>
            <p className="mt-1.5 text-sm font-medium leading-[1.6] text-[#1E192B]/75">
              {stage.emoji} {isEs ? stage.es : stage.en} ·{" "}
              {fc?.relacion_familiar || t("Cuidador", "Caregiver")}
            </p>
          </div>

          {/* 2 accesos directos destacados: Ficha de la paciente y Recordatorios */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goToTab("salud-paciente")}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#4c0eb3] to-[#ec3657] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(76,14,179,0.28)] transition hover:-translate-y-0.5 hover:brightness-105 active:scale-95"
            >
              <Heart className="h-4 w-4 text-[#ffd700]" />
              <span>{t(`Diario de ${patientFirst}`, `${patientFirst}'s Journal`)}</span>
              <ChevronRight className="h-4 w-4 opacity-85" />
            </button>
            <button
              type="button"
              onClick={() => goToTab("alertas")}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-[#0e32f0] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(14,50,240,0.26)] transition hover:-translate-y-0.5 hover:bg-[#4c0eb3] active:scale-95"
            >
              <Bell className="h-4 w-4 text-[#ffd700]" />
              <span>{t("Recordatorios", "Reminders")}</span>
              <ChevronRight className="h-4 w-4 opacity-85" />
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. BLOQUE PRINCIPAL (~60%): ÁNIMO DEL CUIDADOR Y PAUSA RECOMENDADA    */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#4c0eb3]/10 sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0e32f0]">
              {t("Autocuidado · Hoy", "Self-care · Today")}
            </span>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1E192B] sm:text-3xl">
              {t("Y tú, ¿cómo te sientes hoy?", "And you, how are you feeling today?")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#1E192B]/65 sm:text-sm">
              {t(
                "Cuidar también requiere pausas para ti. Marca cómo te sientes para recibir una recomendación breve.",
                "Caring also requires pauses for you. Tap how you feel to receive a brief tailored recommendation."
              )}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {CMOODS.map((m) => {
                const active = currentMood?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateDaily({ mood: m.id })}
                    className={`flex flex-col items-center justify-center gap-2 rounded-[22px] ${m.bg} px-2 py-4 transition active:scale-95 ${active
                      ? "scale-[1.04] shadow-md ring-2 ring-[#0e32f0]"
                      : "opacity-90 hover:opacity-100 hover:shadow-xs"
                    }`}
                  >
                    <span className={`text-3xl ${active ? "animate-pop" : ""}`}>{m.emoji}</span>
                    <span className="text-center text-[11px] font-bold text-[#1E192B]/85">
                      {isEs ? m.es : m.en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Panel derecho: Recomendación emocional + Mis pausas de autocuidado */}
          <div className="lg:col-span-5 space-y-3">
            {currentMood ? (
              <div className="space-y-3 rounded-[26px] bg-[#FAF8F5] p-5 ring-1 ring-[#4c0eb3]/10 animate-fade-in">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4c0eb3] to-[#0e32f0] text-white">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <p className="text-xs leading-relaxed text-[#1E192B]/85">
                    {isEs ? currentMood.msgEs : currentMood.msgEn}
                  </p>
                </div>

                {suggested && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlayerItem(suggested);
                      setSheet("player");
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white p-3 text-left shadow-2xs transition hover:shadow-sm"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#4c0eb3]">
                      {isEs ? suggested.titulo_es : suggested.titulo_en || suggested.titulo_es}
                    </span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0e32f0] text-white">
                      <Play className="h-3.5 w-3.5" />
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col justify-between gap-3 rounded-[26px] bg-[#F3EEFC]/60 p-5 ring-1 ring-[#4c0eb3]/12">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#4c0eb3] text-[#ffd700]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#4c0eb3]">
                      {t("Acompañamiento para ti", "Companion for you")}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#1E192B]/75">
                      {t(
                        "Marca cómo te sientes hoy para recibir una pausa breve pensada para recargar tu energía.",
                        "Tap how you feel today to receive a brief pause designed to recharge your energy."
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab("autocuidado")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4c0eb3] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                >
                  {t("Explorar Autocuidado", "Explore Self-care")}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {selfCareHabits.length > 0 && (
              <div className="rounded-[22px] bg-[#FAF8F5] p-4 ring-1 ring-[#1E192B]/6">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                    {t("Mis pausas de autocuidado hoy", "My self-care pauses today")}
                  </span>
                  <span className="text-[11px] font-bold text-[#0e32f0]">
                    {selfCareHabits.filter((h: any) => todayHabits[h.key]).length}/{selfCareHabits.length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selfCareHabits.map((h: any) => {
                    const done = Boolean(todayHabits[h.key]);
                    return (
                      <button
                        key={h.key}
                        type="button"
                        onClick={() => updateDaily({ habits: { [h.key]: !done } })}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${done
                          ? "bg-[#0e32f0] text-white shadow-2xs"
                          : "bg-white text-[#1E192B]/75 ring-1 ring-[#1E192B]/10 hover:ring-[#0e32f0]"
                        }`}
                      >
                        <Check className={`h-3 w-3 ${done ? "opacity-100" : "opacity-35"}`} />
                        <span>{h.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. BLOQUE INFERIOR (~40%): VISTA RÁPIDA DE CUIDADOS DE LA PACIENTE    */}
      {/*    - 3 Columnas: Medications | Supplements | Body Movements           */}
      {/*    - 2 Tarjetas: Hydration | Sleep Tracking                           */}
      {/* ===================================================================== */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h3 className="font-serif text-lg font-semibold text-[#1E192B]">
            {t(
              `Vista rápida de los cuidados diarios de ${patientFirst}`,
              `${patientFirst}'s daily wellness quick view`
            )}
          </h3>
          <button
            type="button"
            onClick={() => goToTab("alertas&sub=medicinas")}
            className="text-xs font-bold text-[#0e32f0] hover:underline"
          >
            {t("Configurar en Recordatorios →", "Configure in Reminders →")}
          </button>
        </div>

        {/* 3 Columnas: Medications, Supplements, Body Movements */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {renderQuickRoutineColumn({
            title: t("Medicamentos", "Medications"),
            emptyText: t(`Sin medicamentos programados para ${patientFirst} hoy.`, `No medications scheduled for ${patientFirst} today.`),
            items: medOnlyReminders,
            icon: <Pill className="h-4 w-4" />,
            topBarColor: "#ec3657",
            accentBg: "bg-[#FDECEF]",
            accentText: "text-[#ec3657]",
            progressBarCls: "bg-[#ec3657]",
            chipDoneCls: "bg-[#ec3657] text-white shadow-2xs",
            lockKey: "logro_medicinas_hoy",
            modalKey: "meds",
            editHref: "alertas&sub=medicinas",
          })}

          {renderQuickRoutineColumn({
            title: t("Suplementos", "Supplements"),
            emptyText: t(`Sin suplementos programados para ${patientFirst} hoy.`, `No supplements scheduled for ${patientFirst} today.`),
            items: suppOnlyReminders,
            icon: <Leaf className="h-4 w-4" />,
            topBarColor: "#0e32f0",
            accentBg: "bg-[#EEF2FF]",
            accentText: "text-[#0e32f0]",
            progressBarCls: "bg-[#0e32f0]",
            chipDoneCls: "bg-[#0e32f0] text-white shadow-2xs",
            lockKey: "logro_suplementos_hoy",
            modalKey: "supps",
            editHref: "alertas&sub=medicinas",
          })}

          {renderQuickRoutineColumn({
            title: t("Movimientos corporales", "Body Movements"),
            emptyText: t(`Sin rutinas de movimiento para ${patientFirst} hoy.`, `No body movements scheduled for ${patientFirst} today.`),
            items: patientMovementReminders,
            icon: <Activity className="h-4 w-4" />,
            topBarColor: "#4c0eb3",
            accentBg: "bg-[#F3EEFC]",
            accentText: "text-[#4c0eb3]",
            progressBarCls: "bg-[#4c0eb3]",
            chipDoneCls: "bg-[#4c0eb3] text-white shadow-2xs",
            lockKey: "logro_movimientos_hoy",
            modalKey: "movements",
            editHref: "alertas&sub=medicinas",
          })}
        </div>

        {/* 2 Tarjetas paralelas compartidas: Hidratación + Sleep Tracking */}
        <TarjetasHidratacionSueno
          water={patientWater}
          waterGoal={patientWaterGoal}
          sleep={patientSleep}
          sleepGoal={patientSleepGoal}
          diary={patientDiary}
          nowMs={nowMs}
          allowEditGoal={false}
          updateDaily={(patch) => updatePatientDaily?.(patch)}
          t={t}
          isEs={isEs}
        />
      </section>

      {/* ===================================================================== */}
      {/* 4. FRANJA COMPACTA DE COMUNIDAD EN VIVO                               */}
      {/* ===================================================================== */}
      {nextCircle && (
        <section>
          <div
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="flex flex-col items-start justify-between gap-4 rounded-[26px] bg-gradient-to-r from-[#FDECEF] via-white to-[#EEF2FF] p-4 shadow-xs ring-1 ring-[#ec3657]/15 sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={nextCircle.imagen_url || "/img/love-circle.jpg"}
                alt={isEs ? nextCircle.titulo_es : nextCircle.titulo_en || nextCircle.titulo_es}
                className="h-14 w-14 shrink-0 rounded-2xl object-cover"
              />
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0e32f0]">
                  {circleDt ? `📅 ${circleDt.shortFull}${circleDt.time ? ` · ${circleDt.time}` : ""}` : t("En vivo · Gratis", "Live · Free")}
                </span>
                <h4 className="truncate font-serif text-base font-semibold text-[#1E192B]">
                  {isEs ? nextCircle.titulo_es : nextCircle.titulo_en || nextCircle.titulo_es}
                </h4>
                {etiquetaEstadoTiempoEvento(evaluarVigenciaEvento(nextCircle, nowMs), isEs) && (
                  <span className="text-[11px] font-bold text-[#ec3657]">
                    {etiquetaEstadoTiempoEvento(evaluarVigenciaEvento(nextCircle, nowMs), isEs)}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setRsvpRol("solo");
                setRsvpCircle(nextCircle);
              }}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold text-white transition hover:brightness-105 ${registeredInCircle ? "bg-[#0e32f0]" : "bg-[#ec3657]"
              }`}
            >
              {registeredInCircle
                ? t("Ver inscripción", "View RSVP")
                : t("Inscribirme gratis", "RSVP Free")}
            </button>
          </div>
        </section>
      )}

      {/* ===================== MODAL DE LOGRO DESBLOQUEADO ===================== */}
      {achievementModal && (
        <div className="!mt-0 fixed inset-0 z-[80] flex items-center justify-center p-4 animate-fade-in">
          <div
            onClick={() => setAchievementModal(null)}
            className="absolute inset-0 bg-[#1E192B]/55 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-sm overflow-hidden rounded-[32px] bg-white p-7 text-center shadow-[0_24px_60px_rgba(30,25,43,0.28)] animate-sheet-up">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-gradient-to-br from-[#4c0eb3] via-[#0e32f0] to-[#ec3657] text-[#ffd700] shadow-lg">
              <Trophy className="h-10 w-10" />
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
              <Award className="h-3.5 w-3.5 text-[#0e32f0]" />
              {t("Logro del día guardado", "Daily achievement saved")}
            </div>

            <h3 className="mt-3 font-serif text-xl font-bold text-[#1E192B]">
              {achievementModal === "meds"
                ? t(`¡Lo lograron! Medicamentos de ${patientFirst} completados`, `You did it! ${patientFirst}'s medications completed`)
                : achievementModal === "supps"
                  ? t(`¡Excelente! Suplementos de ${patientFirst} completados`, `Awesome! ${patientFirst}'s supplements completed`)
                  : achievementModal === "movements"
                    ? t(`¡Bravo! Movimientos de ${patientFirst} completados`, `Well done! ${patientFirst}'s movements completed`)
                    : achievementModal === "sleep"
                      ? t(`¡Meta de descanso de ${patientFirst} lograda!`, `${patientFirst}'s sleep goal achieved!`)
                      : t(`¡Meta de hidratación de ${patientFirst} lograda!`, `${patientFirst}'s hydration goal achieved!`)}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[#1E192B]/70">
              {achievementModal === "meds" || achievementModal === "supps" || achievementModal === "movements"
                ? t(
                  `Completaron todas las rutinas programadas de ${patientFirst} para hoy. El progreso quedó guardado.`,
                  `You completed all scheduled items for ${patientFirst} today. The progress is saved.`
                )
                : achievementModal === "sleep"
                  ? t(
                    `${patientFirst} alcanzó la meta de ${patientSleepGoal} horas de descanso.`,
                    `${patientFirst} reached the ${patientSleepGoal}-hour sleep goal.`
                  )
                  : t(
                    `Completaron los ${patientWaterGoal} vasos de agua (${(patientWaterGoal * 0.25).toFixed(1)} L) de ${patientFirst} hoy.`,
                    `You completed ${patientFirst}'s ${patientWaterGoal} glasses (${(patientWaterGoal * 0.25).toFixed(1)} L) today.`
                  )}
            </p>

            <button
              type="button"
              onClick={() => setAchievementModal(null)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0e32f0] to-[#4c0eb3] py-3.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
            >
              <Sparkles className="h-4 w-4" />
              {t("¡Genial, mañana seguimos!", "Awesome, see you tomorrow!")}
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL DE INSCRIPCIÓN A HEALING CIRCLE ===================== */}
      {rsvpCircle && typeof document !== "undefined" && createPortal((() => {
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
                      registered ? "bg-[#0e32f0] text-white shadow-sm" : "bg-white/90 text-[#155E63] shadow-sm"
                    }`}
                  >
                    {registered ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("Lugar confirmado", "Spot confirmed")}
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3 text-[#0e32f0]" />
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
                  <p className="rounded-2xl bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#1E192B]/80 ring-1 ring-[#1E192B]/5">
                    {rDesc}
                  </p>
                )}

                {registered ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#0e32f0]/20 bg-[#F3FAF9] p-4">
                      <p className="text-xs font-bold text-[#145357]">
                        {t(
                          "¡Lugar confirmado y agendado en el calendario familiar!",
                          "Spot confirmed and saved in the family calendar!"
                        )}
                      </p>
                      {meetLink && meetLink.startsWith("http") && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0e32f0] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#4c0eb3]"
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
                            className="rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/15"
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
                      className="w-full rounded-full py-2 text-xs font-bold text-[#1E192B]/45 transition hover:text-[#c42342]"
                    >
                      {t("No podré asistir · Cancelar inscripción", "Can't make it · Cancel registration")}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <p className="mb-2 text-xs font-bold text-[#1E192B]/75">
                        {t("¿Cómo deseas participar?", "How would you like to join?")}
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => setRsvpRol("solo")}
                          className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                            rsvpRol === "solo"
                              ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]"
                              : "border-[#1E192B]/10 bg-[#FAF8F5]/70 hover:bg-[#FAF8F5]"
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                              rsvpRol === "solo"
                                ? "bg-[#0e32f0] text-white"
                                : "bg-white text-[#1E192B]/60 ring-1 ring-[#1E192B]/10"
                            }`}
                          >
                            <Heart className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-[#1E192B]">
                              {t("Asistiré yo", "Just me")}
                            </p>
                            <p className="text-[11px] text-[#1E192B]/55">
                              {t("Espacio personal", "Personal space")}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRsvpRol("ambos")}
                          className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                            rsvpRol === "ambos"
                              ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]"
                              : "border-[#1E192B]/10 bg-[#FAF8F5]/70 hover:bg-[#FAF8F5]"
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                              rsvpRol === "ambos"
                                ? "bg-[#0e32f0] text-white"
                                : "bg-white text-[#1E192B]/60 ring-1 ring-[#1E192B]/10"
                            }`}
                          >
                            <HeartHandshake className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-extrabold text-[#1E192B]">
                              {t("En familia", "Together")}
                            </p>
                            <p className="text-[11px] text-[#1E192B]/55">
                              {t("Paciente y Cuidador", "Patient & Caregiver")}
                            </p>
                          </div>
                        </button>
                      </div>
                    </div>

                    <p className="rounded-2xl bg-[#FAF8F5] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#1E192B]/70">
                      {rsvpRol === "ambos"
                        ? t(
                            "Enviaremos el enlace de Google Meet / Zoom a tu correo y también al de tu paciente para que puedan reunirse o conectarse juntos.",
                            "We'll email the Google Meet / Zoom link to both you and your patient so you can join together."
                          )
                        : t(
                            "Te enviaremos el enlace de Google Meet / Zoom por correo y quedará agendado en el calendario familiar.",
                            "We'll email your Google Meet / Zoom link and save this date to the family calendar."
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
                              asistente_rol: rsvpRol === "ambos" ? "ambos" : "cuidador",
                            },
                            t(
                              "¡Inscripción confirmada! Revisa tu correo y la agenda 🌺",
                              "Registration confirmed! Check your email and schedule 🌺"
                            )
                          );
                        } finally {
                          setRsvpSubmitting(false);
                        }
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0e32f0] to-[#4c0eb3] py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(14,50,240,0.5)] transition hover:brightness-105 disabled:opacity-60"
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
