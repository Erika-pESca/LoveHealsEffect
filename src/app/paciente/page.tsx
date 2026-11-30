import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { PacienteDashboard } from "@/components/paciente/PacienteDashboard";

export const dynamic = "force-dynamic";

export default async function PacientePage() {
  const cookieStore = await cookies();
  const session = verifyRoleSessionFromCookies(cookieStore, "paciente");

  if (!session || session.rol !== "paciente") {
    redirect("/auth/login?rol=paciente");
  }

  return <PacienteDashboard />;
}
