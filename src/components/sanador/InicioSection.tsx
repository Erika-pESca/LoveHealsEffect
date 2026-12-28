"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CalendarCheck,
  CalendarClock,
  CalendarHeart,
  Check,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Mic,
  PenLine,
  Play,
  Plus,
  Sparkles,
  UserCog,
  Users,
  Video,
} from "lucide-react";
import { CORAL } from "./types";
import { STAGES } from "@/components/paciente/PacienteDashboard";
import { TYPE_META } from "@/components/paciente/types";
import { getResourcePhotoUrl } from "@/components/compartido/ReproductorRecursos";
import {
  WEEKDAYS_META,
  parseHealerAvailability,
} from "@/lib/horarios-sanador";

interface InicioSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  todayCount: number;
  programmed: any[];
  openLog: (patientId?: number, sessionId?: number) => void;
  fichas: any[];
  published: any[];
  goToTab: (tab: string) => void;
  patientOf: (fichaId: number) => any;
  setPatientId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  fmtDate: (d: string) => string;
  sessions?: any[];
  profile?: any;
  openEditProfile?: () => void;
  onPreviewResource?: (item: any) => void;
}

type AgendaFilter = "proximas" | "por_aceptar" | "hoy";

const isConfirmedSession = (s: any) =>
  /\[CONFIRMADA\]/i.test(String(s?.enlace_o_lugar || ""));

const parseSessionLocation = (s: any) => {
  const raw = String(s?.enlace_o_lugar || "")
    .replace(/^\[CIRCLE:\d+\]\s*/i, "")
    .replace(/^\[CONFIRMADA\]\s*/i, "");
  const [titlePart, linkPart] = raw.split(" | ");
  return {
    title: (titlePart || "").trim(),
    link: (linkPart || "").trim(),
  };
};

const localDateKey = (d: Date) => d.toLocaleDateString("en-CA");

export function InicioSection({
  t,
  isEs,
  programmed,
  openLog,
  fichas,
  published,
  goToTab,
  patientOf,
  setPatientId,
  openSheet,
  sessions = [],
  profile,
  openEditProfile,
  onPreviewResource,
}: InicioSectionProps) {
  const now = new Date();
  const todayKeyLocal = localDateKey(now);

  const [agendaFilter, setAgendaFilter] = useState<AgendaFilter>("proximas");
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [resourceIdx, setResourceIdx] = useState(0);
  const [scheduleViewMod, setScheduleViewMod] = useState<"online" | "presencial">("online");

  const openPatient = (fichaId: number) => {
    setPatientId(fichaId);
    openSheet("patient");
  };

  const handleEditSchedule = () => {
    if (openEditProfile) {
      openEditProfile();
    } else {
      goToTab("perfil");
    }
  };

  const fmtTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(isEs ? "es-CO" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const fmtDay = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const key = localDateKey(d);
    if (key === todayKeyLocal) return t("Hoy", "Today");
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    if (key === localDateKey(tomorrow)) return t("Mañana", "Tomorrow");
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  };

  const relativeLabel = (iso: string) => {
    const diffMin = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
    if (Number.isNaN(diffMin)) return "";
    if (diffMin <= 0 && diffMin >= -60) return t("En curso", "In progress");
    if (diffMin < 0) return "";
    if (diffMin < 60) return t(`En ${diffMin} min`, `In ${diffMin} min`);
    const h = Math.round(diffMin / 60);
    if (h < 24) return t(`En ${h} h`, `In ${h} h`);
    const d = Math.round(h / 24);
    return t(`En ${d} día${d > 1 ? "s" : ""}`, `In ${d} day${d > 1 ? "s" : ""}`);
  };

  const stats = useMemo(() => {
    const nowMs = Date.now();
    const valid = programmed.filter(
      (s) => !Number.isNaN(new Date(s.fecha_sesion).getTime())
    );
    const upcoming = valid.filter(
      (s) => new Date(s.fecha_sesion).getTime() >= nowMs - 60 * 60 * 1000
    );
    const today = valid.filter(
      (s) => localDateKey(new Date(s.fecha_sesion)) === todayKeyLocal
    );
    const pendingAccept = upcoming.filter((s) => !isConfirmedSession(s));
    const confirmedUpcoming = upcoming.filter((s) => isConfirmedSession(s));
    const pendingLogs = valid.filter(
      (s) =>
        new Date(s.fecha_sesion).getTime() < nowMs - 60 * 60 * 1000 &&
        isConfirmedSession(s)
    );
    const logs = sessions
      .filter(
        (s) =>
          s.estado_cita === "completada" &&
          (s.estado_observado_paciente || s.transcripcion_o_notas)
      )
      .sort((a, b) =>
        String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || ""))
      );

    const countByDay: Record<string, number> = {};
    valid.forEach((s) => {
      const k = localDateKey(new Date(s.fecha_sesion));
      countByDay[k] = (countByDay[k] || 0) + 1;
    });

    return {
      valid,
      upcoming,
      today,
      pendingAccept,
      confirmedUpcoming,
      pendingLogs,
      logs,
      countByDay,
    };
  }, [programmed, sessions, todayKeyLocal]);

  /* Tira semanal de 7 días (misma estética que Paciente y Cuidador) */
  const weekDays = useMemo(() => {
    const base = new Date();
    const dayOfWeek = (base.getDay() + 6) % 7;
    const labels = isEs
      ? ["L", "M", "M", "J", "V", "S", "D"]
      : ["M", "T", "W", "T", "F", "S", "S"];
    const shortNames = isEs
      ? ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
      : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    return labels.map((lbl, idx) => {
      const d = new Date(base);
      d.setDate(base.getDate() - dayOfWeek + idx);
      const dateKey = localDateKey(d);
      return {
        label: lbl,
        shortName: shortNames[idx],
        num: d.getDate(),
        dateKey,
        isToday: idx === dayOfWeek,
        sessionCount: stats.countByDay[dateKey] || 0,
      };
    });
  }, [isEs, stats.countByDay]);

  const availability = profile
    ? parseHealerAvailability(profile.disponibilidad_horaria)
    : null;
  const hasSchedule = Boolean(profile?.disponibilidad_horaria);

  const rawSpec = String(profile?.especialidad || "").trim();
  const cleanSpecialty = rawSpec.includes("·")
    ? rawSpec.split("·").slice(1).join("·").trim()
    : rawSpec;

  const modalityLabel = (() => {
    const m = String(profile?.modalidades || "ambas").toLowerCase();
    if (m === "online") return "Online";
    if (m === "presencial") return t("Presencial", "In person");
    return t("Online y Presencial", "Online & In person");
  })();

  /* Lista filtrada en el bloque central de agenda */
  const filteredSessions = useMemo(() => {
    if (selectedDayKey) {
      return stats.valid.filter(
        (s) => localDateKey(new Date(s.fecha_sesion)) === selectedDayKey
      );
    }
    if (agendaFilter === "por_aceptar") return stats.pendingAccept;
    if (agendaFilter === "hoy") return stats.today;
    return stats.upcoming;
  }, [selectedDayKey, agendaFilter, stats]);

  const featuredSession = filteredSessions[0] || null;
  const remainingSessions = filteredSessions.slice(1, 4);

  /* Resumen inteligente del encabezado */
  const headerSummary = (() => {
    if (stats.pendingAccept.length > 0 && stats.today.length > 0) {
      return t(
        `Hoy tienes ${stats.today.length} sesión${stats.today.length > 1 ? "es" : ""} en agenda y ${stats.pendingAccept.length} reserva${stats.pendingAccept.length > 1 ? "s" : ""} esperando tu confirmación.`,
        `You have ${stats.today.length} session${stats.today.length > 1 ? "s" : ""} today and ${stats.pendingAccept.length} booking${stats.pendingAccept.length > 1 ? "s" : ""} awaiting confirmation.`
      );
    }
    if (stats.pendingAccept.length > 0) {
      return t(
        `Tienes ${stats.pendingAccept.length} reserva${stats.pendingAccept.length > 1 ? "s" : ""} pendiente${stats.pendingAccept.length > 1 ? "s" : ""} por aceptar y enviar enlace o dirección.`,
        `You have ${stats.pendingAccept.length} booking${stats.pendingAccept.length > 1 ? "s" : ""} waiting for approval and meeting link.`
      );
    }
    if (stats.today.length > 0) {
      return t(
        `Tienes ${stats.today.length} sesión${stats.today.length > 1 ? "es" : ""} programada${stats.today.length > 1 ? "s" : ""} para hoy. Revisa los expedientes antes de comenzar.`,
        `You have ${stats.today.length} session${stats.today.length > 1 ? "s" : ""} scheduled today. Review charts before starting.`
      );
    }
    return t(
      "Tu agenda, reservas pendientes, bitácoras clínicas y disponibilidad en un solo espacio.",
      "Your schedule, pending bookings, clinical logs and availability in one place."
    );
  })();

  /* Avisos inteligentes en cabecera (solo cuando hay algo accionable) */
  const smartAlerts: Array<{
    id: string;
    badgeBg: string;
    icon: React.ReactNode;
    text: string;
    cta: string;
    onClick: () => void;
  }> = [];

  if (stats.pendingAccept.length > 0) {
    smartAlerts.push({
      id: "accept",
      badgeBg: "bg-[#FDECEF] text-[#c42342]",
      icon: <CalendarClock className="h-4 w-4" />,
      text: t(
        `${stats.pendingAccept.length} paciente${stats.pendingAccept.length > 1 ? "s esperan" : " espera"} que aceptes su reserva y envíes el enlace o dirección.`,
        `${stats.pendingAccept.length} patient${stats.pendingAccept.length > 1 ? "s are" : " is"} waiting for you to accept and send the link or address.`
      ),
      cta: t("Revisar y aceptar →", "Review & accept →"),
      onClick: () => goToTab("alertas"),
    });
  }

  if (stats.pendingLogs.length > 0) {
    const firstPending = stats.pendingLogs[0];
    smartAlerts.push({
      id: "logs",
      badgeBg: "bg-[#FFF5B8] text-[#7A5D00]",
      icon: <PenLine className="h-4 w-4" />,
      text: t(
        `Tienes ${stats.pendingLogs.length} sesión${stats.pendingLogs.length > 1 ? "es realizadas" : " realizada"} sin bitácora registrada.`,
        `You have ${stats.pendingLogs.length} completed session${stats.pendingLogs.length > 1 ? "s" : ""} without a recorded log.`
      ),
      cta: t("Redactar bitácora →", "Write log →"),
      onClick: () => openLog(firstPending?.ficha_paciente_id, firstPending?.id),
    });
  } else if (!hasSchedule) {
    smartAlerts.push({
      id: "schedule",
      badgeBg: "bg-[#EEF2FF] text-[#4c0eb3]",
      icon: <Clock className="h-4 w-4" />,
      text: t(
        "Configura tus días y horarios de atención para que las pacientes puedan reservar contigo.",
        "Set your available days and hours so patients can book sessions with you."
      ),
      cta: t("Configurar mi horario →", "Set my schedule →"),
      onClick: handleEditSchedule,
    });
  }

  const currentResource = published.length
    ? published[resourceIdx % published.length]
    : null;

  return (
    <main className="mt-6 space-y-6 pb-16 font-sans text-[#1E192B]">
      {/* ===================================================================== */}
      {/* 1. CABECERA SERENA AURA PASTEL + TIRA SEMANAL DE 7 DÍAS               */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#FFF1E6] via-[#FFF8FA] to-[#F1ECFF] p-6 shadow-xs ring-1 ring-[#1E192B]/5">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#c42342] shadow-2xs">
                <Sparkles className="h-3.5 w-3.5 text-[#ec3657]" />
                {t("Espacio del sanador · Tu día", "Healer space · Your day")}
              </span>
              {cleanSpecialty && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-bold text-[#4c0eb3]">
                  {cleanSpecialty}
                </span>
              )}
              {stats.pendingAccept.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FDECEF] px-3 py-1 text-[11px] font-bold text-[#4c0eb3]">
                  {stats.pendingAccept.length}{" "}
                  {t("por confirmar", "to confirm")}
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-2xl font-bold leading-snug tracking-[-0.02em] text-[#1E192B] sm:text-3xl">
              {t("Tu presencia acompaña, ", "Your presence supports, ")}
              <span className="font-serif font-normal italic text-[#ec3657]">
                {t("cada proceso importa.", "every journey matters.")}
              </span>
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#1E192B]/70">
              {headerSummary}
            </p>
          </div>

          {/* Tira semanal interactiva de 7 días */}
          <div className="flex items-center justify-between gap-2 rounded-[24px] bg-white/90 px-4 py-3 shadow-2xs sm:gap-3.5">
            {weekDays.map((d) => {
              const isSelected = selectedDayKey === d.dateKey;
              return (
                <button
                  key={d.dateKey}
                  type="button"
                  onClick={() =>
                    setSelectedDayKey((prev) =>
                      prev === d.dateKey ? null : d.dateKey
                    )
                  }
                  title={`${d.shortName} ${d.num}${d.sessionCount
                    ? ` · ${d.sessionCount} ${t("sesiones", "sessions")}`
                    : ""
                    }`}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="text-[10px] font-bold text-[#1E192B]/45">
                    {d.label}
                  </span>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition ${isSelected
                      ? "bg-[#4c0eb3] text-white shadow-sm"
                      : d.isToday
                        ? "bg-gradient-to-br from-[#ec3657] to-[#ec3657] text-white shadow-[0_4px_12px_rgba(236, 54, 87,0.35)]"
                        : d.sessionCount > 0
                          ? "border-2 border-[#0e32f0]/55 bg-[#EEF2FF] text-[#4c0eb3]"
                          : "border-2 border-[#1E192B]/10 bg-[#FAF8F5] text-[#1E192B]/55 hover:border-[#1E192B]/25"
                      }`}
                  >
                    {d.num}
                  </span>
                  <span
                    className={`h-1 w-1 rounded-full ${d.sessionCount > 0 ? "bg-[#0e32f0]" : "bg-transparent"
                      }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Avisos inteligentes del día */}
        {smartAlerts.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {smartAlerts.map((al) => (
              <div
                key={al.id}
                className="flex items-start gap-3 rounded-2xl bg-white/90 p-3.5 shadow-2xs"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${al.badgeBg}`}
                >
                  {al.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-[#1E192B]/80">
                    {al.text}
                  </p>
                  <button
                    type="button"
                    onClick={al.onClick}
                    className="mt-1 text-xs font-bold text-[#c42342] hover:underline"
                  >
                    {al.cta}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 2. CORAZÓN DEL DÍA (7 COLS AGENDA + HORARIO  |  5 COLS PULSO + NOTAS) */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Sesiones/Reservas + Sub-panel de Disponibilidad */}
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-6 rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5">
            {/* Bloque A: Agenda y Próxima Sesión */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FDECEF] text-[#c42342]">
                    <CalendarCheck className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-[#1E192B]">
                      {t("Tus sesiones y reservas", "Your sessions & bookings")}
                    </h3>
                    <p className="text-xs text-[#1E192B]/55">
                      {stats.today.length} {t("hoy", "today")} ·{" "}
                      {stats.pendingAccept.length}{" "}
                      {t("por aceptar", "to accept")} ·{" "}
                      {stats.confirmedUpcoming.length}{" "}
                      {t("confirmadas", "confirmed")}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => goToTab("alertas")}
                  className="rounded-full bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-[#0e32f0] transition hover:bg-[#EEF2FF]"
                >
                  {t("Abrir calendario", "Open calendar")}
                </button>
              </div>

              {/* Pestañas rápidas de agenda */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {
                      id: "proximas" as AgendaFilter,
                      label: t("Próximas", "Upcoming"),
                      count: stats.upcoming.length,
                    },
                    {
                      id: "por_aceptar" as AgendaFilter,
                      label: t("Por aceptar", "To accept"),
                      count: stats.pendingAccept.length,
                    },
                    {
                      id: "hoy" as AgendaFilter,
                      label: t("Hoy", "Today"),
                      count: stats.today.length,
                    },
                  ] as const
                ).map((tab) => {
                  const active = !selectedDayKey && agendaFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setSelectedDayKey(null);
                        setAgendaFilter(tab.id);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${active
                        ? "bg-[#4c0eb3] text-white"
                        : "bg-[#FAF8F5] text-[#1E192B]/65 hover:bg-[#F2ECE3] hover:text-[#1E192B]"
                        }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] ${active
                          ? "bg-white/20 text-white"
                          : "bg-white text-[#1E192B]/60"
                          }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}

                {selectedDayKey && (
                  <button
                    type="button"
                    onClick={() => setSelectedDayKey(null)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0e32f0] px-3.5 py-1.5 text-xs font-bold text-white"
                  >
                    <span>
                      {t("Día:", "Day:")} {fmtDay(`${selectedDayKey}T12:00:00`)}
                    </span>
                    <span className="opacity-80">✕</span>
                  </button>
                )}
              </div>

              {/* Contenido de sesiones */}
              <div className="mt-4 space-y-2.5">
                {!featuredSession ? (
                  <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl bg-[#FAF8F5] p-6 text-center">
                    <p className="text-xs font-semibold text-[#1E192B]/65">
                      {agendaFilter === "por_aceptar"
                        ? t(
                          "No tienes reservas pendientes por aceptar en este momento.",
                          "You have no bookings waiting to be accepted right now."
                        )
                        : agendaFilter === "hoy"
                          ? t(
                            "Hoy tienes el día libre de sesiones programadas.",
                            "You have no sessions scheduled for today."
                          )
                          : t(
                            "Aún no hay sesiones próximas en este filtro.",
                            "No upcoming sessions in this view yet."
                          )}
                    </p>
                    <button
                      type="button"
                      onClick={() => goToTab("alertas")}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#4c0eb3] shadow-2xs ring-1 ring-[#1E192B]/8 hover:bg-[#EEF2FF]"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      {t("Ver historial de reservas", "View booking history")}
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Tarjeta destacada para la sesión principal */}
                    {(() => {
                      const p = patientOf(featuredSession.ficha_paciente_id);
                      const avatar =
                        p?.avatarUrl ||
                        p?.bienestar_diario?._profile_avatar ||
                        "";
                      const st = p
                        ? STAGES.find((x) => x.id === p.etapa_actual) ||
                        STAGES[0]
                        : null;
                      const confirmed = isConfirmedSession(featuredSession);
                      const loc = parseSessionLocation(featuredSession);
                      const isOnline =
                        featuredSession.modalidad !== "presencial";
                      const rel = relativeLabel(featuredSession.fecha_sesion);

                      return (
                        <div className="rounded-[24px] bg-gradient-to-br from-[#FFF5F7] via-[#FAF8F5] to-[#EEF2FF]/75 p-4 ring-1 ring-[#ec3657]/20 sm:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3.5">
                              {avatar ? (
                                <img
                                  src={avatar}
                                  alt={p?.nombre_paciente || ""}
                                  className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2 ring-white shadow-2xs"
                                />
                              ) : (
                                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-xl font-bold text-white shadow-2xs">
                                  {(p?.nombre_paciente || "P")
                                    .charAt(0)
                                    .toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${confirmed
                                      ? "bg-[#0e32f0] text-white"
                                      : "bg-[#ec3657] text-white"
                                      }`}
                                  >
                                    {confirmed
                                      ? t("Confirmada", "Confirmed")
                                      : t("Por aceptar", "Needs approval")}
                                  </span>
                                  {st && (
                                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#4c0eb3] shadow-2xs">
                                      {isEs ? st.es : st.en}
                                    </span>
                                  )}
                                  {rel && (
                                    <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#c42342]">
                                      {rel}
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-1 truncate text-base font-extrabold text-[#1E192B] sm:text-lg">
                                  {p?.nombre_paciente ||
                                    t("Paciente", "Patient")}
                                </h4>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold text-[#1E192B]/65">
                                  <span className="inline-flex items-center gap-1 capitalize">
                                    <Clock className="h-3.5 w-3.5 text-[#c42342]" />
                                    {fmtDay(featuredSession.fecha_sesion)} ·{" "}
                                    {fmtTime(featuredSession.fecha_sesion)}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    {isOnline ? (
                                      <Video className="h-3.5 w-3.5 text-[#0e32f0]" />
                                    ) : (
                                      <MapPin className="h-3.5 w-3.5 text-[#0e32f0]" />
                                    )}
                                    {isOnline
                                      ? "Online"
                                      : t("Presencial", "In person")}
                                  </span>
                                </p>
                              </div>
                            </div>
                          </div>

                          {featuredSession.notas_previas_paciente && (
                            <p className="mt-3 rounded-xl bg-white/85 px-3 py-2 text-xs text-[#1E192B]/75 ring-1 ring-[#1E192B]/5">
                              <strong className="font-bold text-[#c42342]">
                                {t("Motivo:", "Reason:")}
                              </strong>{" "}
                              {featuredSession.notas_previas_paciente}
                            </p>
                          )}

                          <div className="mt-4 flex flex-wrap items-center gap-2">
                            {!confirmed ? (
                              <button
                                type="button"
                                onClick={() => goToTab("alertas")}
                                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ec3657] to-[#ec3657] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:brightness-105"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {t(
                                  "Aceptar y enviar enlace",
                                  "Accept & send link"
                                )}
                              </button>
                            ) : loc.link && loc.link.startsWith("http") ? (
                              <a
                                href={loc.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#0e32f0] px-4 py-2 text-xs font-bold text-white shadow-2xs hover:brightness-105"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                                {t("Entrar a la reunión", "Join meeting")}
                              </a>
                            ) : null}

                            <button
                              type="button"
                              onClick={() =>
                                openPatient(featuredSession.ficha_paciente_id)
                              }
                              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1E192B] shadow-2xs ring-1 ring-[#1E192B]/10 hover:bg-[#FAF8F5]"
                            >
                              <FileText className="h-3.5 w-3.5 text-[#4c0eb3]" />
                              {t("Ver expediente (15d)", "View chart (15d)")}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                openLog(
                                  featuredSession.ficha_paciente_id,
                                  featuredSession.id
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3.5 py-2 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/25 hover:bg-[#FDECEF]"
                            >
                              <PenLine className="h-3.5 w-3.5" />
                              {t("Bitácora", "Log")}
                            </button>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Siguientes sesiones en lista compacta */}
                    {remainingSessions.map((s) => {
                      const p = patientOf(s.ficha_paciente_id);
                      const confirmed = isConfirmedSession(s);
                      const isOnline = s.modalidad !== "presencial";
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            confirmed
                              ? openPatient(s.ficha_paciente_id)
                              : goToTab("alertas")
                          }
                          className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] px-4 py-3 text-left ring-1 ring-[#1E192B]/5 transition hover:bg-[#F3EDE3]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#4c0eb3] shadow-2xs">
                              {isOnline ? (
                                <Video className="h-4 w-4" />
                              ) : (
                                <MapPin className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#1E192B]">
                                {p?.nombre_paciente ||
                                  t("Paciente", "Patient")}
                              </p>
                              <p className="truncate text-[11px] capitalize text-[#1E192B]/55">
                                {fmtDay(s.fecha_sesion)} ·{" "}
                                {fmtTime(s.fecha_sesion)} ·{" "}
                                {isOnline
                                  ? "Online"
                                  : t("Presencial", "In person")}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${confirmed
                              ? "bg-[#EEF2FF] text-[#4c0eb3]"
                              : "bg-[#FDECEF] text-[#c42342]"
                              }`}
                          >
                            {confirmed
                              ? t("Confirmada", "Confirmed")
                              : t("Aceptar →", "Accept →")}
                          </span>
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            </div>

            {/* Bloque B: Sub-panel de Horario y Disponibilidad (con vista Online / Presencial) */}
            {(() => {
              const profMod = String(profile?.modalidades || "ambas").toLowerCase();
              const hasSeparateDual =
                Boolean(availability) &&
                profMod === "ambas" &&
                !availability?.usarMismoHorario;
              const effectiveViewMod: "online" | "presencial" =
                profMod === "presencial"
                  ? "presencial"
                  : profMod === "online"
                    ? "online"
                    : scheduleViewMod;
              const shownSched = availability
                ? effectiveViewMod === "presencial" && !availability.usarMismoHorario
                  ? availability.presencial
                  : availability.online
                : null;

              return (
                <div className="rounded-[24px] bg-gradient-to-br from-[#EAF6FF] via-[#EAF7F5] to-[#E2F4EF] p-4 ring-1 ring-[#0e32f0]/20 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#4c0eb3] shadow-2xs">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div>
                        <h4 className="text-sm font-bold text-[#134E52]">
                          {t(
                            "Tu horario visible para pacientes",
                            "Your schedule visible to patients"
                          )}
                        </h4>
                        <p className="text-xs font-medium text-[#134E52]/80">
                          {shownSched && hasSchedule ? (
                            <>
                              <strong>{shownSched.dias.length}/7</strong>{" "}
                              {t("días activos", "active days")} ·{" "}
                              <strong className="text-[#4c0eb3]">
                                {shownSched.franjas.length}{" "}
                                {t("horarios", "time slots")}
                              </strong>{" "}
                              · {modalityLabel}
                            </>
                          ) : (
                            t(
                              "Aún no has personalizado tus días y horas de atención",
                              "You haven't customized your working days and hours yet"
                            )
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {hasSeparateDual && (
                        <div className="inline-flex rounded-full bg-white/90 p-0.5 text-[11px] font-bold shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setScheduleViewMod("online")}
                            className={`rounded-full px-2.5 py-1 transition ${
                              effectiveViewMod === "online"
                                ? "bg-[#4c0eb3] text-white"
                                : "text-[#134E52]/65"
                            }`}
                          >
                            Online
                          </button>
                          <button
                            type="button"
                            onClick={() => setScheduleViewMod("presencial")}
                            className={`rounded-full px-2.5 py-1 transition ${
                              effectiveViewMod === "presencial"
                                ? "bg-[#c42342] text-white"
                                : "text-[#134E52]/65"
                            }`}
                          >
                            {t("Presencial", "In person")}
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={handleEditSchedule}
                        className="rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#4c0eb3] shadow-2xs transition hover:bg-[#4c0eb3] hover:text-white"
                      >
                        {hasSchedule
                          ? t("Editar horario", "Edit hours")
                          : t("Configurar", "Set hours")}
                      </button>
                    </div>
                  </div>

                  {shownSched && (
                    <>
                      {/* Tira de los 7 días de atención */}
                      <div className="mt-3.5 flex justify-between gap-1.5 sm:gap-2">
                        {WEEKDAYS_META.map((w) => {
                          const active = shownSched.dias.includes(w.id);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={handleEditSchedule}
                              className={`flex h-11 flex-1 flex-col items-center justify-center rounded-2xl text-xs font-bold transition ${
                                active
                                  ? effectiveViewMod === "presencial" && hasSeparateDual
                                    ? "bg-gradient-to-t from-[#4c0eb3] to-[#ec3657] text-white shadow-2xs"
                                    : "bg-gradient-to-t from-[#4c0eb3] to-[#0e32f0] text-white shadow-2xs"
                                  : "bg-white/75 text-[#134E52]/45 hover:bg-white"
                              }`}
                            >
                              <span>{isEs ? w.shortEs : w.shortEn}</span>
                              <span className="mt-0.5 text-[9px] font-semibold opacity-80">
                                {active ? "✓" : "—"}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Franjas configuradas */}
                      {shownSched.franjas.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#4c0eb3]/12 pt-2.5">
                          <span className="text-[11px] font-semibold text-[#134E52]/75">
                            {t("Franjas:", "Slots:")}{" "}
                            <strong className="text-[#134E52]">
                              {shownSched.franjas[0]} –{" "}
                              {shownSched.franjas[shownSched.franjas.length - 1]}
                            </strong>
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {shownSched.franjas.slice(0, 5).map((slot) => (
                              <span
                                key={slot}
                                className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#4c0eb3]"
                              >
                                {slot}
                              </span>
                            ))}
                            {shownSched.franjas.length > 5 && (
                              <span className="px-1 text-[10px] font-bold text-[#134E52]/60">
                                +{shownSched.franjas.length - 5}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        {/* DERECHA (5 cols): Tarjeta Coral Registrar Bitácora + Tarjetas clásicas */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          {/* Tarjeta superior como estaba originalmente */}
          <div
            className={`relative overflow-hidden rounded-[32px] bg-gradient-to-br ${CORAL} p-6 text-white shadow-[0_14px_34px_rgba(236, 54, 87,0.26)]`}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/15 blur-2xl"
            />
            <span className="inline-block rounded-full bg-white/25 px-3 py-1 text-[11px] font-bold">
              {t("Tu agenda", "Your agenda")}
            </span>
            <h3 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.025em]">
              {stats.today.length > 0
                ? t(
                  `${stats.today.length} sesión${stats.today.length > 1 ? "es" : ""} hoy`,
                  `${stats.today.length} session${stats.today.length > 1 ? "s" : ""} today`
                )
                : t("Hoy sin sesiones", "No sessions today")}
            </h3>
            <p className="mt-1 text-xs font-semibold text-white/85">
              {programmed.length}{" "}
              {t("programadas en total", "scheduled in total")}
              {stats.logs.length > 0
                ? ` · ${stats.logs.length} ${t("bitácoras", "logs")}`
                : ""}
            </p>
            <button
              type="button"
              onClick={() => {
                const first = stats.pendingLogs[0];
                if (first) openLog(first.ficha_paciente_id, first.id);
                else openLog();
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#ec3657] shadow-lg transition hover:brightness-98"
            >
              <Mic className="h-4 w-4" />
              {t("Registrar bitácora", "Record session log")}
            </button>
          </div>

          {/* 3 tarjetas pastel clásicas */}
          <div className="grid grid-cols-3 gap-3">
            {[
              {
                v: fichas.length,
                l: t("Pacientes", "Patients"),
                bg: "bg-[#FAD4DC]",
                go: () => goToTab("pacientes"),
              },
              {
                v: programmed.length,
                l: t("Programadas", "Scheduled"),
                bg: "bg-[#F3EEFC]",
                go: () => goToTab("alertas"),
              },
              {
                v: published.length,
                l: t("Recursos", "Resources"),
                bg: "bg-[#FFF5B8]",
                go: () => goToTab("contenidos"),
              },
            ].map((s) => (
              <button
                key={s.l}
                type="button"
                onClick={s.go}
                className={`rounded-3xl ${s.bg} py-4 text-center transition hover:brightness-98`}
              >
                <div className="text-3xl font-semibold tracking-[-0.025em] text-[#1E192B]">
                  {s.v}
                </div>
                <div className="text-[11px] font-bold text-[#1E192B]/60">
                  {s.l}
                </div>
              </button>
            ))}
          </div>

          {/* Tarjetas de Acceso rápido clásicas */}
          <div>
            <h4 className="mb-2.5 px-1 text-sm font-bold text-[#1E192B]">
              {t("Acceso rápido", "Quick access")}
            </h4>
            <div className="grid grid-cols-4 gap-2.5">
              {[
                {
                  label: t("Pacientes", "Patients"),
                  icon: Users,
                  bg: "bg-[#FAD4DC]",
                  fg: "text-[#c42342]",
                  go: () => goToTab("pacientes"),
                },
                {
                  label: t("Publicar", "Publish"),
                  icon: Plus,
                  bg: "bg-[#E4E0FA]",
                  fg: "text-[#7A4FD1]",
                  go: () =>
                    openSheet("publish", {
                      tipo: "video_bam",
                      publico: "ambos",
                      duracion: "15 min",
                    }),
                },
                {
                  label: t("Reservas", "Bookings"),
                  icon: CalendarHeart,
                  bg: "bg-[#F3EEFC]",
                  fg: "text-[#0e32f0]",
                  go: () => goToTab("alertas"),
                },
                {
                  label: t("Mi ficha", "Profile"),
                  icon: UserCog,
                  bg: "bg-[#FFF5B8]",
                  fg: "text-[#B98A00]",
                  go: () => goToTab("perfil"),
                },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={q.go}
                  className="flex flex-col items-center gap-2 rounded-3xl bg-white py-4 shadow-xs ring-1 ring-[#1E192B]/5 transition hover:bg-[#FAF8F5]"
                >
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl ${q.bg} ${q.fg}`}
                  >
                    <q.icon className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-bold text-[#1E192B]/75">
                    {q.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. BIBLIOTECA DEL SANADOR + PACIENTES EN SEGUIMIENTO (7 + 5 COLS)     */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Showcase de Recursos Publicados (análogo a Healing Circle Hero) */}
        <div className="lg:col-span-7">
          {(() => {
            const meta = currentResource
              ? TYPE_META[currentResource.tipo_contenido] ||
              TYPE_META.guia_autocuidado
              : null;
            const rTitle = currentResource
              ? isEs
                ? currentResource.titulo_es
                : currentResource.titulo_en || currentResource.titulo_es
              : t(
                "Comparte tus meditaciones, videos y guías",
                "Share your meditations, videos & guides"
              );
            const rDesc = currentResource
              ? (isEs
                ? currentResource.descripcion_es
                : currentResource.descripcion_en ||
                currentResource.descripcion_es) ||
              t(
                "Recurso disponible en la biblioteca de pacientes y cuidadores.",
                "Resource available in the patient and caregiver library."
              )
              : t(
                "Publica prácticas de respiración, movimiento BAM, lecturas o círculos para acompañar a las pacientes entre sesiones.",
                "Publish breathwork, BAM movement, readings or circles to support patients between sessions."
              );
            const coverImg = currentResource
              ? getResourcePhotoUrl(currentResource)
              : "/img/meditation-calm.jpg";

            return (
              <div className="flex h-full flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br from-[#F9E3EC] via-[#FDEFF4] to-[#E6F4F2] p-5 shadow-xs ring-1 ring-[#1E192B]/5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
                <div className="relative h-48 w-full shrink-0 overflow-hidden rounded-[22px] sm:h-52 sm:w-56">
                  <img
                    src={coverImg}
                    alt={rTitle}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[#0e32f0] px-2.5 py-1 text-[10px] font-bold text-white shadow-xs">
                    <Sparkles className="h-3 w-3" />
                    {currentResource
                      ? t("Publicado", "Published")
                      : t("Tu biblioteca", "Your library")}
                  </span>
                  {currentResource && onPreviewResource && (
                    <button
                      type="button"
                      onClick={() => onPreviewResource(currentResource)}
                      aria-label={t("Vista previa", "Preview")}
                      className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#1E192B] shadow-md transition hover:scale-105"
                    >
                      <Play className="h-4 w-4 fill-current" />
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-1 flex-col justify-between sm:mt-0">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#0e32f0]">
                        {currentResource && meta
                          ? `${isEs ? meta.es : meta.en}${currentResource.duracion_minutos
                            ? ` · ${currentResource.duracion_minutos} min`
                            : ""
                          }`
                          : t(
                            "Biblioteca Love Heals",
                            "Love Heals Library"
                          )}
                      </span>
                      {published.length > 1 && (
                        <span className="flex items-center gap-1 rounded-full bg-white/80 px-2 py-1">
                          {published.slice(0, 6).map((item: any, idx: number) => (
                            <button
                              key={item.id || idx}
                              type="button"
                              aria-label={`${idx + 1}`}
                              onClick={() => setResourceIdx(idx)}
                              className={`h-1.5 rounded-full transition-all ${idx === resourceIdx % published.length
                                ? "w-4 bg-[#0e32f0]"
                                : "w-1.5 bg-[#0e32f0]/30 hover:bg-[#0e32f0]/60"
                                }`}
                            />
                          ))}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 font-serif text-2xl font-bold leading-snug text-[#1E192B]">
                      {rTitle}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#1E192B]/70 sm:text-sm">
                      {rDesc}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        openSheet("publish", {
                          tipo: "video_bam",
                          publico: "ambos",
                          duracion: "15 min",
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ec3657] to-[#ec3657] px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_14px_rgba(236, 54, 87,0.3)] transition hover:brightness-105"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t("Publicar recurso", "Publish resource")}
                    </button>
                    <button
                      type="button"
                      onClick={() => goToTab("contenidos")}
                      className="rounded-full bg-white px-4 py-2.5 text-xs font-bold text-[#1E192B] shadow-2xs transition hover:bg-[#FAF8F5]"
                    >
                      {t("Mis recursos", "My resources")} ({published.length}) →
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* DERECHA (5 cols): Pacientes en seguimiento y accesos (análogo a Tu agenda y mi camino) */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between space-y-3 rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1E192B]">
                {t("Pacientes en seguimiento", "Patients in your care")}
              </h3>
              <button
                type="button"
                onClick={() => goToTab("pacientes")}
                className="rounded-full bg-[#EFEAFF] px-2.5 py-0.5 text-[10px] font-bold text-[#5648B8] transition hover:brightness-95"
              >
                {t("Ver todas", "See all")} ({fichas.length}) →
              </button>
            </div>

            <div className="space-y-2">
              {fichas.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F5] p-5 text-center text-xs text-[#1E192B]/60">
                  {t(
                    "Cuando las pacientes se registren o agenden contigo aparecerán aquí.",
                    "When patients register or book with you they will appear here."
                  )}
                </div>
              ) : (
                fichas.slice(0, 3).map((f, idx) => {
                  const st =
                    STAGES.find((x) => x.id === f.etapa_actual) || STAGES[0];
                  const avatar =
                    f.avatarUrl || f.bienestar_diario?._profile_avatar || "";
                  const rowTints = [
                    "bg-[#DBE4FF]/65",
                    "bg-[#FDECEF]/75",
                    "bg-[#FAF8F5]",
                  ];
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => openPatient(f.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl ${rowTints[idx % rowTints.length]
                        } p-3 text-left transition hover:brightness-97`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={f.nombre_paciente}
                            className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-white"
                          />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-xs font-bold text-[#c42342]">
                            {(f.nombre_paciente || "P")
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                            {isEs ? st.es : st.en}
                            {f.caregiverName
                              ? ` · ${t("Cuidador:", "Caregiver:")} ${f.caregiverName}`
                              : ""}
                          </span>
                          <p className="truncate text-xs font-bold text-[#1E192B]">
                            {f.nombre_paciente}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#1E192B]/45" />
                    </button>
                  );
                })
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleEditSchedule}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FDECEF] py-2.5 text-xs font-bold text-[#c42342] transition hover:bg-[#ec3657] hover:text-white"
              >
                <UserCog className="h-3.5 w-3.5" />
                {t("Perfil y horarios", "Profile & hours")}
              </button>
              <button
                type="button"
                onClick={() => goToTab("alertas")}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                {t("Gestionar reservas", "Manage bookings")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
