"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { fetchAuraCatalog, formatCop, RichProduct } from "@/lib/medusa";
import { ProductCard } from "./ProductCard";

export function CatalogBrowser({
  initialCategory = "",
  initialDiscountOnly = false,
}: {
  initialCategory?: string;
  initialDiscountOnly?: boolean;
}) {
  const [products, setProducts] = useState<RichProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [onlyDiscount, setOnlyDiscount] = useState(initialDiscountOnly);

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      if (p.category_handle && p.category && !map.has(p.category_handle)) {
        map.set(p.category_handle, p.category);
      }
    }
    return [
      { handle: "", label: "Todas" },
      ...Array.from(map.entries()).map(([handle, label]) => ({ handle, label })),
    ];
  }, [products]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAuraCatalog();
      setProducts(res.products);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error consultando el catálogo de Medusa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const maxCap = maxPrice ? Number(maxPrice) : null;
    return products.filter((p) => {
      if (category && p.category_handle !== category) return false;
      if (onlyDiscount && p.max_discount_pct <= 0) return false;
      if (maxCap && p.min_price_cop > maxCap) return false;
      if (q) {
        const hay = `${p.title} ${p.description} ${p.material} ${p.color} ${p.base_sku}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, category, search, maxPrice, onlyDiscount]);

  const resetFilters = () => {
    setCategory("");
    setSearch("");
    setMaxPrice("");
    setOnlyDiscount(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="border-b border-sandBorder pb-6 mb-8">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          {category
            ? categoryOptions.find((c) => c.handle === category)?.label ||
              "Catálogo"
            : "Catálogo"}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-inkMuted max-w-2xl">
          Explora las {products.length || 216} referencias de Perfumería AAA Femenina, Masculina y Oriental con precios en pesos colombianos (COP).
        </p>
      </div>

      {/* Controles de filtrado */}
      <div className="bg-white border border-sandBorder rounded-lg p-4 sm:p-5 mb-8 space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
          {categoryOptions.map((opt) => {
            const active = category === opt.handle;
            return (
              <button
                key={opt.handle || "all"}
                type="button"
                onClick={() => setCategory(opt.handle)}
                className={`min-h-[44px] px-4 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? "bg-ink text-ivory"
                    : "bg-ivory border border-sandBorder text-ink hover:bg-sand"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="catalog-search" className="block text-xs font-semibold text-ink mb-1">
              Buscar por perfume, marca, acorde o SKU
            </label>
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ej. Good Girl, Invictus, Khamrah, dulce..."
              className="aura-input"
            />
          </div>

          <div>
            <label htmlFor="catalog-budget" className="block text-xs font-semibold text-ink mb-1">
              Presupuesto máximo (COP)
            </label>
            <select
              id="catalog-budget"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="aura-input"
            >
              <option value="">Sin límite</option>
              <option value="120000">Hasta {formatCop(120000)}</option>
              <option value="180000">Hasta {formatCop(180000)}</option>
              <option value="250000">Hasta {formatCop(250000)}</option>
            </select>
          </div>

          <label className="min-h-[44px] flex items-center gap-2.5 px-3 border border-sandBorder rounded-md bg-ivory cursor-pointer text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={onlyDiscount}
              onChange={(e) => setOnlyDiscount(e.target.checked)}
              className="w-4 h-4 accent-[#8B6720]"
            />
            Solo productos en oferta
          </label>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-inkMuted">
              {filtered.length} {filtered.length === 1 ? "resultado" : "resultados"}
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-4 rounded-md border border-sandBorder text-sm font-medium text-ink hover:bg-sand"
            >
              Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* Estado de carga */}
      {loading && (
        <div className="py-12 text-center text-sm text-inkMuted" role="status">
          Consultando catálogo actualizado desde Medusa...
        </div>
      )}

      {/* Estado de error */}
      {error && (
        <div
          role="alert"
          className="p-6 rounded-lg border border-red-300 bg-red-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="font-semibold text-ink">No se pudo cargar el catálogo</p>
            <p className="text-sm text-inkMuted mt-1">{error}</p>
          </div>
          <button
            type="button"
            onClick={loadCatalog}
            className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Estado vacío tras filtrar */}
      {!loading && !error && filtered.length === 0 && (
        <div className="p-10 text-center bg-white border border-sandBorder rounded-lg space-y-3">
          <p className="font-serif text-2xl font-semibold text-ink">
            Ningún perfume coincide con los filtros actuales
          </p>
          <p className="text-sm text-inkMuted">
            Prueba ampliando el presupuesto en COP o limpiando la búsqueda para ver las {products.length || 216} referencias del catálogo.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[44px] px-5 rounded-md bg-gold text-white text-sm font-medium"
          >
            Ver todo el catálogo
          </button>
        </div>
      )}

      {/* Grilla de productos */}
      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
