import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { createPasswordResetToken } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";
import { validateEmail } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const { email, lang } = await req.json();
    const isEs = lang === "es";

    if (!email) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Ingresa tu correo electrónico"
            : "Please enter your email address.",
        },
        { status: 400 }
      );
    }

    const emailCheck = validateEmail(email, isEs);
    if (!emailCheck.valid) {
      return NextResponse.json({ ok: false, error: emailCheck.error }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Buscar usuario
    const { data: user } = await supabaseAdmin
      .from("usuarios")
      .select("id, nombre, correo")
      .eq("correo", cleanEmail)
      .maybeSingle();

    // Validar si el correo existe en la plataforma
    if (!user) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Este correo no se encuentra registrado en la plataforma. Si crees que es un error o necesitas ayuda, comunícate con los administradores del equipo al correo app@lovehealscoaching.com."
            : "This email is not registered on the platform. If you need assistance, please reach out to our team at app@lovehealscoaching.com.",
        },
        { status: 404 }
      );
    }

    // 2. Generar token de recuperación firmado (válido por 1 hora)
    const token = createPasswordResetToken({
      userId: user.id,
      correo: user.correo,
    });

    const origin =
      req.headers.get("origin") ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";

    const resetLink = `${origin}/auth/recuperar-password?token=${token}`;

    // 3. Enviar correo directo (sin Supabase)
    const result = await sendPasswordResetEmail({
      userName: user.nombre,
      userEmail: user.correo,
      resetLink,
    });

    return NextResponse.json({
      ok: true,
      message:
        "Te hemos enviado un correo electrónico con el enlace para restablecer tu contraseña.",
      previewUrl: result.previewUrl,
    });
  } catch (error) {
    console.error("Error en /api/auth/forgot-password:", error);
    return NextResponse.json(
      { ok: false, error: "Error procesando la solicitud" },
      { status: 500 }
    );
  }
}
