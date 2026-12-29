"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CatalogResponse, fetchAuraCatalog } from "@/lib/medusa";
import { ProductCard } from "@/components/ProductCard";
import { useBrandTheme } from "@/components/BrandThemeProvider";

export default function HomePage() {
  const { brand } = useBrandTheme();
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const data = await fetchAuraCatalog();
        setCatalog(data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const products = catalog?.products || [];
  const categories = catalog?.categories || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <section className="rounded-2xl border border-sandBorder bg-white p-8 sm:p-12 text-center space-y-5 shadow-sm">
        <h1 className="font-serif text-4xl sm:text-6xl font-semibold text-ink">
          {brand.brand_name || "Mi Tienda"}
        </h1>
        <p className="mx-auto max-w-2xl text-base sm:text-lg text-inkMuted">
          {brand.tagline || "Sube tu catálogo en PDF, Excel o CSV y comienza a vender en minutos."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/catalogo"
            className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-ink text-white text-sm font-semibold hover:bg-inkMuted"
          >
            Ver catálogo ({products.length})
          </Link>
          <Link
            href="/admin"
            className="min-h-[48px] px-6 inline-flex items-center justify-center rounded-md border border-sandBorder bg-ivory text-ink text-sm font-semibold hover:bg-sand"
          >
            Configurar tienda (/admin)
          </Link>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="space-y-6">
          <h2 className="font-serif text-3xl font-semibold text-ink">Categorías</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const count = products.filter((p) => p.category_handle === cat.handle).length;
              return (
                <Link
                  key={cat.handle}
                  href={`/categorias/${cat.handle}`}
                  className="rounded-xl border border-sandBorder bg-white p-5 hover:border-gold transition-colors flex items-center justify-between"
                >
                  <span className="font-serif text-2xl font-semibold text-ink">{cat.name}</span>
                  <span className="rounded-full bg-sand px-3 py-1 text-xs font-bold text-ink">
                    {count}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-serif text-3xl font-semibold text-ink">
            Productos destacados
          </h2>
          {products.length > 0 && (
            <Link href="/catalogo" className="text-sm font-semibold text-goldDark hover:underline">
              Ver todos →
            </Link>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-inkMuted">Cargando catálogo...</p>
        ) : products.length === 0 ? (
          <div className="rounded-xl border border-dashed border-sandBorder bg-white p-10 text-center space-y-3">
            <p className="font-serif text-2xl font-semibold text-ink">
              Tu tienda aún no tiene productos
            </p>
            <p className="text-sm text-inkMuted">
              Ve al Panel Administrativo y sube tu catálogo en <strong>PDF, CSV o Excel</strong> para publicarlos aquí.
            </p>
            <Link
              href="/admin"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-gold px-5 text-sm font-semibold text-white hover:bg-goldDark"
            >
              Ir a /admin → 2. Catálogo
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
