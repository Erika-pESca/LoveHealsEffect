"use client";

import React from "react";
import { ChevronRight, Mic, Sparkles } from "lucide-react";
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
    <main className="mt-6 space-y-5">
      <div className="animate-fade-in">
        <h2 className="text-3xl font-semibold tracking-[-0.025em] leading-tight text-espresso">
          {t("Mis pacientes", "My patients")}
        </h2>
        <p className="mt-1 text-sm text-espresso/60">
          {t(
            "Toca una ficha para leer el resumen de PONO IA antes de la sesión.",
            "Tap a chart to read the PONO AI summary before the session."
          )}
        </p>
      </div>
      <div className="space-y-3">
        {fichas.map((f) => {
          const stage = STAGES.find((s) => s.id === f.etapa_actual) || STAGES[0];
          return (
            <div
              key={f.id}
              className="flex flex-col gap-3 rounded-[26px] bg-white p-4 shadow-[0_8px_22px_rgba(80,60,90,0.07)] sm:flex-row sm:items-center"
            >
              <button
                type="button"
                onClick={() => {
                  setPatientId(f.id);
                  openSheet("patient");
                }}
                className="flex flex-1 items-center gap-4 text-left transition active:scale-[0.99]"
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-xl font-semibold tracking-[-0.025em] text-white">
                  {(f.nombre_paciente || "P").charAt(0)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold text-espresso">
                    {f.nombre_paciente}
                  </span>
                  <span className="mt-0.5 block text-xs text-espresso/60">
                    {stage.emoji} {isEs ? stage.es : stage.en} ·{" "}
                    {f.caregiverName
                      ? `${t("con", "with")} ${f.caregiverName.split(" ")[0]}`
                      : t("sin cuidador", "no caregiver")}
                  </span>
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#E7F2F1] px-2.5 py-0.5 text-[10px] font-bold text-[#239BA2]">
                    <Sparkles className="h-3 w-3" />
                    {t("Resumen PONO IA listo", "PONO AI summary ready")}
                  </span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-espresso/30 sm:hidden" />
              </button>

              <div className="flex items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    openSheet("log", {
                      ficha: String(f.id),
                      sesion: "",
                      modalidad: "online",
                    })
                  }
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FCECEE] px-4 py-2 text-xs font-bold text-[#C94A6A] transition hover:bg-[#E8809A] hover:text-white active:scale-95 sm:flex-initial"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {t("Escribir evolución", "Write progress note")}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
