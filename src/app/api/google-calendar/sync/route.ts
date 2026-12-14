import { NextRequest, NextResponse } from "next/server";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import { syncGoogleCalendarForUser } from "@/lib/google-calendar";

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

    const res = await syncGoogleCalendarForUser(session.userId, rol);
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: res.error || "No se pudo sincronizar" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      ok: true,
      importedCount: res.importedCount,
      events: res.events,
      lastSyncAt: new Date().toISOString(),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error sincronizando Google Calendar" },
      { status: 500 }
    );
  }
}
