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
  const [locale, setLocaleState] = useState<Locale>("es");
  const [webCms, setWebCms] = useState<WebCmsConfig>(
    initialWebCms || DEFAULT_WEB_CMS
  );

  const refreshWebCms = useCallback(async () => {
    try {
      const res = await fetch("/api/web-cms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && data.config) {
        setWebCms(data.config);
      }
    } catch {
      // Mantiene los valores actuales si no hay conexión
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lhe-lang") as Locale | null;
      if (saved === "en" || saved === "es") {
        setLocaleState(saved);
      }
    } catch { }
    if (!initialWebCms) {
      refreshWebCms();
    }
  }, [initialWebCms, refreshWebCms]);

  /* Vista previa en vivo del editor Web del Admin: cuando esta página se abre dentro
     de un iframe del mismo dominio, recibe el borrador (sin guardar) y lo pinta al instante. */
  useEffect(() => {
    if (typeof window === "undefined" || window.self === window.top) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data;
      if (!data || data.type !== "lhe-cms-preview") return;
      if (data.config) setWebCms(data.config as WebCmsConfig);
      if (data.locale === "es" || data.locale === "en") {
        setLocaleState(data.locale);
      }
    };
    window.addEventListener("message", onMessage);
    try {
      window.parent.postMessage(
        { type: "lhe-cms-preview-ready" },
        window.location.origin
      );
    } catch { }
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const setLocale = (lang: Locale) => {
    setLocaleState(lang);
    try {
      localStorage.setItem("lhe-lang", lang);
      document.documentElement.lang = lang;
    } catch { }
  };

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
