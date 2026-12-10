"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { homeDictionary, Locale } from "@/data/homeDictionary";
import { DEFAULT_WEB_CMS, type WebCmsConfig } from "@/lib/web-cms";
import {
  detectTextLanguage,
  translateTextsHybrid,
} from "@/lib/cliente-traductor";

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

/**
 * Corrige una sola vez cualquier campo del CMS donde el Admin haya modificado un idioma
 * pero el otro idioma haya quedado con el valor de fábrica antiguo sin traducir.
 */
async function healStaleFactoryWebCms(
  config: WebCmsConfig
): Promise<WebCmsConfig | null> {
  const cloned: WebCmsConfig = JSON.parse(JSON.stringify(config));
  const esToEnQueue: Array<{ text: string; apply: (tr: string) => void }> = [];
  const enToEsQueue: Array<{ text: string; apply: (tr: string) => void }> = [];

  function walk(node: any, defNode: any) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      const defArr = Array.isArray(defNode) ? defNode : [];
      node.forEach((item, idx) => walk(item, defArr[idx]));
      return;
    }
    if (isBiPair(node)) {
      const es = (node.es || "").trim();
      const en = (node.en || "").trim();
      const defEs = isBiPair(defNode) ? (defNode.es || "").trim() : "";
      const defEn = isBiPair(defNode) ? (defNode.en || "").trim() : "";

      if (es && en && es === en) {
        const lang = detectTextLanguage(es);
        if (lang === "es") {
          esToEnQueue.push({
            text: es,
            apply: (tr) => {
              if (tr && tr.trim()) node.en = tr.trim();
            },
          });
          return;
        }
        if (lang === "en") {
          enToEsQueue.push({
            text: en,
            apply: (tr) => {
              if (tr && tr.trim()) node.es = tr.trim();
            },
          });
          return;
        }
      }

      if (es && defEs && defEn && defEs !== defEn) {
        if (es !== defEs && en === defEn) {
          esToEnQueue.push({
            text: es,
            apply: (tr) => {
              if (tr && tr.trim()) node.en = tr.trim();
            },
          });
        } else if (en && en !== defEn && es === defEs) {
          enToEsQueue.push({
            text: en,
            apply: (tr) => {
              if (tr && tr.trim()) node.es = tr.trim();
            },
          });
        }
      }
      return;
    }

    if (typeof node.wordsEs === "string" && typeof node.wordsEn === "string") {
      const wEs = node.wordsEs.trim();
      const wEn = node.wordsEn.trim();
      const defWEs =
        defNode && typeof defNode.wordsEs === "string"
          ? defNode.wordsEs.trim()
          : "";
      const defWEn =
        defNode && typeof defNode.wordsEn === "string"
          ? defNode.wordsEn.trim()
          : "";

      if (wEs && defWEs && defWEn && wEs !== defWEs && wEn === defWEn) {
        const parts = wEs
          .split("·")
          .map((p: string) => p.trim())
          .filter(Boolean);
        const out = [...parts];
        parts.forEach((p: string, idx: number) => {
          esToEnQueue.push({
            text: p,
            apply: (tr) => {
              out[idx] = tr || p;
              node.wordsEn = out.join(" · ");
            },
          });
        });
      } else if (wEn && defWEs && defWEn && wEn !== defWEn && wEs === defWEs) {
        const parts = wEn
          .split("·")
          .map((p: string) => p.trim())
          .filter(Boolean);
        const out = [...parts];
        parts.forEach((p: string, idx: number) => {
          enToEsQueue.push({
            text: p,
            apply: (tr) => {
              out[idx] = tr || p;
              node.wordsEs = out.join(" · ");
            },
          });
        });
      }
      return;
    }

    Object.keys(node).forEach((k) => walk(node[k], defNode?.[k]));
  }

  walk(cloned, DEFAULT_WEB_CMS);

  if (esToEnQueue.length === 0 && enToEsQueue.length === 0) {
    return null;
  }

  if (esToEnQueue.length > 0) {
    const solved = await translateTextsHybrid(
      esToEnQueue.map((q) => q.text),
      "en",
      "es"
    );
    esToEnQueue.forEach((q, idx) => q.apply(solved[idx] ?? q.text));
  }

  if (enToEsQueue.length > 0) {
    const solved = await translateTextsHybrid(
      enToEsQueue.map((q) => q.text),
      "es",
      "en"
    );
    enToEsQueue.forEach((q, idx) => q.apply(solved[idx] ?? q.text));
  }

  return cloned;
}

interface LanguageContextValue {
  locale: Locale;
  setLocale: (lang: Locale) => void;
  dict: typeof homeDictionary.es;
  webCms: WebCmsConfig;
  refreshWebCms: () => Promise<void>;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined
);

export function LanguageProvider({
  children,
  initialWebCms,
}: {
  children: React.ReactNode;
  initialWebCms?: WebCmsConfig;
}) {
  const [locale, setLocaleState] = useState<Locale>("en");
  const [webCms, setWebCms] = useState<WebCmsConfig>(
    initialWebCms || DEFAULT_WEB_CMS
  );
  const healedSigRef = useRef<string>("");

  const applyAndHealConfig = useCallback((incoming: WebCmsConfig) => {
    setWebCms(incoming);
    if (typeof window === "undefined") return;
    const sig = JSON.stringify(incoming);
    if (healedSigRef.current === sig) return;
    healedSigRef.current = sig;

    healStaleFactoryWebCms(incoming)
      .then((healed) => {
        if (healed) {
          healedSigRef.current = JSON.stringify(healed);
          setWebCms(healed);
        }
      })
      .catch(() => {});
  }, []);

  const refreshWebCms = useCallback(async () => {
    try {
      const res = await fetch("/api/web-cms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && data.config) {
        applyAndHealConfig(data.config);
      }
    } catch {
      // Mantiene los valores actuales si no hay conexión
    }
  }, [applyAndHealConfig]);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.self === window.top) {
        const saved = localStorage.getItem("lhe-lang") as Locale | null;
        if (saved === "en" || saved === "es") {
          setLocaleState(saved);
          document.documentElement.lang = saved;
        } else {
          document.documentElement.lang = "en";
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (initialWebCms) {
      applyAndHealConfig(initialWebCms);
    } else {
      void refreshWebCms();
    }
  }, [applyAndHealConfig, initialWebCms, refreshWebCms]);

  /* Sincronizar cambios de idioma entre pestañas / componentes */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === "lhe-lang" && (e.newValue === "en" || e.newValue === "es")) {
        setLocaleState(e.newValue);
        document.documentElement.lang = e.newValue;
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /* Vista previa en vivo del editor Web del Admin (solo dentro del iframe de vista previa) */
  useEffect(() => {
    if (typeof window === "undefined" || window.self === window.top) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data) return;
      if (data.type === "lhe-cms-scroll") {
        const id = String(data.scrollToId || "").trim();
        if (!id || id === "inicio") {
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          const target = document.getElementById(id);
          if (target) {
            const top = Math.max(
              0,
              target.getBoundingClientRect().top + window.scrollY - 72
            );
            window.scrollTo({ top, behavior: "smooth" });
          }
        }
        return;
      }
      if (data.type === "lhe-cms-set-locale") {
        if (data.locale === "es" || data.locale === "en") {
          setLocaleState(data.locale);
          document.documentElement.lang = data.locale;
        }
        return;
      }
      if (data.type === "lhe-cms-preview") {
        if (data.config) setWebCms(data.config as WebCmsConfig);
      }
    };
    window.addEventListener("message", onMessage);
    try {
      window.parent.postMessage(
        { type: "lhe-cms-preview-ready" },
        window.location.origin
      );
    } catch {}
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const setLocale = useCallback((lang: Locale) => {
    setLocaleState(lang);
    try {
      if (typeof window !== "undefined" && window.self === window.top) {
        localStorage.setItem("lhe-lang", lang);
      }
      if (typeof document !== "undefined") {
        document.documentElement.lang = lang;
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("lhe-locale-changed", { detail: lang })
        );
      }
    } catch {}
  }, []);

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale,
        dict: homeDictionary[locale],
        webCms,
        refreshWebCms,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
