import type { Metadata } from "next";
import { Lora, Lato } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { TraductorGlobalPagina } from "@/components/compartido/TraductorGlobalPagina";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { obtenerEstadoSitioWebCmsServidor } from "@/lib/web-cms-servidor";
import type { Locale } from "@/data/homeDictionary";

const loraFont = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-lora",
  display: "swap",
});

const latoFont = Lato({
  subsets: ["latin"],
  weight: ["300", "400", "700", "900"],
  style: ["normal", "italic"],
  variable: "--font-lato",
  display: "swap",
});

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { config: webCms, languageConfig } =
    await obtenerEstadoSitioWebCmsServidor();
  const defLocale = languageConfig.defaultLocale;
  const title =
    webCms.seo?.siteTitle?.[defLocale] ||
    webCms.seo?.siteTitle?.en ||
    "Love Heals Effect | Integrative Community & Accompaniment";
  const description =
    webCms.seo?.siteDescription?.[defLocale] ||
    webCms.seo?.siteDescription?.en ||
    "Comprehensive emotional, holistic, and practical accompaniment connecting Patients, Caregivers, and Healers in Honolulu and beyond.";
  const ogImage = webCms.seo?.ogImageUrl || "/img/hero-healing.png";

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ config: initialWebCms, languageConfig }, cookieStore] =
    await Promise.all([obtenerEstadoSitioWebCmsServidor(), cookies()]);

  const defaultLocale = languageConfig.defaultLocale;
  const rawCookieLang = cookieStore.get("lhe_lang")?.value;
  const initialLocale: Locale =
    rawCookieLang === "en" || rawCookieLang === "es"
      ? rawCookieLang
      : defaultLocale;

  return (
    <html
      lang={initialLocale}
      className={`scroll-smooth ${loraFont.variable} ${latoFont.variable}`}
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-[#FAF8F5] font-sans text-espresso antialiased"
      >
        <LanguageProvider
          initialWebCms={initialWebCms}
          initialLocale={initialLocale}
          initialDefaultLocale={defaultLocale}
          initialActiveLocales={languageConfig.activeLocales}
        >
          <TraductorGlobalPagina />
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <MobileBottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}
