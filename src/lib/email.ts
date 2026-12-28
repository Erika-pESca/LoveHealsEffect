import nodemailer from "nodemailer";

interface SendMailResult {
  ok: boolean;
  messageId?: string;
  previewUrl?: string;
  error?: string;
}

/**
 * Crea el transportador de correo SMTP directo (sin intermediación de Supabase).
 */
function createTransporter() {
  const host = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "");

  // Si no hay credenciales SMTP configuradas aún, retornamos null
  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: {
      rejectUnauthorized: false,
    },
  });
}

/**
 * Plantilla HTML base con la nueva identidad oficial de Love Heals Effect (Lora + Lato, #4c0eb3, #0e32f0, #ec3657, #ffd700).
 */
function wrapEmailTemplate(title: string, contentHtml: string): string {
  return `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Lato:wght@400;700&family=Lora:ital,wght@0,600;0,700;1,400&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background-color: #FAF8F5; font-family: 'Lato', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E192B; line-height: 1.55;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FAF8F5; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 560px; background-color: #FFFFFF; border-radius: 28px; overflow: hidden; box-shadow: 0 14px 38px rgba(76, 14, 179, 0.12); border: 1px solid rgba(76, 14, 179, 0.16);">
          
          <!-- Encabezado con marca -->
          <tr>
            <td style="padding: 28px 32px; background: linear-gradient(135deg, #F3EEFC 0%, #FFFFFF 100%); border-bottom: 1px solid rgba(76, 14, 179, 0.14); text-align: center;">
              <span style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 50%; background-color: #4c0eb3; color: #ffd700; font-size: 22px; font-weight: bold; margin-bottom: 8px;">♡</span>
              <h1 style="margin: 6px 0 2px 0; font-family: 'Lora', Georgia, serif; font-size: 23px; font-weight: bold; color: #1E192B; letter-spacing: -0.02em;">Love Heals Effect</h1>
              <p style="margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; color: #ec3657;">Honolulu, Hawái · Cuidado que sana</p>
            </td>
          </tr>

          <!-- Contenido del Mensaje -->
          <tr>
            <td style="padding: 32px 32px 24px 32px; font-size: 14px; line-height: 1.6; color: #342D45;">
              ${contentHtml}
            </td>
          </tr>

          <!-- Pie del Correo -->
          <tr>
            <td style="padding: 20px 32px; background-color: #FAF8F5; border-top: 1px solid rgba(76, 14, 179, 0.1); text-align: center; font-size: 11px; color: #6E6682;">
              <p style="margin: 0 0 6px 0;">Este correo fue enviado directamente desde la plataforma Love Heals Effect.</p>
              <p style="margin: 0;">O'ahu · Maui · Hawái Island · © 2026 Love Heals Effect</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
}

/**
 * 1. Envía correo de invitación al Cuidador / Familiar.
 */
export async function sendCaregiverInvitationEmail(params: {
  patientName: string;
  caregiverEmail: string;
  caregiverName?: string;
  inviteLink: string;
}): Promise<SendMailResult> {
  const { patientName, caregiverEmail, caregiverName, inviteLink } = params;

  const subject = `${patientName} te ha invitado a acompañarle en Love Heals Effect`;
  const nameToGreet = caregiverName ? caregiverName.split(" ")[0] : "Hola";

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${nameToGreet}!</h2>
    <p style="margin: 0 0 14px 0;">
      <strong style="color: #1E192B;">${patientName}</strong> te invitó a acompañarla en <strong>Love Heals Effect</strong>, una plataforma privada de apoyo integral para pacientes con cáncer y sus cuidadores.
    </p>

    <div style="background-color: #FAF8F5; border-left: 4px solid #0e32f0; padding: 14px 18px; border-radius: 12px; margin: 18px 0;">
      <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: bold; color: #4c0eb3;">
        Desde tu cuenta podrás ayudar a ${patientName} con:
      </p>
      <ul style="margin: 0; padding-left: 18px; font-size: 13px; color: #4A4644; line-height: 1.65;">
        <li><strong>Seguimiento diario:</strong> llevar juntos sus medicamentos, fechas, citas, documentos y cómo se ha sentido.</li>
        <li><strong>Recursos y reuniones:</strong> acceder a guías prácticas, meditaciones y sesiones o encuentros en vivo para saber cómo apoyarla mejor (y cuidarte tú también).</li>
      </ul>
    </div>

    <div style="text-align: center; margin: 26px 0;">
      <a href="${inviteLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Aceptar Invitación y Crear mi Contraseña →
      </a>
    </div>

    <p style="margin: 18px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
      <a href="${inviteLink}" style="color: #ec3657; word-break: break-all;">${inviteLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: caregiverEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink,
  });
}

/**
 * 2. Envía correo de invitación a la Paciente (cuando el Cuidador la registra primero).
 */
export async function sendPatientInvitationEmail(params: {
  caregiverName: string;
  patientEmail: string;
  patientName: string;
  inviteLink: string;
}): Promise<SendMailResult> {
  const { caregiverName, patientEmail, patientName, inviteLink } = params;

  const subject = `${caregiverName} ha preparado tu espacio de sanación en Love Heals Effect`;
  const nameToGreet = patientName.split(" ")[0];

  const contentHtml = `
    <h2 style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">Querida ${nameToGreet},</h2>
    <p style="margin: 0 0 14px 0;">
      <strong style="color: #1E192B;">${caregiverName}</strong> ha dado el primer paso por ti y ha creado tu ficha en <strong>Love Heals Effect</strong> para quitarte el peso de llevar citas y dosis en solitario.
    </p>
    <p style="margin: 0 0 18px 0; color: #6E6865;">
      Cuando tengas energía y desees ingresar, solo haz clic en el botón de abajo para activar tu usuario y definir tu contraseña. Tu espacio está listo con meditaciones guiadas, prácticas suaves y la contención de nuestra comunidad en Hawái.
    </p>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${inviteLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Activar mi Espacio de Bienestar →
      </a>
    </div>

    <p style="margin: 20px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Tómate tu tiempo. Este enlace estará disponible cuando lo necesites:<br>
      <a href="${inviteLink}" style="color: #ec3657; word-break: break-all;">${inviteLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: patientEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink,
  });
}

/**
 * 2a. Envía invitación desde Admin para que Paciente o Cuidador complete su registro completo en /auth/registro.
 */
export async function sendPlatformRegisterInvitationEmail(params: {
  name?: string;
  email: string;
  role: "paciente" | "cuidador";
  registerLink: string;
}): Promise<SendMailResult> {
  const { name = "", email, role, registerLink } = params;
  const firstName = name.trim().split(" ")[0] || "";
  const greeting = firstName ? `Hola ${firstName},` : "Hola,";
  const isPaciente = role === "paciente";

  const subject = isPaciente
    ? "Te invitamos a crear tu espacio en Love Heals Effect"
    : "Te invitamos a unirte como Cuidador en Love Heals Effect";

  const contentHtml = `
    <h2 style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">${greeting}</h2>
    <p style="margin: 0 0 14px 0;">
      El equipo de <strong>Love Heals Effect</strong> te invita a completar tu registro como <strong style="color: #1E192B;">${isPaciente ? "Paciente" : "Cuidador"}</strong>.
    </p>
    <p style="margin: 0 0 18px 0; color: #6E6865;">
      ${
        isPaciente
          ? "Desde el enlace de abajo podrás crear tu contraseña, elegir tu etapa actual y vincular si deseas a tu cuidador o familiar acompañante."
          : "Desde el enlace de abajo podrás crear tu contraseña, indicar tu parentesco y vincular la ficha de la paciente que acompañas."
      }
    </p>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${registerLink}" style="display: inline-block; background-color: ${isPaciente ? "#ec3657" : "#0e32f0"}; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px;">
        Completar mi registro →
      </a>
    </div>

    <p style="margin: 20px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Si el botón no abre automáticamente, copia este enlace en tu navegador:<br>
      <a href="${registerLink}" style="color: #0e32f0; word-break: break-all;">${registerLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: email,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: registerLink,
  });
}

/**
 * 2b. Envía correo de invitación al Sanador creado desde el panel Admin.
 */
export async function sendHealerInvitationEmail(params: {
  healerName: string;
  healerEmail: string;
  tempPassword: string;
  loginLink: string;
  specialty?: string;
}): Promise<SendMailResult> {
  const { healerName, healerEmail, tempPassword, loginLink, specialty } = params;
  const firstName = healerName ? healerName.split(" ")[0] : "Hola";
  const subject = `Invitación como Sanador/a en Love Heals Effect`;

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${firstName}!</h2>
    <p style="margin: 0 0 14px 0;">
      Has sido registrado/a como <strong>Sanador/a especialista</strong>${specialty ? ` (${specialty})` : ""} en <strong>Love Heals Effect</strong>, para acompañar a pacientes con cáncer y sus cuidadores con tus recursos, meditaciones y sesiones.
    </p>

    <div style="background-color: #FAF8F5; border-left: 4px solid #0e32f0; padding: 16px 18px; border-radius: 12px; margin: 18px 0;">
      <p style="margin: 0 0 10px 0; font-size: 13px; font-weight: bold; color: #4c0eb3;">
        Tus credenciales temporales de ingreso:
      </p>
      <p style="margin: 0 0 6px 0; font-size: 13px; color: #1E192B;">
        <strong>Correo:</strong> ${healerEmail}
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #1E192B;">
        <strong>Contraseña temporal:</strong> <code style="background: #FFFFFF; padding: 2px 8px; border-radius: 6px; border: 1px solid #E5DFD5; font-weight: bold;">${tempPassword}</code>
      </p>
      <p style="margin: 0; font-size: 12px; color: #6B6663;">
        Por tu seguridad, apenas ingreses con estas credenciales, la plataforma te pedirá crear tu contraseña personal definitiva.
      </p>
    </div>

    <div style="text-align: center; margin: 26px 0;">
      <a href="${loginLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Ingresar y Actualizar Contraseña →
      </a>
    </div>

    <p style="margin: 18px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
      <a href="${loginLink}" style="color: #ec3657; word-break: break-all;">${loginLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: healerEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: loginLink,
  });
}

/**
 * 2c. Envía correo de invitación al Administrador creado desde el panel Admin.
 */
export async function sendAdminInvitationEmail(params: {
  adminName: string;
  adminEmail: string;
  tempPassword: string;
  loginLink: string;
}): Promise<SendMailResult> {
  const { adminName, adminEmail, tempPassword, loginLink } = params;
  const firstName = adminName ? adminName.split(" ")[0] : "Hola";
  const subject = `Acceso como Administrador/a en Love Heals Effect`;

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${firstName}!</h2>
    <p style="margin: 0 0 14px 0;">
      Has sido agregado/a como <strong>Administrador/a</strong> en la plataforma <strong>Love Heals Effect</strong> para gestionar usuarios, sanadores, eventos y recursos.
    </p>

    <div style="background-color: #FAF8F5; border-left: 4px solid #0e32f0; padding: 16px 18px; border-radius: 12px; margin: 18px 0;">
      <p style="margin: 0 0 10px 0; font-size: 13px; font-weight: bold; color: #4c0eb3;">
        Tus credenciales temporales de ingreso:
      </p>
      <p style="margin: 0 0 6px 0; font-size: 13px; color: #1E192B;">
        <strong>Correo:</strong> ${adminEmail}
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #1E192B;">
        <strong>Contraseña temporal:</strong> <code style="background: #FFFFFF; padding: 2px 8px; border-radius: 6px; border: 1px solid #E5DFD5; font-weight: bold;">${tempPassword}</code>
      </p>
      <p style="margin: 0; font-size: 12px; color: #6B6663;">
        Por tu seguridad, apenas ingreses con estas credenciales, la plataforma te pedirá crear tu contraseña personal definitiva.
      </p>
    </div>

    <div style="text-align: center; margin: 26px 0;">
      <a href="${loginLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Ingresar al Panel Admin →
      </a>
    </div>

    <p style="margin: 18px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
      <a href="${loginLink}" style="color: #ec3657; word-break: break-all;">${loginLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: adminEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: loginLink,
  });
}

/**
 * 3. Envía correo de recuperación de contraseña.
 */
export async function sendPasswordResetEmail(params: {
  userName: string;
  userEmail: string;
  resetLink: string;
}): Promise<SendMailResult> {
  const { userName, userEmail, resetLink } = params;
  const subject = `Recuperación de contraseña · Love Heals Effect`;
  const firstName = userName ? userName.split(" ")[0] : "Hola";

  const contentHtml = `
    <h2 style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">Hola ${firstName},</h2>
    <p style="margin: 0 0 14px 0;">
      Recibimos una solicitud para restablecer la contraseña de tu cuenta en <strong>Love Heals Effect</strong> asociada a <strong style="color: #1E192B;">${userEmail}</strong>.
    </p>
    <p style="margin: 0 0 20px 0; color: #6E6865;">
      Este enlace es válido por <strong>1 hora</strong> por motivos de seguridad:
    </p>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${resetLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Restablecer mi Contraseña →
      </a>
    </div>

    <p style="margin: 20px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Si no solicitaste este cambio, puedes ignorar este mensaje; tu contraseña actual continuará siendo la misma.<br>
      <a href="${resetLink}" style="color: #ec3657; word-break: break-all;">${resetLink}</a>
    </p>
  `;

  return sendDirectEmail({
    to: userEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: resetLink,
  });
}

/**
 * 4. Notifica cuando se produce una vinculación automática directa (ambos usuarios ya tienen cuenta).
 */
export async function sendAutoLinkedNotificationEmail(params: {
  to: string;
  recipientName: string;
  partnerName: string;
  partnerRole: "paciente" | "cuidador";
  dashboardLink: string;
}): Promise<SendMailResult> {
  const { to, recipientName, partnerName, partnerRole, dashboardLink } = params;
  const subject = `¡Tus cuentas se han vinculado con éxito! · Love Heals Effect`;
  const nameToGreet = recipientName ? recipientName.split(" ")[0] : "Hola";
  const partnerRoleLabel = partnerRole === "cuidador" ? "cuidador/a" : "paciente";

  const contentHtml = `
    <h2 style="margin: 0 0 16px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${nameToGreet}!</h2>
    <p style="margin: 0 0 14px 0;">
      Te confirmamos que <strong style="color: #1E192B;">${partnerName}</strong> se ha registrado en <strong>Love Heals Effect</strong> como tu <strong>${partnerRoleLabel}</strong>.
    </p>
    <p style="margin: 0 0 18px 0; color: #6E6865;">
      El sistema detectó automáticamente sus cuentas y las ha <strong>vinculado y sincronizado de inmediato</strong>. Ya pueden compartir la bitácora médica, el control de medicamentos, fechas de quimios y notas clínicas.
    </p>

    <div style="text-align: center; margin: 28px 0;">
      <a href="${dashboardLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Entrar a mi Panel Sincronizado →
      </a>
    </div>

    <p style="margin: 20px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Tu equipo de Love Heals Effect · Cuidado que sana
    </p>
  `;

  return sendDirectEmail({
    to,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: dashboardLink,
  });
}

/**
 * Función interna que despacha el correo vía SMTP directo.
 * Si las credenciales SMTP no están en .env, loguea el mensaje en consola
 * y devuelve el enlace directamente para que el flujo nunca falle en desarrollo.
 */
async function sendDirectEmail(options: {
  to: string;
  subject: string;
  html: string;
  inviteLink?: string;
}): Promise<SendMailResult> {
  const from =
    process.env.SMTP_FROM || '"Love Heals Effect" <contacto@lovehealseffect.com>';
  const transporter = createTransporter();

  if (!transporter) {
    console.log("------------------------------------------------------------");
    console.log("✉️ [CORREO DIRECTO (Modo Simulado / SMTP sin credenciales)]");
    console.log(`Para: ${options.to}`);
    console.log(`Asunto: ${options.subject}`);
    if (options.inviteLink) {
      console.log(`Enlace de acción: ${options.inviteLink}`);
    }
    console.log("------------------------------------------------------------");

    return {
      ok: true,
      previewUrl: options.inviteLink,
      messageId: `simulated-${Date.now()}`,
    };
  }

  try {
    const info = await transporter.sendMail({
      from,
      to: options.to,
      subject: options.subject,
      html: options.html,
    });

    console.log(`✅ Correo enviado exitosamente a ${options.to} (ID: ${info.messageId})`);
    return {
      ok: true,
      messageId: info.messageId,
      previewUrl: options.inviteLink,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Error al enviar correo";
    console.error(`❌ Error enviando correo directo a ${options.to}:`, errorMsg);
    // Devolvemos ok: false pero con mensaje descriptivo
    return {
      ok: false,
      error: errorMsg,
      previewUrl: options.inviteLink,
    };
  }
}

/**
 * 5. Envía correo de confirmación de inscripción a un Healing Circle con enlace Meet/Zoom.
 */
export async function sendHealingCircleConfirmationEmail(params: {
  userName: string;
  userEmail: string;
  circleTitle: string;
  circleDescription?: string;
  eventDateFormatted: string;
  meetingLink: string;
  hostName?: string;
  attendingTogether?: boolean;
  companionName?: string;
}): Promise<SendMailResult> {
  const {
    userName,
    userEmail,
    circleTitle,
    circleDescription,
    eventDateFormatted,
    meetingLink,
    hostName,
    attendingTogether,
    companionName,
  } = params;
  const firstName = userName ? userName.split(" ")[0] : "Aloha";
  const subject = `Inscripción confirmada · ${circleTitle} (Love Heals Effect)`;

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Te esperamos con el corazón abierto, ${firstName}! 🌺</h2>
    <p style="margin: 0 0 14px 0;">
      Tu lugar quedó confirmado para nuestro próximo encuentro gratuito de <strong>Love Heals Effect</strong>${hostName ? ` junto a <strong>${hostName}</strong>` : ""}.
    </p>

    ${
      attendingTogether
        ? `
    <div style="background-color: #FFF4F7; border-left: 4px solid #ec3657; padding: 13px 16px; border-radius: 12px; margin: 14px 0; font-size: 13px; color: #4A383B;">
      <strong>💞 Participación en familia:</strong> Reservaste este espacio para compartirlo junto a ${companionName ? `<strong>${companionName}</strong>` : "tu acompañante"}. ${companionName ? `También le enviamos a su correo una invitación con la fecha y el enlace directo para que puedan reunirse o conectarse juntos.` : ""}
    </div>`
        : ""
    }

    <div style="background-color: #FAF8F5; border-left: 4px solid #0e32f0; padding: 16px 18px; border-radius: 12px; margin: 18px 0;">
      <p style="margin: 0 0 6px 0; font-size: 15px; font-weight: bold; color: #4c0eb3;">
        ${circleTitle}
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #1E192B;">
        <strong>📅 Fecha y hora:</strong> ${eventDateFormatted}
      </p>
      ${circleDescription ? `<p style="margin: 0; font-size: 13px; color: #5C5754; line-height: 1.55;">${circleDescription}</p>` : ""}
    </div>

    ${
      meetingLink && meetingLink.startsWith("http")
        ? `
    <div style="text-align: center; margin: 26px 0;">
      <a href="${meetingLink}" style="display: inline-block; background-color: #0e32f0; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(14, 50, 240, 0.3);">
        Entrar a la Sala en Vivo (Meet / Zoom) →
      </a>
    </div>
    <p style="margin: 14px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Enlace directo a la reunión:<br>
      <a href="${meetingLink}" style="color: #0e32f0; word-break: break-all;">${meetingLink}</a>
    </p>`
        : ""
    }

    <p style="margin: 18px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      También quedó guardado automáticamente en la sección de <strong>Recordatorios</strong> de tu cuenta.
    </p>
  `;

  return sendDirectEmail({
    to: userEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: meetingLink,
  });
}

/**
 * 6. Envía correo al acompañante (Cuidador o Paciente) cuando el otro miembro de la familia
 *    confirma asistencia conjunta ("ambos") a un Healing Circle.
 */
export async function sendHealingCircleCompanionEmail(params: {
  companionName: string;
  companionEmail: string;
  inviterName: string;
  inviterRoleLabel: "paciente" | "cuidador";
  circleTitle: string;
  circleDescription?: string;
  eventDateFormatted: string;
  meetingLink: string;
  hostName?: string;
}): Promise<SendMailResult> {
  const {
    companionName,
    companionEmail,
    inviterName,
    circleTitle,
    circleDescription,
    eventDateFormatted,
    meetingLink,
    hostName,
  } = params;
  const companionFirst = companionName ? companionName.split(" ")[0] : "Aloha";
  const inviterFirst = inviterName ? inviterName.split(" ")[0] : inviterName;
  const subject = `${inviterFirst} quiere compartir este encuentro contigo · ${circleTitle}`;

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${companionFirst}! ${inviterFirst} te invitó a acompañarle 🌺</h2>
    <p style="margin: 0 0 14px 0;">
      <strong style="color: #1E192B;">${inviterName}</strong> acaba de confirmar su inscripción en nuestro próximo encuentro gratuito de <strong>Love Heals Effect</strong>${hostName ? ` junto a <strong>${hostName}</strong>` : ""} y eligió participar <strong>juntos en familia</strong> contigo.
    </p>

    <div style="background-color: #FAF8F5; border-left: 4px solid #0e32f0; padding: 16px 18px; border-radius: 12px; margin: 18px 0;">
      <p style="margin: 0 0 6px 0; font-size: 15px; font-weight: bold; color: #4c0eb3;">
        ${circleTitle}
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color: #1E192B;">
        <strong>📅 Fecha y hora:</strong> ${eventDateFormatted}
      </p>
      ${circleDescription ? `<p style="margin: 0; font-size: 13px; color: #5C5754; line-height: 1.55;">${circleDescription}</p>` : ""}
    </div>

    <div style="background-color: #EEF2FF; padding: 14px 16px; border-radius: 12px; margin: 16px 0; font-size: 13px; color: #4c0eb3; line-height: 1.55;">
      <strong>🤍 ¿Cómo pueden compartir el encuentro?</strong><br>
      Pueden reunirse ese día para conectarse juntos desde un mismo dispositivo y vivir la experiencia en compañía, o si están en lugares distintos, entrar cada uno desde este mismo enlace directo.
    </div>

    ${
      meetingLink && meetingLink.startsWith("http")
        ? `
    <div style="text-align: center; margin: 26px 0;">
      <a href="${meetingLink}" style="display: inline-block; background-color: #0e32f0; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(14, 50, 240, 0.3);">
        Entrar a la Sala en Vivo (Meet / Zoom) →
      </a>
    </div>
    <p style="margin: 14px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Enlace directo a la reunión:<br>
      <a href="${meetingLink}" style="color: #0e32f0; word-break: break-all;">${meetingLink}</a>
    </p>`
        : ""
    }

    <p style="margin: 18px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      La fecha también quedó guardada automáticamente en el calendario compartido de <strong>Recordatorios</strong> en Love Heals Effect.
    </p>
  `;

  return sendDirectEmail({
    to: companionEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: meetingLink,
  });
}

/**
 * 7. Envía recordatorio 10 minutos antes de iniciar un Healing Circle a las personas inscritas.
 */
export async function sendHealingCircleStartingSoonEmail(params: {
  userName: string;
  userEmail: string;
  circleTitle: string;
  meetingLink: string;
  hostName?: string;
  minutesRemaining?: number;
}): Promise<SendMailResult> {
  const {
    userName,
    userEmail,
    circleTitle,
    meetingLink,
    hostName,
    minutesRemaining = 10,
  } = params;
  const firstName = userName ? userName.split(" ")[0] : "Aloha";
  const timeLabel =
    minutesRemaining <= 1
      ? "¡Está comenzando ahora!"
      : `¡Empieza en ${minutesRemaining} minutos!`;
  const subject = `⏰ ${timeLabel} · ${circleTitle}`;

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Ya casi nos vemos, ${firstName}! 🌺</h2>
    <p style="margin: 0 0 14px 0;">
      Te recordamos con mucho cariño que tu encuentro gratuito <strong style="color: #4c0eb3;">${circleTitle}</strong>${hostName ? ` junto a <strong>${hostName}</strong>` : ""} está a punto de iniciar (${minutesRemaining <= 1 ? "comienza ahora mismo" : `en unos ${minutesRemaining} minutos`}).
    </p>

    <div style="background-color: #EEF2FF; border-left: 4px solid #0e32f0; padding: 14px 18px; border-radius: 12px; margin: 16px 0; font-size: 13px; color: #4c0eb3; line-height: 1.55;">
      Prepara una taza de té o agua, busca un lugar cómodo y entra cuando estés lista/o. ¡Te esperamos!
    </div>

    ${
      meetingLink && meetingLink.startsWith("http")
        ? `
    <div style="text-align: center; margin: 26px 0;">
      <a href="${meetingLink}" style="display: inline-block; background-color: #ec3657; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 32px; border-radius: 50px; box-shadow: 0 8px 20px rgba(236, 54, 87, 0.35);">
        Entrar ahora a la Sala en Vivo →
      </a>
    </div>
    <p style="margin: 14px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      Enlace directo:<br>
      <a href="${meetingLink}" style="color: #0e32f0; word-break: break-all;">${meetingLink}</a>
    </p>`
        : ""
    }
  `;

  return sendDirectEmail({
    to: userEmail,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: meetingLink,
  });
}

/**
 * 7. Confirmación y mensaje personalizado del sanador sobre una sesión reservada.
 */
export async function sendHealerSessionMessageEmail(params: {
  to: string;
  patientName: string;
  healerName: string;
  dateLabel: string;
  modality: string;
  meetingLinkOrPlace?: string;
  message: string;
}): Promise<SendMailResult> {
  const {
    to,
    patientName,
    healerName,
    dateLabel,
    modality,
    meetingLinkOrPlace,
    message,
  } = params;
  const firstName = patientName ? patientName.split(" ")[0] : "Hola";
  const subject = `Sesión confirmada con ${healerName} · Love Heals Effect`;
  const isUrl = Boolean(meetingLinkOrPlace && /^https?:\/\//i.test(meetingLinkOrPlace));

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">Hola ${firstName}, tu sesión está confirmada</h2>
    <p style="margin: 0 0 14px 0;">
      <strong style="color: #4c0eb3;">${healerName}</strong> confirmó tu reserva y te dejó un mensaje para coordinar el encuentro:
    </p>

    <div style="background-color: #FAF8F5; border-radius: 16px; padding: 16px 20px; margin: 16px 0;">
      <p style="margin: 0 0 6px 0; font-size: 13px;"><strong>Fecha y hora:</strong> ${dateLabel}</p>
      <p style="margin: 0 0 6px 0; font-size: 13px;"><strong>Modalidad:</strong> ${modality === "presencial" ? "Presencial" : "Online"}</p>
      ${
        meetingLinkOrPlace && !isUrl
          ? `<p style="margin: 0; font-size: 13px;"><strong>Lugar / indicación:</strong> ${meetingLinkOrPlace}</p>`
          : ""
      }
    </div>

    ${
      message
        ? `<div style="background-color: #FFF6F7; border-left: 4px solid #ec3657; padding: 14px 18px; border-radius: 12px; margin: 16px 0; font-size: 13.5px; color: #1E192B; line-height: 1.6;">
             <strong style="display: block; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #c42342; margin-bottom: 4px;">Mensaje de ${healerName}</strong>
             ${message.replace(/\n/g, "<br/>")}
           </div>`
        : ""
    }

    ${
      isUrl
        ? `<div style="text-align: center; margin: 24px 0;">
             <a href="${meetingLinkOrPlace}" style="display: inline-block; background-color: #0e32f0; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 30px; border-radius: 50px;">
               Entrar a la sesión en vivo →
             </a>
           </div>`
        : ""
    }

    <p style="margin: 16px 0 0 0; font-size: 12px; color: #8C8885; text-align: center;">
      También puedes ver esta confirmación y el enlace directamente en tu calendario de Love Heals Effect.
    </p>
  `;

  return sendDirectEmail({
    to,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: isUrl ? meetingLinkOrPlace : undefined,
  });
}

/**
 * Notifica al usuario cuando el Admin ya agregó su correo en Google Cloud Test Users
 * para que finalice la conexión de Google Calendar en 1 clic.
 */
export async function sendGoogleCalendarApprovedEmail(params: {
  to: string;
  userName?: string;
  googleEmail: string;
  panelUrl: string;
}): Promise<SendMailResult> {
  const { to, userName, googleEmail, panelUrl } = params;
  const firstName = userName ? userName.split(" ")[0] : "Hola";
  const subject = "Tu sincronización con Google Calendar ya está habilitada · Love Heals Effect";

  const contentHtml = `
    <h2 style="margin: 0 0 14px 0; font-family: Georgia, serif; font-size: 20px; color: #1E192B;">¡Hola ${firstName}!</h2>
    <p style="margin: 0 0 14px 0;">
      Nuestro equipo ya habilitó tu correo <strong style="color: #4c0eb3;">${googleEmail}</strong> para sincronizar tu calendario con <strong>Love Heals Effect</strong>.
    </p>
    <div style="background-color: #EEF2FF; border-left: 4px solid #0e32f0; padding: 14px 18px; border-radius: 12px; margin: 18px 0; font-size: 13px; color: #1E192B;">
      Entra a tu panel (sección <strong>Calendario</strong> o <strong>Perfil</strong>) y pulsa <strong>"Finalizar conexión con Google Calendar"</strong> para autorizar la sincronización automática en un solo clic.
    </div>
    <div style="text-align: center; margin: 24px 0;">
      <a href="${panelUrl}" style="display: inline-block; background-color: #0e32f0; color: #FFFFFF; font-size: 14px; font-weight: bold; text-decoration: none; padding: 14px 30px; border-radius: 50px;">
        Abrir mi panel y conectar Google Calendar →
      </a>
    </div>
  `;

  return sendDirectEmail({
    to,
    subject,
    html: wrapEmailTemplate(subject, contentHtml),
    inviteLink: panelUrl,
  });
}
