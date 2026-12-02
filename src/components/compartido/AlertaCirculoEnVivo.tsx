"use client";

import React, { useEffect, useState } from "react";
import { Bell, Video, X } from "lucide-react";

interface AlertaCirculoEnVivoProps {
  userId?: number | string;
  healerSessions?: any[];
  isEs: boolean;
}

interface ActiveCircleAlert {
  id: string;
  title: string;
  meetLink: string;
  minsLeft: number; // <= 0 significa que ya comenzó
}

export function AlertaCirculoEnVivo({
  userId,
  healerSessions = [],
  isEs,
}: AlertaCirculoEnVivoProps) {
  const [alertItem, setAlertItem] = useState<ActiveCircleAlert | null>(null);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;

    const evaluate = () => {
      // 1. Ping suave al backend cada 45s para enviar correos de 10 minutos antes a inscritos
      try {
        const lastPing = Number(sessionStorage.getItem("lhe_circle_reminder_ping") || "0");
        if (Date.now() - lastPing > 45000) {
          sessionStorage.setItem("lhe_circle_reminder_ping", String(Date.now()));
          void fetch("/api/circles/reminders", { method: "POST" }).catch(() => undefined);
        }
      } catch {
        // Ignorar si sessionStorage no está disponible
      }

      if (!healerSessions?.length) {
        setAlertItem(null);
        return;
      }

      const nowMs = Date.now();
      let found: ActiveCircleAlert | null = null;

      for (const s of healerSessions) {
        if (s.estado_cita === "cancelada") continue;
        const rawLoc = String(s.enlace_o_lugar || "");
        const circleMatch = rawLoc.match(/^\[CIRCLE:(\d+)\]\s*/);
        if (!circleMatch) continue;

        const eventMs = new Date(s.fecha_sesion).getTime();
        if (Number.isNaN(eventMs)) continue;

        const diffMins = Math.round((eventMs - nowMs) / 60000);
        // Mostrar desde 10 minutos antes hasta 60 minutos después (duración estándar del encuentro)
        if (diffMins <= 10 && diffMins > -60) {
          const cleanLoc = rawLoc.replace(/^\[CIRCLE:\d+\]\s*/, "");
          const [cleanTitle, extractedLink] = cleanLoc.split(" | ");
          const alertId = `circle-${circleMatch[1]}-${s.id}`;
          found = {
            id: alertId,
            title: cleanTitle || "Healing Circle",
            meetLink: (extractedLink || "").trim() || s.zoom_url || "",
            minsLeft: diffMins,
          };

          // Notificación nativa gratuita del navegador / celular si el usuario dio permiso
          if (userId && "Notification" in window && Notification.permission === "granted") {
            const sentKey = `lhe_web_push_circle_${userId}_${circleMatch[1]}`;
            if (!localStorage.getItem(sentKey)) {
              localStorage.setItem(sentKey, "1");
              try {
                const n = new Notification(
                  isEs
                    ? diffMins <= 0
                      ? `🌺 ¡Ya empezó: ${found.title}!`
                      : `⏰ ¡Empieza en ${diffMins} min: ${found.title}!`
                    : diffMins <= 0
                      ? `🌺 Live now: ${found.title}!`
                      : `⏰ Starting in ${diffMins} min: ${found.title}!`,
                  {
                    body: isEs
                      ? "Toca aquí para abrir Love Heals Effect y entrar a tu encuentro en vivo."
                      : "Tap here to open Love Heals Effect and join your live gathering.",
                    icon: "/favicon.ico",
                    tag: sentKey,
                  }
                );
                n.onclick = () => {
                  window.focus();
                  if (found?.meetLink && found.meetLink.startsWith("http")) {
                    window.open(found.meetLink, "_blank", "noopener,noreferrer");
                  }
                };
              } catch {
                // Algunos navegadores móviles requieren Service Worker para new Notification()
              }
            }
          }
          break;
        }
      }

      setAlertItem(found);
    };

    evaluate();
    const timer = setInterval(evaluate, 20000);
    return () => clearInterval(timer);
  }, [healerSessions, userId, isEs]);

  if (!alertItem || dismissedIds[alertItem.id]) return null;

  const isLiveNow = alertItem.minsLeft <= 0;

  return (
    <div className="animate-fade-in mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#239BA2]/30 bg-gradient-to-r from-[#EAF6F4] via-[#FFF6F8] to-[#FCECEE] px-4 py-3.5 shadow-sm">
      <div className="flex items-center gap-3 min-w-0">
        <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#239BA2] text-white shadow-xs">
          <Bell className="h-5 w-5" />
          <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E8809A] opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-[#E8809A]" />
          </span>
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#155E63]">
            {isLiveNow
              ? isEs
                ? `🔴 En vivo ahora · finaliza en ${Math.max(1, 60 + alertItem.minsLeft)} min`
                : `🔴 Live now · ends in ${Math.max(1, 60 + alertItem.minsLeft)} min`
              : isEs
                ? `⏰ Empieza en ${alertItem.minsLeft} ${alertItem.minsLeft === 1 ? "minuto" : "minutos"}`
                : `⏰ Starting in ${alertItem.minsLeft} min`}
          </p>
          <p className="truncate text-sm font-bold capitalize text-[#261C14]">
            {alertItem.title}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {alertItem.meetLink && alertItem.meetLink.startsWith("http") && (
          <a
            href={alertItem.meetLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#1A7F86]"
          >
            <Video className="h-3.5 w-3.5" />
            {isEs ? "Entrar a la sala" : "Join live room"}
          </a>
        )}
        <button
          type="button"
          aria-label={isEs ? "Ocultar aviso" : "Dismiss"}
          onClick={() => setDismissedIds((p) => ({ ...p, [alertItem.id]: true }))}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#261C14]/60 transition hover:bg-white hover:text-[#261C14]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
