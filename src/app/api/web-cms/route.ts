import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { traducirBilingue } from "@/lib/traductor";
import {
  DEFAULT_WEB_CMS,
  mergeWebCmsConfig,
  type WebCmsBlockKey,
} from "@/lib/web-cms";

export const dynamic = "force-dynamic";

const VALID_BLOCKS = new Set<WebCmsBlockKey>(
  Object.keys(DEFAULT_WEB_CMS) as WebCmsBlockKey[]
);

async function resolveAdminUser(req: NextRequest) {
  const session = verifyRoleSessionFromCookies(req.cookies, "admin");
  if (!session?.userId) return null;
  const { data } = await supabaseAdmin
    .from("usuarios")
    .select("id, nombre, correo, rol")
    .eq("id", session.userId)
    .maybeSingle();
  return data && data.rol === "admin" ? data : null;
}

function isBilingualPair(val: any): val is { es: string; en: string } {
  return (
    val &&
    typeof val === "object" &&
    !Array.isArray(val) &&
    Object.keys(val).length === 2 &&
    typeof val.es === "string" &&
    typeof val.en === "string"
  );
}

async function autoTranslateBlockData(
  node: any,
  sourceLang: "es" | "en"
): Promise<any> {
  if (node === null || node === undefined) return node;
  if (Array.isArray(node)) {
    return Promise.all(
      node.map((item) => autoTranslateBlockData(item, sourceLang))
    );
  }
  if (isBilingualPair(node)) {
    const srcText = (node[sourceLang] || "").trim();
    if (!srcText) return node;
    const tr = await traducirBilingue(srcText);
    return sourceLang === "es"
      ? { es: node.es, en: tr.en || node.en }
      : { es: tr.es || node.es, en: node.en };
  }
  if (typeof node === "object") {
    // Caso especial: cinta Marquee (wordsEs / wordsEn)
    if (
      typeof node.wordsEs === "string" &&
      typeof node.wordsEn === "string"
    ) {
      const srcStr = sourceLang === "es" ? node.wordsEs : node.wordsEn;
      const parts = srcStr
        .split("·")
        .map((w: string) => w.trim())
        .filter(Boolean);
      const translatedParts = await Promise.all(
        parts.map(async (w: string) => {
          const tr = await traducirBilingue(w);
          return sourceLang === "es" ? tr.en || w : tr.es || w;
        })
      );
      const joined = translatedParts.join(" · ");
      return {
        ...node,
        wordsEs: sourceLang === "es" ? node.wordsEs : joined,
        wordsEn: sourceLang === "en" ? node.wordsEn : joined,
      };
    }

    const entries = await Promise.all(
      Object.entries(node).map(async ([k, v]) => [
        k,
        await autoTranslateBlockData(v, sourceLang),
      ])
    );
    return Object.fromEntries(entries);
  }
  return node;
}

export async function GET() {
  try {
    const { data: rows, error } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, nivel, disponibilidad_horaria, estado")
      .eq("nivel", "__WEB_CMS__");

    if (error) {
      return NextResponse.json({
        ok: true,
        config: DEFAULT_WEB_CMS,
      });
    }

    const activeRows = (rows || []).filter((r: any) => r.estado !== "inactivo");
    const config = mergeWebCmsConfig(activeRows);

    return NextResponse.json(
      { ok: true, config },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({ ok: true, config: DEFAULT_WEB_CMS });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const adminUser = await resolveAdminUser(req);
    if (!adminUser) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión como administrador." },
        { status: 401 }
      );
    }

    const body = await req.json();
    const blockKey = String(body.blockKey || "").trim() as WebCmsBlockKey;
    if (!VALID_BLOCKS.has(blockKey)) {
      return NextResponse.json(
        { ok: false, error: "Bloque del sitio web no válido." },
        { status: 400 }
      );
    }

    let blockData = body.data;
    if (!blockData || typeof blockData !== "object") {
      return NextResponse.json(
        { ok: false, error: "Datos del bloque inválidos." },
        { status: 400 }
      );
    }

    if (body.autoTranslateFrom === "es" || body.autoTranslateFrom === "en") {
      blockData = await autoTranslateBlockData(blockData, body.autoTranslateFrom);
    }

    const { data: existingRows } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, disponibilidad_horaria")
      .eq("nivel", "__WEB_CMS__");

    const existing = (existingRows || []).find(
      (r: any) =>
        r.disponibilidad_horaria?.blockKey === blockKey || r.titulo_es === blockKey
    );

    const rowPayload = {
      tipo_registro: "contenido",
      tipo_contenido: "guia_autocuidado",
      titulo_es: blockKey,
      titulo_en: blockKey,
      descripcion_es: `Configuración Web CMS: ${blockKey}`,
      descripcion_en: `Web CMS Config: ${blockKey}`,
      nivel: "__WEB_CMS__",
      publico_objetivo: "ambos",
      es_gratuito: true,
      costo_usd: 0,
      estado: "activo",
      disponibilidad_horaria: {
        blockKey,
        data: blockData,
        updatedBy: adminUser.nombre || adminUser.correo || "Admin",
        updatedAt: new Date().toISOString(),
      },
    };

    if (existing?.id) {
      const { error: updErr } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .update(rowPayload)
        .eq("id", existing.id);
      if (updErr) {
        return NextResponse.json(
          { ok: false, error: updErr.message },
          { status: 400 }
        );
      }
    } else {
      const { error: insErr } = await supabaseAdmin
        .from("sanadores_y_contenidos")
        .insert({
          sanador_usuario_id: adminUser.id,
          ...rowPayload,
        });
      if (insErr) {
        return NextResponse.json(
          { ok: false, error: insErr.message },
          { status: 400 }
        );
      }
    }

    return NextResponse.json({ ok: true, blockKey, data: blockData });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error guardando configuración web." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const adminUser = await resolveAdminUser(req);
    if (!adminUser) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión como administrador." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const blockKey = String(searchParams.get("block") || "").trim() as WebCmsBlockKey;
    if (!VALID_BLOCKS.has(blockKey)) {
      return NextResponse.json(
        { ok: false, error: "Bloque no válido." },
        { status: 400 }
      );
    }

    const { data: existingRows } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, disponibilidad_horaria")
      .eq("nivel", "__WEB_CMS__");

    const ids = (existingRows || [])
      .filter(
        (r: any) =>
          r.disponibilidad_horaria?.blockKey === blockKey || r.titulo_es === blockKey
      )
      .map((r: any) => r.id);

    if (ids.length > 0) {
      await supabaseAdmin
        .from("sanadores_y_contenidos")
        .delete()
        .in("id", ids);
    }

    return NextResponse.json({
      ok: true,
      blockKey,
      data: DEFAULT_WEB_CMS[blockKey],
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Error restaurando bloque." },
      { status: 500 }
    );
  }
}
