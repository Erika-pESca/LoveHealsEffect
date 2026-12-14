"use client";

import { useEffect, useState } from "react";
import {
  clientLooksEnglish,
  clientLooksSpanish,
  translateTextsHybrid,
} from "@/lib/cliente-traductor";
import type { SessionChatMessage } from "@/lib/session-chat";

function shouldTranslateString(raw: unknown, targetLang: "en" | "es"): raw is string {
  if (typeof raw !== "string") return false;
  const s = raw.trim();
  if (s.length < 3) return false;
  if (
    s.startsWith("__") ||
    s.startsWith("{") ||
    s.startsWith("[") ||
    /^https?:\/\//i.test(s) ||
    s.startsWith("/img/") ||
    s.startsWith("/api/") ||
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ||
    /^\d{4}-\d{2}-\d{2}/.test(s)
  ) {
    return false;
  }

  if (targetLang === "en") {
    return clientLooksSpanish(s);
  }
  return clientLooksEnglish(s) && !clientLooksSpanish(s);
}

/**
 * Traduce automáticamente al idioma activo (`en` o `es`) todos los textos dinámicos
 * creados por usuarios, sanadores o administradores en Recursos, Bitácoras, Fichas Médicas,
 * Perfiles de Sanadores y Tickets de soporte, sin alterar IDs, estados ni marcadores internos.
 */
export function useAutoTranslateDashboardData<T>(
  rawData: T,
  locale: "en" | "es"
): T {
  const [translatedData, setTranslatedData] = useState<T>(rawData);

  useEffect(() => {
    setTranslatedData(rawData);
    if (!rawData || typeof rawData !== "object") return;

    let cancelled = false;
    const cloned: any = JSON.parse(JSON.stringify(rawData));
    const queue: Array<{ text: string; apply: (tr: string) => void }> = [];

    const enqueueField = (obj: any, key: string) => {
      if (!obj || typeof obj !== "object") return;
      const val = obj[key];
      if (shouldTranslateString(val, locale)) {
        queue.push({
          text: val,
          apply: (tr) => {
            if (tr && tr.trim()) obj[key] = tr;
          },
        });
      }
    };

    const processFicha = (f: any) => {
      if (!f || typeof f !== "object") return;
      enqueueField(f, "historia_medica");
      enqueueField(f, "alergias");
      enqueueField(f, "datos_nutricionales");
      enqueueField(f, "resumen_ia_pono");

      if (Array.isArray(f.bitacora_clinica)) {
        f.bitacora_clinica.forEach((entry: any) => {
          // Nota: `entry.tipo` es un código interno de filtro ("sintoma"|"medicamento"|"nota"|"cita"), no se toca
          enqueueField(entry, "titulo");
          enqueueField(entry, "detalle");
          enqueueField(entry, "notas");
        });
      }

      if (Array.isArray(f.documentos_oncologo)) {
        f.documentos_oncologo.forEach((doc: any) => {
          enqueueField(doc, "titulo");
          enqueueField(doc, "tipo");
          enqueueField(doc, "notas");
          enqueueField(doc, "resumenExtraido");
          if (Array.isArray(doc.hallazgosClave)) {
            doc.hallazgosClave.forEach((tag: any, idx: number) => {
              if (shouldTranslateString(tag, locale)) {
                queue.push({
                  text: tag,
                  apply: (tr) => {
                    if (tr && tr.trim()) doc.hallazgosClave[idx] = tr;
                  },
                });
              }
            });
          }
        });
      }

      if (Array.isArray(f.citas_medicas)) {
        f.citas_medicas.forEach((appt: any) => {
          enqueueField(appt, "titulo");
          enqueueField(appt, "lugar");
          enqueueField(appt, "notas");
        });
      }

      if (Array.isArray(f.medicamentos_y_horarios)) {
        f.medicamentos_y_horarios.forEach((med: any) => {
          enqueueField(med, "indicaciones");
          enqueueField(med, "notas");
        });
      }

      if (Array.isArray(f.suplementos)) {
        f.suplementos.forEach((sup: any) => {
          enqueueField(sup, "indicaciones");
          enqueueField(sup, "notas");
        });
      }
    };

    const processContentItem = (item: any) => {
      if (!item || typeof item !== "object") return;
      if (item.nivel === "__WEB_CMS__" || String(item.nivel || "").startsWith("__GOOGLE_CALENDAR")) return;

      if (locale === "en") {
        const srcTitle = String(item.titulo_en || item.titulo_es || "").trim();
        if (
          srcTitle &&
          (!item.titulo_en?.trim() || clientLooksSpanish(item.titulo_en))
        ) {
          const baseEs = String(item.titulo_es || srcTitle).trim();
          queue.push({
            text: baseEs,
            apply: (tr) => {
              if (tr && tr.trim()) item.titulo_en = tr;
            },
          });
        }

        const srcDesc = String(
          item.descripcion_en || item.descripcion_es || ""
        ).trim();
        if (
          srcDesc &&
          (!item.descripcion_en?.trim() ||
            clientLooksSpanish(item.descripcion_en))
        ) {
          const baseDescEs = String(item.descripcion_es || srcDesc).trim();
          queue.push({
            text: baseDescEs,
            apply: (tr) => {
              if (tr && tr.trim()) item.descripcion_en = tr;
            },
          });
        }
      } else {
        const srcTitle = String(item.titulo_es || item.titulo_en || "").trim();
        if (
          srcTitle &&
          (!item.titulo_es?.trim() ||
            (clientLooksEnglish(item.titulo_es) &&
              !clientLooksSpanish(item.titulo_es)))
        ) {
          const baseEn = String(item.titulo_en || srcTitle).trim();
          queue.push({
            text: baseEn,
            apply: (tr) => {
              if (tr && tr.trim()) item.titulo_es = tr;
            },
          });
        }

        const srcDesc = String(
          item.descripcion_es || item.descripcion_en || ""
        ).trim();
        if (
          srcDesc &&
          (!item.descripcion_es?.trim() ||
            (clientLooksEnglish(item.descripcion_es) &&
              !clientLooksSpanish(item.descripcion_es)))
        ) {
          const baseDescEn = String(item.descripcion_en || srcDesc).trim();
          queue.push({
            text: baseDescEn,
            apply: (tr) => {
              if (tr && tr.trim()) item.descripcion_es = tr;
            },
          });
        }
      }

      if (
        typeof item.nivel === "string" &&
        !item.nivel.startsWith("__") &&
        shouldTranslateString(item.nivel, locale)
      ) {
        enqueueField(item, "nivel");
      }

      // Especialidad de perfil de sanador ("Nombre · Especialidad" o "Especialidad")
      if (typeof item.especialidad === "string" && item.especialidad.trim()) {
        const parts = item.especialidad.split(" · ");
        if (parts.length >= 2) {
          const namePart = parts[0];
          const specPart = parts.slice(1).join(" · ").trim();
          if (shouldTranslateString(specPart, locale)) {
            queue.push({
              text: specPart,
              apply: (tr) => {
                if (tr && tr.trim()) {
                  item.especialidad = `${namePart} · ${tr}`;
                }
              },
            });
          }
        } else {
          enqueueField(item, "especialidad");
        }
      }
    };

    const processSession = (s: any) => {
      if (!s || typeof s !== "object") return;
      enqueueField(s, "estado_observado_paciente");
      if (
        typeof s.patrones_detectados === "string" &&
        !s.patrones_detectados.startsWith("__CHAT__:")
      ) {
        enqueueField(s, "patrones_detectados");
      }
      enqueueField(s, "recomendaciones_dadas");
      enqueueField(s, "transcripcion_o_notas");
    };

    const processTicket = (tk: any) => {
      if (!tk || typeof tk !== "object") return;
      enqueueField(tk, "asunto");
      enqueueField(tk, "descripcion");
      enqueueField(tk, "respuesta_admin");
    };

    // Recorrer estructuras de los 4 paneles (Paciente, Cuidador, Sanador, Admin)
    processFicha(cloned.ficha);
    processFicha(cloned.fichaPaciente);
    if (Array.isArray(cloned.fichas)) cloned.fichas.forEach(processFicha);
    if (Array.isArray(cloned.familyCells)) cloned.familyCells.forEach(processFicha);

    if (Array.isArray(cloned.resources)) cloned.resources.forEach(processContentItem);
    if (Array.isArray(cloned.contents)) cloned.contents.forEach(processContentItem);
    if (Array.isArray(cloned.publishedItems)) cloned.publishedItems.forEach(processContentItem);
    if (Array.isArray(cloned.resourceCategories)) cloned.resourceCategories.forEach(processContentItem);
    if (Array.isArray(cloned.categoryRows)) cloned.categoryRows.forEach(processContentItem);
    if (Array.isArray(cloned.healers)) cloned.healers.forEach(processContentItem);
    if (Array.isArray(cloned.healerProfiles)) cloned.healerProfiles.forEach(processContentItem);

    if (Array.isArray(cloned.healerSessions)) cloned.healerSessions.forEach(processSession);
    if (Array.isArray(cloned.sessions)) cloned.sessions.forEach(processSession);

    if (Array.isArray(cloned.tickets)) cloned.tickets.forEach(processTicket);

    if (queue.length === 0) return;

    const sourceLang: "en" | "es" = locale === "en" ? "es" : "en";
    translateTextsHybrid(
      queue.map((q) => q.text),
      locale,
      sourceLang
    )
      .then((solved) => {
        if (cancelled) return;
        queue.forEach((q, idx) => {
          q.apply(solved[idx] ?? q.text);
        });
        setTranslatedData(cloned as T);
      })
      .catch(() => {
        // Mantiene los textos originales si no hay red
      });

    return () => {
      cancelled = true;
    };
  }, [rawData, locale]);

  return translatedData;
}

export function useAutoTranslateChatMessages(
  messages: SessionChatMessage[],
  locale: "en" | "es"
): SessionChatMessage[] {
  const [translated, setTranslated] = useState<SessionChatMessage[]>(messages);

  useEffect(() => {
    setTranslated(messages);
    if (!Array.isArray(messages) || messages.length === 0) return;

    let cancelled = false;
    const cloned: SessionChatMessage[] = JSON.parse(JSON.stringify(messages));
    const queue: Array<{ text: string; apply: (tr: string) => void }> = [];

    cloned.forEach((msg) => {
      if (shouldTranslateString(msg.text, locale)) {
        queue.push({
          text: msg.text,
          apply: (tr) => {
            if (tr && tr.trim()) msg.text = tr;
          },
        });
      }
    });

    if (queue.length === 0) return;

    const sourceLang: "en" | "es" = locale === "en" ? "es" : "en";
    translateTextsHybrid(
      queue.map((q) => q.text),
      locale,
      sourceLang
    )
      .then((solved) => {
        if (cancelled) return;
        queue.forEach((q, idx) => q.apply(solved[idx] ?? q.text));
        setTranslated(cloned);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [messages, locale]);

  return translated;
}
