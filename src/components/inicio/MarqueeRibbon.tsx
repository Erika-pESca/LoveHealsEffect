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
    <div className="select-none overflow-hidden border-y border-[#4c0eb3]/15 bg-[#F3EEFC] py-4 sm:py-5">
      <div className="flex w-max animate-marquee items-center whitespace-nowrap font-serif">
        {[0, 1].map((blockIdx) => (
          <React.Fragment key={blockIdx}>
            {items.map((text, idx) => (
              <React.Fragment key={`${blockIdx}-${idx}`}>
                <span
                  className={`mx-7 text-2xl sm:text-4xl lg:text-[42px] ${
                    idx % 2 === 1
                      ? "text-outline-italic"
                      : "font-normal tracking-tight text-[#1E192B]"
                  }`}
                >
                  {text}
                </span>
                <span
                  className={`mx-2 h-2.5 w-2.5 shrink-0 rounded-full ${
                    idx % 2 === 0 ? "bg-[#ec3657]" : "bg-[#ffd700]"
                  }`}
                />
              </React.Fragment>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
