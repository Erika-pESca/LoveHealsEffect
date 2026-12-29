import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSessionFromRequest, resolveUserFichaId } from "@/lib/local-documents";
import {
  buildDocUploadedAssistantNote,
  extractHashtags,
  getInitialNotebookState,
  processNotebookChatTurn,
  type PonoNotebookMessage,
  type PonoNotebookState,
  type WellnessJournalNote,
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

async function loadWellnessNotes(ficha: any): Promise<WellnessJournalNote[]> {
  const diary =
    ficha?.bienestar_diario && typeof ficha.bienestar_diario === "object"
      ? ficha.bienestar_diario
      : {};
  const fallbackNotes: WellnessJournalNote[] = Array.isArray(diary._wellness_notes)
    ? diary._wellness_notes
    : [];

  try {
    const { data, error } = await supabaseAdmin
      .from("notas_bienestar_paciente")
      .select("*")
      .eq("ficha_paciente_id", ficha.id)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(200);

    if (error || !Array.isArray(data)) {
      return fallbackNotes;
    }

    const dbNotes: WellnessJournalNote[] = data.map((row: any) => {
      const storedTags = Array.isArray(row.etiquetas)
        ? row.etiquetas
        : Array.isArray(row.traducciones?._tags)
          ? row.traducciones._tags
          : [];
      return {
        id: String(row.id),
        text: String(row.contenido || ""),
        mood: String(row.estado_animo || ""),
        moodLabel: String(row.estado_animo_etiqueta || ""),
        tags: extractHashtags(String(row.contenido || ""), storedTags),
        date: String(row.fecha || ""),
        createdAt: String(row.creado_en || ""),
        authorName: String(row.autor_nombre || ""),
        esMomentoPositivo: row.es_momento_positivo !== false,
      };
    });

    return dbNotes.length > 0 ? dbNotes : fallbackNotes;
  } catch {
    return fallbackNotes;
  }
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
    const wellnessNotes = await loadWellnessNotes(ficha);
    return NextResponse.json({ ok: true, notebook, wellnessNotes });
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

      const docTags = extractHashtags(
        `${docPayload.notas || ""} ${docPayload.titulo || ""}`,
        Array.isArray(docPayload.etiquetas) ? docPayload.etiquetas : []
      );
      const isPersonalMemory =
        docTags.length > 0 ||
        Boolean(String(docPayload.notas || "").trim()) ||
        Boolean(String(docPayload.estadoAnimo || "").trim());

      const newDoc = await enrichDocumentBilingue(
        {
          id: Date.now(),
          titulo:
            String(docPayload.titulo || "").trim() ||
            String(
              docPayload.archivoNombre ||
                (isEs ? "Recuerdo personal" : "Personal memory")
            ).replace(/\.[^.]+$/, ""),
          tipo:
            docPayload.tipo ||
            (isPersonalMemory
              ? isEs
                ? "Recuerdo personal"
                : "Personal memory"
              : isEs
                ? "Archivo personal"
                : "Personal file"),
          fecha: docPayload.fecha || today,
          notas: String(docPayload.notas || "").trim(),
          etiquetas: docTags,
          estadoAnimo: String(docPayload.estadoAnimo || "").trim(),
          estadoAnimoLabel: String(docPayload.estadoAnimoLabel || "").trim(),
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

    if (action === "save_wellness_note") {
      const text = String(body.text || "").trim();
      if (!text) {
        return NextResponse.json(
          { ok: false, error: isEs ? "Escribe una nota primero" : "Write a note first" },
          { status: 400 }
        );
      }
      const { data: speakerRow } = await supabaseAdmin
        .from("usuarios")
        .select("nombre")
        .eq("id", session.userId)
        .maybeSingle();

      const mood = String(body.mood || "").trim();
      const moodLabel = String(body.moodLabel || "").trim();
      const tags = extractHashtags(text, Array.isArray(body.tags) ? body.tags : []);
      const authorName = String(speakerRow?.nombre || "").trim();
      const autorRol: "paciente" | "cuidador" =
        session.rol === "cuidador" ? "cuidador" : "paciente";
      const esMomentoPositivo = !["sad", "anxious"].includes(mood);

      let savedNote: WellnessJournalNote | null = null;
      try {
        const basePayload = {
          ficha_paciente_id: ficha.id,
          usuario_id: session.userId,
          autor_rol: autorRol,
          autor_nombre: authorName,
          estado_animo: mood,
          estado_animo_etiqueta: moodLabel,
          contenido: text,
          fecha: today,
          es_momento_positivo: esMomentoPositivo,
          traducciones: tags.length > 0 ? { _tags: tags } : {},
        };

        let { data: inserted, error: insErr } = await supabaseAdmin
          .from("notas_bienestar_paciente")
          .insert({ ...basePayload, etiquetas: tags })
          .select("*")
          .single();

        if (insErr) {
          const retry = await supabaseAdmin
            .from("notas_bienestar_paciente")
            .insert(basePayload)
            .select("*")
            .single();
          inserted = retry.data;
          insErr = retry.error;
        }

        if (!insErr && inserted) {
          savedNote = {
            id: String(inserted.id),
            text: String(inserted.contenido || text),
            mood: String(inserted.estado_animo || mood),
            moodLabel: String(inserted.estado_animo_etiqueta || moodLabel),
            tags,
            date: String(inserted.fecha || today),
            createdAt: String(inserted.creado_en || new Date().toISOString()),
            authorName: String(inserted.autor_nombre || authorName),
            esMomentoPositivo: inserted.es_momento_positivo !== false,
          };
        }
      } catch {
        // Fallback a bienestar_diario._wellness_notes si la tabla aún no se ejecutó en Supabase
      }

      if (!savedNote) {
        const existingNotes = Array.isArray(diary._wellness_notes) ? diary._wellness_notes : [];
        savedNote = {
          id: `wn-${Date.now()}`,
          text,
          mood,
          moodLabel,
          tags,
          date: today,
          createdAt: new Date().toISOString(),
          authorName,
          esMomentoPositivo,
        };
        diary._wellness_notes = [savedNote, ...existingNotes].slice(0, 200);

        const { error: noteErr } = await supabaseAdmin
          .from("ficha_paciente")
          .update({ bienestar_diario: diary })
          .eq("id", ficha.id);

        if (noteErr) {
          return NextResponse.json({ ok: false, error: noteErr.message }, { status: 500 });
        }
      }

      const wellnessNotes = await loadWellnessNotes(ficha);
      return NextResponse.json({ ok: true, note: savedNote, wellnessNotes });
    }

    if (action === "delete_wellness_note") {
      const noteId = String(body.noteId || "").trim();
      if (/^\d+$/.test(noteId)) {
        await supabaseAdmin
          .from("notas_bienestar_paciente")
          .delete()
          .eq("id", Number(noteId))
          .eq("ficha_paciente_id", ficha.id);
      }

      const existingNotes = Array.isArray(diary._wellness_notes) ? diary._wellness_notes : [];
      if (existingNotes.some((n: any) => String(n?.id || "") === noteId)) {
        diary._wellness_notes = existingNotes.filter((n: any) => String(n?.id || "") !== noteId);
        await supabaseAdmin
          .from("ficha_paciente")
          .update({ bienestar_diario: diary })
          .eq("id", ficha.id);
      }

      const wellnessNotes = await loadWellnessNotes(ficha);
      return NextResponse.json({ ok: true, wellnessNotes });
    }

    // action === "chat"
    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json(
        { ok: false, error: isEs ? "Escribe un mensaje" : "Write a message" },
        { status: 400 }
      );
    }

    const [{ data: sessionsData }, { data: resourcesData }, wellnessNotes] = await Promise.all([
      supabaseAdmin
        .from("citas_y_bitacora_sanador")
        .select("*")
        .eq("ficha_paciente_id", ficha.id),
      supabaseAdmin
        .from("sanadores_y_contenidos")
        .select("id, tipo_contenido, titulo_es, titulo_en, descripcion_es, descripcion_en, etiquetas_emocionales, es_gratuito")
        .eq("tipo_registro", "contenido")
        .eq("estado", "activo")
        .limit(20),
      loadWellnessNotes(ficha),
    ]);
    const healerSessions = Array.isArray(sessionsData) ? sessionsData : [];
    const resourcesList = Array.isArray(resourcesData) ? resourcesData : [];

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
      resources: resourcesList,
      wellnessNotes,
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
      matchedMemories: turnResult.matchedMemories,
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
