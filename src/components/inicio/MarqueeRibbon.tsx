"use client";

import React from "react";
import { useLanguage } from "@/context/LanguageContext";

export function MarqueeRibbon() {
  const { locale, webCms } = useLanguage();

  if (!webCms.marquee.visible) {
    return null;
  }

  const rawWords =
    locale === "es" ? webCms.marquee.wordsEs : webCms.marquee.wordsEn;
  const items = rawWords
    .split("·")
    .map((w) => w.trim())
    .filter(Boolean);

  if (items.length === 0) return null;

  return (
    <div className="select-none overflow-hidden border-y border-[#E8809A]/25 bg-[#F3E1DE] py-4 sm:py-5">
      <div
        style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        className="flex w-max animate-marquee items-center whitespace-nowrap"
      >
        {[0, 1].map((blockIdx) => (
          <React.Fragment key={blockIdx}>
            {items.map((text, idx) => (
              <React.Fragment key={`${blockIdx}-${idx}`}>
                <span
                  className={`mx-7 text-2xl sm:text-4xl lg:text-[44px] ${
                    idx % 2 === 1
                      ? "text-outline-italic"
                      : "font-light tracking-tight text-[#2D2B2A]"
                  }`}
                >
                  {text}
                </span>
                <span className="mx-2 h-2 w-2 shrink-0 rounded-full bg-[#E8809A]" />
              </React.Fragment>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
