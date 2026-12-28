import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import {
  hashPassword,
  verifyRoleSessionFromCookies,
} from "@/lib/auth";
import { generatePonoExecutiveSummary } from "@/lib/gemini";
import {
  sendAdminInvitationEmail,
  sendHealerInvitationEmail,
  sendPlatformRegisterInvitationEmail,
} from "@/lib/email";
import { traducirBilingue } from "@/lib/traductor";
import { validateEmail } from "@/lib/validation";
import {
  buildFichaPacienteTraducciones,
  buildTicketTraducciones,
  resolveHintLocale,
} from "@/lib/registros-bilingues";

async function resolveAdminUser(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "admin");

  let user: any = null;
  if (session?.userId) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, nombre, correo, telefono, rol, nivel_suscripcion, idioma_preferido, estado"
      )
      .eq("id", session.userId)
      .maybeSingle();
    if (data && data.rol === "admin") user = data;
  }

  return user;
}

export async function GET(req: NextRequest) {
  try {
    const adminUser = await resolveAdminUser(req);
    if (!adminUser) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como administrador" },
        { status: 401 }
      );
    }

    const [
      usersRes,
      fichasRes,
      cuidadoresRes,
      contentsRes,
      sessionsRes,
      paymentsRes,
      ticketsRes,
    ] = await Promise.all([
      supabaseAdmin
        .from("usuarios")
        .select(
          "id, nombre, correo, telefono, rol, nivel_suscripcion, idioma_preferido, estado, creado_en"
        ),
      supabaseAdmin.from("ficha_paciente").select("*"),
      supabaseAdmin.from("ficha_cuidador").select("*"),
      supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      supabaseAdmin.from("citas_y_bitacora_sanador").select("*"),
      supabaseAdmin.from("pagos_y_suscripciones").select("*"),
      supabaseAdmin.from("tickets_feedback").select("*"),
    ]);

    const users = Array.isArray(usersRes.data) ? usersRes.data : [];
    const fichasRaw = Array.isArray(fichasRes.data) ? fichasRes.data : [];
    const fichasCuidador = Array.isArray(cuidadoresRes.data)
      ? cuidadoresRes.data
      : [];
    const allContentsRaw = Array.isArray(contentsRes.data) ? contentsRes.data : [];
    const contents = allContentsRaw.filter(
      (c: any) =>
        !String(c?.nivel || "").startsWith("__GOOGLE_CALENDAR") &&
        c?.nivel !== "__MESSENGER_THREAD__"
    );
    const gcalPendingUsers = allContentsRaw
      .filter((c: any) => {
        if (c?.nivel !== "__GOOGLE_CALENDAR__") return false;
        const dh = c?.disponibilidad_horaria || {};
        return !dh.connected && dh.pilotStatus === "requested";
      })
      .map((c: any) => {
        const dh = c?.disponibilidad_horaria || {};
        const u = users.find(
          (usr: any) => Number(usr.id) === Number(dh.userId || c.sanador_usuario_id)
        );
        return {
          userId: Number(dh.userId || c.sanador_usuario_id || 0),
          nombre: u?.nombre || "Usuario",
          email: dh.requestedEmail || u?.correo || "",
        };
      });
    const sessions = Array.isArray(sessionsRes.data) ? sessionsRes.data : [];
    const payments = Array.isArray(paymentsRes.data) ? paymentsRes.data : [];
    const tickets = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];

    const familyCells = fichasRaw.map((f) => {
      const patientUser = f.paciente_usuario_id
        ? users.find((u) => u.id === f.paciente_usuario_id)
        : null;
      const caregiverUser = f.cuidador_usuario_id
        ? users.find((u) => u.id === f.cuidador_usuario_id)
        : null;
      const fc = fichasCuidador.find((c) => c.ficha_paciente_id === f.id);
      const patientSessions = sessions.filter(
        (s) => s.ficha_paciente_id === f.id
      );

      return {
        ...f,
        patientUser,
        caregiverUser,
        relacion_familiar: fc?.relacion_familiar || "Pendiente",
        cuidador_traducciones: fc?.traducciones || null,
        fichaCuidador: fc || null,
        estado_vinculo:
          f.paciente_usuario_id && f.cuidador_usuario_id
            ? "vinculado"
            : "pendiente",
        sessionsCount: patientSessions.length,
      };
    });

    const metrics = {
      totalUsers: users.length,
      totalPatients: users.filter((u) => u.rol === "paciente").length,
      totalCaregivers: users.filter((u) => u.rol === "cuidador").length,
      totalHealers: users.filter((u) => u.rol === "sanador").length,
      totalFamilies: familyCells.length,
      linkedFamilies: familyCells.filter((f) => f.estado_vinculo === "vinculado")
        .length,
      paidUsers: users.filter((u) => u.nivel_suscripcion === "pagada").length,
      totalSessions: sessions.length,
      openTickets: tickets.filter((t) => t.estado !== "resuelto").length,
    };

    const circleRegistrations = sessions
      .filter(
        (s) =>
          s.estado_cita !== "cancelada" &&
          typeof s.enlace_o_lugar === "string" &&
          s.enlace_o_lugar.includes("[CIRCLE:")
      )
      .map((s) => {
        const m = String(s.enlace_o_lugar).match(/\[CIRCLE:(\d+)\]/);
        const circleId = m ? Number(m[1]) : 0;
        const cell = familyCells.find((fc) => Number(fc.id) === Number(s.ficha_paciente_id)) || null;
        const regUser = s.reservado_por_usuario_id
          ? users.find((u) => Number(u.id) === Number(s.reservado_por_usuario_id)) || null
          : null;
        return {
          sessionId: s.id,
          circleId,
          asistenteRol: s.asistente_rol || "paciente",
          creadoEn: s.creado_en,
          registeredByUser: regUser,
          familyCell: cell,
        };
      });

    const adminProfileRow = contents.find(
      (c: any) =>
        c.tipo_registro === "perfil_sanador" &&
        Number(c.sanador_usuario_id) === Number(adminUser.id)
    );
    const adminAvatar = adminProfileRow?.imagen_url || "";

    return NextResponse.json({
      ok: true,
      adminUser,
      adminAvatar,
      metrics,
      users,
      familyCells,
      fichasCuidador,
      contents,
      sessions,
      circleRegistrations,
      payments,
      tickets,
      gcalPendingUsers,
    });
  } catch (error) {
    console.error("Error en GET /api/admin/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error cargando el panel de administración" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body;
    const adminUser = await resolveAdminUser(req);
    if (!adminUser) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como administrador" },
        { status: 401 }
      );
    }

    const hintLang = resolveHintLocale(
      payload?.locale || payload?.lang || req.cookies.get("lhe_lang")?.value || adminUser.idioma_preferido
    );

    // 1. Actualizar datos, rol, suscripción o estado (habilitado/deshabilitado) de un usuario
    if (action === "update_user_access") {
      const updates: Record<string, any> = {};
      if (payload.nivel_suscripcion)
        updates.nivel_suscripcion = payload.nivel_suscripcion;
      if (payload.rol) updates.rol = payload.rol;
      if (payload.estado) updates.estado = payload.estado;
      if (typeof payload.nombre === "string" && payload.nombre.trim()) {
        updates.nombre = payload.nombre.trim();
      }
      if (typeof payload.correo === "string" && payload.correo.trim()) {
        updates.correo = payload.correo.toLowerCase().trim();
      }
      if (typeof payload.telefono === "string") {
        updates.telefono = payload.telefono.trim();
      }

      const { error: updErr } = await supabaseAdmin
        .from("usuarios")
        .update(updates)
        .eq("id", Number(payload.userId));

      if (updErr) {
        return NextResponse.json(
          { ok: false, error: updErr.message || "No se pudo actualizar el usuario" },
          { status: 400 }
        );
      }

      // Si se activa suscripción pagada ($10 USD/mes), registrar en pagos_y_suscripciones
      if (payload.nivel_suscripcion === "pagada") {
        await supabaseAdmin.from("pagos_y_suscripciones").insert({
          usuario_id: Number(payload.userId),
          tipo_pago: "suscripcion_familiar",
          monto_usd: 10.0,
          fee_plataforma_usd: 0.0,
          referencia_pasarela: `ADMIN-ACT-${Date.now()}`,
          estado_pago: "completado",
          periodo_fin: new Date(Date.now() + 30 * 86400000).toISOString(),
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "delete_user") {
      const targetId = Number(payload.userId);
      if (!targetId || targetId === Number(adminUser.id)) {
        return NextResponse.json(
          { ok: false, error: "No puedes eliminar tu propia cuenta de administrador." },
          { status: 400 }
        );
      }
      await supabaseAdmin.from("sanadores_y_contenidos").delete().eq("sanador_usuario_id", targetId);
      const { error: delErr } = await supabaseAdmin.from("usuarios").delete().eq("id", targetId);
      if (delErr) {
        return NextResponse.json(
          { ok: false, error: delErr.message || "No se pudo eliminar el usuario" },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    // 2. Crear nuevo usuario (sanador/admin con clave temporal) o invitar a registro (paciente/cuidador)
    if (action === "create_pilot_user") {
      const cleanEmail = (payload.correo || "").toLowerCase().trim();
      const targetRol = payload.rol || "paciente";
      const cleanName = String(payload.nombre || "").trim();

      const emailCheck = validateEmail(cleanEmail);
      if (!emailCheck.valid) {
        return NextResponse.json(
          { ok: false, error: emailCheck.error || "Ingresa un correo electrónico válido" },
          { status: 400 }
        );
      }

      const { data: existing } = await supabaseAdmin
        .from("usuarios")
        .select("id")
        .eq("correo", cleanEmail)
        .maybeSingle();
      if (existing) {
        return NextResponse.json(
          { ok: false, error: "Este correo ya está registrado en la plataforma." },
          { status: 409 }
        );
      }

      if (targetRol === "paciente" || targetRol === "cuidador") {
        const origin =
          req.headers.get("origin") ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000";
        const nameQuery = cleanName ? `&nombre=${encodeURIComponent(cleanName)}` : "";
        const registerLink = `${origin}/auth/registro?rol=${targetRol}&correo=${encodeURIComponent(cleanEmail)}${nameQuery}`;

        const mailRes = await sendPlatformRegisterInvitationEmail({
          name: cleanName,
          email: cleanEmail,
          role: targetRol,
          registerLink,
        });

        return NextResponse.json({
          ok: true,
          invitationOnly: true,
          inviteLink: registerLink,
          emailSent: mailRes.ok,
        });
      }

      if (!cleanName) {
        return NextResponse.json(
          { ok: false, error: "El nombre completo es obligatorio" },
          { status: 400 }
        );
      }

      const defaultPass =
        targetRol === "sanador"
          ? "Sanador123"
          : targetRol === "admin"
            ? "admin321"
            : "Love2026";
      const usedPass = payload.password || defaultPass;
      const passwordHash = await hashPassword(usedPass);
      const initialEstado =
        targetRol === "sanador" || targetRol === "admin"
          ? "pendiente_activacion"
          : "activo";

      const { data: cfgRow } = await supabaseAdmin
        .from("web_cms")
        .select("idioma_defecto")
        .eq("clave", "__config__")
        .maybeSingle();
      const siteDefaultLang =
        cfgRow?.idioma_defecto === "es" || cfgRow?.idioma_defecto === "en"
          ? cfgRow.idioma_defecto
          : "en";

      const { data: newUser, error } = await supabaseAdmin
        .from("usuarios")
        .insert({
          nombre: payload.nombre.trim(),
          correo: cleanEmail,
          password_hash: passwordHash,
          telefono: payload.telefono || "",
          rol: targetRol,
          nivel_suscripcion: payload.nivel_suscripcion || "gratuita",
          idioma_preferido: payload.idioma_preferido || siteDefaultLang,
          estado: initialEstado,
        })
        .select("*")
        .single();

      if (error || !newUser) {
        return NextResponse.json(
          { ok: false, error: error?.message || "No se pudo crear el usuario" },
          { status: 400 }
        );
      }

      if (newUser.rol === "paciente") {
        await supabaseAdmin.from("ficha_paciente").insert({
          nombre_familia:
            payload.nombre_familia || `Familia ${newUser.nombre.split(" ")[0]}`,
          paciente_usuario_id: newUser.id,
          nombre_paciente: newUser.nombre,
          correo_invitacion_paciente: newUser.correo,
          etapa_actual: payload.etapa_actual || "diagnostico",
          registrado_por: "paciente",
          bienestar_diario: { [`_welcome_pending_${newUser.id}`]: true },
        });
      }

      if (newUser.rol === "sanador") {
        await supabaseAdmin.from("sanadores_y_contenidos").insert({
          tipo_registro: "perfil_sanador",
          sanador_usuario_id: newUser.id,
          especialidad: payload.especialidad || `${newUser.nombre} · Sanador holístico`,
          short_bio_es: payload.bio || "Especialista invitado de Love Heals Effect.",
          short_bio_en: payload.bio || "Love Heals Effect specialist healer.",
          publico_objetivo: "ambos",
          es_gratuito: true,
          disponibilidad_horaria: { [`_welcome_pending_${newUser.id}`]: true },
        });

        const origin =
          req.headers.get("origin") ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000";
        const loginLink = `${origin}/auth/login?tipo=sanador&correo=${encodeURIComponent(newUser.correo)}`;

        const mailRes = await sendHealerInvitationEmail({
          healerName: newUser.nombre,
          healerEmail: newUser.correo,
          tempPassword: usedPass,
          loginLink,
          specialty: payload.especialidad || "",
        });

        return NextResponse.json({
          ok: true,
          user: newUser,
          inviteLink: loginLink,
          tempPassword: usedPass,
          emailSent: mailRes.ok,
        });
      }

      if (newUser.rol === "admin") {
        const origin =
          req.headers.get("origin") ||
          process.env.NEXT_PUBLIC_APP_URL ||
          "http://localhost:3000";
        const loginLink = `${origin}/auth/login?tipo=admin&correo=${encodeURIComponent(newUser.correo)}`;

        const mailRes = await sendAdminInvitationEmail({
          adminName: newUser.nombre,
          adminEmail: newUser.correo,
          tempPassword: usedPass,
          loginLink,
        });

        return NextResponse.json({
          ok: true,
          user: newUser,
          inviteLink: loginLink,
          tempPassword: usedPass,
          emailSent: mailRes.ok,
        });
      }

      return NextResponse.json({ ok: true, user: newUser });
    }

    // 3. Entrenamiento y ajuste manual o regeneración del resumen PONO IA
    if (action === "save_pono_summary") {
      const targetFichaId = Number(payload.fichaId);
      const { data: prevFicha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, traducciones")
        .eq("id", targetFichaId)
        .maybeSingle();
      const fichaTrad = await buildFichaPacienteTraducciones(
        { resumen_ia_pono: payload.resumen_ia_pono || "" },
        prevFicha,
        hintLang
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          resumen_ia_pono: payload.resumen_ia_pono,
          resumen_ia_actualizado_en: new Date().toISOString(),
          traducciones: fichaTrad,
        })
        .eq("id", targetFichaId);

      return NextResponse.json({ ok: true });
    }

    if (action === "regenerate_pono_summary") {
      const fichaId = Number(payload.fichaId);
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("*")
        .eq("id", fichaId)
        .maybeSingle();

      const { data: logs } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", fichaId);

      if (ficha) {
        const isEs = payload.lang === "es";
        const generated = await generatePonoExecutiveSummary({
          ficha,
          bitacoras: Array.isArray(logs) ? logs : [],
          isEs,
        });
        const fichaTrad = await buildFichaPacienteTraducciones(
          { resumen_ia_pono: generated.summary },
          ficha,
          isEs ? "es" : "en"
        );

        await supabaseAdmin
          .from("ficha_paciente")
          .update({
            resumen_ia_pono: generated.summary,
            resumen_ia_actualizado_en: new Date().toISOString(),
            traducciones: fichaTrad,
          })
          .eq("id", fichaId);

        return NextResponse.json({ ok: true, summary: generated.summary });
      }
      return NextResponse.json(
        { ok: false, error: "Ficha no encontrada" },
        { status: 404 }
      );
    }

    // 4. Responder y cambiar estado de un Ticket de soporte/feedback
    if (action === "update_ticket") {
      const targetTicketId = Number(payload.ticketId);
      const { data: prevTicket } = await supabaseAdmin
        .from("tickets_feedback")
        .select("*")
        .eq("id", targetTicketId)
        .maybeSingle();
      const tkTrad = await buildTicketTraducciones(
        {
          asunto: prevTicket?.asunto,
          descripcion: prevTicket?.descripcion,
          respuesta_admin: payload.respuesta_admin ?? "",
        },
        prevTicket,
        hintLang
      );
      await supabaseAdmin
        .from("tickets_feedback")
        .update({
          estado: payload.estado,
          respuesta_admin: payload.respuesta_admin ?? "",
          traducciones: tkTrad,
        })
        .eq("id", targetTicketId);

      return NextResponse.json({ ok: true });
    }

    // 5. Publicar o editar contenido / Healing Circle desde Admin (traducción automática EN ↔ ES)
    if (action === "create_cms_content" || action === "update_cms_content") {
      const rawTitle = String(payload.titulo || payload.titulo_es || payload.titulo_en || "").trim();
      const rawDesc = String(payload.descripcion || payload.descripcion_es || payload.descripcion_en || "").trim();
      const hasPreTitle =
        payload.titulo_es &&
        payload.titulo_en &&
        String(payload.titulo_es).trim() !== String(payload.titulo_en).trim();
      const hasPreDesc =
        payload.descripcion_es &&
        payload.descripcion_en &&
        String(payload.descripcion_es).trim() !== String(payload.descripcion_en).trim();
      const [trTitle, trDesc] = await Promise.all([
        hasPreTitle
          ? Promise.resolve({
              es: String(payload.titulo_es).trim(),
              en: String(payload.titulo_en).trim(),
            })
          : traducirBilingue(rawTitle),
        hasPreDesc
          ? Promise.resolve({
              es: String(payload.descripcion_es).trim(),
              en: String(payload.descripcion_en).trim(),
            })
          : traducirBilingue(rawDesc),
      ]);
      const isCircle =
        payload.tipo_contenido === "workshop" ||
        payload.tipo_contenido === "love_circle";
      const esGratuito = isCircle
        ? true
        : payload.es_gratuito !== false && payload.es_gratuito !== "false";
      const costoUsd = esGratuito ? 0 : Math.max(0, Number(payload.costo_usd || 0));
      const moodTags = Array.isArray(payload.mood_tags)
        ? payload.mood_tags.map((x: any) => String(x).trim()).filter(Boolean)
        : [];
      const rowData: Record<string, any> = {
        tipo_registro: isCircle ? "workshop" : "contenido",
        tipo_contenido: payload.tipo_contenido || "love_circle",
        titulo_es: trTitle.es,
        titulo_en: trTitle.en,
        descripcion_es: trDesc.es,
        descripcion_en: trDesc.en,
        media_url: payload.media_url || "",
        imagen_url: payload.imagen_url || "",
        duracion: payload.duracion || "60 min",
        nivel: typeof payload.nivel === "string" ? payload.nivel.trim() : "",
        etiquetas_emocionales: moodTags,
        fecha_evento: payload.fecha_evento || null,
        disponibilidad_horaria: {
          video_promo_url: payload.video_promo_url || "",
          anfitrion: payload.anfitrion || "Kelsie & Omar",
          modalidad_evento: payload.modalidad_evento || "online",
          mood_tags: moodTags,
        },
        publico_objetivo: payload.publico_objetivo || "ambos",
        es_gratuito: esGratuito,
        costo_usd: costoUsd,
        estado: "activo",
      };

      if (action === "update_cms_content" && payload.id) {
        let { error: updErr } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .update(rowData)
          .eq("id", Number(payload.id));
        if (updErr && /etiquetas_emocionales/i.test(updErr.message || "")) {
          const { etiquetas_emocionales: _omit, ...fallbackRow } = rowData;
          const retry = await supabaseAdmin
            .from("sanadores_y_contenidos")
            .update(fallbackRow)
            .eq("id", Number(payload.id));
          updErr = retry.error;
        }
        if (updErr) {
          return NextResponse.json({ ok: false, error: updErr.message }, { status: 400 });
        }
      } else {
        let { error: insErr } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .insert({
            sanador_usuario_id: adminUser.id,
            ...rowData,
          });
        if (insErr && /etiquetas_emocionales/i.test(insErr.message || "")) {
          const { etiquetas_emocionales: _omit, ...fallbackRow } = rowData;
          const retry = await supabaseAdmin
            .from("sanadores_y_contenidos")
            .insert({
              sanador_usuario_id: adminUser.id,
              ...fallbackRow,
            });
          insErr = retry.error;
        }
        if (insErr) {
          return NextResponse.json({ ok: false, error: insErr.message }, { status: 400 });
        }
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "delete_cms_content") {
      await supabaseAdmin
        .from("sanadores_y_contenidos")
        .delete()
        .eq("id", Number(payload.id));

      return NextResponse.json({ ok: true });
    }

    // 6. Crear, editar u ocultar/mostrar tarjetas de categorías de Recursos
    if (action === "save_resource_category") {
      const rawTitle = String(payload.titulo || payload.es || "").trim();
      const rawDesc = String(payload.descripcion || payload.helpsEs || "").trim();
      if (!rawTitle) {
        return NextResponse.json({ ok: false, error: "El título es obligatorio" }, { status: 400 });
      }
      const hasPreTitle =
        payload.titulo_es &&
        payload.titulo_en &&
        String(payload.titulo_es).trim() !== String(payload.titulo_en).trim();
      const hasPreDesc =
        payload.descripcion_es &&
        payload.descripcion_en &&
        String(payload.descripcion_es).trim() !== String(payload.descripcion_en).trim();
      const [trTitle, trDesc] = await Promise.all([
        hasPreTitle
          ? Promise.resolve({
              es: String(payload.titulo_es).trim(),
              en: String(payload.titulo_en).trim(),
            })
          : traducirBilingue(rawTitle),
        hasPreDesc
          ? Promise.resolve({
              es: String(payload.descripcion_es).trim(),
              en: String(payload.descripcion_en).trim(),
            })
          : traducirBilingue(rawDesc),
      ]);

      const catKey =
        String(payload.categoryId || "").trim() ||
        `cat_${rawTitle
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 28)}_${Date.now().toString(36).slice(-4)}`;

      const rowData: Record<string, any> = {
        tipo_registro: "contenido",
        tipo_contenido: "guia_autocuidado",
        titulo_es: trTitle.es,
        titulo_en: trTitle.en,
        descripcion_es: trDesc.es,
        descripcion_en: trDesc.en,
        media_url: "",
        imagen_url: String(payload.imagen_url || "").trim(),
        duracion: "",
        nivel: "__CAT_RECURSO__",
        publico_objetivo: "ambos",
        es_gratuito: true,
        estado: payload.hidden ? "inactivo" : "activo",
        disponibilidad_horaria: {
          categoryId: catKey,
          iconKey: payload.iconKey || "sparkles",
          accent: payload.accent || "#0e32f0",
          layout: payload.layout || "guides",
          types: Array.isArray(payload.types) && payload.types.length > 0 ? payload.types : [catKey],
        },
      };

      const { data: existingRows } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, disponibilidad_horaria")
        .eq("nivel", "__CAT_RECURSO__");
      const existing = (existingRows || []).find(
        (r: any) => r.disponibilidad_horaria?.categoryId === catKey
      );

      if (existing?.id || payload.dbId) {
        const targetId = Number(existing?.id || payload.dbId);
        const { error: updErr } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .update(rowData)
          .eq("id", targetId);
        if (updErr) {
          return NextResponse.json({ ok: false, error: updErr.message }, { status: 400 });
        }
      } else {
        const { error: insErr } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .insert({
            sanador_usuario_id: adminUser.id,
            ...rowData,
          });
        if (insErr) {
          return NextResponse.json({ ok: false, error: insErr.message }, { status: 400 });
        }
      }

      return NextResponse.json({ ok: true, categoryId: catKey });
    }

    if (action === "delete_resource_category") {
      const catId = String(payload.categoryId || "").trim();
      const dbId = Number(payload.dbId || 0);
      if (payload.isDefault) {
        // Las categorías base se ocultan (o restauran) para no perder su configuración por defecto
        const nextEstado = payload.restore ? "activo" : "inactivo";
        const { data: existingRows } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .select("id, disponibilidad_horaria")
          .eq("nivel", "__CAT_RECURSO__");
        const existing = (existingRows || []).find(
          (r: any) => r.disponibilidad_horaria?.categoryId === catId
        );
        if (existing?.id) {
          await supabaseAdmin
            .from("sanadores_y_contenidos")
            .update({ estado: nextEstado })
            .eq("id", existing.id);
        } else if (!payload.restore && payload.fallbackData) {
          const { error: insErr } = await supabaseAdmin.from("sanadores_y_contenidos").insert({
            sanador_usuario_id: adminUser.id,
            tipo_registro: "contenido",
            tipo_contenido: "guia_autocuidado",
            titulo_es: payload.fallbackData.es,
            titulo_en: payload.fallbackData.en,
            descripcion_es: payload.fallbackData.helpsEs,
            descripcion_en: payload.fallbackData.helpsEn,
            media_url: "",
            imagen_url: payload.fallbackData.img,
            duracion: "",
            nivel: "__CAT_RECURSO__",
            publico_objetivo: "ambos",
            es_gratuito: true,
            estado: "inactivo",
            disponibilidad_horaria: {
              categoryId: catId,
              iconKey: payload.fallbackData.iconKey,
              accent: payload.fallbackData.accent,
              layout: payload.fallbackData.layout,
              types: payload.fallbackData.types,
            },
          });
          if (insErr) {
            return NextResponse.json({ ok: false, error: insErr.message }, { status: 400 });
          }
        }
      } else if (dbId) {
        await supabaseAdmin
          .from("sanadores_y_contenidos")
          .delete()
          .eq("id", dbId);
      }
      return NextResponse.json({ ok: true });
    }

    // 7. Actualizar perfil y foto del Administrador
    if (action === "update_admin_profile") {
      const nombre = String(payload.nombre || "").trim();
      const telefono = typeof payload.telefono === "string" ? payload.telefono.trim() : undefined;
      const imagenUrl = typeof payload.imagen_url === "string" ? payload.imagen_url.trim() : undefined;

      if (nombre) {
        const userUpdates: Record<string, any> = { nombre };
        if (telefono !== undefined) userUpdates.telefono = telefono;
        await supabaseAdmin
          .from("usuarios")
          .update(userUpdates)
          .eq("id", adminUser.id);
      }

      if (imagenUrl !== undefined) {
        const { data: existingProf } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .select("id")
          .eq("tipo_registro", "perfil_sanador")
          .eq("sanador_usuario_id", adminUser.id)
          .maybeSingle();

        if (existingProf?.id) {
          await supabaseAdmin
            .from("sanadores_y_contenidos")
            .update({ imagen_url: imagenUrl })
            .eq("id", existingProf.id);
        } else if (imagenUrl) {
          await supabaseAdmin.from("sanadores_y_contenidos").insert({
            sanador_usuario_id: adminUser.id,
            tipo_registro: "perfil_sanador",
            especialidad: `${nombre || adminUser.nombre} · Administración Love Heals`,
            imagen_url: imagenUrl,
            publico_objetivo: "ambos",
            es_gratuito: true,
          });
        }
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { ok: false, error: "Acción no reconocida" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error en PATCH /api/admin/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error ejecutando acción de administrador" },
      { status: 500 }
    );
  }
}

