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

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("es");
  const [webCms, setWebCms] = useState<WebCmsConfig>(DEFAULT_WEB_CMS);

  const refreshWebCms = useCallback(async () => {
    try {
      const res = await fetch("/api/web-cms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && data.config) {
        setWebCms(data.config);
      }
    } catch {
      // Mantiene los valores por defecto si no hay conexión
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lhe-lang") as Locale | null;
      if (saved === "en" || saved === "es") {
        setLocaleState(saved);
      }
    } catch {}
    refreshWebCms();
  }, [refreshWebCms]);

  const setLocale = (lang: Locale) => {
    setLocaleState(lang);
    try {
      localStorage.setItem("lhe-lang", lang);
      document.documentElement.lang = lang;
    } catch {}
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
