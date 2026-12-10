"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type { WebCmsConfig } from "@/lib/web-cms";

interface VistaPreviaEnVivoProps {
  src: string;
  config: WebCmsConfig;
  locale: "es" | "en";
  device: "desktop" | "mobile";
  reloadKey?: number;
  className?: string;
}

const BASE_WIDTH = { desktop: 1366, mobile: 390 };

/**
 * Muestra la página pública REAL dentro de un iframe escalado y le envía el borrador
 * del editor en cada cambio, para ver exactamente cómo quedará antes de guardar.
 */
export function VistaPreviaEnVivo({
  src,
  config,
  locale,
  device,
  reloadKey = 0,
  className = "",
}: VistaPreviaEnVivoProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [loaded, setLoaded] = useState(false);

  const hashIndex = src.indexOf("#");
  const cleanSrc = hashIndex >= 0 ? src.slice(0, hashIndex) || "/" : src;
  const scrollToId = hashIndex >= 0 ? src.slice(hashIndex + 1) : "";

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setBox({
        w: entry.contentRect.width,
        h: entry.contentRect.height,
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const send = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        { type: "lhe-cms-preview", config },
        window.location.origin
      );
    } catch {}
  }, [config]);

  const sendLocale = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        { type: "lhe-cms-set-locale", locale },
        window.location.origin
      );
    } catch {}
  }, [locale]);

  const sendScroll = useCallback(() => {
    if (!scrollToId) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        { type: "lhe-cms-scroll", scrollToId },
        window.location.origin
      );
    } catch {}
  }, [scrollToId]);

  // Reenviar el borrador en cada cambio (sin sobrescribir el botón EN | ES interno del preview)
  useEffect(() => {
    send();
  }, [send]);

  // Sincronizar idioma inicial o cuando el Admin cambia el selector ES | EN en Estudio Web
  useEffect(() => {
    if (!loaded) return;
    sendLocale();
  }, [loaded, sendLocale]);

  // Desplazar únicamente dentro del iframe (sin mover el scroll de la página del Admin)
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(() => {
      sendScroll();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [loaded, sendScroll]);

  // La página interna avisa cuando está lista para recibir el borrador
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "lhe-cms-preview-ready") {
        setLoaded(true);
        send();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [send]);

  useEffect(() => {
    setLoaded(false);
  }, [cleanSrc, reloadKey]);

  const baseW = BASE_WIDTH[device];
  const padding = device === "mobile" ? 24 : 0;
  const scale =
    box.w > 0 ? Math.min(1, (box.w - padding) / baseW) : 0.5;
  const frameH = box.h > 0 ? (box.h - padding) / scale : 900;

  return (
    <div
      ref={wrapRef}
      className={`relative h-full w-full overflow-hidden ${
        device === "mobile" ? "flex items-start justify-center pt-3" : ""
      } ${className}`}
    >
      <div
        className={`origin-top-left overflow-hidden bg-white ${
          device === "mobile"
            ? "rounded-[28px] border-[6px] border-[#261C14] shadow-2xl"
            : ""
        }`}
        style={{
          width: baseW,
          height: frameH,
          transform: `scale(${scale})`,
          transformOrigin: device === "mobile" ? "top center" : "top left",
        }}
      >
        <iframe
          key={`${cleanSrc}-${reloadKey}`}
          ref={iframeRef}
          src={cleanSrc}
          title={locale === "es" ? "Vista previa en vivo" : "Live preview"}
          onLoad={() => {
            setLoaded(true);
            send();
          }}
          className="h-full w-full border-0"
        />
      </div>

      {!loaded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#FAF8F5]/70 text-xs font-bold text-[#261C14]/60">
          {locale === "es" ? "Cargando vista previa…" : "Loading preview…"}
        </div>
      )}
    </div>
  );
}
