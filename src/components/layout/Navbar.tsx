"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

export function Navbar() {
  const { locale, setLocale, webCms } = useLanguage();
  const pathname = usePathname() || "";
  const isAuthPage = pathname.startsWith("/auth");
  const isPanelPage =
    pathname.startsWith("/paciente") ||
    pathname.startsWith("/cuidador") ||
    pathname.startsWith("/sanador") ||
    pathname.startsWith("/admin");

  if (isPanelPage) {
    return null;
  }

  const nav = webCms.navbar;
  const rawLogo = (nav.logoUrl || "").trim();
  const isDefaultLogo =
    !rawLogo ||
    rawLogo === "/img/logo.jpg" ||
    rawLogo.includes("logo-horizontal");
  const resolvedLogoSrc =
    !rawLogo || rawLogo === "/img/logo.jpg"
      ? "/img/logo-horizontal-purple.png"
      : rawLogo;

  const navLinks = [
    { href: nav.link1Href || "/#inicio", label: nav.link1[locale] },
    { href: nav.link2Href || "/#que-brindamos", label: nav.link2[locale] },
    { href: nav.link3Href || "/#equipo-especializado", label: nav.link3[locale] },
    { href: nav.link4Href || "/#que-encuentras", label: nav.link4[locale] },
    { href: nav.link5Href || "/#bitacora-trazabilidad", label: nav.link5[locale] },
  ].filter((item) => Boolean(item.label?.trim()));

  return (
    <header
      className={`pointer-events-none ${
        isAuthPage ? "fixed top-3 left-0 right-0" : "sticky top-3"
      } z-40 flex justify-center px-4`}
    >
      <div className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-4 rounded-full border border-[#4c0eb3]/12 bg-white/90 px-4 py-2.5 shadow-[0_12px_34px_rgba(76,14,179,0.12)] backdrop-blur-xl sm:px-6">
        {/* LOGOTIPO HORIZONTAL OFICIAL (sin comprimir) */}
        <Link href="/" className="inline-flex shrink-0 items-center gap-2.5 py-0.5">
          {isDefaultLogo ? (
            <img
              src={resolvedLogoSrc}
              alt={nav.brandName || "Love Heals Effect"}
              className="h-7 w-auto object-contain sm:h-8"
            />
          ) : (
            <>
              <img
                src={resolvedLogoSrc}
                alt={nav.brandName || "Love Heals Effect"}
                className="h-8 w-auto max-w-[160px] object-contain"
              />
              <span className="font-serif text-sm font-bold tracking-tight text-[#1E192B] sm:text-base">
                {nav.brandName}{" "}
                <span className="text-[#4c0eb3]">{nav.brandAccent}</span>
              </span>
            </>
          )}
        </Link>

        {/* ENLACES CENTRALES */}
        <nav className="hidden items-center gap-5 text-xs font-bold tracking-wide text-[#1E192B]/85 md:flex">
          {navLinks.map((item, idx) => (
            <Link
              key={`${item.href}-${idx}`}
              href={item.href}
              className="transition hover:text-[#4c0eb3]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* IDIOMA + INICIAR SESIÓN */}
        <div className="flex shrink-0 items-center gap-2">
          <div
            data-no-auto-translate="true"
            className="inline-flex items-center rounded-full border border-[#4c0eb3]/20 bg-[#FAF8F5] p-0.5 text-[11px] font-bold"
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
                locale === "en"
                  ? "bg-[#4c0eb3] text-white shadow-xs"
                  : "text-[#1E192B]/65 hover:text-[#4c0eb3]"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("es")}
              className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
                locale === "es"
                  ? "bg-[#4c0eb3] text-white shadow-xs"
                  : "text-[#1E192B]/65 hover:text-[#4c0eb3]"
              }`}
            >
              ES
            </button>
          </div>

          {nav.ctaText[locale]?.trim() && (
            <Link
              href={nav.ctaHref || "/auth/login"}
              className="inline-flex items-center rounded-full bg-[#ec3657] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_18px_rgba(236,54,87,0.32)] transition hover:bg-[#4c0eb3]"
            >
              {nav.ctaText[locale]}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
