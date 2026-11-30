"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CentroNotificaciones, type NotificacionItem } from "@/components/compartido/CentroNotificaciones";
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

import { CORAL } from "./types";
import { InicioSection } from "./InicioSection";
import { PacientesSection } from "./PacientesSection";
import { ContenidosSection } from "./ContenidosSection";
import { AgendaSection } from "./AgendaSection";
import { PerfilSection } from "./PerfilSection";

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
  const [data, setData] = useState<any>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<any>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [patientId, setPatientId] = useState<number | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [recording, setRecording] = useState(false);
  const [bookingFilter, setBookingFilter] = useState<"programada" | "completada" | "todas">("programada");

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

  const fetchDashboard = async () => {
    try {
      const res = await fetch("/api/sanador/dashboard");
      const json = await res.json();
      if (json.ok) setData(json);
    } catch (err) {
      console.error("Error cargando portal sanador:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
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

  const openEditProfile = () => {
    openSheet("profile", {
      id: myProfile?.id ? String(myProfile.id) : "",
      nombre: userName,
      especialidad: myProfile?.especialidad || `${userName} · Especialista Love Heals`,
      tarifa: String(myProfile?.tarifa_hora_usd ?? 85),
      bio: (!isEs && myProfile?.short_bio_en ? myProfile.short_bio_en : myProfile?.short_bio_es) || "",
      modalidades: myProfile?.modalidades || "ambas",
      imagenUrl: avatarUrl,
    });
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF5F0] px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-16 w-16 animate-pulse items-center justify-center rounded-full bg-gradient-to-br from-[#F7A27F] to-[#D85678] text-2xl text-white shadow-lg">✨</div>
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
    <div className="min-h-screen bg-gradient-to-b from-[#FFEDE4] via-[#FFF9F5] to-[#EAF6F4] pb-44">
      <Toast message={toast} />
      {errorMsg && (
        <div className="fixed left-1/2 top-5 z-[70] flex max-w-[92vw] -translate-x-1/2 animate-fade-in items-center gap-2 rounded-2xl border border-[#C94A6A]/30 bg-white px-4 py-3 text-xs font-bold text-[#9E2A47] shadow-[0_12px_30px_rgba(38,35,34,0.16)]">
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
                  className={`rounded-full px-2.5 py-1.5 transition ${
                    locale === l ? "bg-espresso text-white" : "text-espresso/55"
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
                className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${
                  notifOpen
                    ? "bg-[#261C14] text-white"
                    : "bg-white text-espresso/75 hover:bg-[#FCECEE] hover:text-[#C94A6A]"
                }`}
                aria-label={t("Notificaciones", "Notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#D85678] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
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
                  onDose={() => {}}
                  onWater={() => {}}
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
                className={`flex h-10 w-10 items-center justify-center overflow-hidden rounded-full shadow-sm transition active:scale-95 ${
                  profileMenuOpen || activeTab === "perfil"
                    ? `bg-gradient-to-br ${CORAL} text-white ring-2 ring-[#E8809A]`
                    : "bg-white text-espresso/75 hover:bg-[#FCECEE] hover:text-[#C94A6A]"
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
                <div className="animate-fade-in absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] sm:w-[320px] overflow-hidden rounded-[28px] border border-[#261C14]/8 bg-white shadow-[0_22px_50px_rgba(38,28,20,0.18)]">
                  <div className="border-b border-[#261C14]/8 bg-gradient-to-br from-[#FFF5F0] via-[#FAF7F2] to-[#EAF6F4] p-4">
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
                        <span className="absolute bottom-0 right-0 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#261C14] text-white ring-1 ring-white">
                          <Camera className="h-2.5 w-2.5" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#261C14]">
                          {userName}
                        </p>
                        <p className="truncate text-[11px] text-[#261C14]/60">
                          {data?.user?.correo}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#C94A6A] shadow-2xs">
                          ✨ {t("Sanador especialista", "Specialist healer")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Selector rápido de Idioma */}
                  <div className="border-b border-[#261C14]/6 px-4 py-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#261C14]/75">
                        <Globe className="h-3.5 w-3.5 text-[#239BA2]" />
                        {t("Idioma de la app", "App language")}
                      </span>
                      <div className="inline-flex rounded-full bg-[#FAF7F2] p-0.5 ring-1 ring-[#261C14]/8">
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
                                ? "bg-[#261C14] text-white shadow-2xs"
                                : "text-[#261C14]/60 hover:text-[#261C14]"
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
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#261C14] transition hover:bg-[#FAF7F2]"
                    >
                      <Camera className="h-4 w-4 text-[#C94A6A]" />
                      <span className="flex-1">
                        {t("Cambiar foto y ficha pública", "Change photo & public profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#261C14]/30" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("contenidos");
                        openSheet("publish", { tipo: "video_bam", publico: "ambos", duracion: "15 min" });
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#261C14] transition hover:bg-[#FAF7F2]"
                    >
                      <Plus className="h-4 w-4 text-[#239BA2]" />
                      <span className="flex-1">
                        {t("Subir nuevo recurso", "Upload new resource")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#261C14]/30" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        goToTab("perfil");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#261C14] transition hover:bg-[#FAF7F2]"
                    >
                      <UserCog className="h-4 w-4 text-[#F2711C]" />
                      <span className="flex-1">
                        {t("Ver mi perfil completo", "View full profile")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#261C14]/30" />
                    </button>
                  </div>

                  <div className="border-t border-[#261C14]/8 bg-[#FCFAF7] p-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-xs font-extrabold text-[#C94A6A] transition hover:bg-[#FCECEE]"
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
            gross={gross}
            fee={fee}
            bookingFilter={bookingFilter}
            setBookingFilter={setBookingFilter}
            visibleSessions={visibleSessions}
            patientOf={patientOf}
            fmtDate={fmtDate}
            openLog={openLog}
            runAction={runAction}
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

      {/* Ficha del paciente + PONO IA */}
      <Sheet open={sheet === "patient" && !!activePatient} onClose={() => setSheet(null)}>
        {activePatient && (
          <div className="-mt-2 space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-xl font-semibold tracking-[-0.025em] text-white">
                {(activePatient.nombre_paciente || "P").charAt(0)}
              </span>
              <div>
                <h3 className="text-xl font-semibold tracking-[-0.025em] text-espresso">{activePatient.nombre_paciente}</h3>
                <p className="text-xs text-espresso/60">
                  {(STAGES.find((s) => s.id === activePatient.etapa_actual) || STAGES[0])[isEs ? "es" : "en"]} ·{" "}
                  {activePatient.caregiverName || t("sin cuidador", "no caregiver")}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-[#239BA2]/25 bg-gradient-to-br from-[#E7F2F1] to-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#239BA2]">
                  <Sparkles className="h-3.5 w-3.5" />
                  PONO IA · {t("resumen pre-sesión", "pre-session summary")}
                </span>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={async () => {
                    setRegenerating(true);
                    await runAction("regenerate_pono_summary", { ficha_paciente_id: activePatient.id }, t("Resumen actualizado", "Summary updated"));
                    setRegenerating(false);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#239BA2] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${regenerating ? "animate-spin" : ""}`} />
                  {t("Regenerar", "Regenerate")}
                </button>
              </div>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-relaxed text-espresso">{activePatient.resumen_ia_pono}</pre>
            </div>

            {(activePatient.medicamentos_y_horarios.length > 0 || activePatient.suplementos.length > 0) && (
              <div>
                <p className="mb-2 text-xs font-bold text-espresso/60">{t("Medicinas y suplementos", "Medications & supplements")}</p>
                <div className="flex flex-wrap gap-2">
                  {activePatient.medicamentos_y_horarios.map((m: any, i: number) => (
                    <span key={`m${i}`} className="rounded-full bg-[#FAD4DC] px-3 py-1.5 text-xs font-bold text-espresso">💊 {m.nombre} · {m.horario}</span>
                  ))}
                  {activePatient.suplementos.map((s: any, i: number) => (
                    <span key={`s${i}`} className="rounded-full bg-[#D7F3EA] px-3 py-1.5 text-xs font-bold text-espresso">🌿 {s.nombre}</span>
                  ))}
                </div>
              </div>
            )}

            {activePatient.documentos_oncologo.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold text-espresso/60">{t("Documentos del oncólogo", "Oncologist documents")}</p>
                <div className="space-y-2">
                  {activePatient.documentos_oncologo.map((d: any, i: number) => (
                    <div key={i} className="rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs">
                      <p className="font-bold text-espresso">📄 {d.titulo}</p>
                      {d.notas && <p className="text-espresso/65">{d.notas}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-bold text-espresso/60">{t("Historial de sesiones", "Session history")}</p>
              <div className="space-y-2">
                {(activePatient.sessions || []).length === 0 && <p className="text-xs text-espresso/55">{t("Primera sesión con ella.", "First session with her.")}</p>}
                {(activePatient.sessions || []).map((s: any) => (
                  <div key={s.id} className="rounded-2xl bg-[#FAF7F2] px-4 py-2.5 text-xs">
                    <div className="flex justify-between font-bold text-espresso">
                      <span className="truncate">{s.enlace_o_lugar}</span>
                      <span className="text-[#239BA2]">{String(s.fecha_sesion).slice(0, 10)}</span>
                    </div>
                    {s.estado_observado_paciente && <p className="mt-1 text-espresso/70"><strong>{t("Estado", "State")}:</strong> {s.estado_observado_paciente}</p>}
                    {s.recomendaciones_dadas && <p className="text-espresso/70"><strong>{t("Recomendó", "Advised")}:</strong> {s.recomendaciones_dadas}</p>}
                  </div>
                ))}
              </div>
            </div>

            <PrimaryButton color={CORAL} onClick={() => openLog(activePatient.id)}>
              <Mic className="h-4 w-4" />
              {t("Registrar bitácora de esta paciente", "Log a session for this patient")}
            </PrimaryButton>
          </div>
        )}
      </Sheet>

      {/* Bitácora post-sesión */}
      <Sheet open={sheet === "log"} onClose={() => setSheet(null)} title={t("Bitácora post-sesión", "Post-session log")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction(
              "save_post_session_log",
              {
                ficha_paciente_id: Number(fv("ficha")),
                session_id: fv("sesion") || null,
                modalidad: fv("modalidad", "online"),
                estado_observado_paciente: fv("estado"),
                patrones_detectados: fv("patrones"),
                recomendaciones_dadas: fv("recomendaciones"),
                transcripcion_o_notas: fv("transcripcion"),
                archivo_adjunto_url: fv("archivo"),
              },
              t("Bitácora guardada y PONO IA actualizada", "Log saved and PONO AI updated")
            );
            if (ok) setSheet(null);
          }}
        >
          <Field label={t("Paciente", "Patient")}>
            <select className={inputCls} value={fv("ficha")} onChange={(e) => setForm((p) => ({ ...p, ficha: e.target.value, sesion: "" }))}>
              {fichas.map((f) => (
                <option key={f.id} value={f.id}>{f.nombre_paciente}</option>
              ))}
            </select>
          </Field>
          <Field label={t("Cita programada (opcional)", "Booked session (optional)")}>
            <select className={inputCls} value={fv("sesion")} onChange={fs("sesion")}>
              <option value="">{t("— Sesión directa nueva —", "— New direct session —")}</option>
              {sessions
                .filter((s) => String(s.ficha_paciente_id) === fv("ficha"))
                .map((s) => (
                  <option key={s.id} value={s.id}>{String(s.fecha_sesion).slice(0, 10)} · {s.enlace_o_lugar}</option>
                ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#FAF7F2] p-1.5">
            {([["online", "Online"], ["presencial", t("En persona", "In person")]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setForm((p) => ({ ...p, modalidad: id }))} className={`rounded-full py-2 text-xs font-bold ${fv("modalidad", "online") === id ? "bg-espresso text-white" : "text-espresso/60"}`}>
                {label}
              </button>
            ))}
          </div>
          <Field label={t("¿Cómo la viste hoy?", "How did she seem today?")}>
            <input required className={inputCls} value={fv("estado")} onChange={fs("estado")} placeholder={t("Más tranquila, leve fatiga…", "Calmer, mild fatigue…")} />
          </Field>
          <Field label={t("Patrones o bloqueos", "Patterns or blocks")}>
            <input className={inputCls} value={fv("patrones")} onChange={fs("patrones")} />
          </Field>
          <Field label={t("Recomendaciones que dejaste", "Recommendations given")}>
            <input required className={inputCls} value={fv("recomendaciones")} onChange={fs("recomendaciones")} />
          </Field>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-espresso/80">{t("Transcripción o notas (alimenta a PONO IA)", "Transcript or notes (feeds PONO AI)")}</span>
            </div>
            <button
              type="button"
              onClick={toggleVoice}
              className={`mb-2 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold transition ${recording ? "animate-pulse bg-[#C94A6A] text-white" : "border border-[#D85678]/40 bg-[#FCECEE] text-[#C94A6A]"}`}
            >
              {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {recording ? t("Escuchando… toca para detener", "Listening… tap to stop") : t("Dictar con la voz", "Dictate with voice")}
            </button>
            <textarea rows={3} className={inputCls} value={fv("transcripcion")} onChange={fs("transcripcion")} placeholder={t("Dicta o pega aquí la transcripción…", "Dictate or paste the transcript here…")} />
          </div>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#D85678]/40 bg-[#FCECEE]/50 px-4 py-4 text-sm font-bold text-[#C94A6A]">
            <Upload className="h-5 w-5" />
            <span className="truncate">{fv("archivo") || t("Subir Word, PDF o audio", "Upload Word, PDF or audio")}</span>
            <input type="file" accept=".pdf,.doc,.docx,.mp3,.wav,.m4a" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) setForm((p) => ({ ...p, archivo: file.name })); }} />
          </label>
          <PrimaryButton type="submit" color={CORAL}>
            <Check className="h-4 w-4" />
            {t("Guardar y actualizar PONO IA", "Save & update PONO AI")}
          </PrimaryButton>
        </form>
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
        maxWidth="max-w-4xl lg:overflow-visible"
        title={t("Vista previa en plataforma", "In-app preview")}
      >
        {previewItem && <ReproductorPropio item={previewItem} isEs={isEs} />}
      </Sheet>

      {/* Ficha pública y Foto de Perfil */}
      <Sheet open={sheet === "profile"} onClose={() => setSheet(null)} title={t("Foto y ficha pública", "Photo & public profile")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction(
              "update_healer_profile",
              {
                id: Number(fv("id") || 0),
                nombre: fv("nombre", userName),
                especialidad: fv("especialidad"),
                bio: fv("bio"),
                tarifa_hora_usd: fv("tarifa", "85"),
                modalidades: fv("modalidades", "ambas"),
                imagen_url: fv("imagenUrl", avatarUrl),
              },
              t("Perfil actualizado", "Profile updated")
            );
            if (ok) setSheet(null);
          }}
        >
          {/* Selector y subida de Foto de Perfil */}
          <div className="space-y-3 rounded-3xl bg-[#FAF7F2] p-4">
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
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FCECEE"/><text x="60" y="74" font-size="52" text-anchor="middle">🌺</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#D7F3EA"/><text x="60" y="74" font-size="52" text-anchor="middle">🌿</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#E4E0FA"/><text x="60" y="74" font-size="52" text-anchor="middle">🧘‍♀️</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#FFF1B8"/><text x="60" y="74" font-size="52" text-anchor="middle">✨</text></svg>')}`,
                `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#D9E8FB"/><text x="60" y="74" font-size="52" text-anchor="middle">🌊</text></svg>')}`,
              ].map((svgUri, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, imagenUrl: svgUri }))}
                  className={`h-11 w-11 overflow-hidden rounded-full ring-2 transition ${
                    fv("imagenUrl", avatarUrl) === svgUri
                      ? "ring-[#C94A6A] scale-105"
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

          <Field label={t("Tarifa por hora (USD)", "Hourly rate (USD)")}>
            <input type="number" className={inputCls} value={fv("tarifa", "85")} onChange={fs("tarifa")} />
          </Field>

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
            {t("Guardar cambios", "Save changes")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "help"} onClose={() => setSheet(null)} title={t("Ayuda y comentarios", "Help & feedback")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction("create_ticket", { tipo: fv("tipo", "feedback"), asunto: fv("asunto"), descripcion: fv("descripcion") }, t("¡Gracias! Lo recibió el equipo.", "Thank you! The team received it."));
            if (ok) setSheet(null);
          }}
        >
          <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#FAF7F2] p-1.5">
            {([["feedback", t("Idea", "Idea")], ["soporte", t("Ayuda", "Help")], ["bug", t("Problema", "Problem")]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setForm((p) => ({ ...p, tipo: id }))} className={`rounded-full py-2 text-xs font-bold ${fv("tipo", "feedback") === id ? "bg-espresso text-white" : "text-espresso/60"}`}>
                {label}
              </button>
            ))}
          </div>
          <input required className={inputCls} placeholder={t("Asunto", "Subject")} value={fv("asunto")} onChange={fs("asunto")} />
          <textarea required rows={3} className={inputCls} placeholder={t("Cuéntanos más…", "Tell us more…")} value={fv("descripcion")} onChange={fs("descripcion")} />
          <PrimaryButton type="submit" color={CORAL}>
            <Send className="h-4 w-4" />
            {t("Enviar", "Send")}
          </PrimaryButton>
        </form>
      </Sheet>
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
