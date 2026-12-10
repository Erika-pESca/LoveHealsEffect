"use client";

import React, { useState } from "react";
import {
  Copy,
  Link2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Video,
  Wand2,
} from "lucide-react";
import {
  ALL_HALF_HOUR_SLOTS,
  generateAutomatedHourSlots,
  type ModalitySchedule,
  type SessionModalityKey,
  sortDayIds,
  sortHourSlots,
  STANDARD_HOUR_SLOTS,
  WEEKDAYS_META,
} from "@/lib/horarios-sanador";

interface ConfiguradorHorariosSanadorProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  modalidades: "ambas" | "online" | "presencial";
  usarMismoHorario: boolean;
  onChangeUsarMismoHorario: (same: boolean) => void;
  onlineSchedule: ModalitySchedule;
  onChangeOnline: (next: ModalitySchedule) => void;
  presencialSchedule: ModalitySchedule;
  onChangePresencial: (next: ModalitySchedule) => void;
}

export function ConfiguradorHorariosSanador({
  t,
  isEs,
  modalidades,
  usarMismoHorario,
  onChangeUsarMismoHorario,
  onlineSchedule,
  onChangeOnline,
  presencialSchedule,
  onChangePresencial,
}: ConfiguradorHorariosSanadorProps) {
  const [activeTab, setActiveTab] = useState<SessionModalityKey>("online");

  // Estado local del generador automático por rango
  const [rangeStart, setRangeStart] = useState("09:00 AM");
  const [rangeEnd, setRangeEnd] = useState("05:00 PM");
  const [rangeInterval, setRangeInterval] = useState<30 | 60>(60);
  const [rangeBreak, setRangeBreak] = useState<
    "none" | "12_14" | "13_14" | "12_13"
  >("12_14");
  const [customSlotToAdd, setCustomSlotToAdd] = useState("09:30 AM");

  // Determinar qué pestaña efectiva se está editando según la modalidad elegida
  const effectiveTab: SessionModalityKey =
    modalidades === "online"
      ? "online"
      : modalidades === "presencial"
        ? "presencial"
        : usarMismoHorario
          ? "online"
          : activeTab;

  const isEditingPresencial = effectiveTab === "presencial";
  const current = isEditingPresencial ? presencialSchedule : onlineSchedule;

  const updateCurrent = (patch: Partial<ModalitySchedule>) => {
    if (modalidades === "ambas" && usarMismoHorario) {
      const nextOnline: ModalitySchedule = {
        ...onlineSchedule,
        ...(patch.dias ? { dias: sortDayIds(patch.dias) } : {}),
        ...(patch.franjas ? { franjas: sortHourSlots(patch.franjas) } : {}),
        ...(patch.enlace_o_direccion !== undefined
          ? { enlace_o_direccion: patch.enlace_o_direccion }
          : {}),
      };
      onChangeOnline(nextOnline);
      onChangePresencial({
        ...presencialSchedule,
        dias: [...nextOnline.dias],
        franjas: [...nextOnline.franjas],
      });
      return;
    }

    if (isEditingPresencial) {
      onChangePresencial({
        ...presencialSchedule,
        ...(patch.dias ? { dias: sortDayIds(patch.dias) } : {}),
        ...(patch.franjas ? { franjas: sortHourSlots(patch.franjas) } : {}),
        ...(patch.enlace_o_direccion !== undefined
          ? { enlace_o_direccion: patch.enlace_o_direccion }
          : {}),
      });
    } else {
      onChangeOnline({
        ...onlineSchedule,
        ...(patch.dias ? { dias: sortDayIds(patch.dias) } : {}),
        ...(patch.franjas ? { franjas: sortHourSlots(patch.franjas) } : {}),
        ...(patch.enlace_o_direccion !== undefined
          ? { enlace_o_direccion: patch.enlace_o_direccion }
          : {}),
      });
    }
  };

  const applyGeneratedRange = () => {
    const generated = generateAutomatedHourSlots({
      startSlot: rangeStart,
      endSlot: rangeEnd,
      intervalMinutes: rangeInterval,
      breakKey: rangeBreak,
    });
    if (generated.length > 0) {
      updateCurrent({ franjas: generated });
    }
  };

  const applyQuickHourPreset = (
    preset: "mananas" | "tardes" | "jornada" | "noches"
  ) => {
    if (preset === "mananas") {
      updateCurrent({
        franjas: generateAutomatedHourSlots({
          startSlot: "08:00 AM",
          endSlot: "12:00 PM",
          intervalMinutes: 60,
          breakKey: "none",
        }),
      });
    } else if (preset === "tardes") {
      updateCurrent({
        franjas: generateAutomatedHourSlots({
          startSlot: "02:00 PM",
          endSlot: "06:00 PM",
          intervalMinutes: 60,
          breakKey: "none",
        }),
      });
    } else if (preset === "jornada") {
      updateCurrent({
        franjas: generateAutomatedHourSlots({
          startSlot: "09:00 AM",
          endSlot: "05:00 PM",
          intervalMinutes: 60,
          breakKey: "12_14",
        }),
      });
    } else {
      updateCurrent({
        franjas: generateAutomatedHourSlots({
          startSlot: "05:00 PM",
          endSlot: "08:00 PM",
          intervalMinutes: 60,
          breakKey: "none",
        }),
      });
    }
  };

  const useRemainingDaysFromOther = () => {
    const otherDays = isEditingPresencial
      ? onlineSchedule.dias
      : presencialSchedule.dias;
    const remaining = WEEKDAYS_META.map((w) => w.id).filter(
      (id) => !otherDays.includes(id) && id !== "dom"
    );
    if (remaining.length > 0) {
      updateCurrent({ dias: remaining });
    }
  };

  const copyFromOtherModality = () => {
    const other = isEditingPresencial ? onlineSchedule : presencialSchedule;
    updateCurrent({
      dias: [...other.dias],
      franjas: [...other.franjas],
    });
  };

  const accentDayCls = isEditingPresencial
    ? "bg-[#C94A6A] text-white shadow-2xs"
    : "bg-[#239BA2] text-white shadow-2xs";

  const accentHourCls = isEditingPresencial
    ? "bg-[#C94A6A] text-white shadow-2xs"
    : "bg-[#166064] text-white shadow-2xs";

  const containerTintCls = isEditingPresencial
    ? "bg-[#FFF5F7] ring-[#E8809A]/25"
    : "bg-[#F4FAF9] ring-[#239BA2]/20";

  const allDisplaySlots = sortHourSlots([
    ...STANDARD_HOUR_SLOTS,
    ...current.franjas,
  ]);

  return (
    <div className={`space-y-4 rounded-3xl p-4 ring-1 transition ${containerTintCls}`}>
      {/* Cabecera + Selector Online vs Presencial cuando atiende en Ambas */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <p className="text-xs font-extrabold text-[#261C14]">
            {modalidades === "ambas"
              ? t(
                  "Tus horarios por modalidad (Online y Presencial)",
                  "Your schedules by modality (Online & In person)"
                )
              : modalidades === "presencial"
                ? t(
                    "Tus días y horarios de atención Presencial",
                    "Your In-person days & hours"
                  )
                : t(
                    "Tus días y horarios de atención Online",
                    "Your Online days & hours"
                  )}
          </p>
          <p className="mt-0.5 text-[11px] text-[#261C14]/60">
            {modalidades === "ambas"
              ? t(
                  "Puedes asignar días y horas distintos para tus citas Online y tus citas Presenciales.",
                  "You can set different days and hours for Online vs In-person sessions."
                )
              : t(
                  "Las pacientes verán únicamente los días y horas que actives aquí.",
                  "Patients will only see the days and hours you enable here."
                )}
          </p>
        </div>

        {modalidades === "ambas" && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#261C14]/75 shadow-2xs ring-1 ring-[#261C14]/10">
            <input
              type="checkbox"
              checked={usarMismoHorario}
              onChange={(e) => {
                const checked = e.target.checked;
                onChangeUsarMismoHorario(checked);
                if (checked) {
                  onChangePresencial({
                    ...presencialSchedule,
                    dias: [...onlineSchedule.dias],
                    franjas: [...onlineSchedule.franjas],
                  });
                }
              }}
              className="h-3.5 w-3.5 rounded accent-[#239BA2]"
            />
            <span>
              {t("Mismo horario en ambas", "Same schedule for both")}
            </span>
          </label>
        )}
      </div>

      {/* Pestañas Online / Presencial cuando atiende ambas y tienen horarios independientes */}
      {modalidades === "ambas" && !usarMismoHorario && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-white p-1.5 shadow-2xs ring-1 ring-[#261C14]/8">
            <button
              type="button"
              onClick={() => setActiveTab("online")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition ${
                activeTab === "online"
                  ? "bg-[#239BA2] text-white shadow-xs"
                  : "text-[#261C14]/65 hover:text-[#261C14]"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              <span>Online</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  activeTab === "online"
                    ? "bg-white/20 text-white"
                    : "bg-[#EAF6F4] text-[#166064]"
                }`}
              >
                {onlineSchedule.dias.length}d · {onlineSchedule.franjas.length}h
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("presencial")}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition ${
                activeTab === "presencial"
                  ? "bg-[#C94A6A] text-white shadow-xs"
                  : "text-[#261C14]/65 hover:text-[#261C14]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>{t("Presencial", "In person")}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] ${
                  activeTab === "presencial"
                    ? "bg-white/20 text-white"
                    : "bg-[#FCECEE] text-[#C94A6A]"
                }`}
              >
                {presencialSchedule.dias.length}d ·{" "}
                {presencialSchedule.franjas.length}h
              </span>
            </button>
          </div>

          {/* Atajos inteligentes entre modalidades */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={useRemainingDaysFromOther}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#261C14]/75 ring-1 ring-[#261C14]/10 transition hover:bg-[#FAF7F2]"
            >
              <Sparkles className="h-3 w-3 text-[#C94A6A]" />
              {isEditingPresencial
                ? t(
                    "Usar los días libres de Online",
                    "Use days not assigned to Online"
                  )
                : t(
                    "Usar los días libres de Presencial",
                    "Use days not assigned to In-person"
                  )}
            </button>
            <button
              type="button"
              onClick={copyFromOtherModality}
              className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#261C14]/75 ring-1 ring-[#261C14]/10 transition hover:bg-[#FAF7F2]"
            >
              <Copy className="h-3 w-3 text-[#239BA2]" />
              {isEditingPresencial
                ? t("Copiar horario de Online", "Copy from Online")
                : t("Copiar horario de Presencial", "Copy from In-person")}
            </button>
          </div>
        </div>
      )}

      {/* 1. DÍAS DISPONIBLES + ATAJOS EN 1 CLIC */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <p className="text-[11px] font-bold text-[#261C14]/80">
            {isEditingPresencial
              ? t("1. Días de atención Presencial", "1. In-person days")
              : t("1. Días de atención Online", "1. Online days")}
          </p>
          <div className="flex flex-wrap gap-1">
            {[
              {
                label: t("Lun–Vie", "Mon–Fri"),
                days: ["lun", "mar", "mie", "jue", "vie"],
              },
              {
                label: t("L·M·V", "M·W·F"),
                days: ["lun", "mie", "vie"],
              },
              {
                label: t("Mar·Jue", "Tue·Thu"),
                days: ["mar", "jue"],
              },
              {
                label: t("Sáb–Dom", "Sat–Sun"),
                days: ["sab", "dom"],
              },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateCurrent({ dias: preset.days })}
                className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#261C14]/70 ring-1 ring-[#261C14]/10 transition hover:bg-[#261C14] hover:text-white"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WEEKDAYS_META.map((d) => {
            const active = current.dias.includes(d.id);
            return (
              <button
                key={d.id}
                type="button"
                onClick={() =>
                  updateCurrent({
                    dias: current.dias.includes(d.id)
                      ? current.dias.filter((x) => x !== d.id)
                      : [...current.dias, d.id],
                  })
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? accentDayCls
                    : "bg-white text-[#261C14]/65 ring-1 ring-[#261C14]/10 hover:text-[#261C14]"
                }`}
              >
                {isEs ? d.shortEs : d.shortEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. GENERADOR AUTOMÁTICO DE HORAS POR RANGO + PLANTILLAS */}
      <div className="space-y-2.5 rounded-2xl bg-white p-3.5 shadow-2xs ring-1 ring-[#261C14]/8">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#261C14]">
            <Wand2 className="h-3.5 w-3.5 text-[#239BA2]" />
            {t(
              "2. Automatizar franja de horas",
              "2. Auto-generate time slots"
            )}
          </span>

          {/* Plantillas rápidas de 1 clic */}
          <div className="flex flex-wrap gap-1">
            {(
              [
                ["mananas", t("Mañanas (8–12)", "Mornings (8–12)")],
                ["tardes", t("Tardes (2–6)", "Afternoons (2–6)")],
                ["jornada", t("Día (9–5 + pausa)", "Full day (9–5)")],
                ["noches", t("Noches (5–8)", "Evenings (5–8)")],
              ] as const
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyQuickHourPreset(id)}
                className="rounded-full bg-[#FAF7F2] px-2.5 py-0.5 text-[10px] font-bold text-[#261C14]/75 transition hover:bg-[#239BA2] hover:text-white"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="block">
            <span className="mb-0.5 block text-[10px] font-bold text-[#261C14]/55">
              {t("Desde", "From")}
            </span>
            <select
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              className="w-full rounded-xl border border-[#261C14]/12 bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-bold text-[#261C14]"
            >
              {ALL_HALF_HOUR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-0.5 block text-[10px] font-bold text-[#261C14]/55">
              {t("Hasta", "To")}
            </span>
            <select
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
              className="w-full rounded-xl border border-[#261C14]/12 bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-bold text-[#261C14]"
            >
              {ALL_HALF_HOUR_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-0.5 block text-[10px] font-bold text-[#261C14]/55">
              {t("Cada", "Every")}
            </span>
            <select
              value={rangeInterval}
              onChange={(e) =>
                setRangeInterval(Number(e.target.value) === 30 ? 30 : 60)
              }
              className="w-full rounded-xl border border-[#261C14]/12 bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-bold text-[#261C14]"
            >
              <option value={60}>{t("1 hora", "1 hour")}</option>
              <option value={30}>{t("30 min", "30 min")}</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-0.5 block text-[10px] font-bold text-[#261C14]/55">
              {t("Pausa almuerzo", "Lunch break")}
            </span>
            <select
              value={rangeBreak}
              onChange={(e) => setRangeBreak(e.target.value as any)}
              className="w-full rounded-xl border border-[#261C14]/12 bg-[#FAF7F2] px-2.5 py-1.5 text-xs font-bold text-[#261C14]"
            >
              <option value="none">{t("Sin pausa", "No break")}</option>
              <option value="12_14">12:00 – 02:00 PM</option>
              <option value="12_13">12:00 – 01:00 PM</option>
              <option value="13_14">01:00 – 02:00 PM</option>
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={applyGeneratedRange}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#261C14] py-2 text-xs font-extrabold text-white transition hover:bg-[#239BA2]"
        >
          <Wand2 className="h-3.5 w-3.5" />
          {t(
            "Generar y activar este rango de horas",
            "Generate & apply this hour range"
          )}
        </button>
      </div>

      {/* 3. AJUSTE FINO DE HORAS ACTIVAS */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-[#261C14]/75">
            {t(
              `3. Horas activas (${current.franjas.length}) · toca para activar o quitar`,
              `3. Active hours (${current.franjas.length}) · tap to toggle`
            )}
          </p>
          {current.franjas.length > 0 && (
            <button
              type="button"
              onClick={() => updateCurrent({ franjas: [] })}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C94A6A] hover:underline"
            >
              <Trash2 className="h-3 w-3" />
              {t("Limpiar", "Clear")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {allDisplaySlots.map((slot) => {
            const active = current.franjas.includes(slot);
            return (
              <button
                key={slot}
                type="button"
                onClick={() =>
                  updateCurrent({
                    franjas: active
                      ? current.franjas.filter((x) => x !== slot)
                      : [...current.franjas, slot],
                  })
                }
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  active
                    ? accentHourCls
                    : "bg-white text-[#261C14]/60 ring-1 ring-[#261C14]/10 hover:text-[#261C14]"
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pt-1">
          <select
            className="flex-1 rounded-full border border-[#261C14]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#261C14]"
            value={customSlotToAdd}
            onChange={(e) => setCustomSlotToAdd(e.target.value)}
          >
            {ALL_HALF_HOUR_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              if (!current.franjas.includes(customSlotToAdd)) {
                updateCurrent({
                  franjas: [...current.franjas, customSlotToAdd],
                });
              }
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#261C14] shadow-2xs ring-1 ring-[#261C14]/15 transition hover:bg-[#261C14] hover:text-white"
          >
            <Plus className="h-3 w-3" />
            {t("Añadir hora puntual", "Add custom slot")}
          </button>
        </div>
      </div>

      {/* 4. ENLACE O DIRECCIÓN HABITUAL PARA AUTO-RELLENAR AL ACEPTAR CITAS */}
      <div className="space-y-2 border-t border-[#261C14]/10 pt-3">
        {(modalidades === "online" ||
          (modalidades === "ambas" && (!isEditingPresencial || usarMismoHorario))) && (
          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#166064]">
              <Link2 className="h-3.5 w-3.5" />
              {t(
                "Enlace habitual de Zoom o Google Meet (opcional)",
                "Default Zoom or Google Meet link (optional)"
              )}
            </span>
            <input
              type="text"
              value={onlineSchedule.enlace_o_direccion || ""}
              onChange={(e) =>
                onChangeOnline({
                  ...onlineSchedule,
                  enlace_o_direccion: e.target.value,
                })
              }
              placeholder="https://meet.google.com/... o https://zoom.us/j/..."
              className="w-full rounded-2xl border border-[#261C14]/12 bg-white px-3.5 py-2 text-xs text-[#261C14] placeholder:text-[#261C14]/40 focus:border-[#239BA2] focus:outline-none"
            />
            <span className="mt-0.5 block text-[10px] text-[#261C14]/55">
              {t(
                "Se cargará automáticamente cuando aceptes una reserva Online.",
                "Auto-filled whenever you accept an Online booking."
              )}
            </span>
          </label>
        )}

        {(modalidades === "presencial" ||
          (modalidades === "ambas" && (isEditingPresencial || usarMismoHorario))) && (
          <label className="block">
            <span className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[#C94A6A]">
              <MapPin className="h-3.5 w-3.5" />
              {t(
                "Dirección o consultorio habitual Presencial (opcional)",
                "Default In-person consultation address (optional)"
              )}
            </span>
            <input
              type="text"
              value={presencialSchedule.enlace_o_direccion || ""}
              onChange={(e) =>
                onChangePresencial({
                  ...presencialSchedule,
                  enlace_o_direccion: e.target.value,
                })
              }
              placeholder={t(
                "Ej: Consultorio Honolulu · 1441 Kapiolani Blvd, Suite 910",
                "E.g. Honolulu Office · 1441 Kapiolani Blvd, Suite 910"
              )}
              className="w-full rounded-2xl border border-[#261C14]/12 bg-white px-3.5 py-2 text-xs text-[#261C14] placeholder:text-[#261C14]/40 focus:border-[#C94A6A] focus:outline-none"
            />
            <span className="mt-0.5 block text-[10px] text-[#261C14]/55">
              {t(
                "Se cargará automáticamente cuando aceptes una reserva Presencial.",
                "Auto-filled whenever you accept an In-person booking."
              )}
            </span>
          </label>
        )}
      </div>
    </div>
  );
}
