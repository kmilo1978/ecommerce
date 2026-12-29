"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartContext";
import { useBrandTheme } from "./BrandThemeProvider";
import { FloatingAiBubble } from "./FloatingAiBubble";
import { FOOTER_LOGOS_KEY, FooterLogoItem } from "./FooterLogosCustomizer";
import { getLocalCatalog } from "@/lib/localCatalog";

const STATIC_NAV_START = [
  { href: "/", label: "Inicio" },
  { href: "/catalogo", label: "Catálogo" },
];
const STATIC_NAV_END = [
  { href: "/faq", label: "Preguntas" },
];

const SOCIAL_ICON_SVGS: Record<string, React.ReactNode> = {
  instagram: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.5-1.5h1.7V4.9c-.3 0-1.4-.1-2.6-.1-2.6 0-4.3 1.6-4.3 4.4V11H7v3h2.8v8h3.7Z" />
    </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07Z" />
    </svg>
  ),
  whatsapp: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15l-1.3 4.76 4.88-1.28A9.9 9.9 0 1 0 12.04 2Zm5.78 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11a16.5 16.5 0 0 1-1.66-.61 12.66 12.66 0 0 1-4.88-4.31c-.37-.5-.88-1.33-.88-2.53 0-1.2.63-1.79.85-2.03.22-.24.49-.3.65-.3h.47c.15 0 .35-.06.55.42.2.48.69 1.68.75 1.8.06.12.1.26.02.42-.08.16-.12.26-.24.4-.12.14-.25.31-.36.42-.12.12-.24.25-.1.49.14.24.62 1.02 1.33 1.65.91.81 1.68 1.06 1.92 1.18.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.58-.18 1.26Z" />
    </svg>
  ),
  youtube: (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
      <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.88.5-5.8.5-5.8s0-3.92-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" />
    </svg>
  ),
};

export const SOCIAL_DEFAULTS = [
  { key: "instagram", label: "Instagram", url: "https://instagram.com/blue_bloom_perfums" },
  { key: "facebook", label: "Facebook", url: "https://facebook.com" },
  { key: "tiktok", label: "TikTok", url: "" },
  { key: "whatsapp", label: "WhatsApp", url: "" },
  { key: "youtube", label: "YouTube", url: "" },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { brand } = useBrandTheme();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const logoSrc = brand.logo_data_url || "/favicon.svg";
  const [socials, setSocials] = useState(SOCIAL_DEFAULTS);
  const [footerLogos, setFooterLogos] = useState<FooterLogoItem[]>([]);

  useEffect(() => {
    const loadLogos = () => {
      try {
        const raw = localStorage.getItem(FOOTER_LOGOS_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setFooterLogos(parsed);
        }
      } catch {
        // ignore
      }
    };
    loadLogos();
    window.addEventListener("bb-footer-logos-updated", loadLogos);
    return () => window.removeEventListener("bb-footer-logos-updated", loadLogos);
  }, []);

  useEffect(() => {
    const loadSocials = () => {
      try {
        const raw = localStorage.getItem("blue_bloom_wizard_data_v1");
        if (!raw) return;
        const p = JSON.parse(raw);
        setSocials([
          { key: "instagram", label: "Instagram", url: p.socialInstagram ?? "https://instagram.com/blue_bloom_perfums" },
          { key: "facebook", label: "Facebook", url: p.socialFacebook ?? "https://facebook.com" },
          { key: "tiktok", label: "TikTok", url: p.socialTiktok ?? "" },
          { key: "whatsapp", label: "WhatsApp", url: p.socialWhatsapp ?? "" },
          { key: "youtube", label: "YouTube", url: p.socialYoutube ?? "" },
        ]);
      } catch {
        // ignore
      }
    };
    loadSocials();
    window.addEventListener("bb-wizard-updated", loadSocials);
    return () => window.removeEventListener("bb-wizard-updated", loadSocials);
  }, []);

  const catalog = getLocalCatalog();
  const footerCategories = catalog.categories.map((c) => ({
    ...c,
    count: catalog.products.filter((p) => p.category_handle === c.handle).length,
  }));
  const NAV_LINKS = [
    ...STATIC_NAV_START,
    ...footerCategories.slice(0, 4).map((c) => ({
      href: `/categorias/${c.handle}`,
      label: c.name,
    })),
    ...STATIC_NAV_END,
  ];

  const openMobileMenu = () => {
    mobileDialogRef.current?.showModal();
  };

  const closeMobileMenu = () => {
    mobileDialogRef.current?.close();
  };

  return (
    <div className="min-h-dvh flex flex-col pb-16 md:pb-0">
      {/* Franja informativa de demostración */}
      <div className="bg-ink text-ivory text-xs sm:text-sm py-2 px-4 border-b border-inkMuted/30">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-2 text-center">
          <span>{brand.tagline}</span>
          <Link
            href="/cuenta"
            className="underline font-semibold text-goldLight hover:text-ivory whitespace-nowrap"
          >
            Mi Cuenta y Devoluciones
          </Link>
        </div>
      </div>

      {/* Navegación principal */}
      <header className="sticky top-0 z-30 bg-ivory border-b border-sandBorder">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openMobileMenu}
              className="md:hidden min-w-[44px] min-h-[44px] px-3 inline-flex items-center justify-center border border-sandBorder rounded-md text-sm font-medium text-ink bg-white hover:bg-sand"
              aria-label="Abrir menú de navegación"
            >
              Menú
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-2 font-serif text-xl sm:text-2xl tracking-tight font-semibold text-ink whitespace-nowrap"
            >
              <img
                src={logoSrc}
                alt={`Logotipo ${brand.brand_name}`}
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-contain shrink-0"
              />
              <span>{brand.brand_name}</span>
            </Link>
          </div>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-0.5 lg:gap-1"
          >
            {NAV_LINKS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-ink text-ivory"
                      : "text-inkMuted hover:text-ink hover:bg-sand"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/carrito"
              className="min-w-[44px] min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-ivory text-sm font-medium hover:bg-inkMuted whitespace-nowrap"
            >
              <span>Carrito</span>
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-goldLight text-white text-xs font-bold">
                {itemCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Menú móvil nativo (<dialog> accesible con cierre Esc y clic exterior) */}
      <dialog
        ref={mobileDialogRef}
        aria-labelledby="mobile-menu-title"
        onClick={(e) => {
          const dialog = mobileDialogRef.current;
          if (!dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) closeMobileMenu();
        }}
        className="m-0 ml-0 h-dvh max-h-dvh w-80 max-w-[85vw] bg-ivory text-ink p-6 border-r border-sandBorder"
      >
        <div className="flex items-center justify-between pb-4 border-b border-sandBorder">
          <h1 id="mobile-menu-title" className="font-serif text-2xl font-semibold">
            Blue Bloom
          </h1>
          <button
            type="button"
            onClick={closeMobileMenu}
            className="min-w-[44px] min-h-[44px] px-3 rounded-md border border-sandBorder bg-white text-sm font-medium text-ink"
          >
            Cerrar
          </button>
        </div>
        <nav aria-label="Menú móvil" className="mt-4 flex flex-col gap-1.5">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={closeMobileMenu}
              className="min-h-[44px] px-3 flex items-center rounded-md text-base font-medium text-ink hover:bg-sand"
            >
              {item.label}
            </Link>
          ))}
          <Link
            href="/cuenta"
            onClick={closeMobileMenu}
            className="min-h-[44px] px-3 flex items-center rounded-md text-base font-medium text-ink hover:bg-sand"
          >
            Mi Cuenta y Devoluciones
          </Link>
          <Link
            href="/carrito"
            onClick={closeMobileMenu}
            className="min-h-[44px] px-3 mt-2 flex items-center justify-between rounded-md bg-ink text-ivory text-base font-medium"
          >
            <span>Ver carrito</span>
            <span>{itemCount} uds.</span>
          </Link>
        </nav>
      </dialog>

      <main className="flex-1">{children}</main>

      {/* Pie de página estructurado según contenido real */}
      <footer className="bg-ink text-ivory border-t border-inkMuted/40 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <p className="inline-flex items-center gap-2 font-serif text-2xl font-semibold text-ivory">
              <img
                src={logoSrc}
                alt={`Logotipo ${brand.brand_name}`}
                width={28}
                height={28}
                className="w-7 h-7 rounded-md object-contain shrink-0"
              />
              <span>{brand.brand_name}</span>
            </p>
            <p className="mt-3 text-sm text-sand leading-relaxed">
              Blue Bloom Perfumería: la mejor calidad, el mejor servicio, al mejor precio. Catálogo AAA Femenino, Masculino y Oriental con pago contraentrega, Addi, Sistecrédito y transferencias.
            </p>
            <p className="mt-3 text-xs text-goldLight">
              Síguenos en redes sociales
            </p>
            <div className="mt-3 flex items-center gap-2.5">
              {socials.map((soc) => {
                const isActive = Boolean(soc.url);
                return isActive ? (
                  <a
                    key={soc.key}
                    href={soc.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={soc.label}
                    title={soc.label}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-goldLight/40 bg-white/10 text-ivory hover:bg-goldLight hover:text-ink transition-colors"
                  >
                    {SOCIAL_ICON_SVGS[soc.key]}
                  </a>
                ) : (
                  <Link
                    key={soc.key}
                    href="/admin"
                    aria-label={`Configurar ${soc.label}`}
                    title={`Configurar ${soc.label} en Panel Admin`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-sand/60 hover:border-goldLight/40 hover:text-ivory transition-colors"
                  >
                    {SOCIAL_ICON_SVGS[soc.key]}
                  </Link>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sand/80">
              <Link href="/politicas" className="hover:text-ivory hover:underline">
                Política de devoluciones y cambios
              </Link>
              <Link href="/politicas" className="hover:text-ivory hover:underline">
                Política de privacidad
              </Link>
              <Link href="/politicas" className="hover:text-ivory hover:underline">
                Términos y condiciones
              </Link>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ivory mb-3">
              Explorar tienda
            </h2>
            <ul className="space-y-2 text-sm text-sand">
              <li>
                <Link href="/catalogo" className="hover:underline">
                  Catálogo completo ({catalog.count} productos)
                </Link>
              </li>
              {footerCategories.map((c) => (
                <li key={c.handle}>
                  <Link href={`/categorias/${c.handle}`} className="hover:underline">
                    {c.name} ({c.count})
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/faq" className="hover:underline">
                  Preguntas frecuentes
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ivory mb-3">
              Ayuda y gestión
            </h2>
            <ul className="space-y-2 text-sm text-sand">
              <li>
                <Link href="/carrito" className="hover:underline">
                  Mi carrito
                </Link>
              </li>
              <li>
                <Link href="/cuenta" className="hover:underline">
                  Mi cuenta y devoluciones
                </Link>
              </li>
              <li>
                <Link href="/politicas" className="hover:underline">
                  Políticas y garantías
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:underline">
                  Panel Administrativo
                </Link>
              </li>
            </ul>
          </div>
        </div>
        {footerLogos.length > 0 && (
          <div className="border-t border-white/15 bg-black/15">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-center gap-4">
              {footerLogos.map((logo) => (
                <div
                  key={logo.id}
                  className="inline-flex items-center justify-center rounded-md bg-white px-3 py-1.5 shadow-sm"
                  title={logo.name}
                >
                  <img
                    src={logo.dataUrl}
                    alt={logo.name}
                    className="h-7 w-auto max-w-[110px] object-contain"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </footer>

      {/* Barra inferior fija solo en móvil con accesos principales */}
      <nav
        aria-label="Accesos rápidos móviles"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-sandBorder grid grid-cols-4 h-16"
      >
        <Link
          href="/"
          className="flex flex-col items-center justify-center text-xs font-medium text-ink hover:bg-sand"
        >
          Inicio
        </Link>
        <Link
          href="/catalogo"
          className="flex flex-col items-center justify-center text-xs font-medium text-ink hover:bg-sand"
        >
          Catálogo
        </Link>
        <Link
          href="/whatsapp"
          className="flex flex-col items-center justify-center text-xs font-semibold text-goldDark hover:bg-sand"
        >
          WhatsApp AI
        </Link>
        <Link
          href="/carrito"
          className="flex flex-col items-center justify-center text-xs font-medium text-ink hover:bg-sand"
        >
          Carrito ({itemCount})
        </Link>
      </nav>
      <FloatingAiBubble />
    </div>
  );
}
