"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatCop, resolveImageUrl, RichProduct } from "@/lib/medusa";
import { useCart } from "./CartContext";
import { ImageZoomModal } from "./ImageZoomModal";

export function ProductCard({ product }: { product: RichProduct }) {
  const { addVariant } = useCart();
  const [adding, setAdding] = useState(false);
  const [addedMsg, setAddedMsg] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const primaryVariant =
    product.variants.find((v) => v.inventory_qty > 0) || product.variants[0];
  const imgSrc = resolveImageUrl(product.images[0] || product.thumbnail);

  const handleQuickAdd = async () => {
    if (!primaryVariant) return;
    setAdding(true);
    await addVariant(primaryVariant.id, 1);
    setAdding(false);
    setAddedMsg(true);
    setTimeout(() => setAddedMsg(false), 2000);
  };

  return (
    <article className="bg-white border border-sandBorder rounded-lg overflow-hidden flex flex-col">
      <div className="relative aspect-square bg-ivory overflow-hidden">
        <Link href={`/productos/${product.handle}`} className="block w-full h-full">
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={`${product.title} en ${product.material.toLowerCase()}`}
              loading="lazy"
              width={1024}
              height={1024}
              className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-sand text-xs text-inkMuted">
              Sin imagen
            </div>
          )}
        </Link>
        {product.max_discount_pct > 0 && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-goldLight text-ink text-xs font-bold pointer-events-none">
            -{product.max_discount_pct}% Demo
          </span>
        )}
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          aria-label={`Inspeccionar ${product.title} con lupa`}
          className="absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] px-2.5 inline-flex items-center justify-center gap-1.5 rounded-md bg-white/95 border border-sandBorder text-xs font-semibold text-ink hover:bg-sand shadow-sm"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35" />
            <path d="M11 8v6M8 11h6" />
          </svg>
          <span>Lupa</span>
        </button>
      </div>

      <ImageZoomModal
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        product={product}
      />

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-inkMuted">
            {product.category} · {product.variants.length}{" "}
            {product.variants.length === 1 ? "variante" : "variantes"}
          </p>
          <h3 className="mt-1 font-serif text-xl font-semibold text-ink leading-snug">
            <Link
              href={`/productos/${product.handle}`}
              className="hover:text-goldDark"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-inkMuted line-clamp-2">
            {product.material}
          </p>
        </div>

        <div>
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-bold text-ink">
              {formatCop(primaryVariant?.price_cop)}
            </span>
            {primaryVariant?.compare_at_price_cop && (
              <span className="text-xs text-inkMuted line-through">
                {formatCop(primaryVariant.compare_at_price_cop)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-inkMuted">
            {product.total_inventory > 0
              ? `${product.total_inventory} uds. disponibles (simulado)`
              : "Sin existencias simuladas"}
          </p>

          <div className="mt-3 flex gap-2">
            <Link
              href={`/productos/${product.handle}`}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 rounded-md border border-sandBorder text-sm font-medium text-ink hover:bg-sand"
            >
              Ver pieza
            </Link>
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={adding || !primaryVariant || product.total_inventory <= 0}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center px-3 rounded-md bg-gold text-white text-sm font-medium hover:bg-goldDark disabled:opacity-50"
            >
              {adding ? "Agregando..." : addedMsg ? "Agregado" : "Agregar"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
