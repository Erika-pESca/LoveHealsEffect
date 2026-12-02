"use client";

import React, { useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CalendarCheck,
  Check,
  ChevronRight,
  ClipboardList,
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
import { STAGES, todayKey } from "./types";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import { formatearLitros } from "@/lib/hidratacion-diaria";
import { VentanaDiagnosticoModal } from "@/components/compartido/VentanaDiagnosticoModal";

const ENTRY_STYLE: Record<
  string,
  {
    es: string;
    en: string;
    icon: React.ComponentType<{ className?: string }>;
    chip: string;
  }
> = {
  etapa: { es: "Etapa", en: "Stage", icon: Leaf, chip: "bg-[#EAF6F4] text-[#166064]" },
  medicamento: { es: "Medicina", en: "Medication", icon: Pill, chip: "bg-[#FCECEE] text-[#9E2A47]" },
  cita: { es: "Consulta", en: "Visit", icon: Stethoscope, chip: "bg-[#EAF3FA] text-[#1F5F8B]" },
  consulta: { es: "Consulta", en: "Visit", icon: Stethoscope, chip: "bg-[#EAF3FA] text-[#1F5F8B]" },
  procedimiento: { es: "Estudio", en: "Procedure", icon: Syringe, chip: "bg-[#F0EEFC] text-[#5648B8]" },
  sintoma: { es: "Síntoma", en: "Symptom", icon: Activity, chip: "bg-[#FDF5E4] text-[#8A6100]" },
  sanador: { es: "Sanador", en: "Healer", icon: HeartPulse, chip: "bg-[#FCECEE] text-[#9E2A47]" },
  nota: { es: "Nota", en: "Note", icon: FileText, chip: "bg-[#FAF7F2] text-[#261C14]/70" },
};

interface MiCaminoSectionProps {
  ficha: any;
  saludView?: any;
  setSaludView?: any;
  timelineFilter: string;
  setTimelineFilter: (v: string) => void;
  doctorFilter: string;
  setDoctorFilter: (v: string) => void;
  visibleTimeline: any[];
  doctors: Array<{ name: string; count: number; rol?: string; telefono?: string }>;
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

export function MiCaminoSection({
  ficha,
  timelineFilter,
  setTimelineFilter,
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
  const [diagnosticoModalOpen, setDiagnosticoModalOpen] = useState(false);

  const meds: any[] = Array.isArray(ficha.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const docs: any[] = Array.isArray(ficha.documentos_oncologo)
    ? ficha.documentos_oncologo
    : [];
  const isMedFullyTaken = (m: any, idx: number) => {
    const mid = m.id ?? idx;
    const horarios: string[] =
      Array.isArray(m.horarios) && m.horarios.length > 0
        ? m.horarios
        : [m.horario || "08:00 AM"];
    if (horarios.length <= 1) {
      return Boolean(todayHabits[`med-${mid}-0`] ?? todayHabits[`med-${mid}`]);
    }
    return horarios.every((_, dIdx) => Boolean(todayHabits[`med-${mid}-${dIdx}`]));
  };

  const takenToday = meds.filter((m, idx) => isMedFullyTaken(m, idx)).length;

  const stageObj = STAGES.find((s) => s.id === ficha.etapa_actual) || STAGES[0];
  const stageLabel = isEs ? stageObj.es : stageObj.en;

  const report = buildPono15DayReport({
    ficha,
    timeline: visibleTimeline,
    healerSessions,
    resources,
    isEs,
  });

  const latestRecommendation =
    report.healerNotes.find((h) => h.advised && h.advised.trim().length > 0) || null;

  const participationAreas = [
    { key: "meditacion", label: t("Meditación", "Meditation"), count: report.resourcesSummary.meditacion },
    { key: "sanacion", label: t("Sanación y círculos", "Healing & circles"), count: report.resourcesSummary.sanacion },
    { key: "coaching", label: t("Clases de coaching", "Coaching classes"), count: report.resourcesSummary.coaching },
    { key: "movimiento", label: t("Movimiento BAM", "BAM movement"), count: report.resourcesSummary.movimiento },
    { key: "lectura", label: t("Lectura y libros", "Reading & books"), count: report.resourcesSummary.lectura },
    { key: "alimentacion", label: t("Alimentación", "Nutrition"), count: report.resourcesSummary.alimentacion },
  ];
  const totalParticipation = participationAreas.reduce((acc, a) => acc + a.count, 0);

  const hasDiagnosisData = Boolean(
    ficha.historia_medica || ficha.alergias || ficha.datos_nutricionales
  );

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
      t("Diagnóstico y ficha guardados", "Diagnosis & chart saved")
    );
    return Boolean(ok);
  };

  return (
    <main className="mt-6 space-y-6 pb-24 font-sans text-[#261C14]">
      {/* ===================================================================== */}
      {/* 1. EXPEDIENTE / INFORME VIVO DE LA PACIENTE (ESTILO LOVE HEALS)       */}
      {/* ===================================================================== */}
      <section className="overflow-hidden rounded-[26px] border-t-4 border-t-[#E8809A] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/8 sm:p-8">
        {/* Encabezado tipo expediente limpio */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#261C14]/10 pb-5 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C94A6A]">
                Love Heals Effect · {t("Expediente de mi camino", "My journey record")}
              </span>
              <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-bold text-[#166064] ring-1 ring-[#261C14]/8">
                {stageLabel}
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.02em] text-[#261C14] sm:text-3xl">
              {ficha.nombre_paciente || t("Mi expediente personal", "My personal chart")}
            </h2>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#261C14]/60 sm:text-sm">
              {t(
                "Resumen claro de tu proceso para facilitarte las citas con tus médicos, tus sesiones con sanadores y el apoyo junto a tu cuidador.",
                "A clear summary of your journey to make visits with doctors, healer sessions and caregiver support effortless."
              )}
            </p>
          </div>

          {/* Botón dedicado de Mi diagnóstico + Informes Médico y Sanador */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiagnosticoModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/12 transition hover:bg-[#FCECEE] hover:text-[#9E2A47]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#C94A6A]" />
              {t("Mi diagnóstico", "My diagnosis")}
            </button>

            <button
              type="button"
              onClick={() => openConsult("medico")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              {t("Informe médico", "Medical report")}
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => openConsult("sanador")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D85678] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
            >
              <HeartPulse className="h-3.5 w-3.5" />
              {t("Informe sanador", "Healer report")}
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
            </button>
          </div>
        </div>

        {/* Bloque A: Ficha clínica resumida (o invitación limpia a abrir la ventana de Mi diagnóstico) */}
        <div className="mt-5">
          {!hasDiagnosisData ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-[#261C14]/15 bg-[#FFFCFA] px-4 py-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-[#261C14]/80">
                  {t(
                    "Tu diagnóstico, alergias y alimentación aún están vacíos",
                    "Your diagnosis, allergies and nutrition are still empty"
                  )}
                </p>
                <p className="mt-0.5 text-xs italic text-[#261C14]/40">
                  {t(
                    "Ej: Diagnóstico y etapa, alergias a medicamentos y pauta de alimentación.",
                    "E.g. Diagnosis & stage, medication allergies and nutrition notes."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiagnosticoModalOpen(true)}
                className="shrink-0 rounded-full bg-[#261C14] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3d2d20]"
              >
                {t("Rellenar mi diagnóstico", "Fill in my diagnosis")}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#261C14]/8 bg-[#FFFCFA] p-4 text-xs leading-relaxed">
              <div className="flex items-center justify-between gap-2 border-b border-[#261C14]/8 pb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/50">
                  {t("Datos clínicos principales", "Core clinical details")}
                </span>
                <button
                  type="button"
                  onClick={() => setDiagnosticoModalOpen(true)}
                  className="text-[11px] font-bold text-[#239BA2] hover:underline"
                >
                  {t("Editar diagnóstico", "Edit diagnosis")}
                </button>
              </div>

              <div className="mt-2.5 space-y-2 text-[#261C14]/85">
                <p>
                  <strong className="font-bold text-[#261C14]">
                    {t("Diagnóstico:", "Diagnosis:")}
                  </strong>{" "}
                  {ficha.historia_medica || (
                    <span className="italic text-[#261C14]/40">
                      {t("Sin especificar", "Not specified")}
                    </span>
                  )}
                </p>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  <p className="flex items-start gap-1.5">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C94A6A]" />
                    <span>
                      <strong className="font-bold text-[#9E2A47]">
                        {t("Alergias:", "Allergies:")}
                      </strong>{" "}
                      {ficha.alergias || t("Ninguna registrada", "None recorded")}
                    </span>
                  </p>
                  <p className="flex items-start gap-1.5">
                    <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E8A90]" />
                    <span>
                      <strong className="font-bold text-[#166064]">
                        {t("Alimentación:", "Nutrition:")}
                      </strong>{" "}
                      {ficha.datos_nutricionales || t("Sin pauta registrada", "No notes recorded")}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bloque B: Tabla sencilla de seguimiento de los últimos 15 días */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#261C14]/50">
              {t("Resumen de mis últimos 15 días", "Summary of my last 15 days")}
            </p>
            <span className="text-[11px] text-[#261C14]/45">
              {fmtDate(report.windowStart)} – {fmtDate(report.windowEnd)}
            </span>
          </div>

          <div className="mt-2 grid grid-cols-2 divide-y divide-[#261C14]/8 overflow-hidden rounded-2xl border border-[#261C14]/10 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Cómo me he sentido", "How I've felt")}
              </p>
              <p className="mt-1 text-base font-bold text-[#261C14]">
                {report.topMoods[0]?.label || t("Sin registro", "Not logged")}
              </p>
              <p className="text-[11px] text-[#261C14]/50">
                {t(`${report.daysLogged} de 15 días`, `${report.daysLogged} of 15 days`)}
              </p>
            </div>

            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Agua al día", "Water per day")}
              </p>
              <p className="mt-1 text-base font-bold text-[#261C14]">
                {report.avgWater !== null
                  ? `${report.avgWater}/8 ${t("vasos", "glasses")} · ${formatearLitros(report.avgWater)}`
                  : t("Sin registro", "Not logged")}
              </p>
              <p className="text-[11px] text-[#261C14]/50">
                {t(
                  `${report.waterGoalDays} días en meta (meta: 2.0 L)`,
                  `${report.waterGoalDays} days at goal (2.0 L)`
                )}
              </p>
            </div>

            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Medicación tomada", "Medication taken")}
              </p>
              <p className="mt-1 text-base font-bold text-[#261C14]">
                {report.medAdherencePct !== null
                  ? `${report.medAdherencePct}%`
                  : t(`${meds.length} activas`, `${meds.length} active`)}
              </p>
              <p className="text-[11px] text-[#261C14]/50">
                {t(`${takenToday}/${meds.length} hoy`, `${takenToday}/${meds.length} today`)}
              </p>
            </div>

            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Citas realizadas", "Completed visits")}
              </p>
              <p className="mt-1 text-base font-bold text-[#261C14]">
                {report.recentVisits.length}
              </p>
              <p className="text-[11px] text-[#261C14]/50">
                {t("Consultas cumplidas", "Completed visits")}
              </p>
            </div>
          </div>
        </div>

        {/* Bloque C: En qué he participado (resaltado con identidad Love Heals) */}
        <div className="mt-5 rounded-2xl border border-[#E8809A]/25 bg-gradient-to-r from-[#FFF6F8] via-[#FFFCFA] to-[#F3FAF9] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#9E2A47]">
              {t("En qué he participado en estos 15 días", "What I've participated in over the last 15 days")}
            </p>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#261C14]/70 ring-1 ring-[#261C14]/8">
              {totalParticipation} {t("actividades", "activities")}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {participationAreas.map((area) => {
              const active = area.count > 0;
              return (
                <div
                  key={area.key}
                  className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs transition ${
                    active
                      ? "bg-white font-bold text-[#261C14] shadow-2xs ring-1 ring-[#D85678]/35"
                      : "bg-white/65 text-[#261C14]/45 ring-1 ring-[#261C14]/6"
                  }`}
                >
                  <span className="truncate pr-1.5">{area.label}</span>
                  <span
                    className={`flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
                      active ? "bg-[#FCECEE] text-[#9E2A47]" : "bg-[#FAF7F2] text-[#261C14]/40"
                    }`}
                  >
                    {area.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recomendación activa del sanador hacia ella (si existe) */}
        {latestRecommendation && (
          <div className="mt-4 rounded-2xl border-l-4 border-[#D85678] bg-[#FFF8F9] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-bold text-[#9E2A47]">
                {t("Recomendación actual de tu sanador:", "Current recommendation from your healer:")}
              </strong>
              <span className="text-[11px] text-[#261C14]/45">
                {latestRecommendation.healer} · {fmtDate(latestRecommendation.date)}
              </span>
            </div>
            <p className="mt-1 leading-relaxed text-[#261C14]/85">{latestRecommendation.advised}</p>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 2. BITÁCORA PERSONAL (7) + MEDICINAS Y MÉDICOS (5)                     */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Bitácora limpia */}
        <div className="lg:col-span-7">
          <section
            id="sentimientos-section"
            className="h-full rounded-[26px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/8 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#261C14]/8 pb-4">
              <div>
                <h3 className="text-base font-bold text-[#261C14]">
                  {t("Mi bitácora de seguimiento", "My follow-up journal")}
                </h3>
                <p className="text-xs text-[#261C14]/55">
                  {t(
                    "Anota síntomas, dudas o notas de consultas para incluirlas en tu próximo informe.",
                    "Log symptoms, questions or visit notes to include in your next report."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openSheet("bitacora", { tipo: "sintoma", fecha: todayKey() })}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#261C14] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3d2d20]"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("Anotar hoy", "Add entry")}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["todo", t("Todo", "All")],
                  ["sintoma", t("Cómo me sentí", "How I felt")],
                  ["cita", t("Consultas", "Visits")],
                  ["nota", t("Notas", "Notes")],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTimelineFilter(id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    timelineFilter === id
                      ? "bg-[#E8809A] text-white"
                      : "bg-[#FAF7F2] text-[#261C14]/65 hover:bg-[#FCECEE] hover:text-[#9E2A47]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {visibleTimeline.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#261C14]/12 bg-[#FFFCFA] p-5 space-y-1">
                <p className="text-xs font-semibold text-[#261C14]/55">
                  {t("Sin notas registradas aún.", "No notes logged yet.")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/35">
                  {t(
                    "Ej: «Control con oncología hoy; por la tarde tuve cansancio leve que mejoró tras descansar.»",
                    "E.g. «Oncology checkup today; mild afternoon fatigue improved after resting.»"
                  )}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#261C14]/8 rounded-2xl border border-[#261C14]/8">
                {visibleTimeline.slice(0, 5).map((e: any) => {
                  const st = ENTRY_STYLE[e.tipo] || ENTRY_STYLE.nota;
                  const Icon = st.icon;
                  return (
                    <div key={e.id} className="flex items-start justify-between gap-3 p-3.5">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${st.chip}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold text-[#261C14]/50">{fmtDate(e.fecha)}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${st.chip}`}>
                              {isEs ? st.es : st.en}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-bold text-[#261C14]">{e.titulo}</p>
                          {e.detalle && (
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#261C14]/70">
                              {e.detalle}
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction("delete_bitacora", { id: e.id }, t("Nota eliminada", "Entry removed"))
                        }
                        className="rounded-full p-1 text-[#261C14]/30 hover:text-[#C94A6A]"
                        aria-label={t("Eliminar", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}

                {visibleTimeline.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowFullHistory(true)}
                    className="flex w-full items-center justify-center gap-1 py-2.5 text-xs font-bold text-[#239BA2] hover:bg-[#FAF7F2]"
                  >
                    {t(`Ver todas (${visibleTimeline.length})`, `See all (${visibleTimeline.length})`)}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Medicinas y Médicos en ficha unificada y limpia */}
        <div id="medicos-section" className="lg:col-span-5">
          <section className="h-full rounded-[26px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/8 space-y-6">
            {/* Medicinas */}
            <div>
              <div className="flex items-center justify-between border-b border-[#261C14]/8 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#261C14]">
                    {t("Mis medicinas", "My medications")}
                  </h3>
                  <p className="text-xs text-[#261C14]/55">
                    {takenToday}/{meds.length} {t("tomadas hoy", "taken today")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSheet("add-med", { kind: "med" })}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/10 hover:bg-[#FCECEE] hover:text-[#9E2A47]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Agregar", "Add")}
                </button>
              </div>

              {meds.length === 0 ? (
                <div className="mt-3 rounded-xl bg-[#FFFCFA] p-3.5 ring-1 ring-[#261C14]/6 space-y-0.5">
                  <p className="text-xs font-medium text-[#261C14]/50">
                    {t("Sin medicinas registradas.", "No medications recorded yet.")}
                  </p>
                  <p className="text-xs italic text-[#261C14]/35">
                    {t("Ej: Tamoxifeno · 20 mg · 08:00 AM", "E.g. Tamoxifen · 20 mg · 08:00 AM")}
                  </p>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-[#261C14]/8 rounded-xl border border-[#261C14]/8">
                  {meds.map((m: any, idx: number) => {
                    const mid = m.id ?? idx;
                    const key = `med-${mid}`;
                    const horarios: string[] =
                      Array.isArray(m.horarios) && m.horarios.length > 0
                        ? m.horarios
                        : [m.horario || "08:00 AM"];
                    const taken = isMedFullyTaken(m, idx);
                    const toggleMed = () => {
                      const nextVal = !taken;
                      const patch: Record<string, boolean> = { [key]: nextVal };
                      horarios.forEach((_, dIdx) => {
                        patch[`med-${mid}-${dIdx}`] = nextVal;
                      });
                      updateDaily({ habits: patch });
                    };
                    return (
                      <div key={key} className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={toggleMed}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                              taken ? "border-[#239BA2] bg-[#239BA2] text-white" : "border-[#261C14]/25 bg-white"
                            }`}
                          >
                            {taken && <Check className="h-3 w-3" />}
                          </span>
                          <div className="min-w-0">
                            <p className={`truncate text-xs font-bold text-[#261C14] ${taken ? "line-through opacity-55" : ""}`}>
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
                          className="p-1 text-[#261C14]/30 hover:text-[#C94A6A]"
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

            {/* Médicos */}
            <div>
              <div className="flex items-center justify-between border-b border-[#261C14]/8 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#261C14]">
                    {t("Mis médicos tratantes", "My treating doctors")}
                  </h3>
                  <p className="text-xs text-[#261C14]/55">
                    {t("Equipo médico de referencia", "Reference medical team")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openSheet("contacts", { rol: "Oncólogo" })}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/10 hover:bg-[#EAF6F4] hover:text-[#166064]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Agregar", "Add")}
                </button>
              </div>

              {doctors.length === 0 ? (
                <div className="mt-3 rounded-xl bg-[#FFFCFA] p-3.5 ring-1 ring-[#261C14]/6 space-y-0.5">
                  <p className="text-xs font-medium text-[#261C14]/50">
                    {t("Sin médicos registrados.", "No doctors recorded yet.")}
                  </p>
                  <p className="text-xs italic text-[#261C14]/35">
                    {t("Ej: Dra. Laura Gómez · Oncóloga · Tel. 310 555 0192", "E.g. Dr. Laura Gómez · Oncologist · Tel. (555) 234-5678")}
                  </p>
                </div>
              ) : (
                <div className="mt-3 divide-y divide-[#261C14]/8 rounded-xl border border-[#261C14]/8">
                  {doctors.map((d) => (
                    <div key={d.name} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#261C14]">{d.name}</p>
                        <p className="truncate text-[11px] text-[#261C14]/55">
                          {d.rol || t("Médico", "Doctor")} {d.telefono ? `· ${d.telefono}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3. DOCUMENTOS Y ESTUDIOS MÉDICOS                                      */}
      {/* ===================================================================== */}
      <section
        id="documentos-section"
        className="rounded-[26px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/8 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#261C14]/8 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF7F2] text-[#239BA2] ring-1 ring-[#261C14]/8">
              <CalendarCheck className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-[#261C14]">
                {t("Documentos y estudios médicos", "Medical documents & studies")}
                {docs.length > 0 && (
                  <span className="ml-2 rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[11px] font-bold text-[#261C14]/70">
                    {docs.length}
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#261C14]/55">
                {t(
                  "Archivos PDF, Word o imágenes de soporte clínico (se integran en tus informes de 15 días).",
                  "PDF, Word or image clinical files (automatically integrated into your 15-day reports)."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openSheet("add-doc", { tipo: "Resultado de Laboratorio" })}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
          >
            <Upload className="h-3.5 w-3.5" />
            {t("Subir estudio", "Upload study")}
          </button>
        </div>

        <div className="mt-5">
          <DocumentCardsList
            documents={docs}
            emptyText={t(
              "Aún no hay estudios ni recetas cargadas.",
              "No studies or prescriptions uploaded yet."
            )}
            onDelete={(idx) => runAction("delete_document", { index: idx }, t("Documento eliminado", "Removed"))}
            t={t}
          />
        </div>
      </section>

      {/* VENTANA APARTE PARA RELLENAR / EDITAR MI DIAGNÓSTICO */}
      <VentanaDiagnosticoModal
        open={diagnosticoModalOpen}
        onClose={() => setDiagnosticoModalOpen(false)}
        ficha={ficha}
        onSave={handleSaveDiagnostico}
        t={t}
        isEs={isEs}
      />

      {/* MODAL HISTORIAL COMPLETO DE NOTAS */}
      {showFullHistory && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-[#261C14]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setShowFullHistory(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-t-[26px] bg-white p-6 shadow-2xl sm:rounded-[26px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#261C14]/8 pb-4">
              <h3 className="text-lg font-bold text-[#261C14]">{t("Todas mis notas", "All my notes")}</h3>
              <button
                type="button"
                onClick={() => setShowFullHistory(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 divide-y divide-[#261C14]/8">
              {visibleTimeline.map((e: any) => {
                const st = ENTRY_STYLE[e.tipo] || ENTRY_STYLE.nota;
                const Icon = st.icon;
                return (
                  <div key={e.id} className="flex items-start gap-3 py-3.5">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${st.chip}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#261C14]/50">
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
