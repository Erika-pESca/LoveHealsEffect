import { detectTextLanguage } from "@/lib/cliente-traductor";

export type CmsLang = "es" | "en";

export interface CmsTranslationEntry {
  id: string;
  label: string;
  sourceLang: CmsLang;
  source: string;
  previousTarget: string;
  reason: "changed" | "missing";
  /** Para cintas tipo marquee ("frase · frase"): solo las frases nuevas que hay que traducir. */
  parts?: string[];
  /** Traducción de cada frase de la cinta; null = frase nueva (se rellena con `parts`). */
  knownParts?: (string | null)[];
  apply: (target: string) => void;
}

export interface CollectOptions {
  /** Solo campos cuyo texto origen cambió (ignora traducciones faltantes). */
  onlyChanged?: boolean;
  /** Si el texto origen se borró, borra también la traducción (si no fue editada a mano). */
  allowClear?: boolean;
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
  sourceLang: CmsLang,
  { onlyChanged = false, allowClear = true }: CollectOptions = {}
): CmsTranslationEntry[] {
  const targetLang: CmsLang = sourceLang === "es" ? "en" : "es";
  const entries: CmsTranslationEntry[] = [];

  /**
   * Decide si un campo necesita traducción. Si el admin editó a mano ambos idiomas
   * del mismo campo, se respeta lo que escribió y no se traduce nada.
   */
  function needs(
    source: string,
    target: string,
    savedSource: string | null,
    savedTarget: string | null
  ): "changed" | "missing" | null {
    // Elementos nuevos (sin versión guardada): solo se traducen desde el idioma activo.
    if (onlyChanged && savedSource === null) return null;
    const targetEdited = savedTarget !== null && target !== savedTarget;
    if (source !== (savedSource ?? "")) return targetEdited ? null : "changed";
    if (!onlyChanged && isTargetMissing(source, target, sourceLang)) return "missing";
    return null;
  }

  function shouldClear(target: string, savedSource: string | null, savedTarget: string | null) {
    return allowClear && !!savedSource && target === (savedTarget ?? target);
  }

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
      const savedSource = isBiPair(savedNode) ? savedNode[sourceLang].trim() : null;
      const savedTarget = isBiPair(savedNode) ? savedNode[targetLang].trim() : null;

      if (!source) {
        if (shouldClear(target, savedSource, savedTarget)) node[targetLang] = "";
        return;
      }

      const reason = needs(source, target, savedSource, savedTarget);
      if (reason) {
        entries.push({
          id: `${path}:${sourceLang}`,
          label: path,
          sourceLang,
          source,
          previousTarget: target,
          reason,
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
      const srcParts = splitWords(node[srcKey]);
      const tgtParts = splitWords(node[tgtKey]);
      const source = srcParts.join(" · ");
      const target = tgtParts.join(" · ");
      const savedSrcParts = isWordsNode(savedNode) ? splitWords(savedNode[srcKey]) : null;
      const savedTgtParts = isWordsNode(savedNode) ? splitWords(savedNode[tgtKey]) : null;
      const savedSource = savedSrcParts ? savedSrcParts.join(" · ") : null;
      const savedTarget = savedTgtParts ? savedTgtParts.join(" · ") : null;

      if (!source) {
        if (shouldClear(target, savedSource, savedTarget)) node[tgtKey] = "";
      } else {
        const reason = needs(source, target, savedSource, savedTarget);
        if (reason) {
          // Reutiliza la traducción ya publicada de cada frase que no cambió.
          const known = new Map<string, string>();
          const pairSrc = savedSrcParts ?? [];
          const pairTgt = savedTgtParts ?? [];
          if (reason === "changed" && pairSrc.length === pairTgt.length) {
            pairSrc.forEach((p, i) => known.set(p, pairTgt[i]));
          }
          const knownParts = srcParts.map((p) => known.get(p) ?? null);
          entries.push({
            id: `${path}.${srcKey}`,
            label: path ? `${path}.words` : "words",
            sourceLang,
            source,
            previousTarget: target,
            reason,
            parts: srcParts.filter((_, i) => knownParts[i] === null),
            knownParts,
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
    if (e.parts && e.knownParts) {
      const out = e.knownParts.map((known) => {
        if (known !== null) return known;
        const value = (translated[cursor] || "").trim();
        cursor += 1;
        return value;
      });
      return out.filter(Boolean).join(" · ");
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
