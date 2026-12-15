import React from "react";
import type { Metadata } from "next";
import {
  fetchAuraCatalog,
  resolveImageUrl,
  RichProduct,
} from "@/lib/medusa";
import { ProductDetailClient } from "@/components/ProductDetailClient";

async function loadProductByHandle(handle: string): Promise<RichProduct | null> {
  try {
    const res = await fetchAuraCatalog();
    return res.products.find((p) => p.handle === handle) || null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const { handle } = await params;
  const product = await loadProductByHandle(handle);

  if (!product) {
    return {
      title: "Producto | Aura Jewelry",
      description:
        "Catálogo de joyería contemporánea Aura Jewelry con precios en COP y asesoría por WhatsApp.",
    };
  }

  const title =
    product.seo_title?.trim() || `${product.title} | Aura Jewelry Colombia`;
  const description =
    product.seo_description?.trim() ||
    product.description?.trim() ||
    `${product.title} en ${product.material || "acabado premium"}. Disponible en Aura Jewelry Colombia.`;
  const ogImage = resolveImageUrl(product.images[0] || product.thumbnail);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      ...(ogImage ? { images: [{ url: ogImage, alt: product.title }] } : {}),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const product = await loadProductByHandle(handle);

  const schemaData = product
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.title,
        description:
          product.seo_description?.trim() || product.description || product.title,
        sku: product.base_sku || product.variants[0]?.sku,
        image: product.images
          .map((img) => resolveImageUrl(img))
          .filter(Boolean),
        brand: {
          "@type": "Brand",
          name: "Aura Jewelry",
        },
        offers: {
          "@type": "Offer",
          priceCurrency: "COP",
          price: product.min_price_cop,
          availability:
            product.total_inventory > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
        },
      }
    : null;

  return (
    <>
      {schemaData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
        />
      )}
      <ProductDetailClient handle={handle} initialProduct={product} />
    </>
  );
}
