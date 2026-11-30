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

    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Sesión expirada. Inicia sesión nuevamente." },
        { status: 401 }
      );
    }

    const { newPassword } = await req.json();
    const passCheck = validatePassword(String(newPassword || ""));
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
        { ok: false, error: error.message || "No se pudo actualizar la contraseña." },
        { status: 500 }
      );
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
