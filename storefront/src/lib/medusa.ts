export const MEDUSA_BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000";

export const MEDUSA_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "";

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

export type CatalogResponse = {
  brand: string;
  demo_notice: string;
  currency: string;
  region_id: string | null;
  categories: { id: string; name: string; handle: string; description: string }[];
  shipping_options: {
    id: string;
    name: string;
    prices?: { amount: number; currency_code: string }[];
  }[];
  count: number;
  products: RichProduct[];
};

export type CartLineItem = {
  id: string;
  title: string;
  subtitle?: string;
  thumbnail?: string;
  quantity: number;
  unit_price: number;
  variant_id: string;
  product_id?: string;
  variant_sku?: string;
  variant_title?: string;
  product_handle?: string;
  total?: number;
};

export type CartData = {
  id: string;
  currency_code: string;
  email?: string;
  subtotal: number;
  item_subtotal?: number;
  discount_total?: number;
  shipping_total: number;
  tax_total: number;
  total: number;
  items: CartLineItem[];
  promotions?: {
    id: string;
    code?: string;
    application_method?: { type?: string; value?: number };
  }[];
  shipping_methods?: { id: string; name: string; amount: number }[];
  completed_at?: string | null;
};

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

export type UpsellItem = {
  product: RichProduct;
  reason: string;
  source?: "manual" | "auto";
};

export type UpsellResponse = {
  mode_used: "manual" | "auto";
  category_matched: string;
  recommendations: UpsellItem[];
};

export type UpsellRule = {
  category_handle: string;
  category_name: string;
  mode: "auto" | "manual";
  selected_product_ids: string[];
  custom_reason: string;
  updated_at?: string;
};

export function formatCop(amount: number | null | undefined): string {
  const num = Number(amount || 0);
  return (
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(num) + " COP"
  );
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return "/images/products/AURA-001-main.webp";
  // Preferir archivo local en public/images/products si coincide con el SKU WebP
  const match = url.match(/(AURA-\d{3}-(?:main|lifestyle|detail)\.webp)/i);
  if (match) {
    return `/images/products/${match[1]}`;
  }
  return url;
}

export async function fetchAuraCatalog(params?: {
  q?: string;
  category?: string;
  maxPriceCop?: number;
  discounted?: boolean;
}): Promise<CatalogResponse> {
  const qs = new URLSearchParams();
  if (params?.q) qs.set("q", params.q);
  if (params?.category) qs.set("category", params.category);
  if (params?.maxPriceCop) qs.set("max_price_cop", String(params.maxPriceCop));
  if (params?.discounted) qs.set("discounted", "true");

  const res = await fetch(
    `${MEDUSA_BACKEND_URL}/store/aura-catalog${qs.toString() ? `?${qs}` : ""}`,
    {
      headers: {
        "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
      },
      cache: "no-store",
    }
  );
  if (!res.ok) {
    throw new Error(`Error consultando catálogo de Medusa (${res.status})`);
  }
  return res.json();
}

export async function fetchCart(cartId: string): Promise<CartData | null> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/carts/${cartId}`, {
    headers: {
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = await res.json();
  return data.cart || null;
}

export async function createOrAddCart(params: {
  cartId?: string | null;
  variantId: string;
  quantity?: number;
}): Promise<CartData> {
  if (params.cartId) {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/agent/tools/add_to_cart`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart_id: params.cartId,
          variant_id: params.variantId,
          quantity: params.quantity || 1,
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      return data.cart;
    }
  }

  const res = await fetch(`${MEDUSA_BACKEND_URL}/agent/tools/create_cart`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: [{ variant_id: params.variantId, quantity: params.quantity || 1 }],
    }),
  });
  if (!res.ok) {
    throw new Error("No fue posible crear el carrito en Medusa.");
  }
  const data = await res.json();
  return data.cart;
}

export async function updateCartItemQty(
  cartId: string,
  lineItemId: string,
  quantity: number
): Promise<CartData | null> {
  if (quantity <= 0) {
    const res = await fetch(
      `${MEDUSA_BACKEND_URL}/store/carts/${cartId}/line-items/${lineItemId}`,
      {
        method: "DELETE",
        headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
      }
    );
    if (!res.ok) return fetchCart(cartId);
    const data = await res.json();
    return data.parent || fetchCart(cartId);
  }

  const res = await fetch(
    `${MEDUSA_BACKEND_URL}/store/carts/${cartId}/line-items/${lineItemId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ quantity }),
    }
  );
  if (!res.ok) {
    throw new Error("No se pudo actualizar la cantidad del producto.");
  }
  const data = await res.json();
  return data.cart || fetchCart(cartId);
}


export async function fetchCartUpsell(cartId?: string | null): Promise<UpsellResponse> {
  const qs = cartId ? `?cart_id=${encodeURIComponent(cartId)}` : "";
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/cart-upsell${qs}`, {
    headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
    cache: "no-store",
  });
  if (!res.ok) {
    return { mode_used: "auto", category_matched: "default", recommendations: [] };
  }
  const data = await res.json();
  return {
    mode_used: data.mode_used === "manual" ? "manual" : "auto",
    category_matched: data.category_matched || "default",
    recommendations: data.recommendations || [],
  };
}

export async function fetchActivePromotions(): Promise<DemoPromotion[]> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/cart-promotions`, {
    headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.promotions || [];
}

export async function applyCartPromotion(
  cartId: string,
  code: string,
  action: "add" | "remove" = "add"
): Promise<CartData> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/cart-promotions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({ cart_id: cartId, code, action }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.message || "No se pudo aplicar el código promocional.");
  }
  return data.cart;
}

export async function sendAbandonedHeartbeat(params: {
  cartId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}): Promise<void> {
  await fetch(`${MEDUSA_BACKEND_URL}/store/abandoned-carts/heartbeat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({
      cart_id: params.cartId,
      customer_name: params.customerName,
      customer_phone: params.customerPhone,
      customer_email: params.customerEmail,
    }),
  });
}

export type PaymentPlanRecord = {
  cart_id?: string;
  order_id?: string | null;
  payment_mode: "prepaid" | "cod_full" | "cod_advance";
  advance_percent: number;
  total_cop: number;
  paid_now_cop: number;
  collect_on_delivery_cop: number;
  gateway_used: string;
};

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

export type StorePaymentConfig = {
  ok: boolean;
  active_provider: "pp_system_default" | "bold";
  bold_ready: boolean;
  bold_environment: "sandbox" | "production";
  bold_payment_methods: string[];
  cod_enabled: boolean;
  cod_allow_full: boolean;
  cod_allow_advance: boolean;
  cod_advance_percent: number;
};

export async function fetchStorePaymentConfig(): Promise<StorePaymentConfig> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/payment-config`, {
    headers: {
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    return {
      ok: false,
      active_provider: "pp_system_default",
      bold_ready: false,
      bold_environment: "sandbox",
      bold_payment_methods: ["CREDIT_CARD", "PSE", "NEQUI", "BOTON_BANCOLOMBIA"],
      cod_enabled: true,
      cod_allow_full: true,
      cod_allow_advance: true,
      cod_advance_percent: 30,
    };
  }
  return res.json();
}

export async function createBoldPaymentLink(params: {
  cartId: string;
  description?: string;
  paymentMode?: "prepaid" | "cod_advance";
  advancePercent?: number;
}): Promise<{
  ok: boolean;
  cart_id: string;
  amount_cop: number;
  total_cop?: number;
  payment_plan?: PaymentPlanRecord | null;
  payment_link: string | null;
  url: string | null;
  raw?: unknown;
}> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/bold-link`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({
      cart_id: params.cartId,
      description: params.description,
      payment_mode: params.paymentMode,
      advance_percent: params.advancePercent,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(
      data.message || "No fue posible generar el enlace de pago en Bold."
    );
  }
  return data;
}

export function buildProductSeoSuggestion(product: RichProduct): {
  description: string;
  seoTitle: string;
  seoDescription: string;
} {
  const mat = product.material?.trim() || "acabado premium";
  const col = product.color?.trim() ? ` en tono ${product.color.toLowerCase()}` : "";
  const cat = product.category?.trim() || "Joyería";
  const priceText = formatCop(product.min_price_cop);

  const description =
    product.description?.trim() ||
    `${product.title} de la colección ${cat} de Aura Jewelry, elaborado en ${mat}${col}. Pieza versátil ideal para uso diario o regalo especial, con asesoría personalizada por WhatsApp y envío en Colombia.`;

  const rawTitle = `${product.title} | Aura Jewelry Colombia`;
  const seoTitle =
    rawTitle.length <= 60 ? rawTitle : `${product.title.slice(0, 44).trim()} | Aura Jewelry`;

  const rawMeta = `Compra ${product.title} en ${mat} desde ${priceText}. ${cat} en Aura Jewelry Colombia con envío nacional y asesoría por WhatsApp.`;
  const seoDescription =
    rawMeta.length <= 155 ? rawMeta : `${rawMeta.slice(0, 152).trim()}...`;

  return { description, seoTitle, seoDescription };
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

export const BRAND_COLOR_PRESETS: BrandSettings[] = [
  DEFAULT_BRAND_SETTINGS,
  {
    brand_name: "Aura Jewelry",
    tagline: DEFAULT_BRAND_SETTINGS.tagline,
    logo_data_url: "/favicon.svg",
    color_ivory: "#FDF8F9",
    color_sand: "#F6EAEE",
    color_sand_border: "#E5CFD7",
    color_ink: "#26121A",
    color_ink_muted: "#5E3F4B",
    color_gold: "#9E4663",
    color_gold_light: "#D78BA4",
    color_gold_dark: "#7D314B",
    preset_name: "Rosa Cuarzo",
  },
  {
    brand_name: "Aura Jewelry",
    tagline: DEFAULT_BRAND_SETTINGS.tagline,
    logo_data_url: "/favicon.svg",
    color_ivory: "#F6FAF8",
    color_sand: "#E7F1EC",
    color_sand_border: "#CCE0D6",
    color_ink: "#0F261E",
    color_ink_muted: "#3D584E",
    color_gold: "#8B6A1E",
    color_gold_light: "#C9A654",
    color_gold_dark: "#6F5312",
    preset_name: "Esmeralda Imperial",
  },
  {
    brand_name: "Aura Jewelry",
    tagline: DEFAULT_BRAND_SETTINGS.tagline,
    logo_data_url: "/favicon.svg",
    color_ivory: "#F4F6FA",
    color_sand: "#E6ECF5",
    color_sand_border: "#CCD6E6",
    color_ink: "#101B2D",
    color_ink_muted: "#425068",
    color_gold: "#946416",
    color_gold_light: "#D19F4C",
    color_gold_dark: "#774F0E",
    preset_name: "Nocturno Zafiro",
  },
];

export function hexToRgbChannels(hex: string, fallback = "20 20 20"): string {
  const clean = (hex || "").trim().replace("#", "");
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}

export async function fetchStoreBrandSettings(): Promise<BrandSettings> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/brand-settings`, {
      headers: {
        "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
      },
      cache: "no-store",
    });
    if (!res.ok) return DEFAULT_BRAND_SETTINGS;
    const json = await res.json();
    return json.brand || DEFAULT_BRAND_SETTINGS;
  } catch {
    return DEFAULT_BRAND_SETTINGS;
  }
}

export type ShippingZone = {
  id: string;
  name: string;
  cities: string;
  rate_cop: number;
  free_above_cop: number;
  estimated_days: string;
  is_active: boolean;
};

export type FlashSale = {
  id: string;
  title: string;
  product_id: string;
  discount_percent: number;
  ends_at: string;
  is_active: boolean;
};

export type RefundRequest = {
  id: string;
  order_id: string;
  display_id: number | null;
  customer_email: string;
  reason: string;
  amount_cop: number;
  status: "pending" | "approved" | "rejected" | "refunded";
  admin_notes: string;
  created_at: string;
};

export type WhatsAppAlertSettings = {
  admin_phone: string;
  on_new_order: boolean;
  on_low_stock: boolean;
  low_stock_threshold: number;
  on_refund_request: boolean;
  on_abandoned_cart: boolean;
};

export type WhatsAppAlertLog = {
  id: number;
  event_type: string;
  recipient_phone: string;
  message: string;
  status: string;
  created_at: string;
};

export type TeamAccount = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "vendor" | "editor" | "support";
  commission_pct: number;
  assigned_category: string;
  is_active: boolean;
};

export type TrackingPixelSettings = {
  meta_pixel_id: string;
  ga4_measurement_id: string;
  tiktok_pixel_id: string;
  gtm_container_id: string;
  track_view_content: boolean;
  track_add_to_cart: boolean;
  track_initiate_checkout: boolean;
  track_purchase: boolean;
  recent_events?: {
    id: number;
    event_name: string;
    payload: Record<string, unknown>;
    created_at: string;
  }[];
};

export type ProductReview = {
  id: string;
  product_id: string;
  product_title: string;
  author_name: string;
  author_email: string;
  rating: number;
  comment: string;
  status: "approved" | "pending" | "hidden";
  created_at: string;
};

export type CustomerAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address_1: string;
  created_at: string;
};

export async function fetchStoreShippingZones(): Promise<ShippingZone[]> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/shipping-zones`, {
      headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.zones || [];
  } catch {
    return [];
  }
}

export async function fetchStoreFlashSales(): Promise<FlashSale[]> {
  try {
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/flash-sales`, {
      headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const json = await res.json();
    return json.flash_sales || [];
  } catch {
    return [];
  }
}

export async function fetchProductReviews(productId?: string): Promise<{
  avg_rating: number;
  count: number;
  reviews: ProductReview[];
}> {
  try {
    const qs = productId ? `?product_id=${encodeURIComponent(productId)}` : "";
    const res = await fetch(`${MEDUSA_BACKEND_URL}/store/reviews${qs}`, {
      headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
      cache: "no-store",
    });
    if (!res.ok) return { avg_rating: 5, count: 0, reviews: [] };
    return res.json();
  } catch {
    return { avg_rating: 5, count: 0, reviews: [] };
  }
}

export async function submitProductReview(params: {
  productId: string;
  productTitle: string;
  authorName: string;
  authorEmail?: string;
  rating: number;
  comment: string;
}): Promise<ProductReview> {
  const res = await fetch(`${MEDUSA_BACKEND_URL}/store/reviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({
      product_id: params.productId,
      product_title: params.productTitle,
      author_name: params.authorName,
      author_email: params.authorEmail,
      rating: params.rating,
      comment: params.comment,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.message || "No se pudo publicar la reseña.");
  }
  return data.review;
}

export async function trackStorePixelEvent(
  eventName: string,
  payload: Record<string, unknown> = {}
): Promise<void> {
  try {
    await fetch(`${MEDUSA_BACKEND_URL}/store/pixels`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({ event_name: eventName, payload }),
    });
  } catch {
    // Registro no bloqueante
  }
}
