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
