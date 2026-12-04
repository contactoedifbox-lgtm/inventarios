import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { ImageViewerProvider } from "@/components/image-viewer";
import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Caporales — Arriendo y venta de trajes",
    template: "%s | Caporales",
  },
  description:
    "Marketplace para arrendar y comprar trajes de caporales. Encuentra trajes por evento, talla y agrupación, reserva con comprobante y coordina directamente con el propietario.",
  keywords: [
    "trajes de caporales",
    "arriendo de trajes",
    "venta de trajes",
    "caporales",
    "traje macho",
    "traje machona",
    "traje warmi",
  ],
  openGraph: {
    title: "Caporales — Arriendo y venta de trajes",
    description:
      "Encuentra trajes de caporales para tu próximo evento y coordina con el propietario.",
    locale: "es_CL",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${inter.variable} ${fraunces.variable} font-sans`}>
        <Providers>
          <ImageViewerProvider>
            <div className="flex min-h-screen flex-col">
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </div>
          </ImageViewerProvider>
        </Providers>
      </body>
    </html>
  );
}
