"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartContext";
import { useBrandTheme } from "./BrandThemeProvider";

const NAV_LINKS = [
  { href: "/", label: "Inicio" },
  { href: "/catalogo", label: "Catálogo" },
  { href: "/categorias/pulseras", label: "Pulseras" },
  { href: "/categorias/collares", label: "Collares" },
  { href: "/categorias/pendientes", label: "Pendientes" },
  { href: "/whatsapp", label: "Asesor WhatsApp" },
  { href: "/faq", label: "Preguntas" },
  { href: "/admin", label: "Panel Admin" },
];

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { brand } = useBrandTheme();
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const logoSrc = brand.logo_data_url || "/favicon.svg";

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
              href="/whatsapp"
              className="hidden sm:inline-flex min-h-[44px] items-center px-3.5 rounded-md border border-gold text-goldDark text-sm font-medium hover:bg-sand whitespace-nowrap"
            >
              Probar Chat AI
            </Link>
            <Link
              href="/carrito"
              className="min-w-[44px] min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-md bg-ink text-ivory text-sm font-medium hover:bg-inkMuted whitespace-nowrap"
            >
              <span>Carrito</span>
              <span className="inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-goldLight text-ink text-xs font-bold">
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
            Aura Jewelry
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
              Tienda de demostración de comercio conversacional construida sobre Medusa.js v2, Next.js y una capa de herramientas HTTP lista para Lety.ai y WhatsApp.
            </p>
            <p className="mt-3 text-xs text-goldLight">
              Marca ficticia de demostración. Los precios en COP y las existencias no representan oferta comercial real.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ivory mb-3">
              Explorar tienda
            </h2>
            <ul className="space-y-2 text-sm text-sand">
              <li>
                <Link href="/catalogo" className="hover:underline">
                  Catálogo completo (20 piezas)
                </Link>
              </li>
              <li>
                <Link href="/categorias/pulseras" className="hover:underline">
                  Pulseras
                </Link>
              </li>
              <li>
                <Link href="/categorias/collares" className="hover:underline">
                  Collares y gargantillas
                </Link>
              </li>
              <li>
                <Link href="/categorias/pendientes" className="hover:underline">
                  Pendientes
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:underline">
                  Preguntas frecuentes del demo
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-ivory mb-3">
              Canales y gestión
            </h2>
            <ul className="space-y-2 text-sm text-sand">
              <li>
                <Link href="/whatsapp" className="hover:underline">
                  Simulador comercial por WhatsApp
                </Link>
              </li>
              <li>
                <Link href="/carrito" className="hover:underline">
                  Carrito y checkout de pruebas
                </Link>
              </li>
              <li>
                <Link href="/cuenta" className="hover:underline">
                  Mi cuenta y devoluciones
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:underline">
                  Panel administrativo e importador CSV / Sheets
                </Link>
              </li>
              <li>
                <a
                  href="http://localhost:9000/app"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  Medusa Admin Nativo (puerto 9000)
                </a>
              </li>
            </ul>
          </div>
        </div>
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
    </div>
  );
}
