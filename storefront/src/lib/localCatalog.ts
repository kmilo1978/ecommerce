import rawProducts from "@/data/blue_bloom_catalog.json";
import type { CatalogResponse, RichProduct } from "./medusa";

type RawProduct = {
  id: string;
  base_sku: string;
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  category_handle: string;
  brand?: string;
  material?: string;
  color?: string;
  images?: string[];
  thumbnail?: string;
  price_cop: number;
  compare_at_price_cop?: number;
};

export const BLUE_BLOOM_PRODUCTS: RichProduct[] = (
  rawProducts as RawProduct[]
).map((p) => {
  const compareAt = p.compare_at_price_cop ?? null;
  const discountPct =
    compareAt && compareAt > p.price_cop
      ? Math.round(((compareAt - p.price_cop) / compareAt) * 100)
      : 0;
  return {
    id: p.id,
    base_sku: p.base_sku,
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle || "",
    description: p.description || "",
    seo_title: p.title,
    seo_description: p.description || "",
    category: p.category || "General",
    category_handle: p.category_handle || "general",
    material: p.material || "",
    color: p.color || "",
    images: p.images || [],
    thumbnail: p.thumbnail || "",
    min_price_cop: p.price_cop,
    max_discount_pct: discountPct,
    total_inventory: 0,
    simulated_demo_data: false,
    variants: [
      {
        id: `var_${p.handle}`,
        title: "Estándar",
        sku: p.base_sku,
        color: p.color || "",
        price_cop: p.price_cop,
        compare_at_price_cop: compareAt,
        price_usd: null,
        discount_pct: discountPct,
        inventory_qty: 0,
        inventory_item_id: null,
        inventory_level_id: null,
        location_id: null,
        simulated_demo_data: false,
      },
    ],
  };
});

export const BLUE_BLOOM_CATEGORIES = Array.from(
  new Map(
    BLUE_BLOOM_PRODUCTS.map((p) => [
      p.category_handle,
      {
        id: `cat_${p.category_handle}`,
        name: p.category,
        handle: p.category_handle,
        description: "",
      },
    ])
  ).values()
);

export function getLocalCatalog(params?: {
  category?: string;
  search?: string;
  material?: string;
}): CatalogResponse {
  let products = [...BLUE_BLOOM_PRODUCTS];
  if (params?.category && params.category !== "todas" && params.category !== "all") {
    const cat = params.category.toLowerCase();
    products = products.filter(
      (p) =>
        p.category_handle.toLowerCase() === cat ||
        p.category.toLowerCase() === cat
    );
  }
  if (params?.search) {
    const q = params.search.toLowerCase();
    products = products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q) ||
        p.base_sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }
  return {
    brand: "Mi Tienda",
    demo_notice: "",
    currency: "COP",
    region_id: null,
    categories: BLUE_BLOOM_CATEGORIES,
    shipping_options: [],
    count: products.length,
    products,
  };
}

export function getLocalProductByHandle(handle: string): RichProduct | null {
  return (
    BLUE_BLOOM_PRODUCTS.find((p) => p.handle === handle || p.id === handle) ||
    null
  );
}
