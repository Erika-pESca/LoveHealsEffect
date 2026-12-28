"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
  } | null>(null);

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

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    const updatePosition = () => {
      if (!rootRef.current) return;
      const rect = rootRef.current.getBoundingClientRect();
      const popW = Math.max(rect.width, 280);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUp = spaceBelow < 320 && spaceAbove > spaceBelow;
      const clampedLeft = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - popW - 12)
      );
      setCoords(
        openUp
          ? {
              bottom: window.innerHeight - rect.top + 8,
              left: clampedLeft,
              width: popW,
            }
          : {
              top: rect.bottom + 8,
              left: clampedLeft,
              width: popW,
            }
      );
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current &&
        !rootRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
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
    ? "bg-gradient-to-br from-[#4c0eb3] to-[#0e32f0] text-white shadow-[0_4px_12px_rgba(14,50,240,0.32)]"
    : "bg-gradient-to-br from-[#ec3657] to-[#4c0eb3] text-white shadow-[0_4px_12px_rgba(236,54,87,0.32)]";
  const todayRingCls = isTeal ? "ring-1.5 ring-[#0e32f0]" : "ring-1.5 ring-[#ec3657]";
  const hoverCls = isTeal ? "hover:bg-[#EEF2FF] hover:text-[#0e32f0]" : "hover:bg-[#FDECEF] hover:text-[#ec3657]";
  const iconColorCls = isTeal ? "text-[#0e32f0]" : "text-[#ec3657]";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[#1E192B]/12 bg-[#FAF8F5] px-4 py-2.5 text-left text-sm font-semibold text-[#1E192B] transition hover:border-[#1E192B]/25 focus:outline-none"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Calendar className={`h-4 w-4 shrink-0 ${iconColorCls}`} />
          <span className="truncate capitalize">{formattedValue}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#1E192B]/45 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: "fixed",
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className="rounded-[24px] border border-[#1E192B]/8 bg-white p-4 shadow-[0_20px_48px_rgba(30,25,43,0.18)]"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setView((p) =>
                    p.m === 0 ? { y: p.y - 1, m: 11 } : { y: p.y, m: p.m - 1 }
                  )
                }
                aria-label={isEs ? "Mes anterior" : "Previous month"}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 transition hover:bg-[#EFEAE2]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-extrabold capitalize tracking-wide text-[#1E192B]">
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
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/70 transition hover:bg-[#EFEAE2]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
              {weekHeaders.map((w) => (
                <span
                  key={w}
                  className="text-[10px] font-bold uppercase tracking-wider text-[#1E192B]/40"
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
                          ? "cursor-not-allowed text-[#1E192B]/25 line-through"
                          : `cursor-pointer bg-[#FAF8F5] text-[#1E192B]/85 ${hoverCls}`
                    } ${isToday && !isSelected ? todayRingCls : ""}`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
