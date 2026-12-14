"use client";

import { useEffect, useMemo, useState } from "react";
import {
  clientLooksEnglish,
  clientLooksSpanish,
  translateTextsHybrid,
} from "@/lib/cliente-traductor";
import type { SessionChatMessage } from "@/lib/session-chat";

function shouldTranslateString(
  raw: unknown,
  targetLang: "en" | "es"
): raw is string {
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

function readStoredField(
  obj: any,
  field: string,
  locale: "en" | "es"
): string | null {
  const tr = obj?.traducciones?.[locale]?.[field];
  if (typeof tr === "string" && tr.trim()) {
    return tr;
  }
  if (typeof tr === "string" && tr === "" && obj?.[field] === "") {
    return "";
  }
  return null;
}

function readStoredArrayField(
  obj: any,
  field: string,
  locale: "en" | "es"
): string[] | null {
  const tr = obj?.traducciones?.[locale]?.[field];
  if (Array.isArray(tr) && tr.every((x) => typeof x === "string")) {
    return tr;
  }
  return null;
}

/**
 * Aplica de forma síncrona (0 ms, sin parpadeos) todas las traducciones pre-guardadas
 * en Base de Datos (`traducciones.en` / `traducciones.es`) sobre los datos de los 4 paneles,
 * y devuelve además una lista de campos heredados (sin `traducciones` aún) por si requieren respaldo.
 */
function resolveDashboardDataForLocale<T>(
  rawData: T,
  locale: "en" | "es"
): {
  resolved: T;
  fallbackQueue: Array<{ text: string; apply: (tr: string) => void }>;
} {
  if (!rawData || typeof rawData !== "object") {
    return { resolved: rawData, fallbackQueue: [] };
  }

  const cloned: any = JSON.parse(JSON.stringify(rawData));
  const queue: Array<{ text: string; apply: (tr: string) => void }> = [];

  const applyOrQueueField = (
    obj: any,
    key: string,
    customTradSource?: any,
    tradKey?: string
  ) => {
    if (!obj || typeof obj !== "object") return;
    const srcHolder = customTradSource || obj;
    const lookupKey = tradKey || key;
    const stored = readStoredField(srcHolder, lookupKey, locale);
    if (stored !== null) {
      obj[key] = stored;
      return;
    }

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

  const applyOrQueueStringArray = (obj: any, key: string) => {
    if (!obj || typeof obj !== "object" || !Array.isArray(obj[key])) return;
    const storedArr = readStoredArrayField(obj, key, locale);
    if (storedArr && storedArr.length === obj[key].length) {
      obj[key] = [...storedArr];
      return;
    }
    obj[key].forEach((item: any, idx: number) => {
      if (shouldTranslateString(item, locale)) {
        queue.push({
          text: item,
          apply: (tr) => {
            if (tr && tr.trim()) obj[key][idx] = tr;
          },
        });
      }
    });
  };

  const processFichaPaciente = (f: any) => {
    if (!f || typeof f !== "object") return;
    applyOrQueueField(f, "historia_medica");
    applyOrQueueField(f, "alergias");
    applyOrQueueField(f, "datos_nutricionales");
    applyOrQueueField(f, "resumen_ia_pono");

    // En `familyCells` de Admin viene `relacion_familiar` y opcionalmente `cuidador_traducciones`
    if (typeof f.relacion_familiar === "string") {
      applyOrQueueField(
        f,
        "relacion_familiar",
        f.cuidador_traducciones ? { traducciones: f.cuidador_traducciones } : f,
        "relacion_familiar"
      );
    }

    if (Array.isArray(f.bitacora_clinica)) {
      f.bitacora_clinica.forEach((entry: any) => {
        applyOrQueueField(entry, "titulo");
        applyOrQueueField(entry, "detalle");
        applyOrQueueField(entry, "lugar");
        applyOrQueueField(entry, "notas");
        applyOrQueueStringArray(entry, "etiquetas");
      });
    }

    if (Array.isArray(f.documentos_oncologo)) {
      f.documentos_oncologo.forEach((doc: any) => {
        applyOrQueueField(doc, "titulo");
        applyOrQueueField(doc, "tipo");
        applyOrQueueField(doc, "notas");
        applyOrQueueField(doc, "resumenExtraido");
        applyOrQueueStringArray(doc, "hallazgosClave");
      });
    }

    if (Array.isArray(f.citas_medicas)) {
      f.citas_medicas.forEach((appt: any) => {
        applyOrQueueField(appt, "titulo");
        applyOrQueueField(appt, "lugar");
        applyOrQueueField(appt, "notas");
      });
    }

    if (Array.isArray(f.medicamentos_y_horarios)) {
      f.medicamentos_y_horarios.forEach((med: any) => {
        applyOrQueueField(med, "indicaciones");
        applyOrQueueField(med, "contraindicaciones");
        applyOrQueueField(med, "notas");
      });
    }

    if (Array.isArray(f.suplementos)) {
      f.suplementos.forEach((sup: any) => {
        applyOrQueueField(sup, "indicaciones");
        applyOrQueueField(sup, "notas");
      });
    }

    if (Array.isArray(f.contactos_personales)) {
      f.contactos_personales.forEach((ct: any) => {
        applyOrQueueField(ct, "rol");
        applyOrQueueField(ct, "notas");
      });
    }

    if (Array.isArray(f.sessions)) {
      f.sessions.forEach(processSession);
    }
  };

  const processFichaCuidador = (fc: any) => {
    if (!fc || typeof fc !== "object") return;
    applyOrQueueField(fc, "relacion_familiar");
    applyOrQueueField(fc, "nivel_experiencia");
    applyOrQueueField(fc, "habitos_autocuidado");
    applyOrQueueField(fc, "horarios_disponibles");
    applyOrQueueField(fc, "areas_de_interes");
  };

  const processCaregiverSummaryOnPatient = (cg: any) => {
    if (!cg || typeof cg !== "object") return;
    applyOrQueueField(cg, "relacion", cg, "relacion_familiar");
    applyOrQueueField(cg, "horarios", cg, "horarios_disponibles");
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
      applyOrQueueField(item, "nivel");
    }

    if (typeof item.especialidad === "string" && item.especialidad.trim()) {
      const storedSpec =
        item.disponibilidad_horaria?.traducciones?.[locale]?.especialidad;
      if (typeof storedSpec === "string" && storedSpec.trim()) {
        item.especialidad = storedSpec;
      } else {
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
          applyOrQueueField(item, "especialidad");
        }
      }
    }
  };

  function processSession(s: any) {
    if (!s || typeof s !== "object") return;
    applyOrQueueField(s, "estado_observado_paciente");
    if (
      typeof s.patrones_detectados === "string" &&
      !s.patrones_detectados.startsWith("__CHAT__:")
    ) {
      applyOrQueueField(s, "patrones_detectados");
    }
    applyOrQueueField(s, "recomendaciones_dadas");
    applyOrQueueField(s, "transcripcion_o_notas");
  }

  const processTicket = (tk: any) => {
    if (!tk || typeof tk !== "object") return;
    applyOrQueueField(tk, "asunto");
    applyOrQueueField(tk, "descripcion");
    applyOrQueueField(tk, "respuesta_admin");
  };

  // Procesar estructuras de los 4 paneles (Cuidador, Paciente, Sanador, Admin)
  processFichaPaciente(cloned.ficha);
  processFichaPaciente(cloned.fichaPaciente);
  if (Array.isArray(cloned.fichas)) cloned.fichas.forEach(processFichaPaciente);
  if (Array.isArray(cloned.familyCells))
    cloned.familyCells.forEach(processFichaPaciente);

  processFichaCuidador(cloned.fichaCuidador);
  if (Array.isArray(cloned.fichasCuidador))
    cloned.fichasCuidador.forEach(processFichaCuidador);
  processCaregiverSummaryOnPatient(cloned.caregiver);

  if (Array.isArray(cloned.resources))
    cloned.resources.forEach(processContentItem);
  if (Array.isArray(cloned.allResources))
    cloned.allResources.forEach(processContentItem);
  if (Array.isArray(cloned.contents))
    cloned.contents.forEach(processContentItem);
  if (Array.isArray(cloned.publishedItems))
    cloned.publishedItems.forEach(processContentItem);
  if (Array.isArray(cloned.resourceCategories))
    cloned.resourceCategories.forEach(processContentItem);
  if (Array.isArray(cloned.categoryRows))
    cloned.categoryRows.forEach(processContentItem);
  if (Array.isArray(cloned.healers)) cloned.healers.forEach(processContentItem);
  if (Array.isArray(cloned.healerProfiles))
    cloned.healerProfiles.forEach(processContentItem);

  if (Array.isArray(cloned.healerSessions))
    cloned.healerSessions.forEach(processSession);
  if (Array.isArray(cloned.sessions)) cloned.sessions.forEach(processSession);

  if (Array.isArray(cloned.tickets)) cloned.tickets.forEach(processTicket);

  return { resolved: cloned as T, fallbackQueue: queue };
}

/**
 * Devuelve instantáneamente los datos en el idioma elegido (`en` o `es`) usando
 * las traducciones persistidas en Base de Datos, con respaldo en segundo plano
 * únicamente para textos antiguos que aún no tengan `traducciones`.
 */
export function useAutoTranslateDashboardData<T>(
  rawData: T,
  locale: "en" | "es"
): T {
  const { resolved: syncResolved, fallbackQueue } = useMemo(
    () => resolveDashboardDataForLocale(rawData, locale),
    [rawData, locale]
  );

  const [asyncOverlay, setAsyncOverlay] = useState<{
    sourceRef: T;
    locale: "en" | "es";
    data: T;
  } | null>(null);

  useEffect(() => {
    if (fallbackQueue.length === 0) {
      setAsyncOverlay(null);
      return;
    }

    let cancelled = false;
    const { resolved: workingCopy, fallbackQueue: workingQueue } =
      resolveDashboardDataForLocale(rawData, locale);

    if (workingQueue.length === 0) return;

    const sourceLang: "en" | "es" = locale === "en" ? "es" : "en";
    translateTextsHybrid(
      workingQueue.map((q) => q.text),
      locale,
      sourceLang
    )
      .then((solved) => {
        if (cancelled) return;
        workingQueue.forEach((q, idx) => {
          q.apply(solved[idx] ?? q.text);
        });
        setAsyncOverlay({
          sourceRef: rawData,
          locale,
          data: workingCopy,
        });
      })
      .catch(() => {
        // Mantiene la resolución síncrona
      });

    return () => {
      cancelled = true;
    };
  }, [rawData, locale, fallbackQueue.length]);

  if (
    asyncOverlay &&
    asyncOverlay.sourceRef === rawData &&
    asyncOverlay.locale === locale
  ) {
    return asyncOverlay.data;
  }

  return syncResolved;
}

export function useAutoTranslateChatMessages(
  messages: SessionChatMessage[],
  locale: "en" | "es"
): SessionChatMessage[] {
  const { syncMessages, pendingCount } = useMemo(() => {
    if (!Array.isArray(messages) || messages.length === 0) {
      return { syncMessages: messages, pendingCount: 0 };
    }
    let pending = 0;
    const mapped = messages.map((msg) => {
      const stored = msg.traducciones?.[locale];
      if (typeof stored === "string" && stored.trim()) {
        return { ...msg, text: stored };
      }
      if (shouldTranslateString(msg.text, locale)) {
        pending += 1;
      }
      return msg;
    });
    return { syncMessages: mapped, pendingCount: pending };
  }, [messages, locale]);

  const [asyncTranslated, setAsyncTranslated] = useState<{
    sourceRef: SessionChatMessage[];
    locale: "en" | "es";
    list: SessionChatMessage[];
  } | null>(null);

  useEffect(() => {
    if (
      pendingCount === 0 ||
      !Array.isArray(messages) ||
      messages.length === 0
    ) {
      setAsyncTranslated(null);
      return;
    }

    let cancelled = false;
    const cloned: SessionChatMessage[] = JSON.parse(
      JSON.stringify(syncMessages)
    );
    const queue: Array<{ text: string; apply: (tr: string) => void }> = [];

    cloned.forEach((msg) => {
      if (
        !msg.traducciones?.[locale] &&
        shouldTranslateString(msg.text, locale)
      ) {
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
        queue.forEach((q, idx) => {
          q.apply(solved[idx] ?? q.text);
        });
        setAsyncTranslated({
          sourceRef: messages,
          locale,
          list: cloned,
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [messages, syncMessages, locale, pendingCount]);

  if (
    asyncTranslated &&
    asyncTranslated.sourceRef === messages &&
    asyncTranslated.locale === locale
  ) {
    return asyncTranslated.list;
  }

  return syncMessages;
}
