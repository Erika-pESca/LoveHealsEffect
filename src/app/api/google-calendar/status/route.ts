import { NextRequest, NextResponse } from "next/server";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
  getGoogleCalendarGlobalConfig,
  getGoogleCalendarOAuthConfig,
  getUserGoogleConnection,
  saveUserGoogleConnection,
} from "@/lib/google-calendar";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set<AppRoleKey>([
  "paciente",
  "cuidador",
  "sanador",
  "admin",
]);

function resolveRoleAndSession(req: NextRequest, rolParam?: string | null) {
  const rol = (rolParam || "paciente") as AppRoleKey;
  if (!VALID_ROLES.has(rol)) return null;
  const session = verifyRoleSessionFromCookies(req.cookies, rol);
  if (!session?.userId) return null;
  return { rol, session };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const auth = resolveRoleAndSession(req, searchParams.get("rol"));
  if (!auth) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  const cfg = getGoogleCalendarOAuthConfig();
  const [globalCfg, connRes, userRes] = await Promise.all([
    getGoogleCalendarGlobalConfig(),
    getUserGoogleConnection(auth.session.userId),
    supabaseAdmin
      .from("usuarios")
      .select("correo")
      .eq("id", auth.session.userId)
      .maybeSingle(),
  ]);

  const data = connRes.data;
  const userEmail = String(userRes.data?.correo || "").trim();

  return NextResponse.json({
    ok: true,
    configured: cfg.configured,
    pilotMode: globalCfg.pilotMode,
    pilotStatus: data.pilotStatus || "none",
    requestedEmail: data.requestedEmail || data.googleEmail || userEmail,
    userEmail,
    requestedAt: data.requestedAt || "",
    approvedAt: data.approvedAt || "",
    connected: data.connected,
    googleEmail: data.googleEmail || "",
    shareWithCell: data.shareWithCell !== false,
    dismissedPrompt: Boolean(data.dismissedPrompt),
    lastSyncAt: data.lastSyncAt || "",
    lastSyncError: data.lastSyncError || "",
    events: data.cachedEvents || [],
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const auth = resolveRoleAndSession(req, body?.rol);
    if (!auth) {
      return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
    }

    const current = await getUserGoogleConnection(auth.session.userId);
    const patch: Record<string, any> = {};

    if (typeof body.shareWithCell === "boolean") {
      patch.shareWithCell = body.shareWithCell;
    }
    if (typeof body.dismissedPrompt === "boolean") {
      patch.dismissedPrompt = body.dismissedPrompt;
    }

    if (body.requestPilotAccess === true) {
      let cleanEmail = String(body.requestedEmail || "")
        .trim()
        .toLowerCase();
      if (!cleanEmail) {
        const { data: uRow } = await supabaseAdmin
          .from("usuarios")
          .select("correo")
          .eq("id", auth.session.userId)
          .maybeSingle();
        cleanEmail = String(uRow?.correo || "")
          .trim()
          .toLowerCase();
      }
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json(
          { ok: false, error: "No se encontró un correo válido en la cuenta." },
          { status: 400 }
        );
      }
      const sameApprovedEmail =
        current.data.pilotStatus === "approved" &&
        (current.data.requestedEmail || "").toLowerCase() === cleanEmail;

      patch.requestedEmail = cleanEmail;
      patch.pilotStatus = sameApprovedEmail ? "approved" : "requested";
      patch.requestedAt = new Date().toISOString();
      patch.dismissedPrompt = true;
    }

    if (body.cancelPilotRequest === true && !current.data.connected) {
      patch.pilotStatus = "none";
      patch.requestedAt = "";
    }

    const updated = await saveUserGoogleConnection(
      auth.session.userId,
      auth.rol,
      patch
    );

    return NextResponse.json({
      ok: true,
      connected: updated.connected,
      pilotStatus: updated.pilotStatus || "none",
      requestedEmail: updated.requestedEmail || "",
      requestedAt: updated.requestedAt || "",
      approvedAt: updated.approvedAt || "",
      shareWithCell: updated.shareWithCell !== false,
      dismissedPrompt: Boolean(updated.dismissedPrompt),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error actualizando preferencias" },
      { status: 500 }
    );
  }
}
