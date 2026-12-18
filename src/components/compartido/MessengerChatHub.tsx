"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DatePickerField } from "@/components/compartido/DatePickerField";
import {
  ALL_HALF_HOUR_SLOTS,
  formatAvailabilityDays,
  getNextAvailableDateForHealer,
  getScheduleForModality,
  isDateAvailableForHealer,
  isModalityAllowedForHealer,
  isSlotPastForDate,
  parseHealerAvailability,
  slotToMinutes,
} from "@/lib/horarios-sanador";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCheck,
  ExternalLink,
  Link2,
  MessageCircle,
  Search,
  Send,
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
    status: "confirmed" | "pending" | "rescheduled";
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

const ROLE_LABELS: Record<AppRoleKey, { es: string; en: string }> = {
  sanador: { es: "Sanador", en: "Healer" },
  paciente: { es: "Paciente", en: "Patient" },
  cuidador: { es: "Cuidador", en: "Caregiver" },
  admin: { es: "Admin", en: "Admin" },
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
  const [communityMembers, setCommunityMembers] = useState<MessengerContact[]>([]);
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
  const [onlineUserIds, setOnlineUserIds] = useState<number[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [typingByThread, setTypingByThread] = useState<
    Record<string, Record<number, { name: string; exp: number }>>
  >({});

  const wsRef = useRef<WebSocket | null>(null);
  const typingStopTimerRef = useRef<number | null>(null);

  const [selectedKey, setSelectedKey] = useState<string>(COMMUNITY_KEY);
  const openRef = useRef(open);
  openRef.current = open;
  const selectedKeyRef = useRef(selectedKey);
  selectedKeyRef.current = selectedKey;
  const meIdRef = useRef<number>(0);
  meIdRef.current = me?.id || 0;

  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  const [search, setSearch] = useState("");
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");

  const [draft, setDraft] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [draftLink, setDraftLink] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const pendingTargetRef = useRef<number | null>(null);

  // Aceptar o reprogramar reserva inline dentro del chat
  const [acceptingBooking, setAcceptingBooking] = useState<any | null>(null);
  const [acceptLink, setAcceptLink] = useState("");
  const [acceptNote, setAcceptNote] = useState("");
  const [acceptBusy, setAcceptBusy] = useState(false);

  const [reschedulingBooking, setReschedulingBooking] = useState<any | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("09:30");
  const [rescheduleModality, setRescheduleModality] = useState<"online" | "presencial">("online");
  const [rescheduleNote, setRescheduleNote] = useState("");
  const [rescheduleBusy, setRescheduleBusy] = useState(false);
  const [rescheduleCtx, setRescheduleCtx] = useState<{
    loading: boolean;
    asistenteRol: "paciente" | "cuidador" | "ambos";
    patientName: string;
    healerAvailability: any;
    healerModalidades: string;
    busySlots: Array<{
      dateStr: string;
      minutes: number;
      ownerLabel: string;
      title: string;
    }>;
  } | null>(null);

  const listEndRef = useRef<HTMLDivElement | null>(null);

  const fetchMessenger = useCallback(
    async (silent = true) => {
      if (!silent) setLoading(true);
      const startedAtMs = Date.now();
      try {
        const res = await fetch(`/api/mensajes?rol=${rol}`, { cache: "no-store" });
        const json = await res.json();
        if (res.ok && json?.ok) {
          setMe(json.me || null);
          setContacts(Array.isArray(json.contacts) ? json.contacts : []);
          setCommunityMembers(
            Array.isArray(json.communityMembers) ? json.communityMembers : []
          );
          const mergeMsgs = (
            serverMsgs: MessengerMessage[],
            prevMsgs: MessengerMessage[]
          ): MessengerMessage[] => {
            const ids = new Set(serverMsgs.map((m) => m.id));
            const keepLocal = prevMsgs.filter((m) => {
              if (ids.has(m.id)) return false;
              if (String(m.id).startsWith("temp-")) return true;
              const tMs = m.createdAt ? new Date(m.createdAt).getTime() : 0;
              return tMs >= startedAtMs - 2000;
            });
            return keepLocal.length > 0 ? [...serverMsgs, ...keepLocal] : serverMsgs;
          };

          const nextThreads = (json.threads || {}) as Record<string, ThreadPayload>;
          setThreads((prev) => {
            const merged: Record<string, ThreadPayload> = {};
            const allKeys = new Set([
              ...Object.keys(nextThreads),
              ...Object.keys(prev),
            ]);
            allKeys.forEach((k) => {
              const sTh = nextThreads[k];
              const pTh = prev[k];
              if (sTh && pTh) {
                merged[k] = {
                  ...sTh,
                  messages: mergeMsgs(sTh.messages || [], pTh.messages || []),
                };
              } else if (sTh) {
                merged[k] = sTh;
              } else if (pTh && (pTh.messages || []).some((m) => String(m.id).startsWith("temp-"))) {
                merged[k] = pTh;
              }
            });
            return merged;
          });

          if (json.communityThread) {
            setCommunityThread((prev) => ({
              ...json.communityThread,
              messages: mergeMsgs(
                json.communityThread.messages || [],
                prev.messages || []
              ),
            }));
          }
          setBookingsByUserId(json.bookingsByUserId || {});
          setUnreadByThread(json.unreadByThread || {});
          setUnreadTotal(Number(json.unreadTotal || 0));
          if (Array.isArray(json.onlineUserIds)) {
            setOnlineUserIds(json.onlineUserIds);
          }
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
      () => {
        if (typeof document === "undefined" || document.visibilityState === "visible") {
          void fetchMessenger(true);
        }
      },
      open ? (wsConnected ? 4000 : 1800) : 12000
    );
    const onFocusOrVis = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        void fetchMessenger(true);
      }
    };
    window.addEventListener("focus", onFocusOrVis);
    document.addEventListener("visibilitychange", onFocusOrVis);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocusOrVis);
      document.removeEventListener("visibilitychange", onFocusOrVis);
    };
  }, [fetchMessenger, open, wsConnected]);

  // Conexión WebSocket nativa propia (/ws/chat)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let disposed = false;
    let reconnectTimer: number | null = null;

    const connectWs = () => {
      if (disposed) return;
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/ws/chat?rol=${rol}`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (!disposed) setWsConnected(true);
      };

      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(String(evt.data || "{}"));
          if (data?.type === "ws:connected" || data?.type === "presence:sync") {
            if (Array.isArray(data.onlineUserIds)) {
              setOnlineUserIds(data.onlineUserIds.map(Number));
            }
            return;
          }

          if (data?.type === "chat:typing" && data.threadKey && data.userId) {
            const tk = String(data.threadKey);
            const uid = Number(data.userId);
            if (uid === meIdRef.current) return;
            setTypingByThread((prev) => {
              const next = { ...prev };
              const map = { ...(next[tk] || {}) };
              if (data.isTyping) {
                map[uid] = {
                  name: String(data.userName || ""),
                  exp: Date.now() + 3500,
                };
              } else {
                delete map[uid];
              }
              next[tk] = map;
              return next;
            });
            return;
          }

          if (data?.type === "chat:message" && data.threadKey && data.message) {
            const tk = String(data.threadKey);
            const incoming = data.message as MessengerMessage;

            if (tk === COMMUNITY_KEY) {
              setCommunityThread((prev) => {
                const exists = (prev.messages || []).some((m) => m.id === incoming.id);
                if (exists) return prev;
                return {
                  ...prev,
                  messages: [...(prev.messages || []), incoming],
                  updatedAt: incoming.createdAt,
                };
              });
            } else {
              setThreads((prev) => {
                const existingTh = prev[tk];
                const prevMsgs = existingTh?.messages || [];
                if (prevMsgs.some((m) => m.id === incoming.id)) return prev;
                return {
                  ...prev,
                  [tk]: {
                    threadKey: tk,
                    participants: existingTh?.participants || [],
                    lastReadBy: existingTh?.lastReadBy || {},
                    messages: [...prevMsgs, incoming],
                    updatedAt: incoming.createdAt,
                  },
                };
              });
            }

            setTypingByThread((prev) => {
              if (!prev[tk]?.[incoming.senderId]) return prev;
              const next = { ...prev };
              const map = { ...next[tk] };
              delete map[incoming.senderId];
              next[tk] = map;
              return next;
            });

            const isFromOther = Number(incoming.senderId) !== meIdRef.current;
            const viewingThisThread =
              openRef.current && selectedKeyRef.current === tk;
            if (isFromOther && !viewingThisThread) {
              setUnreadByThread((prev) => ({
                ...prev,
                [tk]: (prev[tk] || 0) + 1,
              }));
              setUnreadTotal((prev) => prev + 1);
            } else if (isFromOther && viewingThisThread) {
              void fetch("/api/mensajes", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rol, action: "mark_read", threadKey: tk }),
              }).catch(() => {});
            }

            if (data.bookingConfirmed) {
              onBookingAccepted?.();
              void fetchMessenger(true);
            }
          }
        } catch {
          // ignore
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!disposed) {
          setWsConnected(false);
          reconnectTimer = window.setTimeout(connectWs, 3500);
        }
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {}
      };
    };

    connectWs();

    const pruneTyping = window.setInterval(() => {
      const now = Date.now();
      setTypingByThread((prev) => {
        let changed = false;
        const next: typeof prev = {};
        for (const [tk, users] of Object.entries(prev)) {
          const kept: Record<number, { name: string; exp: number }> = {};
          for (const [uid, info] of Object.entries(users)) {
            if (info.exp > now) kept[Number(uid)] = info;
            else changed = true;
          }
          if (Object.keys(kept).length > 0) next[tk] = kept;
        }
        return changed ? next : prev;
      });
    }, 1500);

    return () => {
      disposed = true;
      window.clearInterval(pruneTyping);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      try {
        wsRef.current?.close();
      } catch {}
      wsRef.current = null;
    };
  }, [rol, fetchMessenger, onBookingAccepted]);

  useEffect(() => {
    const onOpenEvt = (e: Event) => {
      const detail = (e as CustomEvent)?.detail || {};
      setOpen(true);
      setShowMembersDrawer(false);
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
    return (
      contacts.find((c) => c.id === otherId) ||
      communityMembers.find((c) => c.id === otherId) ||
      null
    );
  }, [selectedKey, me?.id, contacts, communityMembers]);

  const activeMessages: MessengerMessage[] = useMemo(() => {
    if (selectedKey === COMMUNITY_KEY) {
      return communityThread.messages || [];
    }
    return threads[selectedKey]?.messages || [];
  }, [selectedKey, communityThread.messages, threads]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [open, activeMessages.length, selectedKey]);

  const sortedContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => {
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
  }, [contacts, search, me?.id, threads, bookingsByUserId]);

  const filteredCommunityMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return communityMembers.filter((m) => {
      if (!q) return true;
      return (
        m.nombre.toLowerCase().includes(q) ||
        (m.especialidad || "").toLowerCase().includes(q)
      );
    });
  }, [communityMembers, memberSearch]);

  const activeBookings = useMemo(() => {
    if (!activeContact) return [];
    return bookingsByUserId[activeContact.id] || [];
  }, [activeContact, bookingsByUserId]);

  const openDirectChatWith = (userId: number) => {
    if (!me?.id || !userId || userId === me.id) return;
    const targetMember = communityMembers.find((m) => m.id === userId);
    if (targetMember && !contacts.some((c) => c.id === userId)) {
      setContacts((prev) => [...prev, targetMember]);
    }
    setSelectedKey(buildDmKey(me.id, userId));
    setShowMembersDrawer(false);
    setMobileView("chat");
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!draft.trim() && !draftLink.trim()) || sending) return;
    const isComm = selectedKey === COMMUNITY_KEY;
    const tkCurrent = selectedKey;
    const rawText = draft.trim();
    const rawLink = draftLink.trim();
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg: MessengerMessage = {
      id: tempId,
      senderId: Number(me?.id || 0),
      senderName: me?.nombre || "",
      senderRole: rol,
      text: rawText || (isEs ? `Enlace compartido: ${rawLink}` : `Shared link: ${rawLink}`),
      ...(rawLink ? { link: rawLink } : {}),
      createdAt: new Date().toISOString(),
    };

    // Mostrar inmediatamente en pantalla antes de esperar al servidor
    if (isComm) {
      setCommunityThread((prev) => ({
        ...prev,
        messages: [...(prev.messages || []), optimisticMsg],
        updatedAt: optimisticMsg.createdAt,
      }));
    } else if (tkCurrent) {
      setThreads((prev) => {
        const prevMsgs = prev[tkCurrent]?.messages || [];
        return {
          ...prev,
          [tkCurrent]: {
            threadKey: tkCurrent,
            participants: prev[tkCurrent]?.participants || [],
            lastReadBy: prev[tkCurrent]?.lastReadBy || {},
            messages: [...prevMsgs, optimisticMsg],
            updatedAt: optimisticMsg.createdAt,
          },
        };
      });
    }

    setDraft("");
    setDraftLink("");
    setShowLinkInput(false);
    setSending(true);
    setSendError("");

    const removeOptimistic = (tk: string) => {
      if (isComm) {
        setCommunityThread((prev) => ({
          ...prev,
          messages: (prev.messages || []).filter((m) => m.id !== tempId),
        }));
      } else {
        setThreads((prev) => {
          const cur = prev[tk];
          if (!cur) return prev;
          return {
            ...prev,
            [tk]: {
              ...cur,
              messages: (cur.messages || []).filter((m) => m.id !== tempId),
            },
          };
        });
      }
    };

    try {
      const dmParts = !isComm && tkCurrent.startsWith("dm:") ? tkCurrent.split(":") : [];
      const fallbackTargetId =
        dmParts.length === 3 && me?.id
          ? Number(dmParts[1]) === Number(me.id)
            ? Number(dmParts[2])
            : Number(dmParts[1])
          : 0;
      const targetUserId = isComm ? 0 : activeContact?.id || fallbackTargetId || 0;

      const res = await fetch("/api/mensajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rol,
          action: "send",
          threadKey: tkCurrent,
          targetUserId,
          text: rawText,
          link: rawLink,
          locale: isEs ? "es" : "en",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        removeOptimistic(tkCurrent);
        setDraft(rawText);
        setDraftLink(rawLink);
        setSendError(json?.error || t("No se pudo enviar el mensaje.", "Could not send message."));
        return;
      }
      if (json.message) {
        const sentMsg = json.message as MessengerMessage;
        if (isComm) {
          setCommunityThread((prev) => {
            const withoutTemp = (prev.messages || []).filter((m) => m.id !== tempId);
            if (withoutTemp.some((m) => m.id === sentMsg.id)) {
              return { ...prev, messages: withoutTemp };
            }
            return {
              ...prev,
              messages: [...withoutTemp, sentMsg],
              updatedAt: sentMsg.createdAt,
            };
          });
        } else {
          const tk = String(json.threadKey || tkCurrent);
          setThreads((prev) => {
            const prevMsgs = (prev[tk]?.messages || []).filter((m) => m.id !== tempId);
            if (prevMsgs.some((m) => m.id === sentMsg.id)) {
              return {
                ...prev,
                [tk]: {
                  ...(prev[tk] || { threadKey: tk, participants: [], lastReadBy: {} }),
                  messages: prevMsgs,
                },
              };
            }
            return {
              ...prev,
              [tk]: {
                threadKey: tk,
                participants: prev[tk]?.participants || [],
                lastReadBy: prev[tk]?.lastReadBy || {},
                messages: [...prevMsgs, sentMsg],
                updatedAt: sentMsg.createdAt,
              },
            };
          });
        }
      }
      void fetchMessenger(true);
    } catch {
      removeOptimistic(tkCurrent);
      setDraft(rawText);
      setDraftLink(rawLink);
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
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("lhe-refresh-dashboard"));
        }
      }
    } finally {
      setAcceptBusy(false);
    }
  };

  const to24hFromSlot = (slot: string): string => {
    const mins = slotToMinutes(slot);
    if (mins < 0) return "09:30";
    const hh = Math.floor(mins / 60);
    const mm = mins % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  };

  const openRescheduleForm = (booking: any) => {
    setAcceptingBooking(null);
    setReschedulingBooking(booking);
    const todayStr = new Date().toLocaleDateString("en-CA");
    const raw = String(booking?.fecha_sesion || "");
    const dt = raw ? new Date(raw) : null;
    const rawDate =
      dt && !Number.isNaN(dt.getTime())
        ? dt.toLocaleDateString("en-CA")
        : raw.slice(0, 10) || todayStr;
    const datePart = rawDate < todayStr ? todayStr : rawDate;
    const hhmm =
      dt && !Number.isNaN(dt.getTime())
        ? `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`
        : "09:30";
    const initMod: "online" | "presencial" =
      booking?.modalidad === "presencial" ? "presencial" : "online";
    setRescheduleDate(datePart);
    setRescheduleTime(hhmm);
    setRescheduleModality(initMod);
    setRescheduleNote("");
    setRescheduleCtx({
      loading: true,
      asistenteRol: "paciente",
      patientName: "Paciente",
      healerAvailability: null,
      healerModalidades: "ambas",
      busySlots: [],
    });

    if (booking?.id) {
      void fetch(
        `/api/mensajes?rol=${rol}&action=reschedule_context&sessionId=${booking.id}`,
        { cache: "no-store" }
      )
        .then((r) => r.json())
        .then((json) => {
          if (!json?.ok) {
            setRescheduleCtx((prev) => (prev ? { ...prev, loading: false } : null));
            return;
          }
          const avail = parseHealerAvailability(json.healerAvailability);
          const nextMod: "online" | "presencial" = isModalityAllowedForHealer(
            json.healerModalidades,
            initMod
          )
            ? initMod
            : initMod === "online"
              ? "presencial"
              : "online";
          const validDate = isDateAvailableForHealer(datePart, avail, nextMod)
            ? datePart
            : getNextAvailableDateForHealer(avail, datePart, nextMod);
          setRescheduleModality(nextMod);
          setRescheduleDate(validDate);
          setRescheduleCtx({
            loading: false,
            asistenteRol: json.asistenteRol || "paciente",
            patientName: json.patientName || "Paciente",
            healerAvailability: json.healerAvailability,
            healerModalidades: json.healerModalidades || "ambas",
            busySlots: Array.isArray(json.busySlots) ? json.busySlots : [],
          });
        })
        .catch(() => {
          setRescheduleCtx((prev) => (prev ? { ...prev, loading: false } : null));
        });
    }
  };

  const handleRescheduleBookingInChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedulingBooking || !rescheduleDate || rescheduleBusy) return;
    setRescheduleBusy(true);
    setSendError("");
    try {
      const res = await fetch("/api/mensajes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rol,
          action: "reschedule_booking",
          sessionId: reschedulingBooking.id,
          targetUserId: activeContact?.id || 0,
          nueva_fecha: rescheduleDate,
          nueva_hora: rescheduleTime || "09:30",
          modalidad: rescheduleModality,
          mensaje_sanador: rescheduleNote.trim(),
          locale: isEs ? "es" : "en",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        setSendError(
          json?.error ||
            t("No se pudo reprogramar la reserva.", "Could not reschedule booking.")
        );
        return;
      }
      setReschedulingBooking(null);
      setRescheduleNote("");
      await fetchMessenger(true);
      onBookingAccepted?.();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("lhe-refresh-dashboard"));
      }
    } catch {
      setSendError(
        t("Error de conexión al reprogramar.", "Connection error while rescheduling.")
      );
    } finally {
      setRescheduleBusy(false);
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

  const typingText = useMemo(() => {
    const map = typingByThread[selectedKey] || {};
    const names = Object.values(map)
      .map((u) => u.name)
      .filter(Boolean);
    if (names.length === 0) return "";
    return `${names.join(", ")} ${t("está escribiendo...", "is typing...")}`;
  }, [typingByThread, selectedKey, t]);

  return (
    <>
      {/* Botón flotante limpio tipo WhatsApp */}
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          void fetchMessenger(true);
        }}
        aria-label={t("Abrir chats", "Open chats")}
        className="fixed bottom-24 right-4 z-[65] inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#166064] px-4 py-3 text-xs font-bold text-white shadow-lg transition-colors hover:bg-[#0f484b] lg:bottom-6 lg:right-6"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">{t("Chats", "Chats")}</span>
        {unreadTotal > 0 && (
          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[10px] font-extrabold text-[#111B21]">
            {unreadTotal > 99 ? "99+" : unreadTotal}
          </span>
        )}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/45 p-0 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-full max-w-5xl overflow-hidden bg-white shadow-2xl sm:h-[85vh] sm:rounded-2xl sm:border sm:border-[#D1D7DB]"
            >
              {/* COLUMNA IZQUIERDA: LISTA DE CHATS ESTILO WHATSAPP */}
              <aside
                className={`flex min-h-0 w-full flex-col border-r border-[#E9EDEF] bg-white md:w-[340px] md:shrink-0 ${
                  mobileView === "chat" ? "hidden md:flex" : "flex"
                }`}
              >
                {/* Header izquierdo */}
                <div className="flex h-14 items-center justify-between border-b border-[#E9EDEF] bg-[#F0F2F5] px-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#166064] text-xs font-bold text-white">
                      {me?.nombre?.charAt(0).toUpperCase() || "L"}
                    </span>
                    <div>
                      <h2 className="text-sm font-bold text-[#111B21]">
                        {t("Chats", "Chats")}
                      </h2>
                      <p className="text-[10px] text-[#667781]">
                        {wsConnected
                          ? t("Conectado", "Connected")
                          : t("Sincronizando", "Syncing")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#54656F] hover:bg-black/5 md:hidden"
                    aria-label={t("Cerrar", "Close")}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Buscador */}
                <div className="border-b border-[#E9EDEF] bg-white p-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#54656F]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t("Buscar un chat", "Search a chat")}
                      className="w-full rounded-lg bg-[#F0F2F5] py-1.5 pl-9 pr-3 text-xs text-[#111B21] placeholder:text-[#667781] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Lista de conversaciones */}
                <div className="flex-1 overflow-y-auto divide-y divide-[#F0F2F5]">
                  {/* Grupo Comunidad Love Heals */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedKey(COMMUNITY_KEY);
                      setShowMembersDrawer(false);
                      setMobileView("chat");
                    }}
                    className={`flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors ${
                      selectedKey === COMMUNITY_KEY
                        ? "bg-[#F0F2F5]"
                        : "hover:bg-[#F5F6F6]"
                    }`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#008069] text-white">
                      <Users className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-[#111B21]">
                          {t("Comunidad Love Heals", "Love Heals Community")}
                        </span>
                        <span className="text-[10px] text-[#667781]">
                          {communityThread.updatedAt
                            ? formatTime(communityThread.updatedAt)
                            : ""}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-[#667781]">
                          {communityThread.messages?.length
                            ? `${
                                communityThread.messages[
                                  communityThread.messages.length - 1
                                ].senderName
                              }: ${
                                communityThread.messages[
                                  communityThread.messages.length - 1
                                ].traducciones?.[isEs ? "es" : "en"] ||
                                communityThread.messages[
                                  communityThread.messages.length - 1
                                ].text
                              }`
                            : t(
                                "Avisos, eventos y grupo comunitario",
                                "Announcements, events & community"
                              )}
                        </p>
                        {(unreadByThread[COMMUNITY_KEY] || 0) > 0 && (
                          <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[10px] font-bold text-white">
                            {unreadByThread[COMMUNITY_KEY]}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {loading && contacts.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#667781]">
                      {t("Cargando chats...", "Loading chats...")}
                    </p>
                  ) : (
                    sortedContacts.map((c) => {
                      if (!me?.id) return null;
                      const dmKey = buildDmKey(me.id, c.id);
                      const th = threads[dmKey];
                      const lastMsg = th?.messages?.[th.messages.length - 1];
                      const unread = unreadByThread[dmKey] || 0;
                      const hasBooking = (bookingsByUserId[c.id] || []).length > 0;
                      const isOnline = onlineUserIds.includes(c.id);

                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedKey(dmKey);
                            setShowMembersDrawer(false);
                            setMobileView("chat");
                          }}
                          className={`flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors ${
                            selectedKey === dmKey
                              ? "bg-[#F0F2F5]"
                              : "hover:bg-[#F5F6F6]"
                          }`}
                        >
                          <div className="relative shrink-0">
                            {c.avatarUrl ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.nombre}
                                className="h-11 w-11 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#DFE5E7] text-sm font-bold text-[#54656F]">
                                {c.nombre.charAt(0).toUpperCase()}
                              </span>
                            )}
                            {isOnline && (
                              <span
                                title={t("En línea", "Online")}
                                className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[#25D366] ring-2 ring-white"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-semibold text-[#111B21]">
                                {c.nombre}
                              </span>
                              <span
                                className={`text-[10px] ${
                                  unread > 0
                                    ? "font-bold text-[#008069]"
                                    : "text-[#667781]"
                                }`}
                              >
                                {lastMsg ? formatTime(lastMsg.createdAt) : ""}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p
                                className={`truncate text-xs ${
                                  unread > 0
                                    ? "font-semibold text-[#111B21]"
                                    : "text-[#667781]"
                                }`}
                              >
                                {lastMsg
                                  ? lastMsg.traducciones?.[isEs ? "es" : "en"] ||
                                    lastMsg.text
                                  : `${
                                      isEs
                                        ? ROLE_LABELS[c.rol]?.es
                                        : ROLE_LABELS[c.rol]?.en
                                    }${c.especialidad ? ` · ${c.especialidad}` : ""}`}
                              </p>
                              {unread > 0 ? (
                                <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1.5 text-[10px] font-bold text-white">
                                  {unread}
                                </span>
                              ) : hasBooking ? (
                                <CalendarCheck2 className="h-3.5 w-3.5 shrink-0 text-[#008069]" />
                              ) : null}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </aside>

              {/* COLUMNA DERECHA: CONVERSACIÓN ACTIVA ESTILO WHATSAPP */}
              <section
                className={`relative flex min-h-0 flex-1 flex-col bg-[#EFEAE2] ${
                  mobileView === "list" ? "hidden md:flex" : "flex"
                }`}
              >
                {/* Header del chat */}
                <div className="flex h-14 items-center justify-between gap-3 border-b border-[#D1D7DB] bg-[#F0F2F5] px-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileView("list")}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-[#54656F] hover:bg-black/5 md:hidden"
                      aria-label={t("Volver", "Back")}
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>

                    {selectedKey === COMMUNITY_KEY ? (
                      <>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#008069] text-white">
                          <Users className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#111B21]">
                            {t("Comunidad Love Heals", "Love Heals Community")}
                          </p>
                          <p className="truncate text-[11px] text-[#667781]">
                            {typingText ||
                              t(
                                "Avisos del equipo y miembros de la comunidad",
                                "Team announcements & community members"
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
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#DFE5E7] text-sm font-bold text-[#54656F]">
                            {activeContact.nombre.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-[#111B21]">
                            {activeContact.nombre}
                          </p>
                          <p className="truncate text-[11px] text-[#667781]">
                            {typingText ? (
                              <span className="font-medium text-[#008069]">
                                {typingText}
                              </span>
                            ) : onlineUserIds.includes(activeContact.id) ? (
                              <span className="text-[#008069]">
                                {t("En línea", "Online")}
                              </span>
                            ) : (
                              <>
                                {isEs
                                  ? ROLE_LABELS[activeContact.rol]?.es
                                  : ROLE_LABELS[activeContact.rol]?.en}
                                {activeContact.especialidad
                                  ? ` · ${activeContact.especialidad}`
                                  : ""}
                              </>
                            )}
                          </p>
                        </div>
                      </>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {selectedKey === COMMUNITY_KEY && (
                      <button
                        type="button"
                        onClick={() => setShowMembersDrawer((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D1D7DB] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111B21] hover:bg-[#F5F6F6]"
                      >
                        <Users className="h-3.5 w-3.5 text-[#008069]" />
                        <span>
                          {t("Miembros", "Members")} ({communityMembers.length})
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#54656F] hover:bg-black/5"
                      aria-label={t("Cerrar", "Close")}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Drawer opcional de Miembros en Comunidad Love Heals (si el usuario quiere ver y escribir a otro miembro) */}
                {selectedKey === COMMUNITY_KEY && showMembersDrawer && (
                  <div className="border-b border-[#D1D7DB] bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#111B21]">
                        {t(
                          "Participantes de la comunidad (toca para enviar mensaje privado)",
                          "Community members (tap to send a private message)"
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowMembersDrawer(false)}
                        className="text-xs font-semibold text-[#54656F] hover:text-[#111B21]"
                      >
                        {t("Cerrar", "Close")}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder={t("Buscar miembro...", "Search member...")}
                      className="w-full rounded-lg bg-[#F0F2F5] px-3 py-1.5 text-xs text-[#111B21] focus:outline-none"
                    />
                    <div className="max-h-48 overflow-y-auto divide-y divide-[#F0F2F5]">
                      {filteredCommunityMembers.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {m.avatarUrl ? (
                              <img
                                src={m.avatarUrl}
                                alt={m.nombre}
                                className="h-8 w-8 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DFE5E7] text-xs font-bold text-[#54656F]">
                                {m.nombre.charAt(0).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#111B21]">
                                {m.nombre}
                              </p>
                              <p className="truncate text-[10px] text-[#667781]">
                                {isEs
                                  ? ROLE_LABELS[m.rol]?.es
                                  : ROLE_LABELS[m.rol]?.en}
                                {m.especialidad ? ` · ${m.especialidad}` : ""}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openDirectChatWith(m.id)}
                            className="shrink-0 cursor-pointer rounded-lg bg-[#008069] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#016b58]"
                          >
                            {t("Escribir", "Message")}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tarjeta fija superior solo para reservas pendientes por confirmar */}
                {(() => {
                  const pendingBookings = activeBookings.filter(
                    (b) => b.estado_cita === "programada" && !b.confirmed
                  );
                  if (
                    pendingBookings.length === 0 &&
                    !acceptingBooking &&
                    !reschedulingBooking
                  ) {
                    return null;
                  }
                  return (
                    <div className="border-b border-[#D1D7DB] bg-white px-4 py-2 space-y-2">
                      {pendingBookings.slice(0, 2).map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E9EDEF] bg-[#F8FAFB] px-3 py-2 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <Video className="h-4 w-4 shrink-0 text-[#008069]" />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#111B21]">
                                {formatShortDate(b.fecha_sesion)} ·{" "}
                                {b.modalidad === "presencial"
                                  ? t("Presencial", "In person")
                                  : "Online"}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {rol === "sanador" || rol === "admin" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReschedulingBooking(null);
                                    setAcceptingBooking(b);
                                    setAcceptLink(b.link || "");
                                    setAcceptNote("");
                                  }}
                                  className="cursor-pointer rounded-lg bg-[#008069] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#016b58]"
                                >
                                  {t("Aceptar reserva", "Accept booking")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openRescheduleForm(b)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D1D7DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111B21] hover:bg-[#F0F2F5]"
                                >
                                  <CalendarClock className="h-3.5 w-3.5 text-[#008069]" />
                                  <span>{t("Reprogramar", "Reschedule")}</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <span className="rounded-md bg-[#FFF4D1] px-2 py-0.5 text-[11px] font-semibold text-[#8A6A00]">
                                  {t("Pendiente", "Pending")}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openRescheduleForm(b)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D1D7DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111B21] hover:bg-[#F0F2F5]"
                                >
                                  <CalendarClock className="h-3.5 w-3.5 text-[#008069]" />
                                  <span>{t("Reprogramar", "Reschedule")}</span>
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}

                      {reschedulingBooking && (() => {
                        const todayStr = new Date().toLocaleDateString("en-CA");
                        const parsedAvail = parseHealerAvailability(
                          rescheduleCtx?.healerAvailability
                        );
                        const allowsOnline = isModalityAllowedForHealer(
                          rescheduleCtx?.healerModalidades || "ambas",
                          "online"
                        );
                        const allowsPresencial = isModalityAllowedForHealer(
                          rescheduleCtx?.healerModalidades || "ambas",
                          "presencial"
                        );
                        const modSched = getScheduleForModality(
                          parsedAvail,
                          rescheduleModality
                        );
                        const slots =
                          modSched.franjas.length > 0
                            ? modSched.franjas
                            : ALL_HALF_HOUR_SLOTS;
                        const dayIsAvailable = isDateAvailableForHealer(
                          rescheduleDate,
                          parsedAvail,
                          rescheduleModality
                        );
                        const nextAvailableDate = getNextAvailableDateForHealer(
                          parsedAvail,
                          rescheduleDate || todayStr,
                          rescheduleModality
                        );
                        const busyByMinute = new Map<number, string>();
                        (rescheduleCtx?.busySlots || []).forEach((bs) => {
                          if (bs.dateStr === rescheduleDate && !busyByMinute.has(bs.minutes)) {
                            busyByMinute.set(bs.minutes, bs.ownerLabel);
                          }
                        });
                        const currentTimeMins = slotToMinutes(rescheduleTime);
                        const isSlotDisabled = (slot: string) => {
                          const mins = slotToMinutes(slot);
                          return (
                            isSlotPastForDate(rescheduleDate, mins) ||
                            busyByMinute.has(mins)
                          );
                        };
                        const firstFreeSlot = slots.find((s) => !isSlotDisabled(s));
                        const selectedSlotValid =
                          dayIsAvailable &&
                          slots.some(
                            (s) =>
                              slotToMinutes(s) === currentTimeMins &&
                              !isSlotDisabled(s)
                          );
                        const participantLabel =
                          rescheduleCtx?.asistenteRol === "ambos"
                            ? t("Ambos (Paciente + Cuidador)", "Both (Patient + Caregiver)")
                            : rescheduleCtx?.asistenteRol === "cuidador"
                              ? t("Solo Cuidador", "Caregiver only")
                              : rescheduleCtx?.patientName || t("Paciente", "Patient");

                        return (
                        <form
                          onSubmit={(e) => {
                            if (!selectedSlotValid && firstFreeSlot) {
                              e.preventDefault();
                              setRescheduleTime(to24hFromSlot(firstFreeSlot));
                              return;
                            }
                            void handleRescheduleBookingInChat(e);
                          }}
                          className="rounded-xl border border-[#D1D7DB] bg-[#F0F2F5] p-3.5 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[11px] font-bold text-[#111B21]">
                              {t(
                                "Reprogramar sesión",
                                "Reschedule session"
                              )}
                            </p>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#008069] ring-1 ring-[#008069]/20">
                              {t("Participan:", "Participants:")} {participantLabel}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <DatePickerField
                              value={rescheduleDate}
                              minDate={todayStr}
                              isDateDisabled={(d) =>
                                !isDateAvailableForHealer(
                                  d,
                                  parsedAvail,
                                  rescheduleModality
                                )
                              }
                              accent="teal"
                              isEs={isEs}
                              onChange={(val) => {
                                setRescheduleDate(val);
                                const nextFree = slots.find((s) => {
                                  const m = slotToMinutes(s);
                                  const busy = (rescheduleCtx?.busySlots || []).some(
                                    (b) => b.dateStr === val && b.minutes === m
                                  );
                                  return !busy && !isSlotPastForDate(val, m);
                                });
                                if (nextFree) {
                                  setRescheduleTime(to24hFromSlot(nextFree));
                                }
                              }}
                            />

                            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 border border-[#261C14]/10">
                              {(
                                [
                                  ["online", "Online", allowsOnline],
                                  ["presencial", t("Presencial", "In person"), allowsPresencial],
                                ] as const
                              ).map(([id, label, enabled]) => (
                                <button
                                  key={id}
                                  type="button"
                                  disabled={!enabled}
                                  onClick={() => {
                                    setRescheduleModality(id);
                                    if (!isDateAvailableForHealer(rescheduleDate, parsedAvail, id)) {
                                      setRescheduleDate(
                                        getNextAvailableDateForHealer(parsedAvail, todayStr, id)
                                      );
                                    }
                                  }}
                                  className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
                                    rescheduleModality === id
                                      ? "bg-[#008069] text-white"
                                      : enabled
                                        ? "text-[#54656F] hover:bg-[#F0F2F5]"
                                        : "cursor-not-allowed text-[#54656F]/35 line-through"
                                  }`}
                                >
                                  {label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {rescheduleCtx?.loading ? (
                            <p className="text-[11px] font-semibold text-[#54656F]">
                              {t("Consultando disponibilidad y choques de horario...", "Checking availability and schedule conflicts...")}
                            </p>
                          ) : !dayIsAvailable ? (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2C6B6] bg-[#FFF5F0] px-3 py-2 text-[11px] text-[#111B21]">
                              <span>
                                {t(
                                  `El sanador atiende: ${formatAvailabilityDays(parsedAvail, true, rescheduleModality)}`,
                                  `Healer available: ${formatAvailabilityDays(parsedAvail, false, rescheduleModality)}`
                                )}
                              </span>
                              <button
                                type="button"
                                onClick={() => setRescheduleDate(nextAvailableDate)}
                                className="rounded-full bg-[#008069] px-2.5 py-1 text-[10px] font-bold text-white"
                              >
                                {t("Próximo día disponible", "Next available day")}
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-[#54656F]">
                                {t("Horarios disponibles (cruce de agendas)", "Available times (combined schedules)")}
                              </p>
                              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                                {slots.map((slot) => {
                                  const mins = slotToMinutes(slot);
                                  const busyOwner = busyByMinute.get(mins);
                                  const past = isSlotPastForDate(rescheduleDate, mins);
                                  const disabled = Boolean(busyOwner) || past;
                                  const active = !disabled && currentTimeMins === mins;
                                  return (
                                    <button
                                      key={slot}
                                      type="button"
                                      disabled={disabled}
                                      onClick={() => setRescheduleTime(to24hFromSlot(slot))}
                                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                                        disabled
                                          ? "cursor-not-allowed bg-white/70 text-[#54656F]/45 line-through"
                                          : active
                                            ? "bg-[#008069] text-white shadow-xs"
                                            : "bg-white text-[#111B21] hover:bg-[#E7F8F3]"
                                      }`}
                                    >
                                      {slot}
                                      {busyOwner ? ` · ${busyOwner}` : ""}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          <input
                            type="text"
                            value={rescheduleNote}
                            onChange={(e) => setRescheduleNote(e.target.value)}
                            placeholder={t(
                              "Nota opcional (ej. ¿te sirve esta nueva hora?)...",
                              "Optional note (e.g. does this new time work?)..."
                            )}
                            className="w-full rounded-lg border border-[#D1D7DB] bg-white px-3 py-1.5 text-xs focus:outline-none"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReschedulingBooking(null)}
                              className="rounded-lg px-3 py-1 text-[11px] font-semibold text-[#54656F] hover:bg-black/5"
                            >
                              {t("Cancelar", "Cancel")}
                            </button>
                            <button
                              type="submit"
                              disabled={
                                rescheduleBusy ||
                                Boolean(rescheduleCtx?.loading) ||
                                !dayIsAvailable ||
                                (!selectedSlotValid && !firstFreeSlot)
                              }
                              className="rounded-lg bg-[#008069] px-3.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                            >
                              {rescheduleBusy
                                ? t("Reprogramando...", "Rescheduling...")
                                : t("Guardar nueva fecha", "Save new date")}
                            </button>
                          </div>
                        </form>
                        );
                      })()}

                      {acceptingBooking && (
                        <form
                          onSubmit={handleAcceptBookingInChat}
                          className="rounded-lg border border-[#D1D7DB] bg-[#F0F2F5] p-3 space-y-2"
                        >
                          <p className="text-[11px] font-bold text-[#111B21]">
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
                              className="rounded-lg border border-[#D1D7DB] bg-white px-3 py-1.5 text-xs focus:outline-none"
                            />
                            <input
                              type="text"
                              value={acceptNote}
                              onChange={(e) => setAcceptNote(e.target.value)}
                              placeholder={t("Mensaje opcional...", "Optional note...")}
                              className="rounded-lg border border-[#D1D7DB] bg-white px-3 py-1.5 text-xs focus:outline-none"
                            />
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setAcceptingBooking(null)}
                              className="rounded-lg px-3 py-1 text-[11px] font-semibold text-[#54656F] hover:bg-black/5"
                            >
                              {t("Cancelar", "Cancel")}
                            </button>
                            <button
                              type="submit"
                              disabled={acceptBusy}
                              className="rounded-lg bg-[#008069] px-3.5 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                            >
                              {acceptBusy
                                ? t("Confirmando...", "Confirming...")
                                : t("Confirmar y enviar", "Confirm & send")}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })()}

                {/* Mensajes estilo burbuja plana WhatsApp */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
                  {activeMessages.length === 0 ? (
                    <div className="mx-auto mt-8 max-w-sm rounded-xl bg-white/95 p-4 text-center shadow-2xs">
                      <p className="text-xs font-semibold text-[#111B21]">
                        {selectedKey === COMMUNITY_KEY
                          ? t(
                              "Bienvenido a Comunidad Love Heals",
                              "Welcome to Love Heals Community"
                            )
                          : t("Sin mensajes aún", "No messages yet")}
                      </p>
                      <p className="mt-1 text-[11px] text-[#667781]">
                        {selectedKey === COMMUNITY_KEY
                          ? t(
                              "Aquí los administradores y sanadores comparten avisos de eventos y la comunidad puede conversar.",
                              "Admins and healers share event announcements here and members can connect."
                            )
                          : t(
                              "Envía un mensaje para iniciar la conversación.",
                              "Send a message to start the conversation."
                            )}
                      </p>
                    </div>
                  ) : (
                    activeMessages.map((msg) => {
                      const isMine = me?.id ? Number(msg.senderId) === me.id : false;
                      const displayText =
                        msg.traducciones?.[isEs ? "es" : "en"] || msg.text;
                      const isStaffNotice =
                        selectedKey === COMMUNITY_KEY &&
                        (msg.senderRole === "admin" || msg.senderRole === "sanador");

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-xl px-3 py-2 text-[13px] leading-snug shadow-2xs ${
                              isMine
                                ? "rounded-tr-none bg-[#D9FDD3] text-[#111B21]"
                                : "rounded-tl-none bg-white text-[#111B21]"
                            }`}
                          >
                            {!isMine && selectedKey === COMMUNITY_KEY && (
                              <div className="mb-1 flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openDirectChatWith(msg.senderId)}
                                  className="cursor-pointer text-[11px] font-bold text-[#008069] hover:underline"
                                  title={t(
                                    "Escribir mensaje privado",
                                    "Send private message"
                                  )}
                                >
                                  {msg.senderName}
                                </button>
                                {isStaffNotice && (
                                  <span className="rounded bg-[#E7FCEB] px-1.5 py-0.5 text-[9px] font-bold text-[#008069]">
                                    {msg.senderRole === "admin"
                                      ? t("Admin", "Admin")
                                      : t("Sanador", "Healer")}
                                  </span>
                                )}
                              </div>
                            )}

                            {msg.bookingCard && (() => {
                              const liveBooking = activeBookings.find(
                                (b) => Number(b.id) === Number(msg.bookingCard?.sessionId)
                              );
                              const isCardRescheduled =
                                msg.bookingCard.status === "rescheduled";
                              const isCardConfirmed =
                                msg.bookingCard.status === "confirmed" ||
                                Boolean(liveBooking?.confirmed);
                              const effectiveDate =
                                isCardRescheduled
                                  ? msg.bookingCard.date
                                  : liveBooking?.fecha_sesion || msg.bookingCard.date;
                              const targetBookingObj = liveBooking || {
                                id: msg.bookingCard?.sessionId,
                                modalidad: msg.bookingCard?.modality,
                                fecha_sesion: effectiveDate,
                                link: "",
                              };
                              return (
                                <div
                                  className={`mb-1.5 rounded-lg px-2.5 py-2 text-[11px] ${
                                    isCardConfirmed && !isCardRescheduled
                                      ? "bg-[#E7FCEB] text-[#008069]"
                                      : isCardRescheduled
                                        ? "bg-[#E7F3FA] text-[#166064]"
                                        : "bg-[#FFF4D1] text-[#8A6A00]"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 font-semibold">
                                    <span className="inline-flex items-center gap-1.5">
                                      {isCardRescheduled ? (
                                        <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                                      ) : (
                                        <CalendarCheck2 className="h-3.5 w-3.5 shrink-0" />
                                      )}
                                      {isCardRescheduled
                                        ? t("Reserva reprogramada", "Booking rescheduled")
                                        : isCardConfirmed
                                          ? t("Reserva confirmada", "Booking confirmed")
                                          : t("Reserva pendiente", "Pending booking")}{" "}
                                      · {formatShortDate(effectiveDate)}
                                    </span>
                                  </div>
                                  {!isCardConfirmed && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      {(rol === "sanador" || rol === "admin") && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setReschedulingBooking(null);
                                            setAcceptingBooking(targetBookingObj);
                                            setAcceptLink(liveBooking?.link || "");
                                            setAcceptNote("");
                                          }}
                                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#008069] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#016b58]"
                                        >
                                          {t("Confirmar reserva", "Confirm booking")}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => openRescheduleForm(targetBookingObj)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#111B21]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#111B21] hover:bg-[#F5F6F6]"
                                      >
                                        <CalendarClock className="h-3 w-3 text-[#008069]" />
                                        <span>{t("Reprogramar", "Reschedule")}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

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
                                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[#027EB5] underline"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span className="max-w-[230px] truncate">
                                  {msg.link}
                                </span>
                              </a>
                            )}

                            <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#667781]">
                              <span>{formatTime(msg.createdAt)}</span>
                              {isMine && (
                                <CheckCheck className="h-3 w-3 text-[#53BDEB]" />
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={listEndRef} />
                </div>

                {/* Barra inferior estilo WhatsApp */}
                <form
                  onSubmit={handleSend}
                  className="border-t border-[#D1D7DB] bg-[#F0F2F5] p-2.5 space-y-2"
                >
                  {sendError && (
                    <p className="rounded-lg bg-[#FCECEE] px-3 py-1.5 text-[11px] font-semibold text-[#C94A6A]">
                      {sendError}
                    </p>
                  )}
                  {showLinkInput && (
                    <input
                      type="text"
                      value={draftLink}
                      onChange={(e) => setDraftLink(e.target.value)}
                      placeholder={t(
                        "Pega un enlace (Zoom, Meet o evento)...",
                        "Paste a link (Zoom, Meet, or event)..."
                      )}
                      className="w-full rounded-lg border border-[#D1D7DB] bg-white px-3 py-1.5 text-xs text-[#111B21] focus:outline-none"
                    />
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLinkInput((v) => !v)}
                      title={t("Adjuntar enlace", "Attach link")}
                      className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
                        showLinkInput
                          ? "bg-[#D9FDD3] text-[#008069]"
                          : "text-[#54656F] hover:bg-black/5"
                      }`}
                    >
                      <Link2 className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraft(val);
                        const ws = wsRef.current;
                        if (ws && ws.readyState === 1) {
                          const isComm = selectedKey === COMMUNITY_KEY;
                          const targetId = isComm ? 0 : activeContact?.id || 0;
                          try {
                            ws.send(
                              JSON.stringify({
                                type: "typing",
                                threadKey: selectedKey,
                                targetUserId: targetId,
                                isTyping: Boolean(val.trim()),
                              })
                            );
                          } catch {}
                          if (typingStopTimerRef.current !== null) {
                            window.clearTimeout(typingStopTimerRef.current);
                          }
                          if (val.trim()) {
                            typingStopTimerRef.current = window.setTimeout(() => {
                              try {
                                wsRef.current?.send(
                                  JSON.stringify({
                                    type: "typing",
                                    threadKey: selectedKey,
                                    targetUserId: targetId,
                                    isTyping: false,
                                  })
                                );
                              } catch {}
                            }, 2200);
                          }
                        }
                      }}
                      placeholder={t("Escribe un mensaje", "Type a message")}
                      className="flex-1 rounded-lg bg-white px-3.5 py-2 text-xs text-[#111B21] placeholder:text-[#667781] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sending || (!draft.trim() && !draftLink.trim())}
                      className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#008069] text-white transition-colors hover:bg-[#016b58] disabled:opacity-45"
                      aria-label={t("Enviar", "Send")}
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </form>
              </section>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
