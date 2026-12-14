import { NextRequest, NextResponse } from "next/server";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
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

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rol = (body?.rol || "paciente") as AppRoleKey;
    if (!VALID_ROLES.has(rol)) {
      return NextResponse.json({ ok: false, error: "Rol inválido" }, { status: 400 });
    }
    const session = verifyRoleSessionFromCookies(req.cookies, rol);
    if (!session?.userId) {
      return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
    }

    const prev = await getUserGoogleConnection(session.userId);
    const keepEmail = prev.data.requestedEmail || prev.data.googleEmail || "";
    const keepPilotStatus =
      prev.data.pilotStatus === "approved" || prev.data.connected
        ? "approved"
        : prev.data.pilotStatus || "none";

    await saveUserGoogleConnection(session.userId, rol, {
      connected: false,
      refreshToken: "",
      accessToken: "",
      expiresAt: 0,
      googleEmail: "",
      requestedEmail: keepEmail,
      pilotStatus: keepPilotStatus,
      cachedEvents: [],
      lastSyncError: "",
    });

    if (rol === "paciente" || rol === "cuidador") {
      const col = rol === "paciente" ? "paciente_usuario_id" : "cuidador_usuario_id";
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, citas_medicas")
        .eq(col, session.userId)
        .maybeSingle();

      if (ficha && Array.isArray(ficha.citas_medicas)) {
        const cleaned = ficha.citas_medicas.filter(
          (c: any) =>
            !(
              c?.source === "google" &&
              Number(c?.gcalOwnerId || 0) === Number(session.userId)
            )
        );
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ citas_medicas: cleaned })
          .eq("id", ficha.id);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo desconectar" },
      { status: 500 }
    );
  }
}
