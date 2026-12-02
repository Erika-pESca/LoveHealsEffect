export interface SessionChatMessage {
  id: string;
  senderRole: "sanador" | "paciente" | "cuidador";
  senderName: string;
  text: string;
  link?: string;
  createdAt: string;
}

const CHAT_PREFIX = "__CHAT__:";

export function parseSessionChat(row: any): SessionChatMessage[] {
  if (!row) return [];
  const raw = String(row.patrones_detectados || "");
  if (raw.startsWith(CHAT_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(CHAT_PREFIX.length));
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fallback below
    }
  }

  // Semilla automática con mensajes previos si aún no existía hilo JSON
  const seeded: SessionChatMessage[] = [];
  if (row.estado_cita !== "completada") {
    const patientNote = String(row.transcripcion_o_notas || "").trim();
    if (patientNote) {
      seeded.push({
        id: `seed-p-${row.id}`,
        senderRole: "paciente",
        senderName: "Paciente",
        text: patientNote,
        createdAt: String(row.creado_en || row.fecha_sesion || new Date().toISOString()),
      });
    }
    const healerMsg = String(row.recomendaciones_dadas || "").trim();
    const rawLoc = String(row.enlace_o_lugar || "");
    const linkPart = rawLoc.split(" | ")[1]?.trim() || "";
    if (healerMsg || /\[CONFIRMADA\]/i.test(rawLoc)) {
      seeded.push({
        id: `seed-h-${row.id}`,
        senderRole: "sanador",
        senderName: "Sanador",
        text: healerMsg || "Sesión confirmada.",
        ...(linkPart ? { link: linkPart } : {}),
        createdAt: String(row.creado_en || new Date().toISOString()),
      });
    }
  }
  return seeded;
}

export function serializeSessionChat(messages: SessionChatMessage[]): string {
  return `${CHAT_PREFIX}${JSON.stringify(messages.slice(-60))}`;
}
