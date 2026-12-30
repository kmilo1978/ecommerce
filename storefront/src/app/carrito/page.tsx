"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartContext";
import {
  calculateWholesalePrice,
  loadWholesaleConfig,
} from "@/lib/wholesalePricing";
import { ImageZoomModal } from "@/components/ImageZoomModal";
import {
  applyCartPromotion,
  DemoPromotion,
  fetchActivePromotions,
  fetchCartUpsell,
  formatCop,
  resolveImageUrl,
  RichProduct,
  sendAbandonedHeartbeat,
  UpsellItem,
} from "@/lib/medusa";

function CarritoInner() {
  const searchParams = useSearchParams();
  const recoverCartId = searchParams.get("recover_cart_id");
  const recoverPromo = searchParams.get("promo");

  const {
    cart,
    cartId,
    loading,
    error,
    addVariant,
    updateQuantity,
    applyPromoCode,
    removePromoCode,
    refreshCart,
    syncCartId,
  } = useCart();

  const [upsells, setUpsells] = useState<UpsellItem[]>([]);
  const [upsellMode, setUpsellMode] = useState<"manual" | "auto">("auto");
  const [availablePromos, setAvailablePromos] = useState<DemoPromotion[]>([]);
  const [promoInput, setPromoInput] = useState("");
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [promoErr, setPromoErr] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);

  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [savedContactMsg, setSavedContactMsg] = useState<string | null>(null);
  const [zoomProduct, setZoomProduct] = useState<RichProduct | null>(null);

  const loadExtras = useCallback(async (activeId: string | null) => {
    const [uRes, p] = await Promise.all([
      fetchCartUpsell(activeId),
      fetchActivePromotions(),
    ]);
    setUpsells(uRes.recommendations);
    setUpsellMode(uRes.mode_used);
    setAvailablePromos(p);
  }, []);

  useEffect(() => {
    const runRecovery = async () => {
      if (!recoverCartId) return;
      await syncCartId(recoverCartId);
      if (recoverPromo) {
        try {
          await applyCartPromotion(recoverCartId, recoverPromo, "add");
          await refreshCart(recoverCartId);
          setRecoveryNotice(
            `Recuperamos tu carrito guardado y aplicamos el cupón ${recoverPromo.toUpperCase()}.`
          );
        } catch {
          setRecoveryNotice("Recuperamos tu carrito guardado en Aura Jewelry.");
        }
      } else {
        setRecoveryNotice("Recuperamos tu carrito guardado en Aura Jewelry.");
      }
    };
    void runRecovery();
  }, [recoverCartId, recoverPromo, syncCartId, refreshCart]);

  const itemsSignature =
    cart?.items?.map((i) => `${i.variant_id}:${i.quantity}`).join(",") || "";

  useEffect(() => {
    void loadExtras(cartId);
  }, [cartId, itemsSignature, loadExtras]);

  const handleApplyCode = async (codeToApply: string) => {
    const clean = codeToApply.trim().toUpperCase();
    if (!clean || !cartId) return;
    setPromoErr(null);
    setPromoMsg(null);
    try {
      await applyPromoCode(clean);
      setPromoMsg(`Promoción ${clean} aplicada al carrito.`);
      setPromoInput("");
    } catch (err) {
      setPromoErr(
        err instanceof Error
          ? err.message
          : "No fue posible aplicar ese código."
      );
    }
  };

  const handleSaveForRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cartId) return;
    await sendAbandonedHeartbeat({
      cartId,
      customerName: contactName,
      customerPhone: contactPhone,
    });
    setSavedContactMsg(
      "Contacto guardado en este carrito. Ahora puedes probar la recuperación desde el Panel Admin."
    );
  };

  const appliedCodes = (cart?.promotions || [])
    .map((p) => p.code)
    .filter((c): c is string => Boolean(c));
  const discountCop = Number(cart?.discount_total || 0);
  const subtotalCop = Number(cart?.item_subtotal ?? cart?.subtotal ?? 0);
  const totalUnits = (cart?.items || []).reduce((sum, i) => sum + i.quantity, 0);
  const avgUnitPrice = totalUnits > 0 ? Math.round(subtotalCop / totalUnits) : 0;
  const wholesaleInfo = calculateWholesalePrice(
    avgUnitPrice,
    totalUnits,
    typeof window !== "undefined" ? loadWholesaleConfig() : undefined
  );
  const wholesaleDiscountCop = wholesaleInfo.savingsCop;
  const finalEstimated = Math.max(
    0,
    Number(subtotalCop - discountCop - wholesaleDiscountCop)
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="border-b border-sandBorder pb-5 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
            Tu carrito
          </h1>
          <p className="mt-2 text-sm text-inkMuted">
            Administra cantidades, aplica promociones creadas en el panel administrativo y descubre piezas complementarias.
          </p>
        </div>
        <Link
          href="/catalogo"
          className="min-h-[44px] inline-flex items-center text-sm font-semibold text-goldDark hover:underline"
        >
          Seguir explorando
        </Link>
      </div>

      {recoveryNotice && (
        <div
          role="status"
          className="mb-6 p-4 rounded-lg bg-sand border border-gold text-sm text-ink font-medium"
        >
          {recoveryNotice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-lg border border-red-300 bg-red-50 flex items-center justify-between gap-4"
        >
          <p className="text-sm text-ink">{error}</p>
          <button
            type="button"
            onClick={() => void refreshCart()}
            className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      {!cart || !cart.items?.length ? (
        <div className="bg-white border border-sandBorder rounded-lg p-10 text-center space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Tu carrito está vacío por ahora
          </h2>
          <p className="text-sm text-inkMuted max-w-md mx-auto">
            Agrega productos desde el catálogo para ver el resumen de tu pedido y descuentos por volumen.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Link
              href="/catalogo"
              className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-medium"
            >
              Ir al catálogo
            </Link>
            <Link
              href="/whatsapp"
              className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-gold text-white text-sm font-medium"
            >
              Armar pedido por WhatsApp AI
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Lista de artículos + guardar contacto para recuperación */}
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-4">
                {cart.items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-sandBorder rounded-lg p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4"
                  >
                    <img
                      src={resolveImageUrl(item.thumbnail)}
                      alt={item.title}
                      className="w-24 h-24 rounded-md object-cover border border-sandBorder bg-ivory shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <h2 className="font-serif text-xl font-semibold text-ink">
                        {item.title}
                      </h2>
                      <p className="text-xs text-inkMuted mt-0.5">
                        Variante: {item.variant_title || "Única"} · SKU:{" "}
                        {item.variant_sku || "N/D"}
                      </p>
                      <p className="text-sm font-bold text-ink mt-2">
                        {formatCop(item.unit_price)} c/u
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <div className="inline-flex items-center border border-sandBorder rounded-md bg-ivory">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            void updateQuantity(item.id, item.quantity - 1)
                          }
                          aria-label={`Disminuir cantidad de ${item.title}`}
                          className="min-w-[44px] min-h-[44px] text-base font-medium hover:bg-sand disabled:opacity-50"
                        >
                          -
                        </button>
                        <span className="w-10 text-center text-sm font-semibold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            void updateQuantity(item.id, item.quantity + 1)
                          }
                          aria-label={`Aumentar cantidad de ${item.title}`}
                          className="min-w-[44px] min-h-[44px] text-base font-medium hover:bg-sand disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void updateQuantity(item.id, 0)}
                        className="min-h-[44px] px-3 rounded-md border border-sandBorder text-xs font-medium text-inkMuted hover:text-ink hover:bg-sand"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Captura rápida para probar recuperación de carrito abandonado */}
              <form
                onSubmit={handleSaveForRecovery}
                className="bg-ivory border border-sandBorder rounded-lg p-4 space-y-3"
              >
                <p className="text-sm font-semibold text-ink">
                  ¿Deseas recibir este carrito en tu WhatsApp si terminas después?
                </p>
                <p className="text-xs text-inkMuted">
                  Registra tus datos de demostración para probar el flujo de recuperación desde el Panel Administrativo.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    placeholder="Tu nombre"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="aura-input text-sm"
                  />
                  <input
                    type="tel"
                    placeholder="+57 300 000 0000"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="aura-input text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-md border border-ink bg-white text-ink text-xs font-semibold hover:bg-sand"
                  >
                    Guardar carrito
                  </button>
                </div>
                {savedContactMsg && (
                  <p className="text-xs font-medium text-goldDark" role="status">
                    {savedContactMsg}
                  </p>
                )}
              </form>
            </div>

            {/* Resumen + Ejecución de promociones */}
            <aside className="lg:col-span-5">
              <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-5 sticky top-24">
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  Resumen y promociones
                </h2>

                {/* Código promocional */}
                <div className="space-y-2.5 border-t border-sandBorder pt-4">
                  <label
                    htmlFor="promo-code-input"
                    className="block text-xs font-semibold text-ink"
                  >
                    Código promocional
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="promo-code-input"
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Ej. AURA15"
                      className="aura-input flex-1 uppercase font-mono text-sm"
                    />
                    <button
                      type="button"
                      disabled={loading || !promoInput.trim()}
                      onClick={() => void handleApplyCode(promoInput)}
                      className="min-h-[44px] px-4 rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark disabled:opacity-50"
                    >
                      Aplicar
                    </button>
                  </div>

                  {availablePromos.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] font-medium text-inkMuted">
                        Promociones activas disponibles:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {availablePromos.map((promo) => {
                          const alreadyApplied = appliedCodes.includes(promo.code);
                          return (
                            <button
                              key={promo.id}
                              type="button"
                              disabled={loading || alreadyApplied}
                              onClick={() => void handleApplyCode(promo.code)}
                              className={`min-h-[36px] px-2.5 py-1 rounded border text-xs font-medium ${
                                alreadyApplied
                                  ? "bg-sand border-gold text-ink"
                                  : "bg-ivory border-sandBorder text-ink hover:bg-sand"
                              }`}
                            >
                              {promo.code} (
                              {promo.discount_type === "percentage"
                                ? `-${promo.value}%`
                                : `-${formatCop(promo.value)}`}
                              )
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {appliedCodes.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {appliedCodes.map((code) => (
                        <div
                          key={code}
                          className="flex items-center justify-between px-3 py-2 rounded bg-sand/70 border border-gold text-xs"
                        >
                          <span className="font-semibold text-ink">
                            Cupón activo: <span className="font-mono">{code}</span>
                          </span>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void removePromoCode(code)}
                            className="text-xs font-semibold text-goldDark hover:underline min-h-[32px] px-2"
                          >
                            Quitar
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {promoMsg && (
                    <p className="text-xs font-medium text-goldDark" role="status">
                      {promoMsg}
                    </p>
                  )}
                  {promoErr && (
                    <p className="text-xs font-medium text-red-700" role="alert">
                      {promoErr}
                    </p>
                  )}
                </div>

                {/* Totales */}
                <dl className="space-y-2 text-sm border-y border-sandBorder py-4">
                  <div className="flex justify-between">
                    <dt className="text-inkMuted">Subtotal productos ({totalUnits} uds.)</dt>
                    <dd className="font-semibold text-ink">
                      {formatCop(subtotalCop)}
                    </dd>
                  </div>
                  {wholesaleDiscountCop > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt className="font-medium">
                        Descuento mayorista ({wholesaleInfo.activeTier?.label}: -{wholesaleInfo.discountPct}%)
                      </dt>
                      <dd className="font-semibold">
                        - {formatCop(wholesaleDiscountCop)}
                      </dd>
                    </div>
                  )}
                  {wholesaleInfo.nextTier && wholesaleInfo.unitsToNextTier > 0 && (
                    <p className="text-[11px] text-inkMuted bg-ivory border border-sandBorder rounded px-2.5 py-1.5">
                      Agrega <strong>{wholesaleInfo.unitsToNextTier}</strong> unidad(es) más para desbloquear{" "}
                      <strong>-{wholesaleInfo.nextTier.discountPct}%</strong> mayorista.
                    </p>
                  )}
                  {discountCop > 0 && (
                    <div className="flex justify-between text-goldDark">
                      <dt className="font-medium">Descuento promoción</dt>
                      <dd className="font-semibold">
                        - {formatCop(discountCop)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-inkMuted">Envío estimado</dt>
                    <dd className="text-inkMuted">Calculado en checkout</dd>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-sandBorder text-base font-bold text-ink">
                    <dt>Total parcial</dt>
                    <dd>{formatCop(finalEstimated)}</dd>
                  </div>
                </dl>

                <p className="text-xs text-inkMuted">
                  El proceso de checkout utiliza el proveedor de pago de prueba (`pp_system_default`), sin cargos reales.
                </p>
                <Link
                  href={`/checkout?cart_id=${cart.id}`}
                  className="w-full min-h-[48px] inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted"
                >
                  Continuar al checkout de prueba
                </Link>
              </div>
            </aside>
          </div>

          {/* Sección de Upsell inteligente en el carrito */}
          {upsells.length > 0 && (
            <section
              aria-label="Piezas recomendadas para completar tu pedido"
              className="border-t border-sandBorder pt-10"
            >
              <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-ink">
                    Completa tu conjunto (Upsell sugerido)
                  </h2>
                  <p className="mt-1 text-sm text-inkMuted">
                    {upsellMode === "manual"
                      ? "Piezas seleccionadas manualmente desde el panel administrativo para esta categoría."
                      : "Recomendaciones seleccionadas automáticamente según la categoría y material de las piezas en tu carrito."}
                  </p>
                </div>
                <span className="self-start sm:self-auto px-2.5 py-1 rounded bg-sand text-xs font-semibold text-ink">
                  Modo {upsellMode === "manual" ? "Manual" : "Automático"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {upsells.map(({ product, reason }) => {
                  const targetVar =
                    product.variants.find((v) => v.inventory_qty > 0) ||
                    product.variants[0];
                  return (
                    <article
                      key={product.id}
                      className="bg-white border border-sandBorder rounded-lg overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-ivory overflow-hidden">
                        <img
                          src={resolveImageUrl(
                            product.images[0] || product.thumbnail
                          )}
                          alt={product.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setZoomProduct(product)}
                          aria-label={`Inspeccionar ${product.title} con lupa`}
                          className="absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] px-2.5 inline-flex items-center justify-center gap-1 rounded-md bg-white/95 border border-sandBorder text-xs font-semibold text-ink hover:bg-sand"
                        >
                          Lupa
                        </button>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold text-goldDark">
                            {reason}
                          </p>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
                            <Link
                              href={`/productos/${product.handle}`}
                              className="hover:underline"
                            >
                              {product.title}
                            </Link>
                          </h3>
                          <p className="text-xs text-inkMuted mt-0.5">
                            {product.material}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-2">
                          <span className="text-base font-bold text-ink">
                            {formatCop(targetVar?.price_cop)}
                          </span>
                          <button
                            type="button"
                            disabled={loading || !targetVar}
                            onClick={() =>
                              targetVar && void addVariant(targetVar.id, 1)
                            }
                            className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50"
                          >
                            Agregar al carrito
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {zoomProduct && (
        <ImageZoomModal
          open={Boolean(zoomProduct)}
          onClose={() => setZoomProduct(null)}
          product={zoomProduct}
        />
      )}
    </div>
  );
}

export default function CarritoPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-inkMuted">
          Cargando carrito de demostración...
        </div>
      }
    >
      <CarritoInner />
    </Suspense>
  );
}
