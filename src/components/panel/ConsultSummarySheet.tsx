"use client";

import React, { useEffect } from "react";
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  Check,
  ClipboardList,
  Copy,
  Droplets,
  FileText,
  HeartPulse,
  Pill,
  Printer,
  Share2,
  Stethoscope,
  X,
} from "lucide-react";
import { STAGES } from "@/components/paciente/types";
import { buildPono15DayReport } from "@/lib/pono-resumen-15d";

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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || !ficha) return null;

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
  const suggestedQuestions = isDoctor ? report.questionsDoctor : report.questionsHealer;

  const totalResourceItems =
    report.resourcesUsed.length + report.circlesJoined.length;

  const buildPlainText = () => {
    const lines: string[] = [];
    lines.push(
      `LOVE HEALS EFFECT · ${
        isDoctor
          ? t("INFORME MÉDICO CONSOLIDADO (ÚLTIMOS 15 DÍAS)", "CONSOLIDATED MEDICAL REPORT (PAST 15 DAYS)")
          : t("INFORME INTEGRATIVO PARA SANADOR (ÚLTIMOS 15 DÍAS)", "INTEGRATIVE HEALER REPORT (PAST 15 DAYS)")
      }`
    );
    lines.push("------------------------------------------------------------");
    lines.push(`${t("Paciente", "Patient")}: ${patientName}`);
    lines.push(`${t("Etapa actual", "Current stage")}: ${stageLabel}`);
    lines.push(
      `${t("Periodo evaluado (15 días)", "15-day period")}: ${report.windowStart} a ${report.windowEnd} (${t("Emitido", "Issued")}: ${todayStr})`
    );
    if (ficha.alergias) {
      lines.push(`${t("Alergias y precauciones", "Allergies & cautions")}: ${ficha.alergias}`);
    }
    lines.push("");

    if (ficha.historia_medica) {
      lines.push(`1. ${t("IDENTIFICACIÓN Y CONTEXTO CLÍNICO", "PATIENT PROFILE & CLINICAL CONTEXT")}`);
      lines.push(ficha.historia_medica);
      if (!isDoctor && ficha.datos_nutricionales) {
        lines.push(`${t("Pauta de alimentación", "Nutrition guidelines")}: ${ficha.datos_nutricionales}`);
      }
      lines.push("");
    }

    lines.push(`2. ${t("RECONTEO CONSOLIDADO DE LOS ÚLTIMOS 15 DÍAS", "CONSOLIDATED 15-DAY RECOUNT")}`);
    lines.push(
      `- ${t("Estado general predominante", "Predominant state")}: ${
        report.topMoods.length > 0
          ? report.topMoods.map((m) => `${m.label} (${m.count} ${t("días", "days")})`).join(", ")
          : t("Sin registros diarios en el periodo", "No daily logs in this period")
      }`
    );
    lines.push(
      `- ${t("Hidratación diaria promedio", "Average daily water")}: ${
        report.avgWater !== null
          ? `${report.avgWater}/8 ${t("vasos/día", "glasses/day")} (${report.waterGoalDays} ${t("días cumpliendo meta >=6", "days meeting >=6 goal")})`
          : t("Sin registros de hidratación", "No water logs")
      }`
    );
    if (report.medAdherencePct !== null) {
      lines.push(
        `- ${t("Cumplimiento de medicación registrada", "Logged medication adherence")}: ${report.medAdherencePct}%`
      );
    }
    if (isDoctor && report.topSymptoms.length > 0) {
      lines.push(
        `- ${t("Síntomas reportados en 15 días", "Symptoms reported in 15 days")}: ${report.topSymptoms
          .map((s) => `${s.name} (${s.count}x)`)
          .join(", ")}`
      );
    }
    lines.push("");

    if (isDoctor) {
      lines.push(`3. ${t("ESQUEMA FARMACOLÓGICO ACTIVO", "ACTIVE MEDICATION REGIMEN")} (${meds.length})`);
      if (meds.length === 0) {
        lines.push(`- ${t("Sin medicamentos registrados", "No medications recorded")}`);
      } else {
        meds.forEach((m) => {
          lines.push(
            `- ${m.nombre}${m.dosis ? ` | ${m.dosis}` : ""}${m.horario ? ` | ${m.horario}` : ""}${
              m.indicaciones ? ` (${m.indicaciones})` : ""
            }`
          );
        });
      }
      if (supplements.length > 0) {
        lines.push(`${t("Suplementos reportados", "Reported supplements")}:`);
        supplements.forEach((s) => {
          lines.push(`- ${s.nombre}${s.dosis ? ` | ${s.dosis}` : ""}${s.horario ? ` | ${s.horario}` : ""}`);
        });
      }
      lines.push("");

      if (report.recentVisits.length > 0) {
        lines.push(`4. ${t("CONSULTAS Y CITAS MÉDICAS REALIZADAS", "COMPLETED MEDICAL VISITS")}`);
        report.recentVisits.forEach((v) => {
          lines.push(`- [${v.fecha}] ${v.titulo}${v.lugar ? ` (${v.lugar})` : ""}`);
        });
        lines.push("");
      }

      if (report.documentInsights.length > 0) {
        lines.push(`5. ${t("LECTURA DE ESTUDIOS Y DOCUMENTOS CLÍNICOS", "CLINICAL DOCUMENTS & LAB SUMMARY")}`);
        report.documentInsights.forEach((d) => {
          lines.push(
            `- [${d.fecha || "-"}] ${d.titulo} (${d.tipo})${d.resumen ? ` -> ${d.resumen}` : ""}`
          );
        });
        lines.push("");
      }
    } else {
      lines.push(`3. ${t("PARTICIPACIÓN EN RECURSOS Y PRÁCTICAS (15 DÍAS)", "RESOURCE & PRACTICE PARTICIPATION (15 DAYS)")}`);
      lines.push(
        `- ${t("Resumen por área", "Summary by category")}: ${t("Meditación/Audio", "Meditation/Audio")} (${report.resourcesSummary.meditacion}), ${t("Libros/Guías", "Books/Guides")} (${report.resourcesSummary.lectura}), ${t("Alimentación", "Nutrition")} (${report.resourcesSummary.alimentacion}), ${t("Movimiento BAM", "BAM Movement")} (${report.resourcesSummary.movimiento}), ${t("Círculos asistidos", "Circles attended")} (${report.circlesJoined.length})`
      );
      report.resourcesUsed.forEach((r) => {
        lines.push(
          `  * ${r.kind}: ${r.title}${r.completed ? ` [${t("Completado", "Completed")}]` : ` [${t("En curso", "In progress")}]`}`
        );
      });
      report.circlesJoined.forEach((c) => {
        lines.push(`  * ${t("Círculo asistido", "Circle attended")}: ${c.title} (${c.date})`);
      });
      lines.push("");

      if (meds.length > 0) {
        lines.push(`4. ${t("MEDICACIÓN DE REFERENCIA", "REFERENCE MEDICATIONS")}`);
        meds.forEach((m) => {
          lines.push(`- ${m.nombre}${m.dosis ? ` (${m.dosis})` : ""}${m.horario ? ` · ${m.horario}` : ""}`);
        });
        lines.push("");
      }
    }

    if (report.healerNotes.length > 0) {
      lines.push(`${t("SEGUIMIENTO Y EVOLUCIÓN DEL SANADOR", "HEALER FOLLOW-UP & PROGRESS")}:`);
      const notesToPrint = isDoctor ? report.healerNotes.slice(0, 1) : report.healerNotes;
      notesToPrint.forEach((h) => {
        lines.push(
          `- [${h.date}] ${h.healer}: ${h.observed || h.notes}${
            h.patterns ? ` | ${t("Patrones", "Patterns")}: ${h.patterns}` : ""
          }${h.advised ? ` | ${t("Plan/Recomendación", "Plan/Advice")}: ${h.advised}` : ""}`
        );
      });
      lines.push("");
    }

    if (recentTimeline.length > 0) {
      lines.push(`${t("REGISTROS DE EVOLUCIÓN (ÚLTIMOS 15 DÍAS)", "EVOLUTION ENTRIES (PAST 15 DAYS)")}:`);
      recentTimeline.forEach((item) => {
        lines.push(`- [${item.fecha}] ${item.titulo}${item.detalle ? `: ${item.detalle}` : ""}`);
      });
      lines.push("");
    }

    lines.push(`${t("PUNTOS SUGERIDOS PARA LA REVISIÓN", "SUGGESTED REVIEW POINTS")}:`);
    suggestedQuestions.forEach((q, idx) => lines.push(`${idx + 1}. ${q}`));

    return lines.join("\n");
  };

  const handleCopy = async () => {
    const text = buildPlainText();
    try {
      await navigator.clipboard.writeText(text);
      onToast(t("Informe copiado al portapapeles", "Report copied to clipboard"));
    } catch {
      onToast(t("No se pudo copiar automáticamente", "Could not copy automatically"));
    }
  };

  const handleShare = async () => {
    const text = buildPlainText();
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Love Heals Effect · ${
            isDoctor
              ? t("Informe Médico (15 días)", "15-Day Medical Report")
              : t("Informe para Sanador (15 días)", "15-Day Healer Report")
          }`,
          text,
        });
        return;
      } catch {
        // Cancelado por usuario
      }
    }
    await handleCopy();
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=880,height=960");
    if (!win) {
      onToast(
        t(
          "Permite ventanas emergentes para imprimir o guardar en PDF",
          "Allow pop-ups to print or save as PDF"
        )
      );
      return;
    }

    const metricsHtml = `
      <table class="grid-table">
        <tr>
          <td>
            <div class="k-label">${escapeHtml(t("Estado predominante (15d)", "Predominant state (15d)"))}</div>
            <div class="k-val">${escapeHtml(
              report.topMoods.length > 0
                ? `${report.topMoods[0].label} (${report.topMoods[0].count}d)`
                : t("Sin registro diario", "No daily logs")
            )}</div>
          </td>
          <td>
            <div class="k-label">${escapeHtml(t("Hidratación promedio", "Average hydration"))}</div>
            <div class="k-val">${escapeHtml(
              report.avgWater !== null
                ? `${report.avgWater} / 8 ${t("vasos/día", "glasses/day")}`
                : t("Sin registro", "Not logged")
            )}</div>
          </td>
          <td>
            <div class="k-label">${escapeHtml(t("Adherencia medicación", "Medication adherence"))}</div>
            <div class="k-val">${escapeHtml(
              report.medAdherencePct !== null ? `${report.medAdherencePct}%` : t("Sin registro", "N/A")
            )}</div>
          </td>
          <td>
            <div class="k-label">${escapeHtml(
              isDoctor ? t("Consultas realizadas", "Completed visits") : t("Recursos practicados", "Resources practiced")
            )}</div>
            <div class="k-val">${escapeHtml(
              isDoctor ? String(report.recentVisits.length) : String(totalResourceItems)
            )}</div>
          </td>
        </tr>
      </table>`;

    const medsHtml =
      meds.length === 0
        ? `<p class="muted">${escapeHtml(t("Sin medicamentos activos registrados.", "No active medications recorded."))}</p>`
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

    const docsHtml =
      isDoctor && report.documentInsights.length > 0
        ? `<h2>${escapeHtml(t("Estudios y Documentos Analizados", "Analyzed Clinical Documents"))}</h2><ul>${report.documentInsights
            .map(
              (d) =>
                `<li><strong>[${escapeHtml(d.fecha || "-")}] ${escapeHtml(d.titulo)}</strong> (${escapeHtml(
                  d.tipo
                )})${d.resumen ? `<br/><span class="muted">${escapeHtml(d.resumen)}</span>` : ""}</li>`
            )
            .join("")}</ul>`
        : "";

    const visitsHtml =
      isDoctor && report.recentVisits.length > 0
        ? `<h2>${escapeHtml(t("Citas Médicas Realizadas", "Completed Medical Visits"))}</h2><ul>${report.recentVisits
            .map(
              (v) =>
                `<li><strong>${escapeHtml(v.fecha)}</strong> — ${escapeHtml(v.titulo)}${
                  v.lugar ? ` (${escapeHtml(v.lugar)})` : ""
                }</li>`
            )
            .join("")}</ul>`
        : "";

    const resourcesHtml = !isDoctor
      ? `<h2>${escapeHtml(t("Participación en Recursos y Prácticas (15 días)", "Resource & Practice Participation (15 days)"))}</h2>
         <p class="muted">${escapeHtml(
           `${t("Meditación/Audio", "Meditation/Audio")}: ${report.resourcesSummary.meditacion} · ${t(
             "Libros/Guías",
             "Books/Guides"
           )}: ${report.resourcesSummary.lectura} · ${t("Alimentación", "Nutrition")}: ${
             report.resourcesSummary.alimentacion
           } · ${t("Movimiento BAM", "BAM Movement")}: ${report.resourcesSummary.movimiento} · ${t(
             "Círculos asistidos",
             "Circles attended"
           )}: ${report.circlesJoined.length}`
         )}</p>
         ${
           totalResourceItems > 0
             ? `<ul>${report.resourcesUsed
                 .map(
                   (r) =>
                     `<li><strong>${escapeHtml(r.kind)}:</strong> ${escapeHtml(r.title)} (${escapeHtml(
                       r.completed ? t("Completado", "Completed") : t("En progreso", "In progress")
                     )})</li>`
                 )
                 .join("")}${report.circlesJoined
                 .map(
                   (c) =>
                     `<li><strong>${escapeHtml(t("Círculo asistido", "Circle attended"))}:</strong> ${escapeHtml(
                       c.title
                     )} (${escapeHtml(c.date)})</li>`
                 )
                 .join("")}</ul>`
             : `<p class="muted">${escapeHtml(
                 t("Sin prácticas registradas en estos 15 días.", "No practices logged in these 15 days.")
               )}</p>`
         }`
      : "";

    const healerHtml =
      report.healerNotes.length > 0
        ? `<h2>${escapeHtml(
            t("Informe de Evolución de Sanadores", "Healer Progress & Continuity Notes")
          )}</h2><ul>${(isDoctor ? report.healerNotes.slice(0, 1) : report.healerNotes)
            .map(
              (h) =>
                `<li><strong>[${escapeHtml(h.date)}] ${escapeHtml(h.healer)}:</strong> ${escapeHtml(
                  h.observed || h.notes
                )}${
                  h.advised
                    ? `<br/><span class="muted">${escapeHtml(t("Recomendación / Plan", "Plan / Advice"))}: ${escapeHtml(
                        h.advised
                      )}</span>`
                    : ""
                }</li>`
            )
            .join("")}</ul>`
        : "";

    const timelineHtml =
      recentTimeline.length > 0
        ? `<h2>${escapeHtml(
            t("Registros de Evolución (Últimos 15 días)", "Evolution Log (Past 15 days)")
          )}</h2><ul>${recentTimeline
            .map(
              (item) =>
                `<li><strong>[${escapeHtml(item.fecha)}] ${escapeHtml(item.titulo)}</strong>${
                  item.detalle ? ` — ${escapeHtml(item.detalle)}` : ""
                }</li>`
            )
            .join("")}</ul>`
        : "";

    const questionsHtml = `<h2>${escapeHtml(
      t("Puntos Sugeridos para la Revisión", "Suggested Review Points")
    )}</h2><ol>${suggestedQuestions.map((q) => `<li>${escapeHtml(q)}</li>`).join("")}</ol>`;

    win.document.write(`<!DOCTYPE html>
<html lang="${isEs ? "es" : "en"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(
      isDoctor ? t("Informe Médico 15 Días", "15-Day Medical Report") : t("Informe Sanador 15 Días", "15-Day Healer Report")
    )} - ${escapeHtml(patientName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1c1917; margin: 36px; line-height: 1.5; font-size: 12.5px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1c1917; padding-bottom: 14px; margin-bottom: 18px; }
  .doc-type { font-size: 10px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #57534e; }
  h1 { font-size: 20px; margin: 4px 0 2px; color: #1c1917; }
  h2 { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #1c1917; margin-top: 18px; margin-bottom: 8px; border-bottom: 1px solid #d6d3d1; padding-bottom: 4px; }
  .meta { font-size: 11.5px; color: #44403c; text-align: right; }
  .alert { background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 8px 12px; margin: 12px 0; font-size: 12px; color: #7f1d1d; }
  .grid-table { width: 100%; border-collapse: collapse; margin: 12px 0; }
  .grid-table td { width: 25%; border: 1px solid #e7e5e4; padding: 8px 10px; background: #fafaf9; vertical-align: top; }
  .k-label { font-size: 10px; text-transform: uppercase; color: #78716c; font-weight: 600; }
  .k-val { font-size: 13px; font-weight: 700; color: #1c1917; margin-top: 2px; }
  .data-table { width: 100%; border-collapse: collapse; margin: 8px 0; font-size: 12px; }
  .data-table th, .data-table td { border: 1px solid #e7e5e4; padding: 6px 8px; text-align: left; }
  .data-table th { background: #f5f5f4; font-size: 10.5px; text-transform: uppercase; color: #57534e; }
  ul, ol { padding-left: 18px; margin: 6px 0; }
  li { margin: 4px 0; }
  .muted { color: #57534e; }
  .footer { margin-top: 28px; padding-top: 10px; border-top: 1px solid #d6d3d1; font-size: 10.5px; color: #78716c; display: flex; justify-content: space-between; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="doc-type">LOVE HEALS EFFECT · ${escapeHtml(
        isDoctor
          ? t("INFORME MÉDICO CONSOLIDADO (15 DÍAS)", "CONSOLIDATED MEDICAL REPORT (15 DAYS)")
          : t("INFORME INTEGRATIVO PARA SANADOR (15 DÍAS)", "INTEGRATIVE HEALER REPORT (15 DAYS)")
      )}</div>
      <h1>${escapeHtml(patientName)}</h1>
      <div class="muted">${escapeHtml(t("Periodo consolidado", "Consolidated window"))}: ${escapeHtml(
      report.windowStart
    )} — ${escapeHtml(report.windowEnd)}</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(t("Etapa clínica", "Clinical stage"))}:</strong> ${escapeHtml(stageLabel)}</div>
      <div><strong>${escapeHtml(t("Emisión", "Issued"))}:</strong> ${escapeHtml(todayStr)}</div>
    </div>
  </div>
  ${
    ficha.alergias
      ? `<div class="alert"><strong>${escapeHtml(
          t("Alergias y precauciones registradas", "Recorded allergies & cautions")
        )}:</strong> ${escapeHtml(ficha.alergias)}</div>`
      : ""
  }
  ${metricsHtml}
  ${
    ficha.historia_medica
      ? `<h2>${escapeHtml(t("Identificación y Contexto de la Paciente", "Patient Profile & Context"))}</h2><p>${escapeHtml(
          ficha.historia_medica
        )}</p>`
      : ""
  }
  ${
    !isDoctor && ficha.datos_nutricionales
      ? `<h2>${escapeHtml(t("Pauta de Alimentación", "Nutrition Guidelines"))}</h2><p>${escapeHtml(
          ficha.datos_nutricionales
        )}</p>`
      : ""
  }
  ${resourcesHtml}
  ${visitsHtml}
  <h2>${escapeHtml(
    isDoctor ? t("Esquema Farmacológico Activo", "Active Medication Regimen") : t("Medicación de Referencia", "Reference Medications")
  )}</h2>
  ${medsHtml}
  ${docsHtml}
  ${healerHtml}
  ${timelineHtml}
  ${questionsHtml}
  <div class="footer">
    <span>Love Heals Effect · ${escapeHtml(t("Documento informativo de seguimiento de 15 días", "15-day follow-up summary document"))}</span>
    <span>${escapeHtml(t("No sustituye el criterio médico profesional", "Does not replace professional medical judgment"))}</span>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const accent = isDoctor
    ? {
        text: "text-[#1E8A90]",
        soft: "bg-[#EAF6F4]",
        ring: "ring-[#239BA2]/20",
        grad: "from-[#4DB6B0] to-[#1E8A90]",
        hero: "from-[#EEF8F6] via-[#F7FCFB] to-[#FFF8F4]",
      }
    : {
        text: "text-[#C94A6A]",
        soft: "bg-[#FCECEE]",
        ring: "ring-[#E8809A]/25",
        grad: "from-[#F09AB0] to-[#D85678]",
        hero: "from-[#FFF3F5] via-[#FFF9FA] to-[#FFF6EC]",
      };

  const Card = ({
    icon: Icon,
    title,
    chip,
    children,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    chip: string;
    children: React.ReactNode;
  }) => (
    <div className="rounded-[24px] bg-white p-4 shadow-2xs ring-1 ring-[#261C14]/6">
      <div className="flex items-center gap-2.5">
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${chip}`}>
          <Icon className="h-4 w-4" />
        </span>
        <p className="text-sm font-bold text-[#261C14]">{title}</p>
      </div>
      <div className="mt-3">{children}</div>
    </div>
  );

  const kpis = [
    {
      label: t("Estado predominante", "Predominant state"),
      value: report.topMoods[0]
        ? `${report.topMoods[0].label}`
        : t("Sin registro", "Not logged"),
      sub: report.topMoods[0]
        ? t(`${report.topMoods[0].count} de 15 días`, `${report.topMoods[0].count} of 15 days`)
        : t("Registra tu ánimo en Inicio", "Log mood in Home"),
      icon: HeartPulse,
      chip: "bg-[#FDF5E4] text-[#B07A12]",
    },
    {
      label: t("Agua al día", "Water per day"),
      value: report.avgWater !== null ? `${report.avgWater} / 8 ${t("vasos", "glasses")}` : t("Sin registro", "Not logged"),
      sub: t(`${report.waterGoalDays} días en meta`, `${report.waterGoalDays} days at goal`),
      icon: Droplets,
      chip: "bg-[#EAF3FA] text-[#2B7AB0]",
    },
    {
      label: t("Medicación tomada", "Medication taken"),
      value: report.medAdherencePct !== null ? `${report.medAdherencePct}%` : t(`${meds.length} activas`, `${meds.length} active`),
      sub: t(`${meds.length} medicamentos`, `${meds.length} medications`),
      icon: Pill,
      chip: "bg-[#FCECEE] text-[#C94A6A]",
    },
    isDoctor
      ? {
          label: t("Citas realizadas", "Completed visits"),
          value: String(report.recentVisits.length),
          sub:
            report.topSymptoms.length > 0
              ? `${report.topSymptoms.length} ${t("síntomas reportados", "symptoms reported")}`
              : t("Sin síntomas agudos", "No acute symptoms"),
          icon: CalendarCheck,
          chip: "bg-[#EAF6F4] text-[#1E8A90]",
        }
      : {
          label: t("Prácticas realizadas", "Practices done"),
          value: String(totalResourceItems),
          sub: t(`${report.circlesJoined.length} círculos asistidos`, `${report.circlesJoined.length} circles attended`),
          icon: BookOpen,
          chip: "bg-[#EAF6F4] text-[#1E8A90]",
        },
  ];

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-[#261C14]/45 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-[32px] bg-[#FCFAF7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={`rounded-t-[32px] bg-gradient-to-br ${accent.hero} px-5 pb-5 pt-5 sm:px-7 sm:pt-6`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accent.grad} text-white shadow-sm`}>
                {isDoctor ? <Stethoscope className="h-6 w-6" /> : <HeartPulse className="h-6 w-6" />}
              </span>
              <div>
                <p className={`text-[11px] font-bold uppercase tracking-wider ${accent.text}`}>
                  {isDoctor
                    ? t("Informe para mi médico · 15 días", "Report for my doctor · 15 days")
                    : t("Informe para mi sanador · 15 días", "Report for my healer · 15 days")}
                </p>
                <h3 className="mt-0.5 text-xl font-bold tracking-[-0.02em] text-[#261C14] sm:text-2xl">
                  {patientName}
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-[#261C14]/75 shadow-2xs">
                    {stageLabel}
                  </span>
                  <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#261C14]/60 shadow-2xs">
                    {report.windowStart} → {report.windowEnd}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-white/90 p-1 shadow-2xs ring-1 ring-[#261C14]/6">
                <button
                  type="button"
                  onClick={() => onChangeAudience("medico")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    isDoctor ? "bg-[#239BA2] text-white shadow-2xs" : "text-[#261C14]/60 hover:text-[#261C14]"
                  }`}
                >
                  <Stethoscope className="h-3.5 w-3.5" />
                  {t("Médico", "Doctor")}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeAudience("sanador")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    !isDoctor ? "bg-[#D85678] text-white shadow-2xs" : "text-[#261C14]/60 hover:text-[#261C14]"
                  }`}
                >
                  <HeartPulse className="h-3.5 w-3.5" />
                  {t("Sanador", "Healer")}
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("Cerrar", "Close")}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#261C14]/70 shadow-2xs transition hover:text-[#C94A6A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* KPIs */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {kpis.map((k) => {
              const Icon = k.icon;
              return (
                <div key={k.label} className="rounded-[20px] bg-white/95 p-3.5 shadow-2xs ring-1 ring-[#261C14]/5">
                  <div className="flex items-center gap-2">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${k.chip}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-[11px] font-semibold text-[#261C14]/55">{k.label}</span>
                  </div>
                  <p className="mt-2 truncate text-base font-bold text-[#261C14]">{k.value}</p>
                  <p className="truncate text-[11px] text-[#261C14]/50">{k.sub}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 px-5 pb-5 pt-4 sm:px-7">
          {ficha.alergias && (
            <div className="flex items-start gap-2.5 rounded-[18px] bg-[#FFF6F7] px-4 py-3 text-xs text-[#261C14] ring-1 ring-[#E8809A]/20">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C94A6A]" />
              <p>
                <strong className="font-bold text-[#9E2A47]">{t("Alergias:", "Allergies:")}</strong> {ficha.alergias}
              </p>
            </div>
          )}

          {(ficha.historia_medica || (!isDoctor && ficha.datos_nutricionales)) && (
            <div className="rounded-[24px] bg-white p-4 shadow-2xs ring-1 ring-[#261C14]/6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                {t("Quién soy y mi contexto", "Who I am & my context")}
              </p>
              {ficha.historia_medica && (
                <p className="mt-1.5 text-sm leading-relaxed text-[#261C14]/85">{ficha.historia_medica}</p>
              )}
              {!isDoctor && ficha.datos_nutricionales && (
                <p className="mt-2 rounded-[14px] bg-[#F1FAF8] px-3 py-2 text-xs text-[#261C14]/80">
                  <strong className="text-[#1E8A90]">{t("Alimentación:", "Nutrition:")}</strong>{" "}
                  {ficha.datos_nutricionales}
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              {isDoctor ? (
                <>
                  <Card icon={Pill} title={`${t("Medicación activa", "Active medication")} (${meds.length})`} chip="bg-[#FCECEE] text-[#C94A6A]">
                    {meds.length === 0 ? (
                      <p className="text-xs text-[#261C14]/55">{t("Sin medicamentos registrados.", "No medications recorded.")}</p>
                    ) : (
                      <div className="space-y-1.5">
                        {meds.map((m, idx) => (
                          <div key={m.id ?? idx} className="rounded-[14px] bg-[#FAF7F2] px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-baseline justify-between gap-1">
                              <span className="font-bold text-[#261C14]">{m.nombre}</span>
                              <span className="font-semibold text-[#1E8A90]">
                                {[m.dosis, m.horario].filter(Boolean).join(" · ")}
                              </span>
                            </div>
                            {m.indicaciones && <p className="mt-0.5 text-[11px] text-[#261C14]/55">{m.indicaciones}</p>}
                          </div>
                        ))}
                      </div>
                    )}
                    {supplements.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {supplements.map((s, idx) => (
                          <span key={idx} className="rounded-full bg-[#F1FAF8] px-2.5 py-1 text-[11px] font-semibold text-[#166064]">
                            {s.nombre}
                            {s.dosis ? ` · ${s.dosis}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card icon={CalendarCheck} title={t("Citas médicas realizadas", "Completed medical visits")} chip="bg-[#EAF3FA] text-[#2B7AB0]">
                    {report.recentVisits.length === 0 ? (
                      <p className="text-xs text-[#261C14]/55">{t("Sin consultas previas registradas.", "No prior visits recorded.")}</p>
                    ) : (
                      <div className="space-y-1.5">
                        {report.recentVisits.map((v, i) => (
                          <div key={i} className="flex items-start justify-between gap-2 rounded-[14px] bg-[#FAF7F2] px-3 py-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-bold text-[#261C14]">{v.titulo}</p>
                              {v.lugar && <p className="truncate text-[11px] text-[#261C14]/55">{v.lugar}</p>}
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#2B7AB0]">{v.fecha}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {report.topSymptoms.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {report.topSymptoms.map((s) => (
                          <span key={s.name} className="rounded-full bg-[#FDF5E4] px-2.5 py-1 text-[11px] font-semibold text-[#8A6100]">
                            {s.name} · {s.count}x
                          </span>
                        ))}
                      </div>
                    )}
                  </Card>
                </>
              ) : (
                <>
                  <Card icon={BookOpen} title={t("Prácticas en estos 15 días", "Practices in these 15 days")} chip="bg-[#EAF6F4] text-[#1E8A90]">
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: t("Meditación", "Meditation"), val: report.resourcesSummary.meditacion, c: "bg-[#F0EEFC] text-[#5648B8]" },
                        { label: t("Lectura", "Reading"), val: report.resourcesSummary.lectura, c: "bg-[#FDF5E4] text-[#8A6100]" },
                        { label: t("Alimentación", "Nutrition"), val: report.resourcesSummary.alimentacion, c: "bg-[#F1FAF8] text-[#166064]" },
                        { label: "BAM", val: report.resourcesSummary.movimiento, c: "bg-[#FCECEE] text-[#9E2A47]" },
                      ].map((cat) => (
                        <div key={cat.label} className={`rounded-[16px] px-2 py-2.5 text-center ${cat.c}`}>
                          <p className="text-lg font-bold">{cat.val}</p>
                          <p className="truncate text-[10px] font-semibold">{cat.label}</p>
                        </div>
                      ))}
                    </div>
                    {totalResourceItems > 0 && (
                      <div className="mt-3 space-y-1.5">
                        {report.resourcesUsed.slice(0, 5).map((r, i) => (
                          <div key={`ru-${i}`} className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FAF7F2] px-3 py-2 text-xs">
                            <span className="truncate text-[#261C14]/85">
                              <strong className="text-[#261C14]">{r.kind}:</strong> {r.title}
                            </span>
                            {r.completed && <Check className="h-3.5 w-3.5 shrink-0 text-[#239BA2]" />}
                          </div>
                        ))}
                        {report.circlesJoined.map((c, i) => (
                          <div key={`cj-${i}`} className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FFF6F7] px-3 py-2 text-xs">
                            <span className="truncate text-[#261C14]/85">
                              <strong className="text-[#9E2A47]">{t("Círculo:", "Circle:")}</strong> {c.title}
                            </span>
                            <span className="shrink-0 text-[10px] font-semibold text-[#261C14]/45">{c.date}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card icon={HeartPulse} title={t("Evolución con sanadores", "Healer progress")} chip="bg-[#FCECEE] text-[#C94A6A]">
                    {report.healerNotes.length === 0 ? (
                      <p className="text-xs text-[#261C14]/55">{t("Aún sin notas de sanadores.", "No healer notes yet.")}</p>
                    ) : (
                      <div className="space-y-2">
                        {report.healerNotes.slice(0, 3).map((h, i) => (
                          <div key={i} className="rounded-[14px] bg-[#FAF7F2] px-3 py-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-bold text-[#261C14]">{h.healer}</span>
                              <span className="shrink-0 text-[10px] font-semibold text-[#261C14]/45">{h.date}</span>
                            </div>
                            <p className="mt-1 leading-relaxed text-[#261C14]/75">{h.observed || h.notes}</p>
                            {h.advised && (
                              <p className="mt-1 text-[11px] font-semibold text-[#9E2A47]">
                                {t("Plan:", "Plan:")} {h.advised}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                </>
              )}
            </div>

            <div className="space-y-4">
              {isDoctor && (
                <Card
                  icon={FileText}
                  title={`${t("Estudios leídos automáticamente", "Auto-read studies")} (${report.documentInsights.length})`}
                  chip="bg-[#F0EEFC] text-[#5648B8]"
                >
                  {report.documentInsights.length === 0 ? (
                    <p className="text-xs text-[#261C14]/55">{t("No hay documentos cargados.", "No documents uploaded.")}</p>
                  ) : (
                    <div className="space-y-2">
                      {report.documentInsights.slice(0, 3).map((d, idx) => (
                        <div key={idx} className="rounded-[14px] bg-[#FAF7F2] px-3 py-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate font-bold text-[#261C14]">{d.titulo}</span>
                            <span className="shrink-0 text-[10px] font-semibold text-[#261C14]/45">{d.fecha}</span>
                          </div>
                          {d.resumen && <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#261C14]/70">{d.resumen}</p>}
                          {d.keywords.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {d.keywords.slice(0, 5).map((kw, ki) => (
                                <span key={ki} className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5648B8] ring-1 ring-[#5648B8]/15">
                                  {kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}

              <Card icon={ClipboardList} title={t("Bitácora de estos 15 días", "Journal for these 15 days")} chip="bg-[#FDF5E4] text-[#B07A12]">
                {recentTimeline.length === 0 ? (
                  <p className="text-xs text-[#261C14]/55">{t("Sin registros en los últimos 15 días.", "No entries in the last 15 days.")}</p>
                ) : (
                  <div className="space-y-1.5">
                    {recentTimeline.slice(0, 4).map((item, idx) => (
                      <div key={item.id ?? idx} className="rounded-[14px] bg-[#FAF7F2] px-3 py-2 text-xs">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate font-bold text-[#261C14]">{item.titulo}</span>
                          <span className="shrink-0 text-[10px] font-semibold text-[#261C14]/45">{item.fecha}</span>
                        </div>
                        {item.detalle && <p className="mt-0.5 line-clamp-2 text-[11px] text-[#261C14]/65">{item.detalle}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              {isDoctor && report.healerNotes.length > 0 && (
                <div className="rounded-[20px] bg-[#FFF6F7] px-4 py-3 text-xs ring-1 ring-[#E8809A]/15">
                  <p className="text-[11px] font-bold text-[#9E2A47]">{t("Nota reciente del sanador", "Recent healer note")}</p>
                  <p className="mt-1 leading-relaxed text-[#261C14]/75">
                    {report.healerNotes[0].observed || report.healerNotes[0].notes}
                  </p>
                </div>
              )}

              {!isDoctor && meds.length > 0 && (
                <div className="rounded-[20px] bg-white px-4 py-3 text-xs shadow-2xs ring-1 ring-[#261C14]/6">
                  <p className="text-[11px] font-bold text-[#261C14]/55">{t("Medicación de referencia", "Reference medication")}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {meds.map((m, i) => (
                      <span key={i} className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-[11px] font-semibold text-[#261C14]/80">
                        {m.nombre}
                        {m.dosis ? ` · ${m.dosis}` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className={`rounded-[24px] ${accent.soft} p-4 ring-1 ${accent.ring}`}>
                <p className={`text-sm font-bold ${accent.text}`}>
                  {isDoctor
                    ? t("Preguntas para tu médico", "Questions for your doctor")
                    : t("Para trabajar con tu sanador", "To work on with your healer")}
                </p>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#261C14]/85">
                  {suggestedQuestions.map((q, i) => (
                    <li key={i} className="flex gap-2">
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold ${accent.text}`}>
                        {i + 1}
                      </span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* Pie */}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-b-[32px] border-t border-[#261C14]/6 bg-white/95 px-5 py-3.5 backdrop-blur sm:px-7">
          <p className="text-[11px] text-[#261C14]/50">
            {t(
              "Armado con tus últimos 15 días. No sustituye la atención médica.",
              "Built from your last 15 days. Does not replace medical care."
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/8 transition hover:bg-white"
            >
              <Copy className="h-3.5 w-3.5" />
              {t("Copiar", "Copy")}
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF7F2] px-4 py-2 text-xs font-bold text-[#261C14]/80 ring-1 ring-[#261C14]/8 transition hover:bg-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              {t("Compartir", "Share")}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${accent.grad} px-4 py-2 text-xs font-bold text-white shadow-2xs transition hover:brightness-105`}
            >
              <Printer className="h-3.5 w-3.5" />
              {t("PDF / Imprimir", "PDF / Print")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
