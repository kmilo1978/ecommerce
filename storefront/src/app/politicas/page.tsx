"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useBrandTheme } from "@/components/BrandThemeProvider";

export default function PoliticasPage() {
  const { brand } = useBrandTheme();
  const [returnPolicy, setReturnPolicy] = useState("");

  useEffect(() => {
    const load = () => {
      try {
        const raw = localStorage.getItem("blue_bloom_wizard_data_v1");
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed.returnPolicy === "string") {
          setReturnPolicy(parsed.returnPolicy);
        }
      } catch {
        // ignore
      }
    };
    load();
    window.addEventListener("bb-wizard-updated", load);
    return () => window.removeEventListener("bb-wizard-updated", load);
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Políticas de {brand.brand_name}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-inkMuted">
          Condiciones de cambios, devoluciones, privacidad y términos de servicio.
        </p>
      </div>

      <section className="rounded-xl border border-sandBorder bg-white p-6 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Política de devoluciones y cambios
        </h2>
        {returnPolicy.trim() ? (
          <p className="text-sm text-inkMuted leading-relaxed whitespace-pre-line">
            {returnPolicy}
          </p>
        ) : (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Aún no has redactado tu política de devoluciones y cambios. Puedes escribirla en el{" "}
            <Link href="/admin" className="font-semibold underline">
              Paso 4 del Panel Admin (/admin)
            </Link>{" "}
            y se reflejará aquí automáticamente.
          </div>
        )}
      </section>

      <section className="rounded-xl border border-sandBorder bg-white p-6 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Política de privacidad
        </h2>
        <p className="text-sm text-inkMuted leading-relaxed">
          Los datos de contacto proporcionados en {brand.brand_name} se utilizan únicamente para gestionar pedidos, coordinar entregas y brindar atención al cliente.
        </p>
      </section>

      <section className="rounded-xl border border-sandBorder bg-white p-6 space-y-3">
        <h2 className="font-serif text-2xl font-semibold text-ink">
          Términos y condiciones
        </h2>
        <p className="text-sm text-inkMuted leading-relaxed">
          Todos los precios se muestran en pesos colombianos (COP) y están sujetos a disponibilidad de inventario al momento de confirmar el pedido.
        </p>
      </section>
    </div>
  );
}
