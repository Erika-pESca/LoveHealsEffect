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
          className="relative -mt-14 flex min-h-[540px] items-center overflow-hidden bg-[#F9F8F3] pb-16 pt-28 text-[#2D2B2A] sm:min-h-[600px] sm:pt-32"
        >
          {/* Imagen o video a la derecha con desvanecido suave hacia #F9F8F3 */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[62%]">
            <FondoMultimedia
              type={hero.mediaType === "video" ? "video" : "image"}
              src={hero.image || "/img/header.jpg"}
              fallbackSrc="/img/header.jpg"
              alt="Love Heals Effect"
              className="h-full w-full object-cover object-center brightness-[1.18] saturate-[0.92]"
            />
            <div className="absolute inset-0 bg-white/20" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#F9F8F3] via-[#F9F8F3]/85 via-30% to-transparent" />
            <div className="absolute inset-0 bg-[#F9F8F3]/65 lg:hidden" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-5xl px-4 sm:px-6">
            <div className="relative max-w-xl space-y-5">
              {/* Círculo rosado suave justo detrás de las letras */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-10 top-1/2 -z-10 h-[320px] w-[320px] -translate-y-1/2 rounded-full bg-[#E8809A]/[0.2] blur-[55px]"
              />

              {hero.badge[locale] && (
                <span className="inline-flex items-center gap-2 rounded-full border border-sky-cloud/35 bg-white/85 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#2D2B2A]/75 shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5C8D67]" />
                  {hero.badge[locale]}
                </span>
              )}

              <h1
                style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
                className="text-[42px] font-semibold leading-[1.06] tracking-[-0.03em] text-[#2D2B2A] sm:text-[60px]"
              >
                {hero.titleLine1[locale] && (
                  <span className="block">{hero.titleLine1[locale]}</span>
                )}
                {hero.titleLine2[locale] && (
                  <span className="block">{hero.titleLine2[locale]}</span>
                )}
                {hero.titleAccent[locale] && (
                  <span className="block font-light italic text-[#E8809A]">
                    {hero.titleAccent[locale]}
                  </span>
                )}
                {hero.titleLine4[locale] && (
                  <span className="block">{hero.titleLine4[locale]}</span>
                )}
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-[#2D2B2A]/70 sm:text-base">
                {hero.description[locale]}
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2">
                {hero.primaryCtaText[locale] && (
                  <Link
                    href={hero.primaryCtaHref || "/auth/registro"}
                    className="group inline-flex items-center gap-3 rounded-full bg-[#E8809A] py-2 pl-6 pr-2 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(232,128,154,0.28)] transition hover:bg-veranda-blue"
                  >
                    <span>{hero.primaryCtaText[locale]}</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2D2B2A] text-white transition-transform group-hover:rotate-12">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </Link>
                )}

                {hero.secondaryCtaText[locale] && (
                  <Link
                    href={hero.secondaryCtaHref || "/auth/login"}
                    className="border-b-2 border-[#E8809A]/65 pb-0.5 text-sm font-medium text-[#2D2B2A] transition hover:border-veranda-blue hover:text-veranda-blue"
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
