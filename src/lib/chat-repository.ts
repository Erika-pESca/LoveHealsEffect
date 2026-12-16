/**
 * Repositorio de mensajería para Love Heals Effect usando la tabla dedicada `mensajes_chat_hilos` en Supabase
 * (y respaldo automático si aún no se ha ejecutado el SQL de la tabla en Supabase).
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
    status: "confirmed" | "pending";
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

  // 1. Intentar leer desde la tabla dedicada `mensajes_chat_hilos` en Supabase
  const { data: dedicatedRows, error: dedicatedErr } = await supabaseAdmin
    .from("mensajes_chat_hilos")
    .select("id, thread_key, participants, messages, last_read_by, updated_at");

  if (!dedicatedErr && Array.isArray(dedicatedRows)) {
    for (const row of dedicatedRows as any[]) {
      const tk = String(row.thread_key || "").trim();
      if (!tk) continue;
      const parsed = normalizeThread(tk, row);
      if (tk === COMMUNITY_KEY) {
        communityThread = parsed;
      } else if (parsed.participants.includes(userId)) {
        threadsMap[tk] = parsed;
      }
    }
    return { threadsMap, communityThread };
  }

  // 2. Respaldo si aún no han creado `mensajes_chat_hilos` en el SQL Editor de Supabase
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
): Promise<{ fallbackRowId: number | null; useDedicatedTable: boolean; payload: ThreadPayload }> {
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

  // Respaldo mientras se ejecuta el SQL de creación de tabla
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

  const textEs = `Nueva solicitud de reserva (${dateLabelEs} · ${modEs})${
    cleanNote ? `\nNota: ${cleanNote}` : ""
  }`;
  const textEn = `New booking request (${dateLabelEn} · ${modEn})${
    cleanNote ? `\nNote: ${cleanNote}` : ""
  }`;

  const nowIso = new Date().toISOString();
  const { fallbackRowId, useDedicatedTable, payload } = await loadThreadByKey(
    dmKey,
    [requesterUserId, healerUserId]
  );

  const msg: MessengerMessage = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    senderId: requesterUserId,
    senderName: requesterName || (requesterRole === "cuidador" ? "Cuidador" : "Paciente"),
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

  payload.participants = Array.from(new Set([requesterUserId, healerUserId]));
  payload.messages.push(msg);
  payload.lastReadBy[String(requesterUserId)] = nowIso;

  await persistThread(fallbackRowId, payload, requesterUserId, useDedicatedTable);

  emitChatRealtimeToThread({
    threadKey: dmKey,
    participants: payload.participants,
    event: {
      type: "chat:message",
      threadKey: dmKey,
      message: msg,
    },
  });
}
