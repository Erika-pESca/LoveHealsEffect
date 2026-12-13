import { detectTextLanguage } from "@/lib/cliente-traductor";

export type CmsLang = "es" | "en";

export interface CmsTranslationEntry {
  id: string;
  label: string;
  source: string;
  previousTarget: string;
  reason: "changed" | "missing";
  /** Para cintas tipo marquee ("frase · frase"), se traduce cada parte por separado. */
  parts?: string[];
  apply: (target: string) => void;
}

function isBiPair(v: any): v is { es: string; en: string } {
  return (
    v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).length === 2 &&
    typeof v.es === "string" &&
    typeof v.en === "string"
  );
}

function isWordsNode(v: any): v is { wordsEs: string; wordsEn: string } {
  return (
    v &&
    typeof v === "object" &&
    typeof v.wordsEs === "string" &&
    typeof v.wordsEn === "string"
  );
}

function splitWords(value: string): string[] {
  return (value || "")
    .split("·")
    .map((w) => w.trim())
    .filter(Boolean);
}

/** Un texto del otro idioma falta si está vacío o es una copia literal del idioma de origen. */
function isTargetMissing(source: string, target: string, sourceLang: CmsLang) {
  if (!source) return false;
  if (!target) return true;
  return target === source && detectTextLanguage(source) === sourceLang;
}

function findSavedItem(savedArr: any[], item: any, idx: number) {
  if (item && typeof item === "object" && typeof item.id === "string") {
    return savedArr.find((s) => s && s.id === item.id);
  }
  return savedArr[idx];
}

/**
 * Recorre un bloque del CMS y devuelve solo los textos que necesitan traducción:
 * los que cambiaron en el idioma de origen respecto a lo publicado, o los que no
 * tienen versión en el otro idioma. Los textos sin cambios no se tocan, así se
 * conservan las correcciones manuales del otro idioma.
 *
 * Muta `draft` directamente al llamar `apply` y al vaciar textos borrados.
 */
export function collectCmsTranslations(
  draft: any,
  saved: any,
  sourceLang: CmsLang
): CmsTranslationEntry[] {
  const targetLang: CmsLang = sourceLang === "es" ? "en" : "es";
  const entries: CmsTranslationEntry[] = [];

  function walk(node: any, savedNode: any, path: string) {
    if (!node || typeof node !== "object") return;

    if (Array.isArray(node)) {
      const savedArr = Array.isArray(savedNode) ? savedNode : [];
      node.forEach((item, idx) =>
        walk(item, findSavedItem(savedArr, item, idx), `${path}[${idx + 1}]`)
      );
      return;
    }

    if (isBiPair(node)) {
      const source = node[sourceLang].trim();
      const target = node[targetLang].trim();
      const savedSource = isBiPair(savedNode)
        ? savedNode[sourceLang].trim()
        : "";

      if (!source) {
        node[targetLang] = "";
        return;
      }

      const changed = source !== savedSource;
      if (changed || isTargetMissing(source, target, sourceLang)) {
        entries.push({
          id: path,
          label: path,
          source,
          previousTarget: target,
          reason: changed ? "changed" : "missing",
          apply: (value) => {
            node[targetLang] = value.trim();
          },
        });
      }
      return;
    }

    if (isWordsNode(node)) {
      const srcKey = sourceLang === "es" ? "wordsEs" : "wordsEn";
      const tgtKey = sourceLang === "es" ? "wordsEn" : "wordsEs";
      const source = splitWords(node[srcKey]).join(" · ");
      const target = splitWords(node[tgtKey]).join(" · ");
      const savedSource = isWordsNode(savedNode)
        ? splitWords(savedNode[srcKey]).join(" · ")
        : "";

      if (!source) {
        node[tgtKey] = "";
      } else {
        const changed = source !== savedSource;
        if (changed || isTargetMissing(source, target, sourceLang)) {
          entries.push({
            id: `${path}.${srcKey}`,
            label: path ? `${path}.words` : "words",
            source,
            previousTarget: target,
            reason: changed ? "changed" : "missing",
            parts: splitWords(source),
            apply: (value) => {
              node[tgtKey] = splitWords(value).join(" · ");
            },
          });
        }
      }
    }

    Object.keys(node).forEach((key) => {
      if (key === "wordsEs" || key === "wordsEn") return;
      walk(node[key], savedNode?.[key], path ? `${path}.${key}` : key);
    });
  }

  walk(draft, saved, "");
  return entries;
}

/** Lista de textos a enviar al traductor (las cintas se separan por frase). */
export function flattenEntryTexts(entries: CmsTranslationEntry[]): string[] {
  return entries.flatMap((e) => e.parts ?? [e.source]);
}

/** Reagrupa la salida del traductor en un texto por entrada. */
export function regroupTranslations(
  entries: CmsTranslationEntry[],
  translated: string[]
): string[] {
  let cursor = 0;
  return entries.map((e) => {
    if (e.parts) {
      const out = e.parts.map((p, i) => (translated[cursor + i] || p).trim());
      cursor += e.parts.length;
      return out.join(" · ");
    }
    const out = (translated[cursor] || "").trim();
    cursor += 1;
    return out;
  });
}

/** Una traducción "falló" si quedó vacía o idéntica a un texto que sí es del idioma de origen. */
export function translationLooksFailed(
  source: string,
  translated: string,
  sourceLang: CmsLang
): boolean {
  const out = translated.trim();
  if (!out) return true;
  return (
    out.toLowerCase() === source.trim().toLowerCase() &&
    detectTextLanguage(source) === sourceLang
  );
}

/** Todos los textos del CMS en un idioma; el traductor de página no debe reescribirlos. */
export function collectCmsTextsForLocale(config: any, locale: CmsLang): Set<string> {
  const out = new Set<string>();
  function walk(node: any) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (isBiPair(node)) {
      const v = node[locale].trim();
      if (v) out.add(v);
      return;
    }
    Object.keys(node).forEach((key) => {
      const v = node[key];
      if (typeof v === "string") {
        if (key === "wordsEs" || key === "wordsEn") {
          if ((key === "wordsEs") === (locale === "es")) {
            splitWords(v).forEach((w) => out.add(w));
          }
        } else if (key !== "id" && v.trim() && !/^(https?:)?\//.test(v.trim())) {
          out.add(v.trim());
        }
      } else {
        walk(v);
      }
    });
  }
  walk(config);
  return out;
}
