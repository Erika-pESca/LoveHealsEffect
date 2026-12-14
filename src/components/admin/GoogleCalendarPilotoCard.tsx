"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Calendar, Check, Copy } from "lucide-react";
import { ROLE_STYLE } from "./types";

interface AdminGcalItem {
  userId: number;
  nombre: string;
  correoPlataforma: string;
  googleEmail: string;
  rol: "paciente" | "cuidador" | "sanador" | "admin";
  pilotStatus: "none" | "requested" | "approved";
  connected: boolean;
}

interface GoogleCalendarPilotoCardProps {
  isEs: boolean;
  showToast?: (msg: string) => void;
  onChanged?: () => void;
}

const ROLE_LABELS: Record<string, { es: string; en: string }> = {
  paciente: { es: "Paciente", en: "Patient" },
  cuidador: { es: "Cuidador", en: "Caregiver" },
  sanador: { es: "Sanador", en: "Healer" },
  admin: { es: "Admin", en: "Admin" },
};

export function GoogleCalendarPilotoCard({
  isEs,
  showToast,
  onChanged,
}: GoogleCalendarPilotoCardProps) {
  const t = (es: string, en: string) => (isEs ? es : en);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [items, setItems] = useState<AdminGcalItem[]>([]);

  const fetchList = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/google-calendar", {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        setItems(Array.isArray(json.items) ? json.items : []);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  const pendingEmails = useMemo(
    () =>
      items
        .filter((it) => !it.connected && it.pilotStatus === "requested")
        .map((it) => (it.googleEmail || it.correoPlataforma).trim())
        .filter(Boolean),
    [items]
  );

  const copyText = async (text: string, msg: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      showToast?.(msg);
    } catch {
      showToast?.(text);
    }
  };

  const toggleCheck = async (item: AdminGcalItem) => {
    if (item.connected) return;
    const isChecked = item.pilotStatus === "approved";
    setBusyId(item.userId);
    try {
      const res = await fetch("/api/admin/google-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isChecked
            ? { action: "unapprove_user", userId: item.userId }
            : { action: "approve_users", userIds: [item.userId], sendEmail: false }
        ),
      });
      const json = await res.json();
      if (res.ok && json?.ok) {
        setItems(Array.isArray(json.items) ? json.items : []);
        onChanged?.();
      }
    } finally {
      setBusyId(null);
    }
  };

  if (loading || items.length === 0) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-espresso/10 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-espresso/8 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EAF6F4] text-[#1E747A]">
            <Calendar className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-xs font-extrabold text-espresso">
              {t(
                "Solicitudes de Google Calendar",
                "Google Calendar Requests"
              )}
            </h3>
          </div>
        </div>

        {pendingEmails.length > 0 && (
          <button
            type="button"
            onClick={() =>
              void copyText(
                pendingEmails.join(", "),
                t("✓ Correos copiados", "✓ Emails copied")
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EAF6F4] px-3 py-1.5 text-[11px] font-bold text-[#1E747A] transition hover:bg-[#239BA2] hover:text-white"
          >
            <Copy className="h-3 w-3" />
            <span>
              {t(
                `Copiar correos pendientes (${pendingEmails.length})`,
                `Copy pending emails (${pendingEmails.length})`
              )}
            </span>
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-espresso/6 bg-[#FAF8F5] text-[11px] font-bold text-espresso/55">
              <th className="px-5 py-2.5">{t("Nombre", "Name")}</th>
              <th className="px-4 py-2.5">{t("Correo", "Email")}</th>
              <th className="px-5 py-2.5 text-right">
                {t("Agregado en Google", "Added in Google")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-espresso/6">
            {items.map((item) => {
              const email = item.googleEmail || item.correoPlataforma;
              const isChecked =
                item.connected || item.pilotStatus === "approved";
              const roleMeta = ROLE_STYLE[item.rol] || ROLE_STYLE.paciente;
              const roleLabel = ROLE_LABELS[item.rol] || ROLE_LABELS.paciente;

              return (
                <tr key={item.userId} className="hover:bg-[#FAF8F5]/60">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-espresso">
                        {item.nombre}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${roleMeta.bg} ${roleMeta.fg}`}
                      >
                        {isEs ? roleLabel.es : roleLabel.en}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-espresso/80">{email}</span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyText(
                            email,
                            t(`✓ Copiado: ${email}`, `✓ Copied: ${email}`)
                          )
                        }
                        title={t("Copiar correo", "Copy email")}
                        className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg text-espresso/45 transition hover:bg-[#EAF6F4] hover:text-[#1E747A]"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>

                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      disabled={busyId === item.userId || item.connected}
                      onClick={() => void toggleCheck(item)}
                      className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border-2 transition ${
                        isChecked
                          ? "border-[#239BA2] bg-[#239BA2] text-white"
                          : "border-espresso/25 bg-white text-transparent hover:border-[#239BA2]"
                      } disabled:cursor-default`}
                      aria-label={t("Marcar como agregado", "Mark as added")}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
