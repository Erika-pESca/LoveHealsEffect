import { supabaseAdmin } from "@/lib/supabase";
import {
  DEFAULT_WEB_CMS,
  mergeWebCmsConfig,
  type WebCmsConfig,
} from "@/lib/web-cms";

/**
 * Carga la configuración del sitio web desde Supabase en el servidor (SSR)
 * para evitar cualquier parpadeo visual de textos/imágenes antiguos al abrir la página.
 */
export async function obtenerConfigWebCmsServidor(): Promise<WebCmsConfig> {
  try {
    const { data: rows, error } = await supabaseAdmin
      .from("sanadores_y_contenidos")
      .select("id, titulo_es, nivel, disponibilidad_horaria, estado")
      .eq("nivel", "__WEB_CMS__");

    if (error || !rows) {
      return DEFAULT_WEB_CMS;
    }

    const activeRows = rows.filter((r: any) => r.estado !== "inactivo");
    return mergeWebCmsConfig(activeRows);
  } catch {
    return DEFAULT_WEB_CMS;
  }
}
