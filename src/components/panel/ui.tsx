"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

/** Estilo único para inputs de los paneles (grandes, redondeados y fáciles de tocar). */
export const inputCls =
  "w-full rounded-2xl border border-espresso/12 bg-[#FAF8F5] px-4 py-3 text-sm text-espresso placeholder:text-espresso/40 transition focus:border-[#4c0eb3] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#4c0eb3]/12";

/** Hoja inferior (bottom sheet) para formularios y reproductor. */
export function Sheet({
  open,
  onClose,
  title,
  maxWidth = "max-w-lg",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handler);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="!mt-0 fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        className="absolute inset-0 bg-espresso/40 backdrop-blur-[2px]"
      />
      <div className={`relative z-10 max-h-[92vh] w-full ${maxWidth} animate-sheet-up overflow-y-auto overscroll-contain rounded-t-[32px] bg-white p-6 pb-10 shadow-2xl sm:rounded-[32px] sm:pb-6`}>
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-espresso/15 sm:hidden" />
        {title ? (
          <div className="mb-4 flex items-start justify-between gap-3">
            <h3 className="text-xl font-semibold leading-tight tracking-[-0.02em] text-espresso">
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/70 transition hover:bg-[#FDECEF] hover:text-[#ec3657]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF8F5] text-espresso/70 shadow-2xs transition hover:bg-[#FDECEF] hover:text-[#ec3657]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

/** Etiqueta + campo para formularios dentro de Sheet. */
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-espresso/80">
        {label}
      </span>
      {children}
    </label>
  );
}

/** Botón principal grande de los paneles. */
export function PrimaryButton({
  children,
  onClick,
  type = "button",
  color = "from-[#ec3657] via-[#4c0eb3] to-[#0e32f0]",
  className = "",
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  color?: string;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r ${color} px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_24px_rgba(76,14,179,0.28)] transition active:scale-[0.98] hover:brightness-105 disabled:opacity-60 disabled:pointer-events-none ${className}`}
    >
      {children}
    </button>
  );
}

/** Tarjeta base blanca redondeada. */
export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_8px_26px_rgba(80,60,90,0.07)] ${className}`}
    >
      {children}
    </div>
  );
}

/** Título de sección con acción opcional ("Ver todo"). */
export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-3 flex items-end justify-between">
      <h2 className="text-lg font-semibold tracking-[-0.02em] text-espresso">{title}</h2>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-xs font-bold text-[#c42342] hover:underline"
        >
          {action}
        </button>
      )}
    </div>
  );
}

/** Tarjeta centrada de confirmación con fondo suave e ícono grande de check. */
export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none !mt-0 fixed inset-0 z-[90] flex items-center justify-center bg-[#1E192B]/15 p-4 backdrop-blur-[1.5px] animate-fade-in">
      <div className="flex w-full max-w-[250px] flex-col items-center rounded-[28px] bg-white px-6 py-5 text-center shadow-[0_20px_50px_rgba(30, 25, 43,0.18)] ring-1 ring-[#ec3657]/20 animate-sheet-up">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#FDECEF] to-[#FAD4DC] text-[#c42342] ring-4 ring-[#FDECEF]/60">
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-6 w-6">
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
              clipRule="evenodd"
            />
          </svg>
        </span>
        <p className="mt-3 text-sm font-bold leading-snug text-[#1E192B]">{message}</p>
      </div>
    </div>
  );
}

