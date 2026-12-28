import crypto from "crypto";
import fs from "fs";
import path from "path";
import { supabaseAdmin } from "@/lib/supabase";
import type { AppRoleKey } from "@/lib/auth";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_ENDPOINT =
  "https://www.googleapis.com/oauth2/v2/userinfo";
const GOOGLE_CALENDAR_API =
  "https://www.googleapis.com/calendar/v3/calendars/primary/events";

const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  "love-heals-effect-default-secret-change-in-production-2026";

function readDotEnvKey(key: string): string {
  if (process.env.NODE_ENV !== "production") {
    try {
      const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
      const m = raw.match(new RegExp(`^${key}=(.+)$`, "m"));
      if (m && m[1].trim()) {
        return m[1].trim().replace(/^["']|["']$/g, "");
      }
    } catch {
      // fallback a process.env
    }
  }
  const fromEnv = (process.env[key] || "").trim();
  if (fromEnv) return fromEnv;
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const m = raw.match(new RegExp(`^${key}=(.+)$`, "m"));
    return m ? m[1].trim().replace(/^["']|["']$/g, "") : "";
  } catch {
    return "";
  }
}

export function getGoogleCalendarOAuthConfig() {
  const clientId = readDotEnvKey("GOOGLE_CLIENT_ID");
  const clientSecret = readDotEnvKey("GOOGLE_CLIENT_SECRET");
  return {
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export function resolveRequestOrigin(reqUrl: string, headers: Headers): string {
  const rawHost = (
    headers.get("x-forwarded-host") ||
    headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();

  if (rawHost) {
    if (rawHost.startsWith("localhost") || rawHost.startsWith("127.0.0.1")) {
      const normalizedLocal = rawHost.replace(/^127\.0\.0\.1/, "localhost");
      return `http://${normalizedLocal}`;
    }
    const rawProto = (headers.get("x-forwarded-proto") || "https")
      .split(",")[0]
      .trim();
    return `${rawProto || "https"}://${rawHost}`;
  }

  try {
    return new URL(reqUrl).origin;
  } catch {
    return (
      readDotEnvKey("NEXT_PUBLIC_APP_URL") || "https://lovehealseffect.vercel.app"
    );
  }
}

export interface GoogleOAuthState {
  userId: number;
  rol: AppRoleKey;
  returnTo: string;
  exp: number;
}

export function signGoogleOAuthState(
  payload: Omit<GoogleOAuthState, "exp">
): string {
  const full: GoogleOAuthState = {
    ...payload,
    exp: Date.now() + 15 * 60 * 1000,
  };
  const b64 = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(b64)
    .digest("base64url");
  return `${b64}.${sig}`;
}

export function verifyGoogleOAuthState(
  token: string
): GoogleOAuthState | null {
  try {
    const [b64, sig] = token.split(".");
    if (!b64 || !sig) return null;
    const expected = crypto
      .createHmac("sha256", AUTH_SECRET)
      .update(b64)
      .digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    const parsed = JSON.parse(
      Buffer.from(b64, "base64url").toString("utf8")
    ) as GoogleOAuthState;
    if (!parsed.userId || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildGoogleCalendarAuthUrl(params: {
  origin: string;
  state: string;
}): string {
  const { clientId } = getGoogleCalendarOAuthConfig();
  const redirectUri = `${params.origin}/api/google-calendar/callback`;
  const qs = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: CALENDAR_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: params.state,
  });
  return `${GOOGLE_AUTH_ENDPOINT}?${qs.toString()}`;
}

export interface GoogleCachedEvent {
  id: string;
  titulo: string;
  fecha: string; // YYYY-MM-DD
  hora: string;
  lugar: string;
  notas: string;
  allDay?: boolean;
  htmlLink?: string;
}

export type PilotApprovalStatus = "none" | "requested" | "approved";

export interface GoogleCalendarConnectionData {
  connected: boolean;
  userId: number;
  rol: AppRoleKey;
  googleEmail?: string;
  pilotStatus?: PilotApprovalStatus;
  requestedEmail?: string;
  requestedAt?: string;
  approvedAt?: string;
  refreshToken?: string;
  accessToken?: string;
  expiresAt?: number;
  shareWithCell?: boolean;
  dismissedPrompt?: boolean;
  calendarTimeZone?: string;
  lastSyncAt?: string;
  lastSyncError?: string;
  cachedEvents?: GoogleCachedEvent[];
  /** Mapa sessionId -> googleEventId en el calendario de este usuario */
  syncedSessions?: Record<string, string>;
}

export interface GoogleCalendarGlobalConfig {
  pilotMode: boolean;
}

export interface AdminGoogleCalendarUserEntry {
  userId: number;
  nombre: string;
  correoPlataforma: string;
  googleEmail: string;
  rol: AppRoleKey;
  pilotStatus: PilotApprovalStatus;
  connected: boolean;
  requestedAt: string;
  approvedAt: string;
  lastSyncAt: string;
}

const GCAL_MARKER_LEVEL = "__GOOGLE_CALENDAR__";
const GCAL_CONFIG_LEVEL = "__GOOGLE_CALENDAR_CFG__";
const GCAL_CONFIG_TITLE = "gcal_global_config";

export function isInternalGoogleCalendarRow(row: any): boolean {
  const lvl = String(row?.nivel || "");
  return lvl === GCAL_MARKER_LEVEL || lvl === GCAL_CONFIG_LEVEL;
}

function gcalRowTitle(userId: number) {
  return `gcal_user_${userId}`;
}

export async function getGoogleCalendarGlobalConfig(): Promise<GoogleCalendarGlobalConfig> {
  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, disponibilidad_horaria")
    .eq("nivel", GCAL_CONFIG_LEVEL)
    .eq("titulo_es", GCAL_CONFIG_TITLE)
    .limit(1);

  const raw = (rows?.[0]?.disponibilidad_horaria || {}) as Partial<GoogleCalendarGlobalConfig>;
  return {
    pilotMode: raw.pilotMode !== false,
  };
}

export async function saveGoogleCalendarGlobalConfig(
  patch: Partial<GoogleCalendarGlobalConfig>,
  actorUserId?: number
): Promise<GoogleCalendarGlobalConfig> {
  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, sanador_usuario_id, disponibilidad_horaria")
    .eq("nivel", GCAL_CONFIG_LEVEL)
    .eq("titulo_es", GCAL_CONFIG_TITLE)
    .limit(1);

  const existing = rows?.[0];
  const currentRaw = (existing?.disponibilidad_horaria || {}) as Partial<GoogleCalendarGlobalConfig>;
  const nextCfg: GoogleCalendarGlobalConfig = {
    pilotMode:
      typeof patch.pilotMode === "boolean"
        ? patch.pilotMode
        : currentRaw.pilotMode !== false,
  };

  let ownerId = Number(actorUserId || existing?.sanador_usuario_id || 0);
  if (!ownerId) {
    const { data: anyUser } = await supabaseAdmin
      .from("usuarios")
      .select("id")
      .limit(1);
    ownerId = Number(anyUser?.[0]?.id || 1);
  }

  const payload = {
    sanador_usuario_id: ownerId,
    tipo_registro: "contenido",
    tipo_contenido: "guia_autocuidado",
    titulo_es: GCAL_CONFIG_TITLE,
    titulo_en: GCAL_CONFIG_TITLE,
    descripcion_es: "Configuración global Google Calendar",
    descripcion_en: "Google Calendar global config",
    nivel: GCAL_CONFIG_LEVEL,
    publico_objetivo: "ambos",
    es_gratuito: true,
    costo_usd: 0,
    estado: "activo",
    disponibilidad_horaria: nextCfg,
  };

  if (existing?.id) {
    await supabaseAdmin
      .from("sanadores_y_contenidos")
      .update(payload)
      .eq("id", existing.id);
  } else {
    await supabaseAdmin.from("sanadores_y_contenidos").insert(payload);
  }

  return nextCfg;
}

export async function getUserGoogleConnection(
  userId: number
): Promise<{ rowId: number | null; data: GoogleCalendarConnectionData }> {
  const { data: rows } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("id, disponibilidad_horaria")
    .eq("nivel", GCAL_MARKER_LEVEL)
    .eq("titulo_es", gcalRowTitle(userId))
    .limit(1);

  const row = rows?.[0];
  const raw = (row?.disponibilidad_horaria || {}) as Partial<GoogleCalendarConnectionData>;
  const hasValidAccess =
    Boolean(raw.accessToken) && Number(raw.expiresAt || 0) > Date.now();
  const isConnected = Boolean(
    raw.connected && (raw.refreshToken || hasValidAccess)
  );
  const rawPilot: PilotApprovalStatus =
    raw.pilotStatus === "approved"
      ? "approved"
      : raw.pilotStatus === "requested" || isConnected
        ? "requested"
        : "none";

  return {
    rowId: row?.id ?? null,
    data: {
      connected: isConnected,
      userId,
      rol: (raw.rol as AppRoleKey) || "paciente",
      googleEmail: raw.googleEmail || "",
      pilotStatus: rawPilot,
      requestedEmail: raw.requestedEmail || raw.googleEmail || "",
      requestedAt: raw.requestedAt || "",
      approvedAt: raw.approvedAt || "",
      refreshToken: raw.refreshToken || "",
      accessToken: raw.accessToken || "",
      expiresAt: Number(raw.expiresAt || 0),
      shareWithCell: raw.shareWithCell !== false,
      dismissedPrompt: Boolean(raw.dismissedPrompt),
      calendarTimeZone: raw.calendarTimeZone || "",
      lastSyncAt: raw.lastSyncAt || "",
      lastSyncError: raw.lastSyncError || "",
      cachedEvents: Array.isArray(raw.cachedEvents) ? raw.cachedEvents : [],
      syncedSessions:
        raw.syncedSessions && typeof raw.syncedSessions === "object"
          ? raw.syncedSessions
          : {},
    },
  };
}

export async function listAllGoogleCalendarConnections(): Promise<{
  pilotMode: boolean;
  maxSlots: number;
  usedSlots: number;
  pendingCount: number;
  connectedCount: number;
  items: AdminGoogleCalendarUserEntry[];
  availableUsers: Array<{
    id: number;
    nombre: string;
    correo: string;
    rol: AppRoleKey;
  }>;
}> {
  const [cfg, gcalRowsRes, usersRes] = await Promise.all([
    getGoogleCalendarGlobalConfig(),
    supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, sanador_usuario_id, titulo_es, disponibilidad_horaria")
      .eq("nivel", GCAL_MARKER_LEVEL),
    supabaseAdmin
      .from("usuarios")
      .select("id, nombre, correo, rol, estado")
      .order("id", { ascending: false }),
  ]);

  const users = Array.isArray(usersRes.data) ? usersRes.data : [];
  const userById = new Map<number, any>();
  users.forEach((u) => {
    if (u?.id) userById.set(Number(u.id), u);
  });

  const gcalRows = Array.isArray(gcalRowsRes.data) ? gcalRowsRes.data : [];
  const trackedUserIds = new Set<number>();
  const items: AdminGoogleCalendarUserEntry[] = [];

  for (const row of gcalRows) {
    const raw = (row?.disponibilidad_horaria || {}) as Partial<GoogleCalendarConnectionData>;
    const uid = Number(raw.userId || row?.sanador_usuario_id || 0);
    if (!uid) continue;
    const u = userById.get(uid);
    const isConnected = Boolean(raw.connected && raw.refreshToken);
    const pilotStatus: PilotApprovalStatus =
      raw.pilotStatus === "approved"
        ? "approved"
        : raw.pilotStatus === "requested" || isConnected
          ? "requested"
          : "none";

    // Solo mostrar en la lista de Admin a quienes solicitaron, están aprobados o ya conectaron
    if (pilotStatus === "none" && !isConnected) continue;

    trackedUserIds.add(uid);
    const emailCandidate = (
      raw.googleEmail ||
      raw.requestedEmail ||
      u?.correo ||
      ""
    )
      .trim()
      .toLowerCase();

    items.push({
      userId: uid,
      nombre: u?.nombre || `Usuario #${uid}`,
      correoPlataforma: u?.correo || "",
      googleEmail: emailCandidate,
      rol: ((u?.rol || raw.rol || "paciente") as AppRoleKey),
      pilotStatus,
      connected: isConnected,
      requestedAt: raw.requestedAt || "",
      approvedAt: raw.approvedAt || "",
      lastSyncAt: raw.lastSyncAt || "",
    });
  }

  // Ordenar: 1) Pendientes de agregar ('requested'), 2) Habilitados ('approved'), 3) Conectados ('connected')
  const rank = (it: AdminGoogleCalendarUserEntry) => {
    if (!it.connected && it.pilotStatus === "requested") return 0;
    if (!it.connected && it.pilotStatus === "approved") return 1;
    return 2;
  };
  items.sort((a, b) => {
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return (b.requestedAt || b.approvedAt || "").localeCompare(
      a.requestedAt || a.approvedAt || ""
    );
  });

  const approvedEmails = new Set<string>();
  let pendingCount = 0;
  let connectedCount = 0;
  for (const it of items) {
    if (!it.connected && it.pilotStatus === "requested") {
      pendingCount += 1;
    }
    if (it.connected) {
      connectedCount += 1;
    }
    if ((it.pilotStatus === "approved" || it.connected) && it.googleEmail) {
      approvedEmails.add(it.googleEmail.toLowerCase());
    }
  }

  const availableUsers = users
    .filter((u) => !trackedUserIds.has(Number(u.id)) && u.correo)
    .map((u) => ({
      id: Number(u.id),
      nombre: String(u.nombre || ""),
      correo: String(u.correo || ""),
      rol: (u.rol || "paciente") as AppRoleKey,
    }));

  return {
    pilotMode: cfg.pilotMode,
    maxSlots: 100,
    usedSlots: approvedEmails.size,
    pendingCount,
    connectedCount,
    items,
    availableUsers,
  };
}

export async function saveUserGoogleConnection(
  userId: number,
  rol: AppRoleKey,
  patch: Partial<GoogleCalendarConnectionData>
): Promise<GoogleCalendarConnectionData> {
  const current = await getUserGoogleConnection(userId);
  const nextData: GoogleCalendarConnectionData = {
    ...current.data,
    ...patch,
    userId,
    rol,
  };

  const payload = {
    sanador_usuario_id: userId,
    tipo_registro: "contenido",
    tipo_contenido: "guia_autocuidado",
    titulo_es: gcalRowTitle(userId),
    titulo_en: gcalRowTitle(userId),
    descripcion_es: `Google Calendar (${nextData.googleEmail || "no conectado"})`,
    descripcion_en: `Google Calendar (${nextData.googleEmail || "disconnected"})`,
    nivel: GCAL_MARKER_LEVEL,
    publico_objetivo: "ambos",
    es_gratuito: true,
    costo_usd: 0,
    estado: "activo",
    disponibilidad_horaria: nextData,
  };

  if (current.rowId) {
    await supabaseAdmin
      .from("sanadores_y_contenidos")
      .update(payload)
      .eq("id", current.rowId);
  } else {
    await supabaseAdmin.from("sanadores_y_contenidos").insert(payload);
  }

  return nextData;
}

export async function exchangeGoogleCodeForTokens(params: {
  code: string;
  origin: string;
}): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  email: string;
}> {
  const { clientId, clientSecret } = getGoogleCalendarOAuthConfig();
  const redirectUri = `${params.origin}/api/google-calendar/callback`;

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: params.code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(
      json?.error_description || json?.error || "Google rechazó la autorización."
    );
  }

  let email = "";
  try {
    const uRes = await fetch(GOOGLE_USERINFO_ENDPOINT, {
      headers: { Authorization: `Bearer ${json.access_token}` },
    });
    if (uRes.ok) {
      const uJson = await uRes.json();
      email = String(uJson.email || "");
    }
  } catch {
    // ignore
  }

  return {
    accessToken: String(json.access_token),
    refreshToken: String(json.refresh_token || ""),
    expiresIn: Number(json.expires_in || 3500),
    email,
  };
}

async function getValidAccessToken(userId: number): Promise<{
  accessToken: string;
  conn: GoogleCalendarConnectionData;
} | null> {
  const { data: conn } = await getUserGoogleConnection(userId);
  if (!conn.connected) return null;

  if (conn.accessToken && conn.expiresAt && Date.now() < conn.expiresAt - 60_000) {
    return { accessToken: conn.accessToken, conn };
  }

  if (!conn.refreshToken) return null;

  const { clientId, clientSecret } = getGoogleCalendarOAuthConfig();
  if (!clientId || !clientSecret) return null;

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: conn.refreshToken,
      grant_type: "refresh_token",
    }),
  });

  const json = await res.json();
  if (!res.ok || !json.access_token) {
    const expiredOrRevoked =
      json?.error === "invalid_grant" || res.status === 400 || res.status === 401;
    await saveUserGoogleConnection(userId, conn.rol, {
      ...(expiredOrRevoked
        ? { connected: false, accessToken: "", refreshToken: "" }
        : {}),
      lastSyncError:
        json?.error_description ||
        "La autorización de Google caducó. Vuelve a conectar tu cuenta.",
    });
    return null;
  }

  const expiresAt = Date.now() + Number(json.expires_in || 3500) * 1000;
  const updated = await saveUserGoogleConnection(userId, conn.rol, {
    accessToken: String(json.access_token),
    expiresAt,
    lastSyncError: "",
  });

  return { accessToken: String(json.access_token), conn: updated };
}

function parseGoogleDateToLocal(ev: any): {
  fecha: string;
  hora: string;
  allDay: boolean;
} {
  if (ev?.start?.date) {
    return {
      fecha: String(ev.start.date).slice(0, 10),
      hora: "Todo el día",
      allDay: true,
    };
  }
  const dt = String(ev?.start?.dateTime || "");
  if (!dt) {
    return { fecha: new Date().toLocaleDateString("en-CA"), hora: "09:00 AM", allDay: false };
  }
  const d = new Date(dt);
  if (Number.isNaN(d.getTime())) {
    return { fecha: dt.slice(0, 10), hora: "09:00 AM", allDay: false };
  }
  const fecha = d.toLocaleDateString("en-CA");
  const hora = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return { fecha, hora, allDay: false };
}

/**
 * Trae eventos de Google Calendar del usuario (últimos 14 días + próximos 90 días)
 * y los sincroniza con su ficha (Paciente/Cuidador) o caché de agenda (Sanador/Admin).
 */
export async function syncGoogleCalendarForUser(
  userId: number,
  rolOverride?: AppRoleKey
): Promise<{
  ok: boolean;
  importedCount: number;
  events: GoogleCachedEvent[];
  error?: string;
}> {
  const auth = await getValidAccessToken(userId);
  if (!auth) {
    return {
      ok: false,
      importedCount: 0,
      events: [],
      error: "Google Calendar no está conectado o su sesión caducó.",
    };
  }

  const rol = rolOverride || auth.conn.rol;
  const now = new Date();
  const minDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const maxDate = new Date(now.getTime() + 120 * 24 * 60 * 60 * 1000);
  const minDayStr = minDate.toLocaleDateString("en-CA");

  const qs = new URLSearchParams({
    timeMin: minDate.toISOString(),
    timeMax: maxDate.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
    maxResults: "150",
  });

  const res = await fetch(`${GOOGLE_CALENDAR_API}?${qs.toString()}`, {
    headers: { Authorization: `Bearer ${auth.accessToken}` },
  });

  const json = await res.json();
  if (!res.ok) {
    const errMsg = json?.error?.message || "No se pudo leer Google Calendar.";
    await saveUserGoogleConnection(userId, rol, { lastSyncError: errMsg });
    return { ok: false, importedCount: 0, events: [], error: errMsg };
  }

  const detectedTimeZone =
    String(json?.timeZone || "").trim() ||
    auth.conn.calendarTimeZone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "America/Bogota";

  if (detectedTimeZone !== auth.conn.calendarTimeZone) {
    await saveUserGoogleConnection(userId, rol, {
      calendarTimeZone: detectedTimeZone,
    });
  }

  const rawItems = Array.isArray(json.items) ? json.items : [];
  const externalItems = rawItems.filter(
    (ev: any) =>
      ev?.status !== "cancelled" &&
      ev?.extendedProperties?.private?.lheSource !== "love-heals-effect"
  );

  const cachedEvents: GoogleCachedEvent[] = externalItems.map((ev: any) => {
    const parsed = parseGoogleDateToLocal(ev);
    return {
      id: String(ev.id),
      titulo: String(ev.summary || "Evento en Google Calendar"),
      fecha: parsed.fecha,
      hora: parsed.hora,
      lugar: String(ev.location || ev.hangoutLink || "Google Calendar"),
      notas: String(ev.description || "").slice(0, 320),
      allDay: parsed.allDay,
      htmlLink: String(ev.htmlLink || ""),
    };
  });

  let fichaIdForSessions: number | null = null;

  // Si es Paciente o Cuidador, sincronizar también en ficha_paciente.citas_medicas (ambas vías)
  if (rol === "paciente" || rol === "cuidador") {
    const col = rol === "paciente" ? "paciente_usuario_id" : "cuidador_usuario_id";
    const { data: ficha } = await supabaseAdmin
      .from("ficha_paciente")
      .select("id, citas_medicas")
      .eq(col, userId)
      .maybeSingle();

    if (ficha) {
      fichaIdForSessions = Number(ficha.id);
      const existingList = Array.isArray(ficha.citas_medicas)
        ? ficha.citas_medicas
        : [];

      const existingAttendanceByGcalId = new Map<string, string>();
      existingList.forEach((c: any) => {
        if (c?.gcalId && c?.asistencia) {
          existingAttendanceByGcalId.set(String(c.gcalId), String(c.asistencia));
        }
      });

      const keptOthers = existingList.filter(
        (c: any) =>
          !(
            c?.source === "google" &&
            Number(c?.gcalOwnerId || 0) === Number(userId)
          )
      );

      // Enviar a Google Calendar las citas manuales de Love Heals que aún no estén en Google para este usuario
      for (const appt of keptOthers) {
        if (appt?.source === "google") continue;
        const apptDay = String(appt?.fecha || "").slice(0, 10);
        if (apptDay && apptDay < minDayStr) continue;
        const mapObj =
          appt?.gcalEventMap && typeof appt.gcalEventMap === "object"
            ? { ...appt.gcalEventMap }
            : {};
        if (!mapObj[String(userId)]) {
          const createdGcalId = await upsertGoogleCalendarEventForUser({
            userId,
            title: appt.titulo || "Cita médica · Love Heals Effect",
            description: [
              appt.medico ? `Médico: ${appt.medico}` : "",
              appt.notas || "",
            ]
              .filter(Boolean)
              .join("\n"),
            location: appt.lugar || "Love Heals Effect",
            fecha: appt.fecha,
            hora: appt.hora,
            timeZoneOverride: detectedTimeZone,
          });
          if (createdGcalId) {
            mapObj[String(userId)] = createdGcalId;
            appt.gcalEventMap = mapObj;
          }
        }
      }

      const importedAppts = cachedEvents.map((ev) => ({
        id: `gcal-${userId}-${ev.id}`,
        gcalId: ev.id,
        gcalOwnerId: userId,
        gcalPrivate: auth.conn.shareWithCell === false,
        gcalHtmlLink: ev.htmlLink || "",
        source: "google",
        titulo: ev.titulo,
        fecha: ev.fecha,
        hora: ev.hora,
        lugar: ev.lugar,
        medico: "Google Calendar",
        notas: ev.notas,
        asistencia: existingAttendanceByGcalId.get(ev.id) || undefined,
      }));

      await supabaseAdmin
        .from("ficha_paciente")
        .update({ citas_medicas: [...keptOthers, ...importedAppts] })
        .eq("id", ficha.id);
    }
  }

  // Enviar también sesiones activas con Sanadores / Círculos que aún no estén en Google Calendar
  const syncedSessions = { ...(auth.conn.syncedSessions || {}) };
  let sessionsQuery = supabaseAdmin
    .from("citas_y_bitacora_sanador")
    .select("id, fecha_sesion, modalidad, enlace_o_lugar, estado_cita, asistente_rol")
    .neq("estado_cita", "cancelada");

  if (rol === "sanador") {
    sessionsQuery = sessionsQuery.eq("sanador_usuario_id", userId);
  } else if (fichaIdForSessions) {
    sessionsQuery = sessionsQuery.eq("ficha_paciente_id", fichaIdForSessions);
  } else {
    sessionsQuery = null as any;
  }

  if (sessionsQuery) {
    const { data: activeSessions } = await sessionsQuery;
    for (const s of activeSessions || []) {
      const aRol = String((s as any).asistente_rol || "paciente").toLowerCase();
      if (rol === "paciente" && aRol === "cuidador") continue;
      if (rol === "cuidador" && aRol === "paciente") continue;
      const sKey = String(s.id);
      const sDay = String((s as any).fecha_sesion || "").slice(0, 10);
      if (syncedSessions[sKey] || (sDay && sDay < minDayStr)) continue;
      const gId = await upsertGoogleCalendarEventForUser({
        userId,
        title:
          String((s as any).enlace_o_lugar || "Sesión Love Heals Effect")
            .replace(/^\[CONFIRMADA\]\s*/i, "")
            .split(" | ")[0] || "Sesión Love Heals Effect",
        description: `Modalidad: ${s.modalidad || "online"}`,
        location: (s as any).enlace_o_lugar || "Love Heals Effect",
        fecha: String((s as any).fecha_sesion || ""),
        timeZoneOverride: detectedTimeZone,
      });
      if (gId) {
        syncedSessions[sKey] = gId;
      }
    }
  }

  await saveUserGoogleConnection(userId, rol, {
    calendarTimeZone: detectedTimeZone,
    syncedSessions,
    lastSyncAt: new Date().toISOString(),
    lastSyncError: "",
    cachedEvents,
  });

  return {
    ok: true,
    importedCount: cachedEvents.length,
    events: cachedEvents,
  };
}

/**
 * Convierte fecha ("YYYY-MM-DD" o ISO) + hora ("09:00 AM" / "14:30") en rango start/end ISO.
 */
function buildStartEndIso(fechaRaw: string, horaRaw?: string, durationMin = 60) {
  const fechaStr = String(fechaRaw || "").trim();
  // Si ya trae hora ISO completa
  if (fechaStr.includes("T") && fechaStr.length >= 16) {
    const start = new Date(fechaStr);
    if (!Number.isNaN(start.getTime())) {
      const end = new Date(start.getTime() + durationMin * 60 * 1000);
      return { startIso: start.toISOString(), endIso: end.toISOString() };
    }
  }

  const day = fechaStr.slice(0, 10) || new Date().toLocaleDateString("en-CA");
  let hours = 9;
  let minutes = 0;

  const hMatch = String(horaRaw || "").match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
  if (hMatch) {
    hours = Number(hMatch[1]);
    minutes = Number(hMatch[2]);
    const mer = (hMatch[3] || "").toLowerCase();
    if (mer === "pm" && hours < 12) hours += 12;
    if (mer === "am" && hours === 12) hours = 0;
  }

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  // Usamos formato local sin Z + timeZone Pacific/Honolulu o America/Bogota según corresponda,
  // o ISO directo si viene con offset
  const startLocal = `${day}T${hh}:${mm}:00`;
  const endDate = new Date(`${startLocal}`);
  if (!Number.isNaN(endDate.getTime())) {
    const end = new Date(endDate.getTime() + durationMin * 60 * 1000);
    return {
      startDateTime: startLocal,
      endDateTime: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}T${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}:00`,
    };
  }

  return {
    startDateTime: `${day}T09:00:00`,
    endDateTime: `${day}T10:00:00`,
  };
}

export async function upsertGoogleCalendarEventForUser(params: {
  userId: number;
  existingGoogleEventId?: string;
  title: string;
  description?: string;
  location?: string;
  fecha: string;
  hora?: string;
  durationMin?: number;
  timeZoneOverride?: string;
  recurrence?: string[];
  reminders?: {
    useDefault: boolean;
    overrides: Array<{ method: "popup" | "email"; minutes: number }>;
  };
}): Promise<string | null> {
  const auth = await getValidAccessToken(params.userId);
  if (!auth) return null;

  const userTz =
    params.timeZoneOverride ||
    auth.conn.calendarTimeZone ||
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    "America/Bogota";

  const timing = buildStartEndIso(
    params.fecha,
    params.hora,
    params.durationMin || 60
  );

  const eventBody: Record<string, any> = {
    summary: params.title,
    description: params.description || "Agendado desde Love Heals Effect",
    location: params.location || "Love Heals Effect",
    reminders: params.reminders || {
      useDefault: false,
      overrides: [{ method: "popup", minutes: 10 }],
    },
    ...(Array.isArray(params.recurrence) && params.recurrence.length > 0
      ? { recurrence: params.recurrence }
      : {}),
    extendedProperties: {
      private: {
        lheSource: "love-heals-effect",
      },
    },
  };

  if ("startIso" in timing && timing.startIso) {
    eventBody.start = { dateTime: timing.startIso };
    eventBody.end = { dateTime: timing.endIso };
  } else {
    eventBody.start = {
      dateTime: timing.startDateTime,
      timeZone: userTz,
    };
    eventBody.end = {
      dateTime: timing.endDateTime,
      timeZone: userTz,
    };
  }

  const targetUrl = params.existingGoogleEventId
    ? `${GOOGLE_CALENDAR_API}/${encodeURIComponent(params.existingGoogleEventId)}`
    : GOOGLE_CALENDAR_API;

  const res = await fetch(targetUrl, {
    method: params.existingGoogleEventId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${auth.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(eventBody),
  });

  if (!res.ok) {
    // Si el evento ya había sido borrado en Google (404), intentar crearlo nuevo
    if (res.status === 404 && params.existingGoogleEventId) {
      const retry = await fetch(GOOGLE_CALENDAR_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(eventBody),
      });
      if (retry.ok) {
        const j = await retry.json();
        return j?.id ? String(j.id) : null;
      }
    }
    return null;
  }

  const json = await res.json();
  return json?.id ? String(json.id) : params.existingGoogleEventId || null;
}

export async function deleteGoogleCalendarEventForUser(
  userId: number,
  googleEventId?: string
): Promise<void> {
  if (!googleEventId) return;
  const auth = await getValidAccessToken(userId);
  if (!auth) return;

  await fetch(
    `${GOOGLE_CALENDAR_API}/${encodeURIComponent(googleEventId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${auth.accessToken}` },
    }
  ).catch(() => undefined);
}

/**
 * Sincroniza una cita médica de `ficha_paciente.citas_medicas` hacia el Google Calendar
 * del Paciente y del Cuidador (si tienen conexión activa).
 */
export async function syncMedicalApptToGoogle(params: {
  ficha: { paciente_usuario_id?: number | null; cuidador_usuario_id?: number | null };
  appt: any;
  mode: "upsert" | "delete";
}): Promise<Record<string, string>> {
  const userIds = Array.from(
    new Set(
      [params.ficha.paciente_usuario_id, params.ficha.cuidador_usuario_id]
        .map((n) => Number(n || 0))
        .filter((n) => n > 0)
    )
  );
  const existingMap: Record<string, string> =
    params.appt?.gcalEventMap && typeof params.appt.gcalEventMap === "object"
      ? { ...params.appt.gcalEventMap }
      : {};

  if (params.mode === "delete") {
    await Promise.all(
      userIds.map((uid) =>
        deleteGoogleCalendarEventForUser(uid, existingMap[String(uid)])
      )
    );
    return {};
  }

  await Promise.all(
    userIds.map(async (uid) => {
      const nextId = await upsertGoogleCalendarEventForUser({
        userId: uid,
        existingGoogleEventId: existingMap[String(uid)],
        title: params.appt.titulo || "Cita médica · Love Heals Effect",
        description: [
          params.appt.medico ? `Médico: ${params.appt.medico}` : "",
          params.appt.notas || "",
        ]
          .filter(Boolean)
          .join("\n"),
        location: params.appt.lugar || "Clínica / Hospital",
        fecha: params.appt.fecha,
        hora: params.appt.hora,
      });
      if (nextId) existingMap[String(uid)] = nextId;
    })
  );

  return existingMap;
}

/**
 * Determina qué usuarios asisten realmente a una sesión según `asistente_rol`
 * ('paciente' = solo paciente + sanador, 'cuidador' = solo cuidador + sanador, 'ambos' = los tres).
 */
export function resolveSessionParticipantIds(params: {
  asistenteRol?: string | null;
  patientUserId?: number | null;
  caregiverUserId?: number | null;
  healerUserId?: number | null;
}): number[] {
  const role = String(params.asistenteRol || "paciente").toLowerCase().trim();
  const ids: number[] = [];
  if (role === "ambos" || role === "paciente" || !role) {
    if (params.patientUserId) ids.push(Number(params.patientUserId));
  }
  if (role === "ambos" || role === "cuidador") {
    if (params.caregiverUserId) ids.push(Number(params.caregiverUserId));
  }
  if (params.healerUserId) ids.push(Number(params.healerUserId));
  return Array.from(new Set(ids.filter((n) => n > 0)));
}

/**
 * Sincroniza una sesión con Sanador o Love Circle hacia el Google Calendar
 * de cada participante conectado (Paciente, Cuidador, Sanador).
 */
export async function syncSessionToGoogleParticipants(params: {
  sessionId: number;
  participantUserIds: number[];
  title: string;
  description?: string;
  location?: string;
  fecha: string;
  hora?: string;
  mode: "upsert" | "delete";
}): Promise<void> {
  const uniqueIds = Array.from(
    new Set(params.participantUserIds.map((n) => Number(n || 0)).filter((n) => n > 0))
  );
  const key = String(params.sessionId);

  await Promise.all(
    uniqueIds.map(async (uid) => {
      const { data: conn } = await getUserGoogleConnection(uid);
      if (!conn.connected) return;
      const syncedSessions = { ...(conn.syncedSessions || {}) };
      const prevGcalId = syncedSessions[key];

      if (params.mode === "delete") {
        if (prevGcalId) {
          await deleteGoogleCalendarEventForUser(uid, prevGcalId);
          delete syncedSessions[key];
          await saveUserGoogleConnection(uid, conn.rol, { syncedSessions });
        }
        return;
      }

      const nextId = await upsertGoogleCalendarEventForUser({
        userId: uid,
        existingGoogleEventId: prevGcalId,
        title: params.title,
        description: params.description,
        location: params.location,
        fecha: params.fecha,
        hora: params.hora,
      });
      if (nextId) {
        syncedSessions[key] = nextId;
        await saveUserGoogleConnection(uid, conn.rol, { syncedSessions });
      }
    })
  );
}

const WEEKDAY_TO_RRULE: Record<string, string> = {
  lun: "MO",
  mar: "TU",
  mie: "WE",
  jue: "TH",
  vie: "FR",
  sab: "SA",
  dom: "SU",
};

function buildRoutineRRule(item: any): string[] {
  if (item?.repeticion === "dias_semana" && Array.isArray(item.dias_semana) && item.dias_semana.length > 0) {
    const byDay = item.dias_semana
      .map((d: string) => WEEKDAY_TO_RRULE[String(d).toLowerCase()])
      .filter(Boolean);
    if (byDay.length > 0) {
      return [`RRULE:FREQ=WEEKLY;BYDAY=${byDay.join(",")}`];
    }
  }
  if (item?.repeticion === "por_dias" && item?.duracion_dias && Number(item.duracion_dias) > 0) {
    return [`RRULE:FREQ=DAILY;COUNT=${Math.min(365, Math.max(1, Number(item.duracion_dias)))}`];
  }
  return ["RRULE:FREQ=DAILY"];
}

export async function syncRoutineItemToGoogle(params: {
  userId: number;
  kind: "med" | "supp" | "mov";
  item: any;
  today: string;
  isEs?: boolean;
  mode: "upsert" | "delete";
}): Promise<string[]> {
  const existingIds: string[] = Array.isArray(params.item?.google_event_ids)
    ? params.item.google_event_ids.filter(Boolean)
    : [];

  if (!params.userId) return existingIds;
  const auth = await getValidAccessToken(params.userId);
  if (!auth) return existingIds;

  if (params.mode === "delete") {
    await Promise.all(
      existingIds.map((gid) => deleteGoogleCalendarEventForUser(params.userId, gid))
    );
    return [];
  }

  const horarios: string[] =
    Array.isArray(params.item?.horarios) && params.item.horarios.length > 0
      ? params.item.horarios.filter(
          (h: string) => h && !/síntoma|as needed/i.test(String(h))
        )
      : params.item?.horario && !/síntoma|as needed/i.test(String(params.item.horario))
        ? [String(params.item.horario)]
        : [];

  if (horarios.length === 0) return existingIds;

  const isEs = params.isEs !== false;
  const kindLabel =
    params.kind === "med"
      ? isEs
        ? "💊 Medicamento"
        : "💊 Medication"
      : params.kind === "supp"
        ? isEs
          ? "🌿 Suplemento"
          : "🌿 Supplement"
        : isEs
          ? "🧘 Movimiento corporal"
          : "🧘 Body movement";

  const nombre = String(params.item?.nombre || "").trim();
  const dosis = String(params.item?.dosis || "").trim();
  const indicaciones = String(params.item?.indicaciones || "").trim();
  const title = `${kindLabel}: ${nombre}${dosis ? ` (${dosis})` : ""}`;
  const rawStart = String(params.item?.fecha_inicio || params.today).slice(0, 10);
  const fechaBase =
    params.item?.repeticion === "por_dias" || rawStart >= params.today
      ? rawStart
      : params.today;
  const recurrence = buildRoutineRRule(params.item);

  const nextIds: string[] = [];
  for (let i = 0; i < horarios.length; i++) {
    const hora = horarios[i];
    const description = isEs
      ? `Tienes programado ${nombre}${dosis ? ` (${dosis})` : ""} a las ${hora}.${indicaciones ? `\nIndicaciones: ${indicaciones}` : ""}\n\nNo olvides anotarlo en la plataforma de Love Heals Effect para llevar el control de tu bienestar.`
      : `Scheduled ${nombre}${dosis ? ` (${dosis})` : ""} at ${hora}.${indicaciones ? `\nNotes: ${indicaciones}` : ""}\n\nDon't forget to log it in Love Heals Effect to keep track of your progress.`;

    const gid = await upsertGoogleCalendarEventForUser({
      userId: params.userId,
      existingGoogleEventId: existingIds[i],
      title,
      description,
      location: "Love Heals Effect",
      fecha: fechaBase,
      hora,
      durationMin: 15,
      recurrence,
      reminders: {
        useDefault: false,
        overrides: [{ method: "popup", minutes: 10 }],
      },
    });
    if (gid) nextIds.push(gid);
  }

  // Limpiar sobrantes si redujo el número de tomas
  if (existingIds.length > horarios.length) {
    await Promise.all(
      existingIds
        .slice(horarios.length)
        .map((gid) => deleteGoogleCalendarEventForUser(params.userId, gid))
    );
  }

  return nextIds;
}
