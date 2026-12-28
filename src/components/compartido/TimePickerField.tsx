"use client";

import React, { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

interface TimePickerFieldProps {
  value: string; // e.g. "08:00 AM"
  onChange: (nextValue: string) => void;
  accent?: "purple" | "blue" | "rose";
  minuteStep?: number;
  hourLabel?: string;
  minuteLabel?: string;
}

function parse12h(raw: string): { hour: number; minute: number; period: "AM" | "PM" } {
  const clean = String(raw || "08:00 AM").trim().toUpperCase();
  const m12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/);
  if (m12) {
    const h = Math.min(12, Math.max(1, Number(m12[1])));
    const m = Math.min(59, Math.max(0, Number(m12[2])));
    return { hour: h, minute: m, period: m12[3] === "PM" ? "PM" : "AM" };
  }
  const m24 = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    const h24 = Number(m24[1]) % 24;
    const m = Math.min(59, Math.max(0, Number(m24[2])));
    return {
      hour: h24 % 12 === 0 ? 12 : h24 % 12,
      minute: m,
      period: h24 >= 12 ? "PM" : "AM",
    };
  }
  return { hour: 8, minute: 0, period: "AM" };
}

function fmt2(n: number): string {
  return String(n).padStart(2, "0");
}

export function TimePickerField({
  value,
  onChange,
  accent = "blue",
  minuteStep = 5,
  hourLabel = "Hora",
  minuteLabel = "Minutos",
}: TimePickerFieldProps) {
  const parsed = parse12h(value);
  const [hourDraft, setHourDraft] = useState(fmt2(parsed.hour));
  const [minDraft, setMinDraft] = useState(fmt2(parsed.minute));

  useEffect(() => {
    const p = parse12h(value);
    setHourDraft(fmt2(p.hour));
    setMinDraft(fmt2(p.minute));
  }, [value]);

  const accentCls =
    accent === "rose"
      ? {
          ring: "focus-within:ring-[#ec3657]/35",
          activePill: "bg-[#ec3657] text-white shadow-2xs",
          arrowHover: "hover:bg-[#FDECEF] hover:text-[#c42342]",
        }
      : accent === "purple"
        ? {
            ring: "focus-within:ring-[#4c0eb3]/35",
            activePill: "bg-[#4c0eb3] text-white shadow-2xs",
            arrowHover: "hover:bg-[#F3EEFC] hover:text-[#4c0eb3]",
          }
        : {
            ring: "focus-within:ring-[#0e32f0]/35",
            activePill: "bg-[#0e32f0] text-white shadow-2xs",
            arrowHover: "hover:bg-[#EEF2FF] hover:text-[#0e32f0]",
          };

  const emit = (h: number, m: number, p: "AM" | "PM") => {
    onChange(`${fmt2(h)}:${fmt2(m)} ${p}`);
  };

  const stepHour = (delta: number) => {
    const next = ((parsed.hour - 1 + delta + 12) % 12) + 1;
    emit(next, parsed.minute, parsed.period);
  };

  const stepMinute = (delta: number) => {
    const next = (parsed.minute + delta + 60) % 60;
    emit(parsed.hour, next, parsed.period);
  };

  const commitHourDraft = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setHourDraft(fmt2(parsed.hour));
      return;
    }
    const num = Math.min(12, Math.max(1, Number(digits)));
    setHourDraft(fmt2(num));
    emit(num, parsed.minute, parsed.period);
  };

  const commitMinDraft = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) {
      setMinDraft(fmt2(parsed.minute));
      return;
    }
    const num = Math.min(59, Math.max(0, Number(digits)));
    setMinDraft(fmt2(num));
    emit(parsed.hour, num, parsed.period);
  };

  return (
    <div className="inline-flex items-center gap-1.5 rounded-2xl bg-[#FAF8F5] p-1.5 ring-1 ring-[#1E192B]/10">
      {/* HORAS */}
      <div className={`flex flex-col items-center rounded-xl bg-white px-1 py-0.5 shadow-2xs ring-1 ring-[#1E192B]/5 ${accentCls.ring}`}>
        <button
          type="button"
          onClick={() => stepHour(1)}
          aria-label={`${hourLabel} +1`}
          className={`flex h-4 w-7 items-center justify-center rounded-md text-[#1E192B]/45 transition ${accentCls.arrowHover}`}
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          maxLength={2}
          aria-label={hourLabel}
          value={hourDraft}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 2);
            setHourDraft(v);
            if (v.length === 2) {
              const num = Math.min(12, Math.max(1, Number(v)));
              emit(num, parsed.minute, parsed.period);
            }
          }}
          onBlur={() => commitHourDraft(hourDraft)}
          className="w-8 bg-transparent text-center text-sm font-extrabold text-[#1E192B] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => stepHour(-1)}
          aria-label={`${hourLabel} -1`}
          className={`flex h-4 w-7 items-center justify-center rounded-md text-[#1E192B]/45 transition ${accentCls.arrowHover}`}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      <span className="text-sm font-extrabold text-[#1E192B]/45">:</span>

      {/* MINUTOS */}
      <div className={`flex flex-col items-center rounded-xl bg-white px-1 py-0.5 shadow-2xs ring-1 ring-[#1E192B]/5 ${accentCls.ring}`}>
        <button
          type="button"
          onClick={() => stepMinute(minuteStep)}
          aria-label={`${minuteLabel} +${minuteStep}`}
          className={`flex h-4 w-7 items-center justify-center rounded-md text-[#1E192B]/45 transition ${accentCls.arrowHover}`}
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          maxLength={2}
          aria-label={minuteLabel}
          value={minDraft}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 2);
            setMinDraft(v);
            if (v.length === 2) {
              const num = Math.min(59, Math.max(0, Number(v)));
              emit(parsed.hour, num, parsed.period);
            }
          }}
          onBlur={() => commitMinDraft(minDraft)}
          className="w-8 bg-transparent text-center text-sm font-extrabold text-[#1E192B] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => stepMinute(-minuteStep)}
          aria-label={`${minuteLabel} -${minuteStep}`}
          className={`flex h-4 w-7 items-center justify-center rounded-md text-[#1E192B]/45 transition ${accentCls.arrowHover}`}
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* AM / PM */}
      <div className="flex flex-col gap-0.5 rounded-xl bg-white p-0.5 shadow-2xs ring-1 ring-[#1E192B]/5">
        {(["AM", "PM"] as const).map((ap) => (
          <button
            key={ap}
            type="button"
            onClick={() => emit(parsed.hour, parsed.minute, ap)}
            className={`rounded-lg px-2 py-1 text-[10px] font-extrabold transition ${
              parsed.period === ap
                ? accentCls.activePill
                : "text-[#1E192B]/55 hover:bg-[#FAF8F5] hover:text-[#1E192B]"
            }`}
          >
            {ap}
          </button>
        ))}
      </div>
    </div>
  );
}
