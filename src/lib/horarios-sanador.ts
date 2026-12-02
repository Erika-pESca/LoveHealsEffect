export interface HealerAvailability {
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

export const DEFAULT_HEALER_AVAILABILITY: HealerAvailability = {
  dias: ["lun", "mar", "mie", "jue", "vie"],
  franjas: ["09:00 AM", "10:00 AM", "11:00 AM", "03:00 PM", "04:00 PM", "05:00 PM"],
  nota: "",
};

export function slotToMinutes(slot: string): number {
  const m = String(slot || "").trim().toUpperCase().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/);
  if (!m) return 0;
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3] === "PM" && h < 12) h += 12;
  if (m[3] === "AM" && h === 12) h = 0;
  return h * 60 + min;
}

export function sortHourSlots(slots: string[]): string[] {
  return Array.from(new Set(slots.map((s) => s.trim()).filter(Boolean))).sort(
    (a, b) => slotToMinutes(a) - slotToMinutes(b)
  );
}

export function parseHealerAvailability(raw: any): HealerAvailability {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_HEALER_AVAILABILITY };
  }

  // Formato estructurado nuevo: { dias: string[], franjas: string[], nota?: string }
  const dias = Array.isArray(raw.dias)
    ? raw.dias.map((d: any) => String(d).toLowerCase()).filter((d: string) =>
        WEEKDAYS_META.some((w) => w.id === d)
      )
    : typeof raw.dias === "string" && raw.dias.toLowerCase().includes("sábado")
      ? ["mar", "mie", "jue", "vie", "sab"]
      : DEFAULT_HEALER_AVAILABILITY.dias;

  const franjas = Array.isArray(raw.franjas) && raw.franjas.length > 0
    ? sortHourSlots(raw.franjas.map(String))
    : DEFAULT_HEALER_AVAILABILITY.franjas;

  return {
    dias: dias.length > 0 ? dias : DEFAULT_HEALER_AVAILABILITY.dias,
    franjas,
    nota: typeof raw.nota === "string" ? raw.nota : "",
  };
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
  avail: HealerAvailability
): boolean {
  if (!avail.dias || avail.dias.length === 0) return true;
  const dayId = getDayIdFromDateStr(dateStr);
  if (!dayId) return true;
  return avail.dias.includes(dayId);
}

export function getNextAvailableDateForHealer(
  avail: HealerAvailability,
  startDateStr?: string
): string {
  const base =
    startDateStr && /^\d{4}-\d{2}-\d{2}$/.test(startDateStr)
      ? new Date(`${startDateStr}T12:00:00`)
      : new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const key = d.toLocaleDateString("en-CA");
    if (isDateAvailableForHealer(key, avail)) return key;
  }
  return base.toLocaleDateString("en-CA");
}

export function formatAvailabilityDays(avail: HealerAvailability, isEs: boolean): string {
  if (!avail.dias || avail.dias.length === 0) {
    return isEs ? "Todos los días" : "Every day";
  }
  if (avail.dias.length === 7) {
    return isEs ? "Todos los días" : "Every day";
  }
  return WEEKDAYS_META.filter((w) => avail.dias.includes(w.id))
    .map((w) => (isEs ? w.shortEs : w.shortEn))
    .join(" · ");
}

export function formatAvailabilitySummary(
  avail: HealerAvailability,
  isEs: boolean
): string {
  const daysStr = formatAvailabilityDays(avail, isEs);
  if (!avail.franjas || avail.franjas.length === 0) return daysStr;
  const first = avail.franjas[0];
  const last = avail.franjas[avail.franjas.length - 1];
  const hoursStr =
    avail.franjas.length === 1
      ? first
      : `${first} – ${last} (${avail.franjas.length} ${isEs ? "horarios" : "slots"})`;
  return `${daysStr} · ${hoursStr}`;
}
