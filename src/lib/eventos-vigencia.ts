/**
 * Control de vigencia en tiempo real para eventos, talleres y Healing Circles
 * con fecha y hora específicas.
 *
 * Regla de negocio:
 * - Los recursos permanentes sin `fecha_evento` (meditaciones, libros, audios, guías) permanecen visibles.
 * - Todo evento o recurso gratuito con `fecha_evento` se muestra antes de iniciar y mientras está en curso,
 *   indicando cuántos minutos faltan para que termine/desaparezca, y deja de mostrarse automáticamente
 *   al cumplirse `hora_inicio + duración`.
 */

export interface EstadoVigenciaEvento {
  tieneFecha: boolean;
  startMs: number | null;
  endMs: number | null;
  duracionMinutos: number;
  enCurso: boolean;
  expirado: boolean;
  minutosParaIniciar: number | null;
  minutosParaTerminar: number | null;
}

/**
 * Extrae la duración en minutos desde textos como "60 min", "45 min", "1 hora", "1.5 h", "90m".
 * Si no se especifica o no es reconocible, usa 60 minutos por defecto para eventos en vivo.
 */
export function parseDuracionEventoMinutos(duracionRaw?: string | number | null, fallbackMin = 60): number {
  if (typeof duracionRaw === "number" && Number.isFinite(duracionRaw) && duracionRaw > 0) {
    return Math.round(duracionRaw);
  }
  const raw = String(duracionRaw || "").trim().toLowerCase();
  if (!raw) return fallbackMin;

  // Ej: "1h 30m" o "1 hora 30 min"
  const comboMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hora|horas)\s*(\d+)\s*(?:m|min|mins|minuto|minutos)?/);
  if (comboMatch) {
    const h = parseFloat(comboMatch[1].replace(",", "."));
    const m = parseInt(comboMatch[2], 10);
    const total = Math.round(h * 60 + m);
    return total > 0 ? total : fallbackMin;
  }

  // Ej: "1 hora", "1.5 horas", "2h"
  const hourMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hora|horas)\b/);
  if (hourMatch) {
    const h = parseFloat(hourMatch[1].replace(",", "."));
    const total = Math.round(h * 60);
    return total > 0 ? total : fallbackMin;
  }

  // Ej: "60 min", "45 minutos", "60"
  const minMatch = raw.match(/(\d+)\s*(?:m|min|mins|minuto|minutos)?\b/);
  if (minMatch) {
    const m = parseInt(minMatch[1], 10);
    return m > 0 ? m : fallbackMin;
  }

  return fallbackMin;
}

/**
 * Evalúa si un evento o recurso con fecha sigue vigente en el instante `nowMs`.
 */
export function evaluarVigenciaEvento(item: any, nowMs: number = Date.now()): EstadoVigenciaEvento {
  const rawFecha = String(
    item?.fecha_evento || item?.disponibilidad_horaria?.fecha_evento || ""
  ).trim();

  if (!rawFecha) {
    return {
      tieneFecha: false,
      startMs: null,
      endMs: null,
      duracionMinutos: parseDuracionEventoMinutos(item?.duracion, 60),
      enCurso: false,
      expirado: false,
      minutosParaIniciar: null,
      minutosParaTerminar: null,
    };
  }

  const duracionMinutos = parseDuracionEventoMinutos(
    item?.duracion || item?.disponibilidad_horaria?.duracion,
    60
  );

  // Si solo viene YYYY-MM-DD sin hora, consideramos vigencia hasta el final de ese día local (23:59:59)
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawFecha)) {
    const startLocal = new Date(`${rawFecha}T00:00:00`).getTime();
    const endLocal = new Date(`${rawFecha}T23:59:59.999`).getTime();
    if (Number.isNaN(endLocal)) {
      return {
        tieneFecha: false,
        startMs: null,
        endMs: null,
        duracionMinutos,
        enCurso: false,
        expirado: false,
        minutosParaIniciar: null,
        minutosParaTerminar: null,
      };
    }
    const expirado = nowMs >= endLocal;
    const enCurso = nowMs >= startLocal && nowMs < endLocal;
    return {
      tieneFecha: true,
      startMs: startLocal,
      endMs: endLocal,
      duracionMinutos,
      enCurso,
      expirado,
      minutosParaIniciar: nowMs < startLocal ? Math.max(1, Math.ceil((startLocal - nowMs) / 60_000)) : 0,
      minutosParaTerminar: enCurso ? Math.max(1, Math.ceil((endLocal - nowMs) / 60_000)) : 0,
    };
  }

  const startMs = new Date(rawFecha).getTime();
  if (Number.isNaN(startMs)) {
    return {
      tieneFecha: false,
      startMs: null,
      endMs: null,
      duracionMinutos,
      enCurso: false,
      expirado: false,
      minutosParaIniciar: null,
      minutosParaTerminar: null,
    };
  }

  const endMs = startMs + duracionMinutos * 60_000;
  const expirado = nowMs >= endMs;
  const enCurso = nowMs >= startMs && nowMs < endMs;

  return {
    tieneFecha: true,
    startMs,
    endMs,
    duracionMinutos,
    enCurso,
    expirado,
    minutosParaIniciar: nowMs < startMs ? Math.max(1, Math.ceil((startMs - nowMs) / 60_000)) : 0,
    minutosParaTerminar: enCurso ? Math.max(1, Math.ceil((endMs - nowMs) / 60_000)) : 0,
  };
}

/**
 * Devuelve `true` únicamente si el recurso o evento sigue vigente para mostrarse a pacientes y cuidadores.
 */
export function esRecursoVigenteParaUsuario(item: any, nowMs: number = Date.now()): boolean {
  return !evaluarVigenciaEvento(item, nowMs).expirado;
}

/**
 * Genera una etiqueta clara de tiempo restante cuando el evento está en vivo o próximo a iniciar hoy.
 */
export function etiquetaEstadoTiempoEvento(
  vigencia: EstadoVigenciaEvento,
  isEs: boolean
): string | null {
  if (!vigencia.tieneFecha || vigencia.expirado) return null;

  if (vigencia.enCurso && vigencia.minutosParaTerminar !== null) {
    const mins = vigencia.minutosParaTerminar;
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const rem = mins % 60;
      const tStr = rem > 0 ? `${h} h ${rem} min` : `${h} ${h === 1 ? (isEs ? "hora" : "hr") : isEs ? "horas" : "hrs"}`;
      return isEs
        ? `🔴 En vivo · finaliza en ${tStr}`
        : `🔴 Live now · ends in ${tStr}`;
    }
    return isEs
      ? `🔴 En vivo · desaparece en ${mins} min`
      : `🔴 Live now · ends in ${mins} min`;
  }

  if (vigencia.minutosParaIniciar !== null && vigencia.minutosParaIniciar > 0 && vigencia.minutosParaIniciar <= 120) {
    const mins = vigencia.minutosParaIniciar;
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const rem = mins % 60;
      const tStr = rem > 0 ? `${h} h ${rem} min` : `${h} h`;
      return isEs ? `⏰ Inicia en ${tStr}` : `⏰ Starts in ${tStr}`;
    }
    return isEs ? `⏰ Inicia en ${mins} min` : `⏰ Starts in ${mins} min`;
  }

  return null;
}
