"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  BrandSettings,
  DEFAULT_BRAND_SETTINGS,
  fetchStoreBrandSettings,
  hexToRgbChannels,
} from "@/lib/medusa";

type BrandContextValue = {
  brand: BrandSettings;
  applyBrandState: (next: BrandSettings) => void;
  refreshBrand: () => Promise<void>;
};

const BrandThemeContext = createContext<BrandContextValue>({
  brand: DEFAULT_BRAND_SETTINGS,
  applyBrandState: () => {},
  refreshBrand: async () => {},
});

function applyCssVarsAndFavicon(settings: BrandSettings) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--rgb-ivory", hexToRgbChannels(settings.color_ivory, "250 248 245"));
  root.style.setProperty("--rgb-sand", hexToRgbChannels(settings.color_sand, "239 233 223"));
  root.style.setProperty(
    "--rgb-sand-border",
    hexToRgbChannels(settings.color_sand_border, "224 215 200")
  );
  root.style.setProperty("--rgb-ink", hexToRgbChannels(settings.color_ink, "20 20 20"));
  root.style.setProperty(
    "--rgb-ink-muted",
    hexToRgbChannels(settings.color_ink_muted, "74 70 64")
  );
  root.style.setProperty("--rgb-gold", hexToRgbChannels(settings.color_gold, "139 103 32"));
  root.style.setProperty(
    "--rgb-gold-light",
    hexToRgbChannels(settings.color_gold_light, "201 162 77")
  );
  root.style.setProperty(
    "--rgb-gold-dark",
    hexToRgbChannels(settings.color_gold_dark, "122 88 24")
  );

  // Sincronizar favicon si el usuario subió logotipo personalizado
  const logo = settings.logo_data_url?.trim() || "/favicon.svg";
  const iconLinks = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]');
  iconLinks.forEach((link) => {
    if (link.sizes.value === "any" && logo === "/favicon.svg") {
      link.href = "/favicon.ico";
      return;
    }
    if (link.type === "image/png" && logo === "/favicon.svg") {
      link.href = "/favicon-96x96.png";
      return;
    }
    link.href = logo;
  });
}

const WIZARD_KEY = "blue_bloom_wizard_data_v1";
const FONT_KEY = "blue_bloom_font_settings_v1";

const FONT_QUERIES: Record<string, { css: string; query: string }> = {
  "Cormorant Garamond": { css: "'Cormorant Garamond', Georgia, serif", query: "Cormorant+Garamond:wght@500;600;700" },
  "Playfair Display": { css: "'Playfair Display', Georgia, serif", query: "Playfair+Display:wght@500;600;700" },
  "Lora": { css: "'Lora', Georgia, serif", query: "Lora:wght@500;600;700" },
  "Merriweather": { css: "'Merriweather', Georgia, serif", query: "Merriweather:wght@400;700" },
  "Montserrat": { css: "'Montserrat', sans-serif", query: "Montserrat:wght@400;500;600;700" },
  "Poppins": { css: "'Poppins', sans-serif", query: "Poppins:wght@400;500;600;700" },
  "Plus Jakarta Sans": { css: "'Plus Jakarta Sans', sans-serif", query: "Plus+Jakarta+Sans:wght@400;500;600;700" },
  "Inter": { css: "'Inter', sans-serif", query: "Inter:wght@400;500;600;700" },
  "DM Sans": { css: "'DM Sans', sans-serif", query: "DM+Sans:wght@400;500;600;700" },
  "Lato": { css: "'Lato', sans-serif", query: "Lato:wght@400;700" },
  "Open Sans": { css: "'Open Sans', sans-serif", query: "Open+Sans:wght@400;600;700" },
};

function applySavedFonts() {
  if (typeof document === "undefined") return;
  try {
    const raw = localStorage.getItem(FONT_KEY);
    if (!raw) return;
    const { heading, body } = JSON.parse(raw);
    const h = FONT_QUERIES[heading];
    const b = FONT_QUERIES[body];
    if (h) {
      const id = `bb-font-${heading.toLowerCase().replace(/\s+/g, "-")}`;
      if (!document.getElementById(id)) {
        const link = document.createElement("link");
        link.id = id;
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?family=${h.query}&display=swap`;
        document.head.appendChild(link);
      }
      document.documentElement.style.setProperty("--font-cormorant", h.css);
    }
    if (b) {
      const id = `bb-font-${body.toLowerCase().replace(/\s+/g, "-")}`;
      if (!document.getElementById(id)) {
        const link = document.createElement("link");
        link.id = id;
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?family=${b.query}&display=swap`;
        document.head.appendChild(link);
      }
      document.documentElement.style.setProperty("--font-jakarta", b.css);
      document.body.style.fontFamily = b.css;
    }
  } catch {
    // ignore
  }
}

export function BrandThemeProvider({
  initialBrand,
  children,
}: {
  initialBrand: BrandSettings;
  children: React.ReactNode;
}) {
  const [brand, setBrand] = useState<BrandSettings>(initialBrand);

  const applyBrandState = useCallback((next: BrandSettings) => {
    setBrand(next);
    applyCssVarsAndFavicon(next);
  }, []);

  const refreshBrand = useCallback(async () => {
    const fresh = await fetchStoreBrandSettings();
    setBrand(fresh);
    applyCssVarsAndFavicon(fresh);
  }, []);

  useEffect(() => {
    applySavedFonts();
    try {
      const raw = localStorage.getItem(WIZARD_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        setBrand((prev) => {
          const merged: BrandSettings = {
            ...prev,
            brand_name: parsed.brandName || prev.brand_name,
            logo_data_url: parsed.logoDataUrl || prev.logo_data_url,
            color_ivory: parsed.colorIvory || prev.color_ivory,
            color_ink: parsed.colorInk || prev.color_ink,
            color_gold: parsed.colorGold || prev.color_gold,
            color_gold_light: parsed.colorGold || prev.color_gold_light,
            color_gold_dark: parsed.colorGold || prev.color_gold_dark,
          };
          applyCssVarsAndFavicon(merged);
          return merged;
        });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    applyCssVarsAndFavicon(brand);
  }, [brand]);

  return (
    <BrandThemeContext.Provider value={{ brand, applyBrandState, refreshBrand }}>
      {children}
    </BrandThemeContext.Provider>
  );
}

export function useBrandTheme() {
  return useContext(BrandThemeContext);
}
