"use client";

import React, { useState } from "react";
import { Check, Droplets, Edit2, Moon, Plus, Trophy } from "lucide-react";
import { dayKeyOffset } from "./types";
import {
  evaluarRitmoHidratacion,
  formatearLitros,
} from "@/lib/hidratacion-diaria";

export interface TarjetasHidratacionSuenoProps {
  water: number;
  waterGoal?: number;
  sleep?: number | null;
  sleepGoal?: number;
  diary?: Record<string, any>;
  nowMs?: number;
  allowEditGoal?: boolean;
  updateDaily: (patch: {
    water?: number;
    waterGoal?: number;
    sleep?: number;
    sleepGoal?: number;
    date?: string;
  }) => void;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

export function TarjetasHidratacionSueno({
  water,
  waterGoal = 8,
  sleep = null,
  sleepGoal = 8,
  diary = {},
  nowMs,
  allowEditGoal = true,
  updateDaily,
  t,
  isEs,
}: TarjetasHidratacionSuenoProps) {
  const [editingHydrationGoal, setEditingHydrationGoal] = useState(false);
  const [editingSleepGoal, setEditingSleepGoal] = useState(false);

  const safeWaterGoal = Math.max(4, waterGoal || 8);
  const safeSleepGoal = Math.max(4, sleepGoal || 8);
  const sleepVal = typeof sleep === "number" ? sleep : 0;

  const litrosHoy = formatearLitros(water);
  const litrosMeta = formatearLitros(safeWaterGoal);
  const pctAgua = Math.min(100, Math.round((water / safeWaterGoal) * 100));
  const pctSleep = Math.min(100, Math.round((sleepVal / safeSleepGoal) * 100));

  const guiaAgua = evaluarRitmoHidratacion(water, nowMs ? new Date(nowMs) : new Date());

  const yesterdayStr = dayKeyOffset(-1);
  const yesterdayEntry = diary?.[yesterdayStr] || {};
  const yesterdayWater =
    typeof yesterdayEntry?.water === "number" ? yesterdayEntry.water : null;
  const yesterdaySleep =
    typeof yesterdayEntry?.sleep === "number" ? yesterdayEntry.sleep : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* ==================== HIDRATACIÓN DEL DÍA ==================== */}
      <div className="flex flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#EAF6FF] via-[#E5F4FC] to-[#DEF2FA] p-4 ring-1 ring-[#63B3ED]/25 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#1B84B8] shadow-2xs">
                <Droplets className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[#154A66]">
                  {t("Hidratación del día", "Daily hydration")}
                </h4>
                <p className="text-xs font-medium text-[#154A66]/80">
                  <strong>
                    {water}/{safeWaterGoal}
                  </strong>{" "}
                  {t("vasos", "glasses")} ·{" "}
                  <strong className="text-[#1B84B8]">{litrosHoy}</strong>{" "}
                  {t(`de ${litrosMeta} (250 ml c/u)`, `of ${litrosMeta} (250 ml each)`)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {allowEditGoal && (
                <button
                  type="button"
                  onClick={() => setEditingHydrationGoal((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#154A66] shadow-2xs transition hover:bg-[#154A66] hover:text-white"
                >
                  <Edit2 className="h-3 w-3" />
                  {editingHydrationGoal ? t("Listo", "Done") : t("Editar meta", "Edit")}
                </button>
              )}
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#1B84B8] shadow-2xs">
                {pctAgua}%
              </span>
            </div>
          </div>

          {editingHydrationGoal && (
            <div className="mt-3 rounded-2xl bg-white/90 p-3 ring-1 ring-[#1B84B8]/15 space-y-2 animate-fade-in">
              <p className="text-[11px] font-bold text-[#154A66]">
                {t("Meta diaria de hidratación:", "Daily hydration goal:")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[6, 8, 10, 12].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      updateDaily({ waterGoal: g });
                      setEditingHydrationGoal(false);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      safeWaterGoal === g
                        ? "bg-[#1B84B8] text-white shadow-2xs"
                        : "bg-[#EAF6FF] text-[#154A66] hover:bg-[#D5EEFD]"
                    }`}
                  >
                    {g} {t("vasos", "glasses")} ({formatearLitros(g)})
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Gotas interactivas */}
          <div className="mt-3.5 flex justify-between gap-1.5">
            {Array.from({ length: safeWaterGoal }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => updateDaily({ water: water === i + 1 ? i : i + 1 })}
                className={`flex h-11 flex-1 flex-col items-center justify-center rounded-2xl transition active:scale-90 ${
                  i < water
                    ? "bg-gradient-to-t from-[#0e32f0] to-[#4DB8E8] text-white shadow-2xs"
                    : "bg-white/80 text-[#7CB5D2] hover:bg-white"
                }`}
                aria-label={`${i + 1} vasos (${formatearLitros(i + 1)})`}
                title={`${i + 1} ${isEs ? "vasos" : "glasses"} · ${formatearLitros(i + 1)}`}
              >
                <Droplets className="h-3.5 w-3.5" />
                <span className="mt-0.5 text-[8.5px] font-bold leading-none opacity-85">
                  {((i + 1) * 0.25).toFixed(2).replace(/\.?0+$/, "")}L
                </span>
              </button>
            ))}
          </div>

          {/* Botones rápidos por vaso o por litros directos */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => updateDaily({ water: Math.min(16, water + 1) })}
              className="inline-flex items-center gap-1 rounded-full bg-[#1B84B8] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#156B96] active:scale-95"
            >
              <Plus className="h-3 w-3" />
              {t("Sumar 1 vaso (250 ml)", "Add 1 glass (250 ml)")}
            </button>

            <div className="flex flex-wrap items-center gap-1">
              {[
                { vasos: 2, label: "0.5 L" },
                { vasos: 4, label: "1.0 L" },
                { vasos: 6, label: "1.5 L" },
                { vasos: safeWaterGoal, label: litrosMeta },
              ]
                .filter((opt, idx, arr) => arr.findIndex((x) => x.vasos === opt.vasos) === idx)
                .map((opt) => (
                  <button
                    key={opt.vasos}
                    type="button"
                    onClick={() => updateDaily({ water: opt.vasos })}
                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                      water === opt.vasos
                        ? "bg-[#154A66] text-white"
                        : "bg-white/85 text-[#154A66]/80 hover:bg-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
            </div>
          </div>

          {/* Aviso inteligente de ritmo / cierre automático del día */}
          {water >= safeWaterGoal ? (
            <div className="animate-fade-in mt-3.5 flex items-center gap-3 rounded-2xl bg-white/95 p-3.5 shadow-2xs ring-1 ring-[#0e32f0]/25">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0e32f0] to-[#1B84B8] text-white shadow-2xs">
                <Trophy className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-[#154A66]">
                  {t(
                    `¡Meta diaria cumplida (${litrosHoy})!`,
                    `Daily hydration goal met (${litrosHoy})!`
                  )}
                </p>
                <p className="text-[11px] text-[#154A66]/70">
                  {t(
                    "Tu logro de hidratación quedó guardado automáticamente hoy.",
                    "Your hydration goal has been saved automatically today."
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`mt-3 rounded-2xl px-3.5 py-2.5 text-xs ${
                guiaAgua.esCierreDelDia
                  ? "bg-[#FFF9E6] text-[#6E5100] ring-1 ring-[#E8B93A]/40"
                  : "bg-white/75 text-[#154A66]/85 ring-1 ring-white"
              }`}
            >
              <p className="font-bold">
                {guiaAgua.esCierreDelDia ? "🌙 " : "💧 "}
                {isEs ? guiaAgua.avisoTituloEs : guiaAgua.avisoTituloEn}
              </p>
              <p className="mt-0.5 text-[11px] opacity-85">
                {isEs ? guiaAgua.avisoDetalleEs : guiaAgua.avisoDetalleEn}
              </p>
            </div>
          )}
        </div>

        {/* Confirmación automática del cierre de ayer */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#1B84B8]/12 pt-2 text-[11px] text-[#154A66]/75">
          {yesterdayWater !== null && yesterdayWater > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <Check className="h-3.5 w-3.5 text-[#0e32f0]" />
              {t(
                `Ayer quedó guardado automáticamente: ${yesterdayWater} vasos (${formatearLitros(yesterdayWater)})`,
                `Yesterday auto-saved: ${yesterdayWater} glasses (${formatearLitros(yesterdayWater)})`
              )}
            </span>
          ) : (
            <>
              <span>
                {t(
                  "¿Olvidaste anotar el agua de ayer?",
                  "Forgot to log yesterday's water?"
                )}
              </span>
              <div className="flex items-center gap-1">
                {[4, 6, 8].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => updateDaily({ date: yesterdayStr, water: v })}
                    className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#1B84B8] hover:bg-white"
                  >
                    {formatearLitros(v)} ({v}v)
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ==================== SEGUIMIENTO DE SUEÑO (TONOS MORADOS NOCTURNOS) ==================== */}
      <div className="flex flex-col justify-between rounded-[24px] bg-gradient-to-br from-[#F1EAFE] via-[#EAE0FC] to-[#E1D4FA] p-4 ring-1 ring-[#4c0eb3]/22 sm:p-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-[#4c0eb3] shadow-2xs">
                <Moon className="h-4 w-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[#2D1065]">
                  {t("Seguimiento de sueño", "Sleep tracking")}
                </h4>
                <p className="text-xs font-medium text-[#2D1065]/80">
                  <strong>
                    {sleepVal}/{safeSleepGoal}
                  </strong>{" "}
                  {t("horas", "hours")} ·{" "}
                  <strong className="text-[#4c0eb3]">{sleepVal} h</strong>{" "}
                  {t(`meta nocturna (${safeSleepGoal} h)`, `night goal (${safeSleepGoal} h)`)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {allowEditGoal && (
                <button
                  type="button"
                  onClick={() => setEditingSleepGoal((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#4c0eb3] shadow-2xs transition hover:bg-[#4c0eb3] hover:text-white"
                >
                  <Edit2 className="h-3 w-3" />
                  {editingSleepGoal ? t("Listo", "Done") : t("Editar meta", "Edit")}
                </button>
              )}
              <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-[#4c0eb3] shadow-2xs">
                {pctSleep}%
              </span>
            </div>
          </div>

          {editingSleepGoal && (
            <div className="mt-3 rounded-2xl bg-white/90 p-3 ring-1 ring-[#4c0eb3]/15 space-y-2 animate-fade-in">
              <p className="text-[11px] font-bold text-[#2D1065]">
                {t("Meta nocturna de descanso:", "Nightly sleep goal:")}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[6, 7, 8, 9, 10].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => {
                      updateDaily({ sleepGoal: hrs });
                      setEditingSleepGoal(false);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      safeSleepGoal === hrs
                        ? "bg-[#4c0eb3] text-white shadow-2xs"
                        : "bg-[#F3EEFC] text-[#2D1065] hover:bg-[#E5DAFB]"
                    }`}
                  >
                    {hrs} {t("horas", "hours")}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Lunas interactivas */}
          <div className="mt-3.5 flex justify-between gap-1.5">
            {Array.from({ length: Math.min(10, safeSleepGoal) }).map((_, i) => {
              const hr = i + 1;
              const active = sleepVal >= hr;
              return (
                <button
                  key={hr}
                  type="button"
                  onClick={() => updateDaily({ sleep: sleepVal === hr ? hr - 1 : hr })}
                  className={`flex h-11 flex-1 flex-col items-center justify-center rounded-2xl transition active:scale-90 ${
                    active
                      ? "bg-gradient-to-t from-[#2D1065] via-[#4c0eb3] to-[#7C4DFF] text-white shadow-2xs"
                      : "bg-white/80 text-[#8B72BE] hover:bg-white"
                  }`}
                  aria-label={`${hr} h`}
                  title={`${hr} ${isEs ? "horas" : "hours"}`}
                >
                  <Moon className={`h-3.5 w-3.5 ${active ? "text-[#ffd700]" : ""}`} />
                  <span className="mt-0.5 text-[9px] font-bold leading-none opacity-90">
                    {hr}h
                  </span>
                </button>
              );
            })}
          </div>

          {/* Botones rápidos de ajuste y metas de descanso */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateDaily({ sleep: Math.min(16, sleepVal + 0.5) })}
                className="inline-flex items-center gap-1 rounded-full bg-[#4c0eb3] px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition hover:bg-[#350980] active:scale-95"
              >
                <Plus className="h-3 w-3" />
                {t("Sumar 0.5 h", "Add 0.5 h")}
              </button>
              {sleepVal > 0 && (
                <button
                  type="button"
                  onClick={() => updateDaily({ sleep: Math.max(0, sleepVal - 0.5) })}
                  className="rounded-full bg-white/85 px-2.5 py-1.5 text-[10.5px] font-bold text-[#2D1065]/80 hover:bg-white"
                >
                  -0.5 h
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {[6, 7, 8, 9].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => updateDaily({ sleep: hrs })}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                    sleepVal === hrs
                      ? "bg-[#2D1065] text-white"
                      : "bg-white/85 text-[#2D1065]/80 hover:bg-white"
                  }`}
                >
                  {hrs} h
                </button>
              ))}
            </div>
          </div>

          {/* Aviso nocturno / meta de descanso cumplida */}
          {sleepVal >= safeSleepGoal ? (
            <div className="animate-fade-in mt-3.5 flex items-center gap-3 rounded-2xl bg-white/95 p-3.5 shadow-2xs ring-1 ring-[#4c0eb3]/25">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2D1065] to-[#4c0eb3] text-[#ffd700] shadow-2xs">
                <Trophy className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-[#2D1065]">
                  {t(
                    `¡Meta nocturna cumplida (${sleepVal} h)!`,
                    `Nightly rest goal met (${sleepVal} h)!`
                  )}
                </p>
                <p className="text-[11px] text-[#2D1065]/70">
                  {t(
                    "Dormir bien fortalece tu recuperación y energía del día.",
                    "Good rest supports your recovery and daily energy."
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl bg-white/75 px-3.5 py-2.5 text-xs text-[#2D1065]/85 ring-1 ring-white">
              <p className="font-bold">
                🌙{" "}
                {sleepVal > 0
                  ? t(
                      `Llevas ${sleepVal} h registradas · Te faltan ${Math.max(0, safeSleepGoal - sleepVal)} h para tu meta`,
                      `${sleepVal} h logged · ${Math.max(0, safeSleepGoal - sleepVal)} h away from your goal`
                    )
                  : t("¿Cuántas horas dormiste anoche?", "How many hours did you sleep last night?")}
              </p>
              <p className="mt-0.5 text-[11px] opacity-85">
                {t(
                  "Toca las lunas o elige tus horas de descanso reparador.",
                  "Tap the moons or select your hours of restorative rest."
                )}
              </p>
            </div>
          )}
        </div>

        {/* Confirmación de descanso de ayer */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#4c0eb3]/15 pt-2 text-[11px] text-[#2D1065]/75">
          {yesterdaySleep !== null && yesterdaySleep > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium">
              <Check className="h-3.5 w-3.5 text-[#4c0eb3]" />
              {t(
                `Descanso de ayer guardado: ${yesterdaySleep} horas`,
                `Yesterday's rest saved: ${yesterdaySleep} hours`
              )}
            </span>
          ) : (
            <>
              <span>
                {t(
                  "¿Olvidaste anotar tu sueño de ayer?",
                  "Forgot to log yesterday's sleep?"
                )}
              </span>
              <div className="flex items-center gap-1">
                {[6, 7, 8].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => updateDaily({ date: yesterdayStr, sleep: hrs })}
                    className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-bold text-[#4c0eb3] hover:bg-white"
                  >
                    {hrs} h
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
