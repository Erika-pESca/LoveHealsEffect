import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { looksEnglish, looksSpanish, traducirLista } from "@/lib/traductor";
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

/**
 * Traduce por lote en una sola operación todos los campos del bloque desde `sourceLang`
 * hacia el otro idioma cuando el modo Auto-traducir está activo, garantizando que nunca
 * quede un texto antiguo o por defecto sin actualizar en el otro idioma.
 */
async function autoTranslateBlockData(
  rootNode: any,
  _rootPrevNode: any,
  sourceLang: "es" | "en"
): Promise<any> {
  const targetLang = sourceLang === "es" ? "en" : "es";
  const cloned = JSON.parse(JSON.stringify(rootNode));
  const queue: Array<{ text: string; apply: (translated: string) => void }> = [];

  function walk(node: any) {
    if (node === null || node === undefined) return;
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item));
      return;
    }
    if (isBilingualPair(node)) {
      const srcText = (node[sourceLang] || "").trim();
      if (!srcText) {
        node.es = "";
        node.en = "";
        return;
      }

      queue.push({
        text: srcText,
        apply: (translated) => {
          const cleanTr = (translated || "").trim();
          const existingTarget = (node[targetLang] || "").trim();
          if (
            cleanTr &&
            cleanTr.toLowerCase() !== srcText.toLowerCase()
          ) {
            node[targetLang] = cleanTr;
          } else if (
            existingTarget &&
            existingTarget.toLowerCase() !== srcText.toLowerCase()
          ) {
            // Preserva la traducción válida enviada por el navegador si el servidor no pudo traducir
            node[targetLang] = existingTarget;
          } else {
            node[targetLang] = cleanTr || existingTarget || srcText;
          }
        },
      });
      return;
    }
    if (typeof node === "object") {
      if (
        typeof node.wordsEs === "string" &&
        typeof node.wordsEn === "string"
      ) {
        const srcStr = (
          sourceLang === "es" ? node.wordsEs : node.wordsEn
        ).trim();

        const parts = srcStr
          .split("·")
          .map((w: string) => w.trim())
          .filter(Boolean);

        if (parts.length > 0) {
          const translatedParts: string[] = [...parts];
          parts.forEach((part: string, idx: number) => {
            queue.push({
              text: part,
              apply: (translated) => {
                const cleanTr = (translated || "").trim();
                translatedParts[idx] = cleanTr || part;
                const joined = translatedParts.join(" · ");
                const existingOpposite = (
                  sourceLang === "es" ? node.wordsEn : node.wordsEs
                ).trim();
                if (
                  cleanTr &&
                  cleanTr.toLowerCase() === part.toLowerCase() &&
                  existingOpposite &&
                  existingOpposite.toLowerCase() !== srcStr.toLowerCase()
                ) {
                  return;
                }
                if (sourceLang === "es") {
                  node.wordsEn = joined;
                } else {
                  node.wordsEs = joined;
                }
              },
            });
          });
        } else {
          node.wordsEs = "";
          node.wordsEn = "";
        }
        return;
      }

      Object.keys(node).forEach((k) => {
        walk(node[k]);
      });
    }
  }

  walk(cloned);

  if (queue.length > 0) {
    const translated = await traducirLista(
      queue.map((q) => q.text),
      sourceLang,
      targetLang
    );
    queue.forEach((q, idx) => {
      q.apply(translated[idx] ?? q.text);
    });
  }

  return cloned;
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
        customizedBlocks: [],
      });
    }

    const activeRows = (rows || []).filter((r: any) => r.estado !== "inactivo");
    const config = mergeWebCmsConfig(activeRows);
    const customizedBlocks = activeRows
      .map(
        (r: any) =>
          (r.disponibilidad_horaria?.blockKey || r.titulo_es) as WebCmsBlockKey
      )
      .filter((k: WebCmsBlockKey) => VALID_BLOCKS.has(k));

    return NextResponse.json(
      { ok: true, config, customizedBlocks },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({
      ok: true,
      config: DEFAULT_WEB_CMS,
      customizedBlocks: [],
    });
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

    const { data: existingRows } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, disponibilidad_horaria")
      .eq("nivel", "__WEB_CMS__");

    const existing = (existingRows || []).find(
      (r: any) =>
        r.disponibilidad_horaria?.blockKey === blockKey || r.titulo_es === blockKey
    );

    const prevBlockData =
      existing?.disponibilidad_horaria?.data ?? DEFAULT_WEB_CMS[blockKey];

    if (body.autoTranslateFrom === "es" || body.autoTranslateFrom === "en") {
      blockData = await autoTranslateBlockData(
        blockData,
        prevBlockData,
        body.autoTranslateFrom
      );
    }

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

    const normalizedBlock = mergeWebCmsConfig([
      {
        nivel: "__WEB_CMS__",
        titulo_es: blockKey,
        disponibilidad_horaria: { blockKey, data: blockData },
      },
    ])[blockKey];

    return NextResponse.json({ ok: true, blockKey, data: normalizedBlock });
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
