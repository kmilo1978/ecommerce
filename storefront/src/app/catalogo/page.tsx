import React, { Suspense } from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import { FlashSaleBanner } from "@/components/FlashSaleBanner";

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams: Promise<{ ofertas?: string; categoria?: string }>;
}) {
  const sp = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-sm text-inkMuted">
          Cargando catálogo...
        </div>
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <FlashSaleBanner />
      </div>
      <CatalogBrowser
        initialCategory={sp.categoria || ""}
        initialDiscountOnly={sp.ofertas === "1"}
      />
    </Suspense>
  );
}
