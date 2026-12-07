"use client";

import React, { useMemo } from "react";
import { CuadernoMiCamino } from "@/components/compartido/CuadernoMiCamino";

interface FichaPacienteSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  patientFirst: string;
  openConsult: (audience: "medico" | "sanador") => void;
  saludView: "bitacora" | "medicinas" | "ficha" | "documentos";
  setSaludView: (v: "bitacora" | "medicinas" | "ficha" | "documentos") => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  fp: any;
  healerSessions?: any[];
  resources?: any[];
  fmtDate: (d: string) => string;
  runAction: (
    action: string,
    payload?: any,
    message?: string,
    options?: any
  ) => Promise<any>;
  todayHabits: Record<string, boolean>;
  updateDaily: (patch: { habits?: Record<string, boolean> }) => void;
  goToTab?: (tab: string) => void;
}

export function FichaPacienteSection({
  t,
  isEs,
  openConsult,
  openSheet,
  fp,
  healerSessions = [],
  resources = [],
  fmtDate,
  runAction,
  todayHabits,
  updateDaily,
}: FichaPacienteSectionProps) {
  const doctors = useMemo(() => {
    const contacts: any[] = Array.isArray(fp?.contactos_personales)
      ? fp.contactos_personales
      : [];
    return contacts.map((c) => ({
      name: c.nombre || "Médico",
      count: 1,
      rol: c.rol,
      telefono: c.telefono,
    }));
  }, [fp?.contactos_personales]);

  return (
    <CuadernoMiCamino
      ficha={fp}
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
      viewerRole="cuidador"
    />
  );
}
