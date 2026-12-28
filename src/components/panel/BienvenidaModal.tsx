"use client";

import React from "react";
import { Calendar, Heart, Pill, Sparkles, X } from "lucide-react";

interface WelcomeGuideModalProps {
  open: boolean;
  onClose: () => void;
  role: "paciente" | "cuidador" | "sanador";
  userName: string;
  patientName?: string;
  isEs: boolean;
  onPrimaryAction?: () => void;
}

export function WelcomeGuideModal({
  open,
  onClose,
  role,
  userName,
  patientName = "tu paciente",
  isEs,
  onPrimaryAction,
}: WelcomeGuideModalProps) {
  if (!open) return null;

  const firstName = (userName || "").split(" ")[0] || (role === "paciente" ? "Bienvenida" : "Hola");
  const patientFirst = (patientName || "").split(" ")[0] || "ella";
  const isPaciente = role === "paciente";
  const isSanador = role === "sanador";

  const items = isSanador
    ? [
        {
          icon: Heart,
          bg: "bg-[#FAD4DC] text-[#c42342]",
          title: isEs ? "Tu perfil y especialidad" : "Your profile & specialty",
          desc: isEs
            ? "Define tu foto, nombre, especialidad y biografía tal como te verán las pacientes."
            : "Set your photo, name, specialty and bio as patients will see you.",
        },
        {
          icon: Calendar,
          bg: "bg-[#DBE4FF] text-[#4c0eb3]",
          title: isEs
            ? "Horarios Online y Presenciales"
            : "Online & In-person schedules",
          desc: isEs
            ? "Configura días, rangos automáticos de horas y tu enlace o consultorio por separado para citas Online y Presenciales."
            : "Set separate days, automatic hour ranges, and your default link or office for Online and In-person bookings.",
        },
        {
          icon: Sparkles,
          bg: "bg-[#E7E3FF] text-[#5648B8]",
          title: isEs ? "Publica tus recursos" : "Publish your resources",
          desc: isEs
            ? "Comparte meditaciones, audios, videos BAM, libros y guías gratuitas en la biblioteca."
            : "Share meditations, audio, BAM videos, books and free guides in the library.",
        },
        {
          icon: Pill,
          bg: "bg-[#FFF5B8] text-[#7A5D00]",
          title: isEs ? "Expediente y bitácoras" : "Charts & session logs",
          desc: isEs
            ? "Revisa los últimos 15 días de cada paciente, confirma citas y registra su evolución."
            : "Review each patient's past 15 days, confirm bookings and log progress.",
        },
      ]
    : isPaciente
    ? [
        {
          icon: Heart,
          bg: "bg-[#FAD4DC] text-[#c42342]",
          title: isEs ? "Tu etapa y tu ficha" : "Your stage & chart",
          desc: isEs
            ? "Indica en qué etapa te encuentras y completa tu historia, alergias y alimentación."
            : "Set your current stage and keep your history, allergies, and nutrition handy.",
        },
        {
          icon: Pill,
          bg: "bg-[#DBE4FF] text-[#4c0eb3]",
          title: isEs ? "Tus medicamentos" : "Your medications",
          desc: isEs
            ? "Ingresa tus medicinas, dosis y horarios para llevar tu control diario."
            : "Add your medications, doses, and schedules for daily tracking.",
        },
        {
          icon: Calendar,
          bg: "bg-[#FFF5B8] text-[#7A5D00]",
          title: isEs ? "Fechas y citas" : "Dates & appointments",
          desc: isEs
            ? "Registra tus próximas citas médicas, estudios y sesiones con sanadores."
            : "Log upcoming medical appointments, lab visits, and healer sessions.",
        },
        {
          icon: Sparkles,
          bg: "bg-[#E7E3FF] text-[#5648B8]",
          title: isEs ? "Disfruta los recursos" : "Enjoy the resources",
          desc: isEs
            ? "Explora meditaciones, movimiento suave, música, lecturas y Love Circles en vivo."
            : "Explore meditations, gentle movement, music, readings, and live Love Circles.",
        },
      ]
    : [
      {
        icon: Heart,
        bg: "bg-[#DBE4FF] text-[#4c0eb3]",
        title: isEs ? `Ficha y etapa de ${patientFirst}` : `${patientFirst}'s chart & stage`,
        desc: isEs
          ? `Actualiza su etapa actual, historia médica, alergias y alimentación para compartir sin repetir.`
          : `Keep ${patientFirst}'s stage, medical history, allergies, and nutrition up to date.`,
      },
      {
        icon: Pill,
        bg: "bg-[#FAD4DC] text-[#c42342]",
        title: isEs ? "Control de medicamentos" : "Medication tracking",
        desc: isEs
          ? `Ingresa sus medicinas y suplementos y marca cada dosis tomada en el día.`
          : `Add her medications and supplements and check off daily doses.`,
      },
      {
        icon: Calendar,
        bg: "bg-[#FFF5B8] text-[#7A5D00]",
        title: isEs ? "Fechas y citas médicas" : "Dates & appointments",
        desc: isEs
          ? `Registra sus próximas citas, controles y sesiones para que no se pase ninguna fecha.`
          : `Log upcoming visits, checkups, and sessions so nothing is missed.`,
      },
      {
        icon: Sparkles,
        bg: "bg-[#E7E3FF] text-[#5648B8]",
        title: isEs ? "Recursos para ambos" : "Resources for both",
        desc: isEs
          ? "Encuentra guías de cocina, pausas de calma y círculos de apoyo para ti y para ella."
          : "Find cooking guides, calm pauses, and support circles for you and her.",
      },
    ];

  return (
    <div
      className="!mt-0 fixed inset-0 z-[80] flex items-center justify-center bg-[#1E192B]/50 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-[32px] bg-white p-6 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={isEs ? "Cerrar" : "Close"}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF8F5] text-[#1E192B]/60 transition hover:bg-[#FDECEF] hover:text-[#c42342]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="pr-8">
          <img
            src="/img/logo-vertical-purple.png"
            alt="Love Heals Effect"
            className="mb-2.5 h-12 w-auto object-contain"
          />
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${isPaciente
              ? "bg-[#FDECEF] text-[#c42342]"
              : "bg-[#EEF2FF] text-[#4c0eb3]"
              }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isEs ? "Bienvenida a Love Heals Effect" : "Welcome to Love Heals Effect"}
          </span>

          <h2 className="mt-3 text-2xl font-bold tracking-[-0.025em] text-[#1E192B] sm:text-3xl">
            {isSanador
              ? isEs
                ? `¡Bienvenida/o, ${firstName}!`
                : `Welcome, ${firstName}!`
              : isPaciente
                ? isEs
                  ? `¡Bienvenida, ${firstName}!`
                  : `Welcome, ${firstName}!`
                : isEs
                  ? `¡Hola ${firstName}!`
                  : `Welcome, ${firstName}!`}
          </h2>
          <p className="mt-1 text-sm text-[#1E192B]/65">
            {isSanador
              ? isEs
                ? "Antes de empezar, configura tu perfil público, tu especialidad y tus horarios de atención para que las pacientes puedan agendar contigo:"
                : "Before starting, set up your public profile, specialty and available schedule so patients can book with you:"
              : isPaciente
                ? isEs
                  ? "Ya puedes explorar la plataforma a tu ritmo. Esto es lo que puedes hacer aquí:"
                  : "You can explore the platform at your own pace. Here is what you can do:"
                : isEs
                  ? `Desde aquí acompañas el proceso de ${patientFirst}. Esto es lo que puedes hacer:`
                  : `Here you support ${patientFirst}'s journey. Here is what you can do:`}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-2xl bg-[#FAF8F5]/80 p-3.5 ring-1 ring-[#1E192B]/5"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.bg}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E192B]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#1E192B]/65">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onPrimaryAction?.();
          }}
          className={`mt-6 w-full rounded-full py-3.5 text-sm font-bold text-white shadow-md transition hover:brightness-105 active:scale-[0.99] ${
            isPaciente || isSanador
              ? "bg-gradient-to-r from-[#ec3657] to-[#ec3657]"
              : "bg-gradient-to-r from-[#4c0eb3] to-[#0e32f0]"
          }`}
        >
          {isSanador
            ? isEs
              ? "Configurar mi perfil y horarios →"
              : "Set up my profile & schedule →"
            : isPaciente
              ? isEs
                ? "Explorar mi espacio →"
                : "Explore my space →"
              : isEs
                ? "Comenzar a acompañar →"
                : "Start supporting →"}
        </button>
        {isSanador && (
          <button
            type="button"
            onClick={onClose}
            className="mt-2.5 w-full py-1.5 text-center text-xs font-semibold text-[#1E192B]/55 hover:text-[#1E192B]"
          >
            {isEs ? "Configurar más tarde" : "Set up later"}
          </button>
        )}
      </div>
    </div>
  );
}
