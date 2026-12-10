import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { TraductorGlobalPagina } from "@/components/compartido/TraductorGlobalPagina";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { obtenerConfigWebCmsServidor } from "@/lib/web-cms-servidor";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const webCms = await obtenerConfigWebCmsServidor();
  const title =
    webCms.seo?.siteTitle?.en ||
    "Love Heals Effect | Integrative Community & Accompaniment";
  const description =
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
  const initialWebCms = await obtenerConfigWebCmsServidor();

  return (
    <html lang="en" className="scroll-smooth" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-[#F9F8F3] text-espresso antialiased"
      >
        <LanguageProvider initialWebCms={initialWebCms}>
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
