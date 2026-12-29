"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Award,
  BookOpen,
  Check,
  ChevronDown,
  CloudRain,
  Copy,
  Eye,
  FileText,
  Hash,
  Heart,
  HelpCircle,
  History,
  Image as ImageIcon,
  Leaf,
  Loader2,
  MessageCircle,
  Moon,
  Paperclip,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  Waves,
  X,
} from "lucide-react";
import { STAGES, todayKey } from "@/components/paciente/types";
import { VentanaDiagnosticoModal } from "@/components/compartido/VentanaDiagnosticoModal";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import {
  clientLooksEnglish,
  clientLooksSpanish,
  translateTextsHybrid,
} from "@/lib/cliente-traductor";
import { extractHashtags, normalizeHashtag } from "@/lib/etiquetas-bienestar";
import type {
  PonoLivingMemory,
  PonoMatchedMemory,
  PonoNotebookMessage,
  PonoNotebookState,
  WellnessJournalNote,
} from "@/lib/cuaderno-pono";
import type { RichDocumentPage } from "@/lib/formato-documento-bilingue";

interface CuadernoMiCaminoProps {
  ficha: any;
  doctors: Array<{ name: string; count: number; rol?: string; telefono?: string }>;
  healerSessions?: any[];
  resources?: any[];
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: Record<string, any>) => void;
  openSheet: (name: string, initial?: Record<string, string>) => void;
  openConsult: (audience: "medico" | "sanador") => void;
  runAction: (
    action: string,
    payload?: any,
    successToast?: string,
    options?: any
  ) => Promise<any>;
  fmtDate: (d: string) => string;
  t: (es: string, en: string) => string;
  isEs: boolean;
  viewerRole?: "paciente" | "cuidador";
}

const CARD = "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(30, 25, 43,0.04),0_8px_24px_rgba(30, 25, 43,0.05)] ring-1 ring-[#1E192B]/[0.07]";

function getAccessibleDocUrl(doc: any, download = false): string {
  const raw = doc?.archivoRuta || "";
  if (!raw) return "";
  if (raw.startsWith("https://res.cloudinary.com/") || raw.startsWith("r2-private://")) {
    const name = doc.archivoNombre || doc.titulo || "documento";
    return `/api/documentos/cloud?url=${encodeURIComponent(raw)}&name=${encodeURIComponent(
      name
    )}${download ? "&download=1" : ""}`;
  }
  if (download && raw.startsWith("/api/documentos/")) return `${raw}?download=1`;
  return raw;
}

function getDocKind(doc: any) {
  const hint = `${doc?.mimeType || ""} ${doc?.archivoNombre || ""} ${doc?.archivoRuta || ""}`.toLowerCase();
  if (hint.includes("image/") || /\.(jpg|jpeg|png|webp|gif)/.test(hint)) {
    return { label: "IMG", tile: "bg-[#EEF2FF] text-[#4c0eb3]", Icon: ImageIcon, isImage: true, isPdf: false };
  }
  if (hint.includes("pdf") || /\.pdf/.test(hint)) {
    return { label: "PDF", tile: "bg-[#FDECEF] text-[#B83253]", Icon: FileText, isImage: false, isPdf: true };
  }
  return { label: "DOC", tile: "bg-[#EAF3FA] text-[#1F5F8B]", Icon: FileText, isImage: false, isPdf: false };
}

function renderInline(line: string) {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={idx} className="font-semibold text-[#1E192B]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = String(text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <div className="space-y-2 text-[14.5px] leading-[1.65] text-[#1E192B]/90">
      {lines.map((line, idx) => {
        const isBullet = /^[•\-*]\s+/.test(line);
        if (isBullet) {
          return (
            <div key={idx} className="flex items-start gap-2.5">
              <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-[#39B5BC] to-[#1E8A90]" />
              <span>{renderInline(line.replace(/^[•\-*]\s+/, ""))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function PonoAvatar({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const dims = size === "lg" ? "h-12 w-12" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const icon = size === "lg" ? "h-6 w-6" : "h-4 w-4";
  return (
    <span
      className={`flex ${dims} shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4DC3C9] via-[#0e32f0] to-[#4c0eb3] text-white shadow-[0_4px_12px_rgba(14, 50, 240,0.35)]`}
    >
      <Sparkles className={icon} />
    </span>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1">
      {[0, 150, 300].map((d) => (
        <span
          key={d}
          className="h-2 w-2 animate-bounce rounded-full bg-[#0e32f0]/70"
          style={{ animationDelay: `${d}ms` }}
        />
      ))}
    </span>
  );
}

function formatTime(iso: string, isEs: boolean) {
  try {
    return new Date(iso).toLocaleTimeString(isEs ? "es-ES" : "en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/** Iconos y colores de cada emoción (mismo lenguaje visual pastel de la app) */
const MOOD_VISUALS: Record<
  string,
  { Icon: React.ComponentType<{ className?: string }>; tile: string; dot: string }
> = {
  radiant: { Icon: Sun, tile: "bg-[#FFF4D6] text-[#B7791F]", dot: "#F0B429" },
  calm: { Icon: Leaf, tile: "bg-[#E3F6EC] text-[#1F8A5B]", dot: "#3CC48F" },
  grateful: { Icon: Heart, tile: "bg-[#FDECEF] text-[#c42342]", dot: "#ec3657" },
  tired: { Icon: Moon, tile: "bg-[#EEE8FF] text-[#5B35B5]", dot: "#7A4FD1" },
  anxious: { Icon: Waves, tile: "bg-[#E4F0FF] text-[#1F5FBF]", dot: "#2B7DE9" },
  sad: { Icon: CloudRain, tile: "bg-[#E9EEF5] text-[#4A5F80]", dot: "#5B7399" },
  default: { Icon: Sparkles, tile: "bg-[#EEF2FF] text-[#4c0eb3]", dot: "#4c0eb3" },
};
const moodVisual = (id?: string) => MOOD_VISUALS[id || ""] || MOOD_VISUALS.default;

export function CuadernoMiCamino({
  ficha,
  doctors,
  healerSessions = [],
  resources = [],
  todayHabits,
  updateDaily,
  openSheet,
  openConsult,
  runAction,
  fmtDate,
  t,
  isEs,
  viewerRole = "paciente",
}: CuadernoMiCaminoProps) {
  const [mobilePane, setMobilePane] = useState<"chat" | "sources" | "studio">("chat");
  const [diagnosticoModalOpen, setDiagnosticoModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [wellnessNotes, setWellnessNotes] = useState<WellnessJournalNote[]>(() =>
    Array.isArray(ficha?.bienestar_diario?._wellness_notes)
      ? ficha.bienestar_diario._wellness_notes
      : []
  );
  const [noteText, setNoteText] = useState("");
  const [noteMood, setNoteMood] = useState<string>("");
  const [noteTags, setNoteTags] = useState<string[]>([]);
  const [noteTagInput, setNoteTagInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [journalModal, setJournalModal] = useState<
    "none" | "uploads" | "notes" | "coaching" | "how_to"
  >("none");
  const [notesSearch, setNotesSearch] = useState("");
  const [notesMoodFilter, setNotesMoodFilter] = useState<string>("all");
  const [moodMenuOpen, setMoodMenuOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [inlineMoodFilter, setInlineMoodFilter] = useState<string>("all");
  const [inlineTagFilter, setInlineTagFilter] = useState<string>("all");

  // Estado tranquilo para acompañar la subida de una foto, recuerdo o archivo con historia y #etiquetas
  const [pendingUploadFile, setPendingUploadFile] = useState<File | null>(null);
  const [pendingUploadPreview, setPendingUploadPreview] = useState<string>("");
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadStory, setUploadStory] = useState("");
  const [uploadMood, setUploadMood] = useState("");
  const [uploadTags, setUploadTags] = useState<string[]>([]);
  const [uploadTagInput, setUploadTagInput] = useState("");
  const [docViewMode, setDocViewMode] = useState<"translated" | "original">("original");
  const [translatedDocCache, setTranslatedDocCache] = useState<
    Record<string, RichDocumentPage[]>
  >({});
  const [translatingDoc, setTranslatingDoc] = useState(false);
  const [translateDocError, setTranslateDocError] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [sourceQuery, setSourceQuery] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const propNotebookSig = useMemo(() => {
    const raw = ficha?.bienestar_diario?._pono_notebook;
    const ids = Array.isArray(raw?.mensajes)
      ? raw.mensajes.map((m: any) => m?.id || "").join("|")
      : "";
    return `${ficha?.id ?? ""}:${ids}:${raw?.memoriaViva?.updatedAt || ""}`;
  }, [ficha?.id, ficha?.bienestar_diario]);

  const initialNotebook = useMemo<PonoNotebookState>(() => {
    const raw = ficha?.bienestar_diario?._pono_notebook;
    return {
      memoriaViva: {
        identidadYDiagnostico: raw?.memoriaViva?.identidadYDiagnostico || "",
        procesoActual: raw?.memoriaViva?.procesoActual || "",
        avancesClave: Array.isArray(raw?.memoriaViva?.avancesClave) ? raw.memoriaViva.avancesClave : [],
        updatedAt: raw?.memoriaViva?.updatedAt || "",
      },
      mensajes: Array.isArray(raw?.mensajes) ? raw.mensajes : [],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propNotebookSig]);

  const [messages, setMessages] = useState<PonoNotebookMessage[]>(initialNotebook.mensajes);
  const [memory, setMemory] = useState<PonoLivingMemory>(initialNotebook.memoriaViva);
  const [localDocs, setLocalDocs] = useState<any[] | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const hasLocalChatUpdateRef = useRef(false);
  const lastAppliedSigRef = useRef<string>(propNotebookSig);

  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadingName, setUploadingName] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sincronizar desde `ficha` solo cuando cambia realmente el contenido en BD (nunca al alternar EN <-> ES)
  useEffect(() => {
    if (lastAppliedSigRef.current === propNotebookSig) return;
    lastAppliedSigRef.current = propNotebookSig;
    if (!hasLocalChatUpdateRef.current) {
      setMessages(initialNotebook.mensajes);
      setMemory(initialNotebook.memoriaViva);
    }
  }, [propNotebookSig, initialNotebook]);

  // Cargar el estado más reciente del cuaderno al montar la vista (ej. tras cambiar de pestaña y volver)
  useEffect(() => {
    let cancelled = false;
    const loadLatestNotebook = async () => {
      try {
        const res = await fetch(
          `/api/pono/cuaderno?lang=${isEs ? "es" : "en"}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        if (!cancelled && res.ok && json?.ok && json.notebook) {
          setMessages(
            Array.isArray(json.notebook.mensajes) ? json.notebook.mensajes : []
          );
          if (json.notebook.memoriaViva) {
            setMemory(json.notebook.memoriaViva);
          }
          if (Array.isArray(json.wellnessNotes)) {
            setWellnessNotes(json.wellnessNotes);
          }
        }
      } catch {
        // Mantiene el estado inicial disponible en ficha
      }
    };
    void loadLatestNotebook();
    return () => {
      cancelled = true;
    };
    // Solo al montar o cambiar de paciente; el cambio de idioma se resuelve en memoria sin reiniciar el chat
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ficha?.id]);

  const propDocsIdsSig = useMemo(() => {
    const list = Array.isArray(ficha?.documentos_oncologo)
      ? ficha.documentos_oncologo
      : [];
    return list.map((d: any) => d?.id ?? d?.archivoStorageName ?? "").join("|");
  }, [ficha?.documentos_oncologo]);

  const prevDocsIdsSigRef = useRef<string>(propDocsIdsSig);
  useEffect(() => {
    if (prevDocsIdsSigRef.current !== propDocsIdsSig) {
      prevDocsIdsSigRef.current = propDocsIdsSig;
      setLocalDocs(null);
    }
  }, [propDocsIdsSig]);

  const activeLang: "en" | "es" = isEs ? "es" : "en";

  useEffect(() => {
    if (!previewDoc) return;
    const docLang = previewDoc.idioma_origen;
    if (docLang && docLang !== activeLang) {
      setDocViewMode("translated");
    } else {
      setDocViewMode("original");
    }
    setTranslateDocError(null);
  }, [previewDoc, activeLang]);

  useEffect(() => {
    if (!previewDoc || docViewMode !== "translated") return;
    const cacheKey = `${previewDoc.id ?? previewDoc.archivoRuta ?? previewDoc.titulo}:${activeLang}`;
    if (translatedDocCache[cacheKey]) return;

    let cancelled = false;
    setTranslatingDoc(true);
    setTranslateDocError(null);
    fetch("/api/documentos/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        archivoRuta: previewDoc.archivoRuta,
        archivoNombre: previewDoc.archivoNombre,
        titulo: previewDoc.titulo,
        mimeType: previewDoc.mimeType,
        targetLang: activeLang,
      }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json?.ok && Array.isArray(json.pages)) {
          setTranslatedDocCache((prev) => ({
            ...prev,
            [cacheKey]: json.pages,
          }));
        } else {
          setTranslateDocError(
            json?.error ||
              t("No se pudo traducir el documento.", "Could not translate document.")
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTranslateDocError(
            t("No se pudo traducir el documento.", "Could not translate document.")
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTranslatingDoc(false);
      });

    return () => {
      cancelled = true;
    };
  }, [previewDoc, docViewMode, activeLang, translatedDocCache, t]);

  // Mensajes traducidos instantáneamente al idioma activo sin reiniciar ni perder la conversación
  const syncLocalizedMessages = useMemo<PonoNotebookMessage[]>(() => {
    return messages.map((m) => {
      const stored = m?.traducciones?.[activeLang];
      if (typeof stored === "string" && stored.trim()) {
        return { ...m, text: stored };
      }
      return m;
    });
  }, [messages, activeLang]);

  const [fallbackTrMap, setFallbackTrMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const pending = messages.filter((m) => {
      if (m?.traducciones?.[activeLang]?.trim()) return false;
      const key = `${activeLang}:${m.id}`;
      if (fallbackTrMap[key]) return false;
      const txt = (m.text || "").trim();
      if (txt.length < 2) return false;
      return activeLang === "en"
        ? clientLooksSpanish(txt)
        : clientLooksEnglish(txt) && !clientLooksSpanish(txt);
    });

    if (pending.length === 0) return;

    const srcLang: "en" | "es" = activeLang === "en" ? "es" : "en";
    translateTextsHybrid(
      pending.map((m) => m.text),
      activeLang,
      srcLang
    )
      .then((solved) => {
        if (cancelled) return;
        setFallbackTrMap((prev) => {
          const next = { ...prev };
          pending.forEach((m, idx) => {
            const tr = (solved[idx] || "").trim();
            if (tr) next[`${activeLang}:${m.id}`] = tr;
          });
          return next;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [messages, activeLang, fallbackTrMap]);

  const displayMessages = useMemo<PonoNotebookMessage[]>(() => {
    return syncLocalizedMessages.map((m) => {
      if (m?.traducciones?.[activeLang]?.trim()) return m;
      const cached = fallbackTrMap[`${activeLang}:${m.id}`];
      return cached ? { ...m, text: cached } : m;
    });
  }, [syncLocalizedMessages, activeLang, fallbackTrMap]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending]);

  // Autoajuste de altura del cuadro de texto
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(160, el.scrollHeight)}px`;
  }, [input]);

  const docs: any[] = useMemo(() => {
    const baseList =
      localDocs ??
      (Array.isArray(ficha?.documentos_oncologo) ? ficha.documentos_oncologo : []);
    return baseList.map((d: any) => {
      const tr = d?.traducciones?.[activeLang];
      if (!tr || typeof tr !== "object") return d;
      return {
        ...d,
        titulo: typeof tr.titulo === "string" && tr.titulo.trim() ? tr.titulo : d.titulo,
        tipo: typeof tr.tipo === "string" && tr.tipo.trim() ? tr.tipo : d.tipo,
        notas: typeof tr.notas === "string" ? tr.notas : d.notas,
        resumenExtraido:
          typeof tr.resumenExtraido === "string" && tr.resumenExtraido.trim()
            ? tr.resumenExtraido
            : d.resumenExtraido,
        hallazgosClave: Array.isArray(tr.hallazgosClave)
          ? tr.hallazgosClave
          : d.hallazgosClave,
      };
    });
  }, [localDocs, ficha?.documentos_oncologo, activeLang]);
  const meds: any[] = Array.isArray(ficha?.medicamentos_y_horarios) ? ficha.medicamentos_y_horarios : [];

  const filteredDocs = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    const indexed = docs.map((d, idx) => ({ d, idx }));
    if (!q) return indexed;
    return indexed.filter(({ d }) =>
      [
        d.titulo,
        d.archivoNombre,
        d.tipo,
        d.notas,
        d.resumenExtraido,
        ...(Array.isArray(d.etiquetas) ? d.etiquetas : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [docs, sourceQuery]);

  const allUserHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of docs) {
      for (const tag of extractHashtags(`${d.notas || ""} ${d.titulo || ""}`, d.etiquetas)) {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    }
    for (const n of wellnessNotes) {
      for (const tag of extractHashtags(n.text, n.tags)) {
        counts.set(tag, (counts.get(tag) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [docs, wellnessNotes]);

  const stageObj = STAGES.find((s) => s.id === ficha?.etapa_actual) || STAGES[0];
  const canDownloadReports = viewerRole !== "cuidador";
  const stageLabel = isEs ? stageObj.es : stageObj.en;
  const firstName = String(ficha?.nombre_paciente || "").split(" ")[0] || t("Paciente", "Patient");

  const report15d = useMemo(
    () =>
      buildPono15DayReport({
        ficha,
        timeline: Array.isArray(ficha?.bitacora_clinica) ? ficha.bitacora_clinica : [],
        healerSessions,
        resources,
        isEs,
      }),
    [ficha, healerSessions, resources, isEs]
  );

  const latestHealerNote = report15d.healerNotes[0] || null;
  const totalActiveSources = docs.length + report15d.healerNotes.length + (ficha?.historia_medica ? 1 : 0);

  const isMedFullyTaken = (m: any, idx: number) => {
    const mid = m.id ?? idx;
    const horarios: string[] =
      Array.isArray(m.horarios) && m.horarios.length > 0 ? m.horarios : [m.horario || "08:00 AM"];
    if (horarios.length <= 1) return Boolean(todayHabits[`med-${mid}-0`] ?? todayHabits[`med-${mid}`]);
    return horarios.every((_, dIdx) => Boolean(todayHabits[`med-${mid}-${dIdx}`]));
  };
  const takenToday = meds.filter((m, idx) => isMedFullyTaken(m, idx)).length;

  const handleSaveDiagnostico = async (vals: {
    etapa_actual: string;
    historia_medica: string;
    alergias: string;
    datos_nutricionales: string;
  }) => {
    if (vals.etapa_actual !== ficha.etapa_actual) {
      await runAction("update_stage", { etapa_actual: vals.etapa_actual }, "", { refetch: false });
    }
    const ok = await runAction(
      "update_medical_info",
      {
        historia_medica: vals.historia_medica,
        alergias: vals.alergias,
        datos_nutricionales: vals.datos_nutricionales,
      },
      t("Diagnóstico guardado", "Diagnosis saved")
    );
    return Boolean(ok);
  };

  const pushAssistantError = (text: string) =>
    setMessages((prev) => [
      ...prev,
      { id: `err-${Date.now()}`, role: "assistant", text, createdAt: new Date().toISOString() },
    ]);

  const sendMessage = async (rawText?: string) => {
    const text = String(rawText ?? input).trim();
    if (!text || sending) return;

    setInput("");
    setSending(true);
    setMobilePane("chat");
    hasLocalChatUpdateRef.current = true;
    setMessages((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, role: "user", text, createdAt: new Date().toISOString() },
    ]);

    try {
      const res = await fetch("/api/pono/cuaderno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", message: text, today: todayKey(), lang: isEs ? "es" : "en" }),
      });
      const json = await res.json();
      if (res.ok && json?.ok && json.notebook) {
        setMessages(json.notebook.mensajes || []);
        setMemory(json.notebook.memoriaViva || memory);
      } else {
        pushAssistantError(
          json?.error ||
            t("No pude procesar tu mensaje en este momento. Intenta de nuevo.", "Could not process your message. Please try again.")
        );
      }
    } catch {
      pushAssistantError(t("Hubo un problema de conexión. Intenta nuevamente.", "Connection error. Please try again."));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const handleClearChat = async () => {
    setConfirmClear(false);
    hasLocalChatUpdateRef.current = true;
    setMessages([]);
    try {
      await fetch("/api/pono/cuaderno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_chat", lang: isEs ? "es" : "en" }),
      });
    } catch {
      // ignore
    }
  };

  const handleCancelUpload = () => {
    xhrRef.current?.abort();
    xhrRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
    setUploadingDoc(false);
    setUploadPct(0);
    setUploadingName("");
  };

  const SUGGESTED_HASHTAGS = isEs
    ? ["#flores", "#familia", "#regalo", "#momentocompartido", "#gratitud", "#celebracion", "#meditacion", "#logro"]
    : ["#flowers", "#family", "#gift", "#sharedmoment", "#gratitude", "#celebration", "#meditation", "#win"];

  const clearPendingUpload = () => {
    if (pendingUploadPreview) URL.revokeObjectURL(pendingUploadPreview);
    setPendingUploadFile(null);
    setPendingUploadPreview("");
    setUploadTitle("");
    setUploadStory("");
    setUploadMood("");
    setUploadTags([]);
    setUploadTagInput("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const prepareFileUpload = (file: File) => {
    if (uploadingDoc) return;
    setUploadError(null);
    if (pendingUploadPreview) URL.revokeObjectURL(pendingUploadPreview);
    const isImg =
      file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
    const preview = isImg ? URL.createObjectURL(file) : "";
    const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
    setPendingUploadFile(file);
    setPendingUploadPreview(preview);
    setUploadTitle(cleanTitle || file.name);
    setUploadStory("");
    setUploadMood("grateful");
    setUploadTags([]);
    setUploadTagInput("");
  };

  const uploadFile = async (
    file: File,
    meta?: {
      titulo?: string;
      notas?: string;
      etiquetas?: string[];
      estadoAnimo?: string;
      estadoAnimoLabel?: string;
    }
  ) => {
    if (uploadingDoc) return;
    setUploadError(null);
    setUploadingDoc(true);
    setUploadPct(6);
    setUploadingName(meta?.titulo || file.name);

    try {
      const uploadedData = await new Promise<any>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        const fd = new FormData();
        fd.append("file", file);
        fd.append("lang", isEs ? "es" : "en");
        xhr.open("POST", "/api/documentos/upload");
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) setUploadPct(Math.min(88, Math.max(8, Math.round((ev.loaded / ev.total) * 85))));
        };
        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || "{}");
            if (xhr.status >= 200 && xhr.status < 300 && parsed?.ok) resolve(parsed);
            else reject(new Error(parsed?.error || "Error al subir el documento"));
          } catch {
            reject(new Error("Respuesta inválida del servidor"));
          }
        };
        xhr.onerror = () => reject(new Error("Error de red al subir el archivo"));
        xhr.onabort = () => reject(new Error("__ABORTED__"));
        xhr.send(fd);
      });

      setUploadPct(95);
      const cleanTitle =
        (meta?.titulo || "").trim() ||
        file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
      const finalTags = extractHashtags(
        `${meta?.notas || ""} ${cleanTitle}`,
        meta?.etiquetas || []
      );
      const regRes = await fetch("/api/pono/cuaderno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register_uploaded_doc",
          today: todayKey(),
          lang: isEs ? "es" : "en",
          doc: {
            titulo: cleanTitle || file.name,
            tipo:
              uploadedData.categoriaOrigen === "sanador"
                ? t("Guía / Nota de Sanador", "Healer Note")
                : t("Recuerdo / Archivo Personal", "Personal Memory / File"),
            fecha: todayKey(),
            notas: meta?.notas || "",
            etiquetas: finalTags,
            estadoAnimo: meta?.estadoAnimo || "",
            estadoAnimoLabel: meta?.estadoAnimoLabel || "",
            archivoNombre: uploadedData.archivoNombre || file.name,
            archivoStorageName: uploadedData.archivoStorageName || "",
            archivoRuta: uploadedData.archivoRuta || "",
            mimeType: uploadedData.mimeType || file.type,
            sizeBytes: uploadedData.sizeBytes || file.size,
            resumenExtraido: uploadedData.resumenExtraido || "",
            hallazgosClave: uploadedData.hallazgosClave || [],
            categoriaOrigen: uploadedData.categoriaOrigen || "medico",
          },
        }),
      });
      const regJson = await regRes.json();
      if (!regRes.ok || !regJson?.ok) throw new Error(regJson?.error || "No se pudo registrar el recuerdo");
      if (Array.isArray(regJson.docs)) setLocalDocs(regJson.docs);
      if (regJson.notebook) {
        hasLocalChatUpdateRef.current = true;
        setMessages(regJson.notebook.mensajes || []);
        setMemory(regJson.notebook.memoriaViva || memory);
      }
      setMobilePane("chat");
    } catch (err: any) {
      if (err?.message !== "__ABORTED__") {
        setUploadError(err?.message || t("No se pudo subir el archivo.", "Could not upload file."));
      }
    } finally {
      xhrRef.current = null;
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploadingDoc(false);
      setUploadPct(0);
      setUploadingName("");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) prepareFileUpload(file);
  };

  const dragHandlers = {
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (!dragOver) setDragOver(true);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (e.currentTarget === e.target) setDragOver(false);
    },
    onDrop: handleDrop,
  };

  const handleDeleteDoc = async (idx: number) => {
    setLocalDocs(docs.filter((_, i) => i !== idx));
    await runAction("delete_document", { index: idx }, t("Fuente eliminada", "Source removed"));
  };

  const copyReply = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\*\*/g, ""));
      setCopiedMsgId(id);
      setTimeout(() => setCopiedMsgId(null), 1800);
    } catch {
      // ignore
    }
  };

  const userAvatarUrl: string =
    typeof ficha?.bienestar_diario?._profile_avatar === "string"
      ? ficha.bienestar_diario._profile_avatar
      : "";

  const WELLNESS_MOODS = [
    {
      id: "radiant",
      es: "Radiante",
      en: "Radiant",
      promptEs: "¿Qué alegría, logro o momento luminoso quieres guardar hoy?",
      promptEn: "What joy, win, or bright moment would you like to keep today?",
      card: "from-white to-[#FFFCF2] ring-[#F0B429]/25",
      badge: "bg-[#FFF4D6] text-[#9C6514]",
      activeChip: "bg-[#FFF4D6] text-[#9C6514] ring-2 ring-[#F0B429]/55 shadow-2xs",
    },
    {
      id: "calm",
      es: "En calma",
      en: "Calm",
      promptEs: "¿Qué te está dando paz, serenidad o equilibrio en este momento?",
      promptEn: "What is bringing you peace, serenity, or balance right now?",
      card: "from-white to-[#F6FCF9] ring-[#3CC48F]/25",
      badge: "bg-[#E3F6EC] text-[#1A7F53]",
      activeChip: "bg-[#E3F6EC] text-[#1A7F53] ring-2 ring-[#3CC48F]/50 shadow-2xs",
    },
    {
      id: "grateful",
      es: "Agradecida",
      en: "Grateful",
      promptEs: "¿Por qué persona, gesto o instante sientes gratitud hoy?",
      promptEn: "What person, gesture, or moment are you grateful for today?",
      card: "from-white to-[#FFF8FA] ring-[#ec3657]/20",
      badge: "bg-[#FDECEF] text-[#c42342]",
      activeChip: "bg-[#FDECEF] text-[#c42342] ring-2 ring-[#ec3657]/45 shadow-2xs",
    },
    {
      id: "tired",
      es: "Cansada",
      en: "Tired",
      promptEs: "¿Cómo se siente tu cuerpo hoy y qué descanso necesita?",
      promptEn: "How does your body feel today and what rest does it need?",
      card: "from-white to-[#FAF8FF] ring-[#7A4FD1]/20",
      badge: "bg-[#EEE8FF] text-[#5B35B5]",
      activeChip: "bg-[#EEE8FF] text-[#5B35B5] ring-2 ring-[#7A4FD1]/45 shadow-2xs",
    },
    {
      id: "anxious",
      es: "Ansiosa",
      en: "Anxious",
      promptEs: "Suelta aquí lo que te inquieta hoy; ponerlo en palabras ayuda a calmarlo.",
      promptEn: "Release what feels heavy or uncertain today; putting it into words brings calm.",
      card: "from-white to-[#F6FAFF] ring-[#2B7DE9]/20",
      badge: "bg-[#E4F0FF] text-[#1F5FBF]",
      activeChip: "bg-[#E4F0FF] text-[#1F5FBF] ring-2 ring-[#2B7DE9]/45 shadow-2xs",
    },
    {
      id: "sad",
      es: "Sensible",
      en: "Tender",
      promptEs: "Este es tu espacio seguro. ¿Qué emoción necesitas desahogar o abrazar hoy?",
      promptEn: "This is your safe space. What feeling do you need to release or hold gently today?",
      card: "from-white to-[#F7F9FC] ring-[#5B7399]/20",
      badge: "bg-[#E9EEF5] text-[#4A5F80]",
      activeChip: "bg-[#E9EEF5] text-[#4A5F80] ring-2 ring-[#5B7399]/45 shadow-2xs",
    },
  ];

  const getMoodTheme = (moodId?: string) =>
    WELLNESS_MOODS.find((m) => m.id === moodId) || {
      id: "default",
      es: "Reflexión",
      en: "Reflection",
      promptEs: "Escribe libremente cómo te sientes, tus aprendizajes o un recuerdo especial…",
      promptEn: "Write freely about how you feel, your insights, or a meaningful memory…",
      card: "from-white to-[#FCFBF9] ring-[#1E192B]/[0.08]",
      badge: "bg-[#EEF2FF] text-[#4c0eb3]",
      activeChip: "bg-[#EEF2FF] text-[#4c0eb3] ring-2 ring-[#4c0eb3]/35",
    };

  const cleanMoodText = (raw?: string) =>
    String(raw || "")
      .replace(/^[^\p{L}\p{N}]+/u, "")
      .trim();

  const addTagToList = (
    raw: string,
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    const tag = normalizeHashtag(raw);
    if (!tag || current.includes(tag)) return;
    setter([...current, tag].slice(0, 8));
  };

  const handleSaveWellnessNote = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = noteText.trim();
    if (!text || savingNote) return;
    setSavingNote(true);
    try {
      const moodObj = WELLNESS_MOODS.find((m) => m.id === noteMood);
      const moodLabel = moodObj ? (isEs ? moodObj.es : moodObj.en) : "";
      const pendingTyped = noteTagInput.trim() ? [normalizeHashtag(noteTagInput)] : [];
      const finalTags = extractHashtags(text, [...noteTags, ...pendingTyped]);
      const res = await fetch("/api/pono/cuaderno", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_wellness_note",
          text,
          mood: noteMood,
          moodLabel,
          tags: finalTags,
          today: todayKey(),
          lang: isEs ? "es" : "en",
        }),
      });
      const json = await res.json();
      if (res.ok && json?.ok && Array.isArray(json.wellnessNotes)) {
        setWellnessNotes(json.wellnessNotes);
        setNoteText("");
        setNoteMood("");
        setNoteTags([]);
        setNoteTagInput("");
        setComposeOpen(false);
      }
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteWellnessNote = async (noteId: string) => {
    setWellnessNotes((prev) => prev.filter((n) => n.id !== noteId));
    await fetch("/api/pono/cuaderno", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete_wellness_note",
        noteId,
        lang: isEs ? "es" : "en",
      }),
    }).catch(() => {});
  };

  const isCaregiver = viewerRole === "cuidador";
  const quickPrompts = [
    {
      Icon: BookOpen,
      tone: "text-[#4c0eb3] bg-[#EEF2FF]",
      highlight: false,
      label: t("Mi diario de hoy", "My journal for today"),
      text: isCaregiver
        ? t(
            `Resume mis notas y cómo ha estado ${firstName} en el diario de hoy.`,
            `Summarize my notes and how ${firstName} has been in today's journal.`
          )
        : t(
            "Ayúdame a reflexionar sobre mi diario de hoy y cómo me he sentido.",
            "Help me reflect on my journal for today and how I've been feeling."
          ),
    },
    {
      Icon: Award,
      tone: "text-[#0e32f0] bg-[#E5F6EC]",
      highlight: false,
      label: t("Mis logros", "My achievements"),
      text: t(
        "Recuérdame mis logros recientes de bienestar (hidratación, descanso, rutinas y notas positivas).",
        "Remind me of my recent wellness achievements (hydration, sleep, routines, and positive notes)."
      ),
    },
    {
      Icon: Sparkles,
      tone: "text-white bg-[#7A4FD1]",
      highlight: true,
      label: t("Sugerencia de autocuidado", "Self-care suggestion"),
      text: t(
        "Sugiéreme un recurso de autocuidado de LHE Resources acorde a cómo me siento hoy.",
        "Suggest a self-care resource from LHE Resources based on how I feel today."
      ),
    },
    {
      Icon: Quote,
      tone: "text-[#c42342] bg-[#FDECEF]",
      highlight: false,
      label: t("Mi afirmación", "My affirmation"),
      text: t(
        "Crea una afirmación positiva breve usando mis propias palabras y notas del diario.",
        "Create a short positive affirmation using my own words and journal notes."
      ),
    },
  ];

  const diagnosisSummary = ficha?.historia_medica || memory.identidadYDiagnostico || "";

  /* ----------------------------- Subcomponentes ----------------------------- */

  const MobileTab = ({
    id,
    label,
    Icon,
    count,
  }: {
    id: "chat" | "sources" | "studio";
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }) => {
    const active = mobilePane === id;
    return (
      <button
        type="button"
        onClick={() => setMobilePane(id)}
        className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-bold transition-all ${
          active ? "bg-[#4c0eb3] text-white shadow-md" : "text-[#1E192B]/60 hover:text-[#1E192B]"
        }`}
      >
        <Icon className="h-3.5 w-3.5" />
        {label}
        {typeof count === "number" && (
          <span
            className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20" : "bg-[#1E192B]/[0.07]"}`}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  const PanelHeader = ({
    Icon,
    title,
    subtitle,
    tone,
    children,
  }: {
    Icon: React.ComponentType<{ className?: string }>;
    title: string;
    subtitle?: string;
    tone: string;
    children?: React.ReactNode;
  }) => (
    <div className="flex items-center justify-between gap-2 border-b border-[#1E192B]/[0.06] px-4 py-3.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#1E192B]">{title}</p>
          {subtitle && <p className="truncate text-[11px] text-[#1E192B]/50">{subtitle}</p>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </div>
  );

  const IconBtn = ({
    onClick,
    title,
    children,
    className = "",
  }: {
    onClick: () => void;
    title: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`flex h-8 w-8 items-center justify-center rounded-xl text-[#1E192B]/50 transition hover:bg-[#F4F1EC] hover:text-[#1E192B] ${className}`}
    >
      {children}
    </button>
  );

  /* --------------------------------- Render --------------------------------- */

  return (
    <main className="mt-2 flex flex-col font-sans text-[#1E192B] lg:h-[calc(100vh-190px)] lg:min-h-[480px] lg:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) prepareFileUpload(f);
        }}
      />

      {/* Selector móvil */}
      <div className="mb-3 flex items-center gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-[#1E192B]/[0.08] lg:hidden">
        <MobileTab id="chat" label="AI Pono" Icon={MessageCircle} />
        <MobileTab
          id="studio"
          label={t("Mi diario y recuerdos", "My diary & memories")}
          Icon={BookOpen}
          count={wellnessNotes.length + docs.length}
        />
      </div>

      {/* Distribución 50 / 50 en escritorio */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ================= BLOQUE 2 (50%): AI PONO ================= */}
        <section
          {...dragHandlers}
          className={`${CARD} relative flex min-h-0 flex-col overflow-hidden ${
            mobilePane === "chat" ? "flex min-h-[70vh]" : "hidden lg:flex"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E192B]/[0.06] px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <PonoAvatar />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[15px] font-bold text-[#1E192B]">
                    {t(`Diario de ${firstName}`, `${firstName}'s Notebook`)}
                  </h2>
                  <span className="hidden rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#4c0eb3] sm:inline">
                    {stageLabel}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 truncate text-[11px] text-[#1E192B]/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3CC48F]" />
                  {t(
                    `Pono conectado a ${totalActiveSources + wellnessNotes.length} fuentes`,
                    `Pono connected to ${totalActiveSources + wellnessNotes.length} sources`
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setJournalModal("how_to")}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1.5 text-[11px] font-bold text-[#4c0eb3] transition hover:bg-[#DBE4FF]"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {t("¿Cómo usar mi diario?", "How to use my wellness journal?")}
                </span>
              </button>

              {displayMessages.length > 0 &&
                (confirmClear ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#1E192B]/60 hover:bg-[#F4F1EC]"
                    >
                      {t("No", "No")}
                    </button>
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="rounded-full bg-[#c42342] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#4c0eb3]"
                    >
                      {t("Sí, limpiar", "Yes, clear")}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    title={t("Limpia la conversación; tus notas se conservan", "Clears chat; notes are kept")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#1E192B]/55 ring-1 ring-[#1E192B]/10 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto bg-gradient-to-b from-white to-[#FCFBF9] px-4 py-5 sm:px-7">
            <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col">
              {displayMessages.length === 0 ? (
                <div className="my-auto animate-fade-in py-4 text-center">
                  <div className="flex justify-center">
                    <PonoAvatar size="lg" />
                  </div>
                  <h3 className="mx-auto mt-4 max-w-lg text-[22px] font-bold leading-tight tracking-tight text-[#1E192B] sm:text-[25px]">
                    {isCaregiver
                      ? t(`¿Qué te gustaría compartir sobre ${firstName}?`, `What would you like to share about ${firstName}?`)
                      : t(`Hola ${firstName}, ¿qué te gustaría compartir?`, `Hi ${firstName}, what would you like to share?`)}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#1E192B]/55 sm:text-sm">
                    {t(
                      "Interactúo con tus notas del diario, tus archivos, LHE Resources y las notas de tus sanadores para acompañarte cada día.",
                      "I connect with your journal notes, uploads, LHE Resources, and healer notes to support your daily wellbeing."
                    )}
                  </p>

                  <div className="mx-auto mt-6 grid max-w-xl grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                    {quickPrompts.map(({ Icon, tone, highlight, label, text }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => void sendMessage(text)}
                        className={`group flex items-center gap-3 rounded-2xl p-3.5 transition hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(30,25,43,0.08)] ${
                          highlight
                            ? "bg-gradient-to-r from-[#7A4FD1] to-[#5B35B5] text-white shadow-sm ring-1 ring-[#7A4FD1]"
                            : "bg-white ring-1 ring-[#1E192B]/[0.08] hover:ring-[#0e32f0]/30"
                        }`}
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex-1">
                          <span
                            className={`block text-[13px] font-bold leading-snug ${
                              highlight ? "text-white" : "text-[#1E192B]"
                            }`}
                          >
                            {label}
                          </span>
                          {highlight && (
                            <span className="block text-[10px] font-semibold text-white/80">
                              {t("Conectado a LHE Resources", "Connected to LHE Resources")}
                            </span>
                          )}
                        </span>
                        <ArrowUpRight
                          className={`h-4 w-4 shrink-0 transition ${
                            highlight ? "text-white/80" : "text-[#1E192B]/25 group-hover:text-[#0e32f0]"
                          }`}
                        />
                      </button>
                    ))}
                  </div>

                  {allUserHashtags.length > 0 && (
                    <div className="mx-auto mt-5 max-w-xl">
                      <p className="text-[11px] font-bold text-[#1E192B]/45">
                        {t(
                          "Toca una etiqueta para que Pono te traiga esos momentos:",
                          "Tap a hashtag for Pono to bring back those moments:"
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                        {allUserHashtags.slice(0, 8).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() =>
                              void sendMessage(
                                t(
                                  `Muéstrame mis recuerdos, fotos y notas guardadas con ${tag}`,
                                  `Show me my memories, photos, and notes saved with ${tag}`
                                )
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-[#F4F1FF] px-3 py-1 text-xs font-bold text-[#4c0eb3] ring-1 ring-[#4c0eb3]/15 transition hover:bg-[#E7E0FF]"
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {displayMessages.map((msg) =>
                    msg.role === "user" ? (
                      <div key={msg.id} className="flex animate-fade-in flex-col items-end gap-1">
                        {msg.authorRole && (
                          <span className="pr-1 text-[10px] font-bold text-[#1E192B]/45">
                            {msg.authorRole === "cuidador"
                              ? t("Cuidador", "Caregiver")
                              : t("Paciente", "Patient")}
                            {msg.authorName ? ` · ${msg.authorName.split(" ")[0]}` : ""}
                          </span>
                        )}
                        <div className="max-w-[82%] whitespace-pre-wrap rounded-[22px] rounded-br-md bg-gradient-to-br from-[#2E2420] to-[#1E192B] px-4 py-2.5 text-[14.5px] leading-relaxed text-white shadow-sm">
                          {msg.text}
                        </div>
                        <span className="pr-1 text-[10px] text-[#1E192B]/35">{formatTime(msg.createdAt, isEs)}</span>
                      </div>
                    ) : (
                      <div key={msg.id} className="flex animate-fade-in items-start gap-3">
                        <PonoAvatar size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="rounded-[22px] rounded-tl-md bg-white px-4 py-3.5 ring-1 ring-[#1E192B]/[0.07]">
                            <FormattedMessageText text={msg.text} />

                            {/* Tarjetas visuales de recuerdos (fotos de flores/familia/regalos y notas del diario) */}
                            {Array.isArray(msg.matchedMemories) && msg.matchedMemories.length > 0 && (
                              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#1E192B]/[0.06] pt-3 sm:grid-cols-2">
                                {msg.matchedMemories.map((mem: PonoMatchedMemory) => {
                                  const imgUrl =
                                    mem.kind === "file" && mem.isImage && mem.archivoRuta
                                      ? getAccessibleDocUrl({
                                          archivoRuta: mem.archivoRuta,
                                          archivoNombre: mem.title,
                                        })
                                      : "";
                                  const vis = moodVisual(mem.mood);
                                  return (
                                    <button
                                      key={mem.id}
                                      type="button"
                                      onClick={() => {
                                        if (mem.kind === "file") {
                                          const found = docs.find(
                                            (d) =>
                                              (mem.docId && String(d.id) === String(mem.docId)) ||
                                              d.archivoRuta === mem.archivoRuta
                                          );
                                          if (found) setPreviewDoc(found);
                                          else setJournalModal("uploads");
                                        } else {
                                          setJournalModal("notes");
                                        }
                                      }}
                                      className="group flex items-start gap-2.5 rounded-2xl bg-[#FCFBF9] p-2.5 text-left ring-1 ring-[#1E192B]/[0.08] transition hover:bg-[#F5F2FF] hover:ring-[#4c0eb3]/30"
                                    >
                                      {imgUrl ? (
                                        <img
                                          src={imgUrl}
                                          alt={mem.title}
                                          className="h-14 w-14 shrink-0 rounded-xl object-cover shadow-2xs"
                                        />
                                      ) : (
                                        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${vis.tile}`}>
                                          {mem.kind === "file" ? (
                                            <ImageIcon className="h-4 w-4" />
                                          ) : (
                                            <vis.Icon className="h-4 w-4" />
                                          )}
                                        </span>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                          <span className="truncate text-xs font-bold text-[#1E192B]">
                                            {mem.title}
                                          </span>
                                          {mem.date && (
                                            <span className="shrink-0 text-[10px] text-[#1E192B]/45">
                                              {fmtDate(mem.date)}
                                            </span>
                                          )}
                                        </div>
                                        {mem.snippet && (
                                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#1E192B]/70">
                                            {mem.snippet}
                                          </p>
                                        )}
                                        {Array.isArray(mem.tags) && mem.tags.length > 0 && (
                                          <div className="mt-1 flex flex-wrap gap-1">
                                            {mem.tags.slice(0, 3).map((tg) => (
                                              <span
                                                key={tg}
                                                className="rounded-full bg-[#EEF2FF] px-2 py-0.2 text-[9.5px] font-bold text-[#4c0eb3]"
                                              >
                                                {tg}
                                              </span>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-1">
                            <span className="text-[10px] text-[#1E192B]/35">{formatTime(msg.createdAt, isEs)}</span>
                            {msg.savedAsAdvance && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10.5px] font-bold text-[#4c0eb3]">
                                <Check className="h-3 w-3" />
                                {t("Guardado en la bitácora", "Saved to notebook")}
                              </span>
                            )}
                            {Array.isArray(msg.citedSources) &&
                              msg.citedSources.map((src, i) => (
                                <span
                                  key={`${src}-${i}`}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#F6F4F0] px-2 py-0.5 text-[10.5px] font-medium text-[#1E192B]/60"
                                >
                                  <FileText className="h-2.5 w-2.5" />
                                  {src}
                                </span>
                              ))}
                            <button
                              type="button"
                              onClick={() => void copyReply(msg.id, msg.text)}
                              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-semibold text-[#1E192B]/45 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
                            >
                              {copiedMsgId === msg.id ? (
                                <>
                                  <Check className="h-3 w-3 text-[#0e32f0]" />
                                  {t("Copiado", "Copied")}
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  {t("Copiar", "Copy")}
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  )}

                  {sending && (
                    <div className="flex items-center gap-3">
                      <PonoAvatar size="sm" />
                      <div className="rounded-[22px] rounded-tl-md bg-white px-4 py-3 ring-1 ring-[#1E192B]/[0.07]">
                        <TypingDots />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              )}
            </div>
          </div>

          {/* --------------------------- Barra de escribir --------------------------- */}
          <div className="border-t border-[#1E192B]/[0.05] bg-[#FCFBF9] px-3 pb-3 pt-2.5 sm:px-8 sm:pb-4">
            <div className="mx-auto w-full max-w-3xl">
              {displayMessages.length > 0 && (
                <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                  {allUserHashtags.slice(0, 4).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      disabled={sending}
                      onClick={() =>
                        void sendMessage(
                          t(
                            `Muéstrame mis recuerdos y notas con ${tag}`,
                            `Show me my memories and notes with ${tag}`
                          )
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F4F1FF] px-3 py-1.5 text-[11.5px] font-bold text-[#4c0eb3] ring-1 ring-[#4c0eb3]/15 transition hover:bg-[#E7E0FF] disabled:opacity-50"
                    >
                      {tag}
                    </button>
                  ))}
                  {quickPrompts.slice(0, 3).map(({ Icon, label, text }) => (
                    <button
                      key={text}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(text)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#1E192B]/70 ring-1 ring-[#1E192B]/10 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3] hover:ring-[#0e32f0]/30 disabled:opacity-50"
                    >
                      <Icon className="h-3 w-3" />
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage();
                }}
                className="rounded-[26px] bg-white p-2 shadow-[0_6px_24px_rgba(30, 25, 43,0.08)] ring-1 ring-[#1E192B]/[0.1] transition focus-within:ring-2 focus-within:ring-[#0e32f0]/60"
              >
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage();
                    }
                  }}
                  placeholder={t(
                    "Pregúntale a Pono o escribe cómo te fue hoy…",
                    "Ask Pono or write how today went…"
                  )}
                  className="block max-h-40 min-h-[44px] w-full resize-none bg-transparent px-3 py-2.5 text-[14.5px] leading-relaxed text-[#1E192B] placeholder:text-[#1E192B]/40 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2 px-1 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={uploadingDoc}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F4F0] px-3 py-1.5 text-xs font-semibold text-[#1E192B]/70 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3] disabled:opacity-50"
                    >
                      {uploadingDoc ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Paperclip className="h-3.5 w-3.5" />
                      )}
                      {uploadingDoc ? `${uploadPct}%` : t("Adjuntar", "Attach")}
                    </button>
                    <span className="hidden items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium text-[#1E192B]/45 sm:inline-flex">
                      <FileText className="h-3 w-3" />
                      {totalActiveSources} {t("fuentes", "sources")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden text-[10.5px] text-[#1E192B]/35 md:inline">
                      {t("Enter para enviar · Shift+Enter nueva línea", "Enter to send · Shift+Enter new line")}
                    </span>
                    <button
                      type="submit"
                      disabled={!input.trim() || sending}
                      aria-label={t("Enviar", "Send")}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#0e32f0] to-[#4c0eb3] text-white shadow-[0_4px_14px_rgba(14, 50, 240,0.4)] transition hover:scale-105 active:scale-95 disabled:scale-100 disabled:bg-none disabled:bg-[#1E192B]/10 disabled:text-[#1E192B]/30 disabled:shadow-none"
                    >
                      {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-[18px] w-[18px]" />}
                    </button>
                  </div>
                </div>
              </form>
              <p className="mt-2 text-center text-[10.5px] text-[#1E192B]/35">
                {t(
                  "Pono organiza la información de tu familia; no diagnostica ni reemplaza a tu equipo médico.",
                  "Pono organizes your family's information; it does not diagnose or replace your medical team."
                )}
              </p>
            </div>
          </div>

          {dragOver && (
            <div className="pointer-events-none absolute inset-3 z-20 flex flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-[#0e32f0] bg-white/90 text-[#4c0eb3] backdrop-blur-sm">
              <UploadCloud className="h-10 w-10" />
              <p className="mt-2 text-base font-bold">{t("Suelta el archivo para que Pono lo lea", "Drop the file for Pono to read")}</p>
            </div>
          )}
        </section>

        {/* ======= BLOQUE 1 (ARRIBA) + BLOQUE 3 (ABAJO) (50% DERECHA) ======= */}
        <div
          className={`flex min-h-0 flex-col gap-3 ${
            mobilePane === "studio" ? "flex min-h-[70vh]" : "hidden lg:flex"
          }`}
        >
          {/* BLOQUE 1: MIS RECUERDOS Y ARCHIVOS (FOTOS, REGALOS, MOMENTOS Y DOCUMENTOS CON #ETIQUETAS) */}
          <aside
            {...dragHandlers}
            className={`${CARD} relative shrink-0 overflow-hidden`}
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#1E192B]/[0.06] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4c0eb3]">
                  <ImageIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1E192B]">
                    {t("Mis recuerdos y archivos", "My memories & files")}
                  </p>
                  <p className="truncate text-[11px] text-[#1E192B]/50">
                    {t(
                      "Fotos de regalos, flores, momentos compartidos o documentos",
                      "Photos of gifts, flowers, shared moments, or documents"
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={uploadingDoc}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-dashed border-[#4c0eb3]/40 bg-[#F8F6FF] px-3.5 py-1.5 text-xs font-bold text-[#4c0eb3] transition hover:border-[#4c0eb3] hover:bg-[#EEF2FF] disabled:opacity-50"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {t("Subir recuerdo", "Upload memory")}
              </button>
            </div>

            {uploadingDoc && (
              <div className="mx-4 mt-2.5 rounded-2xl bg-[#F4FBF9] p-3 ring-1 ring-[#0e32f0]/20">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#4c0eb3]">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    <span className="truncate">
                      {uploadPct >= 90 ? t("Pono está guardando tu recuerdo…", "Pono is saving your memory…") : uploadingName}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelUpload}
                    className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#c42342] ring-1 ring-[#c42342]/25 hover:bg-[#FDECEF]"
                  >
                    {t("Cancelar", "Cancel")}
                  </button>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#0e32f0]/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#4DC3C9] to-[#0e32f0] transition-all duration-300"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
              </div>
            )}

            {uploadError && (
              <div className="mx-4 mt-2.5 flex items-start justify-between gap-2 rounded-xl bg-[#FFF5F7] px-3 py-2 text-[11px] font-semibold text-[#B83253] ring-1 ring-[#c42342]/15">
                <span className="line-clamp-2">{uploadError}</span>
                <button type="button" onClick={() => setUploadError(null)} aria-label="Cerrar">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {docs.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto px-4 py-2 scrollbar-none">
                {docs.slice(0, 6).map((doc: any, idx: number) => {
                  const kind = getDocKind(doc);
                  const imgThumb = kind.isImage ? getAccessibleDocUrl(doc) : "";
                  const docTags = extractHashtags(`${doc.notas || ""} ${doc.titulo || ""}`, doc.etiquetas);
                  return (
                    <button
                      key={doc.id ?? idx}
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="flex shrink-0 items-center gap-2 rounded-xl bg-[#FAF8F5] px-2.5 py-1.5 text-left ring-1 ring-[#1E192B]/[0.06] transition hover:bg-[#EEF2FF]"
                    >
                      {imgThumb ? (
                        <img src={imgThumb} alt="" className="h-7 w-7 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${kind.tile}`}>
                          <kind.Icon className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="block max-w-[125px] truncate text-[11.5px] font-semibold text-[#1E192B]">
                          {doc.titulo || doc.archivoNombre}
                        </span>
                        {docTags[0] && (
                          <span className="block text-[9.5px] font-bold text-[#4c0eb3]">
                            {docTags[0]}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* BLOQUE 3: MI DIARIO Y MOMENTOS (ESPACIO SEGURO CON EMOCIONES Y #ETIQUETAS) */}
          <aside className={`${CARD} relative flex min-h-0 flex-1 flex-col overflow-hidden`}>
            <div className="flex items-center justify-between gap-2 border-b border-[#1E192B]/[0.06] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FDECEF] text-[#ec3657]">
                  <Heart className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#1E192B]">
                    {t("Mi diario y momentos", "My diary & moments")}
                  </p>
                  <p className="truncate text-[11px] text-[#1E192B]/50">
                    {t(
                      "Tus notas, emociones y #etiquetas para no olvidar lo bonito",
                      "Your notes, emotions & #hashtags so you never forget the good moments"
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setJournalModal("coaching")}
                  title={t("Notas de acompañamiento de sanadores", "Healer coaching notes")}
                  className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF5F7] text-[#c42342] ring-1 ring-[#ec3657]/15 transition hover:bg-[#FDECEF]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {report15d.healerNotes.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#ec3657] px-1 text-[9px] font-extrabold text-white">
                      {report15d.healerNotes.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setJournalModal("uploads")}
                  title={t("Ver todas mis fotos y archivos", "View all my photos & files")}
                  className="relative flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F6FF] text-[#0e32f0] ring-1 ring-[#0e32f0]/15 transition hover:bg-[#EEF2FF]"
                >
                  <History className="h-3.5 w-3.5" />
                  {docs.length > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0e32f0] px-1 text-[9px] font-extrabold text-white">
                      {docs.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setJournalModal("notes")}
                  title={t("Buscar en todo mi diario", "Search all my diary")}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F6F4F0] text-[#1E192B]/65 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Selector tranquilo de emociones + tira de #etiquetas */}
            <div className="shrink-0 border-b border-[#1E192B]/[0.05] bg-[#FCFBF9] px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-[#1E192B]/50">
                  {t("¿Cómo te sientes hoy? Toca para escribir", "How do you feel today? Tap to write")}
                </span>
                {(inlineMoodFilter !== "all" || inlineTagFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setInlineMoodFilter("all");
                      setInlineTagFilter("all");
                    }}
                    className="text-[10.5px] font-bold text-[#4c0eb3] hover:underline"
                  >
                    {t("Ver todo", "Show all")}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {WELLNESS_MOODS.map((m) => {
                  const vis = moodVisual(m.id);
                  const count = wellnessNotes.filter((n) => n.mood === m.id).length;
                  const isFiltered = inlineMoodFilter === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setNoteMood(m.id);
                        setComposeOpen(true);
                      }}
                      className={`group relative flex flex-col items-center justify-center gap-1 rounded-2xl bg-white px-1.5 py-2 ring-1 transition hover:-translate-y-0.5 hover:shadow-xs ${
                        isFiltered
                          ? "ring-2 ring-[#4c0eb3] shadow-xs"
                          : "ring-[#1E192B]/[0.07] hover:ring-[#4c0eb3]/30"
                      }`}
                    >
                      <span className={`flex h-7 w-7 items-center justify-center rounded-xl transition group-hover:scale-105 ${vis.tile}`}>
                        <vis.Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate text-[10.5px] font-bold text-[#1E192B]/80">
                        {isEs ? m.es : m.en}
                      </span>
                      {count > 0 && (
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            setInlineMoodFilter(isFiltered ? "all" : m.id);
                          }}
                          title={t("Filtrar por esta emoción", "Filter by this emotion")}
                          className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F4F1EC] px-1 text-[9px] font-extrabold text-[#1E192B]/65 hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Píldoras de #etiquetas de la paciente (estilo red social privada) */}
              {allUserHashtags.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5 scrollbar-none">
                  <Hash className="h-3 w-3 shrink-0 text-[#4c0eb3]/60" />
                  {allUserHashtags.map((tag) => {
                    const active = inlineTagFilter === tag;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setInlineTagFilter(active ? "all" : tag)}
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition ${
                          active
                            ? "bg-[#4c0eb3] text-white shadow-2xs"
                            : "bg-white text-[#4c0eb3] ring-1 ring-[#4c0eb3]/15 hover:bg-[#EEF2FF]"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Feed sereno de notas y recuerdos etiquetados (scroll interno, cero scroll en página) */}
            <div className="relative min-h-0 flex-1 overflow-y-auto bg-gradient-to-b from-white to-[#FCFBF9] px-4 py-3 pb-16">
              {(() => {
                const visibleNotes = wellnessNotes.filter((n) => {
                  if (inlineMoodFilter !== "all" && n.mood !== inlineMoodFilter) return false;
                  if (inlineTagFilter !== "all") {
                    const nTags = extractHashtags(n.text, n.tags);
                    if (!nTags.includes(inlineTagFilter)) return false;
                  }
                  return true;
                });

                const matchingTaggedDocs =
                  inlineTagFilter === "all"
                    ? []
                    : docs.filter((d) =>
                        extractHashtags(`${d.notas || ""} ${d.titulo || ""}`, d.etiquetas).includes(
                          inlineTagFilter
                        )
                      );

                if (visibleNotes.length === 0 && matchingTaggedDocs.length === 0) {
                  return (
                    <div className="flex h-full min-h-[120px] flex-col items-center justify-center px-4 text-center">
                      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FDECEF] text-[#ec3657]">
                        <Heart className="h-5 w-5" />
                      </span>
                      <p className="mt-2.5 text-xs font-bold text-[#1E192B]/80">
                        {inlineMoodFilter === "all" && inlineTagFilter === "all"
                          ? t("Tu refugio de recuerdos está listo", "Your memory sanctuary is ready")
                          : t("Sin recuerdos con ese filtro todavía", "No memories match that filter yet")}
                      </p>
                      <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-[#1E192B]/50">
                        {t(
                          "Guarda notas, fotos de regalos o momentos con #flores, #familia… En días difíciles o de quimio, Pono te los recordará.",
                          "Save notes, gift photos, or moments with #flowers, #family… On tough or chemo days, Pono will bring them back for you."
                        )}
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {matchingTaggedDocs.map((doc: any, idx: number) => {
                      const kind = getDocKind(doc);
                      const imgThumb = kind.isImage ? getAccessibleDocUrl(doc) : "";
                      const docTags = extractHashtags(`${doc.notas || ""} ${doc.titulo || ""}`, doc.etiquetas);
                      return (
                        <article
                          key={`doc-tag-${doc.id ?? idx}`}
                          onClick={() => setPreviewDoc(doc)}
                          className="flex cursor-pointer items-center gap-3 rounded-2xl bg-[#FAF8FF] p-3 ring-1 ring-[#4c0eb3]/15 transition hover:shadow-sm"
                        >
                          {imgThumb ? (
                            <img src={imgThumb} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                          ) : (
                            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kind.tile}`}>
                              <kind.Icon className="h-4 w-4" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-[#1E192B]">
                              {doc.titulo || doc.archivoNombre}
                            </p>
                            {doc.notas && (
                              <p className="mt-0.5 line-clamp-1 text-[11px] text-[#1E192B]/70">{doc.notas}</p>
                            )}
                            <div className="mt-1 flex flex-wrap gap-1">
                              {docTags.map((tg) => (
                                <span key={tg} className="rounded-full bg-white px-2 py-0.2 text-[9.5px] font-bold text-[#4c0eb3]">
                                  {tg}
                                </span>
                              ))}
                            </div>
                          </div>
                        </article>
                      );
                    })}

                    <ol className="relative ml-2 space-y-2.5 border-l-2 border-[#4c0eb3]/12 pl-4">
                      {visibleNotes.map((n) => {
                        const vis = moodVisual(n.mood);
                        const theme = getMoodTheme(n.mood);
                        const noteHashtags = extractHashtags(n.text, n.tags);
                        const moodText = n.mood
                          ? isEs
                            ? theme.es
                            : theme.en
                          : cleanMoodText(n.moodLabel) || t("Momento", "Moment");

                        return (
                          <li key={n.id} className="relative">
                            <span
                              className="absolute -left-[21px] top-3.5 h-2.5 w-2.5 rounded-full ring-4 ring-white"
                              style={{ backgroundColor: vis.dot }}
                            />

                            <article
                              className={`group rounded-2xl bg-gradient-to-br p-3 ring-1 transition hover:shadow-sm ${theme.card}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${theme.badge}`}>
                                    <vis.Icon className="h-3 w-3 shrink-0" />
                                    <span>{moodText}</span>
                                  </span>
                                  <span className="truncate text-[10.5px] font-semibold text-[#1E192B]/45">
                                    {n.date ? fmtDate(n.date) : ""}
                                  </span>
                                </div>

                                <div className="flex shrink-0 items-center gap-1 opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void sendMessage(
                                        t(
                                          `Recuérdame mi momento del ${n.date} (${moodText}): "${n.text.slice(0, 140)}". Dame una reflexión o afirmación que me abrace hoy.`,
                                          `Remind me of my moment from ${n.date} (${moodText}): "${n.text.slice(0, 140)}". Give me a comforting reflection or affirmation today.`
                                        )
                                      )
                                    }
                                    title={t("Recordar este momento con Pono", "Recall this moment with Pono")}
                                    className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-bold text-[#4c0eb3] transition hover:bg-[#DBE4FF]"
                                  >
                                    <Sparkles className="h-2.5 w-2.5" />
                                    <span>Pono</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteWellnessNote(n.id)}
                                    className="rounded-lg p-1 text-[#1E192B]/35 transition hover:bg-white hover:text-[#c42342]"
                                    aria-label={t("Eliminar registro", "Delete entry")}
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              <p
                                onClick={() => setJournalModal("notes")}
                                className="mt-2 line-clamp-2 cursor-pointer text-xs leading-relaxed text-[#1E192B]/85"
                              >
                                {n.text}
                              </p>

                              {noteHashtags.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {noteHashtags.map((tg) => (
                                    <button
                                      key={tg}
                                      type="button"
                                      onClick={() => setInlineTagFilter(inlineTagFilter === tg ? "all" : tg)}
                                      className="rounded-full bg-[#F4F1FF] px-2 py-0.5 text-[10px] font-bold text-[#4c0eb3] transition hover:bg-[#E5DFFF]"
                                    >
                                      {tg}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </article>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                );
              })()}
            </div>

            {/* Botón flotante para escribir con calma en el diario */}
            <button
              type="button"
              onClick={() => setComposeOpen(true)}
              className="absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_20px_rgba(76,14,179,0.28)] transition hover:-translate-y-0.5 hover:brightness-110 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Escribir en mi diario", "Write in my diary")}
            </button>
          </aside>

          {/* Modal tranquilo para escribir una nota del diario con emoción y #etiquetas */}
          {composeOpen && (
            <div
              className="fixed inset-0 z-[80] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
              onClick={() => setComposeOpen(false)}
            >
              {(() => {
                const activeTheme = getMoodTheme(noteMood);
                const activeVis = moodVisual(noteMood);
                return (
                  <form
                    onSubmit={handleSaveWellnessNote}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-lg animate-sheet-up overflow-hidden rounded-t-[26px] bg-white shadow-2xl ring-1 ring-[#1E192B]/10 sm:rounded-[26px]"
                  >
                    <div className="flex items-center justify-between border-b border-[#1E192B]/[0.07] bg-gradient-to-r from-[#FFF8FA] via-white to-[#F4F6FF] px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${activeVis.tile}`}>
                          <activeVis.Icon className="h-4 w-4" />
                        </span>
                        <div>
                          <h4 className="text-sm font-bold text-[#1E192B]">
                            {t("Escribir en mi diario", "Write in my diary")}
                          </h4>
                          <p className="text-[11px] text-[#1E192B]/50">
                            {fmtDate(todayKey())} · {t("Un momento seguro solo para ti", "A safe moment just for you")}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setComposeOpen(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0] text-[#1E192B]/60 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                        aria-label={t("Cerrar", "Close")}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="max-h-[78vh] space-y-4 overflow-y-auto p-5">
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E192B]/55">
                          {t("1. ¿Cómo te sientes en este momento?", "1. How are you feeling right now?")}
                        </p>
                        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                          {WELLNESS_MOODS.map((m) => {
                            const vis = moodVisual(m.id);
                            const active = noteMood === m.id;
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setNoteMood(active ? "" : m.id)}
                                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 transition active:scale-95 ${
                                  active
                                    ? m.activeChip
                                    : "bg-[#FAF8F5] text-[#1E192B]/75 ring-1 ring-[#1E192B]/[0.07] hover:bg-white"
                                }`}
                              >
                                <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${vis.tile}`}>
                                  <vis.Icon className="h-4 w-4" />
                                </span>
                                <span className="text-[11px] font-bold">
                                  {isEs ? m.es : m.en}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#4c0eb3]">
                          {isEs ? activeTheme.promptEs : activeTheme.promptEn}
                        </p>
                        <textarea
                          autoFocus
                          value={noteText}
                          onChange={(e) => setNoteText(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") void handleSaveWellnessNote();
                            if (e.key === "Escape") setComposeOpen(false);
                          }}
                          rows={4}
                          placeholder={t(
                            "Escribe con calma tu recuerdo, quién estuvo contigo o qué sentiste (también puedes usar #flores, #familia…)",
                            "Calmly write your memory, who was with you, or how you felt (you can also type #flowers, #family…)"
                          )}
                          className="mt-2 w-full resize-none rounded-2xl bg-[#FAF8F5] p-3.5 text-xs leading-relaxed text-[#1E192B] ring-1 ring-[#1E192B]/10 placeholder:text-[#1E192B]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/35"
                        />
                      </div>

                      {/* Etiquetas # para que Pono rescate el momento cuando lo necesite */}
                      <div className="rounded-2xl bg-[#FAF8FF] p-3.5 ring-1 ring-[#4c0eb3]/12">
                        <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
                          <Hash className="h-3.5 w-3.5" />
                          {t("2. Etiquetas # para recordarlo fácil", "2. #Hashtags to recall it easily")}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {noteTags.map((tg) => (
                            <span
                              key={tg}
                              className="inline-flex items-center gap-1 rounded-full bg-[#4c0eb3] px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              {tg}
                              <button
                                type="button"
                                onClick={() => setNoteTags((prev) => prev.filter((x) => x !== tg))}
                                className="rounded-full hover:bg-white/20"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                          <input
                            value={noteTagInput}
                            onChange={(e) => setNoteTagInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === "," || e.key === " ") {
                                if (noteTagInput.trim()) {
                                  e.preventDefault();
                                  addTagToList(noteTagInput, noteTags, setNoteTags);
                                  setNoteTagInput("");
                                }
                              }
                            }}
                            placeholder={t("#escribir etiqueta y Enter…", "#type tag and Enter…")}
                            className="min-w-[150px] flex-1 bg-transparent py-1 text-xs text-[#1E192B] outline-none placeholder:text-[#1E192B]/40"
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {SUGGESTED_HASHTAGS.filter((s) => !noteTags.includes(s)).map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => addTagToList(sug, noteTags, setNoteTags)}
                              className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#4c0eb3] ring-1 ring-[#4c0eb3]/15 transition hover:bg-[#EEF2FF]"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-[11px] text-[#1E192B]/50">
                          {t(
                            "Pono guardará este momento para traértelo cuando más lo necesites.",
                            "Pono will keep this moment safe to bring back whenever you need it most."
                          )}
                        </span>
                        <button
                          type="submit"
                          disabled={!noteText.trim() || savingNote}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-40"
                        >
                          {savingNote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                          {t("Guardar en mi diario", "Save to diary")}
                        </button>
                      </div>
                    </div>
                  </form>
                );
              })()}
            </div>
          )}

          {/* Modal tranquilo al subir foto, regalo o archivo: permite contar la historia y agregar #etiquetas */}
          {pendingUploadFile && (
            <div
              className="fixed inset-0 z-[85] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
              onClick={clearPendingUpload}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const fileToSend = pendingUploadFile;
                  const moodObj = WELLNESS_MOODS.find((m) => m.id === uploadMood);
                  const pendingTyped = uploadTagInput.trim() ? [normalizeHashtag(uploadTagInput)] : [];
                  const finalTags = extractHashtags(
                    `${uploadStory} ${uploadTitle}`,
                    [...uploadTags, ...pendingTyped]
                  );
                  const meta = {
                    titulo: uploadTitle.trim() || fileToSend.name,
                    notas: uploadStory.trim(),
                    etiquetas: finalTags,
                    estadoAnimo: uploadMood,
                    estadoAnimoLabel: moodObj ? (isEs ? moodObj.es : moodObj.en) : "",
                  };
                  clearPendingUpload();
                  void uploadFile(fileToSend, meta);
                }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg animate-sheet-up overflow-hidden rounded-t-[26px] bg-white shadow-2xl ring-1 ring-[#1E192B]/10 sm:rounded-[26px]"
              >
                <div className="flex items-center justify-between border-b border-[#1E192B]/[0.07] bg-gradient-to-r from-[#FFF8FA] via-white to-[#F4F6FF] px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4c0eb3]">
                      <ImageIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-[#1E192B]">
                        {t("Guardar recuerdo o archivo", "Save memory or file")}
                      </h4>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t(
                          "Agrégale una nota y #etiquetas para que Pono te lo muestre cuando lo necesites",
                          "Add a note and #hashtags so Pono can show it to you whenever you need it"
                        )}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearPendingUpload}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0] text-[#1E192B]/60 hover:bg-[#EEF2FF]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-[78vh] space-y-3.5 overflow-y-auto p-5">
                  {pendingUploadPreview ? (
                    <div className="overflow-hidden rounded-2xl bg-[#FAF8F5] ring-1 ring-[#1E192B]/10">
                      <img
                        src={pendingUploadPreview}
                        alt={uploadTitle}
                        className="max-h-44 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-2xl bg-[#FAF8F5] p-3 ring-1 ring-[#1E192B]/10">
                      <FileText className="h-5 w-5 text-[#4c0eb3]" />
                      <span className="truncate text-xs font-bold text-[#1E192B]">
                        {pendingUploadFile.name}
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E192B]/55">
                      {t("Título de este recuerdo", "Title of this memory")}
                    </label>
                    <input
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      placeholder={t(
                        "Ej: Flores que me regaló mi hermana, Tarde con mamá…",
                        "E.g. Flowers from my sister, Afternoon with mom…"
                      )}
                      className="mt-1 w-full rounded-xl bg-[#FAF8F5] px-3.5 py-2.5 text-xs font-semibold text-[#1E192B] ring-1 ring-[#1E192B]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/35"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E192B]/55">
                      {t("¿Qué historia o momento guarda?", "What story or moment does it hold?")}
                    </label>
                    <textarea
                      rows={2}
                      value={uploadStory}
                      onChange={(e) => setUploadStory(e.target.value)}
                      placeholder={t(
                        "Escribe quién te lo dio o qué sentiste para no olvidarlo nunca…",
                        "Write who shared this with you or how you felt so you never forget it…"
                      )}
                      className="mt-1 w-full resize-none rounded-xl bg-[#FAF8F5] p-3 text-xs leading-relaxed text-[#1E192B] ring-1 ring-[#1E192B]/10 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#4c0eb3]/35"
                    />
                  </div>

                  <div className="rounded-2xl bg-[#FAF8FF] p-3 ring-1 ring-[#4c0eb3]/12">
                    <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
                      <Hash className="h-3.5 w-3.5" />
                      {t("Etiquetas # (ej. #flores, #familia)", "#Hashtags (e.g. #flowers, #family)")}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {uploadTags.map((tg) => (
                        <span
                          key={tg}
                          className="inline-flex items-center gap-1 rounded-full bg-[#4c0eb3] px-2.5 py-0.5 text-[11px] font-bold text-white"
                        >
                          {tg}
                          <button
                            type="button"
                            onClick={() => setUploadTags((prev) => prev.filter((x) => x !== tg))}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <input
                        value={uploadTagInput}
                        onChange={(e) => setUploadTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "," || e.key === " ") {
                            if (uploadTagInput.trim()) {
                              e.preventDefault();
                              addTagToList(uploadTagInput, uploadTags, setUploadTags);
                              setUploadTagInput("");
                            }
                          }
                        }}
                        placeholder={t("#agregar etiqueta…", "#add hashtag…")}
                        className="min-w-[130px] flex-1 bg-transparent py-1 text-xs outline-none placeholder:text-[#1E192B]/40"
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {SUGGESTED_HASHTAGS.filter((s) => !uploadTags.includes(s)).map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          onClick={() => addTagToList(sug, uploadTags, setUploadTags)}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#4c0eb3] ring-1 ring-[#4c0eb3]/15 hover:bg-[#EEF2FF]"
                        >
                          + {sug}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={clearPendingUpload}
                      className="rounded-full px-4 py-2 text-xs font-bold text-[#1E192B]/60 hover:bg-[#F6F4F0]"
                    >
                      {t("Cancelar", "Cancel")}
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0] px-5 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-110"
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      {t("Guardar recuerdo", "Save memory")}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* ================================ MODALES ================================ */}
      <VentanaDiagnosticoModal
        open={diagnosticoModalOpen}
        onClose={() => setDiagnosticoModalOpen(false)}
        ficha={ficha}
        onSave={handleSaveDiagnostico}
        t={t}
        isEs={isEs}
      />

      {previewDoc && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl animate-fade-in flex-col overflow-hidden rounded-[26px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#1E192B]/[0.08] px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                {(() => {
                  const k = getDocKind(previewDoc);
                  return (
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${k.tile}`}>
                      <k.Icon className="h-4 w-4" />
                    </span>
                  );
                })()}
                <div className="min-w-0">
                  <h4 className="truncate text-sm font-bold text-[#1E192B]">
                    {previewDoc.titulo || previewDoc.archivoNombre}
                  </h4>
                  <p className="truncate text-[11px] text-[#1E192B]/55">
                    {previewDoc.tipo} {previewDoc.fecha ? `· ${fmtDate(previewDoc.fecha)}` : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {getAccessibleDocUrl(previewDoc) && (
                  <div className="inline-flex items-center rounded-full bg-[#F6F4F0] p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setDocViewMode("translated")}
                      className={`rounded-full px-2.5 py-1 transition ${
                        docViewMode === "translated"
                          ? "bg-[#0e32f0] text-white shadow-xs"
                          : "text-[#1E192B]/65 hover:text-[#1E192B]"
                      }`}
                    >
                      {isEs ? "Traducido (ES)" : "Translated (EN)"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocViewMode("original")}
                      className={`rounded-full px-2.5 py-1 transition ${
                        docViewMode === "original"
                          ? "bg-[#4c0eb3] text-white shadow-xs"
                          : "text-[#1E192B]/65 hover:text-[#1E192B]"
                      }`}
                    >
                      {t("Original", "Original")}
                    </button>
                  </div>
                )}
                {canDownloadReports && getAccessibleDocUrl(previewDoc) && (
                  <a
                    href={getAccessibleDocUrl(previewDoc, true)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-[#EEF2FF] px-3.5 py-1.5 text-xs font-bold text-[#4c0eb3] hover:brightness-95"
                  >
                    {t("Descargar", "Download")}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0] text-[#1E192B]/70 hover:bg-[#ECE8E1]"
                  aria-label={t("Cerrar", "Close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {previewDoc.resumenExtraido && (
              <div className="flex items-start gap-2.5 border-b border-[#1E192B]/[0.06] bg-[#F4FBFA] px-5 py-3">
                <PonoAvatar size="sm" />
                <p className="text-xs leading-relaxed text-[#1E192B]/80">
                  <strong className="font-bold text-[#4c0eb3]">{t("Lo que leyó Pono: ", "What Pono read: ")}</strong>
                  {previewDoc.resumenExtraido}
                </p>
              </div>
            )}

            <div className="flex-1 overflow-auto bg-[#525659] p-4 sm:p-6">
              {docViewMode === "translated" ? (
                (() => {
                  const cacheKey = `${previewDoc.id ?? previewDoc.archivoRuta ?? previewDoc.titulo}:${activeLang}`;
                  const pages = translatedDocCache[cacheKey];
                  if (translatingDoc && !pages) {
                    return (
                      <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-2.5 rounded-2xl bg-white py-16 text-xs font-medium text-[#1E192B]/70 shadow-lg">
                        <Loader2 className="h-6 w-6 animate-spin text-[#0e32f0]" />
                        <span>
                          {t(
                            "Reconstruyendo diseño y traduciendo documento…",
                            "Reconstructing layout and translating document…"
                          )}
                        </span>
                      </div>
                    );
                  }
                  if (translateDocError) {
                    return (
                      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center text-xs text-[#1E192B]/75 shadow-lg">
                        <p>{translateDocError}</p>
                        <button
                          type="button"
                          onClick={() => setDocViewMode("original")}
                          className="mt-3 rounded-full bg-[#4c0eb3] px-4 py-1.5 text-xs font-bold text-white"
                        >
                          {t("Ver archivo original", "View original file")}
                        </button>
                      </div>
                    );
                  }
                  if (!pages || pages.length === 0) {
                    return (
                      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center text-xs text-[#1E192B]/70 shadow-lg">
                        <p>
                          {t(
                            "No se pudo extraer texto legible de este archivo. Puedes ver el archivo original.",
                            "Could not extract readable text from this file. You can view the original file."
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => setDocViewMode("original")}
                          className="mt-3 rounded-full bg-[#4c0eb3] px-4 py-1.5 text-xs font-bold text-white"
                        >
                          {t("Ver archivo original", "View original file")}
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="mx-auto max-w-[780px] space-y-6">
                      {pages.map((page) => (
                        <div
                          key={page.pageNumber}
                          className="rounded-[4px] bg-white px-7 py-8 shadow-[0_10px_30px_rgba(0,0,0,0.28)] sm:px-12 sm:py-10"
                        >
                          <div className="space-y-3">
                            {page.blocks.map((block, idx) => {
                              if (block.type === "styled_heading") {
                                const alignCls =
                                  block.align === "center"
                                    ? "text-center"
                                    : block.align === "right"
                                    ? "text-right"
                                    : "text-left";
                                if (block.level === "notice") {
                                  return (
                                    <p
                                      key={idx}
                                      className={`${alignCls} text-[10px] font-bold uppercase tracking-wider`}
                                      style={{ color: block.colorHex || "#B91C1C" }}
                                    >
                                      {block.text}
                                    </p>
                                  );
                                }
                                if (block.level === "title") {
                                  return (
                                    <h3
                                      key={idx}
                                      className={`${alignCls} pt-1 text-[17px] font-extrabold tracking-tight sm:text-[19px]`}
                                      style={{ color: block.colorHex || "#143F6B" }}
                                    >
                                      {block.text}
                                    </h3>
                                  );
                                }
                                if (block.level === "doc_title") {
                                  return (
                                    <p
                                      key={idx}
                                      className={`${alignCls} pt-1 text-[13px] font-extrabold uppercase tracking-wide`}
                                      style={{ color: block.colorHex || "#0F172A" }}
                                    >
                                      {block.text}
                                    </p>
                                  );
                                }
                                return (
                                  <p
                                    key={idx}
                                    className={`${alignCls} text-[11px] font-medium`}
                                    style={{ color: block.colorHex || "#475569" }}
                                  >
                                    {block.text}
                                  </p>
                                );
                              }

                              if (block.type === "section_bar") {
                                return (
                                  <div
                                    key={idx}
                                    className="mt-3.5 rounded-[2px] px-3 py-1.5 text-[11.5px] font-bold uppercase tracking-wide"
                                    style={{
                                      backgroundColor: block.bgHex || "#143F6B",
                                      color:
                                        block.textHex &&
                                        block.textHex !== "#000000"
                                          ? block.textHex
                                          : "#FFFFFF",
                                    }}
                                  >
                                    {block.title}
                                  </div>
                                );
                              }

                              if (
                                block.type === "rich_table" &&
                                Array.isArray(block.rows)
                              ) {
                                return (
                                  <div
                                    key={idx}
                                    className="overflow-x-auto border border-[#CBD5E1]"
                                  >
                                    <table className="w-full table-fixed border-collapse text-left text-[11.5px]">
                                      {Array.isArray(block.colWidths) &&
                                        block.colWidths.length > 0 && (
                                          <colgroup>
                                            {block.colWidths.map((w, cIdx) => (
                                              <col
                                                key={cIdx}
                                                style={{ width: `${w}%` }}
                                              />
                                            ))}
                                          </colgroup>
                                        )}
                                      <tbody>
                                        {block.rows.map((row, rIdx) => (
                                          <tr
                                            key={rIdx}
                                            className="border-b border-[#CBD5E1] last:border-b-0"
                                          >
                                            {row.map((cell, cIdx) => (
                                              <td
                                                key={cIdx}
                                                colSpan={cell.colSpan || 1}
                                                style={
                                                  cell.shaded
                                                    ? {
                                                        backgroundColor:
                                                          cell.bgHex || "#EEF3F8",
                                                      }
                                                    : undefined
                                                }
                                                className={`break-words border-r border-[#CBD5E1] px-2.5 py-1.5 align-top leading-snug text-[#1E293B] last:border-r-0 ${
                                                  cell.bold || cell.shaded
                                                    ? "font-bold text-[#143F6B]"
                                                    : ""
                                                }`}
                                              >
                                                {cell.text}
                                              </td>
                                            ))}
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                );
                              }

                              if (
                                block.type === "bullets" &&
                                Array.isArray(block.items)
                              ) {
                                return (
                                  <ul
                                    key={idx}
                                    className="list-disc space-y-1 pl-5 text-[12px] leading-relaxed text-[#1E293B]"
                                  >
                                    {block.items.map((item, bIdx) => (
                                      <li key={bIdx}>{item}</li>
                                    ))}
                                  </ul>
                                );
                              }

                              if (block.type === "footer") {
                                return (
                                  <div
                                    key={idx}
                                    className="mt-6 flex items-center justify-between gap-4 border-t border-[#CBD5E1] pt-2 text-[10px] text-[#64748B]"
                                  >
                                    <span>{block.leftText}</span>
                                    {block.rightText && (
                                      <span className="shrink-0">
                                        {block.rightText}
                                      </span>
                                    )}
                                  </div>
                                );
                              }

                              if (block.type === "paragraph") {
                                return (
                                  <p
                                    key={idx}
                                    className={`text-[12px] leading-relaxed text-[#1E293B] ${
                                      block.bold ? "font-bold" : ""
                                    }`}
                                  >
                                    {block.text}
                                  </p>
                                );
                              }

                              return null;
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const url = getAccessibleDocUrl(previewDoc);
                  const kind = getDocKind(previewDoc);
                  if (!url) {
                    return (
                      <p className="py-12 text-center text-xs text-[#1E192B]/55">
                        {t("Vista previa no disponible.", "Preview unavailable.")}
                      </p>
                    );
                  }
                  if (kind.isImage) {
                    return (
                      <img
                        src={url}
                        alt={previewDoc.titulo}
                        className="mx-auto max-h-[65vh] rounded-xl object-contain shadow-sm"
                      />
                    );
                  }
                  if (kind.isPdf) {
                    return <iframe src={url} title={previewDoc.titulo} className="h-[65vh] w-full rounded-xl border-0 bg-white" />;
                  }
                  return (
                    <div className="space-y-3 py-12 text-center">
                      <FileText className="mx-auto h-8 w-8 text-[#1E192B]/35" />
                      <p className="text-xs text-[#1E192B]/70">
                        {t("Documento Word listo para descargar.", "Word document ready to download.")}
                      </p>
                      <a
                        href={getAccessibleDocUrl(previewDoc, true)}
                        className="inline-flex rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white"
                      >
                        {t("Descargar archivo", "Download file")}
                      </a>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODALES DEL WELLNESS JOURNAL (How to, History uploads, History notes, Coaching Insights) */}
      {journalModal !== "none" && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setJournalModal("none")}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl animate-sheet-up flex-col overflow-hidden rounded-t-[26px] bg-white shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E192B]/[0.08] px-5 py-4">
              <h4 className="text-base font-bold text-[#1E192B]">
                {journalModal === "how_to"
                  ? t("¿Cómo usar mi diario y mis recuerdos?", "How to use my diary & memories?")
                  : journalModal === "uploads"
                    ? t("Mis recuerdos, fotos y archivos", "My memories, photos & files")
                    : journalModal === "notes"
                      ? t("Todo mi diario de notas y momentos", "All my diary notes & moments")
                      : t("Notas de acompañamiento · Sanadores", "Coaching Insights · Healer notes")}
              </h4>
              <button
                type="button"
                onClick={() => setJournalModal("none")}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0] text-[#1E192B]/65 hover:bg-[#EEF2FF]"
                aria-label={t("Cerrar", "Close")}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {journalModal === "how_to" && (
                <div className="space-y-3 text-xs leading-relaxed text-[#1E192B]/80">
                  <p>
                    {t(
                      "Este es tu refugio personal para guardar tus notas, emociones y fotos de momentos especiales para que nunca se pierdan, incluso en días pesados o de tratamiento.",
                      "This is your personal sanctuary to save your notes, emotions, and photos of special moments so they are never lost, even on heavy treatment days."
                    )}
                  </p>
                  <ul className="space-y-2 rounded-2xl bg-[#FAF8F5] p-4">
                    <li>• <strong>{t("1. Guarda fotos y regalos:", "1. Save photos & gifts:")}</strong> {t("Al subir una foto (ej. flores, una tarde en familia) agrégale su historia y etiquetas como #flores o #familia.", "When uploading a photo (e.g. flowers, family time), add its story and hashtags like #flowers or #family.")}</li>
                    <li>• <strong>{t("2. Escribe en tu diario:", "2. Write in your diary:")}</strong> {t("Elige tu emoción, escribe con tranquilidad y usa #etiquetas para organizar tus momentos.", "Choose your emotion, write calmly, and use #hashtags to organize your moments.")}</li>
                    <li>• <strong>{t("3. Apóyate en Pono:", "3. Lean on Pono:")}</strong> {t("En días difíciles o de quimio, toca una #etiqueta o cuéntale cómo estás: Pono te mostrará tus fotos y momentos bonitos.", "On tough or chemo days, tap a #hashtag or share how you feel: Pono will bring back your photos and happy moments.")}</li>
                  </ul>
                </div>
              )}

              {journalModal === "uploads" && (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#1E192B]/40" />
                    <input
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                      placeholder={t("Buscar por nombre, historia o #etiqueta…", "Search by title, story, or #hashtag…")}
                      className="w-full rounded-xl bg-[#F6F4F0] py-2 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#0e32f0]/40"
                    />
                  </div>
                  {filteredDocs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#1E192B]/50">
                      {t("No hay recuerdos ni archivos subidos todavía.", "No memories or uploaded files yet.")}
                    </p>
                  ) : (
                    filteredDocs.map(({ d: doc, idx }) => {
                      const kind = getDocKind(doc);
                      const imgThumb = kind.isImage ? getAccessibleDocUrl(doc) : "";
                      const docTags = extractHashtags(`${doc.notas || ""} ${doc.titulo || ""}`, doc.etiquetas);
                      return (
                        <div key={doc.id ?? idx} className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF8F5] p-3 ring-1 ring-[#1E192B]/[0.05]">
                          <button
                            type="button"
                            onClick={() => {
                              setJournalModal("none");
                              setPreviewDoc(doc);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            {imgThumb ? (
                              <img src={imgThumb} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover shadow-2xs" />
                            ) : (
                              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${kind.tile}`}>
                                <kind.Icon className="h-4 w-4" />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs font-bold text-[#1E192B]">
                                {doc.titulo || doc.archivoNombre}
                              </span>
                              {doc.notas && (
                                <span className="mt-0.5 block truncate text-[11px] text-[#1E192B]/70">
                                  {doc.notas}
                                </span>
                              )}
                              <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#1E192B]/50">
                                <span>{doc.fecha ? fmtDate(doc.fecha) : kind.label}</span>
                                {docTags.map((tg) => (
                                  <span key={tg} className="rounded-full bg-[#EEF2FF] px-2 py-0.2 font-bold text-[#4c0eb3]">
                                    {tg}
                                  </span>
                                ))}
                              </span>
                            </span>
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const title = doc.titulo || doc.archivoNombre || "recuerdo";
                                setJournalModal("none");
                                void sendMessage(
                                  t(
                                    `Háblame con cariño de mi recuerdo "${title}" y lo que significa para mí.`,
                                    `Remind me warmly about my memory "${title}" and what it means to me.`
                                  )
                                );
                              }}
                              title={t("Recordar con Pono", "Recall with Pono")}
                              className="rounded-lg px-2 py-1 text-[11px] font-bold text-[#4c0eb3] hover:bg-[#EEF2FF]"
                            >
                              Pono
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(idx)}
                              className="rounded-lg p-1.5 text-[#1E192B]/40 hover:bg-white hover:text-[#c42342]"
                              aria-label={t("Eliminar", "Delete")}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {journalModal === "notes" && (
                <div className="space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#1E192B]/40" />
                      <input
                        value={notesSearch}
                        onChange={(e) => setNotesSearch(e.target.value)}
                        placeholder={t("Buscar por palabra clave o #etiqueta…", "Search by keyword or #hashtag…")}
                        className="w-full rounded-xl bg-[#F6F4F0] py-2 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-[#4c0eb3]/40"
                      />
                    </div>
                    <div className="relative">
                      {(() => {
                        const activeMood = WELLNESS_MOODS.find((m) => m.id === notesMoodFilter);
                        const activeVis = moodVisual(activeMood?.id);
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => setMoodMenuOpen((o) => !o)}
                              className="inline-flex w-full items-center justify-between gap-2.5 rounded-xl border border-[#1E192B]/10 bg-[#FAF8F5] px-3.5 py-2 text-xs font-bold text-[#1E192B] shadow-2xs transition hover:border-[#4c0eb3]/40 hover:bg-[#EEF2FF]/60 sm:w-auto sm:min-w-[190px]"
                            >
                              <span className="flex items-center gap-2 truncate">
                                <span className={`flex h-5 w-5 items-center justify-center rounded-md ${activeVis.tile}`}>
                                  <activeVis.Icon className="h-3 w-3" />
                                </span>
                                <span>
                                  {activeMood
                                    ? isEs
                                      ? activeMood.es
                                      : activeMood.en
                                    : t("Todas las emociones", "All emotions")}
                                </span>
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 shrink-0 text-[#4c0eb3] transition-transform duration-200 ${
                                  moodMenuOpen ? "rotate-180" : ""
                                }`}
                              />
                            </button>

                            {moodMenuOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-10"
                                  onClick={() => setMoodMenuOpen(false)}
                                />
                                <div className="absolute right-0 z-20 mt-1.5 w-full min-w-[210px] animate-fade-in rounded-2xl bg-white p-1.5 shadow-[0_16px_40px_rgba(30,25,43,0.16)] ring-1 ring-[#1E192B]/10 sm:w-56">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setNotesMoodFilter("all");
                                      setMoodMenuOpen(false);
                                    }}
                                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                                      notesMoodFilter === "all"
                                        ? "bg-[#4c0eb3] text-white shadow-xs"
                                        : "text-[#1E192B]/80 hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                                    }`}
                                  >
                                    <span className="flex items-center gap-2">
                                      <Sparkles className="h-3.5 w-3.5" />
                                      <span>{t("Todas las emociones", "All emotions")}</span>
                                    </span>
                                    {notesMoodFilter === "all" && <Check className="h-3.5 w-3.5 shrink-0" />}
                                  </button>

                                  <div className="my-1 border-t border-[#1E192B]/[0.06]" />

                                  <div className="space-y-0.5">
                                    {WELLNESS_MOODS.map((m) => {
                                      const selected = notesMoodFilter === m.id;
                                      const vis = moodVisual(m.id);
                                      return (
                                        <button
                                          key={m.id}
                                          type="button"
                                          onClick={() => {
                                            setNotesMoodFilter(m.id);
                                            setMoodMenuOpen(false);
                                          }}
                                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                                            selected
                                              ? "bg-[#EEF2FF] font-bold text-[#4c0eb3]"
                                              : "text-[#1E192B]/80 hover:bg-[#FAF8F5] hover:text-[#1E192B]"
                                          }`}
                                        >
                                          <span className="flex items-center gap-2">
                                            <span className={`flex h-5 w-5 items-center justify-center rounded-md ${vis.tile}`}>
                                              <vis.Icon className="h-3 w-3" />
                                            </span>
                                            <span>{isEs ? m.es : m.en}</span>
                                          </span>
                                          {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#4c0eb3]" />}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              </>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {(() => {
                    const q = notesSearch.trim().toLowerCase();
                    const filtered = wellnessNotes.filter((n) => {
                      if (notesMoodFilter !== "all" && n.mood !== notesMoodFilter) return false;
                      if (!q) return true;
                      const nTags = extractHashtags(n.text, n.tags).join(" ");
                      return `${n.text} ${n.moodLabel || ""} ${n.date || ""} ${nTags}`
                        .toLowerCase()
                        .includes(q);
                    });
                    if (filtered.length === 0) {
                      return (
                        <p className="py-8 text-center text-xs text-[#1E192B]/50">
                          {t("Aún no hay notas con ese filtro.", "No notes match that filter yet.")}
                        </p>
                      );
                    }
                    return (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {filtered.map((n) => {
                          const theme = getMoodTheme(n.mood);
                          const vis = moodVisual(n.mood);
                          const moodName = n.mood
                            ? isEs
                              ? theme.es
                              : theme.en
                            : cleanMoodText(n.moodLabel) || t("Reflexión", "Reflection");
                          return (
                            <article
                              key={n.id}
                              className={`flex flex-col justify-between rounded-[22px] bg-gradient-to-br p-4 shadow-2xs ring-1 transition hover:shadow-md ${theme.card}`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${theme.badge}`}>
                                    <vis.Icon className="h-3.5 w-3.5 shrink-0" />
                                    <span>{moodName}</span>
                                  </span>
                                  <span className="text-[11px] font-semibold text-[#1E192B]/45">
                                    {n.date ? fmtDate(n.date) : ""}
                                  </span>
                                </div>

                                <p className="mt-3 whitespace-pre-wrap text-[12.5px] leading-relaxed text-[#1E192B]/85">
                                  {n.text}
                                </p>
                                {(() => {
                                  const nTags = extractHashtags(n.text, n.tags);
                                  if (nTags.length === 0) return null;
                                  return (
                                    <div className="mt-2 flex flex-wrap gap-1">
                                      {nTags.map((tg) => (
                                        <button
                                          key={tg}
                                          type="button"
                                          onClick={() => setNotesSearch(tg)}
                                          className="rounded-full bg-[#F4F1FF] px-2 py-0.5 text-[10.5px] font-bold text-[#4c0eb3] hover:bg-[#E5DFFF]"
                                        >
                                          {tg}
                                        </button>
                                      ))}
                                    </div>
                                  );
                                })()}
                              </div>

                              <div className="mt-3 flex items-center justify-between border-t border-[#1E192B]/[0.06] pt-2.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setJournalModal("none");
                                    void sendMessage(
                                      t(
                                        `Hoy registré que me siento "${moodName}" en mi nota del ${n.date}: "${n.text.slice(0, 140)}". Dame una reflexión o afirmación suave.`,
                                        `I logged feeling "${moodName}" in my note from ${n.date}: "${n.text.slice(0, 140)}". Give me a gentle reflection or affirmation.`
                                      )
                                    );
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-bold text-[#4c0eb3] transition hover:bg-[#DBE4FF]"
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>{t("Reflexionar con Pono", "Reflect with Pono")}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteWellnessNote(n.id)}
                                  className="rounded-full p-1.5 text-[#1E192B]/35 transition hover:bg-[#FAF8F5] hover:text-[#c42342]"
                                  aria-label={t("Eliminar nota", "Delete note")}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {journalModal === "coaching" && (
                <div className="space-y-2.5">
                  {report15d.healerNotes.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#1E192B]/50">
                      {t(
                        "Cuando tus sanadores dejen notas tras una sesión, aparecerán aquí para acompañarte.",
                        "When your healers leave notes after a session, they will appear here to support you."
                      )}
                    </p>
                  ) : (
                    report15d.healerNotes.map((hn, i) => (
                      <div key={i} className="rounded-2xl border-l-4 border-[#0e32f0] bg-[#FAF8F5] p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#1E192B]">{hn.healer}</span>
                          <span className="text-[10.5px] text-[#1E192B]/45">{fmtDate(hn.date)}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#1E192B]/80">
                          {hn.advised || hn.observed || hn.notes}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
