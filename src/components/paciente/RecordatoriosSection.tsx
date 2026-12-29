"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  Calendar,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Droplets,
  Edit2,
  ExternalLink,
  Heart,
  HeartHandshake,
  Leaf,
  MapPin,
  MessageCircle,
  Moon,
  Pill,
  Plus,
  RefreshCw,
  Sparkles,
  Stethoscope,
  Sun,
  Sunrise,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { inputCls, PrimaryButton } from "@/components/panel/ui";
import { TarjetasHidratacionSueno } from "@/components/paciente/TarjetasHidratacionSueno";
import { todayKey } from "@/components/paciente/types";
import {
  esRecursoVigenteParaUsuario,
  etiquetaEstadoTiempoEvento,
  evaluarVigenciaEvento,
} from "@/lib/eventos-vigencia";
import { resolveEmbedVideoUrl } from "@/components/compartido/ReproductorRecursos";
import { GoogleCalendarGate } from "@/components/compartido/GoogleCalendarSyncCard";
import { DatePickerField } from "@/components/compartido/DatePickerField";
import { TimePickerField } from "@/components/compartido/TimePickerField";

interface RecordatoriosSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  ficha?: any;
  caregiver?: any;
  patientName?: string;
  medReminders: any[];
  medsDone?: number;
  medsPct?: number;
  water?: number;
  waterGoal?: number;
  sleep?: number | null;
  sleepGoal?: number;
  diary?: Record<string, any>;
  bodyMovements?: any[];
  otherReminders: any[];
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: {
    habits?: Record<string, boolean>;
    water?: number;
    waterGoal?: number;
    sleep?: number;
    sleepGoal?: number;
    date?: string;
  }) => void;
  onReminderClick: (reminder: any) => void;
  reminderIcon: Record<string, any>;
  marks: Record<string, { med: number; ses: number }>;
  selectedDay: string;
  setSelectedDay: (day: string) => void;
  eventsByDay: Record<string, any[]>;
  upcoming?: any[];
  healerSessions?: any[];
  resources?: any[];
  audienceVariant?: "paciente" | "cuidador";
  fmtDate: (dayKey: string) => string;
  runAction: (action: string, payload?: any, msg?: string, options?: any) => Promise<any>;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  goToTab?: (tab: string) => void;
  healers: any[];
}

type MainTab = "calendario" | "medicinas";

/** Clasifica horario para color pastel y etiqueta */
function getTimeSlot(horario: string): {
  id: "manana" | "tarde" | "noche";
  bg: string;
  pillBg: string;
  icon: typeof Sunrise;
  labelEs: string;
  labelEn: string;
} {
  const s = (horario || "").toLowerCase();
  if (/(noche|dormir|cena|pm|19:|20:|21:|22:|night|bed|dinner)/.test(s) && !/(12:|1:|2:|3:|4:|5:|6:)/.test(s)) {
    return {
      id: "noche",
      bg: "bg-[#E7E3FF]",
      pillBg: "bg-white/85 text-[#5648B8]",
      icon: Moon,
      labelEs: "Noche",
      labelEn: "Night",
    };
  }
  if (/(mediod|tarde|almuerzo|12:|13:|14:|15:|16:|17:|18:|01:00 pm|06:00 pm|lunch|afternoon)/.test(s)) {
    return {
      id: "tarde",
      bg: "bg-[#CBEFFF]",
      pillBg: "bg-white/85 text-[#146B8C]",
      icon: Sun,
      labelEs: "Tarde",
      labelEn: "Afternoon",
    };
  }
  return {
    id: "manana",
    bg: "bg-[#FFF5B8]",
    pillBg: "bg-white/85 text-[#7A5D00]",
    icon: Sunrise,
    labelEs: "Mañana",
    labelEn: "Morning",
  };
}

/** Tarjetas pastel rotatorias para el Schedule (estilo referencia 3) */
const SCHEDULE_PASTELS = [
  { bg: "bg-[#FAD4DC]", iconBg: "bg-white text-[#c42342]", tag: "bg-white/80 text-[#c42342]" },
  { bg: "bg-[#FFF5B8]", iconBg: "bg-white text-[#9A7400]", tag: "bg-white/80 text-[#7A5C00]" },
  { bg: "bg-[#CBEFFF]", iconBg: "bg-white text-[#147496]", tag: "bg-white/80 text-[#115D78]" },
  { bg: "bg-[#D2F5C4]", iconBg: "bg-white text-[#2E7A38]", tag: "bg-white/80 text-[#225C2A]" },
];

export function RecordatoriosSection({
  t,
  isEs,
  ficha,
  caregiver,
  patientName,
  water = 0,
  waterGoal = 8,
  sleep = null,
  sleepGoal = 8,
  diary = {},
  bodyMovements,
  todayHabits = {},
  updateDaily,
  marks,
  selectedDay,
  setSelectedDay,
  eventsByDay,
  upcoming = [],
  healerSessions = [],
  resources = [],
  audienceVariant = "paciente",
  fmtDate,
  runAction,
  openSheet,
  goToTab,
  healers,
}: RecordatoriosSectionProps) {
  const searchParams = useSearchParams();
  const subParam = searchParams.get("sub");
  const [tab, setTab] = useState<MainTab>(() =>
    subParam === "medicinas" ? "medicinas" : "calendario"
  );
  const [medFilter, setMedFilter] = useState<"all" | "manana" | "tarde" | "noche">("all");

  useEffect(() => {
    if (subParam === "medicinas") {
      setTab("medicinas");
    } else if (subParam === "calendario") {
      setTab("calendario");
    }
  }, [subParam]);

  /* Calendario mensual propio con diseño de bolitas pastel (estilo Habitz / Pet Health) */
  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = (selectedDay || todayKey()).split("-").map(Number);
    return { y: y || 2026, m: (m || 11) - 1 };
  });

  const [detailEvent, setDetailEvent] = useState<any | null>(null);
  const [listModal, setListModal] = useState<"med" | "ses" | null>(null);
  const [selectedCircle, setSelectedCircle] = useState<any | null>(null);
  const [circleRsvpRol, setCircleRsvpRol] = useState<"solo" | "ambos">("solo");
  const [circleRsvpSubmitting, setCircleRsvpSubmitting] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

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
    if (selectedCircle && !esRecursoVigenteParaUsuario(selectedCircle, nowMs)) {
      setSelectedCircle(null);
    }
  }, [selectedCircle, nowMs]);

  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  useEffect(() => {
    if (liveCircles.length <= 1 || heroPaused || selectedCircle) return;
    const timer = setInterval(() => setHeroIdx((p) => (p + 1) % liveCircles.length), 5500);
    return () => clearInterval(timer);
  }, [liveCircles.length, heroPaused, selectedCircle]);
  const heroCircle = liveCircles.length ? liveCircles[heroIdx % liveCircles.length] : null;
  const visibleCircleList = useMemo(() => {
    if (liveCircles.length <= 3) return liveCircles;
    const start = heroIdx % liveCircles.length;
    return [0, 1, 2].map((o) => liveCircles[(start + o) % liveCircles.length]);
  }, [liveCircles, heroIdx]);

  const isRegisteredInCircle = (circleId: number | string) => {
    const tag = `[CIRCLE:${circleId}]`;
    return (healerSessions || []).some(
      (s: any) => s.estado_cita !== "cancelada" && String(s.enlace_o_lugar || "").includes(tag)
    );
  };

  const formatCircleDateMeta = (iso?: string) => {
    if (!iso) {
      return {
        dayNum: "--",
        monthShort: isEs ? "PRÓX" : "SOON",
        time: "",
        shortFull: isEs ? "Fecha por confirmar" : "Date TBA",
      };
    }
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return { dayNum: "--", monthShort: "", time: "", shortFull: iso };
    }
    const dayNum = String(d.getDate());
    const monthShort = d
      .toLocaleDateString(isEs ? "es-ES" : "en-US", { month: "short" })
      .replace(".", "")
      .toUpperCase();
    const weekday = d
      .toLocaleDateString(isEs ? "es-ES" : "en-US", { weekday: "short" })
      .replace(".", "")
      .toUpperCase();
    const time = d.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return {
      dayNum,
      monthShort,
      time,
      shortFull: `${weekday} ${dayNum} ${monthShort.toLowerCase()}`,
    };
  };
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleError, setRescheduleError] = useState("");
  const [rescheduleOverlap, setRescheduleOverlap] = useState<string | null>(null);
  const [isRescheduling, setIsRescheduling] = useState(false);
  const [savingDetail, setSavingDetail] = useState(false);
  const [confirmDeleteEvent, setConfirmDeleteEvent] = useState(false);
  const [copiedZoom, setCopiedZoom] = useState(false);
  const [caregiverEventFilter, setCaregiverEventFilter] = useState<
    "paciente" | "cuidador"
  >("paciente");

  const [editingHydrationGoal, setEditingHydrationGoal] = useState(false);
  const [editingSleepGoal, setEditingSleepGoal] = useState(false);

  const [medModal, setMedModal] = useState<{
    open: boolean;
    isEditing: boolean;
    kind: "med" | "supp" | "mov";
    index?: number;
    nombre: string;
    dosis: string;
    horario: string;
    horarios?: string[];
    frecuencia: string;
    repeticion: "todos" | "dias_semana" | "por_dias";
    dias_semana: string[];
    duracion_dias: string;
    indicaciones: string;
  }>({
    open: false,
    isEditing: false,
    kind: "med",
    nombre: "",
    dosis: "",
    horario: "08:00 AM",
    frecuencia: "1x",
    repeticion: "todos",
    dias_semana: [],
    duracion_dias: "5",
    indicaciones: "",
  });
  const [savingMed, setSavingMed] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    kind: "med" | "supp" | "mov";
    index: number;
    nombre: string;
  } | null>(null);

  useEffect(() => {
    const anyModalOpen = Boolean(
      medModal.open || detailEvent || listModal || selectedCircle || deleteConfirm
    );
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [medModal.open, detailEvent, listModal, selectedCircle, deleteConfirm]);

  /* ---------------- Datos limpios ---------------- */
  const medicalVisits = useMemo(() => {
    const raw = Array.isArray(ficha?.citas_medicas) ? ficha.citas_medicas : [];
    return raw
      .map((c: any, idx: number) => ({
        kind: "med" as const,
        idx,
        title: c.titulo || (isEs ? "Cita médica" : "Medical visit"),
        date: String(c.fecha || "").slice(0, 10),
        hora: c.hora || "09:30 AM",
        lugar: c.lugar || "",
        medico: c.medico || "",
        notas: c.notas || "",
        asistencia: c.asistencia || "pendiente",
        source: c.source || "manual",
        isGoogle: c.source === "google",
        gcalOwnerId: c.gcalOwnerId,
        htmlLink: c.htmlLink || "",
        ownerRole:
          c.source === "google"
            ? caregiver?.id && Number(c.gcalOwnerId || 0) === Number(caregiver.id)
              ? ("cuidador" as const)
              : ("paciente" as const)
            : ("paciente" as const),
        sub: `${c.hora || ""}${c.hora && c.lugar ? " · " : ""}${c.lugar || ""}`.trim(),
      }))
      .sort((a: any, b: any) => a.date.localeCompare(b.date));
  }, [ficha, isEs]);

  const activeBookings = useMemo(() => {
    return (healerSessions || [])
      .filter((s: any) => s.estado_cita !== "cancelada" && s.estado_cita !== "completada")
      .map((s: any) => {
        const raw = String(s.fecha_sesion || "");
        const parsedDate = raw ? new Date(raw) : null;
        const hasValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
        const date = hasValidDate ? parsedDate.toLocaleDateString("en-CA") : raw.slice(0, 10);
        const hora = hasValidDate
          ? parsedDate.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          })
          : raw.includes("T")
            ? raw.slice(11, 16)
            : "18:00";
        const rawLoc = String(s.enlace_o_lugar || "");
        const confirmedByHealer = /\[CONFIRMADA\]/i.test(rawLoc);
        const circleMatch = rawLoc.match(/^\[CIRCLE:(\d+)\]\s*/);
        const isCircle = Boolean(circleMatch) || /circle|círculo/i.test(rawLoc);
        const circleId = circleMatch ? Number(circleMatch[1]) : undefined;
        const cleanLoc = rawLoc
          .replace(/^\[CIRCLE:\d+\]\s*/i, "")
          .replace(/^\[CONFIRMADA\]\s*/i, "");
        const [cleanTitle, extractedLink] = cleanLoc.split(" | ");
        const healerMessage =
          s.estado_cita !== "completada" ? String(s.recomendaciones_dadas || "").trim() : "";
        const hProf = (healers || []).find(
          (h: any) => Number(h.sanador_usuario_id) === Number(s.sanador_usuario_id)
        );
        const rawSpec = String(hProf?.especialidad || "");
        const healerName =
          hProf?.healerName || rawSpec.split("·")[0].trim() || (isEs ? "Sanador" : "Healer");
        const healerSpecialty = rawSpec.includes("·")
          ? rawSpec.split("·").slice(1).join("·").trim()
          : rawSpec;
        const healerAvatar = String(hProf?.imagen_url || "");
        return {
          kind: "ses" as const,
          sessionId: s.id,
          isCircle,
          circleId,
          confirmedByHealer,
          healerMessage,
          ownerRole:
            s.asistente_rol === "ambos" ||
              s.asistente_rol === "cuidador" ||
              s.asistente_rol === "paciente"
              ? (s.asistente_rol as "ambos" | "cuidador" | "paciente")
              : ("paciente" as const),
          healerUserId: Number(s.sanador_usuario_id || 0),
          healerName,
          healerSpecialty,
          healerAvatar,
          startMs: hasValidDate && parsedDate ? parsedDate.getTime() : null,
          title: cleanTitle || (isEs ? "Sesión Love Heals" : "Love Heals Session"),
          date,
          hora,
          modalidad: s.modalidad || "online",
          gratis: Boolean(s.es_sesion_gratuita_mensual),
          zoomUrl: (extractedLink || "").trim() || s.zoom_url || "",
          sub:
            s.modalidad === "presencial"
              ? "Honolulu, O'ahu"
              : isCircle
                ? isEs
                  ? "Encuentro en vivo"
                  : "Live gathering"
                : isEs
                  ? "Sala en vivo"
                  : "Live room",
        };
      })
      .sort((a: any, b: any) => a.date.localeCompare(b.date));
  }, [healerSessions, isEs]);

  const listaMedicamentos = useMemo(() => {
    const raw = Array.isArray(ficha?.medicamentos_y_horarios) ? ficha.medicamentos_y_horarios : [];
    return raw.map((m: any, idx: number) => ({
      index: idx,
      id: m.id ?? idx,
      nombre: m.nombre,
      dosis: m.dosis || "",
      horario: m.horario || "08:00 AM",
      horarios: Array.isArray(m.horarios) && m.horarios.length > 0 ? m.horarios : [m.horario || "08:00 AM"],
      frecuencia: (m.frecuencia || "1x") as "1x" | "cada_12h" | "cada_8h" | "cada_6h" | "sos",
      repeticion: (m.repeticion || "todos") as "todos" | "dias_semana" | "por_dias",
      dias_semana: Array.isArray(m.dias_semana) ? m.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      duracion_dias: m.duracion_dias ?? null,
      fecha_inicio: m.fecha_inicio || todayKey(),
      indicaciones: m.indicaciones || "",
    }));
  }, [ficha]);

  const listaSuplementos = useMemo(() => {
    const raw = Array.isArray(ficha?.suplementos) ? ficha.suplementos : [];
    return raw.map((s: any, idx: number) => ({
      index: idx,
      id: s.id ?? idx,
      nombre: s.nombre,
      dosis: s.dosis || "",
      horario: s.horario || "01:00 PM",
      horarios: Array.isArray(s.horarios) && s.horarios.length > 0 ? s.horarios : [s.horario || "01:00 PM"],
      frecuencia: (s.frecuencia || "1x") as "1x" | "cada_12h" | "cada_8h" | "cada_6h" | "sos",
      repeticion: (s.repeticion || "todos") as "todos" | "dias_semana" | "por_dias",
      dias_semana: Array.isArray(s.dias_semana) ? s.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      duracion_dias: s.duracion_dias ?? null,
      fecha_inicio: s.fecha_inicio || todayKey(),
      indicaciones: s.indicaciones || "",
    }));
  }, [ficha]);

  const listaMovimientos = useMemo(() => {
    const raw =
      Array.isArray(bodyMovements) && bodyMovements.length > 0
        ? bodyMovements
        : Array.isArray(ficha?.bienestar_diario?._body_movements)
          ? ficha.bienestar_diario._body_movements
          : [];
    return raw.map((mv: any, idx: number) => ({
      index: idx,
      id: mv.id ?? idx,
      nombre: mv.nombre,
      dosis: mv.dosis || "",
      horario: mv.horario || "09:00 AM",
      horarios: Array.isArray(mv.horarios) && mv.horarios.length > 0 ? mv.horarios : [mv.horario || "09:00 AM"],
      frecuencia: (mv.frecuencia || "1x") as "1x" | "cada_12h" | "cada_8h" | "cada_6h" | "sos",
      repeticion: (mv.repeticion || "todos") as "todos" | "dias_semana" | "por_dias",
      dias_semana: Array.isArray(mv.dias_semana) ? mv.dias_semana : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      duracion_dias: mv.duracion_dias ?? null,
      fecha_inicio: mv.fecha_inicio || todayKey(),
      indicaciones: mv.indicaciones || "",
    }));
  }, [bodyMovements, ficha]);

  /* Sólo citas y sesiones en el calendario (cero medicinas) */
  const selectedDayEvents = useMemo(() => {
    const list = (eventsByDay[selectedDay] || []).filter(
      (ev: any) => ev.kind === "med" || ev.kind === "ses"
    );
    if (audienceVariant !== "cuidador") {
      return list;
    }
    return list.filter((ev: any) => {
      const owner = ev.ownerRole || "paciente";
      if (caregiverEventFilter === "paciente") {
        return owner === "paciente" || owner === "ambos";
      }
      return owner === "cuidador" || owner === "ambos";
    });
  }, [eventsByDay, selectedDay, audienceVariant, caregiverEventFilter]);

  const nextMed = medicalVisits.find((v: any) => v.date >= todayKey()) || medicalVisits[0];
  const nextSes = activeBookings.find((b: any) => b.date >= todayKey()) || activeBookings[0];

  const [showAllEventsModal, setShowAllEventsModal] = useState(false);
  const [eventsModalTab, setEventsModalTab] = useState<"upcoming" | "past">("upcoming");

  useEffect(() => {
    if (!showAllEventsModal || typeof document === "undefined") return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [showAllEventsModal]);

  /* Todos los eventos próximos desde hoy agrupados por día (siempre visibles sin depender de selectedDay) */
  const allFutureGrouped = useMemo(() => {
    const today = todayKey();
    const allEvents = [...medicalVisits, ...activeBookings].filter((ev: any) => {
      if (!ev.date || ev.date < today) return false;
      if (ev.date === today && typeof ev.startMs === "number") {
        if (nowMs >= ev.startMs + 60 * 60_000) return false;
      }
      if (audienceVariant === "cuidador") {
        const owner = ev.ownerRole || "paciente";
        if (caregiverEventFilter === "paciente") {
          return owner === "paciente" || owner === "ambos";
        }
        return owner === "cuidador" || owner === "ambos";
      }
      return true;
    });
    const sorted = [...allEvents].sort((a: any, b: any) => {
      const cmp = a.date.localeCompare(b.date);
      if (cmp !== 0) return cmp;
      return String(a.hora || "").localeCompare(String(b.hora || ""));
    });
    const groups: { date: string; events: any[] }[] = [];
    for (const ev of sorted) {
      const last = groups[groups.length - 1];
      if (last && last.date === ev.date) {
        last.events.push(ev);
      } else {
        groups.push({ date: ev.date, events: [ev] });
      }
    }
    return groups;
  }, [medicalVisits, activeBookings, nowMs, audienceVariant, caregiverEventFilter]);

  /* Historial de eventos pasados agrupados por día (para la pestaña Historial en el modal) */
  const allPastGrouped = useMemo(() => {
    const today = todayKey();
    const allEvents = [...medicalVisits, ...activeBookings].filter((ev: any) => {
      if (!ev.date) return false;
      const isPastToday =
        ev.date === today &&
        typeof ev.startMs === "number" &&
        nowMs >= ev.startMs + 60 * 60_000;
      if (ev.date > today || (ev.date === today && !isPastToday)) return false;
      if (audienceVariant === "cuidador") {
        const owner = ev.ownerRole || "paciente";
        if (caregiverEventFilter === "paciente") {
          return owner === "paciente" || owner === "ambos";
        }
        return owner === "cuidador" || owner === "ambos";
      }
      return true;
    });
    const sorted = [...allEvents].sort((a: any, b: any) => {
      const cmp = b.date.localeCompare(a.date);
      if (cmp !== 0) return cmp;
      return String(a.hora || "").localeCompare(String(b.hora || ""));
    });
    const groups: { date: string; events: any[] }[] = [];
    for (const ev of sorted) {
      const last = groups[groups.length - 1];
      if (last && last.date === ev.date) {
        last.events.push(ev);
      } else {
        groups.push({ date: ev.date, events: [ev] });
      }
    }
    return groups;
  }, [medicalVisits, activeBookings, nowMs, audienceVariant, caregiverEventFilter]);

  const upcomingGrouped = allFutureGrouped;

  const getDateBadgeHeaderCls = (events: any[]) => {
    const hasMedEv = events.some((ev) => ev.kind === "med");
    const hasSesEv = events.some((ev) => ev.kind !== "med");
    if (hasMedEv && hasSesEv) {
      return "bg-gradient-to-r from-[#0e32f0] to-[#ec3657] text-white";
    }
    if (hasMedEv) {
      return "bg-[#0e32f0] text-white";
    }
    if (events.some((ev) => ev.isCircle)) {
      return "bg-[#4c0eb3] text-white";
    }
    return "bg-[#ec3657] text-white";
  };

  const daysUntilLabel = (dateStr: string) => {
    const today = new Date(`${todayKey()}T00:00:00`);
    const target = new Date(`${dateStr}T00:00:00`);
    const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 0) return t("Hoy", "Today");
    if (diff === 1) return t("Mañana", "Tomorrow");
    return isEs ? `En ${diff} días` : `In ${diff} days`;
  };

  const MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
  const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmtBadgeDate = (dateStr: string) => {
    if (!dateStr || dateStr.length < 10) return dateStr || "--";
    const day = Number(dateStr.slice(8, 10));
    const mIdx = Number(dateStr.slice(5, 7)) - 1;
    const mName = (isEs ? MONTHS_ES : MONTHS_EN)[mIdx] || "";
    return isEs ? `${day} ${mName}` : `${mName} ${day}`;
  };

  /* Generación de días del calendario mensual */
  const calendarDays = useMemo(() => {
    const first = new Date(viewDate.y, viewDate.m, 1);
    const totalDays = new Date(viewDate.y, viewDate.m + 1, 0).getDate();
    const startOffset = (first.getDay() + 6) % 7; // Lunes = 0
    const cells: { key: string; day: number }[] = [];
    for (let i = 0; i < startOffset; i++) cells.push({ key: `empty-${i}`, day: 0 });
    for (let d = 1; d <= totalDays; d++) {
      const mm = String(viewDate.m + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ key: `${viewDate.y}-${mm}-${dd}`, day: d });
    }
    return cells;
  }, [viewDate]);

  const monthLabel = useMemo(() => {
    const d = new Date(viewDate.y, viewDate.m, 1);
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", { month: "long", year: "numeric" });
  }, [viewDate, isEs]);

  const weekHeaders = isEs
    ? ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
    : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const openDetail = (ev: any) => {
    setDetailEvent(ev);
    setRescheduleDate(ev.date || todayKey());
    setRescheduleTime(ev.hora?.replace(" HST", "") || "10:00 AM");
    setRescheduleError("");
    setRescheduleOverlap(null);
    setIsRescheduling(false);
    setSavingDetail(false);
    setConfirmDeleteEvent(false);
    setCopiedZoom(false);
  };

  const to24hTime = (raw: string): string => {
    const clean = (raw || "").trim().toUpperCase();
    const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (match12) {
      let hh = Number(match12[1]);
      const mm = match12[2];
      const ap = match12[3];
      if (ap === "PM" && hh < 12) hh += 12;
      if (ap === "AM" && hh === 12) hh = 0;
      return `${String(hh).padStart(2, "0")}:${mm}`;
    }
    const match24 = clean.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      return `${match24[1].padStart(2, "0")}:${match24[2]}`;
    }
    return "08:00";
  };

  const from24hTo12h = (raw24: string): string => {
    const m = (raw24 || "").trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return "08:00 AM";
    const h24 = Number(m[1]) % 24;
    const min = m[2];
    const ap = h24 >= 12 ? "PM" : "AM";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, "0")}:${min} ${ap}`;
  };

  const parse12hParts = (raw: string): { hour: string; minute: string; period: "AM" | "PM" } => {
    const clean = (raw || "08:00 AM").trim().toUpperCase();
    const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (m12) {
      const h = Math.min(12, Math.max(1, Number(m12[1])));
      return {
        hour: String(h).padStart(2, "0"),
        minute: m12[2],
        period: m12[3] === "PM" ? "PM" : "AM",
      };
    }
    const t24 = to24hTime(raw);
    return parse12hParts(from24hTo12h(t24));
  };

  const DEFAULT_DOSE_TIMES: Record<number, string[]> = {
    1: ["08:00 AM"],
    2: ["08:00 AM", "08:00 PM"],
    3: ["08:00 AM", "02:00 PM", "08:00 PM"],
    4: ["08:00 AM", "12:00 PM", "04:00 PM", "08:00 PM"],
    5: ["07:00 AM", "10:00 AM", "01:00 PM", "04:00 PM", "07:00 PM"],
    6: ["06:00 AM", "09:00 AM", "12:00 PM", "03:00 PM", "06:00 PM", "09:00 PM"],
  };

  const getDoseCount = (freq: string): number => {
    if (freq === "sos") return 0;
    if (freq === "cada_12h") return 2;
    if (freq === "cada_8h") return 3;
    if (freq === "cada_6h") return 4;
    const m = String(freq || "").match(/^(\d)x$/);
    return m ? Math.min(6, Math.max(1, Number(m[1]))) : 1;
  };

  const DOSE_ORDINALS_ES = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta"];
  const DOSE_ORDINALS_EN = ["First", "Second", "Third", "Fourth", "Fifth", "Sixth"];

  const getDayMoment = (time12: string) => {
    const h = Number(to24hTime(time12).split(":")[0]);
    if (h >= 5 && h < 12) return { es: "Mañana", en: "Morning", icon: Sunrise, bg: "bg-[#FFF5B8]", text: "text-[#7A5D00]" };
    if (h >= 12 && h < 18) return { es: "Tarde", en: "Afternoon", icon: Sun, bg: "bg-[#FFE0D2]", text: "text-[#B4532A]" };
    return { es: "Noche", en: "Night", icon: Moon, bg: "bg-[#E7E3FF]", text: "text-[#5648B8]" };
  };

  const computeDoseTimes = (firstTime: string, freq: string): string[] => {
    if (freq === "sos") return [t("Según síntoma", "As needed")];
    const count = getDoseCount(freq);
    if (/^\dx$/.test(freq)) {
      const base = [...(DEFAULT_DOSE_TIMES[count] || DEFAULT_DOSE_TIMES[1])];
      if (firstTime && count === 1) base[0] = firstTime;
      return base;
    }
    const clean = (firstTime || "08:00 AM").trim().toUpperCase();
    const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    let startHour = 8;
    let startMin = "00";
    if (m12) {
      let hh = Number(m12[1]);
      startMin = m12[2];
      if (m12[3] === "PM" && hh < 12) hh += 12;
      if (m12[3] === "AM" && hh === 12) hh = 0;
      startHour = hh;
    } else {
      const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
      if (m24) {
        startHour = Number(m24[1]) % 24;
        startMin = m24[2];
      }
    }
    const fmt12 = (h24: number) => {
      const h = ((h24 % 24) + 24) % 24;
      const ap = h >= 12 ? "PM" : "AM";
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return `${String(h12).padStart(2, "0")}:${startMin} ${ap}`;
    };
    if (freq === "cada_12h") return [fmt12(startHour), fmt12(startHour + 12)];
    if (freq === "cada_8h") return [fmt12(startHour), fmt12(startHour + 8), fmt12(startHour + 16)];
    if (freq === "cada_6h") return [fmt12(startHour), fmt12(startHour + 6), fmt12(startHour + 12), fmt12(startHour + 18)];
    return [fmt12(startHour)];
  };

  const WEEK_DAYS_META = [
    { id: "lun", shortEs: "L", shortEn: "M", labelEs: "Lun", labelEn: "Mon", jsDay: 1 },
    { id: "mar", shortEs: "M", shortEn: "T", labelEs: "Mar", labelEn: "Tue", jsDay: 2 },
    { id: "mie", shortEs: "X", shortEn: "W", labelEs: "Mié", labelEn: "Wed", jsDay: 3 },
    { id: "jue", shortEs: "J", shortEn: "T", labelEs: "Jue", labelEn: "Thu", jsDay: 4 },
    { id: "vie", shortEs: "V", shortEn: "F", labelEs: "Vie", labelEn: "Fri", jsDay: 5 },
    { id: "sab", shortEs: "S", shortEn: "S", labelEs: "Sáb", labelEn: "Sat", jsDay: 6 },
    { id: "dom", shortEs: "D", shortEn: "S", labelEs: "Dom", labelEn: "Sun", jsDay: 0 },
  ];

  const isMedDueToday = (item: any): boolean => {
    if (item.repeticion === "dias_semana" && Array.isArray(item.dias_semana)) {
      const todayJs = new Date().getDay();
      const todayId = WEEK_DAYS_META.find((d) => d.jsDay === todayJs)?.id || "lun";
      return item.dias_semana.includes(todayId);
    }
    if (item.repeticion === "por_dias" && item.duracion_dias && item.fecha_inicio) {
      const start = new Date(`${item.fecha_inicio}T00:00:00`);
      const now = new Date(`${todayKey()}T00:00:00`);
      const elapsed = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return elapsed >= 0 && elapsed < Number(item.duracion_dias);
    }
    return true;
  };

  const formatScheduleSummary = (item: any): string => {
    const count = getDoseCount(item.frecuencia || "1x");
    const freqLabel =
      item.frecuencia === "sos"
        ? t("Según síntoma", "As needed")
        : count === 1
          ? t("1 vez al día", "Once daily")
          : t(`${count} veces al día`, `${count} times a day`);
    if (item.repeticion === "dias_semana" && Array.isArray(item.dias_semana)) {
      const names = WEEK_DAYS_META.filter((d) => item.dias_semana.includes(d.id)).map((d) =>
        isEs ? d.labelEs : d.labelEn
      );
      return `${freqLabel} · ${names.join(", ")}`;
    }
    if (item.repeticion === "por_dias" && item.duracion_dias) {
      return `${freqLabel} · ${t(`Por ${item.duracion_dias} días`, `For ${item.duracion_dias} days`)}`;
    }
    return `${freqLabel} · ${t("Todos los días", "Every day")}`;
  };

  /** Horarios actuales del formulario: los que eligió la persona, o los sugeridos si aún no ha elegido. */
  const getModalDoseTimes = (): string[] => {
    if (medModal.frecuencia === "sos") return [t("Según síntoma", "As needed")];
    const count = getDoseCount(medModal.frecuencia);
    const chosen = Array.isArray(medModal.horarios) ? medModal.horarios : [];
    const defaults = DEFAULT_DOSE_TIMES[count] || DEFAULT_DOSE_TIMES[1];
    return Array.from({ length: count }, (_, i) => chosen[i] || (i === 0 && count === 1 ? medModal.horario : "") || defaults[i]);
  };

  const sortTimes12 = (arr: string[]) =>
    [...arr].sort((a, b) => to24hTime(a).localeCompare(to24hTime(b)));

  const handleSaveMed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medModal.nombre.trim() || savingMed) return;
    if (medModal.repeticion === "dias_semana" && medModal.dias_semana.length === 0) {
      return;
    }
    const rawTimes = getModalDoseTimes();
    if (medModal.frecuencia !== "sos" && new Set(rawTimes.map(to24hTime)).size !== rawTimes.length) {
      return;
    }
    setSavingMed(true);
    const horarios = medModal.frecuencia === "sos" ? rawTimes : sortTimes12(rawTimes);
    const payload = {
      index: medModal.index,
      nombre: medModal.nombre.trim(),
      dosis:
        medModal.dosis.trim() ||
        (medModal.kind === "mov" ? t("15 min", "15 min") : t("1 dosis", "1 dose")),
      horario: horarios[0] || "08:00 AM",
      horarios,
      frecuencia: medModal.frecuencia === "sos" ? "sos" : `${getDoseCount(medModal.frecuencia)}x`,
      repeticion: medModal.repeticion,
      dias_semana:
        medModal.repeticion === "dias_semana" && medModal.dias_semana.length > 0
          ? medModal.dias_semana
          : ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
      duracion_dias: medModal.repeticion === "por_dias" ? Number(medModal.duracion_dias || 5) : null,
      indicaciones: medModal.indicaciones.trim(),
    };
    setMedModal((prev) => ({ ...prev, open: false }));
    if (medModal.isEditing && medModal.index !== undefined) {
      const updAction =
        medModal.kind === "med"
          ? "update_medication"
          : medModal.kind === "supp"
            ? "update_supplement"
            : "update_body_movement";
      await runAction(
        updAction,
        payload,
        t("Actualizado en tus recordatorios", "Updated in your reminders")
      );
    } else {
      const addAction =
        medModal.kind === "med"
          ? "add_medication"
          : medModal.kind === "supp"
            ? "add_supplement"
            : "add_body_movement";
      await runAction(
        addAction,
        payload,
        t("Agregado a tus recordatorios", "Added to your reminders")
      );
    }
    setSavingMed(false);
  };

  const isCategoryLockedToday = (kind: "med" | "supp" | "mov") => {
    const list =
      kind === "med"
        ? listaMedicamentos
        : kind === "supp"
          ? listaSuplementos
          : listaMovimientos;
    const dueItems = list.filter(isMedDueToday);
    if (dueItems.length === 0) return false;
    return dueItems.every((it: any) => {
      const hrs: string[] = Array.isArray(it.horarios) && it.horarios.length > 0 ? it.horarios : [it.horario];
      return hrs.every((_, idx) =>
        hrs.length === 1
          ? Boolean(todayHabits[`${kind}-${it.id}-${idx}`] ?? todayHabits[`${kind}-${it.id}`])
          : Boolean(todayHabits[`${kind}-${it.id}-${idx}`])
      );
    });
  };

  const toggleDoseToday = (kind: "med" | "supp" | "mov", item: any, doseIdx: number) => {
    const horarios: string[] = Array.isArray(item.horarios) && item.horarios.length > 0 ? item.horarios : [item.horario];
    const slotKey = `${kind}-${item.id}-${doseIdx}`;
    const mainKey = `${kind}-${item.id}`;
    const currentTaken =
      horarios.length === 1
        ? Boolean(todayHabits[slotKey] ?? todayHabits[mainKey])
        : Boolean(todayHabits[slotKey]);
    if (currentTaken && isCategoryLockedToday(kind)) {
      return;
    }
    const nextTaken = !currentTaken;
    const patchHabits: Record<string, boolean> = { [slotKey]: nextTaken };
    const allDone = horarios.every((_, idx) =>
      idx === doseIdx ? nextTaken : Boolean(todayHabits[`${kind}-${item.id}-${idx}`])
    );
    patchHabits[mainKey] = allDone;
    if (nextTaken) {
      const list =
        kind === "med"
          ? listaMedicamentos
          : kind === "supp"
            ? listaSuplementos
            : listaMovimientos;
      const dueItems = list.filter(isMedDueToday);
      const willCompleteCategory =
        dueItems.length > 0 &&
        dueItems.every((it: any) => {
          const hrs: string[] = Array.isArray(it.horarios) && it.horarios.length > 0 ? it.horarios : [it.horario];
          return hrs.every((_, idx) => {
            const k = `${kind}-${it.id}-${idx}`;
            if (k === slotKey) return true;
            return hrs.length === 1
              ? Boolean(todayHabits[k] ?? todayHabits[`${kind}-${it.id}`])
              : Boolean(todayHabits[k]);
          });
        });
      if (willCompleteCategory) {
        const lockKey =
          kind === "med"
            ? "logro_medicinas_hoy"
            : kind === "supp"
              ? "logro_suplementos_hoy"
              : "logro_movimientos_hoy";
        patchHabits[lockKey] = true;
      }
    }
    updateDaily({ habits: patchHabits });
  };

  const handleDeleteMed = async () => {
    if (!deleteConfirm) return;
    const delAction =
      deleteConfirm.kind === "med"
        ? "delete_medication"
        : deleteConfirm.kind === "supp"
          ? "delete_supplement"
          : "delete_body_movement";
    await runAction(
      delAction,
      { index: deleteConfirm.index },
      t("Registro eliminado", "Entry removed")
    );
    setDeleteConfirm(null);
  };

  const todayStr = todayKey();
  const isCaregiverView = audienceVariant === "cuidador";
  const patientInitials = (patientName || (isEs ? "Paciente" : "Patient"))
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <main className="mt-6 space-y-6 pb-12 font-sans text-[#1E192B]">
      {/* ===================== BARRA SUPERIOR LIMPIA Y MODERNA ===================== */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#1E192B] sm:text-4xl">
            {patientName ? (
              <>
                {isEs ? "Tus recordatorios con " : "Your reminders with "}
                <span className="font-serif italic font-normal text-[#0e32f0]">
                  {patientName}
                </span>
              </>
            ) : (
              <>
                {isEs ? "Tus " : "Your "}
                <span className="font-serif italic font-normal text-[#ec3657]">
                  {isEs ? "recordatorios" : "reminders"}
                </span>
              </>
            )}
          </h2>
          <p className="mt-0.5 text-sm text-[#1E192B]/60">
            {patientName
              ? t(
                `Para que estés al día con ${patientName}: su agenda de citas y su botiquín organizados en un solo lugar.`,
                `To stay up to date with ${patientName}: her appointment schedule and medication kit in one place.`
              )
              : t(
                "Tu agenda de citas y tu botiquín organizados en un solo lugar.",
                "Your appointment schedule and medication kit in one place."
              )}
          </p>
        </div>

        {/* Selector de vistas + vínculo cuidador compacto */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center rounded-full bg-white p-1.5 shadow-xs ring-1 ring-[#1E192B]/5">
            <button
              type="button"
              onClick={() => setTab("calendario")}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition ${tab === "calendario"
                ? isCaregiverView
                  ? "bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] text-white shadow-[0_6px_16px_rgba(14, 50, 240,0.30)]"
                  : "bg-gradient-to-r from-[#ec3657] to-[#ec3657] text-white shadow-[0_6px_16px_rgba(236, 54, 87,0.32)]"
                : isCaregiverView
                  ? "text-[#1E192B]/65 hover:bg-[#FAF8F5] hover:text-[#4c0eb3]"
                  : "text-[#1E192B]/65 hover:bg-[#FAF8F5] hover:text-[#c42342]"
                }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              {t("Calendario y Citas", "Calendar & Visits")}
            </button>
            <button
              type="button"
              onClick={() => setTab("medicinas")}
              className={`flex items-center gap-2 rounded-full px-5 py-2 text-xs font-bold transition ${tab === "medicinas"
                ? isCaregiverView
                  ? "bg-gradient-to-r from-[#0e32f0] to-[#4c0eb3] text-white shadow-[0_6px_16px_rgba(42,92,53,0.28)]"
                  : "bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] text-white shadow-[0_6px_16px_rgba(14, 50, 240,0.28)]"
                : "text-[#1E192B]/65 hover:bg-[#FAF8F5] hover:text-[#0e32f0]"
                }`}
            >
              <Pill className="h-3.5 w-3.5" />
              {t("Botiquín y Horarios", "Meds & Times")}
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${tab === "medicinas" ? "bg-white/25 text-white" : "bg-[#FDECEF] text-[#c42342]"
                  }`}
              >
                {listaMedicamentos.length + listaSuplementos.length + listaMovimientos.length}
              </span>
            </button>
          </div>

        </div>
      </div>

      {/* ================================================================================= */}
      {/*  VISTA 1: BENTO DE CALENDARIO DE BOLITAS PASTEL + SCHEDULE DE TARJETAS DE COLOR   */}
      {/* ================================================================================= */}
      {tab === "calendario" && (
        <div className="space-y-6 animate-fade-in">
          <GoogleCalendarGate
            rol={audienceVariant || "paciente"}
            isEs={isEs}
            onSynced={() => {
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("lhe-refresh-dashboard"));
              }
            }}
            onOpenProfileSettings={goToTab ? () => goToTab("perfil") : undefined}
          >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
              {/* COLUMNA IZQUIERDA (7 cols): Calendario Protagonista */}
              <div className="flex lg:col-span-7">
                {/* Calendario de Bolitas Pastel Grande */}
                <div className="flex w-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5 sm:p-7">
                  {/* Cabecera Destacada del Mes */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E192B]/5 pb-5">
                    <div className="flex items-center gap-3">
                      <h3 className="font-serif text-3xl font-bold capitalize tracking-tight text-[#1E192B] sm:text-4xl">
                        {new Date(viewDate.y, viewDate.m, 1).toLocaleDateString(
                          isEs ? "es-ES" : "en-US",
                          { month: "long" }
                        )}
                      </h3>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-extrabold ${isCaregiverView
                          ? "bg-[#EEF2FF] text-[#4c0eb3]"
                          : "bg-[#FDECEF] text-[#c42342]"
                          }`}
                      >
                        {viewDate.y}
                      </span>
                    </div>

                    {/* Navegación rápida entre meses + botones < > */}
                    <div className="flex items-center gap-1 rounded-full bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/5">
                      <button
                        type="button"
                        onClick={() =>
                          setViewDate((p) =>
                            p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 }
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/65 transition hover:bg-white hover:text-[#c42342] hover:shadow-2xs"
                        aria-label={t("Mes anterior", "Previous month")}
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      {[-1, 0, 1].map((offset) => {
                        const d = new Date(viewDate.y, viewDate.m + offset, 1);
                        const shortM = d
                          .toLocaleDateString(isEs ? "es-ES" : "en-US", { month: "short" })
                          .replace(".", "");
                        const isCurrentView = offset === 0;
                        return (
                          <button
                            key={offset}
                            type="button"
                            onClick={() => setViewDate({ y: d.getFullYear(), m: d.getMonth() })}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${isCurrentView
                              ? isCaregiverView
                                ? "bg-[#0e32f0] text-white shadow-[0_4px_12px_rgba(14, 50, 240,0.35)]"
                                : "bg-[#ec3657] text-white shadow-[0_4px_12px_rgba(236, 54, 87,0.35)]"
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
                          setViewDate((p) =>
                            p.m === 11 ? { y: p.y + 1, m: 0 } : { y: p.y, m: p.m + 1 }
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full text-[#1E192B]/65 transition hover:bg-white hover:text-[#c42342] hover:shadow-2xs"
                        aria-label={t("Mes siguiente", "Next month")}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Días de la semana */}
                  <div className="mt-6 grid grid-cols-7 gap-1 text-center">
                    {weekHeaders.map((d) => (
                      <span key={d} className="text-xs font-bold uppercase tracking-wider text-[#1E192B]/40">
                        {d}
                      </span>
                    ))}
                  </div>

                  {/* Bolitas del mes más grandes y expresivas */}
                  <div className="mt-3 grid grid-cols-7 gap-y-2.5 place-items-center">
                    {calendarDays.map((cell) => {
                      if (cell.day === 0) return <span key={cell.key} className="h-11 w-11 sm:h-12 sm:w-12" />;
                      const mark = marks[cell.key];
                      const hasMed = Boolean(mark?.med);
                      const hasSes = Boolean(mark?.ses);
                      const isSelected = selectedDay === cell.key;
                      const isToday = todayStr === cell.key;
                      const dayEvs = isCaregiverView
                        ? (eventsByDay[cell.key] || []).filter(
                          (ev: any) => ev.kind === "med" || ev.kind === "ses"
                        )
                        : [];
                      const hasPatientEv =
                        isCaregiverView &&
                        dayEvs.some(
                          (ev: any) =>
                            (ev.ownerRole || "paciente") === "paciente" ||
                            ev.ownerRole === "ambos"
                        );
                      const hasCaregiverEv =
                        isCaregiverView &&
                        dayEvs.some(
                          (ev: any) =>
                            ev.ownerRole === "cuidador" || ev.ownerRole === "ambos"
                        );

                      let bubbleCls = "bg-[#FAF8F5] text-[#1E192B]/80 hover:bg-[#F0EAE0]";
                      if (isCaregiverView) {
                        if (hasPatientEv && hasCaregiverEv) {
                          bubbleCls = "bg-[#CBEFFF] text-[#115D78] font-bold";
                        } else if (hasPatientEv) {
                          bubbleCls = "bg-[#EDE4FF] text-[#5B35A3] font-bold";
                        } else if (hasCaregiverEv || hasMed || hasSes) {
                          bubbleCls = "bg-[#DBE4FF] text-[#4c0eb3] font-bold";
                        }
                      } else {
                        if (hasMed && hasSes) {
                          bubbleCls = "bg-[#CBEFFF] text-[#115D78] font-bold";
                        } else if (hasMed) {
                          bubbleCls = "bg-[#DBE4FF] text-[#4c0eb3] font-bold";
                        } else if (hasSes) {
                          bubbleCls = "bg-[#FAD4DC] text-[#c42342] font-bold";
                        }
                      }

                      if (isSelected) {
                        bubbleCls = isCaregiverView
                          ? "bg-gradient-to-br from-[#0e32f0] to-[#4c0eb3] text-white font-bold shadow-[0_6px_16px_rgba(22,96,100,0.35)] scale-105"
                          : "bg-gradient-to-br from-[#ec3657] to-[#c42342] text-white font-bold shadow-[0_6px_16px_rgba(201,74,106,0.35)] scale-105";
                      }

                      return (
                        <button
                          key={cell.key}
                          type="button"
                          onClick={() => {
                            setSelectedDay(cell.key);
                            const evsOnCell = (eventsByDay[cell.key] || []).filter(
                              (ev: any) => ev.kind === "med" || ev.kind === "ses"
                            );
                            if (evsOnCell.length === 1) {
                              openDetail(evsOnCell[0]);
                            } else if (evsOnCell.length > 1) {
                              setEventsModalTab(cell.key < todayStr ? "past" : "upcoming");
                              setShowAllEventsModal(true);
                            }
                          }}
                          className={`relative flex h-11 w-11 flex-col items-center justify-center rounded-full text-sm transition sm:h-12 sm:w-12 ${bubbleCls} ${isToday && !isSelected
                            ? isCaregiverView
                              ? "ring-2 ring-[#0e32f0]"
                              : "ring-2 ring-[#ec3657]"
                            : ""
                            }`}
                        >
                          {hasPatientEv && (
                            <span
                              className={`absolute -right-1 -top-1 rounded-full px-1 text-[8px] font-extrabold leading-[14px] shadow-2xs ${isSelected
                                ? "bg-white text-[#4c0eb3]"
                                : "bg-[#6D4AFF] text-white"
                                }`}
                            >
                              {patientInitials}
                            </span>
                          )}
                          <span>{cell.day}</span>
                          {(hasMed || hasSes) && (
                            <span className="mt-0.5 flex gap-0.5">
                              {hasMed && (
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${isSelected
                                    ? "bg-[#DBE4FF]"
                                    : isCaregiverView && hasPatientEv
                                      ? "bg-[#6D4AFF]"
                                      : "bg-[#0e32f0]"
                                    }`}
                                />
                              )}
                              {hasSes && (
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${isSelected
                                    ? "bg-[#FAD4DC]"
                                    : isCaregiverView && hasPatientEv
                                      ? "bg-[#6D4AFF]"
                                      : "bg-[#ec3657]"
                                    }`}
                                />
                              )}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Leyenda limpia de bolitas */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#1E192B]/5 pt-4 text-xs font-semibold text-[#1E192B]/65">
                    {isCaregiverView ? (
                      <>
                        <span className="flex items-center gap-2">
                          <span className="inline-flex h-4 min-w-[20px] items-center justify-center rounded-full bg-[#6D4AFF] px-1 text-[9px] font-extrabold text-white">
                            {patientInitials}
                          </span>
                          {patientName || t("Paciente", "Patient")}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-3.5 w-3.5 rounded-full bg-[#DBE4FF]" />
                          {t("Míos", "Mine")}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-3.5 w-3.5 rounded-full bg-[#0e32f0]" />
                          {t("Seleccionado", "Selected")}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="flex items-center gap-2">
                          <span className="h-3.5 w-3.5 rounded-full bg-[#DBE4FF]" />
                          {t("Cita médica", "Medical visit")}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-3.5 w-3.5 rounded-full bg-[#FAD4DC]" />
                          {t("Sanador / Círculo", "Healer / Circle")}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-3.5 w-3.5 rounded-full bg-[#ec3657]" />
                          {t("Seleccionado", "Selected")}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA (5 cols): Agenda del día a la misma altura que el calendario */}
              <div className="flex lg:col-span-5">
                <div className="flex w-full flex-col rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#1E192B]/5">
                  {/* Header del Schedule */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                        {t("Tu agenda", "Your schedule")}
                      </span>
                      <h3 className="text-xl font-bold text-[#1E192B]">
                        {t("Próximas citas", "Upcoming visits")}
                      </h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openSheet("add-cita", {
                            fecha: selectedDay >= todayStr ? selectedDay : todayStr,
                            hora: "09:30 AM",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(14, 50, 240,0.28)] transition hover:brightness-105 active:scale-95"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {t("Nueva cita", "New visit")}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openSheet("book", {
                            healer: String(healers[0]?.id ?? ""),
                            modalidad: "online",
                            fecha: selectedDay >= todayStr ? selectedDay : todayStr,
                            gratis: "1",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-4 py-2 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/25 transition hover:bg-[#ec3657] hover:text-white active:scale-95"
                      >
                        <CalendarHeart className="h-3.5 w-3.5" />
                        {t("Sanador", "Healer")}
                      </button>
                    </div>
                  </div>

                  {/* Próximos eventos estilo Notion */}
                  <div className="mt-4">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                        <Calendar className="h-3.5 w-3.5 text-[#1E192B]/45" />
                        {t("Próximos eventos", "Upcoming events")}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEventsModalTab("upcoming");
                          setShowAllEventsModal(true);
                        }}
                        className="text-[11px] font-bold text-[#0e32f0] hover:underline"
                      >
                        {t("Todos los eventos →", "All events →")}
                      </button>
                    </div>

                    {upcomingGrouped.length === 0 ? (
                      <div className="rounded-2xl bg-[#FAF8F5] px-4 py-4 text-center">
                        <p className="text-xs font-semibold text-[#1E192B]/65">
                          {t("Sin próximos eventos agendados 🌿", "No upcoming events scheduled 🌿")}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#1E192B]/45">
                          {t(
                            "Usa «+ Nueva cita» o «Sanador» para agendar.",
                            "Use «+ New visit» or «Healer» to schedule."
                          )}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {upcomingGrouped.slice(0, 3).map((grp) => {
                          const dObj = new Date(`${grp.date}T12:00:00`);
                          const wdShort = Number.isNaN(dObj.getTime())
                            ? ""
                            : dObj
                              .toLocaleDateString(isEs ? "es-CO" : "en-US", { weekday: "short" })
                              .replace(".", "")
                              .toUpperCase()
                              .slice(0, 3);
                          const dayNum = grp.date.split("-")[2]?.replace(/^0/, "") || "";
                          const badgeHeaderCls = getDateBadgeHeaderCls(grp.events);

                          return (
                            <div key={grp.date} className="flex items-start gap-3">
                              {/* Badge de fecha estilo Notion con encabezado a color */}
                              <button
                                type="button"
                                onClick={() => {
                                  const [yy, mm] = grp.date.split("-").map(Number);
                                  if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                                  setSelectedDay(grp.date);
                                }}
                                className="w-11 shrink-0 overflow-hidden rounded-xl border border-[#1E192B]/10 bg-white text-center shadow-2xs transition hover:scale-105"
                              >
                                <div className={`py-0.5 text-[9.5px] font-bold tracking-wide ${badgeHeaderCls}`}>
                                  {wdShort}
                                </div>
                                <div className="py-1 text-sm font-extrabold leading-none text-[#1E192B]">
                                  {dayNum}
                                </div>
                              </button>

                              {/* Lista de eventos de ese día con barra vertical de color */}
                              <div className="min-w-0 flex-1 space-y-1">
                                {grp.events.map((ev: any, idx: number) => {
                                  const isMed = ev.kind === "med";
                                  const barColor = isMed
                                    ? "bg-[#0e32f0]"
                                    : ev.isCircle
                                      ? "bg-[#4c0eb3]"
                                      : "bg-[#ec3657]";
                                  return (
                                    <button
                                      key={`${grp.date}-${idx}`}
                                      type="button"
                                      onClick={() => {
                                        const [yy, mm] = grp.date.split("-").map(Number);
                                        if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                                        setSelectedDay(grp.date);
                                        openDetail(ev);
                                      }}
                                      className="group flex w-full items-stretch gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-[#FAF8F5]"
                                    >
                                      <span className={`w-[3px] shrink-0 rounded-full ${barColor}`} />
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-[13px] font-semibold text-[#1E192B] group-hover:text-[#0e32f0]">
                                          {ev.title}
                                        </p>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#1E192B]/55">
                                          <span>
                                            {grp.date.slice(0, 7) !== todayStr.slice(0, 7)
                                              ? `${fmtBadgeDate(grp.date)} · `
                                              : ""}
                                            {ev.hora || "09:30 AM"}
                                          </span>
                                          {(ev.lugar || (ev.sub && ev.sub !== (ev.hora || "09:30 AM"))) && (
                                            <span className="truncate">
                                              · {ev.lugar || ev.sub}
                                            </span>
                                          )}
                                          {ev.isGoogle && (
                                            <span className="rounded-full bg-[#EEF2FF] px-1.5 py-0.2 text-[9.5px] font-bold text-[#0e32f0]">
                                              Google
                                            </span>
                                          )}
                                          {audienceVariant === "cuidador" && ev.ownerRole && (
                                            <span className="rounded-full bg-[#FAF8F5] px-1.5 py-0.2 text-[9.5px] font-bold text-[#1E192B]/65">
                                              {ev.ownerRole === "cuidador"
                                                ? t("Cuidador", "Caregiver")
                                                : ev.ownerRole === "ambos"
                                                  ? t("Ambos", "Both")
                                                  : patientName || t("Paciente", "Patient")}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}

                        {upcomingGrouped.length > 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              setEventsModalTab("upcoming");
                              setShowAllEventsModal(true);
                            }}
                            className="inline-flex items-center gap-1.5 pl-1 text-xs font-semibold text-[#0e32f0] transition hover:underline"
                          >
                            <span>↓</span>
                            <span>
                              {t(
                                `Ver todos (${upcomingGrouped.length - 3} días más)`,
                                `View all (${upcomingGrouped.length - 3} more days)`
                              )}
                            </span>
                          </button>
                        )}
                      </div>
                    )
                    }
                  </div>

                  {/* Cuidados pendientes de hoy (Medicamentos, Suplementos, Movimientos, Hidratación y Sueño) */}
                  {(() => {
                    const isItemDueOnDay = (item: any, dayStr: string): boolean => {
                      if (item.repeticion === "dias_semana" && Array.isArray(item.dias_semana)) {
                        const dObj = new Date(`${dayStr}T12:00:00`);
                        const dayJs = Number.isNaN(dObj.getTime()) ? new Date().getDay() : dObj.getDay();
                        const dayId = WEEK_DAYS_META.find((d) => d.jsDay === dayJs)?.id || "lun";
                        return item.dias_semana.includes(dayId);
                      }
                      if (item.repeticion === "por_dias" && item.duracion_dias && item.fecha_inicio) {
                        const start = new Date(`${item.fecha_inicio}T00:00:00`);
                        const target = new Date(`${dayStr}T00:00:00`);
                        const elapsed = Math.floor((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                        return elapsed >= 0 && elapsed < Number(item.duracion_dias);
                      }
                      return true;
                    };

                    const safeWaterGoal = Math.max(4, waterGoal || 8);
                    const safeSleepGoal = Math.max(4, sleepGoal || 8);
                    const sleepVal = typeof sleep === "number" ? sleep : 0;

                    const dayRoutines = [
                      ...listaMedicamentos.map((m: any) => ({ ...m, _kind: "med" as const })),
                      ...listaSuplementos.map((s: any) => ({ ...s, _kind: "supp" as const })),
                      ...listaMovimientos.map((mv: any) => ({ ...mv, _kind: "mov" as const })),
                    ].filter((it) => isItemDueOnDay(it, todayStr));

                    const categoryStats = (kind: "med" | "supp" | "mov") => {
                      const items = dayRoutines.filter((it) => it._kind === kind);
                      let total = 0;
                      let done = 0;
                      for (const it of items) {
                        const hrs: string[] =
                          Array.isArray(it.horarios) && it.horarios.length > 0 ? it.horarios : [it.horario];
                        total += hrs.length;
                        hrs.forEach((_, idx) => {
                          const taken =
                            hrs.length === 1
                              ? Boolean(todayHabits[`${kind}-${it.id}-${idx}`] ?? todayHabits[`${kind}-${it.id}`])
                              : Boolean(todayHabits[`${kind}-${it.id}-${idx}`]);
                          if (taken) done += 1;
                        });
                      }
                      return { total, done, pending: Math.max(0, total - done) };
                    };

                    const medStats = categoryStats("med");
                    const suppStats = categoryStats("supp");
                    const movStats = categoryStats("mov");

                    const waterPending = (water || 0) < safeWaterGoal;
                    const sleepPending = sleepVal < safeSleepGoal;
                    const hasAnySummary =
                      medStats.total > 0 ||
                      suppStats.total > 0 ||
                      movStats.total > 0 ||
                      waterPending ||
                      sleepPending;

                    const routinePills = [
                      {
                        key: "med",
                        stats: medStats,
                        Icon: Pill,
                        pendingLabel: t(
                          `Medicamentos pendientes: ${medStats.done}/${medStats.total} tomas`,
                          `Pending medications: ${medStats.done}/${medStats.total} doses`
                        ),
                        doneLabel: t(
                          `Medicamentos al día: ${medStats.done}/${medStats.total} tomas`,
                          `Medications complete: ${medStats.done}/${medStats.total} doses`
                        ),
                        bgPending: "bg-[#FDECEF] ring-[#ec3657]/25",
                        bgDone: "bg-[#FDECEF]/55 ring-[#ec3657]/15",
                        textCls: "text-[#9E1933]",
                        accentCls: "text-[#ec3657]",
                      },
                      {
                        key: "supp",
                        stats: suppStats,
                        Icon: Leaf,
                        pendingLabel: t(
                          `Suplementos pendientes: ${suppStats.done}/${suppStats.total} tomas`,
                          `Pending supplements: ${suppStats.done}/${suppStats.total} doses`
                        ),
                        doneLabel: t(
                          `Suplementos al día: ${suppStats.done}/${suppStats.total} tomas`,
                          `Supplements complete: ${suppStats.done}/${suppStats.total} doses`
                        ),
                        bgPending: "bg-[#EEF2FF] ring-[#0e32f0]/20",
                        bgDone: "bg-[#EEF2FF]/55 ring-[#0e32f0]/12",
                        textCls: "text-[#0A2299]",
                        accentCls: "text-[#0e32f0]",
                      },
                      {
                        key: "mov",
                        stats: movStats,
                        Icon: Activity,
                        pendingLabel: t(
                          `Movimientos pendientes: ${movStats.done}/${movStats.total}`,
                          `Pending movements: ${movStats.done}/${movStats.total}`
                        ),
                        doneLabel: t(
                          `Movimientos al día: ${movStats.done}/${movStats.total}`,
                          `Movements complete: ${movStats.done}/${movStats.total}`
                        ),
                        bgPending: "bg-[#F3EEFC] ring-[#4c0eb3]/20",
                        bgDone: "bg-[#F3EEFC]/55 ring-[#4c0eb3]/12",
                        textCls: "text-[#2D1065]",
                        accentCls: "text-[#4c0eb3]",
                      },
                    ].filter((p) => p.stats.total > 0);

                    return (
                      <div className="mt-5 border-t border-[#1E192B]/6 pt-4">
                        <div className="mb-2.5 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                            {audienceVariant === "cuidador" && patientName
                              ? t(`Cuidados pendientes de hoy de ${patientName}`, `${patientName}'s pending care today`)
                              : t("Cuidados pendientes de hoy", "Pending wellness items today")}
                          </span>
                          <button
                            type="button"
                            onClick={() => setTab("medicinas")}
                            className="text-[11px] font-bold text-[#0e32f0] hover:underline"
                          >
                            {t("Ver Botiquín →", "Open Kit →")}
                          </button>
                        </div>

                        {!hasAnySummary ? (
                          <div className="rounded-2xl bg-[#EEF2FF]/60 px-3.5 py-2.5 text-center text-xs font-semibold text-[#4c0eb3]">
                            ✨{" "}
                            {audienceVariant === "cuidador"
                              ? t(
                                `¡${patientName || "Tu paciente"} ya completó todo hoy! Sus medicamentos, movimientos, agua y sueño están al día.`,
                                `${patientName || "Your patient"} has completed everything today! Medications, movements, water & sleep are up to date.`
                              )
                              : t(
                                "¡Todos tus medicamentos, movimientos, agua y sueño de hoy están al día!",
                                "All medications, movements, water & sleep for today are complete!"
                              )}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {routinePills.map((pill) => {
                              const IconComp = pill.Icon;
                              const isDone = pill.stats.pending === 0;
                              return (
                                <button
                                  key={pill.key}
                                  type="button"
                                  onClick={() => setTab("medicinas")}
                                  className={`flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left ring-1 transition hover:brightness-97 ${isDone ? pill.bgDone : pill.bgPending
                                    }`}
                                >
                                  <span className={`flex min-w-0 items-center gap-2 text-xs font-bold ${pill.textCls}`}>
                                    <IconComp className={`h-3.5 w-3.5 shrink-0 ${pill.accentCls}`} />
                                    <span className="truncate">
                                      {isDone ? pill.doneLabel : pill.pendingLabel}
                                    </span>
                                  </span>
                                  <span className={`shrink-0 text-[10.5px] font-bold ${pill.accentCls}`}>
                                    {isDone ? `${t("Completado", "Done")} ✓` : `${t("Registrar", "Log")} →`}
                                  </span>
                                </button>
                              );
                            })}

                            {waterPending && (
                              <button
                                type="button"
                                onClick={() => setTab("medicinas")}
                                className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#EAF6FF] px-3.5 py-2.5 text-left ring-1 ring-[#63B3ED]/30 transition hover:brightness-97"
                              >
                                <span className="flex items-center gap-2 text-xs font-bold text-[#154A66]">
                                  <Droplets className="h-3.5 w-3.5 text-[#1B84B8]" />
                                  {t(
                                    `Hidratación pendiente: ${water || 0}/${safeWaterGoal} vasos`,
                                    `Pending hydration: ${water || 0}/${safeWaterGoal} glasses`
                                  )}
                                </span>
                                <span className="text-[10.5px] font-bold text-[#1B84B8]">
                                  {t("Registrar", "Log")} →
                                </span>
                              </button>
                            )}

                            {sleepPending && (
                              <button
                                type="button"
                                onClick={() => setTab("medicinas")}
                                className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#F1EAFE] px-3.5 py-2.5 text-left ring-1 ring-[#4c0eb3]/20 transition hover:brightness-97"
                              >
                                <span className="flex items-center gap-2 text-xs font-bold text-[#2D1065]">
                                  <Moon className="h-3.5 w-3.5 text-[#4c0eb3]" />
                                  {t(
                                    `Sueño pendiente: ${sleepVal}/${safeSleepGoal} horas`,
                                    `Pending sleep: ${sleepVal}/${safeSleepGoal} hours`
                                  )}
                                </span>
                                <span className="text-[10.5px] font-bold text-[#4c0eb3]">
                                  {t("Registrar", "Log")} →
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Tarjeta ancha de Healing Circles reales creados por Admin (a todo lo largo debajo del calendario y agenda) */}
            <div className="mt-6 rounded-[32px] bg-white p-5 shadow-xs ring-1 ring-[#1E192B]/5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2 border-b border-[#1E192B]/6 pb-3.5">
                <div>
                  <h3 className="text-xl font-bold leading-snug tracking-[-0.025em] text-[#1E192B] sm:text-2xl">
                    {isEs ? "Encuentros en vivo y " : "Live gatherings & "}
                    <span className="font-serif italic font-normal text-[#ec3657]">
                      {isEs ? "espacios gratuitos" : "free spaces"}
                    </span>
                  </h3>
                  <p className="mt-0.5 text-xs text-[#1E192B]/60">
                    {t(
                      "Inscríbete con un toque y se agendarán automáticamente en tu calendario.",
                      "Sign up in one tap and they'll be added automatically to your calendar."
                    )}
                  </p>
                </div>
                {goToTab && (
                  <button
                    type="button"
                    onClick={() => goToTab("recursos")}
                    className="text-xs font-bold text-[#0e32f0] hover:underline"
                  >
                    {t("Ver recursos →", "See resources →")}
                  </button>
                )}
              </div>

              {liveCircles.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#FAF8F5] px-5 py-7 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#0e32f0]">
                    <Users className="h-5 w-5" />
                  </span>
                  <p className="mt-2.5 text-sm font-bold text-[#1E192B]">
                    {t("Aún no hay encuentros programados", "No upcoming circles scheduled yet")}
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#1E192B]/60">
                    {t(
                      "Cuando Kelsie y Omar publiquen nuevas fechas de Healing Circles aparecerán aquí para sumarlos a tu agenda.",
                      "When Kelsie & Omar publish new Healing Circle dates, they will appear right here."
                    )}
                  </p>
                </div>
              ) : (
                <div
                  className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-stretch"
                  onMouseEnter={() => setHeroPaused(true)}
                  onMouseLeave={() => setHeroPaused(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setCircleRsvpRol("solo");
                      setSelectedCircle(heroCircle);
                    }}
                    className="group relative h-44 overflow-hidden rounded-[22px] text-left sm:col-span-5 sm:h-auto min-h-[175px]"
                  >
                    {liveCircles.map((c: any, idx: number) => {
                      const isCur = c.id === heroCircle?.id;
                      return (
                        <img
                          key={c.id || idx}
                          src={c.imagen_url || "/img/love-circle.jpg"}
                          alt={isCur ? "Healing Circles" : ""}
                          aria-hidden={!isCur}
                          className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ease-out ${isCur ? "opacity-100 scale-100 group-hover:scale-105" : "pointer-events-none opacity-0 scale-105"
                            }`}
                        />
                      );
                    })}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div key={heroCircle?.id} className="animate-fade-in absolute bottom-3 left-3 right-3">
                      <div className="flex flex-wrap gap-1.5">
                        {heroCircle && (() => {
                          const vig = evaluarVigenciaEvento(heroCircle, nowMs);
                          const liveTag = etiquetaEstadoTiempoEvento(vig, isEs);
                          if (!liveTag) return null;
                          return (
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white ${vig.enCurso ? "bg-[#ec3657]" : "bg-[#ec3657]"
                                }`}
                            >
                              {liveTag}
                            </span>
                          );
                        })()}
                        <span className="inline-block rounded-full bg-[#0e32f0] px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {heroCircle && isRegisteredInCircle(heroCircle.id)
                            ? `✓ ${t("Inscrito", "Joined")}`
                            : t("100% gratis", "100% free")}
                        </span>
                      </div>
                      <h4 className="mt-1 line-clamp-2 font-serif text-lg font-bold capitalize leading-tight text-white">
                        {heroCircle ? (isEs ? heroCircle.titulo_es : heroCircle.titulo_en || heroCircle.titulo_es) : "Healing Circles"}
                      </h4>
                      <p className="text-[11px] text-white/85">
                        {heroCircle ? formatCircleDateMeta(heroCircle.fecha_evento).shortFull : ""}
                        {heroCircle && formatCircleDateMeta(heroCircle.fecha_evento).time
                          ? ` · ${formatCircleDateMeta(heroCircle.fecha_evento).time}`
                          : ""}
                      </p>
                      {liveCircles.length > 1 && (
                        <span className="mt-1.5 flex items-center gap-1">
                          {liveCircles.map((c: any, idx: number) => (
                            <span
                              key={c.id || idx}
                              role="button"
                              tabIndex={0}
                              aria-label={`${idx + 1}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHeroIdx(idx);
                              }}
                              className={`h-1.5 cursor-pointer rounded-full transition-all duration-300 ${idx === heroIdx % liveCircles.length ? "w-4 bg-white" : "w-1.5 bg-white/45 hover:bg-white/75"
                                }`}
                            />
                          ))}
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex flex-col justify-center space-y-2.5 sm:col-span-7">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                      {t("Próximas fechas disponibles", "Upcoming available dates")} ({liveCircles.length})
                    </span>

                    <div className="space-y-2">
                      {visibleCircleList.map((c: any, idx: number) => {
                        const pastels = ["bg-[#FAD4DC]", "bg-[#DBE4FF]", "bg-[#FFF5B8]"];
                        const dt = formatCircleDateMeta(c.fecha_evento);
                        const registered = isRegisteredInCircle(c.id);
                        const cTitle = isEs ? c.titulo_es : c.titulo_en || c.titulo_es;
                        const host = c.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
                        const isHero = c.id === heroCircle?.id;
                        const colorIdx = Math.max(0, liveCircles.findIndex((x: any) => x.id === c.id));
                        return (
                          <button
                            key={c.id || idx}
                            type="button"
                            onClick={() => {
                              setCircleRsvpRol("solo");
                              setSelectedCircle(c);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-2xl ${pastels[colorIdx % pastels.length]} px-3.5 py-2.5 text-left transition-all duration-500 hover:brightness-97 active:scale-[0.99] ${isHero ? "ring-2 ring-[#0e32f0]/45 shadow-sm" : ""
                              }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-[11px] font-extrabold leading-tight text-[#1E192B] shadow-2xs">
                                <span>{dt.dayNum}</span>
                                <span className="text-[8px] uppercase text-[#1E192B]/55">
                                  {dt.monthShort}
                                </span>
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold capitalize text-[#1E192B]">
                                  {cTitle}
                                </p>
                                <p className="truncate text-[10px] font-medium text-[#1E192B]/65">
                                  {dt.time ? `${dt.time} · ` : ""}{host}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${registered
                                ? "bg-[#0e32f0] text-white"
                                : "bg-white text-[#1E192B] shadow-2xs"
                                }`}
                            >
                              {registered ? `✓ ${t("Inscrito", "Joined")}` : t("Inscribirme", "Join")}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </GoogleCalendarGate >
        </div >
      )
      }

      {/* ================================================================================= */}
      {/*  VISTA 2: SET-UP REMINDERS (HIDRATACIÓN + SUEÑO ARRIBA · 3 COLUMNAS ABAJO)        */}
      {/* ================================================================================= */}
      {
        tab === "medicinas" && (() => {
          const safeWaterGoal = Math.max(4, waterGoal || 8);
          const safeSleepGoal = Math.max(4, sleepGoal || 8);
          const sleepVal = typeof sleep === "number" ? sleep : 0;
          const waterLiters = ((water || 0) * 0.25).toFixed(1);
          const goalLiters = (safeWaterGoal * 0.25).toFixed(1);
          const waterPct = Math.min(100, Math.round(((water || 0) / safeWaterGoal) * 100));
          const sleepPct = Math.min(100, Math.round((sleepVal / safeSleepGoal) * 100));

          const renderRoutineColumn = (cfg: {
            kind: "med" | "supp" | "mov";
            title: string;
            emptyText: string;
            items: any[];
            icon: React.ReactNode;
            topColor: string;
            badgeBg: string;
            badgeText: string;
            addBtnCls: string;
            donePillCls: string;
            takenSuffix: string;
            defaultTime: string;
            defaultDuration: string;
          }) => {
            const lockedToday = isCategoryLockedToday(cfg.kind);
            return (
              <div className="flex flex-col rounded-[28px] bg-white/75 p-4 shadow-xs ring-1 ring-[#1E192B]/6 sm:p-5">
                <div className="mb-3 h-1.5 w-full rounded-full" style={{ backgroundColor: cfg.topColor }} />
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1E192B]/6">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${cfg.badgeBg} ${cfg.badgeText}`}>
                      {cfg.icon}
                    </span>
                    <div className="min-w-0">
                      <h4 className="truncate font-serif text-base font-semibold text-[#1E192B]">
                        {cfg.title}
                      </h4>
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[#1E192B]/50">
                        <span>{cfg.items.length} {t("elementos", "items")}</span>
                        {lockedToday && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F3EEFC] px-2 py-0.5 text-[10px] font-extrabold text-[#4c0eb3]">
                            🌟 {t("Completado hoy", "Completed today")}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMedModal({
                        open: true,
                        isEditing: false,
                        kind: cfg.kind,
                        nombre: "",
                        dosis: "",
                        horario: cfg.defaultTime,
                        frecuencia: "1x",
                        repeticion: "todos",
                        dias_semana: [],
                        duracion_dias: cfg.defaultDuration,
                        indicaciones: "",
                      })
                    }
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-2xs transition active:scale-95 ${cfg.addBtnCls}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t("Agregar", "Add")}
                  </button>
                </div>

                <div className="mt-3.5 space-y-3">
                  {cfg.items.length === 0 ? (
                    <div className="rounded-[22px] border border-dashed border-[#1E192B]/12 bg-[#FAF8F5]/70 p-6 text-center text-xs text-[#1E192B]/55">
                      {cfg.emptyText}
                    </div>
                  ) : (
                    cfg.items.map((item: any) => {
                      const slot = getTimeSlot(item.horarios?.[0] || item.horario);
                      const SlotIcon = slot.icon;
                      const dueToday = isMedDueToday(item);
                      const horarios: string[] = item.horarios || [item.horario];

                      return (
                        <div
                          key={item.index}
                          className="rounded-[22px] bg-white p-3.5 shadow-2xs ring-1 ring-[#1E192B]/6 transition hover:shadow-sm space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-3 min-w-0">
                              <span
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${slot.bg} text-[#1E192B]`}
                              >
                                <SlotIcon className="h-4 w-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h5 className="truncate text-sm font-bold text-[#1E192B]">
                                    {item.nombre}
                                  </h5>
                                  {item.dosis && (
                                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${cfg.badgeBg} ${cfg.badgeText}`}>
                                      {item.dosis}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-0.5 text-[11px] font-semibold text-[#0e32f0]">
                                  {formatScheduleSummary(item)}
                                </p>
                                {item.indicaciones && (
                                  <p className="mt-0.5 text-[11px] text-[#1E192B]/60">
                                    {item.indicaciones}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setMedModal({
                                    open: true,
                                    isEditing: true,
                                    kind: cfg.kind,
                                    index: item.index,
                                    nombre: item.nombre,
                                    dosis: item.dosis,
                                    horario: item.horarios?.[0] || item.horario,
                                    horarios: item.horarios,
                                    frecuencia: item.frecuencia || "1x",
                                    repeticion: item.repeticion || "todos",
                                    dias_semana: item.dias_semana || ["lun", "mar", "mie", "jue", "vie", "sab", "dom"],
                                    duracion_dias: String(item.duracion_dias || cfg.defaultDuration),
                                    indicaciones: item.indicaciones,
                                  })
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 transition hover:bg-[#0e32f0] hover:text-white"
                                aria-label={t("Editar", "Edit")}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({ kind: cfg.kind, index: item.index, nombre: item.nombre })
                                }
                                className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/50 transition hover:bg-[#ec3657] hover:text-white"
                                aria-label={t("Eliminar", "Delete")}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="border-t border-[#1E192B]/6 pt-2">
                            {dueToday ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {horarios.map((hStr: string, dIdx: number) => {
                                  const slotKey = `${cfg.kind}-${item.id}-${dIdx}`;
                                  const mainKey = `${cfg.kind}-${item.id}`;
                                  const taken =
                                    horarios.length === 1
                                      ? Boolean(todayHabits[slotKey] ?? todayHabits[mainKey])
                                      : Boolean(todayHabits[slotKey]);
                                  const disabled = taken && lockedToday;
                                  return (
                                    <button
                                      key={`${hStr}-${dIdx}`}
                                      type="button"
                                      disabled={disabled}
                                      onClick={() => toggleDoseToday(cfg.kind, item, dIdx)}
                                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${disabled ? "cursor-default opacity-95" : "active:scale-95"
                                        } ${taken
                                          ? cfg.donePillCls
                                          : "bg-[#FAF8F5] text-[#1E192B]/75 ring-1 ring-[#1E192B]/10 hover:bg-white"
                                        }`}
                                    >
                                      {taken ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3 opacity-60" />}
                                      <span>{hStr}</span>
                                      {taken && <span className="text-[10px] opacity-85">{cfg.takenSuffix}</span>}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[11px] font-semibold text-[#1E192B]/50">
                                {t("Hoy no corresponde según tu calendario.", "Not scheduled for today.")}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          };

          return (
            <div className="space-y-6 animate-fade-in">
              {/* FILA SUPERIOR (2 COLUMNAS): MISMO DISEÑO COMPARTIDO DE HIDRATACIÓN Y SUEÑO */}
              <TarjetasHidratacionSueno
                water={water}
                waterGoal={waterGoal}
                sleep={sleep}
                sleepGoal={sleepGoal}
                diary={diary}
                nowMs={nowMs}
                allowEditGoal
                updateDaily={updateDaily}
                t={t}
                isEs={isEs}
              />

              {/* FILA INFERIOR (3 COLUMNAS): MEDICAMENTOS · SUPLEMENTOS · MOVIMIENTOS CORPORALES */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                {renderRoutineColumn({
                  kind: "med",
                  title: t("Medicamentos prescritos", "Medications"),
                  emptyText: t("Aún no has registrado medicamentos en tu botiquín.", "No medications in your kit yet."),
                  items: listaMedicamentos,
                  icon: <Pill className="h-4 w-4" />,
                  topColor: "#ec3657",
                  badgeBg: "bg-[#FDECEF]",
                  badgeText: "text-[#c42342]",
                  addBtnCls: "bg-[#ec3657] text-white hover:bg-[#c42342]",
                  donePillCls: "bg-[#ec3657] text-white shadow-2xs",
                  takenSuffix: t("· Tomada", "· Taken"),
                  defaultTime: "08:00 AM",
                  defaultDuration: "5",
                })}

                {renderRoutineColumn({
                  kind: "supp",
                  title: t("Suplementos y apoyo", "Supplements"),
                  emptyText: t("Aún no has registrado suplementos.", "No supplements registered yet."),
                  items: listaSuplementos,
                  icon: <Leaf className="h-4 w-4" />,
                  topColor: "#0e32f0",
                  badgeBg: "bg-[#EEF2FF]",
                  badgeText: "text-[#0e32f0]",
                  addBtnCls: "bg-[#0e32f0] text-white hover:bg-[#4c0eb3]",
                  donePillCls: "bg-[#0e32f0] text-white shadow-2xs",
                  takenSuffix: t("· Tomado", "· Taken"),
                  defaultTime: "01:00 PM",
                  defaultDuration: "30",
                })}

                {renderRoutineColumn({
                  kind: "mov",
                  title: t("Movimientos corporales", "Body Movements"),
                  emptyText: t("Aún no has registrado rutinas de movimiento.", "No body movements registered yet."),
                  items: listaMovimientos,
                  icon: <Activity className="h-4 w-4" />,
                  topColor: "#4c0eb3",
                  badgeBg: "bg-[#F3EEFC]",
                  badgeText: "text-[#4c0eb3]",
                  addBtnCls: "bg-[#4c0eb3] text-white hover:bg-[#0e32f0]",
                  donePillCls: "bg-[#4c0eb3] text-white shadow-2xs",
                  takenSuffix: t("· Hecho", "· Done"),
                  defaultTime: "09:30 AM",
                  defaultDuration: "30",
                })}
              </div>
            </div>
          );
        })()
      }

      {/* ===================== POPUP DE TODAS LAS CITAS MÉDICAS O SANADORES ===================== */}
      {
        listModal && (
          <div className="!mt-0 fixed inset-0 z-[64] flex items-end justify-center p-0 sm:items-center sm:p-4 animate-fade-in">
            <div
              onClick={() => setListModal(null)}
              className="absolute inset-0 bg-[#1E192B]/50 backdrop-blur-xs"
            />
            <div className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[32px] bg-white p-6 shadow-2xl animate-sheet-up sm:rounded-[32px]">
              <div className="flex items-center justify-between gap-3 border-b border-[#1E192B]/8 pb-4">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${listModal === "med"
                      ? "bg-[#DBE4FF] text-[#4c0eb3]"
                      : "bg-[#FAD4DC] text-[#c42342]"
                      }`}
                  >
                    {listModal === "med" ? (
                      <Stethoscope className="h-5 w-5" />
                    ) : (
                      <CalendarHeart className="h-5 w-5" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-[#1E192B]">
                      {listModal === "med"
                        ? t("Todas mis citas médicas", "All my medical visits")
                        : t("Mis citas con sanadores", "My healer sessions")}
                    </h3>
                    <p className="text-xs text-[#1E192B]/55">
                      {listModal === "med"
                        ? t("Toca cualquier cita para ver detalles, reprogramar o eliminar.", "Tap any visit to view details, reschedule, or delete.")
                        : t("Toca cualquier sesión para ver con quién es, entrar a Zoom o reprogramar.", "Tap any session to see details, join Zoom, or reschedule.")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setListModal(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FAD4DC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {listModal === "med" ? (
                  medicalVisits.length === 0 ? (
                    <div className="rounded-2xl bg-[#FAF8F5] p-6 text-center text-xs font-medium text-[#1E192B]/60">
                      {t("Aún no tienes citas médicas registradas.", "No medical visits scheduled yet.")}
                    </div>
                  ) : (
                    medicalVisits.map((v: any, i: number) => (
                      <button
                        key={`${v.date}-${v.idx}-${i}`}
                        type="button"
                        onClick={() => {
                          const [yy, mm] = v.date.split("-").map(Number);
                          if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                          setSelectedDay(v.date);
                          setListModal(null);
                          openDetail(v);
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] p-3.5 text-left ring-1 ring-[#1E192B]/5 transition hover:bg-[#EEF2FF]/70 active:scale-[0.99]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-[#1E192B]">{v.title}</p>
                          <p className="mt-0.5 truncate text-xs font-semibold text-[#4c0eb3]">
                            {fmtDate(v.date)} · {v.hora}
                          </p>
                          {(v.lugar || v.medico) && (
                            <p className="mt-0.5 truncate text-xs text-[#1E192B]/60">
                              {[v.medico, v.lugar].filter(Boolean).join(" · ")}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="rounded-full bg-[#DBE4FF] px-3 py-1 text-xs font-bold text-[#4c0eb3]">
                            {fmtBadgeDate(v.date)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-[#1E192B]/40" />
                        </div>
                      </button>
                    ))
                  )
                ) : activeBookings.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF8F5] p-6 text-center text-xs font-medium text-[#1E192B]/60">
                    {t("Aún no tienes citas reservadas con sanadores.", "No healer sessions booked yet.")}
                  </div>
                ) : (
                  activeBookings.map((b: any, i: number) => (
                    <button
                      key={`${b.sessionId || i}-${b.date}`}
                      type="button"
                      onClick={() => {
                        const [yy, mm] = b.date.split("-").map(Number);
                        if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                        setSelectedDay(b.date);
                        setListModal(null);
                        openDetail(b);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] p-3.5 text-left ring-1 ring-[#1E192B]/5 transition hover:bg-[#FDECEF]/70 active:scale-[0.99]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#1E192B]">{b.title}</p>
                        <p className="mt-0.5 truncate text-xs font-semibold text-[#c42342]">
                          {fmtDate(b.date)} · {b.hora}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#1E192B]/60">
                          {b.sub}
                          {b.gratis ? ` · ${t("Sesión gratuita", "Free session")}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-[#FAD4DC] px-3 py-1 text-xs font-bold text-[#c42342]">
                          {fmtBadgeDate(b.date)}
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#1E192B]/40" />
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="mt-4 border-t border-[#1E192B]/8 pt-4">
                {listModal === "med" ? (
                  <PrimaryButton
                    color="from-[#4c0eb3] to-[#0e32f0]"
                    onClick={() => {
                      setListModal(null);
                      openSheet("add-cita", { fecha: selectedDay, hora: "09:30 AM" });
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    {t("Agregar nueva cita médica", "Add new medical visit")}
                  </PrimaryButton>
                ) : (
                  <PrimaryButton
                    onClick={() => {
                      setListModal(null);
                      openSheet("book", {
                        healer: String(healers[0]?.id ?? ""),
                        modalidad: "online",
                        fecha: selectedDay,
                        gratis: "1",
                      });
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    {t("Reservar con un sanador", "Book with a healer")}
                  </PrimaryButton>
                )}
              </div>
            </div>
          </div>
        )
      }

      {/* ===================== MODAL TODOS LOS EVENTOS ===================== */}
      {
        showAllEventsModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="!mt-0 fixed inset-0 z-[65] flex items-end justify-center p-0 sm:items-center sm:p-4 animate-fade-in">
            <div
              onClick={() => setShowAllEventsModal(false)}
              className="absolute inset-0 bg-[#1E192B]/50 backdrop-blur-xs"
            />
            <div className="relative z-10 flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl animate-sheet-up sm:rounded-[32px]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E192B]/6 px-6 py-5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                    {t("Agenda completa", "Full schedule")}
                  </span>
                  <h3 className="mt-0.5 text-xl font-bold text-[#1E192B]">
                    {eventsModalTab === "upcoming"
                      ? t("Todos tus próximos eventos", "All your upcoming events")
                      : t("Historial de eventos pasados", "Past events history")}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-full bg-[#FAF8F5] p-1">
                    <button
                      type="button"
                      onClick={() => setEventsModalTab("upcoming")}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${eventsModalTab === "upcoming"
                        ? "bg-[#0e32f0] text-white shadow-2xs"
                        : "text-[#1E192B]/60 hover:text-[#1E192B]"
                        }`}
                    >
                      {t("Próximos", "Upcoming")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEventsModalTab("past")}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${eventsModalTab === "past"
                        ? "bg-[#4c0eb3] text-white shadow-2xs"
                        : "text-[#1E192B]/60 hover:text-[#1E192B]"
                        }`}
                    >
                      {t("Historial", "History")}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAllEventsModal(false)}
                    aria-label={t("Cerrar", "Close")}
                    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/65 transition hover:bg-[#EFEAE2]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-5">
                {(() => {
                  const modalGroups = eventsModalTab === "upcoming" ? allFutureGrouped : allPastGrouped;
                  if (modalGroups.length === 0) {
                    return (
                      <div className="rounded-[24px] bg-[#FAF8F5] px-5 py-8 text-center">
                        <p className="text-sm font-bold text-[#1E192B]/75">
                          {eventsModalTab === "upcoming"
                            ? t("No tienes eventos próximos agendados 🌿", "You have no upcoming events scheduled 🌿")
                            : t("Aún no tienes eventos anteriores registrados", "No past events recorded yet")}
                        </p>
                        {eventsModalTab === "upcoming" && (
                          <p className="mt-1 text-xs text-[#1E192B]/50">
                            {t(
                              "Usa «+ Nueva cita» o «Sanador» para programar una fecha.",
                              "Use «+ New visit» or «Healer» to schedule a date."
                            )}
                          </p>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      {modalGroups.map((grp) => {
                        const dObj = new Date(`${grp.date}T12:00:00`);
                        const wdShort = Number.isNaN(dObj.getTime())
                          ? ""
                          : dObj
                            .toLocaleDateString(isEs ? "es-CO" : "en-US", { weekday: "short" })
                            .replace(".", "")
                            .toUpperCase()
                            .slice(0, 3);
                        const monthShort = Number.isNaN(dObj.getTime())
                          ? ""
                          : dObj
                            .toLocaleDateString(isEs ? "es-CO" : "en-US", { month: "short" })
                            .replace(".", "");
                        const dayNum = grp.date.split("-")[2]?.replace(/^0/, "") || "";
                        const badgeHeaderCls = getDateBadgeHeaderCls(grp.events);

                        return (
                          <div key={grp.date} className="flex items-start gap-3.5">
                            <div className="w-12 shrink-0 overflow-hidden rounded-2xl border border-[#1E192B]/10 bg-white text-center shadow-2xs">
                              <div className={`py-0.5 text-[9.5px] font-bold tracking-wide ${badgeHeaderCls}`}>
                                {wdShort}
                              </div>
                              <div className="pt-1 text-sm font-extrabold leading-none text-[#1E192B]">
                                {dayNum}
                              </div>
                              <div className="pb-1 text-[9.5px] font-semibold capitalize text-[#1E192B]/45">
                                {monthShort}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              {grp.events.map((ev: any, idx: number) => {
                                const isMed = ev.kind === "med";
                                const barColor = isMed
                                  ? "bg-[#0e32f0]"
                                  : ev.isCircle
                                    ? "bg-[#4c0eb3]"
                                    : "bg-[#ec3657]";
                                return (
                                  <button
                                    key={`${grp.date}-modal-${idx}`}
                                    type="button"
                                    onClick={() => {
                                      const [yy, mm] = grp.date.split("-").map(Number);
                                      if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                                      setSelectedDay(grp.date);
                                      setShowAllEventsModal(false);
                                      openDetail(ev);
                                    }}
                                    className="group flex w-full items-stretch gap-3 rounded-2xl bg-[#FAF8F5]/70 px-3 py-2.5 text-left ring-1 ring-[#1E192B]/5 transition hover:bg-[#FAF8F5] hover:ring-[#0e32f0]/25"
                                  >
                                    <span className={`w-[3.5px] shrink-0 rounded-full ${barColor}`} />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center justify-between gap-2">
                                        <p className="truncate text-sm font-bold text-[#1E192B] group-hover:text-[#0e32f0]">
                                          {ev.title}
                                        </p>
                                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1E192B]/65">
                                          {eventsModalTab === "upcoming"
                                            ? daysUntilLabel(grp.date)
                                            : fmtBadgeDate(grp.date)}
                                        </span>
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#1E192B]/55">
                                        <span>{ev.hora || "09:30 AM"}</span>
                                        {(ev.lugar || ev.sub) && (
                                          <span className="truncate">· {ev.lugar || ev.sub}</span>
                                        )}
                                        {ev.isGoogle && (
                                          <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#0e32f0]">
                                            Google
                                          </span>
                                        )}
                                        {audienceVariant === "cuidador" && ev.ownerRole && (
                                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1E192B]/65">
                                            {ev.ownerRole === "cuidador"
                                              ? t("Cuidador", "Caregiver")
                                              : ev.ownerRole === "ambos"
                                                ? t("Ambos", "Both")
                                                : patientName || t("Paciente", "Patient")}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>,
          document.body
        )
      }

      {/* ===================== MODAL DETALLE DE CITA / SESIÓN ===================== */}
      {
        detailEvent && (
          <div className="!mt-0 fixed inset-0 z-[65] flex items-end justify-center p-0 sm:items-center sm:p-4 animate-fade-in">
            <div
              onClick={() => setDetailEvent(null)}
              className="absolute inset-0 bg-[#1E192B]/50 backdrop-blur-xs"
            />
            <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-t-[32px] bg-white p-6 shadow-2xl animate-sheet-up sm:rounded-[32px]">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-bold ${detailEvent.kind === "med"
                    ? "bg-[#DBE4FF] text-[#4c0eb3]"
                    : detailEvent.isCircle
                      ? "bg-[#EEF2FF] text-[#155E63]"
                      : "bg-[#FAD4DC] text-[#c42342]"
                    }`}
                >
                  {detailEvent.kind === "med" ? (
                    <Stethoscope className="h-3.5 w-3.5" />
                  ) : detailEvent.isCircle ? (
                    <Users className="h-3.5 w-3.5" />
                  ) : (
                    <CalendarHeart className="h-3.5 w-3.5" />
                  )}
                  {detailEvent.kind === "med"
                    ? t("Cita médica", "Medical visit")
                    : detailEvent.isCircle
                      ? t("Healing Circle · Evento en vivo", "Healing Circle · Live event")
                      : t("Sesión Love Heals", "Love Heals Session")}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailEvent(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FAD4DC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <h3 className="mt-3 text-xl font-bold capitalize text-[#1E192B]">{detailEvent.title}</h3>

              {/* Resumen limpio de la cita */}
              <div className="mt-3 grid grid-cols-1 gap-2 rounded-2xl bg-[#FAF8F5] p-3.5 sm:grid-cols-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#0e32f0] shadow-2xs">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                      {t("Fecha y hora", "Date & time")}
                    </span>
                    <span className="block truncate text-xs font-bold text-[#1E192B]">
                      {fmtDate(detailEvent.date)} {detailEvent.hora ? `· ${detailEvent.hora}` : ""}
                    </span>
                  </div>
                </div>

                {
                  detailEvent.lugar && (
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#ec3657] shadow-2xs">
                        <MapPin className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/45">
                          {t("Lugar", "Location")}
                        </span>
                        <span className="block truncate text-xs font-bold text-[#1E192B]">
                          {detailEvent.lugar}
                        </span>
                      </div>
                    </div>
                  )
                }
              </div>

              {detailEvent.notas && (
                <div className="mt-3 rounded-2xl bg-[#FAF8F5] p-3.5 text-xs text-[#1E192B]/80">
                  {detailEvent.notas}
                </div>
              )}

              {/* Registro de asistencia / participación para alimentar el informe de 15 días de PONO */}
              {!isRescheduling && !confirmDeleteEvent && (() => {
                const currentStatus =
                  detailEvent.kind === "med"
                    ? detailEvent.asistencia || "pendiente"
                    : detailEvent.estado === "completada"
                      ? "asistida"
                      : detailEvent.estado === "no_asistio"
                        ? "no_asistida"
                        : "pendiente";

                const setAttendance = async (next: "asistida" | "no_asistida") => {
                  const finalStatus = currentStatus === next ? "pendiente" : next;
                  setDetailEvent((prev: any) =>
                    prev
                      ? {
                        ...prev,
                        asistencia: finalStatus,
                        estado:
                          finalStatus === "asistida"
                            ? "completada"
                            : finalStatus === "no_asistida"
                              ? "no_asistio"
                              : "programada",
                      }
                      : prev
                  );
                  await runAction(
                    "mark_calendar_attendance",
                    {
                      kind: detailEvent.kind,
                      id: detailEvent.id,
                      index: detailEvent.idx,
                      sessionId: detailEvent.sessionId,
                      status: finalStatus,
                    },
                    finalStatus === "asistida"
                      ? t("Asistencia registrada para tu informe", "Attendance logged for your report")
                      : finalStatus === "no_asistida"
                        ? t("Marcado como no asistido", "Marked as missed")
                        : t("Estado restablecido", "Status reset")
                  );
                };

                return (
                  <div className="mt-3 rounded-2xl border border-[#1E192B]/8 bg-[#FFFCFA] p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                      {detailEvent.kind === "med"
                        ? t("¿Se realizó esta consulta médica?", "Was this medical visit completed?")
                        : t("¿Participaste en este encuentro?", "Did you attend this session?")}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void setAttendance("asistida")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-3 text-xs font-bold transition ${currentStatus === "asistida"
                          ? "bg-[#0e32f0] text-white shadow-2xs"
                          : "bg-[#FAF8F5] text-[#1E192B]/75 ring-1 ring-[#1E192B]/10 hover:bg-[#EEF2FF]"
                          }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t("Sí asistí / Participé", "Yes, attended")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void setAttendance("no_asistida")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-3 text-xs font-bold transition ${currentStatus === "no_asistida"
                          ? "bg-[#c42342] text-white shadow-2xs"
                          : "bg-[#FAF8F5] text-[#1E192B]/75 ring-1 ring-[#1E192B]/10 hover:bg-[#FDECEF]"
                          }`}
                      >
                        <X className="h-3.5 w-3.5" />
                        {t("No pude asistir", "Could not attend")}
                      </button>
                    </div>
                  </div>
                );
              })()}

              {detailEvent.kind === "ses" && (detailEvent.confirmedByHealer || detailEvent.healerMessage) && (
                <div className="mt-3 rounded-2xl bg-[#EEF2FF] p-3.5 text-xs text-[#4c0eb3] space-y-1.5">
                  {detailEvent.confirmedByHealer && (
                    <p className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[10px]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t("Sesión confirmada por tu sanador", "Session confirmed by your healer")}
                    </p>
                  )}
                  {detailEvent.healerMessage && (
                    <p className="leading-relaxed text-[#1E192B]/85">
                      <strong>{t("Mensaje del sanador:", "Message from healer:")}</strong>{" "}
                      {detailEvent.healerMessage}
                    </p>
                  )}
                </div>
              )}

              {detailEvent.kind === "ses" && detailEvent.modalidad !== "presencial" && detailEvent.zoomUrl && (
                <div className="mt-3 flex flex-wrap gap-2 rounded-2xl bg-[#DBE4FF]/60 p-3.5">
                  <a
                    href={detailEvent.zoomUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#380987]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {/meet\.google/i.test(detailEvent.zoomUrl)
                      ? t("Entrar a Google Meet", "Open Google Meet")
                      : /zoom\.us/i.test(detailEvent.zoomUrl)
                        ? t("Entrar a Zoom", "Open Zoom")
                        : t("Entrar a la sala en vivo", "Join live room")}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(detailEvent.zoomUrl);
                      setCopiedZoom(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#1E192B]"
                  >
                    {copiedZoom ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#2E7A38]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedZoom ? t("Copiado", "Copied") : t("Copiar enlace", "Copy link")}
                  </button>
                </div>
              )}

              {/* 1. VISTA DE ACCIONES PRINCIPALES */}
              {!isRescheduling && !confirmDeleteEvent && (
                detailEvent.isCircle ? (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEvent(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FDECEF] py-3 px-4 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/20 transition hover:bg-[#c42342] hover:text-white active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t("Cancelar mi inscripción", "Cancel my registration")}</span>
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleError("");
                        setRescheduleOverlap(null);
                        setIsRescheduling(true);
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#EEF2FF] py-3 px-4 text-xs font-bold text-[#4c0eb3] ring-1 ring-[#0e32f0]/20 transition hover:bg-[#0e32f0] hover:text-white active:scale-95"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{t("Cambiar fecha u hora", "Change date or time")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteEvent(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FDECEF] py-3 px-4 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/20 transition hover:bg-[#c42342] hover:text-white active:scale-95"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {detailEvent.kind === "med"
                          ? t("Eliminar cita", "Delete visit")
                          : t("Cancelar reserva", "Cancel booking")}
                      </span>
                    </button>
                  </div>
                )
              )}

              {/* 2. PANEL DESPLEGABLE PARA REPROGRAMAR FECHA Y HORA */}
              {isRescheduling && (
                <div className="mt-4 space-y-3 rounded-2xl border border-[#0e32f0]/20 bg-[#EEF2FF] p-4 animate-fade-in">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-[#4c0eb3]">
                      <RefreshCw className="h-3.5 w-3.5" />
                      {t("Elige la nueva fecha y hora", "Choose new date & time")}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsRescheduling(false);
                        setRescheduleError("");
                        setRescheduleOverlap(null);
                      }}
                      className="text-[11px] font-bold text-[#1E192B]/55 hover:text-[#1E192B]"
                    >
                      {t("Cancelar", "Cancel")}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#1E192B]/70">
                        {t("Nueva fecha", "New date")}
                      </label>
                      <DatePickerField
                        value={rescheduleDate}
                        minDate={todayKey()}
                        accent={isCaregiverView ? "teal" : "rose"}
                        isEs={isEs}
                        onChange={(val) => {
                          setRescheduleDate(val);
                          setRescheduleError("");
                          setRescheduleOverlap(null);
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#1E192B]/70">
                        {t("Nueva hora", "New time")}
                      </label>
                      <TimePickerField
                        value={rescheduleTime || "10:00 AM"}
                        onChange={(val) => {
                          setRescheduleTime(val);
                          setRescheduleError("");
                          setRescheduleOverlap(null);
                        }}
                        accent="blue"
                        hourLabel={t("Hora", "Hour")}
                        minuteLabel={t("Minutos", "Minutes")}
                      />
                    </div>
                  </div>

                  {/* Chips rápidos de hora para cambiar en 1 toque */}
                  <div className="flex flex-wrap gap-1.5">
                    {["08:00 AM", "09:30 AM", "11:00 AM", "02:00 PM", "04:00 PM", "06:00 PM"].map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setRescheduleTime(slot);
                          setRescheduleError("");
                          setRescheduleOverlap(null);
                        }}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${rescheduleTime.trim().toUpperCase() === slot
                          ? "bg-[#0e32f0] text-white"
                          : "bg-white text-[#1E192B]/70 ring-1 ring-[#1E192B]/10 hover:bg-[#EEF2FF]"
                          }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>

                  {rescheduleError && (
                    <p className="text-xs font-semibold text-[#c42342]">{rescheduleError}</p>
                  )}

                  {rescheduleOverlap && (
                    <div className="rounded-xl border border-[#C98A2C]/35 bg-[#FFFBEB] p-3 space-y-2">
                      <p className="text-xs font-bold leading-relaxed text-[#7A5D00]">
                        {rescheduleOverlap}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRescheduleOverlap(null)}
                          className="rounded-full bg-white py-1.5 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/10"
                        >
                          {t("Cambiar hora", "Change time")}
                        </button>
                        <button
                          type="button"
                          disabled={savingDetail}
                          onClick={async () => {
                            setRescheduleOverlap(null);
                            setSavingDetail(true);
                            let ok = false;
                            if (detailEvent.kind === "med") {
                              ok = await runAction(
                                "update_medical_appointment",
                                { index: detailEvent.idx, fecha: rescheduleDate, hora: rescheduleTime.trim() },
                                t("Cita reprogramada", "Appointment rescheduled")
                              );
                            } else {
                              const hhmm = to24hTime(rescheduleTime);
                              ok = await runAction(
                                "reschedule_healer_session",
                                { id: detailEvent.sessionId, fecha_sesion: `${rescheduleDate}T${hhmm}:00-10:00` },
                                t("Sesión reprogramada", "Session rescheduled")
                              );
                            }
                            setSavingDetail(false);
                            if (ok) {
                              const [yy, mm] = rescheduleDate.split("-").map(Number);
                              if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                              setSelectedDay(rescheduleDate);
                              setDetailEvent(null);
                            }
                          }}
                          className="rounded-full bg-[#C98A2C] py-1.5 text-xs font-bold text-white shadow-xs disabled:opacity-60"
                        >
                          {savingDetail ? t("Guardando...", "Saving...") : t("Sí, asignar igual", "Yes, schedule anyway")}
                        </button>
                      </div>
                    </div>
                  )}

                  <PrimaryButton
                    disabled={savingDetail}
                    color="from-[#4c0eb3] to-[#0e32f0]"
                    onClick={async () => {
                      if (savingDetail) return;
                      if (!rescheduleDate) {
                        setRescheduleError(t("Selecciona la nueva fecha.", "Select the new date."));
                        return;
                      }
                      if (!rescheduleTime.trim()) {
                        setRescheduleError(t("Ingresa la nueva hora.", "Enter the new time."));
                        return;
                      }
                      const normTime = (s: string) => String(s || "").trim().toUpperCase().replace(/\s+/g, " ");
                      const currentHourClean = normTime((detailEvent.hora || "").replace(" HST", ""));
                      if (rescheduleDate === detailEvent.date && normTime(rescheduleTime) === currentHourClean) {
                        setRescheduleError(
                          t("Elige una fecha u hora diferente a la actual para reprogramar.", "Choose a different date or time to reschedule.")
                        );
                        return;
                      }
                      const conflict = (eventsByDay[rescheduleDate] || []).find(
                        (ev: any) =>
                          (ev.kind === "med" || ev.kind === "ses") &&
                          !(ev.kind === detailEvent.kind && ev.idx === detailEvent.idx && ev.sessionId === detailEvent.sessionId) &&
                          normTime(ev.hora?.replace(" HST", "") || "") === normTime(rescheduleTime)
                      );
                      if (conflict) {
                        setRescheduleOverlap(
                          t(
                            `Ya tienes «${conflict.title}» el ${fmtDate(rescheduleDate)} a las ${rescheduleTime.trim()}. ¿Deseas asignarla en esa misma fecha y hora?`,
                            `You already have «${conflict.title}» on ${fmtDate(rescheduleDate)} at ${rescheduleTime.trim()}. Schedule at the same date and time?`
                          )
                        );
                        return;
                      }
                      setSavingDetail(true);
                      let ok = false;
                      if (detailEvent.kind === "med") {
                        ok = await runAction(
                          "update_medical_appointment",
                          { index: detailEvent.idx, fecha: rescheduleDate, hora: rescheduleTime.trim() },
                          t("Cita reprogramada", "Appointment rescheduled")
                        );
                      } else {
                        const hhmm = to24hTime(rescheduleTime);
                        ok = await runAction(
                          "reschedule_healer_session",
                          { id: detailEvent.sessionId, fecha_sesion: `${rescheduleDate}T${hhmm}:00-10:00` },
                          t("Sesión reprogramada", "Session rescheduled")
                        );
                      }
                      setSavingDetail(false);
                      if (ok) {
                        const [yy, mm] = rescheduleDate.split("-").map(Number);
                        if (yy && mm) setViewDate({ y: yy, m: mm - 1 });
                        setSelectedDay(rescheduleDate);
                        setDetailEvent(null);
                      }
                    }}
                  >
                    <Clock className="h-4 w-4" />
                    {savingDetail
                      ? t("Guardando cambio...", "Saving change...")
                      : t("Confirmar nueva fecha", "Confirm new date")}
                  </PrimaryButton>
                </div>
              )}

              {/* 3. PANEL DE CONFIRMACIÓN PARA ELIMINAR / CANCELAR */}
              {confirmDeleteEvent && (
                <div className="mt-4 rounded-2xl border border-[#c42342]/25 bg-[#FDECEF] p-4 text-center space-y-3 animate-fade-in">
                  <p className="text-xs font-bold text-[#c42342]">
                    {detailEvent.kind === "med"
                      ? t("¿Seguro que deseas eliminar esta cita? Esta acción no se puede deshacer.", "Are you sure you want to delete this visit? This cannot be undone.")
                      : detailEvent.isCircle
                        ? t("¿Seguro que deseas cancelar tu inscripción a este encuentro?", "Are you sure you want to cancel your registration for this gathering?")
                        : t("¿Seguro que deseas cancelar esta reserva?", "Are you sure you want to cancel this booking?")}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={savingDetail}
                      onClick={() => setConfirmDeleteEvent(false)}
                      className="rounded-full bg-white py-2.5 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/10"
                    >
                      {t("No, mantener", "Keep it")}
                    </button>
                    <button
                      type="button"
                      disabled={savingDetail}
                      onClick={async () => {
                        if (savingDetail) return;
                        setSavingDetail(true);
                        if (detailEvent.kind === "med") {
                          await runAction(
                            "delete_medical_appointment",
                            { index: detailEvent.idx },
                            t("Cita eliminada", "Visit deleted")
                          );
                        } else if (detailEvent.isCircle && detailEvent.circleId) {
                          await runAction(
                            "cancel_circle_rsvp",
                            { circleId: detailEvent.circleId },
                            t("Inscripción cancelada", "Registration cancelled")
                          );
                        } else {
                          await runAction(
                            "cancel_healer_session",
                            { id: detailEvent.sessionId },
                            detailEvent.isCircle
                              ? t("Inscripción cancelada", "Registration cancelled")
                              : t("Reserva cancelada", "Booking cancelled")
                          );
                        }
                        setSavingDetail(false);
                        setConfirmDeleteEvent(false);
                        setDetailEvent(null);
                      }}
                      className="rounded-full bg-[#c42342] py-2.5 text-xs font-bold text-white shadow-xs disabled:opacity-60"
                    >
                      {savingDetail
                        ? t("Cancelando...", "Cancelling...")
                        : detailEvent.kind === "med"
                          ? t("Sí, eliminar", "Yes, delete")
                          : t("Sí, cancelar", "Yes, cancel")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      }

      {/* ===================== MODAL INTERACTIVO DE HEALING CIRCLE REAL (PORTAL) ===================== */}
      {
        selectedCircle && typeof document !== "undefined" && createPortal((() => {
          const cTitle = isEs ? selectedCircle.titulo_es : selectedCircle.titulo_en || selectedCircle.titulo_es;
          const cDesc = isEs ? selectedCircle.descripcion_es : selectedCircle.descripcion_en || selectedCircle.descripcion_es;
          const dt = formatCircleDateMeta(selectedCircle.fecha_evento);
          const registered = isRegisteredInCircle(selectedCircle.id);
          const meetLink = selectedCircle.media_url || "";
          const promoVid = selectedCircle.disponibilidad_horaria?.video_promo_url || "";
          const host = selectedCircle.disponibilidad_horaria?.anfitrion || "Kelsie & Omar";
          const coverImg = selectedCircle.imagen_url || "/img/love-circle.jpg";

          return (
            <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
              <button
                type="button"
                aria-label={t("Cerrar", "Close")}
                onClick={() => setSelectedCircle(null)}
                className="fixed inset-0 bg-[#1D1612]/60 backdrop-blur-md transition-opacity"
              />
              <div className="relative z-10 flex max-h-[90vh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[32px] bg-white shadow-[0_28px_80px_-16px_rgba(29,22,18,0.45)] ring-1 ring-white/25 sm:rounded-[32px]">
                {/* Cabecera visual */}
                <div className="relative h-44 w-full shrink-0 overflow-hidden">
                  <img src={coverImg} alt={cTitle} className="h-full w-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#18120E]/90 via-[#18120E]/45 to-black/20" />

                  <div className="absolute inset-x-5 top-4 flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold tracking-wide backdrop-blur-md ${registered ? "bg-[#0e32f0] text-white shadow-sm" : "bg-white/90 text-[#155E63] shadow-sm"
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
                      onClick={() => setSelectedCircle(null)}
                      aria-label={t("Cerrar", "Close")}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/55"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="absolute inset-x-5 bottom-4">
                    <h3 className="line-clamp-2 text-2xl font-bold capitalize leading-snug tracking-tight text-white">
                      {cTitle}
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

                {/* Contenido desplazable */}
                <div className="space-y-4 overflow-y-auto p-6">
                  {promoVid && (
                    <div className="overflow-hidden rounded-2xl bg-black shadow-sm">
                      {(() => {
                        const embedSrc = resolveEmbedVideoUrl(promoVid, false);
                        return embedSrc ? (
                          <iframe
                            src={embedSrc}
                            title={cTitle}
                            allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;"
                            allowFullScreen
                            className="aspect-video w-full border-0"
                          />
                        ) : (
                          <video
                            src={promoVid}
                            poster={coverImg}
                            controls
                            playsInline
                            controlsList="nodownload"
                            className="aspect-video w-full object-contain"
                          />
                        );
                      })()}
                    </div>
                  )}

                  {cDesc && (
                    <p className="rounded-2xl bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#1E192B]/80 ring-1 ring-[#1E192B]/5">
                      {cDesc}
                    </p>
                  )}

                  {registered ? (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-[#0e32f0]/20 bg-[#F3FAF9] p-4">
                        <p className="text-xs font-bold text-[#145357]">
                          {t(
                            "¡Ya tienes tu lugar reservado en tu calendario!",
                            "Your spot is already saved in your calendar!"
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
                            { circleId: selectedCircle.id },
                            t("Inscripción cancelada", "Registration cancelled")
                          );
                          setSelectedCircle(null);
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
                            onClick={() => setCircleRsvpRol("solo")}
                            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${circleRsvpRol === "solo"
                              ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]"
                              : "border-[#1E192B]/10 bg-[#FAF8F5]/70 hover:bg-[#FAF8F5]"
                              }`}
                          >
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-xl ${circleRsvpRol === "solo"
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
                            onClick={() => setCircleRsvpRol("ambos")}
                            className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${circleRsvpRol === "ambos"
                              ? "border-[#0e32f0] bg-[#EEF2FF] ring-1 ring-[#0e32f0]"
                              : "border-[#1E192B]/10 bg-[#FAF8F5]/70 hover:bg-[#FAF8F5]"
                              }`}
                          >
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-xl ${circleRsvpRol === "ambos"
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
                        {circleRsvpRol === "ambos"
                          ? t(
                            "Enviaremos el enlace de Google Meet / Zoom a tu correo y también al de tu acompañante para que puedan reunirse o conectarse juntos.",
                            "We'll email the Google Meet / Zoom link to both you and your companion so you can join together."
                          )
                          : t(
                            "Te enviaremos el enlace de Google Meet / Zoom por correo y quedará sumado enseguida a tu calendario.",
                            "We'll email your Google Meet / Zoom link and add this date directly to your calendar."
                          )}
                      </p>

                      <button
                        type="button"
                        disabled={circleRsvpSubmitting}
                        onClick={async () => {
                          setCircleRsvpSubmitting(true);
                          try {
                            const ok = await runAction(
                              "rsvp_healing_circle",
                              {
                                circleId: selectedCircle.id,
                                asistente_rol: circleRsvpRol === "ambos" ? "ambos" : audienceVariant,
                              },
                              t(
                                "¡Inscripción confirmada! Ya aparece en tu calendario 🌺",
                                "Registration confirmed! Added to your calendar 🌺"
                              )
                            );
                            if (ok && selectedCircle.fecha_evento) {
                              const d = new Date(selectedCircle.fecha_evento);
                              if (!Number.isNaN(d.getTime())) {
                                const dayKey = d.toLocaleDateString("en-CA");
                                setViewDate({ y: d.getFullYear(), m: d.getMonth() });
                                setSelectedDay(dayKey);
                              }
                            }
                          } finally {
                            setCircleRsvpSubmitting(false);
                          }
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#0e32f0] to-[#4c0eb3] py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_rgba(14, 50, 240,0.5)] transition hover:brightness-105 disabled:opacity-60"
                      >
                        <Calendar className="h-4 w-4" />
                        {circleRsvpSubmitting
                          ? t("Confirmando tu lugar…", "Confirming your spot…")
                          : t("Reservar mi lugar gratis", "Reserve my free spot")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })(), document.body)
      }

      {/* ===================== MODAL CREAR / EDITAR MEDICINA O SUPLEMENTO ===================== */}
      {
        medModal.open && (
          <div className="!mt-0 fixed inset-0 z-[65] flex items-end justify-center p-0 sm:items-center sm:p-4 animate-fade-in">
            <div
              onClick={() => setMedModal((p) => ({ ...p, open: false }))}
              className="absolute inset-0 bg-[#1E192B]/50 backdrop-blur-xs"
            />
            <div className="relative z-10 max-h-[92vh] w-full max-w-5xl overflow-y-auto lg:overflow-hidden overscroll-contain rounded-t-[32px] bg-white p-5 shadow-2xl animate-sheet-up sm:rounded-[32px] sm:p-6">
              <div className="flex items-start justify-between gap-3 border-b border-[#1E192B]/8 pb-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${medModal.kind === "med"
                      ? "bg-[#FAD4DC] text-[#c42342]"
                      : medModal.kind === "supp"
                        ? "bg-[#DBE4FF] text-[#0e32f0]"
                        : "bg-[#F3EEFC] text-[#4c0eb3]"
                      }`}
                  >
                    {medModal.kind === "med" ? (
                      <Pill className="h-5 w-5" />
                    ) : medModal.kind === "supp" ? (
                      <Leaf className="h-5 w-5" />
                    ) : (
                      <Activity className="h-5 w-5" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-xl font-bold tracking-[-0.02em] text-[#1E192B]">
                      {medModal.isEditing
                        ? medModal.kind === "med"
                          ? t("Editar medicamento y horarios", "Edit medication & schedule")
                          : medModal.kind === "supp"
                            ? t("Editar suplemento y horarios", "Edit supplement & schedule")
                            : t("Editar movimiento y horarios", "Edit movement & schedule")
                        : medModal.kind === "med"
                          ? t("Registrar medicamento", "Add medication")
                          : medModal.kind === "supp"
                            ? t("Registrar suplemento", "Add supplement")
                            : t("Registrar movimiento corporal", "Add body movement")}
                    </h3>
                    <p className="text-xs text-[#1E192B]/55">
                      {t(
                        "Regístralo una sola vez y calculamos tus tomas del día automáticamente.",
                        "Register it once and we calculate your daily doses automatically."
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMedModal((p) => ({ ...p, open: false }))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FAD4DC]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveMed} className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
                {/* COLUMNA IZQUIERDA (5 cols): Nombre, Dosis, Días, Indicaciones y Guardar */}
                <div className="space-y-4 lg:col-span-5">
                  {/* 1. Nombre y Dosis */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                      <label className="text-xs font-bold text-[#1E192B]/75">
                        {medModal.kind === "med"
                          ? t("Nombre del medicamento *", "Medication name *")
                          : medModal.kind === "supp"
                            ? t("Nombre del suplemento *", "Supplement name *")
                            : t("Nombre del movimiento o rutina *", "Movement or routine name *")}
                      </label>
                      <input
                        required
                        type="text"
                        value={medModal.nombre}
                        onChange={(e) => setMedModal((p) => ({ ...p, nombre: e.target.value }))}
                        placeholder={
                          medModal.kind === "med"
                            ? "Ej: Tamoxifeno, Ondansetrón..."
                            : medModal.kind === "supp"
                              ? "Ej: Vitamina D3, Magnesio..."
                              : "Ej: Caminata suave, Estiramientos BAM..."
                        }
                        className={`mt-1 ${inputCls}`}
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="text-xs font-bold text-[#1E192B]/75">
                        {medModal.kind === "mov" ? t("Duración / meta", "Duration / goal") : t("Dosis", "Dose")}
                      </label>
                      <input
                        type="text"
                        value={medModal.dosis}
                        onChange={(e) => setMedModal((p) => ({ ...p, dosis: e.target.value }))}
                        placeholder={medModal.kind === "mov" ? "Ej: 15 min, 20 min" : "Ej: 20 mg, 1 tableta"}
                        className={`mt-1 ${inputCls}`}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-[#1E192B]/45 mr-1">
                      {medModal.kind === "mov"
                        ? t("Duraciones rápidas:", "Quick durations:")
                        : t("Dosis rápidas:", "Quick doses:")}
                    </span>
                    {(medModal.kind === "mov"
                      ? ["10 min", "15 min", "20 min", "30 min", "45 min"]
                      : ["1 tableta", "1 cápsula", "10 mg", "20 mg", "500 mg", "10 ml"]
                    ).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setMedModal((p) => ({ ...p, dosis: d }))}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${medModal.dosis === d
                          ? "bg-[#ec3657] text-white"
                          : "bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FDECEF]"
                          }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>

                  {/* 3. ¿Qué días se repite? */}
                  <div className="rounded-2xl bg-[#FAF8F5]/80 p-3.5 ring-1 ring-[#1E192B]/5 space-y-2.5">
                    <label className="block text-xs font-bold text-[#1E192B]">
                      {t("2. ¿Qué días se repite?", "2. Which days does it repeat?")}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "todos", es: "Todos los días", en: "Every day" },
                          { id: "dias_semana", es: "Ciertos días", en: "Specific days" },
                          { id: "por_dias", es: "Solo por X días", en: "For X days" },
                        ] as const
                      ).map((rep) => {
                        const active = medModal.repeticion === rep.id;
                        return (
                          <button
                            key={rep.id}
                            type="button"
                            onClick={() =>
                              setMedModal((p) => ({
                                ...p,
                                repeticion: rep.id,
                                dias_semana:
                                  rep.id === "dias_semana" && p.dias_semana.length === 7
                                    ? []
                                    : p.dias_semana,
                              }))
                            }
                            className={`rounded-xl py-2.5 px-2 text-center text-xs font-bold transition ${active
                              ? "bg-[#ec3657] text-white shadow-xs"
                              : "bg-white text-[#1E192B]/75 ring-1 ring-[#1E192B]/10"
                              }`}
                          >
                            {isEs ? rep.es : rep.en}
                          </button>
                        );
                      })}
                    </div>

                    {medModal.repeticion === "dias_semana" && (
                      <div className="pt-1 space-y-2">
                        <p className="text-[11px] font-semibold text-[#1E192B]/65">
                          {t("Selecciona los días de la semana en que lo tomas:", "Select the days of the week:")}
                        </p>
                        <div className="flex justify-between gap-1.5">
                          {WEEK_DAYS_META.map((d) => {
                            const selected = medModal.dias_semana.includes(d.id);
                            return (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => {
                                  setMedModal((p) => {
                                    const exists = p.dias_semana.includes(d.id);
                                    const next = exists
                                      ? p.dias_semana.filter((x) => x !== d.id)
                                      : [...p.dias_semana, d.id];
                                    return { ...p, dias_semana: next };
                                  });
                                }}
                                className={`flex h-10 w-10 flex-col items-center justify-center rounded-full text-xs font-bold transition ${selected
                                  ? "bg-[#0e32f0] text-white shadow-xs"
                                  : "bg-white text-[#1E192B]/65 ring-1 ring-[#1E192B]/10 hover:bg-[#EEF2FF]"
                                  }`}
                              >
                                {isEs ? d.labelEs : d.labelEn}
                              </button>
                            );
                          })}
                        </div>
                        {medModal.dias_semana.length === 0 && (
                          <p className="text-[11px] font-semibold text-[#c42342]">
                            {t("Toca al menos un día de la semana para continuar.", "Tap at least one day of the week to continue.")}
                          </p>
                        )}
                      </div>
                    )}

                    {medModal.repeticion === "por_dias" && (
                      <div className="pt-1 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1E192B]/75">
                            {t("¿Durante cuántos días seguidos?", "For how many consecutive days?")}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={1}
                              max={365}
                              value={medModal.duracion_dias}
                              onChange={(e) => setMedModal((p) => ({ ...p, duracion_dias: e.target.value }))}
                              className="w-20 rounded-xl border border-[#1E192B]/15 bg-white px-3 py-1.5 text-center text-xs font-bold text-[#1E192B]"
                            />
                            <span className="text-xs font-semibold text-[#1E192B]/65">
                              {t("días", "days")}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {["3", "5", "7", "10", "14", "21", "30"].map((num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setMedModal((p) => ({ ...p, duracion_dias: num }))}
                              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${medModal.duracion_dias === num
                                ? "bg-[#0e32f0] text-white"
                                : "bg-white text-[#1E192B]/70 ring-1 ring-[#1E192B]/10"
                                }`}
                            >
                              {num} {t("días", "days")}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 4. Indicaciones */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[#1E192B]/75">
                      {t("3. Indicaciones o cómo tomarlo (opcional)", "3. Instructions (optional)")}
                    </label>
                    <input
                      type="text"
                      value={medModal.indicaciones}
                      onChange={(e) => setMedModal((p) => ({ ...p, indicaciones: e.target.value }))}
                      placeholder={t("Ej: Con el desayuno, en ayunas, 30 min antes de comer...", "e.g., With breakfast, on an empty stomach...")}
                      className={inputCls}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        t("Con el desayuno", "With breakfast"),
                        t("Después de comer", "After meals"),
                        t("En ayunas", "Empty stomach"),
                        t("Antes de dormir", "Before bed"),
                        t("Con abundante agua", "With plenty of water"),
                      ].map((ind) => (
                        <button
                          key={ind}
                          type="button"
                          onClick={() => setMedModal((p) => ({ ...p, indicaciones: ind }))}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${medModal.indicaciones === ind
                            ? "bg-[#4c0eb3] text-white"
                            : "bg-[#FAF8F5] text-[#1E192B]/70 hover:bg-[#FDECEF]"
                            }`}
                        >
                          {ind}
                        </button>
                      ))}
                    </div>
                  </div>

                  <PrimaryButton type="submit" disabled={savingMed}>
                    <Check className="h-4 w-4" />
                    {medModal.isEditing
                      ? t("Guardar cambios en mi botiquín", "Save changes to my kit")
                      : t("Guardar en mi botiquín", "Save to my kit")}
                  </PrimaryButton>
                </div>

                {/* COLUMNA DERECHA (7 cols): ¿Cuántas veces al día y horarios? */}
                <div className="lg:col-span-7">
                  {(() => {
                    const isSos = medModal.frecuencia === "sos";
                    const count = getDoseCount(medModal.frecuencia);
                    const doseTimes = getModalDoseTimes();
                    const dupSet = new Set<string>();
                    const duplicated = new Set<string>();
                    if (!isSos) {
                      doseTimes.forEach((tm) => {
                        const k = to24hTime(tm);
                        if (dupSet.has(k)) duplicated.add(k);
                        dupSet.add(k);
                      });
                    }
                    const setCount = (n: number) =>
                      setMedModal((p) => {
                        const prev = Array.isArray(p.horarios) ? p.horarios : [];
                        const defaults = DEFAULT_DOSE_TIMES[n] || DEFAULT_DOSE_TIMES[1];
                        const keepPrev = getDoseCount(p.frecuencia) === n && p.frecuencia !== "sos";
                        const next = Array.from({ length: n }, (_, i) => (keepPrev && prev[i]) || defaults[i]);
                        return { ...p, frecuencia: `${n}x`, horarios: next, horario: next[0] };
                      });
                    const setDoseTime = (idx: number, value: string) => {
                      const next = [...doseTimes];
                      next[idx] = value;
                      setMedModal((p) => ({ ...p, horarios: next, horario: next[0] }));
                    };
                    const MOMENT_CHIPS = [
                      { es: "Al despertar", en: "On waking", time: "07:00 AM" },
                      { es: "Desayuno", en: "Breakfast", time: "08:00 AM" },
                      { es: "Almuerzo", en: "Lunch", time: "01:00 PM" },
                      { es: "Cena", en: "Dinner", time: "07:00 PM" },
                      { es: "Antes de dormir", en: "Bedtime", time: "10:00 PM" },
                    ];

                    return (
                      <div className="rounded-2xl bg-[#FAF8F5]/80 p-4 ring-1 ring-[#1E192B]/5 space-y-3.5">
                        <div>
                          <label className="block text-xs font-bold text-[#1E192B]">
                            {t("1. ¿Cuántas veces al día lo tomas?", "1. How many times a day do you take it?")}
                          </label>
                          <p className="mt-0.5 text-[11px] text-[#1E192B]/55">
                            {t(
                              "Elige el número de tomas y ajusta la hora con las flechas o escribiéndola.",
                              "Choose how many doses and adjust each time using the arrows or typing."
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {[1, 2, 3, 4, 5, 6].map((n) => {
                            const active = !isSos && count === n;
                            return (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setCount(n)}
                                className={`flex h-12 w-12 flex-col items-center justify-center rounded-2xl transition active:scale-95 ${active
                                  ? "bg-[#4c0eb3] text-white shadow-sm"
                                  : "bg-white text-[#1E192B] ring-1 ring-[#1E192B]/10 hover:bg-[#FDECEF]/60"
                                  }`}
                              >
                                <span className="text-base font-extrabold leading-none">{n}</span>
                                <span className={`mt-0.5 text-[8.5px] font-bold ${active ? "text-white/75" : "text-[#1E192B]/45"}`}>
                                  {n === 1 ? t("vez", "time") : t("veces", "times")}
                                </span>
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setMedModal((p) => ({ ...p, frecuencia: "sos", horarios: [] }))}
                            className={`flex h-12 flex-col items-start justify-center rounded-2xl px-3 transition active:scale-95 ${isSos
                              ? "bg-[#4c0eb3] text-white shadow-sm"
                              : "bg-white text-[#1E192B] ring-1 ring-[#1E192B]/10 hover:bg-[#FDECEF]/60"
                              }`}
                          >
                            <span className="text-xs font-extrabold">{t("Solo si lo necesito", "Only when needed")}</span>
                            <span className={`text-[9px] font-bold ${isSos ? "text-white/75" : "text-[#1E192B]/45"}`}>
                              {t("Sin horario fijo", "No fixed time")}
                            </span>
                          </button>
                        </div>

                        {isSos ? (
                          <div className="rounded-2xl bg-white p-3.5 text-xs text-[#1E192B]/65 ring-1 ring-[#1E192B]/8">
                            {t(
                              "No te enviaremos recordatorios de hora. Podrás marcarlo cada vez que lo tomes.",
                              "We won't send time reminders. You can log it each time you take it."
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            <div className={`grid grid-cols-1 gap-2.5 p-1 lg:max-h-[46vh] lg:overflow-y-auto lg:overscroll-contain lg:pr-2 ${count >= 2 ? "sm:grid-cols-2" : ""}`}>
                              {doseTimes.map((tm, idx) => {
                                const moment = getDayMoment(tm);
                                const MomentIcon = moment.icon;
                                const isDup = duplicated.has(to24hTime(tm));
                                return (
                                  <div
                                    key={`dose-${idx}`}
                                    className={`rounded-2xl bg-white p-3 ring-1 transition ${isDup ? "ring-[#c42342]/60" : "ring-[#1E192B]/8"
                                      }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${moment.bg} ${moment.text}`}>
                                          <MomentIcon className="h-3.5 w-3.5" />
                                        </span>
                                        <div className="min-w-0">
                                          <p className="truncate text-xs font-extrabold text-[#1E192B]">
                                            {count === 1
                                              ? t("Hora de tu toma", "Dose time")
                                              : `${isEs ? DOSE_ORDINALS_ES[idx] : DOSE_ORDINALS_EN[idx]} ${t("toma", "dose")}`}
                                          </p>
                                          <p className={`text-[10px] font-bold ${moment.text}`}>
                                            {isEs ? moment.es : moment.en}
                                          </p>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="mt-2 flex justify-center">
                                      <TimePickerField
                                        value={tm}
                                        onChange={(val) => setDoseTime(idx, val)}
                                        accent={medModal.kind === "med" ? "rose" : medModal.kind === "mov" ? "purple" : "blue"}
                                        hourLabel={t("Hora", "Hour")}
                                        minuteLabel={t("Minutos", "Minutes")}
                                      />
                                    </div>

                                    <div className="mt-2 flex flex-wrap justify-center gap-1">
                                      {MOMENT_CHIPS.map((chip) => {
                                        const sel = to24hTime(chip.time) === to24hTime(tm);
                                        return (
                                          <button
                                            key={chip.time}
                                            type="button"
                                            onClick={() => setDoseTime(idx, chip.time)}
                                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold transition ${sel
                                              ? "bg-[#0e32f0] text-white"
                                              : "bg-[#FAF8F5] text-[#1E192B]/65 hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                                              }`}
                                          >
                                            {isEs ? chip.es : chip.en}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {isDup && (
                                      <p className="mt-1.5 text-[10.5px] font-semibold text-[#c42342]">
                                        {t("Hora duplicada; elige otra.", "Duplicate time; pick another.")}
                                      </p>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {/* Resumen visual del día */}
                            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-[#EEF2FF] px-3 py-2">
                              <span className="mr-1 text-[10px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                                {t("Te recordaremos a las:", "We'll remind you at:")}
                              </span>
                              {sortTimes12(doseTimes).map((tm, i) => (
                                <span
                                  key={`sum-${i}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#4c0eb3] shadow-2xs"
                                >
                                  <Clock className="h-3 w-3" />
                                  {tm}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </form>
            </div>
          </div>
        )
      }

      {/* ===================== MODAL CONFIRMACIÓN ELIMINAR ===================== */}
      {
        deleteConfirm && (
          <div className="!mt-0 fixed inset-0 z-[70] flex items-center justify-center p-4 animate-fade-in">
            <div
              onClick={() => setDeleteConfirm(null)}
              className="absolute inset-0 bg-[#1E192B]/50 backdrop-blur-xs"
            />
            <div className="relative z-10 w-full max-w-sm rounded-[28px] bg-white p-6 text-center shadow-2xl">
              <h4 className="text-lg font-bold text-[#1E192B]">
                {t("¿Eliminar de tu botiquín?", "Remove from your kit?")}
              </h4>
              <p className="mt-1 text-xs text-[#1E192B]/65">
                {deleteConfirm.nombre}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(null)}
                  className="rounded-full bg-[#FAF8F5] py-2.5 text-xs font-bold text-[#1E192B]"
                >
                  {t("Cancelar", "Cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteMed}
                  className="rounded-full bg-[#c42342] py-2.5 text-xs font-bold text-white"
                >
                  {t("Eliminar", "Delete")}
                </button>
              </div>
            </div>
          </div>
        )
      }
    </main >
  );
}
