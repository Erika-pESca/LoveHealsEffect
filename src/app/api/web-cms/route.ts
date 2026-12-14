import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { verifyRoleSessionFromCookies } from "@/lib/auth";
import { traducirLista } from "@/lib/traductor";
import { validateAndRouteCmsBlock } from "@/lib/validador-idioma-cms";
import { obtenerEstadoSitioWebCmsServidor } from "@/lib/web-cms-servidor";
import {
  composeBlockFromDb,
  DEFAULT_SITE_LANGUAGE_CONFIG,
  DEFAULT_WEB_CMS,
  extractSiteLanguageConfigFromRow,
  FALLBACK_DEFAULT_LOCALE,
  normalizeCmsLocale,
  splitBlockForDb,
  WEB_CMS_CONFIG_KEY,
  type SupportedCmsLocale,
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

export async function GET() {
  try {
    const state = await obtenerEstadoSitioWebCmsServidor();
    return NextResponse.json(
      {
        ok: true,
        config: state.config,
        languageConfig: state.languageConfig,
        defaultLocale: state.languageConfig.defaultLocale,
        activeLocales: state.languageConfig.activeLocales,
        customizedBlocks: state.customizedBlocks,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({
      ok: true,
      config: DEFAULT_WEB_CMS,
      languageConfig: DEFAULT_SITE_LANGUAGE_CONFIG,
      defaultLocale: FALLBACK_DEFAULT_LOCALE,
      activeLocales: DEFAULT_SITE_LANGUAGE_CONFIG.activeLocales,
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
    const adminLabel = adminUser.nombre || adminUser.correo || "Admin";
    const now = new Date().toISOString();

    // Actualización del idioma nativo por defecto en la fila `__config__` de `web_cms`
    if (
      body.blockKey === WEB_CMS_CONFIG_KEY ||
      body.action === "set-default-locale"
    ) {
      const nextDefault: SupportedCmsLocale = normalizeCmsLocale(
        body.defaultLocale,
        FALLBACK_DEFAULT_LOCALE
      );

      const { data: existingCfg } = await supabaseAdmin
        .from("web_cms")
        .select("*")
        .eq("clave", WEB_CMS_CONFIG_KEY)
        .maybeSingle();

      const datosCompartidos = {
        ...(existingCfg?.datos_compartidos || {}),
        idiomas_activos: Array.isArray(
          existingCfg?.datos_compartidos?.idiomas_activos
        )
          ? existingCfg.datos_compartidos.idiomas_activos
          : ["en", "es"],
      };
      const traducciones = existingCfg?.traducciones || {
        en: { nombre: "English" },
        es: { nombre: "Español" },
      };

      const cfgPayload = {
        clave: WEB_CMS_CONFIG_KEY,
        idioma_defecto: nextDefault,
        datos_compartidos: datosCompartidos,
        traducciones,
        idioma_ultima_edicion: nextDefault,
        actualizado_por: adminLabel,
        actualizado_en: now,
      };

      if (existingCfg?.id) {
        const { error: updErr } = await supabaseAdmin
          .from("web_cms")
          .update(cfgPayload)
          .eq("id", existingCfg.id);
        if (updErr) {
          return NextResponse.json(
            { ok: false, error: updErr.message },
            { status: 400 }
          );
        }
      } else {
        const { error: insErr } = await supabaseAdmin
          .from("web_cms")
          .insert(cfgPayload);
        if (insErr) {
          return NextResponse.json(
            { ok: false, error: insErr.message },
            { status: 400 }
          );
        }
      }

      const languageConfig = extractSiteLanguageConfigFromRow(cfgPayload);
      return NextResponse.json({
        ok: true,
        languageConfig,
        defaultLocale: languageConfig.defaultLocale,
      });
    }

    const blockKey = String(body.blockKey || "").trim() as WebCmsBlockKey;
    if (!VALID_BLOCKS.has(blockKey)) {
      return NextResponse.json(
        { ok: false, error: "Bloque del sitio web no válido." },
        { status: 400 }
      );
    }

    const rawBlockData = body.data;
    if (!rawBlockData || typeof rawBlockData !== "object") {
      return NextResponse.json(
        { ok: false, error: "Datos del bloque inválidos." },
        { status: 400 }
      );
    }

    // Asegura que la tabla `web_cms` esté inicializada antes de leer la versión previa
    await obtenerEstadoSitioWebCmsServidor();

    const { data: rowsInDb, error: readErr } = await supabaseAdmin
      .from("web_cms")
      .select("*")
      .in("clave", [WEB_CMS_CONFIG_KEY, blockKey]);

    if (readErr) {
      return NextResponse.json(
        {
          ok: false,
          error: `Error accediendo a la tabla web_cms (${readErr.message}). Ejecuta la migración de database/schema.sql en Supabase.`,
        },
        { status: 500 }
      );
    }

    const configRow = (rowsInDb || []).find(
      (r: any) => r?.clave === WEB_CMS_CONFIG_KEY
    );
    const existingRow = (rowsInDb || []).find(
      (r: any) => r?.clave === blockKey
    );

    const defaultLocale = normalizeCmsLocale(
      configRow?.idioma_defecto,
      FALLBACK_DEFAULT_LOCALE
    );

    const prevBlockData = existingRow
      ? composeBlockFromDb(blockKey, existingRow)
      : DEFAULT_WEB_CMS[blockKey];

    const preferredLang: "en" | "es" = normalizeCmsLocale(
      body.editLang ?? body.autoTranslateFrom,
      defaultLocale
    );
    const dualLang = Boolean(body.dualLang);
    const autoTranslate =
      typeof body.autoTranslate === "boolean"
        ? body.autoTranslate
        : body.autoTranslateFrom === "es" || body.autoTranslateFrom === "en";

    // Validador inteligente EN <-> ES: detecta idioma real, ubica cada texto en su idioma y traduce el par
    const { block: validatedBlock, stats } = await validateAndRouteCmsBlock(
      rawBlockData,
      prevBlockData,
      {
        preferredLang,
        autoTranslate,
        dualLang,
        translateBatch: traducirLista,
        fallbackBlock: body.clientTranslatedData,
      }
    );

    const { datos_compartidos, traducciones } = splitBlockForDb(
      blockKey,
      validatedBlock
    );

    const dominantLang: "en" | "es" =
      stats.detectedEs > stats.detectedEn
        ? "es"
        : stats.detectedEn > stats.detectedEs
        ? "en"
        : preferredLang;

    const rowPayload = {
      clave: blockKey,
      idioma_defecto: defaultLocale,
      datos_compartidos,
      traducciones,
      idioma_ultima_edicion: dominantLang,
      actualizado_por: adminLabel,
      actualizado_en: now,
    };

    if (existingRow?.id) {
      const { error: updErr } = await supabaseAdmin
        .from("web_cms")
        .update(rowPayload)
        .eq("id", existingRow.id);
      if (updErr) {
        return NextResponse.json(
          { ok: false, error: updErr.message },
          { status: 400 }
        );
      }
    } else {
      const { error: insErr } = await supabaseAdmin
        .from("web_cms")
        .insert(rowPayload);
      if (insErr) {
        return NextResponse.json(
          { ok: false, error: insErr.message },
          { status: 400 }
        );
      }
    }

    const normalizedBlock = composeBlockFromDb(blockKey, rowPayload);

    return NextResponse.json({
      ok: true,
      blockKey,
      data: normalizedBlock,
      validation: stats,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || "Error guardando configuración web.",
      },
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
    const blockKey = String(
      searchParams.get("block") || ""
    ).trim() as WebCmsBlockKey;
    if (!VALID_BLOCKS.has(blockKey)) {
      return NextResponse.json(
        { ok: false, error: "Bloque no válido." },
        { status: 400 }
      );
    }

    const { datos_compartidos, traducciones } = splitBlockForDb(
      blockKey,
      DEFAULT_WEB_CMS[blockKey]
    );
    const now = new Date().toISOString();

    const { data: existingRow } = await supabaseAdmin
      .from("web_cms")
      .select("id, idioma_defecto")
      .eq("clave", blockKey)
      .maybeSingle();

    const resetPayload = {
      clave: blockKey,
      idioma_defecto: existingRow?.idioma_defecto || FALLBACK_DEFAULT_LOCALE,
      datos_compartidos,
      traducciones,
      idioma_ultima_edicion: FALLBACK_DEFAULT_LOCALE,
      actualizado_por: "system",
      actualizado_en: now,
    };

    if (existingRow?.id) {
      await supabaseAdmin
        .from("web_cms")
        .update(resetPayload)
        .eq("id", existingRow.id);
    } else {
      await supabaseAdmin.from("web_cms").insert(resetPayload);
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
