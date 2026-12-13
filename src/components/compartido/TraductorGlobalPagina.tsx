"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import {
  detectTextLanguage,
  getCachedTranslation,
  translateTextsHybrid,
} from "@/lib/cliente-traductor";
import { collectCmsTextsForLocale } from "@/lib/cms-traduccion";

const originalTextMap = new WeakMap<Text, string>();
const appliedTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<Element, string>();
const appliedPlaceholderMap = new WeakMap<Element, string>();

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "CODE",
  "PRE",
  "SVG",
  "MATH",
  "TEXTAREA",
  "INPUT",
]);

function isExcludedElement(el: Element | null): boolean {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if ((el as HTMLElement).isContentEditable) return true;
  if (
    el.closest(
      '[data-no-auto-translate="true"], [translate="no"], .notranslate, code, pre, svg, script, style, noscript'
    )
  ) {
    return true;
  }
  return false;
}

interface PendingJob {
  core: string;
  sourceLang: "es" | "en";
  apply: (translatedCore: string) => void;
}

/**
 * Script global automático de traducción para toda la página web (React 19 safe, $0).
 * Escanea todos los nodos de texto y placeholders visibles en cualquier ruta, modal o panel,
 * modificando `nodeValue` in-place sin insertar etiquetas extra que rompan la hidratación de React.
 */
export function TraductorGlobalPagina() {
  const { locale, webCms } = useLanguage();
  const pathname = usePathname();
  const localeRef = useRef<"en" | "es">(locale);

  localeRef.current = locale;

  // Los textos del CMS ya vienen en el idioma correcto (y revisados por el admin):
  // el traductor de página nunca debe reescribirlos.
  const cmsTexts = useMemo(
    () => collectCmsTextsForLocale(webCms, locale),
    [webCms, locale]
  );
  const cmsTextsRef = useRef(cmsTexts);
  cmsTextsRef.current = cmsTexts;

  // Aplicación síncrona desde caché antes del pintado para evitar parpadeos al cambiar EN <-> ES
  useLayoutEffect(() => {
    if (typeof document === "undefined" || !document.body) return;
    const targetLocale = locale;
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT
    );
    let current = walker.nextNode() as Text | null;
    while (current) {
      const node = current;
      current = walker.nextNode() as Text | null;
      if (isExcludedElement(node.parentElement)) continue;
      const currentVal = node.nodeValue ?? "";
      if (!currentVal.trim()) continue;

      let baseVal: string;
      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, currentVal);
        baseVal = currentVal;
      } else if (
        appliedTextMap.has(node) &&
        currentVal !== appliedTextMap.get(node)
      ) {
        originalTextMap.set(node, currentVal);
        appliedTextMap.delete(node);
        baseVal = currentVal;
      } else if (
        !appliedTextMap.has(node) &&
        currentVal !== originalTextMap.get(node)
      ) {
        originalTextMap.set(node, currentVal);
        baseVal = currentVal;
      } else {
        baseVal = originalTextMap.get(node) ?? currentVal;
      }

      const match = baseVal.match(/^(\s*)([\s\S]*?)(\s*)$/);
      const lead = match ? match[1] : "";
      const core = match ? match[2] : baseVal.trim();
      const trail = match ? match[3] : "";
      if (!core) continue;
      if (cmsTextsRef.current.has(core)) {
        if (currentVal !== baseVal) {
          appliedTextMap.set(node, baseVal);
          node.nodeValue = baseVal;
        }
        continue;
      }

      const detected = detectTextLanguage(core);
      if (detected === "neutral" || detected === targetLocale) {
        if (currentVal !== baseVal) {
          appliedTextMap.set(node, baseVal);
          node.nodeValue = baseVal;
        }
        continue;
      }

      const cached = getCachedTranslation(core, targetLocale, detected);
      if (cached) {
        const nextVal = `${lead}${cached}${trail}`;
        appliedTextMap.set(node, nextVal);
        if (node.nodeValue !== nextVal) {
          node.nodeValue = nextVal;
        }
      }
    }
    const fields = document.body.querySelectorAll(
      "input[placeholder], textarea[placeholder]"
    );
    fields.forEach((el) => {
      if (
        el.closest(
          '[data-no-auto-translate="true"], [translate="no"], .notranslate'
        )
      ) {
        return;
      }
      const currentPh = el.getAttribute("placeholder") ?? "";
      if (!currentPh.trim()) return;

      let basePh: string;
      if (!originalPlaceholderMap.has(el)) {
        originalPlaceholderMap.set(el, currentPh);
        basePh = currentPh;
      } else if (
        appliedPlaceholderMap.has(el) &&
        currentPh !== appliedPlaceholderMap.get(el)
      ) {
        originalPlaceholderMap.set(el, currentPh);
        appliedPlaceholderMap.delete(el);
        basePh = currentPh;
      } else if (
        !appliedPlaceholderMap.has(el) &&
        currentPh !== originalPlaceholderMap.get(el)
      ) {
        originalPlaceholderMap.set(el, currentPh);
        basePh = currentPh;
      } else {
        basePh = originalPlaceholderMap.get(el) ?? currentPh;
      }

      const core = basePh.trim();
      if (!core) return;
      if (cmsTextsRef.current.has(core)) return;

      const detected = detectTextLanguage(core);
      if (detected === "neutral" || detected === targetLocale) {
        if (currentPh !== basePh) {
          appliedPlaceholderMap.set(el, basePh);
          el.setAttribute("placeholder", basePh);
        }
        return;
      }

      const cached = getCachedTranslation(core, targetLocale, detected);
      if (cached) {
        appliedPlaceholderMap.set(el, cached);
        if (el.getAttribute("placeholder") !== cached) {
          el.setAttribute("placeholder", cached);
        }
      }
    });
  }, [locale, pathname, webCms]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    let disposed = false;
    let effectInFlight = false;
    let effectRescanNeeded = false;
    let debounceTimer: number | null = null;

    const runDomScan = async () => {
      if (disposed || !document.body) return;

      const targetLocale = localeRef.current;
      const jobs: PendingJob[] = [];

      // 1. Escanear todos los nodos de texto visibles del DOM
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT
      );

      let current = walker.nextNode() as Text | null;
      while (current) {
        const node = current;
        current = walker.nextNode() as Text | null;

        if (isExcludedElement(node.parentElement)) continue;

        const currentVal = node.nodeValue ?? "";
        if (!currentVal.trim()) continue;

        let baseVal: string;
        if (!originalTextMap.has(node)) {
          originalTextMap.set(node, currentVal);
          baseVal = currentVal;
        } else if (
          appliedTextMap.has(node) &&
          currentVal !== appliedTextMap.get(node)
        ) {
          // React actualizó directamente este nodo de texto (ej. al cambiar idioma o estado)
          originalTextMap.set(node, currentVal);
          appliedTextMap.delete(node);
          baseVal = currentVal;
        } else if (
          !appliedTextMap.has(node) &&
          currentVal !== originalTextMap.get(node)
        ) {
          originalTextMap.set(node, currentVal);
          baseVal = currentVal;
        } else {
          baseVal = originalTextMap.get(node) ?? currentVal;
        }

        const match = baseVal.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const lead = match ? match[1] : "";
        const core = match ? match[2] : baseVal.trim();
        const trail = match ? match[3] : "";
        if (!core) continue;
        if (cmsTextsRef.current.has(core)) {
          if (currentVal !== baseVal) {
            appliedTextMap.set(node, baseVal);
            node.nodeValue = baseVal;
          }
          continue;
        }
      if (cmsTextsRef.current.has(core)) {
        if (currentVal !== baseVal) {
          appliedTextMap.set(node, baseVal);
          node.nodeValue = baseVal;
        }
        continue;
      }

        const detected = detectTextLanguage(core);

        if (detected === "neutral" || detected === targetLocale) {
          if (currentVal !== baseVal) {
            appliedTextMap.set(node, baseVal);
            node.nodeValue = baseVal;
          }
          continue;
        }

        const cached = getCachedTranslation(core, targetLocale, detected);
        if (cached) {
          const nextVal = `${lead}${cached}${trail}`;
          appliedTextMap.set(node, nextVal);
          if (node.nodeValue !== nextVal) {
            node.nodeValue = nextVal;
          }
          continue;
        }

        const expectedBase = baseVal;
        jobs.push({
          core,
          sourceLang: detected,
          apply: (tr) => {
            if (disposed || localeRef.current !== targetLocale) return;
            if (!node.isConnected) return;
            if (originalTextMap.get(node) !== expectedBase) return;
            const nextVal = `${lead}${tr}${trail}`;
            appliedTextMap.set(node, nextVal);
            if (node.nodeValue !== nextVal) {
              node.nodeValue = nextVal;
            }
          },
        });
      }

      // 2. Escanear placeholders de inputs y textareas
      const fields = document.body.querySelectorAll(
        "input[placeholder], textarea[placeholder]"
      );
      fields.forEach((el) => {
        if (
          el.closest(
            '[data-no-auto-translate="true"], [translate="no"], .notranslate'
          )
        ) {
          return;
        }
        const currentPh = el.getAttribute("placeholder") ?? "";
        if (!currentPh.trim()) return;

        let basePh: string;
        if (!originalPlaceholderMap.has(el)) {
          originalPlaceholderMap.set(el, currentPh);
          basePh = currentPh;
        } else if (
          appliedPlaceholderMap.has(el) &&
          currentPh !== appliedPlaceholderMap.get(el)
        ) {
          originalPlaceholderMap.set(el, currentPh);
          appliedPlaceholderMap.delete(el);
          basePh = currentPh;
        } else if (
          !appliedPlaceholderMap.has(el) &&
          currentPh !== originalPlaceholderMap.get(el)
        ) {
          originalPlaceholderMap.set(el, currentPh);
          basePh = currentPh;
        } else {
          basePh = originalPlaceholderMap.get(el) ?? currentPh;
        }

        const core = basePh.trim();
        if (!core) return;
        if (cmsTextsRef.current.has(core)) return;
      if (cmsTextsRef.current.has(core)) return;

        const detected = detectTextLanguage(core);
        if (detected === "neutral" || detected === targetLocale) {
          if (currentPh !== basePh) {
            appliedPlaceholderMap.set(el, basePh);
            el.setAttribute("placeholder", basePh);
          }
          return;
        }

        const cached = getCachedTranslation(core, targetLocale, detected);
        if (cached) {
          appliedPlaceholderMap.set(el, cached);
          if (el.getAttribute("placeholder") !== cached) {
            el.setAttribute("placeholder", cached);
          }
          return;
        }

        const expectedBasePh = basePh;
        jobs.push({
          core,
          sourceLang: detected,
          apply: (tr) => {
            if (disposed || localeRef.current !== targetLocale) return;
            if (!el.isConnected) return;
            if (originalPlaceholderMap.get(el) !== expectedBasePh) return;
            appliedPlaceholderMap.set(el, tr);
            if (el.getAttribute("placeholder") !== tr) {
              el.setAttribute("placeholder", tr);
            }
          },
        });
      });

      if (jobs.length === 0) return;
      if (effectInFlight) {
        effectRescanNeeded = true;
        return;
      }

      effectInFlight = true;
      try {
        const esJobs = jobs.filter((j) => j.sourceLang === "es");
        const enJobs = jobs.filter((j) => j.sourceLang === "en");

        if (esJobs.length > 0 && targetLocale === "en") {
          const solved = await translateTextsHybrid(
            esJobs.map((j) => j.core),
            "en",
            "es"
          );
          esJobs.forEach((j, idx) => j.apply(solved[idx] || j.core));
        }

        if (enJobs.length > 0 && targetLocale === "es") {
          const solved = await translateTextsHybrid(
            enJobs.map((j) => j.core),
            "es",
            "en"
          );
          enJobs.forEach((j, idx) => j.apply(solved[idx] || j.core));
        }
      } catch {
        // Mantiene textos originales si falla la red
      } finally {
        effectInFlight = false;
        if (effectRescanNeeded && !disposed) {
          effectRescanNeeded = false;
          scheduleScan(40);
        }
      }
    };

    const scheduleScan = (delayMs = 60) => {
      if (disposed) return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        void runDomScan();
      }, delayMs);
    };

    // Observar nuevos nodos, modales, pestañas o datos cargados asíncronamente
    const observer = new MutationObserver((mutations) => {
      if (disposed) return;
      let hasExternalChange = false;

      for (const m of mutations) {
        if (m.type === "characterData") {
          const targetNode = m.target as Text;
          if (appliedTextMap.get(targetNode) === targetNode.nodeValue) {
            continue;
          }
          hasExternalChange = true;
          break;
        }
        if (m.type === "childList" && m.addedNodes.length > 0) {
          hasExternalChange = true;
          break;
        }
      }

      if (hasExternalChange) {
        scheduleScan(65);
      }
    });

    if (document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
      });
    }

    // Escaneo inmediato tras commit de React para resolver únicamente textos sin caché
    const rafId = window.requestAnimationFrame(() => {
      void runDomScan();
    });

    return () => {
      disposed = true;
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
    };
  }, [locale, pathname, webCms]);

  return null;
}
