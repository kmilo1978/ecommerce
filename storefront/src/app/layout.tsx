import type { Metadata } from "next";
import React from "react";
import { Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/CartContext";
import { BrandThemeProvider } from "@/components/BrandThemeProvider";
import { TrackingPixelBridge } from "@/components/TrackingPixelBridge";
import { SiteShell } from "@/components/SiteShell";
import {
  DEFAULT_BRAND_SETTINGS,
  fetchStoreBrandSettings,
  hexToRgbChannels,
} from "@/lib/medusa";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-cormorant",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});

export async function generateMetadata(): Promise<Metadata> {
  const brand = await fetchStoreBrandSettings();
  const isCustomLogo =
    Boolean(brand.logo_data_url) && brand.logo_data_url !== "/favicon.svg";
  return {
    title: `${brand.brand_name || DEFAULT_BRAND_SETTINGS.brand_name} | Joyería y Accesorios (Demo WhatsApp Commerce AI)`,
    description:
      "Catálogo de demostración de joyería contemporánea conectado con Medusa.js, precios en pesos colombianos y asesor comercial conversacional.",
    icons: isCustomLogo
      ? {
          icon: [{ url: brand.logo_data_url }],
          apple: [{ url: brand.logo_data_url }],
        }
      : {
          icon: [
            { url: "/favicon.svg", type: "image/svg+xml" },
            { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
            { url: "/favicon.ico", sizes: "any" },
          ],
          apple: [
            { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
          ],
        },
    manifest: "/site.webmanifest",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const brand = await fetchStoreBrandSettings();
  const htmlVars = {
    "--rgb-ivory": hexToRgbChannels(brand.color_ivory, "250 248 245"),
    "--rgb-sand": hexToRgbChannels(brand.color_sand, "239 233 223"),
    "--rgb-sand-border": hexToRgbChannels(
      brand.color_sand_border,
      "224 215 200"
    ),
    "--rgb-ink": hexToRgbChannels(brand.color_ink, "20 20 20"),
    "--rgb-ink-muted": hexToRgbChannels(brand.color_ink_muted, "74 70 64"),
    "--rgb-gold": hexToRgbChannels(brand.color_gold, "139 103 32"),
    "--rgb-gold-light": hexToRgbChannels(brand.color_gold_light, "201 162 77"),
    "--rgb-gold-dark": hexToRgbChannels(brand.color_gold_dark, "122 88 24"),
  } as React.CSSProperties;

  return (
    <html
      lang="es"
      style={htmlVars}
      className={`${cormorant.variable} ${jakarta.variable}`}
    >
      <body className="antialiased">
        <BrandThemeProvider initialBrand={brand}>
          <TrackingPixelBridge />
          <CartProvider>
            <SiteShell>{children}</SiteShell>
          </CartProvider>
        </BrandThemeProvider>
      </body>
    </html>
  );
}
