import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSessionFromRequest, resolveUserFichaId } from "@/lib/local-documents";
import {
  buildDocUploadedAssistantNote,
  getInitialNotebookState,
  processNotebookChatTurn,
  type PonoNotebookMessage,
  type PonoNotebookState,
} from "@/lib/cuaderno-pono";
import {
  buildChatMessageTraducciones,
  buildFichaPacienteTraducciones,
  enrichBitacoraEntryBilingue,
  enrichDocumentBilingue,
} from "@/lib/registros-bilingues";

function localizeNotebookForLang(
  notebook: PonoNotebookState,
  lang: "en" | "es"
): PonoNotebookState {
  return {
    ...notebook,
    mensajes: Array.isArray(notebook.mensajes)
      ? notebook.mensajes.map((m: any) => ({
          ...m,
          text:
            typeof m?.traducciones?.[lang] === "string" &&
            m.traducciones[lang].trim()
              ? m.traducciones[lang]
              : m.text,
        }))
      : [],
  };
}

async function loadAuthorizedFicha(req: NextRequest, requestedFichaId?: number) {
  const session = getSessionFromRequest(req);
  if (!session) return { session: null, ficha: null };

  let fichaId: number | null = null;
  if ((session.rol === "sanador" || session.rol === "admin") && requestedFichaId) {
    fichaId = Number(requestedFichaId);
  } else {
    fichaId = await resolveUserFichaId(session);
  }

  if (!fichaId) return { session, ficha: null };

  const { data: ficha } = await supabaseAdmin
    .from("ficha_paciente")
    .select("*")
    .eq("id", fichaId)
    .maybeSingle();

  return { session, ficha };
}

export async function GET(req: NextRequest) {
  try {
    const isEs = req.nextUrl.searchParams.get("lang") === "es";
    const { session, ficha } = await loadAuthorizedFicha(req);
    if (!session) {
      return NextResponse.json(
        { ok: false, error: isEs ? "Sesión no iniciada" : "Not signed in" },
        { status: 401 }
      );
    }
    if (!ficha) {
      return NextResponse.json(
        { ok: false, error: isEs ? "Ficha no encontrada" : "Patient chart not found" },
        { status: 404 }
      );
    }

    const notebook = localizeNotebookForLang(
      getInitialNotebookState(ficha, isEs),
      isEs ? "es" : "en"
    );
    return NextResponse.json({ ok: true, notebook });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo cargar el cuaderno" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "chat");
    const isEs = body.lang === "es";
    const today =
      typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
        ? body.today
        : new Date().toLocaleDateString("en-CA");

    const { session, ficha } = await loadAuthorizedFicha(req, body.fichaId);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sesión no iniciada" }, { status: 401 });
    }
    if (!ficha) {
      return NextResponse.json({ ok: false, error: "Ficha no encontrada" }, { status: 404 });
    }

    const diary =
      ficha.bienestar_diario && typeof ficha.bienestar_diario === "object"
        ? { ...ficha.bienestar_diario }
        : {};
    const currentNotebook = getInitialNotebookState(ficha, isEs);

    if (action === "clear_chat") {
      const nextNotebook: PonoNotebookState = {
        memoriaViva: currentNotebook.memoriaViva,
        mensajes: [],
      };
      diary._pono_notebook = nextNotebook;
      // Invalidar caché quincenal por si hace falta
      await supabaseAdmin
        .from("ficha_paciente")
        .update({ bienestar_diario: diary })
        .eq("id", ficha.id);

      return NextResponse.json({ ok: true, notebook: nextNotebook });
    }

    if (action === "register_uploaded_doc") {
      const docPayload = body.doc || {};
      const hintLang: "en" | "es" = isEs ? "es" : "en";
      const currentDocs = Array.isArray(ficha.documentos_oncologo)
        ? ficha.documentos_oncologo
        : [];

      const newDoc = await enrichDocumentBilingue(
        {
          id: Date.now(),
          titulo:
            String(docPayload.titulo || "").trim() ||
            String(
              docPayload.archivoNombre ||
                (isEs ? "Estudio clínico" : "Clinical study")
            ).replace(/\.[^.]+$/, ""),
          tipo:
            docPayload.tipo ||
            (isEs ? "Estudio / Documento clínico" : "Clinical Study / Document"),
          fecha: docPayload.fecha || today,
          notas: docPayload.notas || "",
          archivoNombre: docPayload.archivoNombre || "documento.pdf",
          archivoStorageName: docPayload.archivoStorageName || "",
          archivoRuta: docPayload.archivoRuta || "",
          mimeType: docPayload.mimeType || "",
          sizeBytes: Number(docPayload.sizeBytes || 0),
          resumenExtraido: docPayload.resumenExtraido || "",
          hallazgosClave: Array.isArray(docPayload.hallazgosClave)
            ? docPayload.hallazgosClave
            : [],
          categoriaOrigen:
            docPayload.categoriaOrigen === "sanador" ? "sanador" : "medico",
          subidoPor: session.rol === "cuidador" ? "cuidador" : "paciente",
        },
        null,
        hintLang
      );

      const updatedDocs = [newDoc, ...currentDocs];
      const { assistantMessage, updatedMemory } = buildDocUploadedAssistantNote({
        doc: newDoc,
        notebook: currentNotebook,
        isEs,
      });
      const assistantTr = await buildChatMessageTraducciones(
        assistantMessage.text,
        hintLang
      );
      const enrichedAssistantMsg = {
        ...assistantMessage,
        idioma_origen: assistantTr.idioma_origen,
        traducciones: assistantTr.traducciones,
      } as PonoNotebookMessage;

      const nextNotebook: PonoNotebookState = {
        memoriaViva: updatedMemory,
        mensajes: [...currentNotebook.mensajes, enrichedAssistantMsg].slice(-30),
      };

      diary._pono_notebook = nextNotebook;
      delete diary._pono_cached_reports;

      const { error: updErr } = await supabaseAdmin
        .from("ficha_paciente")
        .update({
          documentos_oncologo: updatedDocs,
          bienestar_diario: diary,
        })
        .eq("id", ficha.id);

      if (updErr) {
        return NextResponse.json({ ok: false, error: updErr.message }, { status: 500 });
      }

      return NextResponse.json({
        ok: true,
        doc: newDoc,
        docs: updatedDocs,
        notebook: localizeNotebookForLang(nextNotebook, isEs ? "es" : "en"),
      });
    }

    // action === "chat"
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json(
        { ok: false, error: isEs ? "Escribe un mensaje" : "Write a message" },
        { status: 400 }
      );
    }

    const { data: sessionsData } = await supabaseAdmin
      .from("citas_y_bitacora_sanador")
      .select("*")
      .eq("ficha_paciente_id", ficha.id);
    const healerSessions = Array.isArray(sessionsData) ? sessionsData : [];

    const { data: speakerRow } = await supabaseAdmin
      .from("usuarios")
      .select("nombre")
      .eq("id", session.userId)
      .maybeSingle();
    const speakerRole: "paciente" | "cuidador" =
      session.rol === "cuidador" ? "cuidador" : "paciente";
    const speakerName = String(speakerRow?.nombre || "").trim();

    const turnResult = await processNotebookChatTurn({
      message,
      ficha,
      healerSessions,
      notebook: currentNotebook,
      today,
      isEs,
      speakerRole,
      speakerName,
    });

    const hintLang: "en" | "es" = isEs ? "es" : "en";
    const [userMsgTr, assistantMsgTr] = await Promise.all([
      buildChatMessageTraducciones(message, hintLang),
      buildChatMessageTraducciones(turnResult.reply, hintLang),
    ]);

    const userMsg = {
      id: `msg-${Date.now()}-u`,
      role: "user",
      authorRole: speakerRole,
      authorName: speakerName,
      text: message,
      idioma_origen: userMsgTr.idioma_origen,
      traducciones: userMsgTr.traducciones,
      createdAt: new Date().toISOString(),
    } as PonoNotebookMessage;

    const assistantMsg = {
      id: `msg-${Date.now() + 1}-a`,
      role: "assistant",
      text: turnResult.reply,
      idioma_origen: assistantMsgTr.idioma_origen,
      traducciones: assistantMsgTr.traducciones,
      createdAt: new Date().toISOString(),
      citedSources: turnResult.citedSources,
      savedAsAdvance: Boolean(
        turnResult.isNewAdvanceOrFact && turnResult.structuredEntry?.shouldSaveTimeline
      ),
    } as PonoNotebookMessage;

    const nextNotebook: PonoNotebookState = {
      memoriaViva: turnResult.updatedMemory,
      mensajes: [...currentNotebook.mensajes, userMsg, assistantMsg].slice(-30),
    };

    diary._pono_notebook = nextNotebook;
    if (turnResult.isNewAdvanceOrFact) {
      delete diary._pono_cached_reports;
    }

    const dbPatch: Record<string, any> = {
      bienestar_diario: diary,
    };

    let newTimelineEntry: any = null;
    if (turnResult.structuredEntry?.shouldSaveTimeline) {
      const currentTimeline = Array.isArray(ficha.bitacora_clinica)
        ? ficha.bitacora_clinica
        : [];
      newTimelineEntry = await enrichBitacoraEntryBilingue(
        {
          id: Date.now(),
          fecha: turnResult.structuredEntry.fecha || today,
          tipo: turnResult.structuredEntry.tipo || "nota",
          titulo: turnResult.structuredEntry.titulo,
          detalle: turnResult.structuredEntry.detalle,
          medico: "",
          lugar: "",
          etiquetas: ["cuaderno-pono"],
          origen: "cuaderno",
          registradoPor: speakerName,
          registradoPorRol: speakerRole,
          creado_en: new Date().toISOString(),
        },
        null,
        hintLang
      );
      dbPatch.bitacora_clinica = [newTimelineEntry, ...currentTimeline];

      if (
        turnResult.structuredEntry.detectedDiagnosis &&
        !String(ficha.historia_medica || "").trim()
      ) {
        dbPatch.historia_medica = turnResult.structuredEntry.detectedDiagnosis;
        dbPatch.traducciones = await buildFichaPacienteTraducciones(
          { historia_medica: turnResult.structuredEntry.detectedDiagnosis },
          ficha,
          hintLang
        );
      }
    }

    const { error: saveErr } = await supabaseAdmin
      .from("ficha_paciente")
      .update(dbPatch)
      .eq("id", ficha.id);

    if (saveErr) {
      return NextResponse.json({ ok: false, error: saveErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      notebook: localizeNotebookForLang(nextNotebook, hintLang),
      newTimelineEntry,
      updatedHistoria: dbPatch.historia_medica,
    });
  } catch (err: any) {
    console.error("Error en POST /api/pono/cuaderno:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "No se pudo procesar tu mensaje" },
      { status: 500 }
    );
  }
}
