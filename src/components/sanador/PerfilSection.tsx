"use client";

import React from "react";
import {
  Camera,
  ChevronRight,
  Clock,
  Globe,
  HelpCircle,
  LogOut,
  UserCog,
} from "lucide-react";
import { CORAL } from "./types";
import {
  formatAvailabilitySummary,
  parseHealerAvailability,
} from "@/lib/horarios-sanador";
import { GoogleCalendarProfileCard } from "@/components/compartido/GoogleCalendarSyncCard";

interface PerfilSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  data: any;
  profiles: any[];
  avatarUrl?: string;
  publishedCount?: number;
  sessionsCount?: number;
  openEditProfile: () => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  setLocale: (l: "en" | "es") => void;
  handleLogout: () => void;
}

export function PerfilSection({
  t,
  isEs,
  data,
  profiles,
  avatarUrl = "",
  publishedCount = 0,
  sessionsCount = 0,
  openEditProfile,
  openSheet,
  setLocale,
  handleLogout,
}: PerfilSectionProps) {
  const userName = data?.user?.nombre || "Sanador";
  const firstName = String(userName).split(" ")[0] || "S";
  const myProfile = profiles[0] || null;
  const specialty = myProfile?.especialidad
    ? String(myProfile.especialidad).includes("·")
      ? String(myProfile.especialidad).split("·").slice(1).join("·").trim()
      : myProfile.especialidad
    : t("Especialista Love Heals", "Love Heals Specialist");
  const avail = parseHealerAvailability(myProfile?.disponibilidad_horaria);
  const availSummary = formatAvailabilitySummary(
    avail,
    isEs,
    myProfile?.modalidades || "ambas"
  );

  return (
    <main className="mx-auto mt-6 max-w-3xl space-y-6">
      <div className="animate-fade-in text-center">
        <div className="relative mx-auto inline-block">
          <div
            className={`mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br ${CORAL} text-4xl font-semibold tracking-[-0.025em] text-white shadow-lg ring-4 ring-white`}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={userName}
                className="h-full w-full object-cover"
              />
            ) : (
              firstName.charAt(0).toUpperCase()
            )}
          </div>
          <button
            type="button"
            onClick={openEditProfile}
            className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#261C14] text-white shadow-md ring-2 ring-white transition hover:bg-[#239BA2] active:scale-95"
            aria-label={t("Cambiar foto de perfil", "Change profile photo")}
            title={t("Cambiar foto de perfil", "Change profile photo")}
          >
            <Camera className="h-4 w-4" />
          </button>
        </div>

        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-espresso">
          {userName}
        </h2>
        <p className="text-xs text-espresso/55">{data?.user?.correo}</p>
        <span className="mt-2 inline-block rounded-full bg-[#FAD4DC] px-3 py-1 text-[11px] font-bold text-[#C94A6A]">
          ✨ {specialty}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { v: publishedCount, l: t("Recursos publicados", "Published resources") },
          { v: sessionsCount, l: t("Sesiones agendadas", "Scheduled sessions") },
          {
            v: avail.franjas.length,
            l: t("Horarios activos", "Active time slots"),
          },
        ].map((k) => (
          <div
            key={k.l}
            className="rounded-3xl bg-white p-4 text-center shadow-sm"
          >
            <p className="text-xl font-bold text-espresso">{k.v}</p>
            <p className="mt-0.5 text-[11px] font-medium text-espresso/55">{k.l}</p>
          </div>
        ))}
      </div>

      <GoogleCalendarProfileCard rol="sanador" isEs={isEs} />

      <div className="overflow-hidden rounded-[28px] bg-white shadow-sm">
        <button
          type="button"
          onClick={openEditProfile}
          className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-[#FFF5F0]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFE7D6] text-[#F2711C]">
            <UserCog className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-espresso">
              {t("Editar perfil, especialidad y horarios", "Edit profile, specialty & schedule")}
            </p>
            <p className="truncate text-xs text-espresso/50">
              {t(
                "Foto, bio y horarios disponibles visibles para las pacientes",
                "Photo, bio and available hours shown to patients"
              )}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-espresso/30" />
        </button>

        <button
          type="button"
          onClick={openEditProfile}
          className="flex w-full items-center gap-3 border-t border-espresso/5 px-5 py-4 text-left transition hover:bg-[#F1FAF8]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EAF6F4] text-[#166064]">
            <Clock className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-espresso">
              {t("Horarios de atención", "Availability schedule")}
            </p>
            <p className="truncate text-xs text-[#166064]">{availSummary}</p>
          </div>
          <ChevronRight className="h-4 w-4 text-espresso/30" />
        </button>

        {[
          {
            icon: Globe,
            label: t("Idioma", "Language"),
            hint: isEs ? "Español" : "English",
            action: () => setLocale(isEs ? "en" : "es"),
          },
          {
            icon: HelpCircle,
            label: t("Soporte y sugerencias", "Support & suggestions"),
            hint: (data?.tickets || []).some((tk: any) => tk.respuesta_admin)
              ? t("Con respuesta", "Replied")
              : data?.tickets?.length
                ? `${data.tickets.length}`
                : "",
            action: () => openSheet("help", { tipo: "feedback" }),
          },
        ].map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={row.action}
            className="flex w-full items-center gap-3 border-t border-espresso/5 px-5 py-4 text-left transition hover:bg-[#FFF5F0]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFE7D6] text-[#F2711C]">
              <row.icon className="h-5 w-5" />
            </span>
            <span className="flex-1 text-sm font-bold text-espresso">{row.label}</span>
            <span className="text-xs text-espresso/50">{row.hint}</span>
            <ChevronRight className="h-4 w-4 text-espresso/30" />
          </button>
        ))}

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 border-t border-espresso/5 px-5 py-4 text-left text-[#C94A6A] transition hover:bg-[#FCECEE]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FCECEE]">
            <LogOut className="h-5 w-5" />
          </span>
          <span className="flex-1 text-sm font-bold">{t("Cerrar sesión", "Log out")}</span>
        </button>
      </div>
    </main>
  );
}
