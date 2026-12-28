"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CentroNotificaciones, type NotificacionItem } from "@/components/compartido/CentroNotificaciones";
import { MessengerChatHub } from "@/components/compartido/MessengerChatHub";
import { SoporteSugerenciasSheet } from "@/components/compartido/SoporteSugerenciasSheet";
import { SubirArchivoCloudinary } from "@/components/compartido/SubirArchivoCloudinary";
import { ReproductorPropio } from "@/components/compartido/ReproductorRecursos";
import { EstudioPublicacionSanador } from "./EstudioPublicacionSanador";
import {
  Bell,
  BookOpen,
  CalendarHeart,
  Camera,
  Check,
  ChevronRight,
  Globe,
  HelpCircle,
  LogOut,
  Mic,
  MicOff,
  Music,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserCog,
  Users,
  Video,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAutoTranslateDashboardData } from "@/lib/use-auto-translate";
import {
  Card,
  Field,
  inputCls,
  PrimaryButton,
  SectionTitle,
  Sheet,
  Toast,
} from "@/components/panel/ui";
import { STAGES, todayKey, TYPE_META } from "@/components/paciente/PacienteDashboard";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import { WelcomeGuideModal } from "@/components/panel/BienvenidaModal";
import {
  DEFAULT_ONLINE_SCHEDULE,
  DEFAULT_PRESENCIAL_SCHEDULE,
  type ModalitySchedule,
  parseHealerAvailability,
  sortDayIds,
  sortHourSlots,
} from "@/lib/horarios-sanador";

import { CORAL } from "./types";
import { InicioSection } from "./InicioSection";
import { PacientesSection } from "./PacientesSection";
import { ContenidosSection } from "./ContenidosSection";
import { AgendaSection } from "./AgendaSection";
import { PerfilSection } from "./PerfilSection";
import { ConfiguradorHorariosSanador } from "./ConfiguradorHorariosSanador";

function SanadorDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale } = useLanguage();
  const isEs = locale === "es";
  const t = (es: string, en: string) => (isEs ? es : en);

  const activeTab = searchParams.get("tab") || "inicio";

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rawData, setData] = useState<any>(null);
  const data = useAutoTranslateDashboardData(rawData, locale);
  const [sheet, setSheet] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<any>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [patientId, setPatientId] = useState<number | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [recording, setRecording] = useState(false);
  const [bookingFilter, setBookingFilter] = useState<"programada" | "completada" | "todas">("programada");
  const [showWelcome, setShowWelcome] = useState(false);
  const [isOnboardingSetup, setIsOnboardingSetup] = useState(false);
  const [usarMismoHorario, setUsarMismoHorario] = useState(false);
  const [onlineSchedule, setOnlineSchedule] = useState<ModalitySchedule>(
    DEFAULT_ONLINE_SCHEDULE
  );
  const [presencialSchedule, setPresencialSchedule] = useState<ModalitySchedule>(
    DEFAULT_PRESENCIAL_SCHEDULE
  );

  const fv = (k: string, d = "") => form[k] ?? d;
  const fs =
    (k: string) =>
      (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((p) => ({ ...p, [k]: e.target.value }));
  const openSheet = (name: string, initial: Record<string, string> = {}) => {
    setForm(initial);
    setErrorMsg(null);
    setSheet(name);
  };
  const showToast = (msg: string) => {
    setToast(msg);
    setErrorMsg(null);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchingRef = useRef(false);

  const fetchDashboard = async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch("/api/sanador/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (json.ok) setData(json);
    } catch (err) {
      console.error("Error cargando portal sanador:", err);
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
    const onRefresh = () => {
      void fetchDashboard();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchDashboard();
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchDashboard();
      }
    }, 12000);
    window.addEventListener("lhe-refresh-dashboard", onRefresh);
    window.addEventListener("focus", onRefresh);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("lhe-refresh-dashboard", onRefresh);
      window.removeEventListener("focus", onRefresh);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submittingRef = useRef(false);

  const runAction = async (action: string, payload: Record<string, any>, message: string) => {
    if (submittingRef.current) return false;
    submittingRef.current = true;
    try {
      setErrorMsg(null);
      const res = await fetch("/api/sanador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || t("No se pudo completar la acción", "Could not complete the action"));
        return false;
      }
      if (message) showToast(message);
      void fetchDashboard();
      return true;
    } catch (err) {
      console.error("Error en acción sanador:", err);
      return false;
    } finally {
      submittingRef.current = false;
    }
  };

  /** Dictado de voz a texto (Web Speech API; simulación si el navegador no la soporta). */
  const toggleVoice = () => {
    if (recording) {
      setRecording(false);
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const append = (txt: string) =>
      setForm((p) => ({ ...p, transcripcion: p.transcripcion ? `${p.transcripcion} ${txt}` : txt }));

    if (SR) {
      const rec = new SR();
      rec.lang = isEs ? "es-ES" : "en-US";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onstart = () => setRecording(true);
      rec.onresult = (ev: any) => {
        const txt = ev.results?.[0]?.[0]?.transcript || "";
        if (txt) append(txt);
      };
      rec.onerror = () => setRecording(false);
      rec.onend = () => setRecording(false);
      rec.start();
    } else {
      setRecording(true);
      setTimeout(() => {
        setRecording(false);
        append(
          isEs
            ? "[Transcripción de voz] Paciente receptiva durante la respiración y el movimiento BAM. Se recomienda hidratación alcalina y cuencos antes de dormir."
            : "[Voice transcript] Patient receptive during breathwork and BAM movement. Alkaline hydration and sound bowls before sleep recommended."
        );
      }, 1500);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/auth/login");
      router.refresh();
    }
  };

  const goToTab = (tabId: string) => {
    router.push(tabId === "inicio" ? "/sanador" : `/sanador?tab=${tabId}`, { scroll: false });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ----------------------- Derivados ----------------------- */
  const fichas: any[] = data?.fichas || [];
  const sessions: any[] = data?.sessions || [];
  const published: any[] = data?.publishedItems || [];
  const profiles: any[] = data?.healerProfiles || [];

  const patientOf = (fichaId: number) => fichas.find((f) => f.id === fichaId);

  const programmed = useMemo(
    () =>
      sessions
        .filter((s) => s.estado_cita === "programada")
        .sort((a, b) => String(a.fecha_sesion).localeCompare(String(b.fecha_sesion))),
    [sessions]
  );
  const todayCount = programmed.filter((s) => String(s.fecha_sesion).slice(0, 10) === todayKey()).length;

  const paidCount = sessions.filter((s) => !s.es_sesion_gratuita_mensual && s.estado_cita !== "cancelada").length;
  const gross = paidCount * 85;
  const fee = Math.round(gross * 0.15 * 100) / 100;

  const fmtDate = (d: string) =>
    new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString(isEs ? "es-ES" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });

  /* ----------------------- Centro de Notificaciones y Menú de Perfil ----------------------- */
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [readNotifs, setReadNotifs] = useState<Record<string, boolean>>({});
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem(`lhe_notifs_read_sanador_${uid}_${todayKey()}`);
      if (saved) setReadNotifs(JSON.parse(saved));
    } catch {
      /* ignore */
    }
  }, [data?.user?.id]);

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

  const notifications: NotificacionItem[] = useMemo(() => {
    const items: NotificacionItem[] = [];
    const today = todayKey();

    programmed.slice(0, 4).forEach((s: any, idx: number) => {
      const dateStr = String(s.fecha_sesion || "").slice(0, 10);
      const timeStr = String(s.fecha_sesion || "").slice(11, 16) || "09:00";
      const isToday = dateStr === today;
      const p = patientOf(s.ficha_paciente_id);
      items.push({
        id: `san-ses-${s.id ?? idx}`,
        kind: "appt",
        title: p?.nombre_paciente || (isEs ? "Sesión agendada" : "Scheduled session"),
        subtitle: `${timeStr} · ${s.modalidad === "presencial" ? (isEs ? "Presencial" : "In person") : "Online"}`,
        badge: isToday ? (isEs ? "Hoy" : "Today") : fmtDate(dateStr),
        urgent: isToday,
        tabTarget: "alertas",
      });
    });

    if (published.length === 0) {
      items.push({
        id: "san-first-resource",
        kind: "mood",
        title: isEs ? "Comparte tu primer recurso" : "Share your first resource",
        subtitle: isEs
          ? "Sube un video, meditación o guía en Mis recursos para acompañar a la comunidad."
          : "Upload a video, meditation, or guide in My resources to support the community.",
        badge: isEs ? "Hoy" : "Today",
        tabTarget: "contenidos",
      });
    }

    const myProf = profiles[0];
    if (myProf && !myProf.imagen_url) {
      items.push({
        id: "san-add-avatar",
        kind: "mood",
        title: isEs ? "Personaliza tu foto de perfil" : "Add your profile photo",
        subtitle: isEs
          ? "Tu foto y especialidad aparecerán junto a cada recurso que publiques."
          : "Your photo and specialty will appear next to every resource you publish.",
        badge: isEs ? "Perfil" : "Profile",
        tabTarget: "perfil",
      });
    }

    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programmed, published.length, profiles, isEs]);

  const unreadNotifCount = notifications.filter((n) => !readNotifs[n.id]).length;

  const markSingleNotifRead = (id: string) => {
    const uid = data?.user?.id;
    const next = { ...readNotifs, [id]: true };
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_sanador_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  const markAllNotifsRead = () => {
    const uid = data?.user?.id;
    const next: Record<string, boolean> = { ...readNotifs };
    notifications.forEach((n) => {
      next[n.id] = true;
    });
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_sanador_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  const myProfile = profiles[0] || null;
  const avatarUrl: string = myProfile?.imagen_url || "";
  const userName: string = data?.user?.nombre || "Sanador";
  const firstName: string = String(userName).split(" ")[0] || "Sanador";

  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    const key = `lhe_welcome_sanador_${uid}`;
    const availRaw = data?.healerProfiles?.[0]?.disponibilidad_horaria || {};
    const pendingInDb = availRaw[`_welcome_pending_${uid}`] === true;
    const seenInDb = availRaw[`_welcome_seen_${uid}`] === true;

    if (seenInDb) {
      localStorage.setItem(key, "1");
      return;
    }

    if (pendingInDb && !localStorage.getItem(key)) {
      localStorage.setItem(key, "1");
      setShowWelcome(true);
      fetch("/api/sanador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => { });
    }
  }, [data?.user?.id, data?.healerProfiles]);

  const dismissWelcome = () => {
    const uid = data?.user?.id;
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_welcome_sanador_${uid}`, "1");
      fetch("/api/sanador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => { });
    }
    setShowWelcome(false);
  };

  const openEditProfile = (fromOnboarding = false) => {
    const parsedAvail = parseHealerAvailability(myProfile?.disponibilidad_horaria);
    setUsarMismoHorario(parsedAvail.usarMismoHorario);
    setOnlineSchedule(parsedAvail.online);
    setPresencialSchedule(parsedAvail.presencial);
    setIsOnboardingSetup(Boolean(fromOnboarding));
    openSheet("profile", {
      id: myProfile?.id ? String(myProfile.id) : "",
      nombre: userName,
      especialidad: myProfile?.especialidad || `${userName} · Especialista Love Heals`,
      tarifa: String(myProfile?.tarifa_hora_usd ?? 0),
      bio: (!isEs && myProfile?.short_bio_en ? myProfile.short_bio_en : myProfile?.short_bio_es) || "",
      modalidades: myProfile?.modalidades || "ambas",
      imagenUrl: avatarUrl,
    });
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF5F0] px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-gradient-to-br from-[#F7A27F] to-[#ec3657] text-2xl text-white shadow-lg">✨</div>
          <p className="text-lg font-bold text-espresso">{t("Preparando tu portal…", "Preparing your portal…")}</p>
        </div>
      </div>
    );
  }

  const activePatient = patientId ? patientOf(patientId) : null;
  const visibleSessions = sessions
    .filter((s) => bookingFilter === "todas" || s.estado_cita === bookingFilter)
    .sort((a, b) => String(a.fecha_sesion).localeCompare(String(b.fecha_sesion)));

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("Buenos días", "Good morning") : hour < 19 ? t("Buenas tardes", "Good afternoon") : t("Buenas noches", "Good evening");

  const openLog = (fichaId?: number, sessionId?: number) =>
    openSheet("log", {
      ficha: String(fichaId ?? fichas[0]?.id ?? 1),
      sesion: sessionId ? String(sessionId) : "",
      modalidad: "online",
    });

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFEDE4] via-[#FFF9F5] to-[#EEF2FF] pb-44">
      <Toast message={toast} />
      {errorMsg && (
        <div className="fixed left-1/2 top-5 z-[70] flex max-w-[92vw] -translate-x-1/2 animate-fade-in items-center gap-2 rounded-2xl border border-[#c42342]/30 bg-white px-4 py-3 text-xs font-bold text-[#c42342] shadow-[0_12px_30px_rgba(38,35,34,0.16)]">
          <span className="flex-1">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} aria-label="Cerrar">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mx-auto w-full max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 transition-all">
        {/* ENCABEZADO CON NOTIFICACIONES Y VENTANA DE PERFIL */}
        <header className="flex items-center justify-between pt-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => goToTab("perfil")}
              className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${CORAL} text-lg font-bold text-white shadow-md ring-2 ring-white`}
              aria-label={t("Mi perfil", "My profile")}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={userName} className="h-full w-full object-cover" />
              ) : (
                firstName.charAt(0).toUpperCase()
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
                  className={`rounded-full px-2.5 py-1.5 transition ${locale === l ? "bg-[#4c0eb3] text-white" : "text-espresso/55"
                    }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Botón de Notificaciones */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${notifOpen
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
                  doseActionLabel={t("Listo", "Done")}
                  onMarkAll={markAllNotifsRead}
                  onOpen={(n) => {
                    markSingleNotifRead(n.id);
                    setNotifOpen(false);
                    goToTab(n.tabTarget);
                  }}
                  onDose={() => { }}
                  onWater={() => { }}
                  onGoKit={() => {
                    setNotifOpen(false);
                    goToTab("contenidos");
                  }}
                  onGoAgenda={() => {
                    setNotifOpen(false);
                    goToTab("alertas");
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
                className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full shadow-sm transition active:scale-95 ${profileMenuOpen || activeTab === "perfil"
                  ? `bg-gradient-to-br ${CORAL} text-white ring-2 ring-[#ec3657]`
                  : "bg-white text-espresso/75 hover:bg-[#FDECEF] hover:text-[#c42342]"
                  }`}
                aria-label={t("Menú de perfil", "Profile menu")}
                title={t("Mi cuenta y ajustes", "My account & settings")}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={userName} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>

              {profileMenuOpen && (
                <div className="animate-fade-in absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] sm:w-[320px] overflow-hidden rounded-[28px] border border-[#1E192B]/8 bg-white shadow-[0_22px_50px_rgba(30, 25, 43,0.18)]">
                  <div className="border-b border-[#1E192B]/8 bg-gradient-to-br from-[#FFF5F0] via-[#FAF8F5] to-[#EEF2FF] p-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          openEditProfile();
                        }}
                        className={`group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${CORAL} text-base font-extrabold text-white shadow-sm ring-2 ring-white`}
                        title={t("Cambiar foto de perfil", "Change profile photo")}
                      >
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={userName} className="h-full w-full object-cover" />
                        ) : (
                          firstName.charAt(0).toUpperCase()
                        )}
                        <span className="absolute bottom-0 right-0 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#4c0eb3] text-white ring-1 ring-white">
                          <Camera className="h-2.5 w-2.5" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#1E192B]">
                          {userName}
                        </p>
                        <p className="truncate text-[11px] text-[#1E192B]/60">
                          {data?.user?.correo}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#c42342] shadow-2xs">
                          ✨ {t("Sanador especialista", "Specialist healer")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Selector rápido de Idioma */}
                  <div className="border-b border-[#1E192B]/6 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#1E192B]/75">
                        <Globe className="h-3.5 w-3.5 text-[#0e32f0]" />
                        {t("Idioma de la app", "App language")}
                      </span>
                      <div className="inline-flex rounded-full bg-[#FAF8F5] p-0.5 ring-1 ring-[#1E192B]/8">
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
                            className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${locale === lang.id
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

                  {/* Opciones rápidas */}
                  <div className="p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openEditProfile();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <Camera className="h-4 w-4 text-[#c42342]" />
                      <span className="flex-1">
                        {t("Cambiar foto y ficha pública", "Change photo & public profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/30" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("contenidos");
                        openSheet("publish", { tipo: "video_bam", publico: "ambos", duracion: "15 min" });
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <Plus className="h-4 w-4 text-[#0e32f0]" />
                      <span className="flex-1">
                        {t("Subir nuevo recurso", "Upload new resource")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/30" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("perfil");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <UserCog className="h-4 w-4 text-[#F2711C]" />
                      <span className="flex-1">
                        {t("Ver mi perfil completo", "View full profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/30" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSheet("help", { tipo: "feedback" });
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <HelpCircle className="h-4 w-4 text-[#5648B8]" />
                      <span className="flex-1">
                        {t("Soporte y sugerencias", "Support & suggestions")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/30" />
                    </button>
                  </div>

                  <div className="border-t border-[#1E192B]/8 bg-[#FCFAF7] p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-extrabold text-[#c42342] transition hover:bg-[#FDECEF]"
                    >
                      <LogOut className="h-4 w-4" />
                      {t("Cerrar sesión", "Log out")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ===================== INICIO ===================== */}
        {activeTab === "inicio" && (
          <InicioSection
            t={t}
            isEs={isEs}
            todayCount={todayCount}
            programmed={programmed}
            openLog={openLog}
            fichas={fichas}
            published={published}
            goToTab={goToTab}
            patientOf={patientOf}
            setPatientId={setPatientId}
            openSheet={openSheet}
            fmtDate={fmtDate}
            sessions={sessions}
            profile={myProfile}
            openEditProfile={openEditProfile}
            onPreviewResource={(item) => {
              setPreviewItem(item);
              setSheet("preview");
            }}
          />
        )}

        {/* ===================== PACIENTES ===================== */}
        {activeTab === "pacientes" && (
          <PacientesSection
            t={t}
            isEs={isEs}
            fichas={fichas}
            setPatientId={setPatientId}
            openSheet={openSheet}
          />
        )}

        {/* ===================== CONTENIDOS ===================== */}
        {activeTab === "contenidos" && (
          <ContenidosSection
            t={t}
            isEs={isEs}
            openSheet={openSheet}
            published={published}
            runAction={runAction}
            onPreview={(item) => {
              setPreviewItem(item);
              setSheet("preview");
            }}
          />
        )}

        {/* ===================== RESERVAS ===================== */}
        {activeTab === "alertas" && (
          <AgendaSection
            t={t}
            isEs={isEs}
            sessions={sessions}
            bookingFilter={bookingFilter}
            setBookingFilter={setBookingFilter}
            visibleSessions={visibleSessions}
            patientOf={patientOf}
            fmtDate={fmtDate}
            openPatient={(pid) => {
              setPatientId(pid);
              openSheet("patient");
            }}
            openLog={openLog}
            runAction={runAction}
            onRefresh={fetchDashboard}
            profile={myProfile}
          />
        )}

        {/* ===================== PERFIL ===================== */}
        {activeTab === "perfil" && (
          <PerfilSection
            t={t}
            isEs={isEs}
            data={data}
            profiles={profiles}
            avatarUrl={avatarUrl}
            publishedCount={published.length}
            sessionsCount={programmed.length}
            openEditProfile={openEditProfile}
            openSheet={openSheet}
            setLocale={setLocale}
            handleLogout={handleLogout}
          />
        )}
      </div>

      {/* ===================== HOJAS ===================== */}

      {/* Ficha del paciente + Informe de 15 días */}
      <Sheet
        open={sheet === "patient" && !!activePatient}
        onClose={() => setSheet(null)}
        maxWidth="max-w-3xl"
        title={t("Informe Consolidado de Paciente · Últimos 15 Días", "Consolidated Patient Report · Past 15 Days")}
      >
        {activePatient && (() => {
          const pReport = buildPono15DayReport({
            ficha: activePatient,
            timeline: activePatient.bitacora_clinica || [],
            healerSessions: activePatient.sessions || [],
            resources: data?.allResources || [],
            isEs,
          });
          const pAreas = [
            { key: "meditacion", label: t("Meditación y sonido", "Meditation & sound"), count: pReport.resourcesSummary.meditacion },
            { key: "sanacion", label: t("Sanación y círculos", "Healing & circles"), count: pReport.resourcesSummary.sanacion },
            { key: "coaching", label: t("Clases de coaching", "Coaching classes"), count: pReport.resourcesSummary.coaching },
            { key: "movimiento", label: t("Movimiento BAM", "BAM movement"), count: pReport.resourcesSummary.movimiento },
            { key: "lectura", label: t("Lectura y libros", "Reading & books"), count: pReport.resourcesSummary.lectura },
            { key: "alimentacion", label: t("Alimentación", "Nutrition"), count: pReport.resourcesSummary.alimentacion },
          ];
          const totalPractice = pAreas.reduce((acc, a) => acc + a.count, 0);
          const patientAvatar =
            activePatient.avatarUrl || activePatient.bienestar_diario?._profile_avatar || "";

          return (
            <div className="space-y-4 text-[#1E192B]">
              {/* Identificación con foto de la paciente */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] p-4 ring-1 ring-[#1E192B]/5">
                <div className="flex items-center gap-3.5">
                  {patientAvatar ? (
                    <img
                      src={patientAvatar}
                      alt={activePatient.nombre_paciente}
                      className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white shadow-2xs"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-lg font-bold text-white">
                      {(activePatient.nombre_paciente || "P").charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-[#1E192B]">
                      {activePatient.nombre_paciente}
                    </h3>
                    <p className="text-xs text-[#1E192B]/65">
                      {(STAGES.find((s) => s.id === activePatient.etapa_actual) || STAGES[0])[isEs ? "es" : "en"]} ·{" "}
                      {activePatient.caregiverName
                        ? `${t("Cuidador:", "Caregiver:")} ${activePatient.caregiverName}`
                        : t("Sin cuidador vinculado", "No caregiver linked")}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1E192B]/65 shadow-2xs">
                  {pReport.windowStart} → {pReport.windowEnd}
                </span>
              </div>

              {activePatient.alergias && (
                <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs text-red-950">
                  <strong className="font-bold uppercase tracking-wide text-red-800">
                    {t("Alergias y precauciones:", "Allergies & cautions:")}
                  </strong>{" "}
                  {activePatient.alergias}
                </div>
              )}

              {/* Indicadores de los últimos 15 días */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-[18px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                    {t("Estado en 15 días", "15-day state")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#1E192B]">
                    {pReport.topMoods[0]
                      ? `${pReport.topMoods[0].label} (${pReport.topMoods[0].count}d)`
                      : t("Sin registro", "Not logged")}
                  </p>
                </div>
                <div className="rounded-[18px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                    {t("Agua / día", "Water / day")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#1E192B]">
                    {pReport.avgWater !== null
                      ? `${pReport.avgWater} / 8 ${t("vasos", "glasses")}`
                      : t("Sin registro", "Not logged")}
                  </p>
                </div>
                <div className="rounded-[18px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                    {t("Recursos practicados", "Resources practiced")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#1E192B]">
                    {totalPractice} {t("actividades", "activities")}
                  </p>
                </div>
                <div className="rounded-[18px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/50">
                    {t("Citas realizadas", "Completed visits")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#1E192B]">
                    {pReport.recentVisits.length} {t("registradas", "recorded")}
                  </p>
                </div>
              </div>

              {/* Contexto e historia de la paciente */}
              {(activePatient.historia_medica || activePatient.datos_nutricionales) && (
                <div className="rounded-[22px] bg-gradient-to-br from-[#EEF8F6] to-white p-4 ring-1 ring-[#0e32f0]/20 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#4c0eb3]">
                      {t("Historia y pautas de la paciente", "Patient background & guidelines")}
                    </span>
                    <button
                      type="button"
                      disabled={regenerating}
                      onClick={async () => {
                        setRegenerating(true);
                        await runAction(
                          "regenerate_pono_summary",
                          { ficha_paciente_id: activePatient.id, lang: isEs ? "es" : "en" },
                          t("Informe actualizado", "Report updated")
                        );
                        setRegenerating(false);
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4c0eb3] ring-1 ring-[#0e32f0]/20 hover:bg-[#EEF2FF] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3 w-3 ${regenerating ? "animate-spin" : ""}`} />
                      {t("Actualizar", "Refresh")}
                    </button>
                  </div>
                  {activePatient.historia_medica && (
                    <p className="text-xs leading-relaxed text-[#1E192B]/85">
                      {activePatient.historia_medica}
                    </p>
                  )}
                  {activePatient.datos_nutricionales && (
                    <p className="rounded-xl bg-white/85 px-3 py-2 text-xs text-[#1E192B]/75 ring-1 ring-[#0e32f0]/10">
                      <strong className="text-[#4c0eb3]">{t("Alimentación:", "Nutrition:")}</strong>{" "}
                      {activePatient.datos_nutricionales}
                    </p>
                  )}
                </div>
              )}

              {/* Participación destacada de la paciente en estos 15 días (siempre visible y resaltada) */}
              <div className="rounded-[22px] border border-[#ec3657]/30 bg-gradient-to-br from-[#FFF6F8] to-[#FFFCFA] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#c42342]">
                    {t("En qué ha participado la paciente (últimos 15 días)", "Patient participation (past 15 days)")}
                  </p>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#c42342] ring-1 ring-[#ec3657]/25">
                    {totalPractice} {t("en total", "total")}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {pAreas.map((area) => {
                    const active = area.count > 0;
                    return (
                      <div
                        key={area.key}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${active
                          ? "bg-white font-bold text-[#1E192B] shadow-2xs ring-1 ring-[#ec3657]/35"
                          : "bg-white/65 text-[#1E192B]/45 ring-1 ring-[#1E192B]/6"
                          }`}
                      >
                        <span className="truncate pr-1.5">{area.label}</span>
                        <span
                          className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${active ? "bg-[#FDECEF] text-[#c42342]" : "bg-[#FAF8F5] text-[#1E192B]/40"
                            }`}
                        >
                          {area.count}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {(pReport.resourcesUsed.length > 0 || pReport.circlesJoined.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#ec3657]/20 pt-3">
                    {pReport.resourcesUsed.map((r, i) => (
                      <span
                        key={`pr-${i}`}
                        className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-[#1E192B]/85 ring-1 ring-[#ec3657]/25"
                      >
                        <strong>{r.kind}:</strong> {r.title}
                      </span>
                    ))}
                    {pReport.circlesJoined.map((c, i) => (
                      <span
                        key={`pc-${i}`}
                        className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-[#c42342] ring-1 ring-[#ec3657]/25"
                      >
                        <strong>{t("Círculo:", "Circle:")}</strong> {c.title} ({c.date})
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Medicación y Documentos */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-[22px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/65">
                    {t("Medicación y suplementos activos", "Active medications & supplements")}
                  </p>
                  {activePatient.medicamentos_y_horarios.length === 0 &&
                    activePatient.suplementos.length === 0 ? (
                    <p className="mt-2 text-xs text-[#1E192B]/50">
                      {t("Sin registros actuales.", "None recorded.")}
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1 text-xs text-[#1E192B]/75">
                      {activePatient.medicamentos_y_horarios.map((m: any, i: number) => (
                        <li key={`m${i}`}>
                          <strong className="text-[#1E192B]">{m.nombre}</strong>
                          {m.dosis ? ` · ${m.dosis}` : ""}
                          {m.horario ? ` (${m.horario})` : ""}
                        </li>
                      ))}
                      {activePatient.suplementos.map((s: any, i: number) => (
                        <li key={`s${i}`} className="text-[#1E192B]/65">
                          {s.nombre} ({t("Suplemento", "Supplement")})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-[22px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/65">
                    {t("Estudios y documentos cargados", "Uploaded studies & documents")}
                  </p>
                  {activePatient.documentos_oncologo.length === 0 ? (
                    <p className="mt-2 text-xs text-[#1E192B]/50">
                      {t("Sin documentos adjuntos.", "No attached documents.")}
                    </p>
                  ) : (
                    <div className="mt-2 space-y-2">
                      {activePatient.documentos_oncologo.slice(0, 3).map((d: any, i: number) => {
                        const docUrl = d.archivoRuta
                          ? String(d.archivoRuta).startsWith("https://res.cloudinary.com/")
                            ? `/api/documentos/cloud?url=${encodeURIComponent(d.archivoRuta)}&name=${encodeURIComponent(d.archivoNombre || d.titulo || "documento.pdf")}`
                            : d.archivoRuta
                          : "";
                        return (
                          <div key={i} className="rounded-[14px] bg-[#FAF8F5] px-3 py-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <p className="truncate font-semibold text-[#1E192B]">{d.titulo}</p>
                              {docUrl && (
                                <a
                                  href={docUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#4c0eb3] ring-1 ring-[#0e32f0]/25 hover:bg-[#EEF2FF]"
                                >
                                  {t("Ver estudio", "Open file")}
                                </a>
                              )}
                            </div>
                            {(d.resumenExtraido || d.notas) && (
                              <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#1E192B]/70">
                                {d.resumenExtraido || d.notas}
                              </p>
                            )}
                            {Array.isArray(d.hallazgosClave) && d.hallazgosClave.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {d.hallazgosClave.slice(0, 4).map((kw: string, kIdx: number) => (
                                  <span
                                    key={kIdx}
                                    className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#1E192B]/65 ring-1 ring-[#1E192B]/8"
                                  >
                                    {kw}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Historial de informes de avance del sanador */}
              <div className="rounded-[22px] bg-white shadow-2xs ring-1 ring-[#1E192B]/6 p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E192B]/65">
                  {t("Historial de Informes de Avance (Sanadores)", "Healer Progress Reports History")}
                </p>
                <div className="mt-2.5 space-y-2">
                  {(activePatient.sessions || []).length === 0 && (
                    <p className="text-xs text-[#1E192B]/50">
                      {t("Sin evoluciones registradas aún.", "No progress reports recorded yet.")}
                    </p>
                  )}
                  {(activePatient.sessions || []).slice(0, 4).map((s: any) => (
                    <div key={s.id} className="rounded-lg border bg-[#FAF8F5] ring-1 ring-[#1E192B]/5 px-3.5 py-2.5 text-xs">
                      <div className="flex justify-between gap-2 font-semibold text-[#1E192B]">
                        <span className="truncate">
                          {String(s.enlace_o_lugar || "").replace(/^\[CIRCLE:\d+\]\s*/, "").split(" | ")[0]}
                        </span>
                        <span className="shrink-0 text-[#1E192B]/50">{String(s.fecha_sesion).slice(0, 10)}</span>
                      </div>
                      {s.estado_observado_paciente && (
                        <p className="mt-1 text-[#1E192B]/75">
                          <strong>{t("Estado observado", "Observed state")}:</strong> {s.estado_observado_paciente}
                        </p>
                      )}
                      {s.recomendaciones_dadas && (
                        <p className="mt-0.5 text-[#1E192B]/65">
                          <strong>{t("Plan / Recomendación", "Plan / Advice")}:</strong> {s.recomendaciones_dadas}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => openLog(activePatient.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B86] via-[#ec3657] to-[#4c0eb3] px-5 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(236, 54, 87,0.3)] transition hover:brightness-105"
              >
                <Mic className="h-4 w-4" />
                {t("Registrar Informe de Avance de la Paciente", "Record Patient Progress Report")}
              </button>
            </div>
          );
        })()}
      </Sheet>

      {/* Bitácora del Sanador */}
      <Sheet
        open={sheet === "log"}
        onClose={() => setSheet(null)}
        maxWidth="max-w-xl"
        title={t("Bitácora de acompañamiento", "Session progress log")}
      >
        {(() => {
          const selectedFicha =
            fichas.find((f) => String(f.id) === String(fv("ficha"))) || fichas[0];
          const selectedAvatar =
            selectedFicha?.avatarUrl ||
            selectedFicha?.bienestar_diario?._profile_avatar ||
            "";
          const selectedStage = selectedFicha
            ? (STAGES.find((s) => s.id === selectedFicha.etapa_actual) || STAGES[0])[
            isEs ? "es" : "en"
            ]
            : "";
          const quickMoodTags = isEs
            ? [
              "Más tranquila",
              "Buena energía",
              "Con fatiga",
              "Ansiedad pre-consulta",
              "Malestar físico",
              "Buen descanso",
            ]
            : [
              "Calmer",
              "Good energy",
              "Fatigued",
              "Pre-visit anxiety",
              "Physical discomfort",
              "Rested well",
            ];

          const appendTag = (tag: string) => {
            const cur = fv("estado").trim();
            if (cur.toLowerCase().includes(tag.toLowerCase())) return;
            setForm((p) => ({
              ...p,
              estado: cur ? `${cur}. ${tag}` : tag,
            }));
          };

          return (
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runAction(
                  "save_post_session_log",
                  {
                    ficha_paciente_id: Number(fv("ficha") || selectedFicha?.id),
                    session_id: fv("sesion") || null,
                    modalidad: fv("modalidad", "online"),
                    estado_observado_paciente: fv("estado"),
                    patrones_detectados: "",
                    recomendaciones_dadas: fv("recomendaciones"),
                    transcripcion_o_notas: fv("transcripcion"),
                    archivo_adjunto_url: fv("archivo"),
                  },
                  t(
                    "Bitácora guardada en el expediente de la paciente",
                    "Log saved to the patient's chart"
                  )
                );
                if (ok) setSheet(null);
              }}
            >
              {/* Tarjeta de paciente con foto */}
              {selectedFicha && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF8F5] p-3.5 ring-1 ring-[#1E192B]/5">
                  <div className="flex min-w-0 items-center gap-3">
                    {selectedAvatar ? (
                      <img
                        src={selectedAvatar}
                        alt={selectedFicha.nombre_paciente}
                        className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white"
                      />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-sm font-bold text-white">
                        {(selectedFicha.nombre_paciente || "P").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1E192B]">
                        {selectedFicha.nombre_paciente}
                      </p>
                      <p className="text-[11px] font-medium text-[#4c0eb3]">
                        {selectedStage}
                      </p>
                    </div>
                  </div>
                  {fichas.length > 1 && (
                    <select
                      aria-label={t("Cambiar paciente", "Switch patient")}
                      className="rounded-full border border-[#1E192B]/10 bg-white px-3 py-1.5 text-xs font-semibold text-[#1E192B]"
                      value={fv("ficha")}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, ficha: e.target.value, sesion: "" }))
                      }
                    >
                      {fichas.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.nombre_paciente}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {(() => {
                const patientSessions = sessions.filter(
                  (s) =>
                    String(s.ficha_paciente_id) === String(fv("ficha") || selectedFicha?.id) &&
                    s.estado_cita !== "completada" &&
                    s.estado_cita !== "cancelada"
                );
                if (patientSessions.length === 0) return null;
                return (
                  <Field label={t("Cita agendada a cerrar (opcional)", "Booked session to complete (optional)")}>
                    <select className={inputCls} value={fv("sesion")} onChange={fs("sesion")}>
                      <option value="">{t("— Registrar sin cita previa —", "— Log without prior booking —")}</option>
                      {patientSessions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {String(s.fecha_sesion).slice(0, 10)} ·{" "}
                          {String(s.enlace_o_lugar || "")
                            .replace(/^\[CIRCLE:\d+\]\s*/, "")
                            .split(" | ")[0]}
                        </option>
                      ))}
                    </select>
                  </Field>
                );
              })()}

              <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF8F5] p-1">
                {([["online", "Online"], ["presencial", t("Presencial", "In person")]] as const).map(
                  ([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, modalidad: id }))}
                      className={`rounded-full py-2 text-xs font-bold transition ${fv("modalidad", "online") === id
                        ? "bg-[#4c0eb3] text-white"
                        : "text-[#1E192B]/60 hover:text-[#1E192B]"
                        }`}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1E192B]/80">
                    {t("¿Cómo la viste hoy?", "How did she seem today?")}
                  </span>
                </div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {quickMoodTags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => appendTag(tag)}
                      className="rounded-full bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-semibold text-[#1E192B]/75 ring-1 ring-[#1E192B]/8 transition hover:bg-[#FDECEF] hover:text-[#c42342]"
                    >
                      + {tag}
                    </button>
                  ))}
                </div>
                <textarea
                  required
                  rows={2}
                  className={`${inputCls} resize-y`}
                  value={fv("estado")}
                  onChange={fs("estado")}
                  placeholder={t(
                    "Describe brevemente cómo llegó y qué cambio notaste…",
                    "Briefly describe how she arrived and any changes you noticed…"
                  )}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1E192B]/80">
                    {t("Argumento y desarrollo de la sesión", "Session summary & notes")}
                  </span>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition ${recording
                      ? "bg-[#c42342] text-white"
                      : "bg-[#EEF2FF] text-[#4c0eb3] hover:bg-[#0e32f0] hover:text-white"
                      }`}
                  >
                    {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {recording ? t("Detener", "Stop") : t("Dictar", "Dictate")}
                  </button>
                </div>
                <textarea
                  rows={4}
                  className={`${inputCls} resize-y`}
                  value={fv("transcripcion")}
                  onChange={fs("transcripcion")}
                  placeholder={t(
                    "Lo que trabajaron, qué patrones identificaste y cómo respondió la paciente…",
                    "What you worked on, patterns observed, and how the patient responded…"
                  )}
                />
              </div>

              <Field label={t("Recomendaciones para sus próximos 15 días", "Recommendations for her next 15 days")}>
                <textarea
                  required
                  rows={3}
                  className={`${inputCls} resize-y`}
                  value={fv("recomendaciones")}
                  onChange={fs("recomendaciones")}
                  placeholder={t(
                    "Ej. Respiración 4-7-8 nocturna, mantener 6 vasos de agua/día y caminata suave…",
                    "E.g. Nightly 4-7-8 breathwork, 6 glasses of water/day and gentle walks…"
                  )}
                />
              </Field>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#1E192B]/20 bg-[#FAF8F5] px-4 py-3 text-xs font-semibold text-[#1E192B]/70 transition hover:bg-[#FDECEF]/40">
                <Upload className="h-4 w-4 text-[#1E192B]/50" />
                <span className="truncate">
                  {fv("archivo") ||
                    t("Adjuntar guía o audio de apoyo (opcional)", "Attach supporting guide or audio (optional)")}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.mp3,.wav,.m4a"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setForm((p) => ({ ...p, archivo: file.name }));
                  }}
                />
              </label>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#c42342] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#4c0eb3]"
              >
                <Check className="h-4 w-4" />
                {t("Guardar bitácora", "Save session log")}
              </button>
            </form>
          );
        })()}
      </Sheet>

      {/* Estudio de publicación / edición de recurso con vista previa en vivo */}
      <Sheet
        open={sheet === "publish"}
        onClose={() => setSheet(null)}
        maxWidth="max-w-5xl"
        title={fv("editId") ? t("Editar recurso", "Edit resource") : t("Estudio de creación de recurso", "Resource creator studio")}
      >
        <EstudioPublicacionSanador
          key={fv("editId") || "new"}
          isEs={isEs}
          t={t}
          healerName={data?.user?.nombre || "Sanador"}
          healerSpecialty={profiles[0]?.especialidad || ""}
          initialValues={form}
          onCancel={() => setSheet(null)}
          onSave={async (isEdit, payload) =>
            runAction(
              isEdit ? "update_content" : "create_content",
              payload,
              isEdit
                ? t("Recurso actualizado", "Resource updated")
                : t("¡Publicado en la biblioteca!", "Published to the library!")
            )
          }
        />
      </Sheet>

      {/* Vista previa del reproductor propio */}
      <Sheet
        open={sheet === "preview" && !!previewItem}
        onClose={() => {
          setSheet(null);
          setPreviewItem(null);
        }}
        maxWidth="max-w-4xl"
        title={t("Vista previa en plataforma", "In-app preview")}
      >
        {previewItem && <ReproductorPropio item={previewItem} isEs={isEs} />}
      </Sheet>

      {/* Ficha pública, Foto de Perfil y Horarios (también paso inicial al primer ingreso) */}
      <Sheet
        open={sheet === "profile"}
        onClose={() => {
          setSheet(null);
          setIsOnboardingSetup(false);
        }}
        maxWidth="max-w-xl"
        title={
          isOnboardingSetup
            ? t(
                "Configuración inicial · Tu perfil y horarios",
                "Initial setup · Your profile & schedules"
              )
            : t(
                "Mi perfil, especialidad y horarios",
                "My profile, specialty & schedule"
              )
        }
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const chosenMod = (fv("modalidades", "ambas") || "ambas") as
              | "ambas"
              | "online"
              | "presencial";
            const cleanOnline: ModalitySchedule = {
              dias:
                onlineSchedule.dias.length > 0
                  ? sortDayIds(onlineSchedule.dias)
                  : DEFAULT_ONLINE_SCHEDULE.dias,
              franjas:
                onlineSchedule.franjas.length > 0
                  ? sortHourSlots(onlineSchedule.franjas)
                  : DEFAULT_ONLINE_SCHEDULE.franjas,
              enlace_o_direccion: (onlineSchedule.enlace_o_direccion || "").trim(),
            };
            const cleanPresencial: ModalitySchedule = usarMismoHorario
              ? {
                  dias: [...cleanOnline.dias],
                  franjas: [...cleanOnline.franjas],
                  enlace_o_direccion: (
                    presencialSchedule.enlace_o_direccion || ""
                  ).trim(),
                }
              : {
                  dias:
                    presencialSchedule.dias.length > 0
                      ? sortDayIds(presencialSchedule.dias)
                      : DEFAULT_PRESENCIAL_SCHEDULE.dias,
                  franjas:
                    presencialSchedule.franjas.length > 0
                      ? sortHourSlots(presencialSchedule.franjas)
                      : DEFAULT_PRESENCIAL_SCHEDULE.franjas,
                  enlace_o_direccion: (
                    presencialSchedule.enlace_o_direccion || ""
                  ).trim(),
                };

            const summaryDias =
              chosenMod === "online"
                ? cleanOnline.dias
                : chosenMod === "presencial"
                  ? cleanPresencial.dias
                  : sortDayIds([...cleanOnline.dias, ...cleanPresencial.dias]);
            const summaryFranjas =
              chosenMod === "online"
                ? cleanOnline.franjas
                : chosenMod === "presencial"
                  ? cleanPresencial.franjas
                  : sortHourSlots([
                      ...cleanOnline.franjas,
                      ...cleanPresencial.franjas,
                    ]);

            const ok = await runAction(
              "update_healer_profile",
              {
                id: Number(fv("id") || 0),
                nombre: fv("nombre", userName),
                especialidad: fv("especialidad"),
                bio: fv("bio"),
                tarifa_hora_usd: 0,
                modalidades: chosenMod,
                imagen_url: fv("imagenUrl", avatarUrl),
                disponibilidad_horaria: {
                  usarMismoHorario:
                    chosenMod === "ambas" ? usarMismoHorario : false,
                  online: cleanOnline,
                  presencial: cleanPresencial,
                  dias: summaryDias,
                  franjas: summaryFranjas,
                },
              },
              isOnboardingSetup
                ? t(
                    "¡Bienvenido/a! Tu perfil y horarios quedaron listos ✨",
                    "Welcome! Your profile & schedules are ready ✨"
                  )
                : t(
                    "Perfil y horarios actualizados",
                    "Profile & schedules updated"
                  )
            );
            if (ok) {
              setSheet(null);
              setIsOnboardingSetup(false);
            }
          }}
        >
          {isOnboardingSetup && (
            <div className="rounded-2xl bg-gradient-to-r from-[#FFF1E6] via-[#FFF8FA] to-[#EEF2FF] p-3.5 ring-1 ring-[#0e32f0]/20">
              <p className="text-xs font-extrabold text-[#4c0eb3]">
                ✨{" "}
                {t(
                  "Primer ingreso · Deja listo tu espacio en 1 minuto",
                  "First sign-in · Set up your space in 1 minute"
                )}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#1E192B]/70">
                {t(
                  "Confirma tu nombre, especialidad y configura por separado tus horarios Online y Presenciales. Todo aparecerá de inmediato a las pacientes.",
                  "Confirm your name, specialty, and set separate Online and In-person schedules. Patients will see them right away."
                )}
              </p>
            </div>
          )}
          {/* Selector y subida de Foto de Perfil */}
          <div className="space-y-3 rounded-3xl bg-[#FAF8F5] p-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${CORAL} text-xl font-bold text-white shadow-sm ring-2 ring-white`}
              >
                {fv("imagenUrl", avatarUrl) ? (
                  <img
                    src={fv("imagenUrl", avatarUrl)}
                    alt={userName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  firstName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-espresso">
                  {t("Tu foto de perfil", "Your profile photo")}
                </p>
                <p className="text-[11px] text-espresso/60">
                  {t(
                    "Sube tu retrato o elige un ícono botánico. Aparecerá junto a tus recursos.",
                    "Upload your portrait or pick a botanical avatar. Shown next to your resources."
                  )}
                </p>
              </div>
            </div>

            <SubirArchivoCloudinary
              isEs={isEs}
              accept="image/*"
              folder="love-heals-effect/perfiles-sanadores"
              label={t("Subir mi foto desde mi dispositivo", "Upload photo from device")}
              currentUrl={fv("imagenUrl", avatarUrl)}
              onUploaded={({ url }) => setForm((p) => ({ ...p, imagenUrl: url }))}
            />

            <div className="flex flex-wrap gap-2">
              {[
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FDECEF"/><text x="60" y="74" font-size="52" text-anchor="middle">🌺</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#F3EEFC"/><text x="60" y="74" font-size="52" text-anchor="middle">🌿</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E4E0FA"/><text x="60" y="74" font-size="52" text-anchor="middle">🧘‍♀️</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FFF5B8"/><text x="60" y="74" font-size="52" text-anchor="middle">✨</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#D9E8FB"/><text x="60" y="74" font-size="52" text-anchor="middle">🌊</text></svg>')}`,
              ].map((svgUri, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, imagenUrl: svgUri }))}
                  className={`h-11 w-11 overflow-hidden rounded-full ring-2 transition ${fv("imagenUrl", avatarUrl) === svgUri
                    ? "ring-[#c42342] scale-105"
                    : "ring-white hover:scale-105"
                    }`}
                >
                  <img src={svgUri} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          <Field label={t("Tu nombre completo", "Your full name")}>
            <input
              required
              className={inputCls}
              value={fv("nombre", userName)}
              onChange={fs("nombre")}
            />
          </Field>

          <Field label={t("Tu especialidad (se muestra junto a tus recursos)", "Your specialty (shown next to your resources)")}>
            <input
              className={inputCls}
              value={fv("especialidad")}
              onChange={fs("especialidad")}
              placeholder={t("Ej: Sound Healing & Meditación", "E.g. Sound Healing & Breathwork")}
            />
          </Field>

          <Field label={t("Modalidad de atención", "Session modality")}>
            <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#FAF8F5] p-1">
              {(
                [
                  ["ambas", t("Online y Presencial", "Both")],
                  ["online", "Online"],
                  ["presencial", t("Presencial", "In person")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, modalidades: id }))}
                  className={`rounded-full py-2 text-xs font-bold transition ${fv("modalidades", "ambas") === id
                    ? "bg-[#4c0eb3] text-white"
                    : "text-[#1E192B]/60 hover:text-[#1E192B]"
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>

          {/* Configuración inteligente de horarios Online y Presencial */}
          <ConfiguradorHorariosSanador
            t={t}
            isEs={isEs}
            modalidades={
              (fv("modalidades", "ambas") || "ambas") as
                | "ambas"
                | "online"
                | "presencial"
            }
            usarMismoHorario={usarMismoHorario}
            onChangeUsarMismoHorario={setUsarMismoHorario}
            onlineSchedule={onlineSchedule}
            onChangeOnline={setOnlineSchedule}
            presencialSchedule={presencialSchedule}
            onChangePresencial={setPresencialSchedule}
          />

          <Field label={t("Biografía corta (traducción automática EN ↔ ES)", "Short bio (auto-translated EN ↔ ES)")}>
            <textarea
              rows={3}
              className={inputCls}
              value={fv("bio")}
              onChange={fs("bio")}
              placeholder={t(
                "Cuenta brevemente tu enfoque y cómo acompañas a los pacientes y cuidadores…",
                "Briefly share your background and how you support patients and caregivers…"
              )}
            />
          </Field>

          <PrimaryButton type="submit" color={CORAL}>
            {isOnboardingSetup
              ? t(
                  "Guardar mi perfil y activar horarios →",
                  "Save my profile & activate schedules →"
                )
              : t("Guardar cambios", "Save changes")}
          </PrimaryButton>
        </form>
      </Sheet>

      <SoporteSugerenciasSheet
        open={sheet === "help"}
        onClose={() => setSheet(null)}
        t={t}
        isEs={isEs}
        tickets={data?.tickets || []}
        accentColor={CORAL}
        onSubmitTicket={(payload) =>
          runAction(
            "create_ticket",
            payload,
            t("¡Gracias! Tu mensaje llegó al equipo.", "Thank you! Your message reached the team.")
          )
        }
      />

      {/* Bienvenida al Sanador tras iniciar sesión / cambiar clave -> abre configuración */}
      <WelcomeGuideModal
        open={showWelcome && !sheet}
        onClose={dismissWelcome}
        role="sanador"
        userName={userName}
        isEs={isEs}
        onPrimaryAction={() => openEditProfile(true)}
      />

      {/* Ventana emergente obligatoria en Inicio para el sanador 30 min después de la hora acordada */}
      {(() => {
        if (activeTab !== "inicio" || sheet) return null;
        const nowMs = Date.now();
        const graceMs = 30 * 60 * 1000;
        const pastSession = sessions.find((s) => {
          if (s.estado_cita !== "programada" && s.estado_cita !== "reprogramada") return false;
          const rawLoc = String(s.enlace_o_lugar || "");
          const isAccepted = /\[CONFIRMADA\]/i.test(rawLoc) || /\[CIRCLE:\d+\]/i.test(rawLoc);
          if (!isAccepted) return false;
          const ms = new Date(s.fecha_sesion).getTime();
          return !Number.isNaN(ms) && ms + graceMs <= nowMs;
        });
        if (!pastSession) return null;

        const p = patientOf(pastSession.ficha_paciente_id);
        const pAvatar = p?.avatarUrl || p?.bienestar_diario?._profile_avatar || "";
        const cleanTitle = String(pastSession.enlace_o_lugar || "")
          .replace(/^\[CIRCLE:\d+\]\s*/i, "")
          .replace(/^\[CONFIRMADA\]\s*/i, "")
          .split(" | ")[0];
        const timeStr = new Date(pastSession.fecha_sesion).toLocaleTimeString(
          isEs ? "es-ES" : "en-US",
          { hour: "numeric", minute: "2-digit", hour12: true }
        );

        return (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1E192B]/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-[30px] bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                {pAvatar ? (
                  <img
                    src={pAvatar}
                    alt={p?.nombre_paciente || "Paciente"}
                    className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
                  />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-base font-bold text-white">
                    {(p?.nombre_paciente || "P").charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <span className="inline-block rounded-full bg-[#FDECEF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#c42342]">
                    {t("Cierre de sesión", "Session follow-up")}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-[#1E192B]">
                    {t("¿Pudieron realizar esta sesión?", "Did this session take place?")}
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FAF8F5] p-4 space-y-1">
                <p className="text-sm font-bold text-[#1E192B]">{cleanTitle}</p>
                <p className="text-xs font-semibold text-[#4c0eb3]">
                  {p?.nombre_paciente || t("Paciente", "Patient")}
                </p>
                <p className="text-xs text-[#1E192B]/60">
                  {fmtDate(pastSession.fecha_sesion)} · {timeStr}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#1E192B]/65">
                {t(
                  "Si ya se reunieron, confirma para registrar de una vez la bitácora en su expediente.",
                  "If you already met, confirm to immediately record the progress log in her chart."
                )}
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void runAction(
                      "update_session_status",
                      { session_id: pastSession.id, estado_cita: "cancelada" },
                      t("Sesión marcada como no realizada", "Session marked as not held")
                    )
                  }
                  className="rounded-full border border-[#1E192B]/15 bg-white py-3 text-xs font-bold text-[#1E192B]/75 transition hover:bg-[#FAF8F5]"
                >
                  {t("No se realizó", "Did not take place")}
                </button>
                <button
                  type="button"
                  onClick={() => openLog(pastSession.ficha_paciente_id, pastSession.id)}
                  className="rounded-full bg-[#c42342] py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#4c0eb3]"
                >
                  {t("Sí, ir a bitácora", "Yes, write log")}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <MessengerChatHub
        rol="sanador"
        isEs={isEs}
        onBookingAccepted={() => void fetchDashboard()}
      />
    </div>
  );
}

export function SanadorDashboard() {
  return (
    <Suspense fallback={null}>
      <SanadorDashboardInner />
    </Suspense>
  );
}
