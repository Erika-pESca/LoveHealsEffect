import { supabaseAdmin } from "@/lib/supabase";
import {
  composeWebCmsFromTableRows,
  createInitialWebCmsRows,
  DEFAULT_SITE_LANGUAGE_CONFIG,
  DEFAULT_WEB_CMS,
  FALLBACK_DEFAULT_LOCALE,
  mergeWebCmsConfig,
  WEB_CMS_CONFIG_KEY,
  type SiteLanguageConfig,
  type WebCmsBlockKey,
  type WebCmsConfig,
} from "@/lib/web-cms";

export interface SitioWebCmsServidorState {
  config: WebCmsConfig;
  languageConfig: SiteLanguageConfig;
  customizedBlocks: WebCmsBlockKey[];
}

async function readLegacySanadoresWebCms(): Promise<WebCmsConfig> {
  try {
    const { data: legacyRows, error } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, nivel, disponibilidad_horaria, estado")
      .eq("nivel", "__WEB_CMS__");

    if (error || !Array.isArray(legacyRows) || legacyRows.length === 0) {
      return DEFAULT_WEB_CMS;
    }

    const active = legacyRows.filter((r: any) => r.estado !== "inactivo");
    return active.length > 0 ? mergeWebCmsConfig(active) : DEFAULT_WEB_CMS;
  } catch {
    return DEFAULT_WEB_CMS;
  }
}

/**
 * Carga en el servidor (SSR y API) tanto la configuración de idioma nativo (`__config__`)
 * como todos los bloques bilingües (`en`, `es`, ...) desde la tabla única `web_cms`.
 * Si la tabla `web_cms` está recién creada y vacía, la puebla automáticamente con ambos idiomas.
 */
export async function obtenerEstadoSitioWebCmsServidor(): Promise<SitioWebCmsServidorState> {
  try {
    const { data: rows, error } = await supabaseAdmin
      .from("web_cms")
      .select("*");

    if (error) {
      // Respaldo seguro si aún no se ejecutó la migración SQL de `web_cms` en Supabase remoto
      const legacyConfig = await readLegacySanadoresWebCms();
      return {
        config: legacyConfig,
        languageConfig: DEFAULT_SITE_LANGUAGE_CONFIG,
        customizedBlocks: [],
      };
    }

    let currentRows = Array.isArray(rows) ? rows : [];

    // Si la tabla existe pero está vacía, sembrar `__config__` + los 12 bloques con EN y ES
    if (currentRows.length === 0) {
      const migratedSource = await readLegacySanadoresWebCms();
      const seedRows = createInitialWebCmsRows(
        migratedSource,
        FALLBACK_DEFAULT_LOCALE
      ).map(({ id: _omitId, ...rest }) => rest);

      const { data: inserted, error: insertErr } = await supabaseAdmin
        .from("web_cms")
        .insert(seedRows)
        .select("*");

      if (!insertErr && Array.isArray(inserted) && inserted.length > 0) {
        currentRows = inserted;
      } else {
        currentRows = createInitialWebCmsRows(
          migratedSource,
          FALLBACK_DEFAULT_LOCALE
        );
      }
    } else if (!currentRows.some((r: any) => r?.clave === WEB_CMS_CONFIG_KEY)) {
      // Garantizar que siempre exista la fila `__config__` con el idioma nativo en BD
      const [configSeed] = createInitialWebCmsRows(
        DEFAULT_WEB_CMS,
        FALLBACK_DEFAULT_LOCALE
      );
      const { id: _omitId, ...payload } = configSeed;
      const { data: insConfig } = await supabaseAdmin
        .from("web_cms")
        .insert(payload)
        .select("*");
      if (Array.isArray(insConfig) && insConfig[0]) {
        currentRows = [insConfig[0], ...currentRows];
      } else {
        currentRows = [configSeed, ...currentRows];
      }
    }

    const composed = composeWebCmsFromTableRows(currentRows);
    const customized = currentRows
      .filter(
        (r: any) =>
          r?.clave &&
          r.clave !== WEB_CMS_CONFIG_KEY &&
          r.actualizado_por &&
          r.actualizado_por !== "system"
      )
      .map((r: any) => r.clave as WebCmsBlockKey);

    return {
      config: composed.config,
      languageConfig: composed.languageConfig,
      customizedBlocks: customized,
    };
  } catch {
    return {
      config: DEFAULT_WEB_CMS,
      languageConfig: DEFAULT_SITE_LANGUAGE_CONFIG,
      customizedBlocks: [],
    };
  }
}

export async function obtenerConfigWebCmsServidor(): Promise<WebCmsConfig> {
  const state = await obtenerEstadoSitioWebCmsServidor();
  return state.config;
}
