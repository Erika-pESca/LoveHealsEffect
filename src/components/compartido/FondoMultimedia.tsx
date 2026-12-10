"use client";

import React from "react";

interface FondoMultimediaProps {
  type: "image" | "video";
  src: string;
  fallbackSrc?: string;
  alt?: string;
  className?: string;
}

function buildBunnyBackgroundUrl(rawUrl: string): string {
  const base = rawUrl.split("?")[0];
  return `${base}?autoplay=true&loop=true&muted=true&preload=true&responsive=true`;
}

/**
 * Renderiza una imagen o un video en bucle silencioso (ya sea archivo directo .mp4/.webm en R2
 * o enlace embed de Bunny Stream) como fondo decorativo sin controles.
 */
export function FondoMultimedia({
  type,
  src,
  fallbackSrc = "/img/header.jpg",
  alt = "Love Heals Effect",
  className = "pointer-events-none absolute inset-0 h-full w-full object-cover",
}: FondoMultimediaProps) {
  const finalSrc = (src || "").trim() || fallbackSrc;

  if (type === "image") {
    return <img src={finalSrc} alt={alt} className={className} />;
  }

  if (finalSrc.includes("iframe.mediadelivery.net/embed/")) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <iframe
          key={finalSrc}
          src={buildBunnyBackgroundUrl(finalSrc)}
          title={alt}
          allow="autoplay; encrypted-media"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[135%] w-[135%] min-h-full min-w-full -translate-x-1/2 -translate-y-1/2 border-0 object-cover"
        />
      </div>
    );
  }

  return (
    <video
      key={finalSrc}
      src={finalSrc}
      autoPlay
      loop
      muted
      playsInline
      className={className}
    />
  );
}
