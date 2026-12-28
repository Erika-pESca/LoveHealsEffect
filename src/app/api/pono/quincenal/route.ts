import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getSessionFromRequest, resolveUserFichaId } from "@/lib/local-documents";
import { generateAndPersistQuincenalSynthesis } from "@/lib/memoria-quincenal-pono";
import { buildFichaPacienteTraducciones } from "@/lib/registros-bilingues";

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromRequest(req);
    if (!session) {
      return NextResponse.json({ ok: false, error: "Sesión no iniciada" }, { status: 401 });
    }
    if (session.rol !== "paciente") {
      return NextResponse.json(
        {
          ok: false,
          error: "Por normativa de privacidad, solo la paciente titular puede generar o descargar reportes.",
        },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const audience: "medico" | "sanador" =
      body.audience === "sanador" ? "sanador" : "medico";
    const isEs = body.lang === "es";
    const forceRefresh = Boolean(body.forceRefresh);

    const fichaId = await resolveUserFichaId(session);

    if (!fichaId) {
      return NextResponse.json(
        { ok: false, error: "Ficha de paciente no encontrada" },
        { status: 404 }
      );
    }

    const [{ data: ficha }, { data: sessionsData }, { data: contentsData }] =
      await Promise.all([
        supabaseAdmin
          .from("ficha_paciente")
          .select("*")
          .eq("id", fichaId)
          .maybeSingle(),
        supabaseAdmin
          .from("citas_y_bitacora_sanador")
          .select("*")
          .eq("ficha_paciente_id", fichaId),
        supabaseAdmin.from("sanadores_y_contenidos").select("*"),
      ]);

    if (!ficha) {
      return NextResponse.json(
        { ok: false, error: "Ficha no encontrada" },
        { status: 404 }
      );
    }

    const timeline = Array.isArray(ficha.bitacora_clinica)
      ? ficha.bitacora_clinica
      : [];
    const healerSessions = Array.isArray(sessionsData) ? sessionsData : [];
    const resources = Array.isArray(contentsData)
      ? contentsData.filter(
          (c: any) =>
            (c.tipo_registro === "contenido" || c.tipo_registro === "workshop") &&
            c.nivel !== "__CAT_RECURSO__"
        )
      : [];

    const { synthesis, updatedDiary, diaryChanged } =
      await generateAndPersistQuincenalSynthesis({
        ficha,
        timeline,
        healerSessions,
        resources,
        audience,
        isEs,
        forceRefresh,
      });

    if (diaryChanged) {
      const nextSummary = `${synthesis.executiveSummary}\n\n${isEs ? "Comparativa 30 días" : "30-day comparison"}: ${synthesis.comparisonWithPrevious}`;
      const fichaTrad = await buildFichaPacienteTraducciones(
        { resumen_ia_pono: nextSummary },
        ficha,
        isEs ? "es" : "en"
      );
      await supabaseAdmin
        .from("ficha_paciente")
        .update({
          bienestar_diario: updatedDiary,
          resumen_ia_pono: nextSummary,
          resumen_ia_actualizado_en: new Date().toISOString(),
          traducciones: fichaTrad,
        })
        .eq("id", ficha.id);
    }

    return NextResponse.json({
      ok: true,
      synthesis,
    });
  } catch (error: any) {
    console.error("Error en POST /api/pono/quincenal:", error);
    return NextResponse.json(
      { ok: false, error: error?.message || "No se pudo generar la síntesis" },
      { status: 500 }
    );
  }
}
