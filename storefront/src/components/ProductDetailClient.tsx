"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchAuraCatalog,
  fetchProductReviews,
  fetchStoreFlashSales,
  FlashSale,
  formatCop,
  ProductReview,
  resolveImageUrl,
  RichProduct,
  RichVariant,
  submitProductReview,
  trackStorePixelEvent,
} from "@/lib/medusa";
import { useCart } from "@/components/CartContext";
import { ImageZoomModal } from "@/components/ImageZoomModal";
import { FlashSaleBanner } from "@/components/FlashSaleBanner";
import { WholesaleTiersTable } from "@/components/WholesaleTiersTable";

export function ProductDetailClient({
  handle,
  initialProduct = null,
}: {
  handle: string;
  initialProduct?: RichProduct | null;
}) {
  const { addVariant } = useCart();

  const [product, setProduct] = useState<RichProduct | null>(initialProduct);
  const [selectedVariant, setSelectedVariant] = useState<RichVariant | null>(
    initialProduct
      ? initialProduct.variants.find((v) => v.inventory_qty > 0) ||
        initialProduct.variants[0] ||
        null
      : null
  );
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [lensActive, setLensActive] = useState(false);
  const [lensHovering, setLensHovering] = useState(false);
  const [lensPos, setLensPos] = useState({ x: 50, y: 50 });
  const [zoomModalOpen, setZoomModalOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(!initialProduct);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [flashSale, setFlashSale] = useState<FlashSale | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [avgRating, setAvgRating] = useState(5);
  const [revName, setRevName] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!initialProduct) setLoading(true);
      setError(null);
      try {
        const res = await fetchAuraCatalog();
        const found = res.products.find((p) => p.handle === handle);
        if (!found) {
          setError("No encontramos esta joya en el catálogo actual.");
        } else {
          setProduct(found);
          setSelectedVariant(
            (prev) =>
              found.variants.find((v) => v.id === prev?.id) ||
              found.variants.find((v) => v.inventory_qty > 0) ||
              found.variants[0]
          );
        }
      } catch (err) {
        if (!initialProduct) {
          setError(
            err instanceof Error
              ? err.message
              : "No fue posible cargar el detalle del producto."
          );
        }
      } finally {
        setLoading(false);
      }
    };
    if (handle) void load();
  }, [handle, initialProduct]);

  useEffect(() => {
    if (!product?.id) return;
    void trackStorePixelEvent("ViewContent", {
      product_id: product.id,
      title: product.title,
      price_cop: product.min_price_cop,
    });
    const loadExtras = async () => {
      const [sales, revRes] = await Promise.all([
        fetchStoreFlashSales(),
        fetchProductReviews(product.id),
      ]);
      const matchedSale =
        sales.find((s) => s.product_id === product.id || s.product_id === "ALL") ||
        null;
      setFlashSale(matchedSale);
      setReviews(revRes.reviews || []);
      setAvgRating(revRes.avg_rating || 5);
    };
    void loadExtras();
  }, [product?.id, product?.title, product?.min_price_cop]);

  const handleAdd = async () => {
    if (!selectedVariant) return;
    setAdding(true);
    setFeedback(null);
    await addVariant(selectedVariant.id, quantity);
    void trackStorePixelEvent("AddToCart", {
      product_id: product?.id,
      variant_id: selectedVariant.id,
      sku: selectedVariant.sku,
      quantity,
      price_cop: selectedVariant.price_cop,
    });
    setAdding(false);
    setFeedback(
      `Se agregaron ${quantity} unidad(es) de "${product?.title} (${selectedVariant.title})" a tu carrito.`
    );
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      await submitProductReview({
        productId: product.id,
        productTitle: product.title,
        authorName: revName,
        rating: revRating,
        comment: revComment,
      });
      setRevName("");
      setRevComment("");
      setReviewFeedback("Tu reseña fue publicada en esta pieza.");
      const revRes = await fetchProductReviews(product.id);
      setReviews(revRes.reviews || []);
      setAvgRating(revRes.avg_rating || 5);
    } catch (err) {
      setReviewFeedback(
        err instanceof Error ? err.message : "No se pudo guardar la reseña."
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 text-sm text-inkMuted" role="status">
        Cargando ficha de producto desde Medusa...
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="p-6 rounded-lg border border-sandBorder bg-white space-y-4">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Pieza no disponible
          </h1>
          <p className="text-sm text-inkMuted">
            {error || "El producto solicitado no existe."}
          </p>
          <Link
            href="/catalogo"
            className="min-h-[44px] px-5 inline-flex items-center rounded-md bg-ink text-ivory text-sm font-medium"
          >
            Volver al catálogo
          </Link>
        </div>
      </div>
    );
  }

  const images = product.images.length ? product.images : [product.thumbnail];
  const mainImg = resolveImageUrl(images[activeImgIdx] || images[0]);
  const shotLabels = ["Catálogo", "Lifestyle", "Detalle"];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <nav aria-label="Migas de pan" className="text-xs text-inkMuted mb-6 flex flex-wrap gap-2">
        <Link href="/" className="hover:underline">
          Inicio
        </Link>
        <span>/</span>
        <Link href={`/categorias/${product.category_handle}`} className="hover:underline">
          {product.category}
        </Link>
        <span>/</span>
        <span className="text-ink font-medium">{product.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Galería de 3 vistas WebP 1024x1024 con lupa interactiva */}
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-2">
            <div
              onPointerMove={(e) => {
                if (!lensActive) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                setLensPos({ x, y });
              }}
              onPointerEnter={() => setLensHovering(true)}
              onPointerLeave={() => setLensHovering(false)}
              onClick={() => {
                if (!lensActive) setZoomModalOpen(true);
              }}
              className={`relative aspect-square rounded-lg overflow-hidden border border-sandBorder bg-white ${
                lensActive ? "cursor-crosshair" : "cursor-zoom-in"
              }`}
            >
              <img
                src={mainImg}
                alt={`${product.title} - vista ${shotLabels[activeImgIdx] || "principal"}`}
                fetchPriority="high"
                width={1024}
                height={1024}
                style={
                  lensActive && lensHovering
                    ? {
                        transform: "scale(2.2)",
                        transformOrigin: `${lensPos.x}% ${lensPos.y}%`,
                      }
                    : undefined
                }
                className="w-full h-full object-cover transition-transform duration-75 ease-out"
              />
              {lensActive && (
                <span className="absolute bottom-3 left-3 px-3 py-1 rounded bg-ink/85 text-ivory text-xs font-medium pointer-events-none">
                  Lupa 2.2x activa: desliza sobre la pieza
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setLensActive((v) => !v)}
                aria-pressed={lensActive}
                className={`min-h-[44px] px-4 inline-flex items-center gap-2 rounded-md border text-sm font-medium ${
                  lensActive
                    ? "bg-ink text-ivory border-ink"
                    : "bg-white text-ink border-sandBorder hover:bg-sand"
                }`}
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
                <span>{lensActive ? "Desactivar lupa en vivo" : "Lupa en vivo (2.2x)"}</span>
              </button>
              <button
                type="button"
                onClick={() => setZoomModalOpen(true)}
                className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-md border border-sandBorder bg-white text-sm font-medium text-ink hover:bg-sand"
              >
                Ampliar hasta 3x
              </button>
            </div>
          </div>

          <ImageZoomModal
            open={zoomModalOpen}
            onClose={() => setZoomModalOpen(false)}
            product={product}
            initialIndex={activeImgIdx}
          />

          <div className="grid grid-cols-3 gap-3">
            {images.map((url, idx) => {
              const active = idx === activeImgIdx;
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`rounded-md overflow-hidden border text-left transition-colors ${
                    active
                      ? "border-gold ring-2 ring-gold"
                      : "border-sandBorder hover:border-inkMuted"
                  }`}
                >
                  <div className="aspect-square bg-white">
                    <img
                      src={resolveImageUrl(url)}
                      alt={`${product.title} miniatura ${shotLabels[idx] || idx + 1}`}
                      fetchPriority="low"
                      loading="lazy"
                      width={1024}
                      height={1024}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="block py-1.5 px-2 text-xs font-medium text-ink bg-ivory text-center">
                    {shotLabels[idx] || `Vista ${idx + 1}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Información comercial y variantes */}
        <div className="lg:col-span-6 space-y-6">
          <FlashSaleBanner productId={product.id} />
          <div>
            <p className="text-xs font-semibold text-goldDark">
              {product.category} · SKU base {product.base_sku}
            </p>
            <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-semibold text-ink">
              {product.title}
            </h1>
            <p className="mt-3 text-base text-inkMuted leading-relaxed whitespace-pre-line">
              {product.description || `${product.title} — ${product.category}.`}
            </p>
          </div>

          {selectedVariant && (
            <WholesaleTiersTable
              unitPriceCop={selectedVariant.price_cop}
              quantity={quantity}
            />
          )}

          <div className="p-4 rounded-lg bg-sand/70 border border-sandBorder space-y-1">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl sm:text-3xl font-bold text-ink">
                {flashSale && selectedVariant
                  ? formatCop(
                      Math.round(
                        selectedVariant.price_cop *
                          (1 - flashSale.discount_percent / 100)
                      )
                    )
                  : formatCop(selectedVariant?.price_cop)}
              </span>
              {flashSale && selectedVariant ? (
                <span className="text-base text-inkMuted line-through">
                  {formatCop(selectedVariant.price_cop)}
                </span>
              ) : (
                selectedVariant?.compare_at_price_cop && (
                  <span className="text-base text-inkMuted line-through">
                    {formatCop(selectedVariant.compare_at_price_cop)}
                  </span>
                )
              )}
              {flashSale ? (
                <span className="px-2.5 py-0.5 rounded bg-gold text-white text-xs font-bold">
                  Flash Sale -{flashSale.discount_percent}%
                </span>
              ) : (
                selectedVariant &&
                selectedVariant.discount_pct > 0 && (
                  <span className="px-2.5 py-0.5 rounded bg-goldLight text-ink text-xs font-bold">
                    Ahorra {selectedVariant.discount_pct}% (Demo)
                  </span>
                )
              )}
            </div>
            <p className="text-xs text-inkMuted">
              Precio e inventario exclusivamente de demostración. SKU seleccionado:{" "}
              <span className="font-mono font-semibold text-ink">
                {selectedVariant?.sku}
              </span>
            </p>
          </div>

          {/* Selector de variantes */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">
                Variante disponible: {selectedVariant?.title}
              </p>
              {selectedVariant?.size ? (
                <span className="px-2 py-0.5 rounded bg-sand border border-sandBorder text-xs font-medium text-ink">
                  Talla: {selectedVariant.size}
                </span>
              ) : null}
              {selectedVariant?.audience ? (
                <span className="px-2 py-0.5 rounded bg-sand border border-sandBorder text-xs font-medium text-ink">
                  Línea: {selectedVariant.audience}
                </span>
              ) : null}
              {selectedVariant?.color ? (
                <span className="px-2 py-0.5 rounded bg-sand border border-sandBorder text-xs font-medium text-ink">
                  Color: {selectedVariant.color}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2.5">
              {product.variants.map((v) => {
                const isSelected = selectedVariant?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`min-h-[44px] px-4 rounded-md border text-sm font-medium transition-colors ${
                      isSelected
                        ? "bg-ink text-ivory border-ink"
                        : "bg-white text-ink border-sandBorder hover:bg-sand"
                    }`}
                  >
                    {v.title} ({v.inventory_qty} uds.)
                  </button>
                );
              })}
            </div>
          </div>

          {/* Especificaciones reales */}
          <dl className="grid grid-cols-2 gap-3 text-sm border-y border-sandBorder py-4">
            <div>
              <dt className="text-xs text-inkMuted">Material</dt>
              <dd className="font-medium text-ink mt-0.5">{product.material}</dd>
            </div>
            <div>
              <dt className="text-xs text-inkMuted">Disponibilidad simulada</dt>
              <dd className="font-medium text-ink mt-0.5">
                {selectedVariant && selectedVariant.inventory_qty > 0
                  ? `${selectedVariant.inventory_qty} unidades en bodega demo`
                  : "Agotado en entorno demo"}
              </dd>
            </div>
          </dl>

          {/* Cantidad y acciones */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <label htmlFor="qty-input" className="text-sm font-medium text-ink">
                Cantidad:
              </label>
              <div className="inline-flex items-center border border-sandBorder rounded-md bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="min-w-[44px] min-h-[44px] text-lg font-medium text-ink hover:bg-sand"
                  aria-label="Disminuir cantidad"
                >
                  -
                </button>
                <input
                  id="qty-input"
                  type="number"
                  min={1}
                  max={selectedVariant?.inventory_qty || 10}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-14 text-center text-sm font-semibold text-ink bg-transparent"
                />
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(selectedVariant?.inventory_qty || 10, q + 1)
                    )
                  }
                  className="min-w-[44px] min-h-[44px] text-lg font-medium text-ink hover:bg-sand"
                  aria-label="Aumentar cantidad"
                >
                  +
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleAdd}
                disabled={
                  adding ||
                  !selectedVariant ||
                  selectedVariant.inventory_qty <= 0
                }
                className="flex-1 min-h-[48px] px-6 rounded-md bg-ink text-ivory text-base font-medium hover:bg-inkMuted disabled:opacity-50"
              >
                {adding ? "Agregando a Medusa..." : "Agregar al carrito"}
              </button>
              <Link
                href={`/whatsapp?producto=${encodeURIComponent(product.title)}`}
                className="flex-1 min-h-[48px] px-6 inline-flex items-center justify-center rounded-md bg-gold text-white text-base font-medium hover:bg-goldDark"
              >
                Consultar por WhatsApp AI
              </Link>
            </div>

            {feedback && (
              <div
                role="status"
                className="p-3.5 rounded-md bg-sand border border-gold text-sm text-ink flex items-center justify-between gap-3"
              >
                <span>{feedback}</span>
                <Link
                  href="/carrito"
                  className="font-semibold text-goldDark hover:underline whitespace-nowrap"
                >
                  Ir al carrito
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reseñas verificadas de clientes */}
      <section className="mt-12 pt-8 border-t border-sandBorder grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
              Reseñas de clientes
            </h2>
            <span className="px-3 py-1 rounded bg-sand border border-sandBorder text-xs font-bold text-ink">
              Calificación promedio: {avgRating} / 5 ({reviews.length})
            </span>
          </div>

          {reviews.length === 0 ? (
            <p className="text-sm text-inkMuted">
              Sé la primera persona en calificar este producto.
            </p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-lg bg-white border border-sandBorder space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink">{rev.author_name}</span>
                    <span className="font-bold text-goldDark">
                      {"★".repeat(rev.rating)}{"☆".repeat(5 - rev.rating)}
                    </span>
                  </div>
                  <p className="text-sm text-inkMuted">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handlePostReview}
          className="lg:col-span-5 bg-white border border-sandBorder rounded-lg p-5 space-y-3"
        >
          <h3 className="font-serif text-xl font-semibold text-ink">
            Escribir una reseña
          </h3>
          <div>
            <label htmlFor="rev-name" className="block text-xs font-semibold text-ink mb-1">
              Tu nombre
            </label>
            <input
              id="rev-name"
              type="text"
              required
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              placeholder="Ej: Mariana P."
              className="aura-input"
            />
          </div>
          <div>
            <label htmlFor="rev-rating" className="block text-xs font-semibold text-ink mb-1">
              Calificación (1 a 5 estrellas)
            </label>
            <select
              id="rev-rating"
              value={revRating}
              onChange={(e) => setRevRating(Number(e.target.value))}
              className="aura-input"
            >
              <option value={5}>5 estrellas - Excelente</option>
              <option value={4}>4 estrellas - Muy bueno</option>
              <option value={3}>3 estrellas - Bueno</option>
              <option value={2}>2 estrellas - Regular</option>
              <option value={1}>1 estrella - Por mejorar</option>
            </select>
          </div>
          <div>
            <label htmlFor="rev-comment" className="block text-xs font-semibold text-ink mb-1">
              Tu experiencia con la pieza
            </label>
            <textarea
              id="rev-comment"
              rows={3}
              required
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Cuéntanos sobre el material, empaque o tiempo de entrega..."
              className="aura-input"
            />
          </div>
          {reviewFeedback && (
            <p className="text-xs font-medium text-goldDark" role="status">
              {reviewFeedback}
            </p>
          )}
          <button
            type="submit"
            disabled={submittingReview}
            className="w-full min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
          >
            {submittingReview ? "Publicando..." : "Publicar reseña"}
          </button>
        </form>
      </section>
    </div>
  );
}
