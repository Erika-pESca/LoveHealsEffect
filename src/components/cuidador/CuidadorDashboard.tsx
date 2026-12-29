"use client";

import { CentroNotificaciones } from "@/components/compartido/CentroNotificaciones";
import { DatePickerField } from "@/components/compartido/DatePickerField";
import { MessengerChatHub } from "@/components/compartido/MessengerChatHub";
import { SoporteSugerenciasSheet } from "@/components/compartido/SoporteSugerenciasSheet";
import { AlertaCirculoEnVivo } from "@/components/compartido/AlertaCirculoEnVivo";
import {
  MiniReproductorAudio,
  ReproductorPropio,
  type ResourceProgressEntry,
  type ResourcesUserState,
} from "@/components/compartido/ReproductorRecursos";
import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ALL_HALF_HOUR_SLOTS,
  formatAvailabilityDays,
  formatAvailabilitySummary,
  getNextAvailableDateForHealer,
  getScheduleForModality,
  getUpcomingAvailableDatesForModality,
  isDateAvailableForHealer,
  isSlotPastForDate,
  parseHealerAvailability,
  slotToMinutes,
} from "@/lib/horarios-sanador";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bell,
  CalendarHeart,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Droplets,
  Dumbbell,
  FileText,
  Flame,
  Globe,
  HelpCircle,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Phone,
  Pill,
  Play,
  Plus,
  Send,
  Share2,
  Sparkles,
  Stethoscope,
  Trash2,
  Upload,
  User,
  UserCog,
  Users,
  Wind,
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
import {
  dayKeyOffset,
  HABIT_COLORS,
  STAGES,
  todayKey,
  TYPE_META,
} from "@/components/paciente/types";
import { RecordatoriosSection } from "@/components/paciente/RecordatoriosSection";
import { RecursosSection } from "@/components/paciente/RecursosSection";
import {
  evaluarRitmoHidratacion,
  formatearLitros,
  vasosALitrosNumero,
} from "@/lib/hidratacion-diaria";
import { TEAL, CMOODS } from "./types";
import { InicioSection } from "./InicioSection";
import { AutocuidadoSection } from "./AutocuidadoSection";
import { FichaPacienteSection } from "./FichaPacienteSection";
import { PerfilSection } from "./PerfilSection";
import { WelcomeGuideModal } from "@/components/panel/BienvenidaModal";

function CuidadorDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { locale, setLocale } = useLanguage();
  const isEs = locale === "es";
  const t = (es: string, en: string) => (isEs ? es : en);

  const rawTab = searchParams.get("tab") || "inicio";
  const activeTab = rawTab === "recursos" ? "autocuidado" : rawTab;

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [rawData, setData] = useState<any>(null);
  const data = useAutoTranslateDashboardData(rawData, locale);
  const [diary, setDiary] = useState<Record<string, any>>({});
  const [patientDiary, setPatientDiary] = useState<Record<string, any>>({});
  const [sheet, setSheet] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);
  const [apptConflict, setApptConflict] = useState<string | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    const uid = data?.user?.id;
    if (!uid || typeof window === "undefined") return;
    const key = `lhe_welcome_seen_cuidador_${uid}`;
    const cDiary = data?.fichaCuidador?.bienestar_diario || {};
    const pendingInDb = cDiary[`_welcome_pending_${uid}`] === true;
    const seenInDb = cDiary[`_welcome_seen_${uid}`] === true;

    if (seenInDb) {
      localStorage.setItem(key, "1");
      return;
    }

    if (pendingInDb && !localStorage.getItem(key)) {
      localStorage.setItem(key, "1");
      setShowWelcome(true);
      fetch("/api/cuidador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => {});
    }
  }, [data?.user?.id, data?.fichaCuidador?.bienestar_diario]);

  const dismissWelcome = () => {
    const uid = data?.user?.id;
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_welcome_seen_cuidador_${uid}`, "1");
      fetch("/api/cuidador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_welcome_seen", payload: {} }),
      }).catch(() => {});
    }
    setShowWelcome(false);
  };
  const [form, setForm] = useState<Record<string, string>>({});
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docError, setDocError] = useState("");
  const [playerItem, setPlayerItem] = useState<any>(null);
  const [miniAudio, setMiniAudio] = useState<{ item: any; seconds: number } | null>(null);
  const [resourceFilter, setResourceFilter] = useState("todos");
  const [saludView, setSaludView] = useState<
    "bitacora" | "medicinas" | "ficha" | "documentos"
  >("bitacora");
  const [selectedDay, setSelectedDay] = useState(todayKey());
  const [consult, setConsult] = useState<any>(null);
  const [organizing, setOrganizing] = useState(false);
  const [lockedItem, setLockedItem] = useState<any>(null);
  const [recording, setRecording] = useState(false);

  const callAI = async (action: string, payload: Record<string, any> = {}) => {
    try {
      const res = await fetch("/api/cuidador/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          payload: { locale, today: todayKey(), ...payload },
        }),
      });
      const json = await res.json();
      if (json.ok) return json;
    } catch (err) {
      console.error("Error PONO IA cuidador:", err);
    }
    return null;
  };

  const openConsult = (_audience: "medico" | "sanador") => {
    // Descarga/generación de reportes reservada únicamente para la paciente titular
  };

  const organizeWithAI = async () => {
    const text = fv("relato").trim();
    if (text.length < 3) {
      showToast(t("Cuéntame primero qué pasó", "Tell me first what happened"));
      return;
    }
    setOrganizing(true);
    const res = await callAI("ai_structure", { text });
    if (res?.entry) {
      const e = res.entry;
      setForm((p) => ({
        ...p,
        tipo: e.tipo,
        titulo: e.titulo,
        fecha: e.fecha,
        medico: e.medico || "",
        lugar: e.lugar || "",
        detalle: e.detalle,
        etiquetas: (e.etiquetas || []).join(", "),
        origen: "ia",
      }));
      showToast(
        t("PONO IA organizó la bitácora ✨", "PONO AI organized the journal ✨")
      );
    }
    setOrganizing(false);
  };

  const toggleVoice = () => {
    if (recording) {
      setRecording(false);
      return;
    }
    const SR =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (SR) {
      const rec = new SR();
      rec.lang = isEs ? "es-ES" : "en-US";
      rec.onstart = () => setRecording(true);
      rec.onresult = (ev: any) => {
        const txt = ev.results?.[0]?.[0]?.transcript || "";
        if (txt) {
          setForm((p) => ({
            ...p,
            relato: p.relato ? `${p.relato} ${txt}` : txt,
          }));
        }
      };
      rec.onerror = () => setRecording(false);
      rec.onend = () => setRecording(false);
      rec.start();
    } else {
      showToast(
        t("Escribe el relato arriba para que PONO lo organice", "Type your note above so PONO can organize it")
      );
    }
  };

  const fv = (k: string, d = "") => form[k] ?? d;
  const fs =
    (k: string) =>
      (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
        setForm((p) => ({ ...p, [k]: e.target.value }));
  const openSheet = (name: string, initial: Record<string, string> = {}) => {
    setForm(initial);
    setDocFile(null);
    setDocError("");
    setSheet(name);
  };
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  };

  const fetchingRef = useRef(false);

  const fetchDashboard = async (silent = false) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch("/api/cuidador/dashboard", { cache: "no-store" });
      const json = await res.json();
      if (res.status === 401 || json.unauthorized) {
        router.replace("/auth/login?rol=cuidador");
        return;
      }
      if (json.ok) {
        setData(json);
        const activeTag =
          typeof document !== "undefined" ? document.activeElement?.tagName : "";
        const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
        if (!silent || !isTyping) {
          setDiary(json.fichaCuidador?.bienestar_diario || {});
          setPatientDiary(json.fichaPaciente?.bienestar_diario || {});
        }
      }
    } catch (err) {
      console.error("Error cargando panel del cuidador:", err);
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboard();
    const onRefresh = () => {
      void fetchDashboard(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchDashboard(true);
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchDashboard(true);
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

  const runAction = async (
    action: string,
    payload: Record<string, any> = {}, message: string = "",
    options: { refetch?: boolean } = { refetch: true }
  ) => {
    setSubmittingAction(true);
    try {
      const res = await fetch("/api/cuidador/dashboard", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload: { locale, ...payload } }),
      });
      const json = await res.json();
      if (json.ok) {
        if (json.inviteLink) {
          setForm((prev) => ({ ...prev, _inviteLink: json.inviteLink }));
        }
        if (
          (action === "add_medication" ||
            action === "update_medication" ||
            action === "delete_medication") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? {
                ...prev,
                fichaPaciente: {
                  ...prev.fichaPaciente,
                  medicamentos_y_horarios: json.items,
                },
              }
              : prev
          );
        } else if (
          (action === "add_supplement" ||
            action === "update_supplement" ||
            action === "delete_supplement") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? {
                ...prev,
                fichaPaciente: { ...prev.fichaPaciente, suplementos: json.items },
              }
              : prev
          );
        } else if (
          (action === "add_medical_appointment" ||
            action === "update_medical_appointment" ||
            action === "delete_medical_appointment" ||
            action === "mark_calendar_attendance") &&
          Array.isArray(json.items)
        ) {
          setData((prev: any) =>
            prev
              ? {
                ...prev,
                fichaPaciente: { ...prev.fichaPaciente, citas_medicas: json.items },
              }
              : prev
          );
        } else if (options.refetch !== false) {
          void fetchDashboard();
        }
        if (message) {
          setTimeout(() => showToast(message), 60);
        }
        return true;
      }
      showToast(json.error || t("No se pudo guardar", "Could not save"));
    } catch (err) {
      console.error("Error ejecutando acción:", err);
    } finally {
      setSubmittingAction(false);
    }
    return false;
  };

  const updateDaily = (patch: { mood?: string; habits?: Record<string, boolean> }) => {
    const key = todayKey();
    setDiary((prev) => {
      const cur = prev[key] || {};
      return {
        ...prev,
        [key]: {
          ...cur,
          ...(patch.mood !== undefined ? { mood: patch.mood } : {}),
          ...(patch.habits ? { habits: { ...(cur.habits || {}), ...patch.habits } } : {}),
        },
      };
    });
    runAction("update_daily", { date: key, ...patch }, "", { refetch: false });
  };

  const updatePatientDaily = (patch: {
    mood?: string;
    water?: number;
    waterGoal?: number;
    sleep?: number;
    sleepGoal?: number;
    habits?: Record<string, boolean>;
    date?: string;
  }) => {
    const key = patch.date || todayKey();
    setPatientDiary((prev) => {
      const cur = prev[key] || {};
      return {
        ...prev,
        ...(patch.waterGoal !== undefined ? { _water_goal: patch.waterGoal } : {}),
        ...(patch.sleepGoal !== undefined ? { _sleep_goal: patch.sleepGoal } : {}),
        [key]: {
          ...cur,
          ...(patch.mood !== undefined ? { mood: patch.mood } : {}),
          ...(patch.water !== undefined
            ? { water: patch.water, litros: vasosALitrosNumero(patch.water) }
            : {}),
          ...(patch.waterGoal !== undefined ? { waterGoal: patch.waterGoal } : {}),
          ...(patch.sleep !== undefined ? { sleep: patch.sleep } : {}),
          ...(patch.sleepGoal !== undefined ? { sleepGoal: patch.sleepGoal } : {}),
          ...(patch.habits ? { habits: { ...(cur.habits || {}), ...patch.habits } } : {}),
        },
      };
    });
    if (patch.date && patch.date !== todayKey() && patch.water !== undefined) {
      showToast(
        t(
          `Guardado en ayer: ${patch.water} vasos (${formatearLitros(patch.water)}) 💧`,
          `Saved for yesterday: ${patch.water} glasses (${formatearLitros(patch.water)}) 💧`
        )
      );
    }
    runAction("update_patient_daily", { date: key, ...patch }, "", { refetch: false });
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout?rol=cuidador", { method: "POST" });
    } finally {
      if (typeof window !== "undefined") {
        window.location.assign("/auth/login");
      } else {
        router.push("/auth/login");
      }
    }
  };

  const goToTab = (tabId: string) => {
    router.push(tabId === "inicio" ? "/cuidador" : `/cuidador?tab=${tabId}`, { scroll: false });
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ----------------------- Derivados y Reinicio Diario (00:00) ----------------------- */
  const [currentDateKey, setCurrentDateKey] = useState(todayKey);
  useEffect(() => {
    const timer = setInterval(() => {
      const next = todayKey();
      setCurrentDateKey((prev) => (prev !== next ? next : prev));
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const user = data?.user;
  const fp = data?.fichaPaciente;
  const fc = data?.fichaCuidador;
  const patientInfo = data?.patientInfo;

  const resourcesState: ResourcesUserState = useMemo(() => {
    const raw = diary?._recursos_estado;
    if (raw && typeof raw === "object") {
      return {
        favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
        progress: raw.progress && typeof raw.progress === "object" ? raw.progress : {},
      };
    }
    return { favorites: [], progress: {} };
  }, [diary]);

  const toggleFavoriteResource = async (resourceId: string) => {
    const isFav = resourcesState.favorites.includes(resourceId);
    const nextFavs = isFav
      ? resourcesState.favorites.filter((id) => id !== resourceId)
      : [resourceId, ...resourcesState.favorites];
    setDiary((prev: any) => ({
      ...prev,
      _recursos_estado: { ...resourcesState, favorites: nextFavs },
    }));
    showToast(isFav ? t("Quitado de favoritos", "Removed from favorites") : t("Guardado en favoritos ❤️", "Saved to favorites ❤️"));
    await fetch("/api/cuidador/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_favorite_resource", payload: { resourceId } }),
    }).catch(() => undefined);
  };

  const saveResourceProgress = async (resourceId: string, entry: ResourceProgressEntry) => {
    const nextProgress = {
      ...resourcesState.progress,
      [resourceId]: { ...(resourcesState.progress[resourceId] || {}), ...entry },
    };
    setDiary((prev: any) => ({
      ...prev,
      _recursos_estado: { ...resourcesState, progress: nextProgress },
    }));
    await fetch("/api/cuidador/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_resource_progress", payload: { resourceId, ...entry } }),
    }).catch(() => undefined);
  };

  const todayLog = diary[currentDateKey] || {};
  const todayHabits: Record<string, boolean> = todayLog.habits || {};
  const currentMood = CMOODS.find((m) => m.id === todayLog.mood) || null;
  const avatarUrl: string =
    diary._profile_avatar ?? fc?.bienestar_diario?._profile_avatar ?? "";

  const patientTodayLog = patientDiary[currentDateKey] || fp?.bienestar_diario?.[currentDateKey] || {};
  const patientTodayHabits: Record<string, boolean> = patientTodayLog.habits || {};
  const patientWater: number = patientTodayLog.water || 0;
  const patientWaterGoal: number = Number(
    patientTodayLog.waterGoal || patientDiary._water_goal || fp?.bienestar_diario?._water_goal || 8
  );
  const patientSleep: number | null =
    typeof patientTodayLog.sleep === "number" ? patientTodayLog.sleep : null;
  const patientSleepGoal: number = Number(
    patientTodayLog.sleepGoal || patientDiary._sleep_goal || fp?.bienestar_diario?._sleep_goal || 8
  );

  const PRESET_AVATARS = useMemo(
    () => [
      {
        id: "naturaleza",
        labelEs: "Calma Verde",
        labelEn: "Green Calm",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F3EEFC"/><stop offset="100%" stop-color="#76C7BD"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌿</text></svg>`
        )}`,
      },
      {
        id: "hibisco",
        labelEs: "Hibisco",
        labelEn: "Hibiscus",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FAD4DC"/><stop offset="100%" stop-color="#FF6B86"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌺</text></svg>`
        )}`,
      },
      {
        id: "loto",
        labelEs: "Flor de Loto",
        labelEn: "Lotus",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FDE3E8"/><stop offset="100%" stop-color="#E4E0FA"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🌸</text></svg>`
        )}`,
      },
      {
        id: "mariposa",
        labelEs: "Renacer",
        labelEn: "Rebirth",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E7E3FF"/><stop offset="100%" stop-color="#B8A9F5"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">🦋</text></svg>`
        )}`,
      },
      {
        id: "sol",
        labelEs: "Luz Aloha",
        labelEn: "Aloha Sun",
        url: `data:image/svg+xml;utf8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF5B8"/><stop offset="100%" stop-color="#F7C97E"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><text x="60" y="76" font-size="54" text-anchor="middle">✨</text></svg>`
        )}`,
      },
    ],
    []
  );

  const resizeImageToAvatar = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const size = 256;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Canvas no disponible"));
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        img.onerror = () => reject(new Error("Imagen inválida"));
        img.src = String(reader.result);
      };
      reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
      reader.readAsDataURL(file);
    });

  const patientMedReminders = useMemo(() => {
    if (!fp) return [];
    const dayMap = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
    const todayDow = dayMap[new Date().getDay()];
    const todayStr = todayKey();
    const list: Array<{
      key: string;
      mainKey: string;
      kind: "med" | "supp";
      label: string;
      dosis: string;
      indicaciones: string;
      sub: string;
      horarios: string[];
      doses: Array<{ key: string; time: string; idx: number }>;
    }> = [];

    const pushItems = (items: any[], prefix: "med" | "supp") => {
      items.forEach((m: any, i: number) => {
        if (
          m.repeticion === "dias_semana" &&
          Array.isArray(m.dias_semana) &&
          m.dias_semana.length > 0 &&
          !m.dias_semana.includes(todayDow)
        ) {
          return;
        }
        if (m.repeticion === "por_dias" && m.fecha_inicio && m.duracion_dias) {
          const start = new Date(`${String(m.fecha_inicio).slice(0, 10)}T12:00:00`);
          const now = new Date(`${todayStr}T12:00:00`);
          const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays < 0 || diffDays >= Number(m.duracion_dias)) return;
        }
        const id = m.id ?? i;
        const horarios: string[] =
          Array.isArray(m.horarios) && m.horarios.length > 0
            ? m.horarios
            : [m.horario || "08:00 AM"];
        const doses = horarios.map((h, dIdx) => ({
          key: `${prefix}-${id}-${dIdx}`,
          time: h,
          idx: dIdx,
        }));
        list.push({
          key: `${prefix}-${id}`,
          mainKey: `${prefix}-${id}`,
          kind: prefix,
          label: m.nombre,
          dosis: m.dosis || "",
          indicaciones: m.indicaciones || "",
          sub: `${m.dosis || ""}${horarios.length ? ` · ${horarios.join(" · ")}` : ""}`,
          horarios,
          doses,
        });
      });
    };

    pushItems(fp.medicamentos_y_horarios || [], "med");
    pushItems(fp.suplementos || [], "supp");
    return list;
  }, [fp]);

  const patientMovementReminders = useMemo(() => {
    const rawMovements = Array.isArray(fp?.bienestar_diario?._body_movements)
      ? fp.bienestar_diario._body_movements
      : [];
    const dayMap = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
    const todayDow = dayMap[new Date().getDay()];
    const todayStr = todayKey();
    const list: Array<{
      key: string;
      mainKey: string;
      kind: "mov";
      label: string;
      dosis: string;
      indicaciones: string;
      sub: string;
      horarios: string[];
      doses: Array<{ key: string; time: string; idx: number }>;
    }> = [];

    rawMovements.forEach((m: any, i: number) => {
      if (
        m.repeticion === "dias_semana" &&
        Array.isArray(m.dias_semana) &&
        m.dias_semana.length > 0 &&
        !m.dias_semana.includes(todayDow)
      ) {
        return;
      }
      if (m.repeticion === "por_dias" && m.fecha_inicio && m.duracion_dias) {
        const start = new Date(`${String(m.fecha_inicio).slice(0, 10)}T12:00:00`);
        const now = new Date(`${todayStr}T12:00:00`);
        const diffDays = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays >= Number(m.duracion_dias)) return;
      }
      const id = m.id ?? i;
      const horarios: string[] =
        Array.isArray(m.horarios) && m.horarios.length > 0
          ? m.horarios
          : [m.horario || "09:00 AM"];
      const doses = horarios.map((h, dIdx) => ({
        key: `mov-${id}-${dIdx}`,
        time: h,
        idx: dIdx,
      }));
      list.push({
        key: `mov-${id}`,
        mainKey: `mov-${id}`,
        kind: "mov",
        label: m.nombre,
        dosis: m.dosis || "",
        indicaciones: m.indicaciones || "",
        sub: `${m.dosis || ""}${horarios.length ? ` · ${horarios.join(" · ")}` : ""}`,
        horarios,
        doses,
      });
    });

    return list;
  }, [fp]);

  const { patientMedsDone, patientMedsPct } = useMemo(() => {
    if (!patientMedReminders.length) return { patientMedsDone: 0, patientMedsPct: 0 };
    let completedMeds = 0;
    let totalDoses = 0;
    let takenDoses = 0;
    patientMedReminders.forEach((m) => {
      const doses = m.doses || [];
      totalDoses += doses.length;
      let medTakenCount = 0;
      doses.forEach((d) => {
        const isTaken = Boolean(
          patientTodayHabits[d.key] ??
          (doses.length === 1 ? patientTodayHabits[m.mainKey] : false)
        );
        if (isTaken) {
          takenDoses++;
          medTakenCount++;
        }
      });
      if (doses.length > 0 && medTakenCount === doses.length) {
        completedMeds++;
      }
    });
    return {
      patientMedsDone: completedMeds,
      patientMedsPct: totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0,
    };
  }, [patientMedReminders, patientTodayHabits]);

  const habits = useMemo(() => {
    if (!fp) return [];
    const meds = (fp.medicamentos_y_horarios || []).map((m: any, i: number) => ({
      key: `med-${m.id ?? i}`,
      label: t(`Dar ${m.nombre}`, `Give ${m.nombre}`),
      sub: `${m.dosis || ""}${m.horario ? ` · ${m.horario}` : ""}`,
      icon: Pill,
    }));
    return [
      ...meds,
      { key: "pause", label: t("Mi pausa de 8 minutos", "My 8-minute pause"), sub: t("Respiración o meditación", "Breathing or meditation"), icon: Wind },
      { key: "outside", label: t("Aire libre o caminata", "Fresh air or a walk"), sub: t("Moverme un poco por mí", "Moving a little for me"), icon: Sparkles },
      { key: "help", label: t("Pedir o aceptar ayuda", "Ask for or accept help"), sub: t("No tengo que poder con todo", "I don't have to do it all"), icon: Heart },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fp, isEs]);

  const doneCount = habits.filter((h: any) => todayHabits[h.key]).length;
  const progressPct = habits.length ? Math.round((doneCount / habits.length) * 100) : 0;

  const dayHasActivity = (key: string) => {
    const l = diary[key];
    if (!l) return false;
    return Boolean(l.mood) || Object.values(l.habits || {}).some(Boolean);
  };

  const streak = useMemo(() => {
    let n = 0;
    let offset = dayHasActivity(dayKeyOffset(0)) ? 0 : -1;
    while (dayHasActivity(dayKeyOffset(offset)) && n < 365) {
      n++;
      offset--;
    }
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diary]);

  const weekDays = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const letters = isEs ? ["L", "M", "X", "J", "V", "S", "D"] : ["M", "T", "W", "T", "F", "S", "S"];
    return letters.map((l, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = d.toLocaleDateString("en-CA");
      return { letter: l, key, done: dayHasActivity(key), isToday: key === todayKey() };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diary, isEs]);

  const resources: any[] = data?.resources || [];
  const suggested =
    resources.find((r) => r.tipo_contenido === (currentMood?.type || "meditacion_audio")) || resources[0] || null;

  const { marks, eventsByDay, upcoming } = useMemo(() => {
    const marks: Record<string, { med: number; ses: number }> = {};
    const eventsByDay: Record<string, any[]> = {};
    if (!fp || !data) return { marks, eventsByDay, upcoming: [] as any[] };
    const push = (key: string, ev: any, kind: "med" | "ses") => {
      marks[key] = marks[key] || { med: 0, ses: 0 };
      marks[key][kind]++;
      (eventsByDay[key] = eventsByDay[key] || []).push(ev);
    };
    (fp.citas_medicas || []).forEach((c: any, idx: number) => {
      if (c.asistencia === "asistida" || c.asistencia === "no_asistida") return;
      push(
        String(c.fecha).slice(0, 10),
        {
          kind: "med",
          id: c.id,
          idx,
          title: c.titulo,
          sub: `${c.hora || ""}${c.hora && c.lugar ? " · " : ""}${c.lugar || ""}`.trim(),
          hora: c.hora || "",
          lugar: c.lugar || "",
          medico: c.medico || "",
          notas: c.notas || "",
          asistencia: c.asistencia || "pendiente",
          date: String(c.fecha).slice(0, 10),
          source: c.source || "manual",
          isGoogle: c.source === "google",
          gcalOwnerId: c.gcalOwnerId,
          htmlLink: c.htmlLink || "",
          ownerRole:
            c.source === "google"
              ? Number(c.gcalOwnerId || 0) === Number(user.id)
                ? "cuidador"
                : "paciente"
              : "paciente",
        },
        "med"
      );
    });
    (data.healerSessions || [])
      .filter((s: any) => s.estado_cita !== "cancelada" && s.estado_cita !== "completada")
      .forEach((s: any) => {
        const rawTime = String(s.fecha_sesion || "");
        const parsedDate = rawTime ? new Date(rawTime) : null;
        const hasValidDate = parsedDate && !Number.isNaN(parsedDate.getTime());
        const localDay = hasValidDate
          ? parsedDate.toLocaleDateString("en-CA")
          : rawTime.slice(0, 10);
        const timePart = hasValidDate
          ? parsedDate.toLocaleTimeString(isEs ? "es-ES" : "en-US", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            })
          : rawTime.includes("T")
            ? rawTime.slice(11, 16)
            : "";
        const rawLoc = String(s.enlace_o_lugar || "");
        const circleMatch = rawLoc.match(/^\[CIRCLE:(\d+)\]\s*/);
        const isCircle = Boolean(circleMatch);
        const circleId = circleMatch ? Number(circleMatch[1]) : undefined;
        const cleanLoc = rawLoc
          .replace(/^\[CIRCLE:\d+\]\s*/i, "")
          .replace(/^\[CONFIRMADA\]\s*/i, "");
        const [cleanTitle, extractedLink] = cleanLoc.split(" | ");
        push(
          localDay,
          {
            kind: "ses",
            sessionId: s.id,
            isCircle,
            circleId,
            sample: Boolean(s.sample),
            title: cleanTitle || s.enlace_o_lugar,
            hora: timePart,
            sub: `${s.modalidad === "presencial" ? (isEs ? "Presencial Honolulu" : "In-person Honolulu") : isCircle ? (isEs ? "Encuentro en vivo" : "Live gathering") : "Meet / Zoom en vivo"}`,
            modalidad: s.modalidad || "online",
            estado: s.estado_cita || "programada",
            confirmedByHealer: /^\[CONFIRMADA\]/i.test(rawLoc),
            ownerRole:
              s.asistente_rol === "ambos" ||
              s.asistente_rol === "cuidador" ||
              s.asistente_rol === "paciente"
                ? s.asistente_rol
                : "paciente",
            gratis: Boolean(s.es_sesion_gratuita_mensual),
            zoomUrl: (extractedLink || "").trim() || s.zoom_url || "",
            date: localDay,
          },
          "ses"
        );
      });
    const today = todayKey();
    const upcoming = Object.entries(eventsByDay)
      .filter(([k]) => k >= today)
      .sort(([a], [b]) => a.localeCompare(b))
      .flatMap(([, evs]) => evs);
    return { marks, eventsByDay, upcoming };
  }, [fp, data]);

  const fmtDate = (d: string) =>
    new Date(`${d.slice(0, 10)}T12:00:00`).toLocaleDateString(isEs ? "es-ES" : "en-US", {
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
      const saved = localStorage.getItem(`lhe_notifs_read_cuidador_${uid}_${todayKey()}`);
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

  const to24hMinutes = (time12: string): number => {
    const clean = (time12 || "").trim().toUpperCase();
    const m = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
    if (!m) return 8 * 60;
    let h = Number(m[1]) % 12;
    const min = Number(m[2]);
    if (m[3] === "PM") h += 12;
    return h * 60 + min;
  };

  const notifications = useMemo(() => {
    const items: Array<{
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
    }> = [];

    const now = new Date();
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const ORDINALS_ES = ["1ª toma", "2ª toma", "3ª toma", "4ª toma", "5ª toma", "6ª toma"];
    const ORDINALS_EN = ["1st dose", "2nd dose", "3rd dose", "4th dose", "5th dose", "6th dose"];
    const pFirst = String(patientInfo?.nombre || "Paciente").split(" ")[0];

    // 1. Tomas pendientes de la paciente hoy
    patientMedReminders.forEach((m) => {
      const doses = m.doses || [];
      const allDoseKeys = doses.map((d) => d.key);
      doses.forEach((d, idx) => {
        const isTaken = Boolean(
          patientTodayHabits[d.key] ??
          (doses.length === 1 ? patientTodayHabits[m.mainKey] : false)
        );
        if (isTaken) return;
        const doseMins = to24hMinutes(d.time);
        const isDueNow = nowMins >= doseMins;
        const ord =
          doses.length === 1
            ? isEs ? "Toma del día" : "Daily dose"
            : isEs
              ? ORDINALS_ES[idx] || `Toma ${idx + 1}`
              : ORDINALS_EN[idx] || `Dose ${idx + 1}`;
        items.push({
          id: `notif-dose-${d.key}`,
          kind: "dose",
          title: `${m.label}${m.dosis ? ` · ${m.dosis}` : ""}`,
          subtitle: `${pFirst} · ${ord} · ${d.time}${m.indicaciones ? ` (${m.indicaciones})` : ""}`,
          badge: isDueNow
            ? isEs ? `⏰ Es hora · ${d.time}` : `⏰ Due now · ${d.time}`
            : d.time,
          urgent: isDueNow,
          doseKey: d.key,
          mainKey: m.mainKey,
          allDoseKeys,
          tabTarget: "alertas&sub=medicinas",
        });
      });
    });

    // 2. Próximas citas y Healing Circles
    const today = todayKey();
    const tomorrow = dayKeyOffset(1);
    const nowMs = Date.now();
    upcoming.slice(0, 6).forEach((ev: any, idx: number) => {
      const isToday = ev.date === today;
      const isTomorrow = ev.date === tomorrow;
      let dateBadge = isToday
        ? isEs ? "Hoy" : "Today"
        : isTomorrow
          ? isEs ? "Mañana" : "Tomorrow"
          : fmtDate(ev.date);
      let isUrgent = isToday;
      let actionUrl: string | undefined;
      let actionLabel: string | undefined;

      if (ev.isCircle) {
        const rawSession = (data?.healerSessions || []).find((s: any) => s.id === ev.sessionId);
        const eventMs = rawSession?.fecha_sesion ? new Date(rawSession.fecha_sesion).getTime() : NaN;
        if (!Number.isNaN(eventMs)) {
          const minsLeft = Math.round((eventMs - nowMs) / 60000);
          if (minsLeft <= 15 && minsLeft >= -30) {
            isUrgent = true;
            dateBadge =
              minsLeft <= 0
                ? isEs ? "🔴 En vivo" : "🔴 Live"
                : isEs ? `⏰ En ${minsLeft} min` : `⏰ In ${minsLeft}m`;
            actionUrl = ev.zoomUrl;
            actionLabel = isEs ? "Entrar a la sala" : "Join live room";
          }
        }
      }

      items.push({
        id: `notif-ev-${ev.date}-${ev.title}-${idx}`,
        kind: "appt",
        title: ev.title,
        subtitle: ev.sub || (ev.kind === "med" ? (isEs ? "Cita médica" : "Medical visit") : "Healing Circle / Sanador"),
        badge: dateBadge,
        urgent: isUrgent,
        actionUrl,
        actionLabel,
        tabTarget: "alertas",
      });
    });

    // 3. Hidratación de la paciente (vasos + litros + cierre del día) y autocuidado del cuidador
    const guiaAgua = evaluarRitmoHidratacion(patientWater, now);
    if (!guiaAgua.alDiaConRitmo || (guiaAgua.esCierreDelDia && patientWater < 8)) {
      items.push({
        id: `notif-water-${today}-${guiaAgua.checkpointId || "dia"}`,
        kind: "water",
        title: guiaAgua.esCierreDelDia
          ? isEs
            ? `🌙 Cierre del día · Agua de ${pFirst}`
            : `🌙 End of day · ${pFirst}'s water`
          : isEs
            ? `Hidratación de ${pFirst} 💧`
            : `${pFirst}'s hydration 💧`,
        subtitle: isEs
          ? `Lleva ${patientWater}/8 vasos (${formatearLitros(patientWater)} de 2.0 L). Al finalizar el día se guarda automáticamente.`
          : `${patientWater}/8 glasses (${formatearLitros(patientWater)} of 2.0 L). Auto-saved at midnight.`,
        badge: `${formatearLitros(patientWater)} / 2L`,
        urgent: guiaAgua.esCierreDelDia && patientWater === 0,
        tabTarget: "inicio",
      });
    }
    if (!currentMood) {
      items.push({
        id: `notif-mood-${today}`,
        kind: "mood",
        title: isEs ? "¿Cómo te sientes hoy como cuidador?" : "How are you feeling today?",
        subtitle: isEs
          ? "Tómate un momento para registrar tu ánimo y recibir una pausa breve."
          : "Take a moment to log your mood for a brief self-care pause.",
        badge: isEs ? "Hoy" : "Today",
        tabTarget: "inicio",
      });
    }

    return items;
  }, [patientMedReminders, patientTodayHabits, upcoming, patientWater, currentMood, patientInfo?.nombre, isEs]);

  const unreadNotifCount = notifications.filter((n) => !readNotifs[n.id]).length;

  const markAllNotifsRead = () => {
    const uid = data?.user?.id;
    const next: Record<string, boolean> = { ...readNotifs };
    notifications.forEach((n) => {
      next[n.id] = true;
    });
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_cuidador_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  const markSingleNotifRead = (id: string) => {
    const uid = data?.user?.id;
    const next = { ...readNotifs, [id]: true };
    setReadNotifs(next);
    if (uid && typeof window !== "undefined") {
      localStorage.setItem(`lhe_notifs_read_cuidador_${uid}_${todayKey()}`, JSON.stringify(next));
    }
  };

  if (loading || !data || !fp) {
    return (
      <div className="min-h-screen bg-[#EEF2FF] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl space-y-6 animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-10 w-56 rounded-2xl bg-white/80" />
            <div className="h-10 w-24 rounded-full bg-white/80" />
          </div>
          <div className="h-40 rounded-[32px] bg-white/85" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="h-56 rounded-[28px] bg-white/85 lg:col-span-7" />
            <div className="h-56 rounded-[28px] bg-white/85 lg:col-span-5" />
          </div>
        </div>
      </div>
    );
  }

  const firstName = String(user.nombre || "").split(" ")[0];
  const patientFirst = String(patientInfo.nombre || "").split(" ")[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t("Buenos días", "Good morning") : hour < 19 ? t("Buenas tardes", "Good afternoon") : t("Buenas noches", "Good evening");
  const stage = STAGES.find((s) => s.id === fp.etapa_actual) || STAGES[0];
  const healers: any[] = data.healers || [];
  const filteredResources =
    resourceFilter === "todos" ? resources : resources.filter((r) => r.tipo_contenido === resourceFilter);

  return (
    <div
      className={
        activeTab === "salud-paciente"
          ? "min-h-screen bg-[#F4F6F5] pb-28 lg:flex lg:h-screen lg:flex-col lg:overflow-hidden lg:pb-[108px]"
          : "min-h-screen bg-gradient-to-b from-[#E4F4F1] via-[#F8FBFA] to-[#FFF4EE] pb-44"
      }
    >
      <Toast message={toast} />

      <div
        className={
          activeTab === "salud-paciente"
            ? "mx-auto flex w-full max-w-none flex-1 flex-col px-3 sm:px-5 lg:min-h-0 lg:px-6 transition-all"
            : "mx-auto w-full max-w-md md:max-w-4xl lg:max-w-6xl xl:max-w-7xl px-4 sm:px-6 lg:px-8 transition-all"
        }
      >
        {/* ENCABEZADO */}
        <header
          className={`flex items-center justify-between ${
            activeTab === "salud-paciente" ? "pt-3 pb-1" : "pt-7"
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                openSheet("profile", {
                  nombre: user.nombre || "",
                  telefono: user.telefono || "",
                  relacion: fc?.relacion_familiar || "",
                  nivel: fc?.nivel_experiencia || "Inicial",
                  horarios: fc?.horarios_disponibles || "",
                  areas: fc?.areas_de_interes || "",
                  habitos: fc?.habitos_autocuidado || "",
                  avatar_url: avatarUrl,
                })
              }
              className="group relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-lg font-bold text-white shadow-md ring-2 ring-white"
              aria-label={t("Mi foto de perfil", "My profile photo")}
              title={t("Cambiar foto de perfil", "Change profile photo")}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
              ) : (
                firstName.charAt(0)
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-[#1E192B]/40 opacity-0 transition group-hover:opacity-100">
                <Camera className="h-4 w-4 text-white" />
              </span>
            </button>
            <div>
              <p className="text-xs font-medium text-espresso/55">{greeting}</p>
              <h1 className="text-2xl font-semibold tracking-[-0.025em] leading-tight text-espresso">Aloha, {firstName} 🌿</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full bg-white p-0.5 text-[10px] font-bold shadow-sm">
              {(["en", "es"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  className={`rounded-full px-2.5 py-1.5 transition ${locale === l ? "bg-[#4c0eb3] text-white" : "text-espresso/55"}`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Botón de Notificaciones con Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${notifOpen
                    ? "bg-[#4c0eb3] text-white"
                    : "bg-white text-espresso/75 hover:bg-[#EEF2FF] hover:text-[#0e32f0]"
                  }`}
                aria-label={t("Notificaciones", "Notifications")}
              >
                <Bell className="h-4 w-4" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#0e32f0] px-1 text-[10px] font-extrabold text-white ring-2 ring-white">
                    {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <CentroNotificaciones
                  items={notifications}
                  readMap={readNotifs}
                  isEs={isEs}
                  variant="cuidador"
                  heading={t("Notificaciones familiares", "Family notifications")}
                  doseActionLabel={t("Dada", "Given")}
                  onMarkAll={markAllNotifsRead}
                  onOpen={(n) => {
                    markSingleNotifRead(n.id);
                    setNotifOpen(false);
                    goToTab(n.tabTarget);
                  }}
                  onDose={(n) => {
                    markSingleNotifRead(n.id);
                    const patchHabits: Record<string, boolean> = { [n.doseKey!]: true };
                    if (n.mainKey && Array.isArray(n.allDoseKeys)) {
                      patchHabits[n.mainKey] = n.allDoseKeys.every((k) =>
                        k === n.doseKey ? true : Boolean(patientTodayHabits[k])
                      );
                    }
                    updatePatientDaily({ habits: patchHabits });
                    showToast(t("¡Toma registrada con éxito! 💊", "Dose logged! 💊"));
                  }}
                  onWater={(n) => {
                    markSingleNotifRead(n.id);
                    const nextW = Math.min(16, patientWater + 1);
                    updatePatientDaily({ water: nextW });
                    showToast(
                      t(
                        `+1 vaso registrado (${nextW}/8 · ${formatearLitros(nextW)}) 💧`,
                        `+1 glass logged (${nextW}/8 · ${formatearLitros(nextW)}) 💧`
                      )
                    );
                  }}
                  onGoKit={() => {
                    setNotifOpen(false);
                    goToTab("alertas&sub=medicinas");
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
                    ? "bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-white ring-2 ring-[#0e32f0]"
                    : "bg-white text-espresso/75 hover:bg-[#EEF2FF] hover:text-[#0e32f0]"
                  }`}
                aria-label={t("Menú de perfil", "Profile menu")}
                title={t("Mi cuenta y ajustes", "My account & settings")}
              >
                {avatarUrl ? (
                  <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </button>

              {profileMenuOpen && (
                <div className="animate-fade-in absolute right-0 top-[calc(100%+10px)] z-50 w-[300px] sm:w-[320px] overflow-hidden rounded-[28px] border border-[#1E192B]/8 bg-white shadow-[0_22px_50px_rgba(30, 25, 43,0.18)]">
                  <div className="border-b border-[#1E192B]/8 bg-gradient-to-br from-[#EEF2FF] via-[#FAF8F5] to-[#FFF5F7] p-4">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          openSheet("profile", {
                            nombre: user.nombre || "",
                            telefono: user.telefono || "",
                            relacion: fc?.relacion_familiar || "",
                            nivel: fc?.nivel_experiencia || "Inicial",
                            horarios: fc?.horarios_disponibles || "",
                            areas: fc?.areas_de_interes || "",
                            habitos: fc?.habitos_autocuidado || "",
                            avatar_url: avatarUrl,
                          });
                        }}
                        className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-base font-extrabold text-white shadow-sm ring-2 ring-white"
                        title={t("Cambiar foto de perfil", "Change profile photo")}
                      >
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={user.nombre} className="h-full w-full object-cover" />
                        ) : (
                          firstName.charAt(0)
                        )}
                        <span className="absolute bottom-0 right-0 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#4c0eb3] text-white ring-1 ring-white">
                          <Camera className="h-2.5 w-2.5" />
                        </span>
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-[#1E192B]">
                          {user.nombre}
                        </p>
                        <p className="truncate text-[11px] text-[#1E192B]/60">
                          {user.correo}
                        </p>
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#0e32f0] shadow-2xs">
                          🌿 {fc?.relacion_familiar || t("Cuidador", "Caregiver")}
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
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#0e32f0]">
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
                        openSheet("profile", {
                          nombre: user.nombre || "",
                          telefono: user.telefono || "",
                          relacion: fc?.relacion_familiar || "",
                          nivel: fc?.nivel_experiencia || "Inicial",
                          horarios: fc?.horarios_disponibles || "",
                          areas: fc?.areas_de_interes || "",
                          habitos: fc?.habitos_autocuidado || "",
                          avatar_url: avatarUrl,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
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
                        openSheet("password");
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#FFF5B8] text-[#7A5D00]">
                          <KeyRound className="h-3.5 w-3.5" />
                        </span>
                        {t("Cambiar contraseña", "Change password")}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-[#1E192B]/35" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSheet("help", { tipo: "feedback" });
                      }}
                      className="flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-xs font-bold text-[#1E192B] transition hover:bg-[#FAF8F5]"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#E7E3FF] text-[#5648B8]">
                          <HelpCircle className="h-3.5 w-3.5" />
                        </span>
                        {t("Soporte y sugerencias", "Support & suggestions")}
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

        <AlertaCirculoEnVivo
          userId={user?.id}
          healerSessions={data?.healerSessions || []}
          isEs={isEs}
        />

        {/* ===================== INICIO ===================== */}
        {activeTab === "inicio" && (
          <InicioSection
            t={t}
            isEs={isEs}
            patientFirst={patientFirst}
            stage={stage}
            fc={fc}
            fp={fp}
            goToTab={goToTab}
            runAction={runAction}
            currentMood={currentMood}
            updateDaily={updateDaily}
            patientMedReminders={patientMedReminders}
            patientMovementReminders={patientMovementReminders}
            patientMedsDone={patientMedsDone}
            patientMedsPct={patientMedsPct}
            patientTodayHabits={patientTodayHabits}
            patientWater={patientWater}
            patientWaterGoal={patientWaterGoal}
            patientSleep={patientSleep}
            patientSleepGoal={patientSleepGoal}
            patientDiary={patientDiary}
            updatePatientDaily={updatePatientDaily}
            suggested={suggested}
            setPlayerItem={setPlayerItem}
            setSheet={setSheet}
            doneCount={doneCount}
            habits={habits}
            progressPct={progressPct}
            todayHabits={todayHabits}
            streak={streak}
            weekDays={weekDays}
            upcoming={upcoming}
            resources={resources}
            healerSessions={data?.healerSessions || []}
            fmtDate={fmtDate}
          />
        )}

        {/* ===================== AUTOCUIDADO / RECURSOS SINCRONIZADOS ===================== */}
        {activeTab === "autocuidado" && (
          <RecursosSection
            resources={data?.resources || []}
            resourceCategories={data?.resourceCategories || []}
            healers={data?.healers || []}
            healerSessions={data?.healerSessions || []}
            resourceFilter={resourceFilter}
            setResourceFilter={setResourceFilter}
            isPremium={user?.nivel_suscripcion === "pagada"}
            openSheet={openSheet}
            canOpenItem={(item: any) => {
              if (item?.es_gratuito !== false) return true;
              if (Number(item?.costo_usd || 0) > 0) return false;
              return user?.nivel_suscripcion === "pagada";
            }}
            openResource={(item: any, canOpen = true) => {
              if (!canOpen) {
                setLockedItem(item);
                setSheet("premium");
                return;
              }
              setMiniAudio(null);
              setPlayerItem(item);
              setSheet("player");
            }}
            runAction={runAction}
            resourcesState={resourcesState}
            audienceVariant="cuidador"
            fmtDate={fmtDate}
            t={t}
            isEs={isEs}
          />
        )}

        {/* ===================== FICHA DE LA PACIENTE ===================== */}
        {activeTab === "salud-paciente" && (
          <FichaPacienteSection
            t={t}
            isEs={isEs}
            patientFirst={patientFirst}
            openConsult={openConsult}
            saludView={saludView}
            setSaludView={setSaludView}
            openSheet={openSheet}
            fp={fp}
            healerSessions={data?.healerSessions || []}
            resources={resources}
            fmtDate={fmtDate}
            runAction={runAction}
            todayHabits={patientTodayHabits}
            updateDaily={updatePatientDaily}
            goToTab={goToTab}
          />
        )}

        {/* ===================== AGENDA Y BOTIQUÍN SINCRONIZADO ===================== */}
        {activeTab === "alertas" && (
          <RecordatoriosSection
            t={t}
            isEs={isEs}
            ficha={fp}
            caregiver={user}
            patientName={patientFirst}
            medReminders={patientMedReminders}
            medsDone={patientMedsDone}
            medsPct={patientMedsPct}
            water={patientWater}
            otherReminders={[]}
            todayHabits={patientTodayHabits}
            updateDaily={updatePatientDaily}
            onReminderClick={() => { }}
            reminderIcon={{}}
            marks={marks}
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            eventsByDay={eventsByDay}
            upcoming={upcoming}
            healerSessions={data.healerSessions || []}
            resources={resources}
            audienceVariant="cuidador"
            fmtDate={fmtDate}
            runAction={runAction}
            openSheet={openSheet}
            goToTab={goToTab}
            healers={healers}
          />
        )}

        {/* ===================== PERFIL ===================== */}
        {activeTab === "perfil" && (
          <PerfilSection
            t={t}
            isEs={isEs}
            setLocale={setLocale}
            firstName={firstName}
            avatarUrl={avatarUrl}
            user={user}
            fc={fc}
            fp={fp}
            streak={streak}
            doneCount={doneCount}
            habits={habits}
            upcoming={upcoming}
            openSheet={openSheet}
            patientInfo={patientInfo}
            data={data}
            handleLogout={handleLogout}
          />
        )}
      </div>

      {/* ===================== HOJAS ===================== */}
      <Sheet
        open={sheet === "player"}
        onClose={() => {
          setSheet(null);
          setPlayerItem(null);
        }}
        maxWidth="max-w-5xl"
      >
        {playerItem && (() => {
          const allRes = data?.resources || [];
          const sameType = allRes.filter(
            (r: any) =>
              r.tipo_contenido === playerItem.tipo_contenido &&
              String(r.id) !== String(playerItem.id)
          );
          const pid = String(playerItem.id || playerItem.titulo_es);
          return (
            <ReproductorPropio
              key={pid}
              item={playerItem}
              isEs={isEs}
              isFavorite={resourcesState.favorites.includes(pid)}
              savedProgress={resourcesState.progress[pid]}
              nextItem={sameType[0] || null}
              onToggleFavorite={toggleFavoriteResource}
              onSaveProgress={saveResourceProgress}
              onPlayNext={(next) => {
                setPlayerItem(next);
                setSheet("player");
              }}
              onMinimizeAudio={(item, currentSec) => {
                setSheet(null);
                setPlayerItem(null);
                setMiniAudio({ item, seconds: currentSec });
              }}
            />
          );
        })()}
      </Sheet>

      {miniAudio && (
        <MiniReproductorAudio
          item={miniAudio.item}
          initialSeconds={miniAudio.seconds}
          isEs={isEs}
          onExpand={() => {
            const it = miniAudio.item;
            setMiniAudio(null);
            setPlayerItem(it);
            setSheet("player");
          }}
          onClose={() => setMiniAudio(null)}
          onSaveProgress={saveResourceProgress}
        />
      )}

      <Sheet
        open={sheet === "premium" && !!lockedItem}
        onClose={() => setSheet(null)}
        title={
          Number(lockedItem?.costo_usd || 0) > 0
            ? t("Recurso de pago", "Paid resource")
            : t("Contenido Premium", "Premium content")
        }
      >
        {lockedItem && (() => {
          const itemCost = Number(lockedItem.costo_usd || 0);
          const isIndividualPaid = itemCost > 0;
          return (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#FFF5B8] text-[#B98A00]">
                <Lock className="h-9 w-9" />
              </div>
              <h4 className="text-lg font-bold text-espresso">
                {isEs ? lockedItem.titulo_es : lockedItem.titulo_en || lockedItem.titulo_es}
              </h4>
              {isIndividualPaid && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-4 py-1.5 text-sm font-extrabold text-[#c42342]">
                  ${itemCost} USD
                </div>
              )}
              <p className="text-sm leading-relaxed text-espresso/70">
                {isEs ? lockedItem.descripcion_es : lockedItem.descripcion_en || lockedItem.descripcion_es}
              </p>
              <p className="rounded-2xl bg-[#FAF8F5] p-3 text-xs text-espresso/75">
                {isIndividualPaid
                  ? t(
                      `Este recurso publicado por el sanador tiene un valor de $${itemCost} USD. Estará disponible en cuanto se realice el pago (pasarela en línea disponible pronto).`,
                      `This healer resource is $${itemCost} USD. It will unlock as soon as payment is completed (online checkout coming soon).`
                    )
                  : t(
                      "Incluido en la membresía familiar de $10 USD/mes (paciente + cuidador).",
                      "Included in the $10 USD/month family membership (patient + caregiver)."
                    )}
              </p>
              <PrimaryButton
                onClick={async () => {
                  const ok = await runAction(
                    "create_ticket",
                    {
                      tipo: "soporte",
                      asunto: isIndividualPaid
                        ? `Acceso a recurso de pago ($${itemCost} USD)`
                        : "Activar membresía premium",
                      descripcion: isIndividualPaid
                        ? `Quiero adquirir el recurso "${lockedItem.titulo_es}" ($${itemCost} USD).`
                        : `Quiero acceder a: ${lockedItem.titulo_es}`,
                    },
                    t(
                      "¡Listo! Registramos tu solicitud; pronto habilitaremos el pago en línea.",
                      "Done! Request registered; online checkout will be available soon."
                    )
                  );
                  if (ok) setSheet(null);
                }}
              >
                <Lock className="h-4 w-4" />
                {isIndividualPaid
                  ? t(`Solicitar acceso · $${itemCost} USD`, `Request access · $${itemCost} USD`)
                  : t("Quiero activar mi membresía", "I want to activate my membership")}
              </PrimaryButton>
            </div>
          );
        })()}
      </Sheet>

      <Sheet open={sheet === "add-med"} onClose={() => setSheet(null)} title={t("Agregar", "Add")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const isMed = fv("kind", "med") === "med";
            const ok = await runAction(
              isMed ? "add_medication" : "add_supplement",
              { nombre: fv("nombre"), dosis: fv("dosis") || "1 dosis", horario: fv("horario") || "08:00 AM", indicaciones: fv("indicaciones") },
              isMed ? t("Medicina agregada", "Medication added") : t("Suplemento agregado", "Supplement added")
            );
            if (ok) setSheet(null);
          }}
        >
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#EEF2FF] p-1.5">
            {([["med", t("Medicina", "Medication")], ["sup", t("Suplemento", "Supplement")]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setForm((p) => ({ ...p, kind: id }))} className={`rounded-full py-2 text-xs font-bold ${fv("kind", "med") === id ? "bg-[#4c0eb3] text-white" : "text-espresso/60"}`}>
                {label}
              </button>
            ))}
          </div>
          <Field label={t("Nombre", "Name")}>
            <input required className={inputCls} value={fv("nombre")} onChange={fs("nombre")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Dosis", "Dose")}>
              <input className={inputCls} value={fv("dosis")} onChange={fs("dosis")} placeholder="20 mg" />
            </Field>
            <Field label={t("Hora", "Time")}>
              <input className={inputCls} value={fv("horario")} onChange={fs("horario")} placeholder="8:00 AM" />
            </Field>
          </div>
          {fv("kind", "med") === "med" && (
            <Field label={t("Indicaciones (opcional)", "Instructions (optional)")}>
              <input className={inputCls} value={fv("indicaciones")} onChange={fs("indicaciones")} />
            </Field>
          )}
          <PrimaryButton type="submit" color={TEAL}>{t("Guardar", "Save")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "edit-ficha"} onClose={() => setSheet(null)} title={t("Ficha de salud", "Health chart")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction("update_patient_medical_info", { historia_medica: fv("historia"), alergias: fv("alergias"), datos_nutricionales: fv("nutricion") }, t("Ficha actualizada", "Chart updated"));
            if (ok) setSheet(null);
          }}
        >
          <Field label={t("Diagnóstico, historia y síntomas observados", "Diagnosis, history & observed symptoms")}>
            <textarea
              rows={4}
              className={inputCls}
              value={fv("historia")}
              onChange={fs("historia")}
              placeholder={t(
                "Ej: Diagnosticada en septiembre de 2025 con carcinoma ductal infiltrante en mama izquierda, Estadio IIA...",
                "E.g. Diagnosed in September 2025 with invasive ductal carcinoma in left breast, Stage IIA..."
              )}
            />
          </Field>
          <Field label={t("Alergias", "Allergies")}>
            <input
              className={inputCls}
              value={fv("alergias")}
              onChange={fs("alergias")}
              placeholder={t(
                "Ej: Alergia a penicilina y sensibilidad al contraste yodado",
                "E.g. Penicillin allergy and sensitivity to iodinated contrast"
              )}
            />
          </Field>
          <Field label={t("Alimentación e hidratación", "Nutrition & hydration")}>
            <input
              className={inputCls}
              value={fv("nutricion")}
              onChange={fs("nutricion")}
              placeholder={t(
                "Ej: Dieta antiinflamatoria, caldos e infusión de jengibre · 8 vasos de agua/día",
                "E.g. Anti-inflammatory diet, broths & ginger tea · 8 glasses of water/day"
              )}
            />
          </Field>
          <PrimaryButton type="submit" color={TEAL}>{t("Guardar cambios", "Save changes")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "add-doc"} onClose={() => setSheet(null)} title={t("Subir documento", "Upload document")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setDocError("");
            if (!docFile) {
              setDocError(t("Adjunta un archivo PDF, Word o imagen (máx. 10 MB).", "Please attach a PDF, Word, or image file (max 10 MB)."));
              return;
            }
            setDocUploading(true);
            try {
              const fd = new FormData();
              fd.append("file", docFile);
              fd.append("lang", isEs ? "es" : "en");
              const upRes = await fetch("/api/documentos/upload", { method: "POST", body: fd });
              const upData = await upRes.json();
              if (!upRes.ok || !upData.ok) {
                setDocError(upData.error || t("No se pudo subir el archivo.", "Could not upload file."));
                return;
              }
              const ok = await runAction(
                "add_document",
                {
                  titulo: fv("titulo"),
                  tipo: fv("tipo"),
                  notas: fv("notas"),
                  archivoNombre: upData.archivoNombre,
                  archivoStorageName: upData.archivoStorageName,
                  archivoRuta: upData.archivoRuta,
                  mimeType: upData.mimeType,
                  sizeBytes: upData.sizeBytes,
                  resumenExtraido: upData.resumenExtraido || "",
                  hallazgosClave: upData.hallazgosClave || [],
                  categoriaOrigen: upData.categoriaOrigen || "medico",
                },
                t("Documento guardado", "Document saved")
              );
              if (ok) {
                setDocFile(null);
                setSheet(null);
              }
            } catch {
              setDocError(t("Error de conexión al subir el archivo.", "Connection error while uploading."));
            } finally {
              setDocUploading(false);
            }
          }}
        >
          <Field label={t("Título", "Title")}>
            <input required className={inputCls} value={fv("titulo")} onChange={fs("titulo")} />
          </Field>
          <Field label={t("Tipo", "Type")}>
            <select className={inputCls} value={fv("tipo")} onChange={fs("tipo")}>
              <option value="Receta / Indicaciones del Oncólogo">{t("Receta / indicaciones", "Prescription / notes")}</option>
              <option value="Resultado de Laboratorio">{t("Laboratorio", "Lab result")}</option>
              <option value="Estudio de Imagen / Patología">{t("Imagen / patología", "Imaging / pathology")}</option>
            </select>
          </Field>
          <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-[#0e32f0]/40 bg-[#EEF2FF]/60 px-4 py-5 text-center text-sm font-bold text-[#0e32f0] transition hover:bg-[#EEF2FF]">
            <Upload className="h-5 w-5" />
            <span className="max-w-full truncate">
              {docFile ? docFile.name : t("Elegir PDF, Word o foto (máx. 10 MB)", "Choose PDF, Word or photo (max 10 MB)")}
            </span>
            {docFile && (
              <span className="text-[11px] font-medium text-espresso/60">
                {docFile.size >= 1024 * 1024
                  ? `${(docFile.size / (1024 * 1024)).toFixed(1)} MB`
                  : `${Math.max(1, Math.round(docFile.size / 1024))} KB`}
              </span>
            )}
            <input
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                setDocError("");
                if (file) {
                  setDocFile(file);
                  setForm((p) => ({ ...p, archivo: file.name }));
                }
              }}
            />
          </label>
          {docError && (
            <p className="rounded-xl bg-[#FDECEF] px-3 py-2 text-xs font-semibold text-[#c42342]">
              {docError}
            </p>
          )}
          <Field label={t("Lo más importante que dijo el médico", "Key points from the doctor")}>
            <textarea rows={3} className={inputCls} value={fv("notas")} onChange={fs("notas")} />
          </Field>
          <PrimaryButton type="submit" color={TEAL} disabled={docUploading}>
            {docUploading ? t("Subiendo archivo...", "Uploading file...") : t("Guardar documento", "Save document")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet
        open={sheet === "add-cita"}
        onClose={() => {
          setApptConflict(null);
          setSheet(null);
        }}
        title={t("Nueva cita médica", "New medical visit")}
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingAction) return;
            const normTime = (s: string) => String(s || "").trim().toUpperCase().replace(/\s+/g, " ");
            const targetDate = fv("fecha");
            const targetTime = normTime(fv("hora") || "09:00 AM");
            const targetTitle = fv("titulo").trim().toLowerCase();

            const existingSameSlot = (fp.citas_medicas || []).find(
              (c: any) =>
                String(c.fecha || "") === targetDate &&
                normTime(c.hora || "") === targetTime
            );

            if (existingSameSlot) {
              const isExactSame =
                String(existingSameSlot.titulo || "").trim().toLowerCase() === targetTitle;
              if (isExactSame) {
                setApptConflict(
                  t(
                    `Ya está registrada esta misma cita «${existingSameSlot.titulo}» el ${fmtDate(targetDate)} a las ${existingSameSlot.hora}.`,
                    `You already have «${existingSameSlot.titulo}» on ${fmtDate(targetDate)} at ${existingSameSlot.hora}.`
                  )
                );
                return;
              }
              if (fv("_forceOverlap") !== "1") {
                setApptConflict(
                  t(
                    `Ya existe la cita «${existingSameSlot.titulo}» el ${fmtDate(targetDate)} a las ${existingSameSlot.hora}. ¿Deseas asignar esta cita en esa misma fecha y hora?`,
                    `«${existingSameSlot.titulo}» is already on ${fmtDate(targetDate)} at ${existingSameSlot.hora}. Schedule at the same date and time?`
                  )
                );
                return;
              }
            }

            setApptConflict(null);
            const ok = await runAction(
              "add_medical_appointment",
              {
                titulo: fv("titulo").trim(),
                fecha: targetDate,
                hora: fv("hora") || "09:00 AM",
                lugar: fv("lugar") || "Clínica Oncológica",
              },
              t("Cita agregada", "Visit added")
            );
            if (ok) {
              setSelectedDay(targetDate);
              setSheet(null);
            }
          }}
        >
          <Field label={t("Motivo", "Reason")}>
            <input
              required
              className={inputCls}
              value={fv("titulo")}
              onChange={(e) => {
                setApptConflict(null);
                setForm((p) => ({ ...p, titulo: e.target.value, _forceOverlap: "0" }));
              }}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Fecha", "Date")}>
              <DatePickerField
                value={fv("fecha")}
                minDate={todayKey()}
                accent="teal"
                isEs={isEs}
                onChange={(val) => {
                  setApptConflict(null);
                  setForm((p) => ({ ...p, fecha: val, _forceOverlap: "0" }));
                }}
              />
            </Field>
            <Field label={t("Hora", "Time")}>
              <input
                className={inputCls}
                value={fv("hora")}
                onChange={(e) => {
                  setApptConflict(null);
                  setForm((p) => ({ ...p, hora: e.target.value, _forceOverlap: "0" }));
                }}
              />
            </Field>
          </div>
          <Field label={t("Lugar", "Place")}>
            <input className={inputCls} value={fv("lugar")} onChange={fs("lugar")} />
          </Field>
          {apptConflict && (
            <div className="rounded-2xl border border-[#C98A2C]/35 bg-[#FFFBEB] p-3.5 space-y-2.5">
              <p className="text-xs font-bold leading-relaxed text-[#7A5D00]">
                {apptConflict}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setApptConflict(null)}
                  className="rounded-full bg-white py-2 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/10"
                >
                  {t("Cambiar fecha/hora", "Change date/time")}
                </button>
                <button
                  type="button"
                  disabled={submittingAction}
                  onClick={async () => {
                    setApptConflict(null);
                    const targetDate = fv("fecha");
                    const ok = await runAction(
                      "add_medical_appointment",
                      {
                        titulo: fv("titulo").trim(),
                        fecha: targetDate,
                        hora: fv("hora") || "09:00 AM",
                        lugar: fv("lugar") || "Clínica Oncológica",
                      },
                      t("Cita agregada", "Visit added")
                    );
                    if (ok) {
                      setSelectedDay(targetDate);
                      setSheet(null);
                    }
                  }}
                  className="rounded-full bg-[#C98A2C] py-2 text-xs font-bold text-white shadow-xs disabled:opacity-60"
                >
                  {t("Sí, asignar igual", "Yes, schedule anyway")}
                </button>
              </div>
            </div>
          )}
          <PrimaryButton type="submit" disabled={submittingAction} color={TEAL}>
            {submittingAction ? t("Guardando cita...", "Saving visit...") : t("Agregar cita", "Add visit")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "book"} onClose={() => setSheet(null)} title={t("Reservar con un sanador", "Book with a healer")} maxWidth="max-w-3xl">
        {(() => {
          const selectedHealer =
            healers.find((x) => String(x.id) === fv("healer")) || healers[0];
          const healerAvail = parseHealerAvailability(
            selectedHealer?.disponibilidad_horaria
          );
          const healerMod = String(
            selectedHealer?.modalidades || "ambas"
          ).toLowerCase();
          const allowsOnline = healerMod !== "presencial";
          const allowsPresencial = healerMod !== "online";
          const currentMod: "online" | "presencial" =
            fv("modalidad", allowsOnline ? "online" : "presencial") === "presencial" &&
            allowsPresencial
              ? "presencial"
              : allowsOnline
                ? "online"
                : "presencial";

          const modSchedule = getScheduleForModality(healerAvail, currentMod);
          const healerSlots =
            modSchedule.franjas.length > 0
              ? modSchedule.franjas
              : ALL_HALF_HOUR_SLOTS;

          const defaultBookDate = getNextAvailableDateForHealer(
            healerAvail,
            todayKey(),
            currentMod
          );
          const datePicked = fv("fecha") || defaultBookDate;
          const dayIsAvailable = isDateAvailableForHealer(
            datePicked,
            healerAvail,
            currentMod
          );
          const nextAvailableDate = getNextAvailableDateForHealer(
            healerAvail,
            datePicked,
            currentMod
          );
          const upcomingValidDates = getUpcomingAvailableDatesForModality(
            healerAvail,
            currentMod,
            5,
            todayKey()
          );

          const occupiedMinutesOnDate = new Set<number>();
          (data?.healerSessions || []).forEach((occ: any) => {
            if (
              Number(occ?.sanador_usuario_id) !==
              Number(selectedHealer?.sanador_usuario_id)
            ) {
              return;
            }
            if (occ?.estado_cita === "cancelada") return;
            const dt = new Date(occ.fecha_sesion);
            if (Number.isNaN(dt.getTime())) return;
            if (dt.toLocaleDateString("en-CA") === datePicked) {
              occupiedMinutesOnDate.add(dt.getHours() * 60 + dt.getMinutes());
            }
          });

          const isSlotOccupied = (slot: string) =>
            occupiedMinutesOnDate.has(slotToMinutes(slot)) ||
            isSlotPastForDate(datePicked, slot);

          const freeHealerSlots = healerSlots.filter((s) => !isSlotOccupied(s));
          const currentHourVal =
            healerSlots.includes(fv("hora")) && !isSlotOccupied(fv("hora"))
              ? fv("hora")
              : freeHealerSlots[0] || "";

          return (
            <form
              className="space-y-3 overflow-x-hidden"
              onSubmit={async (e) => {
                e.preventDefault();
                if (submittingAction) return;
                if (!dayIsAvailable) {
                  showToast(
                    t(
                      `En modalidad ${currentMod === "presencial" ? "Presencial" : "Online"} atiende: ${formatAvailabilityDays(healerAvail, true, currentMod)}. Elige un día disponible.`,
                      `For ${currentMod === "presencial" ? "In-person" : "Online"} sessions, available on: ${formatAvailabilityDays(healerAvail, false, currentMod)}.`
                    )
                  );
                  return;
                }
                if (!currentHourVal) {
                  showToast(
                    t(
                      "Todos los horarios de este día ya están reservados. Elige otra fecha.",
                      "All slots on this day are already booked. Please choose another date."
                    )
                  );
                  return;
                }
                const h = selectedHealer;
                const name =
                  h?.healerName ||
                  String(h?.especialidad || "Love Heals").split("·")[0].trim();
                const horaPicked = currentHourVal;

                const timeMatch = horaPicked
                  .trim()
                  .toUpperCase()
                  .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
                let hh = 10;
                let mm = 0;
                if (timeMatch) {
                  hh = Number(timeMatch[1]);
                  mm = Number(timeMatch[2]);
                  if (timeMatch[3] === "PM" && hh < 12) hh += 12;
                  if (timeMatch[3] === "AM" && hh === 12) hh = 0;
                }
                const isoTime = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
                const localDateObj = new Date(`${datePicked}T${isoTime}`);
                const fechaSesionIso = !Number.isNaN(localDateObj.getTime())
                  ? localDateObj.toISOString()
                  : `${datePicked}T${isoTime}`;

                const ok = await runAction(
                  "book_healer_session",
                  {
                    sanador_usuario_id: h?.sanador_usuario_id || 3,
                    asistente_rol: fv("para", "cuidador"),
                    modalidad: currentMod,
                    fecha_sesion: fechaSesionIso,
                    hora: horaPicked,
                    es_sesion_gratuita_mensual: true,
                    enlace_o_lugar: `${t("Sesión con", "Session with")} ${name} (${currentMod === "online" ? "Online" : t("Presencial", "In person")})`,
                    notas: fv("notas"),
                  },
                  t(
                    "¡Sesión reservada! El sanador ya puede verla en su agenda.",
                    "Session booked! The healer can now see it in their schedule."
                  )
                );
                if (ok) {
                  setSelectedDay(datePicked);
                  setSheet(null);
                }
              }}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
                <div className="min-w-0 space-y-3">
                  <div className="space-y-2">
                {healers.map((h) => {
                  const active = String(h.id) === String(selectedHealer?.id);
                  const rawSpec = String(h.especialidad || "");
                  const name =
                    h.healerName ||
                    rawSpec.split("·")[0].trim() ||
                    t("Sanador", "Healer");
                  const specialty = rawSpec.includes("·")
                    ? rawSpec.split("·").slice(1).join("·").trim()
                    : h.healerName
                      ? rawSpec
                      : "";
                  const cardAvail = parseHealerAvailability(h.disponibilidad_horaria);
                  const hModRaw = String(h.modalidades || "ambas").toLowerCase();
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => {
                        const nextMod: "online" | "presencial" =
                          hModRaw === "presencial" ? "presencial" : "online";
                        const targetSched = getScheduleForModality(cardAvail, nextMod);
                        const curFecha = fv("fecha", todayKey());
                        const nextFecha = isDateAvailableForHealer(
                          curFecha,
                          cardAvail,
                          nextMod
                        )
                          ? curFecha
                          : getNextAvailableDateForHealer(
                              cardAvail,
                              curFecha,
                              nextMod
                            );
                        setForm((p) => ({
                          ...p,
                          healer: String(h.id),
                          fecha: nextFecha,
                          hora: targetSched.franjas[0] || ALL_HALF_HOUR_SLOTS[0],
                          modalidad: nextMod,
                        }));
                      }}
                      className={`flex w-full min-w-0 items-start gap-3 overflow-hidden rounded-2xl border-2 p-3 text-left transition ${
                        active
                          ? "border-[#0e32f0] bg-[#EEF2FF]/70"
                          : "border-transparent bg-[#EEF2FF]"
                      }`}
                    >
                      {h.imagen_url ? (
                        <img
                          src={h.imagen_url}
                          alt={name}
                          className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white"
                        />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-base font-bold text-white">
                          {name.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-bold text-espresso">
                            {name}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#4c0eb3]">
                            {t("Gratuita", "Free")}
                          </span>
                        </span>
                        {specialty && (
                          <span className="block truncate text-[11px] font-semibold text-[#4c0eb3]">
                            {specialty}
                          </span>
                        )}
                        <span className="mt-1 flex w-full min-w-0 items-start gap-1 text-[11px] font-medium leading-snug text-espresso/75">
                          <Clock className="mt-0.5 h-3 w-3 shrink-0 text-[#0e32f0]" />
                          <span className="min-w-0 flex-1 whitespace-normal break-words">
                            {formatAvailabilitySummary(cardAvail, isEs, hModRaw)}
                          </span>
                        </span>
                      </span>
                    </button>
                  );
                })}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 rounded-full bg-[#EEF2FF] p-1.5">
                    {([["cuidador", t("Para mí", "For me")], ["paciente", patientFirst], ["ambos", t("Ambos", "Both")]] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, para: id }))}
                        className={`truncate rounded-full py-2 text-xs font-bold ${
                          fv("para", "cuidador") === id
                            ? "bg-[#4c0eb3] text-white"
                            : "text-espresso/60"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#EEF2FF] p-1.5">
                    {([
                      ["online", "Online", allowsOnline],
                      ["presencial", t("En persona", "In person"), allowsPresencial],
                    ] as const).map(([id, label, enabled]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={!enabled}
                        onClick={() => {
                          const nextSched = getScheduleForModality(healerAvail, id);
                          const curFecha = fv("fecha", todayKey());
                          const validFecha = isDateAvailableForHealer(
                            curFecha,
                            healerAvail,
                            id
                          )
                            ? curFecha
                            : getNextAvailableDateForHealer(
                                healerAvail,
                                todayKey(),
                                id
                              );
                          setForm((p) => ({
                            ...p,
                            modalidad: id,
                            fecha: validFecha,
                            hora: nextSched.franjas[0] || ALL_HALF_HOUR_SLOTS[0],
                          }));
                        }}
                        className={`rounded-full py-2 text-xs font-bold transition ${
                          currentMod === id
                            ? "bg-[#4c0eb3] text-white"
                            : enabled
                              ? "text-espresso/60 hover:text-espresso"
                              : "cursor-not-allowed text-espresso/30 line-through"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="min-w-0 space-y-3">

              <Field
                label={t(
                  `Fecha ${currentMod === "presencial" ? "Presencial" : "Online"} (atiende: ${formatAvailabilityDays(healerAvail, true, currentMod)})`,
                  `${currentMod === "presencial" ? "In-person" : "Online"} date (available: ${formatAvailabilityDays(healerAvail, false, currentMod)})`
                )}
              >
                <DatePickerField
                  value={datePicked}
                  minDate={todayKey()}
                  isDateDisabled={(d) =>
                    !isDateAvailableForHealer(d, healerAvail, currentMod)
                  }
                  accent="teal"
                  isEs={isEs}
                  onChange={(val) => setForm((p) => ({ ...p, fecha: val }))}
                />

                {upcomingValidDates.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-espresso/45">
                      {t("Próximos días:", "Upcoming days:")}
                    </span>
                    {upcomingValidDates.map((dKey) => {
                      const activeDay = dKey === datePicked;
                      const lbl = new Date(`${dKey}T12:00:00`).toLocaleDateString(
                        isEs ? "es-ES" : "en-US",
                        { weekday: "short", day: "numeric", month: "short" }
                      );
                      return (
                        <button
                          key={dKey}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, fecha: dKey }))}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize transition ${
                            activeDay
                              ? "bg-[#0e32f0] text-white shadow-2xs"
                              : "bg-[#FAF8F5] text-espresso/75 hover:bg-[#EEF2FF]"
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!dayIsAvailable && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F2C6B6] bg-[#FFF5F0] px-3 py-2 text-xs text-espresso/80">
                    <span>
                      {t(
                        `En modalidad ${currentMod === "presencial" ? "Presencial" : "Online"} no atiende el día seleccionado.`,
                        `Not available for ${currentMod === "presencial" ? "In-person" : "Online"} sessions on this day.`
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, fecha: nextAvailableDate }))
                      }
                      className="rounded-full bg-[#0e32f0] px-3 py-1 text-[11px] font-bold text-white transition hover:brightness-105"
                    >
                      {t("Ir al próximo día disponible", "Next available day")}
                    </button>
                  </div>
                )}
              </Field>

              {dayIsAvailable ? (
                <Field
                  label={t(
                    `Horarios ${currentMod === "presencial" ? "Presenciales" : "Online"} disponibles`,
                    `Available ${currentMod === "presencial" ? "In-person" : "Online"} times`
                  )}
                >
                  <div className="flex flex-wrap gap-2">
                    {healerSlots.map((slot) => {
                      const occupied = isSlotOccupied(slot);
                      const active = !occupied && currentHourVal === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={occupied}
                          onClick={() => setForm((p) => ({ ...p, hora: slot }))}
                          className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                            occupied
                              ? "cursor-not-allowed bg-[#FAF8F5] text-espresso/35 line-through ring-1 ring-espresso/8"
                              : active
                                ? "bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] text-white shadow-sm"
                                : "bg-[#FAF8F5] text-espresso/75 hover:bg-[#EEF2FF]"
                          }`}
                        >
                          {slot}
                          {occupied ? ` · ${t("Ocupado", "Booked")}` : ""}
                        </button>
                      );
                    })}
                  </div>
                </Field>
              ) : (
                <div className="rounded-2xl border border-[#F2C6B6] bg-[#FFF5F0] px-3.5 py-2.5 text-xs font-semibold text-[#c42342]">
                  {t(
                    "No hay horarios disponibles porque el sanador no trabaja este día.",
                    "No time slots available because the healer does not work on this day."
                  )}
                </div>
              )}

              <Field
                label={t(
                  "Motivo o nota para el sanador (opcional)",
                  "Note for the healer (optional)"
                )}
              >
                <textarea
                  rows={2}
                  className={`${inputCls} resize-none`}
                  value={fv("notas")}
                  onChange={fs("notas")}
                  placeholder={t(
                    "Ej. Respiración, manejo de ansiedad, acompañamiento BAM...",
                    "E.g. Breathwork, anxiety relief, BAM support..."
                  )}
                />
              </Field>
                </div>
              </div>

              <PrimaryButton
                type="submit"
                disabled={submittingAction || !dayIsAvailable || !currentHourVal}
                color={TEAL}
              >
                {submittingAction
                  ? t("Reservando...", "Booking...")
                  : t("Confirmar reserva", "Confirm booking")}
              </PrimaryButton>
            </form>
          );
        })()}
      </Sheet>

      <Sheet open={sheet === "profile"} onClose={() => setSheet(null)} title={t("Mi foto y ficha de cuidador", "My photo & caregiver profile")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const chosenAvatar = fv("avatar_url");
            setDiary((prev) => ({ ...prev, _profile_avatar: chosenAvatar }));
            const ok = await runAction(
              "update_caregiver_profile",
              {
                nombre: fv("nombre") || user.nombre,
                telefono: fv("telefono"),
                relacion_familiar: fv("relacion"),
                nivel_experiencia: fv("nivel"),
                horarios_disponibles: fv("horarios"),
                areas_de_interes: fv("areas"),
                habitos_autocuidado: fv("habitos"),
                avatar_url: chosenAvatar,
              },
              t("Perfil actualizado con éxito", "Profile updated")
            );
            if (ok) setSheet(null);
          }}
        >
          {/* Selector visual de foto de perfil */}
          <div className="rounded-3xl bg-[#EEF2FF] p-4 text-center space-y-3 ring-1 ring-espresso/6">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-3xl font-extrabold text-white shadow-md ring-4 ring-white">
              {fv("avatar_url") ? (
                <img src={fv("avatar_url")} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                (fv("nombre") || firstName || "C").charAt(0)
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-extrabold text-white shadow-2xs transition hover:bg-[#380987] active:scale-95">
                <Camera className="h-3.5 w-3.5" />
                <span>{t("Subir mi foto", "Upload my photo")}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await resizeImageToAvatar(file);
                      setForm((p) => ({ ...p, avatar_url: dataUrl }));
                    } catch {
                      showToast(t("No se pudo procesar la imagen", "Could not process image"));
                    }
                  }}
                />
              </label>

              {fv("avatar_url") && (
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, avatar_url: "" }))}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-2 text-xs font-bold text-[#c42342] ring-1 ring-[#ec3657]/30 transition hover:bg-[#FDECEF]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("Usar inicial", "Use initial")}
                </button>
              )}
            </div>

            <div className="pt-1">
              <p className="text-[11px] font-bold text-espresso/55">
                {t("O elige un avatar de nuestra colección:", "Or pick an avatar from our collection:")}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2.5">
                {PRESET_AVATARS.map((av) => {
                  const selected = fv("avatar_url") === av.url;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, avatar_url: av.url }))}
                      className={`h-11 w-11 overflow-hidden rounded-full transition active:scale-95 ${selected
                          ? "ring-3 ring-[#0e32f0] scale-105 shadow-sm"
                          : "opacity-85 ring-2 ring-white hover:opacity-100"
                        }`}
                      title={isEs ? av.labelEs : av.labelEn}
                    >
                      <img src={av.url} alt={av.id} className="h-full w-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <Field label={t("Tu nombre", "Your name")}>
            <input required className={inputCls} value={fv("nombre", user.nombre || "")} onChange={fs("nombre")} />
          </Field>
          <Field label={t("Relación con la paciente", "Relationship with patient")}>
            <input className={inputCls} value={fv("relacion")} onChange={fs("relacion")} placeholder={t("Esposo, hija, amiga…", "Partner, daughter, friend…")} />
          </Field>
          <Field label={t("Experiencia como cuidador/a", "Caregiving experience")}>
            <select className={inputCls} value={fv("nivel")} onChange={fs("nivel")}>
              <option value="Inicial">{t("Inicial (primera vez)", "Beginner (first time)")}</option>
              <option value="Intermedio">{t("Intermedio", "Intermediate")}</option>
              <option value="Experimentado">{t("Experimentado", "Experienced")}</option>
            </select>
          </Field>
          <Field label={t("Horarios disponibles", "Available hours")}>
            <input className={inputCls} value={fv("horarios")} onChange={fs("horarios")} />
          </Field>
          <Field label={t("Áreas donde necesito apoyo", "Areas where I need support")}>
            <input className={inputCls} value={fv("areas")} onChange={fs("areas")} />
          </Field>
          <Field label={t("Mis hábitos de autocuidado", "My self-care habits")}>
            <textarea rows={2} className={inputCls} value={fv("habitos")} onChange={fs("habitos")} />
          </Field>
          <PrimaryButton type="submit" color={TEAL}>{t("Guardar cambios", "Save changes")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "password"} onClose={() => setSheet(null)} title={t("Cambiar contraseña", "Change password")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (fv("nueva") !== fv("repetir")) {
              showToast(t("Las contraseñas nuevas no coinciden", "The new passwords don't match"));
              return;
            }
            const ok = await runAction("change_password", { actual: fv("actual"), nueva: fv("nueva") }, t("Contraseña actualizada", "Password updated"));
            if (ok) setSheet(null);
          }}
        >
          <Field label={t("Contraseña actual", "Current password")}>
            <input required type="password" className={inputCls} value={fv("actual")} onChange={fs("actual")} />
          </Field>
          <Field label={t("Nueva contraseña", "New password")}>
            <input required type="password" className={inputCls} value={fv("nueva")} onChange={fs("nueva")} />
          </Field>
          <Field label={t("Repite la nueva contraseña", "Repeat new password")}>
            <input required type="password" className={inputCls} value={fv("repetir")} onChange={fs("repetir")} />
          </Field>
          <p className="text-xs text-espresso/55">{t("Debe incluir al menos una mayúscula y un número.", "It must include at least one capital letter and one number.")}</p>
          <PrimaryButton type="submit" color={TEAL}><KeyRound className="h-4 w-4" />{t("Actualizar contraseña", "Update password")}</PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "patient"} onClose={() => setSheet(null)} title={t("Vínculo con mi paciente", "Link with my patient")}>
        {patientInfo.linked && (
          <div className="mb-4 rounded-3xl bg-[#EEF2FF] p-4 text-sm text-espresso">
            <p className="font-bold">✓ {t("Vinculado con", "Linked with")} {patientInfo.nombre}</p>
            <p className="mt-1 text-xs text-espresso/65">{patientInfo.correo}</p>
          </div>
        )}
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await runAction("invite_patient", { nombre: fv("nombre"), correo: fv("correo"), etapa_actual: fv("etapa") }, t("Datos guardados e invitación lista", "Details saved and invitation ready"));
          }}
        >
          <p className="text-sm text-espresso/70">{t("Si tu paciente está sin energía, deja listos sus datos y envíale el enlace para activar su cuenta.", "If your patient is low on energy, set up her details and send her the link to activate her account.")}</p>
          <Field label={t("Nombre de la paciente", "Patient name")}>
            <input required className={inputCls} value={fv("nombre")} onChange={fs("nombre")} />
          </Field>
          <Field label={t("Correo de la paciente", "Patient email")}>
            <input required type="email" className={inputCls} value={fv("correo")} onChange={fs("correo")} />
          </Field>
          <Field label={t("Etapa", "Stage")}>
            <select className={inputCls} value={fv("etapa")} onChange={fs("etapa")}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>{isEs ? s.es : s.en}</option>
              ))}
            </select>
          </Field>
          <PrimaryButton type="submit" color={TEAL}>
            <Send className="h-4 w-4" />
            {t("Guardar y enviar por correo", "Save & send email")}
          </PrimaryButton>

          {fv("_inviteLink") && (
            <div className="rounded-2xl border border-[#25D366]/30 bg-[#F2FBF5] p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#1B6B38]">
                {t("✓ Invitación generada. También puedes enviarla por WhatsApp:", "✓ Invitation ready. You can also send it via WhatsApp:")}
              </p>
              <div className="flex flex-wrap gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    isEs
                      ? `Hola ${fv("nombre") || "querida"} 🤍 Dejé lista tu ficha en Love Heals Effect para acompañarte en tu proceso. Activa tu cuenta aquí: ${fv("_inviteLink")}`
                      : `Hi ${fv("nombre") || "dear"} 🤍 I set up your Love Heals Effect chart to support you on your journey. Activate your account here: ${fv("_inviteLink")}`
                  )}`}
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
              </div>
            </div>
          )}
        </form>
      </Sheet>

      <Sheet open={sheet === "contacts"} onClose={() => setSheet(null)} title={t("Contactos", "Contacts")}>
        <div className="space-y-2.5">
          {fp.contactos_personales.map((c: any, idx: number) => (
            <div key={idx} className="flex items-center gap-3 rounded-2xl bg-[#EEF2FF] px-4 py-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3EEFC] text-[#0e32f0]"><Phone className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-espresso">{c.nombre}</p>
                <p className="truncate text-xs text-espresso/60">{c.rol} · {c.telefono}</p>
              </div>
              <button type="button" onClick={() => runAction("delete_contact", { index: idx }, t("Contacto eliminado", "Removed"))} className="text-espresso/35 hover:text-[#c42342]" aria-label={t("Eliminar", "Delete")}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <form
          className="mt-4 space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction("add_contact", { nombre: fv("nombre"), rol: fv("rol"), telefono: fv("telefono") }, t("Contacto guardado", "Contact saved"));
            if (ok) setForm({ rol: "Oncólogo / Emergencia" });
          }}
        >
          <input required className={inputCls} placeholder={t("Nombre", "Name")} value={fv("nombre")} onChange={fs("nombre")} />
          <div className="grid grid-cols-2 gap-3">
            <input className={inputCls} placeholder={t("Rol", "Role")} value={fv("rol")} onChange={fs("rol")} />
            <input className={inputCls} placeholder={t("Teléfono", "Phone")} value={fv("telefono")} onChange={fs("telefono")} />
          </div>
          <PrimaryButton type="submit" color={TEAL}>
            <Plus className="h-4 w-4" />
            {t("Agregar contacto", "Add contact")}
          </PrimaryButton>
        </form>
      </Sheet>

      <Sheet open={sheet === "bitacora"} onClose={() => setSheet(null)} title={t("Agregar a la bitácora", "Add to journal")}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await runAction(
              "add_bitacora",
              {
                tipo: fv("tipo", "nota"),
                titulo: fv("titulo") || fv("relato").slice(0, 60),
                detalle: fv("detalle") || fv("relato"),
                fecha: fv("fecha", todayKey()),
                medico: fv("medico"),
                lugar: fv("lugar"),
                etiquetas: fv("etiquetas")
                  .split(",")
                  .map((x) => x.trim())
                  .filter(Boolean),
                origen: fv("origen") === "ia" ? "ia" : "cuidador",
              },
              t("Guardado en la bitácora de la paciente", "Saved to patient's journal")
            );
            if (ok) setSheet(null);
          }}
        >
          <div className="rounded-3xl bg-[#EEF2FF] p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#0e32f0]">
              <Sparkles className="h-3.5 w-3.5" />
              {t("Cuenta con tus palabras qué pasó y PONO lo organiza", "Describe what happened in your own words and PONO organizes it")}
            </p>
            <textarea
              rows={3}
              className={`${inputCls} mt-2`}
              value={fv("relato")}
              onChange={fs("relato")}
              placeholder={t("Ej. Hoy fuimos con el Dr. Lee, ajustó la dosis y por la tarde tuvo cansancio…", "E.g. Today we saw Dr. Lee, he adjusted the dose and she felt tired in the afternoon…")}
            />
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleVoice}
                className={`flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-bold ${recording ? "animate-pulse bg-[#c42342] text-white" : "bg-white text-[#0e32f0]"}`}
              >
                {recording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                {recording ? t("Detener", "Stop") : t("Dictar", "Dictate")}
              </button>
              <button
                type="button"
                disabled={organizing}
                onClick={organizeWithAI}
                className="flex items-center justify-center gap-2 rounded-full bg-[#0e32f0] py-2.5 text-xs font-bold text-white disabled:opacity-60"
              >
                <Sparkles className={`h-4 w-4 ${organizing ? "animate-spin" : ""}`} />
                {organizing ? t("Organizando…", "Organizing…") : t("Organizar con PONO", "Organize with PONO")}
              </button>
            </div>
          </div>
          <Field label={t("Título", "Title")}>
            <input className={inputCls} value={fv("titulo")} onChange={fs("titulo")} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Médico", "Doctor")}>
              <input className={inputCls} value={fv("medico")} onChange={fs("medico")} />
            </Field>
            <Field label={t("Fecha", "Date")}>
              <input type="date" className={inputCls} value={fv("fecha", todayKey())} onChange={fs("fecha")} />
            </Field>
          </div>
          <Field label={t("Detalle", "Details")}>
            <textarea rows={2} className={inputCls} value={fv("detalle")} onChange={fs("detalle")} />
          </Field>
          <PrimaryButton type="submit" color={TEAL}>{t("Guardar en bitácora", "Save to journal")}</PrimaryButton>
        </form>
      </Sheet>

      <SoporteSugerenciasSheet
        open={sheet === "help"}
        onClose={() => setSheet(null)}
        t={t}
        isEs={isEs}
        tickets={data?.tickets || []}
        accentColor={TEAL}
        onSubmitTicket={(payload) =>
          runAction(
            "create_ticket",
            payload,
            t("¡Gracias! Tu mensaje llegó al equipo.", "Thank you! Your message reached the team.")
          )
        }
      />

      <WelcomeGuideModal
        open={showWelcome}
        onClose={dismissWelcome}
        role="cuidador"
        userName={data?.user?.nombre || ""}
        patientName={patientFirst}
        isEs={isEs}
      />

      <MessengerChatHub
        rol="cuidador"
        isEs={isEs}
        onBookingAccepted={() => void fetchDashboard()}
      />
    </div>
  );
}

export function CuidadorDashboard() {
  return (
    <Suspense fallback={null}>
      <CuidadorDashboardInner />
    </Suspense>
  );
}
