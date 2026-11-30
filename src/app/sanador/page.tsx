import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { SanadorDashboard } from "@/components/sanador/SanadorDashboard";

export const dynamic = "force-dynamic";

export default async function SanadorPage() {
  const cookieStore = await cookies();
  const session = verifyRoleSessionFromCookies(cookieStore, "sanador");

  if (!session || session.rol !== "sanador") {
    redirect("/auth/login?tipo=sanador");
  }

  return <SanadorDashboard />;
}
