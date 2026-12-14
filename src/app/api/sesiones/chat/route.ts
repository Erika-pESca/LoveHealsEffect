import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSessionFromRequest, resolveUserFichaId } from "@/lib/local-documents";
import { parseSessionChat, serializeSessionChat, type SessionChatMessage } from "@/lib/session-chat";
import { sendHealerSessionMessageEmail } from "@/lib/email";
import {
  buildChatMessageTraducciones,
  buildSesionSanadorTraducciones,
  resolveHintLocale,
} from "@/lib/registros-bilingues";

async function authorizeSessionAccess(req: NextRequest, sessionId: number) {
  const auth = getSessionFromRequest(req);
  if (!auth) return { error: "No autorizado", status: 401 as const };

  const { data: sessionRow } = await supabaseAdmin
    .from("citas_y_bitacora_sanador")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (!sessionRow) {
    return { error: "Reserva no encontrada", status: 404 as const };
  }

  if (auth.rol === "paciente" || auth.rol === "cuidador") {
    const fichaId = await resolveUserFichaId(auth);
    if (!fichaId || Number(fichaId) !== Number(sessionRow.ficha_paciente_id)) {
      return { error: "Acceso denegado", status: 403 as const };
    }
  } else if (auth.rol !== "sanador" && auth.rol !== "admin") {
    return { error: "Acceso denegado", status: 403 as const };
  }

  const { data: userRow } = await supabaseAdmin
    .from("usuarios")
    .select("id, nombre, correo, rol")
    .eq("id", auth.userId)
    .maybeSingle();

  return {
    auth,
    user: userRow || { id: auth.userId, nombre: auth.nombre || "Usuario", rol: auth.rol },
    sessionRow,
  };
}

export async function GET(req: NextRequest) {
  const sessionId = Number(req.nextUrl.searchParams.get("sessionId") || 0);
  if (!sessionId) {
    return NextResponse.json({ ok: false, error: "sessionId requerido" }, { status: 400 });
  }

  const access = await authorizeSessionAccess(req, sessionId);
  if ("error" in access) {
    return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
  }

  const messages = parseSessionChat(access.sessionRow);
  return NextResponse.json({
    ok: true,
    messages,
    enlace_o_lugar: access.sessionRow.enlace_o_lugar || "",
    estado_cita: access.sessionRow.estado_cita || "programada",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sessionId = Number(body.sessionId || 0);
    const text = String(body.text || "").trim();
    const link = String(body.link || "").trim();

    if (!sessionId || (!text && !link)) {
      return NextResponse.json(
        { ok: false, error: "Escribe un mensaje para enviar." },
        { status: 400 }
      );
    }

    const access = await authorizeSessionAccess(req, sessionId);
    if ("error" in access) {
      return NextResponse.json({ ok: false, error: access.error }, { status: access.status });
    }

    const { user, sessionRow } = access;
    const senderRole: SessionChatMessage["senderRole"] =
      user.rol === "sanador" || user.rol === "admin"
        ? "sanador"
        : user.rol === "cuidador"
          ? "cuidador"
          : "paciente";

    const hintLang = resolveHintLocale(
      body.locale || req.cookies.get("lhe_lang")?.value || (user as any).idioma_preferido
    );
    const rawMsgText =
      text ||
      (link
        ? hintLang === "es"
          ? `Enlace compartido: ${link}`
          : `Shared link: ${link}`
        : "");
    const msgBilingue = await buildChatMessageTraducciones(
      rawMsgText,
      hintLang
    );

    const current = parseSessionChat(sessionRow);
    const newMsg: SessionChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderRole,
      senderName: String(user.nombre || (senderRole === "sanador" ? "Sanador" : "Paciente")),
      text: rawMsgText,
      idioma_origen: msgBilingue.idioma_origen,
      traducciones: msgBilingue.traducciones,
      ...(link ? { link } : {}),
      createdAt: new Date().toISOString(),
    };

    const nextMessages = [...current, newMsg];
    const patch: Record<string, any> = {
      patrones_detectados: serializeSessionChat(nextMessages),
    };

    if (senderRole === "sanador") {
      const rawOrig = String(sessionRow.enlace_o_lugar || "");
      const alreadyConfirmed = /\[CONFIRMADA\]/i.test(rawOrig) || Boolean(body.confirm);
      const rawLoc = rawOrig
        .replace(/^\[CONFIRMADA\]\s*/i, "")
        .trim();
      const baseTitle = rawLoc.split(" | ")[0].trim() || `Sesión con ${user.nombre}`;
      const existingLink = rawLoc.split(" | ")[1]?.trim() || "";
      const finalLink = link || existingLink;
      const prefix = alreadyConfirmed ? "[CONFIRMADA] " : "";
      patch.enlace_o_lugar = finalLink
        ? `${prefix}${baseTitle} | ${finalLink}`
        : `${prefix}${baseTitle}`;
      if (text) {
        patch.recomendaciones_dadas = text;
        patch.traducciones = await buildSesionSanadorTraducciones(
          { recomendaciones_dadas: text },
          sessionRow,
          hintLang
        );
      }
    } else if (text) {
      patch.transcripcion_o_notas = text;
      patch.traducciones = await buildSesionSanadorTraducciones(
        { transcripcion_o_notas: text },
        sessionRow,
        hintLang
      );
    }

    const { error: updErr } = await supabaseAdmin
      .from("citas_y_bitacora_sanador")
      .update(patch)
      .eq("id", sessionId);

    if (updErr) {
      return NextResponse.json(
        { ok: false, error: updErr.message || "No se pudo guardar el mensaje" },
        { status: 500 }
      );
    }

    // Si escribe el sanador, también enviar notificación por correo si está configurado
    if (senderRole === "sanador") {
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("nombre_paciente, paciente_usuario_id, cuidador_usuario_id, correo_invitacion_paciente")
        .eq("id", sessionRow.ficha_paciente_id)
        .maybeSingle();

      if (ficha) {
        const userIds = [ficha.paciente_usuario_id, ficha.cuidador_usuario_id].filter(Boolean);
        const { data: usersList } = userIds.length
          ? await supabaseAdmin.from("usuarios").select("id, nombre, correo").in("id", userIds)
          : { data: [] };
        const patientUser = (usersList || []).find(
          (u: any) => Number(u.id) === Number(ficha.paciente_usuario_id)
        );
        const patientEmail = patientUser?.correo || ficha.correo_invitacion_paciente || "";
        if (patientEmail) {
          const dateLabel = new Date(sessionRow.fecha_sesion).toLocaleString("es-ES", {
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "2-digit",
            minute: "2-digit",
          });
          await sendHealerSessionMessageEmail({
            to: patientEmail,
            patientName: ficha.nombre_paciente || patientUser?.nombre || "Paciente",
            healerName: String(user.nombre || "Sanador"),
            dateLabel,
            modality: sessionRow.modalidad || "online",
            meetingLinkOrPlace: link || undefined,
            message: text,
          });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      messages: nextMessages,
      enlace_o_lugar: patch.enlace_o_lugar ?? sessionRow.enlace_o_lugar,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error enviando mensaje" },
      { status: 500 }
    );
  }
}
