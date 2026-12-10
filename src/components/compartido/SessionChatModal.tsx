"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import type { SessionChatMessage } from "@/lib/session-chat";
import { useAutoTranslateChatMessages } from "@/lib/use-auto-translate";

interface SessionChatModalProps {
  open: boolean;
  onClose: () => void;
  sessionId: number | string | null;
  viewerRole: "sanador" | "paciente";
  title: string;
  subtitle?: string;
  counterpartName: string;
  counterpartAvatar?: string;
  initialLink?: string;
  isConfirmed?: boolean;
  onUpdated?: () => void;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

export function SessionChatModal({
  open,
  onClose,
  sessionId,
  viewerRole,
  title,
  subtitle,
  counterpartName,
  counterpartAvatar,
  initialLink = "",
  isConfirmed = false,
  onUpdated,
  t,
  isEs,
}: SessionChatModalProps) {
  const [rawMessages, setMessages] = useState<SessionChatMessage[]>([]);
  const messages = useAutoTranslateChatMessages(rawMessages, isEs ? "es" : "en");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [link, setLink] = useState(initialLink);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [confirmed, setConfirmed] = useState(isConfirmed);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLink(initialLink);
    setConfirmed(isConfirmed);
  }, [initialLink, isConfirmed, sessionId]);

  const fetchChat = async (silent = false) => {
    if (!sessionId) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/sesiones/chat?sessionId=${sessionId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setMessages(Array.isArray(json.messages) ? json.messages : []);
        const rawLoc = String(json.enlace_o_lugar || "");
        if (/\[CONFIRMADA\]/i.test(rawLoc)) setConfirmed(true);
        const extracted = rawLoc.split(" | ")[1]?.trim() || "";
        if (extracted && !link) setLink(extracted);
      }
    } catch {
      // ignore polling error
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (!open || !sessionId) return;
    void fetchChat(false);
    const timer = setInterval(() => void fetchChat(true), 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !sessionId) return null;

  const isHealer = viewerRole === "sanador";
  const accentBtn = isHealer
    ? "bg-[#239BA2] hover:bg-[#166064]"
    : "bg-[#C94A6A] hover:bg-[#B03052]";

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!text.trim() && !link.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/sesiones/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: Number(sessionId),
          text: text.trim(),
          link: isHealer ? link.trim() : "",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || t("No se pudo enviar el mensaje.", "Could not send message."));
        return;
      }
      setMessages(Array.isArray(json.messages) ? json.messages : []);
      setText("");
      setShowLinkInput(false);
      if (isHealer) setConfirmed(true);
      onUpdated?.();
    } catch {
      setError(t("Error de conexión al enviar.", "Connection error while sending."));
    } finally {
      setSending(false);
    }
  };

  const formatMsgTime = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div
      className="!mt-0 fixed inset-0 z-[75] flex items-end justify-center bg-[#261C14]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[88dvh] max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[32px] bg-white shadow-2xl sm:h-[min(560px,86dvh)] sm:max-h-[86dvh] sm:rounded-[32px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-[#261C14]/8 bg-[#FAF7F2] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {counterpartAvatar ? (
              <img
                src={counterpartAvatar}
                alt={counterpartName}
                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white"
              />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-sm font-bold text-white">
                {(counterpartName || "L").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-sm font-bold text-[#261C14]">
                  {counterpartName}
                </h3>
                {confirmed && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EAF6F4] px-2 py-0.5 text-[10px] font-bold text-[#166064]">
                    <CheckCircle2 className="h-3 w-3" />
                    {t("Confirmada", "Confirmed")}
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-[#261C14]/60">
                {title}
                {subtitle ? ` · ${subtitle}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("Cerrar", "Close")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#261C14]/70 shadow-2xs hover:text-[#C94A6A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Franja de enlace si ya hay sala compartida */}
        {link && (
          <div className="flex items-center justify-between gap-2 border-b border-[#239BA2]/15 bg-[#EAF6F4]/75 px-5 py-2.5 text-xs text-[#166064]">
            <span className="truncate font-semibold">
              {/^https?:\/\//i.test(link)
                ? t("Enlace de la sesión listo", "Session link ready")
                : link}
            </span>
            {/^https?:\/\//i.test(link) && (
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#239BA2] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#166064]"
              >
                <ExternalLink className="h-3 w-3" />
                {t("Entrar", "Join")}
              </a>
            )}
          </div>
        )}

        {/* Mensajes */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-white p-5">
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-[#261C14]/50">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t("Cargando conversación...", "Loading conversation...")}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/40">
                <MessageCircle className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-bold text-[#261C14]">
                {t("Inicia la conversación", "Start the conversation")}
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#261C14]/55">
                {isHealer
                  ? t(
                      "Envía un mensaje para confirmar la cita, compartir el enlace de Zoom/Meet o coordinar el horario.",
                      "Send a message to confirm the session, share the Zoom/Meet link, or coordinate timing."
                    )
                  : t(
                      "Escribe aquí cualquier duda, confirmación de horario o comentario para tu sanador.",
                      "Write any question, schedule confirmation, or note for your healer here."
                    )}
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isOwn =
                (isHealer && m.senderRole === "sanador") ||
                (!isHealer && m.senderRole !== "sanador");
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
                >
                  <span className="mb-1 px-1 text-[10px] font-semibold text-[#261C14]/45">
                    {isOwn ? t("Tú", "You") : m.senderName} · {formatMsgTime(m.createdAt)}
                  </span>
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                      isOwn
                        ? isHealer
                          ? "rounded-br-xs bg-[#239BA2] text-white"
                          : "rounded-br-xs bg-[#C94A6A] text-white"
                        : "rounded-bl-xs bg-[#FAF7F2] text-[#261C14]"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.link && (
                      <a
                        href={/^https?:\/\//i.test(m.link) ? m.link : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          isOwn
                            ? "bg-white/20 text-white hover:bg-white/30"
                            : "bg-white text-[#166064] ring-1 ring-[#239BA2]/25"
                        }`}
                      >
                        <ExternalLink className="h-3 w-3" />
                        {m.link}
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Barra de envío */}
        <form
          onSubmit={handleSend}
          className="border-t border-[#261C14]/8 bg-[#FAF7F2] p-3.5 space-y-2"
        >
          {error && (
            <p className="rounded-xl bg-[#FCECEE] px-3 py-1.5 text-[11px] font-semibold text-[#C94A6A]">
              {error}
            </p>
          )}

          {isHealer && showLinkInput && (
            <input
              className="w-full rounded-xl border border-[#261C14]/10 bg-white px-3.5 py-2 text-xs text-[#261C14] focus:border-[#239BA2] focus:outline-none"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder={t(
                "Enlace de Zoom / Meet o dirección presencial...",
                "Zoom / Meet link or in-person address..."
              )}
            />
          )}

          <div className="flex items-end gap-2">
            {isHealer && (
              <button
                type="button"
                onClick={() => setShowLinkInput((v) => !v)}
                title={t("Adjuntar enlace o lugar", "Attach link or place")}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition ${
                  showLinkInput || link
                    ? "border-[#239BA2] bg-[#EAF6F4] text-[#166064]"
                    : "border-[#261C14]/10 bg-white text-[#261C14]/65"
                }`}
              >
                <Link2 className="h-4 w-4" />
              </button>
            )}
            <textarea
              rows={1}
              className="max-h-24 min-h-[40px] flex-1 resize-none rounded-2xl border border-[#261C14]/10 bg-white px-4 py-2.5 text-xs text-[#261C14] placeholder:text-[#261C14]/40 focus:border-[#239BA2] focus:outline-none"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend(e);
                }
              }}
              placeholder={
                isHealer
                  ? t("Escribe un mensaje o confirmación...", "Write a message or confirmation...")
                  : t("Escribe tu respuesta al sanador...", "Write your reply to the healer...")
              }
            />
            <button
              type="submit"
              disabled={sending || (!text.trim() && !link.trim())}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white shadow-2xs transition disabled:opacity-50 ${accentBtn}`}
              aria-label={t("Enviar", "Send")}
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
