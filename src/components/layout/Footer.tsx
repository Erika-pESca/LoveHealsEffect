"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Instagram, Mail, MessageCircle, Phone } from "lucide-react";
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

  const footer = webCms.footer;

  if (isHiddenRoute || !footer.visible) {
    return null;
  }

  const rawLogo = (webCms.navbar.logoUrl || "").trim();
  const isDefaultLogo =
    !rawLogo ||
    rawLogo === "/img/logo.jpg" ||
    rawLogo.includes("logo-horizontal");
  const resolvedLogoSrc =
    !rawLogo || rawLogo === "/img/logo.jpg"
      ? "/img/logo-horizontal-purple.png"
      : rawLogo;

  const hasContactRow = Boolean(
    footer.contactEmail?.trim() ||
    footer.contactPhone?.trim() ||
    footer.whatsappUrl?.trim() ||
    footer.instagramUrl?.trim()
  );

  return (
    <footer className="w-full border-t border-[#4c0eb3]/12 bg-[#FAF8F5] text-[#1E192B]">
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-7 text-xs text-[#1E192B]/65 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-3">
            {isDefaultLogo ? (
              <img
                src={resolvedLogoSrc}
                alt={webCms.navbar.brandName || "Love Heals Effect"}
                className="h-6 w-auto object-contain sm:h-7"
              />
            ) : (
              <>
                <img
                  src={resolvedLogoSrc}
                  alt={webCms.navbar.brandName || "Love Heals Effect"}
                  className="h-7 w-auto max-w-[150px] object-contain"
                />
                <span className="font-serif font-bold text-[#1E192B]">
                  {webCms.navbar.brandName}{" "}
                  <span className="text-[#4c0eb3]">{webCms.navbar.brandAccent}</span>
                </span>
              </>
            )}
            {footer.subtitle[locale] && (
              <>
                <span className="text-[#4c0eb3]/40">·</span>
                <span>{footer.subtitle[locale]}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {footer.homeLabel[locale]?.trim() && (
              <Link href="/" className="font-medium transition hover:text-[#4c0eb3]">
                {footer.homeLabel[locale]}
              </Link>
            )}
            {footer.loginLabel[locale]?.trim() && (
              <Link href="/auth/login" className="font-medium transition hover:text-[#4c0eb3]">
                {footer.loginLabel[locale]}
              </Link>
            )}
            {footer.registerLabel[locale]?.trim() && (
              <Link href="/auth/registro" className="font-medium transition hover:text-[#4c0eb3]">
                {footer.registerLabel[locale]}
              </Link>
            )}
            {footer.showStaffLinks !== false && (
              <>
                <span className="text-[#1E192B]/25">|</span>
                {footer.healersLabel[locale]?.trim() && (
                  <Link
                    href="/auth/login?tipo=sanador"
                    className="font-bold text-[#0e32f0] hover:underline"
                  >
                    {footer.healersLabel[locale]}
                  </Link>
                )}
                {footer.adminLabel[locale]?.trim() && (
                  <Link
                    href="/auth/login?tipo=admin"
                    className="font-bold text-[#4c0eb3] hover:underline"
                  >
                    {footer.adminLabel[locale]}
                  </Link>
                )}
              </>
            )}
            {footer.copyright[locale] && (
              <span className="hidden sm:inline">
                {footer.copyright[locale]}
              </span>
            )}
          </div>
        </div>

        {hasContactRow && (
          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#4c0eb3]/10 pt-3 sm:justify-between">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {footer.contactEmail?.trim() && (
                <a
                  href={`mailto:${footer.contactEmail.trim()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1E192B]/80 shadow-sm transition hover:text-[#0e32f0]"
                >
                  <Mail className="h-3 w-3 text-[#0e32f0]" />
                  <span>{footer.contactEmail.trim()}</span>
                </a>
              )}
              {footer.contactPhone?.trim() && (
                <a
                  href={`tel:${footer.contactPhone.trim()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#1E192B]/80 shadow-sm transition hover:text-[#0e32f0]"
                >
                  <Phone className="h-3 w-3 text-[#0e32f0]" />
                  <span>{footer.contactPhone.trim()}</span>
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {footer.whatsappUrl?.trim() && (
                <a
                  href={footer.whatsappUrl.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF2FF] px-3 py-1 text-[11px] font-bold text-[#0e32f0] transition hover:brightness-95"
                >
                  <MessageCircle className="h-3 w-3" />
                  <span>WhatsApp</span>
                </a>
              )}
              {footer.instagramUrl?.trim() && (
                <a
                  href={footer.instagramUrl.trim()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FDECEF] px-3 py-1 text-[11px] font-bold text-[#ec3657] transition hover:brightness-95"
                >
                  <Instagram className="h-3 w-3" />
                  <span>Instagram</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </footer>
  );
}
