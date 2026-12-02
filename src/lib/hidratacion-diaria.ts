/**
 * Utilidades de hidratación diaria automatizada (vasos y litros).
 *
 * Estándar clínico-práctico de Love Heals Effect:
 * - 1 vaso = 250 ml (0.25 L)
 * - Meta diaria de referencia = 8 vasos = 2.0 L
 */

export const ML_POR_VASO = 250;
export const LITROS_POR_VASO = 0.25;
export const META_VASOS_DIA = 8;
export const META_LITROS_DIA = 2.0;

export function vasosALitrosNumero(vasos: number): number {
  const safe = Math.max(0, Number(vasos) || 0);
  return Math.round(safe * LITROS_POR_VASO * 100) / 100;
}

export function formatearLitros(vasos: number): string {
  const litros = vasosALitrosNumero(vasos);
  if (Number.isInteger(litros)) return `${litros.toFixed(1)} L`;
  // 0.25 -> "0.25 L", 0.5 -> "0.5 L", 1.25 -> "1.25 L"
  return `${Number(litros.toFixed(2))} L`;
}

export function resumenCortoAgua(vasos: number, isEs: boolean): string {
  const v = Math.max(0, Math.round((Number(vasos) || 0) * 10) / 10);
  const litros = formatearLitros(v);
  return isEs
    ? `${v}/${META_VASOS_DIA} vasos (${litros} de 2.0 L)`
    : `${v}/${META_VASOS_DIA} glasses (${litros} of 2.0 L)`;
}

export interface GuiaHidratacionMomento {
  metaSugeridaAhoraVasos: number;
  metaSugeridaAhoraLitros: string;
  esCierreDelDia: boolean;
  alDiaConRitmo: boolean;
  checkpointId: "manana" | "mediodia" | "tarde" | "cierre" | null;
  avisoTituloEs: string;
  avisoTituloEn: string;
  avisoDetalleEs: string;
  avisoDetalleEn: string;
}

/**
 * Calcula la guía horaria de hidratación y el aviso de cierre automático del día
 * según la hora local del dispositivo.
 */
export function evaluarRitmoHidratacion(vasosActuales: number, now: Date = new Date()): GuiaHidratacionMomento {
  const h = now.getHours() + now.getMinutes() / 60;
  const vasos = Math.max(0, Number(vasosActuales) || 0);

  let metaAhora = 2;
  let checkpointId: GuiaHidratacionMomento["checkpointId"] = null;

  if (h >= 19) {
    metaAhora = 8;
    checkpointId = "cierre";
  } else if (h >= 16) {
    metaAhora = 6;
    checkpointId = "tarde";
  } else if (h >= 12.5) {
    metaAhora = 4;
    checkpointId = "mediodia";
  } else if (h >= 9.5) {
    metaAhora = 2;
    checkpointId = "manana";
  } else {
    metaAhora = 1;
    checkpointId = null;
  }

  const esCierreDelDia = h >= 19;
  const alDiaConRitmo = vasos >= metaAhora;
  const litrosActual = formatearLitros(vasos);
  const metaLitros = formatearLitros(metaAhora);

  if (esCierreDelDia) {
    return {
      metaSugeridaAhoraVasos: metaAhora,
      metaSugeridaAhoraLitros: metaLitros,
      esCierreDelDia: true,
      alDiaConRitmo: vasos >= META_VASOS_DIA,
      checkpointId: "cierre",
      avisoTituloEs:
        vasos >= META_VASOS_DIA
          ? "Cierre del día listo para guardarse"
          : "Aviso de cierre del día · Confirma tu agua de hoy",
      avisoTituloEn:
        vasos >= META_VASOS_DIA
          ? "End-of-day hydration ready to save"
          : "End-of-day check · Confirm today's water",
      avisoDetalleEs:
        vasos === 0
          ? "Aún no hay vasos registrados hoy. Marca cuántos vasos o litros tomaste: al finalizar el día se guardan automáticamente para tu informe de 15 días."
          : `Llevas ${vasos} ${vasos === 1 ? "vaso" : "vasos"} (${litrosActual}). Si tomaste más durante el día, ajústalo aquí; a medianoche se consolida automáticamente.`,
      avisoDetalleEn:
        vasos === 0
          ? "No water logged yet today. Tap how many glasses or liters you drank; at midnight it is automatically saved to your 15-day report."
          : `You have ${vasos} ${vasos === 1 ? "glass" : "glasses"} (${litrosActual}) logged. Adjust if you had more; at midnight it saves automatically.`,
    };
  }

  return {
    metaSugeridaAhoraVasos: metaAhora,
    metaSugeridaAhoraLitros: metaLitros,
    esCierreDelDia: false,
    alDiaConRitmo,
    checkpointId,
    avisoTituloEs: alDiaConRitmo
      ? `Buen ritmo hoy: ${litrosActual} registrados`
      : `Recordatorio de hidratación · Meta sugerida ahora: ${metaAhora} vasos (${metaLitros})`,
    avisoTituloEn: alDiaConRitmo
      ? `Great pace today: ${litrosActual} logged`
      : `Hydration reminder · Suggested by now: ${metaAhora} glasses (${metaLitros})`,
    avisoDetalleEs:
      "Registra cada vaso (250 ml) o elige los litros directos. Al finalizar el día, tu total queda guardado automáticamente en tu seguimiento.",
    avisoDetalleEn:
      "Log each glass (250 ml) or tap liters directly. At the end of the day, your total is automatically saved to your history.",
  };
}

/**
 * Sella automáticamente el consumo de agua (vasos + litros) de los días anteriores
 * en `bienestar_diario` para que al terminar cada día quede consolidado en el historial
 * y listo para los informes de 15 días.
 */
export function consolidarDiasCerradosHidratacion(
  rawDiary: Record<string, any> | null | undefined,
  todayStr: string
): { diary: Record<string, any>; changed: boolean } {
  const diary: Record<string, any> =
    rawDiary && typeof rawDiary === "object" ? { ...rawDiary } : {};
  let changed = false;

  for (const key of Object.keys(diary)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    if (key >= todayStr) continue;
    const entry = diary[key];
    if (!entry || typeof entry !== "object") continue;

    const vasos = typeof entry.water === "number" ? Math.max(0, entry.water) : 0;
    const litros = vasosALitrosNumero(vasos);

    if (!entry.cierreDiaGuardado || entry.litros !== litros) {
      diary[key] = {
        ...entry,
        water: vasos,
        litros,
        cierreDiaGuardado: true,
        cerradoEn: entry.cerradoEn || `${key}T23:59:59`,
      };
      changed = true;
    }
  }

  return { diary, changed };
}

