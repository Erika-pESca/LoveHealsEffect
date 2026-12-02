"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ClipboardList, X } from "lucide-react";
import { STAGES } from "@/components/paciente/types";

interface VentanaDiagnosticoModalProps {
  open: boolean;
  onClose: () => void;
  ficha: any;
  patientName?: string;
  isCaregiver?: boolean;
  onSave: (values: {
    etapa_actual: string;
    historia_medica: string;
    alergias: string;
    datos_nutricionales: string;
  }) => Promise<boolean>;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

export function VentanaDiagnosticoModal({
  open,
  onClose,
  ficha,
  patientName,
  isCaregiver = false,
  onSave,
  t,
  isEs,
}: VentanaDiagnosticoModalProps) {
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [etapa, setEtapa] = useState("diagnostico");
  const [historia, setHistoria] = useState("");
  const [alergias, setAlergias] = useState("");
  const [nutricion, setNutricion] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || !ficha) return;
    setEtapa(ficha.etapa_actual || "diagnostico");
    setHistoria(ficha.historia_medica || "");
    setAlergias(ficha.alergias || "");
    setNutricion(ficha.datos_nutricionales || "");
  }, [open, ficha]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !mounted) return null;

  const inputBase =
    "w-full rounded-xl border border-[#261C14]/15 bg-[#FFFDFA] px-3.5 py-2.5 text-sm text-[#261C14] placeholder:italic placeholder:text-[#261C14]/32 focus:border-[#239BA2] focus:bg-white focus:outline-none";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onSave({
        etapa_actual: etapa,
        historia_medica: historia.trim(),
        alergias: alergias.trim(),
        datos_nutricionales: nutricion.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#261C14]/50 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] bg-white shadow-2xl ring-1 ring-[#261C14]/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera limpia de ventana */}
        <div className="border-t-4 border-[#E8809A] border-b border-b-[#261C14]/8 bg-[#FFFCFA] px-5 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCECEE] text-[#C94A6A]">
                <ClipboardList className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#C94A6A]">
                  Love Heals Effect · {t("Ficha Base", "Core Chart")}
                </p>
                <h3 className="text-lg font-bold text-[#261C14]">
                  {isCaregiver
                    ? t(
                        `Diagnóstico y ficha de ${patientName || "la paciente"}`,
                        `Diagnosis & chart for ${patientName || "patient"}`
                      )
                    : t("Mi diagnóstico y ficha clínica", "My diagnosis & health chart")}
                </h3>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Cerrar", "Close")}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/65 hover:text-[#C94A6A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-2 text-xs text-[#261C14]/60">
            {t(
              "Esta información encabeza tu expediente y se incluye automáticamente en los informes para tu médico, tu sanador y tu cuidador.",
              "This information heads your record and is automatically included in reports for your doctor, healer and caregiver."
            )}
          </p>
        </div>

        {/* Formulario limpio tipo expediente */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-5 sm:px-7">
          {/* 1. Etapa */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#261C14]/65">
              1. {t("Etapa actual del proceso", "Current stage")}
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {STAGES.map((s) => {
                const selected = etapa === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setEtapa(s.id)}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                      selected
                        ? "bg-[#261C14] text-white shadow-2xs"
                        : "bg-[#FAF7F2] text-[#261C14]/75 ring-1 ring-[#261C14]/8 hover:bg-[#FCECEE]/50"
                    }`}
                  >
                    <span className="truncate">{isEs ? s.es : s.en}</span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0 text-[#F48EA6]" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Diagnóstico */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#261C14]/65">
              2. {t("Diagnóstico y resumen del caso", "Diagnosis & case summary")}
            </label>
            <p className="mt-0.5 text-[11px] text-[#261C14]/50">
              {t(
                "Año o fecha de diagnóstico, tipo/etapa y tratamiento principal actual.",
                "Diagnosis date, type/stage, and current main treatment."
              )}
            </p>
            <textarea
              rows={4}
              value={historia}
              onChange={(e) => setHistoria(e.target.value)}
              className={`${inputBase} mt-2`}
              placeholder={t(
                "Ej: Diagnosticada en septiembre de 2025 con carcinoma ductal infiltrante en mama izquierda, Estadio IIA (ER+, PR+, HER2-). Actualmente en hormonoterapia y controles trimestrales.",
                "E.g. Diagnosed in September 2025 with invasive ductal carcinoma in left breast, Stage IIA (ER+, PR+, HER2-). Currently on hormone therapy and quarterly checkups."
              )}
            />
          </div>

          {/* 3. Alergias */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#261C14]/65">
              3. {t("Alergias y precauciones importantes", "Allergies & key cautions")}
            </label>
            <input
              type="text"
              value={alergias}
              onChange={(e) => setAlergias(e.target.value)}
              className={`${inputBase} mt-1.5`}
              placeholder={t(
                "Ej: Alergia a penicilina y sensibilidad leve al contraste yodado",
                "E.g. Penicillin allergy and mild sensitivity to iodinated contrast"
              )}
            />
          </div>

          {/* 4. Alimentación */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#261C14]/65">
              4. {t("Alimentación e hidratación habitual", "Nutrition & daily hydration")}
            </label>
            <input
              type="text"
              value={nutricion}
              onChange={(e) => setNutricion(e.target.value)}
              className={`${inputBase} mt-1.5`}
              placeholder={t(
                "Ej: Dieta antiinflamatoria con verduras, caldos e infusión de jengibre · Meta 8 vasos de agua/día",
                "E.g. Anti-inflammatory diet with greens, broths & ginger tea · Goal 8 glasses of water/day"
              )}
            />
          </div>

          {/* Acciones */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#261C14]/8 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#FAF7F2] px-4 py-2.5 text-xs font-bold text-[#261C14]/70 hover:bg-[#ece7e0]"
            >
              {t("Cancelar", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E8809A] to-[#D85678] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              {saving
                ? t("Guardando…", "Saving…")
                : t("Guardar diagnóstico", "Save diagnosis")}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
