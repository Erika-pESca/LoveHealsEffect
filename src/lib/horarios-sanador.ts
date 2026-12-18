export type SessionModalityKey = "online" | "presencial";

export interface ModalitySchedule {
  dias: string[];
  franjas: string[];
  enlace_o_direccion?: string;
}

export interface HealerAvailability {
  usarMismoHorario: boolean;
  online: ModalitySchedule;
  presencial: ModalitySchedule;
  /** Campos sincronizados por compatibilidad */
  dias: string[];
  franjas: string[];
  nota?: string;
}

export const WEEKDAYS_META: Array<{
  id: string;
  jsDay: number; // 0 = Domingo, 1 = Lunes, ... 6 = Sábado
  shortEs: string;
  shortEn: string;
  fullEs: string;
  fullEn: string;
}> = [
  { id: "lun", jsDay: 1, shortEs: "Lun", shortEn: "Mon", fullEs: "Lunes", fullEn: "Monday" },
  { id: "mar", jsDay: 2, shortEs: "Mar", shortEn: "Tue", fullEs: "Martes", fullEn: "Tuesday" },
  { id: "mie", jsDay: 3, shortEs: "Mié", shortEn: "Wed", fullEs: "Miércoles", fullEn: "Wednesday" },
  { id: "jue", jsDay: 4, shortEs: "Jue", shortEn: "Thu", fullEs: "Jueves", fullEn: "Thursday" },
  { id: "vie", jsDay: 5, shortEs: "Vie", shortEn: "Fri", fullEs: "Viernes", fullEn: "Friday" },
  { id: "sab", jsDay: 6, shortEs: "Sáb", shortEn: "Sat", fullEs: "Sábado", fullEn: "Saturday" },
  { id: "dom", jsDay: 0, shortEs: "Dom", shortEn: "Sun", fullEs: "Domingo", fullEn: "Sunday" },
];

export const STANDARD_HOUR_SLOTS: string[] = [
  "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM",
  "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM",
  "07:00 PM", "08:00 PM",
];

export const ALL_HALF_HOUR_SLOTS: string[] = [
  "06:00 AM", "06:30 AM", "07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM",
  "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM",
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM",
  "09:00 PM",
];

export const DEFAULT_ONLINE_SCHEDULE: ModalitySchedule = {
  dias: ["lun", "mar", "mie", "jue", "vie"],
  franjas: ["09:00 AM", "10:00 AM", "11:00 AM", "03:00 PM", "04:00 PM", "05:00 PM"],
  enlace_o_direccion: "",
};

export const DEFAULT_PRESENCIAL_SCHEDULE: ModalitySchedule = {
  dias: ["mar", "jue", "sab"],
  franjas: ["09:00 AM", "10:00 AM", "11:00 AM", "02:00 PM"],
  enlace_o_direccion: "",
};

export const DEFAULT_HEALER_AVAILABILITY: HealerAvailability = {
  usarMismoHorario: false,
  online: { ...DEFAULT_ONLINE_SCHEDULE },
  presencial: { ...DEFAULT_PRESENCIAL_SCHEDULE },
  dias: [...DEFAULT_ONLINE_SCHEDULE.dias],
  franjas: [...DEFAULT_ONLINE_SCHEDULE.franjas],
  nota: "",
};

export function slotToMinutes(slot: string): number {
  const m = String(slot || "")
    .trim()
    .toUpperCase()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (!m) return 0;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3] === "PM" && h < 12) h += 12;
  if (m[3] === "AM" && h === 12) h = 0;
  return h * 60 + min;
}

export function minutesToSlot(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h24 = Math.floor(clamped / 60);
  const min = clamped % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(min).padStart(2, "0")} ${suffix}`;
}

export function sortHourSlots(slots: string[]): string[] {
  return Array.from(new Set(slots.map((s) => s.trim()).filter(Boolean))).sort(
    (a, b) => slotToMinutes(a) - slotToMinutes(b)
  );
}

export function sortDayIds(days: string[]): string[] {
  const valid = new Set(
    (days || []).map((d) => String(d).toLowerCase().trim())
  );
  return WEEKDAYS_META.filter((w) => valid.has(w.id)).map((w) => w.id);
}

/**
 * Generador automático de franjas horarias dado un rango [startSlot, endSlot],
 * intervalo (30 o 60 min) y una pausa opcional (ej. almuerzo 12:00 PM - 02:00 PM).
 */
export function generateAutomatedHourSlots(opts: {
  startSlot: string;
  endSlot: string;
  intervalMinutes: 30 | 60;
  breakKey?: "none" | "12_14" | "13_14" | "12_13";
}): string[] {
  const startMin = slotToMinutes(opts.startSlot);
  const endMin = slotToMinutes(opts.endSlot);
  if (endMin < startMin) return [opts.startSlot];

  let breakStart = -1;
  let breakEnd = -1;
  if (opts.breakKey === "12_14") {
    breakStart = 12 * 60;
    breakEnd = 14 * 60;
  } else if (opts.breakKey === "13_14") {
    breakStart = 13 * 60;
    breakEnd = 14 * 60;
  } else if (opts.breakKey === "12_13") {
    breakStart = 12 * 60;
    breakEnd = 13 * 60;
  }

  const out: string[] = [];
  for (let m = startMin; m <= endMin; m += opts.intervalMinutes) {
    // Excluir horas que caen dentro del bloque de almuerzo/descanso
    if (breakStart >= 0 && m >= breakStart && m < breakEnd) {
      continue;
    }
    out.push(minutesToSlot(m));
  }
  return sortHourSlots(out);
}

function parseSingleModality(
  rawObj: any,
  fallback: ModalitySchedule
): ModalitySchedule {
  if (!rawObj || typeof rawObj !== "object") {
    return {
      dias: [...fallback.dias],
      franjas: [...fallback.franjas],
      enlace_o_direccion: fallback.enlace_o_direccion || "",
    };
  }

  const dias = Array.isArray(rawObj.dias)
    ? sortDayIds(rawObj.dias.map(String))
    : typeof rawObj.dias === "string" && rawObj.dias.toLowerCase().includes("sábado")
      ? ["mar", "mie", "jue", "vie", "sab"]
      : fallback.dias;

  const franjas =
    Array.isArray(rawObj.franjas) && rawObj.franjas.length > 0
      ? sortHourSlots(rawObj.franjas.map(String))
      : fallback.franjas;

  return {
    dias: dias.length > 0 ? dias : [...fallback.dias],
    franjas: franjas.length > 0 ? franjas : [...fallback.franjas],
    enlace_o_direccion:
      typeof rawObj.enlace_o_direccion === "string"
        ? rawObj.enlace_o_direccion.trim()
        : "",
  };
}

export function parseHealerAvailability(raw: any): HealerAvailability {
  if (!raw || typeof raw !== "object") {
    return {
      ...DEFAULT_HEALER_AVAILABILITY,
      online: { ...DEFAULT_ONLINE_SCHEDULE },
      presencial: { ...DEFAULT_PRESENCIAL_SCHEDULE },
    };
  }

  // Si ya tiene estructura separada por modalidad (online / presencial)
  const hasDualObjects =
    (raw.online && typeof raw.online === "object") ||
    (raw.presencial && typeof raw.presencial === "object");

  if (hasDualObjects) {
    const usarMismoHorario = Boolean(raw.usarMismoHorario);
    const online = parseSingleModality(raw.online, DEFAULT_ONLINE_SCHEDULE);
    const presencial = usarMismoHorario
      ? {
          dias: [...online.dias],
          franjas: [...online.franjas],
          enlace_o_direccion:
            typeof raw.presencial?.enlace_o_direccion === "string"
              ? raw.presencial.enlace_o_direccion.trim()
              : "",
        }
      : parseSingleModality(raw.presencial, DEFAULT_PRESENCIAL_SCHEDULE);

    const unionDias = sortDayIds([...online.dias, ...presencial.dias]);
    const unionFranjas = sortHourSlots([...online.franjas, ...presencial.franjas]);

    return {
      usarMismoHorario,
      online,
      presencial,
      dias: unionDias.length > 0 ? unionDias : online.dias,
      franjas: unionFranjas.length > 0 ? unionFranjas : online.franjas,
      nota: typeof raw.nota === "string" ? raw.nota : "",
    };
  }

  // Compatibilidad con perfiles anteriores que tenían un solo { dias, franjas }
  const legacyBase = parseSingleModality(raw, DEFAULT_ONLINE_SCHEDULE);
  const hasExplicitLegacy = Array.isArray(raw.dias) || Array.isArray(raw.franjas);

  return {
    usarMismoHorario: hasExplicitLegacy,
    online: { ...legacyBase },
    presencial: hasExplicitLegacy
      ? { ...legacyBase }
      : { ...DEFAULT_PRESENCIAL_SCHEDULE },
    dias: [...legacyBase.dias],
    franjas: [...legacyBase.franjas],
    nota: typeof raw.nota === "string" ? raw.nota : "",
  };
}

export function getScheduleForModality(
  avail: HealerAvailability,
  modality: SessionModalityKey = "online"
): ModalitySchedule {
  if (avail.usarMismoHorario) {
    return {
      dias: avail.online.dias,
      franjas: avail.online.franjas,
      enlace_o_direccion:
        modality === "presencial"
          ? avail.presencial.enlace_o_direccion
          : avail.online.enlace_o_direccion,
    };
  }
  return modality === "presencial" ? avail.presencial : avail.online;
}

export function getDayIdFromDateStr(dateStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || "").slice(0, 10))) return null;
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  const jsDay = dt.getDay();
  return WEEKDAYS_META.find((w) => w.jsDay === jsDay)?.id || null;
}

export function isDateAvailableForHealer(
  dateStr: string,
  avail: HealerAvailability,
  modality?: SessionModalityKey
): boolean {
  const targetDias = modality
    ? getScheduleForModality(avail, modality).dias
    : avail.dias;
  if (!targetDias || targetDias.length === 0) return true;
  const dayId = getDayIdFromDateStr(dateStr);
  if (!dayId) return true;
  return targetDias.includes(dayId);
}

/** Verifica si la modalidad solicitada está habilitada para el sanador. */
export function isModalityAllowedForHealer(
  rawModalidades: any,
  modality: SessionModalityKey
): boolean {
  const mod = String(rawModalidades || "ambas").trim().toLowerCase();
  if (mod === "online" && modality === "presencial") return false;
  if (mod === "presencial" && modality === "online") return false;
  return true;
}

/** Verifica si un horario (en minutos o string) ya pasó en el día de hoy. */
export function isSlotPastForDate(
  dateStr: string,
  slotOrMinutes: string | number
): boolean {
  const today = new Date().toLocaleDateString("en-CA");
  const cleanDate = String(dateStr || "").slice(0, 10);
  if (!cleanDate) return false;
  if (cleanDate < today) return true;
  if (cleanDate > today) return false;
  const mins =
    typeof slotOrMinutes === "number"
      ? slotOrMinutes
      : slotToMinutes(slotOrMinutes);
  if (!Number.isFinite(mins) || mins < 0) return false;
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  return mins <= nowMins;
}

/** Verifica si la hora solicitada coincide con las franjas configuradas del sanador. */
export function isTimeAvailableForHealer(
  slotOrMinutes: string | number,
  avail: HealerAvailability,
  modality: SessionModalityKey
): boolean {
  const sched = getScheduleForModality(avail, modality);
  if (!sched.franjas || sched.franjas.length === 0) return true;
  const mins =
    typeof slotOrMinutes === "number"
      ? slotOrMinutes
      : slotToMinutes(slotOrMinutes);
  if (!Number.isFinite(mins) || mins < 0) return false;
  return sched.franjas.some((f) => slotToMinutes(f) === mins);
}

/** Extrae fecha local YYYY-MM-DD y minutos del día desde fecha_sesion / hora. */
export function extractDateAndMinutes(
  fechaSesion: string,
  horaFallback?: string
): { dateStr: string; minutes: number } | null {
  const raw = String(fechaSesion || "").trim();
  if (!raw) return null;
  const dt = new Date(raw);
  if (!Number.isNaN(dt.getTime())) {
    const dateStr = dt.toLocaleDateString("en-CA");
    const minutes = horaFallback
      ? slotToMinutes(horaFallback)
      : dt.getHours() * 60 + dt.getMinutes();
    if (minutes >= 0) {
      return { dateStr, minutes };
    }
    return { dateStr, minutes: dt.getHours() * 60 + dt.getMinutes() };
  }
  const dateStr = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const mins = horaFallback ? slotToMinutes(horaFallback) : 10 * 60;
  return { dateStr, minutes: mins >= 0 ? mins : 10 * 60 };
}

export function getNextAvailableDateForHealer(
  avail: HealerAvailability,
  startDateStr?: string,
  modality?: SessionModalityKey
): string {
  const base =
    startDateStr && /^\d{4}-\d{2}-\d{2}$/.test(startDateStr)
      ? new Date(`${startDateStr}T12:00:00`)
      : new Date();
  for (let i = 0; i < 21; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const key = d.toLocaleDateString("en-CA");
    if (isDateAvailableForHealer(key, avail, modality)) return key;
  }
  return base.toLocaleDateString("en-CA");
}

/**
 * Devuelve las próximas N fechas disponibles para una modalidad concreta,
 * listas para mostrar como atajos rápidos de 1 clic a la paciente.
 */
export function getUpcomingAvailableDatesForModality(
  avail: HealerAvailability,
  modality: SessionModalityKey,
  count = 5,
  fromDateStr?: string
): string[] {
  const base =
    fromDateStr && /^\d{4}-\d{2}-\d{2}$/.test(fromDateStr)
      ? new Date(`${fromDateStr}T12:00:00`)
      : new Date();
  const out: string[] = [];
  for (let i = 0; i < 28 && out.length < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const key = d.toLocaleDateString("en-CA");
    if (isDateAvailableForHealer(key, avail, modality)) {
      out.push(key);
    }
  }
  return out;
}

export function formatScheduleDaysList(dias: string[], isEs: boolean): string {
  if (!dias || dias.length === 0) {
    return isEs ? "Sin días" : "No days";
  }
  if (dias.length === 7) {
    return isEs ? "Todos los días" : "Every day";
  }
  return WEEKDAYS_META.filter((w) => dias.includes(w.id))
    .map((w) => (isEs ? w.shortEs : w.shortEn))
    .join(" · ");
}

export function formatAvailabilityDays(
  avail: HealerAvailability,
  isEs: boolean,
  modality?: SessionModalityKey
): string {
  const dias = modality
    ? getScheduleForModality(avail, modality).dias
    : avail.dias;
  return formatScheduleDaysList(dias, isEs);
}

export function formatModalityScheduleSummary(
  sched: ModalitySchedule,
  isEs: boolean
): string {
  const daysStr = formatScheduleDaysList(sched.dias, isEs);
  if (!sched.franjas || sched.franjas.length === 0) return daysStr;
  const first = sched.franjas[0];
  const last = sched.franjas[sched.franjas.length - 1];
  const hoursStr =
    sched.franjas.length === 1
      ? first
      : `${first} – ${last} (${sched.franjas.length})`;
  return `${daysStr} · ${hoursStr}`;
}

export function formatAvailabilitySummary(
  avail: HealerAvailability,
  isEs: boolean,
  modalidadesRaw = "ambas"
): string {
  const mod = String(modalidadesRaw || "ambas").toLowerCase();
  if (mod === "online") {
    return `Online: ${formatModalityScheduleSummary(avail.online, isEs)}`;
  }
  if (mod === "presencial") {
    return `${isEs ? "Presencial" : "In person"}: ${formatModalityScheduleSummary(
      avail.presencial,
      isEs
    )}`;
  }
  if (avail.usarMismoHorario) {
    return `${isEs ? "Online y Presencial" : "Online & In person"}: ${formatModalityScheduleSummary(
      avail.online,
      isEs
    )}`;
  }
  return `Online: ${formatScheduleDaysList(avail.online.dias, isEs)} (${avail.online.franjas.length}h) · ${
    isEs ? "Presencial" : "In person"
  }: ${formatScheduleDaysList(avail.presencial.dias, isEs)} (${avail.presencial.franjas.length}h)`;
}
