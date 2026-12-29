"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  FileText,
  HeartPulse,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Pill,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
  Trash2,
  TrendingUp,
  UploadCloud,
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
import type {
  PonoLivingMemory,
  PonoNotebookMessage,
  PonoNotebookState,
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
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [diagnosticoModalOpen, setDiagnosticoModalOpen] = useState(false);
  const [medsModalOpen, setMedsModalOpen] = useState(false);
  const [doctorsModalOpen, setDoctorsModalOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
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
      [d.titulo, d.archivoNombre, d.tipo, d.resumenExtraido].filter(Boolean).join(" ").toLowerCase().includes(q)
    );
  }, [docs, sourceQuery]);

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

  const uploadFile = async (file: File) => {
    if (uploadingDoc) return;
    setUploadError(null);
    setUploadingDoc(true);
    setUploadPct(6);
    setUploadingName(file.name);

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
      const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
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
                : t("Estudio / Documento Clínico", "Clinical Study / Document"),
            fecha: todayKey(),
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
      if (!regRes.ok || !regJson?.ok) throw new Error(regJson?.error || "No se pudo registrar el documento");
      if (Array.isArray(regJson.docs)) setLocalDocs(regJson.docs);
      if (regJson.notebook) {
        hasLocalChatUpdateRef.current = true;
        setMessages(regJson.notebook.mensajes || []);
        setMemory(regJson.notebook.memoriaViva || memory);
      }
      setMobilePane("chat");
    } catch (err: any) {
      if (err?.message !== "__ABORTED__") {
        setUploadError(err?.message || t("No se pudo subir el documento.", "Could not upload document."));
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
    if (file) void uploadFile(file);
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

  const isCaregiver = viewerRole === "cuidador";
  const quickPrompts = [
    {
      Icon: TrendingUp,
      tone: "text-[#4c0eb3] bg-[#EEF2FF]",
      text: isCaregiver
        ? t(`¿Cuáles son los últimos avances de ${firstName}?`, `What are ${firstName}'s latest advances?`)
        : t("¿Cuáles han sido mis últimos avances?", "What have my latest advances been?"),
    },
    {
      Icon: Stethoscope,
      tone: "text-[#1F5F8B] bg-[#EAF3FA]",
      text: t("Dame un resumen corto para el médico", "Give me a short summary for the doctor"),
    },
    {
      Icon: HeartPulse,
      tone: "text-[#c42342] bg-[#FDECEF]",
      text: t("Dame un resumen corto para el sanador", "Give me a short summary for the healer"),
    },
    {
      Icon: FileText,
      tone: "text-[#8A6100] bg-[#FDF5E4]",
      text: t("¿Qué dicen los últimos estudios y notas?", "What do the latest studies and notes say?"),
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
    <main className="mt-2 flex h-[calc(100vh-155px)] min-h-[520px] flex-col overflow-hidden font-sans text-[#1E192B]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void uploadFile(f);
        }}
      />

      {/* Selector móvil */}
      <div className="mb-3 flex items-center gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-[#1E192B]/[0.08] lg:hidden">
        <MobileTab id="sources" label={t("Fuentes", "Sources")} Icon={FileText} count={docs.length} />
        <MobileTab id="chat" label="Pono" Icon={MessageCircle} />
        <MobileTab
          id="studio"
          label={canDownloadReports ? t("Informes", "Reports") : t("Ficha", "Chart")}
          Icon={Sparkles}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
        {/* =============================== FUENTES =============================== */}
        {!leftOpen ? (
          <aside className={`${CARD} hidden w-[56px] shrink-0 flex-col items-center gap-2.5 py-3 lg:flex`}>
            <IconBtn onClick={() => setLeftOpen(true)} title={t("Abrir Fuentes", "Open Sources")}>
              <PanelLeftOpen className="h-4 w-4" />
            </IconBtn>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t("Agregar fuente", "Add source")}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e32f0] text-white shadow-[0_4px_12px_rgba(14, 50, 240,0.35)] transition hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
            </button>
            <span className="mt-1 text-[10px] font-bold text-[#1E192B]/45">{docs.length}</span>
          </aside>
        ) : (
          <aside
            {...dragHandlers}
            className={`${CARD} relative flex-col overflow-hidden lg:w-[290px] lg:shrink-0 xl:w-[320px] ${
              mobilePane === "sources" ? "flex min-h-[62vh]" : "hidden lg:flex"
            }`}
          >
            <PanelHeader
              Icon={FileText}
              title={t("Fuentes", "Sources")}
              subtitle={t(`${docs.length} archivos integrados`, `${docs.length} files integrated`)}
              tone="bg-[#EEF2FF] text-[#0e32f0]"
            >
              <span className="hidden lg:block">
                <IconBtn onClick={() => setLeftOpen(false)} title={t("Contraer", "Collapse")}>
                  <PanelLeftClose className="h-4 w-4" />
                </IconBtn>
              </span>
            </PanelHeader>

            <div className="space-y-2.5 px-3 pt-3">
              <button
                type="button"
                disabled={uploadingDoc}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[#0e32f0]/40 bg-[#F4FBFA] py-3 text-xs font-bold text-[#4c0eb3] transition hover:border-[#0e32f0] hover:bg-[#EEF2FF] disabled:opacity-50"
              >
                <UploadCloud className="h-4 w-4" />
                {t("Agregar o arrastrar archivo", "Add or drop a file")}
              </button>

              {docs.length > 4 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#1E192B]/35" />
                  <input
                    value={sourceQuery}
                    onChange={(e) => setSourceQuery(e.target.value)}
                    placeholder={t("Buscar en fuentes…", "Search sources…")}
                    className="w-full rounded-xl bg-[#F6F4F0] py-2 pl-8 pr-3 text-xs text-[#1E192B] placeholder:text-[#1E192B]/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0e32f0]/40"
                  />
                </div>
              )}
            </div>

            {uploadingDoc && (
              <div className="mx-3 mt-2.5 rounded-2xl bg-[#F4FBF9] p-3 ring-1 ring-[#0e32f0]/20">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-[#4c0eb3]">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                    <span className="truncate">
                      {uploadPct >= 90 ? t("Pono está leyendo…", "Pono is reading…") : uploadingName}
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
              <div className="mx-3 mt-2.5 flex items-start justify-between gap-2 rounded-xl bg-[#FFF5F7] px-3 py-2 text-[11px] font-semibold text-[#B83253] ring-1 ring-[#c42342]/15">
                <span className="line-clamp-2">{uploadError}</span>
                <button type="button" onClick={() => setUploadError(null)} aria-label="Cerrar">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex-1 space-y-1 overflow-y-auto p-3">
              {docs.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-4 py-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F6F4F0] text-[#1E192B]/35">
                    <FileText className="h-6 w-6" />
                  </span>
                  <p className="mt-3 text-xs font-bold text-[#1E192B]/75">
                    {t("Aún no hay fuentes", "No sources yet")}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#1E192B]/50">
                    {t(
                      "Sube PDFs, Word o fotos de estudios y recetas. Pono los lee automáticamente.",
                      "Upload PDFs, Word files or photos. Pono reads them automatically."
                    )}
                  </p>
                </div>
              ) : filteredDocs.length === 0 ? (
                <p className="py-6 text-center text-[11px] text-[#1E192B]/50">
                  {t("Sin resultados para tu búsqueda.", "No matches found.")}
                </p>
              ) : (
                filteredDocs.map(({ d: doc, idx }) => {
                  const kind = getDocKind(doc);
                  return (
                    <div
                      key={doc.id ?? idx}
                      className="group flex items-center gap-2.5 rounded-2xl p-2 transition hover:bg-[#F6F4F0]"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${kind.tile}`}>
                          <kind.Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[12.5px] font-semibold text-[#1E192B]">
                            {doc.titulo || doc.archivoNombre || t("Documento", "Document")}
                          </span>
                          <span className="block truncate text-[10.5px] text-[#1E192B]/45">
                            {kind.label} {doc.fecha ? `· ${fmtDate(doc.fecha)}` : ""}
                          </span>
                        </span>
                      </button>
                      <div className="flex shrink-0 items-center opacity-100 transition lg:opacity-0 lg:group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          title={t("Ver", "View")}
                          className="rounded-lg p-1.5 text-[#1E192B]/45 hover:bg-white hover:text-[#0e32f0]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDoc(idx)}
                          title={t("Eliminar", "Delete")}
                          className="rounded-lg p-1.5 text-[#1E192B]/35 hover:bg-white hover:text-[#c42342]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {dragOver && (
              <div className="pointer-events-none absolute inset-2 z-10 flex flex-col items-center justify-center rounded-[20px] border-2 border-dashed border-[#0e32f0] bg-[#EEF2FF]/95 text-[#4c0eb3]">
                <UploadCloud className="h-8 w-8" />
                <p className="mt-2 text-sm font-bold">{t("Suelta el archivo aquí", "Drop the file here")}</p>
              </div>
            )}
          </aside>
        )}

        {/* ============================== CHAT PONO ============================== */}
        <section
          {...dragHandlers}
          className={`${CARD} relative flex-1 flex-col overflow-hidden lg:min-w-0 ${
            mobilePane === "chat" ? "flex min-h-[70vh]" : "hidden lg:flex"
          }`}
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#1E192B]/[0.06] px-5 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <PonoAvatar />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-[15px] font-bold text-[#1E192B]">
                    {t(`Bitácora de ${firstName}`, `${firstName}'s Notebook`)}
                  </h2>
                  <span className="hidden rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#4c0eb3] sm:inline">
                    {stageLabel}
                  </span>
                </div>
                <p className="flex items-center gap-1.5 truncate text-[11px] text-[#1E192B]/50">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#3CC48F]" />
                  {t(`Pono conectado a ${totalActiveSources} fuentes`, `Pono connected to ${totalActiveSources} sources`)}
                </p>
              </div>
            </div>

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
                  title={t("Limpia la conversación; tu memoria y avances se conservan", "Clears chat; memory is kept")}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-[#1E192B]/55 ring-1 ring-[#1E192B]/10 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t("Nueva conversación", "New chat")}</span>
                </button>
              ))}
          </div>

          <div className="flex-1 overflow-y-auto bg-gradient-to-b from-white to-[#FCFBF9] px-4 py-6 sm:px-8">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
              {displayMessages.length === 0 ? (
                <div className="my-auto animate-fade-in py-6 text-center">
                  <div className="flex justify-center">
                    <PonoAvatar size="lg" />
                  </div>
                  <h3 className="mx-auto mt-4 max-w-lg text-[22px] font-bold leading-tight tracking-tight text-[#1E192B] sm:text-[26px]">
                    {isCaregiver
                      ? t(`¿Qué quieres saber de ${firstName} hoy?`, `What would you like to know about ${firstName}?`)
                      : t(`Hola ${firstName}, ¿qué quieres consultar hoy?`, `Hi ${firstName}, what would you like to ask?`)}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#1E192B]/55">
                    {t(
                      "Pregúntame o cuéntame un avance. Respondo corto y exacto con tus estudios, tu diagnóstico y las notas de tus sanadores.",
                      "Ask me or share an update. I answer briefly using your studies, diagnosis and healer notes."
                    )}
                  </p>

                  <div className="mx-auto mt-7 grid max-w-2xl grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                    {quickPrompts.map(({ Icon, tone, text }) => (
                      <button
                        key={text}
                        type="button"
                        onClick={() => void sendMessage(text)}
                        className="group flex items-center gap-3 rounded-2xl bg-white p-3.5 ring-1 ring-[#1E192B]/[0.08] transition hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(30, 25, 43,0.08)] hover:ring-[#0e32f0]/30"
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="flex-1 text-[13px] font-semibold leading-snug text-[#1E192B]/85">{text}</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#1E192B]/25 transition group-hover:text-[#0e32f0]" />
                      </button>
                    ))}
                  </div>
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
                  {quickPrompts.slice(0, 3).map(({ Icon, text }) => (
                    <button
                      key={text}
                      type="button"
                      disabled={sending}
                      onClick={() => void sendMessage(text)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-semibold text-[#1E192B]/70 ring-1 ring-[#1E192B]/10 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3] hover:ring-[#0e32f0]/30 disabled:opacity-50"
                    >
                      <Icon className="h-3 w-3" />
                      {text}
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

        {/* =========================== RESUMEN E INFORMES =========================== */}
        {!rightOpen ? (
          <aside className={`${CARD} hidden w-[56px] shrink-0 flex-col items-center gap-2.5 py-3 lg:flex`}>
            <IconBtn
              onClick={() => setRightOpen(true)}
              title={canDownloadReports ? t("Abrir Informes", "Open Reports") : t("Abrir Ficha", "Open Chart")}
            >
              <PanelRightOpen className="h-4 w-4" />
            </IconBtn>
            {canDownloadReports && (
              <>
                <button
                  type="button"
                  onClick={() => openConsult("medico")}
                  title={t("Informe Médico", "Medical Report")}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#0e32f0] transition hover:brightness-95"
                >
                  <Stethoscope className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openConsult("sanador")}
                  title={t("Sanación Holística", "Holistic Healing Report")}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDECEF] text-[#ec3657] transition hover:brightness-95"
                >
                  <HeartPulse className="h-4 w-4" />
                </button>
              </>
            )}
          </aside>
        ) : (
          <aside
            className={`${CARD} flex-col overflow-hidden lg:w-[300px] lg:shrink-0 xl:w-[330px] ${
              mobilePane === "studio" ? "flex min-h-[62vh]" : "hidden lg:flex"
            }`}
          >
            <PanelHeader
              Icon={Sparkles}
              title={
                canDownloadReports
                  ? t("Resumen e Informes", "Summary & Reports")
                  : t("Resumen de acompañamiento", "Support summary")
              }
              subtitle={
                canDownloadReports
                  ? t("Médico y Sanación Holística", "Medical & Holistic Healing")
                  : t("Consulta interna sin descarga", "View-only · No report download")
              }
              tone="bg-[#FDECEF] text-[#ec3657]"
            >
              <span className="hidden lg:block">
                <IconBtn onClick={() => setRightOpen(false)} title={t("Contraer", "Collapse")}>
                  <PanelRightClose className="h-4 w-4" />
                </IconBtn>
              </span>
            </PanelHeader>

            <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
              {/* Botones de informes (solo para la paciente titular) */}
              {canDownloadReports && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openConsult("medico")}
                    className="group flex flex-col items-start gap-2.5 rounded-2xl bg-gradient-to-br from-[#E6F5F3] to-[#D3EDEA] p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0e32f0] text-white shadow-sm">
                      <Stethoscope className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[12.5px] font-bold leading-tight text-[#145357]">
                        {t("Informe médico", "Medical report")}
                      </span>
                      <span className="mt-0.5 flex items-center gap-0.5 text-[10.5px] font-semibold text-[#145357]/70">
                        {t("Abrir", "Open")} <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openConsult("sanador")}
                    className="group flex flex-col items-start gap-2.5 rounded-2xl bg-gradient-to-br from-[#FFF0F3] to-[#FCDDE4] p-3.5 text-left transition hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ec3657] text-white shadow-sm">
                      <HeartPulse className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-[12.5px] font-bold leading-tight text-[#c42342]">
                        {t("Sanación holística", "Holistic healing")}
                      </span>
                      <span className="mt-0.5 flex items-center gap-0.5 text-[10.5px] font-semibold text-[#c42342]/70">
                        {t("Abrir", "Open")} <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </span>
                  </button>
                </div>
              )}

              {/* Diagnóstico */}
              <div className="rounded-2xl bg-[#FCFBF9] p-3.5 ring-1 ring-[#1E192B]/[0.07]">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#1E192B]/45">
                    {t("Diagnóstico", "Diagnosis")}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDiagnosticoModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold text-[#0e32f0] transition hover:bg-[#EEF2FF]"
                  >
                    <Pencil className="h-3 w-3" />
                    {t("Editar", "Edit")}
                  </button>
                </div>
                <span className="mt-1.5 inline-block rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10.5px] font-bold text-[#4c0eb3]">
                  {stageLabel}
                </span>
                {diagnosisSummary ? (
                  <p className="mt-2 line-clamp-4 text-xs leading-relaxed text-[#1E192B]/80">{diagnosisSummary}</p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDiagnosticoModalOpen(true)}
                    className="mt-2 w-full rounded-xl border border-dashed border-[#1E192B]/15 py-2 text-xs font-semibold text-[#1E192B]/55 hover:bg-white"
                  >
                    + {t("Agregar diagnóstico", "Add diagnosis")}
                  </button>
                )}
                {ficha?.alergias && (
                  <p className="mt-2 rounded-lg bg-[#FFF5F7] px-2.5 py-1.5 text-[11px] text-[#c42342]">
                    <strong>{t("Alergias:", "Allergies:")}</strong> {ficha.alergias}
                  </p>
                )}
              </div>

              {/* Avances en línea de tiempo */}
              <div className="rounded-2xl bg-[#FCFBF9] p-3.5 ring-1 ring-[#1E192B]/[0.07]">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#0e32f0]">
                  {t("Últimos avances", "Latest advances")}
                </span>
                {memory.avancesClave.length === 0 ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-[#1E192B]/50">
                    {t(
                      "Cuéntale a Pono cómo vas y aquí aparecerán tus avances.",
                      "Tell Pono how you're doing and your advances will appear here."
                    )}
                  </p>
                ) : (
                  <ol className="relative mt-2.5 space-y-2.5 border-l-2 border-[#0e32f0]/20 pl-3.5">
                    {memory.avancesClave.slice(0, 4).map((adv, i) => (
                      <li key={i} className="relative text-[11.5px] leading-snug text-[#1E192B]/80">
                        <span
                          className={`absolute -left-[19.5px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-[#FCFBF9] ${
                            i === 0 ? "bg-[#0e32f0]" : "bg-[#0e32f0]/35"
                          }`}
                        />
                        <span className="line-clamp-2">{adv}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Notas de los sanadores */}
              {report15d.healerNotes.length > 0 && (
                <div className="space-y-2">
                  <span className="block text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#c42342]">
                    {t("Notas de tus sanadores", "Healer notes")} ({report15d.healerNotes.length})
                  </span>
                  {report15d.healerNotes.slice(0, 4).map((note, idx) => (
                    <div key={`hn-${idx}`} className="rounded-2xl border-l-[3px] border-[#ec3657] bg-[#FFF8F9] p-3.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[#1E192B]">{note.healer}</span>
                        <span className="text-[10px] text-[#1E192B]/40">{fmtDate(note.date)}</span>
                      </div>
                      <p className="mt-1 line-clamp-3 text-[11.5px] leading-relaxed text-[#1E192B]/75">
                        {note.advised || note.observed || note.notes}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[#1E192B]/[0.06] p-3">
              <button
                type="button"
                onClick={() => setMedsModalOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-[#F6F4F0] px-3 py-2.5 text-left transition hover:bg-[#FDECEF]"
              >
                <Pill className="h-4 w-4 shrink-0 text-[#c42342]" />
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-bold text-[#1E192B]">{t("Medicinas", "Meds")}</span>
                  <span className="block text-[10px] text-[#1E192B]/50">
                    {takenToday}/{meds.length} {t("hoy", "today")}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDoctorsModalOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-[#F6F4F0] px-3 py-2.5 text-left transition hover:bg-[#EEF2FF]"
              >
                <Stethoscope className="h-4 w-4 shrink-0 text-[#0e32f0]" />
                <span className="min-w-0">
                  <span className="block text-[11.5px] font-bold text-[#1E192B]">{t("Médicos", "Doctors")}</span>
                  <span className="block text-[10px] text-[#1E192B]/50">
                    {doctors.length} {t("registrados", "saved")}
                  </span>
                </span>
              </button>
            </div>
          </aside>
        )}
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

      {medsModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setMedsModalOpen(false)}
        >
          <div
            className="w-full max-w-md animate-sheet-up space-y-4 rounded-t-[26px] bg-white p-5 shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E192B]/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
                  <Pill className="h-4 w-4" />
                </span>
                <div>
                  <h4 className="text-base font-bold text-[#1E192B]">{t("Medicinas activas", "Active medications")}</h4>
                  <p className="text-xs text-[#1E192B]/55">
                    {takenToday}/{meds.length} {t("tomadas hoy", "taken today")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMedsModalOpen(false);
                    openSheet("add-med", { kind: "med" });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0e32f0] px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Agregar", "Add")}
                </button>
                <button
                  type="button"
                  onClick={() => setMedsModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0]"
                  aria-label={t("Cerrar", "Close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {meds.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#1E192B]/50">
                {t("Sin medicinas registradas aún.", "No medications recorded yet.")}
              </p>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto">
                {meds.map((m: any, idx: number) => {
                  const mid = m.id ?? idx;
                  const key = `med-${mid}`;
                  const horarios: string[] =
                    Array.isArray(m.horarios) && m.horarios.length > 0 ? m.horarios : [m.horario || "08:00 AM"];
                  const taken = isMedFullyTaken(m, idx);
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ring-1 transition ${
                        taken ? "bg-[#F4FBFA] ring-[#0e32f0]/20" : "bg-white ring-[#1E192B]/[0.08]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const nextVal = !taken;
                          const patch: Record<string, boolean> = { [key]: nextVal };
                          horarios.forEach((_, dIdx) => {
                            patch[`med-${mid}-${dIdx}`] = nextVal;
                          });
                          updateDaily({ habits: patch });
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                            taken ? "border-[#0e32f0] bg-[#0e32f0] text-white" : "border-[#1E192B]/20 bg-white"
                          }`}
                        >
                          {taken && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="min-w-0">
                          <span className={`block truncate text-[13px] font-bold ${taken ? "text-[#1E192B]/50 line-through" : ""}`}>
                            {m.nombre}
                          </span>
                          <span className="block truncate text-[11px] text-[#1E192B]/55">
                            {[m.dosis, m.horario].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction("delete_medication", { index: idx }, t("Eliminado", "Removed"))}
                        className="rounded-lg p-1.5 text-[#1E192B]/30 hover:bg-[#FDECEF] hover:text-[#c42342]"
                        aria-label={t("Eliminar", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {doctorsModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setDoctorsModalOpen(false)}
        >
          <div
            className="w-full max-w-md animate-sheet-up space-y-4 rounded-t-[26px] bg-white p-5 shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1E192B]/[0.08] pb-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#0e32f0]">
                  <Stethoscope className="h-4 w-4" />
                </span>
                <h4 className="text-base font-bold text-[#1E192B]">{t("Médicos tratantes", "Treating doctors")}</h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDoctorsModalOpen(false);
                    openSheet("contacts", { rol: "Oncólogo" });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0e32f0] px-3 py-1.5 text-xs font-bold text-white hover:brightness-110"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Agregar", "Add")}
                </button>
                <button
                  type="button"
                  onClick={() => setDoctorsModalOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F4F0]"
                  aria-label={t("Cerrar", "Close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {doctors.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#1E192B]/50">
                {t("Sin médicos registrados aún.", "No doctors recorded yet.")}
              </p>
            ) : (
              <div className="max-h-72 space-y-1.5 overflow-y-auto">
                {doctors.map((d) => (
                  <div key={d.name} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-2.5 ring-1 ring-[#1E192B]/[0.08]">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0e32f0] to-[#0e32f0] text-sm font-bold text-white">
                      {d.name.replace(/^(Dra?\.?\s*)/i, "").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-bold text-[#1E192B]">{d.name}</p>
                      <p className="truncate text-[11px] text-[#1E192B]/55">
                        {d.rol || t("Médico", "Doctor")} {d.telefono ? `· ${d.telefono}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
