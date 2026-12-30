"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BoldPaymentSettingsMasked,
  BRAND_COLOR_PRESETS,
  BrandSettings,
  buildProductSeoSuggestion,
  createOrAddCart,
  DEFAULT_BRAND_SETTINGS,
  DemoPromotion,
  formatCop,
  MEDUSA_BACKEND_URL,
  PaymentPlanRecord,
  resolveImageUrl,
  RichProduct,
  sendAbandonedHeartbeat,
  TeamAccount,
  UpsellRule,
} from "@/lib/medusa";
import { useBrandTheme } from "@/components/BrandThemeProvider";
import { AdminSuiteModules, SuiteTabId } from "@/components/AdminSuiteModules";
import { AdminReadinessSummary } from "@/components/AdminReadinessSummary";
import { BulkCatalogUploader } from "@/components/BulkCatalogUploader";
import { WholesalePricingCard } from "@/components/WholesalePricingCard";
import { BLUE_BLOOM_PRODUCTS, getLocalCatalog } from "@/lib/localCatalog";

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
    payment_plan?: PaymentPlanRecord | null;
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
  | "inventory"
  | "promotions"
  | "flash_sales"
  | "upsell"
  | "abandoned"
  | "shipping"
  | "payments"
  | "refunds"
  | "alerts"
  | "roles"
  | "pixels"
  | "reviews"
  | "agents_hub"
  | "brand"
  | "orders"
  | "chats"
  | "sync";

const SUITE_TABS: SuiteTabId[] = [
  "inventory",
  "shipping",
  "flash_sales",
  "refunds",
  "alerts",
  "roles",
  "pixels",
  "reviews",
  "agents_hub",
];

export default function AdminDashboardPage() {
  const { brand: activeBrand, applyBrandState } = useBrandTheme();
  const [adminMode, setAdminMode] = useState<"setup" | "manage">("setup");
  const [tab, setTab] = useState<AdminTab>("catalog");
  const [data, setData] = useState<OverviewData | null>(null);
  const [promotions, setPromotions] = useState<DemoPromotion[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<AbandonedCartItem[]>([]);
  const [upsellRules, setUpsellRules] = useState<UpsellRule[]>([]);
  const [upsellCategories, setUpsellCategories] = useState<
    { id: string; name: string; handle: string }[]
  >([]);
  const [activeUpsellCat, setActiveUpsellCat] = useState<string>("default");
  const [upsellModeDraft, setUpsellModeDraft] = useState<"auto" | "manual">("auto");
  const [upsellSelectedIds, setUpsellSelectedIds] = useState<string[]>([]);
  const [upsellReasonDraft, setUpsellReasonDraft] = useState("");
  const [upsellFilterCat, setUpsellFilterCat] = useState<string>("");
  const [upsellFilterSearch, setUpsellFilterSearch] = useState<string>("");
  const [savingUpsell, setSavingUpsell] = useState(false);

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
  const [importingExcel, setImportingExcel] = useState(false);

  // Estado pasarela Bold Colombia
  const [paymentSettings, setPaymentSettings] =
    useState<BoldPaymentSettingsMasked | null>(null);
  const [activeProviderDraft, setActiveProviderDraft] = useState<
    "pp_system_default" | "bold"
  >("pp_system_default");
  const [boldEnvDraft, setBoldEnvDraft] = useState<"sandbox" | "production">(
    "sandbox"
  );
  const [boldApiKeyInput, setBoldApiKeyInput] = useState("");
  const [boldWebhookSecretInput, setBoldWebhookSecretInput] = useState("");
  const [boldMethodsDraft, setBoldMethodsDraft] = useState<string[]>([
    "CREDIT_CARD",
    "PSE",
    "NEQUI",
    "BOTON_BANCOLOMBIA",
  ]);
  const [boldCallbackDraft, setBoldCallbackDraft] = useState("");
  const [savingBold, setSavingBold] = useState(false);
  const [testingBold, setTestingBold] = useState(false);
  const [boldTestResult, setBoldTestResult] = useState<{
    ok: boolean;
    status?: number;
    message: string;
  } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Estado Pago Contra Entrega (COD 100% o anticipo %)
  const [codEnabledDraft, setCodEnabledDraft] = useState(true);
  const [codAllowFullDraft, setCodAllowFullDraft] = useState(true);
  const [codAllowAdvanceDraft, setCodAllowAdvanceDraft] = useState(true);
  const [codAdvancePercentDraft, setCodAdvancePercentDraft] = useState("30");

  // Estado editor de descripción y SEO On-Page
  const [editingDescProduct, setEditingDescProduct] =
    useState<RichProduct | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [descDraft, setDescDraft] = useState("");
  const [seoTitleDraft, setSeoTitleDraft] = useState("");
  const [seoDescDraft, setSeoDescDraft] = useState("");
  const [savingDesc, setSavingDesc] = useState(false);

  // Estado modal Tallas, Colores y Variantes personalizadas
  const [variantModalProduct, setVariantModalProduct] =
    useState<RichProduct | null>(null);
  const [variantRowDrafts, setVariantRowDrafts] = useState<
    Record<
      string,
      {
        title: string;
        audience: string;
        color: string;
        size: string;
        priceCop: string;
        inventoryQty: string;
      }
    >
  >({});
  const [newVarAudience, setNewVarAudience] = useState("Mujer");
  const [newVarSize, setNewVarSize] = useState("");
  const [newVarColor, setNewVarColor] = useState("");
  const [newVarTitle, setNewVarTitle] = useState("");
  const [newVarSku, setNewVarSku] = useState("");
  const [newVarPrice, setNewVarPrice] = useState("159000");
  const [newVarQty, setNewVarQty] = useState("10");
  const [savingVariantModal, setSavingVariantModal] = useState(false);

  // Roles y Vista Vendedor / Administrador
  const [teamAccounts, setTeamAccounts] = useState<TeamAccount[]>([]);
  const [activeViewAccountId, setActiveViewAccountId] =
    useState<string>("team_admin_1");

  // Estado módulo Marca, Logo y Colores
  const [brandDraft, setBrandDraft] = useState<BrandSettings>(
    DEFAULT_BRAND_SETTINGS
  );
  const [savingBrand, setSavingBrand] = useState(false);

  const loadOverview = useCallback(async (targetUpsellCat?: string) => {
    setLoading(true);
    setError(null);
    try {
      const [ovRes, prRes, abRes, upRes] = await Promise.all([
        fetch("/api/admin-proxy/overview", { cache: "no-store" }),
        fetch("/api/admin-proxy/promotions", { cache: "no-store" }),
        fetch("/api/admin-proxy/abandoned-carts", { cache: "no-store" }),
        fetch("/api/admin-proxy/upsell-rules", { cache: "no-store" }),
      ]);

      let products: RichProduct[] = [];
      let json: OverviewData;

      if (ovRes.ok) {
        json = await ovRes.json();
        products = json.products || [];
      } else {
        const localCatalog = getLocalCatalog();
        products = localCatalog.products;
        json = {
          metrics: {
            products_count: products.length,
            variants_count: products.reduce((acc, p) => acc + p.variants.length, 0),
            simulated_stock_total: products.reduce((acc, p) => acc + p.total_inventory, 0),
            orders_count: 0,
            orders_total_cop: 0,
            leads_count: 0,
            conversations_turns: 0,
          },
          integrations: {
            medusa_admin_url: "",
            google_sheets_configured: false,
            google_spreadsheet_id: null,
            whatsapp_live_configured: false,
            lety_tools_schema_url: "",
          },
          products,
          orders: [],
          leads: [],
          conversations: [],
        };
      }
      setData(json);

      // Cuentas neutrales (sin referencias de otro proyecto)
      setTeamAccounts([]);

      if (prRes.ok) {
        const pJson = await prRes.json();
        setPromotions(pJson.promotions || []);
      } else {
        setPromotions([]);
      }

      if (abRes.ok) {
        const aJson = await abRes.json();
        setAbandonedCarts(aJson.abandoned_carts || []);
      } else {
        setAbandonedCarts([]);
      }

      if (upRes.ok) {
        const uJson = await upRes.json();
        const rulesList: UpsellRule[] = uJson.rules || [];
        setUpsellRules(rulesList);
        setUpsellCategories(uJson.categories || []);
        const desiredHandle = targetUpsellCat || activeUpsellCat;
        const current =
          rulesList.find((r) => r.category_handle === desiredHandle) ||
          rulesList[0];
        if (current) {
          setUpsellModeDraft(current.mode);
          setUpsellSelectedIds(current.selected_product_ids || []);
          setUpsellReasonDraft(current.custom_reason || "");
        }
      } else {
        const dynamicCategories = getLocalCatalog().categories;
        const rulesList: UpsellRule[] = [
          {
            category_handle: "default",
            category_name: "Por defecto (Todo el catálogo)",
            mode: "auto",
            selected_product_ids: [],
            custom_reason: "",
          },
          ...dynamicCategories.map((c) => ({
            category_handle: c.handle,
            category_name: c.name,
            mode: "auto" as const,
            selected_product_ids: [],
            custom_reason: "",
          })),
        ];
        setUpsellRules(rulesList);
        setUpsellCategories(
          dynamicCategories.map((c) => ({ id: c.id, handle: c.handle, name: c.name }))
        );
      }

      const drafts: Record<
        string,
        { priceCop: string; inventoryQty: string; imageUrl: string }
      > = {};
      for (const p of products) {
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

  const handleSelectUpsellCategory = (handle: string) => {
    setActiveUpsellCat(handle);
    const rule = upsellRules.find((r) => r.category_handle === handle);
    setUpsellModeDraft(rule?.mode || "auto");
    setUpsellSelectedIds(rule?.selected_product_ids || []);
    setUpsellReasonDraft(rule?.custom_reason || "");
  };

  const handleToggleUpsellProduct = (productId: string) => {
    setUpsellSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSaveUpsellRule = async () => {
    setSavingUpsell(true);
    setStatusMsg(null);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/upsell-rules`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category_handle: activeUpsellCat,
          mode: upsellModeDraft,
          selected_product_ids: upsellSelectedIds,
          custom_reason: upsellReasonDraft,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error guardando regla de upsell.");
      }
      setStatusMsg(
        `Regla de upsell para "${activeUpsellCat}" guardada en modo ${upsellModeDraft === "manual" ? "Manual" : "Automático"}.`
      );
      await loadOverview(activeUpsellCat);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error guardando regla de upsell."
      );
    } finally {
      setSavingUpsell(false);
    }
  };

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

  const handleOpenDescEditor = (product: RichProduct) => {
    setEditingDescProduct(product);
    setTitleDraft(product.title || "");
    setDescDraft(product.description || "");
    setSeoTitleDraft(product.seo_title || "");
    setSeoDescDraft(product.seo_description || "");
  };

  const syncVariantModalState = (product: RichProduct) => {
    setVariantModalProduct(product);
    const map: Record<
      string,
      {
        title: string;
        audience: string;
        color: string;
        size: string;
        priceCop: string;
        inventoryQty: string;
      }
    > = {};
    for (const v of product.variants) {
      map[v.id] = {
        title: v.title || "",
        audience: v.audience || "Mujer",
        color: v.color || "",
        size: v.size || "",
        priceCop: String(v.price_cop),
        inventoryQty: String(v.inventory_qty),
      };
    }
    setVariantRowDrafts(map);
    setNewVarPrice(String(product.min_price_cop || 159000));
    setNewVarQty("10");
    setNewVarAudience("Mujer");
    setNewVarSize("");
    setNewVarColor("");
    setNewVarTitle("");
    setNewVarSku("");
  };

  const handleOpenVariantModal = (product: RichProduct) => {
    syncVariantModalState(product);
  };

  const handleAddProductVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!variantModalProduct) return;
    setSavingVariantModal(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${variantModalProduct.id}/variants`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: newVarTitle.trim() || undefined,
            audience: newVarAudience.trim() || undefined,
            size: newVarSize.trim() || undefined,
            color: newVarColor.trim() || undefined,
            sku: newVarSku.trim() || undefined,
            price_cop: Number(newVarPrice) || variantModalProduct.min_price_cop || 150000,
            inventory_qty: Number(newVarQty) || 0,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok || !json.product) {
        throw new Error(json.message || "Error agregando talla o color.");
      }
      syncVariantModalState(json.product);
      setStatusMsg(
        `Variante agregada en "${json.product.title}". Ya se puede seleccionar en la tienda y WhatsApp.`
      );
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error agregando variante."
      );
    } finally {
      setSavingVariantModal(false);
    }
  };

  const handleUpdateModalVariant = async (variantId: string) => {
    if (!variantModalProduct) return;
    const d = variantRowDrafts[variantId];
    if (!d) return;
    setSavingVariantModal(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${variantModalProduct.id}/variants`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            variant_id: variantId,
            variant_title: d.title.trim() || undefined,
            audience: d.audience.trim() || undefined,
            color: d.color.trim(),
            size: d.size.trim(),
            price_cop: Number(d.priceCop),
            inventory_qty: Number(d.inventoryQty),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok || !json.product) {
        throw new Error(json.message || "Error actualizando variante.");
      }
      syncVariantModalState(json.product);
      setStatusMsg(`Talla / color actualizado en "${json.product.title}".`);
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error actualizando variante."
      );
    } finally {
      setSavingVariantModal(false);
    }
  };

  const handleDeleteModalVariant = async (variantId: string) => {
    if (!variantModalProduct) return;
    setSavingVariantModal(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${variantModalProduct.id}/variants`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ variant_id: variantId }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok || !json.product) {
        throw new Error(json.message || "Error eliminando variante.");
      }
      syncVariantModalState(json.product);
      setStatusMsg(`Variante eliminada de "${json.product.title}".`);
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error eliminando variante."
      );
    } finally {
      setSavingVariantModal(false);
    }
  };

  const handleAutoGenerateSeo = () => {
    if (!editingDescProduct) return;
    const suggestion = buildProductSeoSuggestion({
      ...editingDescProduct,
      title: titleDraft || editingDescProduct.title,
      description: descDraft,
    });
    if (!descDraft.trim()) {
      setDescDraft(suggestion.description);
    }
    setSeoTitleDraft(suggestion.seoTitle);
    setSeoDescDraft(suggestion.seoDescription);
  };

  const handleSaveDescriptionSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDescProduct) return;
    setSavingDesc(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/products/${editingDescProduct.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: titleDraft.trim() || editingDescProduct.title,
            description: descDraft.trim(),
            seo_title: seoTitleDraft.trim(),
            seo_description: seoDescDraft.trim(),
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(
          json.message || "No fue posible guardar la descripción y SEO."
        );
      }
      setStatusMsg(
        `Descripción y metadatos SEO guardados para "${titleDraft.trim() || editingDescProduct.title}". Ya se reflejan en la ficha del producto y vista previa.`
      );
      setEditingDescProduct(null);
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Error guardando descripción y SEO."
      );
    } finally {
      setSavingDesc(false);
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

  const handleUploadExcelFile = async (file: File) => {
    setSyncResult(null);
    if (file.name.toLowerCase().endsWith(".csv")) {
      const text = await file.text();
      setCsvText(text);
      return;
    }
    setImportingExcel(true);
    try {
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const b64 = btoa(binary);
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/import-csv`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          xlsx_base64: b64,
          file_name: file.name,
        }),
      });
      const json = await res.json();
      setSyncResult(JSON.stringify(json, null, 2));
      if (json.ok) {
        setStatusMsg(
          `Excel "${file.name}" cargado en automático: ${json.report?.updated_in_medusa || 0} actualizados, ${json.report?.created_in_medusa || 0} creados.`
        );
      }
      await loadOverview();
    } catch (err) {
      setSyncResult(
        err instanceof Error ? err.message : "Error cargando el archivo Excel."
      );
    } finally {
      setImportingExcel(false);
    }
  };

  const handleSheetsSync = async () => {
    setSyncResult(null);
    const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/sheets-sync`, {
      method: "POST",
    });
    const json = await res.json();
    setSyncResult(JSON.stringify(json, null, 2));
  };

  const handleToggleBoldMethod = (methodId: string) => {
    setBoldMethodsDraft((prev) =>
      prev.includes(methodId)
        ? prev.filter((m) => m !== methodId)
        : [...prev, methodId]
    );
  };

  const handleSaveBoldSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBold(true);
    setBoldTestResult(null);
    setStatusMsg(null);
    try {
      const pctParsed = Math.min(
        95,
        Math.max(5, Math.round(Number(codAdvancePercentDraft) || 30))
      );
      const payload: Record<string, unknown> = {
        active_provider: activeProviderDraft,
        bold_environment: boldEnvDraft,
        bold_payment_methods: boldMethodsDraft.length
          ? boldMethodsDraft
          : ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"],
        bold_callback_url: boldCallbackDraft.trim(),
        cod_enabled: codEnabledDraft,
        cod_allow_full: codAllowFullDraft,
        cod_allow_advance: codAllowAdvanceDraft,
        cod_advance_percent: pctParsed,
      };
      if (boldApiKeyInput.trim()) {
        payload.bold_api_key = boldApiKeyInput.trim();
      }
      if (boldWebhookSecretInput.trim()) {
        payload.bold_webhook_secret = boldWebhookSecretInput.trim();
      }
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/payment-settings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "No se pudo guardar la configuración de pagos.");
      }
      setBoldApiKeyInput("");
      setBoldWebhookSecretInput("");
      setStatusMsg(
        activeProviderDraft === "bold"
          ? "Configuración de Bold guardada. El checkout ahora ofrece pago con Bold."
          : "Configuración guardada. Modo de pago simulado (pp_system_default) activo."
      );
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error guardando configuración de pagos."
      );
    } finally {
      setSavingBold(false);
    }
  };

  const handleTestBoldConnection = async () => {
    setTestingBold(true);
    setBoldTestResult(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/payment-settings/test-bold`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bold_api_key: boldApiKeyInput.trim() || undefined,
          }),
        }
      );
      const json = await res.json();
      setBoldTestResult({
        ok: Boolean(json.ok),
        status: json.status,
        message:
          json.message ||
          (json.ok ? "Conexión verificada con Bold." : "Error conectando con Bold."),
      });
    } catch (err) {
      setBoldTestResult({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Error de red probando conexión con Bold.",
      });
    } finally {
      setTestingBold(false);
    }
  };

  const handleClearBoldKeys = async () => {
    setSavingBold(true);
    setBoldTestResult(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/payment-settings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clear_keys: true,
            active_provider: "pp_system_default",
          }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.message || "Error limpiando llaves.");
      }
      setBoldApiKeyInput("");
      setBoldWebhookSecretInput("");
      setStatusMsg("Llaves de Bold eliminadas y proveedor restaurado a modo simulado.");
      await loadOverview();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error limpiando credenciales de Bold."
      );
    } finally {
      setSavingBold(false);
    }
  };

  const handleLogoFileUpload = async (file: File) => {
    setStatusMsg(null);
    if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
      const text = await file.text();
      const b64 = btoa(unescape(encodeURIComponent(text)));
      setBrandDraft((prev) => ({
        ...prev,
        logo_data_url: `data:image/svg+xml;base64,${b64}`,
      }));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          setBrandDraft((prev) => ({
            ...prev,
            logo_data_url: canvas.toDataURL("image/png"),
          }));
        } else {
          setBrandDraft((prev) => ({ ...prev, logo_data_url: rawUrl }));
        }
      };
      img.onerror = () => {
        setStatusMsg("No se pudo leer esa imagen. Usa PNG, SVG, JPG o WebP.");
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBrandSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBrand(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/brand-settings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(brandDraft),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok || !json.brand) {
        throw new Error(json.message || "Error guardando marca y colores.");
      }
      setBrandDraft(json.brand);
      applyBrandState(json.brand);
      setStatusMsg(
        `Personalización guardada ("${json.brand.brand_name}"). El logotipo, favicon y colores ya se aplicaron en toda la tienda.`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Error guardando personalización de marca."
      );
    } finally {
      setSavingBrand(false);
    }
  };

  const handleResetBrandDefaults = async () => {
    setSavingBrand(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/admin-demo/brand-settings`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reset_defaults: true }),
        }
      );
      const json = await res.json();
      if (!res.ok || !json.ok || !json.brand) {
        throw new Error(json.message || "Error restaurando diseño original.");
      }
      setBrandDraft(json.brand);
      applyBrandState(json.brand);
      setStatusMsg("Diseño original restaurado correctamente.");
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error restaurando marca."
      );
    } finally {
      setSavingBrand(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      {/* Navegación principal ordenada: 1. Marca -> 2. Catálogo -> 3. Marketing y Ventas */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sandBorder bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAdminMode("setup")}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors ${
              adminMode === "setup"
                ? "bg-ink text-white"
                : "bg-ivory text-inkMuted border border-sandBorder hover:bg-sand hover:text-ink"
            }`}
          >
            1. Marca y Configuración
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminMode("manage");
              setTab("catalog");
            }}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors ${
              adminMode === "manage" && ["catalog", "inventory", "orders", "refunds"].includes(tab)
                ? "bg-ink text-white"
                : "bg-ivory text-inkMuted border border-sandBorder hover:bg-sand hover:text-ink"
            }`}
          >
            2. Catálogo
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminMode("manage");
              setTab("promotions");
            }}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors ${
              adminMode === "manage" && ["promotions", "flash_sales", "upsell", "abandoned", "reviews"].includes(tab)
                ? "bg-ink text-white"
                : "bg-ivory text-inkMuted border border-sandBorder hover:bg-sand hover:text-ink"
            }`}
          >
            3. Marketing y Ventas
          </button>
        </div>
        <span className="text-xs font-medium text-inkMuted px-2">
          Tienda activa: <strong className="text-ink">{activeBrand.brand_name}</strong>
        </span>
      </div>

      {adminMode === "setup" ? (
        <AdminReadinessSummary />
      ) : (
        <>
      <div className="border-b border-sandBorder pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
            Panel administrativo — {activeBrand.brand_name || "Tu tienda"}
          </h1>
          <p className="mt-2 text-sm text-inkMuted max-w-2xl">
            Edita precios e inventarios en Medusa, crea promociones ejecutables en el carrito, recupera carritos abandonados y sincroniza Excel o Google Sheets.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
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

      {/* Switcher Vista Administrador vs Vista Vendedor (Vendor Dashboard) */}
      {teamAccounts.length > 0 && (() => {
        const activeAcc =
          teamAccounts.find((t) => t.id === activeViewAccountId) || teamAccounts[0];
        const isVendorView = activeAcc.role === "vendor";
        const scopedCount =
          activeAcc.assigned_category === "Todas" || !data
            ? data?.products.length || 0
            : data.products.filter((p) =>
                p.category.toLowerCase().includes(activeAcc.assigned_category.toLowerCase())
              ).length;
        const ordersTotal = data?.metrics.orders_total_cop || 0;
        const estCommission = Math.round((ordersTotal * (activeAcc.commission_pct || 0)) / 100);

        return (
          <div className="bg-white border border-sandBorder rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-ink">Vista activa:</span>
              {teamAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => setActiveViewAccountId(acc.id)}
                  className={`min-h-[38px] px-3 rounded-md font-semibold border ${
                    activeViewAccountId === acc.id
                      ? "bg-ink text-ivory border-ink"
                      : "bg-ivory text-ink border-sandBorder hover:bg-sand"
                  }`}
                >
                  {acc.role === "admin"
                    ? "Vista Admin"
                    : `Vista Vendedor: ${acc.name.replace(/Pulseras/gi, "Ventas")}`}
                </button>
              ))}
            </div>
            {isVendorView && (
              <div className="flex flex-wrap items-center gap-3 text-xs bg-ivory border border-gold/40 px-3 py-2 rounded-md">
                <span>
                  Categoría: <strong>{activeAcc.assigned_category}</strong> ({scopedCount} productos)
                </span>
                <span>
                  Comisión ({activeAcc.commission_pct}%):{" "}
                  <strong className="text-emerald-700">{formatCop(estCommission)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setTab("roles")}
                  className="underline font-semibold text-goldDark"
                >
                  Ver tablero Vendedor
                </button>
              </div>
            )}
          </div>
        );
      })()}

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

      {/* Navegación organizada por categorías — sin secciones duplicadas */}
      {(() => {
        const GROUPS: { id: string; label: string; tabs: [AdminTab, string][] }[] = [
          {
            id: "operacion",
            label: "Catálogo y Pedidos",
            tabs: [
              ["catalog", "Productos y Variantes"],
              ["inventory", "Inventario"],
              ["orders", "Pedidos y Leads"],
              ["refunds", "Devoluciones"],
            ],
          },
          {
            id: "marketing",
            label: "Marketing y Ventas",
            tabs: [
              ["promotions", "Promociones y Cupones"],
              ["flash_sales", "Ofertas Flash"],
              ["upsell", "Upsell"],
              ["abandoned", "Carritos abandonados"],
              ["reviews", "Reseñas"],
            ],
          },
        ];
        const activeGroup =
          GROUPS.find((g) => g.tabs.some(([id]) => id === tab)) || GROUPS[0];

        return (
          <div className="rounded-xl border border-sandBorder bg-white p-3 sm:p-4 space-y-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sandBorder pb-3">
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Categorías del panel">
                {GROUPS.map((g) => {
                  const isActive = g.id === activeGroup.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setTab(g.tabs[0][0])}
                      className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
                        isActive
                          ? "bg-ink text-white"
                          : "bg-ivory text-inkMuted border border-sandBorder hover:bg-sand hover:text-ink"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setAdminMode("setup")}
                className="min-h-[36px] rounded-md border border-gold px-3 text-xs font-semibold text-goldDark hover:bg-sand"
              >
                Ir a Marca, Fuentes, Importación e IA →
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={`Secciones de ${activeGroup.label}`}>
              {activeGroup.tabs.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`min-h-[36px] px-3.5 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                    tab === id
                      ? "bg-gold text-white"
                      : "bg-sand/50 text-ink hover:bg-sand"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        );
      })()}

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

      {/* Nuevos módulos operativos de la suite E-commerce */}
      {!loading && SUITE_TABS.includes(tab as SuiteTabId) && (
        <AdminSuiteModules
          activeTab={tab as SuiteTabId}
          products={data?.products || []}
          orders={data?.orders || []}
          teamAccounts={teamAccounts}
          activeViewAccountId={activeViewAccountId}
          onSelectViewAccountId={setActiveViewAccountId}
          onTeamUpdated={setTeamAccounts}
          onProductsChanged={loadOverview}
          onStatusMessage={(m) => setStatusMsg(m)}
        />
      )}

      {/* Pestaña Catálogo */}
      {!loading && !error && data && tab === "catalog" && (
        <div className="space-y-6">
          <BulkCatalogUploader />
          {/* Modal fijo de Edición Descripción y SEO On-Page (disponible para TODOS los productos) */}
          {editingDescProduct && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Editar descripción y SEO On-Page"
              className="fixed inset-0 z-50 bg-ink/60 overflow-y-auto p-4 flex items-center justify-center"
            >
              <form
                onSubmit={handleSaveDescriptionSeo}
                className="w-full max-w-4xl bg-white border-2 border-gold rounded-lg p-5 sm:p-6 space-y-4 shadow-xl my-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sandBorder pb-3">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-ink">
                      Editar descripción y SEO On-Page
                    </h2>
                    <p className="text-xs text-inkMuted">
                      Producto: <span className="font-semibold text-ink">{editingDescProduct.title}</span> ({editingDescProduct.category})
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAutoGenerateSeo}
                      className="min-h-[44px] px-4 rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark"
                    >
                      Auto-generar sugerencia SEO y descripción
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDescProduct(null)}
                      className="min-h-[44px] px-4 rounded-md border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <label htmlFor="edit-prod-title" className="block text-xs font-semibold text-ink mb-1">
                        Nombre del producto
                      </label>
                      <input
                        id="edit-prod-title"
                        type="text"
                        required
                        value={titleDraft}
                        onChange={(e) => setTitleDraft(e.target.value)}
                        className="aura-input"
                      />
                    </div>

                    <div>
                      <label htmlFor="edit-prod-desc" className="block text-xs font-semibold text-ink mb-1">
                        Descripción visible en la página del producto
                      </label>
                      <textarea
                        id="edit-prod-desc"
                        rows={4}
                        placeholder="Describe materiales, medidas, estilo y ocasión de uso en español claro..."
                        value={descDraft}
                        onChange={(e) => setDescDraft(e.target.value)}
                        className="aura-input"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="edit-seo-title" className="font-semibold text-ink">
                          Título SEO (para Google y WhatsApp)
                        </label>
                        <span className={seoTitleDraft.length > 60 ? "text-red-700 font-semibold" : "text-inkMuted"}>
                          {seoTitleDraft.length} / 60 caracteres
                        </span>
                      </div>
                      <input
                        id="edit-seo-title"
                        type="text"
                        placeholder="Ej: Nombre del producto | Tu tienda"
                        value={seoTitleDraft}
                        onChange={(e) => setSeoTitleDraft(e.target.value)}
                        className="aura-input"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="edit-seo-desc" className="font-semibold text-ink">
                          Meta Description SEO (resumen en buscadores y vista previa)
                        </label>
                        <span className={seoDescDraft.length > 155 ? "text-red-700 font-semibold" : "text-inkMuted"}>
                          {seoDescDraft.length} / 155 caracteres
                        </span>
                      </div>
                      <textarea
                        id="edit-seo-desc"
                        rows={2}
                        placeholder="Ej: Compra Pulsera 7 Chakras desde $ 149.000 COP. Envío en Colombia y asesoría por WhatsApp."
                        value={seoDescDraft}
                        onChange={(e) => setSeoDescDraft(e.target.value)}
                        className="aura-input"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <div className="p-4 rounded-lg bg-ivory border border-sandBorder space-y-2">
                      <p className="text-xs font-semibold text-goldDark">
                        Vista previa en Google y WhatsApp
                      </p>
                      <p className="text-xs text-green-800 font-mono truncate">
                        aurajewelry.co/productos/{editingDescProduct.handle}
                      </p>
                      <p className="text-base font-semibold text-blue-900 leading-snug">
                        {seoTitleDraft.trim() || `${titleDraft || editingDescProduct.title} | ${brandDraft.brand_name || "Tu tienda"}`}
                      </p>
                      <p className="text-xs text-inkMuted leading-relaxed">
                        {seoDescDraft.trim() || descDraft.trim() || "Agrega una meta description para controlar el resumen visible cuando compartan este producto."}
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={savingDesc}
                      className="w-full min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
                    >
                      {savingDesc ? "Guardando en Medusa..." : "Guardar descripción y SEO"}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* Modal fijo de Personalización de Tallas, Colores y Variantes */}
          {variantModalProduct && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Personalizar tallas, colores y variantes"
              className="fixed inset-0 z-50 bg-ink/60 overflow-y-auto p-4 flex items-center justify-center"
            >
              <div className="w-full max-w-4xl bg-white border-2 border-gold rounded-lg p-5 sm:p-6 space-y-5 shadow-xl my-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sandBorder pb-3">
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-ink">
                      Tallas, colores y variantes
                    </h2>
                    <p className="text-xs text-inkMuted">
                      Producto: <span className="font-semibold text-ink">{variantModalProduct.title}</span> · Personaliza tallas o colores disponibles en tienda y WhatsApp.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVariantModalProduct(null)}
                    className="min-h-[44px] px-4 rounded-md border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
                  >
                    Cerrar
                  </button>
                </div>

                {/* Variantes existentes editables */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-ink">
                    Variantes actuales ({variantModalProduct.variants.length})
                  </p>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {variantModalProduct.variants.map((vr) => {
                      const d = variantRowDrafts[vr.id] || {
                        title: vr.title,
                        audience: vr.audience || "Mujer",
                        color: vr.color,
                        size: vr.size || "",
                        priceCop: String(vr.price_cop),
                        inventoryQty: String(vr.inventory_qty),
                      };
                      return (
                        <div
                          key={vr.id}
                          className="p-3 rounded-md border border-sandBorder bg-ivory grid grid-cols-2 sm:grid-cols-12 gap-2 items-end text-xs"
                        >
                          <div className="col-span-2 sm:col-span-2">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Nombre ({vr.sku})
                            </label>
                            <input
                              type="text"
                              value={d.title}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, title: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Público / Línea
                            </label>
                            <select
                              value={d.audience}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, audience: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            >
                              <option value="Mujer">Mujer</option>
                              <option value="Hombre">Hombre</option>
                              <option value="Niños">Niños</option>
                              <option value="Unisex">Unisex</option>
                            </select>
                          </div>
                          <div className="col-span-1 sm:col-span-1">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Color
                            </label>
                            <input
                              type="text"
                              placeholder="Ej: Dorado"
                              value={d.color}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, color: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Talla / Medida
                            </label>
                            <input
                              type="text"
                              placeholder="Ej: Talla 7"
                              value={d.size}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, size: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-2">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Precio COP
                            </label>
                            <input
                              type="number"
                              value={d.priceCop}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, priceCop: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            />
                          </div>
                          <div className="col-span-1 sm:col-span-1">
                            <label className="block text-[11px] text-inkMuted mb-0.5">
                              Stock
                            </label>
                            <input
                              type="number"
                              value={d.inventoryQty}
                              onChange={(e) =>
                                setVariantRowDrafts((prev) => ({
                                  ...prev,
                                  [vr.id]: { ...d, inventoryQty: e.target.value },
                                }))
                              }
                              className="aura-input text-xs"
                            />
                          </div>
                          <div className="col-span-2 sm:col-span-2 flex gap-1.5">
                            <button
                              type="button"
                              disabled={savingVariantModal}
                              onClick={() => void handleUpdateModalVariant(vr.id)}
                              className="flex-1 min-h-[40px] px-2 rounded bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50"
                            >
                              Guardar
                            </button>
                            {variantModalProduct.variants.length > 1 && (
                              <button
                                type="button"
                                disabled={savingVariantModal}
                                onClick={() => void handleDeleteModalVariant(vr.id)}
                                className="min-h-[40px] px-2.5 rounded border border-red-300 bg-white text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50"
                              >
                                Quitar
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Agregar nueva talla o color */}
                <form
                  onSubmit={handleAddProductVariant}
                  className="p-4 rounded-lg bg-sand/60 border border-sandBorder space-y-3"
                >
                  <p className="text-sm font-semibold text-ink">
                    Agregar nueva talla o color
                  </p>

                  <div className="flex flex-wrap gap-1.5 items-center text-xs">
                    <span className="text-inkMuted font-medium">Público / Línea:</span>
                    {["Mujer", "Hombre", "Niños", "Unisex"].map((aud) => (
                      <button
                        key={aud}
                        type="button"
                        onClick={() => setNewVarAudience(aud)}
                        className={`px-2.5 py-1 rounded border text-xs font-medium ${
                          newVarAudience === aud
                            ? "bg-gold text-white border-gold"
                            : "bg-white text-ink border-sandBorder hover:bg-sand"
                        }`}
                      >
                        {aud}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5 items-center text-xs">
                    <span className="text-inkMuted font-medium">Tallas rápidas (Mujer / Hombre / Niños):</span>
                    {[
                      "Talla 5 (Niños)",
                      "Talla 6",
                      "Talla 7",
                      "Talla 8",
                      "Talla 10 (Hombre)",
                      "14 cm (Niños)",
                      "16 cm (Mujer)",
                      "18 cm",
                      "20 cm (Hombre)",
                    ].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setNewVarSize(sz);
                          if (sz.includes("Niños")) setNewVarAudience("Niños");
                          else if (sz.includes("Hombre")) setNewVarAudience("Hombre");
                          else if (sz.includes("Mujer")) setNewVarAudience("Mujer");
                        }}
                        className={`px-2.5 py-1 rounded border text-xs ${
                          newVarSize === sz
                            ? "bg-ink text-ivory border-ink"
                            : "bg-white text-ink border-sandBorder hover:bg-sand"
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5 items-center text-xs">
                    <span className="text-inkMuted font-medium">Colores rápidos:</span>
                    {["Dorado", "Plateado", "Oro Rosa", "Negro", "Esmeralda"].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setNewVarColor(col)}
                        className={`px-2.5 py-1 rounded border text-xs ${
                          newVarColor === col
                            ? "bg-gold text-white border-gold"
                            : "bg-white text-ink border-sandBorder hover:bg-sand"
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
                    <div>
                      <label htmlFor="new-var-audience" className="block font-semibold text-ink mb-1">
                        Público / Línea
                      </label>
                      <select
                        id="new-var-audience"
                        value={newVarAudience}
                        onChange={(e) => setNewVarAudience(e.target.value)}
                        className="aura-input text-xs"
                      >
                        <option value="Mujer">Mujer</option>
                        <option value="Hombre">Hombre</option>
                        <option value="Niños">Niños</option>
                        <option value="Unisex">Unisex</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="new-var-color" className="block font-semibold text-ink mb-1">
                        Color
                      </label>
                      <input
                        id="new-var-color"
                        type="text"
                        placeholder="Ej: Oro Rosa"
                        value={newVarColor}
                        onChange={(e) => setNewVarColor(e.target.value)}
                        className="aura-input text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-var-size" className="block font-semibold text-ink mb-1">
                        Talla / Medida
                      </label>
                      <input
                        id="new-var-size"
                        type="text"
                        placeholder="Ej: Talla 7"
                        value={newVarSize}
                        onChange={(e) => setNewVarSize(e.target.value)}
                        className="aura-input text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-var-title" className="block font-semibold text-ink mb-1">
                        Nombre (opcional)
                      </label>
                      <input
                        id="new-var-title"
                        type="text"
                        placeholder="Auto: Color · Talla"
                        value={newVarTitle}
                        onChange={(e) => setNewVarTitle(e.target.value)}
                        className="aura-input text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-var-price" className="block font-semibold text-ink mb-1">
                        Precio COP
                      </label>
                      <input
                        id="new-var-price"
                        type="number"
                        required
                        value={newVarPrice}
                        onChange={(e) => setNewVarPrice(e.target.value)}
                        className="aura-input text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-var-qty" className="block font-semibold text-ink mb-1">
                        Stock inicial
                      </label>
                      <input
                        id="new-var-qty"
                        type="number"
                        required
                        value={newVarQty}
                        onChange={(e) => setNewVarQty(e.target.value)}
                        className="aura-input text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <input
                      type="text"
                      aria-label="SKU personalizado opcional"
                      placeholder="SKU opcional (se genera automático si lo dejas vacío)"
                      value={newVarSku}
                      onChange={(e) => setNewVarSku(e.target.value)}
                      className="aura-input text-xs sm:max-w-xs font-mono"
                    />
                    <button
                      type="submit"
                      disabled={savingVariantModal || (!newVarColor.trim() && !newVarSize.trim() && !newVarTitle.trim())}
                      className="min-h-[44px] px-5 rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark disabled:opacity-50"
                    >
                      {savingVariantModal ? "Agregando..." : "Agregar talla / color al producto"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="overflow-x-auto bg-white border border-sandBorder rounded-lg">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-ivory border-b border-sandBorder text-xs text-inkMuted">
                  <th className="p-3 font-semibold">Producto y descripción</th>
                  <th className="p-3 font-semibold">SKU / Variante</th>
                  <th className="p-3 font-semibold">Precio COP</th>
                  <th className="p-3 font-semibold">Inventario</th>
                  <th className="p-3 font-semibold">URL imagen principal</th>
                  <th className="p-3 font-semibold">Acciones</th>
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
                          <div className="flex items-center gap-3 min-w-[230px]">
                            <img
                              src={resolveImageUrl(p.images[0] || p.thumbnail)}
                              alt={p.title}
                              className="w-12 h-12 rounded object-cover border border-sandBorder shrink-0"
                            />
                            <div>
                              <p className="font-semibold text-ink">{p.title}</p>
                              <p className="text-xs text-inkMuted">{p.category}</p>
                              <p className="text-xs text-inkMuted line-clamp-1 max-w-[220px]">
                                {p.description ? p.description : "Sin descripción"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <p className="font-mono text-xs font-semibold text-ink">
                            {v.sku}
                          </p>
                          <p className="text-xs text-inkMuted">
                            {v.title}
                            {v.audience ? ` · ${v.audience}` : ""}
                            {v.size ? ` · ${v.size}` : ""}
                          </p>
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
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={savingId === v.id}
                              onClick={() => void handleSaveVariant(p.id, v.id)}
                              className="min-h-[44px] px-3 rounded-md bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted disabled:opacity-50 whitespace-nowrap"
                            >
                              {savingId === v.id ? "Guardando..." : "Guardar"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenDescEditor(p)}
                              className="min-h-[44px] px-3 rounded-md border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand whitespace-nowrap"
                            >
                              Descripción y SEO
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenVariantModal(p)}
                              className="min-h-[44px] px-3 rounded-md border border-gold bg-white text-xs font-semibold text-goldDark hover:bg-sand whitespace-nowrap"
                            >
                              Variantes
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pestaña Promociones y Cupones */}
      {!loading && !error && tab === "promotions" && (
        <div className="space-y-6">
          <WholesalePricingCard />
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
        </div>
      )}

      {/* Pestaña Upsell Manual o Automático */}
      {!loading && !error && data && tab === "upsell" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Selección de categoría origen */}
          <div className="lg:col-span-4 bg-white border border-sandBorder rounded-lg p-5 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Categoría en el carrito
            </h2>
            <p className="text-xs text-inkMuted">
              Elige la categoría que dispara estas recomendaciones cuando el cliente agrega una pieza.
            </p>
            <div className="space-y-2 pt-1">
              {(upsellRules.length
                ? upsellRules
                : [
                    {
                      category_handle: "default",
                      category_name: "Por defecto (Todo el catálogo)",
                      mode: "auto" as const,
                      selected_product_ids: [],
                      custom_reason: "",
                    },
                    ...upsellCategories.map((c) => ({
                      category_handle: c.handle,
                      category_name: c.name,
                      mode: "auto" as const,
                      selected_product_ids: [],
                      custom_reason: "",
                    })),
                  ]
              ).map((rule) => {
                const isActive = activeUpsellCat === rule.category_handle;
                return (
                  <button
                    key={rule.category_handle}
                    type="button"
                    onClick={() => handleSelectUpsellCategory(rule.category_handle)}
                    className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-md border flex items-center justify-between gap-2 text-left ${
                      isActive
                        ? "bg-ink text-ivory border-ink"
                        : "bg-ivory text-ink border-sandBorder hover:bg-sand"
                    }`}
                  >
                    <span className="text-sm font-medium">
                      {rule.category_name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        isActive
                          ? "bg-goldLight text-ink"
                          : rule.mode === "manual"
                            ? "bg-sand text-ink"
                            : "bg-white border border-sandBorder text-inkMuted"
                      }`}
                    >
                      {rule.mode === "manual"
                        ? `Manual (${rule.selected_product_ids.length})`
                        : "Auto"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Configuración de modo y selector de productos por categoría */}
          <div className="lg:col-span-8 bg-white border border-sandBorder rounded-lg p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sandBorder pb-4">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-ink">
                  Modo de Upsell:{" "}
                  {upsellRules.find((r) => r.category_handle === activeUpsellCat)
                    ?.category_name || activeUpsellCat}
                </h2>
                <p className="text-xs text-inkMuted mt-0.5">
                  Alterna entre recomendación inteligente automática o selección manual de productos.
                </p>
              </div>
              <button
                type="button"
                disabled={savingUpsell}
                onClick={() => void handleSaveUpsellRule()}
                className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50 shrink-0"
              >
                {savingUpsell ? "Guardando..." : "Guardar regla de upsell"}
              </button>
            </div>

            {/* Selector Automático vs Manual */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Modo de upsell">
              <button
                type="button"
                role="radio"
                aria-checked={upsellModeDraft === "auto"}
                onClick={() => setUpsellModeDraft("auto")}
                className={`min-h-[48px] p-4 rounded-lg border text-left transition-colors ${
                  upsellModeDraft === "auto"
                    ? "border-gold bg-sand/70 ring-1 ring-gold"
                    : "border-sandBorder bg-ivory hover:bg-sand/40"
                }`}
              >
                <p className="text-sm font-semibold text-ink">
                  Automático (Inteligente)
                </p>
                <p className="text-xs text-inkMuted mt-1">
                  El sistema elige hasta 3 piezas complementarias según categoría, material y descuento.
                </p>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={upsellModeDraft === "manual"}
                onClick={() => setUpsellModeDraft("manual")}
                className={`min-h-[48px] p-4 rounded-lg border text-left transition-colors ${
                  upsellModeDraft === "manual"
                    ? "border-gold bg-sand/70 ring-1 ring-gold"
                    : "border-sandBorder bg-ivory hover:bg-sand/40"
                }`}
              >
                <p className="text-sm font-semibold text-ink">
                  Manual (Por selección)
                </p>
                <p className="text-xs text-inkMuted mt-1">
                  Tú decides exactamente qué productos mostrar filtrando el catálogo por categoría.
                </p>
              </button>
            </div>

            <div>
              <label htmlFor="upsell-reason-input" className="block text-xs font-semibold text-ink mb-1">
                Mensaje de recomendación en el carrito (opcional)
              </label>
              <input
                id="upsell-reason-input"
                type="text"
                value={upsellReasonDraft}
                onChange={(e) => setUpsellReasonDraft(e.target.value)}
                placeholder="Ej. Combina tu compra con estas piezas seleccionadas"
                className="aura-input text-sm"
              />
            </div>

            {upsellModeDraft === "manual" && (
              <div className="space-y-4 border-t border-sandBorder pt-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Seleccionar productos para ofrecer ({upsellSelectedIds.length} elegidos)
                    </p>
                    <p className="text-xs text-inkMuted">
                      Filtra por categoría para marcar las piezas del upsell manual.
                    </p>
                  </div>
                  <input
                    type="search"
                    value={upsellFilterSearch}
                    onChange={(e) => setUpsellFilterSearch(e.target.value)}
                    placeholder="Buscar producto..."
                    className="aura-input sm:w-56 text-xs"
                  />
                </div>

                {/* Filtro por categoría para seleccionar productos */}
                <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar productos por categoría">
                  <button
                    type="button"
                    onClick={() => setUpsellFilterCat("")}
                    className={`min-h-[40px] px-3 rounded-md text-xs font-semibold border ${
                      upsellFilterCat === ""
                        ? "bg-ink text-ivory border-ink"
                        : "bg-ivory text-ink border-sandBorder hover:bg-sand"
                    }`}
                  >
                    Todas ({data.products.length})
                  </button>
                  {upsellCategories.map((c) => (
                    <button
                      key={c.handle}
                      type="button"
                      onClick={() => setUpsellFilterCat(c.handle)}
                      className={`min-h-[40px] px-3 rounded-md text-xs font-semibold border ${
                        upsellFilterCat === c.handle
                          ? "bg-ink text-ivory border-ink"
                          : "bg-ivory text-ink border-sandBorder hover:bg-sand"
                      }`}
                    >
                      {c.name} (
                      {
                        data.products.filter(
                          (p) => p.category_handle === c.handle
                        ).length
                      }
                      )
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {data.products
                    .filter((p) => {
                      if (upsellFilterCat && p.category_handle !== upsellFilterCat)
                        return false;
                      if (
                        upsellFilterSearch.trim() &&
                        !`${p.title} ${p.material} ${p.category}`
                          .toLowerCase()
                          .includes(upsellFilterSearch.trim().toLowerCase())
                      )
                        return false;
                      return true;
                    })
                    .map((p) => {
                      const checked = upsellSelectedIds.includes(p.id);
                      const img = resolveImageUrl(p.images[0] || p.thumbnail);
                      return (
                        <label
                          key={p.id}
                          className={`min-h-[56px] p-2.5 rounded-md border flex items-center gap-3 cursor-pointer ${
                            checked
                              ? "border-gold bg-sand/70 ring-1 ring-gold"
                              : "border-sandBorder bg-ivory hover:bg-sand/30"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => handleToggleUpsellProduct(p.id)}
                            className="w-4 h-4 accent-[#8B6720] shrink-0"
                          />
                          {img ? (
                            <img
                              src={img}
                              alt={p.title}
                              className="w-11 h-11 rounded object-cover border border-sandBorder shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded bg-sand shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-ink truncate">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-inkMuted truncate">
                              {p.category} · {formatCop(p.min_price_cop)}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                </div>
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
                No hay carritos abandonados pendientes en este momento. Agrega un producto en la tienda sin pagar o haz clic en &ldquo;Simular carrito abandonado&rdquo;.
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

      {/* Pestaña Pagos y Bold */}
      {!loading && !error && data && tab === "payments" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveBoldSettings}
              className="lg:col-span-7 bg-white border border-sandBorder rounded-lg p-5 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sandBorder pb-3">
                <div>
                  <h2 className="font-serif text-2xl font-semibold text-ink">
                    Pasarela de pagos Bold Colombia
                  </h2>
                  <p className="text-xs text-inkMuted mt-0.5">
                    Configura tu llave API de Bold (`integrations.api.bold.co`) o mantén el proveedor simulado para pruebas sin cobro real.
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded text-xs font-semibold ${
                    paymentSettings?.has_api_key
                      ? "bg-green-100 text-green-900"
                      : "bg-sand text-ink"
                  }`}
                >
                  {paymentSettings?.has_api_key
                    ? `Llave configurada (${paymentSettings.api_key_masked})`
                    : "Sin llave Bold guardada"}
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink">
                  Proveedor de pago activo en la tienda
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="min-h-[56px] flex items-start gap-2.5 p-3 border border-sandBorder rounded-md bg-ivory cursor-pointer">
                    <input
                      type="radio"
                      name="active_provider"
                      value="pp_system_default"
                      checked={activeProviderDraft === "pp_system_default"}
                      onChange={() => setActiveProviderDraft("pp_system_default")}
                      className="mt-1 accent-[#8B6720]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-ink">
                        Simulado (pp_system_default)
                      </span>
                      <span className="block text-xs text-inkMuted">
                        Ideal para demostraciones sin tarjeta real.
                      </span>
                    </span>
                  </label>

                  <label className="min-h-[56px] flex items-start gap-2.5 p-3 border border-sandBorder rounded-md bg-ivory cursor-pointer">
                    <input
                      type="radio"
                      name="active_provider"
                      value="bold"
                      checked={activeProviderDraft === "bold"}
                      onChange={() => setActiveProviderDraft("bold")}
                      className="mt-1 accent-[#8B6720]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-ink">
                        Bold Colombia (Link de Pago)
                      </span>
                      <span className="block text-xs text-inkMuted">
                        Genera enlaces reales con PSE, Nequi y tarjetas.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bold-env"
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    Entorno Bold
                  </label>
                  <select
                    id="bold-env"
                    value={boldEnvDraft}
                    onChange={(e) =>
                      setBoldEnvDraft(
                        e.target.value === "production" ? "production" : "sandbox"
                      )
                    }
                    className="aura-input"
                  >
                    <option value="sandbox">Pruebas (Sandbox)</option>
                    <option value="production">Producción</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bold-callback"
                    className="block text-xs font-semibold text-ink mb-1"
                  >
                    URL de retorno tras pagar (opcional HTTPS)
                  </label>
                  <input
                    id="bold-callback"
                    type="url"
                    placeholder="https://tutienda.com/checkout"
                    value={boldCallbackDraft}
                    onChange={(e) => setBoldCallbackDraft(e.target.value)}
                    className="aura-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="bold-api-key"
                    className="block text-xs font-semibold text-ink"
                  >
                    Llave de identidad Bold (Authorization x-api-key)
                  </label>
                  <span className="block text-xs text-inkMuted mb-1">
                    {paymentSettings?.has_api_key
                      ? `Guardada: ${paymentSettings.api_key_masked}. Déjala vacía para conservarla.`
                      : "Pega aquí la llave API de tu panel Bold."}
                  </span>
                  <input
                    id="bold-api-key"
                    type="password"
                    autoComplete="new-password"
                    placeholder={
                      paymentSettings?.has_api_key
                        ? "•••••••••••••••• (conservar actual)"
                        : "Pega tu x-api-key de Bold"
                    }
                    value={boldApiKeyInput}
                    onChange={(e) => setBoldApiKeyInput(e.target.value)}
                    className="aura-input font-mono text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bold-webhook-secret"
                    className="block text-xs font-semibold text-ink"
                  >
                    Llave secreta Webhook Bold (opcional)
                  </label>
                  <span className="block text-xs text-inkMuted mb-1">
                    {paymentSettings?.has_webhook_secret
                      ? "Secreto configurado. Déjalo vacío para conservarlo."
                      : "Para validar firma de eventos en producción."}
                  </span>
                  <input
                    id="bold-webhook-secret"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Opcional: secreto webhook Bold"
                    value={boldWebhookSecretInput}
                    onChange={(e) => setBoldWebhookSecretInput(e.target.value)}
                    className="aura-input font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink">
                  Métodos de pago habilitados en el Link de Pagos Bold
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ["CREDIT_CARD", "Tarjeta"],
                      ["PSE", "PSE"],
                      ["NEQUI", "Nequi"],
                      ["BOTON_BANCOLOMBIA", "Bancolombia"],
                    ] as const
                  ).map(([code, label]) => (
                    <label
                      key={code}
                      className="min-h-[44px] flex items-center gap-2 px-3 border border-sandBorder rounded-md bg-ivory text-xs font-medium text-ink cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={boldMethodsDraft.includes(code)}
                        onChange={() => handleToggleBoldMethod(code)}
                        className="accent-[#8B6720]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-sandBorder pt-4">
                <div>
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Pago Contra Entrega en Colombia
                  </h3>
                  <p className="text-xs text-inkMuted mt-0.5">
                    Permite al cliente pagar el 100% al recibir o asegurar su pedido adelantando un porcentaje.
                  </p>
                </div>

                <label className="min-h-[44px] flex items-center gap-2.5 p-3 rounded-md border border-sandBorder bg-ivory cursor-pointer text-sm font-semibold text-ink">
                  <input
                    type="checkbox"
                    checked={codEnabledDraft}
                    onChange={(e) => setCodEnabledDraft(e.target.checked)}
                    className="accent-[#8B6720]"
                  />
                  <span>Habilitar Pago Contra Entrega en el Checkout</span>
                </label>

                {codEnabledDraft && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="min-h-[52px] flex items-start gap-2.5 p-3 rounded-md border border-sandBorder bg-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={codAllowFullDraft}
                        onChange={(e) => setCodAllowFullDraft(e.target.checked)}
                        className="mt-1 accent-[#8B6720]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-ink">
                          Permitir pago 100% al recibir
                        </span>
                        <span className="block text-xs text-inkMuted">
                          El cliente paga el total completo cuando llega el mensajero.
                        </span>
                      </span>
                    </label>

                    <label className="min-h-[52px] flex items-start gap-2.5 p-3 rounded-md border border-sandBorder bg-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={codAllowAdvanceDraft}
                        onChange={(e) => setCodAllowAdvanceDraft(e.target.checked)}
                        className="mt-1 accent-[#8B6720]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-ink">
                          Permitir adelantar un %
                        </span>
                        <span className="block text-xs text-inkMuted">
                          Cobra un anticipo inicial (Bold o Demo) y el resto al entregar.
                        </span>
                      </span>
                    </label>

                    {codAllowAdvanceDraft && (
                      <div className="sm:col-span-2 p-3 rounded-md bg-sand/70 border border-sandBorder flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <label
                            htmlFor="cod-advance-pct"
                            className="block text-xs font-semibold text-ink"
                          >
                            Porcentaje de anticipo requerido (%)
                          </label>
                          <span className="block text-xs text-inkMuted">
                            Ejemplo sobre $ 200.000 COP: anticipo{" "}
                            {formatCop(
                              Math.round(
                                (200000 *
                                  Math.min(
                                    95,
                                    Math.max(5, Number(codAdvancePercentDraft) || 30)
                                  )) /
                                  100
                              )
                            )}{" "}
                            hoy y saldo contra entrega.
                          </span>
                        </div>
                        <input
                          id="cod-advance-pct"
                          type="number"
                          min={5}
                          max={95}
                          value={codAdvancePercentDraft}
                          onChange={(e) => setCodAdvancePercentDraft(e.target.value)}
                          className="aura-input w-24 text-center font-semibold"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {boldTestResult && (
                <div
                  role="status"
                  className={`p-3 rounded-md border text-xs ${
                    boldTestResult.ok
                      ? "bg-green-50 border-green-300 text-green-900"
                      : "bg-amber-50 border-amber-300 text-ink"
                  }`}
                >
                  <p className="font-semibold">
                    {boldTestResult.ok
                      ? "Conexión con Bold exitosa"
                      : `Respuesta de Bold${boldTestResult.status ? ` (HTTP ${boldTestResult.status})` : ""}`}
                  </p>
                  <p className="mt-1">{boldTestResult.message}</p>
                </div>
              )}

                <p className="text-xs text-inkMuted">
                  Estado: <strong className="text-ink">Sincronizado en vivo con Lety.ai y WhatsApp</strong> (<code className="font-mono">/agent/tools/get_store_features</code>). Cualquier cambio que guardes en Bold, Contra Entrega, Upsell, Promociones o Catálogo se refleja de inmediato en el asesor.{" "}
                  <Link href="/whatsapp" className="underline font-semibold text-goldDark">
                    Probar en Asesor WhatsApp
                  </Link>
                </p>

                <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingBold}
                  className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
                >
                  {savingBold ? "Guardando..." : "Guardar configuración Bold"}
                </button>
                <button
                  type="button"
                  disabled={testingBold}
                  onClick={() => void handleTestBoldConnection()}
                  className="min-h-[44px] px-4 rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
                >
                  {testingBold ? "Probando Bold API..." : "Probar conexión con Bold API"}
                </button>
                {paymentSettings?.has_api_key && (
                  <button
                    type="button"
                    disabled={savingBold}
                    onClick={() => void handleClearBoldKeys()}
                    className="min-h-[44px] px-4 rounded-md border border-sandBorder bg-white text-sm font-medium text-ink hover:bg-sand"
                  >
                    Limpiar llaves
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
                <h3 className="font-serif text-xl font-semibold text-ink">
                  URL de Webhook para tu cuenta Bold
                </h3>
                <p className="text-xs text-inkMuted">
                  Copia esta ruta en el panel de desarrolladores de Bold para recibir notificaciones automáticas (<code className="font-mono">SALE_APPROVED</code>, <code className="font-mono">SALE_REJECTED</code>) y cerrar pedidos en Medusa.
                </p>
                <div className="p-3 rounded bg-ivory border border-sandBorder font-mono text-xs break-all text-ink">
                  {paymentSettings?.webhook_endpoint ||
                    `${MEDUSA_BACKEND_URL}/hooks/payment/bold`}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      paymentSettings?.webhook_endpoint ||
                      `${MEDUSA_BACKEND_URL}/hooks/payment/bold`;
                    void navigator.clipboard?.writeText(url);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 2500);
                  }}
                  className="min-h-[44px] px-4 rounded-md border border-sandBorder bg-white text-xs font-semibold text-ink hover:bg-sand"
                >
                  {copiedWebhook ? "URL copiada al portapapeles" : "Copiar URL de webhook"}
                </button>
              </div>

              <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
                <h3 className="font-serif text-xl font-semibold text-ink">
                  Eventos Webhook recibidos
                </h3>
                {!paymentSettings?.webhook_events?.length ? (
                  <p className="text-xs text-inkMuted">
                    Aún no se han recibido notificaciones desde Bold en <code className="font-mono">/hooks/payment/bold</code>.
                  </p>
                ) : (
                  <ul className="divide-y divide-sandBorder text-xs max-h-72 overflow-y-auto">
                    {paymentSettings.webhook_events.map((ev) => (
                      <li key={ev.id} className="py-2.5 space-y-0.5">
                        <p className="font-semibold text-ink">
                          {ev.event_type || "EVENTO"} {ev.subject ? `· ${ev.subject}` : ""}
                        </p>
                        <p className="text-inkMuted font-mono">
                          {ev.cart_id ? `Carrito: ${ev.cart_id}` : ev.event_id || "Sin cart_id"}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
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
                    <div className="space-y-0.5">
                      <p className="font-semibold text-ink">
                        Pedido #{o.display_id} · {o.status}
                      </p>
                      <p className="text-xs text-inkMuted">{o.email}</p>
                      {o.payment_plan?.payment_mode === "cod_full" && (
                        <p className="text-xs font-semibold text-goldDark">
                          Contra entrega 100% · Cobrar {formatCop(o.payment_plan.collect_on_delivery_cop)} al entregar
                        </p>
                      )}
                      {o.payment_plan?.payment_mode === "cod_advance" && (
                        <p className="text-xs font-semibold text-goldDark">
                          Anticipo {o.payment_plan.advance_percent}% ({formatCop(o.payment_plan.paid_now_cop)}) · Cobrar{" "}
                          {formatCop(o.payment_plan.collect_on_delivery_cop)} al entregar
                        </p>
                      )}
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

      {/* Pestaña Marca y Personalización */}
      {!loading && !error && data && tab === "brand" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveBrandSettings}
            className="lg:col-span-7 bg-white border border-sandBorder rounded-lg p-5 space-y-5"
          >
            <div className="border-b border-sandBorder pb-3">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Logotipo, marca y paleta de colores
              </h2>
              <p className="text-xs text-inkMuted mt-0.5">
                Personaliza el logotipo (también actualiza el favicon de la pestaña), el nombre visible y todos los colores de tu tienda al instante.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="brand-name-input"
                  className="block text-xs font-semibold text-ink mb-1"
                >
                  Nombre visible de la marca
                </label>
                <input
                  id="brand-name-input"
                  type="text"
                  required
                  value={brandDraft.brand_name}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({
                      ...prev,
                      brand_name: e.target.value,
                    }))
                  }
                  className="aura-input"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-tagline-input"
                  className="block text-xs font-semibold text-ink mb-1"
                >
                  Texto de la franja superior
                </label>
                <input
                  id="brand-tagline-input"
                  type="text"
                  value={brandDraft.tagline}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({
                      ...prev,
                      tagline: e.target.value,
                    }))
                  }
                  className="aura-input text-xs"
                />
              </div>
            </div>

            <div className="p-4 rounded-md bg-ivory border border-sandBorder space-y-3">
              <p className="text-xs font-semibold text-ink">
                Logotipo y Favicon de la tienda
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-16 h-16 rounded-lg border border-sandBorder bg-white flex items-center justify-center p-1.5 shrink-0">
                  <img
                    src={brandDraft.logo_data_url || "/favicon.svg"}
                    alt="Vista previa de logotipo"
                    className="w-full h-full object-contain rounded"
                  />
                </div>
                <div className="space-y-2 flex-1 min-w-[220px]">
                  <input
                    id="brand-logo-file"
                    type="file"
                    accept=".png,.svg,.jpg,.jpeg,.webp,image/png,image/svg+xml,image/jpeg,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      void handleLogoFileUpload(f);
                    }}
                    className="block text-xs text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBrandDraft((prev) => ({
                          ...prev,
                          logo_data_url: "/favicon.svg",
                        }))
                      }
                      className="min-h-[36px] px-3 rounded border border-sandBorder bg-white text-xs font-medium text-ink hover:bg-sand"
                    >
                      Usar logotipo Aura original
                    </button>
                  </div>
                </div>
              </div>
              <div>
                <label
                  htmlFor="brand-logo-url"
                  className="block text-[11px] text-inkMuted mb-1"
                >
                  O pega una URL externa de imagen (https://...)
                </label>
                <input
                  id="brand-logo-url"
                  type="text"
                  value={brandDraft.logo_data_url}
                  onChange={(e) =>
                    setBrandDraft((prev) => ({
                      ...prev,
                      logo_data_url: e.target.value,
                    }))
                  }
                  className="aura-input font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">
                Paletas rápidas recomendadas (1 clic)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {BRAND_COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.preset_name}
                    type="button"
                    onClick={() =>
                      setBrandDraft((prev) => ({
                        ...prev,
                        color_ivory: preset.color_ivory,
                        color_sand: preset.color_sand,
                        color_sand_border: preset.color_sand_border,
                        color_ink: preset.color_ink,
                        color_ink_muted: preset.color_ink_muted,
                        color_gold: preset.color_gold,
                        color_gold_light: preset.color_gold_light,
                        color_gold_dark: preset.color_gold_dark,
                        preset_name: preset.preset_name,
                      }))
                    }
                    className={`min-h-[44px] p-2 rounded-md border text-left text-xs transition-colors ${
                      brandDraft.preset_name === preset.preset_name
                        ? "border-gold bg-sand font-semibold"
                        : "border-sandBorder bg-ivory hover:bg-sand/60"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 mb-1">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.color_ivory }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.color_ink }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: preset.color_gold }}
                      />
                    </span>
                    <span className="block truncate text-ink">
                      {preset.preset_name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">
                Personalización manual de colores (Hex)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ["color_ivory", "Fondo principal de la tienda"],
                    ["color_sand", "Fondo secundario y tarjetas"],
                    ["color_sand_border", "Bordes y separadores"],
                    ["color_ink", "Botones principales y títulos"],
                    ["color_ink_muted", "Textos secundarios"],
                    ["color_gold", "Color de acento / botones CTA"],
                    ["color_gold_light", "Resaltado suave / insignias"],
                    ["color_gold_dark", "Acento oscuro legible"],
                  ] as const
                ).map(([fieldKey, label]) => (
                  <label
                    key={fieldKey}
                    className="flex items-center justify-between gap-2 p-2.5 rounded border border-sandBorder bg-ivory text-xs"
                  >
                    <span className="font-medium text-ink">{label}</span>
                    <span className="flex items-center gap-2 shrink-0">
                      <input
                        type="color"
                        aria-label={label}
                        value={brandDraft[fieldKey]}
                        onChange={(e) =>
                          setBrandDraft((prev) => ({
                            ...prev,
                            preset_name: "Personalizado",
                            [fieldKey]: e.target.value.toUpperCase(),
                          }))
                        }
                        className="w-8 h-8 rounded border border-sandBorder cursor-pointer bg-transparent p-0"
                      />
                      <input
                        type="text"
                        aria-label={`${label} hex`}
                        value={brandDraft[fieldKey]}
                        onChange={(e) =>
                          setBrandDraft((prev) => ({
                            ...prev,
                            preset_name: "Personalizado",
                            [fieldKey]: e.target.value.toUpperCase(),
                          }))
                        }
                        className="w-20 px-2 py-1 rounded border border-sandBorder bg-white font-mono text-xs text-ink"
                      />
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="submit"
                disabled={savingBrand}
                className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
              >
                {savingBrand
                  ? "Aplicando en toda la tienda..."
                  : "Guardar personalización en la tienda"}
              </button>
              <button
                type="button"
                disabled={savingBrand}
                onClick={() => void handleResetBrandDefaults()}
                className="min-h-[44px] px-4 rounded-md border border-sandBorder bg-white text-sm font-medium text-ink hover:bg-sand"
              >
                Restaurar diseño original Aura
              </button>
            </div>
          </form>

          {/* Vista previa en vivo de marca */}
          <div className="lg:col-span-5 bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Vista previa en tiempo real
            </h3>
            <p className="text-xs text-inkMuted">
              Así lucirá tu encabezado, botones y paleta en toda la tienda al guardar.
            </p>
            <div
              className="rounded-lg border overflow-hidden shadow-sm"
              style={{
                backgroundColor: brandDraft.color_ivory,
                borderColor: brandDraft.color_sand_border,
                color: brandDraft.color_ink,
              }}
            >
              <div
                className="px-3 py-1.5 text-[11px] text-center"
                style={{
                  backgroundColor: brandDraft.color_ink,
                  color: brandDraft.color_ivory,
                }}
              >
                {brandDraft.tagline || "Franja superior informativa"}
              </div>
              <div
                className="px-4 py-3 border-b flex items-center justify-between gap-2"
                style={{ borderColor: brandDraft.color_sand_border }}
              >
                <span className="inline-flex items-center gap-2 font-serif text-lg font-semibold">
                  <img
                    src={brandDraft.logo_data_url || "/favicon.svg"}
                    alt="Preview logo"
                    className="w-6 h-6 rounded object-contain"
                  />
                  <span>{brandDraft.brand_name || "Tu tienda"}</span>
                </span>
                <span
                  className="px-2.5 py-1 rounded text-xs font-semibold"
                  style={{
                    backgroundColor: brandDraft.color_ink,
                    color: brandDraft.color_ivory,
                  }}
                >
                  Carrito 0
                </span>
              </div>
              <div className="p-4 space-y-3">
                <span
                  className="inline-block px-2 py-0.5 rounded text-[11px] font-bold"
                  style={{
                    backgroundColor: brandDraft.color_gold_light,
                    color: brandDraft.color_ink,
                  }}
                >
                  Paleta: {brandDraft.preset_name}
                </span>
                <p className="font-serif text-2xl font-semibold leading-tight">
                  Productos destacados para tu tienda
                </p>
                <p
                  className="text-xs"
                  style={{ color: brandDraft.color_ink_muted }}
                >
                  Precios en pesos colombianos, envíos y asesoría por WhatsApp.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span
                    className="px-3 py-2 rounded text-xs font-semibold"
                    style={{
                      backgroundColor: brandDraft.color_ink,
                      color: brandDraft.color_ivory,
                    }}
                  >
                    Explorar catálogo
                  </span>
                  <span
                    className="px-3 py-2 rounded text-xs font-semibold text-white"
                    style={{ backgroundColor: brandDraft.color_gold }}
                  >
                    Probar WhatsApp AI
                  </span>
                </div>
                <div
                  className="p-3 rounded border text-xs"
                  style={{
                    backgroundColor: brandDraft.color_sand,
                    borderColor: brandDraft.color_sand_border,
                  }}
                >
                  Tarjeta secundaria de producto · Desde $ 159.000 COP
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pestaña Excel, CSV y Google Sheets */}
      {!loading && !error && data && tab === "sync" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Cargar catálogo desde Excel (.xlsx) o CSV
              </h2>
              <a
                href={`${MEDUSA_BACKEND_URL}/admin-demo/export?format=sample-xlsx`}
                className="min-h-[44px] px-4 inline-flex items-center rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark"
              >
                Descargar Excel de muestra (.xlsx)
              </a>
            </div>
            <p className="text-xs text-inkMuted">
              Sube directamente un archivo <strong>.xlsx</strong> (se carga en automático en Medusa actualizando SKUs existentes o creando productos nuevos) o pega filas CSV abajo.
            </p>
            <input
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void handleUploadExcelFile(file);
              }}
              className="block text-xs text-ink"
            />
            {importingExcel && (
              <p className="text-xs font-semibold text-goldDark" role="status">
                Procesando archivo Excel y cargando productos en Medusa...
              </p>
            )}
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
              disabled={!csvText.trim() || importingExcel}
              className="min-h-[44px] px-5 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              Aplicar importación CSV en Medusa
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
        </>
      )}
    </div>
  );
}
