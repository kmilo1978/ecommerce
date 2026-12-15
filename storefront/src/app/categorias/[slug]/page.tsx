import React from "react";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CatalogBrowser initialCategory={slug} />;
}
