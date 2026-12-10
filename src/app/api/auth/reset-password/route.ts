import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyPasswordResetToken, hashPassword } from "@/lib/auth";
import { validatePassword } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const { token, newPassword, lang } = await req.json();
    const isEs = lang === "es";

    if (!token || !newPassword) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Datos incompletos para restablecer contraseña"
            : "Incomplete data to reset password.",
        },
        { status: 400 }
      );
    }

    const passCheck = validatePassword(newPassword, isEs);
    if (!passCheck.valid) {
      return NextResponse.json({ ok: false, error: passCheck.error }, { status: 400 });
    }

    // 1. Verificar validez y firma del token
    const payload = verifyPasswordResetToken(token);
    if (!payload) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "El enlace de recuperación es inválido o ha expirado. Por favor solicita uno nuevo."
            : "This password reset link is invalid or has expired. Please request a new one.",
        },
        { status: 400 }
      );
    }

    // 2. Hashear nueva contraseña
    const passwordHash = await hashPassword(newPassword);

    // 3. Actualizar en Supabase
    const { error: updateErr } = await supabaseAdmin
      .from("usuarios")
      .update({ password_hash: passwordHash, estado: "activo" })
      .eq("id", payload.userId);

    if (updateErr) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Error al actualizar la contraseña"
            : "Error updating password.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: isEs
        ? "Tu contraseña ha sido actualizada exitosamente. Ya puedes iniciar sesión."
        : "Your password has been updated successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Error en /api/auth/reset-password:", error);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 }
    );
  }
}
