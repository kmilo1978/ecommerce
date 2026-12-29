"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CatalogResponse,
  fetchAuraCatalog,
  formatCop,
} from "@/lib/medusa";
import { ProductCard } from "@/components/ProductCard";
import { FlashSaleBanner } from "@/components/FlashSaleBanner";

const CATEGORY_SHOWCASE = [
  {
    handle: "femenino",
    name: "Femenino",
    subtitle: "Carolina Herrera, Chanel, Versace, Dior, Ariana Grande y más",
    image: "/images/hero-femenino.jpg",
  },
  {
    handle: "masculino",
    name: "Masculino",
    subtitle: "Carolina Herrera, Paco Rabanne, Dior, Creed, Versace y más",
    image: "/images/hero-masculino.jpg",
  },
  {
    handle: "oriental",
    name: "Oriental Unisex",
    subtitle: "Lattafa, Orientica, Al Haramain, Baccarat, Montale y Bharara",
    image: "/images/hero-oriental.jpg",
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
          : "No se pudo cargar el catálogo de Blue Bloom."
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
    .filter((p) => p.category_handle === "femenino")
    .slice(0, 4);
  const promoIds = new Set(promoProducts.map((p) => p.id));
  const featuredProducts = [
    ...products.filter((p) => p.category_handle === "masculino" && !promoIds.has(p.id)).slice(0, 4),
    ...products.filter((p) => p.category_handle === "oriental" && !promoIds.has(p.id)).slice(0, 4),
  ];

  return (
    <div>
      {/* Banner editorial principal asimétrico */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:py-14">
        <div className="mb-6">
          <FlashSaleBanner />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-6xl font-semibold text-ink leading-[1.08]">
              Perfumería AAA para él, para ella y aromas orientales.
            </h1>
            <p className="text-base sm:text-lg text-inkMuted leading-relaxed max-w-xl">
              Explora el catálogo completo de Blue Bloom Perfumería: 216 referencias con la mejor calidad, el mejor servicio y al mejor precio. Pago contraentrega, cuotas con Addi o Sistecrédito y transferencias.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/catalogo"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm sm:text-base font-medium hover:bg-inkMuted"
              >
                Explorar catálogo ({products.length || 216} perfumes)
              </Link>
              <Link
                href="/whatsapp"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-gold text-white text-sm sm:text-base font-medium hover:bg-goldDark"
              >
                Pedir por WhatsApp
              </Link>
            </div>
            <p className="text-xs text-inkMuted border-l-2 border-gold pl-3">
              Entorno local con precios referenciales temporales. Listos para actualizar con tu lista oficial de precios.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="grid grid-cols-12 gap-4 items-end">
              <div className="col-span-8 aspect-[4/5] rounded-lg overflow-hidden border border-sandBorder bg-white">
                <img
                  src="/images/hero-masculino.jpg"
                  alt="Catálogo Masculino Perfumería AAA Blue Bloom"
                  fetchPriority="high"
                  width={566}
                  height={800}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="col-span-4 space-y-4">
                <div className="aspect-[3/4] rounded-lg overflow-hidden border border-sandBorder bg-white">
                  <img
                    src="/images/hero-femenino.jpg"
                    alt="Catálogo Femenino Perfumería AAA Blue Bloom"
                    width={895}
                    height={1266}
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="bg-sand border border-sandBorder rounded-lg p-3.5">
                  <p className="text-xs font-semibold text-ink">
                    Colección Oriental
                  </p>
                  <p className="font-serif text-base font-semibold text-ink mt-0.5">
                    Lattafa, Orientica y más
                  </p>
                  <p className="text-xs text-inkMuted mt-1">
                    Desde {formatCop(85000)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categorías visuales */}
      <section className="bg-sand/70 border-y border-sandBorder py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
                Catálogos Blue Bloom
              </h2>
              <p className="mt-1 text-sm text-inkMuted">
                Elige tu categoría y explora todas las referencias disponibles con foto y detalles.
              </p>
            </div>
            <Link
              href="/catalogo"
              className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
            >
              Ver todos los perfumes
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {CATEGORY_SHOWCASE.map((cat) => {
              const count = products.filter(
                (p) => p.category_handle === cat.handle
              ).length;
              return (
                <Link
                  key={cat.handle}
                  href={`/categorias/${cat.handle}`}
                  className="group bg-white border border-sandBorder rounded-lg overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/5] overflow-hidden bg-ivory">
                    <img
                      src={cat.image}
                      alt={`Catálogo ${cat.name} de Blue Bloom Perfumería`}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5 flex items-baseline justify-between gap-4">
                    <div>
                      <h3 className="font-serif text-2xl font-semibold text-ink">
                        {cat.name}
                      </h3>
                      <p className="mt-1 text-sm text-inkMuted">{cat.subtitle}</p>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded bg-sand text-ink whitespace-nowrap">
                      {count || "..."} ref.
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Promociones */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
              Fragancias destacadas
            </h2>
            <p className="mt-1 text-sm text-inkMuted">
              Referencias seleccionadas de nuestro catálogo AAA con precios referenciales en COP.
            </p>
          </div>
          <Link
            href="/catalogo?ofertas=1"
            className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
          >
            Filtrar solo ofertas
          </Link>
        </div>

        {loading && (
          <p className="py-8 text-sm text-inkMuted" role="status">
            Cargando perfumes de Blue Bloom...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="p-5 rounded-lg border border-red-300 bg-red-50 text-ink flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={loadData}
              className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-medium"
            >
              Reintentar
            </button>
          </div>
        )}

        {!loading && !error && promoProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {promoProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Métodos de pago oficiales de Blue Bloom */}
      <section className="bg-ink text-ivory py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory">
              Métodos de pago disponibles
            </h2>
            <p className="text-sm sm:text-base text-sand leading-relaxed max-w-2xl">
              Paga como prefieras en tus pedidos de Blue Bloom Perfumería. Envíos a todo el país y atención personalizada.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/whatsapp"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-white text-ink text-sm sm:text-base font-semibold hover:opacity-90"
              >
                Hacer pedido por WhatsApp
              </Link>
              <Link
                href="/catalogo"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md border border-white/50 text-white text-sm sm:text-base font-medium hover:bg-white/10"
              >
                Ver catálogo completo
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white/10 border border-white/25 rounded-lg p-4">
              <p className="text-sm font-bold text-white">Contraentrega (COD)</p>
              <p className="text-xs text-white/90 mt-1">Pagas al recibir tu pedido.</p>
            </div>
            <div className="bg-white/10 border border-white/25 rounded-lg p-4">
              <p className="text-sm font-bold text-white">Cuotas con Addi</p>
              <p className="text-xs text-white/90 mt-1">Sin cuota inicial, al 0% de interés a 3 cuotas.</p>
            </div>
            <div className="bg-white/10 border border-white/25 rounded-lg p-4">
              <p className="text-sm font-bold text-white">Cuotas con Sistecrédito</p>
              <p className="text-xs text-white/90 mt-1">Financia tu compra hasta en 6 cuotas mensuales.</p>
            </div>
            <div className="bg-white/10 border border-white/25 rounded-lg p-4">
              <p className="text-sm font-bold text-white">Transferencia bancaria</p>
              <p className="text-xs text-white/90 mt-1">
                Bancolombia: 325 0000 2817 · Nequi: 314 897 3507 / 314 874 3922 · Daviplata: 305 376 5861
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Productos recomendados */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
              Recomendados de la tienda
            </h2>
            <p className="mt-1 text-sm text-inkMuted">
              Selección de fragancias femeninas, masculinas y orientales AAA.
            </p>
          </div>
          <Link
            href="/catalogo"
            className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
          >
            Ver los {products.length || 216} perfumes
          </Link>
        </div>

        {!loading && !error && (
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
