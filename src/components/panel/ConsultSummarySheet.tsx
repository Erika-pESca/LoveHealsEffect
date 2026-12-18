"use client";

import React, { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Copy,
  HeartPulse,
  Printer,
  RefreshCw,
  Share2,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import { STAGES } from "@/components/paciente/types";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";
import { formatearLitros } from "@/lib/hidratacion-diaria";

interface PonoSynthesisView {
  executiveSummary: string;
  comparisonWithPrevious: string;
  keyHighlights: string[];
  suggestedQuestions: string[];
  source: "gemini-api" | "pono-engine";
  generatedAt: string;
  previousPeriodLabel: string | null;
}

interface ConsultSummarySheetProps {
  open: boolean;
  onClose: () => void;
  audience: "medico" | "sanador";
  onChangeAudience: (audience: "medico" | "sanador") => void;
  patientName: string;
  ficha: any;
  timeline: any[];
  healerSessions?: any[];
  resources?: any[];
  onToast: (msg: string) => void;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

function escapeHtml(value: string): string {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function ConsultSummarySheet({
  open,
  onClose,
  audience,
  onChangeAudience,
  patientName,
  ficha,
  timeline,
  healerSessions = [],
  resources = [],
  onToast,
  t,
  isEs,
}: ConsultSummarySheetProps) {
  const [aiSynthesis, setAiSynthesis] = useState<PonoSynthesisView | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (open) setConsentAccepted(false);
  }, [open, audience]);

  const fetchQuincenalSynthesis = useCallback(
    async (forceRefresh = false) => {
      if (!ficha) return;
      setLoadingAi(true);
      try {
        const res = await fetch("/api/pono/quincenal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audience,
            lang: isEs ? "es" : "en",
            forceRefresh,
          }),
        });
        const json = await res.json();
        if (res.ok && json?.ok && json.synthesis) {
          setAiSynthesis(json.synthesis);
        }
      } catch {
        // Silencioso: se muestran los datos exactos consolidados
      } finally {
        setLoadingAi(false);
      }
    },
    [audience, ficha, isEs]
  );

  useEffect(() => {
    if (!open || !ficha) return;
    void fetchQuincenalSynthesis(false);
  }, [open, audience, isEs, ficha, fetchQuincenalSynthesis]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !ficha || !mounted) return null;

  const stageObj = STAGES.find((s) => s.id === ficha.etapa_actual) || STAGES[0];
  const stageLabel = isEs ? stageObj.es : stageObj.en;
  const meds: any[] = Array.isArray(ficha.medicamentos_y_horarios)
    ? ficha.medicamentos_y_horarios
    : [];
  const supplements: any[] = Array.isArray(ficha.suplementos) ? ficha.suplementos : [];

  const report = buildPono15DayReport({
    ficha,
    timeline,
    healerSessions,
    resources,
    isEs,
  });

  const recentTimeline = report.recentEntries;
  const todayStr = new Date().toLocaleDateString(isEs ? "es-ES" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const isDoctor = audience === "medico";
  const suggestedQuestions =
    aiSynthesis?.suggestedQuestions && aiSynthesis.suggestedQuestions.length > 0
      ? aiSynthesis.suggestedQuestions
      : isDoctor
        ? report.questionsDoctor
        : report.questionsHealer;

  const participationAreas = [
    {
      key: "meditacion",
      label: t("Meditación y sonido", "Meditation & sound"),
      count: report.resourcesSummary.meditacion,
    },
    {
      key: "sanacion",
      label: t("Sanación y círculos", "Healing & circles"),
      count: report.resourcesSummary.sanacion,
    },
    {
      key: "coaching",
      label: t("Clases de coaching", "Coaching classes"),
      count: report.resourcesSummary.coaching,
    },
    {
      key: "movimiento",
      label: t("Movimiento BAM", "BAM movement"),
      count: report.resourcesSummary.movimiento,
    },
    {
      key: "lectura",
      label: t("Lectura y libros", "Reading & books"),
      count: report.resourcesSummary.lectura,
    },
    {
      key: "alimentacion",
      label: t("Alimentación consciente", "Mindful nutrition"),
      count: report.resourcesSummary.alimentacion,
    },
  ];

  const totalParticipationCount = participationAreas.reduce((acc, a) => acc + a.count, 0);

  const buildPlainText = () => {
    const lines: string[] = [];
    lines.push(
      `LOVE HEALS EFFECT · ${
        isDoctor
          ? t("INFORME MÉDICO (FUENTE CLÍNICA EXTERNA)", "MEDICAL REPORT (CLINICAL SOURCE)")
          : t("INFORME DE SANACIÓN HOLÍSTICA (ACTIVIDAD EN PLATAFORMA)", "HOLISTIC HEALING REPORT (PLATFORM ACTIVITY)")
      }`
    );
    lines.push("------------------------------------------------------------");
    lines.push(`${t("Paciente", "Patient")}: ${patientName}`);
    lines.push(`${t("Etapa actual", "Current stage")}: ${stageLabel}`);
    lines.push(
      `${t("Periodo (15 días)", "15-day window")}: ${report.windowStart} a ${report.windowEnd} · ${t("Emitido", "Issued")}: ${todayStr}`
    );
    if (ficha.alergias) {
      lines.push(`${t("Alergias y precauciones", "Allergies & cautions")}: ${ficha.alergias}`);
    }
    lines.push("");

    if (isDoctor) {
      if (ficha.historia_medica) {
        lines.push(`1. ${t("DIAGNÓSTICO E HISTORIAL CLÍNICO", "DIAGNOSIS & CLINICAL HISTORY")}`);
        lines.push(ficha.historia_medica);
        lines.push("");
      }

      if (aiSynthesis?.executiveSummary) {
        lines.push(`2. ${t("SÍNTESIS CLÍNICA QUINCENAL (PONO)", "15-DAY CLINICAL SYNTHESIS (PONO)")}`);
        lines.push(aiSynthesis.executiveSummary);
        if (aiSynthesis.comparisonWithPrevious) {
          lines.push(
            `${t("Comparación con los 15 días anteriores", "Comparison vs. prior 15 days")}: ${aiSynthesis.comparisonWithPrevious}`
          );
        }
        lines.push("");
      }

      lines.push(`3. ${t("INDICADORES CLÍNICOS (15 DÍAS)", "CLINICAL INDICATORS (15 DAYS)")}`);
      lines.push(
        `- ${t("Cumplimiento de medicación", "Medication adherence")}: ${
          report.medAdherencePct !== null ? `${report.medAdherencePct}%` : t("Sin registro", "Not logged")
        }`
      );
      lines.push(`- ${t("Consultas médicas realizadas", "Completed medical visits")}: ${report.recentVisits.length}`);
      lines.push(
        `- ${t("Hidratación promedio", "Average hydration")}: ${
          report.avgWater !== null
            ? `${report.avgWater}/8 ${t("vasos", "glasses")} (${formatearLitros(report.avgWater)})`
            : t("Sin registro", "Not logged")
        }`
      );
      if (report.topSymptoms.length > 0) {
        lines.push(
          `- ${t("Síntomas físicos reportados", "Reported physical symptoms")}: ${report.topSymptoms
            .map((s) => `${s.name} (${s.count}x)`)
            .join(", ")}`
        );
      }
      lines.push("");

      lines.push(`4. ${t("MEDICACIÓN ACTIVA", "ACTIVE MEDICATIONS")} (${meds.length})`);
      if (meds.length === 0) {
        lines.push(`- ${t("Sin medicamentos registrados", "No medications recorded")}`);
      } else {
        meds.forEach((m) => {
          lines.push(
            `- ${m.nombre}${m.dosis ? ` · ${m.dosis}` : ""}${m.horario ? ` · ${m.horario}` : ""}${
              m.indicaciones ? ` (${m.indicaciones})` : ""
            }`
          );
        });
      }
      if (report.documentInsights.length > 0) {
        lines.push("");
        lines.push(`5. ${t("EXÁMENES Y DOCUMENTACIÓN CLÍNICA", "EXAMS & CLINICAL DOCUMENTS")}`);
        report.documentInsights.forEach((d) => {
          lines.push(`- [${d.fecha || "-"}] ${d.titulo}${d.resumen ? `: ${d.resumen}` : ""}`);
        });
      }
      lines.push("");
    } else {
      lines.push(`1. ${t("PROCESO DE BIENESTAR Y ALIMENTACIÓN", "WELLNESS PROCESS & NUTRITION")}`);
      if (ficha.datos_nutricionales) {
        lines.push(`${t("Alimentación consciente", "Mindful nutrition")}: ${ficha.datos_nutricionales}`);
      } else {
        lines.push(`- ${t("Etapa de acompañamiento", "Support stage")}: ${stageLabel}`);
      }
      lines.push("");

      if (aiSynthesis?.executiveSummary) {
        lines.push(`2. ${t("SÍNTESIS DE SANACIÓN HOLÍSTICA (PONO)", "HOLISTIC HEALING SYNTHESIS (PONO)")}`);
        lines.push(aiSynthesis.executiveSummary);
        if (aiSynthesis.comparisonWithPrevious) {
          lines.push(
            `${t("Evolución frente a los 15 días anteriores", "Progress vs. prior 15 days")}: ${aiSynthesis.comparisonWithPrevious}`
          );
        }
        lines.push("");
      }

      lines.push(`3. ${t("BIENESTAR DIARIO (15 DÍAS)", "DAILY WELLBEING (15 DAYS)")}`);
      lines.push(
        `- ${t("Estado emocional predominante", "Predominant emotional state")}: ${
          report.topMoods.length > 0
            ? report.topMoods.map((m) => `${m.label} (${m.count}d)`).join(", ")
            : t("Sin registro diario", "No daily logs")
        }`
      );
      lines.push(
        `- ${t("Agua promedio al día", "Average daily water")}: ${
          report.avgWater !== null
            ? `${report.avgWater}/8 ${t("vasos", "glasses")} (${formatearLitros(report.avgWater)})`
            : t("Sin registro", "Not logged")
        }`
      );
      lines.push("");

      lines.push(`4. ${t("ACTIVIDADES Y RECURSOS EN LA PLATAFORMA", "PLATFORM ACTIVITIES & RESOURCES")}`);
      participationAreas.forEach((a) => {
        lines.push(`- ${a.label}: ${a.count}`);
      });
      report.resourcesUsed.forEach((r) => {
        lines.push(`  • ${r.kind}: ${r.title}`);
      });
      report.circlesJoined.forEach((c) => {
        lines.push(`  • ${t("Círculo", "Circle")}: ${c.title} (${c.date})`);
      });
      lines.push("");

      if (supplements.length > 0) {
        lines.push(`5. ${t("SUPLEMENTOS REGISTRADOS", "REGISTERED SUPPLEMENTS")}`);
        supplements.forEach((s) => {
          lines.push(`- ${s.nombre}${s.dosis ? ` · ${s.dosis}` : ""}`);
        });
        lines.push("");
      }

      if (report.healerNotes.length > 0) {
        lines.push(`6. ${t("SESIONES Y RESÚMENES DE SANADORES", "HEALER SESSIONS & SUMMARIES")}`);
        report.healerNotes.forEach((h) => {
          lines.push(`- [${h.date}] ${h.healer}: ${h.observed || h.notes || ""}${h.advised ? ` · ${t("Recomendación", "Advice")}: ${h.advised}` : ""}`);
        });
        lines.push("");
      }
    }

    lines.push(`${t("PUNTOS SUGERIDOS PARA REVISAR", "SUGGESTED REVIEW POINTS")}:`);
    suggestedQuestions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));
    return lines.join("\n");
  };

  const ensureConsent = () => {
    if (consentAccepted) return true;
    onToast(
      t(
        "Marca primero la casilla de consentimiento abajo para compartir o descargar el informe.",
        "Please check the consent box below before sharing or downloading the report."
      )
    );
    return false;
  };

  const handleCopy = async () => {
    if (!ensureConsent()) return;
    try {
      await navigator.clipboard.writeText(buildPlainText());
      onToast(t("Informe copiado al portapapeles", "Report copied to clipboard"));
    } catch {
      onToast(t("No se pudo copiar automáticamente", "Could not copy automatically"));
    }
  };

  const handleShare = async () => {
    if (!ensureConsent()) return;
    const text = buildPlainText();
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Love Heals Effect · ${patientName}`,
          text,
        });
        return;
      } catch {
        // cancelado
      }
    }
    await handleCopy();
  };

  const handlePrint = () => {
    if (!ensureConsent()) return;
    const win = window.open("", "_blank", "width=880,height=980");
    if (!win) {
      onToast(
        t(
          "Permite ventanas emergentes para imprimir o guardar en PDF",
          "Allow pop-ups to print or save as PDF"
        )
      );
      return;
    }

    const participationPrintHtml = !isDoctor
      ? `<div class="highlight-box">
          <div class="section-kicker">${escapeHtml(
            t("Participación de la paciente en estos 15 días", "Patient participation in these 15 days")
          )}</div>
          <table class="part-grid">
            <tr>
              ${participationAreas
                .map(
                  (a) => `<td class="${a.count > 0 ? "active" : ""}">
                    <div class="p-num">${a.count}</div>
                    <div class="p-lbl">${escapeHtml(a.label)}</div>
                  </td>`
                )
                .join("")}
            </tr>
          </table>
          ${
            report.resourcesUsed.length > 0 || report.circlesJoined.length > 0
              ? `<ul>
                  ${report.resourcesUsed
                    .map(
                      (r) =>
                        `<li><strong>${escapeHtml(r.kind)}:</strong> ${escapeHtml(r.title)}</li>`
                    )
                    .join("")}
                  ${report.circlesJoined
                    .map(
                      (c) =>
                        `<li><strong>${escapeHtml(t("Círculo de sanación", "Healing circle"))}:</strong> ${escapeHtml(
                          c.title
                        )} (${escapeHtml(c.date)})</li>`
                    )
                    .join("")}
                </ul>`
              : ""
          }
        </div>`
      : "";

    const medsTableHtml =
      meds.length === 0
        ? `<p class="muted">${escapeHtml(t("Sin medicamentos registrados.", "No medications recorded."))}</p>`
        : `<table class="data-table"><thead><tr><th>${escapeHtml(t("Medicamento", "Medication"))}</th><th>${escapeHtml(t("Dosis", "Dose"))}</th><th>${escapeHtml(t("Horario", "Schedule"))}</th><th>${escapeHtml(t("Indicaciones", "Notes"))}</th></tr></thead><tbody>${meds
            .map(
              (m) =>
                `<tr><td><strong>${escapeHtml(m.nombre)}</strong></td><td>${escapeHtml(
                  m.dosis || "-"
                )}</td><td>${escapeHtml(m.horario || "-")}</td><td>${escapeHtml(
                  m.indicaciones || "-"
                )}</td></tr>`
            )
            .join("")}</tbody></table>`;

    const docsPrintHtml =
      isDoctor && report.documentInsights.length > 0
        ? `<h2>${escapeHtml(t("Estudios y documentos clínicos", "Clinical studies & documents"))}</h2><ul>${report.documentInsights
            .map(
              (d) =>
                `<li><strong>[${escapeHtml(d.fecha || "-")}] ${escapeHtml(d.titulo)}</strong> (${escapeHtml(
                  d.tipo
                )})${d.resumen ? ` — <span class="muted">${escapeHtml(d.resumen)}</span>` : ""}</li>`
            )
            .join("")}</ul>`
        : "";

    const healerPrintHtml =
      !isDoctor && report.healerNotes.length > 0
        ? `<h2>${escapeHtml(
            t("Sesiones con sanadores, transcripciones y evolución", "Healer sessions, transcripts & progress")
          )}</h2><ul>${report.healerNotes
            .map(
              (h) =>
                `<li><strong>[${escapeHtml(h.date)}] ${escapeHtml(h.healer)}:</strong> ${escapeHtml(
                  h.observed || h.notes
                )}${
                  h.advised
                    ? `<br/><span class="muted"><strong>${escapeHtml(
                        t("Recomendación:", "Recommendation:")
                      )}</strong> ${escapeHtml(h.advised)}</span>`
                    : ""
                }</li>`
            )
            .join("")}</ul>`
        : "";

    const supplementsPrintHtml =
      !isDoctor && supplements.length > 0
        ? `<h2>${escapeHtml(t("Suplementos registrados", "Registered supplements"))}</h2><ul>${supplements
            .map(
              (s) =>
                `<li><strong>${escapeHtml(s.nombre)}</strong>${s.dosis ? ` · ${escapeHtml(s.dosis)}` : ""}</li>`
            )
            .join("")}</ul>`
        : "";

    win.document.write(`<!DOCTYPE html>
<html lang="${isEs ? "es" : "en"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(patientName)} · Love Heals Effect</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #261C14; margin: 38px; line-height: 1.55; font-size: 12.5px; background: #fff; }
  .top-band { border-top: 3px solid ${isDoctor ? "#239BA2" : "#D85678"}; padding-top: 14px; display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e7e2dc; padding-bottom: 14px; margin-bottom: 18px; }
  .brand { font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: ${isDoctor ? "#1E8A90" : "#C94A6A"}; }
  h1 { font-size: 21px; margin: 4px 0 2px; color: #261C14; }
  h2 { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #5c4f45; margin-top: 18px; margin-bottom: 8px; border-bottom: 1px solid #ece7e1; padding-bottom: 4px; }
  .meta { font-size: 11.5px; color: #5c4f45; text-align: right; }
  .alert { background: #fff6f7; border-left: 3px solid #D85678; padding: 8px 12px; margin: 12px 0; font-size: 12px; }
  .synth { background: #faf7f2; border-radius: 8px; padding: 12px 14px; margin: 12px 0; border: 1px solid #ece6de; }
  .grid-table { width: 100%; border-collapse: collapse; margin: 12px 0; }
  .grid-table td { width: 25%; border: 1px solid #ece7e1; padding: 8px 10px; vertical-align: top; }
  .k-label { font-size: 10px; text-transform: uppercase; color: #7c6f65; font-weight: 600; }
  .k-val { font-size: 13.5px; font-weight: 700; color: #261C14; margin-top: 2px; }
  .highlight-box { background: #fff7f9; border: 1px solid #f3cdd8; border-radius: 10px; padding: 12px 14px; margin: 14px 0; }
  .section-kicker { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #9E2A47; margin-bottom: 8px; }
  .part-grid { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
  .part-grid td { border: 1px solid #f0dbe1; padding: 7px 6px; text-align: center; background: #fff; }
  .part-grid td.active { background: #fcecee; border-color: #e8809a; }
  .p-num { font-size: 15px; font-weight: 800; color: #261C14; }
  .p-lbl { font-size: 9.5px; color: #5c4f45; font-weight: 600; }
  .data-table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
  .data-table th, .data-table td { border: 1px solid #ece7e1; padding: 6px 8px; text-align: left; }
  .data-table th { background: #faf7f2; font-size: 10px; text-transform: uppercase; color: #5c4f45; }
  .muted { color: #6e6259; }
  .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e7e2dc; font-size: 10.5px; color: #7c6f65; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="top-band">
    <div>
      <div class="brand">LOVE HEALS EFFECT · ${escapeHtml(
        isDoctor
          ? t("INFORME MÉDICO · FUENTE CLÍNICA", "MEDICAL REPORT · CLINICAL SOURCE")
          : t("INFORME DE SANACIÓN HOLÍSTICA", "HOLISTIC HEALING REPORT")
      )}</div>
      <h1>${escapeHtml(patientName)}</h1>
      <div class="muted">${escapeHtml(t("Últimos 15 días", "Past 15 days"))}: ${escapeHtml(
      report.windowStart
    )} — ${escapeHtml(report.windowEnd)}</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(t("Etapa", "Stage"))}:</strong> ${escapeHtml(stageLabel)}</div>
      <div><strong>${escapeHtml(t("Fecha", "Date"))}:</strong> ${escapeHtml(todayStr)}</div>
    </div>
  </div>
  ${
    ficha.alergias
      ? `<div class="alert"><strong>${escapeHtml(t("Alergias y precauciones", "Allergies & cautions"))}:</strong> ${escapeHtml(ficha.alergias)}</div>`
      : ""
  }
  ${
    isDoctor && ficha.historia_medica
      ? `<h2>${escapeHtml(t("Diagnóstico e historial médico", "Diagnosis & clinical history"))}</h2><p>${escapeHtml(ficha.historia_medica)}</p>`
      : !isDoctor && ficha.datos_nutricionales
        ? `<h2>${escapeHtml(t("Alimentación consciente y bienestar", "Mindful nutrition & wellness"))}</h2><p>${escapeHtml(ficha.datos_nutricionales)}</p>`
        : ""
  }
  ${
    aiSynthesis?.executiveSummary
      ? `<div class="synth">
          <div class="k-label">${escapeHtml(t("Síntesis quincenal (PONO)", "15-day synthesis (PONO)"))}</div>
          <p style="margin:6px 0;">${escapeHtml(aiSynthesis.executiveSummary)}</p>
          ${
            aiSynthesis.comparisonWithPrevious
              ? `<div class="muted" style="font-size:11.5px;border-top:1px solid #e6dfd6;padding-top:6px;margin-top:6px;"><strong>${escapeHtml(
                  t("Comparativa frente a los 15 días anteriores:", "Comparison vs. prior 15 days:")
                )}</strong> ${escapeHtml(aiSynthesis.comparisonWithPrevious)}</div>`
              : ""
          }
        </div>`
      : ""
  }
  <table class="grid-table">
    <tr>
      <td><div class="k-label">${escapeHtml(t("Estado emocional", "Mood state"))}</div><div class="k-val">${escapeHtml(
      report.topMoods[0] ? `${report.topMoods[0].label} (${report.topMoods[0].count}d)` : t("Sin registro", "Not logged")
    )}</div></td>
      <td><div class="k-label">${escapeHtml(t("Agua promedio", "Average water"))}</div><div class="k-val">${escapeHtml(
      report.avgWater !== null
        ? `${report.avgWater}/8 ${t("vasos", "glasses")} (${formatearLitros(report.avgWater)})`
        : t("Sin registro", "Not logged")
    )}</div></td>
      <td><div class="k-label">${escapeHtml(t("Medicación cumplida", "Medication taken"))}</div><div class="k-val">${escapeHtml(
      report.medAdherencePct !== null ? `${report.medAdherencePct}%` : t("Sin registro", "N/A")
    )}</div></td>
      <td><div class="k-label">${escapeHtml(
        isDoctor ? t("Consultas realizadas", "Completed visits") : t("Participaciones", "Participations")
      )}</div><div class="k-val">${escapeHtml(
      isDoctor ? String(report.recentVisits.length) : String(totalParticipationCount)
    )}</div></td>
    </tr>
  </table>
  ${participationPrintHtml}
  ${isDoctor ? `<h2>${escapeHtml(t("Medicación activa", "Active medications"))}</h2>${medsTableHtml}` : supplementsPrintHtml}
  ${docsPrintHtml}
  ${healerPrintHtml}
  <h2>${escapeHtml(t("Puntos sugeridos para revisar", "Suggested points to review"))}</h2>
  <ol>${suggestedQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ol>
  <div class="footer">
    <span>Love Heals Effect · ${escapeHtml(t("Resumen quincenal centrado en la paciente", "Patient-centered 15-day summary"))}</span>
    <span>${escapeHtml(t("Documento informativo · No sustituye criterio médico", "Informational summary · Does not replace medical care"))}</span>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#261C14]/50 p-2.5 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] bg-[#FAF7F2] shadow-2xl ring-1 ring-[#261C14]/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior sencilla de herramientas */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#261C14]/8 bg-white px-4 py-3 sm:px-6">
          <div className="inline-flex rounded-full bg-[#FAF7F2] p-1 ring-1 ring-[#261C14]/8">
            <button
              type="button"
              onClick={() => onChangeAudience("medico")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                isDoctor ? "bg-[#239BA2] text-white shadow-2xs" : "text-[#261C14]/65 hover:text-[#261C14]"
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              {t("Informe médico", "Medical report")}
            </button>
            <button
              type="button"
              onClick={() => onChangeAudience("sanador")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                !isDoctor ? "bg-[#D85678] text-white shadow-2xs" : "text-[#261C14]/65 hover:text-[#261C14]"
              }`}
            >
              <HeartPulse className="h-3.5 w-3.5" />
              {t("Sanación holística", "Holistic healing")}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingAi}
              onClick={() => void fetchQuincenalSynthesis(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3 py-1.5 text-[11px] font-bold text-[#261C14]/75 ring-1 ring-[#261C14]/10 transition hover:bg-white disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${loadingAi ? "animate-spin" : ""}`} />
              {loadingAi ? t("Redactando…", "Drafting…") : t("Actualizar con IA", "Refresh AI")}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105 ${
                isDoctor ? "bg-[#239BA2]" : "bg-[#D85678]"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("PDF / Imprimir", "PDF / Print")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Cerrar", "Close")}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70 hover:text-[#C94A6A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* HOJA DE INFORME EDITORIAL LOVE HEALS EFFECT */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-6">
          <article className="mx-auto rounded-[20px] bg-white p-5 shadow-xs ring-1 ring-[#261C14]/8 sm:p-8">
            {/* Membrete limpio Love Heals Effect */}
            <header
              className={`border-t-4 ${
                isDoctor ? "border-[#239BA2]" : "border-[#E8809A]"
              } border-b border-b-[#261C14]/10 pb-5 pt-4`}
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <p
                    className={`text-[11px] font-bold uppercase tracking-[0.14em] ${
                      isDoctor ? "text-[#1E8A90]" : "text-[#C94A6A]"
                    }`}
                  >
                    Love Heals Effect ·{" "}
                    {isDoctor
                      ? t("Informe Médico · Fuente Clínica Externa", "Medical Report · External Clinical Source")
                      : t("Informe de Sanación Holística · Actividad en Plataforma", "Holistic Healing Report · Platform Activity")}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-[-0.02em] text-[#261C14] sm:text-[26px]">
                    {patientName}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#261C14]/60">
                    {t("Consolidado de los últimos 15 días:", "Past 15-day window:")}{" "}
                    <strong className="font-semibold text-[#261C14]/80">
                      {report.windowStart} → {report.windowEnd}
                    </strong>
                  </p>
                </div>

                <div className="rounded-xl bg-[#FAF7F2] px-3.5 py-2.5 text-xs text-[#261C14]/75 sm:text-right">
                  <p>
                    <span className="text-[#261C14]/50">{t("Etapa:", "Stage:")}</span>{" "}
                    <strong className="text-[#261C14]">{stageLabel}</strong>
                  </p>
                  <p className="mt-0.5">
                    <span className="text-[#261C14]/50">{t("Emisión:", "Issued:")}</span>{" "}
                    {todayStr}
                  </p>
                </div>
              </div>

              {ficha.alergias && (
                <div className="mt-4 flex items-start gap-2 rounded-xl border-l-4 border-[#D85678] bg-[#FFF6F7] px-3.5 py-2.5 text-xs text-[#261C14]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C94A6A]" />
                  <p>
                    <strong className="font-bold text-[#9E2A47]">
                      {t("Alergias y precauciones:", "Allergies & cautions:")}
                    </strong>{" "}
                    {ficha.alergias}
                  </p>
                </div>
              )}
            </header>

            <div className="mt-6 space-y-6 text-sm text-[#261C14]">
              {/* 1. CONTEXTO DIFERENCIADO SEGÚN DESTINATARIO */}
              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                  1.{" "}
                  {isDoctor
                    ? t("Diagnóstico e historial clínico", "Diagnosis & clinical history")
                    : t("Proceso holístico y alimentación consciente", "Holistic process & mindful nutrition")}
                </h3>
                <div className="mt-2 rounded-xl bg-[#FAF7F2]/70 px-4 py-3 text-xs leading-relaxed text-[#261C14]/85 sm:text-[13px]">
                  {isDoctor ? (
                    ficha.historia_medica ? (
                      <p>{ficha.historia_medica}</p>
                    ) : (
                      <p className="italic text-[#261C14]/45">
                        {t(
                          "Aún no se ha completado la descripción del diagnóstico en la ficha.",
                          "Diagnosis description has not been filled in yet."
                        )}
                      </p>
                    )
                  ) : (
                    <>
                      <p>
                        <strong className="text-[#9E2A47]">
                          {t("Etapa actual de acompañamiento:", "Current support stage:")}
                        </strong>{" "}
                        {stageLabel}
                      </p>
                      {ficha.datos_nutricionales ? (
                        <p className="mt-1.5 text-xs text-[#261C14]/80">
                          <strong className="text-[#166064]">
                            {t("Alimentación consciente:", "Mindful nutrition:")}
                          </strong>{" "}
                          {ficha.datos_nutricionales}
                        </p>
                      ) : (
                        <p className="mt-1 italic text-[#261C14]/45">
                          {t(
                            "Puedes registrar tus pautas de alimentación consciente en tu ficha.",
                            "You can log your mindful nutrition habits in your chart."
                          )}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </section>

              {/* 2. SÍNTESIS QUINCENAL Y COMPARATIVA (PONO IA) */}
              <section>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                    <Sparkles className={`h-3.5 w-3.5 ${isDoctor ? "text-[#239BA2]" : "text-[#D85678]"}`} />
                    2. {t("Síntesis de estos 15 días (PONO)", "15-day synthesis (PONO)")}
                  </h3>
                  {aiSynthesis?.source === "gemini-api" && (
                    <span className="text-[10px] font-semibold text-[#261C14]/45">
                      {t("Redactado con PONO IA", "Drafted by PONO AI")}
                    </span>
                  )}
                </div>

                <div
                  className={`mt-2 rounded-xl border p-4 ${
                    isDoctor
                      ? "border-[#239BA2]/20 bg-[#F6FBFA]"
                      : "border-[#E8809A]/25 bg-[#FFF9FA]"
                  }`}
                >
                  {loadingAi && !aiSynthesis ? (
                    <p className="text-xs text-[#261C14]/55">
                      {t(
                        "Redactando resumen de la paciente y comparando con la quincena anterior…",
                        "Drafting patient summary and comparing with the prior 15 days…"
                      )}
                    </p>
                  ) : aiSynthesis ? (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-[#261C14]/90 sm:text-[13.5px]">
                        {aiSynthesis.executiveSummary}
                      </p>
                      <div className="border-t border-[#261C14]/8 pt-2.5 text-xs text-[#261C14]/75">
                        <strong className={isDoctor ? "text-[#166064]" : "text-[#9E2A47]"}>
                          {t("Evolución frente a los 15 días anteriores:", "Progress vs. previous 15 days:")}
                        </strong>{" "}
                        {aiSynthesis.comparisonWithPrevious}
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* 3. TABLA LIMPIA DE RECUENTO DE 15 DÍAS */}
              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                  3. {t("Reconteo diario registrado (15 días)", "Daily recount (15 days)")}
                </h3>
                <div className="mt-2 grid grid-cols-2 divide-y divide-[#261C14]/8 overflow-hidden rounded-xl border border-[#261C14]/10 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                      {t("Cómo se ha sentido", "How she's felt")}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#261C14]">
                      {report.topMoods[0]?.label || t("Sin registro", "Not logged")}
                    </p>
                    <p className="text-[11px] text-[#261C14]/50">
                      {t(`${report.daysLogged} de 15 días`, `${report.daysLogged} of 15 days`)}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                      {t("Agua al día", "Water per day")}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#261C14]">
                      {report.avgWater !== null
                        ? `${report.avgWater}/8 ${t("vasos", "glasses")} · ${formatearLitros(report.avgWater)}`
                        : t("Sin registro", "Not logged")}
                    </p>
                    <p className="text-[11px] text-[#261C14]/50">
                      {t(
                        `${report.waterGoalDays} días en meta (2.0 L)`,
                        `${report.waterGoalDays} days at goal (2.0 L)`
                      )}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                      {t("Medicación tomada", "Medication taken")}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#261C14]">
                      {report.medAdherencePct !== null
                        ? `${report.medAdherencePct}%`
                        : t(`${meds.length} activas`, `${meds.length} active`)}
                    </p>
                    <p className="text-[11px] text-[#261C14]/50">
                      {t(`${meds.length} registradas`, `${meds.length} listed`)}
                    </p>
                  </div>
                  <div className="p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/45">
                      {isDoctor
                        ? t("Citas realizadas", "Completed visits")
                        : t("Participaciones", "Participations")}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#261C14]">
                      {isDoctor ? report.recentVisits.length : totalParticipationCount}
                    </p>
                    <p className="text-[11px] text-[#261C14]/50">
                      {isDoctor
                        ? t("En estos 15 días", "In these 15 days")
                        : t("Recursos y sesiones", "Resources & sessions")}
                    </p>
                  </div>
                </div>
              </section>

              {/* 4. SECCIÓN ESPECÍFICA SEGÚN DESTINATARIO */}
              {!isDoctor ? (
                <>
                  {/* BLOQUE DESTACADO PARA EL SANADOR: EN QUÉ HA PARTICIPADO */}
                  <section className="rounded-2xl border border-[#E8809A]/30 bg-gradient-to-br from-[#FFF6F8] to-[#FFFCFA] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#9E2A47]">
                        4. {t("En qué ha participado la paciente (15 días)", "What the patient has participated in (15 days)")}
                      </h3>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#9E2A47] ring-1 ring-[#E8809A]/25">
                        {totalParticipationCount} {t("en total", "total")}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {participationAreas.map((area) => {
                        const active = area.count > 0;
                        return (
                          <div
                            key={area.key}
                            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition ${
                              active
                                ? "bg-white font-bold text-[#261C14] shadow-2xs ring-1 ring-[#D85678]/35"
                                : "bg-white/60 text-[#261C14]/45 ring-1 ring-[#261C14]/6"
                            }`}
                          >
                            <span className="truncate pr-2">{area.label}</span>
                            <span
                              className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-extrabold ${
                                active
                                  ? "bg-[#FCECEE] text-[#9E2A47]"
                                  : "bg-[#FAF7F2] text-[#261C14]/40"
                              }`}
                            >
                              {area.count}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {(report.resourcesUsed.length > 0 || report.circlesJoined.length > 0) && (
                      <div className="mt-3.5 border-t border-[#E8809A]/20 pt-3">
                        <p className="text-[11px] font-semibold text-[#9E2A47]/80">
                          {t("Detalle de actividades realizadas:", "Completed & practiced items:")}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-[#261C14]/85">
                          {report.resourcesUsed.map((r, i) => (
                            <li key={`r-${i}`}>
                              • <strong>{r.kind}:</strong> {r.title}
                            </li>
                          ))}
                          {report.circlesJoined.map((c, i) => (
                            <li key={`c-${i}`}>
                              • <strong>{t("Círculo de sanación:", "Healing circle:")}</strong> {c.title} ({c.date})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>

                  {/* 5. SUPLEMENTOS Y EVOLUCIÓN DE SANADORES */}
                  {supplements.length > 0 && (
                    <section>
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                        5. {t("Suplementos registrados", "Registered supplements")}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-[#261C14]/10 p-3.5 text-xs">
                        {supplements.map((s, i) => (
                          <span
                            key={s.id ?? i}
                            className="rounded-full bg-[#FAF7F2] px-3 py-1 font-semibold text-[#261C14]"
                          >
                            {s.nombre}
                            {s.dosis ? ` · ${s.dosis}` : ""}
                          </span>
                        ))}
                      </div>
                    </section>
                  )}

                  <section>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                      {supplements.length > 0 ? "6." : "5."}{" "}
                      {t(
                        "Sesiones con sanadores, transcripciones y evolución",
                        "Healer sessions, transcripts & follow-up"
                      )}
                    </h3>
                    {report.healerNotes.length === 0 ? (
                      <p className="mt-2 text-xs italic text-[#261C14]/45">
                        {t("Sin evoluciones de sanadores registradas aún.", "No healer notes recorded yet.")}
                      </p>
                    ) : (
                      <div className="mt-2 divide-y divide-[#261C14]/8 rounded-xl border border-[#261C14]/10">
                        {report.healerNotes.slice(0, 4).map((h, i) => (
                          <div key={i} className="p-3.5 text-xs">
                            <div className="flex justify-between gap-2 font-bold text-[#261C14]">
                              <span>{h.healer}</span>
                              <span className="font-normal text-[#261C14]/50">{h.date}</span>
                            </div>
                            {(h.observed || h.notes) && (
                              <p className="mt-1 leading-relaxed text-[#261C14]/80">{h.observed || h.notes}</p>
                            )}
                            {h.advised && (
                              <p className="mt-1 font-semibold text-[#9E2A47]">
                                {t("Recomendación:", "Recommendation:")} {h.advised}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </>
              ) : (
                <>
                  {/* 4. MEDICACIÓN ACTIVA (SOLO INFORME MÉDICO) */}
                  <section>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                      4. {t("Esquema de medicación activa", "Active medications")}
                    </h3>
                    {meds.length === 0 ? (
                      <p className="mt-2 text-xs italic text-[#261C14]/45">
                        {t("Sin medicamentos registrados.", "No medications recorded.")}
                      </p>
                    ) : (
                      <div className="mt-2 overflow-hidden rounded-xl border border-[#261C14]/10">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="bg-[#FAF7F2] text-[10px] uppercase tracking-wider text-[#261C14]/55">
                            <tr>
                              <th className="px-3.5 py-2 font-bold">{t("Medicamento", "Medication")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Dosis", "Dose")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Horario", "Schedule")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Indicaciones", "Notes")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#261C14]/8">
                            {meds.map((m, idx) => (
                              <tr key={m.id ?? idx}>
                                <td className="px-3.5 py-2 font-bold text-[#261C14]">{m.nombre}</td>
                                <td className="px-3.5 py-2 text-[#261C14]/80">{m.dosis || "-"}</td>
                                <td className="px-3.5 py-2 text-[#261C14]/80">{m.horario || "-"}</td>
                                <td className="px-3.5 py-2 text-[#261C14]/65">{m.indicaciones || "-"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* 5. CONSULTAS REALIZADAS, SÍNTOMAS Y ESTUDIOS (MÉDICO) */}
                  <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                        5. {t("Citas realizadas y síntomas", "Completed visits & symptoms")}
                      </h3>
                      <div className="mt-2 rounded-xl border border-[#261C14]/10 p-3.5 text-xs space-y-2">
                        {report.recentVisits.length === 0 ? (
                          <p className="italic text-[#261C14]/45">
                            {t("Sin consultas previas registradas.", "No prior visits recorded.")}
                          </p>
                        ) : (
                          <ul className="space-y-1 text-[#261C14]/85">
                            {report.recentVisits.map((v, i) => (
                              <li key={i}>
                                • <strong>{v.fecha}:</strong> {v.titulo}
                                {v.lugar ? ` (${v.lugar})` : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                        {report.topSymptoms.length > 0 && (
                          <p className="border-t border-[#261C14]/8 pt-2 text-[#261C14]/80">
                            <strong>{t("Síntomas reportados:", "Reported symptoms:")}</strong>{" "}
                            {report.topSymptoms.map((s) => `${s.name} (${s.count}x)`).join(", ")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                        6. {t("Estudios y archivos clínicos", "Clinical files & studies")}
                      </h3>
                      <div className="mt-2 rounded-xl border border-[#261C14]/10 p-3.5 text-xs space-y-2">
                        {report.documentInsights.length === 0 ? (
                          <p className="italic text-[#261C14]/45">
                            {t("Sin estudios adjuntos.", "No attached studies.")}
                          </p>
                        ) : (
                          report.documentInsights.slice(0, 3).map((d, idx) => (
                            <div key={idx} className={idx > 0 ? "border-t border-[#261C14]/8 pt-2" : ""}>
                              <p className="font-bold text-[#261C14]">
                                [{d.fecha || "-"}] {d.titulo}
                              </p>
                              {d.resumen && (
                                <p className="mt-0.5 leading-relaxed text-[#261C14]/70">{d.resumen}</p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </section>
                </>
              )}

              {/* NOTAS RECIENTES DE LA PACIENTE (SI EXISTEN) */}
              {recentTimeline.length > 0 && (
                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                    {t("Notas registradas por la paciente / cuidador", "Notes logged by patient / caregiver")}
                  </h3>
                  <ul className="mt-2 space-y-1.5 rounded-xl border border-[#261C14]/10 p-3.5 text-xs text-[#261C14]/85">
                    {recentTimeline.slice(0, 4).map((item, idx) => (
                      <li key={item.id ?? idx}>
                        • <strong>[{item.fecha}] {item.titulo}</strong>
                        {item.detalle ? ` — ${item.detalle}` : ""}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* PUNTOS SUGERIDOS PARA LA REVISIÓN */}
              <section className="border-t border-[#261C14]/10 pt-4">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#261C14]/50">
                  {isDoctor
                    ? t("Preguntas sugeridas para la consulta médica", "Suggested questions for the medical visit")
                    : t("Enfoque sugerido para la sesión", "Suggested session focus")}
                </h3>
                <ol className="mt-2 space-y-1 text-xs leading-relaxed text-[#261C14]/85">
                  {suggestedQuestions.map((q, i) => (
                    <li key={i}>
                      <strong>{i + 1}.</strong> {q}
                    </li>
                  ))}
                </ol>
              </section>
            </div>
          </article>
        </div>

        {/* Consentimiento explícito + Pie de acciones */}
        <div className="space-y-2.5 border-t border-[#261C14]/8 bg-white px-4 py-3 sm:px-6">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#FAF7F2] px-3 py-2 text-[11px] leading-snug text-[#261C14]/80 ring-1 ring-[#261C14]/10">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#239BA2]"
            />
            <span>
              {t(
                "Confirmo que deseo compartir o descargar este resumen bajo mi propia autorización. Entiendo que es una herramienta personal de organización y bienestar que no sustituye una historia clínica oficial ni criterio médico.",
                "I confirm that I authorize sharing or downloading this summary. I understand it is a personal organization and wellness tool and does not replace an official medical record or medical advice."
              )}
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[#261C14]/50">
              {t(
                "Love Heals Effect · Tus datos son privados y tú decides cuándo compartirlos.",
                "Love Heals Effect · Your data is private and you control when to share it."
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/10 hover:bg-white"
              >
                <Copy className="h-3.5 w-3.5" />
                {t("Copiar texto", "Copy text")}
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/10 hover:bg-white"
              >
                <Share2 className="h-3.5 w-3.5" />
                {t("Compartir", "Share")}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
