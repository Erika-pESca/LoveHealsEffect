"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Languages, X } from "lucide-react";

export interface RevisionTraduccionItem {
  id: string;
  label: string;
  source: string;
  translated: string;
  previousTarget: string;
  failed: boolean;
  reason: "changed" | "missing";
}

interface RevisionTraduccionModalProps {
  open: boolean;
  items: RevisionTraduccionItem[];
  sourceLang: "es" | "en";
  t: (es: string, en: string) => string;
  onConfirm: (values: Record<string, string>) => void;
  onCancel: () => void;
}

const LANG_LABEL = { es: "Español", en: "English" } as const;

/**
 * Muestra lado a lado cada texto modificado y su traducción para que el admin
 * la revise o corrija antes de publicar. Nada se publica sin esta confirmación.
 */
export function RevisionTraduccionModal({
  open,
  items,
  sourceLang,
  t,
  onConfirm,
  onCancel,
}: RevisionTraduccionModalProps) {
  const targetLang = sourceLang === "es" ? "en" : "es";
  const [values, setValues] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setValues(Object.fromEntries(items.map((it) => [it.id, it.translated])));
  }, [open, items]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onCancel]);

  if (!open) return null;

  const emptyCount = items.filter((it) => !(values[it.id] || "").trim()).length;
  const failedCount = items.filter(
    (it) =>
      it.failed &&
      (values[it.id] || "").trim().toLowerCase() === it.source.toLowerCase()
  ).length;

  return (
    <div
      data-no-auto-translate="true"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#261C14]/45 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-[28px] border border-white/90 bg-white text-[#261C14] shadow-[0_24px_60px_rgba(38,28,20,0.22)]"
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label={t("Cancelar", "Cancel")}
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#FAF8F5] text-[#261C14]/55 transition hover:bg-[#FCECEE] hover:text-[#C94A6A]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-4 border-b border-[#261C14]/10 p-6 pr-14">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EAF6F4] text-[#239BA2]">
            <Languages className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold leading-snug">
              {t("Revisa la traducción antes de publicar", "Review the translation before publishing")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#261C14]/70">
              {t(
                `Solo se tradujeron los textos que cambiaron o que no tenían versión en ${LANG_LABEL[targetLang]}. Puedes corregir cualquier traducción; lo que confirmes aquí es exactamente lo que se publica.`,
                `Only texts that changed or had no ${LANG_LABEL[targetLang]} version were translated. You can correct any translation; what you confirm here is exactly what gets published.`
              )}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-6">
          {items.map((it) => {
            const value = values[it.id] ?? "";
            const stillFailed =
              it.failed && value.trim().toLowerCase() === it.source.toLowerCase();
            const isEmpty = !value.trim();
            return (
              <div
                key={it.id}
                className={`rounded-2xl border p-3 ${
                  isEmpty || stillFailed
                    ? "border-[#C27A1B]/40 bg-[#FFF4E2]/60"
                    : "border-[#261C14]/10 bg-[#FAF8F5]/60"
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <code className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#261C14]/70">
                    {it.label}
                  </code>
                  {it.reason === "missing" && (
                    <span className="rounded-full bg-[#EAF6F4] px-2 py-0.5 text-[10px] font-extrabold text-[#1E747A]">
                      {t("Faltaba traducción", "Missing translation")}
                    </span>
                  )}
                  {(isEmpty || stillFailed) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4E2] px-2 py-0.5 text-[10px] font-extrabold text-[#C27A1B]">
                      <AlertTriangle className="h-3 w-3" />
                      {t(
                        "No se pudo traducir automáticamente: escríbela tú",
                        "Could not auto-translate: please write it"
                      )}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-[11px] font-bold text-[#261C14]/55">
                      {LANG_LABEL[sourceLang]}
                    </span>
                    <p className="whitespace-pre-wrap rounded-xl border border-[#261C14]/10 bg-white px-3 py-2 text-sm leading-relaxed">
                      {it.source}
                    </p>
                  </div>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-bold text-[#261C14]/55">
                      {LANG_LABEL[targetLang]}
                    </span>
                    <textarea
                      className="w-full resize-y rounded-xl border border-[#261C14]/15 bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:border-[#239BA2]"
                      rows={Math.min(6, Math.max(2, Math.ceil(it.source.length / 48)))}
                      value={value}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [it.id]: e.target.value }))
                      }
                    />
                  </label>
                </div>
                {it.previousTarget && it.previousTarget !== value.trim() && (
                  <p className="mt-1.5 text-[11px] text-[#261C14]/50">
                    {t("Antes:", "Before:")} {it.previousTarget}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#261C14]/10 p-5">
          <span className="text-[11px] text-[#261C14]/60">
            {emptyCount > 0
              ? t(
                  `${emptyCount} texto(s) vacío(s): complétalos para publicar.`,
                  `${emptyCount} empty text(s): fill them in to publish.`
                )
              : failedCount > 0
                ? t(
                    `${failedCount} texto(s) quedaron igual al original; revísalos.`,
                    `${failedCount} text(s) are identical to the original; please review.`
                  )
                : ""}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer rounded-full border border-[#261C14]/15 bg-white px-5 py-2.5 text-xs font-bold text-[#261C14]/80 transition hover:bg-[#FAF8F5]"
            >
              {t("Seguir editando", "Keep editing")}
            </button>
            <button
              type="button"
              disabled={emptyCount > 0}
              onClick={() => onConfirm(values)}
              className="cursor-pointer rounded-full bg-[#C94A6A] px-5 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_rgba(201,74,106,0.28)] transition hover:bg-[#b23d5b] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("Confirmar y publicar", "Confirm & publish")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
