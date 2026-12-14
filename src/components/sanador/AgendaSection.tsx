"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Mail,
  MessageCircle,
  PenLine,
  Phone,
  Users,
  Video,
  XCircle,
} from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";
import { SessionChatModal } from "@/components/compartido/SessionChatModal";
import { parseSessionChat } from "@/lib/session-chat";
import { parseHealerAvailability } from "@/lib/horarios-sanador";
import {
  GoogleCalendarSyncBanner,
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
  onRefresh,
  profile,
}: AgendaSectionProps) {
  const todayStr = new Date().toLocaleDateString("en-CA");
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [chatSession, setChatSession] = useState<any | null>(null);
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

  // Mapa de reservas por día para pintar el calendario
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
      .slice(0, 4);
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

  return (
    <main className="mt-6 space-y-6 pb-20 text-[#261C14]">
      {/* Cabecera estilo Paciente / Cuidador */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#261C14] sm:text-4xl">
            {isEs ? "Agenda y " : "Schedule & "}
            <span className="font-serif font-normal italic text-[#E8809A]">
              {isEs ? "reservas" : "bookings"}
            </span>
          </h2>
          <p className="mt-1 text-sm text-[#261C14]/60">
            {t(
              "Revisa tus citas agendadas en el calendario, consulta con quién comunicarte y accede a la bitácora de cada paciente.",
              "Review your booked sessions on the calendar, check contact details, and open each patient's chart."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCECEE] px-3.5 py-1.5 text-xs font-bold text-[#9E2A47]">
            <Calendar className="h-3.5 w-3.5" />
            {scheduledCount} {t("programadas", "scheduled")}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF6F4] px-3.5 py-1.5 text-xs font-bold text-[#166064]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {completedCount} {t("completadas", "completed")}
          </span>
          <span className="rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#261C14]/70 ring-1 ring-[#261C14]/8">
            {upcomingTodayOrNext} {t("próximas", "upcoming")}
          </span>
        </div>
      </div>

      <GoogleCalendarSyncBanner
        rol="sanador"
        isEs={isEs}
        onSynced={setGoogleEvents}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Calendario de bolitas pastel + 2 Bento cards (estilo Paciente / Cuidador) */}
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#261C14]/5 pb-5">
              <div className="flex items-center gap-3">
                <h3 className="font-serif text-3xl font-bold capitalize tracking-tight text-[#261C14] sm:text-4xl">
                  {monthNameOnly}
                </h3>
                <span className="rounded-full bg-[#FCECEE] px-3 py-1 text-xs font-extrabold text-[#C94A6A]">
                  {monthYearNum}
                </span>
              </div>

              <div className="flex items-center gap-1 rounded-full bg-[#FAF7F2] p-1 ring-1 ring-[#261C14]/5">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#261C14]/70 transition hover:bg-white hover:text-[#C94A6A]"
                  aria-label={t("Mes anterior", "Previous month")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                    setSelectedDay(todayStr);
                  }}
                  className="rounded-full px-3 py-1 text-xs font-bold text-[#261C14]/75 transition hover:bg-white hover:text-[#C94A6A]"
                >
                  {t("Hoy", "Today")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#261C14]/70 transition hover:bg-white hover:text-[#C94A6A]"
                  aria-label={t("Mes siguiente", "Next month")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider text-[#261C14]/40">
              {weekdays.map((wd) => (
                <span key={wd} className="py-1">
                  {wd}
                </span>
              ))}
            </div>

            <div className="mt-2 grid grid-cols-7 place-items-center gap-y-2.5 gap-x-1">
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
                  "text-[#261C14]/80 hover:bg-[#FAF7F2] font-semibold";
                if (hasScheduled && !hasCompletedOrGoogle) {
                  bubbleCls =
                    "bg-[#FFD6E5] text-[#9E2A47] font-bold hover:brightness-97";
                } else if (hasCompletedOrGoogle && !hasScheduled) {
                  bubbleCls =
                    "bg-[#CFEDE8] text-[#166064] font-bold hover:brightness-97";
                } else if (hasScheduled && hasCompletedOrGoogle) {
                  bubbleCls =
                    "bg-[#FFF0B5] text-[#7A5C00] font-bold hover:brightness-97";
                }

                if (isSelected) {
                  bubbleCls =
                    "bg-gradient-to-br from-[#E8809A] to-[#D85678] text-white font-bold shadow-[0_6px_16px_rgba(232,128,154,0.35)] scale-105";
                }

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() =>
                      setSelectedDay((prev) => (prev === cell.key ? null : cell.key))
                    }
                    className={`relative flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm transition sm:h-12 sm:w-12 ${bubbleCls} ${
                      isToday && !isSelected ? "ring-2 ring-[#E8809A]" : ""
                    }`}
                  >
                    <span>{cell.day}</span>
                    {mark && (
                      <span className="mt-0.5 flex items-center gap-0.5">
                        {mark.scheduled > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-white" : "bg-[#C94A6A]"
                            }`}
                          />
                        )}
                        {mark.completed > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-white/80" : "bg-[#239BA2]"
                            }`}
                          />
                        )}
                        {mark.google > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? "bg-white/70" : "bg-[#5C8D67]"
                            }`}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#261C14]/5 pt-4 text-xs font-semibold text-[#261C14]/65">
              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-[#FFD6E5]" />
                  {t("Programada", "Scheduled")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-[#CFEDE8]" />
                  {t("Completada / Google", "Completed / Google")}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded-full bg-[#E8809A]" />
                  {t("Seleccionado", "Selected")}
                </span>
              </div>
              {selectedDay && (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="font-bold text-[#C94A6A] hover:underline"
                >
                  {t("Ver todas las fechas", "Show all dates")}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* DERECHA (5 cols): Agenda del día + Reservas + Google Calendar */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-[32px] bg-white p-5 shadow-xs ring-1 ring-[#261C14]/5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                  {selectedDay
                    ? t("Agenda del día", "Day schedule")
                    : t("Tus reservas", "Your bookings")}
                </span>
                <h3 className="text-lg font-bold capitalize text-[#261C14]">
                  {selectedDay
                    ? `${fmtDate(selectedDay)} (${displayedSessions.length})`
                    : t("Sesiones con pacientes", "Patient sessions")}
                </h3>
              </div>

              {selectedDay ? (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="rounded-full bg-[#FCECEE] px-3.5 py-1.5 text-xs font-bold text-[#C94A6A] transition hover:bg-[#E8809A] hover:text-white"
                >
                  {t("Ver todas", "Show all")}
                </button>
              ) : (
                <div className="inline-flex rounded-full bg-[#FAF7F2] p-1 ring-1 ring-[#261C14]/6">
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
                          ? "bg-[#261C14] text-white"
                          : "text-[#261C14]/60 hover:text-[#261C14]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {displayedGoogleEvents.length > 0 && (
            <div className="rounded-3xl border border-[#5C8D67]/25 bg-[#F4FBF6] p-4 shadow-sm">
              <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2A5C35]">
                <Calendar className="h-3.5 w-3.5" />
                {t("Eventos de tu Google Calendar", "Your Google Calendar events")}
              </p>
              <div className="space-y-2">
                {displayedGoogleEvents.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white px-3.5 py-2.5 text-xs shadow-2xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#261C14]">
                        {g.titulo}
                      </p>
                      <p className="text-[11px] text-[#261C14]/60">
                        {fmtDate(g.fecha)} · {g.hora}
                        {g.lugar ? ` · ${g.lugar}` : ""}
                      </p>
                    </div>
                    {g.htmlLink && (
                      <a
                        href={g.htmlLink}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 rounded-full bg-[#EAF6F4] px-2.5 py-1 text-[10px] font-bold text-[#1E747A] hover:bg-[#239BA2] hover:text-white"
                      >
                        {t("Ver", "View")}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {displayedSessions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#261C14]/15 bg-white/80 p-8 text-center">
              <p className="text-sm font-bold text-[#261C14]">
                {selectedDay
                  ? t("No hay sesiones reservadas para este día.", "No sessions booked for this day.")
                  : t("No hay reservas en esta vista.", "No bookings in this view.")}
              </p>
              <p className="mt-1 text-xs text-[#261C14]/55">
                {t(
                  "Cuando una paciente aparte una cita gratuita desde su panel, aparecerá aquí con sus datos de contacto.",
                  "When a patient books a free session from her panel, it will appear here with her contact details."
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedSessions.map((s) => {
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
                const chatCount = parseSessionChat(s).length;
                const healerMsg =
                  s.estado_cita !== "completada" ? String(s.recomendaciones_dadas || "").trim() : "";

                return (
                  <div
                    key={s.id}
                    className="rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(38,28,20,0.05)] ring-1 ring-[#261C14]/6 space-y-3.5"
                  >
                    {/* Fila superior: foto + nombre + estado */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {avatar ? (
                          <img
                            src={avatar}
                            alt={p?.nombre_paciente || "Paciente"}
                            className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FCECEE]"
                          />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-base font-bold text-white">
                            {(p?.nombre_paciente || "P").charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-bold text-[#261C14]">
                              {p?.nombre_paciente || t("Paciente", "Patient")}
                            </p>
                            {stage && (
                              <span className="rounded-full bg-[#EAF6F4] px-2 py-0.5 text-[10px] font-bold text-[#166064]">
                                {stage}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#261C14]/60">
                            {cleanTitle || t("Sesión de acompañamiento", "Support session")}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${
                            s.estado_cita === "completada"
                              ? "bg-[#EAF6F4] text-[#166064]"
                              : s.estado_cita === "cancelada"
                                ? "bg-[#FAF7F2] text-[#261C14]/50"
                                : isConfirmed
                                  ? "bg-[#EAF6F4] text-[#166064]"
                                  : "bg-[#FFF4D1] text-[#8A6A00]"
                          }`}
                        >
                          {s.estado_cita === "programada"
                            ? isConfirmed
                              ? t("Aceptada", "Accepted")
                              : t("Pendiente de aceptar", "Pending acceptance")
                            : s.estado_cita}
                        </span>
                      </div>
                    </div>

                    {/* Detalles de fecha, hora, modalidad y asistentes */}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#261C14]/75">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-1 font-semibold">
                        <Calendar className="h-3.5 w-3.5 text-[#C94A6A]" />
                        {fmtDate(s.fecha_sesion)}
                        {timeStr ? ` · ${timeStr}` : ""}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-1 font-semibold">
                        <Video className="h-3.5 w-3.5 text-[#239BA2]" />
                        {s.modalidad === "presencial"
                          ? t("Presencial", "In person")
                          : "Online"}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-1 font-semibold">
                        <Users className="h-3.5 w-3.5 text-[#261C14]/55" />
                        {attendLabel(s.asistente_rol)}
                      </span>
                    </div>

                    {/* Con quién comunicarse */}
                    {p && (p.patientPhone || p.patientEmail || p.caregiverName) && (
                      <div className="rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/50">
                          {t("Contacto para coordinar la sesión", "Contact details for coordination")}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#261C14]/80">
                          {p.patientPhone && (
                            <a
                              href={`tel:${p.patientPhone}`}
                              className="inline-flex items-center gap-1 font-semibold hover:text-[#239BA2]"
                            >
                              <Phone className="h-3 w-3 text-[#239BA2]" />
                              {p.patientPhone}
                            </a>
                          )}
                          {p.patientEmail && (
                            <a
                              href={`mailto:${p.patientEmail}`}
                              className="inline-flex items-center gap-1 font-medium hover:text-[#239BA2]"
                            >
                              <Mail className="h-3 w-3 text-[#239BA2]" />
                              {p.patientEmail}
                            </a>
                          )}
                        </div>
                        {p.caregiverName && (
                          <p className="text-[11px] text-[#261C14]/65">
                            <strong>{t("Cuidador:", "Caregiver:")}</strong> {p.caregiverName}
                            {p.caregiverPhone ? ` · ${p.caregiverPhone}` : ""}
                            {p.caregiverEmail ? ` · ${p.caregiverEmail}` : ""}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Nota de reserva o mensaje enviado por el sanador */}
                    {(s.estado_observado_paciente || s.transcripcion_o_notas) && (
                      <p className="rounded-2xl bg-[#FFF9FA] px-3.5 py-2.5 text-xs leading-relaxed text-[#261C14]/75 ring-1 ring-[#E8809A]/15">
                        <strong className="text-[#9E2A47]">
                          {s.estado_cita === "completada"
                            ? t("Bitácora:", "Log:")
                            : t("Motivo / nota de la paciente:", "Patient note:")}
                        </strong>{" "}
                        {s.estado_observado_paciente || s.transcripcion_o_notas}
                      </p>
                    )}

                    {(healerMsg || (extractedLink && extractedLink.trim())) && (
                      <div className="rounded-2xl bg-[#EAF6F4]/70 px-3.5 py-2.5 text-xs text-[#166064] space-y-1">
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

                    {/* Acciones */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {p && (
                        <button
                          type="button"
                          onClick={() => openPatient(p.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/8 transition hover:bg-[#EAF6F4] hover:text-[#166064]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          {t("Expediente", "Chart")}
                        </button>
                      )}
                      {s.estado_cita === "programada" && (
                        <>
                          {!isConfirmed && (
                            <button
                              type="button"
                              onClick={() => openAcceptModal(s)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#166064] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0f484b]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{t("Aceptar reserva", "Accept booking")}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setChatSession(s)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#166064]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>{t("Chat", "Chat")}</span>
                            {chatCount > 0 && (
                              <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">
                                {chatCount}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openLog(s.ficha_paciente_id, s.id)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C94A6A] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#B03052]"
                          >
                            <PenLine className="h-3.5 w-3.5" />
                            {t("Bitácora", "Write log")}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                "update_session_status",
                                { session_id: s.id, estado_cita: "cancelada" },
                                t("Sesión cancelada", "Session cancelled")
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#261C14]/12 px-3 py-2 text-xs font-semibold text-[#261C14]/65 transition hover:bg-[#FAF7F2]"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            {t("Cancelar", "Cancel")}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal Aceptar reserva pidiendo enlace (Online) o dirección (Presencial) */}
      {acceptSession && (() => {
        const ap = patientOf(acceptSession.ficha_paciente_id);
        const isInPerson = acceptSession.modalidad === "presencial";
        return (
          <div
            className="!mt-0 fixed inset-0 z-[75] flex items-center justify-center bg-[#261C14]/45 p-4 backdrop-blur-[2px]"
            onClick={() => setAcceptSession(null)}
          >
            <div
              className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#166064]">
                  {t("Aceptar reserva", "Accept booking")}
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#261C14]">
                  {ap?.nombre_paciente || t("Paciente", "Patient")}
                </h3>
                <p className="text-xs text-[#261C14]/60">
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
                  <span className="mb-1.5 block text-xs font-bold text-[#261C14]/80">
                    {isInPerson
                      ? t("Dirección del encuentro *", "Meeting address *")
                      : t("Enlace de la reunión (Zoom / Meet) *", "Meeting link (Zoom / Meet) *")}
                  </span>
                  <input
                    required
                    type={isInPerson ? "text" : "url"}
                    className="w-full rounded-2xl border border-[#261C14]/12 bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#261C14] focus:border-[#239BA2] focus:bg-white focus:outline-none"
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
                  <span className="mb-1.5 block text-xs font-bold text-[#261C14]/80">
                    {t("Mensaje o indicación (opcional)", "Message or note (optional)")}
                  </span>
                  <textarea
                    rows={3}
                    className="w-full resize-y rounded-2xl border border-[#261C14]/12 bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#261C14] focus:border-[#239BA2] focus:bg-white focus:outline-none"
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
                    className="rounded-full border border-[#261C14]/15 bg-white py-2.5 text-xs font-bold text-[#261C14]/75 hover:bg-[#FAF7F2]"
                  >
                    {t("Cancelar", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={accepting}
                    className="rounded-full bg-[#166064] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0f484b] disabled:opacity-60"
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

      {/* Chat bidireccional con la paciente */}
      {chatSession && (() => {
        const cp = patientOf(chatSession.ficha_paciente_id);
        const cpAvatar = cp?.avatarUrl || cp?.bienestar_diario?._profile_avatar || "";
        const rawLoc = String(chatSession.enlace_o_lugar || "");
        const cleanTitle = rawLoc
          .replace(/^\[CIRCLE:\d+\]\s*/i, "")
          .replace(/^\[CONFIRMADA\]\s*/i, "")
          .split(" | ")[0];
        const initialLink = rawLoc.split(" | ")[1]?.trim() || "";
        return (
          <SessionChatModal
            open={!!chatSession}
            onClose={() => setChatSession(null)}
            sessionId={chatSession.id}
            viewerRole="sanador"
            title={cleanTitle || t("Sesión con paciente", "Patient session")}
            subtitle={fmtDate(chatSession.fecha_sesion)}
            counterpartName={cp?.nombre_paciente || t("Paciente", "Patient")}
            counterpartAvatar={cpAvatar}
            initialLink={initialLink}
            isConfirmed={/\[CONFIRMADA\]/i.test(rawLoc)}
            onUpdated={() => onRefresh?.()}
            t={t}
            isEs={isEs}
          />
        );
      })()}
    </main>
  );
}
