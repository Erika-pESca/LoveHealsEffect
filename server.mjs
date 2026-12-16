import http from "node:http";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import next from "next";

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require("@next/env");
const { WebSocketServer } = require("next/dist/compiled/ws");

const isProdFlag = process.argv.includes("--prod");
const dev = !isProdFlag && process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const hostname = process.env.HOSTNAME || "0.0.0.0";
const port = Number(process.env.PORT || 3000);

const AUTH_SECRET =
  process.env.AUTH_SECRET ||
  "love-heals-effect-default-secret-change-in-production-2026";

const VALID_ROLES = new Set(["paciente", "cuidador", "sanador", "admin"]);

function parseCookies(cookieHeader = "") {
  const out = {};
  cookieHeader.split(";").forEach((part) => {
    const idx = part.indexOf("=");
    if (idx <= 0) return;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) return;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  });
  return out;
}

function verifySignedToken(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const [payloadBase64, signature] = token.split(".");
    if (!payloadBase64 || !signature) return null;

    const expectedSignature = crypto
      .createHmac("sha256", AUTH_SECRET)
      .update(payloadBase64)
      .digest("base64url");

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

    const payload = JSON.parse(
      Buffer.from(payloadBase64, "base64url").toString("utf-8")
    );
    if (!payload?.userId || !payload?.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function authenticateWsRequest(req) {
  const url = new URL(req.url || "/", "http://localhost");
  const preferredRole = url.searchParams.get("rol") || "";
  const cookies = parseCookies(req.headers.cookie || "");

  if (VALID_ROLES.has(preferredRole)) {
    const tok = cookies[`lhe_session_${preferredRole}`] || cookies.lhe_session;
    const session = verifySignedToken(tok);
    if (session && session.rol === preferredRole) return session;
  }

  for (const r of ["paciente", "cuidador", "sanador", "admin"]) {
    const tok = cookies[`lhe_session_${r}`];
    const session = verifySignedToken(tok);
    if (session) return session;
  }

  const legacy = verifySignedToken(cookies.lhe_session);
  return legacy || null;
}

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const nextUpgradeHandler =
    typeof app.getUpgradeHandler === "function"
      ? app.getUpgradeHandler()
      : null;

  /** @type {Map<number, Set<any>>} */
  const clientsByUserId = new Map();

  function safeSend(ws, data) {
    if (ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(data));
      } catch {
        // ignore closed socket
      }
    }
  }

  function getOnlineUserIds() {
    return Array.from(clientsByUserId.keys());
  }

  function broadcastAll(payload, excludeUserId = null) {
    for (const [uid, sockets] of clientsByUserId.entries()) {
      if (excludeUserId !== null && uid === excludeUserId) continue;
      for (const ws of sockets) {
        safeSend(ws, payload);
      }
    }
  }

  function broadcastToUsers(userIds, payload) {
    const unique = new Set(userIds.map(Number).filter((n) => n > 0));
    for (const uid of unique) {
      const sockets = clientsByUserId.get(uid);
      if (!sockets) continue;
      for (const ws of sockets) {
        safeSend(ws, payload);
      }
    }
  }

  function broadcastPresence() {
    broadcastAll({
      type: "presence:sync",
      onlineUserIds: getOnlineUserIds(),
    });
  }

  // Exponer hub WebSocket en el proceso Node para que /api/mensajes emita eventos en 0ms
  globalThis.__lheWsHub = {
    broadcastAll,
    broadcastToUsers,
    getOnlineUserIds,
  };

  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (ws, req) => {
    const session = req.__lheSession;
    const userId = Number(session.userId);
    const userName = String(session.nombre || "Usuario");
    const userRole = String(session.rol || "paciente");

    ws.__isAlive = true;
    ws.on("pong", () => {
      ws.__isAlive = true;
    });

    if (!clientsByUserId.has(userId)) {
      clientsByUserId.set(userId, new Set());
    }
    clientsByUserId.get(userId).add(ws);

    // Enviar confirmación inicial y sincronizar presencia con todos
    safeSend(ws, {
      type: "ws:connected",
      userId,
      onlineUserIds: getOnlineUserIds(),
    });
    broadcastPresence();

    ws.on("message", (raw) => {
      try {
        const data = JSON.parse(String(raw || "{}"));
        if (data?.type === "typing" && data.threadKey) {
          const evt = {
            type: "chat:typing",
            threadKey: String(data.threadKey),
            userId,
            userName,
            userRole,
            isTyping: Boolean(data.isTyping),
          };
          const targetId = Number(data.targetUserId || 0);
          if (data.threadKey === "community:general" || !targetId) {
            broadcastAll(evt, userId);
          } else {
            broadcastToUsers([targetId], evt);
          }
        } else if (data?.type === "ping") {
          safeSend(ws, { type: "pong" });
        }
      } catch {
        // ignore malformed frame
      }
    });

    const cleanup = () => {
      const set = clientsByUserId.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          clientsByUserId.delete(userId);
          broadcastPresence();
        }
      }
    };

    ws.on("close", cleanup);
    ws.on("error", cleanup);
  });

  // Heartbeat cada 25s para limpiar conexiones huérfanas
  const heartbeat = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (ws.__isAlive === false) {
        try {
          ws.terminate();
        } catch {}
        return;
      }
      ws.__isAlive = false;
      try {
        ws.ping();
      } catch {}
    });
  }, 25000);

  wss.on("close", () => clearInterval(heartbeat));

  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  server.on("upgrade", (req, socket, head) => {
    try {
      const { pathname } = new URL(req.url || "/", "http://localhost");
      if (pathname === "/ws/chat") {
        const session = authenticateWsRequest(req);
        if (!session) {
          socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
          socket.destroy();
          return;
        }
        req.__lheSession = session;
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit("connection", ws, req);
        });
        return;
      }

      if (nextUpgradeHandler) {
        nextUpgradeHandler(req, socket, head);
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  server.listen(port, hostname, () => {
    const displayHost = hostname === "0.0.0.0" ? "localhost" : hostname;
    console.log(
      `✓ Love Heals Effect (Next.js + WebSocket /ws/chat) listo en http://${displayHost}:${port}`
    );
  });
});
