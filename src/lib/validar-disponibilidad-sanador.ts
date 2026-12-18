import { supabaseAdmin } from "@/lib/supabase";
import {
  extractDateAndMinutes,
  isDateAvailableForHealer,
  isModalityAllowedForHealer,
  isSlotPastForDate,
  isTimeAvailableForHealer,
  parseHealerAvailability,
  type SessionModalityKey,
} from "@/lib/horarios-sanador";

export async function validateHealerSlotAvailability(params: {
  healerUserId: number;
  fechaSesion: string;
  hora?: string;
  modalidad: SessionModalityKey;
  excludeSessionId?: number;
}): Promise<{ ok: true; dateStr: string; minutes: number } | { ok: false; status: number; error: string }> {
  const parsed = extractDateAndMinutes(params.fechaSesion, params.hora);
  if (!parsed) {
    return {
      ok: false,
      status: 400,
      error: "Fecha u hora de sesión inválida.",
    };
  }

  const { dateStr, minutes } = parsed;
  const todayStr = new Date().toLocaleDateString("en-CA");
  if (dateStr < todayStr) {
    return {
      ok: false,
      status: 400,
      error: "No se pueden agendar ni reprogramar sesiones en fechas anteriores a hoy.",
    };
  }

  if (isSlotPastForDate(dateStr, minutes)) {
    return {
      ok: false,
      status: 400,
      error: "Ese horario de hoy ya pasó. Elige un horario futuro.",
    };
  }

  const { data: healerProf } = await supabaseAdmin
    .from("sanadores_y_contenidos")
    .select("disponibilidad_horaria, modalidades")
    .eq("tipo_registro", "perfil_sanador")
    .eq("sanador_usuario_id", params.healerUserId)
    .maybeSingle();

  if (healerProf) {
    if (!isModalityAllowedForHealer(healerProf.modalidades, params.modalidad)) {
      return {
        ok: false,
        status: 400,
        error: "El sanador no atiende en la modalidad seleccionada.",
      };
    }

    const avail = parseHealerAvailability(healerProf.disponibilidad_horaria);
    if (!isDateAvailableForHealer(dateStr, avail, params.modalidad)) {
      return {
        ok: false,
        status: 400,
        error: "El sanador no atiende en esa fecha para la modalidad seleccionada.",
      };
    }

    if (!isTimeAvailableForHealer(minutes, avail, params.modalidad)) {
      return {
        ok: false,
        status: 400,
        error: "El sanador no tiene disponibilidad en ese horario.",
      };
    }
  }

  const { data: existingRows } = await supabaseAdmin
    .from("citas_y_bitacora_sanador")
    .select("id, fecha_sesion, enlace_o_lugar")
    .eq("sanador_usuario_id", params.healerUserId)
    .in("estado_cita", ["programada", "reprogramada"]);

  const conflict = (existingRows || []).find((r: any) => {
    if (params.excludeSessionId && Number(r.id) === Number(params.excludeSessionId)) {
      return false;
    }
    if (/\[CIRCLE:\d+\]/i.test(String(r.enlace_o_lugar || ""))) {
      return false;
    }
    const ex = extractDateAndMinutes(String(r.fecha_sesion || ""));
    return Boolean(ex && ex.dateStr === dateStr && ex.minutes === minutes);
  });

  if (conflict) {
    return {
      ok: false,
      status: 409,
      error: "Ese horario ya está reservado con el sanador. Elige otro horario o fecha.",
    };
  }

  return { ok: true, dateStr, minutes };
}
