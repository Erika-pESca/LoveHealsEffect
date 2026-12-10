"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function StorySection() {
  const { locale, webCms } = useLanguage();
  const [active, setActive] = useState(0);
  const INTERVAL = 5000;

  const story = webCms.story;
  const blocks = (story.slides || []).filter((s) => s.visible !== false);

  useEffect(() => {
    if (!story.visible || blocks.length <= 1) return;
    const timer = setTimeout(() => {
      setActive((prev) => (prev + 1) % blocks.length);
    }, INTERVAL);
    return () => clearTimeout(timer);
  }, [active, blocks.length, story.visible]);

  if (!story.visible || blocks.length === 0) {
    return null;
  }

  const safeActive = active % blocks.length;

  return (
    <section
      id="que-brindamos"
      style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
      className="relative w-full overflow-hidden bg-white py-12 sm:py-16"
    >
      {/* Círculos difuminados en los lados en rgb(228 155 123) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-20 top-1/4 h-[340px] w-[340px] rounded-full bg-[rgb(228,155,123)]/[0.22] blur-[65px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 bottom-1/4 h-[340px] w-[340px] rounded-full bg-[rgb(228,155,123)]/[0.22] blur-[65px]"
      />

      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        {/* Encabezado */}
        <div>
          {story.badge[locale] && (
            <span className="inline-flex items-center gap-2 rounded-full border border-espresso/10 bg-[#FAF9F6] px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#2D2B2A]/70">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
              {story.badge[locale]}
            </span>
          )}
          <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#2D2B2A] sm:text-4xl">
            {story.headingStart[locale]}{" "}
            <span className="font-light italic text-[#E8809A]">
              {story.headingAccent[locale]}
            </span>
          </h2>
        </div>

        {/* Pestañas con mayor presencia ubicadas encima de la tarjeta */}
        <div className="mt-6 flex items-center justify-start sm:justify-center">
          <div className="inline-flex gap-1.5 overflow-x-auto rounded-full border border-espresso/10 bg-[#FAF9F6] p-1.5 shadow-sm">
            {blocks.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setActive(idx)}
                className={`relative shrink-0 overflow-hidden rounded-full px-5 py-2.5 text-xs font-semibold sm:px-6 sm:py-2.5 sm:text-sm transition-all duration-300 ${
                  idx === safeActive
                    ? "bg-[#E8809A] text-white shadow-md shadow-[#E8809A]/35"
                    : "text-[#2D2B2A]/75 hover:bg-[#FCECEE] hover:text-[#E8809A]"
                }`}
              >
                {item.label[locale]}
                {idx === safeActive && (
                  <span
                    key={`bar-${safeActive}`}
                    style={{ animation: `storyProgress ${INTERVAL}ms linear forwards` }}
                    className="absolute bottom-0 left-0 h-[3px] w-full origin-left bg-white/90"
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Contenedor de diapositivas con transición suave (cross-fade) */}
        <div className="mt-6 grid grid-cols-1 grid-rows-1 overflow-hidden rounded-[32px] border border-espresso/10 bg-[#FAF9F6] shadow-[0_20px_50px_rgba(38,35,34,0.06)]">
          {blocks.map((slide, idx) => {
            const isActive = idx === safeActive;
            const bullets = [
              slide.bullet1[locale],
              slide.bullet2[locale],
              slide.bullet3[locale],
            ].filter(Boolean);

            return (
              <article
                key={slide.id || idx}
                id={slide.id}
                aria-hidden={!isActive}
                className={`col-start-1 row-start-1 grid grid-cols-1 items-center gap-6 p-4 md:grid-cols-12 md:gap-10 md:p-6 transition-all duration-700 ease-in-out ${
                  isActive
                    ? "opacity-100 translate-y-0 z-10 pointer-events-auto"
                    : "opacity-0 translate-y-3 z-0 pointer-events-none"
                }`}
              >
                <div className="relative md:col-span-5">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] md:aspect-[4/5]">
                    <img
                      src={slide.image || "/img/quienes-somos.jpg"}
                      alt={slide.label[locale]}
                      className="h-full w-full object-cover transition-transform duration-1000 ease-out"
                    />
                  </div>
                  {slide.tag[locale] && (
                    <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-[#2D2B2A] shadow-lg">
                      <span className="h-2 w-2 rounded-full bg-[#E8809A]" />
                      {slide.tag[locale]}
                    </div>
                  )}
                </div>

                <div className="px-1 pb-2 md:col-span-7 md:pr-6">
                  <span className="text-5xl font-light italic text-[#E8809A]/70">
                    {slide.number || `0${idx + 1}`}
                  </span>

                  <h3 className="mt-1 text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-[#2D2B2A] sm:text-4xl">
                    {slide.title[locale]}{" "}
                    <span className="font-light italic text-[#E8809A]">
                      {slide.accent[locale]}
                    </span>{" "}
                    {slide.titleEnd[locale]}
                  </h3>

                  <p className="mt-3 text-sm leading-relaxed text-[#2D2B2A]/70 sm:text-base">
                    {slide.text[locale]}
                  </p>

                  {bullets.length > 0 && (
                    <ul className="mt-4 space-y-2">
                      {bullets.map((bullet, bIdx) => (
                        <li
                          key={bIdx}
                          className="flex items-center gap-3 text-sm font-medium text-[#2D2B2A]"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FCECEE] text-[#E8809A]">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  )}

                  {story.ctaText[locale] && (
                    <Link
                      href={story.ctaHref || "/auth/login"}
                      className="group mt-6 inline-flex items-center gap-3 rounded-full bg-[#E8809A] py-2 pl-6 pr-2 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(232,128,154,0.28)] transition hover:brightness-105"
                    >
                      <span>{story.ctaText[locale]}</span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2D2B2A] text-white transition-transform group-hover:rotate-12">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
