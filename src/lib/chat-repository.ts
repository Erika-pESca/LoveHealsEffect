/**
 * Repositorio de mensajería para Love Heals Effect.
 * Arquitectura relacional de 2 tablas en Supabase:
 *  - `mensajes_chat_hilos`: cabecera del hilo (thread_key, participants, last_read_by, updated_at)
 *  - `mensajes_chat`: 1 fila por cada mensaje (sin sobreescribir arreglos JSON ni límite fijo)
 * Con respaldo automático a `mensajes_chat_hilos.messages` si aún no se ha ejecutado el SQL de `mensajes_chat`.
 */

import { supabaseAdmin } from "@/lib/supabase";
import type { AppRoleKey } from "@/lib/auth";
import { emitChatRealtimeToThread } from "@/lib/ws-hub";

export const MESSENGER_LEVEL = "__MESSENGER_THREAD__";
export const COMMUNITY_KEY = "community:general";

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
    status: "confirmed" | "pending" | "rescheduled";
    linkOrPlace?: string;
  };
  createdAt: string;
}

export interface ThreadPayload {
  threadKey: string;
  participants: number[];
  messages: MessengerMessage[];
  lastReadBy: Record<string, string>;
  updatedAt: string;
}

function normalizeThread(threadKey: string, raw: any): ThreadPayload {
  return {
    threadKey,
    participants: Array.isArray(raw?.participants)
      ? raw.participants.map(Number).filter((n: number) => n > 0)
      : [],
    messages: Array.isArray(raw?.messages) ? raw.messages : [],
    lastReadBy:
      raw?.lastReadBy && typeof raw.lastReadBy === "object"
        ? raw.lastReadBy
        : raw?.last_read_by && typeof raw.last_read_by === "object"
          ? raw.last_read_by
          : {},
    updatedAt: String(raw?.updatedAt || raw?.updated_at || ""),
  };
}

function mapRowToMessage(row: any): MessengerMessage {
  const tr =
    row?.traducciones && typeof row.traducciones === "object"
      ? row.traducciones
      : undefined;
  return {
    id: String(row.message_uid || row.id),
    senderId: Number(row.sender_id || 0),
    senderName: String(row.sender_name || ""),
    senderRole: (row.sender_role || "paciente") as AppRoleKey,
    text: String(row.texto || ""),
    idioma_origen:
      row.idioma_origen === "en" || row.idioma_origen === "es"
        ? row.idioma_origen
        : undefined,
    traducciones: tr && (tr.es || tr.en) ? tr : undefined,
    ...(row.link ? { link: String(row.link) } : {}),
    ...(row.booking_card && typeof row.booking_card === "object"
      ? { bookingCard: row.booking_card }
      : {}),
    createdAt: String(row.creado_en || new Date().toISOString()),
  };
}

export async function listThreadsForUser(userId: number): Promise<{
  threadsMap: Record<string, ThreadPayload>;
  communityThread: ThreadPayload;
}> {
  const threadsMap: Record<string, ThreadPayload> = {};
  let communityThread: ThreadPayload = {
    threadKey: COMMUNITY_KEY,
    participants: [],
    messages: [],
    lastReadBy: {},
    updatedAt: "",
  };

  // 1. Leer cabeceras de hilos desde `mensajes_chat_hilos`
  const { data: dedicatedRows, error: dedicatedErr } = await supabaseAdmin
    .from("mensajes_chat_hilos")
    .select("id, thread_key, participants, messages, last_read_by, updated_at");

  if (!dedicatedErr && Array.isArray(dedicatedRows)) {
    const relevantKeys: string[] = [COMMUNITY_KEY];
    for (const row of dedicatedRows as any[]) {
      const tk = String(row.thread_key || "").trim();
      if (!tk) continue;
      const parsed = normalizeThread(tk, row);
      if (tk === COMMUNITY_KEY) {
        communityThread = parsed;
      } else if (parsed.participants.includes(userId)) {
        threadsMap[tk] = parsed;
        relevantKeys.push(tk);
      }
    }

    // 2. Cargar mensajes fila por fila desde `mensajes_chat` (si la tabla ya existe)
    const { data: msgRows, error: msgErr } = await supabaseAdmin
      .from("mensajes_chat")
      .select(
        "id, message_uid, thread_key, sender_id, sender_name, sender_role, texto, idioma_origen, traducciones, link, booking_card, creado_en"
      )
      .in("thread_key", relevantKeys)
      .order("creado_en", { ascending: true });

    if (!msgErr && Array.isArray(msgRows)) {
      const byKey = new Map<string, MessengerMessage[]>();
      for (const r of msgRows as any[]) {
        const tk = String(r.thread_key || "").trim();
        if (!tk) continue;
        const arr = byKey.get(tk) || [];
        arr.push(mapRowToMessage(r));
        byKey.set(tk, arr);
      }

      const commRows = byKey.get(COMMUNITY_KEY);
      if (commRows && commRows.length > 0) {
        communityThread.messages = commRows;
      }
      for (const tk of Object.keys(threadsMap)) {
        const dmRows = byKey.get(tk);
        if (dmRows && dmRows.length > 0) {
          threadsMap[tk].messages = dmRows;
        }
      }
    }

    return { threadsMap, communityThread };
  }

  // 3. Respaldo si aún no existiera `mensajes_chat_hilos`
  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, titulo_es, nivel, disponibilidad_horaria")
    .eq("nivel", MESSENGER_LEVEL);

  (Array.isArray(rows) ? rows : []).forEach((row: any) => {
    const raw = row?.disponibilidad_horaria;
    const tk = String(raw?.threadKey || row?.titulo_es || "").trim();
    if (!tk) return;
    const parsed = normalizeThread(tk, raw);
    if (tk === COMMUNITY_KEY) {
      communityThread = parsed;
    } else if (parsed.participants.includes(userId)) {
      threadsMap[tk] = parsed;
    }
  });

  return { threadsMap, communityThread };
}

export async function loadThreadByKey(
  threadKey: string,
  defaultParticipants: number[]
): Promise<{
  fallbackRowId: number | null;
  useDedicatedTable: boolean;
  payload: ThreadPayload;
}> {
  const { data: dedicatedRow, error: dedicatedErr } = await supabaseAdmin
    .from("mensajes_chat_hilos")
    .select("id, thread_key, participants, messages, last_read_by, updated_at")
    .eq("thread_key", threadKey)
    .maybeSingle();

  if (!dedicatedErr) {
    if (dedicatedRow) {
      return {
        fallbackRowId: Number((dedicatedRow as any).id),
        useDedicatedTable: true,
        payload: normalizeThread(threadKey, dedicatedRow),
      };
    }
    return {
      fallbackRowId: null,
      useDedicatedTable: true,
      payload: {
        threadKey,
        participants: defaultParticipants,
        messages: [],
        lastReadBy: {},
        updatedAt: new Date().toISOString(),
      },
    };
  }

  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, titulo_es, nivel, disponibilidad_horaria")
    .eq("nivel", MESSENGER_LEVEL)
    .eq("titulo_es", threadKey)
    .limit(1);

  const existing = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (existing?.disponibilidad_horaria) {
    return {
      fallbackRowId: Number(existing.id),
      useDedicatedTable: false,
      payload: normalizeThread(threadKey, existing.disponibilidad_horaria),
    };
  }

  return {
    fallbackRowId: existing ? Number(existing.id) : null,
    useDedicatedTable: false,
    payload: {
      threadKey,
      participants: defaultParticipants,
      messages: [],
      lastReadBy: {},
      updatedAt: new Date().toISOString(),
    },
  };
}

export async function persistThread(
  fallbackRowId: number | null,
  payload: ThreadPayload,
  ownerUserId: number,
  useDedicatedTable = true
): Promise<void> {
  const cleanPayload: ThreadPayload = {
    ...payload,
    messages: payload.messages.slice(-150),
    updatedAt: new Date().toISOString(),
  };

  if (useDedicatedTable) {
    if (fallbackRowId) {
      const { error } = await supabaseAdmin
        .from("mensajes_chat_hilos")
        .update({
          participants: cleanPayload.participants,
          messages: cleanPayload.messages,
          last_read_by: cleanPayload.lastReadBy,
          updated_at: cleanPayload.updatedAt,
        })
        .eq("id", fallbackRowId);

      if (!error) return;
    } else {
      const { error } = await supabaseAdmin
        .from("mensajes_chat_hilos")
        .insert({
          thread_key: cleanPayload.threadKey,
          participants: cleanPayload.participants,
          messages: cleanPayload.messages,
          last_read_by: cleanPayload.lastReadBy,
          updated_at: cleanPayload.updatedAt,
        });

      if (!error) return;
    }
  }

  if (fallbackRowId && !useDedicatedTable) {
    const { error: updErr } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .update({
        disponibilidad_horaria: cleanPayload,
        estado: "activo",
      })
      .eq("id", fallbackRowId);
    if (updErr) {
      throw new Error(updErr.message || "Error actualizando conversación");
    }
    return;
  }

  const { error: insErr } = await supabaseAdmin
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
    });

  if (insErr) {
    throw new Error(insErr.message || "Error guardando conversación");
  }
}

/**
 * Inserta 1 sola fila en `mensajes_chat` y actualiza únicamente la cabecera en `mensajes_chat_hilos`.
 * Si `mensajes_chat` aún no existe en Supabase, cae automáticamente al respaldo en `mensajes_chat_hilos`.
 */
export async function appendMessageToThread(params: {
  threadKey: string;
  participants: number[];
  message: MessengerMessage;
  ownerUserId: number;
}): Promise<{ participants: number[] }> {
  const { threadKey, message, ownerUserId } = params;
  const nowIso = message.createdAt || new Date().toISOString();
  const { fallbackRowId, useDedicatedTable, payload } = await loadThreadByKey(
    threadKey,
    params.participants
  );

  const mergedParticipants =
    threadKey === COMMUNITY_KEY
      ? []
      : Array.from(
          new Set(
            [...payload.participants, ...params.participants]
              .map(Number)
              .filter((n) => n > 0)
          )
        );
  const nextLastReadBy = {
    ...payload.lastReadBy,
    [String(ownerUserId)]: nowIso,
  };

  if (useDedicatedTable) {
    // 1. Asegurar cabecera en `mensajes_chat_hilos`
    if (fallbackRowId) {
      await supabaseAdmin
        .from("mensajes_chat_hilos")
        .update({
          participants: mergedParticipants,
          last_read_by: nextLastReadBy,
          updated_at: nowIso,
        })
        .eq("id", fallbackRowId);
    } else {
      await supabaseAdmin.from("mensajes_chat_hilos").insert({
        thread_key: threadKey,
        participants: mergedParticipants,
        messages: [],
        last_read_by: nextLastReadBy,
        updated_at: nowIso,
      });
    }

    // 2. Insertar 1 fila por mensaje en `mensajes_chat`
    const { error: msgInsertErr } = await supabaseAdmin
      .from("mensajes_chat")
      .insert({
        message_uid: message.id,
        thread_key: threadKey,
        sender_id: message.senderId || null,
        sender_name: message.senderName,
        sender_role: message.senderRole,
        texto: message.text,
        idioma_origen: message.idioma_origen || "es",
        traducciones: message.traducciones || {},
        link: message.link || "",
        booking_card: message.bookingCard || null,
        creado_en: nowIso,
      });

    if (!msgInsertErr) {
      return { participants: mergedParticipants };
    }
  }

  // Respaldo si aún no han creado `mensajes_chat` en Supabase
  payload.participants = mergedParticipants;
  payload.messages.push(message);
  payload.lastReadBy = nextLastReadBy;
  await persistThread(fallbackRowId, payload, ownerUserId, useDedicatedTable);
  return { participants: mergedParticipants };
}

/**
 * Actualiza únicamente la marca de lectura (`last_read_by`) de un usuario en un hilo.
 */
export async function markThreadRead(params: {
  threadKey: string;
  userId: number;
}): Promise<void> {
  const { threadKey, userId } = params;
  const { fallbackRowId, useDedicatedTable, payload } = await loadThreadByKey(
    threadKey,
    []
  );
  if (fallbackRowId === null && payload.messages.length === 0) return;

  const nowIso = new Date().toISOString();
  const nextLastReadBy = {
    ...payload.lastReadBy,
    [String(userId)]: nowIso,
  };

  if (useDedicatedTable && fallbackRowId !== null) {
    await supabaseAdmin
      .from("mensajes_chat_hilos")
      .update({ last_read_by: nextLastReadBy })
      .eq("id", fallbackRowId);
    return;
  }

  payload.lastReadBy = nextLastReadBy;
  await persistThread(fallbackRowId, payload, userId, useDedicatedTable);
}

/**
 * Envía automáticamente una tarjeta de nueva reserva al chat 1 a 1 (estilo WhatsApp)
 * entre quien agenda (paciente/cuidador) y el sanador, y notifica por WebSocket en 0ms.
 */
export async function notifyBookingInWhatsAppChat(params: {
  sessionId: number;
  requesterUserId: number;
  requesterName: string;
  requesterRole: "paciente" | "cuidador";
  healerUserId: number;
  fechaSesion: string;
  modalidad: string;
  note?: string;
  isReschedule?: boolean;
}) {
  const {
    sessionId,
    requesterUserId,
    requesterName,
    requesterRole,
    healerUserId,
    fechaSesion,
    modalidad,
    note,
    isReschedule,
  } = params;

  if (!sessionId || !requesterUserId || !healerUserId) return;

  const a = Math.min(Number(requesterUserId), Number(healerUserId));
  const b = Math.max(Number(requesterUserId), Number(healerUserId));
  const dmKey = `dm:${a}:${b}`;

  const d = new Date(fechaSesion);
  const dateLabelEs = !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("es-ES", {
        day: "numeric",
        month: "short",
        hour: fechaSesion.includes("T") ? "numeric" : undefined,
        minute: fechaSesion.includes("T") ? "2-digit" : undefined,
      })
    : String(fechaSesion).slice(0, 10);
  const dateLabelEn = !Number.isNaN(d.getTime())
    ? d.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        hour: fechaSesion.includes("T") ? "numeric" : undefined,
        minute: fechaSesion.includes("T") ? "2-digit" : undefined,
      })
    : String(fechaSesion).slice(0, 10);

  const modEs = modalidad === "presencial" ? "Presencial" : "Online";
  const modEn = modalidad === "presencial" ? "In person" : "Online";
  const cleanNote = (note || "").trim();

  const textEs = `${
    isReschedule ? "Reserva reprogramada" : "Nueva solicitud de reserva"
  } (${dateLabelEs} · ${modEs})${cleanNote ? `\nNota: ${cleanNote}` : ""}`;
  const textEn = `${
    isReschedule ? "Booking rescheduled" : "New booking request"
  } (${dateLabelEn} · ${modEn})${cleanNote ? `\nNote: ${cleanNote}` : ""}`;

  const nowIso = new Date().toISOString();
  const msg: MessengerMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderId: requesterUserId,
    senderName:
      requesterName || (requesterRole === "cuidador" ? "Cuidador" : "Paciente"),
    senderRole: requesterRole,
    text: textEn,
    traducciones: { es: textEs, en: textEn },
    bookingCard: {
      sessionId,
      date: fechaSesion,
      modality: modalidad || "online",
      status: "pending",
    },
    createdAt: nowIso,
  };

  const { participants } = await appendMessageToThread({
    threadKey: dmKey,
    participants: [requesterUserId, healerUserId],
    message: msg,
    ownerUserId: requesterUserId,
  });

  emitChatRealtimeToThread({
    threadKey: dmKey,
    participants,
    event: {
      type: "chat:message",
      threadKey: dmKey,
      message: msg,
    },
  });
}
