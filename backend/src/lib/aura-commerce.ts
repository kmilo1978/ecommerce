import { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  ProductStatus,
  PromotionActions,
} from "@medusajs/framework/utils";
import {
  getWhatsAppAlertSettings,
  listFlashSales,
  listShippingZones,
  triggerWhatsAppAlert,
  upsertCustomerAccount,
} from "./aura-suite";
import {
  addShippingMethodToCartWorkflow,
  addToCartWorkflow,
  completeCartWorkflow,
  createCartWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createInventoryLevelsWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  createPromotionsWorkflow,
  deleteProductVariantsWorkflow,
  deletePromotionsWorkflow,
  updateCartPromotionsWorkflow,
  updateCartWorkflow,
  updateInventoryLevelsWorkflow,
  updateProductOptionsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
  updatePromotionsWorkflow,
} from "@medusajs/medusa/core-flows";

export type RichVariant = {
  id: string;
  title: string;
  sku: string;
  color: string;
  size?: string;
  audience?: string;
  price_cop: number;
  compare_at_price_cop: number | null;
  price_usd: number | null;
  discount_pct: number;
  inventory_qty: number;
  inventory_item_id: string | null;
  inventory_level_id: string | null;
  location_id: string | null;
  simulated_demo_data: boolean;
};

export type RichProduct = {
  id: string;
  base_sku: string;
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  seo_title?: string;
  seo_description?: string;
  category: string;
  category_handle: string;
  material: string;
  color: string;
  images: string[];
  thumbnail: string;
  variants: RichVariant[];
  min_price_cop: number;
  max_discount_pct: number;
  total_inventory: number;
  simulated_demo_data: boolean;
};

const PRODUCT_GRAPH_FIELDS = [
  "id",
  "title",
  "subtitle",
  "description",
  "handle",
  "status",
  "thumbnail",
  "metadata",
  "images.id",
  "images.url",
  "categories.id",
  "categories.name",
  "categories.handle",
  "variants.id",
  "variants.title",
  "variants.sku",
  "variants.metadata",
  "variants.prices.amount",
  "variants.prices.currency_code",
  "variants.inventory_items.inventory_item_id",
  "variants.inventory_items.inventory.id",
  "variants.inventory_items.inventory.location_levels.id",
  "variants.inventory_items.inventory.location_levels.location_id",
  "variants.inventory_items.inventory.location_levels.stocked_quantity",
  "variants.inventory_items.inventory.location_levels.reserved_quantity",
];

let tablesReady = false;
let tablesInitPromise: Promise<void> | null = null;

export async function ensureDemoTables(container: MedusaContainer): Promise<void> {
  if (tablesReady) return;
  if (tablesInitPromise) return tablesInitPromise;
  tablesInitPromise = (async () => {
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_leads (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      interest TEXT,
      source TEXT DEFAULT 'whatsapp_simulator',
      cart_id TEXT,
      metadata JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_conversations (
      id SERIAL PRIMARY KEY,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL,
      message TEXT NOT NULL,
      intent TEXT,
      cart_id TEXT,
      order_id TEXT,
      payload JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_promotion_meta (
      promotion_id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      is_featured_in_cart BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_abandoned_carts (
      cart_id TEXT PRIMARY KEY,
      customer_name TEXT,
      customer_phone TEXT,
      customer_email TEXT,
      status TEXT DEFAULT 'abandoned',
      recovery_promo_code TEXT,
      recovery_message TEXT,
      last_activity_at TIMESTAMPTZ DEFAULT NOW(),
      recovered_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_upsell_rules (
      category_handle TEXT PRIMARY KEY,
      mode TEXT NOT NULL DEFAULT 'auto',
      selected_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      custom_reason TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_payment_settings (
      id TEXT PRIMARY KEY,
      active_provider TEXT NOT NULL DEFAULT 'pp_system_default',
      bold_environment TEXT NOT NULL DEFAULT 'sandbox',
      bold_api_key TEXT,
      bold_webhook_secret TEXT,
      bold_payment_methods JSONB NOT NULL DEFAULT '["CREDIT_CARD","PSE","NEQUI","BOTON_BANCOLOMBIA"]'::jsonb,
      bold_callback_url TEXT,
      cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      cod_allow_full BOOLEAN NOT NULL DEFAULT TRUE,
      cod_allow_advance BOOLEAN NOT NULL DEFAULT TRUE,
      cod_advance_percent INTEGER NOT NULL DEFAULT 30,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    ALTER TABLE aura_payment_settings
      ADD COLUMN IF NOT EXISTS cod_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS cod_allow_full BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS cod_allow_advance BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS cod_advance_percent INTEGER NOT NULL DEFAULT 30;
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_payment_plans (
      cart_id TEXT PRIMARY KEY,
      order_id TEXT,
      payment_mode TEXT NOT NULL DEFAULT 'prepaid',
      advance_percent INTEGER NOT NULL DEFAULT 0,
      total_cop NUMERIC NOT NULL DEFAULT 0,
      paid_now_cop NUMERIC NOT NULL DEFAULT 0,
      collect_on_delivery_cop NUMERIC NOT NULL DEFAULT 0,
      gateway_used TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_bold_webhooks (
      id SERIAL PRIMARY KEY,
      event_id TEXT,
      event_type TEXT,
      subject TEXT,
      cart_id TEXT,
      payload JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_brand_settings (
      id TEXT PRIMARY KEY,
      brand_name TEXT NOT NULL DEFAULT 'Aura Jewelry',
      tagline TEXT NOT NULL DEFAULT 'Catálogo de demostración Aura Jewelry: precios en pesos colombianos (COP) e inventarios simulados.',
      logo_data_url TEXT,
      color_ivory TEXT NOT NULL DEFAULT '#FAF8F5',
      color_sand TEXT NOT NULL DEFAULT '#EFE9DF',
      color_sand_border TEXT NOT NULL DEFAULT '#E0D7C8',
      color_ink TEXT NOT NULL DEFAULT '#141414',
      color_ink_muted TEXT NOT NULL DEFAULT '#4A4640',
      color_gold TEXT NOT NULL DEFAULT '#8B6720',
      color_gold_light TEXT NOT NULL DEFAULT '#C9A24D',
      color_gold_dark TEXT NOT NULL DEFAULT '#7A5818',
      preset_name TEXT DEFAULT 'Aura Clásico',
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  tablesReady = true;
  })().catch((err) => {
    tablesInitPromise = null;
    throw err;
  });
  return tablesInitPromise;
}

export function formatCop(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(amount);
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export async function getRichCatalog(
  container: MedusaContainer,
  filters?: {
    query?: string;
    category?: string;
    maxPriceCop?: number;
    minPriceCop?: number;
    onlyDiscounted?: boolean;
    onlyInStock?: boolean;
  }
): Promise<RichProduct[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: rawProducts } = await query.graph({
    entity: "product",
    fields: PRODUCT_GRAPH_FIELDS,
    filters: { status: "published" },
  });

  const mapped: RichProduct[] = (rawProducts as Record<string, unknown>[]).map(
    (p) => {
      const meta = (p.metadata as Record<string, unknown>) || {};
      const cats = (p.categories as { name: string; handle: string }[]) || [];
      const primaryCat = cats[0] || { name: "Joyería", handle: "joyeria" };
      const rawImgs = ((p.images as { url: string }[]) || []).map((i) => i.url);
      const thumb = (p.thumbnail as string) || rawImgs[0] || "";
      const rawVariants = (p.variants as Record<string, unknown>[]) || [];

      const variants: RichVariant[] = rawVariants.map((v) => {
        const vMeta = (v.metadata as Record<string, unknown>) || {};
        const prices =
          (v.prices as { amount: number; currency_code: string }[]) || [];
        const copObj = prices.find(
          (pr) => pr.currency_code?.toLowerCase() === "cop"
        );
        const usdObj = prices.find(
          (pr) => pr.currency_code?.toLowerCase() === "usd"
        );
        const priceCop = Number(copObj?.amount || 0);
        const compareCop = vMeta.compare_at_price_cop
          ? Number(vMeta.compare_at_price_cop)
          : null;
        const discountPct =
          compareCop && compareCop > priceCop
            ? Math.round((1 - priceCop / compareCop) * 100)
            : Number(vMeta.discount_pct || 0);

        const invItems =
          (v.inventory_items as {
            inventory_item_id: string;
            inventory?: {
              id: string;
              location_levels?: {
                id: string;
                location_id: string;
                stocked_quantity: number;
                reserved_quantity: number;
              }[];
            };
          }[]) || [];
        const firstInv = invItems[0];
        const level = firstInv?.inventory?.location_levels?.[0];
        const available = level
          ? Math.max(
              0,
              Number(level.stocked_quantity || 0) -
                Number(level.reserved_quantity || 0)
            )
          : 0;

        return {
          id: String(v.id),
          title: String(v.title || "Única"),
          sku: String(v.sku || ""),
          color: String(vMeta.color || meta.color || v.title || ""),
          size: String(vMeta.size || ""),
          audience: String(vMeta.audience || ""),
          price_cop: priceCop,
          compare_at_price_cop: compareCop,
          price_usd: usdObj ? Number(usdObj.amount) : null,
          discount_pct: discountPct,
          inventory_qty: available,
          inventory_item_id: firstInv?.inventory_item_id || null,
          inventory_level_id: level?.id || null,
          location_id: level?.location_id || null,
          simulated_demo_data: true,
        };
      });

      const minPrice = variants.length
        ? Math.min(...variants.map((v) => v.price_cop))
        : 0;
      const maxDiscount = variants.length
        ? Math.max(...variants.map((v) => v.discount_pct))
        : 0;
      const totalInv = variants.reduce((acc, v) => acc + v.inventory_qty, 0);

      return {
        id: String(p.id),
        base_sku: String(meta.base_sku || ""),
        handle: String(p.handle || ""),
        title: String(p.title || ""),
        subtitle: String(p.subtitle || ""),
        description: String(p.description || ""),
        seo_title: String(meta.seo_title || ""),
        seo_description: String(meta.seo_description || ""),
        category: primaryCat.name,
        category_handle: primaryCat.handle,
        material: String(meta.material || ""),
        color: String(meta.color || ""),
        images: rawImgs.length ? rawImgs : thumb ? [thumb] : [],
        thumbnail: thumb,
        variants,
        min_price_cop: minPrice,
        max_discount_pct: maxDiscount,
        total_inventory: totalInv,
        simulated_demo_data: true,
      };
    }
  );

  return mapped.filter((p) => {
    if (filters?.category) {
      const catNorm = normalizeText(filters.category);
      if (
        normalizeText(p.category_handle) !== catNorm &&
        normalizeText(p.category) !== catNorm &&
        !normalizeText(p.category).includes(catNorm)
      ) {
        return false;
      }
    }
    if (filters?.query) {
      const qNorm = normalizeText(filters.query);
      const words = qNorm.split(/\s+/).filter((w) => w.length >= 2);
      const haystack = normalizeText(
        `${p.title} ${p.description} ${p.category} ${p.material} ${p.color} ${p.base_sku} ${p.variants.map((v) => `${v.sku} ${v.title}`).join(" ")}`
      );
      const matches = words.every((w) => haystack.includes(w));
      if (!matches) return false;
    }
    if (filters?.maxPriceCop && p.min_price_cop > filters.maxPriceCop) {
      return false;
    }
    if (filters?.minPriceCop && p.min_price_cop < filters.minPriceCop) {
      return false;
    }
    if (filters?.onlyDiscounted && p.max_discount_pct <= 0) {
      return false;
    }
    if (filters?.onlyInStock && p.total_inventory <= 0) {
      return false;
    }
    return true;
  });
}

export async function findProductOrVariant(
  container: MedusaContainer,
  identifier: string,
  preferredVariant?: string
): Promise<{ product: RichProduct; variant: RichVariant } | null> {
  const catalog = await getRichCatalog(container);
  const idNorm = normalizeText(identifier);

  let matchedProduct = catalog.find(
    (p) =>
      p.id === identifier ||
      p.handle === identifier ||
      p.base_sku.toLowerCase() === identifier.toLowerCase() ||
      p.variants.some(
        (v) => v.id === identifier || v.sku.toLowerCase() === identifier.toLowerCase()
      )
  );

  if (!matchedProduct) {
    matchedProduct = catalog.find((p) =>
      normalizeText(p.title).includes(idNorm)
    );
  }

  if (!matchedProduct) {
    const tokens = idNorm.split(/\s+/).filter((t) => t.length >= 3);
    if (tokens.length) {
      matchedProduct = catalog.find((p) => {
        const hay = normalizeText(`${p.title} ${p.description} ${p.material}`);
        return tokens.some((t) => hay.includes(t));
      });
    }
  }

  if (!matchedProduct || !matchedProduct.variants.length) return null;

  let matchedVariant = matchedProduct.variants.find(
    (v) => v.id === identifier || v.sku.toLowerCase() === identifier.toLowerCase()
  );
  if (!matchedVariant && preferredVariant) {
    const prefNorm = normalizeText(preferredVariant);
    matchedVariant = matchedProduct.variants.find(
      (v) =>
        normalizeText(v.title).includes(prefNorm) ||
        normalizeText(v.color).includes(prefNorm)
    );
  }
  if (!matchedVariant) {
    matchedVariant =
      matchedProduct.variants.find((v) => v.inventory_qty > 0) ||
      matchedProduct.variants[0];
  }

  return { product: matchedProduct, variant: matchedVariant };
}

export async function getColombiaRegion(container: MedusaContainer) {
  const regionService = container.resolve(Modules.REGION);
  const regions = await regionService.listRegions({ currency_code: "cop" });
  if (regions.length) return regions[0];
  const all = await regionService.listRegions();
  return all[0];
}

export async function getCartDetails(
  container: MedusaContainer,
  cartId: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "email",
      "subtotal",
      "item_subtotal",
      "discount_total",
      "shipping_total",
      "tax_total",
      "total",
      "region_id",
      "completed_at",
      "shipping_address.*",
      "shipping_methods.*",
      "items.*",
      "promotions.*",
      "payment_collection.id",
      "payment_collection.amount",
      "payment_collection.status",
      "payment_collection.payment_sessions.*",
    ],
    filters: { id: cartId },
  });
  return (data as Record<string, unknown>[])[0] || null;
}

export async function createAndPopulateCart(
  container: MedusaContainer,
  items?: { variant_id: string; quantity: number }[],
  email?: string
) {
  const region = await getColombiaRegion(container);
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL);
  const channels = await salesChannelService.listSalesChannels();

  const { result: cart } = await createCartWorkflow(container).run({
    input: {
      region_id: region.id,
      currency_code: "cop",
      email: email || undefined,
      sales_channel_id: channels[0]?.id,
      items: items?.length ? items : undefined,
    },
  });

  return getCartDetails(container, cart.id);
}

export async function addItemsToCart(
  container: MedusaContainer,
  cartId: string,
  items: { variant_id: string; quantity: number }[]
) {
  await addToCartWorkflow(container).run({
    input: {
      cart_id: cartId,
      items,
    },
  });
  return getCartDetails(container, cartId);
}

export type PaymentPlanRecord = {
  cart_id: string;
  order_id: string | null;
  payment_mode: "prepaid" | "cod_full" | "cod_advance";
  advance_percent: number;
  total_cop: number;
  paid_now_cop: number;
  collect_on_delivery_cop: number;
  gateway_used: string;
};

export async function saveOrderPaymentPlan(
  container: MedusaContainer,
  input: {
    cartId: string;
    orderId?: string | null;
    paymentMode?: "prepaid" | "cod_full" | "cod_advance";
    advancePercent?: number;
    totalCop: number;
    gatewayUsed?: string;
  }
): Promise<PaymentPlanRecord> {
  await ensureDemoTables(container);
  const mode =
    input.paymentMode === "cod_full" || input.paymentMode === "cod_advance"
      ? input.paymentMode
      : "prepaid";
  const pct =
    mode === "cod_advance"
      ? Math.min(95, Math.max(5, Math.round(Number(input.advancePercent || 30))))
      : mode === "cod_full"
        ? 0
        : 100;
  const total = Math.max(0, Math.round(Number(input.totalCop || 0)));
  const paidNow =
    mode === "cod_full"
      ? 0
      : mode === "cod_advance"
        ? Math.round((total * pct) / 100)
        : total;
  const collectOnDelivery = Math.max(0, total - paidNow);
  const gatewayUsed =
    input.gatewayUsed ||
    (mode === "cod_full" ? "contra_entrega_100" : "pp_system_default");

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(
    `INSERT INTO aura_payment_plans (
       cart_id, order_id, payment_mode, advance_percent, total_cop,
       paid_now_cop, collect_on_delivery_cop, gateway_used
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (cart_id) DO UPDATE SET
       order_id = COALESCE(EXCLUDED.order_id, aura_payment_plans.order_id),
       payment_mode = EXCLUDED.payment_mode,
       advance_percent = EXCLUDED.advance_percent,
       total_cop = EXCLUDED.total_cop,
       paid_now_cop = EXCLUDED.paid_now_cop,
       collect_on_delivery_cop = EXCLUDED.collect_on_delivery_cop,
       gateway_used = EXCLUDED.gateway_used`,
    [
      input.cartId,
      input.orderId || null,
      mode,
      pct,
      total,
      paidNow,
      collectOnDelivery,
      gatewayUsed,
    ]
  );

  return {
    cart_id: input.cartId,
    order_id: input.orderId || null,
    payment_mode: mode,
    advance_percent: pct,
    total_cop: total,
    paid_now_cop: paidNow,
    collect_on_delivery_cop: collectOnDelivery,
    gateway_used: gatewayUsed,
  };
}

export async function prepareCheckoutForCart(
  container: MedusaContainer,
  params: {
    cartId: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
    address1?: string;
    city?: string;
    shippingOptionId?: string;
    completeOrder?: boolean;
    paymentMode?: "prepaid" | "cod_full" | "cod_advance";
    advancePercent?: number;
    gatewayUsed?: string;
  }
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const existingCart = await getCartDetails(container, params.cartId);
  if (!existingCart) {
    throw new Error(`Carrito no encontrado: ${params.cartId}`);
  }

  await updateCartWorkflow(container).run({
    input: {
      id: params.cartId,
      email: params.email || (existingCart.email as string) || "demo.cliente@aurajewelry.co",
      shipping_address: {
        first_name: params.firstName || "Cliente",
        last_name: params.lastName || "Demo Aura",
        phone: params.phone || "+57 300 000 0000",
        address_1: params.address1 || "Calle 85 # 12-40 (Dirección Demo)",
        city: params.city || "Bogotá",
        country_code: "co",
        postal_code: "110221",
      },
    },
  });

  const existingShippingMethods =
    (existingCart.shipping_methods as unknown[]) || [];
  if (!existingShippingMethods.length) {
    const { data: shippingOptions } = await query.graph({
      entity: "shipping_option",
      fields: ["id", "name"],
    });
    const chosenOptionId =
      params.shippingOptionId ||
      (shippingOptions as { id: string }[])[0]?.id;

    if (chosenOptionId) {
      await addShippingMethodToCartWorkflow(container).run({
        input: {
          cart_id: params.cartId,
          options: [{ id: chosenOptionId }],
        },
      });
    }
  }

  let updatedCart = await getCartDetails(container, params.cartId);
  let payColId = (updatedCart?.payment_collection as { id?: string } | null)?.id;

  if (!payColId) {
    const { result: payCol } = await createPaymentCollectionForCartWorkflow(
      container
    ).run({
      input: { cart_id: params.cartId },
    });
    payColId = payCol.id;
  }

  updatedCart = await getCartDetails(container, params.cartId);
  const existingSessions =
    ((updatedCart?.payment_collection as { payment_sessions?: unknown[] } | null)
      ?.payment_sessions as unknown[]) || [];
  if (payColId && !existingSessions.length) {
    await createPaymentSessionsWorkflow(container).run({
      input: {
        payment_collection_id: payColId,
        provider_id: "pp_system_default",
      },
    });
  }

  let completedOrder: Record<string, unknown> | null = null;
  if (params.completeOrder) {
    const { result: orderResult } = await completeCartWorkflow(container).run({
      input: { id: params.cartId },
    });
    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "status",
        "currency_code",
        "email",
        "subtotal",
        "shipping_total",
        "total",
        "created_at",
        "items.*",
        "shipping_address.*",
      ],
      filters: { id: orderResult.id },
    });
    completedOrder = (orders as Record<string, unknown>[])[0] || null;
    if (completedOrder) {
      await markCartRecovered(container, params.cartId);
      const custEmail = String(completedOrder.email || params.email || "");
      if (custEmail) {
        await upsertCustomerAccount(container, {
          name:
            `${params.firstName || ""} ${params.lastName || ""}`.trim() ||
            "Cliente Aura",
          email: custEmail,
          phone: params.phone,
          city: params.city,
          address_1: params.address1,
        }).catch(() => {});
      }
      await triggerWhatsAppAlert(container, {
        eventType: "new_order",
        message: `Nuevo pedido #${completedOrder.display_id} (${custEmail}) por ${formatCop(Number(completedOrder.total || 0))} COP.`,
      }).catch(() => {});
    }
  }

  const storefrontUrl =
    process.env.STOREFRONT_URL || "http://localhost:8000";
  const finalCart = await getCartDetails(container, params.cartId);
  const effectiveTotal = Number(
    completedOrder?.total ?? finalCart?.total ?? finalCart?.subtotal ?? 0
  );

  let paymentPlan: PaymentPlanRecord | null = null;
  if (params.paymentMode) {
    const rawSettings = await getRawPaymentSettings(container);
    const chosenPct =
      params.advancePercent !== undefined
        ? params.advancePercent
        : Number(rawSettings.cod_advance_percent ?? 30);

    paymentPlan = await saveOrderPaymentPlan(container, {
      cartId: params.cartId,
      orderId: completedOrder ? String(completedOrder.id) : null,
      paymentMode: params.paymentMode,
      advancePercent: chosenPct,
      totalCop: effectiveTotal,
      gatewayUsed: params.gatewayUsed,
    });
  } else if (completedOrder) {
    const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
      raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: PaymentPlanRecord[] }>;
    };
    const existingPlan = await pg.raw(
      `SELECT cart_id, order_id, payment_mode, advance_percent, total_cop, paid_now_cop, collect_on_delivery_cop, gateway_used
       FROM aura_payment_plans WHERE cart_id = ? LIMIT 1`,
      [params.cartId]
    );
    if (existingPlan.rows[0]) {
      await pg.raw(
        `UPDATE aura_payment_plans SET order_id = ? WHERE cart_id = ?`,
        [String(completedOrder.id), params.cartId]
      );
      paymentPlan = {
        ...existingPlan.rows[0],
        order_id: String(completedOrder.id),
        advance_percent: Number(existingPlan.rows[0].advance_percent || 0),
        total_cop: Number(existingPlan.rows[0].total_cop || 0),
        paid_now_cop: Number(existingPlan.rows[0].paid_now_cop || 0),
        collect_on_delivery_cop: Number(
          existingPlan.rows[0].collect_on_delivery_cop || 0
        ),
      };
    } else {
      paymentPlan = await saveOrderPaymentPlan(container, {
        cartId: params.cartId,
        orderId: String(completedOrder.id),
        paymentMode: "prepaid",
        advancePercent: 100,
        totalCop: effectiveTotal,
        gatewayUsed: params.gatewayUsed,
      });
    }
  }

  const finalOrder:
    | (Record<string, unknown> & { payment_plan: PaymentPlanRecord | null })
    | null = completedOrder ? { ...completedOrder, payment_plan: paymentPlan } : null;

  return {
    cart: finalCart,
    checkout_url: `${storefrontUrl}/checkout?cart_id=${params.cartId}`,
    order: finalOrder,
    payment_plan: paymentPlan,
  };
}

export async function getOrderSummary(
  container: MedusaContainer,
  identifier: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const fields = [
    "id",
    "display_id",
    "status",
    "currency_code",
    "email",
    "subtotal",
    "shipping_total",
    "total",
    "created_at",
    "items.*",
    "shipping_address.*",
  ];

  let filters: Record<string, unknown> = {};
  const trimmed = identifier.trim().replace(/^#/, "");
  if (/^\d+$/.test(trimmed)) {
    filters = { display_id: Number(trimmed) };
  } else if (trimmed.includes("@")) {
    filters = { email: trimmed };
  } else if (trimmed.startsWith("order_")) {
    filters = { id: trimmed };
  }

  const { data } = await query.graph({
    entity: "order",
    fields,
    filters,
  });

  const orders = data as Record<string, unknown>[];
  if (!orders.length && !Object.keys(filters).length) {
    const { data: recent } = await query.graph({
      entity: "order",
      fields,
    });
    const sorted = (recent as Record<string, unknown>[]).sort(
      (a, b) =>
        new Date(String(b.created_at)).getTime() -
        new Date(String(a.created_at)).getTime()
    );
    return sorted[0] || null;
  }

  return orders[0] || null;
}

export async function listAllOrders(
  container: MedusaContainer
): Promise<
  (Record<string, unknown> & {
    payment_plan: Omit<PaymentPlanRecord, "cart_id" | "order_id"> | null;
  })[]
> {
  await ensureDemoTables(container);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "currency_code",
      "email",
      "subtotal",
      "shipping_total",
      "total",
      "created_at",
      "items.*",
      "shipping_address.*",
    ],
  });

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{
      rows: {
        order_id: string | null;
        payment_mode: string;
        advance_percent: number;
        total_cop: string | number;
        paid_now_cop: string | number;
        collect_on_delivery_cop: string | number;
        gateway_used: string | null;
      }[];
    }>;
  };
  const planRows = await pg.raw(
    `SELECT order_id, payment_mode, advance_percent, total_cop, paid_now_cop, collect_on_delivery_cop, gateway_used
     FROM aura_payment_plans WHERE order_id IS NOT NULL`
  );
  const planByOrder = new Map<
    string,
    Omit<PaymentPlanRecord, "cart_id" | "order_id">
  >(
    planRows.rows.map((r) => [
      String(r.order_id),
      {
        payment_mode:
          r.payment_mode === "cod_full" || r.payment_mode === "cod_advance"
            ? r.payment_mode
            : "prepaid",
        advance_percent: Number(r.advance_percent || 0),
        total_cop: Number(r.total_cop || 0),
        paid_now_cop: Number(r.paid_now_cop || 0),
        collect_on_delivery_cop: Number(r.collect_on_delivery_cop || 0),
        gateway_used: r.gateway_used || "pp_system_default",
      },
    ])
  );

  const enriched: (Record<string, unknown> & {
    payment_plan: Omit<PaymentPlanRecord, "cart_id" | "order_id"> | null;
  })[] = (data as Record<string, unknown>[]).map((o) => ({
    ...o,
    payment_plan: planByOrder.get(String(o.id)) || null,
  }));

  return enriched.sort(
    (a, b) =>
      new Date(String(b.created_at)).getTime() -
      new Date(String(a.created_at)).getTime()
  );
}

export async function createCommercialLead(
  container: MedusaContainer,
  input: {
    name: string;
    phone?: string;
    email?: string;
    interest?: string;
    source?: string;
    cart_id?: string;
    metadata?: Record<string, unknown>;
  }
) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: unknown[] }>;
  };
  const id = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const res = await pg.raw(
    `INSERT INTO aura_leads (id, name, phone, email, interest, source, cart_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?::jsonb)
     RETURNING *`,
    [
      id,
      input.name || "Cliente WhatsApp Demo",
      input.phone || "",
      input.email || "",
      input.interest || "Consulta catálogo joyería",
      input.source || "whatsapp_simulator",
      input.cart_id || null,
      JSON.stringify(input.metadata || {}),
    ]
  );
  return res.rows[0];
}

export async function listLeads(container: MedusaContainer) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{ rows: unknown[] }>;
  };
  const res = await pg.raw(
    `SELECT * FROM aura_leads ORDER BY created_at DESC LIMIT 100`
  );
  return res.rows;
}

export async function saveConversationTurn(
  container: MedusaContainer,
  input: {
    sessionId: string;
    role: "user" | "assistant";
    message: string;
    intent?: string;
    cartId?: string | null;
    orderId?: string | null;
    payload?: Record<string, unknown>;
  }
) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };
  await pg.raw(
    `INSERT INTO aura_conversations (session_id, role, message, intent, cart_id, order_id, payload)
     VALUES (?, ?, ?, ?, ?, ?, ?::jsonb)`,
    [
      input.sessionId,
      input.role,
      input.message,
      input.intent || null,
      input.cartId || null,
      input.orderId || null,
      JSON.stringify(input.payload || {}),
    ]
  );
}

export async function listConversations(container: MedusaContainer) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{ rows: unknown[] }>;
  };
  const res = await pg.raw(
    `SELECT * FROM aura_conversations ORDER BY created_at DESC LIMIT 200`
  );
  return res.rows;
}

export async function updateCatalogProductDemo(
  container: MedusaContainer,
  input: {
    productId: string;
    variantId: string;
    title?: string;
    description?: string;
    seoTitle?: string;
    seoDescription?: string;
    variantTitle?: string;
    variantColor?: string;
    variantSize?: string;
    variantAudience?: string;
    priceCop?: number;
    inventoryQty?: number;
    inventoryItemId?: string;
    locationId?: string;
    imageUrl?: string;
  }
) {
  const hasProductUpdate =
    typeof input.title === "string" ||
    typeof input.description === "string" ||
    typeof input.seoTitle === "string" ||
    typeof input.seoDescription === "string" ||
    Boolean(input.imageUrl);

  if (hasProductUpdate) {
    const updateData: Record<string, unknown> = { id: input.productId };
    if (typeof input.title === "string" && input.title.trim()) {
      updateData.title = input.title.trim();
    }
    if (typeof input.description === "string") {
      updateData.description = input.description;
    }
    if (
      typeof input.seoTitle === "string" ||
      typeof input.seoDescription === "string"
    ) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const { data: existingRows } = await query.graph({
        entity: "product",
        fields: ["id", "metadata"],
        filters: { id: input.productId },
      });
      const currentMeta =
        ((existingRows as { metadata?: Record<string, unknown> }[])[0]
          ?.metadata as Record<string, unknown>) || {};
      updateData.metadata = {
        ...currentMeta,
        ...(typeof input.seoTitle === "string"
          ? { seo_title: input.seoTitle.trim() }
          : {}),
        ...(typeof input.seoDescription === "string"
          ? { seo_description: input.seoDescription.trim() }
          : {}),
      };
    }
    if (input.imageUrl) {
      updateData.thumbnail = input.imageUrl;
      updateData.images = [{ url: input.imageUrl }];
    }
    await updateProductsWorkflow(container).run({
      input: { products: [updateData as { id: string }] },
    });
  }

  const hasVariantUpdate =
    (typeof input.priceCop === "number" && input.priceCop > 0) ||
    typeof input.variantTitle === "string" ||
    typeof input.variantColor === "string" ||
    typeof input.variantSize === "string" ||
    typeof input.variantAudience === "string";

  if (hasVariantUpdate) {
    const variantPatch: Record<string, unknown> = { id: input.variantId };
    if (typeof input.priceCop === "number" && input.priceCop > 0) {
      variantPatch.prices = [{ amount: input.priceCop, currency_code: "cop" }];
    }
    if (typeof input.variantTitle === "string" && input.variantTitle.trim()) {
      variantPatch.title = input.variantTitle.trim();
    }
    if (
      typeof input.variantColor === "string" ||
      typeof input.variantSize === "string" ||
      typeof input.variantAudience === "string"
    ) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY);
      const { data: vRows } = await query.graph({
        entity: "product_variant",
        fields: ["id", "metadata"],
        filters: { id: input.variantId },
      });
      const existingVMeta =
        ((vRows as { metadata?: Record<string, unknown> }[])[0]
          ?.metadata as Record<string, unknown>) || {};
      variantPatch.metadata = {
        ...existingVMeta,
        ...(typeof input.variantColor === "string"
          ? { color: input.variantColor.trim() }
          : {}),
        ...(typeof input.variantSize === "string"
          ? { size: input.variantSize.trim() }
          : {}),
        ...(typeof input.variantAudience === "string"
          ? { audience: input.variantAudience.trim() }
          : {}),
      };
    }
    await updateProductVariantsWorkflow(container).run({
      input: {
        product_variants: [variantPatch as { id: string }],
      },
    });
  }

  if (
    typeof input.inventoryQty === "number" &&
    input.inventoryItemId &&
    input.locationId
  ) {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: levels } = await query.graph({
      entity: "inventory_level",
      fields: ["id", "reserved_quantity"],
      filters: {
        inventory_item_id: input.inventoryItemId,
        location_id: input.locationId,
      },
    });
    const reserved = Number(
      (levels as { reserved_quantity?: number }[])[0]?.reserved_quantity || 0
    );

    await updateInventoryLevelsWorkflow(container).run({
      input: {
        updates: [
          {
            inventory_item_id: input.inventoryItemId,
            location_id: input.locationId,
            stocked_quantity: Math.max(0, input.inventoryQty) + reserved,
          },
        ],
      },
    });

    const alertCfg = await getWhatsAppAlertSettings(container).catch(() => null);
    if (alertCfg && input.inventoryQty <= alertCfg.low_stock_threshold) {
      await triggerWhatsAppAlert(container, {
        eventType: "low_stock",
        message: `Alerta de stock bajo: variante ${input.variantId} del producto ${input.productId} quedó en ${input.inventoryQty} unidades (umbral: ${alertCfg.low_stock_threshold}).`,
      }).catch(() => {});
    }
  }
}

function slugifyHandle(text: string): string {
  return normalizeText(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function createCatalogProductFromImport(
  container: MedusaContainer,
  input: {
    sku: string;
    title: string;
    description?: string;
    categoryName?: string;
    priceCop: number;
    inventoryQty?: number;
    variantTitle?: string;
    color?: string;
    material?: string;
    seoTitle?: string;
    seoDescription?: string;
    imageUrl?: string;
  }
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const cleanTitle = input.title.trim();
  const cleanSku = input.sku.trim().toUpperCase();
  const variantTitle = input.variantTitle?.trim() || "Única";
  const categoryName = input.categoryName?.trim() || "Accesorios";
  const catHandle = slugifyHandle(categoryName) || "accesorios";

  const [{ data: channels }, { data: profiles }, { data: locations }, { data: cats }, { data: existingProds }] =
    await Promise.all([
      query.graph({ entity: "sales_channel", fields: ["id", "name"] }),
      query.graph({ entity: "shipping_profile", fields: ["id", "type"] }),
      query.graph({ entity: "stock_location", fields: ["id", "name"] }),
      query.graph({ entity: "product_category", fields: ["id", "handle", "name"] }),
      query.graph({ entity: "product", fields: ["id", "handle"] }),
    ]);

  const channelId = (channels as { id: string }[])[0]?.id;
  const profileId =
    (profiles as { id: string; type?: string }[]).find(
      (p) => p.type === "default"
    )?.id || (profiles as { id: string }[])[0]?.id;
  const locationId = (locations as { id: string }[])[0]?.id;

  let categoryId = (cats as { id: string; handle: string }[]).find(
    (c) => c.handle === catHandle
  )?.id;

  if (!categoryId) {
    const { result: newCats } = await createProductCategoriesWorkflow(
      container
    ).run({
      input: {
        product_categories: [
          {
            name: categoryName,
            handle: catHandle,
            is_active: true,
          },
        ],
      },
    });
    categoryId = newCats[0]?.id;
  }

  const usedHandles = new Set(
    (existingProds as { handle?: string }[]).map((p) => String(p.handle || ""))
  );
  let handle = slugifyHandle(cleanTitle) || slugifyHandle(cleanSku) || `pieza-${Date.now()}`;
  if (usedHandles.has(handle)) {
    handle = `${handle}-${cleanSku.toLowerCase().replace(/[^a-z0-9]/g, "").slice(-5) || Date.now().toString().slice(-4)}`;
  }

  const priceCop = Math.max(1000, Math.round(input.priceCop));
  const usdAmount = Math.max(1, Math.round(priceCop / Number(process.env.DEMO_USD_TO_COP || 4000)));
  const cleanImg = input.imageUrl?.trim() || "";

  const { result: created } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: cleanTitle,
          subtitle: `${categoryName} · Aura Jewelry`,
          description:
            input.description?.trim() ||
            `${cleanTitle} de la colección ${categoryName} de Aura Jewelry.`,
          handle,
          weight: 25,
          status: ProductStatus.PUBLISHED,
          shipping_profile_id: profileId,
          category_ids: categoryId ? [categoryId] : [],
          images: cleanImg ? [{ url: cleanImg }] : [],
          thumbnail: cleanImg || undefined,
          options: [{ title: "Variante", values: [variantTitle] }],
          variants: [
            {
              title: variantTitle,
              sku: cleanSku,
              manage_inventory: true,
              allow_backorder: false,
              options: { Variante: variantTitle },
              prices: [
                { amount: priceCop, currency_code: "cop" },
                { amount: usdAmount, currency_code: "usd" },
              ],
              metadata: {
                color: input.color?.trim() || "",
                simulated_demo_data: true,
              },
            },
          ],
          sales_channels: channelId ? [{ id: channelId }] : [],
          metadata: {
            base_sku: cleanSku,
            material: input.material?.trim() || "Acabado premium",
            color: input.color?.trim() || "",
            seo_title: input.seoTitle?.trim() || "",
            seo_description: input.seoDescription?.trim() || "",
            simulated_demo_data: true,
          },
        },
      ],
    },
  });

  if (locationId) {
    const qty = Math.max(0, Math.round(input.inventoryQty ?? 10));
    const { data: invItems } = await query.graph({
      entity: "inventory_item",
      fields: ["id", "sku", "location_levels.id", "location_levels.location_id"],
      filters: { sku: cleanSku },
    });
    const invItem = (invItems as {
      id: string;
      location_levels?: { location_id: string }[];
    }[])[0];
    if (invItem) {
      const hasLevel = invItem.location_levels?.some(
        (l) => l.location_id === locationId
      );
      if (!hasLevel) {
        await createInventoryLevelsWorkflow(container).run({
          input: {
            inventory_levels: [
              {
                location_id: locationId,
                inventory_item_id: invItem.id,
                stocked_quantity: qty,
              },
            ],
          },
        });
      }
    }
  }

  return created[0];
}

export async function addProductVariantDemo(
  container: MedusaContainer,
  input: {
    productId: string;
    title?: string;
    size?: string;
    color?: string;
    audience?: string;
    sku?: string;
    priceCop: number;
    inventoryQty?: number;
  }
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const [{ data: prods }, { data: locations }] = await Promise.all([
    query.graph({
      entity: "product",
      fields: [
        "id",
        "title",
        "metadata",
        "options.id",
        "options.title",
        "options.values.value",
        "variants.id",
        "variants.sku",
      ],
      filters: { id: input.productId },
    }),
    query.graph({ entity: "stock_location", fields: ["id", "name"] }),
  ]);

  const prod = (prods as {
    id: string;
    title: string;
    metadata?: Record<string, unknown>;
    options?: { id: string; title: string; values?: { value: string }[] }[];
    variants?: { id: string; sku: string }[];
  }[])[0];

  if (!prod) {
    throw new Error(`Producto no encontrado: ${input.productId}`);
  }

  const sizeClean = input.size?.trim() || "";
  const colorClean = input.color?.trim() || "";
  const audienceClean = input.audience?.trim() || "";
  const computedTitle =
    input.title?.trim() ||
    [colorClean, sizeClean, audienceClean].filter(Boolean).join(" · ") ||
    "Personalizada";

  const baseSku =
    String(prod.metadata?.base_sku || prod.variants?.[0]?.sku || "AURA")
      .replace(/[^A-Za-z0-9-]/g, "")
      .slice(0, 18) || "AURA";
  const suffix = computedTitle
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 6);
  const cleanSku = (
    input.sku?.trim() || `${baseSku}-${suffix || "VAR"}-${Date.now().toString().slice(-3)}`
  ).toUpperCase();

  let options = prod.options || [];
  if (!options.length) {
    await createAndLinkProductOptionsToProductWorkflow(container).run({
      input: {
        product_id: prod.id,
        add: [
          {
            title: "Variante",
            values: [computedTitle],
          },
        ],
      },
    });
    const { data: refreshedProds } = await query.graph({
      entity: "product",
      fields: ["id", "options.id", "options.title", "options.values.value"],
      filters: { id: prod.id },
    });
    options =
      (
        refreshedProds as {
          options?: { id: string; title: string; values?: { value: string }[] }[];
        }[]
      )[0]?.options || [];
  }

  const optionMap: Record<string, string> = {};
  for (let idx = 0; idx < options.length; idx++) {
    const opt = options[idx];
    const existingVals = (opt.values || []).map((v) => v.value);
    const chosenVal = idx === 0 ? computedTitle : existingVals[0] || computedTitle;
    if (!existingVals.includes(chosenVal)) {
      await createAndLinkProductOptionsToProductWorkflow(container).run({
        input: {
          product_id: prod.id,
          update: [
            {
              product_option_id: opt.id,
              add: [{ value: chosenVal }],
            },
          ],
        },
      });
    }
    optionMap[opt.title] = chosenVal;
  }

  const priceCop = Math.max(1000, Math.round(Number(input.priceCop || 100000)));
  const usdAmount = Math.max(
    1,
    Math.round(priceCop / Number(process.env.DEMO_USD_TO_COP || 4000))
  );

  const { result: createdVariants } = await createProductVariantsWorkflow(
    container
  ).run({
    input: {
      product_variants: [
        {
          product_id: prod.id,
          title: computedTitle,
          sku: cleanSku,
          manage_inventory: true,
          allow_backorder: false,
          options: optionMap,
          prices: [
            { amount: priceCop, currency_code: "cop" },
            { amount: usdAmount, currency_code: "usd" },
          ],
          metadata: {
            color: colorClean,
            size: sizeClean,
            audience: audienceClean,
            simulated_demo_data: true,
          },
        },
      ],
    },
  });

  const newVariant = createdVariants[0];
  const locationId = (locations as { id: string }[])[0]?.id;
  if (locationId && newVariant) {
    const qty = Math.max(0, Math.round(Number(input.inventoryQty ?? 10)));
    const { data: invItems } = await query.graph({
      entity: "inventory_item",
      fields: ["id", "sku", "location_levels.id", "location_levels.location_id"],
      filters: { sku: cleanSku },
    });
    const invItem = (invItems as {
      id: string;
      location_levels?: { location_id: string }[];
    }[])[0];
    if (invItem) {
      const hasLevel = invItem.location_levels?.some(
        (l) => l.location_id === locationId
      );
      if (!hasLevel) {
        await createInventoryLevelsWorkflow(container).run({
          input: {
            inventory_levels: [
              {
                location_id: locationId,
                inventory_item_id: invItem.id,
                stocked_quantity: qty,
              },
            ],
          },
        });
      }
    }
  }

  return newVariant;
}

export async function deleteProductVariantDemo(
  container: MedusaContainer,
  productId: string,
  variantId: string
) {
  const catalog = await getRichCatalog(container);
  const prod = catalog.find((p) => p.id === productId);
  if (!prod) {
    throw new Error(`Producto no encontrado: ${productId}`);
  }
  if (prod.variants.length <= 1) {
    throw new Error(
      "El producto debe conservar al menos una variante activa."
    );
  }
  await deleteProductVariantsWorkflow(container).run({
    input: { ids: [variantId] },
  });
}

export async function processWhatsAppMessage(
  container: MedusaContainer,
  params: {
    sessionId: string;
    message: string;
    cartId?: string | null;
    lastProductHandle?: string | null;
    customerName?: string;
    customerPhone?: string;
  }
) {
  const msg = params.message.trim();
  const norm = normalizeText(msg);
  let activeCartId = params.cartId || null;
  let lastHandle = params.lastProductHandle || null;
  let lastOrderId: string | null = null;

  await saveConversationTurn(container, {
    sessionId: params.sessionId,
    role: "user",
    message: msg,
    cartId: activeCartId,
  });

  const [catalog, features] = await Promise.all([
    getRichCatalog(container),
    getLiveAgentFeaturesSummary(container),
  ]);
  let replyText = "";
  let intent = "catalog_browse";
  let productsShown: RichProduct[] = [];
  let attachments: { title: string; url: string; caption: string }[] = [];
  let cartSnapshot: Record<string, unknown> | null = null;
  let orderSnapshot: Record<string, unknown> | null = null;
  let checkoutUrl: string | null = null;
  let boldPaymentUrl: string | null = null;

  const asksPaymentOptions =
    (norm.includes("forma de pago") ||
      norm.includes("formas de pago") ||
      norm.includes("metodo de pago") ||
      norm.includes("metodos de pago") ||
      norm.includes("como pago") ||
      norm.includes("como puedo pagar") ||
      norm.includes("aceptan") ||
      norm.includes("tienen contra entrega") ||
      norm.includes("tienen pago contra entrega") ||
      norm.includes("manejan contra entrega")) &&
    !norm.includes("generar pedido") &&
    !norm.includes("confirmar pedido") &&
    !norm.includes("finalizar compra");

  // 0. Consultar opciones de pago y Contra Entrega sincronizadas con Admin
  if (asksPaymentOptions) {
    intent = "get_store_features";
    const payParts: string[] = [];
    if (features.payment_options.cash_on_delivery.enabled) {
      const cod = features.payment_options.cash_on_delivery;
      const sub: string[] = [];
      if (cod.allow_full) sub.push("100% al recibir el paquete");
      if (cod.allow_advance) {
        sub.push(
          `adelantando el ${cod.advance_percent}% hoy y pagando el ${100 - cod.advance_percent}% restante al recibir`
        );
      }
      payParts.push(`- Pago Contra Entrega en Colombia: ${sub.join(" o ")}.`);
    } else {
      payParts.push(
        "- Pago Contra Entrega: deshabilitado actualmente desde el Panel Administrativo."
      );
    }

    if (
      features.payment_options.bold.enabled &&
      features.payment_options.bold.ready
    ) {
      payParts.push(
        `- Bold Colombia (${features.payment_options.bold.environment}): enlace de pago con ${features.payment_options.bold.payment_methods.join(", ")}.`
      );
    } else {
      payParts.push(
        "- Pago en línea de demostración (pp_system_default): activo para pedidos de prueba sin tarjeta real."
      );
    }

    if (features.active_promotions.length) {
      payParts.push(
        `- Cupones activos hoy: ${features.active_promotions.map((p) => `${p.code} (${p.discount_type === "percentage" ? `${p.value}%` : formatCop(p.value)})`).join(", ")}.`
      );
    }

    replyText = `Estas son nuestras opciones activas hoy (sincronizadas en vivo con el Panel Admin):\n${payParts.join("\n")}\nDime si deseas confirmar tu pedido con alguna de estas opciones.`;
  }
  // 1. Consultar estado de pedido
  else {
    const orderMatch = msg.match(
      /(?:#|pedido\s*(?:numero|n[uú]mero)?\s*#?|order_)([a-zA-Z0-9_]+)/i
    );
    if (
      norm.includes("estado") ||
      norm.includes("rastrear") ||
      (norm.includes("pedido") &&
        (orderMatch || norm.includes("mi pedido") || norm.includes("consultar")))
    ) {
      intent = "get_order_status";
      const identifier = orderMatch ? orderMatch[1] : "";
      const order = await getOrderSummary(container, identifier || "");
      if (order) {
        orderSnapshot = order;
        lastOrderId = String(order.id);
        replyText = `Tu pedido #${order.display_id} está registrado en estado "${order.status}" por un total de ${formatCop(Number(order.total || 0))} COP (entorno de pruebas).`;
      } else {
        replyText =
          "Aún no encuentro un pedido asociado a este código. Si deseas, puedo ayudarte a generar un pedido de prueba con las piezas de tu carrito.";
      }
    }
    // 2. Generar pedido de prueba, Contra Entrega o Bold
    else if (
      norm.includes("generar pedido") ||
      norm.includes("confirmar pedido") ||
      norm.includes("finalizar compra") ||
      norm.includes("hacer pedido") ||
      norm.includes("checkout") ||
      norm.includes("contra entrega") ||
      norm.includes("contraentrega") ||
      norm.includes("adelant") ||
      norm.includes("anticipo") ||
      norm.includes("pagar")
    ) {
      intent = "generate_checkout";
      if (!activeCartId) {
        if (lastHandle) {
          const found = await findProductOrVariant(container, lastHandle);
          if (found) {
            const cart = await createAndPopulateCart(container, [
              { variant_id: found.variant.id, quantity: 1 },
            ]);
            activeCartId = String(cart.id);
          }
        }
      }
      if (activeCartId) {
        const cod = features.payment_options.cash_on_delivery;
        const bold = features.payment_options.bold;
        const wantsAdvance =
          norm.includes("anticipo") ||
          norm.includes("adelant") ||
          norm.includes("abono") ||
          /\d{1,2}\s*%/.test(norm);
        const wantsCodFull =
          (norm.includes("contra entrega") ||
            norm.includes("contraentrega") ||
            norm.includes("al recibir") ||
            norm.includes("100%")) &&
          !wantsAdvance;
        const wantsBold = norm.includes("bold") || norm.includes("pse") || norm.includes("nequi");

        if ((wantsCodFull || wantsAdvance) && !cod.enabled) {
          replyText =
            "El Pago Contra Entrega fue desactivado en el Panel Administrativo. Actualmente solo está disponible el pago completo desde el checkout.";
        } else if (wantsCodFull && !cod.allow_full) {
          replyText = `La modalidad de pagar 100% al recibir no está habilitada ahora mismo; el Panel Admin exige adelantar el ${cod.advance_percent}% del pedido. Escribe "confirmar pedido adelantando el ${cod.advance_percent}%" para continuar.`;
        } else if (wantsAdvance && !cod.allow_advance) {
          replyText =
            "La opción de adelantar un porcentaje no está habilitada ahora mismo en el Panel Administrativo. Puedes elegir pago 100% contra entrega o pago completo.";
        } else {
          const paymentMode: "prepaid" | "cod_full" | "cod_advance" = wantsAdvance
            ? "cod_advance"
            : wantsCodFull
              ? "cod_full"
              : "prepaid";
          const useBoldLink =
            bold.enabled &&
            bold.ready &&
            (wantsBold || paymentMode === "cod_advance");

          const completeNow =
            !useBoldLink &&
            (norm.includes("generar pedido") ||
              norm.includes("confirmar pedido") ||
              norm.includes("pedido de prueba") ||
              paymentMode !== "prepaid");

          const gatewayLabel = useBoldLink
            ? "bold"
            : paymentMode === "cod_full"
              ? "contra_entrega_100"
              : paymentMode === "cod_advance"
                ? "contra_entrega_anticipo_demo"
                : "pp_system_default";

          const result = await prepareCheckoutForCart(container, {
            cartId: activeCartId,
            firstName: params.customerName || "Cliente",
            lastName: "WhatsApp Demo",
            phone: params.customerPhone || "+57 300 000 0000",
            email: "whatsapp.demo@aurajewelry.co",
            completeOrder: completeNow,
            paymentMode,
            advancePercent: cod.advance_percent,
            gatewayUsed: gatewayLabel,
          });
          cartSnapshot = result.cart;
          checkoutUrl = result.checkout_url;
          orderSnapshot = result.order;

          if (useBoldLink) {
            try {
              const linkRes = await createBoldPaymentLinkForCart(
                container,
                activeCartId,
                paymentMode === "cod_advance"
                  ? `Anticipo ${cod.advance_percent}% WhatsApp Aura Jewelry`
                  : undefined,
                {
                  paymentMode: paymentMode === "cod_advance" ? "cod_advance" : "prepaid",
                  advancePercent: cod.advance_percent,
                }
              );
              boldPaymentUrl = String(linkRes.url || linkRes.payment_link || "");
              replyText = `Generé tu Link de Pago en Bold por ${formatCop(linkRes.amount_cop)} COP${paymentMode === "cod_advance" ? ` (anticipo del ${cod.advance_percent}%; saldo contra entrega: ${formatCop(linkRes.payment_plan.collect_on_delivery_cop)} COP)` : ""}: ${boldPaymentUrl || checkoutUrl}`;
            } catch (err) {
              replyText = `Tu carrito quedó listo en ${checkoutUrl}, pero Bold respondió un error al crear el enlace: ${err instanceof Error ? err.message : "Verifica tu API key de Bold en /admin."}`;
            }
          } else if (result.order) {
            lastOrderId = String(result.order.id);
            const plan = result.payment_plan;
            const planText =
              plan?.payment_mode === "cod_full"
                ? `Modalidad: Contra Entrega 100% (pagas $ 0 hoy y ${formatCop(plan.collect_on_delivery_cop)} al recibir).`
                : plan?.payment_mode === "cod_advance"
                  ? `Modalidad: Contra Entrega con anticipo del ${plan.advance_percent}% (pagado hoy en demo: ${formatCop(plan.paid_now_cop)}; saldo al recibir: ${formatCop(plan.collect_on_delivery_cop)}).`
                  : `Proveedor simulado (pp_system_default).`;
            replyText = `Listo, generé tu pedido #${result.order.display_id} por ${formatCop(Number(result.order.total || 0))} COP. ${planText} Puedes consultar el estado escribiendo "estado de mi pedido #${result.order.display_id}".`;
            await createCommercialLead(container, {
              name: params.customerName || "Cliente WhatsApp Demo",
              phone: params.customerPhone,
              interest: `Pedido demo #${result.order.display_id} (${paymentMode})`,
              source: "whatsapp_simulator",
              cart_id: activeCartId,
            });
            activeCartId = null;
          } else {
            replyText = `Preparé tu enlace de checkout de prueba en Aura Jewelry: ${checkoutUrl}. También puedo confirmar el pedido de prueba directamente desde aquí si me escribes "generar pedido de prueba".`;
          }
        }
      } else {
        replyText =
          "Tu carrito de demostración está vacío todavía. Dime qué pulsera, collar o pendientes quieres agregar y lo preparamos.";
      }
    }
    // 3. Agregar productos al carrito (soporta agregar 2 productos en un mismo mensaje)
    else if (
      norm.includes("agregar") ||
      norm.includes("anadir") ||
      norm.includes("añadir") ||
      norm.includes("sumar") ||
      norm.includes("quiero comprar") ||
      norm.includes("llev") ||
      norm.includes("al carrito")
    ) {
      intent = "add_to_cart";
      const segments = msg.split(/\s+y\s+|,/i).map((s) => s.trim()).filter(Boolean);
      const matchedItems: { product: RichProduct; variant: RichVariant }[] = [];

      for (const seg of segments) {
        const segNorm = normalizeText(seg);
        let best: RichProduct | undefined;
        let bestScore = 0;
        for (const p of catalog) {
          const pTokens = normalizeText(p.title).split(/\s+/).filter((t) => t.length >= 3);
          let score = 0;
          for (const t of pTokens) {
            if (segNorm.includes(t)) score += 2;
          }
          if (segNorm.includes(normalizeText(p.category.slice(0, -1)))) score += 1;
          if (score > bestScore) {
            bestScore = score;
            best = p;
          }
        }
        if (best && bestScore >= 2) {
          const variantPref = ["azul", "negro", "dorado", "plateado", "purpura"].find((c) =>
            segNorm.includes(c)
          );
          const found = await findProductOrVariant(container, best.id, variantPref);
          if (found) matchedItems.push(found);
        }
      }

      if (!matchedItems.length && (norm.includes("dos productos") || norm.includes("2 productos"))) {
        const firstTwo = catalog.filter((p) => p.total_inventory > 0).slice(0, 2);
        for (const p of firstTwo) {
          matchedItems.push({ product: p, variant: p.variants[0] });
        }
      }

      if (!matchedItems.length && lastHandle) {
        const variantPref = ["azul", "negro", "dorado", "plateado", "purpura"].find((c) =>
          norm.includes(c)
        );
        const found = await findProductOrVariant(container, lastHandle, variantPref);
        if (found) matchedItems.push(found);
      }

      if (matchedItems.length) {
        const itemsInput = matchedItems.map((m) => ({
          variant_id: m.variant.id,
          quantity: 1,
        }));
        cartSnapshot = activeCartId
          ? await addItemsToCart(container, activeCartId, itemsInput)
          : await createAndPopulateCart(container, itemsInput);
        activeCartId = String(cartSnapshot!.id);
        lastHandle = matchedItems[0].product.handle;
        productsShown = matchedItems.map((m) => m.product);
        const upsellMeta = await getCartUpsellWithMeta(container, activeCartId);
        const firstUpsell = upsellMeta.recommendations[0];
        const upsellHint = firstUpsell
          ? `\nSugerencia para combinar (upsell ${upsellMeta.mode_used === "manual" ? "curado en Admin" : "automático"}): ${firstUpsell.product.title} por ${formatCop(firstUpsell.product.min_price_cop)} COP (${firstUpsell.reason}).`
          : "";
        const summaryLines = matchedItems.map(
          (m) =>
            `- ${m.product.title} (${m.variant.title}, SKU ${m.variant.sku}): ${formatCop(m.variant.price_cop)}`
        );
        replyText = `Agregué ${matchedItems.length === 1 ? "esta pieza" : "estas piezas"} a tu carrito de prueba:\n${summaryLines.join("\n")}\nTotal parcial: ${formatCop(Number(cartSnapshot?.subtotal || 0))} COP.${upsellHint}\n¿Deseas agregar otra joya, aplicar un cupón o generar el pedido?`;
      } else {
        const sample = catalog.slice(0, 3);
        productsShown = sample;
        replyText = `Indícame el nombre exacto de la joya que deseas agregar al carrito. Por ejemplo: "${sample[0]?.title}" o "${sample[1]?.title}".`;
      }
    }
    // 3b. Consultar promociones activas o aplicar cupón desde WhatsApp
    else if (
      norm.includes("cupon") ||
      norm.includes("codigo") ||
      norm.includes("promo") ||
      norm.includes("descuento") ||
      (norm.includes("aplicar") && activeCartId)
    ) {
      intent = "apply_promotion";
      const promos = features.active_promotions;
      const explicitAskList =
        norm.includes("que promo") ||
        norm.includes("cuales promo") ||
        norm.includes("tienen promo") ||
        norm.includes("tienen descuento") ||
        norm.includes("que cupon") ||
        !activeCartId;

      const codeMatch = msg.match(/\b([A-Z0-9]{4,16})\b/);
      if (explicitAskList && !codeMatch) {
        if (!promos.length) {
          replyText =
            "En este momento no hay cupones promocionales activos en el Panel Administrativo.";
        } else {
          const listTxt = promos
            .map(
              (p) =>
                `- Código ${p.code}: ${p.discount_type === "percentage" ? `${p.value}% de descuento` : `${formatCop(p.value)} COP de descuento`}${p.title ? ` (${p.title})` : ""}`
            )
            .join("\n");
          replyText = `Promociones activas hoy desde el Panel Admin:\n${listTxt}\n${activeCartId ? 'Escribe "aplicar cupón CODIGO" para aplicarlo a tu carrito.' : "Agrega una joya al carrito y te aplico el cupón que prefieras."}`;
        }
      } else if (!activeCartId) {
        replyText =
          "Primero agrega al menos una joya a tu carrito para poder aplicar un código promocional.";
      } else {
        const candidate = (codeMatch && codeMatch[1]) || promos[0]?.code;
        if (!candidate) {
          replyText =
            "No encontré promociones activas en este momento. Puedes crear un cupón desde el Panel Admin.";
        } else {
          try {
            cartSnapshot = await applyOrRemoveCartPromotion(
              container,
              activeCartId,
              candidate,
              "add"
            );
            const discountCop = Number(cartSnapshot?.discount_total || 0);
            replyText = `Apliqué el código promocional ${candidate.toUpperCase()} a tu carrito. Descuento aplicado: ${formatCop(discountCop)} COP. Nuevo total: ${formatCop(Number(cartSnapshot?.total || 0))} COP.`;
          } catch (err) {
            replyText =
              err instanceof Error
                ? `No pude aplicar el código ${candidate}: ${err.message}`
                : `El código ${candidate} no es válido o está inactivo.`;
          }
        }
      }
    }
    // 4. Solicitar fotografías
    else if (
      norm.includes("foto") ||
      norm.includes("imagen") ||
      norm.includes("imagenes") ||
      norm.includes("verla") ||
      norm.includes("como luce")
    ) {
      intent = "get_photos";
      let explicitTarget: RichProduct | undefined;
      let bestPhotoScore = 0;
      for (const p of catalog) {
        const tokens = normalizeText(p.title)
          .split(/\s+/)
          .filter((w) => w.length >= 2 && w !== "de" && w !== "en" && w !== "con");
        let score = 0;
        for (const t of tokens) {
          if (norm.includes(t)) score += t.length >= 4 ? 2 : 1;
        }
        if (score > bestPhotoScore) {
          bestPhotoScore = score;
          explicitTarget = p;
        }
      }

      const target =
        bestPhotoScore >= 3 && explicitTarget
          ? explicitTarget
          : lastHandle
            ? catalog.find((p) => p.handle === lastHandle)
            : explicitTarget;
      const chosen = target || catalog[0];
      if (chosen) {
        lastHandle = chosen.handle;
        productsShown = [chosen];
        attachments = chosen.images.map((url, idx) => ({
          title: chosen.title,
          url,
          caption: idx === 0 ? "Vista de catálogo" : idx === 1 ? "Vista lifestyle" : "Vista de detalle",
        }));
        replyText = `Aquí tienes las fotografías disponibles de ${chosen.title} (${chosen.material}): vista de catálogo, uso real y detalle.`;
      }
    }
    // 5. Seleccionar variante o consultar disponibilidad/precio de un producto específico
    else if (
      norm.includes("disponib") ||
      norm.includes("stock") ||
      norm.includes("inventario") ||
      norm.includes("variante") ||
      norm.includes("color") ||
      norm.includes("precio") ||
      norm.includes("cuesta") ||
      norm.includes("vale")
    ) {
      intent = "check_price_and_inventory";
      let matched = catalog.filter((p) => {
        const words = normalizeText(p.title).split(/\s+/).filter((w) => w.length >= 4);
        return words.some((w) => norm.includes(w));
      });
      if (!matched.length && lastHandle) {
        const prev = catalog.find((p) => p.handle === lastHandle);
        if (prev) matched = [prev];
      }
      if (!matched.length) {
        matched = catalog.slice(0, 4);
      }
      productsShown = matched.slice(0, 4);
      lastHandle = productsShown[0]?.handle || lastHandle;
      const lines = productsShown.map((p) => {
        const vText = p.variants
          .map(
            (v) =>
              `${v.title}: ${formatCop(v.price_cop)}${v.compare_at_price_cop ? ` (antes ${formatCop(v.compare_at_price_cop)})` : ""} | ${v.inventory_qty} disp. (demo)`
          )
          .join(" ; ");
        return `- ${p.title}: ${vText}`;
      });
      replyText = `Consulta en tiempo real del inventario y precios de demostración en COP:\n${lines.join("\n")}\nSi quieres apartar alguna variante, dime cuál deseas agregar al carrito.`;
    }
    // 6. Recomendación por presupuesto
    else if (
      norm.includes("presupuesto") ||
      norm.includes("menos de") ||
      norm.includes("hasta") ||
      norm.includes("econom") ||
      norm.includes("barat")
    ) {
      intent = "recommend_by_budget";
      const numMatch = msg.replace(/\./g, "").match(/(\d{2,3})\s*(mil|k)?/i);
      let maxCop = 180000;
      if (numMatch) {
        const rawNum = Number(numMatch[1]);
        maxCop = rawNum < 1000 ? rawNum * 1000 : rawNum;
      }
      const matches = await getRichCatalog(container, {
        maxPriceCop: maxCop,
        onlyInStock: true,
      });
      productsShown = matches.slice(0, 4);
      if (productsShown.length) {
        lastHandle = productsShown[0].handle;
        const lines = productsShown.map(
          (p) => `- ${p.title} (${p.category}): ${formatCop(p.min_price_cop)}`
        );
        replyText = `Dentro de tu presupuesto de hasta ${formatCop(maxCop)} COP te recomiendo estas opciones disponibles:\n${lines.join("\n")}`;
      } else {
        replyText = `No encontré piezas por debajo de ${formatCop(maxCop)} COP. Nuestras piezas inician en ${formatCop(Math.min(...catalog.map((c) => c.min_price_cop)))} COP.`;
      }
    }
    // 7. Búsqueda por categoría o palabra clave
    else {
      let categoryFilter: string | undefined;
      if (norm.includes("pulsera") || norm.includes("brazalete")) categoryFilter = "pulseras";
      else if (norm.includes("collar") || norm.includes("gargantilla") || norm.includes("choker"))
        categoryFilter = "collares";
      else if (norm.includes("pendiente") || norm.includes("arete")) categoryFilter = "pendientes";

      const filtered = await getRichCatalog(container, {
        category: categoryFilter,
      });
      const specificMatches = filtered.filter((p) => {
        const tokens = normalizeText(p.title).split(/\s+/).filter((t) => t.length >= 4);
        return tokens.some((t) => norm.includes(t));
      });

      productsShown = (specificMatches.length ? specificMatches : filtered).slice(0, 4);
      if (productsShown.length) {
        lastHandle = productsShown[0].handle;
        attachments = productsShown.slice(0, 2).map((p) => ({
          title: p.title,
          url: p.thumbnail,
          caption: `${formatCop(p.min_price_cop)} COP`,
        }));
        const lines = productsShown.map((p) => {
          const varNames = p.variants.map((v) => v.title).join(", ");
          return `- ${p.title} (${varNames}): ${formatCop(p.min_price_cop)} COP | ${p.total_inventory} uds. (demo)`;
        });
        replyText = `Estas son las opciones que tengo en Aura Jewelry:\n${lines.join("\n")}\nPuedes pedir fotos de cualquiera, consultar pagos contra entrega o escribir "agregar [nombre]" para llevarlo al carrito.`;
      } else {
        replyText =
          "Hola, soy el asesor comercial de demostración de Aura Jewelry. Puedo mostrarte pulseras, collares o pendientes en COP, enviar fotos, consultar pagos contra entrega y crear un pedido. ¿Qué pieza buscas hoy?";
      }
    }
  }

  await saveConversationTurn(container, {
    sessionId: params.sessionId,
    role: "assistant",
    message: replyText,
    intent,
    cartId: activeCartId,
    orderId: lastOrderId,
    payload: {
      products_count: productsShown.length,
      checkout_url: boldPaymentUrl || checkoutUrl,
    },
  });

  return {
    reply: replyText,
    intent,
    cart_id: activeCartId,
    last_product_handle: lastHandle,
    products: productsShown,
    attachments,
    cart: cartSnapshot,
    order: orderSnapshot,
    checkout_url: boldPaymentUrl || checkoutUrl,
    synced_features: features,
  };
}


export type DemoPromotion = {
  id: string;
  code: string;
  status: string;
  discount_type: "percentage" | "fixed";
  value: number;
  title: string;
  description: string;
  is_featured_in_cart: boolean;
  created_at: string;
};

export async function listDemoPromotions(
  container: MedusaContainer
): Promise<DemoPromotion[]> {
  await ensureDemoTables(container);
  const promoService = container.resolve(Modules.PROMOTION) as {
    listPromotions: (
      filters?: Record<string, unknown>,
      config?: { relations?: string[] }
    ) => Promise<
      {
        id: string;
        code?: string | null;
        status?: string;
        created_at?: string | Date;
        application_method?: {
          type?: "percentage" | "fixed";
          value?: number;
        } | null;
      }[]
    >;
  };
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{
      rows: {
        promotion_id: string;
        title: string;
        description: string;
        is_featured_in_cart: boolean;
      }[];
    }>;
  };

  const [medusaPromos, metaRes] = await Promise.all([
    promoService.listPromotions({}, { relations: ["application_method"] }),
    pg.raw(`SELECT * FROM aura_promotion_meta`),
  ]);

  const metaById = new Map(metaRes.rows.map((r) => [r.promotion_id, r]));

  return medusaPromos
    .filter((p) => Boolean(p.code))
    .map((p) => {
      const meta = metaById.get(p.id);
      const dtype = p.application_method?.type === "fixed" ? "fixed" : "percentage";
      const val = Number(p.application_method?.value || 0);
      return {
        id: p.id,
        code: String(p.code || "").toUpperCase(),
        status: String(p.status || "active"),
        discount_type: dtype,
        value: val,
        title:
          meta?.title ||
          (dtype === "percentage"
            ? `${val}% de descuento en tu carrito`
            : `${formatCop(val)} COP de descuento`),
        description: meta?.description || "Promoción creada en el panel administrativo.",
        is_featured_in_cart: Boolean(meta?.is_featured_in_cart),
        created_at: p.created_at ? new Date(p.created_at).toISOString() : new Date().toISOString(),
      };
    });
}

export async function createDemoPromotion(
  container: MedusaContainer,
  input: {
    code: string;
    discount_type: "percentage" | "fixed";
    value: number;
    title?: string;
    description?: string;
    is_featured_in_cart?: boolean;
    status?: "active" | "inactive" | "draft";
  }
) {
  await ensureDemoTables(container);
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (!cleanCode) {
    throw new Error("El código promocional debe contener letras o números.");
  }
  const numericVal = Number(input.value);
  if (!Number.isFinite(numericVal) || numericVal <= 0) {
    throw new Error("El valor del descuento debe ser mayor a 0.");
  }
  if (input.discount_type === "percentage" && numericVal > 90) {
    throw new Error("El porcentaje máximo permitido para demo es 90%.");
  }

  const { result } = await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: [
        {
          code: cleanCode,
          type: "standard",
          status: input.status || "active",
          application_method: {
            type: input.discount_type,
            target_type: "items",
            allocation: "across",
            value: numericVal,
            currency_code: "cop",
          },
        },
      ],
    },
  });

  const created = result[0];
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  const defaultTitle =
    input.title?.trim() ||
    (input.discount_type === "percentage"
      ? `${numericVal}% de descuento con ${cleanCode}`
      : `${formatCop(numericVal)} COP menos con ${cleanCode}`);

  await pg.raw(
    `INSERT INTO aura_promotion_meta (promotion_id, code, title, description, is_featured_in_cart)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (promotion_id) DO UPDATE SET
       title = EXCLUDED.title,
       description = EXCLUDED.description,
       is_featured_in_cart = EXCLUDED.is_featured_in_cart`,
    [
      created.id,
      cleanCode,
      defaultTitle,
      input.description?.trim() || "Cupón promocional activo para carrito web y WhatsApp.",
      Boolean(input.is_featured_in_cart ?? true),
    ]
  );

  const list = await listDemoPromotions(container);
  return list.find((p) => p.id === created.id) || list[0];
}

export async function toggleDemoPromotionStatus(
  container: MedusaContainer,
  id: string,
  status: "active" | "inactive"
) {
  await updatePromotionsWorkflow(container).run({
    input: {
      promotionsData: [{ id, status }],
    },
  });
  const list = await listDemoPromotions(container);
  return list.find((p) => p.id === id) || null;
}

export async function deleteDemoPromotion(
  container: MedusaContainer,
  id: string
) {
  await ensureDemoTables(container);
  await deletePromotionsWorkflow(container).run({
    input: { ids: [id] },
  });
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };
  await pg.raw(`DELETE FROM aura_promotion_meta WHERE promotion_id = ?`, [id]);
}

export async function applyOrRemoveCartPromotion(
  container: MedusaContainer,
  cartId: string,
  code: string,
  action: "add" | "remove" = "add"
) {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error("Debes ingresar un código de promoción.");
  }

  if (action === "add") {
    const promos = await listDemoPromotions(container);
    const matched = promos.find((p) => p.code === cleanCode);
    if (!matched) {
      throw new Error(`El cupón "${cleanCode}" no existe.`);
    }
    if (matched.status !== "active") {
      throw new Error(`El cupón "${cleanCode}" no está activo.`);
    }
  }

  await updateCartPromotionsWorkflow(container).run({
    input: {
      cart_id: cartId,
      promo_codes: [cleanCode],
      action:
        action === "remove" ? PromotionActions.REMOVE : PromotionActions.ADD,
      force_refresh_payment_collection: true,
    },
  });

  return getCartDetails(container, cartId);
}

export type UpsellRule = {
  category_handle: string;
  category_name: string;
  mode: "auto" | "manual";
  selected_product_ids: string[];
  custom_reason: string;
  updated_at?: string;
};

export async function listUpsellRules(container: MedusaContainer): Promise<{
  categories: { id: string; name: string; handle: string }[];
  rules: UpsellRule[];
}> {
  await ensureDemoTables(container);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{
      rows: {
        category_handle: string;
        mode: string;
        selected_product_ids: string[] | string;
        custom_reason: string | null;
        updated_at: string;
      }[];
    }>;
  };

  const [{ data: categories }, rulesRes] = await Promise.all([
    query.graph({
      entity: "product_category",
      fields: ["id", "name", "handle"],
    }),
    pg.raw(`SELECT * FROM aura_upsell_rules`),
  ]);

  const catList = (categories as { id: string; name: string; handle: string }[]) || [];
  const savedByHandle = new Map(rulesRes.rows.map((r) => [r.category_handle, r]));

  const allHandles: { handle: string; name: string }[] = [
    { handle: "default", name: "Por defecto (Todo el catálogo)" },
    ...catList.map((c) => ({ handle: c.handle, name: c.name })),
  ];

  const rules: UpsellRule[] = allHandles.map((entry) => {
    const saved = savedByHandle.get(entry.handle);
    const rawIds = saved?.selected_product_ids;
    const parsedIds = Array.isArray(rawIds)
      ? rawIds
      : typeof rawIds === "string"
        ? (JSON.parse(rawIds) as string[])
        : [];

    return {
      category_handle: entry.handle,
      category_name: entry.name,
      mode: saved?.mode === "manual" ? "manual" : "auto",
      selected_product_ids: parsedIds,
      custom_reason: saved?.custom_reason || "",
      updated_at: saved?.updated_at,
    };
  });

  return { categories: catList, rules };
}

export async function saveUpsellRule(
  container: MedusaContainer,
  input: {
    categoryHandle: string;
    mode: "auto" | "manual";
    selectedProductIds?: string[];
    customReason?: string;
  }
) {
  await ensureDemoTables(container);
  const handle = input.categoryHandle.trim().toLowerCase() || "default";
  const mode = input.mode === "manual" ? "manual" : "auto";
  const productIds = Array.from(new Set(input.selectedProductIds || []));
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(
    `INSERT INTO aura_upsell_rules (category_handle, mode, selected_product_ids, custom_reason, updated_at)
     VALUES (?, ?, ?::jsonb, ?, NOW())
     ON CONFLICT (category_handle) DO UPDATE SET
       mode = EXCLUDED.mode,
       selected_product_ids = EXCLUDED.selected_product_ids,
       custom_reason = EXCLUDED.custom_reason,
       updated_at = NOW()`,
    [handle, mode, JSON.stringify(productIds), input.customReason?.trim() || ""]
  );

  const { rules } = await listUpsellRules(container);
  return rules.find((r) => r.category_handle === handle) || null;
}

export async function getCartUpsellWithMeta(
  container: MedusaContainer,
  cartId?: string
): Promise<{
  mode_used: "manual" | "auto";
  category_matched: string;
  recommendations: { product: RichProduct; reason: string; source: "manual" | "auto" }[];
}> {
  const catalog = await getRichCatalog(container, { onlyInStock: true });
  let inCartHandles = new Set<string>();
  let inCartCategories = new Set<string>();
  const orderedCategories: string[] = [];
  let preferredMaterials: string[] = [];

  if (cartId) {
    const cart = await getCartDetails(container, cartId);
    const items =
      (cart?.items as { product_handle?: string; title?: string }[]) || [];
    for (const item of items) {
      const matched = catalog.find(
        (p) =>
          p.handle === item.product_handle ||
          normalizeText(p.title) === normalizeText(item.title || "")
      );
      if (matched) {
        inCartHandles.add(matched.handle);
        inCartCategories.add(matched.category_handle);
        if (!orderedCategories.includes(matched.category_handle)) {
          orderedCategories.push(matched.category_handle);
        }
        if (normalizeText(matched.material).includes("oro")) preferredMaterials.push("oro");
        if (normalizeText(matched.material).includes("plata")) preferredMaterials.push("plata");
        if (normalizeText(matched.material).includes("turquesa")) preferredMaterials.push("turquesa");
      }
    }
  }

  // Evaluar primero si hay regla manual configurada para las categorías del carrito o "default"
  const { rules } = await listUpsellRules(container);
  const activeRule =
    orderedCategories
      .map((catH) => rules.find((r) => r.category_handle === catH && r.mode === "manual"))
      .find((r) => Boolean(r && r.selected_product_ids.length > 0)) ||
    rules.find((r) => r.category_handle === "default" && r.mode === "manual");

  if (activeRule && activeRule.selected_product_ids.length > 0) {
    const manualPicked = activeRule.selected_product_ids
      .map((pid) => catalog.find((p) => p.id === pid))
      .filter((p): p is RichProduct => Boolean(p && !inCartHandles.has(p.handle)));

    if (manualPicked.length > 0) {
      const reasonText =
        activeRule.custom_reason ||
        `Selección recomendada para combinar con ${activeRule.category_name}`;
      return {
        mode_used: "manual",
        category_matched: activeRule.category_handle,
        recommendations: manualPicked.slice(0, 4).map((product) => ({
          product,
          reason: reasonText,
          source: "manual",
        })),
      };
    }
  }

  // Modo automático inteligente
  const candidates = catalog.filter((p) => !inCartHandles.has(p.handle));
  const scored = candidates.map((p) => {
    let score = 0;
    let reason = "Complemento sugerido en el catálogo Aura Jewelry";

    if (inCartCategories.has("collares") && p.category_handle !== "collares") {
      score += 4;
      reason =
        p.category_handle === "pendientes"
          ? "Completa tu conjunto de collar con pendientes a juego"
          : "Combina tu collar con una pulsera de la colección";
    } else if (inCartCategories.has("pulseras") && p.category_handle !== "pulseras") {
      score += 4;
      reason =
        p.category_handle === "collares"
          ? "Acompaña tu pulsera con un collar en tono afín"
          : "Añade pendientes ligeros para armar un set";
    } else if (inCartCategories.has("pendientes") && p.category_handle !== "pendientes") {
      score += 4;
      reason = "Complemento ideal para tus pendientes";
    }

    const matNorm = normalizeText(`${p.material} ${p.color}`);
    for (const tone of preferredMaterials) {
      if (matNorm.includes(tone)) {
        score += 3;
        reason = `Comparte acabado en ${tone} con las piezas de tu carrito`;
        break;
      }
    }

    if (p.max_discount_pct > 0) {
      score += 1;
    }

    return { product: p, reason, score };
  });

  scored.sort((a, b) => b.score - a.score || a.product.min_price_cop - b.product.min_price_cop);
  return {
    mode_used: "auto",
    category_matched: orderedCategories[0] || "default",
    recommendations: scored.slice(0, 3).map(({ product, reason }) => ({
      product,
      reason,
      source: "auto",
    })),
  };
}

export async function getCartUpsellRecommendations(
  container: MedusaContainer,
  cartId?: string
): Promise<{ product: RichProduct; reason: string }[]> {
  const res = await getCartUpsellWithMeta(container, cartId);
  return res.recommendations.map(({ product, reason }) => ({ product, reason }));
}

export async function recordAbandonedCartHeartbeat(
  container: MedusaContainer,
  input: {
    cartId: string;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
  }
) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(
    `INSERT INTO aura_abandoned_carts (cart_id, customer_name, customer_phone, customer_email, status, last_activity_at)
     VALUES (?, ?, ?, ?, 'abandoned', NOW())
     ON CONFLICT (cart_id) DO UPDATE SET
       customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), aura_abandoned_carts.customer_name),
       customer_phone = COALESCE(NULLIF(EXCLUDED.customer_phone, ''), aura_abandoned_carts.customer_phone),
       customer_email = COALESCE(NULLIF(EXCLUDED.customer_email, ''), aura_abandoned_carts.customer_email),
       last_activity_at = NOW()`,
    [
      input.cartId,
      input.customerName || "",
      input.customerPhone || "",
      input.customerEmail || "",
    ]
  );
}

export async function markCartRecovered(
  container: MedusaContainer,
  cartId: string
) {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };
  await pg.raw(
    `UPDATE aura_abandoned_carts
     SET status = 'recovered', recovered_at = NOW(), last_activity_at = NOW()
     WHERE cart_id = ?`,
    [cartId]
  );
}

export async function listAbandonedCarts(container: MedusaContainer) {
  await ensureDemoTables(container);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{
      rows: {
        cart_id: string;
        customer_name: string | null;
        customer_phone: string | null;
        customer_email: string | null;
        status: string;
        recovery_promo_code: string | null;
        recovery_message: string | null;
        last_activity_at: string;
        recovered_at: string | null;
      }[];
    }>;
  };

  const [{ data: rawCarts }, trackingRes] = await Promise.all([
    query.graph({
      entity: "cart",
      fields: [
        "id",
        "email",
        "subtotal",
        "discount_total",
        "total",
        "completed_at",
        "created_at",
        "updated_at",
        "items.*",
        "shipping_address.*",
      ],
    }),
    pg.raw(`SELECT * FROM aura_abandoned_carts`),
  ]);

  const trackMap = new Map(trackingRes.rows.map((r) => [r.cart_id, r]));
  const storefrontUrl = process.env.STOREFRONT_URL || "http://localhost:8000";

  return (rawCarts as Record<string, unknown>[])
    .filter((c) => {
      const items = (c.items as unknown[]) || [];
      return !c.completed_at && items.length > 0;
    })
    .map((c) => {
      const id = String(c.id);
      const track = trackMap.get(id);
      const addr = (c.shipping_address as { first_name?: string; last_name?: string; phone?: string } | null) || null;
      const items = (c.items as { id: string; title: string; variant_title?: string; quantity: number; unit_price: number }[]) || [];
      const promo = track?.recovery_promo_code || "";
      const recoveryUrl = `${storefrontUrl}/carrito?recover_cart_id=${id}${promo ? `&promo=${encodeURIComponent(promo)}` : ""}`;

      return {
        cart_id: id,
        customer_name:
          track?.customer_name ||
          (addr ? `${addr.first_name || ""} ${addr.last_name || ""}`.trim() : "") ||
          "Visitante web / WhatsApp",
        customer_phone: track?.customer_phone || addr?.phone || "",
        customer_email: track?.customer_email || (c.email as string) || "",
        status: track?.status || "abandoned",
        recovery_promo_code: promo || null,
        recovery_message: track?.recovery_message || null,
        recovery_url: recoveryUrl,
        items_count: items.reduce((s, i) => s + Number(i.quantity || 0), 0),
        items: items.map((i) => ({
          title: i.title,
          variant_title: i.variant_title || "Única",
          quantity: i.quantity,
          unit_price: i.unit_price,
        })),
        subtotal: Number(c.subtotal || 0),
        discount_total: Number(c.discount_total || 0),
        total: Number(c.total || 0),
        updated_at: String(track?.last_activity_at || c.updated_at || c.created_at),
      };
    })
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
}

export async function recoverAbandonedCart(
  container: MedusaContainer,
  input: {
    cartId: string;
    promoCode?: string;
    customerPhone?: string;
    customerName?: string;
  }
) {
  await ensureDemoTables(container);
  const cart = await getCartDetails(container, input.cartId);
  if (!cart) {
    throw new Error(`Carrito no encontrado: ${input.cartId}`);
  }
  const items =
    (cart.items as { title: string; variant_title?: string; quantity: number }[]) || [];
  if (!items.length) {
    throw new Error("El carrito está vacío y no requiere recuperación.");
  }

  const storefrontUrl = process.env.STOREFRONT_URL || "http://localhost:8000";
  const cleanPromo = input.promoCode?.trim().toUpperCase() || "";
  const recoveryUrl = `${storefrontUrl}/carrito?recover_cart_id=${input.cartId}${cleanPromo ? `&promo=${encodeURIComponent(cleanPromo)}` : ""}`;
  const itemSummary = items
    .map((i) => `${i.title} (${i.variant_title || "Única"} x${i.quantity})`)
    .join(", ");
  const greeting = input.customerName?.trim()
    ? `Hola ${input.customerName.trim()},`
    : "Hola,";

  const message =
    `${greeting} guardamos tu selección en Aura Jewelry (${itemSummary}) por ${formatCop(Number(cart.subtotal || 0))} COP.` +
    (cleanPromo
      ? ` Usa o abre este enlace para aplicar el cupón ${cleanPromo} automáticamente:`
      : ` Retoma tu carrito aquí:`) +
    ` ${recoveryUrl}`;

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };
  await pg.raw(
    `INSERT INTO aura_abandoned_carts (cart_id, customer_name, customer_phone, status, recovery_promo_code, recovery_message, last_activity_at)
     VALUES (?, ?, ?, 'contacted', ?, ?, NOW())
     ON CONFLICT (cart_id) DO UPDATE SET
       customer_name = COALESCE(NULLIF(EXCLUDED.customer_name, ''), aura_abandoned_carts.customer_name),
       customer_phone = COALESCE(NULLIF(EXCLUDED.customer_phone, ''), aura_abandoned_carts.customer_phone),
       status = 'contacted',
       recovery_promo_code = EXCLUDED.recovery_promo_code,
       recovery_message = EXCLUDED.recovery_message,
       last_activity_at = NOW()`,
    [
      input.cartId,
      input.customerName || "",
      input.customerPhone || "",
      cleanPromo || null,
      message,
    ]
  );

  await saveConversationTurn(container, {
    sessionId: `wa_recover_${input.cartId}`,
    role: "assistant",
    message,
    intent: "abandoned_cart_recovery",
    cartId: input.cartId,
    payload: { promo_code: cleanPromo || null, recovery_url: recoveryUrl },
  });

  return {
    cart_id: input.cartId,
    status: "contacted",
    promo_code: cleanPromo || null,
    recovery_url: recoveryUrl,
    whatsapp_message: message,
  };
}


export type BoldPaymentSettingsMasked = {
  active_provider: "pp_system_default" | "bold";
  bold_environment: "sandbox" | "production";
  has_api_key: boolean;
  api_key_masked: string | null;
  has_webhook_secret: boolean;
  bold_payment_methods: string[];
  bold_callback_url: string;
  cod_enabled: boolean;
  cod_allow_full: boolean;
  cod_allow_advance: boolean;
  cod_advance_percent: number;
  webhook_endpoint: string;
  webhook_events: {
    id: number;
    event_id: string | null;
    event_type: string | null;
    subject: string | null;
    cart_id: string | null;
    created_at: string;
  }[];
};

type RawPaymentRow = {
  id: string;
  active_provider: string;
  bold_environment: string;
  bold_api_key: string | null;
  bold_webhook_secret: string | null;
  bold_payment_methods: string[] | string | null;
  bold_callback_url: string | null;
  cod_enabled?: boolean | null;
  cod_allow_full?: boolean | null;
  cod_allow_advance?: boolean | null;
  cod_advance_percent?: number | null;
};

function maskSecret(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const clean = val.trim();
  if (clean.length <= 4) return "••••";
  return `••••${clean.slice(-4)}`;
}

async function getRawPaymentSettings(
  container: MedusaContainer
): Promise<RawPaymentRow> {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{ rows: RawPaymentRow[] }>;
  };
  const res = await pg.raw(
    `SELECT * FROM aura_payment_settings WHERE id = 'default' LIMIT 1`
  );
  if (res.rows[0]) return res.rows[0];
  return {
    id: "default",
    active_provider: "pp_system_default",
    bold_environment: "sandbox",
    bold_api_key: process.env.BOLD_API_KEY || null,
    bold_webhook_secret: process.env.BOLD_WEBHOOK_SECRET || null,
    bold_payment_methods: ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"],
    bold_callback_url: "",
    cod_enabled: true,
    cod_allow_full: true,
    cod_allow_advance: true,
    cod_advance_percent: 30,
  };
}

export async function getPaymentSettingsMasked(
  container: MedusaContainer
): Promise<BoldPaymentSettingsMasked> {
  const row = await getRawPaymentSettings(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{
      rows: {
        id: number;
        event_id: string | null;
        event_type: string | null;
        subject: string | null;
        cart_id: string | null;
        created_at: string;
      }[];
    }>;
  };

  const eventsRes = await pg.raw(
    `SELECT id, event_id, event_type, subject, cart_id, created_at
     FROM aura_bold_webhooks ORDER BY id DESC LIMIT 20`
  );

  const methods = Array.isArray(row.bold_payment_methods)
    ? row.bold_payment_methods
    : typeof row.bold_payment_methods === "string"
      ? (JSON.parse(row.bold_payment_methods) as string[])
      : ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"];

  const backendUrl =
    process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";

  return {
    active_provider:
      row.active_provider === "bold" ? "bold" : "pp_system_default",
    bold_environment:
      row.bold_environment === "production" ? "production" : "sandbox",
    has_api_key: Boolean(row.bold_api_key && row.bold_api_key.trim()),
    api_key_masked: maskSecret(row.bold_api_key),
    has_webhook_secret: Boolean(
      row.bold_webhook_secret && row.bold_webhook_secret.trim()
    ),
    bold_payment_methods: methods,
    bold_callback_url: row.bold_callback_url || "",
    cod_enabled: row.cod_enabled !== false,
    cod_allow_full: row.cod_allow_full !== false,
    cod_allow_advance: row.cod_allow_advance !== false,
    cod_advance_percent: Math.min(
      95,
      Math.max(5, Math.round(Number(row.cod_advance_percent ?? 30)))
    ),
    webhook_endpoint: `${backendUrl}/hooks/payment/bold`,
    webhook_events: eventsRes.rows,
  };
}

export async function savePaymentSettings(
  container: MedusaContainer,
  input: {
    active_provider?: "pp_system_default" | "bold";
    bold_environment?: "sandbox" | "production";
    bold_api_key?: string;
    bold_webhook_secret?: string;
    bold_payment_methods?: string[];
    bold_callback_url?: string;
    cod_enabled?: boolean;
    cod_allow_full?: boolean;
    cod_allow_advance?: boolean;
    cod_advance_percent?: number;
    clear_keys?: boolean;
  }
) {
  const existing = await getRawPaymentSettings(container);
  const nextKey = input.clear_keys
    ? null
    : input.bold_api_key && input.bold_api_key.trim()
      ? input.bold_api_key.trim()
      : existing.bold_api_key;
  const nextSecret = input.clear_keys
    ? null
    : input.bold_webhook_secret && input.bold_webhook_secret.trim()
      ? input.bold_webhook_secret.trim()
      : existing.bold_webhook_secret;

  const nextProvider =
    input.active_provider !== undefined
      ? input.active_provider === "bold"
        ? "bold"
        : "pp_system_default"
      : existing.active_provider === "bold"
        ? "bold"
        : "pp_system_default";
  const nextEnv =
    input.bold_environment !== undefined
      ? input.bold_environment === "production"
        ? "production"
        : "sandbox"
      : existing.bold_environment === "production"
        ? "production"
        : "sandbox";
  const nextMethods =
    input.bold_payment_methods?.length
      ? input.bold_payment_methods
      : Array.isArray(existing.bold_payment_methods)
        ? existing.bold_payment_methods
        : ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"];
  const nextCallback =
    input.bold_callback_url !== undefined
      ? input.bold_callback_url.trim()
      : existing.bold_callback_url || "";

  const nextCodEnabled =
    typeof input.cod_enabled === "boolean"
      ? input.cod_enabled
      : existing.cod_enabled !== false;
  let nextCodFull =
    typeof input.cod_allow_full === "boolean"
      ? input.cod_allow_full
      : existing.cod_allow_full !== false;
  const nextCodAdvance =
    typeof input.cod_allow_advance === "boolean"
      ? input.cod_allow_advance
      : existing.cod_allow_advance !== false;
  if (nextCodEnabled && !nextCodFull && !nextCodAdvance) {
    nextCodFull = true;
  }
  const nextCodPct =
    typeof input.cod_advance_percent === "number"
      ? Math.min(95, Math.max(5, Math.round(input.cod_advance_percent)))
      : Math.min(
          95,
          Math.max(5, Math.round(Number(existing.cod_advance_percent ?? 30)))
        );

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(
    `INSERT INTO aura_payment_settings (
       id, active_provider, bold_environment, bold_api_key, bold_webhook_secret,
       bold_payment_methods, bold_callback_url,
       cod_enabled, cod_allow_full, cod_allow_advance, cod_advance_percent,
       updated_at
     )
     VALUES ('default', ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (id) DO UPDATE SET
       active_provider = EXCLUDED.active_provider,
       bold_environment = EXCLUDED.bold_environment,
       bold_api_key = EXCLUDED.bold_api_key,
       bold_webhook_secret = EXCLUDED.bold_webhook_secret,
       bold_payment_methods = EXCLUDED.bold_payment_methods,
       bold_callback_url = EXCLUDED.bold_callback_url,
       cod_enabled = EXCLUDED.cod_enabled,
       cod_allow_full = EXCLUDED.cod_allow_full,
       cod_allow_advance = EXCLUDED.cod_allow_advance,
       cod_advance_percent = EXCLUDED.cod_advance_percent,
       updated_at = NOW()`,
    [
      nextProvider,
      nextEnv,
      nextKey,
      nextSecret,
      JSON.stringify(nextMethods),
      nextCallback,
      nextCodEnabled,
      nextCodFull,
      nextCodAdvance,
      nextCodPct,
    ]
  );

  return getPaymentSettingsMasked(container);
}

export async function testBoldConnection(
  container: MedusaContainer,
  overrideApiKey?: string
) {
  const existing = await getRawPaymentSettings(container);
  const apiKey = overrideApiKey?.trim() || existing.bold_api_key?.trim() || "";
  if (!apiKey) {
    return {
      ok: false,
      status: 400,
      message:
        "No hay una Llave de Identidad (x-api-key) de Bold guardada para probar.",
    };
  }

  try {
    const resp = await fetch(
      "https://integrations.api.bold.co/online/link/v1/payment_methods",
      {
        method: "GET",
        headers: {
          Authorization: `x-api-key ${apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );
    const bodyText = await resp.text();
    let parsed: unknown = bodyText;
    try {
      parsed = JSON.parse(bodyText);
    } catch {
      // mantener texto plano si no es JSON
    }
    return {
      ok: resp.ok,
      status: resp.status,
      message: resp.ok
        ? "Conexión verificada con Bold Colombia API."
        : `Bold API respondió HTTP ${resp.status}. Verifica que la llave de identidad sea válida y activa.`,
      bold_response: parsed,
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      message:
        err instanceof Error
          ? `No se pudo contactar integrations.api.bold.co: ${err.message}`
          : "Error de red al conectar con Bold API.",
    };
  }
}

export async function createBoldPaymentLinkForCart(
  container: MedusaContainer,
  cartId: string,
  customDescription?: string,
  options?: {
    paymentMode?: "prepaid" | "cod_advance";
    advancePercent?: number;
  }
) {
  const existing = await getRawPaymentSettings(container);
  const apiKey = existing.bold_api_key?.trim();
  if (!apiKey) {
    throw new Error(
      "Bold no tiene una Llave de Identidad (x-api-key) configurada en el Panel Admin."
    );
  }

  const cart = await getCartDetails(container, cartId);
  if (!cart) {
    throw new Error(`Carrito no encontrado: ${cartId}`);
  }
  const cartTotal = Math.round(Number(cart.total || cart.subtotal || 0));
  if (cartTotal <= 0) {
    throw new Error("El monto del carrito debe ser mayor a 0 COP.");
  }

  const isCodAdvance = options?.paymentMode === "cod_advance";
  const pct = isCodAdvance
    ? Math.min(
        95,
        Math.max(
          5,
          Math.round(
            Number(options?.advancePercent ?? existing.cod_advance_percent ?? 30)
          )
        )
      )
    : 100;
  const chargeAmount = isCodAdvance
    ? Math.round((cartTotal * pct) / 100)
    : cartTotal;

  const plan = await saveOrderPaymentPlan(container, {
    cartId,
    paymentMode: isCodAdvance ? "cod_advance" : "prepaid",
    advancePercent: pct,
    totalCop: cartTotal,
    gatewayUsed: "bold",
  });

  const methods = Array.isArray(existing.bold_payment_methods)
    ? existing.bold_payment_methods
    : ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"];

  const payload: Record<string, unknown> = {
    amount_type: "CLOSE",
    amount: {
      currency: "COP",
      total_amount: chargeAmount,
      tip_amount: 0,
    },
    description:
      customDescription ||
      (isCodAdvance
        ? `Aura Jewelry - Anticipo ${pct}% Contra Entrega (${cartId})`
        : `Aura Jewelry - Pedido carrito ${cartId}`),
    payment_methods: methods,
  };

  if (
    existing.bold_callback_url &&
    existing.bold_callback_url.startsWith("https://")
  ) {
    payload.callback_url = existing.bold_callback_url;
  }

  const resp = await fetch("https://integrations.api.bold.co/online/link/v1", {
    method: "POST",
    headers: {
      Authorization: `x-api-key ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!resp.ok) {
    throw new Error(
      `Bold API rechazó la creación del link (HTTP ${resp.status}): ${JSON.stringify(data)}`
    );
  }

  const linkPayload = (data.payload as Record<string, unknown>) || data;
  return {
    ok: true,
    cart_id: cartId,
    amount_cop: chargeAmount,
    total_cop: cartTotal,
    payment_plan: plan,
    payment_link: linkPayload.payment_link || null,
    url: linkPayload.url || linkPayload.payment_link_url || null,
    raw: data,
  };
}

export async function getLiveAgentFeaturesSummary(container: MedusaContainer) {
  const [paySettings, promos, upsellData, catalog, shippingZones, flashSales] =
    await Promise.all([
      getPaymentSettingsMasked(container),
      listDemoPromotions(container),
      listUpsellRules(container),
      getRichCatalog(container),
      listShippingZones(container, true),
      listFlashSales(container, true),
    ]);

  const activePromos = promos.filter((p) => p.status === "active");
  const manualUpsellCategories = upsellData.rules
    .filter((r) => r.mode === "manual")
    .map((r) => r.category_name);

  const paymentSummaryLines: string[] = [];
  if (paySettings.cod_enabled) {
    const subs: string[] = [];
    if (paySettings.cod_allow_full) subs.push("100% contra entrega");
    if (paySettings.cod_allow_advance) {
      subs.push(`anticipo ${paySettings.cod_advance_percent}% y saldo contra entrega`);
    }
    paymentSummaryLines.push(`Contra Entrega activo (${subs.join(" o ")})`);
  } else {
    paymentSummaryLines.push("Contra Entrega desactivado");
  }
  if (paySettings.active_provider === "bold" && paySettings.has_api_key) {
    paymentSummaryLines.push(
      `Bold Colombia activo (${paySettings.bold_environment}: ${paySettings.bold_payment_methods.join(", ")})`
    );
  } else {
    paymentSummaryLines.push("Checkout simulado pp_system_default activo");
  }

  const letySystemPrompt = [
    `Eres el asesor comercial de Aura Jewelry Colombia.`,
    `Catálogo vivo: ${catalog.length} piezas publicadas en pesos colombianos (COP).`,
    `Pagos habilitados ahora mismo: ${paymentSummaryLines.join(" | ")}.`,
    activePromos.length
      ? `Cupones activos hoy: ${activePromos.map((p) => `${p.code} (${p.discount_type === "percentage" ? `${p.value}%` : formatCop(p.value)})`).join(", ")}.`
      : `Sin cupones activos en este momento.`,
    flashSales.length
      ? `Flash Sales activas: ${flashSales.map((f) => `${f.title} (-${f.discount_percent}%)`).join(", ")}.`
      : ``,
    shippingZones.length
      ? `Zonas de envío Colombia: ${shippingZones.map((z) => `${z.name} (${formatCop(z.rate_cop)})`).join(", ")}.`
      : ``,
    manualUpsellCategories.length
      ? `Upsell con curaduría manual activa en: ${manualUpsellCategories.join(", ")}. Consulta get_cart_upsell al armar carrito.`
      : `Upsell automático activo por categoría. Consulta get_cart_upsell al armar carrito.`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    synced_at: new Date().toISOString(),
    catalog_count: catalog.length,
    payment_options: {
      simulated_demo_enabled: true,
      bold: {
        enabled: paySettings.active_provider === "bold",
        ready: paySettings.has_api_key,
        environment: paySettings.bold_environment,
        payment_methods: paySettings.bold_payment_methods,
      },
      cash_on_delivery: {
        enabled: paySettings.cod_enabled,
        allow_full: paySettings.cod_allow_full,
        allow_advance: paySettings.cod_allow_advance,
        advance_percent: paySettings.cod_advance_percent,
      },
    },
    active_promotions: activePromos,
    flash_sales: flashSales,
    shipping_zones: shippingZones,
    upsell_rules: upsellData.rules.map((r) => ({
      category_handle: r.category_handle,
      category_name: r.category_name,
      mode: r.mode,
      selected_count: r.selected_product_ids.length,
    })),
    lety_system_prompt: letySystemPrompt,
  };
}

export type BrandSettings = {
  brand_name: string;
  tagline: string;
  logo_data_url: string;
  color_ivory: string;
  color_sand: string;
  color_sand_border: string;
  color_ink: string;
  color_ink_muted: string;
  color_gold: string;
  color_gold_light: string;
  color_gold_dark: string;
  preset_name: string;
  updated_at?: string;
};

export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  brand_name: "Aura Jewelry",
  tagline:
    "Catálogo de demostración Aura Jewelry: precios en pesos colombianos (COP) e inventarios simulados.",
  logo_data_url: "/favicon.svg",
  color_ivory: "#FAF8F5",
  color_sand: "#EFE9DF",
  color_sand_border: "#E0D7C8",
  color_ink: "#141414",
  color_ink_muted: "#4A4640",
  color_gold: "#8B6720",
  color_gold_light: "#C9A24D",
  color_gold_dark: "#7A5818",
  preset_name: "Aura Clásico",
};

function sanitizeHexColor(val: unknown, fallback: string): string {
  if (typeof val !== "string") return fallback;
  const clean = val.trim().toUpperCase();
  return /^#[0-9A-F]{6}$/.test(clean) ? clean : fallback;
}

export async function getBrandSettings(
  container: MedusaContainer
): Promise<BrandSettings> {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string) => Promise<{ rows: Record<string, unknown>[] }>;
  };
  const res = await pg.raw(
    `SELECT * FROM aura_brand_settings WHERE id = 'default' LIMIT 1`
  );
  const row = res.rows[0];
  if (!row) return { ...DEFAULT_BRAND_SETTINGS };
  return {
    brand_name:
      String(row.brand_name || "").trim() || DEFAULT_BRAND_SETTINGS.brand_name,
    tagline: String(row.tagline || "").trim() || DEFAULT_BRAND_SETTINGS.tagline,
    logo_data_url:
      String(row.logo_data_url || "").trim() ||
      DEFAULT_BRAND_SETTINGS.logo_data_url,
    color_ivory: sanitizeHexColor(
      row.color_ivory,
      DEFAULT_BRAND_SETTINGS.color_ivory
    ),
    color_sand: sanitizeHexColor(
      row.color_sand,
      DEFAULT_BRAND_SETTINGS.color_sand
    ),
    color_sand_border: sanitizeHexColor(
      row.color_sand_border,
      DEFAULT_BRAND_SETTINGS.color_sand_border
    ),
    color_ink: sanitizeHexColor(row.color_ink, DEFAULT_BRAND_SETTINGS.color_ink),
    color_ink_muted: sanitizeHexColor(
      row.color_ink_muted,
      DEFAULT_BRAND_SETTINGS.color_ink_muted
    ),
    color_gold: sanitizeHexColor(
      row.color_gold,
      DEFAULT_BRAND_SETTINGS.color_gold
    ),
    color_gold_light: sanitizeHexColor(
      row.color_gold_light,
      DEFAULT_BRAND_SETTINGS.color_gold_light
    ),
    color_gold_dark: sanitizeHexColor(
      row.color_gold_dark,
      DEFAULT_BRAND_SETTINGS.color_gold_dark
    ),
    preset_name:
      String(row.preset_name || "").trim() ||
      DEFAULT_BRAND_SETTINGS.preset_name,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export async function saveBrandSettings(
  container: MedusaContainer,
  input: Partial<BrandSettings> & { reset_defaults?: boolean }
): Promise<BrandSettings> {
  await ensureDemoTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  if (input.reset_defaults) {
    await pg.raw(`DELETE FROM aura_brand_settings WHERE id = 'default'`);
    return { ...DEFAULT_BRAND_SETTINGS };
  }

  const current = await getBrandSettings(container);
  let nextLogo = current.logo_data_url;
  if (input.logo_data_url !== undefined) {
    const candidate = String(input.logo_data_url).trim();
    if (!candidate) {
      nextLogo = DEFAULT_BRAND_SETTINGS.logo_data_url;
    } else if (
      candidate.startsWith("data:image/") ||
      candidate.startsWith("https://") ||
      candidate.startsWith("http://") ||
      candidate.startsWith("/")
    ) {
      if (candidate.length > 750000) {
        throw new Error(
          "El logotipo supera el tamaño máximo permitido (aprox. 500 KB). Usa una imagen más liviana o SVG."
        );
      }
      nextLogo = candidate;
    }
  }

  const next: BrandSettings = {
    brand_name:
      input.brand_name !== undefined
        ? String(input.brand_name).trim().slice(0, 80) ||
          DEFAULT_BRAND_SETTINGS.brand_name
        : current.brand_name,
    tagline:
      input.tagline !== undefined
        ? String(input.tagline).trim().slice(0, 220) ||
          DEFAULT_BRAND_SETTINGS.tagline
        : current.tagline,
    logo_data_url: nextLogo,
    color_ivory: sanitizeHexColor(input.color_ivory, current.color_ivory),
    color_sand: sanitizeHexColor(input.color_sand, current.color_sand),
    color_sand_border: sanitizeHexColor(
      input.color_sand_border,
      current.color_sand_border
    ),
    color_ink: sanitizeHexColor(input.color_ink, current.color_ink),
    color_ink_muted: sanitizeHexColor(
      input.color_ink_muted,
      current.color_ink_muted
    ),
    color_gold: sanitizeHexColor(input.color_gold, current.color_gold),
    color_gold_light: sanitizeHexColor(
      input.color_gold_light,
      current.color_gold_light
    ),
    color_gold_dark: sanitizeHexColor(
      input.color_gold_dark,
      current.color_gold_dark
    ),
    preset_name:
      input.preset_name !== undefined
        ? String(input.preset_name).trim().slice(0, 60) || "Personalizado"
        : current.preset_name,
  };

  await pg.raw(
    `INSERT INTO aura_brand_settings (
       id, brand_name, tagline, logo_data_url,
       color_ivory, color_sand, color_sand_border,
       color_ink, color_ink_muted,
       color_gold, color_gold_light, color_gold_dark,
       preset_name, updated_at
     )
     VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (id) DO UPDATE SET
       brand_name = EXCLUDED.brand_name,
       tagline = EXCLUDED.tagline,
       logo_data_url = EXCLUDED.logo_data_url,
       color_ivory = EXCLUDED.color_ivory,
       color_sand = EXCLUDED.color_sand,
       color_sand_border = EXCLUDED.color_sand_border,
       color_ink = EXCLUDED.color_ink,
       color_ink_muted = EXCLUDED.color_ink_muted,
       color_gold = EXCLUDED.color_gold,
       color_gold_light = EXCLUDED.color_gold_light,
       color_gold_dark = EXCLUDED.color_gold_dark,
       preset_name = EXCLUDED.preset_name,
       updated_at = NOW()`,
    [
      next.brand_name,
      next.tagline,
      next.logo_data_url,
      next.color_ivory,
      next.color_sand,
      next.color_sand_border,
      next.color_ink,
      next.color_ink_muted,
      next.color_gold,
      next.color_gold_light,
      next.color_gold_dark,
      next.preset_name,
    ]
  );

  return getBrandSettings(container);
}

export async function recordBoldWebhookEvent(
  container: MedusaContainer,
  body: Record<string, unknown>
) {
  await ensureDemoTables(container);
  const eventId = body.id ? String(body.id) : null;
  const eventType = body.type ? String(body.type) : null;
  const subject = body.subject ? String(body.subject) : null;
  const dataObj = (body.data as Record<string, unknown> | undefined) || {};
  const metaObj =
    (dataObj.metadata as Record<string, unknown> | undefined) || {};
  const cartId = metaObj.cart_id
    ? String(metaObj.cart_id)
    : body.cart_id
      ? String(body.cart_id)
      : null;

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<unknown>;
  };

  await pg.raw(
    `INSERT INTO aura_bold_webhooks (event_id, event_type, subject, cart_id, payload)
     VALUES (?, ?, ?, ?, ?::jsonb)`,
    [eventId, eventType, subject, cartId, JSON.stringify(body)]
  );

  let completedOrder: Record<string, unknown> | null = null;
  if (eventType === "SALE_APPROVED" && cartId) {
    try {
      const prepared = await prepareCheckoutForCart(container, {
        cartId,
        completeOrder: true,
      });
      completedOrder = prepared.order;
    } catch {
      // Si el carrito ya había sido completado o falta dirección, el evento queda registrado igualmente
    }
  }

  return {
    ok: true,
    event_type: eventType,
    cart_id: cartId,
    order_completed: completedOrder ? completedOrder.display_id : null,
  };
}
