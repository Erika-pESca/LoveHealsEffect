import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/auth";
import { validatePassword } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const session = token ? verifySessionToken(token) : null;

    const { newPassword, lang } = await req.json();
    const isEs = lang === "es";

    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Sesión expirada. Inicia sesión nuevamente."
            : "Session expired. Please sign in again.",
        },
        { status: 401 }
      );
    }

    const passCheck = validatePassword(String(newPassword || ""), isEs);
    if (!passCheck.valid) {
      return NextResponse.json(
        { ok: false, error: passCheck.error },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(String(newPassword));
    const { error } = await supabaseAdmin
      .from("usuarios")
      .update({
        password_hash: passwordHash,
        estado: "activo",
      })
      .eq("id", session.userId);

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          error:
            error.message ||
            (isEs
              ? "No se pudo actualizar la contraseña."
              : "Could not update password."),
        },
        { status: 500 }
      );
    }

    // Marcar bienvenida de única vez al activar por primera vez la cuenta
    const uid = session.userId;
    const pendingKey = `_welcome_pending_${uid}`;
    const seenKey = `_welcome_seen_${uid}`;

    if (session.rol === "sanador") {
      const { data: prof } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, disponibilidad_horaria")
        .eq("tipo_registro", "perfil_sanador")
        .eq("sanador_usuario_id", uid)
        .maybeSingle();

      const curAvail =
        prof?.disponibilidad_horaria && typeof prof.disponibilidad_horaria === "object"
          ? prof.disponibilidad_horaria
          : {};

      if (curAvail[seenKey] !== true) {
        if (prof?.id) {
          await supabaseAdmin
            .from("sanadores_y_contenidos")
            .update({
              disponibilidad_horaria: { ...curAvail, [pendingKey]: true },
            })
            .eq("id", prof.id);
        } else {
          await supabaseAdmin.from("sanadores_y_contenidos").insert({
            sanador_usuario_id: uid,
            tipo_registro: "perfil_sanador",
            especialidad: `${session.nombre || "Sanador"} · Especialista Love Heals`,
            publico_objetivo: "ambos",
            es_gratuito: true,
            disponibilidad_horaria: { [pendingKey]: true },
          });
        }
      }
    } else if (session.rol === "paciente") {
      const { data: fp } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, bienestar_diario")
        .eq("paciente_usuario_id", uid)
        .maybeSingle();
      if (fp?.id) {
        const curDiary =
          fp.bienestar_diario && typeof fp.bienestar_diario === "object"
            ? fp.bienestar_diario
            : {};
        if (curDiary[seenKey] !== true) {
          await supabaseAdmin
            .from("ficha_paciente")
            .update({ bienestar_diario: { ...curDiary, [pendingKey]: true } })
            .eq("id", fp.id);
        }
      }
    } else if (session.rol === "cuidador") {
      const { data: fc } = await supabaseAdmin
        .from("ficha_cuidador")
        .select("id, bienestar_diario")
        .eq("cuidador_usuario_id", uid)
        .maybeSingle();
      if (fc?.id) {
        const curDiary =
          fc.bienestar_diario && typeof fc.bienestar_diario === "object"
            ? fc.bienestar_diario
            : {};
        if (curDiary[seenKey] !== true) {
          await supabaseAdmin
            .from("ficha_cuidador")
            .update({ bienestar_diario: { ...curDiary, [pendingKey]: true } })
            .eq("id", fc.id);
        }
      }
    }

    const redirectUrl =
      session.rol === "paciente"
        ? "/paciente"
        : session.rol === "cuidador"
          ? "/cuidador"
          : session.rol === "admin"
            ? "/admin"
            : "/sanador";

    return NextResponse.json({
      ok: true,
      message: "Contraseña actualizada. Bienvenida/o.",
      redirectUrl,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error del servidor";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
