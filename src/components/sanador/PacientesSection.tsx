"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, ChevronRight, FileText, PenLine, Search, SlidersHorizontal, X } from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";

interface PacientesSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  fichas: any[];
  setPatientId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
}

function normalizeText(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function PacientesSection({
  t,
  isEs,
  fichas,
  setPatientId,
  openSheet,
}: PacientesSectionProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("todas");
  const [stageMenuOpen, setStageMenuOpen] = useState(false);
  const stageMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!stageMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (stageMenuRef.current && !stageMenuRef.current.contains(e.target as Node)) {
        setStageMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [stageMenuOpen]);

  const filteredFichas = useMemo(() => {
    const q = normalizeText(searchQuery);
    return fichas.filter((f) => {
      if (stageFilter !== "todas" && f.etapa_actual !== stageFilter) {
        return false;
      }
      if (!q) return true;
      const stage = STAGES.find((s) => s.id === f.etapa_actual);
      const haystack = normalizeText(
        [f.nombre_paciente, f.caregiverName, stage?.es, stage?.en]
          .filter(Boolean)
          .join(" ")
      );
      return haystack.includes(q);
    });
  }, [fichas, searchQuery, stageFilter]);

  const resetFilters = () => {
    setSearchQuery("");
    setStageFilter("todas");
    setStageMenuOpen(false);
  };

  const activeStageLabel =
    stageFilter === "todas"
      ? t("Todas las etapas", "All stages")
      : (() => {
          const st = STAGES.find((s) => s.id === stageFilter);
          return st ? (isEs ? st.es : st.en) : t("Todas las etapas", "All stages");
        })();

  return (
    <main className="mt-6 space-y-6 pb-20 text-[#1E192B]">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#1E192B]">
            {isEs ? "Mis " : "My "}
            <span className="font-serif font-normal italic text-[#ec3657]">
              {isEs ? "pacientes" : "patients"}
            </span>
          </h2>
          <p className="mt-1 text-sm text-[#1E192B]/60">
            {t(
              "Consulta la ficha y los últimos 15 días de cada paciente, o deja una nueva bitácora después de tu sesión.",
              "Review each patient's chart and last 15 days, or leave a new session log."
            )}
          </p>
        </div>

        {fichas.length > 0 && (
          <div className="relative flex w-full items-center rounded-2xl border border-[#1E192B]/10 bg-white/95 shadow-[0_2px_10px_rgba(30, 25, 43,0.04)] transition focus-within:border-[#1E192B]/25 focus-within:shadow-[0_4px_16px_rgba(30, 25, 43,0.07)] lg:w-[440px]">
            <div className="relative flex min-w-0 flex-1 items-center">
              <Search className="pointer-events-none ml-3.5 h-4 w-4 shrink-0 text-[#1E192B]/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("Buscar por nombre o cuidador...", "Search by name or caregiver...")}
                className="h-11 w-full bg-transparent px-3 text-[13px] font-medium text-[#1E192B] placeholder:text-[#1E192B]/40 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t("Limpiar búsqueda", "Clear search")}
                  className="mr-1.5 rounded-lg p-1 text-[#1E192B]/40 transition hover:bg-[#1E192B]/5 hover:text-[#1E192B]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="h-5 w-px shrink-0 bg-[#1E192B]/10" />

            <div ref={stageMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setStageMenuOpen((o) => !o)}
                className="flex h-11 items-center gap-2 rounded-r-2xl px-3.5 text-xs font-semibold text-[#1E192B]/80 transition hover:bg-[#FAF8F5] hover:text-[#1E192B]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#1E192B]/45" />
                <span className="max-w-[115px] truncate">{activeStageLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#1E192B]/40 transition-transform ${
                    stageMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {stageMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-xl border border-[#1E192B]/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(30, 25, 43,0.12)]">
                  {[
                    { id: "todas", label: t("Todas las etapas", "All stages") },
                    ...STAGES.map((st) => ({
                      id: st.id,
                      label: isEs ? st.es : st.en,
                    })),
                  ].map((opt) => {
                    const selected = stageFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setStageFilter(opt.id);
                          setStageMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                          selected
                            ? "bg-[#FAF8F5] font-semibold text-[#1E192B]"
                            : "text-[#1E192B]/70 hover:bg-[#FAF8F5]/70 hover:text-[#1E192B]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="h-3.5 w-3.5 text-[#c42342]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {fichas.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#1E192B]/15 bg-white/80 p-10 text-center">
          <p className="text-sm font-bold text-[#1E192B]">
            {t("Aún no hay pacientes registradas", "No patients registered yet")}
          </p>
        </div>
      ) : filteredFichas.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#1E192B]/6">
          <p className="text-sm font-bold text-[#1E192B]">
            {t(
              "No encontramos pacientes con ese filtro",
              "No patients match that filter"
            )}
          </p>
          <p className="mt-1 text-xs text-[#1E192B]/55">
            {t(
              "Prueba con otro nombre o limpia los filtros activos.",
              "Try another name or clear the active filters."
            )}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#c42342]"
          >
            {t("Limpiar filtros", "Clear filters")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredFichas.map((f) => {
            const stage = STAGES.find((s) => s.id === f.etapa_actual) || STAGES[0];
            const avatar = f.avatarUrl || f.bienestar_diario?._profile_avatar || "";
            const completedLogs = (f.sessions || [])
              .filter((s: any) => s.estado_cita === "completada" && (s.estado_observado_paciente || s.transcripcion_o_notas))
              .sort((a: any, b: any) => String(b.fecha_sesion || "").localeCompare(String(a.fecha_sesion || "")));
            const latestNote = completedLogs[0];
            const docsCount = Array.isArray(f.documentos_oncologo) ? f.documentos_oncologo.length : 0;
            const medsCount = Array.isArray(f.medicamentos_y_horarios) ? f.medicamentos_y_horarios.length : 0;

            return (
              <div
                key={f.id}
                className="flex flex-col justify-between gap-4 rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-[#1E192B]/6 transition hover:shadow-[0_10px_28px_rgba(30, 25, 43,0.08)]"
              >
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPatientId(f.id);
                      openSheet("patient");
                    }}
                    className="flex w-full items-center gap-4 text-left"
                  >
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={f.nombre_paciente}
                        className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[#FDECEF]"
                      />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B86] to-[#4c0eb3] text-xl font-semibold text-white">
                        {(f.nombre_paciente || "P").charAt(0).toUpperCase()}
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-[#1E192B]">
                        {f.nombre_paciente}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-bold text-[#4c0eb3]">
                          {isEs ? stage.es : stage.en}
                        </span>
                        <span className="text-[11px] font-medium text-[#1E192B]/55">
                          {docsCount} {t("estudios", "studies")} · {medsCount} {t("medicinas", "meds")}
                        </span>
                      </span>
                      <span className="mt-1 block truncate text-xs text-[#1E192B]/50">
                        {f.caregiverName
                          ? `${t("Cuidador:", "Caregiver:")} ${f.caregiverName}`
                          : t("Sin cuidador vinculado", "No caregiver linked")}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-[#1E192B]/25" />
                  </button>

                  {latestNote ? (
                    <div className="rounded-2xl bg-[#FAF8F5] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#1E192B]/50">
                        <span>{t("Última bitácora", "Latest log")}</span>
                        <span>{String(latestNote.fecha_sesion || "").slice(0, 10)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 leading-relaxed text-[#1E192B]/80">
                        {latestNote.estado_observado_paciente || latestNote.transcripcion_o_notas}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#FAF8F5]/70 px-3.5 py-2.5 text-xs text-[#1E192B]/50">
                      {t(
                        "Sin bitácoras registradas aún. Abre su expediente o escribe la primera.",
                        "No logs recorded yet. Open her chart or write the first one."
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPatientId(f.id);
                      openSheet("patient");
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FAF8F5] px-4 py-2.5 text-xs font-bold text-[#1E192B] ring-1 ring-[#1E192B]/8 transition hover:bg-[#EEF2FF] hover:text-[#4c0eb3]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {t("Ver expediente (15d)", "View chart (15d)")}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openSheet("log", {
                        ficha: String(f.id),
                        sesion: "",
                        modalidad: "online",
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#c42342] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#4c0eb3]"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    {t("Dejar bitácora", "Write log")}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
