import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies, type AppRoleKey } from "@/lib/auth";
import {
  buildChatMessageTraducciones,
  buildSesionSanadorTraducciones,
  resolveHintLocale,
} from "@/lib/registros-bilingues";

export const dynamic = "force-dynamic";

const MESSENGER_LEVEL = "__MESSENGER_THREAD__";
const COMMUNITY_KEY = "community:general";
const VALID_ROLES = new Set<AppRoleKey>([
  "paciente",
  "cuidador",
  "sanador",
  "admin",
]);

export interface MessengerMessage {
  id: string;
  senderId: number;
  senderName: string;
  senderRole: AppRoleKey;
  text: string;
  idioma_origen?: "en" | "es";
  traducciones?: {
    en?: string;
    es?: string;
  };
  link?: string;
  bookingCard?: {
    sessionId: number;
    date: string;
    modality: string;
    status: "confirmed" | "pending";
    linkOrPlace?: string;
  };
  createdAt: string;
}

interface ThreadPayload {
  threadKey: string;
  participants: number[];
  messages: MessengerMessage[];
  lastReadBy: Record<string, string>;
  updatedAt: string;
}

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

export function buildDmKey(userA: number, userB: number): string {
  const a = Math.min(Number(userA), Number(userB));
  const b = Math.max(Number(userA), Number(userB));
  return `dm:${a}:${b}`;
}

function parseThreadRow(row: any): ThreadPayload | null {
  const raw = row?.disponibilidad_horaria;
  if (!raw || typeof raw !== "object") return null;
  const threadKey = String(raw.threadKey || row.titulo_es || "").trim();
  if (!threadKey) return null;
  return {
    threadKey,
    participants: Array.isArray(raw.participants)
      ? raw.participants.map(Number).filter((n: number) => n > 0)
      : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    lastReadBy:
      raw.lastReadBy && typeof raw.lastReadBy === "object"
        ? raw.lastReadBy
        : {},
    updatedAt: String(raw.updatedAt || ""),
  };
}

async function getOrCreateThread(
  threadKey: string,
  participants: number[]
): Promise<{ rowId: number | null; payload: ThreadPayload }> {
  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, titulo_es, nivel, disponibilidad_horaria")
    .eq("nivel", MESSENGER_LEVEL)
    .eq("titulo_es", threadKey)
    .limit(1);

  const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (existing) {
    const parsed = parseThreadRow(existing);
    if (parsed) {
      return { rowId: Number(existing.id), payload: parsed };
    }
  }

  return {
    rowId: existing ? Number(existing.id) : null,
    payload: {
      threadKey,
      participants,
      messages: [],
      lastReadBy: {},
      updatedAt: new Date().toISOString(),
    },
  };
}

async function saveThread(
  rowId: number | null,
  payload: ThreadPayload,
  ownerUserId: number
) {
  const cleanPayload: ThreadPayload = {
    ...payload,
    messages: payload.messages.slice(-120),
    updatedAt: new Date().toISOString(),
  };

  if (rowId) {
    const { error: updErr } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .update({
        disponibilidad_horaria: cleanPayload,
        estado: "activo",
      })
      .eq("id", rowId);
    if (updErr) {
      throw new Error(updErr.message || "Error actualizando conversación");
    }
    return rowId;
  }

  const { data: inserted, error: insErr } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .insert({
      sanador_usuario_id: ownerUserId,
      tipo_registro: "contenido",
      tipo_contenido: "guia_autocuidado",
      titulo_es: cleanPayload.threadKey,
      titulo_en: cleanPayload.threadKey,
      descripcion_es: "Conversación interna Love Heals Effect",
      descripcion_en: "Love Heals Effect internal chat",
      nivel: MESSENGER_LEVEL,
      publico_objetivo: "ambos",
      es_gratuito: true,
      costo_usd: 0,
      disponibilidad_horaria: cleanPayload,
      estado: "activo",
    })
    .select("id")
    .maybeSingle();

  if (insErr) {
    throw new Error(insErr.message || "Error guardando conversación");
  }

  return inserted?.id ? Number(inserted.id) : null;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const auth = resolveAuth(req, searchParams.get("rol"));
  if (!auth) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  const myId = Number(auth.userId);

  const [usersRes, fichasPacRes, fichasCuiRes, contentsRes, threadsRes, sessionsRes] =
    await Promise.all([
      supabaseAdmin
        .from("usuarios")
        .select("id, nombre, rol, estado, idioma_preferido")
        .neq("estado", "inactivo"),
      supabaseAdmin
        .from("ficha_paciente")
        .select("id, usuario_id, nombre_paciente, etapa_actual, bienestar_diario"),
      supabaseAdmin
        .from("ficha_cuidador")
        .select("id, usuario_id, ficha_paciente_id, relacion_con_paciente"),
      supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, sanador_usuario_id, especialidad, nivel, disponibilidad_horaria")
        .in("nivel", ["__PERFIL_SANADOR__", MESSENGER_LEVEL]),
      supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, titulo_es, nivel, disponibilidad_horaria")
        .eq("nivel", MESSENGER_LEVEL),
      supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select(
          "id, ficha_paciente_id, sanador_usuario_id, fecha_sesion, modalidad, estado_cita, enlace_o_lugar, recomendaciones_dadas, transcripcion_o_notas"
        )
        .neq("estado_cita", "cancelada"),
    ]);

  const allUsers = Array.isArray(usersRes.data) ? usersRes.data : [];
  const fichasPac = Array.isArray(fichasPacRes.data) ? fichasPacRes.data : [];
  const fichasCui = Array.isArray(fichasCuiRes.data) ? fichasCuiRes.data : [];
  const allContents = Array.isArray(contentsRes.data) ? contentsRes.data : [];
  const threadRows = Array.isArray(threadsRes.data) ? threadsRes.data : [];
  const allSessions = Array.isArray(sessionsRes.data) ? sessionsRes.data : [];

  const healerSpecMap = new Map<number, string>();
  const healerAvatarMap = new Map<number, string>();
  allContents.forEach((c: any) => {
    if (c.nivel === "__PERFIL_SANADOR__" && c.sanador_usuario_id) {
      const uid = Number(c.sanador_usuario_id);
      if (c.especialidad) healerSpecMap.set(uid, String(c.especialidad));
      const av = c.disponibilidad_horaria?.avatar_url;
      if (av) healerAvatarMap.set(uid, String(av));
    }
  });

  const patientAvatarMap = new Map<number, string>();
  const userFichaMap = new Map<number, number>();
  const fichaOwnerMap = new Map<number, number>();
  fichasPac.forEach((f: any) => {
    const uid = Number(f.usuario_id);
    const fid = Number(f.id);
    if (uid && fid) {
      userFichaMap.set(uid, fid);
      fichaOwnerMap.set(fid, uid);
    }
    const av = f.bienestar_diario?._profile_avatar;
    if (uid && av) patientAvatarMap.set(uid, String(av));
  });
  fichasCui.forEach((c: any) => {
    const uid = Number(c.usuario_id);
    const fid = Number(c.ficha_paciente_id);
    if (uid && fid && !userFichaMap.has(uid)) {
      userFichaMap.set(uid, fid);
    }
  });

  const meRow = allUsers.find((u: any) => Number(u.id) === myId) || {
    id: myId,
    nombre: auth.nombre || "Usuario",
    rol: auth.rol,
  };

  const contacts = allUsers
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

  // Hilos del usuario + hilo comunitario
  const threadsMap: Record<string, ThreadPayload> = {};
  let communityThread: ThreadPayload = {
    threadKey: COMMUNITY_KEY,
    participants: [],
    messages: [],
    lastReadBy: {},
    updatedAt: "",
  };

  threadRows.forEach((row: any) => {
    const parsed = parseThreadRow(row);
    if (!parsed) return;
    if (parsed.threadKey === COMMUNITY_KEY) {
      communityThread = parsed;
      return;
    }
    if (parsed.participants.includes(myId)) {
      threadsMap[parsed.threadKey] = parsed;
    }
  });

  // Citas relacionadas con el usuario actual para mostrar tarjetas de reserva/confirmación dentro del chat
  const bookingsByUserId: Record<number, any[]> = {};
  const myFichaId = userFichaMap.get(myId);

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
      if (patientUid) {
        if (!bookingsByUserId[patientUid]) bookingsByUserId[patientUid] = [];
        bookingsByUserId[patientUid].push(item);
      }
    } else if (
      (auth.rol === "paciente" || auth.rol === "cuidador") &&
      myFichaId &&
      Number(s.ficha_paciente_id) === myFichaId
    ) {
      if (healerId) {
        if (!bookingsByUserId[healerId]) bookingsByUserId[healerId] = [];
        bookingsByUserId[healerId].push(item);
      }
    }
  });

  // Contar no leídos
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
    threads: threadsMap,
    communityThread,
    bookingsByUserId,
    unreadByThread,
    unreadTotal,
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
      const { rowId, payload } = await getOrCreateThread(threadKey, []);
      if (rowId) {
        payload.lastReadBy[String(myId)] = new Date().toISOString();
        await saveThread(rowId, payload, myId);
      }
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

      // Registrar también en el hilo DM de Messenger para trazabilidad total
      let recipientId = targetUserId;
      if (!recipientId && sessionRow.ficha_paciente_id) {
        const { data: fp } = await supabaseAdmin
          .from("ficha_paciente")
          .select("usuario_id")
          .eq("id", sessionRow.ficha_paciente_id)
          .maybeSingle();
        if (fp?.usuario_id) recipientId = Number(fp.usuario_id);
      }

      if (recipientId > 0) {
        const dmKey = buildDmKey(myId, recipientId);
        const { rowId, payload } = await getOrCreateThread(dmKey, [myId, recipientId]);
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
        payload.participants = Array.from(new Set([myId, recipientId]));
        payload.messages.push(msg);
        payload.lastReadBy[String(myId)] = nowIso;
        await saveThread(rowId, payload, myId);
      }

      return NextResponse.json({ ok: true });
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

    const { rowId, payload } = await getOrCreateThread(threadKey, participants);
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

    if (!isCommunity) {
      payload.participants = Array.from(new Set([myId, targetUserId]));
    }
    payload.messages.push(newMsg);
    payload.lastReadBy[String(myId)] = nowIso;

    await saveThread(rowId, payload, myId);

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
