"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eraser,
  HelpCircle,
  MessageSquareReply,
  Search,
  Sparkles,
  Tag,
  Users,
  X,
} from "lucide-react";
import { ROLE_STYLE } from "./types";

interface TicketsSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  tickets: any[];
  users: any[];
  setSelectedId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
}

type StatusFilter = "pendientes" | "abierto" | "en_revision" | "resuelto" | "todos";
type TypeFilter = "todos" | "feedback" | "soporte" | "bug";
type RoleFilter = "todos" | "paciente" | "cuidador" | "sanador";

function normalizeText(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function TicketsSection({
  t,
  isEs,
  tickets = [],
  users = [],
  setSelectedId,
  openSheet,
}: TicketsSectionProps) {
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pendientes");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("todos");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("todos");

  const userMap = useMemo(() => {
    const m = new Map<number, any>();
    users.forEach((u: any) => {
      if (u?.id) m.set(Number(u.id), u);
    });
    return m;
  }, [users]);

  const counts = useMemo(() => {
    let abiertos = 0;
    let enRevision = 0;
    let resueltos = 0;
    tickets.forEach((tk: any) => {
      if (tk.estado === "resuelto") resueltos++;
      else if (tk.estado === "en_revision") enRevision++;
      else abiertos++;
    });
    return { abiertos, enRevision, resueltos };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = normalizeText(searchInput);
    return [...tickets]
      .filter((tk: any) => {
        if (statusFilter === "pendientes") {
          if (tk.estado === "resuelto") return false;
        } else if (statusFilter !== "todos" && tk.estado !== statusFilter) {
          return false;
        }

        const normTipo = tk.tipo === "mejora" ? "feedback" : tk.tipo;
        if (typeFilter !== "todos" && normTipo !== typeFilter) return false;

        const sender = tk.usuario_id ? userMap.get(Number(tk.usuario_id)) : null;
        const rol = sender?.rol || tk.rol_usuario || "paciente";
        if (roleFilter !== "todos" && rol !== roleFilter) return false;

        if (!q) return true;
        const haystack = normalizeText(
          [
            tk.asunto,
            tk.descripcion,
            tk.respuesta_admin,
            sender?.nombre,
            sender?.correo,
            rol,
          ].join(" ")
        );
        return haystack.includes(q);
      })
      .sort((a, b) =>
        String(b.creado_en || b.id || "").localeCompare(String(a.creado_en || a.id || ""))
      );
  }, [tickets, userMap, searchInput, statusFilter, typeFilter, roleFilter]);

  const resetFilters = () => {
    setSearchInput("");
    setStatusFilter("pendientes");
    setTypeFilter("todos");
    setRoleFilter("todos");
  };

  const roleLabels: Record<string, string> = {
    paciente: t("Paciente", "Patient"),
    cuidador: t("Cuidador", "Caregiver"),
    sanador: t("Sanador", "Healer"),
    admin: "Admin",
  };

  const getTypeMeta = (tipoRaw?: string) => {
    if (tipoRaw === "bug") {
      return {
        label: t("Falla", "Issue"),
        cls: "bg-[#FFF5B8] text-[#8A5A00]",
        Icon: AlertCircle,
      };
    }
    if (tipoRaw === "soporte") {
      return {
        label: t("Soporte", "Support"),
        cls: "bg-[#EEF2FF] text-[#4c0eb3]",
        Icon: HelpCircle,
      };
    }
    return {
      label: t("Sugerencia", "Suggestion"),
      cls: "bg-[#FDECEF] text-[#c42342]",
      Icon: Sparkles,
    };
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
    return d.toLocaleDateString(isEs ? "es-ES" : "en-US", {
      day: "numeric",
      month: "short",
    });
  };

  return (
    <main className="mt-6 space-y-5 pb-20 text-espresso">
      {/* Encabezado */}
      <div>
        <h2 className="text-3xl font-bold tracking-[-0.03em] text-espresso">
          {isEs ? "Soporte " : "Support "}
          <span className="font-serif font-normal italic text-[#ec3657]">
            {isEs ? "y sugerencias" : "& suggestions"}
          </span>
        </h2>
        <p className="mt-1 text-sm text-espresso/60">
          {t(
            "Recomendaciones, dudas y reportes enviados por pacientes, cuidadores y sanadores.",
            "Suggestions, questions and reports sent by patients, caregivers and healers."
          )}
        </p>
      </div>

      {/* 3 tarjetas con borde lateral, ícono circular y marca de agua sutil */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          {
            id: "abierto" as StatusFilter,
            value: counts.abiertos,
            eyebrow: t("PENDIENTES", "PENDING"),
            label: t("Nuevos por atender", "New / Open"),
            Icon: AlertCircle,
            borderAccent: "border-l-[#c42342]",
            bgTint: "bg-[#FFF9FA]",
            iconRing: "border-[#c42342]/35 text-[#c42342]",
            iconFilled: "bg-[#c42342] text-white border-[#c42342]",
            watermark: "text-[#c42342]",
          },
          {
            id: "en_revision" as StatusFilter,
            value: counts.enRevision,
            eyebrow: t("SEGUIMIENTO", "FOLLOW-UP"),
            label: t("En revisión", "In review"),
            Icon: Clock,
            borderAccent: "border-l-[#D97706]",
            bgTint: "bg-[#FFFDF6]",
            iconRing: "border-[#D97706]/40 text-[#D97706]",
            iconFilled: "bg-[#D97706] text-white border-[#D97706]",
            watermark: "text-[#D97706]",
          },
          {
            id: "resuelto" as StatusFilter,
            value: counts.resueltos,
            eyebrow: t("COMPLETADOS", "COMPLETED"),
            label: t("Resueltos", "Resolved"),
            Icon: CheckCircle2,
            borderAccent: "border-l-[#0e32f0]",
            bgTint: "bg-[#F7FCFB]",
            iconRing: "border-[#0e32f0]/40 text-[#0e32f0]",
            iconFilled: "bg-[#0e32f0] text-white border-[#0e32f0]",
            watermark: "text-[#0e32f0]",
          },
        ].map((card) => {
          const active = statusFilter === card.id;
          const CardIcon = card.Icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() =>
                setStatusFilter((prev) => (prev === card.id ? "todos" : card.id))
              }
              className={`group relative overflow-hidden rounded-2xl border border-espresso/8 border-l-4 ${card.borderAccent} ${
                active ? card.bgTint : "bg-white"
              } p-4 text-left shadow-[0_3px_14px_rgba(30, 25, 43,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(30, 25, 43,0.08)]`}
            >
              {/* Marca de agua sutil */}
              <CardIcon
                aria-hidden
                className={`pointer-events-none absolute -bottom-3 -right-2 h-20 w-20 -rotate-12 opacity-[0.07] transition group-hover:opacity-[0.11] ${card.watermark}`}
              />

              <div className="relative flex items-start justify-between gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
                    active ? card.iconFilled : `${card.iconRing} bg-white`
                  }`}
                >
                  <CardIcon className="h-4 w-4" />
                </span>
                <span className="text-2xl font-extrabold tracking-[-0.02em] text-espresso">
                  {card.value}
                </span>
              </div>

              <div className="relative mt-4">
                <span className="block text-[10px] font-extrabold uppercase tracking-[0.08em] text-espresso/45">
                  {card.eyebrow}
                </span>
                <span className="mt-0.5 block text-sm font-bold text-espresso">
                  {card.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Barra de filtros estructurada */}
      <form
        onSubmit={(e) => e.preventDefault()}
        className="rounded-[24px] bg-white p-4 shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-espresso/6"
      >
        <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Search className="h-3 w-3 text-[#c42342]" />
              {t("Usuario o asunto", "User or subject")}
            </label>
            <div className="flex h-11 items-center overflow-hidden rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 focus-within:border-[#c42342] focus-within:bg-white">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("Buscar por nombre, correo o texto...", "Search name, email or text...")}
                className="h-full w-full bg-transparent px-3.5 text-xs font-medium text-espresso placeholder:text-espresso/40 focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label={t("Limpiar", "Clear")}
                  className="flex h-full items-center justify-center border-l border-espresso/10 px-3 text-espresso/45 hover:text-espresso"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Tag className="h-3 w-3 text-[#c42342]" />
              {t("Categoría", "Category")}
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
              className="h-11 w-full cursor-pointer rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 px-3 text-xs font-semibold text-espresso focus:border-[#c42342] focus:bg-white focus:outline-none"
            >
              <option value="todos">{t("Todas", "All")}</option>
              <option value="feedback">{t("Sugerencias", "Suggestions")}</option>
              <option value="soporte">{t("Soporte / Ayuda", "Support / Help")}</option>
              <option value="bug">{t("Fallas", "Issues")}</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Users className="h-3 w-3 text-[#0e32f0]" />
              {t("Rol", "Role")}
            </label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
              className="h-11 w-full cursor-pointer rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 px-3 text-xs font-semibold text-espresso focus:border-[#c42342] focus:bg-white focus:outline-none"
            >
              <option value="todos">{t("Todos", "All")}</option>
              <option value="paciente">{t("Pacientes", "Patients")}</option>
              <option value="cuidador">{t("Cuidadores", "Caregivers")}</option>
              <option value="sanador">{t("Sanadores", "Healers")}</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Clock className="h-3 w-3 text-[#7A4FD1]" />
              {t("Estado", "Status")}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="h-11 w-full cursor-pointer rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 px-3 text-xs font-semibold text-espresso focus:border-[#c42342] focus:bg-white focus:outline-none"
            >
              <option value="pendientes">{t("Pendientes", "Pending")}</option>
              <option value="abierto">{t("Nuevos", "New")}</option>
              <option value="en_revision">{t("En revisión", "In review")}</option>
              <option value="resuelto">{t("Resueltos", "Resolved")}</option>
              <option value="todos">{t("Todos", "All")}</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#4c0eb3] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#380987]"
            >
              <Search className="h-3.5 w-3.5" />
              {t("Consultar", "Search")}
            </button>
            <button
              type="button"
              onClick={resetFilters}
              title={t("Limpiar filtros", "Clear filters")}
              aria-label={t("Limpiar filtros", "Clear filters")}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-espresso/12 bg-white text-espresso/65 transition hover:bg-[#FAF8F5] hover:text-espresso"
            >
              <Eraser className="h-4 w-4" />
            </button>
          </div>
        </div>
      </form>

      {/* Tabla / Lista de mensajes */}
      <section className="overflow-hidden rounded-[26px] bg-white shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-espresso/6">
        {filteredTickets.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-bold text-espresso">
              {t("No hay mensajes en este filtro", "No messages in this view")}
            </p>
            <p className="mt-1 text-xs text-espresso/50">
              {t(
                "Cuando un paciente, cuidador o sanador envíe una sugerencia o solicitud, aparecerá aquí.",
                "When a patient, caregiver or healer sends a suggestion or request, it will appear here."
              )}
            </p>
            {statusFilter !== "todos" && tickets.length > 0 && (
              <button
                type="button"
                onClick={() => setStatusFilter("todos")}
                className="mt-3 rounded-full bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-espresso hover:bg-espresso/10"
              >
                {t("Ver todos los mensajes", "View all messages")} ({tickets.length})
              </button>
            )}
          </div>
        ) : (
          <div>
            <div className="hidden grid-cols-12 gap-3 border-b border-espresso/8 bg-[#FAF8F5]/70 px-5 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-espresso/50 md:grid">
              <div className="col-span-3">{t("Remitente", "Sender")}</div>
              <div className="col-span-5">{t("Asunto y mensaje", "Subject & message")}</div>
              <div className="col-span-2">{t("Categoría", "Category")}</div>
              <div className="col-span-2 text-right">{t("Estado", "Status")}</div>
            </div>

            <div className="divide-y divide-espresso/6">
              {filteredTickets.map((tk: any) => {
                const sender = tk.usuario_id ? userMap.get(Number(tk.usuario_id)) : null;
                const rol = sender?.rol || tk.rol_usuario || "paciente";
                const rs = ROLE_STYLE[rol] || ROLE_STYLE.paciente;
                const senderName = sender?.nombre || t("Usuario", "User");
                const tMeta = getTypeMeta(tk.tipo);
                const TIcon = tMeta.Icon;
                const isResolved = tk.estado === "resuelto";
                const isInReview = tk.estado === "en_revision";
                const hasReply = Boolean(String(tk.respuesta_admin || "").trim());

                return (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(tk.id);
                      openSheet("ticket", { respuesta: tk.respuesta_admin || "" });
                    }}
                    className="grid w-full grid-cols-1 items-center gap-2.5 px-5 py-4 text-left transition hover:bg-[#FAF8F5]/80 md:grid-cols-12 md:gap-3"
                  >
                    {/* Remitente */}
                    <div className="flex min-w-0 items-center gap-3 md:col-span-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${rs.bg} ${rs.fg} text-sm font-bold`}
                      >
                        {String(senderName).charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-espresso">
                          {senderName}
                        </span>
                        <span
                          className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${rs.bg} ${rs.fg}`}
                        >
                          {roleLabels[rol] || rol}
                        </span>
                      </div>
                    </div>

                    {/* Asunto y descripción */}
                    <div className="min-w-0 md:col-span-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-espresso">
                          {tk.asunto}
                        </span>
                        {hasReply && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-bold text-[#4c0eb3]">
                            <MessageSquareReply className="h-2.5 w-2.5" />
                            {t("Respondido", "Replied")}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-espresso/60">
                        {tk.descripcion}
                      </p>
                    </div>

                    {/* Categoría */}
                    <div className="flex items-center md:col-span-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${tMeta.cls}`}
                      >
                        <TIcon className="h-3 w-3" />
                        {tMeta.label}
                      </span>
                    </div>

                    {/* Estado y fecha */}
                    <div className="flex items-center justify-between gap-2 md:col-span-2 md:justify-end">
                      <div className="flex flex-col items-start md:items-end">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                            isResolved
                              ? "bg-[#EEF2FF] text-[#4c0eb3]"
                              : isInReview
                                ? "bg-[#FFF5B8] text-[#7A5D00]"
                                : "bg-[#FDECEF] text-[#c42342]"
                          }`}
                        >
                          {isResolved ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {t("Resuelto", "Resolved")}
                            </>
                          ) : isInReview ? (
                            t("En revisión", "In review")
                          ) : (
                            t("Nuevo", "New")
                          )}
                        </span>
                        {tk.creado_en && (
                          <span className="mt-1 text-[10px] text-espresso/45">
                            {formatDate(tk.creado_en)}
                          </span>
                        )}
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-espresso/30" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
