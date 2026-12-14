"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Download,
  HeartHandshake,
  HelpCircle,
  Layers,
  MessageSquareHeart,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Video,
  Wind,
} from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";
import { TYPE_META } from "@/components/paciente/types";
import { getResourcePhotoUrl } from "@/components/compartido/ReproductorRecursos";
import { ROLE_STYLE } from "./types";

interface InicioSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  metrics: any;
  goToTab: (tab: string) => void;
  familyCells: any[];
  users?: any[];
  contents?: any[];
  sessions?: any[];
  tickets?: any[];
  payments?: any[];
  circleRegistrations?: any[];
  setSelectedId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  onViewCircleAttendees?: (circle: any) => void;
  handleExport?: () => void;
}

export function InicioSection({
  t,
  isEs,
  metrics,
  goToTab,
  familyCells = [],
  users = [],
  contents = [],
  sessions = [],
  tickets = [],
  payments = [],
  circleRegistrations = [],
  setSelectedId,
  openSheet,
  onViewCircleAttendees,
  handleExport,
}: InicioSectionProps) {
  const [circleIdx, setCircleIdx] = useState(0);

  const stats = useMemo(() => {
    const userMap = new Map<number, any>();
    users.forEach((u: any) => {
      if (u?.id) userMap.set(Number(u.id), u);
    });

    /* 1. Recursos de la biblioteca */
    const libraryResources = contents
      .filter(
        (c: any) =>
          c.tipo_registro !== "perfil_sanador" &&
          c.tipo_registro !== "categoria_recurso" &&
          c.nivel !== "__CAT_RECURSO__" &&
          c.nivel !== "__WEB_CMS__" &&
          !String(c.nivel || "").startsWith("__GOOGLE_CALENDAR") &&
          c.tipo_registro !== "workshop" &&
          c.tipo_contenido !== "love_circle" &&
          c.tipo_contenido !== "workshop"
      )
      .sort((a: any, b: any) => Number(b.id || 0) - Number(a.id || 0));

    const freeResources = libraryResources.filter(
      (r: any) => r.es_gratuito !== false && Number(r.costo_usd || 0) <= 0
    );
    const paidResources = libraryResources.filter(
      (r: any) => r.es_gratuito === false || Number(r.costo_usd || 0) > 0
    );

    const videoTypes = ["video_bam", "tapping_eft", "guia_autocuidado"];
    const audioTypes = ["meditacion_audio", "musicoterapia", "spotify", "podcast"];
    const videoCount = libraryResources.filter((r: any) =>
      videoTypes.includes(r.tipo_contenido)
    ).length;
    const audioCount = libraryResources.filter((r: any) =>
      audioTypes.includes(r.tipo_contenido)
    ).length;
    const docBookCount = Math.max(0, libraryResources.length - videoCount - audioCount);

    /* 2. Healing Circles / Encuentros */
    const liveCircles = contents
      .filter(
        (c: any) =>
          (c.tipo_registro === "workshop" ||
            c.tipo_contenido === "love_circle" ||
            c.tipo_contenido === "workshop") &&
          c.nivel !== "__CAT_RECURSO__"
      )
      .sort((a: any, b: any) =>
        String(a.fecha_evento || "").localeCompare(String(b.fecha_evento || ""))
      );

    const nowMs = Date.now();
    const upcomingCircles = liveCircles.filter((c: any) => {
      if (!c.fecha_evento) return true;
      const ms = new Date(c.fecha_evento).getTime();
      return Number.isNaN(ms) || ms >= nowMs - 2 * 60 * 60 * 1000;
    });

    /* 3. Usuarios y roles */
    const patients = users.filter((u: any) => u.rol === "paciente");
    const caregivers = users.filter((u: any) => u.rol === "cuidador");
    const healers = users.filter((u: any) => u.rol === "sanador");
    const admins = users.filter((u: any) => u.rol === "admin");
    const activeUsersCount = users.filter(
      (u: any) => u.estado !== "pendiente_activacion" && u.estado !== "inactivo"
    ).length;
    const pendingActivation = users.filter(
      (u: any) => u.estado === "pendiente_activacion"
    );

    /* 4. Familias y etapas */
    const linkedFamilies = familyCells.filter(
      (fc: any) => fc.paciente_usuario_id && fc.cuidador_usuario_id
    );
    const unlinkedFamilies = familyCells.filter(
      (fc: any) => !fc.paciente_usuario_id || !fc.cuidador_usuario_id
    );

    const stageDistribution = STAGES.map((st) => {
      const count = familyCells.filter(
        (fc: any) => (fc.etapa_actual || "recien_diagnosticado") === st.id
      ).length;
      return { ...st, count };
    });

    /* 5. Soporte y sugerencias */
    const openTickets = tickets.filter((tk: any) => tk.estado !== "resuelto");
    const inReviewTickets = tickets.filter((tk: any) => tk.estado === "en_revision");
    const resolvedTickets = tickets.filter((tk: any) => tk.estado === "resuelto");
    const latestTickets = [...tickets].sort((a: any, b: any) => {
      if (a.estado !== "resuelto" && b.estado === "resuelto") return -1;
      if (a.estado === "resuelto" && b.estado !== "resuelto") return 1;
      return Number(b.id || 0) - Number(a.id || 0);
    });

    /* 6. Pagos y monetización de recursos */
    const resourcePayments = payments.filter(
      (p: any) => p.tipo_pago !== "suscripcion_familiar"
    );
    const completedResourcePayments = resourcePayments.filter(
      (p: any) => p.estado_pago === "completado"
    );
    const pendingResourcePayments = resourcePayments.filter(
      (p: any) => p.estado_pago === "pendiente"
    );
    const resourceRevenueUsd = completedResourcePayments.reduce(
      (acc: number, p: any) => acc + Number(p.monto_usd || 0),
      0
    );

    /* 7. Pulso compacto de sesiones 1 a 1 */
    const oneOnOneSessions = sessions.filter(
      (s: any) => !/\[CIRCLE:\d+\]/i.test(String(s.enlace_o_lugar || ""))
    );
    const upcomingOneOnOne = oneOnOneSessions.filter(
      (s: any) =>
        (s.estado_cita === "programada" || s.estado_cita === "reprogramada") &&
        !Number.isNaN(new Date(s.fecha_sesion).getTime()) &&
        new Date(s.fecha_sesion).getTime() >= nowMs - 2 * 60 * 60 * 1000
    );
    const confirmedSessionsCount = upcomingOneOnOne.filter((s: any) =>
      /\[CONFIRMADA\]/i.test(String(s.enlace_o_lugar || ""))
    ).length;
    const awaitingHealerCount = Math.max(
      0,
      upcomingOneOnOne.length - confirmedSessionsCount
    );
    const completedLogsCount = oneOnOneSessions.filter(
      (s: any) => s.estado_cita === "completada"
    ).length;

    return {
      userMap,
      libraryResources,
      freeResources,
      paidResources,
      videoCount,
      audioCount,
      docBookCount,
      circlesToShow: upcomingCircles.length > 0 ? upcomingCircles : liveCircles,
      liveCirclesCount: liveCircles.length,
      patientsCount: patients.length,
      caregiversCount: caregivers.length,
      healersCount: healers.length,
      adminsCount: admins.length,
      activeUsersCount,
      pendingActivation,
      linkedFamilies,
      unlinkedFamilies,
      stageDistribution,
      openTickets,
      inReviewTicketsCount: inReviewTickets.length,
      resolvedTicketsCount: resolvedTickets.length,
      latestTickets,
      resourcePayments,
      completedResourcePayments,
      pendingResourcePaymentsCount: pendingResourcePayments.length,
      resourceRevenueUsd,
      confirmedSessionsCount,
      awaitingHealerCount,
      completedLogsCount,
    };
  }, [contents, users, familyCells, tickets, payments, sessions]);

  /* Encuentro seleccionado para ver quién se inscribió y quién no */
  const activeCircle = stats.circlesToShow.length
    ? stats.circlesToShow[circleIdx % stats.circlesToShow.length]
    : null;

  const circleParticipation = useMemo(() => {
    if (!activeCircle) {
      return { registeredList: [], notRegisteredList: [], pct: 0 };
    }

    const regs = circleRegistrations.filter(
      (r: any) => Number(r.circleId) === Number(activeCircle.id)
    );

    const registeredFamilyIds = new Set<number>();
    const registeredUserIds = new Set<number>();

    const registeredList = regs.map((r: any) => {
      const cell = r.familyCell;
      const regUser = r.registeredByUser;
      if (cell?.id) registeredFamilyIds.add(Number(cell.id));
      if (regUser?.id) registeredUserIds.add(Number(regUser.id));
      if (cell?.paciente_usuario_id) registeredUserIds.add(Number(cell.paciente_usuario_id));

      const avatar = cell?.bienestar_diario?._profile_avatar || "";
      const displayName =
        regUser?.nombre || cell?.nombre_paciente || t("Participante", "Participant");
      const roleTag =
        r.asistenteRol === "ambos"
          ? t("Paciente + Cuidador", "Patient + Caregiver")
          : r.asistenteRol === "cuidador"
            ? t("Cuidador", "Caregiver")
            : t("Paciente", "Patient");

      return {
        id: String(r.sessionId),
        name: displayName,
        subtitle: cell?.nombre_paciente && regUser?.nombre !== cell.nombre_paciente
          ? `${t("Familia de", "Family of")} ${cell.nombre_paciente}`
          : regUser?.correo || "",
        roleTag,
        avatar,
      };
    });

    /* Familias / usuarios elegibles según público objetivo del encuentro que AÚN NO se han inscrito */
    const targetAudience = activeCircle.publico_objetivo || "ambos";
    const notRegisteredList: Array<{
      id: string;
      userId: number | null;
      name: string;
      subtitle: string;
      avatar: string;
    }> = [];

    if (targetAudience === "cuidador") {
      users
        .filter((u: any) => u.rol === "cuidador" && !registeredUserIds.has(Number(u.id)))
        .forEach((u: any) => {
          const linkedCell = familyCells.find(
            (fc: any) => Number(fc.cuidador_usuario_id) === Number(u.id)
          );
          if (linkedCell && registeredFamilyIds.has(Number(linkedCell.id))) return;
          notRegisteredList.push({
            id: `u-${u.id}`,
            userId: Number(u.id),
            name: u.nombre,
            subtitle: linkedCell
              ? `${t("Cuidador de", "Caregiver of")} ${linkedCell.nombre_paciente}`
              : u.correo,
            avatar: "",
          });
        });
    } else {
      familyCells.forEach((cell: any) => {
        if (registeredFamilyIds.has(Number(cell.id))) return;
        if (
          cell.paciente_usuario_id &&
          registeredUserIds.has(Number(cell.paciente_usuario_id))
        ) {
          return;
        }
        const avatar = cell?.bienestar_diario?._profile_avatar || "";
        const hasCaregiver = Boolean(cell.caregiverUser?.nombre);
        notRegisteredList.push({
          id: `f-${cell.id}`,
          userId: cell.paciente_usuario_id ? Number(cell.paciente_usuario_id) : null,
          name: cell.nombre_paciente || cell.patientUser?.nombre || t("Familia", "Family"),
          subtitle: hasCaregiver
            ? `${t("Con cuidador:", "With caregiver:")} ${cell.caregiverUser.nombre.split(" ")[0]}`
            : t("Sin cuidador vinculado", "No linked caregiver"),
          avatar,
        });
      });
    }

    const totalEligible = Math.max(1, registeredList.length + notRegisteredList.length);
    const pct =
      registeredList.length + notRegisteredList.length === 0
        ? 0
        : Math.round((registeredList.length / totalEligible) * 100);

    return { registeredList, notRegisteredList, pct };
  }, [activeCircle, circleRegistrations, familyCells, users, t]);

  const formatDateTime = (iso?: string) => {
    if (!iso) return t("Fecha por definir", "Date TBD");
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const audienceLabel = (pub?: string) => {
    if (pub === "paciente") return t("Pacientes", "Patients");
    if (pub === "cuidador") return t("Cuidadores", "Caregivers");
    return t("Familias", "Families");
  };

  const roleLabels: Record<string, string> = {
    paciente: t("Paciente", "Patient"),
    cuidador: t("Cuidador", "Caregiver"),
    sanador: t("Sanador", "Healer"),
    admin: "Admin",
  };

  /* Donut de usuarios por rol */
  const totalUsersSafe = Math.max(1, users.length);
  const donutSegments = [
    { label: t("Pacientes", "Patients"), value: stats.patientsCount, color: "#E8809A" },
    { label: t("Cuidadores", "Caregivers"), value: stats.caregiversCount, color: "#239BA2" },
    { label: t("Sanadores", "Healers"), value: stats.healersCount, color: "#F59E0B" },
    { label: "Admins", value: stats.adminsCount, color: "#8B6FD6" },
  ];
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <main className="mt-6 space-y-6 pb-20 font-sans text-[#261C14]">
      {/* ===================================================================== */}
      {/* 1. CABECERA EJECUTIVA + ACCIONES RÁPIDAS                              */}
      {/* ===================================================================== */}
      <section className="rounded-[32px] bg-gradient-to-br from-[#FFF1E6] via-[#FFF8FA] to-[#F1ECFF] p-6 shadow-xs ring-1 ring-[#261C14]/5">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#C94A6A] shadow-2xs">
                <ShieldCheck className="h-3.5 w-3.5 text-[#E8809A]" />
                {t("Panel Administrador · Love Heals Effect", "Admin Panel · Love Heals Effect")}
              </span>
              {stats.openTickets.length > 0 && (
                <button
                  type="button"
                  onClick={() => goToTab("alertas")}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FCECEE] px-3 py-1 text-[11px] font-bold text-[#C94A6A] transition hover:bg-[#FAD4DC]"
                >
                  <MessageSquareHeart className="h-3 w-3" />
                  {stats.openTickets.length}{" "}
                  {t("mensajes de soporte por responder", "open support messages")}
                </button>
              )}
              {stats.pendingActivation.length > 0 && (
                <button
                  type="button"
                  onClick={() => goToTab("familias")}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFF1B8] px-3 py-1 text-[11px] font-bold text-[#8A6A00] transition hover:brightness-95"
                >
                  <UserCheck className="h-3 w-3" />
                  {stats.pendingActivation.length}{" "}
                  {t("cuentas por activar", "pending activation")}
                </button>
              )}
            </div>

            <h2 className="mt-2.5 text-2xl font-bold leading-snug tracking-[-0.02em] text-[#261C14] sm:text-3xl">
              {t("Resumen general de ", "Executive overview of ")}
              <span className="font-serif font-normal italic text-[#E8809A]">
                {t("usuarios, recursos y comunidad.", "users, resources & community.")}
              </span>
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#261C14]/70">
              {t(
                "Supervisa inscripciones a encuentros, crecimiento de familias, mensajes de soporte y monetización del catálogo.",
                "Monitor circle registrations, family growth, support inbox, and resource catalog monetization."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openSheet("new-user", { rol: "paciente" })}
              className="inline-flex items-center gap-2 rounded-full bg-[#261C14] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#3A2C21]"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {t("Invitar usuario", "Invite user")}
            </button>
            <button
              type="button"
              onClick={() =>
                openSheet("cms", {
                  tipo: "meditacion_audio",
                  publico: "ambos",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#E8809A] to-[#D85678] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("Publicar recurso", "Publish resource")}
            </button>
            <button
              type="button"
              onClick={() =>
                openSheet("healing-circle", {
                  publico: "ambos",
                  duracion: "60 min",
                  anfitrion: "Kelsie & Omar",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1b7f85]"
            >
              <Calendar className="h-3.5 w-3.5" />
              {t("Programar círculo", "Schedule circle")}
            </button>
            {handleExport && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2.5 text-xs font-bold text-[#261C14] shadow-2xs ring-1 ring-[#261C14]/10 transition hover:bg-white"
              >
                <Download className="h-3.5 w-3.5 text-[#239BA2]" />
                {t("Respaldo", "Backup")}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. 4 TARJETAS KPI EJECUTIVAS (ESTILO CON BORDE LATERAL Y MARCA AGUA)  */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Usuarios */}
        <button
          type="button"
          onClick={() => goToTab("familias")}
          className="group relative overflow-hidden rounded-[24px] border border-[#261C14]/8 border-l-4 border-l-[#239BA2] bg-white p-5 text-left shadow-2xs transition hover:shadow-md"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#239BA2]/25 bg-[#EAF6F4] text-[#239BA2]">
            <Users className="h-4 w-4" />
          </div>
          <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[#261C14]/45">
            {t("Comunidad", "Community")}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#261C14]">
            {users.length}{" "}
            <span className="text-sm font-bold text-[#261C14]/65">
              {t("usuarios", "users")}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#261C14]/60">
            {stats.activeUsersCount} {t("activos", "active")} ·{" "}
            {stats.pendingActivation.length} {t("por activar", "pending")}
          </p>
          <Users className="pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 -rotate-12 text-[#239BA2]/8 transition group-hover:scale-105" />
        </button>

        {/* KPI 2: Familias */}
        <button
          type="button"
          onClick={() => goToTab("familias")}
          className="group relative overflow-hidden rounded-[24px] border border-[#261C14]/8 border-l-4 border-l-[#E8809A] bg-white p-5 text-left shadow-2xs transition hover:shadow-md"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8809A]/30 bg-[#FCECEE] text-[#C94A6A]">
            <HeartHandshake className="h-4 w-4" />
          </div>
          <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[#261C14]/45">
            {t("Familias registradas", "Registered families")}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#261C14]">
            {familyCells.length}{" "}
            <span className="text-sm font-bold text-[#261C14]/65">
              {t("familias", "families")}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#261C14]/60">
            {stats.linkedFamilies.length} {t("con cuidador", "with caregiver")} ·{" "}
            {stats.unlinkedFamilies.length} {t("sin vincular", "unlinked")}
          </p>
          <HeartHandshake className="pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 -rotate-12 text-[#E8809A]/10 transition group-hover:scale-105" />
        </button>

        {/* KPI 3: Recursos e Inscritos */}
        <button
          type="button"
          onClick={() => goToTab("contenidos")}
          className="group relative overflow-hidden rounded-[24px] border border-[#261C14]/8 border-l-4 border-l-[#8B6FD6] bg-white p-5 text-left shadow-2xs transition hover:shadow-md"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#8B6FD6]/25 bg-[#F3EEFF] text-[#6D4FC2]">
            <Layers className="h-4 w-4" />
          </div>
          <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[#261C14]/45">
            {t("Recursos y encuentros", "Resources & circles")}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#261C14]">
            {stats.libraryResources.length}{" "}
            <span className="text-sm font-bold text-[#261C14]/65">
              {t("recursos", "resources")}
            </span>
          </p>
          <p className="mt-1 text-xs text-[#261C14]/60">
            {stats.liveCirclesCount} {t("círculos", "circles")} ·{" "}
            {circleRegistrations.length} {t("inscripciones", "registrations")}
          </p>
          <Layers className="pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 -rotate-12 text-[#8B6FD6]/10 transition group-hover:scale-105" />
        </button>

        {/* KPI 4: Pagos de Recursos */}
        <button
          type="button"
          onClick={() => goToTab("contenidos")}
          className="group relative overflow-hidden rounded-[24px] border border-[#261C14]/8 border-l-4 border-l-[#D99B26] bg-white p-5 text-left shadow-2xs transition hover:shadow-md"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D99B26]/30 bg-[#FFF7E6] text-[#9A6700]">
            <DollarSign className="h-4 w-4" />
          </div>
          <p className="mt-3 text-[11px] font-extrabold uppercase tracking-wider text-[#261C14]/45">
            {t("Pagos de recursos", "Resource payments")}
          </p>
          <p className="mt-0.5 text-2xl font-extrabold text-[#261C14]">
            ${stats.resourceRevenueUsd.toFixed(2)}{" "}
            <span className="text-xs font-bold text-[#261C14]/55">USD</span>
          </p>
          <p className="mt-1 text-xs text-[#261C14]/60">
            {stats.paidResources.length} {t("de pago", "paid")} ·{" "}
            {stats.freeResources.length} {t("gratuitos", "free")}
          </p>
          <CreditCard className="pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 -rotate-12 text-[#D99B26]/12 transition group-hover:scale-105" />
        </button>
      </section>

      {/* ===================================================================== */}
      {/* 3. RECURSOS + ¿QUIÉN SE INSCRIBIÓ Y QUIÉN NO? (7) | FAMILIAS (5)      */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Control visual de inscritos a encuentros + Biblioteca con fotos */}
        <div className="space-y-6 lg:col-span-7">
          {/* A) Encuentros y Talleres: ¿Quién se inscribió y quién falta? */}
          <div className="overflow-hidden rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#239BA2]">
                  {t("Participación en encuentros", "Circle & workshop attendance")}
                </span>
                <h3 className="mt-0.5 text-lg font-bold text-[#261C14]">
                  {t("¿Quién se inscribió y quién falta?", "Who registered & who hasn't yet")}
                </h3>
              </div>

              {stats.circlesToShow.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {stats.circlesToShow.slice(0, 4).map((c: any, idx: number) => {
                    const selected = idx === circleIdx % stats.circlesToShow.length;
                    return (
                      <button
                        key={c.id || idx}
                        type="button"
                        onClick={() => setCircleIdx(idx)}
                        className={`max-w-[140px] truncate rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          selected
                            ? "bg-[#239BA2] text-white shadow-2xs"
                            : "bg-[#FAF7F2] text-[#261C14]/65 hover:bg-[#EAF6F4]"
                        }`}
                      >
                        {isEs ? c.titulo_es : c.titulo_en || c.titulo_es}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {!activeCircle ? (
              <div className="mt-4 rounded-3xl bg-[#FAF7F2] p-6 text-center">
                <p className="text-sm font-bold text-[#261C14]">
                  {t("Aún no hay encuentros programados", "No gatherings scheduled yet")}
                </p>
                <p className="mt-1 text-xs text-[#261C14]/60">
                  {t(
                    "Programa un Healing Circle para ver en tiempo real qué familias ya se inscribieron y quiénes faltan.",
                    "Schedule a Healing Circle to track which families signed up and who hasn't yet."
                  )}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openSheet("healing-circle", {
                      publico: "ambos",
                      duracion: "60 min",
                      anfitrion: "Kelsie & Omar",
                    })
                  }
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#239BA2] px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("Programar encuentro", "Schedule circle")}
                </button>
              </div>
            ) : (
              <>
                {/* Portada fotográfica real del encuentro seleccionado */}
                <div className="mt-4 flex flex-col gap-4 rounded-[26px] bg-gradient-to-br from-[#F9E3EC] via-[#FDEFF4] to-[#E6F4F2] p-4 sm:flex-row sm:items-center">
                  <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-[20px] sm:h-36 sm:w-48">
                    <img
                      src={activeCircle.imagen_url || "/img/love-circle.jpg"}
                      alt={isEs ? activeCircle.titulo_es : activeCircle.titulo_en}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-[#239BA2] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                      {audienceLabel(activeCircle.publico_objetivo)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#239BA2]">
                      📅 {formatDateTime(activeCircle.fecha_evento)} ·{" "}
                      {activeCircle.disponibilidad_horaria?.anfitrion || "Kelsie & Omar"}
                    </p>
                    <h4 className="mt-1 line-clamp-1 font-serif text-xl font-bold text-[#261C14]">
                      {isEs
                        ? activeCircle.titulo_es
                        : activeCircle.titulo_en || activeCircle.titulo_es}
                    </h4>

                    {/* Barra de progreso de familias inscritas */}
                    <div className="mt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#166064]">
                          {circleParticipation.registeredList.length}{" "}
                          {t("inscritos", "registered")}
                        </span>
                        <span className="text-[#261C14]/60">
                          {circleParticipation.notRegisteredList.length}{" "}
                          {t("sin inscribirse aún", "not registered yet")} (
                          {circleParticipation.pct}%)
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/80">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#239BA2] to-[#E8809A] transition-all"
                          style={{ width: `${Math.max(6, circleParticipation.pct)}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {onViewCircleAttendees && (
                        <button
                          type="button"
                          onClick={() => onViewCircleAttendees(activeCircle)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#261C14] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#239BA2]"
                        >
                          <Users className="h-3.5 w-3.5" />
                          {t("Ver fichas e inscritos", "View full attendee list")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          openSheet("healing-circle", {
                            editId: String(activeCircle.id),
                            tipo: activeCircle.tipo_contenido || "love_circle",
                            publico: activeCircle.publico_objetivo || "ambos",
                            nivel: activeCircle.nivel || "",
                            tituloEs: activeCircle.titulo_es || "",
                            descEs: activeCircle.descripcion_es || "",
                            fecha: activeCircle.fecha_evento
                              ? String(activeCircle.fecha_evento).slice(0, 16)
                              : "",
                            duracion: activeCircle.duracion || "60 min",
                            anfitrion:
                              activeCircle.disponibilidad_horaria?.anfitrion ||
                              "Kelsie & Omar",
                            url: activeCircle.media_url || "",
                            imagenUrl: activeCircle.imagen_url || "",
                            videoPromoUrl:
                              activeCircle.disponibilidad_horaria?.video_promo_url || "",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#261C14] shadow-2xs transition hover:bg-[#FAF7F2]"
                      >
                        <Pencil className="h-3 w-3 text-[#C94A6A]" />
                        {t("Editar encuentro", "Edit circle")}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Dos columnas: YA INSCRITOS vs AÚN NO INSCRITOS */}
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {/* Columna 1: Ya inscritos */}
                  <div className="rounded-2xl bg-[#EAF6F4]/55 p-3.5 ring-1 ring-[#239BA2]/15">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#166064]">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#239BA2]" />
                        {t("Ya inscritos", "Registered")} (
                        {circleParticipation.registeredList.length})
                      </span>
                    </div>

                    {circleParticipation.registeredList.length === 0 ? (
                      <p className="mt-3 py-3 text-center text-xs text-[#261C14]/55">
                        {t(
                          "Nadie se ha inscrito todavía.",
                          "No one has registered yet."
                        )}
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2">
                        {circleParticipation.registeredList.slice(0, 4).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2 shadow-2xs"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {p.avatar ? (
                                <img
                                  src={p.avatar}
                                  alt={p.name}
                                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF6F4] text-[11px] font-bold text-[#166064]">
                                  {String(p.name || "P").charAt(0).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#261C14]">
                                  {p.name}
                                </p>
                                {p.subtitle && (
                                  <p className="truncate text-[10px] text-[#261C14]/55">
                                    {p.subtitle}
                                  </p>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#EAF6F4] px-2 py-0.5 text-[10px] font-bold text-[#166064]">
                              {p.roleTag}
                            </span>
                          </div>
                        ))}
                        {circleParticipation.registeredList.length > 4 &&
                          onViewCircleAttendees && (
                            <button
                              type="button"
                              onClick={() => onViewCircleAttendees(activeCircle)}
                              className="w-full pt-1 text-center text-[11px] font-bold text-[#166064] hover:underline"
                            >
                              + {circleParticipation.registeredList.length - 4}{" "}
                              {t("inscritos más →", "more registered →")}
                            </button>
                          )}
                      </div>
                    )}
                  </div>

                  {/* Columna 2: Aún no inscritos */}
                  <div className="rounded-2xl bg-[#FAF7F2] p-3.5 ring-1 ring-[#261C14]/6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#8A5A00]">
                        <UserX className="h-3.5 w-3.5 text-[#D99B26]" />
                        {t("Faltan por inscribirse", "Not registered yet")} (
                        {circleParticipation.notRegisteredList.length})
                      </span>
                    </div>

                    {circleParticipation.notRegisteredList.length === 0 ? (
                      <p className="mt-3 py-3 text-center text-xs font-semibold text-[#166064]">
                        {t(
                          "¡Todas las familias activas están inscritas!",
                          "All active families are registered!"
                        )}
                      </p>
                    ) : (
                      <div className="mt-2.5 space-y-2">
                        {circleParticipation.notRegisteredList.slice(0, 4).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              if (p.userId) {
                                setSelectedId(p.userId);
                                openSheet("user");
                              } else {
                                goToTab("familias");
                              }
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-xl bg-white px-2.5 py-2 text-left shadow-2xs transition hover:bg-[#FFF9EC]"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              {p.avatar ? (
                                <img
                                  src={p.avatar}
                                  alt={p.name}
                                  className="h-7 w-7 shrink-0 rounded-full object-cover"
                                />
                              ) : (
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FCECEE] text-[11px] font-bold text-[#C94A6A]">
                                  {String(p.name || "F").charAt(0).toUpperCase()}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate text-xs font-bold text-[#261C14]">
                                  {p.name}
                                </p>
                                <p className="truncate text-[10px] text-[#261C14]/55">
                                  {p.subtitle}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#FFF7E6] px-2 py-0.5 text-[10px] font-bold text-[#9A6700]">
                              {t("Pendiente", "Pending")}
                            </span>
                          </button>
                        ))}
                        {circleParticipation.notRegisteredList.length > 4 && (
                          <button
                            type="button"
                            onClick={() => goToTab("familias")}
                            className="w-full pt-1 text-center text-[11px] font-bold text-[#8A5A00] hover:underline"
                          >
                            + {circleParticipation.notRegisteredList.length - 4}{" "}
                            {t("familias más en directorio →", "more in directory →")}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* B) Biblioteca de Recursos con portadas fotográficas y etiqueta Gratis / De pago */}
          <div className="rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#261C14]">
                  {t("Catálogo de recursos publicados", "Published resource catalog")}
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#261C14]/60">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-0.5">
                    <Video className="h-3 w-3 text-[#C94A6A]" />
                    {stats.videoCount} {t("videos", "videos")}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-0.5">
                    <Wind className="h-3 w-3 text-[#6D4FC2]" />
                    {stats.audioCount} {t("audios", "audios")}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-2.5 py-0.5">
                    <BookOpen className="h-3 w-3 text-[#239BA2]" />
                    {stats.docBookCount} {t("guías y libros", "guides & books")}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => goToTab("contenidos")}
                className="inline-flex items-center gap-1 rounded-full bg-[#FAF7F2] px-3.5 py-1.5 text-xs font-bold text-[#239BA2] transition hover:bg-[#EAF6F4]"
              >
                {t("Ver todos los recursos", "View all resources")}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {stats.libraryResources.length === 0 ? (
              <div className="mt-4 rounded-2xl bg-[#FAF7F2] p-6 text-center text-xs text-[#261C14]/60">
                {t(
                  "Todavía no hay recursos publicados en la biblioteca.",
                  "No library resources published yet."
                )}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                {stats.libraryResources.slice(0, 3).map((res: any) => {
                  const meta =
                    TYPE_META[res.tipo_contenido] || TYPE_META.guia_autocuidado;
                  const isPaid =
                    res.es_gratuito === false || Number(res.costo_usd || 0) > 0;
                  return (
                    <button
                      key={res.id}
                      type="button"
                      onClick={() =>
                        openSheet("cms", {
                          editId: String(res.id),
                          tipo: res.tipo_contenido || "guia_autocuidado",
                          publico: res.publico_objetivo || "ambos",
                          tituloEs: res.titulo_es || "",
                          descEs: res.descripcion_es || "",
                          url: res.media_url || "",
                          imagenUrl: res.imagen_url || "",
                          duracion: res.duracion || "",
                          nivel: res.nivel || "",
                          es_gratuito: res.es_gratuito === false ? "false" : "true",
                          costo_usd: res.costo_usd ? String(res.costo_usd) : "",
                        })
                      }
                      className="group flex flex-col overflow-hidden rounded-2xl bg-[#FAF7F2]/80 text-left ring-1 ring-[#261C14]/6 transition hover:bg-white hover:shadow-sm"
                    >
                      <div className="relative h-28 w-full overflow-hidden">
                        <img
                          src={getResourcePhotoUrl(res)}
                          alt={isEs ? res.titulo_es : res.titulo_en}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                        <span
                          className={`absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-2xs ${
                            isPaid
                              ? "bg-[#FFF7E6] text-[#9A6700]"
                              : "bg-[#EAF6F4] text-[#166064]"
                          }`}
                        >
                          {isPaid
                            ? `$${Number(res.costo_usd || 0)
                                .toFixed(2)
                                .replace(/\.00$/, "")} USD`
                            : t("Gratis", "Free")}
                        </span>
                        <span className="absolute bottom-2 left-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-[#261C14]">
                          {isEs ? meta.es : meta.en}
                        </span>
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#261C14] shadow-2xs">
                          <Pencil className="h-3 w-3" />
                        </span>
                      </div>
                      <div className="p-3">
                        <p className="line-clamp-1 text-xs font-bold text-[#261C14]">
                          {isEs ? res.titulo_es : res.titulo_en || res.titulo_es}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#261C14]/55">
                          {audienceLabel(res.publico_objetivo)}
                          {res.duracion ? ` · ${res.duracion}` : ""}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* DERECHA (5 cols): Familias, Usuarios por Rol y Etapas */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between space-y-6 rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            {/* 1. Usuarios por Rol */}
            <div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#C94A6A]">
                    {t("Usuarios y accesos", "Users & access")}
                  </span>
                  <h3 className="mt-0.5 text-lg font-bold text-[#261C14]">
                    {t("Distribución por rol", "Users by role")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab("familias")}
                  className="rounded-full bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#239BA2] hover:bg-[#EAF6F4]"
                >
                  {t("Directorio", "Directory")} →
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl bg-[#FAF7F2]/85 p-4">
                <div className="flex-1 space-y-2.5">
                  {donutSegments.map((seg) => (
                    <button
                      key={seg.label}
                      type="button"
                      onClick={() => goToTab("familias")}
                      className="flex w-full items-center justify-between text-left text-xs hover:opacity-80"
                    >
                      <span className="flex items-center gap-2 font-semibold text-[#261C14]/80">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: seg.color }}
                        />
                        {seg.label}
                      </span>
                      <span className="font-extrabold text-[#261C14]">
                        {seg.value}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="relative h-28 w-28 shrink-0">
                  <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                    <circle
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="none"
                      stroke="#EFEAE2"
                      strokeWidth="12"
                    />
                    {donutSegments.map((seg) => {
                      const pct = seg.value / totalUsersSafe;
                      const dash = pct * circumference;
                      const offset = -cumulativePct * circumference;
                      cumulativePct += pct;
                      if (seg.value === 0) return null;
                      return (
                        <circle
                          key={seg.label}
                          cx="50"
                          cy="50"
                          r={radius}
                          fill="none"
                          stroke={seg.color}
                          strokeWidth="12"
                          strokeLinecap="round"
                          strokeDasharray={`${Math.max(4, dash - 2)} ${circumference}`}
                          strokeDashoffset={offset}
                        />
                      );
                    })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-extrabold leading-none text-[#261C14]">
                      {users.length}
                    </span>
                    <span className="mt-0.5 text-[9px] font-bold uppercase text-[#261C14]/45">
                      {t("Usuarios", "Users")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Familias vinculadas vs sin vincular + Etapas */}
            <div className="border-t border-[#261C14]/6 pt-5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#261C14]">
                  {t("Estado de las familias", "Family linking & stages")} (
                  {familyCells.length})
                </h4>
                <span className="rounded-full bg-[#EAF6F4] px-2.5 py-0.5 text-[10px] font-bold text-[#166064]">
                  {stats.linkedFamilies.length}{" "}
                  {t("completas (Paciente + Cuidador)", "complete pairs")}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#EAF6F4]/60 p-3 ring-1 ring-[#239BA2]/15">
                  <p className="text-[10px] font-bold uppercase text-[#166064]">
                    {t("Familias vinculadas", "Linked families")}
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-[#166064]">
                    {stats.linkedFamilies.length}
                  </p>
                  <p className="text-[11px] text-[#166064]/75">
                    {t("Paciente y cuidador unidos", "Patient & caregiver paired")}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FFF8EB] p-3 ring-1 ring-[#D99B26]/20">
                  <p className="text-[10px] font-bold uppercase text-[#8A5A00]">
                    {t("Sin cuidador aún", "No caregiver yet")}
                  </p>
                  <p className="mt-0.5 text-xl font-extrabold text-[#8A5A00]">
                    {stats.unlinkedFamilies.length}
                  </p>
                  <p className="text-[11px] text-[#8A5A00]/75">
                    {t("Solo paciente registrado", "Patient registered solo")}
                  </p>
                </div>
              </div>

              {/* Barras limpias por etapa del proceso */}
              <div className="mt-4 space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#261C14]/45">
                  {t("Familias por etapa del proceso", "Families by journey stage")}
                </p>
                {stats.stageDistribution.map((st) => {
                  const pct =
                    familyCells.length > 0
                      ? Math.round((st.count / familyCells.length) * 100)
                      : 0;
                  return (
                    <div key={st.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#261C14]/80">
                          {isEs ? st.es : st.en}
                        </span>
                        <span className="font-bold text-[#261C14]">
                          {st.count}{" "}
                          <span className="text-[10px] font-normal text-[#261C14]/45">
                            ({pct}%)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEAE2]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#E8809A] to-[#239BA2]"
                          style={{ width: `${st.count > 0 ? Math.max(8, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 4. PAGOS DE RECURSOS (7) | MENSAJES DE SOPORTE Y CITAS 1 A 1 (5)      */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* IZQUIERDA (7 cols): Pagos y Monetización de Recursos */}
        <div className="lg:col-span-7">
          <div className="flex h-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FFF7E6] text-[#9A6700]">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#261C14]">
                      {t(
                        "Pagos y monetización de recursos",
                        "Resource payments & monetization"
                      )}
                    </h3>
                    <p className="text-xs text-[#261C14]/55">
                      {t(
                        "Control de recursos gratuitos, recursos de pago e ingresos recaudados.",
                        "Track free vs paid resources and revenue collected."
                      )}
                    </p>
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                    stats.completedResourcePayments.length > 0
                      ? "bg-[#EAF6F4] text-[#166064]"
                      : "bg-[#FFF7E6] text-[#9A6700]"
                  }`}
                >
                  {stats.completedResourcePayments.length > 0
                    ? t("Pagos activos", "Payments active")
                    : t("Próxima fase · Pasarela", "Upcoming phase · Checkout")}
                </span>
              </div>

              {/* 3 indicadores financieros de recursos */}
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#FAF7F2] p-3.5 ring-1 ring-[#261C14]/5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/50">
                    {t("Recaudado en recursos", "Resource revenue")}
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#261C14]">
                    ${stats.resourceRevenueUsd.toFixed(2)}{" "}
                    <span className="text-xs font-bold text-[#261C14]/50">USD</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#261C14]/55">
                    {stats.completedResourcePayments.length}{" "}
                    {t("compras completadas", "completed purchases")}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] p-3.5 ring-1 ring-[#261C14]/5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/50">
                    {t("Recursos de pago", "Paid resources")}
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#9A6700]">
                    {stats.paidResources.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#261C14]/55">
                    {t("Con precio asignado en USD", "Priced in USD")}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF7F2] p-3.5 ring-1 ring-[#261C14]/5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#261C14]/50">
                    {t("Recursos gratuitos", "Free resources")}
                  </p>
                  <p className="mt-1 text-xl font-extrabold text-[#166064]">
                    {stats.freeResources.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#261C14]/55">
                    {t("Acceso libre para familias", "Open access for families")}
                  </p>
                </div>
              </div>

              {/* Lista de compras recientes o catálogo listo para monetizar */}
              <div className="mt-4">
                {stats.resourcePayments.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#261C14]">
                      {t("Últimos movimientos de pago", "Recent payment transactions")}
                    </p>
                    {stats.resourcePayments.slice(0, 4).map((p: any) => {
                      const buyer = p.usuario_id
                        ? stats.userMap.get(Number(p.usuario_id))
                        : null;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2]/80 px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-bold text-[#261C14]">
                              {buyer?.nombre || t("Usuario", "User")} ·{" "}
                              <span className="font-normal text-[#261C14]/60">
                                {p.tipo_pago}
                              </span>
                            </p>
                            <p className="truncate text-[11px] text-[#261C14]/50">
                              {p.referencia_pasarela || "—"}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-extrabold text-[#261C14]">
                              ${Number(p.monto_usd || 0).toFixed(2)} USD
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                p.estado_pago === "completado"
                                  ? "bg-[#EAF6F4] text-[#166064]"
                                  : "bg-[#FFF7E6] text-[#9A6700]"
                              }`}
                            >
                              {p.estado_pago}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : stats.paidResources.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-[#261C14]">
                      {t(
                        "Recursos configurados con precio",
                        "Resources configured with a price"
                      )}
                    </p>
                    {stats.paidResources.slice(0, 3).map((res: any) => (
                      <div
                        key={res.id}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF7F2]/85 p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <img
                            src={getResourcePhotoUrl(res)}
                            alt={res.titulo_es}
                            className="h-10 w-10 shrink-0 rounded-xl object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#261C14]">
                              {isEs ? res.titulo_es : res.titulo_en || res.titulo_es}
                            </p>
                            <p className="text-[11px] text-[#261C14]/55">
                              {audienceLabel(res.publico_objetivo)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#FFF7E6] px-2.5 py-1 text-xs font-extrabold text-[#9A6700]">
                          ${Number(res.costo_usd || 0).toFixed(2)} USD
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-[#D99B26]/35 bg-[#FFFDF8] p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-bold text-[#261C14]">
                          {t(
                            "Módulo listo para cuando activen el cobro de recursos",
                            "Ready for when resource payments are enabled"
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#261C14]/65">
                          {t(
                            "Hoy todo el catálogo es 100% gratuito. Cuando habilites recursos de pago, aquí verás quién compró cada recurso, la fecha, el método de pago y el total recaudado.",
                            "All resources are currently 100% free. Once paid resources go live, every purchase, buyer, and payout will appear right here."
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => goToTab("contenidos")}
                        className="shrink-0 rounded-full bg-[#261C14] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#3A2C21]"
                      >
                        {t("Ir a Recursos →", "Go to Resources →")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Franja inferior compacta: Pulso de citas 1 a 1 con sanadores */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#261C14]/6 pt-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#239BA2]" />
                <span className="text-xs font-bold text-[#261C14]">
                  {t("Citas 1 a 1 con sanadores:", "1-on-1 healer sessions:")}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded-full bg-[#EAF6F4] px-2.5 py-1 text-[#166064]">
                  ✓ {stats.confirmedSessionsCount} {t("confirmadas", "confirmed")}
                </span>
                <span className="rounded-full bg-[#FFF7E6] px-2.5 py-1 text-[#9A6700]">
                  ⏳ {stats.awaitingHealerCount}{" "}
                  {t("por confirmar sanador", "awaiting healer")}
                </span>
                <span className="rounded-full bg-[#FAF7F2] px-2.5 py-1 text-[#261C14]/70">
                  📓 {stats.completedLogsCount}{" "}
                  {t("bitácoras registradas", "completed logs")}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* DERECHA (5 cols): Mensajes de Soporte y Sugerencias */}
        <div className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-[32px] bg-white p-6 shadow-xs ring-1 ring-[#261C14]/5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#FCECEE] text-[#C94A6A]">
                    <MessageSquareHeart className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-[#261C14]">
                      {t("Mensajes de soporte", "Support & suggestions")}
                    </h3>
                    <p className="text-xs text-[#261C14]/55">
                      {stats.openTickets.length} {t("pendientes", "open")} ·{" "}
                      {stats.resolvedTicketsCount} {t("resueltos", "resolved")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => goToTab("alertas")}
                  className="rounded-full bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#C94A6A] transition hover:bg-[#FCECEE]"
                >
                  {t("Abrir buzón", "Open inbox")} →
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {stats.latestTickets.length === 0 ? (
                  <div className="rounded-2xl bg-[#FAF7F2] p-6 text-center">
                    <CalendarCheck className="mx-auto h-6 w-6 text-[#239BA2]" />
                    <p className="mt-1.5 text-xs font-bold text-[#261C14]">
                      {t("Aún no hay mensajes recibidos", "No support messages yet")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#261C14]/55">
                      {t(
                        "Aquí verás las dudas, sugerencias o reportes que envíen pacientes, cuidadores y sanadores.",
                        "Questions, suggestions and reports sent by users will appear here."
                      )}
                    </p>
                  </div>
                ) : (
                  stats.latestTickets.slice(0, 4).map((tk: any) => {
                    const sender = tk.usuario_id
                      ? stats.userMap.get(Number(tk.usuario_id))
                      : null;
                    const senderRole = sender?.rol || tk.rol_usuario || "paciente";
                    const rs = ROLE_STYLE[senderRole] || ROLE_STYLE.paciente;
                    const isResolved = tk.estado === "resuelto";
                    const TypeIcon =
                      tk.tipo === "bug"
                        ? AlertCircle
                        : tk.tipo === "soporte"
                          ? HelpCircle
                          : Sparkles;

                    return (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => {
                          setSelectedId(tk.id);
                          openSheet("ticket", { respuesta: tk.respuesta_admin || "" });
                        }}
                        className="flex w-full items-start justify-between gap-3 rounded-2xl bg-[#FAF7F2]/85 p-3.5 text-left ring-1 ring-[#261C14]/5 transition hover:bg-[#F3ECE3]"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs ${
                              isResolved ? "text-[#239BA2]" : "text-[#C94A6A]"
                            }`}
                          >
                            <TypeIcon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-[#261C14]">
                                {sender?.nombre || t("Usuario", "User")}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rs.bg} ${rs.fg}`}
                              >
                                {roleLabels[senderRole] || senderRole}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-xs font-semibold text-[#261C14]/85">
                              {tk.asunto}
                            </p>
                            <p className="line-clamp-1 text-[11px] text-[#261C14]/55">
                              {tk.descripcion}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            isResolved
                              ? "bg-[#EAF6F4] text-[#166064]"
                              : "bg-[#FCECEE] text-[#C94A6A]"
                          }`}
                        >
                          {isResolved
                            ? `✓ ${t("Atendido", "Resolved")}`
                            : t("Responder", "Reply")}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {stats.openTickets.length > 0 && (
              <button
                type="button"
                onClick={() => goToTab("alertas")}
                className="mt-4 w-full rounded-2xl bg-[#FCECEE] py-2.5 text-center text-xs font-bold text-[#C94A6A] transition hover:bg-[#FAD4DC]"
              >
                {t(
                  `Responder ${stats.openTickets.length} mensaje${stats.openTickets.length > 1 ? "s" : ""} pendiente${stats.openTickets.length > 1 ? "s" : ""} →`,
                  `Reply to ${stats.openTickets.length} pending message${stats.openTickets.length > 1 ? "s" : ""} →`
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
