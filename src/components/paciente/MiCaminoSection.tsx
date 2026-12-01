"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronRight,
  ClipboardList,
  Droplets,
  FileText,
  HeartPulse,
  Leaf,
  Pencil,
  Pill,
  Plus,
  Stethoscope,
  Syringe,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DocumentCardsList } from "@/components/panel/DocumentCardsList";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import { STAGES, todayKey } from "./types";

const ENTRY_STYLE: Record<
  string,
  {
    es: string;
    en: string;
    icon: React.ComponentType<{ className?: string }>;
    dot: string;
    chip: string;
  }
> = {
  etapa: { es: "Etapa clínica", en: "Clinical stage", icon: Leaf, dot: "bg-[#239BA2]", chip: "bg-[#EAF6F4] text-[#166064]" },
  medicamento: { es: "Medicación", en: "Medication", icon: Pill, dot: "bg-[#E8809A]", chip: "bg-[#FCECEE] text-[#9E2A47]" },
  cita: { es: "Consulta médica", en: "Medical visit", icon: Stethoscope, dot: "bg-[#3B8FC4]", chip: "bg-[#EAF3FA] text-[#1F5F8B]" },
  consulta: { es: "Consulta médica", en: "Medical visit", icon: Stethoscope, dot: "bg-[#3B8FC4]", chip: "bg-[#EAF3FA] text-[#1F5F8B]" },
  procedimiento: { es: "Procedimiento", en: "Procedure", icon: Syringe, dot: "bg-[#7A6AD8]", chip: "bg-[#F0EEFC] text-[#4C3FA8]" },
  sintoma: { es: "Cómo me sentí", en: "How I felt", icon: Activity, dot: "bg-[#D9A23A]", chip: "bg-[#FDF5E4] text-[#8A6100]" },
  sanador: { es: "Evolución sanador", en: "Healer progress", icon: HeartPulse, dot: "bg-[#C94A6A]", chip: "bg-[#FCECEE] text-[#9E2A47]" },
  nota: { es: "Nota", en: "Note", icon: FileText, dot: "bg-[#261C14]/40", chip: "bg-[#FAF7F2] text-[#261C14]/75" },
};

export interface MiCaminoSectionProps {
  ficha: any;
  saludView: "linea" | "medicinas" | "medicos" | "ficha" | "documentos";
  setSaludView: (view: "linea" | "medicinas" | "medicos" | "ficha" | "documentos") => void;
  timelineFilter: string;
  setTimelineFilter: (filter: string) => void;
  doctorFilter: string;
  setDoctorFilter: (doctor: string) => void;
  visibleTimeline: any[];
  doctors: any[];
  healerSessions?: any[];
  resources?: any[];
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: Record<string, any>) => void;
  openSheet: (name: string, initial?: Record<string, string>) => void;
  openConsult: (audience: "medico" | "sanador") => void;
  runAction: (action: string, payload?: any, successToast?: string, options?: any) => Promise<any>;
  fmtDate: (d: string) => string;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

function ProgressBar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#261C14]/6">
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
      />
    </div>
  );
}

export function MiCaminoSection({
  ficha,
  visibleTimeline,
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
}: MiCaminoSectionProps) {
  const [showFullHistory, setShowFullHistory] = useState(false);

  const meds: any[] = Array.isArray(ficha.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const docs: any[] = Array.isArray(ficha.documentos_oncologo)
    ? ficha.documentos_oncologo
    : [];
  const takenToday = meds.filter((m, idx) => todayHabits[`med-${m.id ?? idx}`]).length;

  const stageObj = STAGES.find((s) => s.id === ficha.etapa_actual) || STAGES[0];
  const stageLabel = isEs ? stageObj.es : stageObj.en;

  const report = buildPono15DayReport({
    ficha,
    timeline: visibleTimeline,
    healerSessions,
    resources,
    isEs,
  });

  const totalPracticed = report.resourcesUsed.length + report.circlesJoined.length;
  const latestHealer = report.healerNotes[0];

  const openEditFicha = () =>
    openSheet("edit-ficha", {
      historia: ficha.historia_medica || "",
      alergias: ficha.alergias || "",
      nutricion: ficha.datos_nutricionales || "",
    });

  const kpis = [
    {
      label: t("Cómo me he sentido", "How I've felt"),
      value: report.topMoods[0]?.label || t("Sin registros", "No logs"),
      sub: t(`${report.daysLogged} de 15 días registrados`, `${report.daysLogged} of 15 days logged`),
      pct: (report.daysLogged / 15) * 100,
      icon: Activity,
      chip: "bg-[#FDF5E4] text-[#B07A12]",
      bar: "bg-[#E2B04A]",
    },
    {
      label: t("Agua al día", "Water per day"),
      value:
        report.avgWater !== null
          ? `${report.avgWater} ${t("vasos", "glasses")}`
          : t("Sin registro", "Not logged"),
      sub: t(`${report.waterGoalDays} días en meta (≥6)`, `${report.waterGoalDays} days at goal (≥6)`),
      pct: ((report.avgWater || 0) / 8) * 100,
      icon: Droplets,
      chip: "bg-[#EAF3FA] text-[#2B7AB0]",
      bar: "bg-[#5AA6D6]",
    },
    {
      label: t("Medicación tomada", "Medication taken"),
      value:
        report.medAdherencePct !== null
          ? `${report.medAdherencePct}%`
          : t(`${meds.length} activas`, `${meds.length} active`),
      sub: t(`${takenToday}/${meds.length} marcadas hoy`, `${takenToday}/${meds.length} checked today`),
      pct: report.medAdherencePct ?? (meds.length ? (takenToday / meds.length) * 100 : 0),
      icon: Pill,
      chip: "bg-[#FCECEE] text-[#C94A6A]",
      bar: "bg-[#E8809A]",
    },
    {
      label: t("Recursos y citas", "Resources & visits"),
      value: t(`${totalPracticed} prácticas`, `${totalPracticed} practices`),
      sub: t(
        `${report.recentVisits.length} citas médicas realizadas`,
        `${report.recentVisits.length} medical visits completed`
      ),
      pct: Math.min(100, totalPracticed * 12.5),
      icon: BookOpen,
      chip: "bg-[#EAF6F4] text-[#1E8A90]",
      bar: "bg-[#239BA2]",
    },
  ];

  return (
    <main className="mt-6 space-y-6 pb-24 font-sans text-[#261C14]">
      {/* ===================================================================== */}
      {/* 1. HERO: TÍTULO + INFORMES + RESUMEN DE 15 DÍAS                        */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#FFF4EC] via-[#FFF9FA] to-[#EEF8F6] p-6 shadow-xs ring-1 ring-[#261C14]/5 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#C94A6A] shadow-2xs">
                <ClipboardList className="h-3.5 w-3.5" />
                {t("Mi expediente", "My record")}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold text-[#166064] shadow-2xs">
                <Leaf className="h-3.5 w-3.5" />
                {stageLabel}
              </span>
            </div>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] text-[#261C14] sm:text-4xl">
              {isEs ? "Mi " : "My "}
              <span className="font-serif font-normal italic text-[#E8809A]">
                {isEs ? "camino" : "journey"}
              </span>
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#261C14]/65">
              {t(
                "Todo tu proceso en un solo lugar: cómo te has sentido, tus estudios, medicinas y lo que observan tus sanadores. Listo para compartir con certeza.",
                "Your whole journey in one place: how you've felt, your studies, medications and what your healers observe. Ready to share with confidence."
              )}
            </p>
          </div>

          {/* Tarjetas de informes */}
          <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:w-auto lg:min-w-[440px]">
            <button
              type="button"
              onClick={() => openConsult("medico")}
              className="group flex items-start gap-3 rounded-[22px] bg-white p-4 text-left shadow-2xs ring-1 ring-[#239BA2]/15 transition hover:shadow-sm hover:ring-[#239BA2]/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4DB6B0] to-[#1E8A90] text-white shadow-[0_6px_14px_rgba(35,155,162,0.25)]">
                <Stethoscope className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1 text-sm font-bold text-[#261C14]">
                  {t("Informe médico", "Medical report")}
                  <ArrowUpRight className="h-4 w-4 text-[#239BA2] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-[#261C14]/55">
                  {t("Síntomas, medicación y estudios · 15 días", "Symptoms, meds & studies · 15 days")}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => openConsult("sanador")}
              className="group flex items-start gap-3 rounded-[22px] bg-white p-4 text-left shadow-2xs ring-1 ring-[#E8809A]/20 transition hover:shadow-sm hover:ring-[#E8809A]/45"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F09AB0] to-[#D85678] text-white shadow-[0_6px_14px_rgba(216,86,120,0.25)]">
                <HeartPulse className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-1 text-sm font-bold text-[#261C14]">
                  {t("Informe sanador", "Healer report")}
                  <ArrowUpRight className="h-4 w-4 text-[#D85678] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-[#261C14]/55">
                  {t("Ánimo, agua y prácticas · 15 días", "Mood, water & practices · 15 days")}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* KPIs de los últimos 15 días */}
        <div className="mt-6 flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/50">
            {t("Tus últimos 15 días", "Your last 15 days")}
          </p>
          <p className="text-[11px] font-semibold text-[#261C14]/45">
            {fmtDate(report.windowStart)} – {fmtDate(report.windowEnd)}
          </p>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map((k) => {
            const Icon = k.icon;
            return (
              <div key={k.label} className="rounded-[22px] bg-white/95 p-4 shadow-2xs ring-1 ring-[#261C14]/5">
                <div className="flex items-center gap-2">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${k.chip}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-semibold leading-tight text-[#261C14]/55">{k.label}</span>
                </div>
                <p className="mt-3 truncate text-lg font-bold tracking-[-0.02em] text-[#261C14]">{k.value}</p>
                <p className="truncate text-[11px] text-[#261C14]/50">{k.sub}</p>
                <ProgressBar pct={k.pct} color={k.bar} />
              </div>
            );
          })}
        </div>

        {/* Último aporte del sanador */}
        {latestHealer && (
          <div className="mt-4 flex items-start gap-3 rounded-[22px] bg-white/95 p-4 shadow-2xs ring-1 ring-[#E8809A]/15">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F09AB0] to-[#C94A6A] text-sm font-bold text-white">
              {(latestHealer.healer || "S").replace(/^.*·\s*/, "").charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#261C14]">
                  {t("Lo que observa tu sanador", "What your healer observes")}
                </p>
                <span className="text-[11px] font-semibold text-[#261C14]/45">{fmtDate(latestHealer.date)}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#261C14]/75">
                {latestHealer.observed || latestHealer.notes}
              </p>
              {latestHealer.advised && (
                <p className="mt-1.5 inline-flex rounded-full bg-[#FCECEE] px-2.5 py-1 text-[11px] font-semibold text-[#9E2A47]">
                  {t("Plan:", "Plan:")} {latestHealer.advised}
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 2. MI FICHA DE SALUD                                                   */}
      {/* ===================================================================== */}
      <section
        id="ficha-section"
        className="scroll-mt-6 rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FCECEE] text-[#C94A6A]">
              <FileText className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-[#261C14]">{t("Mi ficha de salud", "My health chart")}</h3>
              <p className="text-xs text-[#261C14]/55">
                {t("Quién soy, mi diagnóstico, alergias y alimentación", "Who I am, diagnosis, allergies & nutrition")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openEditFicha}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/8 transition hover:bg-[#EAF6F4] hover:text-[#166064]"
          >
            <Pencil className="h-3.5 w-3.5" />
            {t("Editar ficha", "Edit chart")}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <button
            type="button"
            onClick={openEditFicha}
            className="rounded-[24px] bg-[#FAF7F2] p-5 text-left ring-1 ring-[#261C14]/6 transition hover:ring-[#239BA2]/35 lg:col-span-7"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
              {t("Mi diagnóstico e historia del caso", "My diagnosis & case story")}
            </p>
            {ficha.historia_medica ? (
              <p className="mt-2 text-sm leading-relaxed text-[#261C14]/85">
                {ficha.historia_medica}
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                <p className="text-xs font-semibold text-[#261C14]/45">
                  {t("Vacío · Toca para escribir tu diagnóstico y proceso", "Empty · Tap to enter your diagnosis and journey")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: Diagnosticada en septiembre de 2025 con carcinoma ductal infiltrante en mama izquierda, Estadio IIA (ER+, PR+, HER2-). Actualmente en tratamiento con hormonoterapia y acompañamiento integrativo.",
                    "E.g. Diagnosed in September 2025 with invasive ductal carcinoma in left breast, Stage IIA (ER+, PR+, HER2-). Currently in active treatment with hormone therapy and integrative support."
                  )}
                </p>
              </div>
            )}
          </button>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <button
              type="button"
              onClick={openEditFicha}
              className="rounded-[24px] bg-[#FFF6F7] p-5 text-left ring-1 ring-[#E8809A]/15 transition hover:ring-[#E8809A]/35"
            >
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C94A6A]">
                <AlertCircle className="h-3.5 w-3.5" />
                {t("Alergias y cuidados", "Allergies & cautions")}
              </p>
              {ficha.alergias ? (
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#261C14]">
                  {ficha.alergias}
                </p>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <p className="text-xs font-semibold text-[#261C14]/45">
                    {t("Vacío · Toca para agregar", "Empty · Tap to add")}
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                    {t(
                      "Ej: Alergia a penicilina y sensibilidad leve al contraste yodado. Sin alergias alimentarias.",
                      "E.g. Penicillin allergy and mild sensitivity to iodinated contrast. No food allergies."
                    )}
                  </p>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={openEditFicha}
              className="rounded-[24px] bg-[#F1FAF8] p-5 text-left ring-1 ring-[#239BA2]/15 transition hover:ring-[#239BA2]/35"
            >
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1E8A90]">
                <Leaf className="h-3.5 w-3.5" />
                {t("Alimentación e hidratación", "Nutrition & hydration")}
              </p>
              {ficha.datos_nutricionales ? (
                <p className="mt-1.5 text-sm font-semibold leading-relaxed text-[#261C14]">
                  {ficha.datos_nutricionales}
                </p>
              ) : (
                <div className="mt-1.5 space-y-1">
                  <p className="text-xs font-semibold text-[#261C14]/45">
                    {t("Vacío · Toca para agregar", "Empty · Tap to add")}
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                    {t(
                      "Ej: Dieta antiinflamatoria con verduras, caldos e infusión de jengibre. Meta: 8 vasos de agua al día.",
                      "E.g. Anti-inflammatory diet with greens, broths and ginger tea. Goal: 8 glasses of water/day."
                    )}
                  </p>
                </div>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. RESUMEN DE SANADORES Y ARCHIVOS MÉDICOS (7) + MÉDICOS/MEDICINAS (5) */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div
            id="sentimientos-section"
            className="scroll-mt-6 h-full rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FDF5E4] text-[#B07A12]">
                  <ClipboardList className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-[#261C14]">
                    {t("Bitácora: Sanadores y Estudios", "Journal: Healers & Lab Summaries")}
                  </h3>
                  <p className="text-xs text-[#261C14]/55">
                    {t(
                      "Se alimenta automáticamente con el avance de tus sanadores y la lectura de tus archivos médicos.",
                      "Automatically fed by your healers' progress notes and the summary of your medical files."
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openSheet("bitacora", { tipo: "sintoma", fecha: todayKey() })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/10 transition hover:bg-[#FCECEE] hover:text-[#C94A6A]"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("Anotar nota", "Add note")}
              </button>
            </div>

            {/* Bloque A: Avances de los sanadores */}
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C94A6A]">
                <HeartPulse className="h-3.5 w-3.5" />
                {t("Resumen y avance de tus sanadores", "Healers' progress & summary")}
              </p>
              {report.healerNotes.length === 0 ? (
                <div className="rounded-[18px] bg-[#FAF7F2] p-3.5 space-y-1">
                  <p className="text-xs font-medium text-[#261C14]/50">
                    {t(
                      "Sin reportes de sanadores aún.",
                      "No healer progress notes yet."
                    )}
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                    {t(
                      "Ej: «Llegó más tranquila a la sesión; recomendamos continuar con meditación nocturna de 10 min.»",
                      "E.g. «Arrived calmer today; recommended continuing 10-min evening meditation.»"
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {report.healerNotes.slice(0, 2).map((h, i) => (
                    <div key={`hn-${i}`} className="rounded-[20px] bg-[#FFF6F7] p-3.5 ring-1 ring-[#E8809A]/15">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#261C14]">{h.healer}</span>
                        <span className="text-[11px] font-semibold text-[#261C14]/50">{fmtDate(h.date)}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#261C14]/80">
                        {h.observed || h.notes}
                      </p>
                      {h.advised && (
                        <p className="mt-1.5 text-[11px] font-semibold text-[#9E2A47]">
                          {t("Recomendación:", "Plan:")} {h.advised}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Bloque B: Resumen automático de archivos médicos subidos */}
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5648B8]">
                <FileText className="h-3.5 w-3.5" />
                {t("Resumen leído de tus archivos médicos", "Auto-summary of your medical files")}
              </p>
              {report.documentInsights.filter((d) => d.resumen || d.keywords.length > 0).length === 0 ? (
                <div className="rounded-[18px] bg-[#FAF7F2] p-3.5 space-y-1">
                  <p className="text-xs font-medium text-[#261C14]/50">
                    {t(
                      "Sin archivos leídos aún.",
                      "No analyzed files yet."
                    )}
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                    {t(
                      "Ej: Al subir tu estudio en PDF o Word abajo, verás aquí su síntesis («Hemoglobina 12.8 g/dL, neutrófilos estables»).",
                      "E.g. Upload a PDF or Word study below to see its extracted summary here («Hemoglobin 12.8 g/dL, neutrophils stable»)."
                    )}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {report.documentInsights
                    .filter((d) => d.resumen || d.keywords.length > 0)
                    .slice(0, 3)
                    .map((d, idx) => (
                      <div key={`di-${idx}`} className="rounded-[20px] bg-[#F7F6FE] p-3.5 ring-1 ring-[#5648B8]/15">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-[#261C14]">{d.titulo}</span>
                          <span className="shrink-0 text-[11px] font-semibold text-[#261C14]/50">{d.fecha}</span>
                        </div>
                        {d.resumen && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#261C14]/75">
                            {d.resumen}
                          </p>
                        )}
                        {d.keywords.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {d.keywords.slice(0, 4).map((kw, ki) => (
                              <span
                                key={ki}
                                className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5648B8] ring-1 ring-[#5648B8]/15"
                              >
                                {kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Bloque C: Últimas notas o síntomas registrados */}
            <div className="space-y-2 border-t border-[#261C14]/6 pt-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                  {t("Historial cronológico reciente", "Recent chronological log")}
                </p>
                {visibleTimeline.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowFullHistory(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#239BA2] hover:underline"
                  >
                    {t(`Ver todos (${visibleTimeline.length})`, `See all (${visibleTimeline.length})`)}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {visibleTimeline.length === 0 ? (
                <div className="rounded-[18px] bg-[#FAF7F2] p-3.5 space-y-1">
                  <p className="text-xs font-medium text-[#261C14]/50">
                    {t("Sin notas personales registradas.", "No personal notes recorded yet.")}
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                    {t(
                      "Ej: «Control con oncología el martes; por la tarde sentí cansancio leve que mejoró tras descansar.»",
                      "E.g. «Oncology visit on Tuesday; mild afternoon fatigue improved after resting.»"
                    )}
                  </p>
                </div>
              ) : (
                <div className="relative space-y-1">
                  {visibleTimeline.slice(0, 3).map((e: any) => {
                    const st = ENTRY_STYLE[e.tipo] || ENTRY_STYLE.nota;
                    const Icon = st.icon;
                    return (
                      <div key={e.id} className="flex items-start gap-3 rounded-[16px] p-2 transition hover:bg-[#FAF7F2]">
                        <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${st.chip}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold text-[#261C14]/50">{fmtDate(e.fecha)}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.chip}`}>
                              {isEs ? st.es : st.en}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-bold text-[#261C14]">{e.titulo}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div id="medicos-section" className="scroll-mt-6 space-y-6 lg:col-span-5">
          {/* Médicos */}
          <div className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#EAF6F4] text-[#1E8A90]">
                  <Stethoscope className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#261C14]">{t("Mis médicos", "My doctors")}</h3>
                  <p className="text-xs text-[#261C14]/55">{t("Equipo que sigue tu caso", "Team following your case")}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openSheet("contacts", { rol: "Oncólogo" })}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70 ring-1 ring-[#261C14]/8 transition hover:bg-[#EAF6F4] hover:text-[#166064]"
                aria-label={t("Agregar", "Add")}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {doctors.length === 0 ? (
              <div className="mt-4 rounded-[20px] bg-[#FAF7F2] p-4 space-y-1">
                <p className="text-xs font-medium text-[#261C14]/50">
                  {t("Sin médicos registrados.", "No doctors recorded yet.")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: Dra. Laura Gómez · Oncóloga clínica · Tel. 310 555 0192",
                    "E.g. Dr. Laura Gómez · Clinical Oncologist · Tel. (555) 234-5678"
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {doctors.map((d) => (
                  <div key={d.name} className="flex items-center gap-3 rounded-[18px] bg-[#FAF7F2] p-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#166064] ring-1 ring-[#239BA2]/20">
                      {d.name.replace(/^(dr\.?|dra\.?)\s*/i, "").charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#261C14]">{d.name}</p>
                      <p className="truncate text-[11px] text-[#261C14]/55">
                        {d.rol || t("Médico", "Doctor")} {d.telefono ? `· ${d.telefono}` : ""}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Medicinas */}
          <div className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCECEE] text-[#C94A6A]">
                  <Pill className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-[#261C14]">{t("Mis medicinas", "My medications")}</h3>
                  <p className="text-xs text-[#261C14]/55">
                    {takenToday}/{meds.length} {t("tomadas hoy", "taken today")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openSheet("add-med", { kind: "med" })}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70 ring-1 ring-[#261C14]/8 transition hover:bg-[#FCECEE] hover:text-[#C94A6A]"
                aria-label={t("Agregar", "Add")}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            {meds.length === 0 ? (
              <div className="mt-4 rounded-[20px] bg-[#FAF7F2] p-4 space-y-1">
                <p className="text-xs font-medium text-[#261C14]/50">
                  {t("Sin medicinas registradas.", "No medications recorded yet.")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: Tamoxifeno · 20 mg · 08:00 AM (Tomar con el desayuno)",
                    "E.g. Tamoxifen · 20 mg · 08:00 AM (Take with breakfast)"
                  )}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                {meds.map((m: any, idx: number) => {
                  const key = `med-${m.id ?? idx}`;
                  const taken = Boolean(todayHabits[key]);
                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-2 rounded-[18px] p-3 transition ${
                        taken ? "bg-[#EAF6F4]" : "bg-[#FAF7F2]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => updateDaily({ habits: { [key]: !taken } })}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                            taken ? "border-[#239BA2] bg-[#239BA2] text-white" : "border-[#261C14]/20 bg-white"
                          }`}
                        >
                          {taken && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className={`truncate text-xs font-bold text-[#261C14] ${taken ? "opacity-60" : ""}`}>
                            {m.nombre}
                          </p>
                          <p className="truncate text-[11px] text-[#261C14]/55">
                            {[m.dosis, m.horario].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => runAction("delete_medication", { index: idx }, t("Eliminado", "Removed"))}
                        className="rounded-full p-1.5 text-[#261C14]/30 transition hover:bg-white hover:text-[#C94A6A]"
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
      </div>

      {/* ===================================================================== */}
      {/* 4. DOCUMENTOS Y ESTUDIOS                                               */}
      {/* ===================================================================== */}
      <section
        id="documentos-section"
        className="scroll-mt-6 rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F0EEFC] text-[#5648B8]">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-lg font-bold text-[#261C14]">
                {t("Documentos y estudios", "Documents & studies")}
                {docs.length > 0 && (
                  <span className="ml-2 rounded-full bg-[#F0EEFC] px-2 py-0.5 text-[11px] font-bold text-[#5648B8]">
                    {docs.length}
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#261C14]/55">
                {t(
                  "Sube PDF, Word o fotos: leemos los datos clave automáticamente para tus informes.",
                  "Upload PDF, Word or photos: we read key data automatically for your reports."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openSheet("add-doc", { tipo: "Resultado de Laboratorio" })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4DB6B0] to-[#239BA2] px-5 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("Subir documento", "Upload document")}
          </button>
        </div>

        <div className="mt-5">
          <DocumentCardsList
            documents={docs}
            emptyText={t(
              "Aún no hay documentos. Sube laboratorios, epicrisis o recetas en PDF, Word o foto.",
              "No documents yet. Upload labs, discharge notes or prescriptions in PDF, Word or photo."
            )}
            onDelete={(idx) => runAction("delete_document", { index: idx }, t("Documento eliminado", "Removed"))}
            t={t}
          />
        </div>
      </section>

      {/* MODAL HISTORIAL COMPLETO */}
      {showFullHistory && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#261C14]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setShowFullHistory(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-t-[32px] bg-white p-6 shadow-2xl sm:rounded-[32px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#261C14]/6 pb-4">
              <h3 className="text-lg font-bold text-[#261C14]">{t("Toda mi bitácora", "My full journal")}</h3>
              <button
                type="button"
                onClick={() => setShowFullHistory(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {visibleTimeline.map((e: any) => {
                const st = ENTRY_STYLE[e.tipo] || ENTRY_STYLE.nota;
                const Icon = st.icon;
                return (
                  <div key={e.id} className="flex items-start gap-3 rounded-[20px] bg-[#FAF7F2] p-4">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${st.chip}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold text-[#261C14]/50">
                        {fmtDate(e.fecha)} · {isEs ? st.es : st.en}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-[#261C14]">{e.titulo}</p>
                      {e.detalle && <p className="mt-1 text-xs leading-relaxed text-[#261C14]/70">{e.detalle}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
