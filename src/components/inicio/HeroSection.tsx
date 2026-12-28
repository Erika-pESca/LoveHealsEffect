"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { MarqueeRibbon } from "@/components/inicio/MarqueeRibbon";
import { StorySection } from "@/components/inicio/StorySection";
import { FondoMultimedia } from "@/components/compartido/FondoMultimedia";

export function HeroSection() {
  const { locale, webCms } = useLanguage();
  const hero = webCms.hero;

  return (
    <>
      {hero.visible && (
        <section
          id="inicio"
          className="relative -mt-14 flex min-h-[540px] items-center overflow-hidden bg-[#FAF8F5] pb-16 pt-28 text-[#1E192B] sm:min-h-[600px] sm:pt-32"
        >
          {/* Imagen o video a la derecha con desvanecido suave hacia #FAF8F5 */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[62%]">
            <FondoMultimedia
              type={hero.mediaType === "video" ? "video" : "image"}
              src={hero.image || "/img/header.jpg"}
              fallbackSrc="/img/header.jpg"
              alt="Love Heals Effect"
              className="h-full w-full object-cover object-center brightness-[1.12] saturate-[0.95]"
            />
            <div className="absolute inset-0 bg-white/15" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F5] via-[#FAF8F5]/88 via-30% to-transparent" />
            <div className="absolute inset-0 bg-[#FAF8F5]/70 lg:hidden" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6">
            <div className="relative max-w-xl space-y-5">
              {/* Halo lavanda suave detrás del titular */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-10 top-1/2 -z-10 h-[320px] w-[320px] -translate-y-1/2 rounded-full bg-[#4c0eb3]/[0.12] blur-[60px]"
              />

              {hero.badge[locale] && (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#4c0eb3]/20 bg-white/90 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#4c0eb3] shadow-sm">
                  <span className="h-2 w-2 rounded-full bg-[#ffd700] ring-2 ring-[#ffd700]/40" />
                  {hero.badge[locale]}
                </span>
              )}

              <h1 className="font-serif text-[40px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#1E192B] sm:text-[56px]">
                {hero.titleLine1[locale] && (
                  <span className="block">{hero.titleLine1[locale]}</span>
                )}
                {hero.titleLine2[locale] && (
                  <span className="block">{hero.titleLine2[locale]}</span>
                )}
                {hero.titleAccent[locale] && (
                  <span className="block font-normal italic text-[#4c0eb3]">
                    {hero.titleAccent[locale]}
                  </span>
                )}
                {hero.titleLine4[locale] && (
                  <span className="block">{hero.titleLine4[locale]}</span>
                )}
              </h1>

              <p className="max-w-md text-sm leading-[1.6] text-[#1E192B]/75 sm:text-base">
                {hero.description[locale]}
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                {hero.primaryCtaText[locale] && (
                  <Link
                    href={hero.primaryCtaHref || "/auth/registro"}
                    className="group inline-flex items-center gap-3 rounded-full bg-[#ec3657] py-2 pl-6 pr-2 text-sm font-bold text-white shadow-[0_10px_26px_rgba(236,54,87,0.32)] transition hover:bg-[#4c0eb3]"
                  >
                    <span>{hero.primaryCtaText[locale]}</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#4c0eb3] text-[#ffd700] transition-transform group-hover:rotate-12 group-hover:bg-white group-hover:text-[#4c0eb3]">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </Link>
                )}

                {hero.secondaryCtaText[locale] && (
                  <Link
                    href={hero.secondaryCtaHref || "/auth/login"}
                    className="border-b-2 border-[#0e32f0]/70 pb-0.5 text-sm font-bold text-[#0e32f0] transition hover:border-[#4c0eb3] hover:text-[#4c0eb3]"
                  >
                    {hero.secondaryCtaText[locale]}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      <MarqueeRibbon />

      <StorySection />
    </>
  );
}
