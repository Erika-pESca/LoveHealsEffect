import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { CuidadorDashboard } from "@/components/cuidador/CuidadorDashboard";

export const dynamic = "force-dynamic";

export default async function CuidadorPage() {
  const cookieStore = await cookies();
  const session = verifyRoleSessionFromCookies(cookieStore, "cuidador");

  if (!session || session.rol !== "cuidador") {
    redirect("/auth/login?rol=cuidador");
  }

  return <CuidadorDashboard />;
}
