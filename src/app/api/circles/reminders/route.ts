import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { sendHealingCircleStartingSoonEmail } from "@/lib/email";

/**
 * Revisa si algún Healing Circle inicia en los próximos ~10 minutos (ventana: -5 min a +12 min)
 * y envía un único recordatorio por correo a todas las personas inscritas.
 */
async function processCircleReminders() {
  const nowMs = Date.now();
  const minWindow = nowMs - 5 * 60 * 1000;
  const maxWindow = nowMs + 12 * 60 * 1000;

  const { data: circles, error } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("*")
    .in("tipo_contenido", ["love_circle", "workshop"])
    .not("fecha_evento", "is", null);

  if (error || !circles?.length) {
    return { checked: 0, sent: 0 };
  }

  let totalSent = 0;

  for (const circle of circles) {
    const meta =
      circle.disponibilidad_horaria && typeof circle.disponibilidad_horaria === "object"
        ? circle.disponibilidad_horaria
        : {};
    if (meta.recordatorio_10m_enviado) continue;

    const eventMs = new Date(circle.fecha_evento).getTime();
    if (Number.isNaN(eventMs)) continue;
    if (eventMs < minWindow || eventMs > maxWindow) continue;

    // Marcar primero como enviado para evitar duplicados concurrentes
    await supabaseAdmin
      .from("sanadores_y_contenidos")
      .update({
        disponibilidad_horaria: {
          ...meta,
          recordatorio_10m_enviado: true,
          recordatorio_10m_enviado_en: new Date().toISOString(),
        },
      })
      .eq("id", circle.id);

    const tag = `[CIRCLE:${circle.id}]`;
    const { data: bookings } = await supabaseAdmin
      .from("citas_y_bitacora_sanador")
      .select("id, ficha_paciente_id, reservado_por_usuario_id, asistente_rol, enlace_o_lugar, estado_cita")
      .neq("estado_cita", "cancelada")
      .ilike("enlace_o_lugar", `%${tag}%`);

    if (!bookings?.length) continue;

    const recipients = new Map<string, string>();

    const userIds = new Set<number>();
    const fichaIds = new Set<number>();
    for (const b of bookings) {
      if (b.reservado_por_usuario_id) userIds.add(Number(b.reservado_por_usuario_id));
      if (b.ficha_paciente_id) fichaIds.add(Number(b.ficha_paciente_id));
    }

    const [{ data: fichas }, { data: directUsers }] = await Promise.all([
      fichaIds.size > 0
        ? supabaseAdmin
            .from("ficha_paciente")
            .select("id, paciente_usuario_id, cuidador_usuario_id, nombre_paciente, correo_invitacion_paciente, correo_invitacion_cuidador")
            .in("id", Array.from(fichaIds))
        : Promise.resolve({ data: [] as any[] }),
      userIds.size > 0
        ? supabaseAdmin
            .from("usuarios")
            .select("id, nombre, correo")
            .in("id", Array.from(userIds))
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const extraUserIds = new Set<number>();
    for (const f of fichas || []) {
      if (f.paciente_usuario_id) extraUserIds.add(Number(f.paciente_usuario_id));
      if (f.cuidador_usuario_id) extraUserIds.add(Number(f.cuidador_usuario_id));
    }

    const { data: familyUsers } =
      extraUserIds.size > 0
        ? await supabaseAdmin
            .from("usuarios")
            .select("id, nombre, correo")
            .in("id", Array.from(extraUserIds))
        : { data: [] as any[] };

    const usersById = new Map<number, any>();
    for (const u of [...(directUsers || []), ...(familyUsers || [])]) {
      usersById.set(Number(u.id), u);
    }
    const fichasById = new Map<number, any>();
    for (const f of fichas || []) {
      fichasById.set(Number(f.id), f);
    }

    for (const b of bookings) {
      const regUser = b.reservado_por_usuario_id
        ? usersById.get(Number(b.reservado_por_usuario_id))
        : null;
      if (regUser?.correo) {
        recipients.set(regUser.correo.toLowerCase(), regUser.nombre || "Aloha");
      }

      const ficha = b.ficha_paciente_id ? fichasById.get(Number(b.ficha_paciente_id)) : null;
      if (b.asistente_rol === "ambos" && ficha) {
        const ptUser = ficha.paciente_usuario_id ? usersById.get(Number(ficha.paciente_usuario_id)) : null;
        const cgUser = ficha.cuidador_usuario_id ? usersById.get(Number(ficha.cuidador_usuario_id)) : null;
        if (ptUser?.correo) {
          recipients.set(ptUser.correo.toLowerCase(), ptUser.nombre || ficha.nombre_paciente || "Aloha");
        } else if (ficha.correo_invitacion_paciente) {
          recipients.set(
            String(ficha.correo_invitacion_paciente).toLowerCase(),
            ficha.nombre_paciente || "Aloha"
          );
        }
        if (cgUser?.correo) {
          recipients.set(cgUser.correo.toLowerCase(), cgUser.nombre || "Aloha");
        } else if (ficha.correo_invitacion_cuidador) {
          recipients.set(String(ficha.correo_invitacion_cuidador).toLowerCase(), "Aloha");
        }
      }
    }

    const minsLeft = Math.max(0, Math.round((eventMs - nowMs) / 60000));
    const hostName = meta.anfitrion || "Kelsie & Omar";
    const meetLink = circle.media_url || "";

    for (const [email, name] of recipients.entries()) {
      await sendHealingCircleStartingSoonEmail({
        userName: name,
        userEmail: email,
        circleTitle: circle.titulo_es,
        meetingLink: meetLink,
        hostName,
        minutesRemaining: minsLeft,
      });
      totalSent++;
    }
  }

  return { checked: circles.length, sent: totalSent };
}

export async function GET() {
  try {
    const result = await processCircleReminders();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("Error en GET /api/circles/reminders:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function POST() {
  return GET();
}
