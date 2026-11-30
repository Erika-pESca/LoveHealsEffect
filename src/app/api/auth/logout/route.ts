import { NextRequest, NextResponse } from "next/server";
import {
  AppRoleKey,
  getRoleSessionCookieName,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";

const EXPIRE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 0,
};

export async function POST(req: NextRequest) {
  const response = NextResponse.json({ ok: true, message: "Sesión cerrada" });
  const { searchParams } = new URL(req.url);
  const queryRol = searchParams.get("rol") as AppRoleKey | null;
  const referer = req.headers.get("referer") || "";

  let targetRole: AppRoleKey | null = queryRol;
  if (!targetRole) {
    if (referer.includes("/sanador")) targetRole = "sanador";
    else if (referer.includes("/admin")) targetRole = "admin";
    else if (referer.includes("/cuidador")) targetRole = "cuidador";
    else if (referer.includes("/paciente")) targetRole = "paciente";
  }

  if (targetRole) {
    response.cookies.set(getRoleSessionCookieName(targetRole), "", EXPIRE_OPTS);
    const generalToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const parsed = generalToken ? verifySessionToken(generalToken) : null;
    if (!parsed || parsed.rol === targetRole) {
      response.cookies.set(SESSION_COOKIE_NAME, "", EXPIRE_OPTS);
    }
  } else {
    response.cookies.set(SESSION_COOKIE_NAME, "", EXPIRE_OPTS);
    for (const r of ["paciente", "cuidador", "sanador", "admin"] as AppRoleKey[]) {
      response.cookies.set(getRoleSessionCookieName(r), "", EXPIRE_OPTS);
    }
  }

  return response;
}
