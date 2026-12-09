"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Languages,
  LayoutTemplate,
  Lock,
  Mail,
  Music,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Type,
  Users,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SubirArchivoCloudinary } from "@/components/compartido/SubirArchivoCloudinary";
import {
  DEFAULT_WEB_CMS,
  type BilingualText,
  type WebCmsBlockKey,
  type WebCmsConfig,
} from "@/lib/web-cms";

interface SitioWebSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  showToast?: (msg: string) => void;
}

type SiteArea = "home" | "auth" | "layout";

const AREA_BLOCKS: Record<
  SiteArea,
  Array<{
    id: WebCmsBlockKey;
    es: string;
    en: string;
    descEs: string;
    descEn: string;
    viewHref: string;
  }>
> = {
  home: [
    {
      id: "hero",
      es: "Hero (Portada)",
      en: "Hero",
      descEs:
        "La primera sección que ven los visitantes: etiqueta superior, título principal, descripción, botones e imagen de portada.",
      descEn:
        "The first section visitors see: top badge, main title, description, buttons and hero image.",
      viewHref: "/#inicio",
    },
    {
      id: "marquee",
      es: "Cinta en movimiento",
      en: "Marquee",
      descEs:
        "Frases que se desplazan horizontalmente debajo de la portada principal.",
      descEn: "Scrolling ribbon phrases displayed right below the hero.",
      viewHref: "/#inicio",
    },
    {
      id: "story",
      es: "Quiénes somos",
      en: "About us",
      descEs:
        "Las 3 pestañas interactivas de Nuestra Esencia (Quiénes somos, Qué hacemos, Nuestro objetivo) con sus textos e imágenes.",
      descEn:
        "The 3 interactive Our Essence tabs (Who we are, What we do, Our goal) with their texts and photos.",
      viewHref: "/#que-brindamos",
    },
    {
      id: "team",
      es: "Equipo humano",
      en: "Care team",
      descEs:
        "Encabezado y las 4 tarjetas fotográficas de acompañamiento especializado.",
      descEn: "Section header and the 4 specialized care team cards.",
      viewHref: "/#equipo-especializado",
    },
    {
      id: "library",
      es: "Prácticas (Bento)",
      en: "Practices showcase",
      descEs:
        "Mosaico fotográfico de 5 tarjetas que muestra lo que encontrarán al registrarse.",
      descEn: "5-card Bento photo showcase of practices available inside.",
      viewHref: "/#que-encuentras",
    },
    {
      id: "bitacora",
      es: "Bitácora y Testimonio",
      en: "Medical log & Quote",
      descEs:
        "Sección de trazabilidad médica compartida, frase testimonial y botón final de registro.",
      descEn:
        "Shared medical tracking section, testimonial quote and final CTA.",
      viewHref: "/#bitacora-trazabilidad",
    },
  ],
  auth: [
    {
      id: "login",
      es: "Iniciar sesión (Login)",
      en: "Sign in (Login)",
      descEs:
        "Configura el video o imagen de fondo y todos los textos del Login (Familias, Sanadores y Administradores).",
      descEn:
        "Configure background video or image and all Sign-In texts (Families, Healers & Admins).",
      viewHref: "/auth/login",
    },
    {
      id: "register",
      es: "Crear cuenta (Registro)",
      en: "Sign up (Register)",
      descEs:
        "Textos de bienvenida y tarjetas de elección de rol (Paciente / Cuidador) al registrarse.",
      descEn:
        "Welcome texts and role selection cards (Patient / Caregiver) on the registration page.",
      viewHref: "/auth/registro",
    },
    {
      id: "recover",
      es: "Recuperar contraseña",
      en: "Reset password",
      descEs:
        "Título, instrucciones y botón de la pantalla de recuperación de contraseña.",
      descEn: "Title, instructions and button on the password reset page.",
      viewHref: "/auth/recuperar-password",
    },
  ],
  layout: [
    {
      id: "navbar",
      es: "Barra superior (Menú)",
      en: "Top Navbar",
      descEs:
        "Logo, nombre de la marca, nombres de los enlaces de navegación y botón principal.",
      descEn: "Brand logo, name, navigation link labels and main CTA button.",
      viewHref: "/",
    },
    {
      id: "footer",
      es: "Pie de página (Footer)",
      en: "Footer",
      descEs:
        "Visibilidad, lema junto al logo y texto de derechos reservados en la parte inferior.",
      descEn: "Visibility, tagline next to logo and copyright notice.",
      viewHref: "/",
    },
  ],
};

/* ========================================================================= */
/*  COMPONENTES REUTILIZABLES ESTILO NARA (BlockHeader, FieldCard, SaveBar…) */
/* ========================================================================= */

const inputClass =
  "w-full rounded-xl border border-[#261C14]/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#261C14] placeholder:text-[#261C14]/35 focus:outline-none focus:border-[#E8809A] focus:bg-white focus:ring-2 focus:ring-[#E8809A]/15 transition";

function FieldCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#261C14]/10 bg-white p-5 shadow-[0_4px_20px_rgba(38,35,34,0.04)] sm:p-6">
      <h3 className="mb-4 flex items-center gap-2 text-sm font-extrabold text-[#261C14]">
        {icon && <span className="text-[#C94A6A]">{icon}</span>}
        {title}
      </h3>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function TextField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  multiline,
  rows = 3,
  maxLength,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-[#261C14]">{label}</span>
        {maxLength && (
          <span className="text-[11px] text-[#261C14]/45">
            {(value || "").length}/{maxLength}
          </span>
        )}
      </div>
      {multiline ? (
        <textarea
          className={`${inputClass} resize-y leading-relaxed`}
          rows={rows}
          value={value || ""}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          type="text"
          className={inputClass}
          value={value || ""}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {hint && (
        <span className="mt-1 block text-[11px] text-[#261C14]/50">{hint}</span>
      )}
    </label>
  );
}

function MediaField({
  label,
  hint,
  value,
  onChange,
  accept = "image/*",
  isEs,
  isVideo = false,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  accept?: string;
  isEs: boolean;
  isVideo?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [value]);

  return (
    <div className="space-y-3">
      <SubirArchivoCloudinary
        isEs={isEs}
        accept={accept}
        folder="love-heals-effect/web-cms"
        label={label}
        currentUrl={value}
        onUploaded={({ url }) => onChange(url)}
      />
      <TextField
        label={isEs ? "O pega un enlace directo (URL)" : "Or paste a direct URL"}
        hint={hint}
        value={value}
        onChange={onChange}
        placeholder="https://... o /img/..."
      />
      <div className="relative flex aspect-16/7 items-center justify-center overflow-hidden rounded-xl border border-[#261C14]/10 bg-[#FAF8F5]">
        {value?.trim() && !broken ? (
          isVideo ? (
            <video
              key={value.trim()}
              src={value.trim()}
              muted
              loop
              autoPlay
              playsInline
              className="h-full w-full object-cover"
              onError={() => setBroken(true)}
            />
          ) : (
            <img
              src={value.trim()}
              alt="Preview"
              className="h-full w-full object-cover"
              onError={() => setBroken(true)}
            />
          )
        ) : (
          <span className="text-xs font-semibold text-[#261C14]/45">
            {broken
              ? isEs
                ? "No se pudo cargar el archivo"
                : "Could not load media"
              : isEs
                ? "Sin archivo seleccionado"
                : "No media selected"}
          </span>
        )}
      </div>
    </div>
  );
}

function ToggleField({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span className="block text-xs font-bold text-[#261C14]">{label}</span>
        {hint && (
          <span className="block text-[11px] text-[#261C14]/50">{hint}</span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
          checked ? "bg-[#5C8D67]" : "bg-[#261C14]/20"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-5" : ""
          }`}
        />
      </button>
    </div>
  );
}

function WordsField({
  label,
  hint,
  value,
  onChange,
  isEs,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  isEs: boolean;
}) {
  const [draft, setDraft] = useState("");
  const words = (value || "")
    .split("·")
    .map((w) => w.trim())
    .filter(Boolean);

  const commit = (list: string[]) => onChange(list.join(" · "));
  const add = () => {
    const w = draft.trim().replace(/·/g, "");
    if (!w) return;
    commit([...words, w]);
    setDraft("");
  };
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= words.length) return;
    const next = [...words];
    [next[i], next[j]] = [next[j], next[i]];
    commit(next);
  };

  return (
    <div>
      <span className="mb-1.5 block text-xs font-bold text-[#261C14]">
        {label}
      </span>
      <div className="mb-3 flex flex-wrap gap-2">
        {words.length === 0 && (
          <span className="text-xs text-[#261C14]/45">
            {isEs ? "Aún no hay frases" : "No phrases yet"}
          </span>
        )}
        {words.map((w, i) => (
          <span
            key={`${w}-${i}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#FCECEE] py-1 pl-3 pr-1.5 text-xs font-bold text-[#C94A6A]"
          >
            <button
              type="button"
              onClick={() => move(i, -1)}
              disabled={i === 0}
              className="cursor-pointer px-0.5 opacity-60 hover:opacity-100 disabled:opacity-20"
              title="Mover antes"
            >
              ‹
            </button>
            {w}
            <button
              type="button"
              onClick={() => move(i, 1)}
              disabled={i === words.length - 1}
              className="cursor-pointer px-0.5 opacity-60 hover:opacity-100 disabled:opacity-20"
              title="Mover después"
            >
              ›
            </button>
            <button
              type="button"
              onClick={() => commit(words.filter((_, k) => k !== i))}
              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:bg-[#E8809A]/25"
              title="Quitar"
            >
              ✕
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          className={inputClass}
          value={draft}
          placeholder={
            isEs
              ? "Escribe una frase y presiona Enter…"
              : "Type a phrase and press Enter…"
          }
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button
          type="button"
          onClick={add}
          className="shrink-0 cursor-pointer rounded-xl bg-[#C94A6A] px-4 text-xs font-bold text-white transition hover:bg-[#b23d5b]"
        >
          {isEs ? "Agregar" : "Add"}
        </button>
      </div>
      {hint && (
        <span className="mt-1 block text-[11px] text-[#261C14]/50">{hint}</span>
      )}
    </div>
  );
}

function ItemTabs({
  items,
  activeIndex,
  onSelect,
}: {
  items: Array<{ id: string; label: string; hidden?: boolean }>;
  activeIndex: number;
  onSelect: (idx: number) => void;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-1.5">
      {items.map((it, idx) => {
        const isActive = idx === activeIndex;
        return (
          <button
            key={it.id || idx}
            type="button"
            onClick={() => onSelect(idx)}
            className={`inline-flex max-w-[240px] cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              isActive
                ? "border-[#C94A6A]/35 bg-[#FCECEE] text-[#C94A6A]"
                : "border-[#261C14]/10 bg-white text-[#261C14]/80 hover:border-[#C94A6A]/30 hover:text-[#C94A6A]"
            }`}
          >
            {it.hidden && <EyeOff className="h-3.5 w-3.5 text-[#261C14]/40" />}
            <span className="truncate">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ========================================================================= */
/*  SECCIÓN PRINCIPAL: EDITOR DE CONTENIDO WEB Y LOGIN ESTILO NARA           */
/* ========================================================================= */

export function SitioWebSection({ t, isEs, showToast }: SitioWebSectionProps) {
  const { webCms, refreshWebCms } = useLanguage();

  const [area, setArea] = useState<SiteArea>("home");
  const [blockKey, setBlockKey] = useState<WebCmsBlockKey>("hero");
  const [editLang, setEditLang] = useState<"es" | "en">(isEs ? "es" : "en");
  const [autoTranslate, setAutoTranslate] = useState(true);

  const [savedConfig, setSavedConfig] = useState<WebCmsConfig>(() =>
    JSON.parse(JSON.stringify(webCms))
  );
  const [draftConfig, setDraftConfig] = useState<WebCmsConfig>(() =>
    JSON.parse(JSON.stringify(webCms))
  );

  const [itemIdx, setItemIdx] = useState(0);
  const [loginPreviewMode, setLoginPreviewMode] = useState<
    "familia" | "sanador" | "admin"
  >("familia");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  /* Sincronizar al recibir datos iniciales desde el contexto */
  useEffect(() => {
    setSavedConfig(JSON.parse(JSON.stringify(webCms)));
    setDraftConfig((prev) => {
      // Solo sobrescribir si el usuario no ha tocado aún el borrador actual
      if (JSON.stringify(prev) === JSON.stringify(DEFAULT_WEB_CMS)) {
        return JSON.parse(JSON.stringify(webCms));
      }
      return prev;
    });
  }, [webCms]);

  const currentBlockSaved = savedConfig[blockKey];
  const currentBlockDraft = draftConfig[blockKey];

  const dirty = useMemo(
    () =>
      JSON.stringify(currentBlockDraft) !== JSON.stringify(currentBlockSaved),
    [currentBlockDraft, currentBlockSaved]
  );

  const handleSelectArea = (nextArea: SiteArea) => {
    if (nextArea === area) return;
    if (
      dirty &&
      !window.confirm(
        t(
          "Tienes cambios sin guardar en este bloque. ¿Deseas descartarlos?",
          "You have unsaved changes in this block. Discard them?"
        )
      )
    ) {
      return;
    }
    if (dirty) {
      setDraftConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(savedConfig[blockKey])),
      }));
    }
    setArea(nextArea);
    setBlockKey(AREA_BLOCKS[nextArea][0].id);
    setItemIdx(0);
    setMessage(null);
  };

  const handleSelectBlock = (nextBlock: WebCmsBlockKey) => {
    if (nextBlock === blockKey) return;
    if (
      dirty &&
      !window.confirm(
        t(
          "Tienes cambios sin guardar en este bloque. ¿Deseas descartarlos?",
          "You have unsaved changes in this block. Discard them?"
        )
      )
    ) {
      return;
    }
    if (dirty) {
      setDraftConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(savedConfig[blockKey])),
      }));
    }
    setBlockKey(nextBlock);
    setItemIdx(0);
    setMessage(null);
  };

  const updateBlock = useCallback(
    <K extends WebCmsBlockKey>(
      key: K,
      updater: (prev: WebCmsConfig[K]) => WebCmsConfig[K]
    ) => {
      setMessage(null);
      setDraftConfig((prev) => ({
        ...prev,
        [key]: updater(prev[key]),
      }));
    },
    []
  );

  const setBi = (pair: BilingualText, val: string): BilingualText => ({
    ...pair,
    [editLang]: val,
  });

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/web-cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blockKey,
          data: draftConfig[blockKey],
          autoTranslateFrom: autoTranslate ? editLang : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || t("Error al guardar", "Error saving"));
      }
      const nextBlockData = data.data || draftConfig[blockKey];
      setSavedConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(nextBlockData)),
      }));
      setDraftConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(nextBlockData)),
      }));
      await refreshWebCms();
      const okMsg = autoTranslate
        ? t(
            "✓ Cambios guardados y traducidos automáticamente",
            "✓ Changes saved and auto-translated"
          )
        : t("✓ Cambios guardados en el sitio web", "✓ Website changes saved");
      setMessage({ type: "success", text: okMsg });
      showToast?.(okMsg);
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.message || t("No se pudo guardar", "Could not save"),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setDraftConfig((prev) => ({
      ...prev,
      [blockKey]: JSON.parse(JSON.stringify(savedConfig[blockKey])),
    }));
    setMessage(null);
  };

  const handleRestoreDefault = async () => {
    if (
      !window.confirm(
        t(
          "¿Restaurar este bloque a sus textos e imágenes originales de fábrica?",
          "Restore this block to its original factory texts and images?"
        )
      )
    ) {
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/web-cms?block=${blockKey}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Error");
      }
      const defData = JSON.parse(JSON.stringify(DEFAULT_WEB_CMS[blockKey]));
      setSavedConfig((prev) => ({ ...prev, [blockKey]: defData }));
      setDraftConfig((prev) => ({ ...prev, [blockKey]: defData }));
      await refreshWebCms();
      const msg = t(
        "✓ Bloque restaurado al diseño original",
        "✓ Block restored to original defaults"
      );
      setMessage({ type: "success", text: msg });
      showToast?.(msg);
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.message || t("Error al restaurar", "Error restoring"),
      });
    } finally {
      setSaving(false);
    }
  };

  const blockMeta =
    AREA_BLOCKS[area].find((b) => b.id === blockKey) || AREA_BLOCKS[area][0];

  const isBlockVisible =
    "visible" in (currentBlockDraft as any)
      ? Boolean((currentBlockDraft as any).visible)
      : undefined;

  return (
    <main className="mt-6 pb-24 text-[#261C14]">
      <div className="flex flex-col overflow-hidden rounded-[30px] border border-[#261C14]/10 bg-[#FAF8F5] shadow-[0_12px_36px_rgba(38,35,34,0.05)] lg:flex-row">
        {/* ================================================================= */}
        {/* SIDEBAR IZQUIERDO ESTILO NARA                                     */}
        {/* ================================================================= */}
        <aside className="flex shrink-0 flex-col justify-between border-b border-[#261C14]/8 bg-white/85 p-4 backdrop-blur-md lg:w-60 lg:border-b-0 lg:border-r">
          <div>
            <div className="mb-4 flex items-center gap-2.5 border-b border-[#261C14]/8 pb-3.5 px-1.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FCECEE] text-[#C94A6A]">
                <Globe className="h-4 w-4" />
              </span>
              <div className="leading-tight">
                <span className="block text-sm font-extrabold text-[#261C14]">
                  {t("Editor Web", "Website CMS")}
                </span>
                <span className="block font-serif text-xs italic text-[#239BA2]">
                  {t("Textos, fotos y login", "Texts, media & login")}
                </span>
              </div>
            </div>

            <nav className="flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
              {(
                [
                  {
                    id: "home" as SiteArea,
                    label: t("Página de Inicio", "Home Page"),
                    sub: t("6 bloques", "6 blocks"),
                    icon: LayoutTemplate,
                  },
                  {
                    id: "auth" as SiteArea,
                    label: t("Login y Registro", "Login & Sign Up"),
                    sub: t("Acceso y fondo", "Auth & media"),
                    icon: Lock,
                  },
                  {
                    id: "layout" as SiteArea,
                    label: t("Menú y Pie", "Navbar & Footer"),
                    sub: t("Logo y enlaces", "Logo & links"),
                    icon: Sparkles,
                  },
                ] as const
              ).map((navItem) => {
                const Icon = navItem.icon;
                const active = area === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => handleSelectArea(navItem.id)}
                    className={`flex shrink-0 cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition ${
                      active
                        ? "bg-[#FCECEE] text-[#C94A6A]"
                        : "text-[#261C14]/75 hover:bg-[#261C14]/5 hover:text-[#261C14]"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <div className="leading-tight">
                      <span className="block text-xs font-extrabold">
                        {navItem.label}
                      </span>
                      <span className="hidden text-[10px] opacity-65 lg:block">
                        {navItem.sub}
                      </span>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-4 hidden space-y-1.5 border-t border-[#261C14]/8 pt-3 lg:block">
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[#261C14]/75 transition hover:bg-[#261C14]/5 hover:text-[#261C14]"
            >
              <span>{t("Ver página principal", "View home page")}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="/auth/login"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[#261C14]/75 transition hover:bg-[#261C14]/5 hover:text-[#261C14]"
            >
              <span>{t("Ver pantalla de Login", "View Login page")}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </aside>

        {/* ================================================================= */}
        {/* PANEL DE EDICIÓN DE BLOQUES + VISTA PREVIA EN VIVO (NARA STYLE)   */}
        {/* ================================================================= */}
        <div className="flex-1 p-5 sm:p-7 lg:p-8">
          {/* Barra superior: Pestañas de bloques del área seleccionada + Selector de idioma */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#261C14]/10 bg-white p-1.5 shadow-2xs">
              {AREA_BLOCKS[area].map((b) => {
                const active = blockKey === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBlock(b.id)}
                    className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[#FCECEE] text-[#C94A6A]"
                        : "text-[#261C14]/75 hover:bg-[#FCECEE]/50 hover:text-[#C94A6A]"
                    }`}
                  >
                    {isEs ? b.es : b.en}
                  </button>
                );
              })}
            </div>

            {/* Selector de idioma a editar */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#261C14]/10 bg-white p-1 shadow-2xs">
              <Languages className="ml-2 h-3.5 w-3.5 text-[#239BA2]" />
              <button
                type="button"
                onClick={() => setEditLang("es")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  editLang === "es"
                    ? "bg-[#261C14] text-white"
                    : "text-[#261C14]/60 hover:text-[#261C14]"
                }`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => setEditLang("en")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  editLang === "en"
                    ? "bg-[#261C14] text-white"
                    : "text-[#261C14]/60 hover:text-[#261C14]"
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* BlockHeader estilo NARA */}
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-extrabold tracking-tight text-[#261C14]">
                  {isEs ? blockMeta.es : blockMeta.en}
                </h2>
                {isBlockVisible !== undefined && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                      isBlockVisible
                        ? "bg-[#5C8D67]/15 text-[#3F6B49]"
                        : "bg-[#261C14]/10 text-[#261C14]/60"
                    }`}
                  >
                    {isBlockVisible
                      ? t("Visible", "Visible")
                      : t("Oculto", "Hidden")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-[#261C14]/60">
                {isEs ? blockMeta.descEs : blockMeta.descEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDefault}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#261C14]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#261C14]/70 shadow-2xs transition hover:border-[#C94A6A] hover:text-[#C94A6A] disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("Restaurar original", "Reset default")}
              </button>

              <a
                href={blockMeta.viewHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#261C14]/15 bg-white px-4 py-2 text-xs font-bold text-[#261C14] shadow-2xs transition hover:border-[#239BA2] hover:text-[#239BA2]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("Ver en el sitio", "View on site")}
              </a>
            </div>
          </div>

          {/* =============================================================== */}
          {/* CONTENIDO DEL BLOQUE SELECCIONADO (3 COLS FORM + 2 COLS PREVIEW)*/}
          {/* =============================================================== */}

          {/* 1. HERO */}
          {blockKey === "hero" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Textos principales", "Main texts")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t("Mostrar sección Hero", "Show Hero section")}
                    checked={draftConfig.hero.visible}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <TextField
                    label={t("Etiqueta superior (Badge)", "Top badge")}
                    value={draftConfig.hero.badge[editLang]}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({
                        ...p,
                        badge: setBi(p.badge, v),
                      }))
                    }
                    maxLength={80}
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Título · línea 1", "Title · line 1")}
                      value={draftConfig.hero.titleLine1[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          titleLine1: setBi(p.titleLine1, v),
                        }))
                      }
                      maxLength={45}
                    />
                    <TextField
                      label={t("Título · línea 2", "Title · line 2")}
                      value={draftConfig.hero.titleLine2[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          titleLine2: setBi(p.titleLine2, v),
                        }))
                      }
                      maxLength={45}
                    />
                    <TextField
                      label={t(
                        "Título · línea 3 (cursiva rosada)",
                        "Title · line 3 (pink italic)"
                      )}
                      value={draftConfig.hero.titleAccent[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          titleAccent: setBi(p.titleAccent, v),
                        }))
                      }
                      maxLength={45}
                    />
                    <TextField
                      label={t("Título · línea 4", "Title · line 4")}
                      value={draftConfig.hero.titleLine4[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          titleLine4: setBi(p.titleLine4, v),
                        }))
                      }
                      maxLength={45}
                    />
                  </div>
                  <TextField
                    label={t("Descripción", "Description")}
                    multiline
                    rows={3}
                    maxLength={320}
                    value={draftConfig.hero.description[editLang]}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({
                        ...p,
                        description: setBi(p.description, v),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Botón principal", "Primary button")}
                      value={draftConfig.hero.primaryCtaText[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          primaryCtaText: setBi(p.primaryCtaText, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace secundario", "Secondary link")}
                      value={draftConfig.hero.secondaryCtaText[editLang]}
                      onChange={(v) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          secondaryCtaText: setBi(p.secondaryCtaText, v),
                        }))
                      }
                    />
                  </div>
                </FieldCard>

                <FieldCard
                  title={t("Imagen de portada", "Background image")}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <MediaField
                    isEs={isEs}
                    label={t("Subir imagen de portada", "Upload hero image")}
                    hint={t(
                      "Recomendado: foto horizontal luminosa de alta resolución.",
                      "Recommended: bright landscape high-resolution photo."
                    )}
                    value={draftConfig.hero.image}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({ ...p, image: v }))
                    }
                  />
                </FieldCard>
              </div>

              {/* Vista previa en vivo del Hero */}
              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa en vivo", "Live preview")} ({editLang.toUpperCase()})
                </span>
                <div className="relative aspect-4/3 overflow-hidden rounded-2xl border border-[#261C14]/10 bg-[#F9F8F3] shadow-[0_8px_28px_rgba(38,35,34,0.08)]">
                  {draftConfig.hero.image && (
                    <img
                      src={draftConfig.hero.image}
                      alt=""
                      className="absolute inset-y-0 right-0 h-full w-[72%] object-cover brightness-110"
                    />
                  )}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, #F9F8F3 0%, #F9F8F3 42%, rgba(249,248,243,0.86) 62%, rgba(249,248,243,0.12) 90%)",
                    }}
                  />
                  <div className="relative flex h-full max-w-[78%] flex-col justify-center space-y-2.5 p-5">
                    {draftConfig.hero.badge[editLang] && (
                      <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-[#261C14]/10 bg-white/90 px-2.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-[#261C14]/75">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5C8D67]" />
                        {draftConfig.hero.badge[editLang]}
                      </span>
                    )}
                    <h3 className="text-lg font-bold leading-[1.08] tracking-tight text-[#2D2B2A]">
                      <span className="block">
                        {draftConfig.hero.titleLine1[editLang]}
                      </span>
                      <span className="block">
                        {draftConfig.hero.titleLine2[editLang]}
                      </span>
                      <span className="block font-serif font-normal italic text-[#E8809A]">
                        {draftConfig.hero.titleAccent[editLang]}
                      </span>
                      <span className="block">
                        {draftConfig.hero.titleLine4[editLang]}
                      </span>
                    </h3>
                    <p className="line-clamp-3 text-[10px] leading-relaxed text-[#2D2B2A]/75">
                      {draftConfig.hero.description[editLang]}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8809A] py-1 pl-3 pr-1 text-[9px] font-bold text-white">
                        {draftConfig.hero.primaryCtaText[editLang]}
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#2D2B2A] text-white">
                          <ArrowUpRight className="h-2.5 w-2.5" />
                        </span>
                      </span>
                      <span className="border-b border-[#E8809A] text-[9px] font-semibold text-[#2D2B2A]">
                        {draftConfig.hero.secondaryCtaText[editLang]}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. MARQUEE */}
          {blockKey === "marquee" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Frases de la cinta", "Marquee phrases")}
                  icon={<Sparkles className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t("Mostrar cinta en movimiento", "Show marquee ribbon")}
                    checked={draftConfig.marquee.visible}
                    onChange={(v) =>
                      updateBlock("marquee", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <WordsField
                    isEs={isEs}
                    label={
                      editLang === "es"
                        ? "Frases en Español"
                        : "Phrases in English"
                    }
                    hint={t(
                      "Usa ‹ y › para cambiar el orden o ✕ para eliminar una frase.",
                      "Use ‹ and › to reorder or ✕ to remove a phrase."
                    )}
                    value={
                      editLang === "es"
                        ? draftConfig.marquee.wordsEs
                        : draftConfig.marquee.wordsEn
                    }
                    onChange={(v) =>
                      updateBlock("marquee", (p) =>
                        editLang === "es"
                          ? { ...p, wordsEs: v }
                          : { ...p, wordsEn: v }
                      )
                    }
                  />
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa en vivo", "Live preview")}
                </span>
                <div className="overflow-hidden rounded-2xl border border-[#E8809A]/25 bg-[#F3E1DE] p-5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {(editLang === "es"
                      ? draftConfig.marquee.wordsEs
                      : draftConfig.marquee.wordsEn
                    )
                      .split("·")
                      .map((w) => w.trim())
                      .filter(Boolean)
                      .map((word, idx) => (
                        <React.Fragment key={idx}>
                          <span
                            className={`text-base ${
                              idx % 2 === 1
                                ? "font-serif italic text-[#C94A6A]"
                                : "font-light text-[#2D2B2A]"
                            }`}
                          >
                            {word}
                          </span>
                          <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
                        </React.Fragment>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. STORY (QUIÉNES SOMOS) */}
          {blockKey === "story" && (() => {
            const slides = draftConfig.story.slides;
            const safeIdx = Math.min(itemIdx, Math.max(0, slides.length - 1));
            const cur = slides[safeIdx];
            const updateSlide = (
              fn: (s: typeof cur) => typeof cur
            ) => {
              updateBlock("story", (p) => ({
                ...p,
                slides: p.slides.map((s, idx) => (idx === safeIdx ? fn(s) : s)),
              }));
            };

            return (
              <div>
                <ItemTabs
                  items={slides.map((s, idx) => ({
                    id: s.id,
                    label: `${s.number || `0${idx + 1}`}. ${s.label[editLang]}`,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                />

                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
                  <div className="space-y-5 xl:col-span-3">
                    <FieldCard
                      title={t("Encabezado de la sección", "Section heading")}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t("Mostrar sección Quiénes somos", "Show About section")}
                        checked={draftConfig.story.visible}
                        onChange={(v) =>
                          updateBlock("story", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <TextField
                          label={t("Etiqueta", "Badge")}
                          value={draftConfig.story.badge[editLang]}
                          onChange={(v) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              badge: setBi(p.badge, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Título inicio", "Heading start")}
                          value={draftConfig.story.headingStart[editLang]}
                          onChange={(v) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              headingStart: setBi(p.headingStart, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Título cursiva", "Heading italic")}
                          value={draftConfig.story.headingAccent[editLang]}
                          onChange={(v) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              headingAccent: setBi(p.headingAccent, v),
                            }))
                          }
                        />
                      </div>
                    </FieldCard>

                    {cur && (
                      <>
                        <FieldCard
                          title={`${t("Contenido de la pestaña", "Tab content")} · ${cur.label[editLang]}`}
                          icon={<FileText className="h-4 w-4" />}
                        >
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <TextField
                              label={t("Nombre del botón de pestaña", "Tab button label")}
                              value={cur.label[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  label: setBi(s.label, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Etiqueta sobre la foto", "Photo badge")}
                              value={cur.tag[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  tag: setBi(s.tag, v),
                                }))
                              }
                            />
                          </div>

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                            <TextField
                              label={t("Título parte 1", "Title part 1")}
                              value={cur.title[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  title: setBi(s.title, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Palabra en cursiva", "Highlighted italic")}
                              value={cur.accent[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  accent: setBi(s.accent, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Cierre del título", "Title end")}
                              value={cur.titleEnd[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  titleEnd: setBi(s.titleEnd, v),
                                }))
                              }
                            />
                          </div>

                          <TextField
                            label={t("Descripción", "Description")}
                            multiline
                            rows={3}
                            value={cur.text[editLang]}
                            onChange={(v) =>
                              updateSlide((s) => ({
                                ...s,
                                text: setBi(s.text, v),
                              }))
                            }
                          />

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <TextField
                              label={t("Punto 1 (✓)", "Bullet 1 (✓)")}
                              value={cur.bullet1[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  bullet1: setBi(s.bullet1, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Punto 2 (✓)", "Bullet 2 (✓)")}
                              value={cur.bullet2[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  bullet2: setBi(s.bullet2, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Punto 3 (✓)", "Bullet 3 (✓)")}
                              value={cur.bullet3[editLang]}
                              onChange={(v) =>
                                updateSlide((s) => ({
                                  ...s,
                                  bullet3: setBi(s.bullet3, v),
                                }))
                              }
                            />
                          </div>
                        </FieldCard>

                        <FieldCard
                          title={t("Fotografía de esta pestaña", "Tab photograph")}
                          icon={<ImageIcon className="h-4 w-4" />}
                        >
                          <MediaField
                            isEs={isEs}
                            label={t("Subir fotografía", "Upload photo")}
                            value={cur.image}
                            onChange={(v) =>
                              updateSlide((s) => ({ ...s, image: v }))
                            }
                          />
                        </FieldCard>
                      </>
                    )}
                  </div>

                  {/* Vista previa de la pestaña activa */}
                  {cur && (
                    <div className="xl:sticky xl:top-6 xl:col-span-2">
                      <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                        <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                        {t("Vista previa en vivo", "Live preview")}
                      </span>
                      <div className="overflow-hidden rounded-3xl border border-[#261C14]/10 bg-[#FAF9F6] p-4 shadow-md">
                        <div className="relative aspect-16/10 overflow-hidden rounded-2xl">
                          <img
                            src={cur.image}
                            alt={cur.label[editLang]}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#2D2B2A] shadow">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
                            {cur.tag[editLang]}
                          </span>
                        </div>
                        <div className="mt-3.5 space-y-2">
                          <span className="text-2xl font-light italic text-[#E8809A]">
                            {cur.number}
                          </span>
                          <h4 className="text-base font-bold leading-snug text-[#2D2B2A]">
                            {cur.title[editLang]}{" "}
                            <span className="font-light italic text-[#E8809A]">
                              {cur.accent[editLang]}
                            </span>{" "}
                            {cur.titleEnd[editLang]}
                          </h4>
                          <p className="line-clamp-3 text-xs leading-relaxed text-[#2D2B2A]/70">
                            {cur.text[editLang]}
                          </p>
                          <ul className="space-y-1 pt-1">
                            {[cur.bullet1, cur.bullet2, cur.bullet3].map(
                              (b, idx) =>
                                b[editLang] ? (
                                  <li
                                    key={idx}
                                    className="flex items-center gap-2 text-[11px] font-semibold text-[#2D2B2A]"
                                  >
                                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FCECEE] text-[#E8809A]">
                                      <Check className="h-2.5 w-2.5" />
                                    </span>
                                    {b[editLang]}
                                  </li>
                                ) : null
                            )}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 4. TEAM (EQUIPO HUMANO) */}
          {blockKey === "team" && (() => {
            const items = draftConfig.team.items;
            const safeIdx = Math.min(itemIdx, Math.max(0, items.length - 1));
            const cur = items[safeIdx];
            const updateCard = (fn: (c: typeof cur) => typeof cur) => {
              updateBlock("team", (p) => ({
                ...p,
                items: p.items.map((it, idx) => (idx === safeIdx ? fn(it) : it)),
              }));
            };

            return (
              <div>
                <ItemTabs
                  items={items.map((it, idx) => ({
                    id: it.id,
                    label: `${idx + 1}. ${it.title[editLang]}`,
                    hidden: !it.visible,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                />

                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
                  <div className="space-y-5 xl:col-span-3">
                    <FieldCard
                      title={t("Encabezado de Equipo", "Team section header")}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t("Mostrar sección Equipo en el sitio", "Show Care Team section")}
                        checked={draftConfig.team.visible}
                        onChange={(v) =>
                          updateBlock("team", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <TextField
                          label={t("Etiqueta", "Badge")}
                          value={draftConfig.team.badge[editLang]}
                          onChange={(v) =>
                            updateBlock("team", (p) => ({
                              ...p,
                              badge: setBi(p.badge, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Título inicio", "Heading start")}
                          value={draftConfig.team.headingStart[editLang]}
                          onChange={(v) =>
                            updateBlock("team", (p) => ({
                              ...p,
                              headingStart: setBi(p.headingStart, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Frase en cursiva", "Highlighted italic")}
                          value={draftConfig.team.headingAccent[editLang]}
                          onChange={(v) =>
                            updateBlock("team", (p) => ({
                              ...p,
                              headingAccent: setBi(p.headingAccent, v),
                            }))
                          }
                        />
                      </div>
                      <TextField
                        label={t("Descripción general", "Section description")}
                        multiline
                        rows={3}
                        value={draftConfig.team.description[editLang]}
                        onChange={(v) =>
                          updateBlock("team", (p) => ({
                            ...p,
                            description: setBi(p.description, v),
                          }))
                        }
                      />
                    </FieldCard>

                    {cur && (
                      <>
                        <FieldCard
                          title={`${t("Tarjeta", "Card")} ${safeIdx + 1}`}
                          icon={<Users className="h-4 w-4" />}
                        >
                          <ToggleField
                            label={t("Mostrar esta tarjeta", "Show this card")}
                            checked={cur.visible}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, visible: v }))
                            }
                          />
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <TextField
                              label={t("Etiqueta sobre foto", "Photo tag")}
                              value={cur.tag[editLang]}
                              onChange={(v) =>
                                updateCard((c) => ({
                                  ...c,
                                  tag: setBi(c.tag, v),
                                }))
                              }
                            />
                            <TextField
                              label={t("Subtítulo del equipo", "Team subtitle")}
                              value={cur.team[editLang]}
                              onChange={(v) =>
                                updateCard((c) => ({
                                  ...c,
                                  team: setBi(c.team, v),
                                }))
                              }
                            />
                          </div>
                          <TextField
                            label={t("Título de la especialidad", "Specialty title")}
                            value={cur.title[editLang]}
                            onChange={(v) =>
                              updateCard((c) => ({
                                ...c,
                                title: setBi(c.title, v),
                              }))
                            }
                          />
                          <TextField
                            label={t("Descripción", "Description")}
                            multiline
                            rows={3}
                            value={cur.desc[editLang]}
                            onChange={(v) =>
                              updateCard((c) => ({
                                ...c,
                                desc: setBi(c.desc, v),
                              }))
                            }
                          />
                        </FieldCard>

                        <FieldCard
                          title={t("Fotografía de la tarjeta", "Card photo")}
                          icon={<ImageIcon className="h-4 w-4" />}
                        >
                          <MediaField
                            isEs={isEs}
                            label={t("Subir imagen", "Upload image")}
                            value={cur.image}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, image: v }))
                            }
                          />
                        </FieldCard>
                      </>
                    )}
                  </div>

                  {cur && (
                    <div className="xl:sticky xl:top-6 xl:col-span-2">
                      <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                        <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                        {t("Vista previa en vivo", "Live preview")}
                      </span>
                      <div className="rounded-[28px] bg-[#F3E1DE] p-5">
                        <div className="mx-auto max-w-xs rounded-[26px] bg-white p-3.5 shadow-md">
                          <div className="relative">
                            <div className="relative h-44 w-full overflow-hidden rounded-[20px]">
                              <img
                                src={cur.image}
                                alt={cur.title[editLang]}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#2D2B2A] shadow-sm">
                                {cur.tag[editLang]}
                              </span>
                            </div>
                            <div className="absolute -bottom-5 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#E8809A] text-white shadow ring-4 ring-white">
                              {cur.iconKey === "music" ? (
                                <Music className="h-4 w-4" />
                              ) : cur.iconKey === "users" ? (
                                <Users className="h-4 w-4" />
                              ) : cur.iconKey === "heart" ? (
                                <Heart className="h-4 w-4" />
                              ) : (
                                <Sparkles className="h-4 w-4" />
                              )}
                            </div>
                          </div>
                          <div className="px-2 pb-2 pt-7">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#E8809A]">
                              {cur.team[editLang]}
                            </p>
                            <h4 className="mt-1 text-base font-bold text-[#2D2B2A]">
                              {cur.title[editLang]}
                            </h4>
                            <p className="mt-1.5 text-xs leading-relaxed text-[#2D2B2A]/75">
                              {cur.desc[editLang]}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t border-[#261C14]/10 px-2 pt-2.5 text-[11px] font-semibold text-[#2D2B2A]/70">
                            <span className="inline-flex items-center gap-1">
                              <ShieldCheck className="h-3.5 w-3.5 text-[#5C8D67]" />
                              {cur.certLabel[editLang]}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 5. LIBRARY (BENTO PRÁCTICAS) */}
          {blockKey === "library" && (() => {
            const items = draftConfig.library.items;
            const safeIdx = Math.min(itemIdx, Math.max(0, items.length - 1));
            const cur = items[safeIdx];
            const updateCard = (fn: (c: typeof cur) => typeof cur) => {
              updateBlock("library", (p) => ({
                ...p,
                items: p.items.map((it, idx) => (idx === safeIdx ? fn(it) : it)),
              }));
            };

            return (
              <div>
                <ItemTabs
                  items={items.map((it, idx) => ({
                    id: it.id,
                    label: `${idx + 1}. ${it.title[editLang]}`,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                />

                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
                  <div className="space-y-5 xl:col-span-3">
                    <FieldCard
                      title={t("Encabezado de Prácticas", "Practices section header")}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t("Mostrar sección Prácticas", "Show Practices section")}
                        checked={draftConfig.library.visible}
                        onChange={(v) =>
                          updateBlock("library", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <TextField
                          label={t("Etiqueta", "Badge")}
                          value={draftConfig.library.badge[editLang]}
                          onChange={(v) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              badge: setBi(p.badge, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Título inicio", "Heading start")}
                          value={draftConfig.library.headingStart[editLang]}
                          onChange={(v) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              headingStart: setBi(p.headingStart, v),
                            }))
                          }
                        />
                        <TextField
                          label={t("Título en cursiva", "Heading italic")}
                          value={draftConfig.library.headingAccent[editLang]}
                          onChange={(v) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              headingAccent: setBi(p.headingAccent, v),
                            }))
                          }
                        />
                      </div>
                      <TextField
                        label={t("Descripción lateral", "Side description")}
                        multiline
                        rows={2}
                        value={draftConfig.library.description[editLang]}
                        onChange={(v) =>
                          updateBlock("library", (p) => ({
                            ...p,
                            description: setBi(p.description, v),
                          }))
                        }
                      />
                    </FieldCard>

                    {cur && (
                      <>
                        <FieldCard
                          title={`${t("Tarjeta del mosaico", "Bento card")} ${safeIdx + 1}`}
                          icon={<Sparkles className="h-4 w-4" />}
                        >
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <TextField
                              label={t("Etiqueta verde superior", "Top green badge")}
                              value={cur.badge[editLang]}
                              onChange={(v) =>
                                updateCard((c) => ({
                                  ...c,
                                  badge: setBi(c.badge, v),
                                }))
                              }
                            />
                            <label className="block">
                              <span className="mb-1.5 block text-xs font-bold text-[#261C14]">
                                {t("Icono de formato", "Format icon")}
                              </span>
                              <select
                                className={inputClass}
                                value={cur.mediaKind}
                                onChange={(e) =>
                                  updateCard((c) => ({
                                    ...c,
                                    mediaKind: e.target.value as "audio" | "video",
                                  }))
                                }
                              >
                                <option value="audio">
                                  {t("Audio / Audífonos", "Audio / Headphones")}
                                </option>
                                <option value="video">
                                  {t("Video / Play", "Video / Play")}
                                </option>
                              </select>
                            </label>
                          </div>
                          <TextField
                            label={t("Título de la tarjeta", "Card title")}
                            value={cur.title[editLang]}
                            onChange={(v) =>
                              updateCard((c) => ({
                                ...c,
                                title: setBi(c.title, v),
                              }))
                            }
                          />
                          <TextField
                            label={t("Subtítulo / duración", "Subtitle / duration")}
                            value={cur.meta[editLang]}
                            onChange={(v) =>
                              updateCard((c) => ({
                                ...c,
                                meta: setBi(c.meta, v),
                              }))
                            }
                          />
                        </FieldCard>

                        <FieldCard
                          title={t("Imagen de la tarjeta", "Card image")}
                          icon={<ImageIcon className="h-4 w-4" />}
                        >
                          <MediaField
                            isEs={isEs}
                            label={t("Subir imagen", "Upload image")}
                            value={cur.image}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, image: v }))
                            }
                          />
                        </FieldCard>
                      </>
                    )}
                  </div>

                  {cur && (
                    <div className="xl:sticky xl:top-6 xl:col-span-2">
                      <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                        <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                        {t("Vista previa en vivo", "Live preview")}
                      </span>
                      <div className="overflow-hidden rounded-[28px] border-[5px] border-[#DF9B80] bg-white shadow-md">
                        <div className="relative h-64 w-full">
                          <img
                            src={cur.image}
                            alt={cur.title[editLang]}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                          <span className="absolute left-4 top-4 rounded-full bg-[#5C8D67] px-3 py-1 text-[10px] font-bold uppercase text-white">
                            {cur.badge[editLang]}
                          </span>
                          <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2D2B2A] shadow">
                            {cur.mediaKind === "audio" ? (
                              <Headphones className="h-4 w-4" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4" />
                            )}
                          </span>
                          <div className="absolute bottom-4 left-4 right-4 text-white">
                            <h4 className="text-lg font-semibold leading-snug">
                              {cur.title[editLang]}
                            </h4>
                            <p className="mt-1 text-xs text-white/85">
                              {cur.meta[editLang]}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* 6. BITÁCORA Y TESTIMONIO */}
          {blockKey === "bitacora" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Bitácora médica compartida", "Shared medical log")}
                  icon={<FileText className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t("Mostrar sección en el sitio", "Show section on site")}
                    checked={draftConfig.bitacora.visible}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <TextField
                    label={t("Etiqueta superior", "Top badge")}
                    value={draftConfig.bitacora.badge[editLang]}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        badge: setBi(p.badge, v),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Título inicio", "Heading start")}
                      value={draftConfig.bitacora.headingStart[editLang]}
                      onChange={(v) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          headingStart: setBi(p.headingStart, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Frase destacada en cursiva", "Highlighted italic")}
                      value={draftConfig.bitacora.headingAccent[editLang]}
                      onChange={(v) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          headingAccent: setBi(p.headingAccent, v),
                        }))
                      }
                    />
                  </div>
                  <TextField
                    label={t("Descripción", "Description")}
                    multiline
                    rows={3}
                    value={draftConfig.bitacora.description[editLang]}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        description: setBi(p.description, v),
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                    {([0, 1, 2] as const).map((cIdx) => (
                      <div
                        key={cIdx}
                        className="space-y-2 rounded-xl bg-[#FAF8F5] p-3 ring-1 ring-[#261C14]/8"
                      >
                        <TextField
                          label={`${t("Mini tarjeta", "Mini card")} ${cIdx + 1}`}
                          value={draftConfig.bitacora.cards[cIdx].title[editLang]}
                          onChange={(v) =>
                            updateBlock("bitacora", (p) => {
                              const nextCards = [...p.cards] as typeof p.cards;
                              nextCards[cIdx] = {
                                ...nextCards[cIdx],
                                title: setBi(nextCards[cIdx].title, v),
                              };
                              return { ...p, cards: nextCards };
                            })
                          }
                        />
                        <TextField
                          label={t("Texto corto", "Short text")}
                          multiline
                          rows={2}
                          value={draftConfig.bitacora.cards[cIdx].desc[editLang]}
                          onChange={(v) =>
                            updateBlock("bitacora", (p) => {
                              const nextCards = [...p.cards] as typeof p.cards;
                              nextCards[cIdx] = {
                                ...nextCards[cIdx],
                                desc: setBi(nextCards[cIdx].desc, v),
                              };
                              return { ...p, cards: nextCards };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </FieldCard>

                <FieldCard
                  title={t("Testimonio y llamado final", "Testimonial & final CTA")}
                  icon={<Heart className="h-4 w-4" />}
                >
                  <TextField
                    label={t("Etiqueta del testimonio", "Quote badge")}
                    value={draftConfig.bitacora.quoteBadge[editLang]}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteBadge: setBi(p.quoteBadge, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Cita · primera parte", "Quote · first part")}
                    multiline
                    rows={2}
                    value={draftConfig.bitacora.quoteStart[editLang]}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteStart: setBi(p.quoteStart, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Cita · cierre en cursiva rosada", "Quote · pink italic")}
                    value={draftConfig.bitacora.quoteAccent[editLang]}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteAccent: setBi(p.quoteAccent, v),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Firma / autor", "Author / signature")}
                      value={draftConfig.bitacora.quoteAuthor[editLang]}
                      onChange={(v) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          quoteAuthor: setBi(p.quoteAuthor, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Texto del botón final", "Final button text")}
                      value={draftConfig.bitacora.ctaText[editLang]}
                      onChange={(v) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          ctaText: setBi(p.ctaText, v),
                        }))
                      }
                    />
                  </div>
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa en vivo", "Live preview")}
                </span>
                <div className="space-y-4 rounded-[26px] bg-[#F3E1DE] p-5">
                  <div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[9px] font-bold uppercase text-[#2D2B2A]/75">
                      {draftConfig.bitacora.badge[editLang]}
                    </span>
                    <h4 className="mt-2 text-base font-bold leading-snug text-[#2D2B2A]">
                      {draftConfig.bitacora.headingStart[editLang]}{" "}
                      <span className="font-light italic text-[#E8809A]">
                        {draftConfig.bitacora.headingAccent[editLang]}
                      </span>
                    </h4>
                    <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-[#2D2B2A]/75">
                      {draftConfig.bitacora.description[editLang]}
                    </p>
                  </div>

                  <div className="border-t border-[#2D2B2A]/10 pt-3.5 text-center">
                    <span className="text-[9px] font-bold uppercase tracking-widest text-[#E8809A]">
                      {draftConfig.bitacora.quoteBadge[editLang]}
                    </span>
                    <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#2D2B2A]">
                      “{draftConfig.bitacora.quoteStart[editLang]}{" "}
                      <span className="italic text-[#E8809A]">
                        {draftConfig.bitacora.quoteAccent[editLang]}
                      </span>
                      .”
                    </p>
                    <p className="mt-1 text-[10px] text-[#2D2B2A]/60">
                      {draftConfig.bitacora.quoteAuthor[editLang]}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E8809A] px-4 py-1.5 text-[10px] font-bold text-white">
                      {draftConfig.bitacora.ctaText[editLang]}
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 7. LOGIN */}
          {blockKey === "login" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t(
                    "Fondo multimedia (Login, Registro y Recuperar clave)",
                    "Background media (Login, Sign Up & Password Reset)"
                  )}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF8F5] p-1 ring-1 ring-[#261C14]/10">
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("login", (p) => ({
                          ...p,
                          bgMediaType: "video",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        draftConfig.login.bgMediaType === "video"
                          ? "bg-[#261C14] text-white"
                          : "text-[#261C14]/65"
                      }`}
                    >
                      {t("Video en bucle", "Looping video")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("login", (p) => ({
                          ...p,
                          bgMediaType: "image",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        draftConfig.login.bgMediaType === "image"
                          ? "bg-[#261C14] text-white"
                          : "text-[#261C14]/65"
                      }`}
                    >
                      {t("Fotografía fija", "Static image")}
                    </button>
                  </div>

                  <MediaField
                    isEs={isEs}
                    isVideo={draftConfig.login.bgMediaType === "video"}
                    accept={
                      draftConfig.login.bgMediaType === "video"
                        ? "video/*"
                        : "image/*"
                    }
                    label={
                      draftConfig.login.bgMediaType === "video"
                        ? t("Subir video de fondo (.mp4)", "Upload background video (.mp4)")
                        : t("Subir imagen de fondo", "Upload background image")
                    }
                    value={draftConfig.login.bgMediaUrl}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({ ...p, bgMediaUrl: v }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t(
                    "Textos de Login · Familias (Pacientes y Cuidadores)",
                    "Login texts · Families (Patients & Caregivers)"
                  )}
                  icon={<Users className="h-4 w-4" />}
                >
                  <TextField
                    label={t("Etiqueta superior", "Top badge")}
                    value={draftConfig.login.badge[editLang]}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        badge: setBi(p.badge, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Título de bienvenida", "Welcome title")}
                    value={draftConfig.login.title[editLang]}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        title: setBi(p.title, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Subtítulo", "Subtitle")}
                    multiline
                    rows={2}
                    value={draftConfig.login.subtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        subtitle: setBi(p.subtitle, v),
                      }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Botón rol Paciente", "Patient role tab")}
                      value={draftConfig.login.patientTab[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          patientTab: setBi(p.patientTab, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Botón rol Cuidador", "Caregiver role tab")}
                      value={draftConfig.login.caregiverTab[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          caregiverTab: setBi(p.caregiverTab, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Placeholder de correo", "Email placeholder")}
                      value={draftConfig.login.emailPlaceholder[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          emailPlaceholder: setBi(p.emailPlaceholder, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Botón Iniciar sesión", "Submit button")}
                      value={draftConfig.login.submitBtn[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          submitBtn: setBi(p.submitBtn, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Pregunta ¿Primera vez?", "First time prompt")}
                      value={draftConfig.login.noAccountText[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          noAccountText: setBi(p.noAccountText, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace a Registro", "Create account link")}
                      value={draftConfig.login.createAccountText[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          createAccountText: setBi(p.createAccountText, v),
                        }))
                      }
                    />
                  </div>
                </FieldCard>

                <FieldCard
                  title={t(
                    "Textos de acceso para Sanadores y Administradores",
                    "Healer & Admin login texts"
                  )}
                  icon={<ShieldCheck className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Etiqueta Sanadores", "Healer badge")}
                      value={draftConfig.login.healerBadge[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          healerBadge: setBi(p.healerBadge, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Título Sanadores", "Healer title")}
                      value={draftConfig.login.healerTitle[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          healerTitle: setBi(p.healerTitle, v),
                        }))
                      }
                    />
                  </div>
                  <TextField
                    label={t("Subtítulo Sanadores", "Healer subtitle")}
                    multiline
                    rows={2}
                    value={draftConfig.login.healerSubtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        healerSubtitle: setBi(p.healerSubtitle, v),
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3.5 border-t border-[#261C14]/8 pt-3 sm:grid-cols-2">
                    <TextField
                      label={t("Etiqueta Admin", "Admin badge")}
                      value={draftConfig.login.adminBadge[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          adminBadge: setBi(p.adminBadge, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Título Admin", "Admin title")}
                      value={draftConfig.login.adminTitle[editLang]}
                      onChange={(v) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          adminTitle: setBi(p.adminTitle, v),
                        }))
                      }
                    />
                  </div>
                  <TextField
                    label={t("Subtítulo Admin", "Admin subtitle")}
                    multiline
                    rows={2}
                    value={draftConfig.login.adminSubtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        adminSubtitle: setBi(p.adminSubtitle, v),
                      }))
                    }
                  />
                </FieldCard>
              </div>

              {/* Vista previa en vivo del Login */}
              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                    <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                    {t("Vista previa Login", "Login preview")}
                  </span>
                  <div className="flex gap-1 rounded-full bg-white p-0.5 text-[10px] font-bold ring-1 ring-[#261C14]/10">
                    {(["familia", "sanador", "admin"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLoginPreviewMode(m)}
                        className={`cursor-pointer rounded-full px-2 py-0.5 capitalize ${
                          loginPreviewMode === m
                            ? "bg-[#261C14] text-white"
                            : "text-[#261C14]/60"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative overflow-hidden rounded-[26px] border border-[#261C14]/10 p-5 shadow-lg">
                  {draftConfig.login.bgMediaType === "image" ? (
                    <img
                      src={draftConfig.login.bgMediaUrl || "/img/header.jpg"}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      key={draftConfig.login.bgMediaUrl}
                      src={draftConfig.login.bgMediaUrl}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-white/30" />

                  <div className="relative z-10 rounded-[24px] border border-white/85 bg-white/80 p-5 backdrop-blur-xl">
                    <span className="inline-block rounded-full bg-[#E5F2F1] px-2.5 py-0.5 text-[9px] font-bold uppercase text-[#239BA2]">
                      {loginPreviewMode === "sanador"
                        ? draftConfig.login.healerBadge[editLang]
                        : loginPreviewMode === "admin"
                          ? draftConfig.login.adminBadge[editLang]
                          : draftConfig.login.badge[editLang]}
                    </span>
                    <h4 className="mt-3 text-xl font-bold text-[#261C14]">
                      {loginPreviewMode === "sanador"
                        ? draftConfig.login.healerTitle[editLang]
                        : loginPreviewMode === "admin"
                          ? draftConfig.login.adminTitle[editLang]
                          : draftConfig.login.title[editLang]}
                    </h4>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#261C14]/70">
                      {loginPreviewMode === "sanador"
                        ? draftConfig.login.healerSubtitle[editLang]
                        : loginPreviewMode === "admin"
                          ? draftConfig.login.adminSubtitle[editLang]
                          : draftConfig.login.subtitle[editLang]}
                    </p>

                    {loginPreviewMode === "familia" && (
                      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-white p-1 text-[10px] font-bold">
                        <span className="rounded-lg bg-[#E8809A] py-1.5 text-center text-white">
                          {draftConfig.login.patientTab[editLang]}
                        </span>
                        <span className="py-1.5 text-center text-[#261C14]/70">
                          {draftConfig.login.caregiverTab[editLang]}
                        </span>
                      </div>
                    )}

                    <div className="mt-3 space-y-2">
                      <div className="flex items-center justify-between rounded-xl border border-[#261C14]/10 bg-white/90 px-3 py-2 text-[11px] text-[#261C14]/45">
                        <span>{draftConfig.login.emailPlaceholder[editLang]}</span>
                        <Mail className="h-3.5 w-3.5 text-[#239BA2]" />
                      </div>
                      <div className="rounded-xl bg-[#E8809A] py-2.5 text-center text-xs font-bold text-white shadow-sm">
                        {draftConfig.login.submitBtn[editLang]} →
                      </div>
                    </div>

                    {loginPreviewMode === "familia" && (
                      <p className="mt-3 text-center text-[10px] text-[#261C14]/75">
                        {draftConfig.login.noAccountText[editLang]}{" "}
                        <strong className="text-[#C94A6A]">
                          {draftConfig.login.createAccountText[editLang]}
                        </strong>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 8. REGISTER */}
          {blockKey === "register" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Encabezado de Registro", "Registration header")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <TextField
                    label={t("Etiqueta Paso 1", "Step 1 badge")}
                    value={draftConfig.register.badge[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        badge: setBi(p.badge, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Título principal", "Main title")}
                    value={draftConfig.register.title[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        title: setBi(p.title, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Subtítulo", "Subtitle")}
                    multiline
                    rows={2}
                    value={draftConfig.register.subtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        subtitle: setBi(p.subtitle, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Texto de acción en tarjetas", "Card CTA label")}
                    value={draftConfig.register.chooseRoleTitle[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        chooseRoleTitle: setBi(p.chooseRoleTitle, v),
                      }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t("Tarjetas de elección de rol", "Role selection cards")}
                  icon={<Users className="h-4 w-4" />}
                >
                  <TextField
                    label={t("Opción 1 · Título Paciente", "Option 1 · Patient title")}
                    value={draftConfig.register.patientTitle[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        patientTitle: setBi(p.patientTitle, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Opción 1 · Descripción Paciente", "Option 1 · Patient description")}
                    multiline
                    rows={2}
                    value={draftConfig.register.patientDesc[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        patientDesc: setBi(p.patientDesc, v),
                      }))
                    }
                  />

                  <div className="border-t border-[#261C14]/8 pt-3">
                    <TextField
                      label={t("Opción 2 · Título Cuidador", "Option 2 · Caregiver title")}
                      value={draftConfig.register.caregiverTitle[editLang]}
                      onChange={(v) =>
                        updateBlock("register", (p) => ({
                          ...p,
                          caregiverTitle: setBi(p.caregiverTitle, v),
                        }))
                      }
                    />
                  </div>
                  <TextField
                    label={t("Opción 2 · Descripción Cuidador", "Option 2 · Caregiver description")}
                    multiline
                    rows={2}
                    value={draftConfig.register.caregiverDesc[editLang]}
                    onChange={(v) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        caregiverDesc: setBi(p.caregiverDesc, v),
                      }))
                    }
                  />
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa Registro", "Sign Up preview")}
                </span>
                <div className="rounded-[26px] border border-[#261C14]/10 bg-white p-5 shadow-md">
                  <span className="rounded-full bg-[#FCECEE] px-2.5 py-0.5 text-[9px] font-bold uppercase text-[#E8809A]">
                    {draftConfig.register.badge[editLang]}
                  </span>
                  <h4 className="mt-3 text-xl font-bold text-[#261C14]">
                    {draftConfig.register.title[editLang]}
                  </h4>
                  <p className="mt-1 text-xs text-[#261C14]/70">
                    {draftConfig.register.subtitle[editLang]}
                  </p>
                  <div className="mt-4 space-y-2.5">
                    <div className="rounded-2xl border border-[#E8809A]/30 bg-[#FAF9F6] p-3.5">
                      <p className="text-xs font-bold text-[#261C14]">
                        {draftConfig.register.patientTitle[editLang]}
                      </p>
                      <p className="mt-1 text-[11px] text-[#261C14]/70">
                        {draftConfig.register.patientDesc[editLang]}
                      </p>
                      <span className="mt-1.5 inline-block text-[10px] font-bold text-[#E8809A]">
                        {draftConfig.register.chooseRoleTitle[editLang]}
                      </span>
                    </div>
                    <div className="rounded-2xl border border-[#5C8D67]/30 bg-[#FAF9F6] p-3.5">
                      <p className="text-xs font-bold text-[#261C14]">
                        {draftConfig.register.caregiverTitle[editLang]}
                      </p>
                      <p className="mt-1 text-[11px] text-[#261C14]/70">
                        {draftConfig.register.caregiverDesc[editLang]}
                      </p>
                      <span className="mt-1.5 inline-block text-[10px] font-bold text-[#5C8D67]">
                        {draftConfig.register.chooseRoleTitle[editLang]}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 9. RECOVER PASSWORD */}
          {blockKey === "recover" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Pantalla Recuperar contraseña", "Password Reset screen")}
                  icon={<KeyRound className="h-4 w-4" />}
                >
                  <TextField
                    label={t("Título", "Title")}
                    value={draftConfig.recover.title[editLang]}
                    onChange={(v) =>
                      updateBlock("recover", (p) => ({
                        ...p,
                        title: setBi(p.title, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Instrucciones", "Instructions")}
                    multiline
                    rows={3}
                    value={draftConfig.recover.subtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("recover", (p) => ({
                        ...p,
                        subtitle: setBi(p.subtitle, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Texto del botón", "Submit button text")}
                    value={draftConfig.recover.submitBtn[editLang]}
                    onChange={(v) =>
                      updateBlock("recover", (p) => ({
                        ...p,
                        submitBtn: setBi(p.submitBtn, v),
                      }))
                    }
                  />
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa en vivo", "Live preview")}
                </span>
                <div className="rounded-[26px] border border-[#261C14]/10 bg-white p-6 text-center shadow-md">
                  <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FCECEE] text-[#E8809A]">
                    <KeyRound className="h-5 w-5" />
                  </span>
                  <h4 className="mt-3 text-lg font-bold text-[#261C14]">
                    {draftConfig.recover.title[editLang]}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#261C14]/70">
                    {draftConfig.recover.subtitle[editLang]}
                  </p>
                  <div className="mt-4 rounded-2xl bg-[#E8809A] py-2.5 text-xs font-bold text-white">
                    {draftConfig.recover.submitBtn[editLang]} →
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 10. NAVBAR */}
          {blockKey === "navbar" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Marca y logo", "Brand & logo")}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <MediaField
                    isEs={isEs}
                    label={t("Logo circular del sitio", "Circular brand logo")}
                    value={draftConfig.navbar.logoUrl}
                    onChange={(v) =>
                      updateBlock("navbar", (p) => ({ ...p, logoUrl: v }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <TextField
                      label={t("Nombre de marca", "Brand name")}
                      value={draftConfig.navbar.brandName}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({ ...p, brandName: v }))
                      }
                    />
                    <TextField
                      label={t("Acento de marca", "Brand accent")}
                      value={draftConfig.navbar.brandAccent}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({ ...p, brandAccent: v }))
                      }
                    />
                    <TextField
                      label={t("Botón derecho", "Right button")}
                      value={draftConfig.navbar.ctaText[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          ctaText: setBi(p.ctaText, v),
                        }))
                      }
                    />
                  </div>
                </FieldCard>

                <FieldCard
                  title={t("Nombres de enlaces del menú", "Menu link labels")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Enlace 1 (Inicio)", "Link 1 (Home)")}
                      value={draftConfig.navbar.link1[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          link1: setBi(p.link1, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace 2 (Quiénes somos)", "Link 2 (About)")}
                      value={draftConfig.navbar.link2[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          link2: setBi(p.link2, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace 3 (Equipo)", "Link 3 (Team)")}
                      value={draftConfig.navbar.link3[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          link3: setBi(p.link3, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace 4 (Prácticas)", "Link 4 (Practices)")}
                      value={draftConfig.navbar.link4[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          link4: setBi(p.link4, v),
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace 5 (Bitácora)", "Link 5 (Medical Log)")}
                      value={draftConfig.navbar.link5[editLang]}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({
                          ...p,
                          link5: setBi(p.link5, v),
                        }))
                      }
                    />
                  </div>
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa Menú", "Navbar preview")}
                </span>
                <div className="rounded-3xl border border-[#261C14]/10 bg-[#F9F8F3] p-4">
                  <div className="flex items-center justify-between gap-2 rounded-full bg-white px-3.5 py-2 shadow-md">
                    <div className="flex items-center gap-2">
                      <img
                        src={draftConfig.navbar.logoUrl || "/img/logo.jpg"}
                        alt=""
                        className="h-8 w-8 rounded-full object-cover ring-2 ring-[#E8809A]/50"
                      />
                      <span className="font-serif text-xs font-bold text-[#2D2B2A]">
                        {draftConfig.navbar.brandName}{" "}
                        <span className="text-[#239BA2]">
                          {draftConfig.navbar.brandAccent}
                        </span>
                      </span>
                    </div>
                    <span className="rounded-full bg-[#E8809A] px-3 py-1 text-[10px] font-bold text-white">
                      {draftConfig.navbar.ctaText[editLang]}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-center gap-3 text-[11px] font-semibold text-[#2D2B2A]/75">
                    <span>{draftConfig.navbar.link1[editLang]}</span>
                    <span>·</span>
                    <span>{draftConfig.navbar.link2[editLang]}</span>
                    <span>·</span>
                    <span>{draftConfig.navbar.link3[editLang]}</span>
                    <span>·</span>
                    <span>{draftConfig.navbar.link4[editLang]}</span>
                    <span>·</span>
                    <span>{draftConfig.navbar.link5[editLang]}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 11. FOOTER */}
          {blockKey === "footer" && (
            <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-5">
              <div className="space-y-5 xl:col-span-3">
                <FieldCard
                  title={t("Pie de página", "Footer settings")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t("Mostrar pie de página", "Show footer")}
                    checked={draftConfig.footer.visible}
                    onChange={(v) =>
                      updateBlock("footer", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <TextField
                    label={t("Subtítulo junto al logo", "Subtitle next to logo")}
                    value={draftConfig.footer.subtitle[editLang]}
                    onChange={(v) =>
                      updateBlock("footer", (p) => ({
                        ...p,
                        subtitle: setBi(p.subtitle, v),
                      }))
                    }
                  />
                  <TextField
                    label={t("Texto de derechos reservados", "Copyright text")}
                    value={draftConfig.footer.copyright[editLang]}
                    onChange={(v) =>
                      updateBlock("footer", (p) => ({
                        ...p,
                        copyright: setBi(p.copyright, v),
                      }))
                    }
                  />
                </FieldCard>
              </div>

              <div className="xl:sticky xl:top-6 xl:col-span-2">
                <span className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#261C14]/50">
                  <Eye className="h-3.5 w-3.5 text-[#C94A6A]" />
                  {t("Vista previa Pie", "Footer preview")}
                </span>
                <div className="rounded-2xl border border-[#261C14]/10 bg-[#F9F8F3] p-5 text-xs text-[#261C14]/70">
                  <div className="flex items-center gap-2">
                    <img
                      src={draftConfig.navbar.logoUrl || "/img/logo.jpg"}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    <strong className="font-serif text-[#261C14]">
                      {draftConfig.navbar.brandName}{" "}
                      <span className="text-[#239BA2]">
                        {draftConfig.navbar.brandAccent}
                      </span>
                    </strong>
                  </div>
                  <p className="mt-2">{draftConfig.footer.subtitle[editLang]}</p>
                  <p className="mt-2 border-t border-[#261C14]/10 pt-2 text-[11px] text-[#261C14]/50">
                    {draftConfig.footer.copyright[editLang]}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SAVEBAR INFERIOR FIJA ESTILO NARA                               */}
          {/* =============================================================== */}
          <div className="sticky bottom-24 z-20 mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#261C14]/10 bg-white/95 px-5 py-3.5 shadow-[0_10px_30px_rgba(38,35,34,0.1)] backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
              {message ? (
                <span
                  className={
                    message.type === "success"
                      ? "font-bold text-[#3F6B49]"
                      : "font-bold text-[#C94A6A]"
                  }
                >
                  {message.text}
                </span>
              ) : dirty ? (
                <span className="inline-flex items-center gap-1.5 font-bold text-[#C94A6A]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#C94A6A]" />
                  {t("Cambios sin guardar", "Unsaved changes")}
                </span>
              ) : (
                <span className="text-[#261C14]/50">
                  {t("Todos los cambios guardados", "All changes saved")}
                </span>
              )}

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-[#261C14]/70">
                <input
                  type="checkbox"
                  checked={autoTranslate}
                  onChange={(e) => setAutoTranslate(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#239BA2]"
                />
                <span>
                  {editLang === "es"
                    ? t("Auto-traducir también al inglés", "Auto-translate to English too")
                    : t("Auto-traducir también al español", "Auto-translate to Spanish too")}
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDiscard}
                disabled={!dirty || saving}
                className="cursor-pointer rounded-full px-4 py-2 text-xs font-bold text-[#261C14]/80 transition hover:bg-[#261C14]/5 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {t("Descartar", "Discard")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!dirty || saving}
                className="cursor-pointer rounded-full bg-[#C94A6A] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#b23d5b] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {saving
                  ? t("Guardando…", "Saving…")
                  : t("Guardar cambios", "Save changes")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
