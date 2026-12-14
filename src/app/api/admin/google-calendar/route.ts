import { NextRequest, NextResponse } from "next/server";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
  getUserGoogleConnection,
  listAllGoogleCalendarConnections,
  resolveRequestOrigin,
  saveGoogleCalendarGlobalConfig,
  saveUserGoogleConnection,
} from "@/lib/google-calendar";
import { sendGoogleCalendarApprovedEmail } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function rolePanelPath(rol: AppRoleKey): string {
  switch (rol) {
    case "sanador":
      return "/sanador?tab=perfil";
    case "cuidador":
      return "/cuidador?tab=perfil";
    case "admin":
      return "/admin?tab=perfil";
    default:
      return "/paciente?tab=perfil";
  }
}

export async function GET(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "admin");
  if (!session?.userId) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const summary = await listAllGoogleCalendarConnections();
    return NextResponse.json({ ok: true, ...summary });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo cargar la lista de Google Calendar" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "admin");
  if (!session?.userId) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");
    const origin = resolveRequestOrigin(req.url, req.headers);

    if (action === "toggle_pilot_mode") {
      const nextMode = Boolean(body?.pilotMode);
      await saveGoogleCalendarGlobalConfig({ pilotMode: nextMode }, session.userId);
      const summary = await listAllGoogleCalendarConnections();
      return NextResponse.json({ ok: true, ...summary });
    }

    if (action === "approve_users") {
      const rawIds = Array.isArray(body?.userIds) ? body.userIds : [];
      const userIds = rawIds
        .map((id: any) => Number(id))
        .filter((id: number) => Number.isFinite(id) && id > 0);
      const shouldSendEmail = body?.sendEmail !== false;

      if (userIds.length === 0) {
        return NextResponse.json(
          { ok: false, error: "Selecciona al menos un usuario." },
          { status: 400 }
        );
      }

      const { data: users } = await supabaseAdmin
        .from("usuarios")
        .select("id, nombre, correo, rol")
        .in("id", userIds);

      const userMap = new Map<number, any>();
      (users || []).forEach((u) => userMap.set(Number(u.id), u));

      const nowIso = new Date().toISOString();
      for (const uid of userIds) {
        const u = userMap.get(uid);
        const rol = ((u?.rol || "paciente") as AppRoleKey);
        const prev = await getUserGoogleConnection(uid);
        const targetEmail = (
          prev.data.requestedEmail ||
          prev.data.googleEmail ||
          u?.correo ||
          ""
        )
          .trim()
          .toLowerCase();

        await saveUserGoogleConnection(uid, rol, {
          pilotStatus: "approved",
          requestedEmail: targetEmail,
          approvedAt: nowIso,
        });

        if (shouldSendEmail && (u?.correo || targetEmail)) {
          const panelUrl = `${origin}${rolePanelPath(rol)}`;
          sendGoogleCalendarApprovedEmail({
            to: String(u?.correo || targetEmail),
            userName: u?.nombre || "",
            googleEmail: targetEmail || String(u?.correo || ""),
            panelUrl,
          }).catch(() => {});
        }
      }

      const summary = await listAllGoogleCalendarConnections();
      return NextResponse.json({ ok: true, ...summary });
    }

    if (action === "preapprove_user") {
      const uid = Number(body?.userId || 0);
      if (!uid) {
        return NextResponse.json(
          { ok: false, error: "Usuario inválido." },
          { status: 400 }
        );
      }
      const { data: u } = await supabaseAdmin
        .from("usuarios")
        .select("id, nombre, correo, rol")
        .eq("id", uid)
        .maybeSingle();
      if (!u) {
        return NextResponse.json(
          { ok: false, error: "Usuario no encontrado." },
          { status: 404 }
        );
      }

      const rol = ((u.rol || "paciente") as AppRoleKey);
      const customEmail = String(body?.googleEmail || u.correo || "")
        .trim()
        .toLowerCase();
      const nowIso = new Date().toISOString();

      await saveUserGoogleConnection(uid, rol, {
        pilotStatus: "approved",
        requestedEmail: customEmail,
        requestedAt: nowIso,
        approvedAt: nowIso,
      });

      if (body?.sendEmail !== false && u.correo) {
        const panelUrl = `${origin}${rolePanelPath(rol)}`;
        sendGoogleCalendarApprovedEmail({
          to: String(u.correo),
          userName: u.nombre || "",
          googleEmail: customEmail || String(u.correo),
          panelUrl,
        }).catch(() => {});
      }

      const summary = await listAllGoogleCalendarConnections();
      return NextResponse.json({ ok: true, ...summary });
    }

    if (action === "unapprove_user") {
      const uid = Number(body?.userId || 0);
      if (!uid) {
        return NextResponse.json(
          { ok: false, error: "Usuario inválido." },
          { status: 400 }
        );
      }
      const prev = await getUserGoogleConnection(uid);
      if (prev.data.connected) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Este usuario ya tiene su Google Calendar conectado activamente.",
          },
          { status: 400 }
        );
      }

      await saveUserGoogleConnection(uid, prev.data.rol || "paciente", {
        pilotStatus: "requested",
        approvedAt: "",
      });

      const summary = await listAllGoogleCalendarConnections();
      return NextResponse.json({ ok: true, ...summary });
    }

    if (action === "remove_entry") {
      const uid = Number(body?.userId || 0);
      if (!uid) {
        return NextResponse.json(
          { ok: false, error: "Usuario inválido." },
          { status: 400 }
        );
      }
      const prev = await getUserGoogleConnection(uid);
      await saveUserGoogleConnection(uid, prev.data.rol || "paciente", {
        connected: false,
        refreshToken: "",
        accessToken: "",
        expiresAt: 0,
        googleEmail: "",
        pilotStatus: "none",
        requestedEmail: "",
        requestedAt: "",
        approvedAt: "",
        cachedEvents: [],
      });

      const summary = await listAllGoogleCalendarConnections();
      return NextResponse.json({ ok: true, ...summary });
    }

    return NextResponse.json(
      { ok: false, error: "Acción no reconocida." },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo actualizar la lista" },
      { status: 500 }
    );
  }
}
