import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { obtenerConfigWebCmsServidor } from "@/lib/web-cms-servidor";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const webCms = await obtenerConfigWebCmsServidor();
  const title =
    webCms.seo?.siteTitle?.es ||
    "Love Heals Effect | Comunidad Integrativa y Acompañamiento";
  const description =
    webCms.seo?.siteDescription?.es ||
    "Acompañamiento emocional, holístico y práctico conectando Pacientes, Cuidadores y Sanadores en Honolulu y más allá.";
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
    <html lang="es" className="scroll-smooth" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-[#F9F8F3] text-espresso antialiased"
      >
        <LanguageProvider initialWebCms={initialWebCms}>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
          <MobileBottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}
