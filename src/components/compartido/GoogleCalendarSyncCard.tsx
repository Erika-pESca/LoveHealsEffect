"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Calendar,
  CalendarCheck2,
  Unlink,
  X,
} from "lucide-react";
import {
  ModalConfirmacion,
  useModalConfirmacion,
} from "@/components/compartido/ModalConfirmacion";

export type PanelRole = "paciente" | "cuidador" | "sanador" | "admin";

export interface GoogleCalendarEventItem {
  id: string;
  titulo: string;
  fecha: string;
  hora: string;
  lugar: string;
  notas: string;
  allDay?: boolean;
  htmlLink?: string;
}

interface GoogleStatusState {
  loading: boolean;
  configured: boolean;
  userEmail: string;
  connected: boolean;
  googleEmail: string;
  shareWithCell: boolean;
  dismissedPrompt: boolean;
  lastSyncAt: string;
  lastSyncError: string;
  events: GoogleCalendarEventItem[];
}

const INITIAL_STATE: GoogleStatusState = {
  loading: true,
  configured: true,
  userEmail: "",
  connected: false,
  googleEmail: "",
  shareWithCell: true,
  dismissedPrompt: false,
  lastSyncAt: "",
  lastSyncError: "",
  events: [],
};

export function useGoogleCalendarSync(
  rol: PanelRole,
  onSynced?: (events: GoogleCalendarEventItem[]) => void
) {
  const [status, setStatus] = useState<GoogleStatusState>(INITIAL_STATE);
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string>("");
  const autoSyncedOnceRef = useRef(false);
  const onSyncedRef = useRef(onSynced);
  onSyncedRef.current = onSynced;

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(`/api/google-calendar/status?rol=${rol}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        setStatus({
          loading: false,
          configured: Boolean(json.configured),
          userEmail: String(json.userEmail || ""),
          connected: Boolean(json.connected),
          googleEmail: String(json.googleEmail || ""),
          shareWithCell: json.shareWithCell !== false,
          dismissedPrompt: Boolean(json.dismissedPrompt),
          lastSyncAt: String(json.lastSyncAt || ""),
          lastSyncError: String(json.lastSyncError || ""),
          events: Array.isArray(json.events) ? json.events : [],
        });
        if (json.connected && Array.isArray(json.events) && json.events.length > 0) {
          onSyncedRef.current?.(json.events);
        }
      } else {
        setStatus((prev) => ({ ...prev, loading: false }));
      }
    } catch {
      setStatus((prev) => ({ ...prev, loading: false }));
    }
  }, [rol]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  // Auto-sincronización silenciosa en segundo plano cuando ya está conectado
  useEffect(() => {
    if (status.loading || !status.connected || autoSyncedOnceRef.current) return;
    const lastMs = status.lastSyncAt ? new Date(status.lastSyncAt).getTime() : 0;
    if (lastMs && Date.now() - lastMs < 3 * 60 * 1000) return;
    autoSyncedOnceRef.current = true;
    void fetch("/api/google-calendar/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rol }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.ok && Array.isArray(json.events)) {
          setStatus((prev) => ({
            ...prev,
            lastSyncAt: json.lastSyncAt || new Date().toISOString(),
            events: json.events,
          }));
          onSyncedRef.current?.(json.events);
        }
      })
      .catch(() => {});
  }, [status.loading, status.connected, status.lastSyncAt, rol]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const gcalParam = params.get("gcal");
    if (gcalParam === "connected") {
      setFeedback("✓ Conectado con Google Calendar.");
      void fetchStatus();
      window.dispatchEvent(new Event("lhe-refresh-dashboard"));
    } else if (gcalParam === "error") {
      setFeedback(params.get("gcalMsg") || "No se pudo conectar Google Calendar.");
    }
  }, [fetchStatus]);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    setFeedback("");
    try {
      const res = await fetch("/api/google-calendar/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "No se pudo sincronizar.");
      }
      const nextEvents = Array.isArray(json.events) ? json.events : [];
      setStatus((prev) => ({
        ...prev,
        lastSyncAt: json.lastSyncAt || new Date().toISOString(),
        lastSyncError: "",
        events: nextEvents,
      }));
      onSyncedRef.current?.(nextEvents);
      setFeedback("✓ Calendario sincronizado.");
      return true;
    } catch (err: any) {
      setFeedback(err?.message || "Error al sincronizar.");
      return false;
    } finally {
      setSyncing(false);
    }
  }, [rol]);

  const dismissPrompt = useCallback(async () => {
    setStatus((prev) => ({ ...prev, dismissedPrompt: true }));
    try {
      if (typeof window !== "undefined") {
        const key = status.userEmail
          ? `lhe_gcal_dismissed_${rol}_${status.userEmail.toLowerCase()}`
          : `lhe_gcal_dismissed_${rol}`;
        localStorage.setItem(key, "1");
      }
      await fetch("/api/google-calendar/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol, dismissedPrompt: true }),
      });
    } catch {}
  }, [rol, status.userEmail]);

  const toggleShareWithCell = useCallback(
    async (nextVal: boolean) => {
      setStatus((prev) => ({ ...prev, shareWithCell: nextVal }));
      try {
        await fetch("/api/google-calendar/status", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rol, shareWithCell: nextVal }),
        });
        await syncNow();
      } catch {}
    },
    [rol, syncNow]
  );

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(""), 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const disconnect = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    setFeedback("");
    try {
      const res = await fetch("/api/google-calendar/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || "No se pudo desconectar.");
      }
      setStatus((prev) => ({
        ...prev,
        connected: false,
        googleEmail: "",
        events: [],
        lastSyncError: "",
      }));
      onSyncedRef.current?.([]);
      setFeedback("✓ Google Calendar desconectado.");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("lhe-refresh-dashboard"));
      }
    } catch (err: any) {
      setFeedback(err?.message || "No se pudo desconectar.");
    } finally {
      setSyncing(false);
    }
  }, [rol, syncing]);

  const connectUrl = (returnTo?: string) => {
    let fallback = `/${rol}`;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("gcal");
      url.searchParams.delete("gcalMsg");
      fallback = `${url.pathname}${url.search}`;
    }
    return `/api/google-calendar/connect?rol=${rol}&returnTo=${encodeURIComponent(
      returnTo || fallback
    )}`;
  };

  return {
    status,
    syncing,
    feedback,
    syncNow,
    dismissPrompt,
    toggleShareWithCell,
    disconnect,
    connectUrl,
  };
}

/**
 * En el Calendario NO muestra banners ni avisos:
 * solo muestra la ventana inicial UNA sola vez cuando entra por primera vez.
 * Al darle "Sí, sincronizar", registra el correo de forma informativa para el Admin
 * y abre directamente la autorización OAuth de Google para tomar el token.
 */
export function GoogleCalendarSyncBanner({
  rol,
  isEs,
  onSynced,
}: {
  rol: PanelRole;
  isEs: boolean;
  onSynced?: (events: GoogleCalendarEventItem[]) => void;
  onOpenProfileSettings?: () => void;
}) {
  const { status, dismissPrompt, connectUrl } = useGoogleCalendarSync(
    rol,
    onSynced
  );

  const [showFirstTimeModal, setShowFirstTimeModal] = useState(false);

  useEffect(() => {
    if (status.loading || !status.configured || status.connected || status.dismissedPrompt) {
      setShowFirstTimeModal(false);
      return;
    }
    if (typeof window !== "undefined") {
      const key = status.userEmail
        ? `lhe_gcal_dismissed_${rol}_${status.userEmail.toLowerCase()}`
        : `lhe_gcal_dismissed_${rol}`;
      if (localStorage.getItem(key) === "1") return;
    }
    setShowFirstTimeModal(true);
  }, [
    status.loading,
    status.configured,
    status.connected,
    status.dismissedPrompt,
    status.userEmail,
    rol,
  ]);

  if (!showFirstTimeModal || typeof document === "undefined") {
    return null;
  }

  const closeModalOnce = () => {
    setShowFirstTimeModal(false);
    void dismissPrompt();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#1E192B]/50 p-4 backdrop-blur-sm"
      onClick={closeModalOnce}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[28px] border border-white/90 bg-white p-6 text-[#1E192B] shadow-[0_24px_60px_rgba(30, 25, 43,0.22)] sm:p-7"
      >
        <button
          type="button"
          onClick={closeModalOnce}
          aria-label={isEs ? "Cerrar" : "Close"}
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/55 transition hover:bg-[#FDECEF] hover:text-[#c42342]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2FF] text-[#0e32f0]">
            <CalendarCheck2 className="h-6 w-6" />
          </span>
          <div>
            <h3 className="text-lg font-extrabold leading-snug text-[#1E192B]">
              {isEs
                ? "¿Sincronizar con Google Calendar?"
                : "Sync with Google Calendar?"}
            </h3>
            {status.userEmail && (
              <p className="mt-0.5 text-xs text-[#1E192B]/60">
                {status.userEmail}
              </p>
            )}
          </div>
        </div>

        <p className="mt-3.5 text-xs leading-relaxed text-[#1E192B]/75">
          {isEs
            ? "Si deseas, podemos sincronizar tu agenda con Google Calendar para traer tus citas automáticamente y guardar allá tus sesiones. También puedes administrarlo cuando quieras desde tu Perfil."
            : "If you want, we can sync your schedule with Google Calendar automatically. You can also manage this anytime from your Profile."}
        </p>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <a
            href={connectUrl()}
            onClick={() => {
              if (typeof window !== "undefined") {
                const key = status.userEmail
                  ? `lhe_gcal_dismissed_${rol}_${status.userEmail.toLowerCase()}`
                  : `lhe_gcal_dismissed_${rol}`;
                localStorage.setItem(key, "1");
              }
            }}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0e32f0] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#4c0eb3]"
          >
            <Calendar className="h-4 w-4" />
            <span>{isEs ? "Sí, sincronizar" : "Yes, sync"}</span>
          </a>
          <button
            type="button"
            onClick={closeModalOnce}
            className="cursor-pointer rounded-full border border-[#1E192B]/15 bg-white px-5 py-3 text-xs font-bold text-[#1E192B]/75 transition hover:bg-[#FAF8F5]"
          >
            {isEs ? "Ahora no" : "Not now"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Envuelve el calendario de la aplicación sin bloquearlo nunca: el usuario
 * siempre puede usar el calendario propio de Love Heals libremente. Google
 * Calendar se ofrece solo como una segunda opción voluntaria (y descartable)
 * para unificar citas médicas/EPS/oficina y recibir recordatorios allá.
 */
export function GoogleCalendarGate({
  rol,
  isEs,
  onSynced,
  onOpenProfileSettings,
  children,
}: {
  rol: PanelRole;
  isEs: boolean;
  onSynced?: (events: GoogleCalendarEventItem[]) => void;
  onOpenProfileSettings?: () => void;
  children: React.ReactNode;
}) {
  const { status, feedback, dismissPrompt, connectUrl } = useGoogleCalendarSync(
    rol,
    onSynced
  );
  const [dismissedLocal, setDismissedLocal] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = status.userEmail
      ? `lhe_gcal_dismissed_${rol}_${status.userEmail.toLowerCase()}`
      : `lhe_gcal_dismissed_${rol}`;
    if (localStorage.getItem(key) === "1") {
      setDismissedLocal(true);
    }
  }, [rol, status.userEmail]);

  const showOptionalBanner =
    !status.loading &&
    status.configured &&
    !status.connected &&
    !status.dismissedPrompt &&
    !dismissedLocal;

  const handleDismiss = () => {
    setDismissedLocal(true);
    void dismissPrompt();
  };

  return (
    <div className="space-y-4">
      {showOptionalBanner && (
        <div className="relative flex flex-col gap-4 rounded-[26px] border border-[#0e32f0]/15 bg-gradient-to-r from-[#EEF2FF]/80 via-white to-[#FAF8F5] p-4 text-[#1E192B] shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3.5 pr-6 sm:pr-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0e32f0] shadow-2xs ring-1 ring-[#0e32f0]/12">
              <CalendarCheck2 className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-[#1E192B] sm:text-base">
                  {isEs
                    ? "Sincronización con Google Calendar"
                    : "Google Calendar Sync"}
                </h3>
                <span className="inline-flex items-center rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#0e32f0]">
                  {isEs ? "Opcional" : "Optional"}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#1E192B]/70">
                {isEs
                  ? "Puedes usar este calendario directamente sin ningún problema. Si en tu EPS, consultorio u oficina te agendan citas en Google, conéctalo opcionalmente para tener todo en un mismo lugar y recibir sus notificaciones."
                  : "You can use this calendar directly with no problem. If your clinic, doctor's office, or work schedules events in Google, optionally connect it to keep everything in one place and get notifications."}
              </p>
              {feedback && (
                <p className="mt-1.5 text-[11px] font-semibold text-[#c42342]">
                  {feedback}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href={connectUrl()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0e32f0] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#4c0eb3]"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>
                {isEs ? "Conectar Google" : "Connect Google"}
              </span>
            </a>
            <button
              type="button"
              onClick={handleDismiss}
              className="cursor-pointer rounded-full border border-[#1E192B]/12 bg-white px-4 py-2.5 text-xs font-bold text-[#1E192B]/70 transition hover:bg-[#FAF8F5]"
            >
              {isEs ? "Usar solo aquí" : "Not now"}
            </button>
            {onOpenProfileSettings && (
              <button
                type="button"
                onClick={onOpenProfileSettings}
                className="cursor-pointer rounded-full px-3 py-2 text-xs font-bold text-[#0e32f0] transition hover:underline"
              >
                {isEs ? "Perfil" : "Profile"}
              </button>
            )}
          </div>
        </div>
      )}

      <div>{children}</div>
    </div>
  );
}

/**
 * Tarjeta sencilla en Perfil: solo Conectado (Sincronizar / Desconectar) o Desconectado (Conectar directo).
 */
export function GoogleCalendarProfileCard({
  rol,
  isEs,
  showCellShareToggle = false,
}: {
  rol: PanelRole;
  isEs: boolean;
  showCellShareToggle?: boolean;
}) {
  const {
    status,
    syncing,
    feedback,
    toggleShareWithCell,
    disconnect,
    connectUrl,
  } = useGoogleCalendarSync(rol);

  const { pedirConfirmacion, modalProps } = useModalConfirmacion();

  const handleDisconnect = async () => {
    if (syncing || status.loading) return;
    const ok = await pedirConfirmacion({
      tone: "warning",
      title: isEs
        ? "¿Desconectar Google Calendar?"
        : "Disconnect Google Calendar?",
      description: isEs
        ? "Dejaremos de sincronizar citas con tu cuenta de Google. Puedes volver a conectarla cuando quieras."
        : "We will stop syncing events with your Google account. You can reconnect anytime.",
      confirmLabel: isEs ? "Desconectar" : "Disconnect",
      cancelLabel: isEs ? "Cancelar" : "Cancel",
    });
    if (ok) {
      await disconnect();
    }
  };

  return (
    <div className="rounded-[28px] border border-espresso/8 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              status.connected
                ? "bg-[#E5F6EC] text-[#4c0eb3]"
                : "bg-[#EEF2FF] text-[#0e32f0]"
            }`}
          >
            {status.connected ? (
              <CalendarCheck2 className="h-5 w-5" />
            ) : (
              <Calendar className="h-5 w-5" />
            )}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#1E192B]">
                Google Calendar
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  status.connected
                    ? "bg-[#E5F6EC] text-[#4c0eb3]"
                    : "bg-[#FAF8F5] text-[#1E192B]/55"
                }`}
              >
                {status.connected
                  ? isEs
                    ? "Conectado"
                    : "Connected"
                  : isEs
                    ? "Desconectado"
                    : "Disconnected"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#1E192B]/60">
              {status.connected
                ? status.googleEmail || status.userEmail
                : isEs
                  ? "Sincroniza tus citas con tu calendario de Google."
                  : "Sync your appointments with Google Calendar."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status.loading ? (
            <span className="rounded-full bg-[#FAF8F5] px-3.5 py-2 text-xs font-semibold text-[#1E192B]/45">
              {isEs ? "Verificando..." : "Checking..."}
            </span>
          ) : status.connected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={syncing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FDECEF] px-3.5 py-2 text-xs font-bold text-[#c42342] transition hover:bg-[#c42342] hover:text-white disabled:cursor-not-allowed disabled:opacity-55"
            >
              <Unlink className="h-3.5 w-3.5" />
              <span>
                {syncing
                  ? isEs
                    ? "Desconectando..."
                    : "Disconnecting..."
                  : isEs
                    ? "Desconectar"
                    : "Disconnect"}
              </span>
            </button>
          ) : (
            <a
              href={connectUrl()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0e32f0] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#4c0eb3]"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{isEs ? "Conectar" : "Connect"}</span>
            </a>
          )}
        </div>
      </div>

      {status.connected && showCellShareToggle && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] px-4 py-3">
          <p className="text-xs font-semibold text-[#1E192B]/80">
            {isEs
              ? "Compartir mis citas de Google en la célula familiar"
              : "Share my Google appointments with family cell"}
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={status.shareWithCell}
            onClick={() => void toggleShareWithCell(!status.shareWithCell)}
            className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
              status.shareWithCell ? "bg-[#0e32f0]" : "bg-[#1E192B]/20"
            }`}
          >
            <span
              className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                status.shareWithCell ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>
      )}

      {(feedback || status.lastSyncError) && (
        <p
          className={`mt-2.5 text-xs font-semibold ${
            status.lastSyncError || !feedback.startsWith("✓")
              ? "text-[#c42342]"
              : "text-[#4c0eb3]"
          }`}
        >
          {status.lastSyncError || feedback}
        </p>
      )}

      <ModalConfirmacion {...modalProps} />
    </div>
  );
}
