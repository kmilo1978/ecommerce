"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  createOrAddCart,
  DemoPromotion,
  formatCop,
  MEDUSA_BACKEND_URL,
  resolveImageUrl,
  RichProduct,
  sendAbandonedHeartbeat,
} from "@/lib/medusa";

type AbandonedCartItem = {
  cart_id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  status: string;
  recovery_promo_code: string | null;
  recovery_message: string | null;
  recovery_url: string;
  items_count: number;
  items: { title: string; variant_title: string; quantity: number; unit_price: number }[];
  subtotal: number;
  discount_total: number;
  total: number;
  updated_at: string;
};

type OverviewData = {
  metrics: {
    products_count: number;
    variants_count: number;
    simulated_stock_total: number;
    orders_count: number;
    orders_total_cop: number;
    leads_count: number;
    conversations_turns: number;
  };
  integrations: {
    medusa_admin_url: string;
    google_sheets_configured: boolean;
    google_spreadsheet_id: string | null;
    whatsapp_live_configured: boolean;
    lety_tools_schema_url: string;
  };
  products: RichProduct[];
  orders: {
    id: string;
    display_id: number;
    status: string;
    email: string;
    total: number;
    created_at: string;
  }[];
  leads: {
    id: string;
    name: string;
    phone: string;
    email: string;
    interest: string;
    source: string;
    created_at: string;
  }[];
  conversations: {
    id: number;
    session_id: string;
    role: string;
    message: string;
    intent: string | null;
    created_at: string;
  }[];
};

type AdminTab =
  | "catalog"
  | "promotions"
  | "abandoned"
  | "orders"
  | "chats"
  | "sync";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<AdminTab>("catalog");
  const [data, setData] = useState<OverviewData | null>(null);
  const [promotions, setPromotions] = useState<DemoPromotion[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingDraft, setEditingDraft] = useState<
    Record<string, { priceCop: string; inventoryQty: string; imageUrl: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Estado formulario de promociones
  const [promoCode, setPromoCode] = useState("");
  const [promoType, setPromoType] = useState<"percentage" | "fixed">("percentage");
  const [promoValue, setPromoValue] = useState("15");
  const [promoTitle, setPromoTitle] = useState("");
  const [creatingPromo, setCreatingPromo] = useState(false);

  // Estado recuperación de carritos abandonados
  const [selectedRecoveryPromo, setSelectedRecoveryPromo] = useState<
    Record<string, string>
  >({});
  const [recoveringId, setRecoveringId] = useState<string | null>(null);
  const [recoveryPreview, setRecoveryPreview] = useState<string | null>(null);

  const [csvText, setCsvText] = useState("");
  const [syncResult, setSyncResult] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, prRes, abRes] = await Promise.all([
        fetch(`${MEDUSA_BACKEND_URL}/admin-demo/overview`, { cache: "no-store" }),
        fetch(`${MEDUSA_BACKEND_URL}/admin-demo/promotions`, { cache: "no-store" }),
        fetch(`${MEDUSA_BACKEND_URL}/admin-demo/abandoned-carts`, { cache: "no-store" }),
      ]);
      if (!ovRes.ok) {
        throw new Error(`Error consultando panel (${ovRes.status})`);
      }
      const json: OverviewData = await ovRes.json();
      setData(json);

      if (prRes.ok) {
        const pJson = await prRes.json();
        setPromotions(pJson.promotions || []);
      }
      if (abRes.ok) {
        const aJson = await abRes.json();
        setAbandonedCarts(aJson.abandoned_carts || []);
      }

      const drafts: Record<
        string,
        { priceCop: string; inventoryQty: string; imageUrl: string }
      > = {};
      for (const p of json.products) {
        for (const v of p.variants) {
          drafts[v.id] = {
            priceCop: String(v.price_cop),
            inventoryQty: String(v.inventory_qty),
            imageUrl: p.images[0] || "",
          };
        }
      }
      setEditingDraft(drafts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos conectar con el backend Medusa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveVariant = async (productId: string, variantId: string) => {
    const draft = editingDraft[variantId];
    if (!draft) return;
    setSavingId(variantId);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${productId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variant_id: variantId,
            price_cop: Number(draft.priceCop),
            inventory_qty: Number(draft.inventoryQty),
            image_url: draft.imageUrl || undefined,
          }),
        }
      );
      if (!res.ok) throw new Error("No fue posible guardar en Medusa.");
      setStatusMsg(
        "Cambio guardado en Medusa PostgreSQL. Tanto la tienda como el agente WhatsApp ya reflejan el nuevo valor."
      );
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error actualizando producto."
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCode.trim()) return;
    setCreatingPromo(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/promotions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: promoCode,
          discount_type: promoType,
          value: Number(promoValue),
          title: promoTitle || undefined,
          is_featured_in_cart: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error creando promoción.");
      }
      setPromoCode("");
      setPromoTitle("");
      setStatusMsg(
        `Promoción ${json.promotion.code} creada en Medusa. Ya puede ejecutarse en el carrito web y desde WhatsApp.`
      );
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error creando promoción."
      );
    } finally {
      setCreatingPromo(false);
    }
  };

  const handleTogglePromo = async (promo: DemoPromotion) => {
    const nextStatus = promo.status === "active" ? "inactive" : "active";
    await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/promotions/${promo.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadOverview();
  };

  const handleDeletePromo = async (id: string) => {
    await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/promotions/${id}`, {
      method: "DELETE",
    });
    await loadOverview();
  };

  const handleTriggerRecovery = async (cartItem: AbandonedCartItem) => {
    setRecoveringId(cartItem.cart_id);
    setRecoveryPreview(null);
    try {
      const chosenPromo =
        selectedRecoveryPromo[cartItem.cart_id] ||
        promotions.find((p) => p.status === "active")?.code ||
        "";
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/abandoned-carts/recover`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cart_id: cartItem.cart_id,
            promo_code: chosenPromo || undefined,
            customer_name: cartItem.customer_name,
            customer_phone: cartItem.customer_phone,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error generando recuperación.");
      }
      setRecoveryPreview(json.recovery.whatsapp_message);
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error en recuperación."
      );
    } finally {
      setRecoveringId(null);
    }
  };

  const handleCreateSampleAbandoned = async () => {
    const firstProd = data?.products[0];
    const firstVar = firstProd?.variants[0];
    if (!firstVar) return;
    const cart = await createOrAddCart({ variantId: firstVar.id, quantity: 1 });
    await sendAbandonedHeartbeat({
      cartId: cart.id,
      customerName: "Cliente Demo",
      customerPhone: "+57 300 555 0199",
    });
    setStatusMsg(`Carrito abandonado de prueba creado: ${cart.id}`);
    await loadOverview();
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setSyncResult(null);
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/import-csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv_text: csvText }),
    });
    const json = await res.json();
    setSyncResult(JSON.stringify(json, null, 2));
    await loadOverview();
  };

  const handleSheetsSync = async () => {
    setSyncResult(null);
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/sheets-sync`, {
      method: "POST",
    });
    const json = await res.json();
    setSyncResult(JSON.stringify(json, null, 2));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
            Panel administrativo Aura Jewelry
          </h1>
          <p className="mt-2 text-sm text-inkMuted max-w-2xl">
            Edita precios e inventarios en Medusa, crea promociones ejecutables en el carrito, recupera carritos abandonados y sincroniza Excel o Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={data?.integrations.medusa_admin_url || "http://localhost:9000/app"}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] px-4 inline-flex items-center rounded-md bg-ink text-ivory text-sm font-medium hover:bg-inkMuted"
          >
            Abrir Medusa Admin Nativo
          </a>
          <a
            href={`${MEDUSA_BACKEND_URL}/admin-demo/export?format=xlsx`}
            className="min-h-[44px] px-4 inline-flex items-center rounded-md bg-gold text-white text-sm font-medium hover:bg-goldDark"
          >
            Descargar Excel (.xlsx)
          </a>
          <a
            href={`${MEDUSA_BACKEND_URL}/admin-demo/export?format=csv`}
            className="min-h-[44px] px-4 inline-flex items-center rounded-md border border-sandBorder bg-white text-sm font-medium text-ink hover:bg-sand"
          >
            Descargar CSV
          </a>
        </div>
      </div>

      {/* Métricas reales de demostración */}
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-sandBorder rounded-lg p-4">
            <p className="text-xs text-inkMuted">Catálogo en Medusa (Demo)</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {data.metrics.products_count} piezas / {data.metrics.variants_count} SKUs
            </p>
          </div>
          <div className="bg-white border border-sandBorder rounded-lg p-4">
            <p className="text-xs text-inkMuted">Promociones y abandonados</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {promotions.filter((p) => p.status === "active").length} cupones · {abandonedCarts.length} carritos
            </p>
          </div>
          <div className="bg-white border border-sandBorder rounded-lg p-4">
            <p className="text-xs text-inkMuted">Pedidos de prueba</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {data.metrics.orders_count} ({formatCop(data.metrics.orders_total_cop)})
            </p>
          </div>
          <div className="bg-white border border-sandBorder rounded-lg p-4">
            <p className="text-xs text-inkMuted">Turnos chat y leads</p>
            <p className="text-2xl font-bold text-ink mt-1">
              {data.metrics.conversations_turns} msgs · {data.metrics.leads_count} leads
            </p>
          </div>
        </div>
      )}

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-sandBorder pb-3" role="tablist">
        {(
          [
            ["catalog", "Productos e inventario"],
            ["promotions", "Promociones y cupones"],
            ["abandoned", "Carritos abandonados"],
            ["orders", "Pedidos y leads"],
            ["chats", "Conversaciones WhatsApp"],
            ["sync", "CSV y Google Sheets"],
          ] as [AdminTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`min-h-[44px] px-4 rounded-md text-sm font-medium ${
              tab === id
                ? "bg-ink text-ivory"
                : "bg-white border border-sandBorder text-ink hover:bg-sand"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <p className="text-sm text-inkMuted" role="status">
          Cargando datos administrativos desde Medusa...
        </p>
      )}

      {error && (
        <div role="alert" className="p-4 rounded-lg border border-red-300 bg-red-50 flex justify-between items-center">
          <p className="text-sm text-ink">{error}</p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-medium"
          >
            Reintentar
          </button>
        </div>
      )}

      {statusMsg && (
        <div role="status" className="p-4 rounded-lg bg-sand border border-gold text-sm text-ink">
          {statusMsg}
        </div>
      )}

      {/* Pestaña Catálogo */}
      {!loading && !error && data && tab === "catalog" && (
        <div className="overflow-x-auto bg-white border border-sandBorder rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-ivory border-b border-sandBorder text-xs text-inkMuted">
                <th className="p-3 font-semibold">Pieza</th>
                <th className="p-3 font-semibold">SKU / Variante</th>
                <th className="p-3 font-semibold">Precio COP (Demo)</th>
                <th className="p-3 font-semibold">Inventario simulado</th>
                <th className="p-3 font-semibold">URL imagen principal</th>
                <th className="p-3 font-semibold">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sandBorder">
              {data.products.flatMap((p) =>
                p.variants.map((v) => {
                  const draft = editingDraft[v.id] || {
                    priceCop: String(v.price_cop),
                    inventoryQty: String(v.inventory_qty),
                    imageUrl: p.images[0] || "",
                  };
                  return (
                    <tr key={v.id} className="align-middle">
                      <td className="p-3">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <img
                            src={resolveImageUrl(p.images[0] || p.thumbnail)}
                            alt={p.title}
                            className="w-12 h-12 rounded object-cover border border-sandBorder shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-ink">{p.title}</p>
                            <p className="text-xs text-inkMuted">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <p className="font-mono text-xs font-semibold text-ink">
                          {v.sku}
                        </p>
                        <p className="text-xs text-inkMuted">{v.title}</p>
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          aria-label={`Precio COP de ${p.title} ${v.title}`}
                          value={draft.priceCop}
                          onChange={(e) =>
                            setEditingDraft((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, priceCop: e.target.value },
                            }))
                          }
                          className="aura-input w-32"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="number"
                          aria-label={`Inventario de ${p.title} ${v.title}`}
                          value={draft.inventoryQty}
                          onChange={(e) =>
                            setEditingDraft((prev) => ({
                              ...prev,
                              [v.id]: {
                                ...draft,
                                inventoryQty: e.target.value,
                              },
                            }))
                          }
                          className="aura-input w-24"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          aria-label={`URL imagen de ${p.title}`}
                          value={draft.imageUrl}
                          onChange={(e) =>
                            setEditingDraft((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, imageUrl: e.target.value },
                            }))
                          }
                          className="aura-input min-w-[210px] text-xs"
                        />
                      </td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={savingId === v.id}
                          onClick={() => void handleSaveVariant(p.id, v.id)}
                          className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50 whitespace-nowrap"
                        >
                          {savingId === v.id ? "Guardando..." : "Guardar"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Pestaña Promociones y Cupones */}
      {!loading && !error && tab === "promotions" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreatePromotion}
            className="lg:col-span-5 bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Crear promoción en Medusa
            </h2>
            <p className="text-xs text-inkMuted">
              Los cupones creados aquí se almacenan en el módulo nativo de Promociones de Medusa y se pueden aplicar directamente en el carrito web o desde WhatsApp.
            </p>

            <div>
              <label htmlFor="new-promo-code" className="block text-xs font-semibold text-ink mb-1">
                Código del cupón
              </label>
              <input
                id="new-promo-code"
                type="text"
                required
                placeholder="Ej. AURA15"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="aura-input uppercase font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-promo-type" className="block text-xs font-semibold text-ink mb-1">
                  Tipo de descuento
                </label>
                <select
                  id="new-promo-type"
                  value={promoType}
                  onChange={(e) =>
                    setPromoType(e.target.value as "percentage" | "fixed")
                  }
                  className="aura-input"
                >
                  <option value="percentage">Porcentaje (%)</option>
                  <option value="fixed">Valor fijo (COP)</option>
                </select>
              </div>
              <div>
                <label htmlFor="new-promo-val" className="block text-xs font-semibold text-ink mb-1">
                  Valor ({promoType === "percentage" ? "%" : "COP"})
                </label>
                <input
                  id="new-promo-val"
                  type="number"
                  min={1}
                  max={promoType === "percentage" ? 90 : 1000000}
                  required
                  value={promoValue}
                  onChange={(e) => setPromoValue(e.target.value)}
                  className="aura-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="new-promo-title" className="block text-xs font-semibold text-ink mb-1">
                Descripción visible (opcional)
              </label>
              <input
                id="new-promo-title"
                type="text"
                placeholder="Ej. 15% por lanzamiento colección oro"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                className="aura-input"
              />
            </div>

            <button
              type="submit"
              disabled={creatingPromo}
              className="w-full min-h-[44px] rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {creatingPromo ? "Creando promoción..." : "Crear promoción activa"}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Promociones registradas ({promotions.length})
            </h2>
            {promotions.length === 0 ? (
              <p className="text-sm text-inkMuted">
                Aún no hay cupones creados. Crea uno en el formulario izquierdo (por ejemplo `AURA15`) para probarlo en el carrito.
              </p>
            ) : (
              <div className="space-y-3">
                {promotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="p-3.5 rounded-md border border-sandBorder bg-ivory flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sm text-ink">
                          {promo.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-semibold ${
                            promo.status === "active"
                              ? "bg-goldLight text-ink"
                              : "bg-sand text-inkMuted"
                          }`}
                        >
                          {promo.status === "active" ? "Activa" : "Inactiva"}
                        </span>
                      </div>
                      <p className="text-xs text-inkMuted mt-1">
                        {promo.title} ·{" "}
                        {promo.discount_type === "percentage"
                          ? `${promo.value}% de descuento`
                          : `${formatCop(promo.value)} de descuento`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleTogglePromo(promo)}
                        className="min-h-[44px] px-3 rounded-md border border-sandBorder bg-white text-xs font-semibold text-ink hover:bg-sand"
                      >
                        {promo.status === "active" ? "Pausar" : "Activar"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeletePromo(promo.id)}
                        className="min-h-[44px] px-3 rounded-md border border-red-200 bg-white text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pestaña Carritos Abandonados */}
      {!loading && !error && tab === "abandoned" && (
        <div className="space-y-5">
          <div className="bg-white border border-sandBorder rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Recuperación de carritos abandonados
              </h2>
              <p className="text-xs text-inkMuted mt-1">
                Lista todos los carritos con artículos sin finalizar en Medusa y genera mensajes de recuperación por WhatsApp con enlace directo y cupón opcional.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCreateSampleAbandoned()}
              className="min-h-[44px] px-4 rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark shrink-0"
            >
              Simular carrito abandonado
            </button>
          </div>

          {recoveryPreview && (
            <div
              role="status"
              className="p-4 rounded-lg bg-sand border border-gold space-y-1 text-sm text-ink"
            >
              <p className="font-semibold">
                Mensaje de recuperación enviado a cola WhatsApp / Lety.ai:
              </p>
              <p className="text-xs sm:text-sm">{recoveryPreview}</p>
            </div>
          )}

          {abandonedCarts.length === 0 ? (
            <div className="bg-white border border-sandBorder rounded-lg p-8 text-center space-y-3">
              <p className="text-sm text-inkMuted">
                No hay carritos abandonados pendientes en este momento. Agrega una pieza en la tienda sin pagar o haz clic en &ldquo;Simular carrito abandonado&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {abandonedCarts.map((c) => {
                const chosenPromo =
                  selectedRecoveryPromo[c.cart_id] ??
                  promotions.find((p) => p.status === "active")?.code ??
                  "";
                return (
                  <div
                    key={c.cart_id}
                    className="bg-white border border-sandBorder rounded-lg p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink text-sm">
                          {c.customer_name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-sand text-xs font-semibold text-ink">
                          {c.status === "contacted"
                            ? "Contactado por WhatsApp"
                            : "Abandonado"}
                        </span>
                        <span className="font-mono text-xs text-inkMuted">
                          {c.cart_id}
                        </span>
                      </div>
                      <p className="text-xs text-inkMuted">
                        {c.items
                          .map((i) => `${i.title} (${i.variant_title} x${i.quantity})`)
                          .join(", ")}{" "}
                        · Subtotal:{" "}
                        <span className="font-semibold text-ink">
                          {formatCop(c.subtotal)}
                        </span>
                      </p>
                      {(c.customer_phone || c.customer_email) && (
                        <p className="text-xs text-inkMuted">
                          Contacto: {c.customer_phone} {c.customer_email}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Cupón de recuperación para ${c.cart_id}`}
                        value={chosenPromo}
                        onChange={(e) =>
                          setSelectedRecoveryPromo((prev) => ({
                            ...prev,
                            [c.cart_id]: e.target.value,
                          }))
                        }
                        className="aura-input w-44 text-xs"
                      >
                        <option value="">Sin cupón extra</option>
                        {promotions
                          .filter((p) => p.status === "active")
                          .map((p) => (
                            <option key={p.id} value={p.code}>
                              Cupón {p.code}
                            </option>
                          ))}
                      </select>

                      <button
                        type="button"
                        disabled={recoveringId === c.cart_id}
                        onClick={() => void handleTriggerRecovery(c)}
                        className="min-h-[44px] px-4 rounded-md bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50"
                      >
                        {recoveringId === c.cart_id
                          ? "Generando..."
                          : "Enviar recuperación WhatsApp"}
                      </button>

                      <Link
                        href={`/carrito?recover_cart_id=${c.cart_id}${chosenPromo ? `&promo=${encodeURIComponent(chosenPromo)}` : ""}`}
                        className="min-h-[44px] px-3 inline-flex items-center rounded-md border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
                      >
                        Abrir como cliente
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Pestaña Pedidos y Leads */}
      {!loading && !error && data && tab === "orders" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Pedidos de prueba en Medusa
            </h2>
            {data.orders.length === 0 ? (
              <p className="text-sm text-inkMuted">
                Aún no hay pedidos completados. Prueba generando uno desde el Checkout o el Simulador de WhatsApp.
              </p>
            ) : (
              <ul className="divide-y divide-sandBorder text-sm">
                {data.orders.map((o) => (
                  <li key={o.id} className="py-3 flex justify-between gap-4">
                    <div>
                      <p className="font-semibold text-ink">
                        Pedido #{o.display_id} · {o.status}
                      </p>
                      <p className="text-xs text-inkMuted">{o.email}</p>
                    </div>
                    <span className="font-bold text-ink">
                      {formatCop(o.total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Leads comerciales capturados
            </h2>
            {data.leads.length === 0 ? (
              <p className="text-sm text-inkMuted">
                Aún no hay leads registrados. Se crean automáticamente al generar un pedido desde WhatsApp o llamar a <code className="font-mono">/agent/tools/create_lead</code>.
              </p>
            ) : (
              <ul className="divide-y divide-sandBorder text-sm">
                {data.leads.map((l) => (
                  <li key={l.id} className="py-3 space-y-1">
                    <p className="font-semibold text-ink">
                      {l.name} ({l.source})
                    </p>
                    <p className="text-xs text-inkMuted">
                      {l.interest} · {l.phone || l.email || "Sin contacto"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Pestaña Conversaciones */}
      {!loading && !error && data && tab === "chats" && (
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Historial reciente del simulador WhatsApp
          </h2>
          {data.conversations.length === 0 ? (
            <p className="text-sm text-inkMuted">
              No hay conversaciones registradas todavía. Abre la pestaña Asesor WhatsApp para probar un flujo completo.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {data.conversations.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded border border-sandBorder bg-ivory text-sm flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-semibold text-goldDark">
                      {c.role === "user" ? "Visitante" : "Agente Aura"} · Sesión {c.session_id}
                      {c.intent ? ` · Intent: ${c.intent}` : ""}
                    </p>
                    <p className="mt-1 text-ink whitespace-pre-line">{c.message}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Pestaña CSV y Google Sheets */}
      {!loading && !error && data && tab === "sync" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Importar actualización desde CSV
            </h2>
            <p className="text-xs text-inkMuted">
              Pega filas del CSV exportado (`SKU,Nombre,Precio COP,Inventario`) o selecciona un archivo `.csv` local para actualizar Medusa al instante.
            </p>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void file.text().then(setCsvText);
              }}
              className="block text-xs text-ink"
            />
            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={"SKU,Nombre,Precio COP,Inventario\nAURA-CHAINB-BLU-11,Pulsera 7 Chakras,169000,18"}
              className="aura-input font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => void handleImportCsv()}
              disabled={!csvText.trim()}
              className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              Aplicar importación en Medusa
            </button>
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Sincronización con Google Sheets (API oficial)
            </h2>
            <p className="text-xs text-inkMuted">
              Estado de credenciales en entorno:{" "}
              <span className="font-semibold text-ink">
                {data.integrations.google_sheets_configured
                  ? `Configurado (Spreadsheet ${data.integrations.google_spreadsheet_id})`
                  : "Pendiente de credenciales GOOGLE_SPREADSHEET_ID y GOOGLE_SERVICE_ACCOUNT_JSON"}
              </span>
            </p>
            <p className="text-xs text-inkMuted">
              Medusa conserva siempre el control transaccional de inventarios y pedidos. Al sincronizar, se envía la matriz completa de 15 columnas hacia la hoja oficial.
            </p>
            <button
              type="button"
              onClick={() => void handleSheetsSync()}
              className="min-h-[44px] px-5 rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark"
            >
              Ejecutar sincronización Google Sheets
            </button>

            {syncResult && (
              <pre className="p-3 rounded bg-ivory border border-sandBorder text-xs font-mono overflow-x-auto max-h-72">
                {syncResult}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
