"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  MessageSquareHeart,
  Send,
  Sparkles,
} from "lucide-react";
import { Field, inputCls, PrimaryButton, Sheet } from "@/components/panel/ui";

interface SoporteSugerenciasSheetProps {
  open: boolean;
  onClose: () => void;
  t: (es: string, en: string) => string;
  isEs: boolean;
  tickets: any[];
  accentColor?: string;
  onSubmitTicket: (payload: {
    tipo: string;
    asunto: string;
    descripcion: string;
  }) => Promise<boolean>;
}

export function SoporteSugerenciasSheet({
  open,
  onClose,
  t,
  isEs,
  tickets = [],
  accentColor,
  onSubmitTicket,
}: SoporteSugerenciasSheetProps) {
  const [tipo, setTipo] = useState<"feedback" | "soporte" | "bug">("feedback");
  const [asunto, setAsunto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [sending, setSending] = useState(false);

  const typeOptions = [
    {
      id: "feedback" as const,
      icon: Sparkles,
      label: t("Sugerencia", "Suggestion"),
      hint: t("Idea o recomendación", "Idea or improvement"),
      activeCls: "border-[#c42342] bg-[#FDECEF]/70 text-[#c42342]",
      iconCls: "bg-[#FDECEF] text-[#c42342]",
    },
    {
      id: "soporte" as const,
      icon: HelpCircle,
      label: t("Necesito ayuda", "Need help"),
      hint: t("Cuenta, citas o vínculo", "Account, visits or link"),
      activeCls: "border-[#0e32f0] bg-[#EEF2FF] text-[#4c0eb3]",
      iconCls: "bg-[#EEF2FF] text-[#0e32f0]",
    },
    {
      id: "bug" as const,
      icon: AlertCircle,
      label: t("Reportar falla", "Report issue"),
      hint: t("Algo no funcionó bien", "Something didn't work"),
      activeCls: "border-[#D97706] bg-[#FFF6E5] text-[#8A5A00]",
      iconCls: "bg-[#FFF5B8] text-[#7A5D00]",
    },
  ];

  const formatDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      day: "numeric",
      month: "short",
    });
  };

  const sortedTickets = [...tickets].sort((a, b) =>
    String(b.creado_en || b.id || "").localeCompare(String(a.creado_en || a.id || ""))
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      maxWidth="max-w-lg"
      title={t("Soporte y sugerencias", "Support & suggestions")}
    >
      <div className="space-y-5">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (sending || !asunto.trim() || !descripcion.trim()) return;
            setSending(true);
            try {
              const ok = await onSubmitTicket({
                tipo,
                asunto: asunto.trim(),
                descripcion: descripcion.trim(),
              });
              if (ok) {
                setAsunto("");
                setDescripcion("");
              }
            } finally {
              setSending(false);
            }
          }}
        >
          <p className="text-xs leading-relaxed text-[#1E192B]/65">
            {t(
              "Déjanos tus recomendaciones para mejorar la plataforma o escríbenos si necesitas ayuda. El equipo de Love Heals Effect te responderá por aquí mismo.",
              "Share your suggestions to improve the platform or let us know if you need help. The Love Heals Effect team will reply right here."
            )}
          </p>

          <div className="grid grid-cols-3 gap-2.5">
            {([
              {
                id: "feedback" as const,
                icon: Sparkles,
                eyebrow: t("IDEA", "IDEA"),
                label: t("Sugerencia", "Suggestion"),
                borderAccent: "border-l-[#c42342]",
                activeBg: "bg-[#FFF9FA]",
                iconRing: "border-[#c42342]/35 text-[#c42342]",
                iconFilled: "bg-[#c42342] text-white border-[#c42342]",
                watermark: "text-[#c42342]",
              },
              {
                id: "soporte" as const,
                icon: HelpCircle,
                eyebrow: t("SOPORTE", "SUPPORT"),
                label: t("Necesito ayuda", "Need help"),
                borderAccent: "border-l-[#0e32f0]",
                activeBg: "bg-[#F7FCFB]",
                iconRing: "border-[#0e32f0]/35 text-[#0e32f0]",
                iconFilled: "bg-[#0e32f0] text-white border-[#0e32f0]",
                watermark: "text-[#0e32f0]",
              },
              {
                id: "bug" as const,
                icon: AlertCircle,
                eyebrow: t("REPORTE", "ISSUE"),
                label: t("Reportar falla", "Report issue"),
                borderAccent: "border-l-[#D97706]",
                activeBg: "bg-[#FFFDF6]",
                iconRing: "border-[#D97706]/35 text-[#D97706]",
                iconFilled: "bg-[#D97706] text-white border-[#D97706]",
                watermark: "text-[#D97706]",
              },
            ] as const).map((opt) => {
              const Icon = opt.icon;
              const selected = tipo === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTipo(opt.id)}
                  className={`relative overflow-hidden rounded-2xl border border-[#1E192B]/10 border-l-4 ${opt.borderAccent} ${
                    selected ? opt.activeBg : "bg-white"
                  } p-3 text-left shadow-[0_2px_10px_rgba(30, 25, 43,0.04)] transition hover:shadow-sm`}
                >
                  <Icon
                    aria-hidden
                    className={`pointer-events-none absolute -bottom-2 -right-2 h-12 w-12 -rotate-12 opacity-[0.07] ${opt.watermark}`}
                  />
                  <span
                    className={`relative flex h-8 w-8 items-center justify-center rounded-full border transition ${
                      selected ? opt.iconFilled : `${opt.iconRing} bg-white`
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="relative mt-2.5">
                    <span className="block text-[9px] font-extrabold uppercase tracking-[0.08em] text-[#1E192B]/45">
                      {opt.eyebrow}
                    </span>
                    <span className="block text-xs font-bold leading-tight text-[#1E192B]">
                      {opt.label}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <Field label={t("Asunto", "Subject")}>
            <input
              required
              className={inputCls}
              value={asunto}
              onChange={(e) => setAsunto(e.target.value)}
              placeholder={
                tipo === "feedback"
                  ? t("Ej: Idea para los recursos o recordatorios", "E.g. Idea for resources or reminders")
                  : tipo === "soporte"
                    ? t("Ej: Ayuda con mi sesión o cuenta", "E.g. Help with my session or account")
                    : t("Ej: No pude abrir un archivo", "E.g. Couldn't open a file")
              }
            />
          </Field>

          <Field label={t("Tu mensaje o recomendación", "Your message or recommendation")}>
            <textarea
              required
              rows={3}
              className={`${inputCls} resize-y`}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder={t(
                "Cuéntanos con detalle cómo podemos ayudarte o qué te gustaría ver en la plataforma…",
                "Tell us in detail how we can help or what you'd love to see on the platform…"
              )}
            />
          </Field>

          <PrimaryButton type="submit" color={accentColor} disabled={sending}>
            <Send className="h-4 w-4" />
            {sending
              ? t("Enviando mensaje…", "Sending message…")
              : t("Enviar al equipo", "Send to team")}
          </PrimaryButton>
        </form>

        {sortedTickets.length > 0 && (
          <div className="space-y-2.5 border-t border-[#1E192B]/8 pt-4">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#1E192B]/60">
                <MessageSquareHeart className="h-3.5 w-3.5 text-[#c42342]" />
                {t("Tus mensajes enviados", "Your sent messages")} ({sortedTickets.length})
              </h4>
            </div>

            <div className="max-h-64 space-y-2.5 overflow-y-auto pr-1">
              {sortedTickets.map((tk: any) => {
                const isResolved = tk.estado === "resuelto";
                const isInReview = tk.estado === "en_revision";
                const reply = String(tk.respuesta_admin || "").trim();

                return (
                  <div
                    key={tk.id}
                    className="rounded-2xl border border-[#1E192B]/8 bg-[#FAF8F5]/85 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#1E192B]">{tk.asunto}</span>
                      <div className="flex items-center gap-1.5">
                        {tk.creado_en && (
                          <span className="text-[10px] text-[#1E192B]/45">
                            {formatDate(tk.creado_en)}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            isResolved
                              ? "bg-[#EEF2FF] text-[#4c0eb3]"
                              : isInReview
                                ? "bg-[#FFF5B8] text-[#7A5D00]"
                                : "bg-white text-[#1E192B]/65 ring-1 ring-[#1E192B]/10"
                          }`}
                        >
                          {isResolved ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {t("Resuelto", "Resolved")}
                            </>
                          ) : isInReview ? (
                            <>
                              <Clock className="h-3 w-3" />
                              {t("En revisión", "In review")}
                            </>
                          ) : (
                            t("Enviado", "Sent")
                          )}
                        </span>
                      </div>
                    </div>

                    {tk.descripcion && (
                      <p className="mt-1 text-[11px] leading-relaxed text-[#1E192B]/65">
                        {tk.descripcion}
                      </p>
                    )}

                    {reply && (
                      <div className="mt-2.5 rounded-xl bg-white p-2.5 ring-1 ring-[#0e32f0]/25">
                        <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#4c0eb3]">
                          {t("Respuesta del equipo Love Heals", "Reply from Love Heals team")}
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#1E192B]">
                          {reply}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
