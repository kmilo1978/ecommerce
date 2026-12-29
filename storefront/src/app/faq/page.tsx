import React from "react";
import Link from "next/link";

export default function FaqPage() {
  const FAQS = [
    {
      q: "¿Cómo cargo mi catálogo de productos?",
      a: "Entra a /admin → 2. Catálogo y utiliza el Importador inteligente en formato PDF, CSV, Excel o Markdown. Los borradores de PDF se revisan antes de publicarse.",
    },
    {
      q: "¿Cómo personalizo el nombre, logotipo, colores y tipografías?",
      a: "En /admin → 1. Marca y Configuración puedes editar el nombre, subir tu logo, cambiar colores y tipografías en vivo, y configurar tus 5 redes sociales y logos de respaldo.",
    },
    {
      q: "¿Cómo defino mis métodos de pago, envíos y políticas?",
      a: "Todo se configura en /admin → 1. Marca y Configuración → Paso 3. Las políticas que redactes se muestran automáticamente en /politicas.",
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Preguntas frecuentes
        </h1>
        <p className="mt-2 text-sm sm:text-base text-inkMuted">
          Guía rápida para configurar y usar tu tienda online.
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
              <span className="text-sm font-sans font-semibold text-goldDark">+</span>
            </summary>
            <p className="mt-3 text-sm text-inkMuted leading-relaxed">{item.a}</p>
          </details>
        ))}
      </div>

      <div className="bg-sand border border-sandBorder rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            ¿Listo para configurar tu tienda?
          </h2>
          <p className="text-sm text-inkMuted mt-1">
            Abre el panel administrativo para personalizar la marca y subir tu catálogo.
          </p>
        </div>
        <Link
          href="/admin"
          className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-white text-sm font-semibold"
        >
          Ir a /admin
        </Link>
      </div>
    </div>
  );
}
