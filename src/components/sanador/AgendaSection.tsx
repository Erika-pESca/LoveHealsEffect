"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  PenLine,
  Users,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";
import { parseHealerAvailability } from "@/lib/horarios-sanador";
import {
  GoogleCalendarGate,
  type GoogleCalendarEventItem,
} from "@/components/compartido/GoogleCalendarSyncCard";

interface AgendaSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  sessions: any[];
  bookingFilter: "programada" | "completada" | "todas";
  setBookingFilter: (filter: "programada" | "completada" | "todas") => void;
  visibleSessions: any[];
  patientOf: (fichaId: number) => any;
  fmtDate: (d: string) => string;
  openPatient: (patientId: number) => void;
  openLog: (patientId?: number, sessionId?: number) => void;
  runAction: (action: string, payload: Record<string, any>, message: string) => Promise<boolean>;
  onRefresh?: () => void;
  profile?: any;
}

function toDayKey(raw: string): string {
  if (!raw) return "";
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("en-CA");
  }
  return String(raw).slice(0, 10);
}

function formatTimeFromSession(s: any, isEs: boolean): string {
  const raw = String(s.fecha_sesion || "");
  const d = new Date(raw);
  if (!Number.isNaN(d.getTime()) && raw.includes("T")) {
    return d.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }
  return "";
}

export function AgendaSection({
  t,
  isEs,
  sessions,
  bookingFilter,
  setBookingFilter,
  visibleSessions,
  patientOf,
  fmtDate,
  openPatient,
  openLog,
  runAction,
  profile,
}: AgendaSectionProps) {
  const todayStr = new Date().toLocaleDateString("en-CA");
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [detailSession, setDetailSession] = useState<any | null>(null);
  const [showAllVisitsModal, setShowAllVisitsModal] = useState(false);
  const [acceptSession, setAcceptSession] = useState<any | null>(null);
  const [acceptLink, setAcceptLink] = useState("");
  const [acceptMsg, setAcceptMsg] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEventItem[]>([]);

  const openAcceptModal = (s: any) => {
    const raw = String(s.enlace_o_lugar || "");
    const existingLink = raw.split(" | ")[1]?.trim() || "";
    const parsedAvail = parseHealerAvailability(profile?.disponibilidad_horaria);
    const defaultForMod =
      s.modalidad === "presencial"
        ? parsedAvail.presencial.enlace_o_direccion || ""
        : parsedAvail.online.enlace_o_direccion || "";
    setAcceptSession(s);
    setAcceptLink(existingLink || defaultForMod);
    setAcceptMsg("");
  };

  const scheduledCount = useMemo(
    () => sessions.filter((s) => s.estado_cita === "programada").length,
    [sessions]
  );
  const completedCount = useMemo(
    () => sessions.filter((s) => s.estado_cita === "completada").length,
    [sessions]
  );
  const upcomingTodayOrNext = useMemo(
    () =>
      sessions.filter(
        (s) => s.estado_cita === "programada" && toDayKey(s.fecha_sesion) >= todayStr
      ).length,
    [sessions, todayStr]
  );

  // Mapa de visitas por día para pintar el calendario
  const dayMarks = useMemo(() => {
    const map: Record<
      string,
      { scheduled: number; completed: number; google: number }
    > = {};
    sessions.forEach((s) => {
      if (s.estado_cita === "cancelada") return;
      const k = toDayKey(s.fecha_sesion);
      if (!k) return;
      if (!map[k]) map[k] = { scheduled: 0, completed: 0, google: 0 };
      if (s.estado_cita === "completada") map[k].completed++;
      else map[k].scheduled++;
    });
    googleEvents.forEach((g) => {
      const k = String(g.fecha || "").slice(0, 10);
      if (!k) return;
      if (!map[k]) map[k] = { scheduled: 0, completed: 0, google: 0 };
      map[k].google++;
    });
    return map;
  }, [sessions, googleEvents]);

  const displayedGoogleEvents = useMemo(() => {
    if (selectedDay) {
      return googleEvents.filter(
        (g) => String(g.fecha || "").slice(0, 10) === selectedDay
      );
    }
    return googleEvents
      .filter((g) => String(g.fecha || "").slice(0, 10) >= todayStr)
      .slice(0, 3);
  }, [googleEvents, selectedDay, todayStr]);

  const calendarCells = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // Lunes = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstDow; i++) cells.push({ day: null, key: `empty-${i}` });
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, key });
    }
    return cells;
  }, [calMonth]);

  const displayedSessions = useMemo(() => {
    const base = selectedDay
      ? sessions.filter((s) => toDayKey(s.fecha_sesion) === selectedDay)
      : visibleSessions;
    return [...base].sort((a, b) =>
      String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || ""))
    );
  }, [selectedDay, sessions, visibleSessions]);

  const groupedSessions = useMemo(() => {
    const map: Record<string, any[]> = {};
    displayedSessions.forEach((s) => {
      const k = toDayKey(s.fecha_sesion) || todayStr;
      if (!map[k]) map[k] = [];
      map[k].push(s);
    });
    return Object.entries(map)
      .sort(([a], [b]) => {
        if (bookingFilter === "programada" && !selectedDay) {
          const aFuture = a >= todayStr;
          const bFuture = b >= todayStr;
          if (aFuture !== bFuture) return aFuture ? -1 : 1;
          return aFuture ? a.localeCompare(b) : b.localeCompare(a);
        }
        return b.localeCompare(a);
      })
      .map(([date, items]) => ({ date, items }));
  }, [displayedSessions, bookingFilter, selectedDay, todayStr]);

  const monthNameOnly = calMonth.toLocaleDateString(isEs ? "es-ES" : "en-US", {
    month: "long",
  });
  const monthYearNum = calMonth.getFullYear();

  const weekdays = isEs
    ? ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"]
    : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const attendLabel = (rol?: string) => {
    if (rol === "ambos") return t("Paciente y cuidador", "Patient & caregiver");
    if (rol === "cuidador") return t("Cuidador", "Caregiver");
    return t("Paciente", "Patient");
  };

  const fmtBadgeMonth = (iso: string) => {
    const d = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return "";
    return d
      .toLocaleDateString(isEs ? "es-CO" : "en-US", { month: "short" })
      .replace(".", "");
  };

  const renderVisitRow = (s: any) => {
    const p = patientOf(s.ficha_paciente_id);
    const rawLoc = String(s.enlace_o_lugar || "");
    const isConfirmed = /\[CONFIRMADA\]/i.test(rawLoc);
    const timeStr = formatTimeFromSession(s, isEs);
    const isCompleted = s.estado_cita === "completada";
    const isCancelled = s.estado_cita === "cancelada";
    const barColor = isCancelled
      ? "bg-[#1E192B]/20"
      : isCompleted || isConfirmed
        ? "bg-[#4c0eb3]"
        : "bg-[#ec3657]";

    return (
      <button
        key={s.id}
        type="button"
        onClick={() => setDetailSession(s)}
        className="group flex w-full items-stretch gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-[#FAF8F5]"
      >
        <span className={`w-[3.5px] shrink-0 rounded-full ${barColor}`} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[13px] font-bold text-[#1E192B] group-hover:text-[#4c0eb3]">
              {p?.nombre_paciente || t("Paciente", "Patient")}
            </p>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isCompleted
                  ? "bg-[#EEF2FF] text-[#4c0eb3]"
                  : isCancelled
                    ? "bg-[#FAF8F5] text-[#1E192B]/45"
                    : isConfirmed
                      ? "bg-[#EEF2FF] text-[#0e32f0]"
                      : "bg-[#FFF4D1] text-[#7A5D00]"
              }`}
            >
              {s.estado_cita === "programada"
                ? isConfirmed
                  ? t("Aceptada", "Accepted")
                  : t("Pendiente", "Pending")
                : isCompleted
                  ? t("Completada", "Completed")
                  : t("Cancelada", "Cancelled")}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#1E192B]/55">
            {timeStr && <span>{timeStr}</span>}
            <span>· {s.modalidad === "presencial" ? t("Presencial", "In person") : "Online"}</span>
            <span className="rounded-full bg-[#FAF8F5] px-1.5 py-0.2 text-[10px] font-bold text-[#1E192B]/65">
              {attendLabel(s.asistente_rol)}
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <main className="mt-6 space-y-6 pb-20 text-[#1E192B]">
      {/* Cabecera estilo Paciente / Cuidador */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#1E192B] sm:text-4xl">
            {isEs ? "Agenda y " : "Schedule & "}
            <span className="font-serif font-normal italic text-[#ec3657]">
              {isEs ? "visitas" : "visits"}
            </span>
          </h2>
          <p className="mt-1 text-sm text-[#1E192B]/60">
            {t(
              "Revisa tus visitas agendadas con pacientes y cuidadores, confirma enlaces y abre cada bitácora.",
              "Review your scheduled visits with patients and caregivers, confirm links, and open each log."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3.5 py-1.5 text-xs font-bold text-[#c42342]">
            <Calendar className="h-3.5 w-3.5" />
            {scheduledCount} {t("programadas", "scheduled")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3.5 py-1.5 text-xs font-bold text-[#4c0eb3]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {completedCount} {t("completadas", "completed")}
          </span>
          <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E192B]/70 ring-1 ring-[#1E192B]/8">
            {upcomingTodayOrNext} {t("próximas", "upcoming")}
          </span>
        </div>
      </div>

      <GoogleCalendarGate
        rol="sanador"
        isEs={isEs}
        onSynced={setGoogleEvents}
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* IZQUIERDA (7 cols): Calendario de bolitas pastel (estilo Paciente / Cuidador) */}
          <div className="flex lg:col-span-7">
            <div className="flex w-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E192B]/5 pb-5">
                <div className="flex items-center gap-3">
                  <h3 className="font-serif text-3xl font-bold capitalize tracking-tight text-[#1E192B] sm:text-4xl">
                    {monthNameOnly}
                  </h3>
                  <span className="rounded-full bg-[#FDECEF] px-3 py-1 text-xs font-extrabold text-[#c42342]">
                    {monthYearNum}
                  </span>
                </div>

                {/* Navegación rápida entre meses + botones < > */}
                <div className="flex items-center gap-1 rounded-full bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/5">
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/65 transition hover:bg-white hover:text-[#c42342] hover:shadow-2xs"
                    aria-label={t("Mes anterior", "Previous month")}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  {[-1, 0, 1].map((offset) => {
                    const d = new Date(calMonth.getFullYear(), calMonth.getMonth() + offset, 1);
                    const shortM = d
                      .toLocaleDateString(isEs ? "es-ES" : "en-US", { month: "short" })
                      .replace(".", "");
                    const isCurrentView = offset === 0;
                    return (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => setCalMonth(new Date(d.getFullYear(), d.getMonth(), 1))}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                          isCurrentView
                            ? "bg-[#ec3657] text-white shadow-[0_4px_12px_rgba(236,54,87,0.35)]"
                            : "text-[#1E192B]/60 hover:bg-white/80 hover:text-[#1E192B]"
                        }`}
                      >
                        {shortM}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/65 transition hover:bg-white hover:text-[#c42342] hover:shadow-2xs"
                    aria-label={t("Mes siguiente", "Next month")}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-7 gap-1 text-center text-xs font-bold uppercase tracking-wider text-[#1E192B]/40">
                {weekdays.map((wd) => (
                  <span key={wd} className="py-1">
                    {wd}
                  </span>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-7 place-items-center gap-y-2.5 gap-x-1">
                {calendarCells.map((cell) => {
                  if (!cell.day) return <span key={cell.key} className="h-11 w-11 sm:h-12 sm:w-12" />;
                  const mark = dayMarks[cell.key];
                  const isToday = cell.key === todayStr;
                  const isSelected = cell.key === selectedDay;
                  const hasScheduled = Boolean(mark && mark.scheduled > 0);
                  const hasCompletedOrGoogle = Boolean(
                    mark && (mark.completed > 0 || mark.google > 0)
                  );

                  let bubbleCls =
                    "bg-[#FAF8F5] text-[#1E192B]/80 hover:bg-[#F0EAE0] font-semibold";
                  if (hasScheduled && !hasCompletedOrGoogle) {
                    bubbleCls =
                      "bg-[#FAD4DC] text-[#c42342] font-bold hover:brightness-97";
                  } else if (hasCompletedOrGoogle && !hasScheduled) {
                    bubbleCls =
                      "bg-[#DBE4FF] text-[#4c0eb3] font-bold hover:brightness-97";
                  } else if (hasScheduled && hasCompletedOrGoogle) {
                    bubbleCls =
                      "bg-[#FFF5B8] text-[#7A5C00] font-bold hover:brightness-97";
                  }

                  if (isSelected) {
                    bubbleCls =
                      "bg-gradient-to-br from-[#ec3657] to-[#c42342] text-white font-bold shadow-[0_6px_16px_rgba(201,74,106,0.35)] scale-105";
                  }

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() =>
                        setSelectedDay((prev) => (prev === cell.key ? null : cell.key))
                      }
                      className={`relative flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm transition sm:h-12 sm:w-12 ${bubbleCls} ${
                        isToday && !isSelected ? "ring-2 ring-[#ec3657]" : ""
                      }`}
                    >
                      <span>{cell.day}</span>
                      {mark && (
                        <span className="mt-0.5 flex items-center gap-0.5">
                          {mark.scheduled > 0 && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSelected ? "bg-white" : "bg-[#c42342]"
                              }`}
                            />
                          )}
                          {(mark.completed > 0 || mark.google > 0) && (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isSelected ? "bg-white/80" : "bg-[#0e32f0]"
                              }`}
                            />
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E192B]/5 pt-4 text-xs font-semibold text-[#1E192B]/65">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#FAD4DC]" />
                    {t("Programada", "Scheduled")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#DBE4FF]" />
                    {t("Completada / Google", "Completed / Google")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3.5 w-3.5 rounded-full bg-[#ec3657]" />
                    {t("Seleccionado", "Selected")}
                  </span>
                </div>
                {selectedDay && (
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className="font-bold text-[#c42342] hover:underline"
                  >
                    {t("Ver todas las fechas", "Show all dates")}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* DERECHA (5 cols): Tarjeta Bento unificada a la misma altura que el calendario */}
          <div className="flex lg:col-span-5">
            <div className="flex w-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5">
              <div>
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                      {selectedDay ? t("Visitas del día", "Day visits") : t("Tu agenda", "Your schedule")}
                    </span>
                    <h3 className="text-xl font-bold capitalize text-[#1E192B]">
                      {selectedDay
                        ? fmtDate(selectedDay)
                        : t("Visitas con pacientes y cuidadores", "Patient & caregiver visits")}
                    </h3>
                  </div>

                  {selectedDay ? (
                    <button
                      type="button"
                      onClick={() => setSelectedDay(null)}
                      className="rounded-full bg-[#FDECEF] px-3.5 py-1.5 text-xs font-bold text-[#c42342] transition hover:bg-[#ec3657] hover:text-white"
                    >
                      {t("Ver todas", "Show all")}
                    </button>
                  ) : (
                    <div className="inline-flex rounded-full bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/6">
                      {(
                        [
                          ["programada", t("Programadas", "Scheduled")],
                          ["completada", t("Completadas", "Completed")],
                          ["todas", t("Todas", "All")],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setBookingFilter(id)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            bookingFilter === id
                              ? "bg-[#4c0eb3] text-white shadow-2xs"
                              : "text-[#1E192B]/60 hover:text-[#1E192B]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Lista agrupada por día (estilo Notion / Paciente & Cuidador) */}
                <div className="mt-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                      <Calendar className="h-3.5 w-3.5 text-[#1E192B]/45" />
                      {t("Visitas agendadas", "Scheduled visits")} ({displayedSessions.length})
                    </span>
                    {groupedSessions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllVisitsModal(true)}
                        className="text-[11px] font-bold text-[#0e32f0] hover:underline"
                      >
                        {t("Todas las visitas →", "All visits →")}
                      </button>
                    )}
                  </div>

                  {groupedSessions.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF8F5] px-4 py-6 text-center">
                      <p className="text-xs font-semibold text-[#1E192B]/70">
                        {selectedDay
                          ? t("No hay visitas agendadas para este día 🌿", "No visits scheduled for this day 🌿")
                          : t("Sin visitas en esta vista 🌿", "No visits in this view 🌿")}
                      </p>
                      <p className="mt-1 text-[11px] text-[#1E192B]/45">
                        {t(
                          "Cuando un paciente o cuidador reserve contigo aparecerá aquí.",
                          "When a patient or caregiver books with you it will appear here."
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupedSessions.slice(0, 4).map((grp) => {
                        const dObj = new Date(`${grp.date}T12:00:00`);
                        const wdShort = Number.isNaN(dObj.getTime())
                          ? ""
                          : dObj
                              .toLocaleDateString(isEs ? "es-CO" : "en-US", { weekday: "short" })
                              .replace(".", "")
                              .toUpperCase()
                              .slice(0, 3);
                        const dayNum = grp.date.split("-")[2]?.replace(/^0/, "") || "";
                        const hasPending = grp.items.some(
                          (it) => it.estado_cita === "programada" && !/\[CONFIRMADA\]/i.test(String(it.enlace_o_lugar || ""))
                        );

                        return (
                          <div key={grp.date} className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => setSelectedDay(grp.date)}
                              className="w-11 shrink-0 overflow-hidden rounded-xl border border-[#1E192B]/10 bg-white text-center shadow-2xs transition hover:scale-105"
                            >
                              <div
                                className={`py-0.5 text-[9.5px] font-bold tracking-wide ${
                                  hasPending
                                    ? "bg-[#ec3657] text-white"
                                    : "bg-[#4c0eb3] text-white"
                                }`}
                              >
                                {wdShort}
                              </div>
                              <div className="pt-1 text-sm font-extrabold leading-none text-[#1E192B]">
                                {dayNum}
                              </div>
                              <div className="pb-1 text-[9px] font-semibold capitalize text-[#1E192B]/45">
                                {fmtBadgeMonth(grp.date)}
                              </div>
                            </button>

                            <div className="min-w-0 flex-1 space-y-1">
                              {grp.items.map((s) => renderVisitRow(s))}
                            </div>
                          </div>
                        );
                      })}

                      {groupedSessions.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setShowAllVisitsModal(true)}
                          className="inline-flex items-center gap-1.5 pl-1 text-xs font-semibold text-[#0e32f0] transition hover:underline"
                        >
                          <span>↓</span>
                          <span>
                            {t(
                              `Ver todas (${groupedSessions.length - 4} fechas más)`,
                              `View all (${groupedSessions.length - 4} more dates)`
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Eventos de Google Calendar integrados al pie de la tarjeta */}
              {displayedGoogleEvents.length > 0 && (
                <div className="mt-5 border-t border-[#1E192B]/6 pt-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0e32f0]">
                    <Calendar className="h-3.5 w-3.5" />
                    {t("Tu Google Calendar", "Your Google Calendar")}
                  </p>
                  <div className="space-y-1.5">
                    {displayedGoogleEvents.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#EEF2FF]/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#1E192B]">{g.titulo}</p>
                          <p className="text-[10.5px] text-[#1E192B]/60">
                            {fmtDate(g.fecha)} · {g.hora}
                          </p>
                        </div>
                        {g.htmlLink && (
                          <a
                            href={g.htmlLink}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#0e32f0] shadow-2xs hover:bg-[#0e32f0] hover:text-white"
                          >
                            {t("Ver", "View")}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </GoogleCalendarGate>

      {/* ===================== MODAL DETALLE DE VISITA ===================== */}
      {detailSession &&
        typeof document !== "undefined" &&
        createPortal(
          (() => {
            const s = detailSession;
            const p = patientOf(s.ficha_paciente_id);
            const avatar = p?.avatarUrl || p?.bienestar_diario?._profile_avatar || "";
            const stage = p
              ? (STAGES.find((st) => st.id === p.etapa_actual) || STAGES[0])[isEs ? "es" : "en"]
              : "";
            const rawLoc = String(s.enlace_o_lugar || "");
            const isConfirmed = /\[CONFIRMADA\]/i.test(rawLoc);
            const cleanLoc = rawLoc
              .replace(/^\[CIRCLE:\d+\]\s*/i, "")
              .replace(/^\[CONFIRMADA\]\s*/i, "");
            const [cleanTitle, extractedLink] = cleanLoc.split(" | ");
            const timeStr = formatTimeFromSession(s, isEs);
            const healerMsg =
              s.estado_cita !== "completada" ? String(s.recomendaciones_dadas || "").trim() : "";

            return (
              <div
                className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E192B]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-in"
                onClick={() => setDetailSession(null)}
              >
                <div
                  className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-[32px] bg-white p-6 shadow-2xl animate-sheet-up sm:rounded-[32px] space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={p?.nombre_paciente || "Paciente"}
                          className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-base font-bold text-white">
                          {(p?.nombre_paciente || "P").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-lg font-bold text-[#1E192B]">
                            {p?.nombre_paciente || t("Paciente", "Patient")}
                          </h3>
                          {stage && (
                            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold text-[#4c0eb3]">
                              {stage}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#1E192B]/60">
                          {cleanTitle || t("Visita de acompañamiento", "Support visit")}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailSession(null)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FDECEF]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 rounded-2xl bg-[#FAF8F5] p-3.5 sm:grid-cols-3">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 shrink-0 text-[#c42342]" />
                      <div className="min-w-0">
                        <span className="block text-[9.5px] font-bold uppercase text-[#1E192B]/45">
                          {t("Fecha", "Date")}
                        </span>
                        <span className="block truncate text-xs font-bold text-[#1E192B]">
                          {fmtDate(s.fecha_sesion)} {timeStr ? `· ${timeStr}` : ""}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Video className="h-4 w-4 shrink-0 text-[#0e32f0]" />
                      <div className="min-w-0">
                        <span className="block text-[9.5px] font-bold uppercase text-[#1E192B]/45">
                          {t("Modalidad", "Mode")}
                        </span>
                        <span className="block truncate text-xs font-bold text-[#1E192B]">
                          {s.modalidad === "presencial" ? t("Presencial", "In person") : "Online"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 shrink-0 text-[#4c0eb3]" />
                      <div className="min-w-0">
                        <span className="block text-[9.5px] font-bold uppercase text-[#1E192B]/45">
                          {t("Asiste", "Attendee")}
                        </span>
                        <span className="block truncate text-xs font-bold text-[#1E192B]">
                          {attendLabel(s.asistente_rol)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {(s.estado_observado_paciente || s.transcripcion_o_notas) && (
                    <p className="rounded-2xl bg-[#FFF9FA] px-3.5 py-2.5 text-xs leading-relaxed text-[#1E192B]/75 ring-1 ring-[#ec3657]/15">
                      <strong className="text-[#c42342]">
                        {s.estado_cita === "completada"
                          ? t("Bitácora:", "Log:")
                          : t("Motivo / nota:", "Note:")}
                      </strong>{" "}
                      {s.estado_observado_paciente || s.transcripcion_o_notas}
                    </p>
                  )}

                  {(healerMsg || (extractedLink && extractedLink.trim())) && (
                    <div className="rounded-2xl bg-[#EEF2FF]/70 px-3.5 py-2.5 text-xs text-[#4c0eb3] space-y-1">
                      {healerMsg && (
                        <p className="leading-relaxed">
                          <strong>{t("Mensaje enviado:", "Sent message:")}</strong> {healerMsg}
                        </p>
                      )}
                      {extractedLink && extractedLink.trim() && (
                        <p className="flex items-center gap-1.5 truncate font-semibold">
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{extractedLink.trim()}</span>
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {p && (
                      <button
                        type="button"
                        onClick={() => {
                          setDetailSession(null);
                          openPatient(p.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/8 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {t("Ver notas", "View notes")}
                      </button>
                    )}
                    {s.estado_cita === "programada" && (
                      <>
                        {!isConfirmed && (
                          <button
                            type="button"
                            onClick={() => {
                              setDetailSession(null);
                              openAcceptModal(s);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{t("Aceptar reserva", "Accept booking")}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDetailSession(null);
                            openLog(s.ficha_paciente_id, s.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#c42342] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#4c0eb3]"
                        >
                          <PenLine className="h-3.5 w-3.5" />
                          {t("Dejar nota", "Leave note")}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await runAction(
                              "update_session_status",
                              { session_id: s.id, estado_cita: "cancelada" },
                              t("Sesión cancelada", "Session cancelled")
                            );
                            setDetailSession(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#1E192B]/12 px-3.5 py-2 text-xs font-semibold text-[#1E192B]/65 transition hover:bg-[#FAF8F5]"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {t("Cancelar", "Cancel")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}

      {/* ===================== MODAL TODAS LAS VISITAS ===================== */}
      {showAllVisitsModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-end justify-center bg-[#1E192B]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4 animate-fade-in"
            onClick={() => setShowAllVisitsModal(false)}
          >
            <div
              className="relative z-10 flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl animate-sheet-up sm:rounded-[32px]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[#1E192B]/6 px-6 py-5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                    {t("Agenda completa", "Full schedule")}
                  </span>
                  <h3 className="mt-0.5 text-xl font-bold text-[#1E192B]">
                    {t("Visitas con pacientes y cuidadores", "Patient & caregiver visits")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllVisitsModal(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/65 hover:bg-[#EFEAE2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                {groupedSessions.map((grp) => {
                  const dObj = new Date(`${grp.date}T12:00:00`);
                  const wdShort = Number.isNaN(dObj.getTime())
                    ? ""
                    : dObj
                        .toLocaleDateString(isEs ? "es-CO" : "en-US", { weekday: "short" })
                        .replace(".", "")
                        .toUpperCase()
                        .slice(0, 3);
                  const dayNum = grp.date.split("-")[2]?.replace(/^0/, "") || "";
                  return (
                    <div key={grp.date} className="flex items-start gap-3.5">
                      <div className="w-12 shrink-0 overflow-hidden rounded-2xl border border-[#1E192B]/10 bg-white text-center shadow-2xs">
                        <div className="bg-[#4c0eb3] py-0.5 text-[9.5px] font-bold text-white">
                          {wdShort}
                        </div>
                        <div className="pt-1 text-sm font-extrabold leading-none text-[#1E192B]">
                          {dayNum}
                        </div>
                        <div className="pb-1 text-[9.5px] font-semibold capitalize text-[#1E192B]/45">
                          {fmtBadgeMonth(grp.date)}
                        </div>
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        {grp.items.map((s) => (
                          <div
                            key={s.id}
                            onClick={() => setShowAllVisitsModal(false)}
                          >
                            {renderVisitRow(s)}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Modal Aceptar reserva pidiendo enlace (Online) o dirección (Presencial) */}
      {acceptSession && (() => {
        const ap = patientOf(acceptSession.ficha_paciente_id);
        const isInPerson = acceptSession.modalidad === "presencial";
        return (
          <div
            className="!mt-0 fixed inset-0 z-[75] flex items-center justify-center bg-[#1E192B]/45 p-4 backdrop-blur-[2px]"
            onClick={() => setAcceptSession(null)}
          >
            <div
              className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                  {t("Aceptar reserva", "Accept booking")}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#1E192B]">
                  {ap?.nombre_paciente || t("Paciente", "Patient")}
                </h3>
                <p className="text-xs text-[#1E192B]/60">
                  {fmtDate(acceptSession.fecha_sesion)} ·{" "}
                  {isInPerson ? t("Presencial", "In person") : "Online"}
                </p>
              </div>

              <form
                className="space-y-3.5"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!acceptLink.trim()) return;
                  setAccepting(true);
                  const ok = await runAction(
                    "confirm_and_message_session",
                    {
                      session_id: acceptSession.id,
                      enlace_o_lugar: acceptLink.trim(),
                      mensaje_sanador: acceptMsg.trim(),
                    },
                    t(
                      "Reserva aceptada y enviada a la paciente",
                      "Booking accepted and sent to patient"
                    )
                  );
                  setAccepting(false);
                  if (ok) setAcceptSession(null);
                }}
              >
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#1E192B]/80">
                    {isInPerson
                      ? t("Dirección del encuentro *", "Meeting address *")
                      : t("Enlace de la reunión (Zoom / Meet) *", "Meeting link (Zoom / Meet) *")}
                  </span>
                  <input
                    required
                    type={isInPerson ? "text" : "url"}
                    className="w-full rounded-2xl border border-[#1E192B]/12 bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#1E192B] focus:border-[#0e32f0] focus:bg-white focus:outline-none"
                    value={acceptLink}
                    onChange={(e) => setAcceptLink(e.target.value)}
                    placeholder={
                      isInPerson
                        ? t("Ej. Calle 85 # 15-20, Consultorio 302", "E.g. 123 Main St, Suite 302")
                        : "https://meet.google.com/... o https://zoom.us/j/..."
                    }
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#1E192B]/80">
                    {t("Mensaje o indicación (opcional)", "Message or note (optional)")}
                  </span>
                  <textarea
                    rows={3}
                    className="w-full resize-y rounded-2xl border border-[#1E192B]/12 bg-[#FAF8F5] px-4 py-2.5 text-sm text-[#1E192B] focus:border-[#0e32f0] focus:bg-white focus:outline-none"
                    value={acceptMsg}
                    onChange={(e) => setAcceptMsg(e.target.value)}
                    placeholder={t(
                      "Ej. Te espero 5 minutos antes con ropa cómoda.",
                      "E.g. Please join 5 minutes early in comfortable clothes."
                    )}
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setAcceptSession(null)}
                    className="rounded-full border border-[#1E192B]/15 bg-white py-2.5 text-xs font-bold text-[#1E192B]/75 hover:bg-[#FAF8F5]"
                  >
                    {t("Cancelar", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={accepting}
                    className="rounded-full bg-[#4c0eb3] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0e32f0] disabled:opacity-60"
                  >
                    {accepting
                      ? t("Aceptando...", "Accepting...")
                      : t("Confirmar y aceptar", "Confirm & accept")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </main>
  );
}
