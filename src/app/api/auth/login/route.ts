import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  comparePassword,
  createSessionToken,
  getRoleSessionCookieName,
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";
import { validateEmail } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, role, lang } = body;
    const isEs = lang === "es";

    if (!email || !password) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Ingresa correo y contraseña"
            : "Please enter your email and password.",
        },
        { status: 400 }
      );
    }

    const emailCheck = validateEmail(email, isEs);
    if (!emailCheck.valid) {
      return NextResponse.json({ ok: false, error: emailCheck.error }, { status: 400 });
    }

    const cleanEmail = email.toLowerCase().trim();

    // 1. Buscar usuario por correo
    const { data: user, error: userErr } = await supabaseAdmin
      .from("usuarios")
      .select("id, nombre, correo, password_hash, rol, estado")
      .eq("correo", cleanEmail)
      .maybeSingle();

    if (userErr || !user) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Credenciales inválidas. Verifica tu correo y contraseña."
            : "Invalid credentials. Please check your email and password.",
        },
        { status: 401 }
      );
    }

    // 2. Verificar contraseña con bcrypt
    const passwordMatch = await comparePassword(password, user.password_hash);
    if (!passwordMatch) {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Credenciales inválidas. Verifica tu correo y contraseña."
            : "Invalid credentials. Please check your email and password.",
        },
        { status: 401 }
      );
    }

    // 2.5 Verificar estado activo
    if (user.estado === "inactivo") {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Tu cuenta está inactiva. Contacta a soporte."
            : "Your account is currently inactive. Please contact support.",
        },
        { status: 403 }
      );
    }

    // 3. Validar coincidencia de rol según el portal usado
    if (role === "sanador" && user.rol !== "sanador") {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Esta cuenta no pertenece al portal de Sanadores."
            : "This account does not belong to the Healers portal.",
        },
        { status: 403 }
      );
    }

    if (role === "admin" && user.rol !== "admin") {
      return NextResponse.json(
        {
          ok: false,
          error: isEs
            ? "Esta cuenta no tiene permisos de Administrador."
            : "This account does not have Administrator permissions.",
        },
        { status: 403 }
      );
    }

    if (role === "paciente" || role === "cuidador") {
      if (user.rol === "sanador" || user.rol === "admin") {
        const portalEs = user.rol === "sanador" ? "Sanadores" : "Admin";
        const portalEn = user.rol === "sanador" ? "Healers" : "Admin";
        return NextResponse.json(
          {
            ok: false,
            error: isEs
              ? `Esta cuenta es de ${portalEs}. Ingresa desde el enlace "${portalEs}" en el pie de página.`
              : `This is a ${portalEn} account. Please sign in through the "${portalEn}" portal link.`,
          },
          { status: 403 }
        );
      }

      if (user.rol !== role) {
        const rolActualEs = user.rol === "paciente" ? "Paciente" : "Cuidador";
        const botonCorrectoEs =
          user.rol === "paciente" ? "Soy la Paciente" : "Soy Cuidador";
        const rolActualEn = user.rol === "paciente" ? "Patient" : "Caregiver";
        const botonCorrectoEn =
          user.rol === "paciente" ? "I'm the Patient" : "I'm the Caregiver";
        return NextResponse.json(
          {
            ok: false,
            error: isEs
              ? `Tu cuenta está registrada como ${rolActualEs}. Selecciona "${botonCorrectoEs}" arriba para ingresar.`
              : `Your account is registered as ${rolActualEn}. Please select "${botonCorrectoEn}" above to sign in.`,
          },
          { status: 403 }
        );
      }
    }

    // 4. Buscar ficha_paciente vinculada
    let fichaPacienteId: number | undefined;
    let linkedPartner: { name: string; email: string } | null = null;

    if (user.rol === "paciente") {
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, cuidador_usuario_id, correo_invitacion_cuidador")
        .eq("paciente_usuario_id", user.id)
        .maybeSingle();

      if (ficha) {
        fichaPacienteId = ficha.id;
        if (ficha.cuidador_usuario_id) {
          const { data: cuidador } = await supabaseAdmin
            .from("usuarios")
            .select("nombre, correo")
            .eq("id", ficha.cuidador_usuario_id)
            .maybeSingle();
          if (cuidador) {
            linkedPartner = { name: cuidador.nombre, email: cuidador.correo };
          }
        }
      }
    } else if (user.rol === "cuidador") {
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, paciente_usuario_id, nombre_paciente, correo_invitacion_paciente")
        .eq("cuidador_usuario_id", user.id)
        .maybeSingle();

      if (ficha) {
        fichaPacienteId = ficha.id;
        linkedPartner = {
          name: ficha.nombre_paciente,
          email: ficha.correo_invitacion_paciente || "",
        };
      }
    }

    // 5. Crear token de sesión firmado (7 días)
    const sessionToken = createSessionToken({
      userId: user.id,
      nombre: user.nombre,
      correo: user.correo,
      rol: user.rol,
      fichaPacienteId,
    });

    const redirectPath =
      user.rol === "paciente"
        ? "/paciente"
        : user.rol === "cuidador"
        ? "/cuidador"
        : user.rol === "admin"
        ? "/admin"
        : "/sanador";

    const response = NextResponse.json({
      ok: true,
      message: "Sesión iniciada con éxito",
      mustChangePassword: user.estado === "pendiente_activacion",
      user: {
        id: user.id,
        nombre: user.nombre,
        correo: user.correo,
        rol: user.rol,
      },
      linkedPartner,
      redirectUrl: redirectPath,
    });

    // 6. Guardar en cookie segura aislada por rol + cookie general
    const cookieOpts = getSessionCookieOptions();
    response.cookies.set(
      getRoleSessionCookieName(user.rol as any),
      sessionToken,
      cookieOpts
    );
    response.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      cookieOpts
    );

    return response;
  } catch (error) {
    console.error("Error en /api/auth/login:", error);
    const msg = error instanceof Error ? error.message : "Error del servidor";
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
