"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  FileText,
  Headphones,
  Heart,
  Mic,
  Music,
  Pill,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Utensils,
  Wind,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

const PILLAR_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  sparkles: Sparkles,
  music: Music,
  users: Users,
  heart: Heart,
  wind: Wind,
  utensils: Utensils,
  headphones: Headphones,
  sun: Sun,
  book: BookOpen,
  mic: Mic,
};

export function CommunityBenefitsSection() {
  const { locale, webCms } = useLanguage();

  const team = webCms.team;
  const library = webCms.library;
  const bitacora = webCms.bitacora;

  const visiblePillars = (team.items || []).filter((it) => it.visible !== false);
  const resources = (library.items || []).filter((it) => it.visible !== false);
  const extraResources = resources.slice(5);

  const teamGridCols =
    visiblePillars.length === 1
      ? "max-w-md mx-auto grid-cols-1"
      : visiblePillars.length === 2
        ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
        : visiblePillars.length === 3
          ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
          : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";

  const renderShowcaseCard = (
    item: (typeof resources)[number] | undefined,
    gridCls: string,
    heightCls: string,
    isHeroCard = false
  ) => {
    if (!item) return null;
    const isAudio = item.mediaKind === "audio";
    const cardInner = (
      <div className={`relative w-full overflow-hidden ${heightCls}`}>
        <img
          src={item.image}
          alt={item.title[locale]}
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 via-45% to-transparent" />

        {item.badge[locale] && (
          <div className="absolute left-4 top-4 z-10">
            <span
              className={`${
                isAudio ? "rounded-full px-3" : "rounded-md px-2.5"
              } bg-[#5C8D67] py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm`}
            >
              {item.badge[locale]}
            </span>
          </div>
        )}

        <div className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#2D2B2A] shadow-md transition-transform duration-300 group-hover:scale-110">
          {isAudio ? (
            <Headphones className="h-4 w-4" />
          ) : (
            <Play className="ml-0.5 h-4 w-4" />
          )}
        </div>

        <div
          className={`absolute ${
            isHeroCard ? "bottom-5 left-5 right-5" : "bottom-4 left-4 right-4"
          } text-white`}
        >
          <h4
            className={`${
              isHeroCard ? "text-xl sm:text-2xl" : "text-base sm:text-lg"
            } font-semibold leading-snug tracking-tight text-white`}
          >
            {item.title[locale]}
          </h4>
          <p className="mt-1 text-xs font-medium text-white/85">
            {item.meta[locale]}
          </p>
        </div>
      </div>
    );

    const wrapperCls = `group relative block overflow-hidden rounded-[28px] border-[5px] border-[#DF9B80] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl ${gridCls}`;

    if (item.href?.trim()) {
      return (
        <Link key={item.id} href={item.href.trim()} className={wrapperCls}>
          {cardInner}
        </Link>
      );
    }

    return (
      <div key={item.id} className={wrapperCls}>
        {cardInner}
      </div>
    );
  };

  return (
    <>
      {/* SECCIÓN 1: EQUIPO HUMANO Y ACOMPAÑAMIENTO ESPECIALIZADO */}
      {team.visible && (
        <section
          id="equipo-especializado"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          className="relative w-full overflow-hidden bg-[#F3E1DE] py-16 sm:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-20 h-[380px] w-[380px] rounded-full bg-white/40 blur-[85px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 bottom-20 h-[380px] w-[380px] rounded-full bg-[#E8809A]/15 blur-[85px]"
          />

          <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
            <div className="max-w-2xl">
              {team.badge[locale] && (
                <span className="inline-flex items-center gap-2 rounded-full border border-espresso/10 bg-white px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#2D2B2A]/70 shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
                  {team.badge[locale]}
                </span>
              )}

              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#2D2B2A] sm:text-4xl lg:text-[46px]">
                {team.headingStart[locale]}{" "}
                <span className="font-light italic text-[#E8809A]">
                  {team.headingAccent[locale]}
                </span>
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-[#2D2B2A]/75 sm:text-base">
                {team.description[locale]}
              </p>
            </div>

            {visiblePillars.length > 0 && (
              <div className={`mt-10 grid gap-5 ${teamGridCols}`}>
                {visiblePillars.map((pillar) => {
                  const Icon = PILLAR_ICONS[pillar.iconKey] || Sparkles;
                  const cardCls =
                    "group relative flex flex-col justify-between rounded-[28px] border border-espresso/10 bg-white p-3.5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#E8809A] hover:shadow-xl";
                  const cardContent = (
                    <>
                      <div>
                        <div className="relative">
                          <div className="relative h-44 w-full overflow-hidden rounded-[20px]">
                            <img
                              src={pillar.image}
                              alt={pillar.title[locale]}
                              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

                            {pillar.tag[locale] && (
                              <div className="absolute left-3 top-3">
                                <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-[#2D2B2A] shadow-sm backdrop-blur-sm">
                                  {pillar.tag[locale]}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="absolute -bottom-5 left-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#E8809A] text-white shadow-lg ring-4 ring-white transition-transform group-hover:scale-110">
                            <Icon className="h-5 w-5" />
                          </div>
                        </div>

                        <div className="px-2 pb-2 pt-7">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#E8809A]">
                            {pillar.team[locale]}
                          </p>
                          <h3 className="mt-1 text-base font-semibold leading-snug text-[#2D2B2A]">
                            {pillar.title[locale]}
                          </h3>
                          <p className="mt-2 text-xs leading-relaxed text-[#2D2B2A]/75">
                            {pillar.desc[locale]}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-espresso/10 px-2 pt-3 text-[11px] font-semibold text-[#2D2B2A]/70">
                        {pillar.certLabel[locale]?.trim() ? (
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#5C8D67]" />
                            <span>{pillar.certLabel[locale]}</span>
                          </div>
                        ) : (
                          <span />
                        )}
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FAF9F6] text-[#2D2B2A] transition group-hover:bg-[#E8809A] group-hover:text-white">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </>
                  );

                  if (pillar.href?.trim()) {
                    return (
                      <Link
                        key={pillar.id}
                        href={pillar.href.trim()}
                        className={cardCls}
                      >
                        {cardContent}
                      </Link>
                    );
                  }

                  return (
                    <div key={pillar.id} className={cardCls}>
                      {cardContent}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECCIÓN 2: BIBLIOTECA ACTIVA EN PORTADA */}
      {library.visible && resources.length > 0 && (
        <section
          id="que-encuentras"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          className="relative w-full overflow-hidden bg-white py-14 sm:py-20"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-20 top-1/4 h-[340px] w-[340px] rounded-full bg-[rgb(228,155,123)]/[0.22] blur-[65px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 bottom-1/4 h-[340px] w-[340px] rounded-full bg-[rgb(228,155,123)]/[0.22] blur-[65px]"
          />

          <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-xl">
                {library.badge[locale] && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-espresso/10 bg-[#FAF9F6] px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#2D2B2A]/70 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
                    {library.badge[locale]}
                  </span>
                )}

                <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#2D2B2A] sm:text-4xl lg:text-[44px]">
                  {library.headingStart[locale]}{" "}
                  <span className="font-light italic text-[#2D2B2A]">
                    {library.headingAccent[locale]}
                  </span>
                </h2>
              </div>

              <div className="max-w-md">
                <p className="text-sm leading-relaxed text-[#2D2B2A]/75 sm:text-base">
                  {library.description[locale]}
                </p>
              </div>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-12">
              {renderShowcaseCard(
                resources[0],
                resources.length === 1
                  ? "md:col-span-12"
                  : "md:col-span-7 md:row-span-2",
                "h-80 sm:h-96 md:h-full md:min-h-[460px]",
                true
              )}
              {renderShowcaseCard(
                resources[1],
                resources.length === 2 ? "md:col-span-5 md:row-span-2" : "md:col-span-5",
                resources.length === 2
                  ? "h-80 sm:h-96 md:h-full md:min-h-[460px]"
                  : "h-56 sm:h-60 md:h-[220px]"
              )}
              {renderShowcaseCard(
                resources[2],
                "md:col-span-5",
                "h-56 sm:h-60 md:h-[220px]"
              )}
              {renderShowcaseCard(
                resources[3],
                resources.length === 4 ? "md:col-span-12" : "md:col-span-6",
                "h-56 sm:h-60 md:h-[230px]"
              )}
              {renderShowcaseCard(
                resources[4],
                "md:col-span-6",
                "h-56 sm:h-60 md:h-[230px]"
              )}
              {extraResources.map((extra) =>
                renderShowcaseCard(
                  extra,
                  extraResources.length === 1
                    ? "md:col-span-12"
                    : extraResources.length === 2
                      ? "md:col-span-6"
                      : "md:col-span-4",
                  "h-56 sm:h-60 md:h-[220px]"
                )
              )}
            </div>
          </div>
        </section>
      )}

      {/* SECCIÓN 3: BITÁCORA MÉDICA, TRAZABILIDAD & REGISTRO */}
      {bitacora.visible && (
        <section
          id="bitacora-trazabilidad"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
          className="relative w-full overflow-hidden bg-[#F3E1DE] py-16 sm:py-24"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 -top-20 h-96 w-96 rounded-full bg-white/40 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-20 h-96 w-96 rounded-full bg-[#E8809A]/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
              <div className="lg:col-span-7">
                {bitacora.badge[locale] && (
                  <span className="inline-flex items-center gap-2 rounded-full border border-espresso/10 bg-white px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#2D2B2A]/75 shadow-sm">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E8809A]" />
                    {bitacora.badge[locale]}
                  </span>
                )}

                <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#2D2B2A] sm:text-4xl lg:text-[42px]">
                  {bitacora.headingStart[locale]}{" "}
                  <span className="font-light italic text-[#E8809A]">
                    {bitacora.headingAccent[locale]}
                  </span>
                </h2>

                <p className="mt-4 text-sm leading-relaxed text-[#2D2B2A]/80 sm:text-base">
                  {bitacora.description[locale]}
                </p>

                <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/70 bg-white/95 p-4 shadow-sm backdrop-blur-sm">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8809A]/15 text-[#E8809A]">
                      <Pill className="h-5 w-5" />
                    </div>
                    <h4 className="mt-2.5 text-xs font-bold text-[#2D2B2A]">
                      {bitacora.cards[0]?.title[locale]}
                    </h4>
                    <p className="mt-1 text-[11px] leading-snug text-[#2D2B2A]/70">
                      {bitacora.cards[0]?.desc[locale]}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/70 bg-white/95 p-4 shadow-sm backdrop-blur-sm">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5C8D67]/15 text-[#5C8D67]">
                      <Calendar className="h-5 w-5" />
                    </div>
                    <h4 className="mt-2.5 text-xs font-bold text-[#2D2B2A]">
                      {bitacora.cards[1]?.title[locale]}
                    </h4>
                    <p className="mt-1 text-[11px] leading-snug text-[#2D2B2A]/70">
                      {bitacora.cards[1]?.desc[locale]}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/70 bg-white/95 p-4 shadow-sm backdrop-blur-sm">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DF9B80]/25 text-[#DF9B80]">
                      <FileText className="h-5 w-5" />
                    </div>
                    <h4 className="mt-2.5 text-xs font-bold text-[#2D2B2A]">
                      {bitacora.cards[2]?.title[locale]}
                    </h4>
                    <p className="mt-1 text-[11px] leading-snug text-[#2D2B2A]/70">
                      {bitacora.cards[2]?.desc[locale]}
                    </p>
                  </div>
                </div>
              </div>

              {/* Columna Derecha: Imagen personalizada o Mockup interactivo editable */}
              <div className="lg:col-span-5">
                {bitacora.mockupCustomImage?.trim() ? (
                  <div className="relative mx-auto max-w-sm overflow-hidden rounded-[28px] border border-espresso/10 bg-white p-2.5 shadow-2xl">
                    <img
                      src={bitacora.mockupCustomImage}
                      alt={bitacora.mockupTitle?.[locale] || "Bitácora"}
                      className="h-auto w-full rounded-[22px] object-cover"
                    />
                  </div>
                ) : (
                  <div className="relative mx-auto max-w-sm rounded-[28px] border border-espresso/10 bg-white p-5 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-espresso/10 pb-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E8809A]/15 text-[#E8809A]">
                          <Sparkles className="h-3.5 w-3.5" />
                        </span>
                        <div>
                          <p className="text-[11px] font-bold text-[#2D2B2A]">
                            {bitacora.mockupTitle[locale]}
                          </p>
                          <p className="text-[9px] text-[#2D2B2A]/60">
                            {bitacora.mockupSubtitle[locale]}
                          </p>
                        </div>
                      </div>
                      {bitacora.mockupStatus[locale] && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#5C8D67]/10 px-2 py-0.5 text-[9px] font-bold text-[#5C8D67]">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#5C8D67]" />
                          {bitacora.mockupStatus[locale]}
                        </span>
                      )}
                    </div>

                    <div className="mt-3.5 rounded-2xl border border-espresso/10 bg-[#FAF9F6] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#E8809A] shadow-sm">
                            <Pill className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#2D2B2A]">
                              {bitacora.mockupMedTitle[locale]}
                            </p>
                            <p className="text-[10px] text-[#2D2B2A]/65">
                              {bitacora.mockupMedSub[locale]}
                            </p>
                          </div>
                        </div>
                        {bitacora.mockupMedBadge[locale] && (
                          <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-[#5C8D67]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {bitacora.mockupMedBadge[locale]}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 rounded-2xl border border-espresso/10 bg-[#FAF9F6] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#5C8D67] shadow-sm">
                            <Calendar className="h-4 w-4" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-[#2D2B2A]">
                              {bitacora.mockupVisitTitle[locale]}
                            </p>
                            <p className="text-[10px] text-[#2D2B2A]/65">
                              {bitacora.mockupVisitSub[locale]}
                            </p>
                          </div>
                        </div>
                        {bitacora.mockupVisitBadge[locale] && (
                          <span className="shrink-0 rounded-full bg-[#DF9B80]/20 px-2 py-0.5 text-[9px] font-bold text-[#DF9B80]">
                            {bitacora.mockupVisitBadge[locale]}
                          </span>
                        )}
                      </div>
                    </div>

                    {(bitacora.mockupNoteTitle[locale] ||
                      bitacora.mockupNoteSub[locale]) && (
                      <div className="mt-2.5 rounded-2xl border border-dashed border-[#DF9B80]/60 bg-[#FDF8F5] p-3 text-center">
                        <p className="text-[10px] font-bold text-[#2D2B2A]">
                          {bitacora.mockupNoteTitle[locale]}
                        </p>
                        <p className="mt-0.5 text-[9px] text-[#2D2B2A]/65">
                          {bitacora.mockupNoteSub[locale]}
                        </p>
                      </div>
                    )}

                    {bitacora.mockupFooterText[locale] && (
                      <div className="mt-3.5 pt-1 text-center">
                        <p className="text-[10px] font-semibold text-[#E8809A]">
                          {bitacora.mockupFooterText[locale]}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Testimonio Humano y Botón Final */}
            <div className="mt-14 border-t border-[#2D2B2A]/10 pt-10 text-center sm:mt-16 sm:pt-12">
              {bitacora.quoteBadge[locale] && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#E8809A]">
                  <Heart className="h-3.5 w-3.5" />
                  {bitacora.quoteBadge[locale]}
                </span>
              )}

              {(bitacora.quoteStart[locale] || bitacora.quoteAccent[locale]) && (
                <blockquote className="mx-auto mt-4 max-w-2xl text-xl font-medium leading-relaxed text-[#2D2B2A] sm:text-2xl lg:text-[28px]">
                  “{bitacora.quoteStart[locale]}{" "}
                  <span className="font-light italic text-[#E8809A]">
                    {bitacora.quoteAccent[locale]}
                  </span>
                  .”
                </blockquote>
              )}

              {bitacora.quoteAuthor[locale] && (
                <p className="mt-3 text-xs font-semibold text-[#2D2B2A]/60">
                  {bitacora.quoteAuthor[locale]}
                </p>
              )}

              {bitacora.ctaText[locale] && (
                <div className="mt-7 flex justify-center">
                  <Link
                    href={bitacora.ctaHref || "/auth/login"}
                    className="group inline-flex items-center gap-3 rounded-full bg-[#E8809A] py-3 pl-8 pr-3 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(232,128,154,0.38)] transition hover:brightness-105"
                  >
                    <span>{bitacora.ctaText[locale]}</span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2D2B2A] text-white transition-transform group-hover:rotate-12">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
