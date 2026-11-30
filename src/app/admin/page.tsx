import React from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const cookieStore = await cookies();
  const session = verifyRoleSessionFromCookies(cookieStore, "admin");

  if (!session || session.rol !== "admin") {
    redirect("/auth/login?tipo=admin");
  }

  return <AdminDashboard />;
}
