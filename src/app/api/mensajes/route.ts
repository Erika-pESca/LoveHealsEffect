import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
  buildChatMessageTraducciones,
  buildSesionSanadorTraducciones,
  resolveHintLocale,
} from "@/lib/registros-bilingues";
import {
  appendMessageToThread,
  COMMUNITY_KEY,
  listThreadsForUser,
  markThreadRead,
  type MessengerMessage,
  type ThreadPayload,
} from "@/lib/chat-repository";
import {
  emitChatRealtimeToThread,
  getOnlineUserIdsSnapshot,
} from "@/lib/ws-hub";
import {
  resolveSessionParticipantIds,
  syncSessionToGoogleParticipants,
} from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

const VALID_ROLES = new Set<AppRoleKey>([
  "paciente",
  "cuidador",
  "sanador",
  "admin",
]);

function resolveAuth(req: NextRequest, rolParam?: string | null) {
  const preferred = (rolParam || "") as AppRoleKey;
  if (VALID_ROLES.has(preferred)) {
    const s = verifyRoleSessionFromCookies(req.cookies, preferred);
    if (s?.userId) return s;
  }
  for (const r of ["paciente", "cuidador", "sanador", "admin"] as AppRoleKey[]) {
    const s = verifyRoleSessionFromCookies(req.cookies, r);
    if (s?.userId) return s;
  }
  return null;
}

function buildDmKey(userA: number, userB: number): string {
  const a = Math.min(Number(userA), Number(userB));
  const b = Math.max(Number(userA), Number(userB));
  return `dm:${a}:${b}`;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const auth = resolveAuth(req, searchParams.get("rol"));
  if (!auth) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  const myId = Number(auth.userId);

  const [
    usersRes,
    fichasPacRes,
    fichasCuiRes,
    contentsRes,
    threadsData,
    sessionsRes,
  ] = await Promise.all([
    supabaseAdmin
      .from("usuarios")
      .select("id, nombre, rol, estado, idioma_preferido")
      .neq("estado", "inactivo"),
    supabaseAdmin
      .from("ficha_paciente")
      .select("id, paciente_usuario_id, cuidador_usuario_id, nombre_paciente, etapa_actual, bienestar_diario"),
    supabaseAdmin
      .from("ficha_cuidador")
      .select("id, cuidador_usuario_id, ficha_paciente_id, relacion_familiar, bienestar_diario"),
    supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, sanador_usuario_id, especialidad, imagen_url, nivel, disponibilidad_horaria")
      .eq("tipo_registro", "perfil_sanador"),
    listThreadsForUser(myId),
    supabaseAdmin
      .from("citas_y_bitacora_sanador")
      .select(
        "id, ficha_paciente_id, sanador_usuario_id, reservado_por_usuario_id, fecha_sesion, modalidad, estado_cita, enlace_o_lugar, recomendaciones_dadas, transcripcion_o_notas"
      )
      .neq("estado_cita", "cancelada"),
  ]);

  const allUsers = Array.isArray(usersRes.data) ? usersRes.data : [];
  const fichasPac = Array.isArray(fichasPacRes.data) ? fichasPacRes.data : [];
  const fichasCui = Array.isArray(fichasCuiRes.data) ? fichasCuiRes.data : [];
  const allContents = Array.isArray(contentsRes.data) ? contentsRes.data : [];
  const allSessions = Array.isArray(sessionsRes.data) ? sessionsRes.data : [];

  const healerSpecMap = new Map<number, string>();
  const healerAvatarMap = new Map<number, string>();
  allContents.forEach((c: any) => {
    if (c.sanador_usuario_id) {
      const uid = Number(c.sanador_usuario_id);
      if (c.especialidad) healerSpecMap.set(uid, String(c.especialidad));
      const av = String(
        c.imagen_url || c.disponibilidad_horaria?.avatar_url || ""
      ).trim();
      if (av && !healerAvatarMap.has(uid)) healerAvatarMap.set(uid, av);
    }
  });

  const patientAvatarMap = new Map<number, string>();
  const userFichaMap = new Map<number, number>();
  const fichaOwnerMap = new Map<number, number>();
  fichasPac.forEach((f: any) => {
    const uid = Number(f.paciente_usuario_id || f.usuario_id || 0);
    const cuid = Number(f.cuidador_usuario_id || 0);
    const fid = Number(f.id);
    if (uid && fid) {
      userFichaMap.set(uid, fid);
      fichaOwnerMap.set(fid, uid);
    }
    if (cuid && fid && !userFichaMap.has(cuid)) {
      userFichaMap.set(cuid, fid);
    }
    const av = String(f.bienestar_diario?._profile_avatar || "").trim();
    if (uid && av) patientAvatarMap.set(uid, av);
  });
  fichasCui.forEach((c: any) => {
    const uid = Number(c.cuidador_usuario_id || c.usuario_id || 0);
    const fid = Number(c.ficha_paciente_id || 0);
    if (uid && fid && !userFichaMap.has(uid)) {
      userFichaMap.set(uid, fid);
    }
    const av = String(c.bienestar_diario?._profile_avatar || "").trim();
    if (uid && av && !patientAvatarMap.has(uid)) {
      patientAvatarMap.set(uid, av);
    }
  });

  const meRow = allUsers.find((u: any) => Number(u.id) === myId) || {
    id: myId,
    nombre: auth.nombre || "Usuario",
    rol: auth.rol,
  };

  const { threadsMap, communityThread } = threadsData;

  const bookingsByUserId: Record<number, any[]> = {};
  const myFichaId = userFichaMap.get(myId);
  const existingDmUserIds = new Set<number>();
  Object.values(threadsMap).forEach((th) => {
    th.participants.forEach((pid) => {
      if (Number(pid) !== myId) existingDmUserIds.add(Number(pid));
    });
  });

  // Miembros de la misma célula familiar (paciente <-> cuidador)
  const familyPeerIds = new Set<number>();
  if (myFichaId) {
    userFichaMap.forEach((fid, uid) => {
      if (fid === myFichaId && uid !== myId) familyPeerIds.add(uid);
    });
  }

  // Pacientes/cuidadores vinculados por citas con este sanador
  const healerPatientIds = new Set<number>();
  allSessions.forEach((s: any) => {
    const healerId = Number(s.sanador_usuario_id || 0);
    const patientUid = fichaOwnerMap.get(Number(s.ficha_paciente_id)) || 0;
    const bookerUid = Number(s.reservado_por_usuario_id || 0);
    if (healerId === myId) {
      if (patientUid) healerPatientIds.add(patientUid);
      if (bookerUid) healerPatientIds.add(bookerUid);
      userFichaMap.forEach((fid, uid) => {
        if (fid === Number(s.ficha_paciente_id)) healerPatientIds.add(uid);
      });
    }
  });

  const allMappedContacts = allUsers
    .filter((u: any) => Number(u.id) !== myId)
    .map((u: any) => {
      const uid = Number(u.id);
      const specRaw = healerSpecMap.get(uid) || "";
      const specClean = specRaw.includes(" · ")
        ? specRaw.split(" · ").slice(1).join(" · ")
        : specRaw;
      return {
        id: uid,
        nombre: String(u.nombre || "Usuario"),
        rol: (u.rol || "paciente") as AppRoleKey,
        especialidad: specClean,
        avatarUrl: healerAvatarMap.get(uid) || patientAvatarMap.get(uid) || "",
      };
    });

  const contacts = allMappedContacts.filter((c) => {
    if (auth.rol === "admin") return true;
    if (existingDmUserIds.has(c.id)) return true;
    if (auth.rol === "sanador") {
      return healerPatientIds.has(c.id);
    }
    if (auth.rol === "paciente" || auth.rol === "cuidador") {
      return c.rol === "sanador" || familyPeerIds.has(c.id);
    }
    return false;
  });

  const communityMembers = allMappedContacts;

  allSessions.forEach((s: any) => {
    const healerId = Number(s.sanador_usuario_id || 0);
    const patientUid = fichaOwnerMap.get(Number(s.ficha_paciente_id)) || 0;
    const rawLoc = String(s.enlace_o_lugar || "");
    const isConfirmed = /\[CONFIRMADA\]/i.test(rawLoc);
    const cleanLoc = rawLoc
      .replace(/^\[CIRCLE:\d+\]\s*/i, "")
      .replace(/^\[CONFIRMADA\]\s*/i, "");
    const [titlePart, linkPart] = cleanLoc.split(" | ");

    const item = {
      id: Number(s.id),
      ficha_paciente_id: Number(s.ficha_paciente_id),
      sanador_usuario_id: healerId,
      fecha_sesion: String(s.fecha_sesion || ""),
      modalidad: String(s.modalidad || "online"),
      estado_cita: String(s.estado_cita || "programada"),
      confirmed: isConfirmed,
      title: titlePart || "Sesión",
      link: (linkPart || "").trim(),
      note: String(s.transcripcion_o_notas || "").trim(),
    };

    if ((auth.rol === "sanador" && healerId === myId) || auth.rol === "admin") {
      const bookerUid = Number(s.reservado_por_usuario_id || 0);
      const targets = new Set<number>();
      if (patientUid) targets.add(patientUid);
      if (bookerUid) targets.add(bookerUid);
      targets.forEach((uid) => {
        if (!bookingsByUserId[uid]) bookingsByUserId[uid] = [];
        bookingsByUserId[uid].push(item);
      });
    } else if (
      (auth.rol === "paciente" || auth.rol === "cuidador") &&
      ((myFichaId && Number(s.ficha_paciente_id) === myFichaId) ||
        Number(s.reservado_por_usuario_id || 0) === myId)
    ) {
      if (healerId) {
        if (!bookingsByUserId[healerId]) bookingsByUserId[healerId] = [];
        bookingsByUserId[healerId].push(item);
      }
    }
  });

  // Sincronizar reservas pendientes previas dentro del hilo del Sanador para que aparezcan como no leídas
  if (auth.rol === "sanador") {
    Object.entries(bookingsByUserId).forEach(([uidStr, bList]) => {
      const uid = Number(uidStr);
      if (!uid || uid === myId) return;
      const dmKey = buildDmKey(myId, uid);
      const existingTh = threadsMap[dmKey] || {
        threadKey: dmKey,
        participants: [myId, uid],
        messages: [],
        lastReadBy: {},
        updatedAt: "",
      };
      const existingSessionIds = new Set(
        existingTh.messages
          .map((m) => Number(m.bookingCard?.sessionId || 0))
          .filter(Boolean)
      );
      const contactInfo = allMappedContacts.find((c) => c.id === uid);
      let added = false;
      bList.forEach((b) => {
        if (b.estado_cita === "programada" && !b.confirmed && !existingSessionIds.has(b.id)) {
          existingTh.messages.push({
            id: `pending-booking-${b.id}`,
            senderId: uid,
            senderName: contactInfo?.nombre || "Paciente",
            senderRole: contactInfo?.rol || "paciente",
            text: `New booking request (${String(b.fecha_sesion || "").slice(0, 10)} · ${
              b.modalidad === "presencial" ? "In person" : "Online"
            })`,
            traducciones: {
              es: `Nueva solicitud de reserva (${String(b.fecha_sesion || "").slice(0, 10)} · ${
                b.modalidad === "presencial" ? "Presencial" : "Online"
              })${b.note ? `\nNota: ${b.note}` : ""}`,
              en: `New booking request (${String(b.fecha_sesion || "").slice(0, 10)} · ${
                b.modalidad === "presencial" ? "In person" : "Online"
              })${b.note ? `\nNote: ${b.note}` : ""}`,
            },
            bookingCard: {
              sessionId: b.id,
              date: b.fecha_sesion,
              modality: b.modalidad,
              status: "pending",
            },
            createdAt: b.fecha_sesion || new Date().toISOString(),
          });
          added = true;
        }
      });
      if (added) {
        existingTh.updatedAt =
          existingTh.messages[existingTh.messages.length - 1]?.createdAt ||
          new Date().toISOString();
        threadsMap[dmKey] = existingTh;
      }
    });
  }

  let unreadTotal = 0;
  const unreadByThread: Record<string, number> = {};
  const countUnread = (th: ThreadPayload) => {
    const lastRead = th.lastReadBy?.[String(myId)] || "";
    const count = th.messages.filter(
      (m) =>
        Number(m.senderId) !== myId &&
        (!lastRead || String(m.createdAt) > String(lastRead))
    ).length;
    unreadByThread[th.threadKey] = count;
    unreadTotal += count;
  };
  Object.values(threadsMap).forEach(countUnread);
  countUnread(communityThread);

  return NextResponse.json({
    ok: true,
    me: {
      id: myId,
      nombre: String(meRow.nombre || "Usuario"),
      rol: (meRow.rol || auth.rol) as AppRoleKey,
      avatarUrl: healerAvatarMap.get(myId) || patientAvatarMap.get(myId) || "",
    },
    contacts,
    communityMembers,
    threads: threadsMap,
    communityThread,
    bookingsByUserId,
    unreadByThread,
    unreadTotal,
    onlineUserIds: getOnlineUserIdsSnapshot(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const auth = resolveAuth(req, body?.rol);
    if (!auth) {
      return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
    }

    const myId = Number(auth.userId);
    const action = String(body.action || "send");

    const { data: meRow } = await supabaseAdmin
      .from("usuarios")
      .select("id, nombre, rol, idioma_preferido")
      .eq("id", myId)
      .maybeSingle();

    const senderName = String(meRow?.nombre || auth.nombre || "Usuario");
    const senderRole = ((meRow?.rol || auth.rol) as AppRoleKey) || "paciente";
    const hintLang = resolveHintLocale(
      body.locale || req.cookies.get("lhe_lang")?.value || meRow?.idioma_preferido
    );

    if (action === "mark_read") {
      const threadKey = String(body.threadKey || "").trim();
      if (!threadKey) {
        return NextResponse.json({ ok: false, error: "threadKey requerido" }, { status: 400 });
      }
      await markThreadRead({ threadKey, userId: myId });
      return NextResponse.json({ ok: true });
    }

    if (action === "accept_booking") {
      if (senderRole !== "sanador" && senderRole !== "admin") {
        return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 403 });
      }
      const sessionId = Number(body.sessionId || 0);
      const linkOrPlace = String(body.enlace_o_lugar || "").trim();
      const note = String(body.mensaje_sanador || "").trim();
      const targetUserId = Number(body.targetUserId || 0);

      if (!sessionId || !linkOrPlace) {
        return NextResponse.json(
          { ok: false, error: "Falta el enlace o dirección de la sesión." },
          { status: 400 }
        );
      }

      const { data: sessionRow } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (!sessionRow) {
        return NextResponse.json(
          { ok: false, error: "Reserva no encontrada." },
          { status: 404 }
        );
      }

      if (
        senderRole !== "admin" &&
        Number(sessionRow.sanador_usuario_id || 0) !== myId
      ) {
        return NextResponse.json(
          {
            ok: false,
            error: "Solo el sanador asignado a esta reserva puede confirmarla.",
          },
          { status: 403 }
        );
      }

      const prevLoc = String(sessionRow.enlace_o_lugar || "")
        .replace(/^\[CONFIRMADA\]\s*/i, "")
        .split(" | ")[0]
        .trim();
      const updatedLoc = `[CONFIRMADA] ${prevLoc || "Sesión 1:1"} | ${linkOrPlace}`;
      const confirmMsgText =
        note ||
        (hintLang === "es"
          ? `Reserva confirmada. Aquí tienes el acceso: ${linkOrPlace}`
          : `Booking confirmed. Here is your access: ${linkOrPlace}`);

      const traducciones = await buildSesionSanadorTraducciones(
        { recomendaciones_dadas: confirmMsgText },
        sessionRow,
        hintLang
      );

      await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .update({
          enlace_o_lugar: updatedLoc,
          recomendaciones_dadas: confirmMsgText,
          traducciones,
        })
        .eq("id", sessionId);

      let recipientId = targetUserId;
      let patientId = 0;
      let caregiverId = 0;
      const healerId = Number(sessionRow.sanador_usuario_id || 0);
      if (sessionRow.ficha_paciente_id) {
        const { data: fp } = await supabaseAdmin
          .from("ficha_paciente")
          .select("paciente_usuario_id, cuidador_usuario_id")
          .eq("id", sessionRow.ficha_paciente_id)
          .maybeSingle();
        if (fp?.paciente_usuario_id) {
          patientId = Number(fp.paciente_usuario_id);
          if (!recipientId) recipientId = patientId;
        }
        if (fp?.cuidador_usuario_id) {
          caregiverId = Number(fp.cuidador_usuario_id);
        }
      }

      const acceptParticipants = resolveSessionParticipantIds({
        asistenteRol: sessionRow.asistente_rol,
        patientUserId: patientId,
        caregiverUserId: caregiverId,
        healerUserId: healerId || myId,
      });

      await syncSessionToGoogleParticipants({
        sessionId,
        participantUserIds: acceptParticipants,
        title: prevLoc || "Sesión 1:1 · Love Heals Effect",
        description: confirmMsgText,
        location: updatedLoc,
        fecha: String(sessionRow.fecha_sesion || new Date().toLocaleDateString("en-CA")),
        mode: "upsert",
      }).catch(() => {});

      if (recipientId > 0) {
        const dmKey = buildDmKey(myId, recipientId);
        const msgBi = await buildChatMessageTraducciones(confirmMsgText, hintLang);
        const nowIso = new Date().toISOString();
        const msg: MessengerMessage = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          senderId: myId,
          senderName,
          senderRole,
          text: confirmMsgText,
          idioma_origen: msgBi.idioma_origen,
          traducciones: msgBi.traducciones,
          link: linkOrPlace,
          bookingCard: {
            sessionId,
            date: String(sessionRow.fecha_sesion || ""),
            modality: String(sessionRow.modalidad || "online"),
            status: "confirmed",
            linkOrPlace,
          },
          createdAt: nowIso,
        };
        const { participants: dmParticipants } = await appendMessageToThread({
          threadKey: dmKey,
          participants: [myId, recipientId],
          message: msg,
          ownerUserId: myId,
        });

        emitChatRealtimeToThread({
          threadKey: dmKey,
          participants: dmParticipants,
          event: {
            type: "chat:message",
            threadKey: dmKey,
            message: msg,
            bookingConfirmed: true,
          },
        });
      }

      return NextResponse.json({ ok: true });
    }

    if (action === "reschedule_booking") {
      const sessionId = Number(body.sessionId || 0);
      const nuevaFecha = String(body.nueva_fecha || "").trim().slice(0, 10);
      const nuevaHoraRaw = String(body.nueva_hora || "09:30").trim();
      const nuevaHora = /^\d{2}:\d{2}/.test(nuevaHoraRaw)
        ? nuevaHoraRaw.slice(0, 5)
        : "09:30";
      const nuevaModalidad =
        body.modalidad === "presencial" || body.modalidad === "online"
          ? body.modalidad
          : "";
      const note = String(body.mensaje_sanador || body.nota || "").trim();
      const targetUserId = Number(body.targetUserId || 0);

      if (!sessionId || !nuevaFecha) {
        return NextResponse.json(
          { ok: false, error: "Selecciona la nueva fecha y hora para reprogramar." },
          { status: 400 }
        );
      }

      const { data: sessionRow } = await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("id", sessionId)
        .maybeSingle();

      if (!sessionRow) {
        return NextResponse.json(
          { ok: false, error: "Reserva no encontrada." },
          { status: 404 }
        );
      }

      if (
        senderRole !== "admin" &&
        Number(sessionRow.sanador_usuario_id || 0) !== myId
      ) {
        return NextResponse.json(
          {
            ok: false,
            error: "Solo el sanador asignado a esta reserva puede confirmarla.",
          },
          { status: 403 }
        );
      }

      const nextFechaIso = `${nuevaFecha}T${nuevaHora}:00`;
      const nextModality = nuevaModalidad || String(sessionRow.modalidad || "online");
      const prevLoc = String(sessionRow.enlace_o_lugar || "")
        .replace(/^\[CONFIRMADA\]\s*/i, "")
        .split(" | ")[0]
        .trim();

      const d = new Date(nextFechaIso);
      const dateLabelEs = !Number.isNaN(d.getTime())
        ? d.toLocaleDateString("es-ES", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })
        : `${nuevaFecha} ${nuevaHora}`;
      const dateLabelEn = !Number.isNaN(d.getTime())
        ? d.toLocaleDateString("en-US", {
            weekday: "short",
            day: "numeric",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          })
        : `${nuevaFecha} ${nuevaHora}`;

      const modEs = nextModality === "presencial" ? "Presencial" : "Online";
      const modEn = nextModality === "presencial" ? "In person" : "Online";

      const baseMsgEs = `Sesión reprogramada para ${dateLabelEs} (${modEs}).${
        note ? `\nNota: ${note}` : ""
      }`;
      const baseMsgEn = `Session rescheduled to ${dateLabelEn} (${modEn}).${
        note ? `\nNote: ${note}` : ""
      }`;
      const displayMsg = hintLang === "es" ? baseMsgEs : baseMsgEn;

      const traducciones = await buildSesionSanadorTraducciones(
        { recomendaciones_dadas: displayMsg },
        sessionRow,
        hintLang
      );

      // Actualizar la cita en la BD (actualiza automáticamente el calendario interno de Paciente, Cuidador y Sanador)
      await supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .update({
          fecha_sesion: nextFechaIso,
          modalidad: nextModality,
          recomendaciones_dadas: displayMsg,
          traducciones,
        })
        .eq("id", sessionId);

      // Resolver todos los participantes de la célula familiar (Paciente + Cuidador) y el Sanador
      let recipientId = targetUserId;
      let patientId = 0;
      let caregiverId = 0;
      const healerId = Number(sessionRow.sanador_usuario_id || 0);
      if (sessionRow.ficha_paciente_id) {
        const { data: fp } = await supabaseAdmin
          .from("ficha_paciente")
          .select("paciente_usuario_id, cuidador_usuario_id")
          .eq("id", sessionRow.ficha_paciente_id)
          .maybeSingle();
        if (fp?.paciente_usuario_id) {
          patientId = Number(fp.paciente_usuario_id);
          if (!recipientId && patientId !== myId) recipientId = patientId;
        }
        if (fp?.cuidador_usuario_id) {
          caregiverId = Number(fp.cuidador_usuario_id);
          if (!recipientId && caregiverId !== myId) recipientId = caregiverId;
        }
      }
      if (!recipientId && healerId && healerId !== myId) {
        recipientId = healerId;
      }

      const asistenteRol = String(sessionRow.asistente_rol || "paciente")
        .toLowerCase()
        .trim();
      const rescheduleParticipants = resolveSessionParticipantIds({
        asistenteRol,
        patientUserId: patientId,
        caregiverUserId: caregiverId,
        healerUserId: healerId,
      });

      // Sincronizar la nueva fecha en Google Calendar solo para quienes realmente asisten a la sesión
      await syncSessionToGoogleParticipants({
        sessionId,
        participantUserIds: rescheduleParticipants,
        title: prevLoc || "Sesión 1:1 · Love Heals Effect",
        description: displayMsg,
        location: String(sessionRow.enlace_o_lugar || "Love Heals Effect"),
        fecha: nextFechaIso,
        mode: "upsert",
      }).catch(() => {});

      const nowIso = new Date().toISOString();
      const msg: MessengerMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: myId,
        senderName,
        senderRole,
        text: displayMsg,
        idioma_origen: hintLang,
        traducciones: { es: baseMsgEs, en: baseMsgEn },
        bookingCard: {
          sessionId,
          date: nextFechaIso,
          modality: nextModality,
          status: "rescheduled",
        },
        createdAt: nowIso,
      };

      // Enviar mensaje en el chat solo a quienes asisten según `asistente_rol` (paciente, cuidador o ambos)
      const notifyTargets = new Set<number>();
      if (recipientId > 0 && recipientId !== myId) notifyTargets.add(recipientId);
      if (senderRole === "sanador" || senderRole === "admin") {
        if (
          (asistenteRol === "ambos" || asistenteRol === "paciente") &&
          patientId > 0 &&
          patientId !== myId
        ) {
          notifyTargets.add(patientId);
        }
        if (
          (asistenteRol === "ambos" || asistenteRol === "cuidador") &&
          caregiverId > 0 &&
          caregiverId !== myId
        ) {
          notifyTargets.add(caregiverId);
        }
      }

      for (const tId of notifyTargets) {
        const dmKey = buildDmKey(myId, tId);
        const msgCopy: MessengerMessage = {
          ...msg,
          id: `${Date.now()}-${tId}-${Math.random().toString(36).slice(2, 6)}`,
        };
        const { participants: dmParticipants } = await appendMessageToThread({
          threadKey: dmKey,
          participants: [myId, tId],
          message: msgCopy,
          ownerUserId: myId,
        });

        emitChatRealtimeToThread({
          threadKey: dmKey,
          participants: dmParticipants,
          event: {
            type: "chat:message",
            threadKey: dmKey,
            message: msgCopy,
            bookingConfirmed: true,
          },
        });
      }

      return NextResponse.json({ ok: true, fecha_sesion: nextFechaIso });
    }

    // Enviar mensaje normal (DM o Comunidad)
    const targetUserId = Number(body.targetUserId || 0);
    const isCommunity = body.threadKey === COMMUNITY_KEY || targetUserId === 0;
    const threadKey = isCommunity ? COMMUNITY_KEY : buildDmKey(myId, targetUserId);
    const participants = isCommunity ? [] : [myId, targetUserId];

    const text = String(body.text || "").trim();
    const link = String(body.link || "").trim();
    if (!text && !link) {
      return NextResponse.json(
        { ok: false, error: "Escribe un mensaje." },
        { status: 400 }
      );
    }

    const rawMsgText =
      text ||
      (hintLang === "es"
        ? `Enlace compartido: ${link}`
        : `Shared link: ${link}`);
    const msgBi = await buildChatMessageTraducciones(rawMsgText, hintLang);
    const nowIso = new Date().toISOString();

    const newMsg: MessengerMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      senderId: myId,
      senderName,
      senderRole,
      text: rawMsgText,
      idioma_origen: msgBi.idioma_origen,
      traducciones: msgBi.traducciones,
      ...(link ? { link } : {}),
      createdAt: nowIso,
    };

    const { participants: savedParticipants } = await appendMessageToThread({
      threadKey,
      participants,
      message: newMsg,
      ownerUserId: myId,
    });

    emitChatRealtimeToThread({
      threadKey,
      participants: savedParticipants,
      event: {
        type: "chat:message",
        threadKey,
        message: newMsg,
      },
    });

    return NextResponse.json({
      ok: true,
      threadKey,
      message: newMsg,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error al enviar mensaje" },
      { status: 500 }
    );
  }
}
