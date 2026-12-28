"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Heart,
  Search,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { STAGES } from "@/components/paciente/PacienteDashboard";
import { ROLE_STYLE } from "./types";

interface FamiliasSectionProps {
  t: (es: string, en: string) => string;
  isEs: boolean;
  familyCells: any[];
  users: any[];
  setSelectedId: (id: number | null) => void;
  openSheet: (sheet: string, initial?: Record<string, string>) => void;
  topWidget?: React.ReactNode;
}

type ViewScope = "todos" | "familias" | "paciente" | "cuidador" | "sanador" | "admin";
type StatusScope = "todos" | "activo" | "pendiente_activacion" | "inactivo";

const PAGE_SIZE = 15;

function normalizeText(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function FamiliasSection({
  t,
  isEs,
  familyCells,
  users,
  setSelectedId,
  openSheet,
  topWidget,
}: FamiliasSectionProps) {
  const [searchInput, setSearchInput] = useState("");
  const [viewScope, setViewScope] = useState<ViewScope>("todos");
  const [statusScope, setStatusScope] = useState<StatusScope>("todos");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [searchInput, viewScope, statusScope]);

  const filteredUsers = useMemo(() => {
    if (viewScope === "familias") return [];
    const q = normalizeText(searchInput);
    return users.filter((u: any) => {
      if (viewScope !== "todos" && u.rol !== viewScope) return false;
      if (statusScope !== "todos" && u.estado !== statusScope) return false;
      if (!q) return true;
      return normalizeText([u.nombre, u.correo, u.telefono].join(" ")).includes(q);
    });
  }, [users, viewScope, statusScope, searchInput]);

  const filteredFamilies = useMemo(() => {
    if (viewScope !== "familias") return [];
    const q = normalizeText(searchInput);
    return familyCells.filter((cell: any) => {
      if (statusScope === "activo" && cell.estado_vinculo !== "vinculado") return false;
      if (statusScope === "pendiente_activacion" && cell.estado_vinculo !== "pendiente") return false;
      if (!q) return true;
      return normalizeText(
        [
          cell.nombre_familia,
          cell.nombre_paciente,
          cell.caregiverUser?.nombre,
          cell.caregiverUser?.correo,
          cell.correo_invitacion_paciente,
          cell.correo_invitacion_cuidador,
        ].join(" ")
      ).includes(q);
    });
  }, [familyCells, viewScope, statusScope, searchInput]);

  const totalItems =
    viewScope === "familias" ? filteredFamilies.length : filteredUsers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;

  const pagedUsers = filteredUsers.slice(startIdx, startIdx + PAGE_SIZE);
  const pagedFamilies = filteredFamilies.slice(startIdx, startIdx + PAGE_SIZE);

  const roleLabels: Record<string, string> = {
    paciente: t("Paciente", "Patient"),
    cuidador: t("Cuidador", "Caregiver"),
    sanador: t("Sanador", "Healer"),
    admin: "Admin",
  };

  const resetFilters = () => {
    setSearchInput("");
    setViewScope("todos");
    setStatusScope("todos");
  };

  const handleCreateNew = () => {
    const defaultRol =
      viewScope === "sanador"
        ? "sanador"
        : viewScope === "admin"
          ? "admin"
          : viewScope === "cuidador"
            ? "cuidador"
            : "paciente";
    const initial: Record<string, string> = { rol: defaultRol };
    if (defaultRol === "sanador") initial.pass = "Sanador123";
    if (defaultRol === "admin") initial.pass = "admin321";
    openSheet("new-user", initial);
  };

  return (
    <main className="mt-6 space-y-5 pb-20 text-espresso">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-3xl font-bold tracking-[-0.03em] text-espresso">
            {isEs ? "Familias " : "Families "}
            <span className="font-serif font-normal italic text-[#ec3657]">
              {isEs ? "y usuarios" : "& users"}
            </span>
          </h2>
          <p className="mt-1 text-sm text-espresso/60">
            {t(
              "Busca y administra pacientes, cuidadores, familias y sanadores de la plataforma.",
              "Search and manage patients, caregivers, families and healers on the platform."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-[#4c0eb3] px-5 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#380987] sm:self-auto"
        >
          <UserPlus className="h-4 w-4" />
          {t("Nuevo usuario", "New user")}
        </button>
      </div>

      {topWidget}

      {/* Barra de filtros estructurada estilo Love Heals Effect */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
        }}
        className="rounded-[24px] bg-white p-4 shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-espresso/6"
      >
        <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-12">
          {/* Campo 1: Buscar */}
          <div className="lg:col-span-5">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Search className="h-3 w-3 text-[#c42342]" />
              {t("Nombre, correo o familia", "Name, email or family")}
            </label>
            <div className="flex h-11 items-center overflow-hidden rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 focus-within:border-[#c42342] focus-within:bg-white">
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t("Ej. Erika, Andres, correo@...", "E.g. Erika, Andres, email...")}
                className="h-full w-full bg-transparent px-3.5 text-xs font-medium text-espresso placeholder:text-espresso/40 focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  aria-label={t("Limpiar texto", "Clear text")}
                  className="flex h-full items-center justify-center border-l border-espresso/10 px-3 text-espresso/45 transition hover:bg-espresso/5 hover:text-espresso"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Campo 2: Ver / Rol */}
          <div className="lg:col-span-3">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <Users className="h-3 w-3 text-[#0e32f0]" />
              {t("Vista / Rol", "View / Role")}
            </label>
            <select
              value={viewScope}
              onChange={(e) => setViewScope(e.target.value as ViewScope)}
              className="h-11 w-full cursor-pointer rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 px-3 text-xs font-semibold text-espresso focus:border-[#c42342] focus:bg-white focus:outline-none"
            >
              <option value="todos">{t("Todos los usuarios", "All users")} ({users.length})</option>
              <option value="familias">{t("Familias", "Families")} ({familyCells.length})</option>
              <option value="paciente">{t("Pacientes", "Patients")}</option>
              <option value="cuidador">{t("Cuidadores", "Caregivers")}</option>
              <option value="sanador">{t("Sanadores", "Healers")}</option>
              <option value="admin">Admins</option>
            </select>
          </div>

          {/* Campo 3: Estado */}
          <div className="lg:col-span-2">
            <label className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-espresso/55">
              <UserCheck className="h-3 w-3 text-[#7A4FD1]" />
              {t("Estado", "Status")}
            </label>
            <select
              value={statusScope}
              onChange={(e) => setStatusScope(e.target.value as StatusScope)}
              className="h-11 w-full cursor-pointer rounded-xl border border-espresso/12 bg-[#FAF8F5]/60 px-3 text-xs font-semibold text-espresso focus:border-[#c42342] focus:bg-white focus:outline-none"
            >
              <option value="todos">{t("Todos", "All")}</option>
              <option value="activo">{viewScope === "familias" ? t("Vinculadas", "Linked") : t("Activos", "Active")}</option>
              <option value="pendiente_activacion">{t("Por activar", "Pending")}</option>
              {viewScope !== "familias" && (
                <option value="inactivo">{t("Deshabilitados", "Disabled")}</option>
              )}
            </select>
          </div>

          {/* Botones Buscar + Limpiar */}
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

      {/* Resultados */}
      <section className="overflow-hidden rounded-[26px] bg-white shadow-[0_4px_20px_rgba(30, 25, 43,0.05)] ring-1 ring-espresso/6">
        {totalItems === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-bold text-espresso">
              {t("Sin resultados", "No results")}
            </p>
            <p className="mt-1 text-xs text-espresso/50">
              {t(
                "No encontramos registros con los filtros seleccionados.",
                "No records match the selected filters."
              )}
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 rounded-full bg-[#4c0eb3] px-4 py-2 text-xs font-bold text-white"
            >
              {t("Limpiar filtros", "Clear filters")}
            </button>
          </div>
        ) : viewScope === "familias" ? (
          <div>
            <div className="hidden grid-cols-12 gap-3 border-b border-espresso/8 bg-[#FAF8F5]/70 px-5 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-espresso/50 md:grid">
              <div className="col-span-4">{t("Familia", "Family")}</div>
              <div className="col-span-3">{t("Paciente", "Patient")}</div>
              <div className="col-span-3">{t("Cuidador", "Caregiver")}</div>
              <div className="col-span-2 text-right">{t("Estado", "Status")}</div>
            </div>
            <div className="divide-y divide-espresso/6">
              {pagedFamilies.map((cell: any) => {
                const stage = STAGES.find((s) => s.id === cell.etapa_actual) || STAGES[0];
                return (
                  <div
                    key={cell.id}
                    className="grid grid-cols-1 items-center gap-2 px-5 py-3.5 md:grid-cols-12 md:gap-3"
                  >
                    <div className="min-w-0 md:col-span-4">
                      <span className="block truncate text-sm font-bold text-espresso">
                        {cell.nombre_familia}
                      </span>
                      <span className="block text-xs text-espresso/55">
                        {stage.emoji} {isEs ? stage.es : stage.en} · {cell.sessionsCount}{" "}
                        {t("sesiones", "sessions")}
                      </span>
                    </div>

                    <div className="min-w-0 md:col-span-3">
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate text-xs font-semibold text-espresso">
                        <Heart className="h-3.5 w-3.5 shrink-0 text-[#c42342]" />
                        <span className="truncate">{cell.nombre_paciente}</span>
                      </span>
                    </div>

                    <div className="min-w-0 md:col-span-3">
                      <span className="inline-flex max-w-full items-center gap-1.5 truncate text-xs text-espresso/75">
                        <Users className="h-3.5 w-3.5 shrink-0 text-[#0e32f0]" />
                        <span className="truncate">
                          {cell.caregiverUser
                            ? cell.caregiverUser.nombre
                            : cell.correo_invitacion_cuidador || t("Sin cuidador", "No caregiver")}
                        </span>
                      </span>
                    </div>

                    <div className="flex md:col-span-2 md:justify-end">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${cell.estado_vinculo === "vinculado"
                          ? "bg-[#EEF2FF] text-[#4c0eb3]"
                          : "bg-[#FFF5B8] text-[#7A5D00]"
                          }`}
                      >
                        {cell.estado_vinculo === "vinculado"
                          ? `✓ ${t("Vinculada", "Linked")}`
                          : t("Por activar", "Pending")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <div className="hidden grid-cols-12 gap-3 border-b border-espresso/8 bg-[#FAF8F5]/70 px-5 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-espresso/50 md:grid">
              <div className="col-span-5">{t("Usuario", "User")}</div>
              <div className="col-span-2">{t("Teléfono", "Phone")}</div>
              <div className="col-span-2">{t("Rol", "Role")}</div>
              <div className="col-span-2">{t("Estado", "Status")}</div>
              <div className="col-span-1 text-right" />
            </div>
            <div className="divide-y divide-espresso/6">
              {pagedUsers.map((u: any) => {
                const rs = ROLE_STYLE[u.rol] || ROLE_STYLE.paciente;
                const RoleIcon = u.rol === "admin" ? ShieldCheck : Users;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(u.id);
                      openSheet("user");
                    }}
                    className="grid w-full grid-cols-1 items-center gap-2 px-5 py-3.5 text-left transition hover:bg-[#FAF8F5]/80 md:grid-cols-12 md:gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-3 md:col-span-5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${rs.bg} ${rs.fg} text-sm font-bold`}
                      >
                        {String(u.nombre || "U").charAt(0).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-espresso">
                          {u.nombre}
                        </span>
                        <span className="block truncate text-xs text-espresso/55">
                          {u.correo}
                        </span>
                      </span>
                    </div>

                    <div className="hidden truncate text-xs font-medium text-espresso/65 md:col-span-2 md:block">
                      {u.telefono || "—"}
                    </div>

                    <div className="flex items-center gap-2 md:col-span-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ${rs.bg} ${rs.fg}`}
                      >
                        <RoleIcon className="h-2.5 w-2.5" />
                        {roleLabels[u.rol] || u.rol}
                      </span>
                    </div>

                    <div className="flex items-center justify-between md:col-span-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${u.estado === "inactivo"
                          ? "bg-[#FDECEF] text-[#c42342]"
                          : u.estado === "pendiente_activacion"
                            ? "bg-[#FFF5B8] text-[#7A5D00]"
                            : "bg-[#EEF2FF] text-[#4c0eb3]"
                          }`}
                      >
                        {u.estado === "inactivo"
                          ? t("Deshabilitado", "Disabled")
                          : u.estado === "pendiente_activacion"
                            ? t("Por activar", "Pending")
                            : `✓ ${t("Activo", "Active")}`}
                      </span>
                    </div>

                    <div className="hidden justify-end md:col-span-1 md:flex">
                      <ChevronRight className="h-4 w-4 text-espresso/30" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Paginación */}
        {totalItems > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-espresso/6 bg-[#FAF8F5]/50 px-5 py-3 text-xs text-espresso/55">
            <span>
              {t("Mostrando", "Showing")} {startIdx + 1}–
              {Math.min(startIdx + PAGE_SIZE, totalItems)} {t("de", "of")} {totalItems}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-espresso ring-1 ring-espresso/10 disabled:opacity-35"
                  aria-label={t("Anterior", "Previous")}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="px-2 font-bold text-espresso">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-espresso ring-1 ring-espresso/10 disabled:opacity-35"
                  aria-label={t("Siguiente", "Next")}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
