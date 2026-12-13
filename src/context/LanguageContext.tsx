"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { homeDictionary, Locale } from "@/data/homeDictionary";
import { DEFAULT_WEB_CMS, type WebCmsConfig } from "@/lib/web-cms";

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
  const applyConfig = useCallback((incoming: WebCmsConfig) => {
    setWebCms(incoming);
  }, []);

  const refreshWebCms = useCallback(async () => {
    try {
      const res = await fetch("/api/web-cms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && data.config) {
        applyConfig(data.config);
      }
    } catch {
      // Mantiene los valores actuales si no hay conexión
    }
  }, [applyConfig]);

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
      applyConfig(initialWebCms);
    } else {
      void refreshWebCms();
    }
  }, [applyConfig, initialWebCms, refreshWebCms]);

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
