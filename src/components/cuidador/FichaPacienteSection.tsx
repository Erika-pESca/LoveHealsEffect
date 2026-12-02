"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  FileText,
  HeartPulse,
  Leaf,
  Pencil,
  Pill,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Syringe,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { DocumentCardsList } from "@/components/panel/DocumentCardsList";
import { STAGES, todayKey } from "@/components/paciente/types";
import { VentanaDiagnosticoModal } from "@/components/compartido/VentanaDiagnosticoModal";

const ENTRY_STYLE: Record<
  string,
  {
    es: string;
    en: string;
    icon: React.ComponentType<{ className?: string }>;
    bg: string;
    text: string;
  }
> = {
  etapa: { es: "Etapa", en: "Stage", icon: Leaf, bg: "bg-[#CFEDE8]", text: "text-[#166064]" },
  medicamento: { es: "Medicina", en: "Medication", icon: Pill, bg: "bg-[#FFD6E5]", text: "text-[#9E2A47]" },
  cita: { es: "Consulta", en: "Visit", icon: Stethoscope, bg: "bg-[#CBEFFF]", text: "text-[#147496]" },
  consulta: { es: "Consulta", en: "Visit", icon: Stethoscope, bg: "bg-[#CBEFFF]", text: "text-[#147496]" },
  procedimiento: { es: "Procedimiento", en: "Procedure", icon: Syringe, bg: "bg-[#E7E3FF]", text: "text-[#5648B8]" },
  sintoma: { es: "Cómo se sintió", en: "How she felt", icon: Activity, bg: "bg-[#FFF0B5]", text: "text-[#8A6A00]" },
  sanador: { es: "Sanador", en: "Healer", icon: HeartPulse, bg: "bg-[#FFD6E5]", text: "text-[#9E2A47]" },
  nota: { es: "Actualización", en: "Update", icon: FileText, bg: "bg-[#FAF7F2]", text: "text-[#261C14]" },
};

const MED_PASTELS = [
  { bg: "bg-[#FFF1B8]", text: "text-[#8A6A00]" },
  { bg: "bg-[#FFD6E5]", text: "text-[#9E2A47]" },
  { bg: "bg-[#CFEDE8]", text: "text-[#166064]" },
  { bg: "bg-[#E7E3FF]", text: "text-[#5648B8]" },
];

interface FichaPacienteSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  patientFirst: string;
  openConsult: (audience: "medico" | "sanador") => void;
  saludView: "bitacora" | "medicinas" | "ficha" | "documentos";
  setSaludView: (v: "bitacora" | "medicinas" | "ficha" | "documentos") => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  fp: any;
  fmtDate: (d: string) => string;
  runAction: (action: string, payload?: any, message?: string, options?: any) => Promise<any>;
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: { habits?: Record<string, boolean> }) => void;
  goToTab?: (tab: string) => void;
}

export function FichaPacienteSection({
  t,
  isEs,
  patientFirst,
  openConsult,
  openSheet,
  fp,
  fmtDate,
  runAction,
  todayHabits,
  updateDaily,
  goToTab,
}: FichaPacienteSectionProps) {
  const [journalSearch, setJournalSearch] = useState("");
  const [timelineFilter, setTimelineFilter] = useState("todo");
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<any | null>(null);
  const [diagnosticoModalOpen, setDiagnosticoModalOpen] = useState(false);

  const stageObj = STAGES.find((s) => s.id === fp.etapa_actual) || STAGES[0];
  const stageLabel = isEs ? stageObj.es : stageObj.en;
  const hasDiagnosisData = Boolean(
    fp.historia_medica || fp.alergias || fp.datos_nutricionales
  );

  const handleSaveDiagnostico = async (vals: {
    etapa_actual: string;
    historia_medica: string;
    alergias: string;
    datos_nutricionales: string;
  }) => {
    if (vals.etapa_actual !== fp.etapa_actual) {
      await runAction("update_patient_stage", { etapa_actual: vals.etapa_actual }, "", {
        refetch: false,
      });
    }
    const ok = await runAction(
      "update_patient_medical_info",
      {
        historia_medica: vals.historia_medica,
        alergias: vals.alergias,
        datos_nutricionales: vals.datos_nutricionales,
      },
      t("Diagnóstico y ficha actualizados", "Diagnosis & chart updated")
    );
    return Boolean(ok);
  };

  const meds: any[] = fp.medicamentos_y_horarios || [];
  const supplements: any[] = fp.suplementos || [];
  const docCount = fp.documentos_oncologo?.length || 0;
  const journalList: any[] = fp.bitacora_clinica || [];
  const takenToday = meds.filter((m, idx) => todayHabits[`med-${m.id ?? idx}`]).length;

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openEditFicha = () =>
    openSheet("edit-ficha", {
      historia: fp.historia_medica || "",
      alergias: fp.alergias || "",
      nutricion: fp.datos_nutricionales || "",
    });

  const searchedTimeline = useMemo(() => {
    const byCat =
      timelineFilter === "todo"
        ? journalList
        : journalList.filter((e: any) => e.tipo === timelineFilter);
    const q = journalSearch.trim().toLowerCase();
    if (!q) return byCat;
    return byCat.filter((e: any) => {
      const hay = [
        e.titulo,
        e.detalle,
        e.medico,
        e.lugar,
        ...(Array.isArray(e.etiquetas) ? e.etiquetas : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [journalList, timelineFilter, journalSearch]);

  const visibleEntries = showFullHistory ? searchedTimeline : searchedTimeline.slice(0, 5);

  return (
    <main className="mt-6 space-y-6 pb-24 font-sans text-[#261C14]">
      {/* ===================================================================== */}
      {/* 1. EXPEDIENTE DE LA PACIENTE (ESTILO INFORME LIMPIO LOVE HEALS)       */}
      {/* ===================================================================== */}
      <section
        id="caregiver-ficha-section"
        className="overflow-hidden rounded-[26px] border-t-4 border-t-[#239BA2] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/8 sm:p-8"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#261C14]/10 pb-5 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#1E747A]">
                Love Heals Effect · {t(`Expediente compartido · ${patientFirst}`, `Shared record · ${patientFirst}`)}
              </span>
              <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-bold text-[#166064] ring-1 ring-[#261C14]/8">
                {stageLabel}
              </span>
            </div>
            <h2 className="mt-1.5 text-2xl font-bold tracking-[-0.02em] text-[#261C14] sm:text-3xl">
              {t(`Informe y camino de ${patientFirst}`, `${patientFirst}'s report & journey`)}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#261C14]/60 sm:text-sm">
              {t(
                "Todo lo que actualices aquí queda sincronizado con la cuenta de la paciente, sus médicos y sus sanadores.",
                "Everything you update here syncs immediately with the patient's account, doctors and healers."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDiagnosticoModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/12 transition hover:bg-[#EAF6F4] hover:text-[#166064]"
            >
              <Pencil className="h-3.5 w-3.5 text-[#239BA2]" />
              <span>{t("Diagnóstico y ficha", "Diagnosis & chart")}</span>
            </button>
            <button
              type="button"
              onClick={() => openConsult("medico")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
            >
              <Stethoscope className="h-3.5 w-3.5" />
              <span>{t("Informe médico", "Medical report")}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
            </button>
            <button
              type="button"
              onClick={() => openConsult("sanador")}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D85678] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105"
            >
              <HeartPulse className="h-3.5 w-3.5" />
              <span>{t("Informe sanador", "Healer report")}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
            </button>
          </div>
        </div>

        <div className="mt-5">
          {!hasDiagnosisData ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-[#261C14]/15 bg-[#FFFCFA] px-4 py-3.5 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-[#261C14]/80">
                  {t(
                    `El diagnóstico y las alergias de ${patientFirst} aún están vacíos`,
                    `${patientFirst}'s diagnosis and allergies are still empty`
                  )}
                </p>
                <p className="mt-0.5 text-xs italic text-[#261C14]/40">
                  {t(
                    "Abre la ventana «Diagnóstico y ficha» para dejar listo su resumen clínico.",
                    "Open «Diagnosis & chart» to fill in her clinical summary."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDiagnosticoModalOpen(true)}
                className="shrink-0 rounded-full bg-[#261C14] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3d2d20]"
              >
                {t("Rellenar diagnóstico", "Fill in diagnosis")}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#261C14]/8 bg-[#FFFCFA] p-4 text-xs leading-relaxed">
              <div className="flex items-center justify-between gap-2 border-b border-[#261C14]/8 pb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/50">
                  {t(`Datos clínicos de ${patientFirst}`, `${patientFirst}'s clinical details`)}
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
                  <strong className="font-bold text-[#261C14]">{t("Diagnóstico:", "Diagnosis:")}</strong>{" "}
                  {fp.historia_medica || <span className="italic text-[#261C14]/40">{t("Sin especificar", "Not specified")}</span>}
                </p>
                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                  <p>
                    <strong className="font-bold text-[#9E2A47]">{t("Alergias:", "Allergies:")}</strong>{" "}
                    {fp.alergias || t("Ninguna registrada", "None recorded")}
                  </p>
                  <p>
                    <strong className="font-bold text-[#166064]">{t("Alimentación:", "Nutrition:")}</strong>{" "}
                    {fp.datos_nutricionales || t("Sin pauta registrada", "No notes recorded")}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. CÓMO SE HA SENTIDO + MEDICINAS Y SUPLEMENTOS                       */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {/* ---------- IZQUIERDA: CÓMO SE HA SENTIDO Y NOTAS ---------- */}
        <section
          id="caregiver-sentimientos-section"
          className="scroll-mt-6 rounded-[30px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold tracking-[-0.02em] text-[#261C14]">
                {t(`Cómo se ha sentido ${patientFirst}`, `How ${patientFirst} has felt`)}
              </h3>
              <p className="text-xs text-[#261C14]/55">
                {t(
                  "Síntomas, consultas y notas compartidas al instante.",
                  "Symptoms, visits, and notes synced instantly."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openSheet("bitacora", { tipo: "sintoma", fecha: todayKey() })}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#4DB6B0] to-[#239BA2] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(35,155,162,0.28)] transition hover:brightness-105 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("Registrar nota", "Log note")}</span>
            </button>
          </div>

          {/* Buscador + Filtros */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#261C14]/40" />
              <input
                type="text"
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                placeholder={t("Buscar síntoma, médico o nota...", "Search symptom, doctor, or note...")}
                className="w-full rounded-full border border-[#261C14]/10 bg-[#FAF7F2] py-2 pl-9 pr-8 text-xs text-[#261C14] placeholder:text-[#261C14]/45 focus:border-[#239BA2] focus:bg-white focus:outline-none"
              />
              {journalSearch && (
                <button
                  type="button"
                  onClick={() => setJournalSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#261C14]/40 hover:text-[#261C14]"
                  aria-label={t("Limpiar", "Clear")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                ["todo", t("Todo", "All")],
                ["sintoma", t("Síntomas", "Symptoms")],
                ["cita", t("Consultas", "Visits")],
                ["medicamento", t("Medicinas", "Meds")],
                ["nota", t("Notas", "Notes")],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTimelineFilter(id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    timelineFilter === id
                      ? "bg-[#239BA2] text-white"
                      : "bg-[#FAF7F2] text-[#261C14]/65 hover:bg-[#EAF6F4]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {searchedTimeline.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#239BA2]/30 bg-[#FAF7F2]/60 p-5 text-left space-y-1">
              <p className="text-xs font-medium text-[#261C14]/55">
                {journalSearch
                  ? t("No se encontraron registros con esa búsqueda.", "No entries match your search.")
                  : t("Sin registros aún · Toca «Registrar nota» para empezar.", "No entries yet · Tap «Log note» to begin.")}
              </p>
              {!journalSearch && (
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: «Hoy asistimos a control con oncología; por la tarde tuvo cansancio leve que mejoró tras descansar.»",
                    "E.g. «Attended oncology checkup today; mild afternoon fatigue improved after resting.»"
                  )}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleEntries.map((e: any) => {
                const st = ENTRY_STYLE[e.tipo] || ENTRY_STYLE.nota;
                const Icon = st.icon;
                return (
                  <div
                    key={e.id}
                    className="flex items-start justify-between gap-3 rounded-2xl bg-[#FAF7F2]/75 p-3.5 ring-1 ring-[#261C14]/5"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${st.bg} ${st.text}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#261C14]/45">
                          {fmtDate(e.fecha)} · {isEs ? st.es : st.en}
                        </p>
                        <p className="text-sm font-bold leading-snug text-[#261C14]">{e.titulo}</p>
                        {e.detalle && (
                          <p className="mt-1 text-xs leading-relaxed text-[#261C14]/70">{e.detalle}</p>
                        )}
                        {(e.medico || e.lugar) && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {e.medico && (
                              <span className="rounded-full bg-[#EAF6F4] px-2 py-0.5 text-[10px] font-bold text-[#1E747A]">
                                {e.medico}
                              </span>
                            )}
                            {e.lugar && (
                              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#261C14]/65">
                                {e.lugar}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPendingDeleteEntry(e)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#261C14]/40 transition hover:bg-[#E8809A] hover:text-white"
                      aria-label={t("Eliminar", "Delete")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}

              {searchedTimeline.length > 5 && (
                <button
                  type="button"
                  onClick={() => setShowFullHistory((v) => !v)}
                  className="w-full rounded-full bg-[#FAF7F2] py-2 text-xs font-bold text-[#1E747A] transition hover:bg-[#EAF6F4]"
                >
                  {showFullHistory
                    ? t("Ver menos", "Show less")
                    : t(`Ver todos (${searchedTimeline.length})`, `Show all (${searchedTimeline.length})`)}
                </button>
              )}
            </div>
          )}
        </section>

        {/* ---------- DERECHA: MEDICINAS Y SUPLEMENTOS ---------- */}
        <section
          id="caregiver-meds-section"
          className="scroll-mt-6 rounded-[30px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold tracking-[-0.02em] text-[#261C14]">
                {t("Medicinas y suplementos", "Medications & supplements")}
              </h3>
              <p className="text-xs text-[#261C14]/55">
                {t(
                  `${takenToday} de ${meds.length} medicinas dadas hoy.`,
                  `${takenToday} of ${meds.length} medications given today.`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                goToTab ? goToTab("alertas&sub=medicinas") : openSheet("add-med", { kind: "med" })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/10 transition hover:bg-[#EAF6F4] hover:text-[#1E747A] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t("Administrar botiquín", "Manage kit")}</span>
            </button>
          </div>

          {/* Lista de medicamentos */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Medicamentos", "Medications")}
              </span>
              <span className="rounded-full bg-[#FCECEE] px-2 py-0.5 text-[10px] font-bold text-[#C94A6A]">
                {meds.length}
              </span>
            </div>

            {meds.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] p-4 space-y-1">
                <p className="text-xs font-medium text-[#261C14]/50">
                  {t("Sin medicinas registradas.", "No medications yet.")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: Tamoxifeno · 20 mg · 08:00 AM (Tomar con el desayuno)",
                    "E.g. Tamoxifen · 20 mg · 08:00 AM (Take with breakfast)"
                  )}
                </p>
              </div>
            ) : (
              meds.map((m: any, idx: number) => {
                const id = m.id ?? idx;
                const mainKey = `med-${id}`;
                const horarios: string[] =
                  Array.isArray(m.horarios) && m.horarios.length > 0
                    ? m.horarios
                    : [m.horario || "08:00 AM"];
                const isSlotTaken = (dIdx: number) =>
                  horarios.length === 1
                    ? Boolean(todayHabits[`med-${id}-${dIdx}`] ?? todayHabits[mainKey])
                    : Boolean(todayHabits[`med-${id}-${dIdx}`]);
                const allGiven = horarios.every((_, dIdx) => isSlotTaken(dIdx));
                const p = MED_PASTELS[idx % MED_PASTELS.length];

                const toggleSlot = (dIdx: number) => {
                  const slotKey = `med-${id}-${dIdx}`;
                  const nextVal = !isSlotTaken(dIdx);
                  const patch: Record<string, boolean> = { [slotKey]: nextVal };
                  patch[mainKey] = horarios.every((_, i) =>
                    i === dIdx ? nextVal : isSlotTaken(i)
                  );
                  updateDaily({ habits: patch });
                };

                return (
                  <div
                    key={mainKey}
                    className="rounded-2xl bg-[#FAF7F2]/80 p-3.5 ring-1 ring-[#261C14]/5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                            allGiven ? "bg-[#239BA2] text-white" : `${p.bg} ${p.text}`
                          }`}
                        >
                          {allGiven ? <Check className="h-4 w-4" /> : <Pill className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-bold text-[#261C14] ${
                              allGiven ? "line-through opacity-55" : ""
                            }`}
                          >
                            {m.nombre}
                          </p>
                          <p className="truncate text-xs text-[#261C14]/60">
                            {m.dosis}
                            {m.indicaciones ? ` · ${m.indicaciones}` : ""}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction("delete_medication", { index: idx }, t("Medicamento eliminado", "Removed"))
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#261C14]/40 transition hover:bg-[#E8809A] hover:text-white"
                        aria-label={t("Eliminar", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[#261C14]/6 pt-2">
                      {horarios.map((hStr: string, dIdx: number) => {
                        const taken = isSlotTaken(dIdx);
                        return (
                          <button
                            key={`${mainKey}-${dIdx}`}
                            type="button"
                            onClick={() => toggleSlot(dIdx)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                              taken
                                ? "bg-[#239BA2] text-white shadow-2xs"
                                : "bg-white text-[#261C14]/75 ring-1 ring-[#261C14]/10 hover:bg-[#FCECEE]"
                            }`}
                          >
                            {taken ? <Check className="h-3 w-3" /> : <Clock className="h-2.5 w-2.5 text-[#E8809A]" />}
                            <span>{hStr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Lista de suplementos */}
          <div className="space-y-2.5 border-t border-[#261C14]/8 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Suplementos", "Supplements")}
              </span>
              <span className="rounded-full bg-[#CFEDE8] px-2 py-0.5 text-[10px] font-bold text-[#166064]">
                {supplements.length}
              </span>
            </div>

            {supplements.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF7F2] p-4 space-y-1">
                <p className="text-xs font-medium text-[#261C14]/50">
                  {t("Sin suplementos registrados.", "No supplements yet.")}
                </p>
                <p className="text-xs italic leading-relaxed text-[#261C14]/32">
                  {t(
                    "Ej: Magnesio glicinato · 400 mg · 09:00 PM (Antes de dormir)",
                    "E.g. Magnesium glycinate · 400 mg · 09:00 PM (Before sleep)"
                  )}
                </p>
              </div>
            ) : (
              supplements.map((s: any, idx: number) => {
                const id = s.id ?? idx;
                const mainKey = `supp-${id}`;
                const horarios: string[] =
                  Array.isArray(s.horarios) && s.horarios.length > 0
                    ? s.horarios
                    : [s.horario || "01:00 PM"];
                const isSlotTaken = (dIdx: number) =>
                  horarios.length === 1
                    ? Boolean(todayHabits[`supp-${id}-${dIdx}`] ?? todayHabits[mainKey])
                    : Boolean(todayHabits[`supp-${id}-${dIdx}`]);
                const allGiven = horarios.every((_, dIdx) => isSlotTaken(dIdx));

                const toggleSlot = (dIdx: number) => {
                  const slotKey = `supp-${id}-${dIdx}`;
                  const nextVal = !isSlotTaken(dIdx);
                  const patch: Record<string, boolean> = { [slotKey]: nextVal };
                  patch[mainKey] = horarios.every((_, i) =>
                    i === dIdx ? nextVal : isSlotTaken(i)
                  );
                  updateDaily({ habits: patch });
                };

                return (
                  <div
                    key={mainKey}
                    className="rounded-2xl bg-[#FAF7F2]/80 p-3.5 ring-1 ring-[#261C14]/5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            allGiven ? "bg-[#239BA2] text-white" : "bg-[#CFEDE8] text-[#166064]"
                          }`}
                        >
                          {allGiven ? <Check className="h-4 w-4" /> : <Leaf className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-bold text-[#261C14] ${
                              allGiven ? "line-through opacity-55" : ""
                            }`}
                          >
                            {s.nombre}
                          </p>
                          <p className="truncate text-xs text-[#261C14]/60">
                            {s.dosis}
                            {s.indicaciones ? ` · ${s.indicaciones}` : ""}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction("delete_supplement", { index: idx }, t("Suplemento eliminado", "Removed"))
                        }
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#261C14]/40 transition hover:bg-[#E8809A] hover:text-white"
                        aria-label={t("Eliminar", "Delete")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 border-t border-[#261C14]/6 pt-2">
                      {horarios.map((hStr: string, dIdx: number) => {
                        const taken = isSlotTaken(dIdx);
                        return (
                          <button
                            key={`${mainKey}-${dIdx}`}
                            type="button"
                            onClick={() => toggleSlot(dIdx)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                              taken
                                ? "bg-[#239BA2] text-white shadow-2xs"
                                : "bg-white text-[#261C14]/75 ring-1 ring-[#261C14]/10 hover:bg-[#EAF6F4]"
                            }`}
                          >
                            {taken ? <Check className="h-3 w-3" /> : <Clock className="h-2.5 w-2.5 text-[#239BA2]" />}
                            <span>{hStr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* ===================================================================== */}
      {/* 5. DOCUMENTOS Y ESTUDIOS (ANCHO COMPLETO ABAJO)                       */}
      {/* ===================================================================== */}
      <section
        id="caregiver-documentos-section"
        className="scroll-mt-6 rounded-[30px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5 space-y-4 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold tracking-[-0.02em] text-[#261C14]">
              {t(`Documentos y estudios de ${patientFirst}`, `${patientFirst}'s documents & labs`)}
            </h3>
            <p className="text-xs text-[#261C14]/60">
              {t(
                "Sube recetas, laboratorios o notas del oncólogo y ábrelos en un toque.",
                "Upload prescriptions, lab results, or oncologist notes and open them in one tap."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openSheet("add-doc", { tipo: "Receta / Indicaciones del Oncólogo" })}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#4DB6B0] to-[#239BA2] px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_16px_rgba(35,155,162,0.28)] transition hover:brightness-105 active:scale-95"
          >
            <Upload className="h-4 w-4" />
            <span>{t("Subir documento", "Upload document")}</span>
          </button>
        </div>

        <DocumentCardsList
          documents={fp.documentos_oncologo}
          emptyText={t("Sube recetas o notas del oncólogo.", "Upload prescriptions or oncologist notes.")}
          onDelete={(idx) => runAction("delete_document", { index: idx }, t("Documento eliminado", "Removed"))}
          t={t}
        />
      </section>

      <VentanaDiagnosticoModal
        open={diagnosticoModalOpen}
        onClose={() => setDiagnosticoModalOpen(false)}
        ficha={fp}
        patientName={patientFirst}
        isCaregiver
        onSave={handleSaveDiagnostico}
        t={t}
        isEs={isEs}
      />

      {/* ===================================================================== */}
      {/* MODAL DE CONFIRMACIÓN PARA ELIMINAR ENTRADA                           */}
      {/* ===================================================================== */}
      {pendingDeleteEntry && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#261C14]/45 p-4 backdrop-blur-xs"
          onClick={() => setPendingDeleteEntry(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCECEE] text-[#C94A6A]">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-[#261C14]">
                  {t("¿Eliminar registro?", "Delete entry?")}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#261C14]/70">
                  {t("Estás a punto de eliminar", "You are about to delete")}{" "}
                  <span className="font-bold text-[#261C14]">“{pendingDeleteEntry.titulo}”</span>.
                </p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDeleteEntry(null)}
                className="rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#261C14]/75"
              >
                {t("Cancelar", "Cancel")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const idToDelete = pendingDeleteEntry.id;
                  setPendingDeleteEntry(null);
                  void runAction("delete_bitacora", { id: idToDelete }, t("Entrada eliminada", "Entry removed"));
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C94A6A] px-4 py-2 text-xs font-bold text-white shadow-sm"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{t("Sí, eliminar", "Yes, delete")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
