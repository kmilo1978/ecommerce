"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartContext";
import {
  formatCop,
  MEDUSA_BACKEND_URL,
  MEDUSA_PUBLISHABLE_KEY,
  resolveImageUrl,
  RichProduct,
} from "@/lib/medusa";

type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  text: string;
  intent?: string;
  attachments?: { title: string; url: string; caption: string }[];
  products?: RichProduct[];
  checkoutUrl?: string | null;
  order?: { id: string; display_id: number; status: string; total: number } | null;
};

type SyncedFeatures = {
  synced_at: string;
  catalog_count: number;
  payment_options: {
    simulated_demo_enabled: boolean;
    bold: {
      enabled: boolean;
      ready: boolean;
      environment: string;
      payment_methods: string[];
    };
    cash_on_delivery: {
      enabled: boolean;
      allow_full: boolean;
      allow_advance: boolean;
      advance_percent: number;
    };
  };
  active_promotions: { id: string; code: string; discount_type: string; value: number }[];
  upsell_rules: { category_handle: string; category_name: string; mode: string }[];
  lety_system_prompt: string;
};

const QUICK_SCENARIOS = [
  "Busco una pulsera",
  "¿Qué formas de pago y contra entrega tienen?",
  "¿Qué promociones tienen?",
  "Muéstrame fotografías de la Pulsera 7 Chakras",
  "Agrega Pulsera 7 Chakras Azul y Collar Ave Minimalista al carrito",
  "Recomiéndame algo por menos de 150 mil pesos",
  "Confirmar pedido contra entrega 100%",
  "Confirmar pedido adelantando el 30%",
  "Consultar estado de mi pedido",
];

function WhatsAppInner() {
  const searchParams = useSearchParams();
  const initialProd = searchParams.get("producto");
  const initialOrder = searchParams.get("pedido");

  const { cartId, cart, syncCartId } = useCart();
  const [sessionId] = useState(() => `wa_web_${Date.now()}`);
  const [lastHandle, setLastHandle] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hola, soy el asesor comercial de Aura Jewelry. Estoy conectado en tiempo real al catálogo, inventario y carritos de Medusa.js. ¿Qué joya deseas buscar o cotizar hoy en COP?",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<{
    id: string;
    display_id: number;
    status: string;
    total: number;
  } | null>(null);
  const [features, setFeatures] = useState<SyncedFeatures | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const loadSyncedFeatures = async () => {
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/agent/tools/get_store_features`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = await res.json();
        setFeatures(json);
      }
    } catch {
      // Silencioso en caso de carga inicial
    }
  };

  useEffect(() => {
    void loadSyncedFeatures();
  }, []);

  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userTurn]);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/store/whatsapp-simulator`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            session_id: sessionId,
            message: trimmed,
            cart_id: cartId,
            last_product_handle: lastHandle,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Error consultando el agente.");
      }

      if (data.last_product_handle) {
        setLastHandle(data.last_product_handle);
      }
      if (data.cart_id !== cartId) {
        await syncCartId(data.cart_id || null);
      } else if (data.cart_id) {
        await syncCartId(data.cart_id);
      }
      if (data.order) {
        setLastOrder(data.order);
      }
      if (data.synced_features) {
        setFeatures(data.synced_features);
      }

      const botTurn: ChatTurn = {
        id: `a_${Date.now()}`,
        role: "assistant",
        text: data.reply,
        intent: data.intent,
        attachments: data.attachments || [],
        products: data.products || [],
        checkoutUrl: data.checkout_url || null,
        order: data.order || null,
      };
      setMessages((prev) => [...prev, botTurn]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No fue posible contactar al simulador."
      );
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialProd) {
      void sendMessage(`Quiero ver fotos, precio y disponibilidad de ${initialProd}`);
    } else if (initialOrder) {
      void sendMessage(`Consultar estado de mi pedido #${initialOrder}`);
    }
    // Solo al montar con parámetro en URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <div className="border-b border-sandBorder pb-5 mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
            Simulador WhatsApp Commerce AI
          </h1>
          <p className="mt-2 text-sm sm:text-base text-inkMuted max-w-2xl">
            Prueba una conversación real de ventas conectada a los endpoints de Medusa.js y al esquema de herramientas HTTP para Lety.ai.
          </p>
        </div>
        <a
          href={`${MEDUSA_BACKEND_URL}/agent/tools-schema`}
          target="_blank"
          rel="noreferrer"
          className="min-h-[44px] px-4 inline-flex items-center justify-center rounded-md border border-sandBorder bg-white text-sm font-medium text-ink hover:bg-sand"
        >
          Ver JSON Tools Lety.ai
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Ventana conversacional */}
        <section
          aria-label="Simulador de conversación por WhatsApp"
          className="lg:col-span-8 bg-white border border-sandBorder rounded-lg overflow-hidden flex flex-col h-[72dvh] min-h-[520px]"
        >
          {/* Cabecera estilo mensajería sobria */}
          <div className="bg-ink text-ivory px-5 py-3.5 flex items-center justify-between">
            <div>
              <p className="font-semibold text-sm sm:text-base">
                Asesor Aura Jewelry (Entorno Demo)
              </p>
              <p className="text-xs text-sand">
                Conectado a Medusa PostgreSQL · Canal simulado previo a Meta Cloud / Lety.ai
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-goldLight">
              <span className="w-2 h-2 rounded-full bg-goldLight" aria-hidden="true" />
              En línea
            </span>
          </div>

          {/* Escenarios rápidos */}
          <div className="bg-ivory border-b border-sandBorder p-3 overflow-x-auto">
            <p className="text-xs font-semibold text-inkMuted mb-2">
              Escenarios sugeridos de prueba:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SCENARIOS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendMessage(prompt)}
                  className="min-h-[36px] px-3 py-1.5 rounded-md border border-sandBorder bg-white text-xs font-medium text-ink hover:bg-sand disabled:opacity-50 text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Historial de mensajes */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-ivory/60">
            {messages.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${
                  turn.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[90%] sm:max-w-[80%] rounded-lg p-3.5 space-y-3 text-sm ${
                    turn.role === "user"
                      ? "bg-ink text-ivory"
                      : "bg-white border border-sandBorder text-ink"
                  }`}
                >
                  {turn.intent && (
                    <p className="text-[11px] font-mono text-goldDark">
                      Herramienta Medusa ejecutada: {turn.intent}
                    </p>
                  )}

                  <p className="whitespace-pre-line leading-relaxed">{turn.text}</p>

                  {/* Fotografías reales enviadas por el agente */}
                  {turn.attachments && turn.attachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                      {turn.attachments.map((att, idx) => (
                        <div
                          key={`${att.url}-${idx}`}
                          className="rounded border border-sandBorder overflow-hidden bg-ivory"
                        >
                          <img
                            src={resolveImageUrl(att.url)}
                            alt={`${att.title} - ${att.caption}`}
                            className="w-full aspect-square object-cover"
                          />
                          <p className="p-1.5 text-[11px] text-inkMuted">
                            {att.caption}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Accesos directos a fichas de producto mencionadas */}
                  {turn.products && turn.products.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {turn.products.slice(0, 3).map((p) => (
                        <Link
                          key={p.id}
                          href={`/productos/${p.handle}`}
                          className="min-h-[36px] px-3 py-1 inline-flex items-center rounded border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
                        >
                          Ver {p.title}
                        </Link>
                      ))}
                    </div>
                  )}

                  {turn.checkoutUrl && (
                    <div className="pt-1">
                      <Link
                        href={`/checkout?cart_id=${cartId || ""}`}
                        className="min-h-[40px] px-4 inline-flex items-center rounded-md bg-gold text-white text-xs font-semibold hover:bg-goldDark"
                      >
                        Abrir checkout de prueba
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {sending && (
              <p className="text-xs text-inkMuted" role="status">
                Consultando inventario y workflows de Medusa...
              </p>
            )}
            <div ref={listEndRef} />
          </div>

          {error && (
            <div role="alert" className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-ink">
              {error}
            </div>
          )}

          {/* Barra de envío */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 bg-white border-t border-sandBorder flex gap-2"
          >
            <label htmlFor="wa-input" className="visually-hidden">
              Escribe un mensaje para el asesor comercial
            </label>
            <input
              id="wa-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ej. Busco una pulsera, dime precio o agrega 2 productos..."
              className="aura-input flex-1"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="min-h-[44px] px-5 rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
            >
              Enviar
            </button>
          </form>
        </section>

        {/* Inspector en vivo del carrito y pedido en Medusa */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Estado en Medusa.js
            </h2>
            <p className="text-xs text-inkMuted">
              Todo lo que acuerdas con el asesor modifica el carrito real de Medusa en tiempo real.
            </p>

            <div className="p-3.5 rounded-md bg-ivory border border-sandBorder space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-inkMuted">Cart ID activo:</span>
                <span className="font-mono font-semibold text-ink">
                  {cartId ? `${cartId.slice(0, 16)}...` : "Sin crear aún"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-inkMuted">Artículos en carrito:</span>
                <span className="font-semibold text-ink">
                  {cart?.items?.reduce((s, i) => s + i.quantity, 0) || 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-inkMuted">Subtotal COP:</span>
                <span className="font-bold text-ink">
                  {formatCop(cart?.subtotal || 0)}
                </span>
              </div>
            </div>

            {cart?.items && cart.items.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink">Piezas en sesión:</p>
                <ul className="space-y-1.5 text-xs text-inkMuted">
                  {cart.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-2">
                      <span>
                        {it.title} ({it.variant_title}) x{it.quantity}
                      </span>
                      <span className="font-semibold text-ink">
                        {formatCop(it.unit_price * it.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/checkout?cart_id=${cart.id}`}
                  className="w-full min-h-[44px] mt-2 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted"
                >
                  Ir a finalizar pedido de prueba
                </Link>
              </div>
            )}

            {lastOrder && (
              <div className="p-3.5 rounded-md bg-sand border border-gold text-xs space-y-1">
                <p className="font-semibold text-ink">
                  Último pedido de prueba: #{lastOrder.display_id}
                </p>
                <p className="text-inkMuted">
                  Estado: {lastOrder.status} · Total: {formatCop(lastOrder.total)}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">
                Sincronización en vivo (Admin -&gt; Lety.ai)
              </h3>
              <button
                type="button"
                onClick={() => void loadSyncedFeatures()}
                className="min-h-[32px] px-2.5 rounded border border-sandBorder bg-ivory text-[11px] font-semibold text-ink hover:bg-sand"
              >
                Refrescar
              </button>
            </div>
            <p className="text-inkMuted">
              Cualquier opción que marques en <Link href="/admin" className="underline font-medium text-goldDark">/admin</Link> se refleja aquí y en Lety.ai al instante.
            </p>
            {features ? (
              <ul className="space-y-2 text-ink">
                <li className="flex justify-between gap-2 border-b border-sandBorder pb-1.5">
                  <span className="text-inkMuted">Catálogo vivo:</span>
                  <span className="font-semibold">{features.catalog_count} piezas</span>
                </li>
                <li className="flex justify-between gap-2 border-b border-sandBorder pb-1.5">
                  <span className="text-inkMuted">Contra Entrega:</span>
                  <span className="font-semibold text-right">
                    {features.payment_options.cash_on_delivery.enabled
                      ? `Activo (${[
                          features.payment_options.cash_on_delivery.allow_full ? "100%" : "",
                          features.payment_options.cash_on_delivery.allow_advance
                            ? `Anticipo ${features.payment_options.cash_on_delivery.advance_percent}%`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" + ")})`
                      : "Deshabilitado"}
                  </span>
                </li>
                <li className="flex justify-between gap-2 border-b border-sandBorder pb-1.5">
                  <span className="text-inkMuted">Pasarela Bold:</span>
                  <span className="font-semibold">
                    {features.payment_options.bold.enabled && features.payment_options.bold.ready
                      ? `Activo (${features.payment_options.bold.environment})`
                      : "Modo simulado"}
                  </span>
                </li>
                <li className="flex justify-between gap-2 border-b border-sandBorder pb-1.5">
                  <span className="text-inkMuted">Cupones activos:</span>
                  <span className="font-semibold text-right">
                    {features.active_promotions.length
                      ? features.active_promotions.map((p) => p.code).join(", ")
                      : "Ninguno"}
                  </span>
                </li>
                <li className="flex justify-between gap-2">
                  <span className="text-inkMuted">Reglas Upsell:</span>
                  <span className="font-semibold text-right">
                    {features.upsell_rules.some((r) => r.mode === "manual")
                      ? `Manual (${features.upsell_rules
                          .filter((r) => r.mode === "manual")
                          .map((r) => r.category_name)
                          .join(", ")})`
                      : "Automático"}
                  </span>
                </li>
              </ul>
            ) : (
              <p className="text-inkMuted">Cargando estado en vivo...</p>
            )}
            {features?.lety_system_prompt && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(features.lety_system_prompt);
                  setCopiedPrompt(true);
                  setTimeout(() => setCopiedPrompt(false), 2500);
                }}
                className="w-full min-h-[38px] px-3 rounded border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
              >
                {copiedPrompt
                  ? "Contexto copiado para Lety.ai"
                  : "Copiar contexto sincronizado para Lety.ai"}
              </button>
            )}
          </div>

          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-2 text-xs text-inkMuted">
            <h3 className="text-sm font-semibold text-ink">
              Conexión con WhatsApp real y Lety.ai
            </h3>
            <p>
              El canal oficial de WhatsApp permanece en modo simulación mientras no se carguen credenciales autorizadas de Meta Cloud / Lety.ai.
            </p>
            <p>
              Todas las herramientas HTTP en <code className="font-mono">/agent/tools/*</code> ya están listas para conectarse como Custom HTTP Tools en Lety.ai.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function WhatsAppPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-sm text-inkMuted">
          Iniciando simulador de WhatsApp AI...
        </div>
      }
    >
      <WhatsAppInner />
    </Suspense>
  );
}
