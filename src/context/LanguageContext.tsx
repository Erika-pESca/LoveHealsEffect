"use client";

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { homeDictionary, Locale } from "@/data/homeDictionary";
import {
  DEFAULT_SITE_LANGUAGE_CONFIG,
  DEFAULT_WEB_CMS,
  FALLBACK_DEFAULT_LOCALE,
  normalizeCmsLocale,
  type WebCmsConfig,
} from "@/lib/web-cms";

function writeLangCookie(lang: Locale) {
  if (typeof document === "undefined") return;
  document.cookie = `lhe_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
}

interface LanguageContextValue {
  locale: Locale;
  defaultLocale: Locale;
  activeLocales: Locale[];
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
  initialLocale,
  initialDefaultLocale,
  initialActiveLocales,
}: {
  children: React.ReactNode;
  initialWebCms?: WebCmsConfig;
  initialLocale?: Locale;
  initialDefaultLocale?: Locale;
  initialActiveLocales?: Locale[];
}) {
  const resolvedInitialDefault: Locale = normalizeCmsLocale(
    initialDefaultLocale,
    FALLBACK_DEFAULT_LOCALE
  );
  const resolvedInitialLocale: Locale = normalizeCmsLocale(
    initialLocale ?? resolvedInitialDefault,
    resolvedInitialDefault
  );

  const [defaultLocale, setDefaultLocale] = useState<Locale>(
    resolvedInitialDefault
  );
  const [activeLocales, setActiveLocales] = useState<Locale[]>(
    Array.isArray(initialActiveLocales) && initialActiveLocales.length > 0
      ? initialActiveLocales
      : [...DEFAULT_SITE_LANGUAGE_CONFIG.activeLocales]
  );
  const [locale, setLocaleState] = useState<Locale>(resolvedInitialLocale);
  const [webCms, setWebCms] = useState<WebCmsConfig>(
    initialWebCms || DEFAULT_WEB_CMS
  );

  const refreshWebCms = useCallback(async () => {
    try {
      const res = await fetch("/api/web-cms", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok) {
        if (data.config) {
          setWebCms(data.config);
        }
        if (data.defaultLocale === "en" || data.defaultLocale === "es") {
          setDefaultLocale(data.defaultLocale);
          if (typeof window !== "undefined" && window.self === window.top) {
            const saved = localStorage.getItem("lhe-lang");
            if (saved !== "en" && saved !== "es") {
              startTransition(() => {
                setLocaleState(data.defaultLocale);
              });
              document.documentElement.lang = data.defaultLocale;
            }
          }
        }
        if (Array.isArray(data.activeLocales) && data.activeLocales.length > 0) {
          setActiveLocales(
            data.activeLocales.filter(
              (l: unknown): l is Locale => l === "en" || l === "es"
            )
          );
        }
      }
    } catch {
      // Mantiene los valores actuales si no hay conexión
    }
  }, []);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.self === window.top) {
        const saved = localStorage.getItem("lhe-lang") as Locale | null;
        if (saved === "en" || saved === "es") {
          writeLangCookie(saved);
          if (saved !== locale) {
            // Diferir un frame para no colisionar con boundaries <Suspense> en hidratación
            const id = window.requestAnimationFrame(() => {
              startTransition(() => {
                setLocaleState(saved);
              });
              document.documentElement.lang = saved;
            });
            return () => window.cancelAnimationFrame(id);
          }
          document.documentElement.lang = saved;
        } else {
          document.documentElement.lang = defaultLocale;
        }
      }
    } catch {}
  }, [defaultLocale, locale]);

  useEffect(() => {
    if (initialWebCms) {
      setWebCms(initialWebCms);
    } else {
      void refreshWebCms();
    }
  }, [initialWebCms, refreshWebCms]);

  /* Sincronizar cambios de idioma entre pestañas / componentes */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === "lhe-lang" && (e.newValue === "en" || e.newValue === "es")) {
        writeLangCookie(e.newValue);
        startTransition(() => {
          setLocaleState(e.newValue as Locale);
        });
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
        writeLangCookie(lang);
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
        defaultLocale,
        activeLocales,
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
