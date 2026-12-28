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

interface PonoSessionsConsolidationView {
  workedAndProgress: string;
  areasToImprove: string;
  integratedRecommendations: string;
  notesDigest?: string;
}

interface PonoSynthesisView {
  executiveSummary: string;
  comparisonWithPrevious: string;
  keyHighlights: string[];
  suggestedQuestions: string[];
  sessionsConsolidation?: PonoSessionsConsolidationView;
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

  const isDoctor = audience === "medico";
  const recentTimeline = isDoctor ? report.clinicalEntries : report.holisticEntries;
  const clinicalDocs = report.medicalDocuments;
  const todayStr = new Date().toLocaleDateString(isEs ? "es-ES" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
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
      `${t("Periodo (30 días)", "30-day window")}: ${report.windowStart} a ${report.windowEnd} · ${t("Emitido", "Issued")}: ${todayStr}`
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
        lines.push(`2. ${t("SÍNTESIS CLÍNICA MENSUAL (PONO)", "30-DAY CLINICAL SYNTHESIS (PONO)")}`);
        lines.push(aiSynthesis.executiveSummary);
        if (aiSynthesis.comparisonWithPrevious) {
          lines.push(
            `${t("Comparación con los 30 días anteriores", "Comparison vs. prior 30 days")}: ${aiSynthesis.comparisonWithPrevious}`
          );
        }
        lines.push("");
      }

      lines.push(`3. ${t("INDICADORES CLÍNICOS (30 DÍAS)", "CLINICAL INDICATORS (30 DAYS)")}`);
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
      if (clinicalDocs.length > 0) {
        lines.push("");
        lines.push(`5. ${t("EXÁMENES Y DOCUMENTACIÓN CLÍNICA", "EXAMS & CLINICAL DOCUMENTS")}`);
        clinicalDocs.forEach((d) => {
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
            `${t("Evolución frente a los 30 días anteriores", "Progress vs. prior 30 days")}: ${aiSynthesis.comparisonWithPrevious}`
          );
        }
        lines.push("");
      }

      lines.push(`3. ${t("BIENESTAR DIARIO (30 DÍAS)", "DAILY WELLBEING (30 DAYS)")}`);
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

      const sc = aiSynthesis?.sessionsConsolidation;
      if (sc) {
        lines.push(`5. ${t("SÍNTESIS DE ENCUENTROS Y RECOMENDACIONES (30 DÍAS · PONO)", "CONSOLIDATED SESSIONS & RECOMMENDATIONS (30 DAYS · PONO)")}`);
        if (sc.workedAndProgress) {
          lines.push(`- ${t("Qué se trabajó y avances del mes", "Focus & progress this month")}: ${sc.workedAndProgress}`);
        }
        if (sc.areasToImprove) {
          lines.push(`- ${t("Aspectos por fortalecer", "Areas to strengthen")}: ${sc.areasToImprove}`);
        }
        if (sc.integratedRecommendations) {
          lines.push(`- ${t("Recomendaciones integradas", "Integrated recommendations")}: ${sc.integratedRecommendations}`);
        }
        if (sc.notesDigest) {
          lines.push(`- ${t("Síntesis de notas personales y familiares", "Personal & family notes digest")}: ${sc.notesDigest}`);
        }
        lines.push("");
      } else if (report.healerNotes.length > 0) {
        lines.push(`5. ${t("RESUMEN DE ENCUENTROS CON SANADORES (30 DÍAS)", "HEALER SESSIONS SUMMARY (30 DAYS)")}`);
        lines.push(`- ${t(`Se registraron ${report.healerNotes.length} encuentro(s) en los últimos 30 días.`, `${report.healerNotes.length} session(s) recorded in the past 30 days.`)}`);
        lines.push("");
      }

      if (supplements.length > 0) {
        lines.push(`6. ${t("SUPLEMENTOS REGISTRADOS", "REGISTERED SUPPLEMENTS")}`);
        supplements.forEach((s) => {
          lines.push(`- ${s.nombre}${s.dosis ? ` · ${s.dosis}` : ""}`);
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
            t("Participación de la paciente en estos 30 días", "Patient participation in these 30 days")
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
      isDoctor && clinicalDocs.length > 0
        ? `<h2>${escapeHtml(t("Estudios y documentos clínicos", "Clinical studies & documents"))}</h2><ul>${clinicalDocs
            .map(
              (d) =>
                `<li><strong>[${escapeHtml(d.fecha || "-")}] ${escapeHtml(d.titulo)}</strong> (${escapeHtml(
                  d.tipo
                )})${d.resumen ? ` — <span class="muted">${escapeHtml(d.resumen)}</span>` : ""}</li>`
            )
            .join("")}</ul>`
        : "";

    const scPrint = aiSynthesis?.sessionsConsolidation;
    const healerPrintHtml =
      !isDoctor
        ? `<h2>${escapeHtml(
            t("Síntesis de encuentros y recomendaciones del mes (PONO)", "Monthly sessions & recommendations synthesis (PONO)")
          )}</h2>${
            scPrint
              ? `<div class="summary-box">
                  ${scPrint.workedAndProgress ? `<p><strong>${escapeHtml(t("Qué se trabajó y avances del mes:", "Focus & progress this month:"))}</strong> ${escapeHtml(scPrint.workedAndProgress)}</p>` : ""}
                  ${scPrint.areasToImprove ? `<p style="margin-top:6px;"><strong>${escapeHtml(t("Aspectos por fortalecer:", "Areas to strengthen:"))}</strong> ${escapeHtml(scPrint.areasToImprove)}</p>` : ""}
                  ${scPrint.integratedRecommendations ? `<p style="margin-top:6px;"><strong>${escapeHtml(t("Recomendaciones integradas:", "Integrated recommendations:"))}</strong> ${escapeHtml(scPrint.integratedRecommendations)}</p>` : ""}
                  ${scPrint.notesDigest ? `<p style="margin-top:6px;" class="muted"><strong>${escapeHtml(t("Notas personales y familiares:", "Personal & family notes:"))}</strong> ${escapeHtml(scPrint.notesDigest)}</p>` : ""}
                </div>`
              : `<p class="muted">${escapeHtml(
                  t("No hay resúmenes de encuentros en los últimos 30 días.", "No session summaries recorded in the past 30 days.")
                )}</p>`
          }`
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

    const metricsPrintHtml = isDoctor
      ? `<table class="grid-table">
          <tr>
            <td><div class="k-label">${escapeHtml(t("Consultas cumplidas", "Completed visits"))}</div><div class="k-val">${escapeHtml(String(report.recentVisits.length))}</div></td>
            <td><div class="k-label">${escapeHtml(t("Medicación activa", "Active meds"))}</div><div class="k-val">${escapeHtml(String(meds.length))}</div></td>
            <td><div class="k-label">${escapeHtml(t("Adherencia terapéutica", "Medication adherence"))}</div><div class="k-val">${escapeHtml(report.medAdherencePct !== null ? `${report.medAdherencePct}%` : t("Sin registro", "N/A"))}</div></td>
            <td><div class="k-label">${escapeHtml(t("Documentos clínicos", "Clinical files"))}</div><div class="k-val">${escapeHtml(String(clinicalDocs.length))}</div></td>
          </tr>
        </table>`
      : `<table class="grid-table">
          <tr>
            <td><div class="k-label">${escapeHtml(t("Estado emocional", "Emotional state"))}</div><div class="k-val">${escapeHtml(report.topMoods[0] ? `${report.topMoods[0].label} (${report.topMoods[0].count}d)` : t("Sin registro", "Not logged"))}</div></td>
            <td><div class="k-label">${escapeHtml(t("Hidratación media", "Average hydration"))}</div><div class="k-val">${escapeHtml(report.avgWater !== null ? `${report.avgWater}/8 ${t("vasos", "glasses")} (${formatearLitros(report.avgWater)})` : t("Sin registro", "Not logged"))}</div></td>
            <td><div class="k-label">${escapeHtml(t("Días registrados", "Days logged"))}</div><div class="k-val">${escapeHtml(`${report.daysLogged} / 30`)}</div></td>
            <td><div class="k-label">${escapeHtml(t("Prácticas y sesiones", "Practices & sessions"))}</div><div class="k-val">${escapeHtml(String(totalParticipationCount))}</div></td>
          </tr>
        </table>`;

    win.document.write(`<!DOCTYPE html>
<html lang="${isEs ? "es" : "en"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(patientName)} · Love Heals Effect</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400&family=Lora:ital,wght@0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
<style>
  body { font-family: "Lato", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #1E192B; margin: 40px 44px; line-height: 1.55; font-size: 12.5px; background: #fff; }
  .top-band { border-top: 3px solid #4c0eb3; border-bottom: 1.5px solid #1E192B; padding: 12px 0; display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 16px; }
  .logo-img { height: 28px; width: auto; object-fit: contain; margin-bottom: 6px; display: block; }
  .brand { font-family: "Lato", sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #4c0eb3; }
  h1 { font-family: "Lora", Georgia, serif; font-size: 19px; margin: 4px 0 0; color: #1E192B; letter-spacing: 0.01em; text-transform: uppercase; }
  h2 { font-family: "Lora", Georgia, serif; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: #4c0eb3; margin-top: 18px; margin-bottom: 7px; border-bottom: 1px solid #D8D2E8; padding-bottom: 3px; }
  .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 14px; font-family: "Lato", sans-serif; font-size: 11.5px; }
  .meta-table td { border: 1px solid #DDD8EC; padding: 6px 10px; }
  .meta-k { font-weight: 700; color: #4c0eb3; text-transform: uppercase; font-size: 9.5px; letter-spacing: 0.06em; width: 18%; background: #F7F5FC; }
  .alert { border: 1px solid #ec3657; border-left: 4px solid #ec3657; background: #FDECEF; padding: 8px 12px; margin: 12px 0; font-size: 12px; }
  .synth { border-left: 3px solid ${isDoctor ? "#0e32f0" : "#ec3657"}; background: ${isDoctor ? "#F5F7FF" : "#FDF5F7"}; padding: 10px 14px; margin: 10px 0; }
  .grid-table { width: 100%; border-collapse: collapse; margin: 10px 0; font-family: "Lato", sans-serif; }
  .grid-table td { width: 25%; border: 1px solid #DDD8EC; padding: 8px 10px; vertical-align: top; }
  .k-label { font-size: 9.5px; text-transform: uppercase; color: #5B5370; font-weight: 700; letter-spacing: 0.04em; }
  .k-val { font-size: 13px; font-weight: 700; color: #1E192B; margin-top: 3px; }
  .highlight-box { border: 1px solid #DDD8EC; padding: 11px 14px; margin: 12px 0; }
  .section-kicker { font-family: "Lato", sans-serif; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #4c0eb3; margin-bottom: 8px; }
  .part-grid { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-family: "Lato", sans-serif; }
  .part-grid td { border: 1px solid #DDD8EC; padding: 6px; text-align: center; background: #fff; }
  .part-grid td.active { background: #F3EEFC; border-color: #4c0eb3; }
  .p-num { font-size: 14px; font-weight: 800; color: #1E192B; }
  .p-lbl { font-size: 9.5px; color: #5B5370; font-weight: 600; }
  .data-table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 11.5px; font-family: "Lato", sans-serif; }
  .data-table th, .data-table td { border: 1px solid #DDD8EC; padding: 6px 8px; text-align: left; }
  .data-table th { background: #F3EEFC; font-size: 9.5px; text-transform: uppercase; color: #4c0eb3; letter-spacing: 0.05em; }
  .muted { color: #5B5370; }
  .footer { margin-top: 26px; padding-top: 10px; border-top: 1px solid #DDD8EC; font-family: "Lato", sans-serif; font-size: 10px; color: #6B637D; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="top-band">
    <div>
      <img src="${typeof window !== "undefined" ? window.location.origin : ""}/img/logo-horizontal-purple.png" alt="Love Heals Effect" class="logo-img" />
      <div class="brand">${escapeHtml(
        isDoctor
          ? t("INFORME CLÍNICO DE SEGUIMIENTO", "CLINICAL FOLLOW-UP REPORT")
          : t("INFORME DE SANACIÓN HOLÍSTICA Y BIENESTAR", "HOLISTIC HEALING & WELLNESS REPORT")
      )}</div>
      <h1>${escapeHtml(isDoctor ? t("Informe Médico", "Medical Report") : t("Informe de Sanación Holística", "Holistic Healing Report"))}</h1>
    </div>
    <div style="text-align:right;font-size:11px;color:#5B5370;">
      <div><strong>${escapeHtml(t("Emisión", "Issued"))}:</strong> ${escapeHtml(todayStr)}</div>
    </div>
  </div>
  <table class="meta-table">
    <tr>
      <td class="meta-k">${escapeHtml(t("Paciente", "Patient"))}</td>
      <td><strong>${escapeHtml(patientName)}</strong></td>
      <td class="meta-k">${escapeHtml(t("Etapa", "Stage"))}</td>
      <td>${escapeHtml(stageLabel)}</td>
    </tr>
    <tr>
      <td class="meta-k">${escapeHtml(t("Periodo", "Period"))}</td>
      <td>${escapeHtml(report.windowStart)} — ${escapeHtml(report.windowEnd)}</td>
      <td class="meta-k">${escapeHtml(t("Fuente", "Source"))}</td>
      <td>${escapeHtml(isDoctor ? t("Registros médicos y documentos externos", "Medical records & external files") : t("Actividad y acompañamiento en plataforma", "Platform activity & guidance"))}</td>
    </tr>
  </table>
  ${
    isDoctor && ficha.alergias
      ? `<div class="alert"><strong>${escapeHtml(t("Alergias y precauciones:", "Allergies & cautions:"))}</strong> ${escapeHtml(ficha.alergias)}</div>`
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
          <div class="k-label">${escapeHtml(t("Síntesis ejecutiva (30 días)", "30-day executive synthesis"))}</div>
          <p style="margin:6px 0;">${escapeHtml(aiSynthesis.executiveSummary)}</p>
          ${
            aiSynthesis.comparisonWithPrevious
              ? `<div class="muted" style="font-size:11.5px;border-top:1px solid #e0dad2;padding-top:6px;margin-top:6px;"><strong>${escapeHtml(
                  t("Comparativa mensual:", "30-day comparison:")
                )}</strong> ${escapeHtml(aiSynthesis.comparisonWithPrevious)}</div>`
              : ""
          }
        </div>`
      : ""
  }
  ${metricsPrintHtml}
  ${participationPrintHtml}
  ${isDoctor ? `<h2>${escapeHtml(t("Medicación activa", "Active medications"))}</h2>${medsTableHtml}` : supplementsPrintHtml}
  ${docsPrintHtml}
  ${healerPrintHtml}
  <h2>${escapeHtml(t("Puntos sugeridos para revisar", "Suggested points to review"))}</h2>
  <ol>${suggestedQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ol>
  <div class="footer">
    <span>Love Heals Effect · ${escapeHtml(t("Documento informativo generado por la paciente", "Patient-generated informational document"))}</span>
    <span>${escapeHtml(t("No sustituye historia clínica oficial ni criterio médico", "Does not replace official medical records or care"))}</span>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#1E192B]/50 p-2.5 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] bg-[#FAF8F5] shadow-2xl ring-1 ring-[#1E192B]/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior sencilla de herramientas */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E192B]/8 bg-white px-4 py-3 sm:px-6">
          <div className="inline-flex rounded-full bg-[#FAF8F5] p-1 ring-1 ring-[#1E192B]/8">
            <button
              type="button"
              onClick={() => onChangeAudience("medico")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                isDoctor ? "bg-[#0e32f0] text-white shadow-2xs" : "text-[#1E192B]/65 hover:text-[#1E192B]"
              }`}
            >
              <Stethoscope className="h-3.5 w-3.5" />
              {t("Informe médico", "Medical report")}
            </button>
            <button
              type="button"
              onClick={() => onChangeAudience("sanador")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                !isDoctor ? "bg-[#ec3657] text-white shadow-2xs" : "text-[#1E192B]/65 hover:text-[#1E192B]"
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3 py-1.5 text-[11px] font-bold text-[#1E192B]/75 ring-1 ring-[#1E192B]/10 transition hover:bg-white disabled:opacity-60"
            >
              <RefreshCw className={`h-3 w-3 ${loadingAi ? "animate-spin" : ""}`} />
              {loadingAi ? t("Redactando…", "Drafting…") : t("Actualizar con IA", "Refresh AI")}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:brightness-105 ${
                isDoctor ? "bg-[#0e32f0]" : "bg-[#ec3657]"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("PDF / Imprimir", "PDF / Print")}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Cerrar", "Close")}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 hover:text-[#c42342]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* HOJA DOCUMENTAL FORMAL */}
        <div className="flex-1 overflow-y-auto bg-[#EFECE6] p-3.5 sm:p-6">
          <article className="mx-auto rounded-lg border border-[#D8D2C9] bg-white p-6 shadow-sm sm:p-9">
            {/* Membrete formal estilo documento clínico / institucional con logotipo horizontal */}
            <header className="border-b-2 border-[#4c0eb3] pb-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <img
                    src="/img/logo-horizontal-purple.png"
                    alt="Love Heals Effect"
                    className="mb-2 h-7 w-auto object-contain"
                  />
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#4c0eb3]">
                    {isDoctor
                      ? t("Documento Clínico Informativo", "Informational Clinical Document")
                      : t("Informe de Bienestar y Sanación Holística", "Holistic Healing & Wellness Report")}
                  </p>
                  <h2 className="mt-1 font-serif text-xl font-bold uppercase tracking-wide text-[#1E192B] sm:text-2xl">
                    {isDoctor
                      ? t("Informe Médico de Seguimiento", "Medical Follow-Up Report")
                      : t("Informe de Sanación Holística", "Holistic Healing Report")}
                  </h2>
                </div>
                <p className="text-xs text-[#1E192B]/70">
                  <span className="font-semibold">{t("Fecha de emisión:", "Issue date:")}</span>{" "}
                  {todayStr}
                </p>
              </div>

              {/* Ficha técnica de identificación en tabla formal */}
              <div className="mt-4 grid grid-cols-1 divide-y divide-[#1E192B]/12 border border-[#1E192B]/15 text-xs sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <div className="space-y-1.5 p-3">
                  <p>
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#1E192B]/55">
                      {t("Paciente:", "Patient:")}
                    </span>{" "}
                    <strong className="text-[#1E192B]">{patientName}</strong>
                  </p>
                  <p>
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#1E192B]/55">
                      {t("Etapa actual:", "Current stage:")}
                    </span>{" "}
                    <span className="text-[#1E192B]">{stageLabel}</span>
                  </p>
                </div>
                <div className="space-y-1.5 p-3">
                  <p>
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#1E192B]/55">
                      {t("Periodo evaluado:", "Evaluated period:")}
                    </span>{" "}
                    <span className="text-[#1E192B]">
                      {report.windowStart} — {report.windowEnd}
                    </span>
                  </p>
                  <p>
                    <span className="font-bold uppercase tracking-wider text-[10px] text-[#1E192B]/55">
                      {t("Fuente principal:", "Primary source:")}
                    </span>{" "}
                    <span className="text-[#1E192B]">
                      {isDoctor
                        ? t("Historial médico y documentos clínicos", "Medical history & clinical documents")
                        : t("Hábitos, prácticas y sesiones en plataforma", "Platform habits, practices & sessions")}
                    </span>
                  </p>
                </div>
              </div>

              {isDoctor && ficha.alergias && (
                <div className="mt-3 flex items-start gap-2 border border-[#4c0eb3]/35 border-l-4 border-l-[#4c0eb3] bg-[#FFF8F9] px-3.5 py-2 text-xs text-[#1E192B]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#4c0eb3]" />
                  <p>
                    <strong className="font-bold text-[#c42342]">
                      {t("Alergias y precauciones:", "Allergies & cautions:")}
                    </strong>{" "}
                    {ficha.alergias}
                  </p>
                </div>
              )}
            </header>

            <div className="mt-6 space-y-6 text-sm text-[#1E192B]">
              {/* 1. CONTEXTO DIFERENCIADO SEGÚN DESTINATARIO */}
              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                  1.{" "}
                  {isDoctor
                    ? t("Diagnóstico e historial clínico", "Diagnosis & clinical history")
                    : t("Proceso holístico y alimentación consciente", "Holistic process & mindful nutrition")}
                </h3>
                <div className="mt-2 rounded-xl bg-[#FAF8F5]/70 px-4 py-3 text-xs leading-relaxed text-[#1E192B]/85 sm:text-[13px]">
                  {isDoctor ? (
                    ficha.historia_medica ? (
                      <p>{ficha.historia_medica}</p>
                    ) : (
                      <p className="italic text-[#1E192B]/45">
                        {t(
                          "Aún no se ha completado la descripción del diagnóstico en la ficha.",
                          "Diagnosis description has not been filled in yet."
                        )}
                      </p>
                    )
                  ) : (
                    <>
                      <p>
                        <strong className="text-[#c42342]">
                          {t("Etapa actual de acompañamiento:", "Current support stage:")}
                        </strong>{" "}
                        {stageLabel}
                      </p>
                      {ficha.datos_nutricionales ? (
                        <p className="mt-1.5 text-xs text-[#1E192B]/80">
                          <strong className="text-[#4c0eb3]">
                            {t("Alimentación consciente:", "Mindful nutrition:")}
                          </strong>{" "}
                          {ficha.datos_nutricionales}
                        </p>
                      ) : (
                        <p className="mt-1 italic text-[#1E192B]/45">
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
                  <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                    <Sparkles className={`h-3.5 w-3.5 ${isDoctor ? "text-[#0e32f0]" : "text-[#ec3657]"}`} />
                    2. {t("Síntesis de estos 30 días (PONO)", "30-day synthesis (PONO)")}
                  </h3>
                  {aiSynthesis?.source === "gemini-api" && (
                    <span className="text-[10px] font-semibold text-[#1E192B]/45">
                      {t("Redactado con PONO IA", "Drafted by PONO AI")}
                    </span>
                  )}
                </div>

                <div
                  className={`mt-2 rounded-xl border p-4 ${
                    isDoctor
                      ? "border-[#0e32f0]/20 bg-[#F6FBFA]"
                      : "border-[#ec3657]/25 bg-[#FFF9FA]"
                  }`}
                >
                  {loadingAi && !aiSynthesis ? (
                    <p className="text-xs text-[#1E192B]/55">
                      {t(
                        "Redactando resumen de la paciente y comparando con el mes anterior…",
                        "Drafting patient summary and comparing with the prior 30 days…"
                      )}
                    </p>
                  ) : aiSynthesis ? (
                    <div className="space-y-3">
                      <p className="text-xs leading-relaxed text-[#1E192B]/90 sm:text-[13.5px]">
                        {aiSynthesis.executiveSummary}
                      </p>
                      <div className="border-t border-[#1E192B]/8 pt-2.5 text-xs text-[#1E192B]/75">
                        <strong className={isDoctor ? "text-[#4c0eb3]" : "text-[#c42342]"}>
                          {t("Evolución frente a los 30 días anteriores:", "Progress vs. previous 30 days:")}
                        </strong>{" "}
                        {aiSynthesis.comparisonWithPrevious}
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* 3. INDICADORES DIFERENCIADOS POR DESTINATARIO (15 DÍAS) */}
              <section>
                <h3 className="border-b border-[#1E192B]/15 pb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/70">
                  3.{" "}
                  {isDoctor
                    ? t("Resumen cuantitativo clínico (30 días)", "Quantitative clinical summary (30 days)")
                    : t("Resumen de hábitos y bienestar (30 días)", "Habits & wellness summary (30 days)")}
                </h3>
                {isDoctor ? (
                  <div className="mt-2 grid grid-cols-2 divide-y divide-[#1E192B]/12 border border-[#1E192B]/15 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Consultas cumplidas", "Completed visits")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {report.recentVisits.length}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("En últimos 30 días", "In past 30 days")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Medicación activa", "Active medications")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {meds.length}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("Fármacos registrados", "Listed prescriptions")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Adherencia tomas", "Dose adherence")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {report.medAdherencePct !== null
                          ? `${report.medAdherencePct}%`
                          : t("Sin registro", "Not logged")}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("Cumplimiento registrado", "Logged compliance")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Documentos clínicos", "Clinical files")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {clinicalDocs.length}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("Estudios adjuntos", "Attached studies")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 grid grid-cols-2 divide-y divide-[#1E192B]/12 border border-[#1E192B]/15 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Estado predominante", "Predominant state")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {report.topMoods[0]?.label || t("Sin registro", "Not logged")}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {report.topMoods[0]
                          ? t(`${report.topMoods[0].count} días`, `${report.topMoods[0].count} days`)
                          : t("Sin check-in", "No check-ins")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Hidratación media", "Average hydration")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {report.avgWater !== null
                          ? `${report.avgWater}/8 ${t("vasos", "glasses")}`
                          : t("Sin registro", "Not logged")}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {report.avgWater !== null
                          ? formatearLitros(report.avgWater)
                          : t("Meta: 2.0 L/día", "Goal: 2.0 L/day")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Seguimiento diario", "Daily tracking")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {report.daysLogged} / 30 {t("días", "days")}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("Registros de bienestar", "Wellness logs")}
                      </p>
                    </div>
                    <div className="p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/55">
                        {t("Prácticas y sesiones", "Practices & sessions")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1E192B]">
                        {totalParticipationCount}
                      </p>
                      <p className="text-[11px] text-[#1E192B]/50">
                        {t("Actividad en plataforma", "Platform activity")}
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* 4. SECCIÓN ESPECÍFICA SEGÚN DESTINATARIO */}
              {!isDoctor ? (
                <>
                  {/* BLOQUE DESTACADO PARA EL SANADOR: EN QUÉ HA PARTICIPADO */}
                  <section className="rounded-2xl border border-[#ec3657]/30 bg-gradient-to-br from-[#FFF6F8] to-[#FFFCFA] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#c42342]">
                        4. {t("En qué ha participado la paciente (30 días)", "What the patient has participated in (30 days)")}
                      </h3>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#c42342] ring-1 ring-[#ec3657]/25">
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
                                ? "bg-white font-bold text-[#1E192B] shadow-2xs ring-1 ring-[#ec3657]/35"
                                : "bg-white/60 text-[#1E192B]/45 ring-1 ring-[#1E192B]/6"
                            }`}
                          >
                            <span className="truncate pr-2">{area.label}</span>
                            <span
                              className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-extrabold ${
                                active
                                  ? "bg-[#FDECEF] text-[#c42342]"
                                  : "bg-[#FAF8F5] text-[#1E192B]/40"
                              }`}
                            >
                              {area.count}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {(report.resourcesUsed.length > 0 || report.circlesJoined.length > 0) && (
                      <div className="mt-3.5 border-t border-[#ec3657]/20 pt-3">
                        <p className="text-[11px] font-semibold text-[#c42342]/80">
                          {t("Detalle de actividades realizadas:", "Completed & practiced items:")}
                        </p>
                        <ul className="mt-1.5 space-y-1 text-xs text-[#1E192B]/85">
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

                  <section>
                    <div className="flex items-center justify-between gap-2 border-b border-[#1E192B]/15 pb-1">
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/70">
                        5.{" "}
                        {t(
                          "Síntesis de encuentros y recomendaciones del mes (30 días)",
                          "Monthly sessions & recommendations synthesis (30 days)"
                        )}
                      </h3>
                      {aiSynthesis?.source === "gemini-api" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EFE9FB] px-2 py-0.5 text-[10px] font-bold text-[#5F4B8B]">
                          <Sparkles className="h-2.5 w-2.5" />
                          {t("Redactado con PONO IA", "Written with PONO AI")}
                        </span>
                      )}
                    </div>
                    {loadingAi && !aiSynthesis ? (
                      <div className="mt-2 flex items-center gap-2 border border-[#1E192B]/12 bg-[#FAF8F5]/60 p-3.5 text-xs text-[#1E192B]/65">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#5F4B8B]" />
                        <span>
                          {t(
                            "PONO está consolidando los encuentros, avances y recomendaciones del mes…",
                            "PONO is consolidating this month's sessions, progress, and recommendations…"
                          )}
                        </span>
                      </div>
                    ) : !aiSynthesis?.sessionsConsolidation && report.healerNotes.length === 0 ? (
                      <p className="mt-2 text-xs italic text-[#1E192B]/45">
                        {t(
                          "No hay resúmenes de sesiones registrados en los últimos 30 días.",
                          "No session summaries recorded in the past 30 days."
                        )}
                      </p>
                    ) : aiSynthesis?.sessionsConsolidation ? (
                      <div className="mt-2 space-y-2.5 border border-[#1E192B]/12 bg-[#FAF8F5]/40 p-4 text-xs">
                        {aiSynthesis.sessionsConsolidation.workedAndProgress && (
                          <p className="leading-relaxed text-[#1E192B]/90">
                            <strong className="text-[#4c0eb3]">
                              {t("Qué se trabajó y avances del mes:", "Focus & progress this month:")}
                            </strong>{" "}
                            {aiSynthesis.sessionsConsolidation.workedAndProgress}
                          </p>
                        )}
                        {aiSynthesis.sessionsConsolidation.areasToImprove && (
                          <p className="leading-relaxed text-[#1E192B]/85">
                            <strong className="text-[#1E192B]">
                              {t("Aspectos por fortalecer:", "Areas to strengthen:")}
                            </strong>{" "}
                            {aiSynthesis.sessionsConsolidation.areasToImprove}
                          </p>
                        )}
                        {aiSynthesis.sessionsConsolidation.integratedRecommendations && (
                          <p className="leading-relaxed font-medium text-[#c42342]">
                            <strong>{t("Recomendaciones integradas:", "Integrated recommendations:")}</strong>{" "}
                            {aiSynthesis.sessionsConsolidation.integratedRecommendations}
                          </p>
                        )}
                        {aiSynthesis.sessionsConsolidation.notesDigest && (
                          <p className="border-t border-[#1E192B]/10 pt-2 leading-relaxed text-[#1E192B]/75">
                            <strong className="text-[#1E192B]">
                              {t("Síntesis de notas personales y familiares:", "Personal & family notes digest:")}
                            </strong>{" "}
                            {aiSynthesis.sessionsConsolidation.notesDigest}
                          </p>
                        )}
                      </div>
                    ) : null}
                  </section>

                  {supplements.length > 0 && (
                    <section>
                      <h3 className="border-b border-[#1E192B]/15 pb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/70">
                        6. {t("Suplementos registrados", "Registered supplements")}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2 border border-[#1E192B]/12 p-3.5 text-xs">
                        {supplements.map((s, i) => (
                          <span
                            key={s.id ?? i}
                            className="rounded-md bg-[#FAF8F5] px-3 py-1 font-semibold text-[#1E192B]"
                          >
                            {s.nombre}
                            {s.dosis ? ` · ${s.dosis}` : ""}
                          </span>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : (
                <>
                  {/* 4. MEDICACIÓN ACTIVA (SOLO INFORME MÉDICO) */}
                  <section>
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                      4. {t("Esquema de medicación activa", "Active medications")}
                    </h3>
                    {meds.length === 0 ? (
                      <p className="mt-2 text-xs italic text-[#1E192B]/45">
                        {t("Sin medicamentos registrados.", "No medications recorded.")}
                      </p>
                    ) : (
                      <div className="mt-2 overflow-hidden rounded-xl border border-[#1E192B]/10">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="bg-[#FAF8F5] text-[10px] uppercase tracking-wider text-[#1E192B]/55">
                            <tr>
                              <th className="px-3.5 py-2 font-bold">{t("Medicamento", "Medication")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Dosis", "Dose")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Horario", "Schedule")}</th>
                              <th className="px-3.5 py-2 font-bold">{t("Indicaciones", "Notes")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1E192B]/8">
                            {meds.map((m, idx) => (
                              <tr key={m.id ?? idx}>
                                <td className="px-3.5 py-2 font-bold text-[#1E192B]">{m.nombre}</td>
                                <td className="px-3.5 py-2 text-[#1E192B]/80">{m.dosis || "-"}</td>
                                <td className="px-3.5 py-2 text-[#1E192B]/80">{m.horario || "-"}</td>
                                <td className="px-3.5 py-2 text-[#1E192B]/65">{m.indicaciones || "-"}</td>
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
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                        5. {t("Citas realizadas y síntomas", "Completed visits & symptoms")}
                      </h3>
                      <div className="mt-2 rounded-xl border border-[#1E192B]/10 p-3.5 text-xs space-y-2">
                        {report.recentVisits.length === 0 ? (
                          <p className="italic text-[#1E192B]/45">
                            {t("Sin consultas previas registradas.", "No prior visits recorded.")}
                          </p>
                        ) : (
                          <ul className="space-y-1 text-[#1E192B]/85">
                            {report.recentVisits.map((v, i) => (
                              <li key={i}>
                                • <strong>{v.fecha}:</strong> {v.titulo}
                                {v.lugar ? ` (${v.lugar})` : ""}
                              </li>
                            ))}
                          </ul>
                        )}
                        {report.topSymptoms.length > 0 && (
                          <p className="border-t border-[#1E192B]/8 pt-2 text-[#1E192B]/80">
                            <strong>{t("Síntomas reportados:", "Reported symptoms:")}</strong>{" "}
                            {report.topSymptoms.map((s) => `${s.name} (${s.count}x)`).join(", ")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                        6. {t("Estudios y archivos clínicos", "Clinical files & studies")}
                      </h3>
                      <div className="mt-2 rounded-xl border border-[#1E192B]/10 p-3.5 text-xs space-y-2">
                        {clinicalDocs.length === 0 ? (
                          <p className="italic text-[#1E192B]/45">
                            {t("Sin estudios clínicos adjuntos.", "No clinical studies attached.")}
                          </p>
                        ) : (
                          clinicalDocs.slice(0, 4).map((d, idx) => (
                            <div key={idx} className={idx > 0 ? "border-t border-[#1E192B]/8 pt-2" : ""}>
                              <p className="font-bold text-[#1E192B]">
                                [{d.fecha || "-"}] {d.titulo}
                              </p>
                              {d.resumen && (
                                <p className="mt-0.5 leading-relaxed text-[#1E192B]/70">{d.resumen}</p>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </section>
                </>
              )}

              {/* NOTAS RECIENTES FILTRADAS POR DESTINATARIO */}
              {recentTimeline.length > 0 && (isDoctor || !aiSynthesis?.sessionsConsolidation?.notesDigest) && (
                <section>
                  <h3 className="border-b border-[#1E192B]/15 pb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/70">
                    {isDoctor
                      ? t("Registro de eventos clínicos recientes", "Recent clinical event log")
                      : t("Notas personales y de acompañamiento", "Personal & holistic notes")}
                  </h3>
                  <ul className="mt-2 space-y-1.5 border border-[#1E192B]/12 p-3.5 text-xs text-[#1E192B]/85">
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
              <section className="border-t border-[#1E192B]/10 pt-4">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#1E192B]/50">
                  {isDoctor
                    ? t("Preguntas sugeridas para la consulta médica", "Suggested questions for the medical visit")
                    : t("Enfoque sugerido para la sesión", "Suggested session focus")}
                </h3>
                <ol className="mt-2 space-y-1 text-xs leading-relaxed text-[#1E192B]/85">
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
        <div className="space-y-2.5 border-t border-[#1E192B]/8 bg-white px-4 py-3 sm:px-6">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-[#FAF8F5] px-3 py-2 text-[11px] leading-snug text-[#1E192B]/80 ring-1 ring-[#1E192B]/10">
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#0e32f0]"
            />
            <span>
              {t(
                "Confirmo que deseo compartir o descargar este resumen bajo mi propia autorización. Entiendo que es una herramienta personal de organización y bienestar que no sustituye una historia clínica oficial ni criterio médico.",
                "I confirm that I authorize sharing or downloading this summary. I understand it is a personal organization and wellness tool and does not replace an official medical record or medical advice."
              )}
            </span>
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-[#1E192B]/50">
              {t(
                "Love Heals Effect · Tus datos son privados y tú decides cuándo compartirlos.",
                "Love Heals Effect · Your data is private and you control when to share it."
              )}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-[#1E192B]/80 ring-1 ring-[#1E192B]/10 hover:bg-white"
              >
                <Copy className="h-3.5 w-3.5" />
                {t("Copiar texto", "Copy text")}
              </button>
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-bold text-[#1E192B]/80 ring-1 ring-[#1E192B]/10 hover:bg-white"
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
