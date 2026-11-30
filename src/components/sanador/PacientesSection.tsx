"use client";

import React from "react";
import { ChevronRight, FileText, PenLine } from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";

interface PacientesSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  fichas: any[];
  setPatientId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
}

export function PacientesSection({
  t,
  isEs,
  fichas,
  setPatientId,
  openSheet,
}: PacientesSectionProps) {
  return (
    <main className="mt-6 space-y-5 text-[#261C14]">
      <div>
        <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#261C14]">
          {isEs ? "Mis " : "My "}
          <span className="font-serif font-normal italic text-[#E8809A]">
            {isEs ? "pacientes" : "patients"}
          </span>
        </h2>
        <p className="mt-1 text-sm text-[#261C14]/60">
          {t(
            "Revisa el informe de los últimos 15 días de cada paciente y registra su avance después de cada sesión.",
            "Review each patient's last 15 days and record her progress after every session."
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {fichas.map((f) => {
          const stage = STAGES.find((s) => s.id === f.etapa_actual) || STAGES[0];
          const completedLogs = (f.sessions || []).filter(
            (s: any) => s.estado_cita === "completada"
          ).length;

          return (
            <div
              key={f.id}
              className="flex flex-col gap-4 rounded-[28px] bg-white p-5 shadow-xs ring-1 ring-[#261C14]/5 transition hover:shadow-sm"
            >
              <button
                type="button"
                onClick={() => {
                  setPatientId(f.id);
                  openSheet("patient");
                }}
                className="flex items-center gap-4 text-left"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-xl font-semibold text-white">
                  {(f.nombre_paciente || "P").charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold text-[#261C14]">
                    {f.nombre_paciente}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#EAF6F4] px-2.5 py-0.5 text-[11px] font-bold text-[#166064]">
                      {isEs ? stage.es : stage.en}
                    </span>
                    <span className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[11px] font-semibold text-[#261C14]/65">
                      {t(`${completedLogs} evoluciones`, `${completedLogs} progress notes`)}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-[#261C14]/50">
                    {f.caregiverName
                      ? `${t("Cuidador:", "Caregiver:")} ${f.caregiverName}`
                      : t("Sin cuidador vinculado", "No caregiver linked")}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[#261C14]/25" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPatientId(f.id);
                    openSheet("patient");
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EAF6F4] px-4 py-2.5 text-xs font-bold text-[#166064] transition hover:bg-[#239BA2] hover:text-white"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {t("Informe 15 días", "15-day report")}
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FCECEE] px-4 py-2.5 text-xs font-bold text-[#C94A6A] transition hover:bg-[#E8809A] hover:text-white"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  {t("Registrar avance", "Record progress")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
