"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CatalogResponse,
  fetchAuraCatalog,
  formatCop,
  resolveImageUrl,
} from "@/lib/medusa";
import { ProductCard } from "@/components/ProductCard";

const CATEGORY_META = [
  {
    handle: "pulseras",
    name: "Pulseras",
    subtitle: "Cuentas minerales, cuero trenzado y brazaletes rígidos",
  },
  {
    handle: "collares",
    name: "Collares",
    subtitle: "Gargantillas en cuero, cadenas en oro 14k y plata 925",
  },
  {
    handle: "pendientes",
    name: "Pendientes",
    subtitle: "Piezas colgantes con turquesa, ópalo y plata esterlina",
  },
];

export default function HomePage() {
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAuraCatalog();
      setCatalog(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el catálogo desde Medusa."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const products = catalog?.products || [];
  const promoProducts = products
    .filter((p) => p.max_discount_pct > 0)
    .slice(0, 4);
  const featuredProducts = products.slice(0, 8);
  const heroPrimary = products[0];
  const heroSecondary = products[1] || products[0];
  const heroPrimaryImg = resolveImageUrl(
    heroPrimary?.images?.[1] || heroPrimary?.images?.[0] || heroPrimary?.thumbnail
  );
  const heroSecondaryImg = resolveImageUrl(
    heroSecondary?.images?.[2] || heroSecondary?.images?.[0] || heroSecondary?.thumbnail
  );

  return (
    <div>
      {/* Banner editorial principal asimétrico */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold text-ink leading-[1.08]">
              Joyería contemporánea conectada con ventas por WhatsApp.
            </h1>
            <p className="text-base sm:text-lg text-inkMuted leading-relaxed max-w-xl">
              Plataforma ecommerce sobre Medusa.js con precios en pesos colombianos, importación de catálogo desde CSV/Excel, lupa de inspección, promociones, upsell y asesor comercial conversacional.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/catalogo"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm sm:text-base font-medium hover:bg-inkMuted"
              >
                Explorar catálogo ({products.length} piezas)
              </Link>
              <Link
                href="/whatsapp"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-gold text-white text-sm sm:text-base font-medium hover:bg-goldDark"
              >
                Probar asesor WhatsApp AI
              </Link>
            </div>
            <p className="text-xs text-inkMuted border-l-2 border-gold pl-3">
              Tienda lista para cargar tu catálogo desde el Panel Admin o la plantilla CSV sin productos precargados.
            </p>
          </div>

          <div className="lg:col-span-6">
            {heroPrimary ? (
              <div className="grid grid-cols-12 gap-4 items-end">
                <div className="col-span-8 aspect-square rounded-lg overflow-hidden border border-sandBorder bg-white">
                  {heroPrimaryImg ? (
                    <img
                      src={heroPrimaryImg}
                      alt={heroPrimary.title}
                      fetchPriority="high"
                      width={1024}
                      height={1024}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-sand text-sm text-inkMuted">
                      Sin imagen principal
                    </div>
                  )}
                </div>
                <div className="col-span-4 space-y-4">
                  <div className="aspect-square rounded-lg overflow-hidden border border-sandBorder bg-white">
                    {heroSecondaryImg ? (
                      <img
                        src={heroSecondaryImg}
                        alt={heroSecondary?.title || "Detalle de producto"}
                        width={1024}
                        height={1024}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-sand text-xs text-inkMuted">
                        Sin detalle
                      </div>
                    )}
                  </div>
                  <div className="bg-sand border border-sandBorder rounded-lg p-3.5">
                    <p className="text-xs font-semibold text-ink">
                      Pieza destacada
                    </p>
                    <p className="font-serif text-base font-semibold text-ink mt-0.5">
                      {heroPrimary.title}
                    </p>
                    <p className="text-xs text-inkMuted mt-1">
                      Desde {formatCop(heroPrimary.min_price_cop)}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-sandBorder rounded-lg p-8 text-center space-y-4">
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  Catálogo inicial vacío
                </h2>
                <p className="text-sm text-inkMuted">
                  Esta instancia aún no tiene productos cargados. Sube tu archivo CSV desde el panel administrativo para poblar la tienda en segundos.
                </p>
                <Link
                  href="/admin"
                  className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-medium"
                >
                  Ir a importar productos en Admin
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Categorías visuales */}
      <section className="bg-sand/70 border-y border-sandBorder py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
                Categorías del catálogo
              </h2>
              <p className="mt-1 text-sm text-inkMuted">
                Se actualizan automáticamente según los productos importados en Medusa.js.
              </p>
            </div>
            <Link
              href="/catalogo"
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
            >
              Ver todas las piezas
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CATEGORY_META.map((cat) => {
              const catProducts = products.filter(
                (p) => p.category_handle === cat.handle
              );
              const catImg = resolveImageUrl(
                catProducts[0]?.images?.[0] || catProducts[0]?.thumbnail
              );
              return (
                <Link
                  key={cat.handle}
                  href={`/categorias/${cat.handle}`}
                  className="group bg-white border border-sandBorder rounded-lg overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-ivory flex items-center justify-center">
                    {catImg ? (
                      <img
                        src={catImg}
                        alt={`Categoría ${cat.name} de Aura Jewelry`}
                        loading="lazy"
                        width={1024}
                        height={1024}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <span className="text-xs font-medium text-inkMuted px-4 text-center">
                        Categoría lista para tus productos de {cat.name}
                      </span>
                    )}
                  </div>
                  <div className="p-5 flex items-baseline justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-ink">
                        {cat.name}
                      </h3>
                      <p className="mt-1 text-sm text-inkMuted">{cat.subtitle}</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-sand text-ink whitespace-nowrap">
                      {catProducts.length} piezas
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Promociones de prueba */}
      {promoProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
                Promociones en COP
              </h2>
              <p className="mt-1 text-sm text-inkMuted">
                Piezas con precio anterior y descuento calculado automáticamente.
              </p>
            </div>
            <Link
              href="/catalogo?ofertas=1"
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
            >
              Filtrar solo ofertas
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {promoProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Bloque de acceso directo al asesor comercial WhatsApp */}
      <section className="bg-ink text-ivory py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory">
              Compra asistida en vivo por WhatsApp
            </h2>
            <p className="text-sm sm:text-base text-sand leading-relaxed max-w-2xl">
              El simulador integrado consulta directamente el inventario, precios en COP, promociones y carritos de Medusa.js, listo para conectarse a Lety.ai mediante Custom HTTP Tools.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/whatsapp"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-goldLight text-ink text-sm sm:text-base font-semibold hover:opacity-90"
              >
                Abrir simulador WhatsApp
              </Link>
              <Link
                href="/admin"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md border border-sand/40 text-ivory text-sm sm:text-base font-medium hover:bg-white/10"
              >
                Gestionar catálogo y Excel
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white/5 border border-white/15 rounded-lg p-5 space-y-3">
            <p className="text-xs font-semibold text-goldLight">
              Flujo conectado a Lety.ai
            </p>
            <div className="space-y-2 text-sm">
              <p className="bg-white/10 rounded p-2.5 text-ivory">
                Visitante: &ldquo;Busco una pulsera y quiero ver fotos antes de comprar.&rdquo;
              </p>
              <p className="bg-goldLight/15 border border-goldLight/30 rounded p-2.5 text-sand">
                Agente: consulta `search_products`, comparte fotos reales, aplica cupones y prepara el enlace de checkout.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Productos recomendados / Estado de carga o vacío */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
              Catálogo sincronizado con Medusa.js
            </h2>
            <p className="mt-1 text-sm text-inkMuted">
              Piezas activas en tu base de datos PostgreSQL.
            </p>
          </div>
          <Link
            href="/catalogo"
            className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
          >
            Ver los {products.length} productos
          </Link>
        </div>

        {loading && (
          <p className="py-8 text-sm text-inkMuted" role="status">
            Cargando catálogo desde Medusa...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="p-5 rounded-lg border border-red-300 bg-red-50 text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <p className="text-sm">
              No pudimos conectar con el servidor de Medusa: {error}. Asegúrate de que el backend esté activo en el puerto 9000.
            </p>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-medium"
            >
              Reintentar conexión
            </button>
          </div>
        )}

        {!loading && !error && featuredProducts.length === 0 && (
          <div className="bg-white border border-sandBorder rounded-lg p-8 text-center space-y-3">
            <p className="font-serif text-2xl font-semibold text-ink">
              Todavía no hay productos publicados
            </p>
            <p className="text-sm text-inkMuted">
              Usa <code className="font-mono">/admin</code> (pestaña CSV y Google Sheets) o <code className="font-mono">http://localhost:9000/app</code> para cargar tu catálogo.
            </p>
          </div>
        )}

        {!loading && !error && featuredProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
