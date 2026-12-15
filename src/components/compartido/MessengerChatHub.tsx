"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  ExternalLink,
  Link2,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import type { AppRoleKey } from "@/lib/auth";

interface MessengerContact {
  id: number;
  nombre: string;
  rol: AppRoleKey;
  especialidad?: string;
  avatarUrl?: string;
}

interface MessengerMessage {
  id: string;
  senderId: number;
  senderName: string;
  senderRole: AppRoleKey;
  text: string;
  traducciones?: {
    en?: string;
    es?: string;
  };
  link?: string;
  bookingCard?: {
    sessionId: number;
    date: string;
    modality: string;
    status: "confirmed" | "pending";
    linkOrPlace?: string;
  };
  createdAt: string;
}

interface ThreadPayload {
  threadKey: string;
  participants: number[];
  messages: MessengerMessage[];
  lastReadBy: Record<string, string>;
  updatedAt: string;
}

interface MessengerChatHubProps {
  rol: AppRoleKey;
  isEs: boolean;
  onBookingAccepted?: () => void;
}

const COMMUNITY_KEY = "community:general";

function buildDmKey(a: number, b: number) {
  return `dm:${Math.min(a, b)}:${Math.max(a, b)}`;
}

const ROLE_LABELS: Record<AppRoleKey, { es: string; en: string; badge: string }> = {
  sanador: {
    es: "Sanador",
    en: "Healer",
    badge: "bg-[#EAF6F4] text-[#166064]",
  },
  paciente: {
    es: "Paciente",
    en: "Patient",
    badge: "bg-[#FCECEE] text-[#9E2A47]",
  },
  cuidador: {
    es: "Cuidador",
    en: "Caregiver",
    badge: "bg-[#FFF0B5] text-[#7A5C00]",
  },
  admin: {
    es: "Equipo",
    en: "Team",
    badge: "bg-[#261C14]/10 text-[#261C14]",
  },
};

export function openMessengerChat(opts?: {
  targetUserId?: number;
  community?: boolean;
}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("lhe-open-messenger", { detail: opts || {} })
  );
}

export function MessengerChatHub({
  rol,
  isEs,
  onBookingAccepted,
}: MessengerChatHubProps) {
  const t = useCallback((es: string, en: string) => (isEs ? es : en), [isEs]);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [me, setMe] = useState<MessengerContact | null>(null);
  const [contacts, setContacts] = useState<MessengerContact[]>([]);
  const [threads, setThreads] = useState<Record<string, ThreadPayload>>({});
  const [communityThread, setCommunityThread] = useState<ThreadPayload>({
    threadKey: COMMUNITY_KEY,
    participants: [],
    messages: [],
    lastReadBy: {},
    updatedAt: "",
  });
  const [bookingsByUserId, setBookingsByUserId] = useState<Record<number, any[]>>({});
  const [unreadByThread, setUnreadByThread] = useState<Record<string, number>>({});
  const [unreadTotal, setUnreadTotal] = useState(0);

  const [selectedKey, setSelectedKey] = useState<string>(COMMUNITY_KEY);
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState<"all" | "sanador" | "paciente" | "cuidador">("all");

  const [draft, setDraft] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [draftLink, setDraftLink] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const pendingTargetRef = useRef<number | null>(null);

  // Aceptar reserva inline dentro del chat (para sanador)
  const [acceptingBooking, setAcceptingBooking] = useState<any | null>(null);
  const [acceptLink, setAcceptLink] = useState("");
  const [acceptNote, setAcceptNote] = useState("");
  const [acceptBusy, setAcceptBusy] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const fetchMessenger = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`/api/mensajes?rol=${rol}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json?.ok) {
          setMe(json.me || null);
          setContacts(Array.isArray(json.contacts) ? json.contacts : []);
          setThreads(json.threads || {});
          if (json.communityThread) setCommunityThread(json.communityThread);
          setBookingsByUserId(json.bookingsByUserId || {});
          setUnreadByThread(json.unreadByThread || {});
          setUnreadTotal(Number(json.unreadTotal || 0));
        }
      } catch {
        /* ignore */
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [rol]
  );

  useEffect(() => {
    void fetchMessenger(false);
    const interval = window.setInterval(
      () => void fetchMessenger(true),
      open ? 3500 : 12000
    );
    return () => window.clearInterval(interval);
  }, [fetchMessenger, open]);

  // Escuchar apertura directa desde cualquier botón del panel
  useEffect(() => {
    const onOpenEvt = (e: Event) => {
      const detail = (e as CustomEvent)?.detail || {};
      setOpen(true);
      void fetchMessenger(true);
      if (detail.community) {
        pendingTargetRef.current = null;
        setSelectedKey(COMMUNITY_KEY);
        setMobileView("chat");
      } else if (detail.targetUserId) {
        const targetId = Number(detail.targetUserId);
        if (me?.id) {
          pendingTargetRef.current = null;
          setSelectedKey(buildDmKey(me.id, targetId));
          setMobileView("chat");
        } else {
          pendingTargetRef.current = targetId;
        }
      }
    };
    window.addEventListener("lhe-open-messenger", onOpenEvt);
    return () => window.removeEventListener("lhe-open-messenger", onOpenEvt);
  }, [fetchMessenger, me?.id]);

  useEffect(() => {
    if (me?.id && pendingTargetRef.current) {
      setSelectedKey(buildDmKey(me.id, pendingTargetRef.current));
      setMobileView("chat");
      pendingTargetRef.current = null;
    }
  }, [me?.id]);

  const markRead = useCallback(
    async (threadKey: string) => {
      if (!unreadByThread[threadKey]) return;
      setUnreadByThread((prev) => ({ ...prev, [threadKey]: 0 }));
      setUnreadTotal((prev) => Math.max(0, prev - (unreadByThread[threadKey] || 0)));
      try {
        await fetch("/api/mensajes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rol, action: "mark_read", threadKey }),
        });
      } catch {}
    },
    [rol, unreadByThread]
  );

  useEffect(() => {
    if (open && selectedKey) {
      void markRead(selectedKey);
    }
  }, [open, selectedKey, markRead]);

  const activeContact = useMemo(() => {
    if (selectedKey === COMMUNITY_KEY || !me?.id) return null;
    const parts = selectedKey.split(":");
    const a = Number(parts[1]);
    const b = Number(parts[2]);
    const otherId = a === me.id ? b : a;
    return contacts.find((c) => c.id === otherId) || null;
  }, [selectedKey, me?.id, contacts]);

  const activeMessages: MessengerMessage[] = useMemo(() => {
    if (selectedKey === COMMUNITY_KEY) {
      return communityThread.messages || [];
    }
    return threads[selectedKey]?.messages || [];
  }, [selectedKey, communityThread.messages, threads]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, activeMessages.length, selectedKey]);

  const sortedContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => {
        if (filterRole !== "all" && c.rol !== filterRole) return false;
        if (!q) return true;
        return (
          c.nombre.toLowerCase().includes(q) ||
          (c.especialidad || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (!me?.id) return 0;
        const thA = threads[buildDmKey(me.id, a.id)];
        const thB = threads[buildDmKey(me.id, b.id)];
        const tA = thA?.updatedAt || "";
        const tB = thB?.updatedAt || "";
        if (tA !== tB) return tB.localeCompare(tA);
        const bA = (bookingsByUserId[a.id] || []).length;
        const bB = (bookingsByUserId[b.id] || []).length;
        if (bA !== bB) return bB - bA;
        return a.nombre.localeCompare(b.nombre);
      });
  }, [contacts, search, filterRole, me?.id, threads, bookingsByUserId]);

  const activeBookings = useMemo(() => {
    if (!activeContact) return [];
    return bookingsByUserId[activeContact.id] || [];
  }, [activeContact, bookingsByUserId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!draft.trim() && !draftLink.trim()) || sending) return;
    setSending(true);
    setSendError("");
    try {
      const isComm = selectedKey === COMMUNITY_KEY;
      const res = await fetch("/api/mensajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rol,
          action: "send",
          threadKey: selectedKey,
          targetUserId: isComm ? 0 : activeContact?.id || 0,
          text: draft.trim(),
          link: draftLink.trim(),
          locale: isEs ? "es" : "en",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setSendError(json?.error || t("No se pudo enviar el mensaje.", "Could not send message."));
        return;
      }
      if (json.message) {
        const sentMsg = json.message as MessengerMessage;
        if (isComm) {
          setCommunityThread((prev) => ({
            ...prev,
            messages: [...(prev.messages || []), sentMsg],
            updatedAt: sentMsg.createdAt,
          }));
        } else if (json.threadKey) {
          const tk = String(json.threadKey);
          setThreads((prev) => ({
            ...prev,
            [tk]: {
              threadKey: tk,
              participants: prev[tk]?.participants || [],
              lastReadBy: prev[tk]?.lastReadBy || {},
              messages: [...(prev[tk]?.messages || []), sentMsg],
              updatedAt: sentMsg.createdAt,
            },
          }));
        }
      }
      setDraft("");
      setDraftLink("");
      setShowLinkInput(false);
      await fetchMessenger(true);
    } catch {
      setSendError(t("Error de conexión al enviar.", "Connection error while sending."));
    } finally {
      setSending(false);
    }
  };

  const handleAcceptBookingInChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptingBooking || !acceptLink.trim() || acceptBusy) return;
    setAcceptBusy(true);
    try {
      const res = await fetch("/api/mensajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rol,
          action: "accept_booking",
          sessionId: acceptingBooking.id,
          targetUserId: activeContact?.id || 0,
          enlace_o_lugar: acceptLink.trim(),
          mensaje_sanador: acceptNote.trim(),
          locale: isEs ? "es" : "en",
        }),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        setAcceptingBooking(null);
        setAcceptLink("");
        setAcceptNote("");
        await fetchMessenger(true);
        onBookingAccepted?.();
      }
    } finally {
      setAcceptBusy(false);
    }
  };

  const formatTime = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const formatShortDate = (raw?: string) => {
    if (!raw) return "";
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      day: "numeric",
      month: "short",
      hour: raw.includes("T") ? "numeric" : undefined,
      minute: raw.includes("T") ? "2-digit" : undefined,
    });
  };

  return (
    <>
      {/* Botón flotante tipo Messenger accesible en todo momento */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void fetchMessenger(true);
        }}
        aria-label={t("Abrir mensajes y comunidad", "Open messages & community")}
        className="fixed bottom-24 right-4 z-[65] inline-flex cursor-pointer items-center gap-2 rounded-full bg-gradient-to-r from-[#239BA2] to-[#166064] px-4 py-3 text-xs font-extrabold text-white shadow-[0_12px_30px_rgba(22,96,100,0.38)] transition hover:scale-105 active:scale-95 lg:bottom-6 lg:right-6"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">{t("Mensajes", "Messages")}</span>
        {unreadTotal > 0 && (
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E8809A] px-1.5 text-[10px] font-extrabold text-white">
            {unreadTotal > 99 ? "99+" : unreadTotal}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-[#261C14]/50 p-0 backdrop-blur-xs sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-5xl flex-col overflow-hidden bg-[#F9F8F3] shadow-2xl sm:h-[84vh] sm:rounded-[32px] sm:border sm:border-white/80"
            >
              {/* Barra superior Messenger */}
              <div className="flex items-center justify-between border-b border-[#261C14]/8 bg-white px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#239BA2] to-[#166064] text-white shadow-xs">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#261C14] sm:text-base">
                      {t("Mensajes y Comunidad", "Messages & Community")}
                    </h2>
                    <p className="text-[11px] text-[#261C14]/55">
                      {t(
                        "Conversa dentro de la plataforma sin perder trazabilidad",
                        "Chat inside the platform with full session traceability"
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/65 transition hover:bg-[#FCECEE] hover:text-[#C94A6A]"
                  aria-label={t("Cerrar", "Close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cuerpo 2 columnas tipo Messenger */}
              <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
                {/* SIDEBAR DE CONVERSACIONES (4 cols) */}
                <aside
                  className={`flex min-h-0 flex-col border-r border-[#261C14]/8 bg-white md:col-span-4 ${
                    mobileView === "chat" ? "hidden md:flex" : "flex"
                  }`}
                >
                  <div className="space-y-2.5 border-b border-[#261C14]/6 p-3.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#261C14]/40" />
                      <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t("Buscar personas...", "Search people...")}
                        className="w-full rounded-full border border-[#261C14]/10 bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs text-[#261C14] focus:border-[#239BA2] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(
                        [
                          ["all", t("Todos", "All")],
                          ["sanador", t("Sanadores", "Healers")],
                          ["paciente", t("Pacientes", "Patients")],
                          ["cuidador", t("Cuidadores", "Caregivers")],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setFilterRole(id)}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            filterRole === id
                              ? "bg-[#261C14] text-white"
                              : "bg-[#FAF7F2] text-[#261C14]/65 hover:bg-[#FCECEE]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 space-y-1">
                    {/* Sala grupal de comunidad */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedKey(COMMUNITY_KEY);
                        setMobileView("chat");
                      }}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                        selectedKey === COMMUNITY_KEY
                          ? "bg-[#EAF6F4]"
                          : "hover:bg-[#FAF7F2]"
                      }`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E8809A] to-[#C94A6A] text-white shadow-xs">
                        <Users className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-extrabold text-[#261C14]">
                            {t("Comunidad Love Heals", "Love Heals Community")}
                          </span>
                          {(unreadByThread[COMMUNITY_KEY] || 0) > 0 && (
                            <span className="rounded-full bg-[#E8809A] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                              {unreadByThread[COMMUNITY_KEY]}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-[#261C14]/60">
                          {communityThread.messages?.length
                            ? communityThread.messages[
                                communityThread.messages.length - 1
                              ].text
                            : t(
                                "Espacio abierto para compartir y apoyarse",
                                "Open space to share & support"
                              )}
                        </p>
                      </div>
                    </button>

                    {loading && contacts.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#261C14]/45">
                        {t("Cargando contactos...", "Loading contacts...")}
                      </p>
                    ) : (
                      sortedContacts.map((c) => {
                        if (!me?.id) return null;
                        const dmKey = buildDmKey(me.id, c.id);
                        const th = threads[dmKey];
                        const lastMsg = th?.messages?.[th.messages.length - 1];
                        const unread = unreadByThread[dmKey] || 0;
                        const hasBooking = (bookingsByUserId[c.id] || []).length > 0;
                        const roleMeta = ROLE_LABELS[c.rol] || ROLE_LABELS.paciente;

                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedKey(dmKey);
                              setMobileView("chat");
                            }}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl p-2.5 text-left transition ${
                              selectedKey === dmKey
                                ? "bg-[#FCECEE]/80"
                                : "hover:bg-[#FAF7F2]"
                            }`}
                          >
                            {c.avatarUrl ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.nombre}
                                className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white"
                              />
                            ) : (
                              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FAF7F2] text-sm font-extrabold text-[#261C14] ring-1 ring-[#261C14]/10">
                                {c.nombre.charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="truncate text-xs font-bold text-[#261C14]">
                                  {c.nombre}
                                </span>
                                {unread > 0 ? (
                                  <span className="rounded-full bg-[#C94A6A] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                                    {unread}
                                  </span>
                                ) : hasBooking ? (
                                  <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-[#239BA2]" />
                                ) : null}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${roleMeta.badge}`}
                                >
                                  {isEs ? roleMeta.es : roleMeta.en}
                                </span>
                                <span className="truncate text-[11px] text-[#261C14]/55">
                                  {lastMsg
                                    ? lastMsg.traducciones?.[isEs ? "es" : "en"] ||
                                      lastMsg.text
                                    : c.especialidad ||
                                      t("Toca para conversar", "Tap to chat")}
                                </span>
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>

                {/* ÁREA DE CONVERSACIÓN (8 cols) */}
                <section
                  className={`flex min-h-0 flex-col bg-[#F9F8F3] md:col-span-8 ${
                    mobileView === "list" ? "hidden md:flex" : "flex"
                  }`}
                >
                  {/* Cabecera del hilo */}
                  <div className="flex items-center justify-between gap-3 border-b border-[#261C14]/8 bg-white px-4 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setMobileView("list")}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14] md:hidden"
                        aria-label={t("Volver", "Back")}
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>

                      {selectedKey === COMMUNITY_KEY ? (
                        <>
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#E8809A] to-[#C94A6A] text-white">
                            <Sparkles className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#261C14]">
                              {t("Comunidad Love Heals", "Love Heals Community")}
                            </p>
                            <p className="truncate text-[11px] text-[#261C14]/55">
                              {t(
                                "Pacientes, cuidadores y sanadores conectados",
                                "Patients, caregivers & healers connected"
                              )}
                            </p>
                          </div>
                        </>
                      ) : activeContact ? (
                        <>
                          {activeContact.avatarUrl ? (
                            <img
                              src={activeContact.avatarUrl}
                              alt={activeContact.nombre}
                              className="h-10 w-10 shrink-0 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF6F4] text-sm font-extrabold text-[#166064]">
                              {activeContact.nombre.charAt(0).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#261C14]">
                              {activeContact.nombre}
                            </p>
                            <p className="truncate text-[11px] text-[#261C14]/60">
                              {isEs
                                ? ROLE_LABELS[activeContact.rol]?.es
                                : ROLE_LABELS[activeContact.rol]?.en}
                              {activeContact.especialidad
                                ? ` · ${activeContact.especialidad}`
                                : ""}
                            </p>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Tarjeta de reservas activas dentro del chat (para confirmar o ver link sin salir del chat) */}
                  {activeBookings.length > 0 && (
                    <div className="border-b border-[#261C14]/8 bg-[#FFFDF9] px-4 py-2.5 space-y-2">
                      {activeBookings.slice(0, 2).map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#239BA2]/20 bg-[#EAF6F4]/60 px-3.5 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Video className="h-4 w-4 shrink-0 text-[#166064]" />
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#261C14]">
                                {formatShortDate(b.fecha_sesion)} ·{" "}
                                {b.modalidad === "presencial"
                                  ? t("Presencial", "In person")
                                  : "Online"}
                              </p>
                              {b.confirmed && b.link && (
                                <p className="truncate text-[11px] text-[#166064]">
                                  {b.link}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {b.confirmed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#166064]">
                                <CheckCircle2 className="h-3 w-3" />
                                {t("Confirmada", "Confirmed")}
                              </span>
                            ) : rol === "sanador" || rol === "admin" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setAcceptingBooking(b);
                                  setAcceptLink(b.link || "");
                                  setAcceptNote("");
                                }}
                                className="cursor-pointer rounded-full bg-[#166064] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#0f484b]"
                              >
                                {t("Aceptar reserva", "Accept booking")}
                              </button>
                            ) : (
                              <span className="rounded-full bg-[#FFF4D1] px-2.5 py-1 text-[10px] font-bold text-[#8A6A00]">
                                {t("Pendiente", "Pending")}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}

                      {acceptingBooking && (
                        <form
                          onSubmit={handleAcceptBookingInChat}
                          className="rounded-2xl border border-[#166064]/20 bg-white p-3 space-y-2"
                        >
                          <p className="text-[11px] font-extrabold text-[#166064]">
                            {acceptingBooking.modalidad === "presencial"
                              ? t("Confirmar con dirección *", "Confirm with address *")
                              : t(
                                  "Confirmar con enlace (Zoom / Meet) *",
                                  "Confirm with link (Zoom / Meet) *"
                                )}
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              required
                              type="text"
                              value={acceptLink}
                              onChange={(e) => setAcceptLink(e.target.value)}
                              placeholder={
                                acceptingBooking.modalidad === "presencial"
                                  ? t("Dirección del encuentro", "Meeting address")
                                  : "https://meet.google.com/..."
                              }
                              className="rounded-xl border border-[#261C14]/15 bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#239BA2] focus:bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              value={acceptNote}
                              onChange={(e) => setAcceptNote(e.target.value)}
                              placeholder={t("Mensaje opcional...", "Optional note...")}
                              className="rounded-xl border border-[#261C14]/15 bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#239BA2] focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setAcceptingBooking(null)}
                              className="rounded-full px-3 py-1 text-[11px] font-bold text-[#261C14]/65 hover:bg-[#FAF7F2]"
                            >
                              {t("Cancelar", "Cancel")}
                            </button>
                            <button
                              type="submit"
                              disabled={acceptBusy}
                              className="rounded-full bg-[#166064] px-3.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                            >
                              {acceptBusy
                                ? t("Confirmando...", "Confirming...")
                                : t("Confirmar y enviar", "Confirm & send")}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Mensajes */}
                  <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                    {activeMessages.length === 0 ? (
                      <div className="mx-auto mt-10 max-w-xs rounded-3xl bg-white p-5 text-center shadow-2xs ring-1 ring-[#261C14]/6">
                        <p className="text-xs font-bold text-[#261C14]">
                          {t("Aún no hay mensajes aquí", "No messages here yet")}
                        </p>
                        <p className="mt-1 text-[11px] text-[#261C14]/55">
                          {t(
                            "Escribe el primer mensaje para conversar y mantener todo registrado en la plataforma.",
                            "Send the first message to chat and keep everything tracked inside the platform."
                          )}
                        </p>
                      </div>
                    ) : (
                      activeMessages.map((msg) => {
                        const isMine = me?.id ? Number(msg.senderId) === me.id : false;
                        const displayText =
                          msg.traducciones?.[isEs ? "es" : "en"] || msg.text;
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${
                              isMine ? "items-end" : "items-start"
                            }`}
                          >
                            {!isMine && (
                              <span className="mb-1 px-2 text-[10px] font-bold text-[#261C14]/55">
                                {msg.senderName} ·{" "}
                                {isEs
                                  ? ROLE_LABELS[msg.senderRole]?.es
                                  : ROLE_LABELS[msg.senderRole]?.en}
                              </span>
                            )}
                            <div
                              className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs ${
                                isMine
                                  ? "rounded-br-md bg-gradient-to-br from-[#239BA2] to-[#166064] text-white"
                                  : "rounded-bl-md bg-white text-[#261C14] ring-1 ring-[#261C14]/8"
                              }`}
                            >
                              {msg.bookingCard && (
                                <div
                                  className={`mb-2 flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                                    isMine
                                      ? "bg-white/15 text-white"
                                      : "bg-[#EAF6F4] text-[#166064]"
                                  }`}
                                >
                                  <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
                                  <span>
                                    {t("Sesión confirmada", "Session confirmed")} ·{" "}
                                    {formatShortDate(msg.bookingCard.date)}
                                  </span>
                                </div>
                              )}
                              <p className="whitespace-pre-wrap break-words">
                                {displayText}
                              </p>
                              {msg.link && (
                                <a
                                  href={
                                    /^https?:\/\//i.test(msg.link)
                                      ? msg.link
                                      : undefined
                                  }
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold underline ${
                                    isMine
                                      ? "bg-white/15 text-white"
                                      : "bg-[#EAF6F4] text-[#166064]"
                                  }`}
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span className="max-w-[220px] truncate">
                                    {msg.link}
                                  </span>
                                </a>
                              )}
                            </div>
                            <span className="mt-0.5 px-2 text-[9px] text-[#261C14]/40">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={listEndRef} />
                  </div>

                  {/* Barra para escribir mensaje */}
                  <form
                    onSubmit={handleSend}
                    className="border-t border-[#261C14]/8 bg-white p-3 space-y-2"
                  >
                    {sendError && (
                      <p className="rounded-xl bg-[#FCECEE] px-3 py-1.5 text-[11px] font-bold text-[#C94A6A]">
                        {sendError}
                      </p>
                    )}
                    {showLinkInput && (
                      <input
                        type="text"
                        value={draftLink}
                        onChange={(e) => setDraftLink(e.target.value)}
                        placeholder={t(
                          "Pega un enlace (Zoom, Meet o recurso)...",
                          "Paste a link (Zoom, Meet, or resource)..."
                        )}
                        className="w-full rounded-xl border border-[#261C14]/12 bg-[#FAF7F2] px-3 py-1.5 text-xs focus:border-[#239BA2] focus:bg-white focus:outline-none"
                      />
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowLinkInput((v) => !v)}
                        title={t("Adjuntar enlace", "Attach link")}
                        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                          showLinkInput
                            ? "bg-[#EAF6F4] text-[#166064]"
                            : "bg-[#FAF7F2] text-[#261C14]/55 hover:bg-[#FCECEE]"
                        }`}
                      >
                        <Link2 className="h-4 w-4" />
                      </button>
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={t("Escribe un mensaje...", "Write a message...")}
                        className="flex-1 rounded-full border border-[#261C14]/12 bg-[#FAF7F2] px-4 py-2 text-xs text-[#261C14] focus:border-[#239BA2] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sending || (!draft.trim() && !draftLink.trim())}
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#239BA2] text-white shadow-xs transition hover:bg-[#166064] disabled:opacity-45"
                        aria-label={t("Enviar", "Send")}
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </form>
                </section>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
