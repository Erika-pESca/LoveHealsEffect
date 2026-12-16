/**
 * Puente con el servidor WebSocket propio (`server.mjs` -> `globalThis.__lheWsHub`).
 * Cero dependencia de Supabase Realtime, Ably o proveedores externos.
 */

export interface RealtimeWsHub {
  broadcastAll: (payload: Record<string, any>, excludeUserId?: number | null) => void;
  broadcastToUsers: (userIds: number[], payload: Record<string, any>) => void;
  getOnlineUserIds: () => number[];
}

declare global {
  // eslint-disable-next-line no-var
  var __lheWsHub: RealtimeWsHub | undefined;
}

export function getRealtimeWsHub(): RealtimeWsHub | null {
  return globalThis.__lheWsHub || null;
}

export function emitChatRealtimeToThread(params: {
  threadKey: string;
  participants: number[];
  event: Record<string, any>;
}) {
  const hub = getRealtimeWsHub();
  if (!hub) return;

  if (params.threadKey === "community:general" || params.participants.length === 0) {
    hub.broadcastAll(params.event);
  } else {
    hub.broadcastToUsers(params.participants, params.event);
  }
}

export function getOnlineUserIdsSnapshot(): number[] {
  const hub = getRealtimeWsHub();
  return hub ? hub.getOnlineUserIds() : [];
}
