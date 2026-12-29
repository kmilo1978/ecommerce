import React from "react";
import Link from "next/link";
import { getLocalCatalog } from "@/lib/localCatalog";

export default function FaqPage() {
  const catalog = getLocalCatalog();
  const totalCount = catalog.count;
  const femCount = catalog.products.filter((p) => p.category_handle === "femenino").length;
  const mascCount = catalog.products.filter((p) => p.category_handle === "masculino").length;
  const oriCount = catalog.products.filter((p) => p.category_handle === "oriental").length;

  const FAQS = [
    {
      q: "¿Qué referencias están disponibles en Blue Bloom Perfumería?",
      a: `Actualmente contamos con ${totalCount} referencias de Perfumería AAA sincronizadas directamente desde el catálogo: ${femCount} femeninas, ${mascCount} masculinas y ${oriCount} orientales unisex.`,
    },
    {
      q: "¿Qué métodos de pago aceptan?",
      a: "Aceptamos Pago Contraentrega (pagas al recibir tu pedido), Cuotas con Addi (sin cuota inicial al 0% de interés si difieres a 3 cuotas), Cuotas con Sistecrédito (hasta 6 cuotas mensuales) y Transferencia bancaria a Bancolombia (Ahorros 325 0000 2817), Nequi (314 897 3507 / 314 874 3922) o Daviplata (305 376 5861).",
    },
    {
      q: "¿Cómo sé a qué huele cada perfume?",
      a: "Cada referencia en el catálogo incluye en su descripción los 3 acordes olfativos principales extraídos directamente del catálogo oficial de Blue Bloom (por ejemplo: Dulce, Floral blanco, Cálido y especiado).",
    },
    {
      q: "¿En qué presentación vienen los perfumes?",
      a: "La mayoría de las referencias vienen en presentación de 100 ML (algunas referencias femeninas o de diseñador vienen en 80 ML, 90 ML o 125 ML). El volumen exacto siempre se indica en el subtítulo y variante de cada producto.",
    },
    {
      q: "¿Cómo puedo actualizar precios o agregar nuevos perfumes?",
      a: "Desde el Panel Administrativo (/admin) puedes usar la herramienta de Subida masiva (Bulk Import) en formato CSV, Excel (.xlsx/.xls), Markdown (.md) o PDF (.pdf). Al actualizar el catálogo, las cantidades, categorías y esta página de preguntas frecuentes se sincronizan automáticamente.",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Preguntas frecuentes
        </h1>
        <p className="mt-2 text-sm sm:text-base text-inkMuted">
          Información sincronizada automáticamente con el catálogo de Blue Bloom Perfumería ({totalCount} referencias).
        </p>
      </div>

      <div className="space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.q}
            className="bg-white border border-sandBorder rounded-lg p-5 group"
          >
            <summary className="font-serif text-xl font-semibold text-ink cursor-pointer list-none flex items-center justify-between gap-4">
              <span>{item.q}</span>
              <span className="text-sm font-sans font-semibold text-goldDark">
                +
              </span>
            </summary>
            <p className="mt-3 text-sm text-inkMuted leading-relaxed">
              {item.a}
            </p>
          </details>
        ))}
      </div>

      <div className="bg-sand border border-sandBorder rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            ¿Listo para elegir tu fragancia?
          </h2>
          <p className="text-sm text-inkMuted mt-1">
            Explora el catálogo completo de Perfumería AAA Femenina, Masculina y Oriental.
          </p>
        </div>
        <Link
          href="/catalogo"
          className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-semibold"
        >
          Ver catálogo ({totalCount} perfumes)
        </Link>
      </div>
    </div>
  );
}
