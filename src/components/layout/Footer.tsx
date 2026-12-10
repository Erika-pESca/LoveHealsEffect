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

  const hasContactRow = Boolean(
    footer.contactEmail?.trim() ||
      footer.contactPhone?.trim() ||
      footer.whatsappUrl?.trim() ||
      footer.instagramUrl?.trim()
  );

  return (
    <footer className="w-full border-t border-sky-cloud/20 bg-[#F9F8F3] text-espresso">
      <div className="mx-auto max-w-5xl space-y-3 px-4 py-6 text-xs text-espresso/60 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <img
              src={webCms.navbar.logoUrl || "/img/logo.jpg"}
              alt={webCms.navbar.brandName || "Love Heals Effect"}
              className="h-7 w-7 rounded-full object-cover"
            />
            <span className="font-serif font-bold text-espresso">
              {webCms.navbar.brandName}{" "}
              <span className="text-veranda-blue">{webCms.navbar.brandAccent}</span>
            </span>
            {footer.subtitle[locale] && (
              <>
                <span>·</span>
                <span>{footer.subtitle[locale]}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            {footer.homeLabel[locale]?.trim() && (
              <Link href="/" className="hover:text-veranda-blue">
                {footer.homeLabel[locale]}
              </Link>
            )}
            {footer.loginLabel[locale]?.trim() && (
              <Link href="/auth/login" className="hover:text-veranda-blue">
                {footer.loginLabel[locale]}
              </Link>
            )}
            {footer.registerLabel[locale]?.trim() && (
              <Link href="/auth/registro" className="hover:text-veranda-blue">
                {footer.registerLabel[locale]}
              </Link>
            )}
            {footer.showStaffLinks !== false && (
              <>
                <span className="text-espresso/25">|</span>
                {footer.healersLabel[locale]?.trim() && (
                  <Link
                    href="/auth/login?tipo=sanador"
                    className="font-semibold text-[#239BA2] hover:underline"
                  >
                    {footer.healersLabel[locale]}
                  </Link>
                )}
                {footer.adminLabel[locale]?.trim() && (
                  <Link
                    href="/auth/login?tipo=admin"
                    className="font-semibold text-[#C94A6A] hover:underline"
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
          <div className="flex flex-wrap items-center justify-center gap-3 border-t border-espresso/10 pt-3 sm:justify-between">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {footer.contactEmail?.trim() && (
                <a
                  href={`mailto:${footer.contactEmail.trim()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-espresso/75 shadow-sm transition hover:text-[#239BA2]"
                >
                  <Mail className="h-3 w-3 text-[#239BA2]" />
                  <span>{footer.contactEmail.trim()}</span>
                </a>
              )}
              {footer.contactPhone?.trim() && (
                <a
                  href={`tel:${footer.contactPhone.trim()}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-espresso/75 shadow-sm transition hover:text-[#239BA2]"
                >
                  <Phone className="h-3 w-3 text-[#239BA2]" />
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F6EC] px-3 py-1 text-[11px] font-bold text-[#2A5C35] transition hover:brightness-95"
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FCECEE] px-3 py-1 text-[11px] font-bold text-[#C94A6A] transition hover:brightness-95"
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
