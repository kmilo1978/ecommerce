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
import { FlashSaleBanner } from "@/components/FlashSaleBanner";

const CATEGORY_SHOWCASE = [
  {
    handle: "pulseras",
    name: "Pulseras",
    subtitle: "Cuentas minerales, cuero trenzado y brazaletes rígidos",
    image: "/images/products/AURA-002-lifestyle.webp",
  },
  {
    handle: "collares",
    name: "Collares",
    subtitle: "Gargantillas en cuero, cadenas en oro 14k y plata 925",
    image: "/images/products/AURA-008-lifestyle.webp",
  },
  {
    handle: "pendientes",
    name: "Pendientes",
    subtitle: "Piezas colgantes con turquesa, ópalo y plata esterlina",
    image: "/images/products/AURA-005-main.webp",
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
              Joyería contemporánea conectada con ventas por WhatsApp.
            </h1>
            <p className="text-base sm:text-lg text-inkMuted leading-relaxed max-w-xl">
              Aura Jewelry es una tienda de demostración sobre Medusa.js con precios de referencia en pesos colombianos, inventario administrado desde Excel y un asesor comercial conversacional en tiempo real.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/catalogo"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm sm:text-base font-medium hover:bg-inkMuted"
              >
                Explorar catálogo ({products.length || 20} piezas)
              </Link>
              <Link
                href="/whatsapp"
                className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-gold text-white text-sm sm:text-base font-medium hover:bg-goldDark"
              >
                Probar asesor WhatsApp AI
              </Link>
            </div>
            <p className="text-xs text-inkMuted border-l-2 border-gold pl-3">
              Entorno de demostración: las transacciones utilizan proveedor de pago simulado y existencias ficticias.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="grid grid-cols-12 gap-4 items-end">
              <div className="col-span-8 aspect-square rounded-lg overflow-hidden border border-sandBorder bg-white">
                <img
                  src="/images/products/AURA-001-lifestyle.webp"
                  alt="Pulsera 7 Chakras Aura Jewelry en uso editorial"
                  fetchPriority="high"
                  width={1024}
                  height={1024}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="col-span-4 space-y-4">
                <div className="aspect-square rounded-lg overflow-hidden border border-sandBorder bg-white">
                  <img
                    src="/images/products/AURA-003-detail.webp"
                    alt="Detalle de engaste de cristales en brazalete dorado Aura Jewelry"
                    width={1024}
                    height={1024}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="bg-sand border border-sandBorder rounded-lg p-3.5">
                  <p className="text-xs font-semibold text-ink">
                    Pieza destacada
                  </p>
                  <p className="font-serif text-base font-semibold text-ink mt-0.5">
                    Pulsera Ancla en Cuero
                  </p>
                  <p className="text-xs text-inkMuted mt-1">
                    Desde {formatCop(220000)}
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
                Categorías del catálogo
              </h2>
              <p className="mt-1 text-sm text-inkMuted">
                Generadas automáticamente a partir de los productos válidos importados desde el catálogo base.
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
                  <div className="aspect-[4/3] overflow-hidden bg-ivory">
                    <img
                      src={cat.image}
                      alt={`Categoría ${cat.name} de Aura Jewelry`}
                      loading="lazy"
                      width={1024}
                      height={1024}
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
                      {count || "..."} piezas
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Promociones de prueba */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
              Promociones de prueba en COP
            </h2>
            <p className="mt-1 text-sm text-inkMuted">
              Piezas con precio anterior conservado desde el archivo fuente y descuento calculado automáticamente.
            </p>
          </div>
          <Link
            href="/catalogo?ofertas=1"
            className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
          >
            Filtrar solo ofertas demo
          </Link>
        </div>

        {loading && (
          <p className="py-8 text-sm text-inkMuted" role="status">
            Cargando promociones desde Medusa...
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

        {!loading && !error && promoProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {promoProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Bloque de acceso directo al asesor comercial WhatsApp */}
      <section className="bg-ink text-ivory py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-ivory">
              Compra asistida en vivo por WhatsApp
            </h2>
            <p className="text-sm sm:text-base text-sand leading-relaxed max-w-2xl">
              El simulador integrado consulta directamente el inventario, precios en COP y carritos de Medusa. Puedes pedir fotos de una pulsera, comparar opciones según tu presupuesto, añadir dos piezas y emitir un pedido de prueba.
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
              Ejemplo de flujo conectado a Lety.ai
            </p>
            <div className="space-y-2 text-sm">
              <p className="bg-white/10 rounded p-2.5 text-ivory">
                Visitante: &ldquo;Busco una pulsera y quiero ver fotos antes de comprar.&rdquo;
              </p>
              <p className="bg-goldLight/15 border border-goldLight/30 rounded p-2.5 text-sand">
                Agente Aura: consulta `search_products`, envía las fotos WebP reales, verifica disponibilidad en COP y prepara el enlace de checkout.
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
              Piezas recomendadas del catálogo
            </h2>
            <p className="mt-1 text-sm text-inkMuted">
              Selección de collares, pulseras y pendientes sincronizados con Medusa.js.
            </p>
          </div>
          <Link
            href="/catalogo"
            className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
          >
            Ver los {products.length || 20} productos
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
