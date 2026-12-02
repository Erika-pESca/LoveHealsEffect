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
    <main className="mt-6 space-y-6 pb-20 text-[#261C14]">
      <div>
        <h2 className="text-3xl font-bold tracking-[-0.03em] text-[#261C14]">
          {isEs ? "Mis " : "My "}
          <span className="font-serif font-normal italic text-[#E8809A]">
            {isEs ? "pacientes" : "patients"}
          </span>
        </h2>
        <p className="mt-1 text-sm text-[#261C14]/60">
          {t(
            "Consulta la ficha y los últimos 15 días de cada paciente, o deja una nueva bitácora después de tu sesión.",
            "Review each patient's chart and last 15 days, or leave a new session log."
          )}
        </p>
      </div>

      {fichas.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#261C14]/15 bg-white/80 p-10 text-center">
          <p className="text-sm font-bold text-[#261C14]">
            {t("Aún no hay pacientes registradas", "No patients registered yet")}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {fichas.map((f) => {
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
                className="flex flex-col justify-between gap-4 rounded-3xl bg-white p-5 shadow-[0_4px_20px_rgba(38,28,20,0.05)] ring-1 ring-[#261C14]/6 transition hover:shadow-[0_10px_28px_rgba(38,28,20,0.08)]"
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
                        className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-[#FCECEE]"
                      />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F48EA6] to-[#B03052] text-xl font-semibold text-white">
                        {(f.nombre_paciente || "P").charAt(0).toUpperCase()}
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-bold text-[#261C14]">
                        {f.nombre_paciente}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-[#EAF6F4] px-2.5 py-0.5 text-[11px] font-bold text-[#166064]">
                          {isEs ? stage.es : stage.en}
                        </span>
                        <span className="text-[11px] font-medium text-[#261C14]/55">
                          {docsCount} {t("estudios", "studies")} · {medsCount} {t("medicinas", "meds")}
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

                  {latestNote ? (
                    <div className="rounded-2xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#261C14]/50">
                        <span>{t("Última bitácora", "Latest log")}</span>
                        <span>{String(latestNote.fecha_sesion || "").slice(0, 10)}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 leading-relaxed text-[#261C14]/80">
                        {latestNote.estado_observado_paciente || latestNote.transcripcion_o_notas}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#FAF7F2]/70 px-3.5 py-2.5 text-xs text-[#261C14]/50">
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#261C14] ring-1 ring-[#261C14]/8 transition hover:bg-[#EAF6F4] hover:text-[#166064]"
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#C94A6A] px-4 py-2.5 text-xs font-bold text-white shadow-2xs transition hover:bg-[#B03052]"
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
