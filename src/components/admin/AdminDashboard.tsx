"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CentroNotificaciones,
  type NotificacionItem,
} from "@/components/compartido/CentroNotificaciones";
import { SubirArchivoCloudinary } from "@/components/compartido/SubirArchivoCloudinary";
import { GoogleCalendarSyncBanner } from "@/components/compartido/GoogleCalendarSyncCard";
import { MessengerChatHub } from "@/components/compartido/MessengerChatHub";
import {
  ModalConfirmacion,
  useModalConfirmacion,
} from "@/components/compartido/ModalConfirmacion";
import { resolveEmbedVideoUrl } from "@/components/compartido/ReproductorRecursos";
import { EstudioPublicacionSanador } from "@/components/sanador/EstudioPublicacionSanador";
import { mergeResourceCategories } from "@/lib/categorias-recursos";
import {
  Bell,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  Globe,
  Headphones,
  Heart,
  LogOut,
  Mic,
  Music,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User,
  UserPlus,
  Users,
  Utensils,
  Video,
  Wind,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAutoTranslateDashboardData } from "@/lib/use-auto-translate";
import { buildBilingualPairClient } from "@/lib/cliente-traductor";
import {
  Card,
  Field,
  inputCls,
  PrimaryButton,
  SectionTitle,
  Sheet,
  Toast,
} from "@/components/panel/ui";
import { STAGES, TYPE_META } from "@/components/paciente/PacienteDashboard";

import { DARK, ROLE_STYLE } from "./types";
import { InicioSection } from "./InicioSection";
import { FamiliasSection } from "./FamiliasSection";
import { ContenidosSection } from "./ContenidosSection";
import { SitioWebSection } from "./SitioWebSection";
import { TicketsSection } from "./TicketsSection";
import { PerfilSection } from "./PerfilSection";
import { GoogleCalendarPilotoCard } from "./GoogleCalendarPilotoCard";

function AdminDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale } = useLanguage();
  const isEs = locale === "es";
  const t = (es: string, en: string) => (isEs ? es : en);

  const activeTab = searchParams.get("tab") || "inicio";
  const { pedirConfirmacion, modalProps: adminConfirmProps } = useModalConfirmacion();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const [rawData, setData] = useState<any>(null);
  const data = useAutoTranslateDashboardData(rawData, locale);
  const [sheet, setSheet] = useState<string | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [circlePreviewTab, setCirclePreviewTab] = useState<"card" | "video">("card");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedCircle, setSelectedCircle] = useState<any>(null);
  const [expandedChartId, setExpandedChartId] = useState<number | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [ticketFilter, setTicketFilter] = useState<"abiertos" | "resueltos">("abiertos");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [readNotifs, setReadNotifs] = useState<Record<string, boolean>>({});
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const uid = data?.adminUser?.id;
    if (!uid || typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(
        `lhe_notifs_read_admin_${uid}_${new Date().toLocaleDateString("en-CA")}`
      );
      if (saved) setReadNotifs(JSON.parse(saved));
    } catch {
      /* ignore */
    }
  }, [data?.adminUser?.id]);

  useEffect(() => {
    if (!notifOpen && !profileMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (notifOpen && notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileMenuOpen &&
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [notifOpen, profileMenuOpen]);

  const fv = (k: string, d = "") => form[k] ?? d;
  const fs =
    (k: string) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((p) => ({ ...p, [k]: e.target.value }));
  const openSheet = (name: string, initial: Record<string, string> = {}) => {
    setForm(initial);
    if (name === "healing-circle") {
      setCirclePreviewTab(initial.videoPromoUrl ? "video" : "card");
    }
    setSheet(name);
  };
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchDashboard = async () => {
    try {
      const res = await fetch("/api/admin/dashboard");
      const json = await res.json();
      if (res.status === 401 || json.unauthorized) {
        if (typeof window !== "undefined") window.location.replace("/auth/login?rol=admin");
        return;
      }
      if (json.ok) setData(json);
    } catch (err) {
      console.error("Error cargando admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runAction = async (action: string, payload: Record<string, any>, message: string) => {
    if (submittingRef.current) return null;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const json = await res.json();
      if (json.ok) {
        if (message) showToast(message);
        void fetchDashboard();
        return json;
      }
      showToast(json.error || t("No se pudo completar", "Could not complete"));
    } catch (err) {
      console.error("Error en acción admin:", err);
      showToast(t("Error de conexión al guardar", "Connection error while saving"));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
    return null;
  };

  const handleExport = () => {
    if (!data) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: "Love Heals Effect V1.0 (Honolulu, Hawaii)",
      metrics: data.metrics,
      usuarios: data.users,
      celulas_familiares: data.familyCells,
      contenidos_y_sanadores: data.contents,
      citas_y_bitacoras: data.sessions,
      pagos_y_suscripciones: data.payments,
      tickets_feedback: data.tickets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `love-heals-effect-db-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t("Base de datos exportada", "Database exported"));
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout?rol=admin", { method: "POST" });
    } finally {
      if (typeof window !== "undefined") {
        window.location.assign("/auth/login");
      } else {
        router.push("/auth/login");
      }
    }
  };

  const goToTab = (tabId: string) => {
    router.push(tabId === "inicio" ? "/admin" : `/admin?tab=${tabId}`, { scroll: false });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-[#F6F3EE] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-10 w-56 rounded-2xl bg-white/80" />
            <div className="h-10 w-24 rounded-full bg-white/80" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-28 rounded-[28px] bg-white/85" />
            <div className="h-28 rounded-[28px] bg-white/85" />
            <div className="h-28 rounded-[28px] bg-white/85" />
          </div>
          <div className="h-64 rounded-[32px] bg-white/85" />
        </div>
      </div>
    );
  }

  const { adminUser, adminAvatar = "", metrics, users, familyCells, contents, sessions, payments, tickets } = data;
  const openTickets = tickets.filter((x: any) => x.estado !== "resuelto");
  const shownTickets = tickets.filter((x: any) => (ticketFilter === "abiertos" ? x.estado !== "resuelto" : x.estado === "resuelto"));
  const selectedUser = users.find((u: any) => u.id === selectedId);
  const selectedCell = familyCells.find((f: any) => f.id === selectedId);
  const selectedTicket = tickets.find((x: any) => x.id === selectedId);
  const pilotPct = Math.min(100, Math.round((metrics.totalFamilies / 3) * 100));
  const firstName = String(adminUser?.nombre || "Admin").split(" ")[0];

  const todayStr = new Date().toLocaleDateString("en-CA");
  const notifications: NotificacionItem[] = [];
  openTickets.slice(0, 4).forEach((tk: any) => {
    notifications.push({
      id: `adm-ticket-${tk.id}`,
      kind: "dose",
      title: tk.asunto || t("Ticket de soporte abierto", "Open support ticket"),
      subtitle: `${tk.rol_usuario || "usuario"} · ${String(tk.descripcion || "").slice(0, 70)}`,
      badge: t("Responder", "Reply"),
      urgent: true,
      tabTarget: "alertas",
    });
  });

  contents
    .filter(
      (c: any) =>
        (c.tipo_registro === "workshop" ||
          c.tipo_contenido === "love_circle" ||
          c.tipo_contenido === "workshop") &&
        c.fecha_evento
    )
    .slice(0, 3)
    .forEach((c: any) => {
      const regCount = (data?.circleRegistrations || []).filter(
        (r: any) => Number(r.circleId) === Number(c.id)
      ).length;
      const d = new Date(c.fecha_evento);
      const isToday = !Number.isNaN(d.getTime()) && d.toLocaleDateString("en-CA") === todayStr;
      const dateStr = !Number.isNaN(d.getTime())
        ? d.toLocaleDateString(isEs ? "es-ES" : "en-US", { day: "numeric", month: "short" })
        : "";
      notifications.push({
        id: `adm-circle-${c.id}`,
        kind: "appt",
        title: isEs ? c.titulo_es : c.titulo_en || c.titulo_es,
        subtitle: `${regCount} ${regCount === 1 ? t("persona inscrita", "person registered") : t("personas inscritas", "people registered")}`,
        badge: isToday ? t("Hoy", "Today") : dateStr,
        urgent: isToday,
        tabTarget: "contenidos",
      });
    });

  const pendingHealers = users.filter(
    (u: any) => u.rol === "sanador" && u.estado === "pendiente_activacion"
  );
  if (pendingHealers.length > 0) {
    notifications.push({
      id: `adm-pending-healers-${pendingHealers.length}`,
      kind: "mood",
      title:
        pendingHealers.length === 1
          ? t("1 sanador pendiente de activar", "1 healer pending activation")
          : t(`${pendingHealers.length} sanadores pendientes de activar`, `${pendingHealers.length} healers pending activation`),
      subtitle: pendingHealers.map((h: any) => h.nombre).join(", "),
      badge: t("Equipo", "Team"),
      tabTarget: "familias",
    });
  }

  const gcalPendingUsers: Array<{ userId: number; nombre: string; email: string }> =
    Array.isArray(data?.gcalPendingUsers) ? data.gcalPendingUsers : [];
  if (gcalPendingUsers.length > 0) {
    notifications.push({
      id: `adm-gcal-pending-${gcalPendingUsers.map((u) => u.userId).join("-")}`,
      kind: "appt",
      title:
        gcalPendingUsers.length === 1
          ? t(
              "1 solicitud para conectar Google Calendar",
              "1 Google Calendar connection request"
            )
          : t(
              `${gcalPendingUsers.length} solicitudes para conectar Google Calendar`,
              `${gcalPendingUsers.length} Google Calendar connection requests`
            ),
      subtitle: gcalPendingUsers
        .map((u) => `${u.nombre} (${u.email})`)
        .slice(0, 3)
        .join(", "),
      badge: t("Chulear", "Approve"),
      urgent: true,
      tabTarget: "familias",
    });
  }

  const unreadNotifCount = notifications.filter((n) => !readNotifs[n.id]).length;

  const markSingleNotifRead = (id: string) => {
    const uid = adminUser?.id;
    const next = { ...readNotifs, [id]: true };
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_admin_${uid}_${todayStr}`, JSON.stringify(next));
    }
  };

  const markAllNotifsRead = () => {
    const uid = adminUser?.id;
    const next: Record<string, boolean> = { ...readNotifs };
    notifications.forEach((n) => {
      next[n.id] = true;
    });
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_admin_${uid}_${todayStr}`, JSON.stringify(next));
    }
  };

  const openEditAdminProfile = () => {
    openSheet("admin-profile", {
      nombre: adminUser?.nombre || "",
      telefono: adminUser?.telefono || "",
      imagen_url: adminAvatar,
    });
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("Buenos días", "Good morning") : hour < 19 ? t("Buenas tardes", "Good afternoon") : t("Buenas noches", "Good evening");

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EFEAE2] via-[#F9F7F3] to-[#EAF1F4] pb-44">
      <Toast message={toast} />

      <div
        className={`mx-auto w-full px-4 sm:px-6 lg:px-8 transition-all ${
          activeTab === "sitio-web"
            ? "max-w-full xl:max-w-[1620px]"
            : "max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl"
        }`}
      >
        {/* ENCABEZADO CON NOTIFICACIONES Y VENTANA DE PERFIL */}
        <header className="flex items-center justify-between pt-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => goToTab("perfil")}
              className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${DARK} text-white shadow-md ring-2 ring-white`}
              aria-label={t("Mi cuenta", "My account")}
            >
              {adminAvatar ? (
                <img src={adminAvatar} alt={adminUser?.nombre} className="h-full w-full object-cover" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-[#ec3657]" />
              )}
            </button>
            <div>
              <p className="text-xs font-medium text-espresso/55">{greeting}</p>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] leading-tight text-espresso">
                Aloha, {firstName} ✨
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full bg-white p-0.5 text-[10px] font-bold shadow-sm">
              {(["en", "es"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-full px-2.5 py-1.5 transition ${
                    locale === l ? "bg-[#4c0eb3] text-white" : "text-espresso/55"
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Campanita de Notificaciones */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${
                  notifOpen
                    ? "bg-[#4c0eb3] text-white"
                    : "bg-white text-espresso/75 hover:bg-[#FDECEF] hover:text-[#c42342]"
                }`}
                aria-label={t("Notificaciones", "Notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#ec3657] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <CentroNotificaciones
                  items={notifications}
                  readMap={readNotifs}
                  isEs={isEs}
                  variant="paciente"
                  heading={t("Notificaciones", "Notifications")}
                  doseActionLabel={t("Ver", "View")}
                  onMarkAll={markAllNotifsRead}
                  onOpen={(n) => {
                    markSingleNotifRead(n.id);
                    setNotifOpen(false);
                    goToTab(n.tabTarget);
                  }}
                  onDose={(n) => {
                    markSingleNotifRead(n.id);
                    setNotifOpen(false);
                    goToTab(n.tabTarget);
                  }}
                  onWater={() => {}}
                  onGoKit={() => {
                    setNotifOpen(false);
                    goToTab("soporte");
                  }}
                  onGoAgenda={() => {
                    setNotifOpen(false);
                    goToTab("contenidos");
                  }}
                />
              )}
            </div>

            {/* Ícono de Perfil con Ventana Emergente tipo App */}
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileMenuOpen((prev) => !prev);
                }}
                className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full shadow-sm transition active:scale-95 ${
                  profileMenuOpen || activeTab === "perfil"
                    ? `bg-gradient-to-br ${DARK} text-white ring-2 ring-[#ec3657]`
                    : "bg-white text-espresso/75 hover:bg-[#FDECEF] hover:text-[#c42342]"
                }`}
                aria-label={t("Menú de perfil", "Profile menu")}
                title={t("Mi cuenta y ajustes", "My account & settings")}
              >
                {adminAvatar ? (
                  <img src={adminAvatar} alt={adminUser?.nombre} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>

              {profileMenuOpen && (
                <div className="animate-fade-in absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] sm:w-[320px] overflow-hidden rounded-[28px] border border-[#1E192B]/8 bg-white shadow-[0_22px_50px_rgba(30, 25, 43,0.18)]">
                  <div className="border-b border-[#1E192B]/8 bg-gradient-to-br from-[#EFEAE2] via-[#FAF8F5] to-[#EAF1F4] p-4">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${DARK} text-base font-bold text-white shadow-sm ring-2 ring-white`}
                      >
                        {adminAvatar ? (
                          <img src={adminAvatar} alt={adminUser?.nombre} className="h-full w-full object-cover" />
                        ) : (
                          <ShieldCheck className="h-5 w-5 text-[#ec3657]" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#1E192B]">
                          {adminUser?.nombre}
                        </p>
                        <p className="truncate text-[11px] font-medium text-[#1E192B]/60">
                          {adminUser?.correo}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#c42342] shadow-2xs">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          {t("Administración", "Administrator")}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between rounded-2xl bg-white/90 px-3 py-2 shadow-2xs">
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-[#1E192B]/75">
                        <Globe className="h-3.5 w-3.5 text-[#0e32f0]" />
                        {t("Idioma", "Language")}
                      </span>
                      <div className="inline-flex rounded-full bg-[#FAF8F5] p-0.5">
                        {(
                          [
                            { id: "es", label: "Español" },
                            { id: "en", label: "English" },
                          ] as const
                        ).map((lang) => (
                          <button
                            key={lang.id}
                            type="button"
                            onClick={() => setLocale(lang.id)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                              locale === lang.id
                                ? "bg-[#4c0eb3] text-white shadow-2xs"
                                : "text-[#1E192B]/60 hover:text-[#1E192B]"
                            }`}
                          >
                            {lang.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="p-2 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("perfil");
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
                          <User className="h-3.5 w-3.5" />
                        </span>
                        {t("Ver mi perfil completo", "View full profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openEditAdminProfile();
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#0e32f0]">
                          <Camera className="h-3.5 w-3.5" />
                        </span>
                        {t("Foto de perfil y mis datos", "Profile photo & details")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleExport();
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EFEAE2] text-[#1E192B]">
                          <Download className="h-3.5 w-3.5" />
                        </span>
                        {t("Exportar base de datos", "Export database")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>
                  </div>

                  <div className="border-t border-[#1E192B]/8 bg-[#FAF8F5] p-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FDECEF] py-2.5 text-xs font-extrabold text-[#c42342] transition hover:bg-[#ec3657] hover:text-white active:scale-98"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {t("Cerrar sesión", "Sign out")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ===================== INICIO ===================== */}
        {activeTab === "inicio" && (
          <>
            <GoogleCalendarSyncBanner rol="admin" isEs={isEs} />
            <InicioSection
            t={t}
            isEs={isEs}
            metrics={metrics}
            goToTab={goToTab}
            familyCells={familyCells}
            users={users}
            contents={contents}
            sessions={sessions}
            tickets={tickets}
            payments={data?.payments || []}
            circleRegistrations={data?.circleRegistrations || []}
            setSelectedId={setSelectedId}
            openSheet={openSheet}
            onViewCircleAttendees={(circle) => {
              setSelectedCircle(circle);
              setExpandedChartId(null);
              setSheet("circle-attendees");
            }}
            handleExport={handleExport}
          />
          </>
        )}

        {/* ===================== FAMILIAS Y USUARIOS ===================== */}
        {activeTab === "familias" && (
          <FamiliasSection
            t={t}
            isEs={isEs}
            familyCells={familyCells}
            users={users}
            setSelectedId={setSelectedId}
            openSheet={openSheet}
            topWidget={
              <GoogleCalendarPilotoCard
                isEs={isEs}
                showToast={showToast}
                onChanged={fetchDashboard}
              />
            }
          />
        )}

        {/* ===================== CONTENIDOS (CMS) ===================== */}
        {activeTab === "contenidos" && (
          <ContenidosSection
            t={t}
            isEs={isEs}
            openSheet={openSheet}
            contents={contents}
            users={users}
            circleRegistrations={data?.circleRegistrations || []}
            onViewAttendees={(circle) => {
              setSelectedCircle(circle);
              setExpandedChartId(null);
              setSheet("circle-attendees");
            }}
            runAction={runAction}
          />
        )}

        {/* ===================== PÁGINA WEB Y LOGIN (CMS) ===================== */}
        {activeTab === "sitio-web" && (
          <SitioWebSection t={t} isEs={isEs} showToast={showToast} />
        )}

        {/* ===================== SOPORTE Y SUGERENCIAS ===================== */}
        {activeTab === "alertas" && (
          <TicketsSection
            t={t}
            isEs={isEs}
            tickets={tickets}
            users={users}
            setSelectedId={setSelectedId}
            openSheet={openSheet}
          />
        )}

        {/* ===================== CUENTA Y DATOS ===================== */}
        {activeTab === "perfil" && (
          <PerfilSection
            t={t}
            isEs={isEs}
            adminUser={adminUser}
            avatarUrl={adminAvatar}
            onEditProfile={openEditAdminProfile}
            users={users}
            familyCells={familyCells}
            contents={contents}
            sessions={sessions}
            payments={payments}
            tickets={tickets}
            handleExport={handleExport}
            setLocale={setLocale}
            handleLogout={handleLogout}
            showToast={showToast}
            onChanged={fetchDashboard}
          />
        )}
      </div>

      {/* ===================== HOJAS ===================== */}

      {/* Editar Perfil y Foto del Administrador */}
      <Sheet
        open={sheet === "admin-profile"}
        onClose={() => setSheet(null)}
        title={t("Mi perfil de administración", "My admin profile")}
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await runAction(
              "update_admin_profile",
              {
                nombre: fv("nombre"),
                telefono: fv("telefono"),
                imagen_url: fv("imagen_url"),
              },
              t("Perfil actualizado ✨", "Profile updated ✨")
            );
            if (res) setSheet(null);
          }}
        >
          <div className="flex items-center gap-4 rounded-2xl bg-[#FAF8F5] p-4">
            <span
              className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${DARK} text-white shadow-sm ring-2 ring-white`}
            >
              {fv("imagen_url") ? (
                <img src={fv("imagen_url")} alt="Admin" className="h-full w-full object-cover" />
              ) : (
                <ShieldCheck className="h-7 w-7 text-[#ec3657]" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-espresso">{fv("nombre") || adminUser?.nombre}</p>
              <p className="truncate text-xs text-espresso/55">{adminUser?.correo}</p>
            </div>
          </div>

          <SubirArchivoCloudinary
            isEs={isEs}
            accept="image/*"
            folder="love-heals-effect/perfiles"
            label={t("Subir foto de perfil", "Upload profile photo")}
            currentUrl={fv("imagen_url")}
            onUploaded={({ url }) => setForm((p) => ({ ...p, imagen_url: url }))}
          />

          <Field label={t("Nombre completo", "Full name")}>
            <input required className={inputCls} value={fv("nombre")} onChange={fs("nombre")} />
          </Field>

          <Field label={t("Teléfono / WhatsApp (opcional)", "Phone / WhatsApp (optional)")}>
            <input className={inputCls} value={fv("telefono")} onChange={fs("telefono")} />
          </Field>

          <PrimaryButton type="submit" color={DARK} disabled={submitting}>
            {submitting ? t("Guardando…", "Saving…") : t("Guardar cambios", "Save changes")}
          </PrimaryButton>
        </form>
      </Sheet>

      {/* PONO IA */}
      <Sheet open={sheet === "pono" && !!selectedCell} onClose={() => setSheet(null)} title={selectedCell ? `PONO IA · ${selectedCell.nombre_paciente}` : ""}>
        {selectedCell && (
          <div className="space-y-4">
            <p className="text-xs text-espresso/65">{t("Este es el resumen que Omar y Kelsie leen antes de cada cita. Edítalo o regénéralo desde la ficha.", "This is the summary Omar and Kelsie read before each session. Edit it or regenerate it from the chart.")}</p>
            <textarea rows={8} className={inputCls} value={fv("resumen")} onChange={fs("resumen")} />
            <button
              type="button"
              disabled={regenerating}
              onClick={async () => {
                setRegenerating(true);
                const res = await runAction("regenerate_pono_summary", { fichaId: selectedCell.id, lang: isEs ? "es" : "en" }, t("Resumen regenerado desde la ficha", "Summary regenerated from chart"));
                if (res?.summary) setForm((p) => ({ ...p, resumen: res.summary }));
                setRegenerating(false);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-[#0e32f0]/40 bg-[#EEF2FF] px-6 py-3 text-sm font-bold text-[#0e32f0] disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${regenerating ? "animate-spin" : ""}`} />
              {t("Regenerar desde la ficha", "Regenerate from chart")}
            </button>
            <PrimaryButton
              color={DARK}
              onClick={async () => {
                const ok = await runAction("save_pono_summary", { fichaId: selectedCell.id, resumen_ia_pono: fv("resumen") }, t("Resumen aprobado", "Summary approved"));
                if (ok) setSheet(null);
              }}
            >
              <Check className="h-4 w-4" />
              {t("Aprobar y guardar", "Approve & save")}
            </PrimaryButton>
          </div>
        )}
      </Sheet>

      {/* Usuario: Habilitar/Deshabilitar, Editar, Rol, Suscripción y Eliminar */}
      <Sheet open={sheet === "user" && !!selectedUser} onClose={() => setSheet(null)} title={selectedUser?.nombre}>
        {selectedUser && (
          <div className="space-y-5">
            {/* Estado de acceso: Habilitado vs Deshabilitado */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] p-3.5">
              <div>
                <p className="text-xs font-extrabold text-espresso">
                  {t("Estado de la cuenta", "Account status")}
                </p>
                <p className="text-[11px] text-espresso/60">
                  {selectedUser.estado === "inactivo"
                    ? t("Deshabilitado · no puede iniciar sesión", "Disabled · cannot sign in")
                    : selectedUser.estado === "pendiente_activacion"
                      ? t("Pendiente de primer ingreso", "Pending first login")
                      : t("Habilitado · acceso activo", "Enabled · active access")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const nextEstado = selectedUser.estado === "inactivo" ? "activo" : "inactivo";
                  runAction(
                    "update_user_access",
                    { userId: selectedUser.id, estado: nextEstado },
                    nextEstado === "inactivo"
                      ? t("Usuario deshabilitado", "User disabled")
                      : t("Usuario habilitado", "User enabled")
                  );
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold text-white shadow-xs transition active:scale-95 ${
                  selectedUser.estado === "inactivo"
                    ? "bg-[#0e32f0] hover:brightness-95"
                    : "bg-[#c42342] hover:brightness-95"
                }`}
              >
                {selectedUser.estado === "inactivo"
                  ? t("Habilitar usuario", "Enable user")
                  : t("Deshabilitar usuario", "Disable user")}
              </button>
            </div>

            {/* Editar datos básicos */}
            <form
              className="space-y-3 rounded-2xl border border-espresso/10 bg-white p-3.5"
              onSubmit={async (e) => {
                e.preventDefault();
                await runAction(
                  "update_user_access",
                  {
                    userId: selectedUser.id,
                    nombre: fv("editNombre", selectedUser.nombre),
                    correo: fv("editCorreo", selectedUser.correo),
                    telefono: fv("editTelefono", selectedUser.telefono || ""),
                  },
                  t("Datos actualizados", "User details updated")
                );
              }}
            >
              <p className="text-xs font-extrabold text-espresso/80">
                {t("Editar información", "Edit information")}
              </p>
              <Field label={t("Nombre", "Name")}>
                <input
                  required
                  className={inputCls}
                  value={fv("editNombre", selectedUser.nombre || "")}
                  onChange={fs("editNombre")}
                />
              </Field>
              <Field label={t("Correo", "Email")}>
                <input
                  required
                  type="email"
                  className={inputCls}
                  value={fv("editCorreo", selectedUser.correo || "")}
                  onChange={fs("editCorreo")}
                />
              </Field>
              <Field label={t("Teléfono", "Phone")}>
                <input
                  className={inputCls}
                  value={fv("editTelefono", selectedUser.telefono || "")}
                  onChange={fs("editTelefono")}
                />
              </Field>
              <PrimaryButton type="submit" color={DARK}>
                <Check className="h-4 w-4" />
                {t("Guardar cambios", "Save changes")}
              </PrimaryButton>
            </form>

            <div>
              <p className="mb-2 text-xs font-bold text-espresso/70">{t("Rol", "Role")}</p>
              <div className="grid grid-cols-2 gap-2">
                {["paciente", "cuidador", "sanador", "admin"].map((r) => {
                  const rs = ROLE_STYLE[r];
                  const active = selectedUser.rol === r;
                  return (
                    <button key={r} type="button" onClick={() => runAction("update_user_access", { userId: selectedUser.id, rol: r }, t("Rol actualizado", "Role updated"))} className={`rounded-2xl py-3 text-xs font-bold capitalize transition ${active ? `${rs.bg} ${rs.fg} ring-2 ring-current` : "bg-[#FAF8F5] text-espresso/60"}`}>
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold text-espresso/70">{t("Suscripción", "Subscription")}</p>
              <div className="grid grid-cols-2 gap-2">
                {([["gratuita", t("Gratuita", "Free")], ["pagada", "★ $10 / mes"]] as const).map(([id, label]) => (
                  <button key={id} type="button" onClick={() => runAction("update_user_access", { userId: selectedUser.id, nivel_suscripcion: id }, t("Suscripción actualizada", "Subscription updated"))} className={`rounded-2xl py-3 text-xs font-bold transition ${selectedUser.nivel_suscripcion === id ? "bg-[#4c0eb3] text-white" : "bg-[#FAF8F5] text-espresso/60"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {selectedUser.rol === "sanador" && (() => {
              const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
              const link = `${origin}/auth/login?tipo=sanador&correo=${encodeURIComponent(selectedUser.correo || "")}`;
              const msg = isEs
                ? `Hola ${String(selectedUser.nombre || "").split(" ")[0]} 🤍 Te invitamos como Sanador/a en Love Heals Effect. Ingresa aquí: ${link} con tu correo (${selectedUser.correo}) y tu contraseña temporal: Sanador123. Al entrar te pedirá actualizar tu contraseña.`
                : `Hi ${String(selectedUser.nombre || "").split(" ")[0]} 🤍 You're invited as a Healer on Love Heals Effect. Sign in here: ${link} using your email (${selectedUser.correo}) and temporary password: Sanador123.`;
              return (
                <div className="space-y-2.5 rounded-2xl border border-[#25D366]/30 bg-[#F2FBF5] p-3.5">
                  <p className="text-xs font-bold text-[#1B6B38]">
                    {t("Acceso e invitación del Sanador", "Healer access & invitation")}
                  </p>
                  <p className="text-[11px] text-espresso/75 leading-relaxed">{msg}</p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center rounded-full bg-[#25D366] px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-95"
                    >
                      {t("Enviar por WhatsApp", "Send via WhatsApp")}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(link);
                        showToast(t("Enlace copiado", "Link copied"));
                      }}
                      className="inline-flex items-center justify-center rounded-full bg-white px-3 py-2 text-xs font-bold text-espresso ring-1 ring-espresso/15"
                    >
                      {t("Copiar enlace", "Copy link")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(msg);
                        showToast(t("Mensaje copiado", "Message copied"));
                      }}
                      className="inline-flex items-center justify-center rounded-full bg-white px-3 py-2 text-xs font-bold text-[#0e32f0] ring-1 ring-[#0e32f0]/30"
                    >
                      {t("Copiar mensaje", "Copy message")}
                    </button>
                  </div>
                </div>
              );
            })()}

            {Number(selectedUser.id) !== Number(data?.user?.id) && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await pedirConfirmacion({
                    tone: "danger",
                    title: t("¿Eliminar usuario permanentemente?", "Delete user permanently?"),
                    description: isEs
                      ? `Estás por eliminar la cuenta de ${selectedUser.nombre}. Esta acción es permanente y no se puede deshacer.`
                      : `You are about to permanently delete ${selectedUser.nombre}'s account. This action cannot be undone.`,
                    confirmLabel: t("Sí, eliminar usuario", "Yes, delete user"),
                    cancelLabel: t("Cancelar", "Cancel"),
                  });
                  if (!ok) return;
                  const res = await runAction(
                    "delete_user",
                    { userId: selectedUser.id },
                    t("Usuario eliminado", "User deleted")
                  );
                  if (res) {
                    setSelectedId(null);
                    setSheet(null);
                  }
                }}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#c42342]/30 bg-[#FDECEF] py-2.5 text-xs font-bold text-[#c42342] transition hover:bg-[#c42342] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("Eliminar usuario permanentemente", "Delete user permanently")}
              </button>
            )}
          </div>
        )}
      </Sheet>

      {/* Nuevo usuario / Invitación */}
      <Sheet
        open={sheet === "new-user"}
        onClose={() => setSheet(null)}
        title={
          fv("rol", "paciente") === "sanador"
            ? t("Registrar nuevo Sanador", "Register new Healer")
            : fv("rol", "paciente") === "admin"
              ? t("Registrar nuevo Administrador", "Register new Admin")
              : fv("rol", "paciente") === "cuidador"
                ? t("Invitar Cuidador a registrarse", "Invite Caregiver to register")
                : t("Invitar Paciente a registrarse", "Invite Patient to register")
        }
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const rolSel = fv("rol", "paciente");
            const isDirectAccount = rolSel === "sanador" || rolSel === "admin";
            const defaultPass = rolSel === "sanador" ? "Sanador123" : "admin321";

            const payload: Record<string, any> = {
              nombre: fv("nombre"),
              correo: fv("correo"),
              rol: rolSel,
            };
            if (isDirectAccount) {
              payload.password = fv("pass", defaultPass);
              if (rolSel === "sanador") {
                payload.especialidad = fv("especialidad");
              }
            }

            const res = await runAction(
              "create_pilot_user",
              payload,
              rolSel === "sanador"
                ? t("Sanador registrado e invitación enviada", "Healer registered & invitation sent")
                : rolSel === "admin"
                  ? t("Administrador registrado e invitación enviada", "Admin registered & invitation sent")
                  : t("Invitación de registro enviada al correo", "Registration invite sent to email")
            );
            if (res?.inviteLink) {
              setForm((p) => ({
                ...p,
                _inviteLink: res.inviteLink,
                _tempPass: isDirectAccount ? res.tempPassword || defaultPass : "",
                _emailSent: res.emailSent ? "1" : "0",
              }));
            } else if (res) {
              setSheet(null);
            }
          }}
        >
          <div className="grid grid-cols-1 gap-3">
            <Field label={t("Rol", "Role")}>
              <select
                className={inputCls}
                value={fv("rol", "paciente")}
                onChange={(e) => {
                  const nextRol = e.target.value;
                  const nextPass =
                    nextRol === "sanador" ? "Sanador123" : nextRol === "admin" ? "admin321" : "";
                  setForm((p) => ({
                    ...p,
                    rol: nextRol,
                    pass: nextPass,
                    _inviteLink: "",
                    _tempPass: "",
                    _emailSent: "",
                  }));
                }}
              >
                <option value="paciente">{t("Paciente (enviar invitación a registro)", "Patient (send signup invite)")}</option>
                <option value="cuidador">{t("Cuidador (enviar invitación a registro)", "Caregiver (send signup invite)")}</option>
                <option value="sanador">{t("Sanador (crear con clave temporal)", "Healer (create with temp password)")}</option>
                <option value="admin">{t("Admin (crear con clave temporal)", "Admin (create with temp password)")}</option>
              </select>
            </Field>
          </div>

          <Field label={t("Correo electrónico", "Email address")}>
            <input required type="email" className={inputCls} value={fv("correo")} onChange={fs("correo")} placeholder="correo@ejemplo.com" />
          </Field>

          <Field
            label={
              fv("rol", "paciente") === "sanador" || fv("rol", "paciente") === "admin"
                ? t("Nombre completo", "Full name")
                : t("Nombre (opcional, para personalizar el correo)", "Name (optional, to personalize email)")
            }
          >
            <input
              required={fv("rol", "paciente") === "sanador" || fv("rol", "paciente") === "admin"}
              className={inputCls}
              value={fv("nombre")}
              onChange={fs("nombre")}
              placeholder={fv("rol") === "sanador" ? "Ej: Dra. Sofía Morales" : "Ej: Erika Pesca"}
            />
          </Field>

          {fv("rol") === "sanador" && (
            <Field label={t("Especialidad del sanador (opcional)", "Healer specialty (optional)")}>
              <input className={inputCls} value={fv("especialidad")} onChange={fs("especialidad")} placeholder={t("Ej: Cuencos tibetanos, Meditación, Nutrición", "E.g. Sound healing, Meditation, Nutrition")} />
            </Field>
          )}

          {(fv("rol") === "sanador" || fv("rol") === "admin") ? (
            <>
              <Field label={t("Contraseña temporal (se le pedirá cambiarla al entrar)", "Temporary password (must be changed on first login)")}>
                <input
                  className={inputCls}
                  value={fv("pass", fv("rol") === "sanador" ? "Sanador123" : "admin321")}
                  onChange={fs("pass")}
                />
              </Field>
              <p className="rounded-2xl bg-[#EEF2FF] p-3 text-xs leading-relaxed text-[#4c0eb3]">
                {fv("rol") === "admin"
                  ? t(
                      `Al guardar, el administrador entra en /auth/login?tipo=admin con su correo y la clave temporal ${fv("pass", "admin321")}. Apenas ingrese, la plataforma le pedirá crear su contraseña personal.`,
                      `Once saved, the admin signs in at /auth/login?tipo=admin with their email and temporary password ${fv("pass", "admin321")}, and will immediately be prompted to set a personal password.`
                    )
                  : t(
                      `Al guardar, el sanador entra en /auth/login?tipo=sanador con su correo y la clave temporal ${fv("pass", "Sanador123")}. Apenas ingrese, la plataforma le pedirá crear su contraseña personal.`,
                      `Once saved, the healer signs in at /auth/login?tipo=sanador with their email and temporary password ${fv("pass", "Sanador123")}, and will immediately be prompted to set a personal password.`
                    )}
              </p>
            </>
          ) : (
            <p className="rounded-2xl bg-[#FFF6E8] p-3 text-xs leading-relaxed text-[#7A5410]">
              {t(
                "Como Paciente y Cuidador completan su etapa, vinculación familiar y contraseña propia, se enviará una invitación por correo con el enlace directo a /auth/registro.",
                "Since Patients and Caregivers choose their stage, family link and personal password during signup, an email invitation will be sent directly to /auth/registro."
              )}
            </p>
          )}

          <PrimaryButton type="submit" color={DARK}>
            {fv("rol") === "sanador" || fv("rol") === "admin"
              ? t("Registrar y enviar invitación por correo", "Register & send email invitation")
              : t("Enviar invitación de registro por correo", "Send registration invite by email")}
          </PrimaryButton>

          {fv("_inviteLink") && (() => {
            const rolCur = fv("rol", "paciente");
            const isAdm = rolCur === "admin";
            const isSan = rolCur === "sanador";
            const isRegInvite = !isAdm && !isSan;
            const tempP = fv("_tempPass", isAdm ? "admin321" : "Sanador123");
            const inviteMsg = isRegInvite
              ? isEs
                ? `Hola ${fv("nombre") || ""} 🤍 Te invitamos a completar tu registro como ${rolCur === "cuidador" ? "Cuidador" : "Paciente"} en Love Heals Effect. Ingresa aquí para crear tu cuenta y completar tus datos: ${fv("_inviteLink")}`
                : `Hi ${fv("nombre") || ""} 🤍 You're invited to complete your registration as a ${rolCur === "cuidador" ? "Caregiver" : "Patient"} on Love Heals Effect: ${fv("_inviteLink")}`
              : isEs
                ? isAdm
                  ? `Hola ${fv("nombre") || "Administrador/a"} 🤍 Te agregamos como Administrador/a en Love Heals Effect. Ingresa aquí: ${fv("_inviteLink")} con tu correo (${fv("correo")}) y contraseña temporal: ${tempP}. Al entrar te pedirá actualizar tu contraseña.`
                  : `Hola ${fv("nombre") || "Sanador/a"} 🤍 Te invitamos a unirte como Sanador/a en Love Heals Effect. Ingresa aquí: ${fv("_inviteLink")} con tu correo (${fv("correo")}) y contraseña temporal: ${tempP}. Al entrar te pedirá actualizar tu contraseña.`
                : isAdm
                  ? `Hi ${fv("nombre") || "Admin"} 🤍 You have been added as an Admin on Love Heals Effect. Sign in here: ${fv("_inviteLink")} using your email (${fv("correo")}) and temporary password: ${tempP}.`
                  : `Hi ${fv("nombre") || "Healer"} 🤍 You are invited as a Healer on Love Heals Effect. Sign in here: ${fv("_inviteLink")} using your email (${fv("correo")}) and temporary password: ${tempP}.`;
            return (
              <div className="space-y-2.5 rounded-2xl border border-[#25D366]/30 bg-[#F2FBF5] p-3.5">
                <p className="text-xs font-bold text-[#1B6B38]">
                  {fv("_emailSent") === "1"
                    ? isRegInvite
                      ? t("✓ Invitación enviada por correo a /auth/registro. También puedes copiar el enlace o enviarlo por WhatsApp:", "✓ Registration invite emailed. You can also copy the link or send via WhatsApp:")
                      : t("✓ Correo enviado con sus credenciales. También puedes copiar el enlace o enviarlo por WhatsApp:", "✓ Email sent with credentials. You can also copy the link or send via WhatsApp:")
                    : t("✓ Invitación generada. Copia el enlace o envíalo por WhatsApp:", "✓ Invitation ready. Copy the link or send via WhatsApp:")}
                </p>
                <p className="rounded-xl bg-white/80 p-2.5 text-[11px] leading-relaxed text-espresso/80 ring-1 ring-espresso/10">
                  {inviteMsg}
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(inviteMsg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-95"
                  >
                    <span>{t("Enviar por WhatsApp", "Send via WhatsApp")}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(fv("_inviteLink"));
                      showToast(t("Enlace copiado", "Link copied"));
                    }}
                    className="inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-xs font-bold text-espresso ring-1 ring-espresso/15"
                  >
                    {t("Copiar enlace", "Copy link")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(inviteMsg);
                      showToast(t("Mensaje copiado", "Message copied"));
                    }}
                    className="inline-flex items-center justify-center rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0e32f0] ring-1 ring-[#0e32f0]/30"
                  >
                    {t("Copiar mensaje", "Copy message")}
                  </button>
                </div>
              </div>
            );
          })()}
        </form>
      </Sheet>

      {/* Estudio Visual de Publicación de Recursos (idéntico al panel de Sanadores) */}
      <Sheet
        open={sheet === "cms"}
        onClose={() => setSheet(null)}
        maxWidth="max-w-5xl"
        title={
          fv("editId")
            ? t("Editar recurso de la biblioteca", "Edit library resource")
            : t("Estudio de publicación · Nuevo recurso", "Publishing studio · New resource")
        }
      >
        <EstudioPublicacionSanador
          isEs={isEs}
          t={t}
          healerName={adminUser?.nombre || "Love Heals Effect"}
          healerSpecialty="Love Heals Effect · Administración"
          initialValues={form}
          onCancel={() => setSheet(null)}
          onSave={async (isEdit, payload) => {
            const res = await runAction(
              isEdit ? "update_cms_content" : "create_cms_content",
              payload,
              isEdit
                ? t("Recurso actualizado y traducido ✨", "Resource updated & translated ✨")
                : t("Recurso publicado en español e inglés ✨", "Resource published in Spanish & English ✨")
            );
            return Boolean(res);
          }}
        />
      </Sheet>

      {/* Editar / Crear Tarjeta de Categoría en Recursos */}
      <Sheet
        open={sheet === "resource-category"}
        onClose={() => setSheet(null)}
        maxWidth="max-w-4xl"
        title={
          fv("categoryId")
            ? t("Editar tarjeta de Recursos", "Edit Resource Card")
            : t("Nueva tarjeta de Recursos", "New Resource Card")
        }
      >
        <form
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          onSubmit={async (e) => {
            e.preventDefault();
            const rawTypes = fv("types")
              ? fv("types")
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
            const [biTitle, biDesc] = await Promise.all([
              buildBilingualPairClient(fv("titulo")),
              buildBilingualPairClient(fv("descripcion")),
            ]);
            const res = await runAction(
              "save_resource_category",
              {
                categoryId: fv("categoryId") || undefined,
                dbId: fv("dbId") ? Number(fv("dbId")) : undefined,
                titulo: fv("titulo"),
                titulo_es: biTitle.es,
                titulo_en: biTitle.en,
                descripcion: fv("descripcion"),
                descripcion_es: biDesc.es,
                descripcion_en: biDesc.en,
                imagen_url: fv("imagen_url") || "/img/meditation-calm.jpg",
                iconKey: fv("iconKey", "sparkles"),
                accent: fv("accent", "#0e32f0"),
                layout: fv("layout", "guides"),
                types: rawTypes,
              },
              fv("categoryId")
                ? t("Tarjeta actualizada en Recursos ✨", "Resource card updated ✨")
                : t("Nueva tarjeta creada en Recursos ✨", "New resource card created ✨")
            );
            if (res) setSheet(null);
          }}
        >
          <div className="space-y-4 lg:col-span-7">
            <Field label={t("Título de la tarjeta (se traduce automático EN ↔ ES)", "Card title (auto-translated EN ↔ ES)")}>
              <input
                required
                className={inputCls}
                value={fv("titulo")}
                onChange={fs("titulo")}
                placeholder={t("Ej: Meditaciones, Yoga suave, Arte terapia…", "e.g., Meditations, Gentle yoga…")}
              />
            </Field>

            <Field label={t("Descripción en la tarjeta (se traduce automático EN ↔ ES)", "Card description (auto-translated EN ↔ ES)")}>
              <textarea
                required
                rows={3}
                className={inputCls}
                value={fv("descripcion")}
                onChange={fs("descripcion")}
                placeholder={t("Describe brevemente cómo ayuda esta sección…", "Briefly describe how this section helps…")}
              />
            </Field>

            <SubirArchivoCloudinary
              isEs={isEs}
              accept="image/*"
              label={t("Subir nueva imagen de portada", "Upload new cover image")}
              currentUrl={fv("imagen_url")}
              onUploaded={({ url }) => setForm((p) => ({ ...p, imagen_url: url }))}
            />

            <Field label={t("O pega un enlace de imagen", "Or paste an image URL")}>
              <input
                className={inputCls}
                value={fv("imagen_url")}
                onChange={fs("imagen_url")}
                placeholder="https://... o /img/..."
              />
            </Field>

            <div className="space-y-4">
              <Field label={t("Icono de la tarjeta", "Card icon")}>
                <div className="grid grid-cols-5 gap-2 pt-1">
                  {([
                    { key: "headphones", label: t("Audífonos", "Audio"), Icon: Headphones },
                    { key: "wind", label: t("Calma", "Calm"), Icon: Wind },
                    { key: "video", label: t("Video", "Video"), Icon: Video },
                    { key: "book", label: t("Libro", "Book"), Icon: BookOpen },
                    { key: "mic", label: t("Podcast", "Podcast"), Icon: Mic },
                    { key: "music", label: t("Música", "Music"), Icon: Music },
                    { key: "sparkles", label: t("Estrellas", "Sparkles"), Icon: Sparkles },
                    { key: "utensils", label: t("Cocina", "Kitchen"), Icon: Utensils },
                    { key: "heart", label: t("Corazón", "Heart"), Icon: Heart },
                    { key: "sun", label: t("Sol", "Sun"), Icon: Sun },
                  ] as const).map(({ key, label, Icon }) => {
                    const selected = fv("iconKey", "sparkles") === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, iconKey: key }))}
                        className={`flex flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-[10px] font-bold transition ${
                          selected
                            ? "border-[#4c0eb3] bg-[#4c0eb3] text-white shadow-xs"
                            : "border-espresso/10 bg-[#FAF8F5] text-espresso/70 hover:bg-white hover:text-espresso"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="truncate max-w-full">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>

              <Field label={t("Color del icono", "Icon color")}>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {["#0e32f0", "#7A4FD1", "#ec3657", "#B98A00", "#c42342", "#0e32f0", "#1E192B"].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, accent: hex }))}
                      aria-label={hex}
                      className={`h-7 w-7 rounded-full transition ${
                        fv("accent", "#0e32f0") === hex
                          ? "scale-110 ring-2 ring-espresso ring-offset-2"
                          : "opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </Field>
            </div>

            {!fv("categoryId") && (
              <Field label={t("Formato de los recursos en esta categoría", "Resource format in this category")}>
                <select className={inputCls} value={fv("layout", "guides")} onChange={fs("layout")}>
                  <option value="tracks">{t("Pistas de audio / Podcast", "Audio tracks / Podcast")}</option>
                  <option value="videos">{t("Videos", "Videos")}</option>
                  <option value="books">{t("Libros 3D", "3D Books")}</option>
                  <option value="guides">{t("Guías / PDFs", "Guides / PDFs")}</option>
                </select>
              </Field>
            )}

            <PrimaryButton type="submit" color={DARK} disabled={submitting}>
              {submitting
                ? t("Guardando…", "Saving…")
                : fv("categoryId")
                  ? t("Guardar cambios", "Save changes")
                  : t("Crear tarjeta", "Create card")}
            </PrimaryButton>
          </div>

          {/* Vista previa en vivo a la derecha */}
          <div className="lg:col-span-5">
            <div className="space-y-3 rounded-[28px] border border-espresso/8 bg-[#FAF8F5] p-4 lg:sticky lg:top-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0e32f0]">
                  <Eye className="h-3.5 w-3.5" />
                  {t("Vista previa en vivo", "Live preview")}
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-espresso/60">
                  {t("Así se verá en Recursos", "How patients see it")}
                </span>
              </div>

              <div className="relative h-48 w-full overflow-hidden rounded-[24px] shadow-md">
                <img
                  src={fv("imagen_url") || "/img/meditation-calm.jpg"}
                  alt={fv("titulo") || "Preview"}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                <span
                  className="absolute left-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-md"
                  style={{ backgroundColor: fv("accent", "#0e32f0") }}
                >
                  {(() => {
                    const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
                      headphones: Headphones,
                      wind: Wind,
                      video: Video,
                      book: BookOpen,
                      mic: Mic,
                      music: Music,
                      sparkles: Sparkles,
                      utensils: Utensils,
                      heart: Heart,
                      sun: Sun,
                    };
                    const PreviewIcon = ICON_MAP[fv("iconKey", "sparkles")] || Sparkles;
                    return <PreviewIcon className="h-4 w-4" />;
                  })()}
                </span>
                <div className="absolute inset-x-4 bottom-4">
                  <p className="text-lg font-bold leading-tight text-white">
                    {fv("titulo") || t("Título de la tarjeta", "Card title")}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs leading-snug text-white/85">
                    {fv("descripcion") || t("Aquí aparecerá la descripción de la tarjeta…", "Card description will appear here…")}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </form>
      </Sheet>

      {/* Detalle y respuesta de Soporte y sugerencias */}
      <Sheet
        open={sheet === "ticket" && !!selectedTicket}
        onClose={() => setSheet(null)}
        title={selectedTicket?.asunto || t("Soporte y sugerencias", "Support & suggestions")}
      >
        {selectedTicket && (() => {
          const sender = users.find((u: any) => Number(u.id) === Number(selectedTicket.usuario_id));
          const senderRol = sender?.rol || selectedTicket.rol_usuario || "paciente";
          const rs = ROLE_STYLE[senderRol] || ROLE_STYLE.paciente;
          const quickReplies = isEs
            ? [
                "¡Muchas gracias por tu sugerencia! La tendremos muy en cuenta para mejorar la plataforma.",
                "Recibimos tu solicitud. Ya estamos revisando tu caso y te avisaremos pronto.",
                "¡Listo! Ya revisamos y solucionamos lo que nos comentaste. Gracias por avisarnos.",
              ]
            : [
                "Thank you so much for your suggestion! We'll keep it in mind as we improve the platform.",
                "We received your request and are reviewing it right away.",
                "All set! We reviewed and resolved what you reported. Thank you for letting us know.",
              ];

          return (
            <div className="space-y-4">
              {/* Tarjeta del remitente */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-espresso/8 bg-[#FAF8F5] p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${rs.bg} ${rs.fg} text-sm font-bold`}
                  >
                    {String(sender?.nombre || "U").charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-espresso">
                      {sender?.nombre || t("Usuario de la plataforma", "Platform user")}
                    </p>
                    <p className="truncate text-xs text-espresso/60">
                      {sender?.correo || ""}
                      {sender?.telefono ? ` · ${sender.telefono}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${rs.bg} ${rs.fg}`}>
                    {senderRol}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-espresso/65 ring-1 ring-espresso/10">
                    {selectedTicket.tipo === "bug"
                      ? t("Falla", "Issue")
                      : selectedTicket.tipo === "soporte"
                        ? t("Soporte", "Support")
                        : t("Sugerencia", "Suggestion")}
                  </span>
                </div>
              </div>

              {/* Mensaje enviado por el usuario */}
              <div>
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-espresso/50">
                  {t("Mensaje recibido", "Received message")}
                </p>
                <p className="rounded-2xl bg-white p-4 text-sm leading-relaxed text-espresso ring-1 ring-espresso/10">
                  {selectedTicket.descripcion}
                </p>
              </div>

              {/* Respuesta del equipo */}
              <Field label={t("Tu respuesta (la verá el usuario en su panel)", "Your reply (visible to the user in their panel)")}>
                <textarea
                  rows={3}
                  className={`${inputCls} resize-y`}
                  placeholder={t("Escribe una respuesta amable o nota de seguimiento…", "Write a helpful reply or follow-up note…")}
                  value={fv("respuesta")}
                  onChange={fs("respuesta")}
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {quickReplies.map((qr, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, respuesta: qr }))}
                      className="rounded-full bg-[#FAF8F5] px-3 py-1 text-[11px] font-semibold text-espresso/70 ring-1 ring-espresso/10 transition hover:bg-[#4c0eb3] hover:text-white"
                    >
                      {idx === 0
                        ? t("+ Agradecer sugerencia", "+ Thank suggestion")
                        : idx === 1
                          ? t("+ En revisión", "+ Reviewing")
                          : t("+ Confirmar solución", "+ Confirm fix")}
                    </button>
                  ))}
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    const ok = await runAction(
                      "update_ticket",
                      {
                        ticketId: selectedTicket.id,
                        estado: "en_revision",
                        respuesta_admin: fv("respuesta"),
                      },
                      t("Respuesta guardada en revisión", "Saved as in review")
                    );
                    if (ok) setSheet(null);
                  }}
                  className="rounded-full border border-espresso/15 bg-white py-3 text-xs font-bold text-espresso/80 transition hover:bg-[#FAF8F5] disabled:opacity-50"
                >
                  {t("Guardar en revisión", "Save in review")}
                </button>
                <PrimaryButton
                  color="from-[#0e32f0] to-[#4c0eb3]"
                  disabled={submitting}
                  onClick={async () => {
                    const ok = await runAction(
                      "update_ticket",
                      {
                        ticketId: selectedTicket.id,
                        estado: "resuelto",
                        respuesta_admin:
                          fv("respuesta") ||
                          t(
                            "¡Gracias por escribirnos! Ya atendimos tu mensaje.",
                            "Thank you for reaching out! Your message has been addressed."
                          ),
                      },
                      t("Mensaje respondido y marcado como resuelto", "Replied & marked resolved")
                    );
                    if (ok) setSheet(null);
                  }}
                >
                  <Check className="h-4 w-4" />
                  {t("Responder y resolver", "Reply & resolve")}
                </PrimaryButton>
              </div>
            </div>
          );
        })()}
      </Sheet>

      {/* ===================== PROGRAMAR O EDITAR HEALING CIRCLE ===================== */}
      <Sheet
        open={sheet === "healing-circle"}
        onClose={() => setSheet(null)}
        maxWidth="max-w-5xl"
        title={
          fv("editId")
            ? t("Editar Healing Circle", "Edit Healing Circle")
            : t("Programar Healing Circle", "Schedule Healing Circle")
        }
      >
        <form
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
          onSubmit={async (e) => {
            e.preventDefault();
            const isEdit = Boolean(fv("editId"));
            const [biTitle, biDesc] = await Promise.all([
              buildBilingualPairClient(fv("tituloEs")),
              buildBilingualPairClient(fv("descEs")),
            ]);
            const res = await runAction(
              isEdit ? "update_cms_content" : "create_cms_content",
              {
                ...(isEdit ? { id: Number(fv("editId")) } : {}),
                tipo_contenido: fv("tipo", "love_circle"),
                publico_objetivo: fv("publico", "ambos"),
                nivel: fv("nivel").trim(),
                titulo: fv("tituloEs"),
                titulo_es: biTitle.es,
                titulo_en: biTitle.en,
                descripcion: fv("descEs"),
                descripcion_es: biDesc.es,
                descripcion_en: biDesc.en,
                fecha_evento: fv("fecha") || null,
                duracion: fv("duracion", "60 min"),
                anfitrion: fv("anfitrion", "Kelsie & Omar"),
                media_url: fv("url"),
                imagen_url: fv("imagenUrl") || "/img/love-circle.jpg",
                video_promo_url: fv("videoPromoUrl"),
              },
              isEdit
                ? t("Healing Circle actualizado", "Healing Circle updated")
                : t("Healing Circle publicado", "Healing Circle published")
            );
            if (res) setSheet(null);
          }}
        >
          {/* Columna izquierda: formulario */}
          <div className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label={t("Tipo / subtítulo corto (opcional)", "Short type / subtitle (optional)")}>
                <input
                  className={inputCls}
                  value={fv("nivel")}
                  onChange={fs("nivel")}
                  placeholder={t("Ej: Taller en vivo, Respiración…", "E.g. Live workshop, Breathwork…")}
                />
              </Field>
              <Field label={t("Anfitriones", "Hosts")}>
                <input
                  className={inputCls}
                  value={fv("anfitrion", "Kelsie & Omar")}
                  onChange={fs("anfitrion")}
                  placeholder="Kelsie & Omar"
                />
              </Field>
            </div>

            <Field label={t("¿Quiénes pueden inscribirse?", "Who can sign up?")}>
              <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#FAF8F5] p-1.5">
                {(
                  [
                    ["ambos", t("Pacientes y Cuidadores", "Both")],
                    ["paciente", t("Solo Pacientes", "Patients only")],
                    ["cuidador", t("Solo Cuidadores", "Caregivers only")],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, publico: id }))}
                    className={`rounded-full py-2 text-xs font-bold transition ${
                      fv("publico", "ambos") === id ? "bg-[#4c0eb3] text-white" : "text-espresso/60"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Field label={t("Fecha y hora del encuentro *", "Date & time *")}>
                  <input
                    required
                    type="datetime-local"
                    className={inputCls}
                    value={fv("fecha")}
                    onChange={fs("fecha")}
                  />
                </Field>
              </div>
              <Field label={t("Duración", "Duration")}>
                <input
                  className={inputCls}
                  value={fv("duracion", "60 min")}
                  onChange={fs("duracion")}
                  placeholder="60 min"
                />
              </Field>
            </div>

            <Field label={t("Título del encuentro * (se traduce EN ↔ ES)", "Gathering title * (auto-translated)")}>
              <input
                required
                className={inputCls}
                value={fv("tituloEs")}
                onChange={fs("tituloEs")}
                placeholder={t(
                  "Ej: Respirar en paz, soltar ansiedad y sanar en comunidad",
                  "E.g. Breathe in peace, release anxiety & heal together"
                )}
              />
            </Field>

            <Field label={t("¿De qué trata y qué vamos a vivir juntos? * (se traduce EN ↔ ES)", "What is it about & what will we experience? *")}>
              <textarea
                required
                rows={3}
                className={inputCls}
                value={fv("descEs")}
                onChange={fs("descEs")}
                placeholder={t(
                  "Describe con calidez qué aprenderán o trabajarán en esta sesión…",
                  "Warmly describe what participants will experience in this circle…"
                )}
              />
            </Field>

            <Field label={t("Enlace de la sala en vivo (Google Meet o Zoom) *", "Live room link (Google Meet or Zoom) *")}>
              <input
                required
                className={inputCls}
                value={fv("url")}
                onChange={fs("url")}
                placeholder="https://meet.google.com/... o https://zoom.us/j/..."
              />
            </Field>

            <SubirArchivoCloudinary
              isEs={isEs}
              accept="image/*"
              folder="love-heals-effect/healing-circles"
              label={t("Imagen de portada del encuentro", "Circle cover image")}
              currentUrl={fv("imagenUrl")}
              onUploaded={({ url }) => setForm((p) => ({ ...p, imagenUrl: url }))}
            />

            <SubirArchivoCloudinary
              isEs={isEs}
              accept="video/*"
              folder="love-heals-effect/healing-circles-videos"
              label={t(
                "Video corto de invitación opcional (para «Ver video y de qué trata»)",
                "Optional short promo/welcome video"
              )}
              currentUrl={fv("videoPromoUrl")}
              onUploaded={({ url, thumbnailUrl }) => {
                setForm((p) => ({
                  ...p,
                  videoPromoUrl: url,
                  ...(url && !p.imagenUrl && thumbnailUrl ? { imagenUrl: thumbnailUrl } : {}),
                }));
                setCirclePreviewTab(url ? "video" : "card");
              }}
            />

            <PrimaryButton type="submit" color="from-[#0e32f0] to-[#4c0eb3]" disabled={submitting}>
              <Sparkles className="h-4 w-4" />
              {submitting
                ? t("Guardando…", "Saving…")
                : fv("editId")
                  ? t("Guardar cambios del encuentro", "Save circle changes")
                  : t("Publicar Healing Circle", "Publish Healing Circle")}
            </PrimaryButton>
          </div>

          {/* Columna derecha: Vista previa en vivo idéntica al panel de Pacientes */}
          <div className="lg:col-span-5">
            {(() => {
              const pCover = fv("imagenUrl") || "/img/love-circle.jpg";
              const pTitle =
                fv("tituloEs").trim() ||
                t("Respirar en paz y sanar en comunidad", "Breathe in peace & heal together");
              const pDesc =
                fv("descEs").trim() ||
                t(
                  "Aquí verás la descripción cálida de lo que vivirán los participantes durante el encuentro.",
                  "Here you will see the warm description of what participants will experience."
                );
              const pHost = fv("anfitrion", "Kelsie & Omar").trim() || "Kelsie & Omar";
              const pDur = fv("duracion", "60 min").trim() || "60 min";
              const pNivel = fv("nivel").trim();
              const pVideo = fv("videoPromoUrl").trim();
              const rawDate = fv("fecha");
              let formattedDate = t("Próxima fecha por definir", "Date to be set");
              if (rawDate) {
                const parsed = new Date(rawDate);
                if (!Number.isNaN(parsed.getTime())) {
                  formattedDate = parsed.toLocaleString(isEs ? "es-ES" : "en-US", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  });
                }
              }
              const embedSrc = pVideo ? resolveEmbedVideoUrl(pVideo, false) : null;

              return (
                <div className="space-y-3 rounded-[28px] border border-espresso/8 bg-[#FAF8F5] p-4 lg:sticky lg:top-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0e32f0]">
                      <Eye className="h-3.5 w-3.5" />
                      {t("Vista previa en vivo", "Live preview")}
                    </span>

                    <div className="inline-flex rounded-full bg-white p-1 shadow-2xs ring-1 ring-espresso/8">
                      <button
                        type="button"
                        onClick={() => setCirclePreviewTab("card")}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          circlePreviewTab === "card"
                            ? "bg-[#4c0eb3] text-white"
                            : "text-espresso/65 hover:text-espresso"
                        }`}
                      >
                        {t("Tarjeta", "Card")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCirclePreviewTab("video")}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          circlePreviewTab === "video"
                            ? "bg-[#0e32f0] text-white"
                            : "text-espresso/65 hover:text-espresso"
                        }`}
                      >
                        {t("Video / Detalles", "Video / Details")}
                      </button>
                    </div>
                  </div>

                  {circlePreviewTab === "card" ? (
                    <div className="relative overflow-hidden rounded-[26px] shadow-[0_14px_32px_rgba(28,46,43,0.22)]">
                      <img
                        src={pCover}
                        alt={pTitle}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#172725] via-[#172725]/75 to-[#172725]/20" />

                      <div className="relative z-10 flex justify-end p-3.5">
                        <button
                          type="button"
                          onClick={() => setCirclePreviewTab("video")}
                          className="inline-flex items-center gap-1.5 rounded-full bg-black/45 py-1.5 pl-2.5 pr-3.5 text-[11px] font-bold text-white backdrop-blur-md transition hover:bg-black/65"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ec3657] text-white">
                            <Play className="ml-0.5 h-2.5 w-2.5 fill-white" />
                          </span>
                          {pVideo
                            ? t("Ver video y de qué trata", "Watch video & details")
                            : t("Ver de qué trata", "See full details")}
                        </button>
                      </div>

                      <div className="relative z-10 flex min-h-[260px] flex-col justify-end p-5">
                        <div className="flex flex-wrap gap-1.5">
                          {pNivel && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#0e32f0] px-2.5 py-0.5 text-[10px] font-bold text-white">
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                              {pNivel}
                            </span>
                          )}
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                            📅 {formattedDate} ({pDur})
                          </span>
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                            ✓ {t("100% gratis", "100% free")}
                          </span>
                        </div>
                        <h4 className="mt-2.5 text-xl font-bold capitalize leading-snug text-white">
                          {pTitle}
                        </h4>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/85">
                          {pDesc}
                        </p>
                        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-[#DBE4FF]">
                          <Video className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {t("En vivo por Meet / Zoom · Con ", "Live on Meet / Zoom · With ")}
                            <strong className="text-white">{pHost}</strong>
                          </span>
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-[24px] bg-white shadow-sm ring-1 ring-espresso/8">
                      <div className="p-3.5 space-y-3">
                        {pVideo ? (
                          <div className="overflow-hidden rounded-[18px] bg-black shadow-sm">
                            {embedSrc ? (
                              <iframe
                                src={embedSrc}
                                title={pTitle}
                                allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;"
                                allowFullScreen
                                className="aspect-video w-full border-0"
                              />
                            ) : (
                              <video
                                src={pVideo}
                                poster={pCover}
                                controls
                                playsInline
                                className="aspect-video w-full object-contain"
                              />
                            )}
                          </div>
                        ) : (
                          <div className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-espresso/10">
                            <img src={pCover} alt={pTitle} className="h-full w-full object-cover" />
                            <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/70 via-transparent to-transparent p-3">
                              <span className="text-[11px] font-semibold text-white/90">
                                {t(
                                  "Sin video de invitación (se mostrará tu portada)",
                                  "No promo video (cover image will be shown)"
                                )}
                              </span>
                            </div>
                          </div>
                        )}

                        <div>
                          <p className="text-[11px] font-bold text-[#0e32f0]">
                            {pDur} · {t("Con", "With")} {pHost}
                          </p>
                          <h4 className="mt-0.5 text-base font-bold capitalize text-espresso">
                            {pTitle}
                          </h4>
                        </div>

                        <div className="rounded-2xl bg-[#FAF8F5] p-3 ring-1 ring-espresso/5">
                          <p className="line-clamp-4 text-xs leading-relaxed text-espresso/80">
                            {pDesc}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-espresso/8 pt-2.5">
                          <span className="text-[11px] font-semibold text-espresso/55">
                            📅 {formattedDate}
                          </span>
                          <span className="rounded-full bg-[#0e32f0] px-3.5 py-1.5 text-[11px] font-bold text-white">
                            {t("Inscribirme gratis", "Register free")}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </form>
      </Sheet>

      {/* ===================== LISTA DE INSCRITOS Y BITÁCORAS DEL HEALING CIRCLE ===================== */}
      <Sheet
        open={sheet === "circle-attendees" && !!selectedCircle}
        onClose={() => setSheet(null)}
        maxWidth="max-w-3xl"
        title={
          selectedCircle
            ? `${t("Inscritos", "Registrants")} · ${isEs ? selectedCircle.titulo_es : selectedCircle.titulo_en || selectedCircle.titulo_es}`
            : ""
        }
      >
        {selectedCircle && (() => {
          const regs = (data?.circleRegistrations || []).filter(
            (r: any) => Number(r.circleId) === Number(selectedCircle.id)
          );
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EEF2FF] px-4 py-3">
                <p className="text-xs font-bold text-[#4c0eb3]">
                  {regs.length}{" "}
                  {regs.length === 1
                    ? t("familia inscrita en este encuentro", "family registered for this gathering")
                    : t("familias inscritas en este encuentro", "families registered for this gathering")}
                </p>
                {selectedCircle.media_url && selectedCircle.media_url.startsWith("http") && (
                  <a
                    href={selectedCircle.media_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-[#0e32f0] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#4c0eb3]"
                  >
                    {t("Abrir sala Meet / Zoom →", "Open Meet / Zoom →")}
                  </a>
                )}
              </div>

              {regs.length === 0 ? (
                <div className="rounded-3xl bg-[#FAF8F5] p-8 text-center">
                  <p className="text-sm font-bold text-espresso">
                    {t("Todavía no hay inscritos en este encuentro", "No registrants yet for this circle")}
                  </p>
                  <p className="mt-1 text-xs text-espresso/60">
                    {t(
                      "Apenas un paciente o cuidador se inscriba, aparecerá aquí con los datos de su familia y su bitácora.",
                      "As soon as a patient or caregiver signs up, they will appear here with their family link and chart."
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {regs.map((r: any) => {
                    const cell = r.familyCell;
                    const regUser = r.registeredByUser;
                    const isExpanded = expandedChartId === Number(cell?.id || r.sessionId);
                    const logs: any[] = Array.isArray(cell?.bitacora_clinica)
                      ? cell.bitacora_clinica.slice(0, 4)
                      : [];
                    const meds: any[] = Array.isArray(cell?.medicamentos_y_horarios)
                      ? cell.medicamentos_y_horarios
                      : [];
                    return (
                      <div
                        key={r.sessionId}
                        className="overflow-hidden rounded-[24px] border border-espresso/10 bg-white shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-extrabold text-espresso">
                                {regUser?.nombre || cell?.nombre_paciente || "Participante"}
                              </p>
                              <span className="rounded-full bg-[#FDECEF] px-2.5 py-0.5 text-[10px] font-bold text-[#c42342]">
                                {r.asistenteRol === "ambos"
                                  ? t("Asisten: Paciente y Cuidador", "Attending: Patient & Caregiver")
                                  : r.asistenteRol === "cuidador"
                                    ? t("Asiste: Cuidador", "Attending: Caregiver")
                                    : t("Asiste: Paciente", "Attending: Patient")}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-espresso/60">
                              {regUser?.correo || cell?.correo_invitacion_paciente || ""}
                            </p>
                            {cell && (
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-espresso/75">
                                <span className="rounded-full bg-[#FAF8F5] px-2.5 py-1">
                                  💗 {t("Paciente:", "Patient:")} <strong>{cell.nombre_paciente}</strong>
                                </span>
                                <span className="rounded-full bg-[#FAF8F5] px-2.5 py-1">
                                  🌿 {t("Cuidador:", "Caregiver:")}{" "}
                                  <strong>
                                    {cell.caregiverUser?.nombre || t("Sin vincular aún", "Not linked yet")}
                                  </strong>
                                </span>
                                {cell.etapa_actual && (
                                  <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-[#0e32f0]">
                                    {t("Etapa:", "Stage:")} {cell.etapa_actual}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {cell && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedChartId(isExpanded ? null : Number(cell.id))
                              }
                              className="shrink-0 rounded-full bg-[#4c0eb3] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#0e32f0]"
                            >
                              {isExpanded
                                ? t("Ocultar bitácora", "Hide chart")
                                : t("Ver ficha y bitácora", "View chart & log")}
                            </button>
                          )}
                        </div>

                        {isExpanded && cell && (
                          <div className="space-y-3 border-t border-espresso/8 bg-[#FAF8F5] p-4 text-xs">
                            {cell.resumen_ia_pono && (
                              <div className="rounded-2xl bg-white p-3">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0e32f0]">
                                  ✨ {t("Resumen de contexto PONO", "PONO context summary")}
                                </p>
                                <p className="mt-1 leading-relaxed text-espresso/80">
                                  {cell.resumen_ia_pono}
                                </p>
                              </div>
                            )}

                            {meds.length > 0 && (
                              <div className="rounded-2xl bg-white p-3">
                                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#c42342]">
                                  💊 {t("Medicamentos actuales", "Current medications")}
                                </p>
                                <div className="mt-1.5 flex flex-wrap gap-1.5">
                                  {meds.map((m: any, idx: number) => (
                                    <span
                                      key={idx}
                                      className="rounded-full bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-espresso"
                                    >
                                      {m.nombre} {m.dosis ? `· ${m.dosis}` : ""}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="rounded-2xl bg-white p-3">
                              <p className="text-[10px] font-extrabold uppercase tracking-wider text-espresso/60">
                                📓 {t("Bitácora reciente del paciente", "Recent patient log")}
                              </p>
                              {logs.length === 0 ? (
                                <p className="mt-1 text-espresso/50">
                                  {t("Sin entradas recientes en la bitácora.", "No recent log entries.")}
                                </p>
                              ) : (
                                <div className="mt-2 space-y-2">
                                  {logs.map((entry: any, i: number) => (
                                    <div
                                      key={i}
                                      className="rounded-xl bg-[#FAF8F5] px-3 py-2"
                                    >
                                      <p className="font-bold text-espresso">
                                        {entry.fecha ? `${entry.fecha} · ` : ""}
                                        {entry.titulo || entry.tipo || "Nota"}
                                      </p>
                                      {entry.detalle && (
                                        <p className="mt-0.5 text-espresso/75 leading-snug">
                                          {entry.detalle}
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </Sheet>

      <ModalConfirmacion {...adminConfirmProps} />

      <MessengerChatHub
        rol="admin"
        isEs={isEs}
        onBookingAccepted={() => void fetchDashboard()}
      />
    </div>
  );
}

export function AdminDashboard() {
  return (
    <Suspense fallback={null}>
      <AdminDashboardInner />
    </Suspense>
  );
}
