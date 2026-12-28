import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { buildFormal15DaySummaryText } from "@/lib/pono-resumen-15d";
import { generateAndPersistQuincenalSynthesis } from "@/lib/memoria-quincenal-pono";
import { traducirBilingue } from "@/lib/traductor";
import { sendHealerSessionMessageEmail } from "@/lib/email";
import { parseSessionChat, serializeSessionChat } from "@/lib/session-chat";
import {
  resolveSessionParticipantIds,
  syncSessionToGoogleParticipants,
} from "@/lib/google-calendar";
import {
  buildBilingualTraducciones,
  buildChatMessageTraducciones,
  buildFichaPacienteTraducciones,
  buildSesionSanadorTraducciones,
  buildTicketTraducciones,
  resolveHintLocale,
} from "@/lib/registros-bilingues";

async function resolveHealerUser(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "sanador");

  let user: any = null;
  if (session?.userId) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select(
        "id, nombre, correo, telefono, rol, nivel_suscripcion, idioma_preferido, estado"
      )
      .eq("id", session.userId)
      .maybeSingle();
    if (data && data.rol === "sanador") {
      user = data;
    }
  }

  return user;
}

export async function GET(req: NextRequest) {
  try {
    const user = await resolveHealerUser(req);
    if (!user) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como sanador" },
        { status: 401 }
      );
    }

    const [allUsersRes, fichasRes, sessionsRes, contentsRes, ticketsRes] =
      await Promise.all([
        supabaseAdmin
          .from("usuarios")
          .select("id, nombre, correo, telefono, rol"),
        supabaseAdmin.from("ficha_paciente").select("*"),
        supabaseAdmin.from("citas_y_bitacora_sanador").select("*"),
        supabaseAdmin.from("sanadores_y_contenidos").select("*"),
        supabaseAdmin
          .from("tickets_feedback")
          .select("*")
          .eq("usuario_id", user.id),
      ]);

    const allUsers = Array.isArray(allUsersRes.data) ? allUsersRes.data : [];
    const fichasRaw = Array.isArray(fichasRes.data) ? fichasRes.data : [];
    const allSessions = Array.isArray(sessionsRes.data) ? sessionsRes.data : [];
    const allContents = Array.isArray(contentsRes.data) ? contentsRes.data : [];
    const allResources = allContents.filter(
      (c) =>
        (c.tipo_registro === "contenido" || c.tipo_registro === "workshop") &&
        c.nivel !== "__CAT_RECURSO__" &&
        c.nivel !== "__WEB_CMS__" &&
        !String(c.nivel || "").startsWith("__")
    );
    const tickets = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];

    // Enriquecer cada ficha_paciente con el nombre de su cuidador y el consolidado de 15 días por script local
    const fichas = fichasRaw.map((f) => {
      const patientUser = f.paciente_usuario_id
        ? allUsers.find((u) => u.id === f.paciente_usuario_id)
        : null;
      const caregiverUser = f.cuidador_usuario_id
        ? allUsers.find((u) => u.id === f.cuidador_usuario_id)
        : null;
      const patientSessions = allSessions.filter(
        (s) => s.ficha_paciente_id === f.id
      );

      const resumenIa =
        f.resumen_ia_pono && String(f.resumen_ia_pono).trim().length > 10
          ? String(f.resumen_ia_pono)
          : buildFormal15DaySummaryText({
            ficha: f,
            healerSessions: patientSessions,
            resources: allResources,
            caregiverName: caregiverUser?.nombre || null,
          });

      return {
        ...f,
        avatarUrl:
          f.bienestar_diario && typeof f.bienestar_diario === "object"
            ? String(f.bienestar_diario._profile_avatar || "")
            : "",
        patientEmail: patientUser?.correo || f.correo_invitacion_paciente || null,
        patientPhone: patientUser?.telefono || null,
        caregiverName: caregiverUser?.nombre || null,
        caregiverEmail:
          caregiverUser?.correo || f.correo_invitacion_cuidador || null,
        caregiverPhone: caregiverUser?.telefono || null,
        resumen_ia_pono: resumenIa,
        bitacora_clinica: Array.isArray(f.bitacora_clinica) ? f.bitacora_clinica : [],
        bienestar_diario: f.bienestar_diario && typeof f.bienestar_diario === "object" ? f.bienestar_diario : {},
        suplementos: Array.isArray(f.suplementos) ? f.suplementos : [],
        medicamentos_y_horarios: Array.isArray(f.medicamentos_y_horarios)
          ? f.medicamentos_y_horarios
          : [],
        citas_medicas: Array.isArray(f.citas_medicas) ? f.citas_medicas : [],
        documentos_oncologo: Array.isArray(f.documentos_oncologo)
          ? f.documentos_oncologo
          : [],
        sessions: patientSessions,
      };
    });

    let myProfiles = allContents.filter(
      (c) =>
        c.tipo_registro === "perfil_sanador" &&
        Number(c.sanador_usuario_id) === Number(user.id)
    );

    if (myProfiles.length === 0) {
      const { data: createdProfile } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .insert({
          sanador_usuario_id: user.id,
          tipo_registro: "perfil_sanador",
          especialidad: `${user.nombre} · Especialista Love Heals`,
          short_bio_es: "",
          short_bio_en: "",
          publico_objetivo: "ambos",
          es_gratuito: true,
          disponibilidad_horaria: { [`_welcome_pending_${user.id}`]: true },
        })
        .select("*")
        .single();
      if (createdProfile) myProfiles = [createdProfile];
    }

    const publishedItems = allContents
      .filter(
        (c) =>
          (c.tipo_registro === "contenido" || c.tipo_registro === "workshop") &&
          c.nivel !== "__CAT_RECURSO__" &&
          Number(c.sanador_usuario_id) === Number(user.id)
      )
      .sort((a: any, b: any) => Number(b.id || 0) - Number(a.id || 0));

    return NextResponse.json({
      ok: true,
      user,
      fichas,
      allResources,
      sessions: allSessions.filter(
        (s) => !s.sanador_usuario_id || Number(s.sanador_usuario_id) === Number(user.id)
      ),
      healerProfiles: myProfiles,
      publishedItems,
      tickets,
    });
  } catch (error) {
    console.error("Error en GET /api/sanador/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error cargando el portal del sanador" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, payload } = body;
    const user = await resolveHealerUser(req);
    if (!user) {
      return NextResponse.json(
        { ok: false, unauthorized: true, error: "Debes iniciar sesión como sanador" },
        { status: 401 }
      );
    }

    const hintLang = resolveHintLocale(
      payload?.locale || payload?.lang || req.cookies.get("lhe_lang")?.value || user.idioma_preferido
    );

    // 1. Guardar Bitácora Post-Sesión + Transcripción y actualizar PONO IA
    if (action === "save_post_session_log") {
      const fichaId = Number(payload.ficha_paciente_id || 1);
      const sessionId = payload.session_id ? Number(payload.session_id) : null;

      const prevSession = sessionId
        ? (
          await supabaseAdmin
            .from("citas_y_bitacora_sanador")
            .select("*")
            .eq("id", sessionId)
            .maybeSingle()
        ).data
        : null;

      const sesFields = {
        estado_observado_paciente: payload.estado_observado_paciente || "",
        patrones_detectados: payload.patrones_detectados || "",
        recomendaciones_dadas: payload.recomendaciones_dadas || "",
        transcripcion_o_notas: payload.transcripcion_o_notas || "",
      };
      const sesTrad = await buildSesionSanadorTraducciones(
        sesFields,
        prevSession,
        hintLang
      );

      if (sessionId) {
        await supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .update({
            estado_cita: "completada",
            ...sesFields,
            archivo_adjunto_url: payload.archivo_adjunto_url || "",
            traducciones: sesTrad,
          })
          .eq("id", sessionId);
      } else {
        await supabaseAdmin.from("citas_y_bitacora_sanador").insert({
          ficha_paciente_id: fichaId,
          sanador_usuario_id: user.id,
          reservado_por_usuario_id: user.id,
          asistente_rol: payload.asistente_rol || "paciente",
          modalidad: payload.modalidad || "online",
          fecha_sesion: new Date().toISOString(),
          es_sesion_gratuita_mensual: false,
          enlace_o_lugar:
            payload.enlace_o_lugar ||
            `Evolución y acompañamiento · ${user.nombre}`,
          estado_cita: "completada",
          ...sesFields,
          archivo_adjunto_url: payload.archivo_adjunto_url || "",
          traducciones: sesTrad,
        });
      }

      // Regenerar inmediatamente la Síntesis Quincenal (PONO IA + comparativa de 15 días)
      const [{ data: ficha }, { data: logs }, { data: contentsData }] = await Promise.all([
        supabaseAdmin.from("ficha_paciente").select("*").eq("id", fichaId).maybeSingle(),
        supabaseAdmin.from("citas_y_bitacora_sanador").select("*").eq("ficha_paciente_id", fichaId),
        supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      ]);

      if (ficha) {
        try {
          const cleanResources = Array.isArray(contentsData)
            ? contentsData.filter(
              (c: any) =>
                (c.tipo_registro === "contenido" || c.tipo_registro === "workshop") &&
                c.nivel !== "__CAT_RECURSO__"
            )
            : [];
          const { synthesis, updatedDiary } = await generateAndPersistQuincenalSynthesis({
            ficha,
            timeline: Array.isArray(ficha.bitacora_clinica) ? ficha.bitacora_clinica : [],
            healerSessions: Array.isArray(logs) ? logs : [],
            resources: cleanResources,
            audience: "sanador",
            isEs: true,
            forceRefresh: true,
          });

          const formattedSummary = `${synthesis.executiveSummary}\n\n• Comparativa frente a los 15 días anteriores: ${synthesis.comparisonWithPrevious}${synthesis.keyHighlights.length > 0
            ? `\n• Puntos clave:\n  - ${synthesis.keyHighlights.join("\n  - ")}`
            : ""
            }`;

          const fichaTrad = await buildFichaPacienteTraducciones(
            { resumen_ia_pono: formattedSummary },
            ficha,
            "es"
          );

          await supabaseAdmin
            .from("ficha_paciente")
            .update({
              bienestar_diario: updatedDiary,
              resumen_ia_pono: formattedSummary,
              resumen_ia_actualizado_en: new Date().toISOString(),
              traducciones: fichaTrad,
            })
            .eq("id", fichaId);
        } catch (aiErr) {
          console.error("Aviso: bitácora guardada pero falló regeneración IA:", aiErr);
        }
      }

      return NextResponse.json({ ok: true });
    }

    // 2. Regenerar Informe Consolidado de 15 Días bajo demanda (PONO IA + comparativa quincenal)
    if (action === "regenerate_pono_summary") {
      const fichaId = Number(payload.ficha_paciente_id || 1);
      const [{ data: ficha }, { data: logs }, { data: contentsData }] = await Promise.all([
        supabaseAdmin.from("ficha_paciente").select("*").eq("id", fichaId).maybeSingle(),
        supabaseAdmin.from("citas_y_bitacora_sanador").select("*").eq("ficha_paciente_id", fichaId),
        supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      ]);

      if (!ficha) {
        return NextResponse.json(
          { ok: false, error: "Ficha no encontrada" },
          { status: 404 }
        );
      }

      const cleanResources = Array.isArray(contentsData)
        ? contentsData.filter(
          (c: any) =>
            (c.tipo_registro === "contenido" || c.tipo_registro === "workshop") &&
            c.nivel !== "__CAT_RECURSO__"
        )
        : [];

      const isEs = payload.lang === "es";
      const { synthesis, updatedDiary } = await generateAndPersistQuincenalSynthesis({
        ficha,
        timeline: Array.isArray(ficha.bitacora_clinica) ? ficha.bitacora_clinica : [],
        healerSessions: Array.isArray(logs) ? logs : [],
        resources: cleanResources,
        audience: "sanador",
        isEs,
        forceRefresh: true,
      });

      const summary = `${synthesis.executiveSummary}\n\n• ${isEs
        ? "Comparativa frente a los 15 días anteriores"
        : "Comparison with previous 15 days"
        }: ${synthesis.comparisonWithPrevious}${synthesis.keyHighlights.length > 0
          ? `\n• ${isEs ? "Puntos clave" : "Key highlights"}:\n  - ${synthesis.keyHighlights.join("\n  - ")}`
          : ""
        }`;

      const fichaTrad = await buildFichaPacienteTraducciones(
        { resumen_ia_pono: summary },
        ficha,
        isEs ? "es" : "en"
      );

      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          bienestar_diario: updatedDiary,
          resumen_ia_pono: summary,
          resumen_ia_actualizado_en: new Date().toISOString(),
          traducciones: fichaTrad,
        })
        .eq("id", fichaId);

      return NextResponse.json({
        ok: true,
        summary,
        source: synthesis.source,
      });
    }

    // 3. Publicar nuevo contenido gratuito o Workshop (con validación anti-cruce de horario)
    if (action === "create_content") {
      const isWorkshop =
        payload.tipo_contenido === "workshop" ||
        payload.tipo_contenido === "love_circle";

      if (isWorkshop && payload.fecha_evento) {
        const { data: existingContents } = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .select("*");

        const rows = Array.isArray(existingContents) ? existingContents : [];
        const targetDateHour = String(payload.fecha_evento).slice(0, 13);

        const conflict = rows.find(
          (r) =>
            r.fecha_evento &&
            String(r.fecha_evento).slice(0, 13) === targetDateHour
        );

        if (conflict) {
          return NextResponse.json(
            {
              ok: false,
              error: `Conflicto de horario: Ya existe el evento "${conflict.titulo_es}" programado en esa misma fecha y hora.`,
            },
            { status: 409 }
          );
        }
      }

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

      const esGratuito =
        payload.es_gratuito !== false && payload.es_gratuito !== "false";
      const costoUsd = esGratuito
        ? 0
        : Math.max(0, Number(payload.costo_usd || 0));

      const moodTags = Array.isArray(payload.mood_tags)
        ? payload.mood_tags.map((x: any) => String(x).trim()).filter(Boolean)
        : [];
      const rowData: Record<string, any> = {
        sanador_usuario_id: user.id,
        tipo_registro: isWorkshop ? "workshop" : "contenido",
        tipo_contenido: payload.tipo_contenido || "video_bam",
        titulo_es: trTitle.es,
        titulo_en: trTitle.en,
        descripcion_es: trDesc.es,
        descripcion_en: trDesc.en,
        media_url: payload.media_url || "",
        imagen_url: payload.imagen_url || "",
        duracion: payload.duracion || "15 min",
        nivel: payload.nivel || "",
        etiquetas_emocionales: moodTags,
        fecha_evento: payload.fecha_evento || null,
        disponibilidad_horaria: { mood_tags: moodTags },
        publico_objetivo: payload.publico_objetivo || "ambos",
        es_gratuito: esGratuito,
        costo_usd: costoUsd,
        estado: "activo",
      };

      let { error: insertErr } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .insert(rowData);
      if (insertErr && /etiquetas_emocionales/i.test(insertErr.message || "")) {
        const { etiquetas_emocionales: _omit, ...fallbackRow } = rowData;
        const retry = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .insert(fallbackRow);
        insertErr = retry.error;
      }

      if (insertErr) {
        return NextResponse.json(
          { ok: false, error: insertErr.message || "No se pudo publicar el recurso" },
          { status: 400 }
        );
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "update_content") {
      const contentId = Number(payload.id);
      if (!contentId) {
        return NextResponse.json({ ok: false, error: "ID inválido" }, { status: 400 });
      }
      const isWorkshop =
        payload.tipo_contenido === "workshop" ||
        payload.tipo_contenido === "love_circle";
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
      const esGratuito =
        payload.es_gratuito !== false && payload.es_gratuito !== "false";
      const costoUsd = esGratuito
        ? 0
        : Math.max(0, Number(payload.costo_usd || 0));

      const moodTags = Array.isArray(payload.mood_tags)
        ? payload.mood_tags.map((x: any) => String(x).trim()).filter(Boolean)
        : [];
      const updData: Record<string, any> = {
        tipo_registro: isWorkshop ? "workshop" : "contenido",
        tipo_contenido: payload.tipo_contenido || "video_bam",
        titulo_es: trTitle.es,
        titulo_en: trTitle.en,
        descripcion_es: trDesc.es,
        descripcion_en: trDesc.en,
        media_url: payload.media_url || "",
        imagen_url: payload.imagen_url || "",
        duracion: payload.duracion || "15 min",
        nivel: payload.nivel || "",
        etiquetas_emocionales: moodTags,
        fecha_evento: payload.fecha_evento || null,
        disponibilidad_horaria: { mood_tags: moodTags },
        publico_objetivo: payload.publico_objetivo || "ambos",
        es_gratuito: esGratuito,
        costo_usd: costoUsd,
      };

      let { error: updErr } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .update(updData)
        .eq("id", contentId)
        .eq("sanador_usuario_id", user.id);
      if (updErr && /etiquetas_emocionales/i.test(updErr.message || "")) {
        const { etiquetas_emocionales: _omit, ...fallbackUpd } = updData;
        const retry = await supabaseAdmin
          .from("sanadores_y_contenidos")
          .update(fallbackUpd)
          .eq("id", contentId)
          .eq("sanador_usuario_id", user.id);
        updErr = retry.error;
      }

      if (updErr) {
        return NextResponse.json(
          { ok: false, error: updErr.message || "No se pudo actualizar el recurso" },
          { status: 400 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "delete_content") {
      await supabaseAdmin
        .from("sanadores_y_contenidos")
        .delete()
        .eq("id", Number(payload.id));

      return NextResponse.json({ ok: true });
    }

    // 4. Cambiar estado de una reserva
    if (action === "update_session_status") {
      const { data: sesRow } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .update({ estado_cita: payload.estado_cita })
        .eq("id", Number(payload.session_id))
        .select("*")
        .maybeSingle();

      if (sesRow && payload.estado_cita === "cancelada") {
        const { data: f } = await supabaseAdmin
          .from("ficha_paciente")
          .select("paciente_usuario_id, cuidador_usuario_id")
          .eq("id", sesRow.ficha_paciente_id)
          .maybeSingle();

        await syncSessionToGoogleParticipants({
          sessionId: sesRow.id,
          participantUserIds: [
            f?.paciente_usuario_id || 0,
            f?.cuidador_usuario_id || 0,
            sesRow.sanador_usuario_id,
          ],
          title: "Sesión cancelada",
          fecha: String(sesRow.fecha_sesion || ""),
          mode: "delete",
        }).catch(() => { });
      }

      return NextResponse.json({ ok: true });
    }

    // 4b. Confirmar reserva y enviar mensaje / enlace a la paciente (y cuidador si aplica)
    if (action === "confirm_and_message_session") {
      const sessionId = Number(payload.session_id || 0);
      if (!sessionId) {
        return NextResponse.json({ ok: false, error: "Sesión inválida" }, { status: 400 });
      }

      const { data: sessionRow } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (!sessionRow) {
        return NextResponse.json({ ok: false, error: "Reserva no encontrada" }, { status: 404 });
      }

      const rawLoc = String(sessionRow.enlace_o_lugar || "")
        .replace(/^\[CONFIRMADA\]\s*/i, "")
        .trim();
      const baseTitle = rawLoc.split(" | ")[0].trim() || `Sesión con ${user.nombre}`;
      const customLink = String(payload.enlace_o_lugar || "").trim();
      const msg = String(payload.mensaje_sanador || "").trim();

      const nextEnlace = customLink
        ? `[CONFIRMADA] ${baseTitle} | ${customLink}`
        : `[CONFIRMADA] ${baseTitle}`;

      const currentChat = parseSessionChat(sessionRow);
      const confirmText =
        msg ||
        (sessionRow.modalidad === "presencial"
          ? `Reserva aceptada (Presencial). Dirección: ${customLink}`
          : `Reserva aceptada (Online). Enlace de reunión: ${customLink}`);
      const chatBilingue = await buildChatMessageTraducciones(
        confirmText,
        hintLang
      );
      const nextChat = [
        ...currentChat,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          senderRole: "sanador" as const,
          senderName: String(user.nombre || "Sanador"),
          text: confirmText,
          idioma_origen: chatBilingue.idioma_origen,
          traducciones: chatBilingue.traducciones,
          ...(customLink ? { link: customLink } : {}),
          createdAt: new Date().toISOString(),
        },
      ];

      const sesTrad = await buildSesionSanadorTraducciones(
        { recomendaciones_dadas: msg || confirmText },
        sessionRow,
        hintLang
      );

      const { error: updErr } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .update({
          enlace_o_lugar: nextEnlace,
          patrones_detectados: serializeSessionChat(nextChat),
          recomendaciones_dadas: msg || confirmText,
          traducciones: sesTrad,
        })
        .eq("id", sessionId);

      if (updErr) {
        return NextResponse.json(
          { ok: false, error: updErr.message || "No se pudo confirmar la sesión" },
          { status: 500 }
        );
      }

      let emailSent = false;
      const { data: ficha } = await supabaseAdmin
        .from("ficha_paciente")
        .select("id, nombre_paciente, paciente_usuario_id, cuidador_usuario_id, correo_invitacion_paciente")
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
        const caregiverUser = (usersList || []).find(
          (u: any) => Number(u.id) === Number(ficha.cuidador_usuario_id)
        );

        const patientEmail = patientUser?.correo || ficha.correo_invitacion_paciente || "";
        const dateLabel = new Date(sessionRow.fecha_sesion).toLocaleString("es-ES", {
          weekday: "long",
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        });

        if (patientEmail) {
          const mailRes = await sendHealerSessionMessageEmail({
            to: patientEmail,
            patientName: ficha.nombre_paciente || patientUser?.nombre || "Paciente",
            healerName: user.nombre,
            dateLabel,
            modality: sessionRow.modalidad || "online",
            meetingLinkOrPlace: customLink || undefined,
            message: msg,
          });
          emailSent = mailRes.ok;
        }

        if (sessionRow.asistente_rol === "ambos" && caregiverUser?.correo) {
          await sendHealerSessionMessageEmail({
            to: caregiverUser.correo,
            patientName: caregiverUser.nombre || "Cuidador",
            healerName: user.nombre,
            dateLabel,
            modality: sessionRow.modalidad || "online",
            meetingLinkOrPlace: customLink || undefined,
            message: msg,
          });
        }

        await syncSessionToGoogleParticipants({
          sessionId: sessionRow.id,
          participantUserIds: resolveSessionParticipantIds({
            asistenteRol: sessionRow.asistente_rol,
            patientUserId: ficha.paciente_usuario_id || 0,
            caregiverUserId: ficha.cuidador_usuario_id || 0,
            healerUserId: user.id,
          }),
          title: baseTitle,
          description: confirmText,
          location: customLink || baseTitle,
          fecha: String(sessionRow.fecha_sesion || ""),
          mode: "upsert",
        }).catch(() => { });
      }

      return NextResponse.json({ ok: true, emailSent });
    }

    if (action === "mark_welcome_seen") {
      const { data: prof } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, disponibilidad_horaria")
        .eq("tipo_registro", "perfil_sanador")
        .eq("sanador_usuario_id", user.id)
        .maybeSingle();

      if (prof?.id) {
        const curAvail =
          prof.disponibilidad_horaria && typeof prof.disponibilidad_horaria === "object"
            ? prof.disponibilidad_horaria
            : {};
        await supabaseAdmin
          .from("sanadores_y_contenidos")
          .update({
            disponibilidad_horaria: {
              ...curAvail,
              [`_welcome_seen_${user.id}`]: true,
              [`_welcome_pending_${user.id}`]: false,
            },
          })
          .eq("id", prof.id);
      }
      return NextResponse.json({ ok: true });
    }

    // 5. Actualizar Ficha Profesional y Foto de Perfil del Sanador (traducción automática EN ↔ ES)
    if (action === "update_healer_profile") {
      if (typeof payload.nombre === "string" && payload.nombre.trim()) {
        await supabaseAdmin
          .from("usuarios")
          .update({ nombre: payload.nombre.trim() })
          .eq("id", user.id);
      }

      const rawBio = String(payload.bio || payload.short_bio_es || payload.short_bio_en || "").trim();
      const trBio = await traducirBilingue(rawBio);

      const incomingAvail =
        payload.disponibilidad_horaria &&
          typeof payload.disponibilidad_horaria === "object"
          ? payload.disponibilidad_horaria
          : {
            dias: "Lunes a Viernes",
            horas: "9:00 AM - 5:00 PM HST",
          };

      const fullSpec =
        payload.especialidad ||
        `${payload.nombre || user.nombre} · Especialista Love Heals`;
      const specParts = String(fullSpec).split(" · ");
      let specTrad: Record<string, any> | undefined;
      if (specParts.length >= 2) {
        const namePrefix = specParts[0];
        const roleSuffix = specParts.slice(1).join(" · ").trim();
        const builtSpec = await buildBilingualTraducciones(
          { especialidad: roleSuffix },
          { hintLang }
        );
        specTrad = {
          en: { especialidad: `${namePrefix} · ${builtSpec.traducciones.en.especialidad || roleSuffix}` },
          es: { especialidad: `${namePrefix} · ${builtSpec.traducciones.es.especialidad || roleSuffix}` },
        };
      } else {
        const builtSpec = await buildBilingualTraducciones(
          { especialidad: fullSpec },
          { hintLang }
        );
        specTrad = builtSpec.traducciones;
      }

      const updates: Record<string, any> = {
        especialidad: fullSpec,
        short_bio_es: trBio.es,
        short_bio_en: trBio.en,
        tarifa_hora_usd: Number(payload.tarifa_hora_usd || 85),
        modalidades: payload.modalidades || "ambas",
        disponibilidad_horaria: {
          ...incomingAvail,
          traducciones: specTrad,
          [`_welcome_seen_${user.id}`]: true,
          [`_welcome_pending_${user.id}`]: false,
        },
      };
      if (payload.imagen_url !== undefined) {
        updates.imagen_url = String(payload.imagen_url || "");
      }

      const profileId = Number(payload.id || 0);
      if (profileId) {
        await supabaseAdmin
          .from("sanadores_y_contenidos")
          .update(updates)
          .eq("id", profileId)
          .eq("sanador_usuario_id", user.id);
      } else {
        await supabaseAdmin.from("sanadores_y_contenidos").insert({
          sanador_usuario_id: user.id,
          tipo_registro: "perfil_sanador",
          ...updates,
          publico_objetivo: "ambos",
          es_gratuito: true,
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "create_ticket") {
      const tkTrad = await buildTicketTraducciones(
        {
          asunto: payload.asunto || "",
          descripcion: payload.descripcion || "",
        },
        null,
        hintLang
      );
      await supabaseAdmin.from("tickets_feedback").insert({
        usuario_id: user.id,
        rol_usuario: "sanador",
        tipo: payload.tipo || "feedback",
        asunto: payload.asunto,
        descripcion: payload.descripcion,
        traducciones: tkTrad,
        estado: "abierto",
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json(
      { ok: false, error: "Acción no reconocida" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Error en PATCH /api/sanador/dashboard:", error);
    return NextResponse.json(
      { ok: false, error: "Error guardando cambios del sanador" },
      { status: 500 }
    );
  }
}

