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

  // En los 4 paneles de usuario no se muestra el header superior; solo queda la barra inferior curva
  if (isPanelPage) {
    return null;
  }

  const nav = webCms.navbar;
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
      <div className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-3 rounded-full border border-white/70 bg-white/85 px-3.5 py-2 shadow-[0_10px_32px_rgba(232,128,154,0.2)] backdrop-blur-xl sm:px-5">
        {/* LOGO REAL */}
        <Link href="/" className="inline-flex items-center gap-2.5">
          <img
            src={nav.logoUrl || "/img/logo.jpg"}
            alt={nav.brandName || "Love Heals Effect"}
            className="h-10 w-10 rounded-full object-cover ring-2 ring-[#E8809A]/60 shadow-sm"
          />
          <span className="font-serif text-sm font-bold tracking-tight text-[#2D2B2A] sm:text-base">
            {nav.brandName}{" "}
            <span className="text-veranda-blue">{nav.brandAccent}</span>
          </span>
        </Link>

        {/* ENLACES CENTRALES */}
        <nav className="hidden items-center gap-5 text-xs font-semibold text-[#2D2B2A] md:flex">
          {navLinks.map((item, idx) => (
            <Link
              key={`${item.href}-${idx}`}
              href={item.href}
              className="transition hover:text-[#E8809A]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* IDIOMA + INICIAR SESIÓN */}
        <div className="flex items-center gap-2">
          <div
            data-no-auto-translate="true"
            className="inline-flex items-center rounded-full border border-[#E8809A]/25 bg-white p-0.5 text-[11px] font-bold"
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
                locale === "en"
                  ? "bg-[#2D2B2A] text-white"
                  : "text-[#2D2B2A]/60 hover:text-[#2D2B2A]"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("es")}
              className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
                locale === "es"
                  ? "bg-[#2D2B2A] text-white"
                  : "text-[#2D2B2A]/60 hover:text-[#2D2B2A]"
              }`}
            >
              ES
            </button>
          </div>

          {nav.ctaText[locale]?.trim() && (
            <Link
              href={nav.ctaHref || "/auth/login"}
              className="inline-flex items-center rounded-full bg-[#E8809A] px-4 py-2 text-xs font-bold text-white shadow-[0_6px_16px_rgba(232,128,154,0.35)] transition hover:brightness-105"
            >
              {nav.ctaText[locale]}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
