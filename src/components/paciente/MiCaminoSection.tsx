"use client";

import React from "react";
import { CuadernoMiCamino } from "@/components/compartido/CuadernoMiCamino";

interface MiCaminoSectionProps {
  ficha: any;
  saludView?: any;
  setSaludView?: any;
  timelineFilter: string;
  setTimelineFilter: (v: string) => void;
  doctorFilter: string;
  setDoctorFilter: (v: string) => void;
  visibleTimeline: any[];
  doctors: Array<{ name: string; count: number; rol?: string; telefono?: string }>;
  healerSessions?: any[];
  resources?: any[];
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: Record<string, any>) => void;
  openSheet: (name: string, initial?: Record<string, string>) => void;
  openConsult: (audience: "medico" | "sanador") => void;
  runAction: (
    action: string,
    payload?: any,
    successToast?: string,
    options?: any
  ) => Promise<any>;
  fmtDate: (d: string) => string;
  t: (es: string, en: string) => string;
  isEs: boolean;
}

export function MiCaminoSection({
  ficha,
  doctors,
  healerSessions = [],
  resources = [],
  todayHabits,
  updateDaily,
  openSheet,
  openConsult,
  runAction,
  fmtDate,
  t,
  isEs,
}: MiCaminoSectionProps) {
  return (
    <CuadernoMiCamino
      ficha={ficha}
      doctors={doctors}
      healerSessions={healerSessions}
      resources={resources}
      todayHabits={todayHabits}
      updateDaily={updateDaily}
      openSheet={openSheet}
      openConsult={openConsult}
      runAction={runAction}
      fmtDate={fmtDate}
      t={t}
      isEs={isEs}
    />
  );
}
