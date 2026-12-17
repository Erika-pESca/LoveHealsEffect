"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronRight,
  Droplets,
  Pill,
  Sparkles,
  Stethoscope,
  Video,
} from "lucide-react";

export interface NotificacionItem {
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
}

type Filtro = "all" | "dose" | "appt" | "bienestar";

interface CentroNotificacionesProps {
  items: NotificacionItem[];
  readMap: Record<string, boolean>;
  isEs: boolean;
  variant?: "paciente" | "cuidador";
  heading?: string;
  doseActionLabel: string;
  onMarkAll: () => void;
  onOpen: (n: NotificacionItem) => void;
  onDose: (n: NotificacionItem) => void;
  onWater: (n: NotificacionItem) => void;
  onGoKit: () => void;
  onGoAgenda: () => void;
}

const KIND_META = {
  dose: {
    icon: Pill,
    bg: "bg-[#FCECEE]",
    text: "text-[#9E2A47]",
    border: "border-l-[#C94A6A]",
    tint: "bg-[#FFF9FA]",
    labelEs: "Medicina",
    labelEn: "Medication",
  },
  appt: {
    icon: Stethoscope,
    bg: "bg-[#EAF6F4]",
    text: "text-[#166064]",
    border: "border-l-[#239BA2]",
    tint: "bg-[#F5FBFA]",
    labelEs: "Cita / Sesión",
    labelEn: "Appointment",
  },
  water: {
    icon: Droplets,
    bg: "bg-[#E5F4FC]",
    text: "text-[#146C96]",
    border: "border-l-[#1B84B8]",
    tint: "bg-[#F4FAFD]",
    labelEs: "Hidratación",
    labelEn: "Hydration",
  },
  mood: {
    icon: Sparkles,
    bg: "bg-[#FFF4D1]",
    text: "text-[#7A5C00]",
    border: "border-l-[#D49B00]",
    tint: "bg-[#FFFDF5]",
    labelEs: "Bienestar",
    labelEn: "Wellness",
  },
} as const;

export function CentroNotificaciones({
  items,
  readMap,
  isEs,
  variant = "paciente",
  heading,
  doseActionLabel,
  onMarkAll,
  onOpen,
  onDose,
  onWater,
  onGoKit,
  onGoAgenda,
}: CentroNotificacionesProps) {
  const [filtro, setFiltro] = useState<Filtro>("all");
  const [devicePerm, setDevicePerm] = useState<string>("unsupported");
  const t = (es: string, en: string) => (isEs ? es : en);
  const accent = variant === "cuidador" ? "text-[#239BA2]" : "text-[#C94A6A]";

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setDevicePerm(Notification.permission);
    }
  }, []);

  const requestDeviceNotifs = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const res = await Notification.requestPermission();
      setDevicePerm(res);
      if (res === "granted") {
        new Notification("Love Heals Effect 🌺", {
          body: t(
            "¡Avisos activados! Te recordaremos 10 minutos antes de tus encuentros en vivo.",
            "Alerts enabled! We'll remind you 10 minutes before your live circles."
          ),
        });
      }
    } catch {
      // Silencioso si el navegador bloquea la solicitud
    }
  };

  const unread = items.filter((n) => !readMap[n.id]).length;

  const counts = useMemo(
    () => ({
      all: items.length,
      dose: items.filter((n) => n.kind === "dose").length,
      appt: items.filter((n) => n.kind === "appt").length,
      bienestar: items.filter((n) => n.kind === "water" || n.kind === "mood").length,
    }),
    [items]
  );

  const filtered = items.filter((n) =>
    filtro === "all"
      ? true
      : filtro === "bienestar"
        ? n.kind === "water" || n.kind === "mood"
        : n.kind === filtro
  );

  const hoy = filtered.filter((n) => n.kind !== "appt" || n.urgent);
  const proximos = filtered.filter((n) => n.kind === "appt" && !n.urgent);

  const chips: Array<{ key: Filtro; label: string }> = [
    { key: "all", label: t("Todas", "All") },
    { key: "dose", label: t("Medicinas", "Meds") },
    { key: "appt", label: t("Citas", "Visits") },
    { key: "bienestar", label: t("Bienestar", "Wellness") },
  ];

  const rightLabel = (n: NotificacionItem) => {
    if (n.kind === "dose") return n.urgent ? t("Es hora", "Due now") : n.badge;
    if (n.kind === "appt") return n.badge;
    if (n.kind === "water") return n.badge;
    return t("Hoy", "Today");
  };

  const renderItem = (n: NotificacionItem) => {
    const isRead = Boolean(readMap[n.id]);
    const meta = KIND_META[n.kind];
    const Icon = meta.icon;
    return (
      <div
        key={n.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpen(n)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onOpen(n);
        }}
        className={`flex cursor-pointer items-start gap-3 rounded-xl border border-[#261C14]/8 border-l-[3px] px-3.5 py-3 transition-colors ${
          isRead
            ? "border-l-[#261C14]/15 bg-white opacity-75 hover:bg-[#FAF7F2]"
            : `${meta.border} ${meta.tint} hover:brightness-[0.98]`
        }`}
      >
        <span
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.bg} ${meta.text}`}
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className={`text-[10px] font-extrabold uppercase tracking-wider ${meta.text}`}>
              {isEs ? meta.labelEs : meta.labelEn}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                n.urgent
                  ? "bg-[#FCECEE] text-[#9E2A47]"
                  : "bg-[#261C14]/6 text-[#261C14]/65"
              }`}
            >
              {rightLabel(n)}
            </span>
          </div>

          <p className="mt-1 text-[13px] font-bold leading-snug text-[#261C14] first-letter:uppercase">
            {n.title}
          </p>
          <p className="mt-0.5 line-clamp-3 text-xs leading-relaxed text-[#261C14]/70">
            {n.subtitle}
          </p>

          {(n.kind === "dose" && n.doseKey) || n.kind === "water" || n.actionUrl ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {n.kind === "dose" && n.doseKey && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDose(n);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#261C14] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#166064]"
                >
                  <Check className="h-3 w-3" />
                  {doseActionLabel}
                </button>
              )}
              {n.kind === "water" && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onWater(n);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#1B84B8] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#146C96]"
                >
                  <Droplets className="h-3 w-3" />
                  {t("+1 vaso (250 ml)", "+1 glass (250 ml)")}
                </button>
              )}
              {n.actionUrl && n.actionUrl.startsWith("http") && (
                <a
                  href={n.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#166064] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0f484b]"
                >
                  <Video className="h-3 w-3" />
                  {n.actionLabel || t("Entrar a la sala", "Join live room")}
                </a>
              )}
            </div>
          ) : null}
        </div>

        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[#261C14]/35" />
      </div>
    );
  };

  const sectionLabel = (label: string) => (
    <p className="px-1 pb-1 pt-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#261C14]/45">
      {label}
    </p>
  );

  return (
    <div className="absolute right-0 top-[calc(100%+10px)] z-50 w-[350px] overflow-hidden rounded-2xl border border-[#261C14]/12 bg-white shadow-xl sm:w-[410px]">
      {/* Cabecera */}
      <div className="px-5 pb-3 pt-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h4 className="text-[20px] font-bold tracking-[-0.02em] text-[#261C14]">
              {heading || t("Notificaciones", "Notifications")}
            </h4>
            <p className="mt-0.5 text-[11.5px] text-[#261C14]/50">
              {items.length === 0
                ? t("Todo en calma por hoy", "All calm for today")
                : unread > 0
                  ? t(
                      `Tienes ${unread} ${unread === 1 ? "aviso nuevo" : "avisos nuevos"}`,
                      `You have ${unread} new`
                    )
                  : t("Ya revisaste todo", "You're all caught up")}
            </p>
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={onMarkAll}
              className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold transition hover:bg-[#FAF7F2] ${accent}`}
              title={t("Marcar todo como leído", "Mark all as read")}
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {t("Marcar todo", "Mark all")}
            </button>
          )}
        </div>

        {devicePerm === "default" && (
          <button
            type="button"
            onClick={requestDeviceNotifs}
            className="mt-3 flex w-full items-center justify-between gap-2 rounded-2xl bg-[#EFF9F8] px-3.5 py-2 text-left text-[11px] font-bold text-[#155E63] ring-1 ring-[#239BA2]/20 transition hover:bg-[#E2F4F2]"
          >
            <span className="flex items-center gap-2">
              <BellRing className="h-3.5 w-3.5 text-[#239BA2]" />
              {t(
                "Activar avisos en este dispositivo (gratis)",
                "Enable device alerts (free)"
              )}
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#239BA2]">
              {t("Activar", "Enable")}
            </span>
          </button>
        )}

        {items.length > 0 && (
          <div className="mt-3.5 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {chips
              .filter((c) => c.key === "all" || counts[c.key] > 0)
              .map((c) => {
                const active = filtro === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setFiltro(c.key)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      active
                        ? "bg-[#261C14] text-white"
                        : "bg-[#F5F1EB] text-[#261C14]/65 hover:bg-[#EDE6DC]"
                    }`}
                  >
                    {c.label}
                    <span
                      className={`text-[10px] ${active ? "text-white/60" : "text-[#261C14]/35"}`}
                    >
                      {counts[c.key]}
                    </span>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* Lista */}
      <div className="max-h-[410px] space-y-2 overflow-y-auto border-t border-[#261C14]/8 bg-[#FAF8F5] px-3 py-2.5 [scrollbar-width:thin]">
        {items.length === 0 || filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#E6F4F2] to-[#FCECEE] text-[#239BA2]">
              <Bell className="h-6 w-6" />
            </span>
            <p className="mt-1 text-[13px] font-bold text-[#261C14]">
              {t("Estás al día", "You're all caught up")}
            </p>
            <p className="max-w-[230px] text-[11.5px] leading-snug text-[#261C14]/50">
              {t(
                "Aquí verás tus tomas, citas y recordatorios de bienestar.",
                "Your doses, visits and wellness reminders will show up here."
              )}
            </p>
          </div>
        ) : (
          <>
            {hoy.length > 0 && (
              <>
                {sectionLabel(t("Hoy", "Today"))}
                {hoy.map(renderItem)}
              </>
            )}
            {proximos.length > 0 && (
              <>
                {sectionLabel(t("Próximos días", "Coming up"))}
                {proximos.map(renderItem)}
              </>
            )}
          </>
        )}
      </div>

      {/* Pie */}
      <div className="grid grid-cols-2 gap-2 border-t border-[#261C14]/[0.06] bg-[#FCFAF7] px-3 py-3">
        <button
          type="button"
          onClick={onGoKit}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[11.5px] font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/[0.07] transition hover:text-[#C94A6A] hover:ring-[#C94A6A]/30"
        >
          <Pill className="h-3.5 w-3.5" />
          {t("Botiquín", "Med kit")}
        </button>
        <button
          type="button"
          onClick={onGoAgenda}
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-[11.5px] font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/[0.07] transition hover:text-[#239BA2] hover:ring-[#239BA2]/30"
        >
          <CalendarDays className="h-3.5 w-3.5" />
          {t("Agenda", "Calendar")}
        </button>
      </div>
    </div>
  );
}
