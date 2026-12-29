import rawProducts from "@/data/blue_bloom_catalog.json";
import type { CatalogResponse, RichProduct } from "./medusa";

type RawBlueBloomProduct = {
  id: string;
  base_sku: string;
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  category_handle: string;
  brand: string;
  reference: string;
  volume: string;
  gender: string;
  material: string;
  color: string;
  images: string[];
  thumbnail: string;
  price_cop: number;
  compare_at_price_cop: number;
};

export const BLUE_BLOOM_CATEGORIES = [
  {
    id: "cat_femenino",
    name: "Femenino",
    handle: "femenino",
    description:
      "81 fragancias AAA femeninas inspiradas en Carolina Herrera, Chanel, Versace, Dior, Ariana Grande y más.",
  },
  {
    id: "cat_masculino",
    name: "Masculino",
    handle: "masculino",
    description:
      "95 fragancias AAA masculinas inspiradas en Carolina Herrera, Paco Rabanne, Dior, Creed, Versace y más.",
  },
  {
    id: "cat_oriental",
    name: "Oriental",
    handle: "oriental",
    description:
      "40 fragancias AAA árabes y orientales unisex: Lattafa, Orientica, Al Haramain, Baccarat, Montale y Bharara.",
  },
];

export const BLUE_BLOOM_PRODUCTS: RichProduct[] = (
  rawProducts as RawBlueBloomProduct[]
).map((p) => {
  const discountPct =
    p.compare_at_price_cop && p.compare_at_price_cop > p.price_cop
      ? Math.round(
          ((p.compare_at_price_cop - p.price_cop) / p.compare_at_price_cop) *
            100
        )
      : 0;
  return {
    id: p.id,
    base_sku: p.base_sku,
    handle: p.handle,
    title: p.title,
    subtitle: p.subtitle,
    description: p.description,
    seo_title: `${p.title} | Blue Bloom Perfumería`,
    seo_description: p.description,
    category: p.category,
    category_handle: p.category_handle,
    material: p.material,
    color: p.color,
    images: p.images,
    thumbnail: p.thumbnail,
    min_price_cop: p.price_cop,
    max_discount_pct: discountPct,
    total_inventory: 15,
    simulated_demo_data: true,
    variants: [
      {
        id: `var_${p.handle}`,
        title: `${p.volume} · ${p.gender}`,
        sku: p.base_sku,
        color: p.brand,
        size: p.volume,
        audience: p.gender,
        price_cop: p.price_cop,
        compare_at_price_cop: p.compare_at_price_cop,
        price_usd: null,
        discount_pct: discountPct,
        inventory_qty: 15,
        inventory_item_id: null,
        inventory_level_id: null,
        location_id: null,
        simulated_demo_data: true,
      },
    ],
  };
});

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
        p.color.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }

  if (params?.material) {
    const m = params.material.toLowerCase();
    products = products.filter((p) => p.material.toLowerCase().includes(m));
  }

  return {
    brand: "Blue Bloom Perfumería",
    demo_notice:
      "Precios referenciales de demostración (editables en storefront/src/data/blue_bloom_catalog.json).",
    currency: "COP",
    region_id: "reg_co_local",
    categories: BLUE_BLOOM_CATEGORIES,
    shipping_options: [
      {
        id: "ship_contraentrega",
        name: "Pago Contraentrega Nacional (pagas al recibir)",
        prices: [{ amount: 15000, currency_code: "cop" }],
      },
      {
        id: "ship_transferencia",
        name: "Envío por Transferencia / Addi / Sistecrédito",
        prices: [{ amount: 12000, currency_code: "cop" }],
      },
    ],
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
