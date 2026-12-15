"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartContext";
import {
  createBoldPaymentLink,
  fetchAuraCatalog,
  fetchStorePaymentConfig,
  formatCop,
  MEDUSA_BACKEND_URL,
  StorePaymentConfig,
} from "@/lib/medusa";

type OrderReceipt = {
  id: string;
  display_id: number;
  status: string;
  email: string;
  subtotal: number;
  shipping_total: number;
  total: number;
  items?: { id: string; title: string; quantity: number; unit_price: number }[];
};

function CheckoutInner() {
  const searchParams = useSearchParams();
  const urlCartId = searchParams.get("cart_id");
  const { cart, cartId, syncCartId, clearCart } = useCart();

  const [shippingOptions, setShippingOptions] = useState<
    { id: string; name: string; prices?: { amount: number; currency_code: string }[] }[]
  >([]);
  const [selectedShipping, setSelectedShipping] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bogotá");
  const [address, setAddress] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<StorePaymentConfig | null>(
    null
  );
  const [selectedGateway, setSelectedGateway] = useState<
    "pp_system_default" | "bold"
  >("pp_system_default");
  const [boldLinkResult, setBoldLinkResult] = useState<{
    url: string;
    amount_cop: number;
    cart_id: string;
  } | null>(null);

  useEffect(() => {
    if (urlCartId && urlCartId !== cartId) {
      void syncCartId(urlCartId);
    }
  }, [urlCartId, cartId, syncCartId]);

  useEffect(() => {
    const loadShippingAndPayments = async () => {
      try {
        const [res, payCfg] = await Promise.all([
          fetchAuraCatalog(),
          fetchStorePaymentConfig(),
        ]);
        setShippingOptions(res.shipping_options || []);
        if (res.shipping_options?.[0]) {
          setSelectedShipping(res.shipping_options[0].id);
        }
        setPaymentConfig(payCfg);
        if (payCfg.active_provider === "bold" && payCfg.bold_ready) {
          setSelectedGateway("bold");
        } else {
          setSelectedGateway("pp_system_default");
        }
      } catch {
        // Si falla el listado inicial, el backend aplicará la tarifa por defecto
      }
    };
    void loadShippingAndPayments();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const activeId = urlCartId || cartId;
    if (!activeId) {
      setError("No hay un carrito activo para procesar el pedido.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setBoldLinkResult(null);
    try {
      const useBoldGateway =
        selectedGateway === "bold" && Boolean(paymentConfig?.bold_ready);

      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/agent/tools/generate_checkout`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cart_id: activeId,
            first_name: firstName,
            last_name: lastName,
            email,
            phone,
            city,
            address_1: address,
            shipping_option_id: selectedShipping || undefined,
            complete_order: !useBoldGateway,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(
          data.message || "No fue posible preparar el checkout del pedido."
        );
      }

      if (useBoldGateway) {
        const linkRes = await createBoldPaymentLink({
          cartId: activeId,
          description: `Pedido Aura Jewelry (${firstName} ${lastName})`,
        });
        const paymentUrl = linkRes.url || linkRes.payment_link;
        if (!paymentUrl) {
          throw new Error(
            "Bold respondió sin enlace de pago válido. Verifica la llave API en el panel administrativo."
          );
        }
        setBoldLinkResult({
          url: paymentUrl,
          amount_cop: linkRes.amount_cop,
          cart_id: linkRes.cart_id,
        });
        return;
      }

      if (!data.order) {
        throw new Error(
          data.message || "No fue posible completar el pedido de prueba."
        );
      }
      setReceipt(data.order);
      clearCart();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Error inesperado generando el pedido de prueba."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-gold rounded-lg p-6 sm:p-8 space-y-5">
          <div className="inline-block px-3 py-1 rounded bg-goldLight text-ink text-xs font-bold">
            Pedido de prueba confirmado (Entorno Demo)
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink">
            Pedido #{receipt.display_id} registrado en Medusa
          </h1>
          <p className="text-sm text-inkMuted">
            Se utilizó el proveedor de pago simulado <code className="font-mono">pp_system_default</code>. No se realizó ningún cobro real.
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-sandBorder py-4 text-sm">
            <div>
              <dt className="text-xs text-inkMuted">Estado</dt>
              <dd className="font-semibold text-ink mt-0.5">{receipt.status}</dd>
            </div>
            <div>
              <dt className="text-xs text-inkMuted">Correo registrado</dt>
              <dd className="font-semibold text-ink mt-0.5">{receipt.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-inkMuted">Total COP (Demo)</dt>
              <dd className="font-bold text-ink mt-0.5">
                {formatCop(receipt.total)}
              </dd>
            </div>
          </dl>

          {receipt.items?.length ? (
            <div>
              <h2 className="text-sm font-semibold text-ink mb-2">
                Piezas incluidas
              </h2>
              <ul className="space-y-1.5 text-sm text-inkMuted">
                {receipt.items.map((it) => (
                  <li key={it.id} className="flex justify-between">
                    <span>
                      {it.title} x {it.quantity}
                    </span>
                    <span className="font-medium text-ink">
                      {formatCop(it.unit_price * it.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              href={`/whatsapp?pedido=${receipt.display_id}`}
              className="min-h-[48px] px-5 inline-flex items-center justify-center rounded-md bg-gold text-white text-sm font-medium hover:bg-goldDark"
            >
              Consultar estado en WhatsApp AI
            </Link>
            <Link
              href="/admin"
              className="min-h-[48px] px-5 inline-flex items-center justify-center rounded-md border border-sandBorder text-ink text-sm font-medium hover:bg-sand"
            >
              Ver pedido en Panel Admin
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const activeCartId = urlCartId || cartId;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="border-b border-sandBorder pb-5 mb-8">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Checkout de demostración
        </h1>
        <p className="mt-2 text-sm text-inkMuted">
          Completa los datos simulados de envío para generar un pedido real en Medusa.js con pago de prueba.
        </p>
      </div>

      {!activeCartId || !cart?.items?.length ? (
        <div className="bg-white border border-sandBorder rounded-lg p-8 text-center space-y-4">
          <p className="font-serif text-2xl font-semibold text-ink">
            No hay piezas en el carrito para finalizar
          </p>
          <p className="text-sm text-inkMuted">
            Agrega al menos una joya desde el catálogo o usando el simulador de WhatsApp antes de pasar al checkout.
          </p>
          <Link
            href="/catalogo"
            className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-medium"
          >
            Explorar catálogo
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5 bg-white border border-sandBorder rounded-lg p-5 sm:p-6">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Datos de contacto y envío (simulados)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-first" className="block text-xs font-semibold text-ink mb-1">
                  Nombre
                </label>
                <input
                  id="chk-first"
                  type="text"
                  required
                  autoComplete="given-name"
                  placeholder="Tu nombre"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="aura-input"
                />
                <div className="aura-error-msg">Ingresa un nombre para el envío demo.</div>
              </div>

              <div>
                <label htmlFor="chk-last" className="block text-xs font-semibold text-ink mb-1">
                  Apellido
                </label>
                <input
                  id="chk-last"
                  type="text"
                  required
                  autoComplete="family-name"
                  placeholder="Tu apellido"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="aura-input"
                />
                <div className="aura-error-msg">Ingresa un apellido válido.</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-email" className="block text-xs font-semibold text-ink">
                  Correo electrónico
                </label>
                <span id="chk-email-hint" className="block text-xs text-inkMuted mb-1">
                  Formato: correo@ejemplo.com
                </span>
                <input
                  id="chk-email"
                  type="email"
                  required
                  autoComplete="email"
                  aria-describedby="chk-email-hint"
                  placeholder="correo@ejemplo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="aura-input"
                />
                <div className="aura-error-msg">Escribe un correo válido (ejemplo@dominio.com).</div>
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-semibold text-ink">
                  Teléfono WhatsApp
                </label>
                <span className="block text-xs text-inkMuted mb-1">
                  Ejemplo: +57 300 000 0000
                </span>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="+57 300 000 0000"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="aura-input"
                />
                <div className="aura-error-msg">Ingresa un número de contacto.</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="chk-city" className="block text-xs font-semibold text-ink mb-1">
                  Ciudad (Colombia)
                </label>
                <input
                  id="chk-city"
                  type="text"
                  required
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="aura-input"
                />
              </div>

              <div>
                <label htmlFor="chk-address" className="block text-xs font-semibold text-ink mb-1">
                  Dirección de entrega
                </label>
                <input
                  id="chk-address"
                  type="text"
                  required
                  autoComplete="street-address"
                  placeholder="Calle 85 # 12-40"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="aura-input"
                />
                <div className="aura-error-msg">Ingresa una dirección de entrega demo.</div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-ink">
                Método de envío en Colombia (Demo)
              </p>
              {shippingOptions.map((opt) => {
                const copPrice =
                  opt.prices?.find((p) => p.currency_code === "cop")?.amount ||
                  12000;
                return (
                  <label
                    key={opt.id}
                    className="min-h-[48px] flex items-center justify-between p-3 border border-sandBorder rounded-md bg-ivory cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 text-sm font-medium text-ink">
                      <input
                        type="radio"
                        name="shipping_option"
                        value={opt.id}
                        checked={selectedShipping === opt.id}
                        onChange={() => setSelectedShipping(opt.id)}
                        className="accent-[#8B6720]"
                      />
                      {opt.name}
                    </span>
                    <span className="text-sm font-semibold text-ink">
                      {formatCop(copPrice)}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-ink">
                Método de pago
              </p>

              <label className="min-h-[56px] flex items-start gap-2.5 p-3 rounded-md bg-sand border border-sandBorder cursor-pointer">
                <input
                  type="radio"
                  name="gateway"
                  value="pp_system_default"
                  checked={selectedGateway === "pp_system_default"}
                  onChange={() => setSelectedGateway("pp_system_default")}
                  className="mt-1 accent-[#8B6720]"
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    Pago simulado de demostración (pp_system_default)
                  </span>
                  <span className="block text-xs text-inkMuted">
                    No solicita tarjeta real. Al confirmar, Medusa registra el pedido y actualiza la reserva de inventario.
                  </span>
                </span>
              </label>

              {paymentConfig?.bold_ready ? (
                <label className="min-h-[56px] flex items-start gap-2.5 p-3 rounded-md bg-ivory border border-gold cursor-pointer">
                  <input
                    type="radio"
                    name="gateway"
                    value="bold"
                    checked={selectedGateway === "bold"}
                    onChange={() => setSelectedGateway("bold")}
                    className="mt-1 accent-[#8B6720]"
                  />
                  <span>
                    <span className="block text-sm font-semibold text-ink">
                      Pagar con Bold Colombia ({paymentConfig.bold_environment})
                    </span>
                    <span className="block text-xs text-inkMuted">
                      Genera un Link de Pagos oficial con {paymentConfig.bold_payment_methods.join(", ")}.
                    </span>
                  </span>
                </label>
              ) : (
                <p className="text-xs text-inkMuted px-1">
                  ¿Deseas probar cobros con Bold? Configura tu llave en{" "}
                  <Link href="/admin" className="underline text-goldDark font-medium">
                    Panel Admin (Pagos y Bold)
                  </Link>
                  .
                </p>
              )}
            </div>

            {boldLinkResult && (
              <div className="p-4 rounded-md bg-goldLight border border-gold space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Link de pagos Bold listo ({formatCop(boldLinkResult.amount_cop)})
                </p>
                <p className="text-xs text-inkMuted">
                  Cuando Bold apruebe el pago y envíe el webhook <code className="font-mono">SALE_APPROVED</code>, Medusa completará automáticamente el carrito <code className="font-mono">{boldLinkResult.cart_id}</code>.
                </p>
                <a
                  href={boldLinkResult.url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted"
                >
                  Ir a pagar en Bold
                </a>
              </div>
            )}

            {error && (
              <div role="alert" className="p-3 rounded-md bg-red-50 border border-red-300 text-sm text-ink">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-md bg-ink text-ivory text-base font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {submitting
                ? selectedGateway === "bold"
                  ? "Generando enlace de pago en Bold..."
                  : "Generando pedido de prueba en Medusa..."
                : selectedGateway === "bold" && paymentConfig?.bold_ready
                ? "Generar enlace de pago con Bold"
                : "Confirmar pedido de prueba"}
            </button>
          </form>

          <aside className="lg:col-span-5">
            <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                Resumen del pedido
              </h2>
              <ul className="divide-y divide-sandBorder">
                {cart.items.map((item) => (
                  <li key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-ink">{item.title}</p>
                      <p className="text-xs text-inkMuted">
                        {item.variant_title} · Cantidad: {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold text-ink whitespace-nowrap">
                      {formatCop(item.unit_price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-sandBorder pt-3 flex justify-between text-base font-bold text-ink">
                <span>Subtotal piezas</span>
                <span>{formatCop(cart.subtotal)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-inkMuted">
          Cargando checkout de demostración...
        </div>
      }
    >
      <CheckoutInner />
    </Suspense>
  );
}
