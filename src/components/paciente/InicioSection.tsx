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
  Droplets,
  Flame,
  Heart,
  HeartHandshake,
  Leaf,
  Lock,
  Moon,
  Pill,
  Play,
  Plus,
  Send,
  Sparkles,
  Trophy,
  Users,
  Video,
  X,
} from "lucide-react";
import { getLocalMoodRecommendation } from "@/lib/pono-mood";
import { inputCls } from "@/components/panel/ui";
import { TarjetasHidratacionSueno } from "./TarjetasHidratacionSueno";
import {
  dayKeyOffset,
  MOODS,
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
  movementReminders?: any[];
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
  waterGoal?: number;
  sleep?: number | null;
  sleepGoal?: number;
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

export function InicioSection({
  briefing,
  briefingLoading,
  medReminders,
  medsDone,
  medsPct,
  movementReminders = [],
  todayHabits,
  updateDaily,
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
  upcoming,
  water,
  waterGoal = 8,
  sleep = null,
  sleepGoal = 8,
  diary = {},
  streak,
  openSheet,
  goToTab,
  fmtDate,
  t,
  isEs,
}: InicioSectionProps) {
  const [achievementModal, setAchievementModal] = useState<
    "meds" | "supps" | "movements" | "water" | "sleep" | null
  >(null);
  const [showAllMoodResources, setShowAllMoodResources] = useState(false);
  const [rsvpCircle, setRsvpCircle] = useState<any | null>(null);
  const [rsvpRol, setRsvpRol] = useState<"solo" | "ambos">("solo");
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const prevWaterRef = useRef<number>(water);
  const prevSleepRef = useRef<number>(sleep || 0);

  const dailyMotivation = useMemo(() => {
    const messages: Array<{ es: string; en: string }> = [
      {
        es: "Tu fuerza no se mide por lo que haces hoy, sino por el amor y la paciencia con la que abrazas tu proceso.",
        en: "Your strength isn't measured by what you do today, but by the love and patience with which you embrace your journey.",
      },
      {
        es: "Cada respiración profunda es un recordatorio de vida, calma y sanación recorriendo tu cuerpo.",
        en: "Every deep breath is a gentle reminder of life, calm, and healing moving through your body.",
      },
      {
        es: "Hoy mereces ternura, descanso y celebrar cada pequeño paso que das por tu bienestar.",
        en: "Today you deserve tenderness, rest, and to celebrate every small step you take for your wellbeing.",
      },
      {
        es: "No tienes que poder con todo hoy; basta con cuidar este instante y dejarte acompañar.",
        en: "You don't have to carry everything today; it is enough to care for this moment and let yourself be supported.",
      },
      {
        es: "Incluso en los días nublados, tu corazón sigue latiendo con una valentía silenciosa que inspira.",
        en: "Even on cloudy days, your heart keeps beating with a quiet courage that inspires.",
      },
      {
        es: "Escuchar a tu cuerpo y darle pausa también es sanar. Hoy está bien ir a tu propio ritmo.",
        en: "Listening to your body and giving it pause is healing too. Today it is okay to move at your own pace.",
      },
      {
        es: "Eres mucho más grande que cualquier diagnóstico: eres luz, historia, amor y presencia viva.",
        en: "You are so much greater than any diagnosis: you are light, story, love, and living presence.",
      },
      {
        es: "Cada día de cuidado suma paz a tu mente y fortaleza a tu espíritu. No caminas sola.",
        en: "Each day of self-care adds peace to your mind and strength to your spirit. You are never walking alone.",
      },
      {
        es: "Permítete soltar el miedo de ayer y recibir hoy un momento de calma, música o silencio reparador.",
        en: "Allow yourself to release yesterday's fear and receive a moment of calm, music, or restorative stillness today.",
      },
      {
        es: "Tu cuerpo está trabajando incansablemente por ti; háblale hoy con gratitud y suavidad.",
        en: "Your body is working tirelessly for you; speak to it today with gratitude and gentleness.",
      },
      {
        es: "Un paso suave a la vez también te lleva hacia adelante. Confía en la sabiduría de tu proceso.",
        en: "One gentle step at a time still moves you forward. Trust the wisdom of your healing journey.",
      },
      {
        es: "Hoy es un buen día para regalarte hidratación, calma y pensamientos que abracen tu corazón.",
        en: "Today is a good day to gift yourself hydration, calm, and thoughts that embrace your heart.",
      },
      {
        es: "La esperanza no siempre hace ruido; a veces es esa voz serena que te recuerda que aquí seguimos contigo.",
        en: "Hope isn't always loud; sometimes it is that quiet voice reminding you we are right here with you.",
      },
      {
        es: "Cada gesto de autocuidado es una semilla de bienestar que florece en tu recuperación.",
        en: "Every act of self-care is a seed of wellness blossoming in your recovery.",
      },
      {
        es: "Cuando sientas cansancio, descansa sin culpa: tu descanso también forma parte de tu sanación.",
        en: "Whenever you feel tired, rest without guilt: your rest is also part of your healing.",
      },
    ];
    const d = new Date(nowMs);
    const startOfYear = new Date(d.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((d.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24));
    const picked = messages[Math.abs(dayOfYear) % messages.length];
    return isEs ? picked.es : picked.en;
  }, [nowMs, isEs]);

  useEffect(() => {
    const clock = setInterval(() => setNowMs(Date.now()), 20_000);
    return () => clearInterval(clock);
  }, []);

  const medOnlyReminders = useMemo(
    () => medReminders.filter((m: any) => m.kind === "med"),
    [medReminders]
  );
  const suppOnlyReminders = useMemo(
    () => medReminders.filter((m: any) => m.kind === "supp"),
    [medReminders]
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

  const isGroupComplete = (list: any[]) => {
    if (!list.length) return false;
    return list.every((it) => {
      const doses: Array<{ key: string }> =
        Array.isArray(it.doses) && it.doses.length > 0
          ? it.doses
          : [{ key: it.key }];
      return doses.every((d) => Boolean(todayHabits[d.key]));
    });
  };

  const medAllComplete = useMemo(
    () => isGroupComplete(medOnlyReminders),
    [medOnlyReminders, todayHabits]
  );
  const suppAllComplete = useMemo(
    () => isGroupComplete(suppOnlyReminders),
    [suppOnlyReminders, todayHabits]
  );
  const movAllComplete = useMemo(
    () => isGroupComplete(movementReminders),
    [movementReminders, todayHabits]
  );

  useEffect(() => {
    const safeGoal = Math.max(4, waterGoal || 8);
    if (water >= safeGoal && prevWaterRef.current < safeGoal) {
      setAchievementModal("water");
      updateDaily({ habits: { logro_agua_hoy: true } });
    }
    prevWaterRef.current = water;
  }, [water, waterGoal]);

  useEffect(() => {
    const curSleep = sleep || 0;
    if (curSleep >= sleepGoal && prevSleepRef.current < sleepGoal) {
      setAchievementModal("sleep");
      updateDaily({ habits: { logro_sueno_hoy: true } });
    }
    prevSleepRef.current = curSleep;
  }, [sleep, sleepGoal]);

  const weekDays = useMemo(() => {
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7;
    const labels = isEs
      ? ["L", "M", "M", "J", "V", "S", "D"]
      : ["M", "T", "W", "T", "F", "S", "S"];
    return labels.map((lbl, idx) => {
      const d = new Date(now);
      d.setDate(now.getDate() - dayOfWeek + idx);
      return {
        label: lbl,
        num: d.getDate(),
        isToday: idx === dayOfWeek,
        isPast: idx < dayOfWeek,
      };
    });
  }, [isEs]);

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
      const doneInItem = doses.filter((d) => Boolean(todayHabits[d.key])).length;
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
                  const allDone = doses.every((d) => Boolean(todayHabits[d.key]));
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
                          const checked = Boolean(todayHabits[d.key]);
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
                                if (nextChecked) {
                                  const willCompleteAll =
                                    allDoseKeys.length > 0 &&
                                    allDoseKeys.every((k) =>
                                      k === d.key ? true : Boolean(todayHabits[k])
                                    );
                                  if (willCompleteAll) {
                                    updateDaily({
                                      habits: { [d.key]: true, [lockKey]: true },
                                    });
                                    setAchievementModal(modalKey);
                                    return;
                                  }
                                }
                                updateDaily({ habits: { [d.key]: nextChecked } });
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

  const yesterdayStr = dayKeyOffset(-1);
  const yesterdayEntry = diary[yesterdayStr] || {};
  const yesterdayWater =
    typeof yesterdayEntry?.water === "number" ? yesterdayEntry.water : null;
  const yesterdaySleep =
    typeof yesterdayEntry?.sleep === "number" ? yesterdayEntry.sleep : null;

  const guiaAgua = evaluarRitmoHidratacion(water, new Date(nowMs));
  const litrosHoy = formatearLitros(water);
  const pctAgua = Math.min(100, Math.round((water / 8) * 100));

  const sleepVal = sleep ?? 0;
  const pctSleep = Math.min(100, Math.round((sleepVal / sleepGoal) * 100));

  const nextCircle = liveCircles.length ? liveCircles[heroIdx % liveCircles.length] : null;
  const registeredInCircle = nextCircle ? isRegisteredInCircle(nextCircle.id) : false;
  const circleDt = nextCircle ? formatCircleShort(nextCircle.fecha_evento) : null;

  return (
    <main className="mt-6 space-y-6 pb-12 font-sans text-[#1E192B]">
      {/* ===================================================================== */}
      {/* 1. CABECERA SERENA CON MENSAJE MOTIVACIONAL DIARIO + BOTONES DESTACADOS */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#F3EEFC] via-[#FAF8F5] to-[#EEF2FF] p-5 shadow-xs ring-1 ring-[#4c0eb3]/12 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#4c0eb3] shadow-2xs ring-1 ring-[#4c0eb3]/10">
                <Heart className="h-3.5 w-3.5 text-[#ec3657]" />
                {t("Mensaje diario para ti", "Daily message for you")}
              </span>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF5B8] px-3 py-1 text-[11px] font-bold text-[#7A5D00]">
                  <Flame className="h-3.5 w-3.5 text-[#D97706]" />
                  {streak} {streak === 1 ? t("día de cuidado", "day streak") : t("días de cuidado", "days streak")}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 font-serif text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#1E192B] sm:text-3xl">
              {isEs ? "Un paso suave hoy, " : "One gentle step today, "}
              <span className="italic font-normal text-[#4c0eb3]">
                {isEs ? "siempre acompañada." : "always supported."}
              </span>
            </h2>
            <p className="mt-2 text-sm font-medium leading-[1.6] text-[#1E192B]/80 sm:text-base">
              {dailyMotivation}
            </p>
          </div>

          {/* 2 accesos directos destacados: Recursos y Recordatorios */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => goToTab("recursos")}
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#4c0eb3] to-[#ec3657] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(76,14,179,0.28)] transition hover:-translate-y-0.5 hover:brightness-105 active:scale-95"
            >
              <Sparkles className="h-4 w-4 text-[#ffd700]" />
              <span>{t("Recursos", "Resources")}</span>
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
      {/* 2. BLOQUE PRINCIPAL (~60%): ESTADO DE ÁNIMO Y ACOMPAÑAMIENTO PONO     */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#4c0eb3]/10 sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#ec3657]">
              {t("Prioridad de bienestar · Hoy", "Wellness priority · Today")}
            </span>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[#1E192B] sm:text-3xl">
              {t("¿Cómo te sientes hoy?", "How are you feeling today?")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#1E192B]/65 sm:text-sm">
              {t(
                "Tu estado emocional guía a PONO para recomendarte prácticas, afirmaciones y recursos acordes a tu momento.",
                "Your emotional check-in guides PONO to recommend practices, affirmations, and resources tailored to your day."
              )}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-6">
              {MOODS.map((m) => {
                const active = currentMood?.id === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => chooseMood(m.id)}
                    className={`flex flex-col items-center justify-center gap-2 rounded-[22px] ${m.bg} px-2 py-4 transition active:scale-95 ${active
                        ? "scale-[1.04] shadow-md ring-2 ring-[#ec3657]"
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

          {/* Panel PONO IA + Nota emocional */}
          <div className="lg:col-span-5">
            {(() => {
              const moodForFallback = reco?.mood || currentMood?.id || "";
              const fallbackReco =
                moodForFallback && (!reco || (!reco.loading && recoItems.length === 0))
                  ? getLocalMoodRecommendation(moodForFallback, resources, isEs ? "es" : "en")
                  : null;
              const effectiveReco = reco || fallbackReco;
              const effectiveItems =
                reco && recoItems.length > 0
                  ? recoItems
                  : (fallbackReco?.picks || [])
                    .map((p) => ({ ...p, item: resources.find((r) => Number(r.id) === Number(p.id)) }))
                    .filter((p) => p.item);

              if (!effectiveReco) {
                return (
                  <div className="flex h-full flex-col justify-between gap-3 rounded-[26px] bg-[#F3EEFC]/60 p-5 ring-1 ring-[#4c0eb3]/12">
                    <div className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#4c0eb3] text-[#ffd700]">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#4c0eb3]">
                          {t("Acompañamiento PONO", "PONO Companion")}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[#1E192B]/75">
                          {t(
                            "Toca cómo te sientes hoy para recibir una práctica recomendada o abre tu Diario de Bienestar.",
                            "Tap how you feel today to receive a tailored practice or open your Wellness Journey."
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToTab("salud")}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#4c0eb3] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                    >
                      {t("Ir a Wellness Journey", "Open Wellness Journey")}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              const isLoading = Boolean(reco?.loading);
              const topTwo = effectiveItems.slice(0, 2);
              const extraCount = Math.max(0, effectiveItems.length - 2);

              return (
                <>
                  <div className="space-y-3 rounded-[26px] bg-[#FAF8F5] p-5 ring-1 ring-[#4c0eb3]/10 animate-fade-in">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#4c0eb3] to-[#ec3657] text-white">
                        <Sparkles className="h-4 w-4" />
                      </span>
                      <p className="text-xs leading-relaxed text-[#1E192B]/85">
                        {isLoading
                          ? t("PONO está buscando lo mejor para ti…", "PONO is finding the best for you…")
                          : effectiveReco.message}
                      </p>
                    </div>

                    {topTwo.map((p: any) => {
                      const meta = TYPE_META[p.item.tipo_contenido] || TYPE_META.guia_autocuidado;
                      const Icon = meta.icon;
                      const can = canOpenItem(p.item);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => openResource(p.item, can)}
                          className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-2xs transition hover:shadow-sm"
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.grad} text-[#1E192B]/80`}
                          >
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-[#1E192B]">
                              {isEs ? p.item.titulo_es : p.item.titulo_en || p.item.titulo_es}
                            </span>
                            <span className="block truncate text-[11px] text-[#1E192B]/55">{p.reason}</span>
                          </span>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0e32f0] text-white">
                            {can ? <Play className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                      );
                    })}

                    {!isLoading && topTwo.length === 0 && (
                      <div className="rounded-2xl bg-white p-3.5 text-center ring-1 ring-[#4c0eb3]/10">
                        <p className="text-[11px] leading-relaxed text-[#1E192B]/65">
                          {t(
                            "Aún no hay recursos etiquetados para este estado emocional.",
                            "There are no resources tagged for this mood yet."
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => goToTab("recursos")}
                          className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#4c0eb3] px-3.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#0e32f0]"
                        >
                          {t("Explorar Recursos", "Explore Resources")}
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {!isLoading && extraCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllMoodResources(true)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#F3EEFC] px-3.5 py-2 text-[11px] font-bold text-[#4c0eb3] transition hover:bg-[#4c0eb3] hover:text-white"
                      >
                        <Sparkles className="h-3 w-3" />
                        {t(
                          `Ver ${extraCount} ${extraCount === 1 ? "recurso más" : "recursos más"} para este estado`,
                          `View ${extraCount} more ${extraCount === 1 ? "resource" : "resources"} for this mood`
                        )}
                      </button>
                    )}

                    {!isLoading && (
                      <form
                        className="flex gap-2 pt-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (fv("note").trim()) {
                            chooseMood(effectiveReco.mood || currentMood?.id || "tranquila", fv("note"));
                            setForm((p) => ({ ...p, note: "" }));
                          }
                        }}
                      >
                        <input
                          className={`${inputCls} !py-2 text-xs`}
                          placeholder={t("Cuéntame un poco más o guarda cómo te sientes…", "Tell me a bit more…")}
                          value={fv("note")}
                          onChange={fs("note")}
                        />
                        <button
                          type="submit"
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ec3657] text-white shadow-2xs transition hover:bg-[#4c0eb3]"
                          aria-label={t("Enviar", "Send")}
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    )}
                  </div>

                  {showAllMoodResources &&
                    typeof document !== "undefined" &&
                    createPortal(
                      <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs animate-fade-in"
                        onClick={() => setShowAllMoodResources(false)}
                      >
                        <div
                          className="w-full max-w-lg space-y-4 rounded-[28px] bg-white p-6 shadow-2xl"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFC] px-3 py-1 text-[11px] font-bold text-[#4c0eb3]">
                                <Sparkles className="h-3 w-3" />
                                {currentMood ? `${currentMood.emoji} ${isEs ? currentMood.es : currentMood.en}` : t("Sugerencias PONO", "PONO Picks")}
                              </span>
                              <h3 className="mt-2 font-serif text-xl font-semibold text-[#1E192B]">
                                {t("Más recursos recomendados para ti", "More recommended resources for you")}
                              </h3>
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowAllMoodResources(false)}
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/65 hover:bg-[#1E192B]/10"
                              aria-label={t("Cerrar", "Close")}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
                            {effectiveItems.map((p: any, idx: number) => {
                              const meta = TYPE_META[p.item.tipo_contenido] || TYPE_META.guia_autocuidado;
                              const Icon = meta.icon;
                              const can = canOpenItem(p.item);
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    setShowAllMoodResources(false);
                                    openResource(p.item, can);
                                  }}
                                  className="flex w-full items-center gap-3 rounded-2xl bg-[#FAF8F5] p-3.5 text-left ring-1 ring-[#1E192B]/8 transition hover:bg-white hover:shadow-sm"
                                >
                                  <span
                                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${meta.grad} text-[#1E192B]/80`}
                                  >
                                    <Icon className="h-5 w-5" />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2">
                                      <span className="truncate text-xs font-bold text-[#1E192B]">
                                        {isEs ? p.item.titulo_es : p.item.titulo_en || p.item.titulo_es}
                                      </span>
                                      {idx < 2 && (
                                        <span className="shrink-0 rounded-full bg-[#ffd700]/30 px-2 py-0.5 text-[9.5px] font-bold text-[#7A5D00]">
                                          {t("Top", "Top")}
                                        </span>
                                      )}
                                    </span>
                                    <span className="block truncate text-[11px] text-[#1E192B]/60">{p.reason}</span>
                                  </span>
                                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0e32f0] text-white">
                                    {can ? <Play className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center justify-between gap-3 border-t border-[#1E192B]/8 pt-3">
                            <button
                              type="button"
                              onClick={() => {
                                setShowAllMoodResources(false);
                                goToTab("recursos");
                              }}
                              className="text-xs font-bold text-[#0e32f0] hover:underline"
                            >
                              {t("Explorar toda la biblioteca →", "Explore full library →")}
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowAllMoodResources(false)}
                              className="rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white hover:bg-[#0e32f0]"
                            >
                              {t("Listo", "Done")}
                            </button>
                          </div>
                        </div>
                      </div>,
                      document.body
                    )}
                </>
              );
            })()}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. BLOQUE INFERIOR (~40%): VISTA RÁPIDA DE RECORDATORIOS Y BIENESTAR  */}
      {/*    - 3 Columnas: Medications | Supplements | Body Movements           */}
      {/*    - 2 Tarjetas: Hydration | Sleep Tracking                           */}
      {/* ===================================================================== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="font-serif text-lg font-semibold text-[#1E192B]">
            {t("Vista rápida de tus cuidados diarios", "Daily wellness quick view")}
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
            emptyText: t("Sin medicamentos programados para hoy.", "No medications scheduled today."),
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
            emptyText: t("Sin suplementos programados para hoy.", "No supplements scheduled today."),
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
            emptyText: t("Sin rutinas de movimiento para hoy.", "No body movements scheduled today."),
            items: movementReminders,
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
          water={water}
          waterGoal={waterGoal}
          sleep={sleep}
          sleepGoal={sleepGoal}
          diary={diary}
          nowMs={nowMs}
          allowEditGoal={false}
          updateDaily={updateDaily}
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
            {runAction && (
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
            )}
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
                ? t("¡Lo lograste! Medicamentos de hoy completados", "You did it! Today's medications completed")
                : achievementModal === "supps"
                  ? t("¡Excelente! Suplementos de hoy completados", "Awesome! Today's supplements completed")
                  : achievementModal === "movements"
                    ? t("¡Bravo! Movimientos de hoy completados", "Well done! Today's movements completed")
                    : achievementModal === "sleep"
                      ? t("¡Meta de descanso lograda!", "Sleep goal achieved!")
                      : t("¡Meta de hidratación lograda!", "Hydration goal achieved!")}
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-[#1E192B]/70">
              {achievementModal === "meds" || achievementModal === "supps" || achievementModal === "movements"
                ? t(
                  "Completaste todas tus rutinas programadas para hoy. Tu cumplimiento quedó guardado en tu progreso.",
                  "You completed all your scheduled items for today. Your progress is saved."
                )
                : achievementModal === "sleep"
                  ? t(
                    `Alcanzaste tu meta de ${sleepGoal} horas de descanso. Tu cuerpo agradece este cuidado.`,
                    `You reached your ${sleepGoal}-hour rest goal. Your body thanks you for this care.`
                  )
                  : t(
                    "Completaste tus 8 vasos de agua de hoy. Tu logro quedó guardado en tu progreso.",
                    "You completed your 8 glasses of water today. Your achievement is saved."
                  )}
            </p>

            <button
              type="button"
              onClick={() => setAchievementModal(null)}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] py-3.5 text-xs font-extrabold text-white shadow-md transition hover:brightness-105 active:scale-95"
            >
              <Sparkles className="h-4 w-4 text-[#ffd700]" />
              {t("¡Genial, mañana seguimos!", "Awesome, see you tomorrow!")}
            </button>
          </div>
        </div>
      )}

      {/* ===================== MODAL DE INSCRIPCIÓN A HEALING CIRCLE ===================== */}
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
              className="fixed inset-0 bg-[#1E192B]/60 backdrop-blur-md transition-opacity"
            />
            <div className="relative z-10 w-full max-w-[460px] overflow-hidden rounded-t-[32px] bg-white shadow-2xl ring-1 ring-white/25 sm:rounded-[32px]">
              <div className="relative h-44 w-full overflow-hidden">
                <img src={coverImg} alt={rTitle} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1E192B]/90 via-[#1E192B]/45 to-black/20" />
                <div className="absolute inset-x-5 top-4 flex items-center justify-between">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ${registered ? "bg-[#0e32f0] text-white" : "bg-white/90 text-[#4c0eb3]"}`}>
                    {registered ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Sparkles className="h-3 w-3 text-[#ec3657]" />}
                    {registered ? t("Lugar confirmado", "Spot confirmed") : t("Encuentro gratuito en vivo", "Free live gathering")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRsvpCircle(null)}
                    aria-label={t("Cerrar", "Close")}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md hover:bg-black/55"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="absolute inset-x-5 bottom-4">
                  <h3 className="line-clamp-2 font-serif text-2xl font-bold capitalize leading-snug text-white">
                    {rTitle}
                  </h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-white/90">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5">
                      <Calendar className="h-3 w-3 text-[#ffd700]" />
                      {dt.shortFull} {dt.time ? `· ${dt.time}` : ""}
                    </span>
                    <span>{t("Con", "With")} <strong className="text-white">{host}</strong></span>
                  </div>
                </div>
              </div>

              <div className="p-6 space-y-4">
                {rDesc && (
                  <p className="rounded-2xl bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#1E192B]/80">
                    {rDesc}
                  </p>
                )}

                {registered ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#0e32f0]/20 bg-[#EEF2FF] p-4">
                      <p className="text-xs font-bold text-[#4c0eb3]">
                        {t("¡Tu lugar está confirmado y agendado en tus Recordatorios!", "Your spot is confirmed and saved in your Reminders!")}
                      </p>
                      {meetLink && meetLink.startsWith("http") && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <a
                            href={meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0e32f0] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#4c0eb3]"
                          >
                            <Video className="h-4 w-4" />
                            {t("Entrar a la sala en vivo", "Join live room")}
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
                        await runAction("cancel_circle_rsvp", { circleId: rsvpCircle.id }, t("Inscripción cancelada", "Registration cancelled"));
                        setRsvpCircle(null);
                      }}
                      className="w-full rounded-full py-2 text-xs font-bold text-[#1E192B]/45 hover:text-[#c42342]"
                    >
                      {t("No podré asistir · Cancelar inscripción", "Can't make it · Cancel registration")}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setRsvpRol("solo")}
                        className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${rsvpRol === "solo" ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]" : "border-[#1E192B]/10 bg-[#FAF8F5]/70"}`}
                      >
                        <Heart className="h-4 w-4 text-[#ec3657]" />
                        <p className="text-xs font-extrabold text-[#1E192B]">{t("Asistiré yo", "Just me")}</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRsvpRol("ambos")}
                        className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${rsvpRol === "ambos" ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]" : "border-[#1E192B]/10 bg-[#FAF8F5]/70"}`}
                      >
                        <HeartHandshake className="h-4 w-4 text-[#4c0eb3]" />
                        <p className="text-xs font-extrabold text-[#1E192B]">{t("En familia", "Together")}</p>
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={rsvpSubmitting}
                      onClick={async () => {
                        setRsvpSubmitting(true);
                        try {
                          await runAction(
                            "rsvp_healing_circle",
                            { circleId: rsvpCircle.id, asistente_rol: rsvpRol === "ambos" ? "ambos" : "paciente" },
                            t("¡Inscripción confirmada! 🌺", "Registration confirmed! 🌺")
                          );
                        } finally {
                          setRsvpSubmitting(false);
                        }
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0e32f0] to-[#4c0eb3] py-3.5 text-sm font-bold text-white shadow-md hover:brightness-105 disabled:opacity-60"
                    >
                      <Calendar className="h-4 w-4" />
                      {rsvpSubmitting ? t("Confirmando…", "Confirming…") : t("Reservar mi lugar gratis", "Reserve my free spot")}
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
