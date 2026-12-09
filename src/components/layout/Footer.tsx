"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

export function Footer() {
  const { locale, webCms } = useLanguage();
  const pathname = usePathname();

  const isHiddenRoute =
    pathname?.startsWith("/auth") ||
    pathname?.startsWith("/paciente") ||
    pathname?.startsWith("/cuidador") ||
    pathname?.startsWith("/sanador") ||
    pathname?.startsWith("/admin");

  if (isHiddenRoute || !webCms.footer.visible) {
    return null;
  }

  return (
    <footer className="w-full border-t border-sky-cloud/20 bg-[#F9F8F3] text-espresso">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-espresso/60 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <img
            src={webCms.navbar.logoUrl || "/img/logo.jpg"}
            alt={webCms.navbar.brandName || "Love Heals Effect"}
            className="h-7 w-7 rounded-full object-cover"
          />
          <span className="font-serif font-bold text-espresso">
            {webCms.navbar.brandName}{" "}
            <span className="text-veranda-blue">{webCms.navbar.brandAccent}</span>
          </span>
          <span>·</span>
          <span>{webCms.footer.subtitle[locale]}</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link href="/" className="hover:text-veranda-blue">
            {locale === "es" ? "Inicio" : "Home"}
          </Link>
          <Link href="/auth/login" className="hover:text-veranda-blue">
            {locale === "es" ? "Entrar" : "Login"}
          </Link>
          <Link href="/auth/registro" className="hover:text-veranda-blue">
            {locale === "es" ? "Registro" : "Sign up"}
          </Link>
          <span className="text-espresso/25">|</span>
          <Link
            href="/auth/login?tipo=sanador"
            className="font-semibold text-[#239BA2] hover:underline"
          >
            {locale === "es" ? "Sanadores" : "Healers"}
          </Link>
          <Link
            href="/auth/login?tipo=admin"
            className="font-semibold text-[#C94A6A] hover:underline"
          >
            Admin
          </Link>
          <span className="hidden sm:inline">
            {webCms.footer.copyright[locale]}
          </span>
        </div>
      </div>
    </footer>
  );
}
