"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  Heart,
  Image as ImageIcon,
  Instagram,
  KeyRound,
  Languages,
  LayoutTemplate,
  Link2,
  Lock,
  Mail,
  Maximize2,
  MessageCircle,
  Mic,
  Monitor,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Pill,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Users,
  Utensils,
  Wind,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { translateTextsHybrid } from "@/lib/cliente-traductor";
import {
  validateAndRouteCmsBlock,
  type CmsLanguageValidationStats,
} from "@/lib/validador-idioma-cms";
import { SubirArchivoCloudinary } from "@/components/compartido/SubirArchivoCloudinary";
import { FondoMultimedia } from "@/components/compartido/FondoMultimedia";
import { VistaPreviaEnVivo } from "@/components/admin/VistaPreviaEnVivo";
import {
  ModalConfirmacion,
  useModalConfirmacion,
} from "@/components/compartido/ModalConfirmacion";
import {
  DEFAULT_WEB_CMS,
  type BilingualText,
  type LibraryShowcaseItem,
  type StorySlideItem,
  type TeamPillarItem,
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
        "La primera sección que ven los visitantes: etiqueta superior, título principal, descripción, botones con sus destinos e imagen o video de portada.",
      descEn:
        "The first section visitors see: top badge, main title, description, buttons with destinations, and hero image or video.",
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
        "Pestañas interactivas de Nuestra Esencia: agrega, oculta, duplica o reordena diapositivas, textos, fotos y botón.",
      descEn:
        "Interactive Our Essence tabs: add, hide, duplicate or reorder slides, texts, photos and button.",
      viewHref: "/#que-brindamos",
    },
    {
      id: "team",
      es: "Equipo humano",
      en: "Care team",
      descEs:
        "Encabezado y tarjetas fotográficas de acompañamiento especializado (agrega, oculta, cambia iconos, fotos o enlaces).",
      descEn:
        "Section header and specialized care team cards (add, hide, change icons, photos or links).",
      viewHref: "/#equipo-especializado",
    },
    {
      id: "library",
      es: "Prácticas (Bento)",
      en: "Practices showcase",
      descEs:
        "Mosaico fotográfico de prácticas disponibles: agrega, duplica, oculta o cambia el orden, fotos y enlaces.",
      descEn:
        "Bento photo showcase of practices: add, duplicate, hide or reorder cards, photos and links.",
      viewHref: "/#que-encuentras",
    },
    {
      id: "bitacora",
      es: "Bitácora y Testimonio",
      en: "Medical log & Quote",
      descEs:
        "Sección de trazabilidad médica, tarjeta mockup derecha (editable texto por texto o con imagen propia), testimonio y botón final.",
      descEn:
        "Shared medical tracking section, right mockup card (editable text or custom image), quote and final CTA.",
      viewHref: "/#bitacora-trazabilidad",
    },
  ],
  auth: [
    {
      id: "login",
      es: "Iniciar sesión (Login)",
      en: "Sign in (Login)",
      descEs:
        "Configura el video (.mp4 directo en nube) o imagen de fondo y todos los textos del Login (Familias, Sanadores y Administradores).",
      descEn:
        "Configure background video (.mp4) or image and all Sign-In texts (Families, Healers & Admins).",
      viewHref: "/auth/login",
    },
    {
      id: "register",
      es: "Crear cuenta (Registro)",
      en: "Sign up (Register)",
      descEs:
        "Textos de bienvenida, etiquetas y tarjetas de elección de rol (Paciente / Cuidador) al registrarse.",
      descEn:
        "Welcome texts, tags and role selection cards (Patient / Caregiver) on the registration page.",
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
        "Logo, nombre de la marca, nombres y destinos de los enlaces del menú (deja un nombre vacío para ocultarlo) y botón derecho.",
      descEn:
        "Brand logo, name, menu link labels & destinations (leave label blank to hide) and right CTA button.",
      viewHref: "/",
    },
    {
      id: "footer",
      es: "Pie de página (Footer)",
      en: "Footer",
      descEs:
        "Visibilidad, enlaces inferiores, accesos de Sanadores/Admin, correo, teléfono, WhatsApp, Instagram y derechos reservados.",
      descEn:
        "Visibility, bottom links, staff portals, email, phone, WhatsApp, Instagram and copyright.",
      viewHref: "/",
    },
    {
      id: "seo",
      es: "Google y Redes (SEO)",
      en: "Google & Social (SEO)",
      descEs:
        "Título de la pestaña del navegador, descripción en buscadores (Google) e imagen al compartir el enlace por WhatsApp o redes.",
      descEn:
        "Browser tab title, Google search description, and preview image when sharing on WhatsApp or social media.",
      viewHref: "/",
    },
  ],
};

const LINK_PRESETS: Array<{ value: string; es: string; en: string }> = [
  { value: "/auth/registro", es: "Crear cuenta / Registro", en: "Sign up / Register" },
  { value: "/auth/login", es: "Iniciar sesión (Familias)", en: "Sign in (Families)" },
  {
    value: "/auth/login?tipo=sanador",
    es: "Portal de Sanadores",
    en: "Healers Portal",
  },
  {
    value: "/auth/login?tipo=admin",
    es: "Portal de Administrador",
    en: "Admin Portal",
  },
  { value: "/#inicio", es: "Inicio · Portada", en: "Home · Hero" },
  {
    value: "/#que-brindamos",
    es: "Inicio · Quiénes somos",
    en: "Home · About us",
  },
  {
    value: "/#equipo-especializado",
    es: "Inicio · Equipo humano",
    en: "Home · Care team",
  },
  {
    value: "/#que-encuentras",
    es: "Inicio · Prácticas (Bento)",
    en: "Home · Practices",
  },
  {
    value: "/#bitacora-trazabilidad",
    es: "Inicio · Bitácora médica",
    en: "Home · Medical log",
  },
];

/* ========================================================================= */
/*  COMPONENTES REUTILIZABLES ESTILO NARA                                    */
/* ========================================================================= */

const inputClass =
  "w-full rounded-xl border border-[#1E192B]/15 bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1E192B] placeholder:text-[#1E192B]/35 focus:outline-none focus:border-[#ec3657] focus:bg-white focus:ring-2 focus:ring-[#ec3657]/15 transition";

function FieldCard({
  title,
  icon,
  action,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#1E192B]/10 bg-white p-5 shadow-[0_4px_20px_rgba(38,35,34,0.04)] sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#1E192B]">
          {icon && <span className="text-[#c42342]">{icon}</span>}
          {title}
        </h3>
        {action}
      </div>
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
        <span className="text-xs font-bold text-[#1E192B]">{label}</span>
        {maxLength && (
          <span className="text-[11px] text-[#1E192B]/45">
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
        <span className="mt-1 block text-[11px] text-[#1E192B]/50">{hint}</span>
      )}
    </label>
  );
}

/**
 * Campo bilingüe inteligente:
 * - En modo normal edita el idioma activo (ES o EN) y traduce el otro al guardar.
 * - En modo dual ("ES + EN") muestra ambos idiomas lado a lado para control manual total.
 */
function BiTextField({
  label,
  hint,
  pair,
  onChange,
  editLang,
  dualLang,
  multiline,
  rows = 3,
  maxLength,
  placeholder,
}: {
  label: string;
  hint?: string;
  pair: BilingualText;
  onChange: (next: BilingualText) => void;
  editLang: "es" | "en";
  dualLang: boolean;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
}) {
  const safePair = pair || { es: "", en: "" };
  if (!dualLang) {
    return (
      <TextField
        label={label}
        hint={hint}
        value={safePair[editLang] || ""}
        onChange={(v) => onChange({ es: v, en: v })}
        multiline={multiline}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
      />
    );
  }

  return (
    <div className="rounded-xl border border-[#1E192B]/10 bg-[#FAF8F5]/60 p-3">
      <span className="mb-2 block text-xs font-extrabold text-[#1E192B]">
        {label}
      </span>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField
          label="🇪🇸 Español"
          value={safePair.es || ""}
          onChange={(v) => onChange({ ...safePair, es: v })}
          multiline={multiline}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
        />
        <TextField
          label="🇺🇸 English"
          value={safePair.en || ""}
          onChange={(v) => onChange({ ...safePair, en: v })}
          multiline={multiline}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
        />
      </div>
      {hint && (
        <span className="mt-1.5 block text-[11px] text-[#1E192B]/50">
          {hint}
        </span>
      )}
    </div>
  );
}

function LinkDestinationField({
  label,
  value,
  onChange,
  isEs,
  allowEmpty = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  isEs: boolean;
  allowEmpty?: boolean;
  hint?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const cleanVal = value || "";
  const matchedPreset = LINK_PRESETS.find((p) => p.value === cleanVal);
  const isPreset = Boolean(matchedPreset);
  const selectVal =
    allowEmpty && !cleanVal ? "__EMPTY__" : isPreset ? cleanVal : "__CUSTOM__";

  useEffect(() => {
    if (!menuOpen) return;
    const onDocDown = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [menuOpen]);

  const currentLabel =
    selectVal === "__EMPTY__"
      ? isEs
        ? "Sin enlace (solo tarjeta visual)"
        : "No link (visual card only)"
      : matchedPreset
        ? isEs
          ? matchedPreset.es
          : matchedPreset.en
        : isEs
          ? "Enlace personalizado / URL externa…"
          : "Custom link / External URL…";

  const options = [
    ...(allowEmpty
      ? [
          {
            val: "__EMPTY__",
            label: isEs
              ? "Sin enlace (solo tarjeta visual)"
              : "No link (visual card only)",
          },
        ]
      : []),
    ...LINK_PRESETS.map((p) => ({
      val: p.value,
      label: isEs ? p.es : p.en,
    })),
    {
      val: "__CUSTOM__",
      label: isEs
        ? "Enlace personalizado / URL externa…"
        : "Custom link / External URL…",
    },
  ];

  return (
    <div className="space-y-2">
      <span className="flex items-center gap-1.5 text-xs font-bold text-[#1E192B]">
        <Link2 className="h-3.5 w-3.5 text-[#0e32f0]" />
        {label}
      </span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className={`${inputClass} flex cursor-pointer items-center justify-between gap-2 text-left`}
          >
            <span className="truncate">{currentLabel}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#1E192B]/55 transition-transform ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-[#1E192B]/12 bg-white p-1.5 shadow-[0_14px_34px_rgba(30, 25, 43,0.14)]">
              {options.map((opt) => {
                const active = selectVal === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => {
                      if (opt.val === "__EMPTY__") {
                        onChange("");
                      } else if (opt.val === "__CUSTOM__") {
                        if (isPreset || !cleanVal) onChange("https://");
                      } else {
                        onChange(opt.val);
                      }
                      setMenuOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                      active
                        ? "bg-[#FDECEF] text-[#c42342]"
                        : "text-[#1E192B]/80 hover:bg-[#FAF8F5] hover:text-[#1E192B]"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <input
          type="text"
          className={inputClass}
          value={cleanVal}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            allowEmpty
              ? isEs
                ? "Opcional: /auth/registro o https://..."
                : "Optional: /auth/registro or https://..."
              : "/auth/registro o https://..."
          }
        />
      </div>
      {hint && (
        <span className="block text-[11px] text-[#1E192B]/50">{hint}</span>
      )}
    </div>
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

  const trimmed = (value || "").trim();
  const isBunnyEmbed = trimmed.includes("iframe.mediadelivery.net/embed/");

  return (
    <div className="space-y-3">
      <SubirArchivoCloudinary
        isEs={isEs}
        accept={accept}
        folder="love-heals-effect/web-cms"
        label={label}
        currentUrl={value}
        preferDirectFile={isVideo}
        onUploaded={({ url }) => onChange(url)}
      />
      <TextField
        label={isEs ? "O pega un enlace directo (URL)" : "Or paste a direct URL"}
        hint={hint}
        value={value}
        onChange={onChange}
        placeholder="https://... o /img/..."
      />
      <div className="relative flex aspect-[16/7] items-center justify-center overflow-hidden rounded-xl border border-[#1E192B]/10 bg-[#FAF8F5]">
        {trimmed && !broken ? (
          isVideo ? (
            isBunnyEmbed ? (
              <FondoMultimedia
                type="video"
                src={trimmed}
                alt="Video preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <video
                key={trimmed}
                src={trimmed}
                muted
                loop
                autoPlay
                playsInline
                className="h-full w-full object-cover"
                onError={() => setBroken(true)}
              />
            )
          ) : (
            <img
              src={trimmed}
              alt="Preview"
              className="h-full w-full object-cover"
              onError={() => setBroken(true)}
            />
          )
        ) : (
          <span className="text-xs font-semibold text-[#1E192B]/45">
            {broken
              ? isEs
                ? "No se pudo cargar la vista previa del archivo"
                : "Could not load file preview"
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
        <span className="block text-xs font-bold text-[#1E192B]">{label}</span>
        {hint && (
          <span className="block text-[11px] text-[#1E192B]/50">{hint}</span>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
          checked ? "bg-[#0e32f0]" : "bg-[#1E192B]/20"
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
      <span className="mb-1.5 block text-xs font-bold text-[#1E192B]">
        {label}
      </span>
      <div className="mb-3 flex flex-wrap gap-2">
        {words.length === 0 && (
          <span className="text-xs text-[#1E192B]/45">
            {isEs ? "Aún no hay frases" : "No phrases yet"}
          </span>
        )}
        {words.map((w, i) => (
          <span
            key={`${w}-${i}`}
            className="inline-flex items-center gap-1 rounded-full bg-[#FDECEF] py-1 pl-3 pr-1.5 text-xs font-bold text-[#c42342]"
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
              className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:bg-[#ec3657]/25"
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
          className="shrink-0 cursor-pointer rounded-xl bg-[#c42342] px-4 text-xs font-bold text-white transition hover:bg-[#b23d5b]"
        >
          {isEs ? "Agregar" : "Add"}
        </button>
      </div>
      {hint && (
        <span className="mt-1 block text-[11px] text-[#1E192B]/50">{hint}</span>
      )}
    </div>
  );
}

/**
 * Barra de colección estilo NARA: Pestañas de ítems + botones Agregar, Mover ‹/›, Duplicar y Eliminar
 */
function CollectionManager({
  items,
  activeIndex,
  onSelect,
  onAdd,
  onDuplicate,
  onMove,
  onDelete,
  addLabel,
  isEs,
}: {
  items: Array<{ id: string; label: string; hidden?: boolean }>;
  activeIndex: number;
  onSelect: (idx: number) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  addLabel: string;
  isEs: boolean;
}) {
  return (
    <div className="mb-5 space-y-2.5 rounded-2xl border border-[#1E192B]/10 bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {items.map((it, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={it.id || idx}
                type="button"
                onClick={() => onSelect(idx)}
                className={`inline-flex max-w-[230px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "border-[#c42342]/40 bg-[#FDECEF] text-[#c42342] shadow-sm"
                    : "border-[#1E192B]/10 bg-[#FAF8F5] text-[#1E192B]/80 hover:border-[#c42342]/30 hover:text-[#c42342]"
                }`}
              >
                {it.hidden && (
                  <EyeOff className="h-3.5 w-3.5 shrink-0 text-[#1E192B]/45" />
                )}
                <span className="truncate">{it.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onAdd}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0e32f0] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#1c8288]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addLabel}</span>
          </button>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => onMove(-1)}
              disabled={activeIndex <= 0}
              title={isEs ? "Mover antes" : "Move earlier"}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E192B]/12 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1E192B]/75 transition hover:border-[#1E192B]/30 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onMove(1)}
              disabled={activeIndex >= items.length - 1}
              title={isEs ? "Mover después" : "Move later"}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E192B]/12 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1E192B]/75 transition hover:border-[#1E192B]/30 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ArrowRight className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              title={isEs ? "Duplicar elemento" : "Duplicate item"}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#1E192B]/12 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1E192B]/75 transition hover:border-[#0e32f0] hover:text-[#0e32f0]"
            >
              <Copy className="h-3 w-3" />
              <span>{isEs ? "Duplicar" : "Duplicate"}</span>
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={items.length <= 1}
              title={
                items.length <= 1
                  ? isEs
                    ? "Debe quedar al menos 1 elemento (puedes ocultarlo si quieres)"
                    : "Keep at least 1 item (you can hide it)"
                  : isEs
                    ? "Eliminar elemento"
                    : "Delete item"
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#c42342]/25 bg-[#FDECEF]/60 px-2.5 py-1.5 text-[11px] font-bold text-[#c42342] transition hover:bg-[#c42342] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Trash2 className="h-3 w-3" />
              <span>{isEs ? "Eliminar" : "Delete"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ========================================================================= */
/*  SECCIÓN PRINCIPAL: EDITOR DE CONTENIDO WEB Y LOGIN ESTILO NARA           */
/* ========================================================================= */

function stableStringify(val: unknown): string {
  if (val === null || typeof val !== "object") {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return `[${val.map((item) => stableStringify(item)).join(",")}]`;
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

async function buildClientValidatedFallback<T>(
  draftBlock: T,
  prevBlock: T,
  preferredLang: "es" | "en",
  autoTranslate: boolean,
  dualLang: boolean
): Promise<T> {
  const { block } = await validateAndRouteCmsBlock(draftBlock, prevBlock, {
    preferredLang,
    autoTranslate,
    dualLang,
    translateBatch: (texts, sourceLang, targetLang) =>
      translateTextsHybrid(texts, targetLang, sourceLang),
  });
  return block;
}

export function SitioWebSection({ t, isEs, showToast }: SitioWebSectionProps) {
  const { webCms, defaultLocale, refreshWebCms } = useLanguage();
  const { pedirConfirmacion, modalProps } = useModalConfirmacion();

  const [area, setArea] = useState<SiteArea>("home");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [blockKey, setBlockKey] = useState<WebCmsBlockKey>("hero");
  const [editLang, setEditLang] = useState<"es" | "en">(isEs ? "es" : "en");
  const userPickedEditLangRef = useRef(false);
  const [dualLang, setDualLang] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);

  useEffect(() => {
    if (!userPickedEditLangRef.current) {
      setEditLang(isEs ? "es" : "en");
    }
  }, [isEs]);

  const [savedConfig, setSavedConfig] = useState<WebCmsConfig>(() =>
    JSON.parse(JSON.stringify(webCms))
  );
  const savedConfigRef = useRef<WebCmsConfig>(savedConfig);
  const [draftConfig, setDraftConfig] = useState<WebCmsConfig>(() =>
    JSON.parse(JSON.stringify(webCms))
  );

  const [itemIdx, setItemIdx] = useState(0);
  const [loginPreviewMode, setLoginPreviewMode] = useState<
    "familia" | "sanador" | "admin"
  >("familia");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">(
    "desktop"
  );
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [siteModalDevice, setSiteModalDevice] = useState<"desktop" | "mobile">(
    "desktop"
  );
  const [siteModalNonce, setSiteModalNonce] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savingDefaultLang, setSavingDefaultLang] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  /* Sincronizar al recibir datos actualizados desde el contexto sin pisar ediciones locales en curso */
  useEffect(() => {
    const incoming: WebCmsConfig = JSON.parse(JSON.stringify(webCms));
    const prevSaved = savedConfigRef.current;
    savedConfigRef.current = incoming;
    setSavedConfig(incoming);
    setDraftConfig((prevDraft) => {
      const nextDraft = { ...prevDraft };
      (Object.keys(DEFAULT_WEB_CMS) as WebCmsBlockKey[]).forEach((k) => {
        if (stableStringify(prevDraft[k]) === stableStringify(prevSaved[k])) {
          (nextDraft as any)[k] = JSON.parse(JSON.stringify(incoming[k]));
        }
      });
      return nextDraft;
    });
  }, [webCms]);

  const currentBlockSaved = savedConfig[blockKey];
  const currentBlockDraft = draftConfig[blockKey];

  const dirty = useMemo(
    () =>
      stableStringify(currentBlockDraft) !== stableStringify(currentBlockSaved),
    [currentBlockDraft, currentBlockSaved]
  );

  const isBlockCustomized = useCallback(
    (k: WebCmsBlockKey) =>
      stableStringify(savedConfig[k]) !== stableStringify(DEFAULT_WEB_CMS[k]),
    [savedConfig]
  );

  const handleSelectArea = async (nextArea: SiteArea) => {
    if (nextArea === area) return;
    if (dirty) {
      const ok = await pedirConfirmacion({
        tone: "warning",
        title: t("Cambios sin guardar", "Unsaved changes"),
        description: t(
          "Tienes cambios pendientes en esta sección. ¿Deseas descartarlos para cambiar de módulo?",
          "You have unsaved changes in this section. Discard them and switch areas?"
        ),
        confirmLabel: t("Sí, descartar cambios", "Yes, discard changes"),
        cancelLabel: t("Seguir editando", "Keep editing"),
      });
      if (!ok) return;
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

  const handleSelectBlock = async (nextBlock: WebCmsBlockKey) => {
    if (nextBlock === blockKey) return;
    if (dirty) {
      const ok = await pedirConfirmacion({
        tone: "warning",
        title: t("Cambios sin guardar", "Unsaved changes"),
        description: t(
          "Tienes cambios pendientes en este bloque. ¿Deseas descartarlos para abrir otra pestaña?",
          "You have unsaved changes in this block. Discard them and open another tab?"
        ),
        confirmLabel: t("Sí, descartar cambios", "Yes, discard changes"),
        cancelLabel: t("Seguir editando", "Keep editing"),
      });
      if (!ok) return;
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

  const shouldAutoTranslate = autoTranslate && !dualLang;

  const handleUpdateDefaultLocale = async (nextDefault: "en" | "es") => {
    if (nextDefault === defaultLocale || savingDefaultLang) return;
    setSavingDefaultLang(true);
    try {
      const res = await fetch("/api/web-cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set-default-locale",
          defaultLocale: nextDefault,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(
          data?.error ||
            t("No se pudo actualizar el idioma nativo", "Could not update default language")
        );
      }
      await refreshWebCms();
      const msg =
        nextDefault === "en"
          ? t(
              "✓ Idioma nativo del sitio actualizado a Inglés (BD)",
              "✓ Site default language set to English (DB)"
            )
          : t(
              "✓ Idioma nativo del sitio actualizado a Español (BD)",
              "✓ Site default language set to Spanish (DB)"
            );
      setMessage({ type: "success", text: msg });
      showToast?.(msg);
    } catch (err: any) {
      setMessage({
        type: "error",
        text:
          err?.message ||
          t("Error actualizando idioma nativo", "Error updating default language"),
      });
    } finally {
      setSavingDefaultLang(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const rawDraft = draftConfig[blockKey];
      const clientTranslatedData = await buildClientValidatedFallback(
        rawDraft,
        savedConfig[blockKey],
        editLang,
        shouldAutoTranslate,
        dualLang
      );

      const res = await fetch("/api/web-cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          blockKey,
          data: rawDraft,
          clientTranslatedData,
          editLang,
          autoTranslate: shouldAutoTranslate,
          dualLang,
          autoTranslateFrom: shouldAutoTranslate ? editLang : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || t("Error al guardar", "Error saving"));
      }
      const nextBlockData = JSON.parse(
        JSON.stringify(data.data || clientTranslatedData)
      );
      savedConfigRef.current = {
        ...savedConfigRef.current,
        [blockKey]: nextBlockData,
      };
      setSavedConfig((prev) => ({
        ...prev,
        [blockKey]: nextBlockData,
      }));
      setDraftConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(nextBlockData)),
      }));
      await refreshWebCms();

      const vStats = data.validation as CmsLanguageValidationStats | undefined;
      const reroutedCount =
        (vStats?.reroutedToEn || 0) +
        (vStats?.reroutedToEs || 0) +
        (vStats?.swappedPairs || 0);

      const okMsg =
        reroutedCount > 0
          ? t(
              `✓ Guardado: ${reroutedCount} campo(s) detectado(s) y reubicado(s) automáticamente a su idioma (EN/ES) con su traducción`,
              `✓ Saved: ${reroutedCount} field(s) auto-detected, routed to their proper language (EN/ES), and translated`
            )
          : shouldAutoTranslate
          ? t(
              "✓ Cambios validados (EN/ES), guardados y traducidos automáticamente",
              "✓ Changes validated (EN/ES), saved, and auto-translated"
            )
          : t(
              "✓ Cambios validados y publicados en el sitio web",
              "✓ Changes validated and published to website"
            );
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
    const ok = await pedirConfirmacion({
      tone: "restore",
      title: t("¿Restaurar diseño original?", "Restore factory defaults?"),
      description: t(
        "Esta sección volverá a sus textos, enlaces e imágenes predeterminados de Love Heals Effect.",
        "This section will be reset to its original factory texts, links and images."
      ),
      confirmLabel: t("Sí, restaurar original", "Yes, restore defaults"),
      cancelLabel: t("Cancelar", "Cancel"),
    });
    if (!ok) {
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
      savedConfigRef.current = {
        ...savedConfigRef.current,
        [blockKey]: defData,
      };
      setSavedConfig((prev) => ({ ...prev, [blockKey]: defData }));
      setDraftConfig((prev) => ({
        ...prev,
        [blockKey]: JSON.parse(JSON.stringify(defData)),
      }));
      setItemIdx(0);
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

  const effectivePreviewHref =
    blockKey === "login"
      ? loginPreviewMode === "sanador"
        ? "/auth/login?tipo=sanador"
        : loginPreviewMode === "admin"
          ? "/auth/login?tipo=admin"
          : "/auth/login"
      : blockMeta.viewHref;

  const isBlockVisible =
    "visible" in (currentBlockDraft as any)
      ? Boolean((currentBlockDraft as any).visible)
      : undefined;

  const navAreas = [
    {
      id: "home" as SiteArea,
      label: t("Página de Inicio", "Home Page"),
      sub: t("6 secciones", "6 sections"),
      icon: LayoutTemplate,
      tileTone: "bg-[#FDECEF] text-[#ec3657]",
      activeRing: "ring-2 ring-[#c42342] shadow-[0_4px_12px_rgba(201,74,106,0.18)]",
    },
    {
      id: "auth" as SiteArea,
      label: t("Login y Registro", "Login & Sign Up"),
      sub: t("Accesos y video", "Auth & video"),
      icon: Lock,
      tileTone: "bg-[#EEF2FF] text-[#0e32f0]",
      activeRing: "ring-2 ring-[#0e32f0] shadow-[0_4px_12px_rgba(14, 50, 240,0.18)]",
    },
    {
      id: "layout" as SiteArea,
      label: t("Menú, Pie y SEO", "Nav, Footer & SEO"),
      sub: t("Marca, redes y Google", "Brand, social & SEO"),
      icon: Sparkles,
      tileTone: "bg-[#FDF5E4] text-[#B87D14]",
      activeRing: "ring-2 ring-[#D49B2A] shadow-[0_4px_12px_rgba(212,155,42,0.18)]",
    },
  ] as const;

  const railCardClass =
    "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(30, 25, 43,0.04),0_8px_24px_rgba(30, 25, 43,0.05)] ring-1 ring-[#1E192B]/[0.07]";

  return (
    <main className="mt-6 pb-24 text-[#1E192B]">
      {/* Selector compacto para pantallas móviles (estilo Bitácora) */}
      <div className="mb-3 flex items-center gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-sm ring-1 ring-[#1E192B]/[0.08] lg:hidden">
        {navAreas.map((navItem) => {
          const Icon = navItem.icon;
          const active = area === navItem.id;
          return (
            <button
              key={navItem.id}
              type="button"
              onClick={() => handleSelectArea(navItem.id)}
              className={`flex flex-1 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition ${
                active
                  ? "bg-[#FDECEF] text-[#c42342]"
                  : "text-[#1E192B]/70 hover:bg-[#FAF8F5] hover:text-[#1E192B]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{navItem.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSiteModalOpen(true)}
          title={t("Vista completa en vivo", "Full live preview")}
          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#EEF2FF] text-[#4c0eb3]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        {/* ================================================================= */}
        {/* BARRA LATERAL RETRÁCTIL ESTILO BITÁCORA                           */}
        {/* ================================================================= */}
        {!sidebarOpen ? (
          <aside
            className={`${railCardClass} hidden w-[56px] shrink-0 flex-col items-center py-3 lg:flex`}
          >
            <div className="sticky top-4 flex flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title={t("Expandir Estudio Web", "Expand Website Studio")}
                aria-label={t("Expandir Estudio Web", "Expand Website Studio")}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#1E192B]/50 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>

              {navAreas.map((navItem) => {
                const Icon = navItem.icon;
                const active = area === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => handleSelectArea(navItem.id)}
                    title={`${navItem.label} (${navItem.sub})`}
                    aria-label={navItem.label}
                    className={`relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition ${navItem.tileTone} ${
                      active
                        ? navItem.activeRing
                        : "opacity-80 hover:opacity-100 hover:brightness-95"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}

              <div className="my-1 h-px w-6 bg-[#1E192B]/[0.08]" />

              <button
                type="button"
                onClick={() => setSiteModalOpen(true)}
                title={t("Vista completa en vivo", "Full live preview")}
                aria-label={t("Vista completa en vivo", "Full live preview")}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-[#F6F4F0] text-[#1E192B]/65 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
              >
                <Maximize2 className="h-4 w-4" />
              </button>

              <a
                href={area === "auth" ? "/auth/login" : "/"}
                target="_blank"
                rel="noreferrer"
                title={
                  area === "auth"
                    ? t("Abrir pantalla de Login", "Open Login page")
                    : t("Abrir página principal", "Open home page")
                }
                aria-label={
                  area === "auth"
                    ? t("Abrir pantalla de Login", "Open Login page")
                    : t("Abrir página principal", "Open home page")
                }
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#1E192B]/45 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
              >
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          </aside>
        ) : (
          <aside
            className={`${railCardClass} hidden w-60 shrink-0 flex-col justify-between p-4 lg:flex`}
          >
            <div className="sticky top-4 flex flex-col gap-5">
              <div>
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#1E192B]/[0.08] px-1 pb-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FDECEF] text-[#c42342]">
                      <Globe className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 leading-tight">
                      <span className="block truncate text-sm font-extrabold text-[#1E192B]">
                        {t("Estudio Web", "Website Studio")}
                      </span>
                      <span className="block truncate font-serif text-xs italic text-[#0e32f0]">
                        {t("100% autogestionable", "100% self-managed")}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSidebarOpen(false)}
                    title={t("Contraer menú", "Collapse menu")}
                    aria-label={t("Contraer menú", "Collapse menu")}
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#1E192B]/50 transition hover:bg-[#F4F1EC] hover:text-[#1E192B]"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </button>
                </div>

                <nav className="flex flex-col gap-1.5">
                  {navAreas.map((navItem) => {
                    const Icon = navItem.icon;
                    const active = area === navItem.id;
                    const areaCustomCount = AREA_BLOCKS[navItem.id].filter(
                      (b) => isBlockCustomized(b.id)
                    ).length;

                    return (
                      <button
                        key={navItem.id}
                        type="button"
                        onClick={() => handleSelectArea(navItem.id)}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                          active
                            ? "bg-[#FDECEF] text-[#c42342]"
                            : "text-[#1E192B]/75 hover:bg-[#1E192B]/5 hover:text-[#1E192B]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${navItem.tileTone}`}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="leading-tight">
                            <span className="block text-xs font-extrabold">
                              {navItem.label}
                            </span>
                            <span className="block text-[10px] opacity-65">
                              {navItem.sub}
                            </span>
                          </div>
                        </div>
                        {areaCustomCount > 0 && (
                          <span className="rounded-full bg-[#0e32f0]/15 px-1.5 py-0.5 text-[9px] font-extrabold text-[#3F6B49]">
                            {areaCustomCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-1.5 border-t border-[#1E192B]/[0.08] pt-3">
                <button
                  type="button"
                  onClick={() => setSiteModalOpen(true)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-[#EEF2FF] px-3 py-2 text-xs font-extrabold text-[#4c0eb3] transition hover:bg-[#d7efeb]"
                >
                  <span>{t("Vista completa en vivo", "Full live preview")}</span>
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <a
                  href="/"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[#1E192B]/75 transition hover:bg-[#1E192B]/5 hover:text-[#1E192B]"
                >
                  <span>{t("Abrir página principal", "Open home page")}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="/auth/login"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[#1E192B]/75 transition hover:bg-[#1E192B]/5 hover:text-[#1E192B]"
                >
                  <span>{t("Abrir pantalla de Login", "Open Login page")}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </aside>
        )}

        {/* ================================================================= */}
        {/* PANEL DE EDICIÓN DE BLOQUES + VISTA PREVIA EN VIVO                */}
        {/* ================================================================= */}
        <div className="min-w-0 flex-1 rounded-[30px] border border-[#1E192B]/10 bg-[#FAF8F5] p-5 shadow-[0_12px_36px_rgba(38,35,34,0.05)] sm:p-7 lg:p-8">
          {/* Barra superior: Pestañas de bloques del área seleccionada + Selector de idioma */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#1E192B]/10 bg-white p-1.5 shadow-sm">
              {AREA_BLOCKS[area].map((b) => {
                const active = blockKey === b.id;
                const customized = isBlockCustomized(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleSelectBlock(b.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-[#FDECEF] text-[#c42342]"
                        : "text-[#1E192B]/75 hover:bg-[#FDECEF]/50 hover:text-[#c42342]"
                    }`}
                  >
                    <span>{isEs ? b.es : b.en}</span>
                    {active && dirty ? (
                      <span
                        title={t("Cambios sin guardar", "Unsaved changes")}
                        className="h-2 w-2 rounded-full bg-[#c42342]"
                      />
                    ) : customized ? (
                      <span
                        title={t("Personalizado", "Customized")}
                        className="h-1.5 w-1.5 rounded-full bg-[#0e32f0]"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Idioma nativo por defecto en BD + Selector de idioma a editar (EN | ES | ES+EN) */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                title={t(
                  "Idioma nativo por defecto configurado en la tabla web_cms de la base de datos",
                  "Default native language configured in the web_cms database table"
                )}
                className="inline-flex items-center gap-1 rounded-full border border-[#0e32f0]/25 bg-[#EEF2FF]/70 px-2.5 py-1 text-[11px] font-bold text-[#4c0eb3]"
              >
                <Globe className="h-3 w-3 text-[#0e32f0]" />
                <span>{t("Nativo BD:", "DB Default:")}</span>
                <button
                  type="button"
                  disabled={savingDefaultLang}
                  onClick={() => handleUpdateDefaultLocale("en")}
                  className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-extrabold transition ${
                    defaultLocale === "en"
                      ? "bg-[#0e32f0] text-white"
                      : "text-[#4c0eb3]/70 hover:text-[#4c0eb3]"
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  disabled={savingDefaultLang}
                  onClick={() => handleUpdateDefaultLocale("es")}
                  className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-extrabold transition ${
                    defaultLocale === "es"
                      ? "bg-[#0e32f0] text-white"
                      : "text-[#4c0eb3]/70 hover:text-[#4c0eb3]"
                  }`}
                >
                  ES
                </button>
              </div>

              <div className="inline-flex items-center gap-1 rounded-full border border-[#1E192B]/10 bg-white p-1 shadow-sm">
                <Languages className="ml-2 h-3.5 w-3.5 text-[#0e32f0]" />
                <button
                  type="button"
                  onClick={() => {
                    userPickedEditLangRef.current = true;
                    setDualLang(false);
                    setEditLang("en");
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    !dualLang && editLang === "en"
                      ? "bg-[#4c0eb3] text-white"
                      : "text-[#1E192B]/60 hover:text-[#1E192B]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => {
                    userPickedEditLangRef.current = true;
                    setDualLang(false);
                    setEditLang("es");
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    !dualLang && editLang === "es"
                      ? "bg-[#4c0eb3] text-white"
                      : "text-[#1E192B]/60 hover:text-[#1E192B]"
                  }`}
                >
                  Español
                </button>
                <button
                  type="button"
                  onClick={() => setDualLang((v) => !v)}
                  title={t(
                    "Editar Español e Inglés lado a lado manualmente",
                    "Edit Spanish & English side-by-side manually"
                  )}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    dualLang
                      ? "bg-[#0e32f0] text-white"
                      : "text-[#0e32f0] hover:bg-[#EEF2FF]"
                  }`}
                >
                  ES + EN
                </button>
              </div>
            </div>
          </div>

          {/* BlockHeader estilo NARA */}
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-xl font-extrabold tracking-tight text-[#1E192B]">
                  {isEs ? blockMeta.es : blockMeta.en}
                </h2>
                {isBlockVisible !== undefined && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                      isBlockVisible
                        ? "bg-[#0e32f0]/15 text-[#3F6B49]"
                        : "bg-[#1E192B]/10 text-[#1E192B]/60"
                    }`}
                  >
                    {isBlockVisible
                      ? t("Visible", "Visible")
                      : t("Oculto", "Hidden")}
                  </span>
                )}
                {isBlockCustomized(blockKey) && (
                  <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[10px] font-extrabold text-[#4c0eb3]">
                    {t("Personalizado", "Customized")}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-[#1E192B]/60">
                {isEs ? blockMeta.descEs : blockMeta.descEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {dirty && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#c42342] px-4 py-2 text-xs font-extrabold text-white shadow-[0_4px_12px_rgba(201,74,106,0.28)] transition hover:bg-[#b23d5b] disabled:cursor-not-allowed"
                >
                  <Check className="h-3.5 w-3.5" />
                  {saving
                    ? t("Publicando…", "Publishing…")
                    : t("Guardar y publicar", "Save & publish")}
                </button>
              )}

              <button
                type="button"
                onClick={handleRestoreDefault}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#1E192B]/15 bg-white px-3.5 py-2 text-xs font-bold text-[#1E192B]/70 shadow-sm transition hover:border-[#c42342] hover:text-[#c42342] disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {t("Restaurar original", "Reset default")}
              </button>

              <button
                type="button"
                onClick={() => setSiteModalOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#0e32f0]/30 bg-[#EEF2FF] px-3.5 py-2 text-xs font-bold text-[#4c0eb3] shadow-sm transition hover:bg-[#0e32f0] hover:text-white"
              >
                <Monitor className="h-3.5 w-3.5" />
                {t("Vista completa", "Full view")}
              </button>

              <a
                href={blockMeta.viewHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#1E192B]/15 bg-white px-4 py-2 text-xs font-bold text-[#1E192B] shadow-sm transition hover:border-[#0e32f0] hover:text-[#0e32f0]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t("Abrir pestaña", "Open tab")}
              </a>
            </div>
          </div>

          {/* =============================================================== */}
          {/* CONTENIDO DEL BLOQUE (IZQUIERDA FORMULARIO + DERECHA PREVIEW)   */}
          {/* =============================================================== */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
            <div
              data-no-auto-translate="true"
              className="min-w-0 space-y-5 xl:col-span-5"
            >

          {/* 1. HERO */}
          {blockKey === "hero" && (
            <div className="space-y-5">
              <div className="space-y-5">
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
                  <BiTextField
                    label={t("Etiqueta superior (Badge)", "Top badge")}
                    pair={draftConfig.hero.badge}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("hero", (p) => ({ ...p, badge: next }))
                    }
                    maxLength={80}
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <BiTextField
                      label={t("Título · línea 1", "Title · line 1")}
                      pair={draftConfig.hero.titleLine1}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("hero", (p) => ({ ...p, titleLine1: next }))
                      }
                      maxLength={45}
                    />
                    <BiTextField
                      label={t("Título · línea 2", "Title · line 2")}
                      pair={draftConfig.hero.titleLine2}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("hero", (p) => ({ ...p, titleLine2: next }))
                      }
                      maxLength={45}
                    />
                    <BiTextField
                      label={t(
                        "Título · línea 3 (cursiva rosada)",
                        "Title · line 3 (pink italic)"
                      )}
                      pair={draftConfig.hero.titleAccent}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("hero", (p) => ({ ...p, titleAccent: next }))
                      }
                      maxLength={45}
                    />
                    <BiTextField
                      label={t("Título · línea 4", "Title · line 4")}
                      pair={draftConfig.hero.titleLine4}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("hero", (p) => ({ ...p, titleLine4: next }))
                      }
                      maxLength={45}
                    />
                  </div>
                  <BiTextField
                    label={t("Descripción", "Description")}
                    multiline
                    rows={3}
                    maxLength={360}
                    pair={draftConfig.hero.description}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("hero", (p) => ({ ...p, description: next }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t("Botones y enlaces de acción", "Buttons & destinations")}
                  icon={<Link2 className="h-4 w-4" />}
                >
                  <BiTextField
                    label={t(
                      "Texto del botón principal (deja vacío para ocultarlo)",
                      "Primary button text (leave blank to hide)"
                    )}
                    pair={draftConfig.hero.primaryCtaText}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("hero", (p) => ({
                        ...p,
                        primaryCtaText: next,
                      }))
                    }
                  />
                  <LinkDestinationField
                    isEs={isEs}
                    label={t("Destino del botón principal", "Primary button destination")}
                    value={draftConfig.hero.primaryCtaHref}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({ ...p, primaryCtaHref: v }))
                    }
                  />

                  <div className="border-t border-[#1E192B]/10 pt-3">
                    <BiTextField
                      label={t(
                        "Texto del enlace secundario (deja vacío para ocultarlo)",
                        "Secondary link text (leave blank to hide)"
                      )}
                      pair={draftConfig.hero.secondaryCtaText}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          secondaryCtaText: next,
                        }))
                      }
                    />
                  </div>
                  <LinkDestinationField
                    isEs={isEs}
                    label={t("Destino del enlace secundario", "Secondary link destination")}
                    value={draftConfig.hero.secondaryCtaHref}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({
                        ...p,
                        secondaryCtaHref: v,
                      }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t("Imagen o video de portada", "Hero image or video")}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/10">
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          mediaType: "image",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        (draftConfig.hero.mediaType || "image") === "image"
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
                      }`}
                    >
                      {t("Fotografía", "Photograph")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("hero", (p) => ({
                          ...p,
                          mediaType: "video",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        draftConfig.hero.mediaType === "video"
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
                      }`}
                    >
                      {t("Video en bucle (.mp4)", "Looping video (.mp4)")}
                    </button>
                  </div>

                  <MediaField
                    isEs={isEs}
                    isVideo={draftConfig.hero.mediaType === "video"}
                    accept={
                      draftConfig.hero.mediaType === "video"
                        ? "video/*"
                        : "image/*"
                    }
                    label={
                      draftConfig.hero.mediaType === "video"
                        ? t("Subir video de portada (.mp4)", "Upload hero video (.mp4)")
                        : t("Subir imagen de portada", "Upload hero image")
                    }
                    hint={t(
                      "Recomendado: formato horizontal luminoso de alta resolución.",
                      "Recommended: bright landscape high-resolution media."
                    )}
                    value={draftConfig.hero.image}
                    onChange={(v) =>
                      updateBlock("hero", (p) => ({ ...p, image: v }))
                    }
                  />
                </FieldCard>
              </div>

              {/* Vista previa en vivo del Hero */}
              
            </div>
          )}

          {/* 2. MARQUEE */}
          {blockKey === "marquee" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t("Frases de la cinta", "Marquee phrases")}
                  icon={<Sparkles className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t(
                      "Mostrar cinta en movimiento",
                      "Show marquee ribbon"
                    )}
                    checked={draftConfig.marquee.visible}
                    onChange={(v) =>
                      updateBlock("marquee", (p) => ({ ...p, visible: v }))
                    }
                  />
                  {dualLang ? (
                    <div className="space-y-4">
                      <WordsField
                        isEs={isEs}
                        label="🇪🇸 Frases en Español"
                        value={draftConfig.marquee.wordsEs}
                        onChange={(v) =>
                          updateBlock("marquee", (p) => ({ ...p, wordsEs: v }))
                        }
                      />
                      <WordsField
                        isEs={isEs}
                        label="🇺🇸 Phrases in English"
                        value={draftConfig.marquee.wordsEn}
                        onChange={(v) =>
                          updateBlock("marquee", (p) => ({ ...p, wordsEn: v }))
                        }
                      />
                    </div>
                  ) : (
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
                        updateBlock("marquee", (p) => ({
                          ...p,
                          wordsEs: v,
                          wordsEn: v,
                        }))
                      }
                    />
                  )}
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 3. STORY (QUIÉNES SOMOS) */}
          {blockKey === "story" && (() => {
            const slides = draftConfig.story.slides || [];
            const safeIdx = Math.min(itemIdx, Math.max(0, slides.length - 1));
            const cur = slides[safeIdx];

            const updateSlide = (fn: (s: StorySlideItem) => StorySlideItem) => {
              updateBlock("story", (p) => ({
                ...p,
                slides: p.slides.map((s, idx) => (idx === safeIdx ? fn(s) : s)),
              }));
            };

            const addSlide = () => {
              const nextNum = String(slides.length + 1).padStart(2, "0");
              const newSlide: StorySlideItem = {
                id: `slide-${Date.now()}`,
                visible: true,
                number: nextNum,
                image: "/img/quienes-somos.jpg",
                label: { es: "Nueva pestaña", en: "New tab" },
                title: { es: "Título de tu", en: "Title of your" },
                accent: { es: "nueva sección", en: "new section" },
                titleEnd: { es: "aquí.", en: "here." },
                text: {
                  es: "Escribe aquí el mensaje o descripción que quieres compartir con las familias.",
                  en: "Write the message or description you want to share with families here.",
                },
                bullet1: { es: "Beneficio destacado 1", en: "Key highlight 1" },
                bullet2: { es: "Beneficio destacado 2", en: "Key highlight 2" },
                bullet3: { es: "", en: "" },
                tag: { es: "Love Heals Effect", en: "Love Heals Effect" },
              };
              updateBlock("story", (p) => ({
                ...p,
                slides: [...p.slides, newSlide],
              }));
              setItemIdx(slides.length);
            };

            const duplicateSlide = () => {
              if (!cur) return;
              const copy: StorySlideItem = {
                ...JSON.parse(JSON.stringify(cur)),
                id: `slide-${Date.now()}`,
                number: String(slides.length + 1).padStart(2, "0"),
                label: {
                  es: `${cur.label.es} (copia)`,
                  en: `${cur.label.en} (copy)`,
                },
              };
              const next = [...slides];
              next.splice(safeIdx + 1, 0, copy);
              updateBlock("story", (p) => ({ ...p, slides: next }));
              setItemIdx(safeIdx + 1);
            };

            const moveSlide = (dir: -1 | 1) => {
              const j = safeIdx + dir;
              if (j < 0 || j >= slides.length) return;
              const next = [...slides];
              [next[safeIdx], next[j]] = [next[j], next[safeIdx]];
              updateBlock("story", (p) => ({ ...p, slides: next }));
              setItemIdx(j);
            };

            const deleteSlide = async () => {
              if (slides.length <= 1) return;
              const ok = await pedirConfirmacion({
                tone: "danger",
                title: t("¿Eliminar esta pestaña?", "Delete this tab?"),
                description: t(
                  `Se quitará la pestaña "${cur?.label?.[editLang] || ""}" de la sección Quiénes somos. Recuerda guardar para publicar el cambio.`,
                  `This tab will be removed from About Us. Remember to save to publish.`
                ),
                confirmLabel: t("Sí, eliminar pestaña", "Yes, delete tab"),
                cancelLabel: t("Cancelar", "Cancel"),
              });
              if (!ok) return;
              const next = slides.filter((_, idx) => idx !== safeIdx);
              updateBlock("story", (p) => ({ ...p, slides: next }));
              setItemIdx(Math.max(0, safeIdx - 1));
            };

            return (
              <div>
                <CollectionManager
                  isEs={isEs}
                  addLabel={t("Nueva pestaña", "New tab")}
                  items={slides.map((s, idx) => ({
                    id: s.id,
                    label: `${s.number || `0${idx + 1}`}. ${s.label[editLang] || s.label.es}`,
                    hidden: s.visible === false,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                  onAdd={addSlide}
                  onDuplicate={duplicateSlide}
                  onMove={moveSlide}
                  onDelete={deleteSlide}
                />

                <div className="space-y-5">
                  <div className="space-y-5">
                    <FieldCard
                      title={t(
                        "Encabezado y botón de la sección",
                        "Section heading & CTA"
                      )}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t(
                          "Mostrar sección Quiénes somos",
                          "Show About section"
                        )}
                        checked={draftConfig.story.visible}
                        onChange={(v) =>
                          updateBlock("story", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <BiTextField
                          label={t("Etiqueta", "Badge")}
                          pair={draftConfig.story.badge}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("story", (p) => ({ ...p, badge: next }))
                          }
                        />
                        <BiTextField
                          label={t("Título inicio", "Heading start")}
                          pair={draftConfig.story.headingStart}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              headingStart: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Título cursiva", "Heading italic")}
                          pair={draftConfig.story.headingAccent}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              headingAccent: next,
                            }))
                          }
                        />
                      </div>

                      <div className="border-t border-[#1E192B]/10 pt-3 space-y-3">
                        <BiTextField
                          label={t(
                            "Texto del botón inferior (vacío para ocultar)",
                            "CTA button text (blank to hide)"
                          )}
                          pair={draftConfig.story.ctaText}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("story", (p) => ({
                              ...p,
                              ctaText: next,
                            }))
                          }
                        />
                        <LinkDestinationField
                          isEs={isEs}
                          label={t("Destino del botón", "Button destination")}
                          value={draftConfig.story.ctaHref}
                          onChange={(v) =>
                            updateBlock("story", (p) => ({ ...p, ctaHref: v }))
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
                          <ToggleField
                            label={t(
                              "Mostrar esta pestaña al público",
                              "Show this tab publicly"
                            )}
                            checked={cur.visible !== false}
                            onChange={(v) =>
                              updateSlide((s) => ({ ...s, visible: v }))
                            }
                          />

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                            <TextField
                              label={t("Número decorativo", "Display number")}
                              value={cur.number}
                              onChange={(v) =>
                                updateSlide((s) => ({ ...s, number: v }))
                              }
                              maxLength={6}
                            />
                            <div className="sm:col-span-2">
                              <BiTextField
                                label={t(
                                  "Nombre del botón de pestaña",
                                  "Tab button label"
                                )}
                                pair={cur.label}
                                editLang={editLang}
                                dualLang={dualLang}
                                onChange={(next) =>
                                  updateSlide((s) => ({ ...s, label: next }))
                                }
                              />
                            </div>
                          </div>

                          <BiTextField
                            label={t("Etiqueta sobre la foto", "Photo badge")}
                            pair={cur.tag}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateSlide((s) => ({ ...s, tag: next }))
                            }
                          />

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                            <BiTextField
                              label={t("Título parte 1", "Title part 1")}
                              pair={cur.title}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, title: next }))
                              }
                            />
                            <BiTextField
                              label={t("Palabra en cursiva", "Highlighted italic")}
                              pair={cur.accent}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, accent: next }))
                              }
                            />
                            <BiTextField
                              label={t("Cierre del título", "Title end")}
                              pair={cur.titleEnd}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, titleEnd: next }))
                              }
                            />
                          </div>

                          <BiTextField
                            label={t("Descripción", "Description")}
                            multiline
                            rows={3}
                            pair={cur.text}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateSlide((s) => ({ ...s, text: next }))
                            }
                          />

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            <BiTextField
                              label={t("Punto 1 (✓)", "Bullet 1 (✓)")}
                              pair={cur.bullet1}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, bullet1: next }))
                              }
                            />
                            <BiTextField
                              label={t("Punto 2 (✓)", "Bullet 2 (✓)")}
                              pair={cur.bullet2}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, bullet2: next }))
                              }
                            />
                            <BiTextField
                              label={t("Punto 3 (✓)", "Bullet 3 (✓)")}
                              pair={cur.bullet3}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateSlide((s) => ({ ...s, bullet3: next }))
                              }
                            />
                          </div>
                        </FieldCard>

                        <FieldCard
                          title={t(
                            "Fotografía de esta pestaña",
                            "Tab photograph"
                          )}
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
                  
                </div>
              </div>
            );
          })()}

          {/* 4. TEAM (EQUIPO HUMANO) */}
          {blockKey === "team" && (() => {
            const items = draftConfig.team.items || [];
            const safeIdx = Math.min(itemIdx, Math.max(0, items.length - 1));
            const cur = items[safeIdx];

            const updateCard = (fn: (c: TeamPillarItem) => TeamPillarItem) => {
              updateBlock("team", (p) => ({
                ...p,
                items: p.items.map((it, idx) => (idx === safeIdx ? fn(it) : it)),
              }));
            };

            const addTeamCard = () => {
              const newItem: TeamPillarItem = {
                id: `team-${Date.now()}`,
                visible: true,
                iconKey: "sparkles",
                image:
                  "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=700&q=80",
                tag: { es: "Nueva Especialidad", en: "New Specialty" },
                team: { es: "Equipo Love Heals Effect", en: "Love Heals Effect Team" },
                title: { es: "Acompañamiento Integral", en: "Integrative Support" },
                desc: {
                  es: "Describe aquí en qué consiste esta área de apoyo para pacientes y cuidadores.",
                  en: "Describe how this area supports patients and caregivers.",
                },
                certLabel: { es: "Certificado", en: "Certified" },
                href: "",
              };
              updateBlock("team", (p) => ({
                ...p,
                items: [...p.items, newItem],
              }));
              setItemIdx(items.length);
            };

            const duplicateTeamCard = () => {
              if (!cur) return;
              const copy: TeamPillarItem = {
                ...JSON.parse(JSON.stringify(cur)),
                id: `team-${Date.now()}`,
                title: {
                  es: `${cur.title.es} (copia)`,
                  en: `${cur.title.en} (copy)`,
                },
              };
              const next = [...items];
              next.splice(safeIdx + 1, 0, copy);
              updateBlock("team", (p) => ({ ...p, items: next }));
              setItemIdx(safeIdx + 1);
            };

            const moveTeamCard = (dir: -1 | 1) => {
              const j = safeIdx + dir;
              if (j < 0 || j >= items.length) return;
              const next = [...items];
              [next[safeIdx], next[j]] = [next[j], next[safeIdx]];
              updateBlock("team", (p) => ({ ...p, items: next }));
              setItemIdx(j);
            };

            const deleteTeamCard = async () => {
              if (items.length <= 1) return;
              const ok = await pedirConfirmacion({
                tone: "danger",
                title: t("¿Eliminar tarjeta de Equipo?", "Delete Team card?"),
                description: t(
                  `Se eliminará "${cur?.title?.[editLang] || ""}" de la sección Equipo humano. También puedes ocultarla si prefieres conservarla.`,
                  `This card will be removed from Care Team. You can also hide it if you prefer.`
                ),
                confirmLabel: t("Sí, eliminar tarjeta", "Yes, delete card"),
                cancelLabel: t("Cancelar", "Cancel"),
              });
              if (!ok) return;
              const next = items.filter((_, idx) => idx !== safeIdx);
              updateBlock("team", (p) => ({ ...p, items: next }));
              setItemIdx(Math.max(0, safeIdx - 1));
            };

            return (
              <div>
                <CollectionManager
                  isEs={isEs}
                  addLabel={t("Nueva tarjeta", "New card")}
                  items={items.map((it, idx) => ({
                    id: it.id,
                    label: `${idx + 1}. ${it.title[editLang] || it.title.es}`,
                    hidden: !it.visible,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                  onAdd={addTeamCard}
                  onDuplicate={duplicateTeamCard}
                  onMove={moveTeamCard}
                  onDelete={deleteTeamCard}
                />

                <div className="space-y-5">
                  <div className="space-y-5">
                    <FieldCard
                      title={t("Encabezado de Equipo", "Team section header")}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t(
                          "Mostrar sección Equipo en el sitio",
                          "Show Care Team section"
                        )}
                        checked={draftConfig.team.visible}
                        onChange={(v) =>
                          updateBlock("team", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <BiTextField
                          label={t("Etiqueta", "Badge")}
                          pair={draftConfig.team.badge}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("team", (p) => ({ ...p, badge: next }))
                          }
                        />
                        <BiTextField
                          label={t("Título inicio", "Heading start")}
                          pair={draftConfig.team.headingStart}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("team", (p) => ({
                              ...p,
                              headingStart: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Frase en cursiva", "Highlighted italic")}
                          pair={draftConfig.team.headingAccent}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("team", (p) => ({
                              ...p,
                              headingAccent: next,
                            }))
                          }
                        />
                      </div>
                      <BiTextField
                        label={t("Descripción general", "Section description")}
                        multiline
                        rows={3}
                        pair={draftConfig.team.description}
                        editLang={editLang}
                        dualLang={dualLang}
                        onChange={(next) =>
                          updateBlock("team", (p) => ({
                            ...p,
                            description: next,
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

                          <div>
                            <span className="mb-2 block text-xs font-bold text-[#1E192B]">
                              {t("Icono circular rosado", "Pink circle icon")}
                            </span>
                            <div className="grid grid-cols-5 gap-2">
                              {(
                                [
                                  {
                                    key: "sparkles",
                                    label: t("Destellos", "Sparkles"),
                                    Icon: Sparkles,
                                  },
                                  {
                                    key: "music",
                                    label: t("Música", "Music"),
                                    Icon: Music,
                                  },
                                  {
                                    key: "users",
                                    label: t("Comunidad", "Community"),
                                    Icon: Users,
                                  },
                                  {
                                    key: "heart",
                                    label: t("Corazón", "Heart"),
                                    Icon: Heart,
                                  },
                                  {
                                    key: "wind",
                                    label: t("Calma", "Calm"),
                                    Icon: Wind,
                                  },
                                  {
                                    key: "utensils",
                                    label: t("Nutrición", "Nutrition"),
                                    Icon: Utensils,
                                  },
                                  {
                                    key: "headphones",
                                    label: t("Audio", "Audio"),
                                    Icon: Headphones,
                                  },
                                  {
                                    key: "sun",
                                    label: t("Energía", "Energy"),
                                    Icon: Sun,
                                  },
                                  {
                                    key: "book",
                                    label: t("Lectura", "Reading"),
                                    Icon: BookOpen,
                                  },
                                  {
                                    key: "mic",
                                    label: t("Voz", "Voice"),
                                    Icon: Mic,
                                  },
                                ] as const
                              ).map(({ key, label, Icon }) => {
                                const selected = cur.iconKey === key;
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() =>
                                      updateCard((c) => ({
                                        ...c,
                                        iconKey: key,
                                      }))
                                    }
                                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-[10px] font-bold transition ${
                                      selected
                                        ? "border-[#ec3657] bg-[#FDECEF] text-[#c42342] ring-2 ring-[#ec3657]/30"
                                        : "border-[#1E192B]/10 bg-[#FAF8F5] text-[#1E192B]/70 hover:border-[#ec3657]/40 hover:bg-white hover:text-[#1E192B]"
                                    }`}
                                  >
                                    <span
                                      className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                                        selected
                                          ? "bg-[#ec3657] text-white shadow-sm"
                                          : "bg-white text-[#ec3657] ring-1 ring-[#1E192B]/10"
                                      }`}
                                    >
                                      <Icon className="h-4 w-4" />
                                    </span>
                                    <span className="max-w-full truncate">
                                      {label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <BiTextField
                            label={t("Sello inferior (✓)", "Bottom seal (✓)")}
                            pair={cur.certLabel}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateCard((c) => ({ ...c, certLabel: next }))
                            }
                          />

                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <BiTextField
                              label={t("Etiqueta sobre foto", "Photo tag")}
                              pair={cur.tag}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateCard((c) => ({ ...c, tag: next }))
                              }
                            />
                            <BiTextField
                              label={t("Subtítulo del equipo", "Team subtitle")}
                              pair={cur.team}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateCard((c) => ({ ...c, team: next }))
                              }
                            />
                          </div>

                          <BiTextField
                            label={t(
                              "Título de la especialidad",
                              "Specialty title"
                            )}
                            pair={cur.title}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateCard((c) => ({ ...c, title: next }))
                            }
                          />
                          <BiTextField
                            label={t("Descripción", "Description")}
                            multiline
                            rows={3}
                            pair={cur.desc}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateCard((c) => ({ ...c, desc: next }))
                            }
                          />

                          <LinkDestinationField
                            isEs={isEs}
                            allowEmpty
                            label={t(
                              "Enlace al hacer clic en la tarjeta (opcional)",
                              "Link when clicking card (optional)"
                            )}
                            value={cur.href || ""}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, href: v }))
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

                  
                </div>
              </div>
            );
          })()}

          {/* 5. LIBRARY (BENTO PRÁCTICAS) */}
          {blockKey === "library" && (() => {
            const items = draftConfig.library.items || [];
            const safeIdx = Math.min(itemIdx, Math.max(0, items.length - 1));
            const cur = items[safeIdx];

            const updateCard = (
              fn: (c: LibraryShowcaseItem) => LibraryShowcaseItem
            ) => {
              updateBlock("library", (p) => ({
                ...p,
                items: p.items.map((it, idx) => (idx === safeIdx ? fn(it) : it)),
              }));
            };

            const addLibCard = () => {
              const newItem: LibraryShowcaseItem = {
                id: `lib-${Date.now()}`,
                visible: true,
                mediaKind: "video",
                image:
                  "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80",
                badge: { es: "NUEVA PRÁCTICA", en: "NEW PRACTICE" },
                title: { es: "Nueva práctica guiada", en: "New guided practice" },
                meta: { es: "Práctica en vídeo · 10 min", en: "Video practice · 10 min" },
                href: "/auth/registro",
              };
              updateBlock("library", (p) => ({
                ...p,
                items: [...p.items, newItem],
              }));
              setItemIdx(items.length);
            };

            const duplicateLibCard = () => {
              if (!cur) return;
              const copy: LibraryShowcaseItem = {
                ...JSON.parse(JSON.stringify(cur)),
                id: `lib-${Date.now()}`,
                title: {
                  es: `${cur.title.es} (copia)`,
                  en: `${cur.title.en} (copy)`,
                },
              };
              const next = [...items];
              next.splice(safeIdx + 1, 0, copy);
              updateBlock("library", (p) => ({ ...p, items: next }));
              setItemIdx(safeIdx + 1);
            };

            const moveLibCard = (dir: -1 | 1) => {
              const j = safeIdx + dir;
              if (j < 0 || j >= items.length) return;
              const next = [...items];
              [next[safeIdx], next[j]] = [next[j], next[safeIdx]];
              updateBlock("library", (p) => ({ ...p, items: next }));
              setItemIdx(j);
            };

            const deleteLibCard = async () => {
              if (items.length <= 1) return;
              const ok = await pedirConfirmacion({
                tone: "danger",
                title: t("¿Eliminar tarjeta de Prácticas?", "Delete Practice card?"),
                description: t(
                  `Se quitará "${cur?.title?.[editLang] || ""}" del mosaico de Prácticas. También puedes ocultarla si prefieres conservarla.`,
                  `This card will be removed from the Practices showcase.`
                ),
                confirmLabel: t("Sí, eliminar práctica", "Yes, delete practice"),
                cancelLabel: t("Cancelar", "Cancel"),
              });
              if (!ok) return;
              const next = items.filter((_, idx) => idx !== safeIdx);
              updateBlock("library", (p) => ({ ...p, items: next }));
              setItemIdx(Math.max(0, safeIdx - 1));
            };

            return (
              <div>
                <CollectionManager
                  isEs={isEs}
                  addLabel={t("Nueva práctica", "New practice")}
                  items={items.map((it, idx) => ({
                    id: it.id,
                    label: `${idx + 1}. ${it.title[editLang] || it.title.es}`,
                    hidden: it.visible === false,
                  }))}
                  activeIndex={safeIdx}
                  onSelect={setItemIdx}
                  onAdd={addLibCard}
                  onDuplicate={duplicateLibCard}
                  onMove={moveLibCard}
                  onDelete={deleteLibCard}
                />

                <div className="space-y-5">
                  <div className="space-y-5">
                    <FieldCard
                      title={t(
                        "Encabezado de Prácticas",
                        "Practices section header"
                      )}
                      icon={<Type className="h-4 w-4" />}
                    >
                      <ToggleField
                        label={t(
                          "Mostrar sección Prácticas",
                          "Show Practices section"
                        )}
                        checked={draftConfig.library.visible}
                        onChange={(v) =>
                          updateBlock("library", (p) => ({ ...p, visible: v }))
                        }
                      />
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                        <BiTextField
                          label={t("Etiqueta", "Badge")}
                          pair={draftConfig.library.badge}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              badge: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Título inicio", "Heading start")}
                          pair={draftConfig.library.headingStart}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              headingStart: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Título en cursiva", "Heading italic")}
                          pair={draftConfig.library.headingAccent}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("library", (p) => ({
                              ...p,
                              headingAccent: next,
                            }))
                          }
                        />
                      </div>
                      <BiTextField
                        label={t("Descripción lateral", "Side description")}
                        multiline
                        rows={2}
                        pair={draftConfig.library.description}
                        editLang={editLang}
                        dualLang={dualLang}
                        onChange={(next) =>
                          updateBlock("library", (p) => ({
                            ...p,
                            description: next,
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
                          <ToggleField
                            label={t(
                              "Mostrar esta tarjeta en el mosaico",
                              "Show this card in the showcase"
                            )}
                            checked={cur.visible !== false}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, visible: v }))
                            }
                          />
                          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <BiTextField
                              label={t(
                                "Etiqueta verde superior",
                                "Top green badge"
                              )}
                              pair={cur.badge}
                              editLang={editLang}
                              dualLang={dualLang}
                              onChange={(next) =>
                                updateCard((c) => ({ ...c, badge: next }))
                              }
                            />
                            <div>
                              <span className="mb-1.5 block text-xs font-bold text-[#1E192B]">
                                {t("Icono de formato", "Format icon")}
                              </span>
                              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/12">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCard((c) => ({
                                      ...c,
                                      mediaKind: "audio",
                                    }))
                                  }
                                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                                    cur.mediaKind === "audio"
                                      ? "bg-[#4c0eb3] text-white shadow-xs"
                                      : "text-[#1E192B]/65 hover:text-[#1E192B]"
                                  }`}
                                >
                                  <Headphones className="h-3.5 w-3.5" />
                                  <span>{t("Audio", "Audio")}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCard((c) => ({
                                      ...c,
                                      mediaKind: "video",
                                    }))
                                  }
                                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                                    cur.mediaKind === "video"
                                      ? "bg-[#4c0eb3] text-white shadow-xs"
                                      : "text-[#1E192B]/65 hover:text-[#1E192B]"
                                  }`}
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  <span>{t("Video", "Video")}</span>
                                </button>
                              </div>
                            </div>
                          </div>
                          <BiTextField
                            label={t("Título de la tarjeta", "Card title")}
                            pair={cur.title}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateCard((c) => ({ ...c, title: next }))
                            }
                          />
                          <BiTextField
                            label={t(
                              "Subtítulo / duración",
                              "Subtitle / duration"
                            )}
                            pair={cur.meta}
                            editLang={editLang}
                            dualLang={dualLang}
                            onChange={(next) =>
                              updateCard((c) => ({ ...c, meta: next }))
                            }
                          />
                          <LinkDestinationField
                            isEs={isEs}
                            allowEmpty
                            label={t(
                              "Destino al hacer clic en la tarjeta",
                              "Destination when clicking card"
                            )}
                            value={cur.href || ""}
                            onChange={(v) =>
                              updateCard((c) => ({ ...c, href: v }))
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

                  
                </div>
              </div>
            );
          })()}

          {/* 6. BITÁCORA, MOCKUP Y TESTIMONIO */}
          {blockKey === "bitacora" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t("Bitácora médica compartida", "Shared medical log")}
                  icon={<FileText className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t(
                      "Mostrar sección en el sitio",
                      "Show section on site"
                    )}
                    checked={draftConfig.bitacora.visible}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <BiTextField
                    label={t("Etiqueta superior", "Top badge")}
                    pair={draftConfig.bitacora.badge}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({ ...p, badge: next }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <BiTextField
                      label={t("Título inicio", "Heading start")}
                      pair={draftConfig.bitacora.headingStart}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          headingStart: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t(
                        "Frase destacada en cursiva",
                        "Highlighted italic"
                      )}
                      pair={draftConfig.bitacora.headingAccent}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          headingAccent: next,
                        }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t("Descripción", "Description")}
                    multiline
                    rows={3}
                    pair={draftConfig.bitacora.description}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        description: next,
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
                    {([0, 1, 2] as const).map((cIdx) => (
                      <div
                        key={cIdx}
                        className="space-y-2 rounded-xl bg-[#FAF8F5] p-3 ring-1 ring-[#1E192B]/10"
                      >
                        <BiTextField
                          label={`${t("Mini tarjeta", "Mini card")} ${cIdx + 1}`}
                          pair={draftConfig.bitacora.cards[cIdx].title}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => {
                              const nextCards = [...p.cards] as typeof p.cards;
                              nextCards[cIdx] = {
                                ...nextCards[cIdx],
                                title: next,
                              };
                              return { ...p, cards: nextCards };
                            })
                          }
                        />
                        <BiTextField
                          label={t("Texto corto", "Short text")}
                          multiline
                          rows={2}
                          pair={draftConfig.bitacora.cards[cIdx].desc}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => {
                              const nextCards = [...p.cards] as typeof p.cards;
                              nextCards[cIdx] = {
                                ...nextCards[cIdx],
                                desc: next,
                              };
                              return { ...p, cards: nextCards };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </FieldCard>

                {/* TARJETA MOCKUP DERECHA (EDITABLE O IMAGEN PROPIA) */}
                <FieldCard
                  title={t(
                    "Tarjeta visual derecha (Mockup de Bitácora o Imagen propia)",
                    "Right visual card (Interactive Mockup or Custom Image)"
                  )}
                  icon={<Sparkles className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/10">
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          mockupCustomImage: "",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        !draftConfig.bitacora.mockupCustomImage?.trim()
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
                      }`}
                    >
                      {t("Tarjeta interactiva editable", "Editable interactive card")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          mockupCustomImage:
                            p.mockupCustomImage?.trim() || "/img/quienes-somos.jpg",
                        }))
                      }
                      className={`cursor-pointer rounded-lg py-2 text-xs font-bold transition ${
                        Boolean(draftConfig.bitacora.mockupCustomImage?.trim())
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
                      }`}
                    >
                      {t("Usar una imagen propia", "Use custom image")}
                    </button>
                  </div>

                  {draftConfig.bitacora.mockupCustomImage?.trim() ? (
                    <MediaField
                      isEs={isEs}
                      label={t(
                        "Subir captura o fotografía para el lado derecho",
                        "Upload screenshot or photo for right column"
                      )}
                      value={draftConfig.bitacora.mockupCustomImage}
                      onChange={(v) =>
                        updateBlock("bitacora", (p) => ({
                          ...p,
                          mockupCustomImage: v,
                        }))
                      }
                    />
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <BiTextField
                          label={t("Título de tarjeta", "Card title")}
                          pair={draftConfig.bitacora.mockupTitle}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupTitle: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Subtítulo", "Subtitle")}
                          pair={draftConfig.bitacora.mockupSubtitle}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupSubtitle: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Estado verde", "Green status")}
                          pair={draftConfig.bitacora.mockupStatus}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupStatus: next,
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#FAF8F5] p-3 ring-1 ring-[#1E192B]/10 sm:grid-cols-3">
                        <BiTextField
                          label={t("Fila 1 · Medicamento", "Row 1 · Medication")}
                          pair={draftConfig.bitacora.mockupMedTitle}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupMedTitle: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Fila 1 · Detalle", "Row 1 · Detail")}
                          pair={draftConfig.bitacora.mockupMedSub}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupMedSub: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Fila 1 · Hora / Check", "Row 1 · Badge")}
                          pair={draftConfig.bitacora.mockupMedBadge}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupMedBadge: next,
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#FAF8F5] p-3 ring-1 ring-[#1E192B]/10 sm:grid-cols-3">
                        <BiTextField
                          label={t("Fila 2 · Consulta", "Row 2 · Visit")}
                          pair={draftConfig.bitacora.mockupVisitTitle}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupVisitTitle: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Fila 2 · Fecha/Lugar", "Row 2 · Date/Place")}
                          pair={draftConfig.bitacora.mockupVisitSub}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupVisitSub: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Fila 2 · Etiqueta", "Row 2 · Badge")}
                          pair={draftConfig.bitacora.mockupVisitBadge}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupVisitBadge: next,
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <BiTextField
                          label={t("Recuadro punteado · Título", "Dashed box · Title")}
                          pair={draftConfig.bitacora.mockupNoteTitle}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupNoteTitle: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Recuadro punteado · Subtítulo", "Dashed box · Sub")}
                          pair={draftConfig.bitacora.mockupNoteSub}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("bitacora", (p) => ({
                              ...p,
                              mockupNoteSub: next,
                            }))
                          }
                        />
                      </div>

                      <BiTextField
                        label={t("Pie rosado de la tarjeta", "Card pink footer")}
                        pair={draftConfig.bitacora.mockupFooterText}
                        editLang={editLang}
                        dualLang={dualLang}
                        onChange={(next) =>
                          updateBlock("bitacora", (p) => ({
                            ...p,
                            mockupFooterText: next,
                          }))
                        }
                      />
                    </div>
                  )}
                </FieldCard>

                <FieldCard
                  title={t("Testimonio y llamado final", "Testimonial & final CTA")}
                  icon={<Heart className="h-4 w-4" />}
                >
                  <BiTextField
                    label={t("Etiqueta del testimonio", "Quote badge")}
                    pair={draftConfig.bitacora.quoteBadge}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteBadge: next,
                      }))
                    }
                  />
                  <BiTextField
                    label={t("Cita · primera parte", "Quote · first part")}
                    multiline
                    rows={2}
                    pair={draftConfig.bitacora.quoteStart}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteStart: next,
                      }))
                    }
                  />
                  <BiTextField
                    label={t(
                      "Cita · cierre en cursiva rosada",
                      "Quote · pink italic"
                    )}
                    pair={draftConfig.bitacora.quoteAccent}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteAccent: next,
                      }))
                    }
                  />
                  <BiTextField
                    label={t("Firma / autor", "Author / signature")}
                    pair={draftConfig.bitacora.quoteAuthor}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({
                        ...p,
                        quoteAuthor: next,
                      }))
                    }
                  />
                  <BiTextField
                    label={t("Texto del botón final", "Final button text")}
                    pair={draftConfig.bitacora.ctaText}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("bitacora", (p) => ({ ...p, ctaText: next }))
                    }
                  />
                  <LinkDestinationField
                    isEs={isEs}
                    label={t("Destino del botón final", "Final button destination")}
                    value={draftConfig.bitacora.ctaHref}
                    onChange={(v) =>
                      updateBlock("bitacora", (p) => ({ ...p, ctaHref: v }))
                    }
                  />
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 7. LOGIN */}
          {blockKey === "login" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t(
                    "Fondo multimedia (Login, Registro y Recuperar clave)",
                    "Background media (Login, Sign Up & Password Reset)"
                  )}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/10">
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
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
                      }`}
                    >
                      {t("Video en bucle (.mp4)", "Looping video (.mp4)")}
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
                          ? "bg-[#4c0eb3] text-white"
                          : "text-[#1E192B]/65"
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
                        ? t(
                            "Subir video de fondo (.mp4 directo a Cloudflare R2)",
                            "Upload background video (.mp4 direct to Cloudflare R2)"
                          )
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
                  <BiTextField
                    label={t("Etiqueta superior", "Top badge")}
                    pair={draftConfig.login.badge}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("login", (p) => ({ ...p, badge: next }))
                    }
                  />
                  <BiTextField
                    label={t("Título de bienvenida", "Welcome title")}
                    pair={draftConfig.login.title}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("login", (p) => ({ ...p, title: next }))
                    }
                  />
                  <BiTextField
                    label={t("Subtítulo", "Subtitle")}
                    multiline
                    rows={2}
                    pair={draftConfig.login.subtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("login", (p) => ({ ...p, subtitle: next }))
                    }
                  />
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <BiTextField
                      label={t("Botón rol Paciente", "Patient role tab")}
                      pair={draftConfig.login.patientTab}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          patientTab: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Botón rol Cuidador", "Caregiver role tab")}
                      pair={draftConfig.login.caregiverTab}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          caregiverTab: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Placeholder de correo", "Email placeholder")}
                      pair={draftConfig.login.emailPlaceholder}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          emailPlaceholder: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Botón Iniciar sesión", "Submit button")}
                      pair={draftConfig.login.submitBtn}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({ ...p, submitBtn: next }))
                      }
                    />
                    <BiTextField
                      label={t("Pregunta ¿Primera vez?", "First time prompt")}
                      pair={draftConfig.login.noAccountText}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          noAccountText: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Enlace a Registro", "Create account link")}
                      pair={draftConfig.login.createAccountText}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          createAccountText: next,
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
                    <BiTextField
                      label={t("Etiqueta Sanadores", "Healer badge")}
                      pair={draftConfig.login.healerBadge}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          healerBadge: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Título Sanadores", "Healer title")}
                      pair={draftConfig.login.healerTitle}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          healerTitle: next,
                        }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t("Subtítulo Sanadores", "Healer subtitle")}
                    multiline
                    rows={2}
                    pair={draftConfig.login.healerSubtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        healerSubtitle: next,
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3.5 border-t border-[#1E192B]/10 pt-3 sm:grid-cols-2">
                    <BiTextField
                      label={t("Etiqueta Admin", "Admin badge")}
                      pair={draftConfig.login.adminBadge}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          adminBadge: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Título Admin", "Admin title")}
                      pair={draftConfig.login.adminTitle}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("login", (p) => ({
                          ...p,
                          adminTitle: next,
                        }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t("Subtítulo Admin", "Admin subtitle")}
                    multiline
                    rows={2}
                    pair={draftConfig.login.adminSubtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("login", (p) => ({
                        ...p,
                        adminSubtitle: next,
                      }))
                    }
                  />
                </FieldCard>
              </div>

              {/* Vista previa en vivo del Login */}
              
            </div>
          )}

          {/* 8. REGISTER */}
          {blockKey === "register" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t("Encabezado de Registro", "Registration header")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <BiTextField
                    label={t("Etiqueta Paso 1", "Step 1 badge")}
                    pair={draftConfig.register.badge}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({ ...p, badge: next }))
                    }
                  />
                  <BiTextField
                    label={t("Título principal", "Main title")}
                    pair={draftConfig.register.title}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({ ...p, title: next }))
                    }
                  />
                  <BiTextField
                    label={t("Subtítulo", "Subtitle")}
                    multiline
                    rows={2}
                    pair={draftConfig.register.subtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({ ...p, subtitle: next }))
                    }
                  />
                  <BiTextField
                    label={t("Texto de acción en tarjetas", "Card CTA label")}
                    pair={draftConfig.register.chooseRoleTitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        chooseRoleTitle: next,
                      }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t("Tarjetas de elección de rol", "Role selection cards")}
                  icon={<Users className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <BiTextField
                      label={t("Opción 1 · Etiqueta Paciente", "Option 1 · Patient tag")}
                      pair={draftConfig.register.patientTag}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("register", (p) => ({
                          ...p,
                          patientTag: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Opción 1 · Título Paciente", "Option 1 · Patient title")}
                      pair={draftConfig.register.patientTitle}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("register", (p) => ({
                          ...p,
                          patientTitle: next,
                        }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t(
                      "Opción 1 · Descripción Paciente",
                      "Option 1 · Patient description"
                    )}
                    multiline
                    rows={2}
                    pair={draftConfig.register.patientDesc}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        patientDesc: next,
                      }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3.5 border-t border-[#1E192B]/10 pt-3 sm:grid-cols-2">
                    <BiTextField
                      label={t("Opción 2 · Etiqueta Cuidador", "Option 2 · Caregiver tag")}
                      pair={draftConfig.register.caregiverTag}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("register", (p) => ({
                          ...p,
                          caregiverTag: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t(
                        "Opción 2 · Título Cuidador",
                        "Option 2 · Caregiver title"
                      )}
                      pair={draftConfig.register.caregiverTitle}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("register", (p) => ({
                          ...p,
                          caregiverTitle: next,
                        }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t(
                      "Opción 2 · Descripción Cuidador",
                      "Option 2 · Caregiver description"
                    )}
                    multiline
                    rows={2}
                    pair={draftConfig.register.caregiverDesc}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("register", (p) => ({
                        ...p,
                        caregiverDesc: next,
                      }))
                    }
                  />
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 9. RECOVER PASSWORD */}
          {blockKey === "recover" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t(
                    "Pantalla Recuperar contraseña",
                    "Password Reset screen"
                  )}
                  icon={<KeyRound className="h-4 w-4" />}
                >
                  <BiTextField
                    label={t("Título", "Title")}
                    pair={draftConfig.recover.title}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("recover", (p) => ({ ...p, title: next }))
                    }
                  />
                  <BiTextField
                    label={t("Instrucciones", "Instructions")}
                    multiline
                    rows={3}
                    pair={draftConfig.recover.subtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("recover", (p) => ({ ...p, subtitle: next }))
                    }
                  />
                  <BiTextField
                    label={t("Texto del botón", "Submit button text")}
                    pair={draftConfig.recover.submitBtn}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("recover", (p) => ({ ...p, submitBtn: next }))
                    }
                  />
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 10. NAVBAR */}
          {blockKey === "navbar" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t("Marca, logo y botón derecho", "Brand, logo & CTA")}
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
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Nombre de marca", "Brand name")}
                      value={draftConfig.navbar.brandName}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({ ...p, brandName: v }))
                      }
                    />
                    <TextField
                      label={t("Acento de marca (azul)", "Brand accent (teal)")}
                      value={draftConfig.navbar.brandAccent}
                      onChange={(v) =>
                        updateBlock("navbar", (p) => ({ ...p, brandAccent: v }))
                      }
                    />
                  </div>
                  <BiTextField
                    label={t(
                      "Texto del botón derecho (vacío para ocultar)",
                      "Right button text (blank to hide)"
                    )}
                    pair={draftConfig.navbar.ctaText}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("navbar", (p) => ({ ...p, ctaText: next }))
                    }
                  />
                  <LinkDestinationField
                    isEs={isEs}
                    label={t("Destino del botón derecho", "Right button destination")}
                    value={draftConfig.navbar.ctaHref}
                    onChange={(v) =>
                      updateBlock("navbar", (p) => ({ ...p, ctaHref: v }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t(
                    "Enlaces del menú superior (deja el texto vacío para ocultar un enlace)",
                    "Top menu links (leave label blank to hide a link)"
                  )}
                  icon={<Type className="h-4 w-4" />}
                >
                  {(
                    [
                      {
                        labelKey: "link1",
                        hrefKey: "link1Href",
                        title: t("Enlace 1", "Link 1"),
                      },
                      {
                        labelKey: "link2",
                        hrefKey: "link2Href",
                        title: t("Enlace 2", "Link 2"),
                      },
                      {
                        labelKey: "link3",
                        hrefKey: "link3Href",
                        title: t("Enlace 3", "Link 3"),
                      },
                      {
                        labelKey: "link4",
                        hrefKey: "link4Href",
                        title: t("Enlace 4", "Link 4"),
                      },
                      {
                        labelKey: "link5",
                        hrefKey: "link5Href",
                        title: t("Enlace 5", "Link 5"),
                      },
                    ] as const
                  ).map((lnk) => (
                    <div
                      key={lnk.labelKey}
                      className="space-y-2.5 rounded-xl bg-[#FAF8F5] p-3.5 ring-1 ring-[#1E192B]/10"
                    >
                      <BiTextField
                        label={`${lnk.title} · ${t("Nombre visible", "Visible label")}`}
                        pair={draftConfig.navbar[lnk.labelKey]}
                        editLang={editLang}
                        dualLang={dualLang}
                        onChange={(next) =>
                          updateBlock("navbar", (p) => ({
                            ...p,
                            [lnk.labelKey]: next,
                          }))
                        }
                      />
                      <LinkDestinationField
                        isEs={isEs}
                        label={`${lnk.title} · ${t("Destino", "Destination")}`}
                        value={draftConfig.navbar[lnk.hrefKey]}
                        onChange={(v) =>
                          updateBlock("navbar", (p) => ({
                            ...p,
                            [lnk.hrefKey]: v,
                          }))
                        }
                      />
                    </div>
                  ))}
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 11. FOOTER */}
          {blockKey === "footer" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t("Textos y enlaces del pie de página", "Footer texts & links")}
                  icon={<Type className="h-4 w-4" />}
                >
                  <ToggleField
                    label={t("Mostrar pie de página", "Show footer")}
                    checked={draftConfig.footer.visible}
                    onChange={(v) =>
                      updateBlock("footer", (p) => ({ ...p, visible: v }))
                    }
                  />
                  <BiTextField
                    label={t("Subtítulo junto al logo", "Subtitle next to logo")}
                    pair={draftConfig.footer.subtitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("footer", (p) => ({ ...p, subtitle: next }))
                    }
                  />
                  <BiTextField
                    label={t("Texto de derechos reservados", "Copyright text")}
                    pair={draftConfig.footer.copyright}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("footer", (p) => ({ ...p, copyright: next }))
                    }
                  />

                  <div className="grid grid-cols-1 gap-3.5 border-t border-[#1E192B]/10 pt-3 sm:grid-cols-3">
                    <BiTextField
                      label={t("Enlace Inicio", "Home link")}
                      pair={draftConfig.footer.homeLabel}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          homeLabel: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Enlace Entrar", "Login link")}
                      pair={draftConfig.footer.loginLabel}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          loginLabel: next,
                        }))
                      }
                    />
                    <BiTextField
                      label={t("Enlace Registro", "Register link")}
                      pair={draftConfig.footer.registerLabel}
                      editLang={editLang}
                      dualLang={dualLang}
                      onChange={(next) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          registerLabel: next,
                        }))
                      }
                    />
                  </div>

                  <div className="border-t border-[#1E192B]/10 pt-3 space-y-3">
                    <ToggleField
                      label={t(
                        "Mostrar accesos rápidos de Sanadores y Admin en el pie",
                        "Show Healers & Admin quick links in footer"
                      )}
                      checked={draftConfig.footer.showStaffLinks !== false}
                      onChange={(v) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          showStaffLinks: v,
                        }))
                      }
                    />
                    {draftConfig.footer.showStaffLinks !== false && (
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <BiTextField
                          label={t("Texto enlace Sanadores", "Healers link label")}
                          pair={draftConfig.footer.healersLabel}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("footer", (p) => ({
                              ...p,
                              healersLabel: next,
                            }))
                          }
                        />
                        <BiTextField
                          label={t("Texto enlace Admin", "Admin link label")}
                          pair={draftConfig.footer.adminLabel}
                          editLang={editLang}
                          dualLang={dualLang}
                          onChange={(next) =>
                            updateBlock("footer", (p) => ({
                              ...p,
                              adminLabel: next,
                            }))
                          }
                        />
                      </div>
                    )}
                  </div>
                </FieldCard>

                <FieldCard
                  title={t(
                    "Contacto directo y Redes Sociales (opcionales)",
                    "Direct contact & Social Media (optional)"
                  )}
                  icon={<MessageCircle className="h-4 w-4" />}
                >
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <TextField
                      label={t("Correo de contacto", "Contact email")}
                      placeholder="hola@lovehealseffect.org"
                      value={draftConfig.footer.contactEmail}
                      onChange={(v) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          contactEmail: v,
                        }))
                      }
                    />
                    <TextField
                      label={t("Teléfono", "Phone")}
                      placeholder="+1 (808) ..."
                      value={draftConfig.footer.contactPhone}
                      onChange={(v) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          contactPhone: v,
                        }))
                      }
                    />
                    <TextField
                      label={t("Enlace de WhatsApp", "WhatsApp URL")}
                      placeholder="https://wa.me/1808..."
                      value={draftConfig.footer.whatsappUrl}
                      onChange={(v) =>
                        updateBlock("footer", (p) => ({ ...p, whatsappUrl: v }))
                      }
                    />
                    <TextField
                      label={t("Enlace de Instagram", "Instagram URL")}
                      placeholder="https://instagram.com/..."
                      value={draftConfig.footer.instagramUrl}
                      onChange={(v) =>
                        updateBlock("footer", (p) => ({
                          ...p,
                          instagramUrl: v,
                        }))
                      }
                    />
                  </div>
                </FieldCard>
              </div>

              
            </div>
          )}

          {/* 12. SEO (GOOGLE Y REDES SOCIALES) */}
          {blockKey === "seo" && (
            <div className="space-y-5">
              <div className="space-y-5">
                <FieldCard
                  title={t(
                    "Título y descripción en Google y pestaña del navegador",
                    "Browser tab & Google search metadata"
                  )}
                  icon={<Search className="h-4 w-4" />}
                >
                  <BiTextField
                    label={t("Título del sitio web", "Website title")}
                    maxLength={75}
                    pair={draftConfig.seo.siteTitle}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("seo", (p) => ({ ...p, siteTitle: next }))
                    }
                  />
                  <BiTextField
                    label={t(
                      "Descripción para buscadores y WhatsApp",
                      "Search & WhatsApp share description"
                    )}
                    multiline
                    rows={3}
                    maxLength={200}
                    pair={draftConfig.seo.siteDescription}
                    editLang={editLang}
                    dualLang={dualLang}
                    onChange={(next) =>
                      updateBlock("seo", (p) => ({
                        ...p,
                        siteDescription: next,
                      }))
                    }
                  />
                </FieldCard>

                <FieldCard
                  title={t(
                    "Imagen al compartir el enlace (WhatsApp, Facebook, X)",
                    "Social share preview image (Open Graph)"
                  )}
                  icon={<ImageIcon className="h-4 w-4" />}
                >
                  <MediaField
                    isEs={isEs}
                    label={t(
                      "Subir imagen de vista previa social",
                      "Upload social preview image"
                    )}
                    hint={t(
                      "Recomendado: imagen horizontal de 1200 x 630 px.",
                      "Recommended: 1200 x 630 px landscape image."
                    )}
                    value={draftConfig.seo.ogImageUrl}
                    onChange={(v) =>
                      updateBlock("seo", (p) => ({ ...p, ogImageUrl: v }))
                    }
                  />
                </FieldCard>
              </div>

              
            </div>
          )}
            </div>

            {/* ============================================================= */}
            {/* VISTA PREVIA REAL EN VIVO A GRAN TAMAÑO (7 COLUMNAS)          */}
            {/* ============================================================= */}
            <div className="xl:sticky xl:top-6 xl:col-span-7">
              <div className="overflow-hidden rounded-[26px] border border-[#1E192B]/15 bg-white shadow-[0_14px_40px_rgba(38,35,34,0.1)]">
                {/* Barra superior tipo navegador */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E192B]/10 bg-[#FAF8F5] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#0e32f0]" />
                    <span className="text-xs font-extrabold text-[#1E192B]">
                      {t("Vista previa en vivo", "Live preview")}
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#1E192B]/60 ring-1 ring-[#1E192B]/10">
                      {effectivePreviewHref}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {blockKey === "login" && (
                      <div className="mr-1 flex gap-0.5 rounded-full bg-white p-0.5 text-[10px] font-bold ring-1 ring-[#1E192B]/10">
                        {(
                          [
                            { id: "familia", label: t("Familias", "Families") },
                            { id: "sanador", label: t("Sanadores", "Healers") },
                            { id: "admin", label: "Admin" },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setLoginPreviewMode(m.id)}
                            className={`cursor-pointer rounded-full px-2 py-0.5 transition ${
                              loginPreviewMode === m.id
                                ? "bg-[#0e32f0] text-white"
                                : "text-[#1E192B]/65 hover:text-[#1E192B]"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setPreviewDevice("desktop")}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        previewDevice === "desktop"
                          ? "bg-[#4c0eb3] text-white"
                          : "bg-white text-[#1E192B]/70 ring-1 ring-[#1E192B]/10"
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        {t("Escritorio", "Desktop")}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewDevice("mobile")}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        previewDevice === "mobile"
                          ? "bg-[#4c0eb3] text-white"
                          : "bg-white text-[#1E192B]/70 ring-1 ring-[#1E192B]/10"
                      }`}
                    >
                      <Smartphone className="h-3 w-3" />
                      <span className="hidden sm:inline">
                        {t("Celular", "Mobile")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSiteModalNonce((n) => n + 1)}
                      title={t("Recargar vista previa", "Reload preview")}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white text-[#1E192B]/70 ring-1 ring-[#1E192B]/10 transition hover:text-[#0e32f0]"
                    >
                      <RefreshCw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSiteModalOpen(true)}
                      title={t("Ampliar a pantalla completa", "Expand fullscreen")}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#EEF2FF] text-[#4c0eb3] transition hover:bg-[#0e32f0] hover:text-white"
                    >
                      <Maximize2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Lienzo real de la página escalado */}
                <div className="h-[620px] w-full bg-[#ECE8E0] xl:h-[720px]">
                  <VistaPreviaEnVivo
                    src={effectivePreviewHref}
                    config={draftConfig}
                    locale={editLang}
                    device={previewDevice}
                    reloadKey={siteModalNonce}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* BARRA INFERIOR DE GUARDADO (EN FLUJO NORMAL, SIN TAPAR NADA)    */}
          {/* =============================================================== */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#1E192B]/15 bg-white px-5 py-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              {message ? (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold ${
                    message.type === "success"
                      ? "bg-[#EEF6F0] text-[#2F5E39]"
                      : "bg-[#FDECEF] text-[#c42342]"
                  }`}
                >
                  {message.text}
                </span>
              ) : dirty ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1 font-bold text-[#c42342]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#c42342]" />
                  {t("Cambios sin guardar", "Unsaved changes")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF6F0] px-3 py-1 font-bold text-[#2F5E39]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t("Todos los cambios guardados", "All changes saved")}
                </span>
              )}

              {dualLang ? (
                <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-bold text-[#4c0eb3]">
                  {t(
                    "Modo manual ES + EN activo (se guardan ambos idiomas tal cual)",
                    "Manual ES + EN mode active (both languages saved verbatim)"
                  )}
                </span>
              ) : (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#1E192B]/12 bg-[#FAF8F5] px-3 py-1.5 text-xs font-bold text-[#1E192B]/80 transition hover:border-[#0e32f0]/40">
                  <input
                    type="checkbox"
                    checked={autoTranslate}
                    onChange={(e) => setAutoTranslate(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#0e32f0]"
                  />
                  <span>
                    {t(
                      "Detectar idioma (EN/ES), ubicar y auto-traducir el otro idioma",
                      "Auto-detect language (EN/ES), route & translate counterpart"
                    )}
                  </span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleDiscard}
                disabled={!dirty || saving}
                className={`cursor-pointer rounded-full border px-4 py-2.5 text-xs font-extrabold transition ${
                  dirty && !saving
                    ? "border-[#1E192B]/25 bg-[#FAF8F5] text-[#1E192B] hover:border-[#c42342]/40 hover:bg-[#FDECEF] hover:text-[#c42342]"
                    : "cursor-not-allowed border-[#1E192B]/15 bg-[#F4F1EC] text-[#1E192B]/55"
                }`}
              >
                {t("Descartar", "Discard")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#c42342] px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_4px_12px_rgba(201,74,106,0.28)] transition hover:bg-[#b23d5b] disabled:cursor-not-allowed"
              >
                <Check className="h-3.5 w-3.5" />
                {saving
                  ? t("Publicando…", "Publishing…")
                  : t("Guardar y publicar", "Save & publish")}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL DE VISTA COMPLETA DEL SITIO EN VIVO (ESCRITORIO / CELULAR)    */}
      {/* =================================================================== */}
      {siteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-6">
          <div className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-[28px] bg-[#FAF8F5] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E192B]/10 bg-white px-5 py-3">
              <div className="flex items-center gap-2.5">
                <Globe className="h-4 w-4 text-[#0e32f0]" />
                <span className="text-xs font-extrabold text-[#1E192B]">
                  {t("Vista en vivo del sitio publicado", "Live published site view")}
                </span>
                <span className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#1E192B]/60">
                  {blockMeta.viewHref}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSiteModalDevice("desktop")}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    siteModalDevice === "desktop"
                      ? "bg-[#4c0eb3] text-white"
                      : "bg-[#FAF8F5] text-[#1E192B]/70"
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>{t("Escritorio", "Desktop")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSiteModalDevice("mobile")}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    siteModalDevice === "mobile"
                      ? "bg-[#4c0eb3] text-white"
                      : "bg-[#FAF8F5] text-[#1E192B]/70"
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  <span>{t("Celular", "Mobile")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSiteModalNonce((n) => n + 1)}
                  title={t("Recargar vista", "Reload view")}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/75 transition hover:bg-[#EEF2FF] hover:text-[#0e32f0]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSiteModalOpen(false)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FDECEF] text-[#c42342] transition hover:bg-[#c42342] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden bg-[#ECE8E0]">
              <VistaPreviaEnVivo
                src={effectivePreviewHref}
                config={draftConfig}
                locale={editLang}
                device={siteModalDevice}
                reloadKey={siteModalNonce}
              />
            </div>
          </div>
        </div>
      )}

      <ModalConfirmacion {...modalProps} />
    </main>
  );
}
