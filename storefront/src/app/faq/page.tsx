import React from "react";
import Link from "next/link";

const FAQS = [
  {
    q: "¿Aura Jewelry vende piezas reales o es una tienda de demostración?",
    a: "Aura Jewelry es una marca ficticia creada exclusivamente como demostración técnica de comercio conversacional. Los precios en pesos colombianos (COP) y las cantidades de inventario son datos simulados para probar el flujo completo.",
  },
  {
    q: "¿Cómo se convierten los precios del catálogo a pesos colombianos (COP)?",
    a: "El importador toma el archivo CSV de joyería de Shopify, conserva el precio de comparación cuando existe para calcular descuentos de prueba y multiplica los valores USD por una tasa configurable de demostración (DEMO_USD_TO_COP, por defecto 4.000 COP).",
  },
  {
    q: "¿Los pagos en el checkout realizan algún cobro real?",
    a: "No. El checkout de pruebas utiliza el proveedor nativo de simulación de Medusa.js (pp_system_default), generando pedidos reales en la base PostgreSQL local sin procesar tarjetas ni dinero real.",
  },
  {
    q: "¿Cómo funciona la conexión entre el simulador de WhatsApp, Lety.ai y Medusa.js?",
    a: "El backend expone una capa intermedia de herramientas HTTP (/agent/tools/*) alineada con las Custom HTTP Tools en snake_case de Lety.ai. Tanto el simulador web como un agente externo en Lety.ai consultan el inventario real, crean carritos, preparan enlaces de checkout y revisan estados de pedido directamente en Medusa.",
  },
  {
    q: "¿Se puede administrar el catálogo desde Excel o Google Sheets?",
    a: "Sí. El proyecto genera aura_jewelry_catalogo_demo.xlsx y aura_jewelry_catalogo_demo.csv con 15 columnas estandarizadas. Desde el Panel Admin puedes descargar versiones actualizadas, importar cambios por CSV o sincronizar con Google Sheets usando la API oficial cuando se carguen las credenciales.",
  },
];

export default function FaqPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Preguntas frecuentes del demo
        </h1>
        <p className="mt-2 text-sm sm:text-base text-inkMuted">
          Detalles operativos sobre el catálogo, las conversiones a COP, el entorno de pagos de prueba y la integración conversacional.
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
            ¿Quieres comprobarlo en acción?
          </h2>
          <p className="text-sm text-inkMuted mt-1">
            Abre el simulador comercial y realiza una consulta de catálogo o un pedido de prueba.
          </p>
        </div>
        <Link
          href="/whatsapp"
          className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-semibold"
        >
          Probar WhatsApp AI
        </Link>
      </div>
    </div>
  );
}
