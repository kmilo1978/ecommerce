"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CustomerAccount,
  FlashSale,
  formatCop,
  MEDUSA_BACKEND_URL,
  ProductReview,
  RefundRequest,
  resolveImageUrl,
  RichProduct,
  ShippingZone,
  TeamAccount,
  TrackingPixelSettings,
  WhatsAppAlertLog,
  WhatsAppAlertSettings,
} from "@/lib/medusa";
import { AdminAgentHub } from "@/components/AdminAgentHub";

export type SuiteTabId =
  | "inventory"
  | "shipping"
  | "flash_sales"
  | "refunds"
  | "alerts"
  | "roles"
  | "pixels"
  | "reviews"
  | "agents_hub";

type OrderLite = {
  id: string;
  display_id: number;
  status: string;
  email: string;
  total: number;
  created_at: string;
};

type Props = {
  activeTab: SuiteTabId;
  products: RichProduct[];
  orders: OrderLite[];
  teamAccounts: TeamAccount[];
  activeViewAccountId: string;
  onSelectViewAccountId: (id: string) => void;
  onTeamUpdated: (team: TeamAccount[]) => void;
  onProductsChanged: () => Promise<void>;
  onStatusMessage: (msg: string) => void;
};

const EMPTY_ALERT_SETTINGS: WhatsAppAlertSettings = {
  admin_phone: "573001112233",
  on_new_order: true,
  on_low_stock: true,
  low_stock_threshold: 5,
  on_refund_request: true,
  on_abandoned_cart: false,
};

const EMPTY_PIXELS: TrackingPixelSettings = {
  meta_pixel_id: "",
  ga4_measurement_id: "",
  tiktok_pixel_id: "",
  gtm_container_id: "",
  track_view_content: true,
  track_add_to_cart: true,
  track_initiate_checkout: true,
  track_purchase: true,
  recent_events: [],
};

export function AdminSuiteModules({
  activeTab,
  products,
  orders,
  teamAccounts,
  activeViewAccountId,
  onSelectViewAccountId,
  onTeamUpdated,
  onProductsChanged,
  onStatusMessage,
}: Props) {
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [alertSettings, setAlertSettings] =
    useState<WhatsAppAlertSettings>(EMPTY_ALERT_SETTINGS);
  const [alertLogs, setAlertLogs] = useState<WhatsAppAlertLog[]>([]);
  const [pixels, setPixels] = useState<TrackingPixelSettings>(EMPTY_PIXELS);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [accounts, setAccounts] = useState<CustomerAccount[]>([]);
  const [suiteLoading, setSuiteLoading] = useState(false);

  // Inventario Avanzado state
  const [invFilterLowOnly, setInvFilterLowOnly] = useState(false);
  const [invSearch, setInvSearch] = useState("");
  const [invQtyDrafts, setInvQtyDrafts] = useState<Record<string, string>>({});
  const [savingInvId, setSavingInvId] = useState<string | null>(null);

  // Zonas de Envio draft
  const [zoneName, setZoneName] = useState("");
  const [zoneCities, setZoneCities] = useState("");
  const [zoneRate, setZoneRate] = useState("14000");
  const [zoneFreeAbove, setZoneFreeAbove] = useState("250000");
  const [zoneDays, setZoneDays] = useState("2 a 4 días hábiles");
  const [savingZone, setSavingZone] = useState(false);

  // Flash Sales draft
  const [flashTitle, setFlashTitle] = useState("Oferta Relámpago Aura");
  const [flashProductId, setFlashProductId] = useState("ALL");
  const [flashDiscountPct, setFlashDiscountPct] = useState("20");
  const [flashHours, setFlashHours] = useState("24");
  const [savingFlash, setSavingFlash] = useState(false);

  // Refund note drafts
  const [refundNoteDrafts, setRefundNoteDrafts] = useState<
    Record<string, string>
  >({});

  // Role & Vendor account draft
  const [roleName, setRoleName] = useState("");
  const [roleEmail, setRoleEmail] = useState("");
  const [roleType, setRoleType] = useState<
    "admin" | "vendor" | "editor" | "support"
  >("vendor");
  const [roleCommission, setRoleCommission] = useState("15");
  const [roleCategory, setRoleCategory] = useState("Pulseras");
  const [savingRole, setSavingRole] = useState(false);

  // Test WhatsApp Alert
  const [testAlertMsg, setTestAlertMsg] = useState("");
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [savingPixels, setSavingPixels] = useState(false);

  const loadSuiteData = useCallback(async () => {
    setSuiteLoading(true);
    try {
      const [zRes, fRes, refRes, alRes, rRes, pRes, revRes, accRes] =
        await Promise.all([
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/shipping-zones`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/flash-sales`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/refund-requests`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/whatsapp-alerts`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/roles`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/pixels`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/reviews`, {
            cache: "no-store",
          }),
          fetch(`${MEDUSA_BACKEND_URL}/admin-demo/accounts`, {
            cache: "no-store",
          }),
        ]);

      if (zRes.ok) {
        const j = await zRes.json();
        setZones(j.zones || []);
      }
      if (fRes.ok) {
        const j = await fRes.json();
        setFlashSales(j.flash_sales || []);
      }
      if (refRes.ok) {
        const j = await refRes.json();
        setRefunds(j.refund_requests || []);
      }
      if (alRes.ok) {
        const j = await alRes.json();
        if (j.settings) setAlertSettings(j.settings);
        setAlertLogs(j.alerts || []);
      }
      if (rRes.ok) {
        const j = await rRes.json();
        if (j.team) onTeamUpdated(j.team);
      }
      if (pRes.ok) {
        const j = await pRes.json();
        if (j.pixels) setPixels(j.pixels);
      }
      if (revRes.ok) {
        const j = await revRes.json();
        setReviews(j.reviews || []);
      }
      if (accRes.ok) {
        const j = await accRes.json();
        setAccounts(j.accounts || []);
      }
    } catch {
      // Mantiene estado previo si hay latencia de red local
    } finally {
      setSuiteLoading(false);
    }
  }, [onTeamUpdated]);

  useEffect(() => {
    void loadSuiteData();
  }, [loadSuiteData]);

  // Flatten variants para Inventario Avanzado
  const flatInventory = useMemo(() => {
    const rows: {
      product: RichProduct;
      variant: RichProduct["variants"][number];
    }[] = [];
    for (const p of products) {
      for (const v of p.variants) {
        rows.push({ product: p, variant: v });
      }
    }
    return rows;
  }, [products]);

  const lowThreshold = alertSettings.low_stock_threshold || 5;

  const inventoryStats = useMemo(() => {
    let totalUnits = 0;
    let valuationCop = 0;
    let lowCount = 0;
    let zeroCount = 0;
    for (const { variant } of flatInventory) {
      totalUnits += variant.inventory_qty;
      valuationCop += variant.inventory_qty * variant.price_cop;
      if (variant.inventory_qty <= lowThreshold) lowCount += 1;
      if (variant.inventory_qty <= 0) zeroCount += 1;
    }
    return { totalUnits, valuationCop, lowCount, zeroCount };
  }, [flatInventory, lowThreshold]);

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return flatInventory.filter(({ product, variant }) => {
      if (invFilterLowOnly && variant.inventory_qty > lowThreshold) {
        return false;
      }
      if (!q) return true;
      return (
        product.title.toLowerCase().includes(q) ||
        variant.sku.toLowerCase().includes(q) ||
        (variant.size || "").toLowerCase().includes(q) ||
        (variant.color || "").toLowerCase().includes(q) ||
        (variant.audience || "").toLowerCase().includes(q)
      );
    });
  }, [flatInventory, invFilterLowOnly, invSearch, lowThreshold]);

  const handleQuickStockSave = async (
    productId: string,
    variantId: string,
    newQty: number
  ) => {
    setSavingInvId(variantId);
    try {
      const safeQty = Math.max(0, Math.round(newQty));
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${productId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variant_id: variantId,
            inventory_qty: safeQty,
          }),
        }
      );
      if (!res.ok) throw new Error("No se pudo actualizar el stock.");
      onStatusMessage(
        `Inventario actualizado a ${safeQty} unidades.${
          safeQty <= lowThreshold
            ? " Se generó alerta automática de stock bajo en WhatsApp Alerts."
            : ""
        }`
      );
      await onProductsChanged();
      await loadSuiteData();
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error guardando stock."
      );
    } finally {
      setSavingInvId(null);
    }
  };

  // Zonas de envío CRUD
  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim() || !zoneCities.trim()) return;
    setSavingZone(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/shipping-zones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: zoneName.trim(),
          cities: zoneCities.trim(),
          rate_cop: Number(zoneRate) || 0,
          free_above_cop: Number(zoneFreeAbove) || 0,
          estimated_days: zoneDays.trim() || "2 a 4 días hábiles",
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error guardando zona de envío.");
      }
      setZones(json.zones || []);
      setZoneName("");
      setZoneCities("");
      onStatusMessage(
        "Zona de envío guardada. Ya se calcula automáticamente en el Checkout según la ciudad del cliente."
      );
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error creando zona."
      );
    } finally {
      setSavingZone(false);
    }
  };

  const handleToggleZone = async (z: ShippingZone) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/shipping-zones`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...z, is_active: !z.is_active }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setZones(json.zones || []);
      onStatusMessage(
        `Zona "${z.name}" ${!z.is_active ? "activada" : "pausada"}.`
      );
    }
  };

  const handleDeleteZone = async (id: string) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/shipping-zones`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setZones(json.zones || []);
      onStatusMessage("Zona de envío eliminada.");
    }
  };

  // Flash Sales CRUD
  const handleCreateFlashSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flashTitle.trim()) return;
    setSavingFlash(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/flash-sales`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: flashTitle.trim(),
          product_id: flashProductId || "ALL",
          discount_percent: Number(flashDiscountPct) || 15,
          duration_hours: Number(flashHours) || 24,
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error creando oferta Flash Sale.");
      }
      setFlashSales(json.flash_sales || []);
      onStatusMessage(
        "Oferta Flash Sale creada con reloj regresivo activo en la tienda."
      );
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error creando Flash Sale."
      );
    } finally {
      setSavingFlash(false);
    }
  };

  const handleDeleteFlashSale = async (id: string) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/flash-sales`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setFlashSales(json.flash_sales || []);
      onStatusMessage("Flash Sale eliminado.");
    }
  };

  // Refund resolution
  const handleUpdateRefundStatus = async (
    id: string,
    status: "pending" | "approved" | "rejected" | "refunded"
  ) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/refund-requests`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        status,
        admin_notes: refundNoteDrafts[id] ?? "",
      }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setRefunds(json.refund_requests || []);
      onStatusMessage(`Solicitud de devolución marcada como "${status}".`);
      await loadSuiteData();
    }
  };

  // WhatsApp Alerts config & test
  const handleSaveAlertSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAlerts(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/whatsapp-alerts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(alertSettings),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error("Error guardando alertas.");
      if (json.settings) setAlertSettings(json.settings);
      setAlertLogs(json.alerts || []);
      onStatusMessage("Configuración de Alertas WhatsApp guardada.");
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error guardando alertas."
      );
    } finally {
      setSavingAlerts(false);
    }
  };

  const handleSendTestAlert = async () => {
    setSavingAlerts(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/whatsapp-alerts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_test",
          test_message:
            testAlertMsg.trim() ||
            "Prueba en vivo: alerta operativa de Aura Jewelry conectada.",
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setAlertLogs(json.alerts || []);
        setTestAlertMsg("");
        onStatusMessage("Alerta de prueba registrada en la bitácora WhatsApp.");
      }
    } finally {
      setSavingAlerts(false);
    }
  };

  // Roles & Vendor
  const handleAddRoleMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim() || !roleEmail.trim()) return;
    setSavingRole(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roleName.trim(),
          email: roleEmail.trim(),
          role: roleType,
          commission_pct: Number(roleCommission) || 0,
          assigned_category: roleCategory.trim() || "Todas",
          is_active: true,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error guardando miembro del equipo.");
      }
      if (json.team) onTeamUpdated(json.team);
      setRoleName("");
      setRoleEmail("");
      onStatusMessage("Miembro de equipo / vendedor guardado.");
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error guardando rol."
      );
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (id: string) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/roles`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const json = await res.json();
    if (res.ok && json.ok && json.team) {
      onTeamUpdated(json.team);
      onStatusMessage("Cuenta de equipo eliminada.");
    }
  };

  // Tracking Pixels
  const handleSavePixels = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPixels(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/pixels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pixels),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error("Error guardando píxeles.");
      if (json.pixels) setPixels(json.pixels);
      onStatusMessage(
        "Píxeles guardados. Ya inyectamos tus scripts y registramos eventos reales del catálogo."
      );
    } catch (err) {
      onStatusMessage(
        err instanceof Error ? err.message : "Error guardando píxeles."
      );
    } finally {
      setSavingPixels(false);
    }
  };

  // Reviews moderation
  const handleModerateReview = async (
    id: string,
    status: "approved" | "pending" | "hidden"
  ) => {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/reviews`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    const json = await res.json();
    if (res.ok && json.ok) {
      setReviews(json.reviews || []);
      onStatusMessage(`Reseña actualizada a estado "${status}".`);
    }
  };

  // Vendor Dashboard metrics
  const activeVendorAccount =
    teamAccounts.find((t) => t.id === activeViewAccountId) || teamAccounts[0];

  const vendorScopedProducts = useMemo(() => {
    if (!activeVendorAccount || activeVendorAccount.assigned_category === "Todas") {
      return products;
    }
    const cat = activeVendorAccount.assigned_category.toLowerCase();
    const matched = products.filter((p) =>
      p.category.toLowerCase().includes(cat)
    );
    return matched.length ? matched : products;
  }, [activeVendorAccount, products]);

  const vendorRevenueTotal = useMemo(() => {
    return orders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
  }, [orders]);

  const vendorCommissionEarned = useMemo(() => {
    const pct = activeVendorAccount?.commission_pct || 0;
    return Math.round((vendorRevenueTotal * pct) / 100);
  }, [activeVendorAccount, vendorRevenueTotal]);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>(["Todas"]);
    for (const p of products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set);
  }, [products]);

  return (
    <div className="space-y-6">
      {suiteLoading && (
        <p className="text-xs text-inkMuted">
          Sincronizando módulos operativos...
        </p>
      )}

      {/* ======================================================= */}
      {/* TAB: INVENTARIO AVANZADO                                */}
      {/* ======================================================= */}
      {activeTab === "inventory" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-sandBorder rounded-lg p-4">
              <p className="text-xs text-inkMuted">Unidades totales en bodega</p>
              <p className="text-2xl font-bold text-ink mt-1">
                {inventoryStats.totalUnits} unds
              </p>
            </div>
            <div className="bg-white border border-sandBorder rounded-lg p-4">
              <p className="text-xs text-inkMuted">Valoración de inventario</p>
              <p className="text-2xl font-bold text-ink mt-1">
                {formatCop(inventoryStats.valuationCop)}
              </p>
            </div>
            <div className="bg-white border border-sandBorder rounded-lg p-4">
              <p className="text-xs text-inkMuted">
                Alertas stock bajo (≤ {lowThreshold})
              </p>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {inventoryStats.lowCount} variantes
              </p>
            </div>
            <div className="bg-white border border-sandBorder rounded-lg p-4">
              <p className="text-xs text-inkMuted">Agotados (0 unidades)</p>
              <p className="text-2xl font-bold text-red-700 mt-1">
                {inventoryStats.zeroCount} variantes
              </p>
            </div>
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div className="flex flex-wrap gap-2 items-center">
              <button
                type="button"
                onClick={() => setInvFilterLowOnly(false)}
                className={`min-h-[44px] px-4 rounded-md text-xs font-semibold border ${
                  !invFilterLowOnly
                    ? "bg-ink text-ivory border-ink"
                    : "bg-white text-ink border-sandBorder hover:bg-sand"
                }`}
              >
                Todas las variantes ({flatInventory.length})
              </button>
              <button
                type="button"
                onClick={() => setInvFilterLowOnly(true)}
                className={`min-h-[44px] px-4 rounded-md text-xs font-semibold border ${
                  invFilterLowOnly
                    ? "bg-amber-700 text-white border-amber-700"
                    : "bg-white text-ink border-sandBorder hover:bg-sand"
                }`}
              >
                Solo stock crítico ≤ {lowThreshold} ({inventoryStats.lowCount})
              </button>
            </div>
            <input
              type="search"
              value={invSearch}
              onChange={(e) => setInvSearch(e.target.value)}
              placeholder="Buscar por nombre, SKU, talla (Niños, Hombre, Mujer)..."
              aria-label="Buscar en inventario avanzado"
              className="aura-input sm:max-w-xs text-xs"
            />
          </div>

          <div className="overflow-x-auto bg-white border border-sandBorder rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-ivory border-b border-sandBorder text-xs text-inkMuted">
                  <th className="p-3 font-semibold">Producto y Línea</th>
                  <th className="p-3 font-semibold">SKU / Talla / Color</th>
                  <th className="p-3 font-semibold">Stock actual</th>
                  <th className="p-3 font-semibold">Valor en bodega</th>
                  <th className="p-3 font-semibold">Reposición rápida</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sandBorder">
                {filteredInventory.map(({ product, variant }) => {
                  const isLow = variant.inventory_qty <= lowThreshold;
                  const draftVal =
                    invQtyDrafts[variant.id] ?? String(variant.inventory_qty);
                  return (
                    <tr
                      key={variant.id}
                      className={isLow ? "bg-amber-50/60" : undefined}
                    >
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={resolveImageUrl(
                              product.images[0] || product.thumbnail
                            )}
                            alt={product.title}
                            className="w-10 h-10 rounded object-cover border border-sandBorder shrink-0"
                          />
                          <div>
                            <p className="font-semibold text-ink">
                              {product.title}
                            </p>
                            <p className="text-xs text-inkMuted">
                              {product.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-xs">
                        <p className="font-mono font-semibold text-ink">
                          {variant.sku}
                        </p>
                        <p className="text-inkMuted">
                          {[variant.audience, variant.size, variant.color]
                            .filter(Boolean)
                            .join(" · ") || variant.title}
                        </p>
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${
                            variant.inventory_qty <= 0
                              ? "bg-red-100 text-red-800"
                              : isLow
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {variant.inventory_qty} unds
                        </span>
                      </td>
                      <td className="p-3 text-xs font-semibold text-ink">
                        {formatCop(variant.inventory_qty * variant.price_cop)}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingInvId === variant.id}
                            onClick={() =>
                              void handleQuickStockSave(
                                product.id,
                                variant.id,
                                variant.inventory_qty + 5
                              )
                            }
                            className="min-h-[40px] px-3 rounded border border-sandBorder bg-white text-xs font-semibold text-ink hover:bg-sand disabled:opacity-50"
                          >
                            +5
                          </button>
                          <button
                            type="button"
                            disabled={savingInvId === variant.id}
                            onClick={() =>
                              void handleQuickStockSave(
                                product.id,
                                variant.id,
                                variant.inventory_qty + 10
                              )
                            }
                            className="min-h-[40px] px-3 rounded border border-sandBorder bg-white text-xs font-semibold text-ink hover:bg-sand disabled:opacity-50"
                          >
                            +10
                          </button>
                          <input
                            type="number"
                            aria-label={`Nuevo stock de ${variant.sku}`}
                            value={draftVal}
                            onChange={(e) =>
                              setInvQtyDrafts((prev) => ({
                                ...prev,
                                [variant.id]: e.target.value,
                              }))
                            }
                            className="aura-input w-20 text-xs"
                          />
                          <button
                            type="button"
                            disabled={savingInvId === variant.id}
                            onClick={() =>
                              void handleQuickStockSave(
                                product.id,
                                variant.id,
                                Number(draftVal)
                              )
                            }
                            className="min-h-[40px] px-3 rounded bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50"
                          >
                            {savingInvId === variant.id ? "..." : "Aplicar"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: ZONAS DE ENVIO (SHIPPING ZONES)                    */}
      {/* ======================================================= */}
      {activeTab === "shipping" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveZone}
            className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Nueva zona de envío
              </h2>
              <p className="text-xs text-inkMuted mt-1">
                Define tarifas de envío por ciudad o región en Colombia y el monto mínimo para envío gratis en el Checkout.
              </p>
            </div>
            <div>
              <label htmlFor="sz-name" className="block text-xs font-semibold mb-1">
                Nombre de la zona
              </label>
              <input
                id="sz-name"
                required
                placeholder="Ej: Costa Caribe (Barranquilla, Cartagena)"
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                className="aura-input"
              />
            </div>
            <div>
              <label htmlFor="sz-cities" className="block text-xs font-semibold mb-1">
                Ciudades cubiertas (separadas por coma)
              </label>
              <input
                id="sz-cities"
                required
                placeholder="Barranquilla, Cartagena, Santa Marta"
                value={zoneCities}
                onChange={(e) => setZoneCities(e.target.value)}
                className="aura-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sz-rate" className="block text-xs font-semibold mb-1">
                  Tarifa base (COP)
                </label>
                <input
                  id="sz-rate"
                  type="number"
                  required
                  value={zoneRate}
                  onChange={(e) => setZoneRate(e.target.value)}
                  className="aura-input"
                />
              </div>
              <div>
                <label htmlFor="sz-free" className="block text-xs font-semibold mb-1">
                  Gratis desde (COP)
                </label>
                <input
                  id="sz-free"
                  type="number"
                  value={zoneFreeAbove}
                  onChange={(e) => setZoneFreeAbove(e.target.value)}
                  className="aura-input"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sz-days" className="block text-xs font-semibold mb-1">
                Tiempo estimado de entrega
              </label>
              <input
                id="sz-days"
                value={zoneDays}
                onChange={(e) => setZoneDays(e.target.value)}
                className="aura-input"
              />
            </div>
            <button
              type="submit"
              disabled={savingZone}
              className="w-full min-h-[44px] rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
            >
              {savingZone ? "Guardando..." : "Guardar zona de envío"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Zonas configuradas ({zones.length})
            </h3>
            <div className="space-y-3">
              {zones.map((z) => (
                <div
                  key={z.id}
                  className="p-4 rounded-lg bg-ivory border border-sandBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-ink">{z.name}</p>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                          z.is_active
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-sand text-inkMuted"
                        }`}
                      >
                        {z.is_active ? "Activa" : "Pausada"}
                      </span>
                    </div>
                    <p className="text-xs text-inkMuted mt-1">
                      Ciudades: {z.cities}
                    </p>
                    <p className="text-xs font-medium text-ink mt-1">
                      Tarifa: {formatCop(z.rate_cop)} · Envío gratis desde{" "}
                      {formatCop(z.free_above_cop)} · {z.estimated_days}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleToggleZone(z)}
                      className="min-h-[40px] px-3 rounded border border-sandBorder bg-white text-xs font-semibold hover:bg-sand"
                    >
                      {z.is_active ? "Pausar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteZone(z.id)}
                      className="min-h-[40px] px-3 rounded border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: FLASH SALES                                        */}
      {/* ======================================================= */}
      {activeTab === "flash_sales" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateFlashSale}
            className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Crear oferta Flash Sale
              </h2>
              <p className="text-xs text-inkMuted mt-1">
                Activa descuentos con reloj de cuenta regresiva en el inicio, catálogo y ficha de producto.
              </p>
            </div>
            <div>
              <label htmlFor="fs-title" className="block text-xs font-semibold mb-1">
                Título del banner
              </label>
              <input
                id="fs-title"
                required
                value={flashTitle}
                onChange={(e) => setFlashTitle(e.target.value)}
                placeholder="Ej: Solo por 24 horas en Pulseras"
                className="aura-input"
              />
            </div>
            <div>
              <label htmlFor="fs-prod" className="block text-xs font-semibold mb-1">
                Aplica a
              </label>
              <select
                id="fs-prod"
                value={flashProductId}
                onChange={(e) => setFlashProductId(e.target.value)}
                className="aura-input"
              >
                <option value="ALL">Toda la tienda (Catálogo completo)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fs-pct" className="block text-xs font-semibold mb-1">
                  Descuento (%)
                </label>
                <input
                  id="fs-pct"
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={flashDiscountPct}
                  onChange={(e) => setFlashDiscountPct(e.target.value)}
                  className="aura-input"
                />
              </div>
              <div>
                <label htmlFor="fs-hrs" className="block text-xs font-semibold mb-1">
                  Duración (horas)
                </label>
                <input
                  id="fs-hrs"
                  type="number"
                  min={1}
                  max={720}
                  required
                  value={flashHours}
                  onChange={(e) => setFlashHours(e.target.value)}
                  className="aura-input"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingFlash}
              className="w-full min-h-[44px] rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {savingFlash ? "Creando..." : "Activar Flash Sale"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Campañas Flash Sale activas ({flashSales.length})
            </h3>
            {flashSales.length === 0 ? (
              <p className="text-sm text-inkMuted">
                No hay campañas relámpago creadas todavía. Crea una en el formulario de la izquierda.
              </p>
            ) : (
              <div className="space-y-3">
                {flashSales.map((fs) => {
                  const targetName =
                    fs.product_id === "ALL"
                      ? "Toda la tienda"
                      : products.find((p) => p.id === fs.product_id)?.title ||
                        fs.product_id;
                  return (
                    <div
                      key={fs.id}
                      className="p-4 rounded-lg bg-ivory border border-gold/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold text-ink">
                          {fs.title} ·{" "}
                          <span className="text-goldDark">
                            {fs.discount_percent}% DCTO
                          </span>
                        </p>
                        <p className="text-xs text-inkMuted mt-0.5">
                          Alcance: {targetName} · Finaliza:{" "}
                          {new Date(fs.ends_at).toLocaleString("es-CO")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFlashSale(fs.id)}
                        className="min-h-[40px] px-3 rounded border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50"
                      >
                        Finalizar y eliminar
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: DEVOLUCIONES (REFUND REQUESTS)                     */}
      {/* ======================================================= */}
      {activeTab === "refunds" && (
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Gestión de Devoluciones y Reembolsos
            </h2>
            <p className="text-xs text-inkMuted mt-1">
              Los clientes solicitan devoluciones desde /cuenta. Cada cambio aquí notifica por WhatsApp Alerts si está activado.
            </p>
          </div>
          {refunds.length === 0 ? (
            <p className="text-sm text-inkMuted">
              Aún no hay solicitudes de devolución registradas. Puedes crear una prueba desde la página &quot;Mi Cuenta&quot;.
            </p>
          ) : (
            <div className="space-y-4">
              {refunds.map((rf) => (
                <div
                  key={rf.id}
                  className="p-4 rounded-lg bg-ivory border border-sandBorder space-y-3"
                >
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <p className="font-semibold text-ink">
                        Pedido {rf.display_id ? `#${rf.display_id}` : rf.order_id} ·{" "}
                        {formatCop(rf.amount_cop)}
                      </p>
                      <p className="text-xs text-inkMuted">
                        Cliente: {rf.customer_email || "Sin correo"} · Fecha:{" "}
                        {new Date(rf.created_at).toLocaleString("es-CO")}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-sandBorder uppercase">
                      {rf.status}
                    </span>
                  </div>
                  <p className="text-sm text-ink bg-white p-3 rounded border border-sandBorder">
                    Motivo: {rf.reason}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <input
                      type="text"
                      placeholder="Nota interna o respuesta para el cliente..."
                      value={refundNoteDrafts[rf.id] ?? rf.admin_notes ?? ""}
                      onChange={(e) =>
                        setRefundNoteDrafts((prev) => ({
                          ...prev,
                          [rf.id]: e.target.value,
                        }))
                      }
                      className="aura-input flex-1 text-xs"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleUpdateRefundStatus(rf.id, "approved")}
                        className="min-h-[40px] px-3 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        Aprobar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateRefundStatus(rf.id, "refunded")}
                        className="min-h-[40px] px-3 rounded bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted"
                      >
                        Marcar reembolsado
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateRefundStatus(rf.id, "rejected")}
                        className="min-h-[40px] px-3 rounded border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50"
                      >
                        Rechazar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: ALERTAS WHATSAPP (WHATSAPP ALERTS)                 */}
      {/* ======================================================= */}
      {activeTab === "alerts" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveAlertSettings}
            className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Alertas automáticas WhatsApp
              </h2>
              <p className="text-xs text-inkMuted mt-1">
                El sistema registra notificaciones automáticas al administrador cuando ocurre un evento clave.
              </p>
            </div>
            <div>
              <label htmlFor="wa-phone" className="block text-xs font-semibold mb-1">
                WhatsApp administrador (con indicativo país)
              </label>
              <input
                id="wa-phone"
                required
                value={alertSettings.admin_phone}
                onChange={(e) =>
                  setAlertSettings((p) => ({ ...p, admin_phone: e.target.value }))
                }
                placeholder="573001112233"
                className="aura-input font-mono"
              />
            </div>
            <div>
              <label htmlFor="wa-thresh" className="block text-xs font-semibold mb-1">
                Umbral alerta stock bajo (unidades)
              </label>
              <input
                id="wa-thresh"
                type="number"
                min={1}
                value={alertSettings.low_stock_threshold}
                onChange={(e) =>
                  setAlertSettings((p) => ({
                    ...p,
                    low_stock_threshold: Number(e.target.value) || 5,
                  }))
                }
                className="aura-input"
              />
            </div>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertSettings.on_new_order}
                  onChange={(e) =>
                    setAlertSettings((p) => ({
                      ...p,
                      on_new_order: e.target.checked,
                    }))
                  }
                />
                Avisar en cada pedido nuevo
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertSettings.on_low_stock}
                  onChange={(e) =>
                    setAlertSettings((p) => ({
                      ...p,
                      on_low_stock: e.target.checked,
                    }))
                  }
                />
                Avisar cuando el stock baje del umbral
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertSettings.on_refund_request}
                  onChange={(e) =>
                    setAlertSettings((p) => ({
                      ...p,
                      on_refund_request: e.target.checked,
                    }))
                  }
                />
                Avisar en solicitudes de devolución
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertSettings.on_abandoned_cart}
                  onChange={(e) =>
                    setAlertSettings((p) => ({
                      ...p,
                      on_abandoned_cart: e.target.checked,
                    }))
                  }
                />
                Avisar al detectar carritos abandonados
              </label>
            </div>
            <button
              type="submit"
              disabled={savingAlerts}
              className="w-full min-h-[44px] rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {savingAlerts ? "Guardando..." : "Guardar preferencias"}
            </button>

            <div className="pt-3 border-t border-sandBorder space-y-2">
              <input
                type="text"
                placeholder="Mensaje de prueba opcional..."
                value={testAlertMsg}
                onChange={(e) => setTestAlertMsg(e.target.value)}
                className="aura-input text-xs"
              />
              <button
                type="button"
                disabled={savingAlerts}
                onClick={() => void handleSendTestAlert()}
                className="w-full min-h-[44px] rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark"
              >
                Disparar alerta WhatsApp de prueba
              </button>
            </div>
          </form>

          <div className="lg:col-span-2 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Bitácora de alertas enviadas ({alertLogs.length})
            </h3>
            {alertLogs.length === 0 ? (
              <p className="text-sm text-inkMuted">
                Sin alertas registradas todavía. Prueba disparar una alerta de prueba o completa un pedido en Checkout.
              </p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {alertLogs.map((al) => (
                  <div
                    key={al.id}
                    className="p-3.5 rounded-lg bg-ivory border border-sandBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-ink text-ivory font-semibold">
                          {al.event_type}
                        </span>
                        <span className="text-inkMuted">
                          Tel: +{al.recipient_phone} ·{" "}
                          {new Date(al.created_at).toLocaleString("es-CO")}
                        </span>
                      </div>
                      <p className="text-sm text-ink mt-1.5">{al.message}</p>
                    </div>
                    <a
                      href={`https://wa.me/${al.recipient_phone.replace(
                        /\D/g,
                        ""
                      )}?text=${encodeURIComponent(al.message)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[40px] px-3 inline-flex items-center justify-center rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 shrink-0"
                    >
                      Abrir en WhatsApp
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: ROLES Y VENDOR DASHBOARD                           */}
      {/* ======================================================= */}
      {activeTab === "roles" && (
        <div className="space-y-6">
          {/* Selector interactivo de Admin & Vendor Dashboard */}
          <div className="bg-white border border-gold/50 rounded-lg p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  Admin & Vendor Dashboard (Vista según rol activo)
                </h2>
                <p className="text-xs text-inkMuted mt-1">
                  Cambia entre la vista global de Administrador y el tablero de un Vendedor aliado para revisar sus ventas, comisiones e inventario asignado.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {teamAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onSelectViewAccountId(acc.id)}
                    className={`min-h-[40px] px-3 rounded-md text-xs font-semibold border ${
                      activeViewAccountId === acc.id
                        ? "bg-ink text-ivory border-ink"
                        : "bg-ivory text-ink border-sandBorder hover:bg-sand"
                    }`}
                  >
                    {acc.name} ({acc.role})
                  </button>
                ))}
              </div>
            </div>

            {activeVendorAccount && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                <div className="p-3.5 rounded-lg bg-ivory border border-sandBorder">
                  <p className="text-[11px] text-inkMuted">Cuenta activa</p>
                  <p className="text-base font-bold text-ink mt-0.5">
                    {activeVendorAccount.name}
                  </p>
                  <p className="text-xs text-goldDark font-semibold uppercase">
                    Rol: {activeVendorAccount.role}
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-ivory border border-sandBorder">
                  <p className="text-[11px] text-inkMuted">Categoría asignada</p>
                  <p className="text-base font-bold text-ink mt-0.5">
                    {activeVendorAccount.assigned_category}
                  </p>
                  <p className="text-xs text-inkMuted">
                    {vendorScopedProducts.length} piezas bajo su gestión
                  </p>
                </div>
                <div className="p-3.5 rounded-lg bg-ivory border border-sandBorder">
                  <p className="text-[11px] text-inkMuted">
                    Comisión configurada
                  </p>
                  <p className="text-base font-bold text-ink mt-0.5">
                    {activeVendorAccount.commission_pct}%
                  </p>
                  <p className="text-xs text-inkMuted">Sobre ventas asignadas</p>
                </div>
                <div className="p-3.5 rounded-lg bg-ivory border border-sandBorder">
                  <p className="text-[11px] text-inkMuted">
                    Comisión acumulada (demo)
                  </p>
                  <p className="text-base font-bold text-emerald-700 mt-0.5">
                    {formatCop(vendorCommissionEarned)}
                  </p>
                  <p className="text-xs text-inkMuted">
                    Base pedidos: {formatCop(vendorRevenueTotal)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleAddRoleMember}
              className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
            >
              <h3 className="font-serif text-xl font-semibold text-ink">
                Crear usuario / vendedor
              </h3>
              <div>
                <label htmlFor="rl-name" className="block text-xs font-semibold mb-1">
                  Nombre completo
                </label>
                <input
                  id="rl-name"
                  required
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  placeholder="Ej: Taller Artesanal Medellín"
                  className="aura-input"
                />
              </div>
              <div>
                <label htmlFor="rl-email" className="block text-xs font-semibold mb-1">
                  Correo electrónico
                </label>
                <input
                  id="rl-email"
                  type="email"
                  required
                  value={roleEmail}
                  onChange={(e) => setRoleEmail(e.target.value)}
                  placeholder="vendedor@aurajewelry.co"
                  className="aura-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="rl-role" className="block text-xs font-semibold mb-1">
                    Rol
                  </label>
                  <select
                    id="rl-role"
                    value={roleType}
                    onChange={(e) =>
                      setRoleType(
                        e.target.value as
                          | "admin"
                          | "vendor"
                          | "editor"
                          | "support"
                      )
                    }
                    className="aura-input"
                  >
                    <option value="admin">Admin (Total)</option>
                    <option value="vendor">Vendor (Vendedor)</option>
                    <option value="editor">Editor (Catálogo)</option>
                    <option value="support">Soporte / Devoluciones</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rl-comm" className="block text-xs font-semibold mb-1">
                    Comisión (%)
                  </label>
                  <input
                    id="rl-comm"
                    type="number"
                    min={0}
                    max={80}
                    value={roleCommission}
                    onChange={(e) => setRoleCommission(e.target.value)}
                    className="aura-input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="rl-cat" className="block text-xs font-semibold mb-1">
                  Categoría asignada
                </label>
                <select
                  id="rl-cat"
                  value={roleCategory}
                  onChange={(e) => setRoleCategory(e.target.value)}
                  className="aura-input"
                >
                  {uniqueCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={savingRole}
                className="w-full min-h-[44px] rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
              >
                {savingRole ? "Guardando..." : "Agregar cuenta al equipo"}
              </button>
            </form>

            <div className="lg:col-span-2 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
              <h3 className="font-serif text-xl font-semibold text-ink">
                Cuentas y permisos registrados ({teamAccounts.length})
              </h3>
              <div className="space-y-3">
                {teamAccounts.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 rounded-lg bg-ivory border border-sandBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-ink">
                        {t.name}{" "}
                        <span className="text-xs font-mono text-goldDark uppercase">
                          [{t.role}]
                        </span>
                      </p>
                      <p className="text-xs text-inkMuted">
                        {t.email} · Categoría: {t.assigned_category} · Comisión:{" "}
                        {t.commission_pct}%
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectViewAccountId(t.id)}
                        className="min-h-[40px] px-3 rounded border border-sandBorder bg-white text-xs font-semibold hover:bg-sand"
                      >
                        Simular vista
                      </button>
                      {teamAccounts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteRole(t.id)}
                          className="min-h-[40px] px-3 rounded border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: TRACKING PIXELS                                    */}
      {/* ======================================================= */}
      {activeTab === "pixels" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSavePixels}
            className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <div>
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Píxeles de Seguimiento y Analítica
              </h2>
              <p className="text-xs text-inkMuted mt-1">
                Conecta Meta Pixel, Google Analytics 4, TikTok o Google Tag Manager. Los eventos se disparan automáticamente al ver joyas, agregar al carrito e iniciar pago.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="px-meta" className="block text-xs font-semibold mb-1">
                  Meta / Facebook Pixel ID
                </label>
                <input
                  id="px-meta"
                  placeholder="Ej: 123456789012345"
                  value={pixels.meta_pixel_id}
                  onChange={(e) =>
                    setPixels((p) => ({ ...p, meta_pixel_id: e.target.value }))
                  }
                  className="aura-input font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="px-ga4" className="block text-xs font-semibold mb-1">
                  Google Analytics 4 (G-...)
                </label>
                <input
                  id="px-ga4"
                  placeholder="Ej: G-XXXXXXXXXX"
                  value={pixels.ga4_measurement_id}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      ga4_measurement_id: e.target.value,
                    }))
                  }
                  className="aura-input font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="px-tiktok" className="block text-xs font-semibold mb-1">
                  TikTok Pixel ID
                </label>
                <input
                  id="px-tiktok"
                  placeholder="Ej: CXXXXXXXXXXXX"
                  value={pixels.tiktok_pixel_id}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      tiktok_pixel_id: e.target.value,
                    }))
                  }
                  className="aura-input font-mono text-xs"
                />
              </div>
              <div>
                <label htmlFor="px-gtm" className="block text-xs font-semibold mb-1">
                  Google Tag Manager (GTM-...)
                </label>
                <input
                  id="px-gtm"
                  placeholder="Ej: GTM-XXXXXXX"
                  value={pixels.gtm_container_id}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      gtm_container_id: e.target.value,
                    }))
                  }
                  className="aura-input font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pixels.track_view_content}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      track_view_content: e.target.checked,
                    }))
                  }
                />
                ViewContent (Ver joya)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pixels.track_add_to_cart}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      track_add_to_cart: e.target.checked,
                    }))
                  }
                />
                AddToCart (Al carrito)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pixels.track_initiate_checkout}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      track_initiate_checkout: e.target.checked,
                    }))
                  }
                />
                InitiateCheckout
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pixels.track_purchase}
                  onChange={(e) =>
                    setPixels((p) => ({
                      ...p,
                      track_purchase: e.target.checked,
                    }))
                  }
                />
                Purchase (Compra finalizada)
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPixels}
              className="w-full min-h-[44px] rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {savingPixels ? "Guardando..." : "Guardar Píxeles"}
            </button>
          </form>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Últimos eventos capturados ({pixels.recent_events?.length || 0})
            </h3>
            {!pixels.recent_events?.length ? (
              <p className="text-sm text-inkMuted">
                Navega por un producto o completa un pedido para ver los eventos disparados en tiempo real.
              </p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {pixels.recent_events.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded bg-ivory border border-sandBorder text-xs"
                  >
                    <div className="flex justify-between font-semibold text-ink">
                      <span>{ev.event_name}</span>
                      <span className="text-inkMuted">
                        {new Date(ev.created_at).toLocaleString("es-CO")}
                      </span>
                    </div>
                    <pre className="mt-1 font-mono text-[11px] text-inkMuted overflow-x-auto">
                      {JSON.stringify(ev.payload)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* TAB: RESENAS Y CUENTAS DE CLIENTES                      */}
      {/* ======================================================= */}
      {activeTab === "reviews" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Moderación de Reseñas ({reviews.length})
            </h2>
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-lg bg-ivory border border-sandBorder space-y-2"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <p className="font-semibold text-ink text-sm">
                        {rev.author_name} · {"★".repeat(rev.rating)}
                      </p>
                      <p className="text-xs text-inkMuted">
                        {rev.product_title} · Estado: {rev.status}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleModerateReview(rev.id, "approved")}
                        className="min-h-[36px] px-2.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                      >
                        Aprobar
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleModerateReview(rev.id, "hidden")}
                        className="min-h-[36px] px-2.5 rounded border border-sandBorder bg-white text-ink text-xs font-semibold hover:bg-sand"
                      >
                        Ocultar
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-ink">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Cuentas de Clientes Registradas ({accounts.length})
            </h2>
            {accounts.length === 0 ? (
              <p className="text-sm text-inkMuted">
                Las cuentas se crean automáticamente al registrarse en /cuenta o al completar un pedido en Checkout.
              </p>
            ) : (
              <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="p-3.5 rounded-lg bg-ivory border border-sandBorder text-xs space-y-1"
                  >
                    <p className="font-semibold text-ink text-sm">{acc.name}</p>
                    <p className="text-inkMuted">
                      {acc.email} · {acc.phone || "Sin teléfono"}
                    </p>
                    <p className="text-inkMuted">
                      {acc.city || "Ciudad por definir"} ·{" "}
                      {acc.address_1 || "Sin dirección"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {/* ======================================================= */}
      {/* TAB: CONECTAR AGENTES (HTTP / MCP)                      */}
      {/* ======================================================= */}
      {activeTab === "agents_hub" && (
        <AdminAgentHub onStatusMessage={onStatusMessage} />
      )}
    </div>
  );
}
