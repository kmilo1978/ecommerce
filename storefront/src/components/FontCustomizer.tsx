"use client";

import React, { useEffect, useState } from "react";
import { getLocalCatalog } from "@/lib/localCatalog";

type FontOption = {
  name: string;
  cssFamily: string;
  googleQuery: string;
  category: "serif" | "sans";
};

const HEADING_FONTS: FontOption[] = [
  { name: "Cormorant Garamond", cssFamily: "'Cormorant Garamond', Georgia, serif", googleQuery: "Cormorant+Garamond:wght@500;600;700", category: "serif" },
  { name: "Playfair Display", cssFamily: "'Playfair Display', Georgia, serif", googleQuery: "Playfair+Display:wght@500;600;700", category: "serif" },
  { name: "Lora", cssFamily: "'Lora', Georgia, serif", googleQuery: "Lora:wght@500;600;700", category: "serif" },
  { name: "Merriweather", cssFamily: "'Merriweather', Georgia, serif", googleQuery: "Merriweather:wght@400;700", category: "serif" },
  { name: "Montserrat", cssFamily: "'Montserrat', sans-serif", googleQuery: "Montserrat:wght@500;600;700", category: "sans" },
  { name: "Poppins", cssFamily: "'Poppins', sans-serif", googleQuery: "Poppins:wght@500;600;700", category: "sans" },
  { name: "Plus Jakarta Sans", cssFamily: "'Plus Jakarta Sans', sans-serif", googleQuery: "Plus+Jakarta+Sans:wght@500;600;700", category: "sans" },
];

const BODY_FONTS: FontOption[] = [
  { name: "Plus Jakarta Sans", cssFamily: "'Plus Jakarta Sans', sans-serif", googleQuery: "Plus+Jakarta+Sans:wght@400;500;600;700", category: "sans" },
  { name: "Inter", cssFamily: "'Inter', sans-serif", googleQuery: "Inter:wght@400;500;600;700", category: "sans" },
  { name: "DM Sans", cssFamily: "'DM Sans', sans-serif", googleQuery: "DM+Sans:wght@400;500;600;700", category: "sans" },
  { name: "Poppins", cssFamily: "'Poppins', sans-serif", googleQuery: "Poppins:wght@400;500;600;700", category: "sans" },
  { name: "Lato", cssFamily: "'Lato', sans-serif", googleQuery: "Lato:wght@400;700", category: "sans" },
  { name: "Open Sans", cssFamily: "'Open Sans', sans-serif", googleQuery: "Open+Sans:wght@400;600;700", category: "sans" },
  { name: "Montserrat", cssFamily: "'Montserrat', sans-serif", googleQuery: "Montserrat:wght@400;500;600;700", category: "sans" },
];

const SUGGESTED_PAIRINGS = [
  {
    label: "Editorial Perfumería (Actual)",
    heading: "Cormorant Garamond",
    body: "Plus Jakarta Sans",
    desc: "Elegante y clásica para perfumería AAA.",
  },
  {
    label: "Clásico Francés",
    heading: "Playfair Display",
    body: "Lato",
    desc: "Sofisticada, ideal para catálogos boutique.",
  },
  {
    label: "Moderno Limpio",
    heading: "Montserrat",
    body: "Inter",
    desc: "Geométrica, minimalista y muy legible.",
  },
  {
    label: "Lujo Contemporáneo",
    heading: "Lora",
    body: "DM Sans",
    desc: "Cálida y editorial con lectura suave.",
  },
  {
    label: "Impacto Comercial",
    heading: "Poppins",
    body: "Open Sans",
    desc: "Fresca, cercana y clara en móvil.",
  },
];

const STORAGE_KEY = "blue_bloom_font_settings_v1";

function ensureGoogleFontLoaded(query: string, id: string) {
  if (typeof document === "undefined") return;
  const linkId = `bb-font-${id}`;
  if (document.getElementById(linkId)) return;
  const link = document.createElement("link");
  link.id = linkId;
  link.rel = "stylesheet";
  link.href = `https://fonts.googleapis.com/css2?family=${query}&display=swap`;
  document.head.appendChild(link);
}

function applyFontsToDocument(headingName: string, bodyName: string) {
  if (typeof document === "undefined") return;
  const h = HEADING_FONTS.find((f) => f.name === headingName) || HEADING_FONTS[0];
  const b = BODY_FONTS.find((f) => f.name === bodyName) || BODY_FONTS[0];

  ensureGoogleFontLoaded(h.googleQuery, h.name.toLowerCase().replace(/\s+/g, "-"));
  ensureGoogleFontLoaded(b.googleQuery, b.name.toLowerCase().replace(/\s+/g, "-"));

  document.documentElement.style.setProperty("--font-cormorant", h.cssFamily);
  document.documentElement.style.setProperty("--font-jakarta", b.cssFamily);
  document.body.style.fontFamily = b.cssFamily;
}

export function FontCustomizer() {
  const [headingFont, setHeadingFont] = useState("Cormorant Garamond");
  const [bodyFont, setBodyFont] = useState("Plus Jakarta Sans");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.heading && parsed.body) {
          setHeadingFont(parsed.heading);
          setBodyFont(parsed.body);
          applyFontsToDocument(parsed.heading, parsed.body);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleApply = (h: string, b: string) => {
    setHeadingFont(h);
    setBodyFont(b);
    applyFontsToDocument(h, b);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ heading: h, body: b }));
    } catch {
      // ignore storage errors
    }
    setSavedMsg(`Fuentes aplicadas al instante: ${h} + ${b}`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const activeHeading = HEADING_FONTS.find((f) => f.name === headingFont) || HEADING_FONTS[0];
  const activeBody = BODY_FONTS.find((f) => f.name === bodyFont) || BODY_FONTS[0];

  return (
    <section className="mb-6 rounded-xl border border-sandBorder bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Personalizar tipografías (Fuentes)
          </h2>
          <p className="text-sm text-inkMuted">
            Elige una combinación sugerida o personaliza títulos y textos. El cambio se aplica en vivo en toda la tienda.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleApply("Cormorant Garamond", "Plus Jakarta Sans")}
          className="min-h-[36px] shrink-0 rounded-md border border-sandBorder bg-ivory px-3 text-xs font-semibold text-ink hover:bg-sand"
        >
          Restablecer
        </button>
      </div>

      {/* Combinaciones sugeridas */}
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2">
          Combinaciones sugeridas
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {SUGGESTED_PAIRINGS.map((pair) => {
            const isActive = headingFont === pair.heading && bodyFont === pair.body;
            return (
              <button
                key={pair.label}
                type="button"
                onClick={() => handleApply(pair.heading, pair.body)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isActive
                    ? "border-gold bg-sand/70 ring-1 ring-gold"
                    : "border-sandBorder bg-ivory hover:bg-sand/50"
                }`}
              >
                <p className="text-xs font-bold text-ink">{pair.label}</p>
                <p className="text-[11px] text-inkMuted mt-0.5">
                  {pair.heading} + {pair.body}
                </p>
                <p className="text-[11px] text-inkMuted mt-1">{pair.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selectores manuales + vista previa en vivo */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Fuente para títulos
            </label>
            <select
              value={headingFont}
              onChange={(e) => handleApply(e.target.value, bodyFont)}
              className="w-full min-h-[40px] rounded-md border border-sandBorder bg-ivory px-3 text-sm text-ink"
            >
              {HEADING_FONTS.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name} ({f.category === "serif" ? "Serif elegante" : "Sans moderna"})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Fuente para textos y precios
            </label>
            <select
              value={bodyFont}
              onChange={(e) => handleApply(headingFont, e.target.value)}
              className="w-full min-h-[40px] rounded-md border border-sandBorder bg-ivory px-3 text-sm text-ink"
            >
              {BODY_FONTS.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          {savedMsg && (
            <p className="text-xs font-semibold text-emerald-700">{savedMsg}</p>
          )}
        </div>

        <div className="lg:col-span-7 rounded-lg border border-sandBorder bg-ivory p-4 flex flex-col justify-between">
          <div>
            <span className="inline-block rounded bg-sand px-2 py-0.5 text-[11px] font-semibold text-ink">
              Vista previa en vivo
            </span>
            <h3
              style={{ fontFamily: activeHeading.cssFamily }}
              className="mt-2 text-2xl sm:text-3xl font-semibold text-ink"
            >
              {getLocalCatalog().products[0]?.title || "Nombre del producto"}
            </h3>
            <p
              style={{ fontFamily: activeBody.cssFamily }}
              className="mt-1 text-sm text-inkMuted line-clamp-2"
            >
              {getLocalCatalog().products[0]?.description ||
                "Descripción breve del producto con sus características principales."}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span
              style={{ fontFamily: activeBody.cssFamily }}
              className="text-lg font-bold text-ink"
            >
              $85.000 COP
            </span>
            <span
              style={{ fontFamily: activeBody.cssFamily }}
              className="rounded-md bg-ink px-4 py-1.5 text-xs font-semibold text-ivory"
            >
              Agregar al carrito
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
