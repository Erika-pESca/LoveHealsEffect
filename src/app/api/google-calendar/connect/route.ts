import { NextRequest, NextResponse } from "next/server";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
  buildGoogleCalendarAuthUrl,
  getGoogleCalendarOAuthConfig,
  getUserGoogleConnection,
  resolveRequestOrigin,
  saveUserGoogleConnection,
  signGoogleOAuthState,
} from "@/lib/google-calendar";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set<AppRoleKey>([
  "paciente",
  "cuidador",
  "sanador",
  "admin",
]);

function defaultReturnPath(rol: AppRoleKey): string {
  if (rol === "paciente") return "/paciente?tab=alertas";
  if (rol === "cuidador") return "/cuidador?tab=alertas";
  if (rol === "sanador") return "/sanador?tab=citas";
  return "/admin?tab=perfil";
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawRol = String(searchParams.get("rol") || "paciente") as AppRoleKey;
  const rol: AppRoleKey = VALID_ROLES.has(rawRol) ? rawRol : "paciente";
  const returnToRaw = String(
    searchParams.get("returnTo") || defaultReturnPath(rol)
  );
  const returnTo = returnToRaw.startsWith("/")
    ? returnToRaw
    : defaultReturnPath(rol);

  const session = verifyRoleSessionFromCookies(req.cookies, rol);
  if (!session?.userId) {
    return NextResponse.redirect(
      new URL(`/auth/login?tipo=${rol}`, resolveRequestOrigin(req.url, req.headers))
    );
  }

  // Registrar de forma informativa para el Admin que esta persona pulsó conectar Google Calendar
  try {
    const [{ data: uRow }, prevConn] = await Promise.all([
      supabaseAdmin
        .from("usuarios")
        .select("correo")
        .eq("id", session.userId)
        .maybeSingle(),
      getUserGoogleConnection(session.userId),
    ]);
    const userEmail = String(uRow?.correo || "")
      .trim()
      .toLowerCase();
    await saveUserGoogleConnection(session.userId, rol, {
      dismissedPrompt: true,
      requestedEmail:
        prevConn.data.requestedEmail || prevConn.data.googleEmail || userEmail,
      requestedAt: prevConn.data.requestedAt || new Date().toISOString(),
      pilotStatus:
        prevConn.data.pilotStatus === "approved" ? "approved" : "requested",
    });
  } catch {
    // No bloquear el flujo OAuth si falla el registro informativo
  }

  const cfg = getGoogleCalendarOAuthConfig();
  if (!cfg.configured) {
    const origin = resolveRequestOrigin(req.url, req.headers);
    const sep = returnTo.includes("?") ? "&" : "?";
    return NextResponse.redirect(
      new URL(`${returnTo}${sep}gcal=not_configured`, origin)
    );
  }

  const origin = resolveRequestOrigin(req.url, req.headers);
  const state = signGoogleOAuthState({
    userId: session.userId,
    rol,
    returnTo,
  });

  const authUrl = buildGoogleCalendarAuthUrl({ origin, state });
  return NextResponse.redirect(authUrl);
}
