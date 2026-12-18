"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

export interface DatePickerFieldProps {
  value: string; // YYYY-MM-DD
  onChange: (dateKey: string) => void;
  minDate?: string; // YYYY-MM-DD
  maxDate?: string; // YYYY-MM-DD
  isDateDisabled?: (dateKey: string) => boolean;
  accent?: "teal" | "rose";
  isEs?: boolean;
  placeholder?: string;
  className?: string;
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toKey(y: number, m: number, d: number) {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

export function DatePickerField({
  value,
  onChange,
  minDate,
  maxDate,
  isDateDisabled,
  accent = "teal",
  isEs = true,
  placeholder,
  className = "",
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const todayKeyStr = new Date().toLocaleDateString("en-CA");
  const initialDate = /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayKeyStr;

  const [view, setView] = useState<{ y: number; m: number }>(() => {
    const [yy, mm] = initialDate.split("-").map(Number);
    return {
      y: yy || new Date().getFullYear(),
      m: (mm || new Date().getMonth() + 1) - 1,
    };
  });

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    const [yy, mm] = value.split("-").map(Number);
    if (yy && mm) setView({ y: yy, m: mm - 1 });
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cells = useMemo(() => {
    const first = new Date(view.y, view.m, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
    const list: Array<{ day: number; key: string }> = [];
    for (let i = 0; i < startOffset; i++) {
      list.push({ day: 0, key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      list.push({ day: d, key: toKey(view.y, view.m, d) });
    }
    return list;
  }, [view]);

  const weekHeaders = isEs
    ? ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"]
    : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

  const monthLabel = new Date(view.y, view.m, 1).toLocaleDateString(
    isEs ? "es-ES" : "en-US",
    { month: "long", year: "numeric" }
  );

  const formattedValue = useMemo(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return placeholder || (isEs ? "Seleccionar fecha" : "Select date");
    }
    const [yy, mm, dd] = value.split("-").map(Number);
    const d = new Date(yy, mm - 1, dd, 12, 0, 0);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }, [value, isEs, placeholder]);

  const isTeal = accent === "teal";
  const selectedCls = isTeal
    ? "bg-gradient-to-br from-[#4DB6B0] to-[#239BA2] text-white shadow-[0_4px_12px_rgba(35,155,162,0.35)]"
    : "bg-gradient-to-br from-[#E8809A] to-[#D85678] text-white shadow-[0_4px_12px_rgba(232,128,154,0.35)]";
  const todayRingCls = isTeal ? "ring-1.5 ring-[#239BA2]" : "ring-1.5 ring-[#E8809A]";
  const hoverCls = isTeal ? "hover:bg-[#EAF6F4] hover:text-[#166064]" : "hover:bg-[#FCECEE] hover:text-[#C94A6A]";
  const iconColorCls = isTeal ? "text-[#239BA2]" : "text-[#D85678]";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#261C14]/12 bg-[#FAF7F2] px-4 py-2.5 text-left text-sm font-semibold text-[#261C14] transition hover:border-[#261C14]/25 focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Calendar className={`h-4 w-4 shrink-0 ${iconColorCls}`} />
          <span className="truncate capitalize">{formattedValue}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#261C14]/45 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-2 w-full min-w-[272px] rounded-[24px] border border-[#261C14]/8 bg-white p-4 shadow-[0_20px_48px_rgba(38,28,20,0.16)]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setView((p) =>
                  p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 }
                )
              }
              aria-label={isEs ? "Mes anterior" : "Previous month"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70 transition hover:bg-[#EFEAE2]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-extrabold capitalize tracking-wide text-[#261C14]">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() =>
                setView((p) =>
                  p.m === 11 ? { y: p.y + 1, m: 0 } : { y: p.y, m: p.m + 1 }
                )
              }
              aria-label={isEs ? "Mes siguiente" : "Next month"}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF7F2] text-[#261C14]/70 transition hover:bg-[#EFEAE2]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
            {weekHeaders.map((w) => (
              <span
                key={w}
                className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/40"
              >
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 place-items-center">
            {cells.map((cell) => {
              if (cell.day === 0) {
                return <span key={cell.key} className="h-8 w-8" />;
              }
              const disabledByMin = Boolean(minDate && cell.key < minDate);
              const disabledByMax = Boolean(maxDate && cell.key > maxDate);
              const disabledByCustom = Boolean(isDateDisabled?.(cell.key));
              const isDisabled = disabledByMin || disabledByMax || disabledByCustom;
              const isSelected = value === cell.key;
              const isToday = todayKeyStr === cell.key;

              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(cell.key);
                    setOpen(false);
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                    isSelected
                      ? selectedCls
                      : isDisabled
                        ? "cursor-not-allowed text-[#261C14]/25 line-through"
                        : `cursor-pointer bg-[#FAF7F2] text-[#261C14]/85 ${hoverCls}`
                  } ${isToday && !isSelected ? todayRingCls : ""}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
