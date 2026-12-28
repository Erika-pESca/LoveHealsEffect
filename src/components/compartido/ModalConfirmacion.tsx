"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, RotateCcw, Trash2, X } from "lucide-react";

export type ConfirmTone = "danger" | "restore" | "warning";

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

export interface ModalConfirmacionProps extends ConfirmOptions {
  open: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ModalConfirmacion({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}: ModalConfirmacionProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onCancel]);

  if (!open || typeof document === "undefined") return null;

  const iconCfg =
    tone === "restore"
      ? {
          bg: "bg-[#EEF2FF] text-[#0e32f0]",
          btn: "bg-[#0e32f0] hover:bg-[#4c0eb3] shadow-[0_8px_20px_rgba(14, 50, 240,0.28)]",
          Icon: RotateCcw,
        }
      : tone === "warning"
        ? {
            bg: "bg-[#FFFBEB] text-[#C27A1B]",
            btn: "bg-[#c42342] hover:bg-[#b23d5b] shadow-[0_8px_20px_rgba(201,74,106,0.28)]",
            Icon: AlertTriangle,
          }
        : {
            bg: "bg-[#FDECEF] text-[#c42342]",
            btn: "bg-[#c42342] hover:bg-[#b23d5b] shadow-[0_8px_20px_rgba(201,74,106,0.28)]",
            Icon: Trash2,
          };

  const { Icon } = iconCfg;

  return createPortal(
    <div
      className="fixed inset-0 z-[98] flex items-center justify-center bg-[#1E192B]/50 p-4 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-[28px] border border-white/90 bg-white p-6 text-[#1E192B] shadow-[0_24px_60px_rgba(30, 25, 43,0.22)] sm:p-7"
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={cancelLabel}
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/55 transition hover:bg-[#FDECEF] hover:text-[#c42342]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-4">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconCfg.bg}`}
          >
            <Icon className="h-5 w-5" />
          </span>

          <div className="min-w-0 flex-1 pr-4">
            <span className="inline-block rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#1E192B]/50">
              Love Heals Effect
            </span>
            <h3 className="mt-1.5 text-lg font-extrabold leading-snug text-[#1E192B]">
              {title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#1E192B]/70">
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-full border border-[#1E192B]/15 bg-white px-5 py-2.5 text-xs font-bold text-[#1E192B]/80 transition hover:bg-[#FAF8F5]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cursor-pointer rounded-full px-5 py-2.5 text-xs font-bold text-white transition active:scale-[0.98] ${iconCfg.btn}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Hook para pedir confirmación con modal propio de Love Heals Effect en vez de window.confirm().
 */
export function useModalConfirmacion() {
  const [state, setState] = useState<(ConfirmOptions & { open: boolean })>({
    open: false,
    title: "",
    description: "",
  });
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const pedirConfirmacion = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
      setState({ ...opts, open: true });
    });
  }, []);

  const handleClose = useCallback((accepted: boolean) => {
    setState((prev) => ({ ...prev, open: false }));
    if (resolverRef.current) {
      resolverRef.current(accepted);
      resolverRef.current = null;
    }
  }, []);

  const modalProps: ModalConfirmacionProps = {
    ...state,
    onConfirm: () => handleClose(true),
    onCancel: () => handleClose(false),
  };

  return { pedirConfirmacion, modalProps };
}
