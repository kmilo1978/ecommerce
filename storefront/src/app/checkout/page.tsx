"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCart } from "@/components/CartContext";
import {
  createBoldPaymentLink,
  fetchAuraCatalog,
  fetchStoreFlashSales,
  fetchStorePaymentConfig,
  fetchStoreShippingZones,
  FlashSale,
  formatCop,
  MEDUSA_BACKEND_URL,
  PaymentPlanRecord,
  ShippingZone,
  StorePaymentConfig,
  trackStorePixelEvent,
} from "@/lib/medusa";

type OrderReceipt = {
  id: string;
  display_id: number;
  status: string;
  email: string;
  subtotal: number;
  shipping_total: number;
  total: number;
  payment_plan?: PaymentPlanRecord | null;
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
  const [shippingZones, setShippingZones] = useState<ShippingZone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>("");
  const [flashSales, setFlashSales] = useState<FlashSale[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<StorePaymentConfig | null>(
    null
  );
  const [selectedGateway, setSelectedGateway] = useState<
    "pp_system_default" | "bold" | "cod"
  >("pp_system_default");
  const [codOption, setCodOption] = useState<"cod_full" | "cod_advance">(
    "cod_full"
  );
  const [boldLinkResult, setBoldLinkResult] = useState<{
    url: string;
    amount_cop: number;
    total_cop?: number;
    collect_on_delivery_cop?: number;
    advance_percent?: number;
    cart_id: string;
  } | null>(null);

  useEffect(() => {
    if (urlCartId && urlCartId !== cartId) {
      void syncCartId(urlCartId);
    }
  }, [urlCartId, cartId, syncCartId]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem("aura_customer_profile");
        if (raw) {
          const prof = JSON.parse(raw) as {
            name?: string;
            email?: string;
            phone?: string;
            city?: string;
            address_1?: string;
          };
          const parts = (prof.name || "").trim().split(/\s+/);
          if (parts[0]) setFirstName((prev) => prev || parts[0]);
          if (parts.length > 1)
            setLastName((prev) => prev || parts.slice(1).join(" "));
          if (prof.email) setEmail((prev) => prev || prof.email || "");
          if (prof.phone) setPhone((prev) => prev || prof.phone || "");
          if (prof.city) setCity(prof.city);
          if (prof.address_1) setAddress((prev) => prev || prof.address_1 || "");
        }
      } catch {
        // Ignorar JSON inválido
      }
    }
    const loadShippingAndPayments = async () => {
      try {
        const [res, payCfg, zones, sales] = await Promise.all([
          fetchAuraCatalog(),
          fetchStorePaymentConfig(),
          fetchStoreShippingZones(),
          fetchStoreFlashSales(),
        ]);
        setShippingOptions(res.shipping_options || []);
        if (res.shipping_options?.[0]) {
          setSelectedShipping(res.shipping_options[0].id);
        }
        setShippingZones(zones);
        setFlashSales(sales);
        setPaymentConfig(payCfg);
        if (payCfg.active_provider === "bold" && payCfg.bold_ready) {
          setSelectedGateway("bold");
        } else {
          setSelectedGateway("pp_system_default");
        }
        if (payCfg.cod_allow_full) {
          setCodOption("cod_full");
        } else if (payCfg.cod_allow_advance) {
          setCodOption("cod_advance");
        }
      } catch {
        // Si falla el listado inicial, el backend aplicará la tarifa por defecto
      }
    };
    void loadShippingAndPayments();
    void trackStorePixelEvent("InitiateCheckout", { cart_id: urlCartId || cartId });
  }, []);

  const normText = (txt: string) =>
    txt
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  useEffect(() => {
    if (!shippingZones.length) return;
    const normCity = normText(city);
    const exactMatch = normCity
      ? shippingZones.find((z) =>
          normText(z.cities)
            .split(",")
            .some((c) => {
              const token = c.trim();
              return (
                token &&
                token !== "todas" &&
                token !== "resto" &&
                (normCity.includes(token) || token.includes(normCity))
              );
            })
        )
      : undefined;
    const target = exactMatch || shippingZones[shippingZones.length - 1] || shippingZones[0];
    if (target) {
      setSelectedZoneId(target.id);
    }
  }, [city, shippingZones]);

  const matchedZone =
    shippingZones.find((z) => z.id === selectedZoneId) ||
    shippingZones[0] ||
    null;

  const selectedShippingObj = shippingOptions.find(
    (opt) => opt.id === selectedShipping
  );
  const flashDiscountCop = (cart?.items || []).reduce((acc, item) => {
    const applicable = flashSales.filter(
      (fs) => fs.is_active && (fs.product_id === "ALL" || fs.product_id === item.product_id)
    );
    const maxPct = applicable.reduce(
      (mx, fs) => Math.max(mx, Number(fs.discount_percent) || 0),
      0
    );
    if (!maxPct) return acc;
    return acc + Math.round((item.unit_price * item.quantity * maxPct) / 100);
  }, 0);

  const piecesSubtotal = Math.max(
    0,
    (cart?.subtotal || 0) - (cart?.discount_total || 0) - flashDiscountCop
  );
  const baseShippingCop = matchedZone
    ? matchedZone.free_above_cop > 0 && piecesSubtotal >= matchedZone.free_above_cop
      ? 0
      : matchedZone.rate_cop
    : selectedShippingObj?.prices?.find((p) => p.currency_code === "cop")
        ?.amount ?? (shippingOptions.length ? 12000 : 0);
  const shippingCostCop = baseShippingCop;
  const estimatedTotalCop = piecesSubtotal + shippingCostCop;
  const codAdvancePct = paymentConfig?.cod_advance_percent || 30;
  const codAdvanceCop = Math.round((estimatedTotalCop * codAdvancePct) / 100);
  const codBalanceCop = Math.max(0, estimatedTotalCop - codAdvanceCop);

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
      const isCod =
        selectedGateway === "cod" && Boolean(paymentConfig?.cod_enabled);
      const effectiveMode: "prepaid" | "cod_full" | "cod_advance" = isCod
        ? codOption
        : "prepaid";
      const needsBoldLink =
        Boolean(paymentConfig?.bold_ready) &&
        (selectedGateway === "bold" ||
          (isCod &&
            codOption === "cod_advance" &&
            paymentConfig?.active_provider === "bold"));

      const gatewayLabel = needsBoldLink
        ? "bold"
        : effectiveMode === "cod_full"
          ? "contra_entrega_100"
          : effectiveMode === "cod_advance"
            ? "contra_entrega_anticipo_demo"
            : "pp_system_default";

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
            complete_order: !needsBoldLink,
            payment_mode: effectiveMode,
            advance_percent: codAdvancePct,
            gateway_used: gatewayLabel,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(
          data.message || "No fue posible preparar el checkout del pedido."
        );
      }

      if (needsBoldLink) {
        const linkRes = await createBoldPaymentLink({
          cartId: activeId,
          description:
            effectiveMode === "cod_advance"
              ? `Anticipo ${codAdvancePct}% Aura Jewelry (${firstName} ${lastName})`
              : `Pedido Aura Jewelry (${firstName} ${lastName})`,
          paymentMode:
            effectiveMode === "cod_advance" ? "cod_advance" : "prepaid",
          advancePercent: codAdvancePct,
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
          total_cop: linkRes.total_cop,
          collect_on_delivery_cop:
            linkRes.payment_plan?.collect_on_delivery_cop,
          advance_percent: linkRes.payment_plan?.advance_percent,
          cart_id: linkRes.cart_id,
        });
        return;
      }

      if (!data.order) {
        throw new Error(
          data.message || "No fue posible completar el pedido de prueba."
        );
      }
      void trackStorePixelEvent("Purchase", {
        order_id: data.order.id,
        display_id: data.order.display_id,
        total_cop: data.order.total,
        payment_mode: effectiveMode,
      });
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
            {receipt.payment_plan?.payment_mode === "cod_full" ? (
              <>
                Modalidad elegida: <strong className="text-ink">Pago Contra Entrega 100%</strong>. No pagaste nada ahora; cancelas{" "}
                <strong className="text-ink">{formatCop(receipt.payment_plan.collect_on_delivery_cop)}</strong> al recibir tu pedido.
              </>
            ) : receipt.payment_plan?.payment_mode === "cod_advance" ? (
              <>
                Modalidad elegida: <strong className="text-ink">Contra Entrega con anticipo del {receipt.payment_plan.advance_percent}%</strong>.{" "}
                Anticipo registrado hoy: <strong className="text-ink">{formatCop(receipt.payment_plan.paid_now_cop)}</strong>.{" "}
                Saldo a pagar al recibir: <strong className="text-ink">{formatCop(receipt.payment_plan.collect_on_delivery_cop)}</strong>.
              </>
            ) : (
              <>
                Se utilizó el proveedor de pago simulado <code className="font-mono">pp_system_default</code>. No se realizó ningún cobro real.
              </>
            )}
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
            <Link
              href="/cuenta"
              className="min-h-[48px] px-5 inline-flex items-center justify-center rounded-md border border-sandBorder text-ink text-sm font-medium hover:bg-sand"
            >
              Mi Cuenta / Reembolsos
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
                Zona de envío en Colombia
              </p>
              {shippingZones.length > 0 ? (
                <div className="space-y-2">
                  {shippingZones.map((zone) => {
                    const isFree =
                      zone.free_above_cop > 0 &&
                      piecesSubtotal >= zone.free_above_cop;
                    const active = matchedZone?.id === zone.id;
                    return (
                      <label
                        key={zone.id}
                        className={`min-h-[48px] flex items-center justify-between gap-3 p-3 border rounded-md cursor-pointer ${
                          active
                            ? "border-gold bg-sand/60"
                            : "border-sandBorder bg-ivory"
                        }`}
                      >
                        <span className="flex items-start gap-2.5 text-sm text-ink">
                          <input
                            type="radio"
                            name="shipping_zone"
                            checked={active}
                            onChange={() => setSelectedZoneId(zone.id)}
                            className="mt-1 accent-[#8B6720]"
                          />
                          <span>
                            <span className="block font-semibold">
                              {zone.name} ({zone.estimated_days})
                            </span>
                            <span className="block text-xs text-inkMuted">
                              Cobertura: {zone.cities || "Nacional"}
                              {zone.free_above_cop > 0
                                ? ` · Gratis desde ${formatCop(zone.free_above_cop)}`
                                : ""}
                            </span>
                          </span>
                        </span>
                        <span className="text-sm font-bold text-ink whitespace-nowrap">
                          {isFree ? "Gratis" : formatCop(zone.rate_cop)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                shippingOptions.map((opt) => {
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
                })
              )}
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

              {paymentConfig?.cod_enabled && (
                <div className="rounded-md bg-white border-2 border-sandBorder p-3 space-y-3">
                  <label className="min-h-[48px] flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="radio"
                      name="gateway"
                      value="cod"
                      checked={selectedGateway === "cod"}
                      onChange={() => setSelectedGateway("cod")}
                      className="mt-1 accent-[#8B6720]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-ink">
                        Pago Contra Entrega (al recibir en tu ciudad)
                      </span>
                      <span className="block text-xs text-inkMuted">
                        Paga al recibir el paquete en casa o reserva tu envío adelantando un porcentaje.
                      </span>
                    </span>
                  </label>

                  {selectedGateway === "cod" && (
                    <div className="pl-6 space-y-2 border-t border-sandBorder pt-3">
                      {paymentConfig.cod_allow_full && (
                        <label className="min-h-[48px] flex items-start justify-between gap-3 p-2.5 rounded border border-sandBorder bg-ivory cursor-pointer">
                          <span className="flex items-start gap-2">
                            <input
                              type="radio"
                              name="cod_option"
                              value="cod_full"
                              checked={codOption === "cod_full"}
                              onChange={() => setCodOption("cod_full")}
                              className="mt-1 accent-[#8B6720]"
                            />
                            <span>
                              <span className="block text-xs font-semibold text-ink">
                                Pagar 100% contra entrega
                              </span>
                              <span className="block text-xs text-inkMuted">
                                Pagas $ 0 hoy y {formatCop(estimatedTotalCop)} al mensajero.
                              </span>
                            </span>
                          </span>
                          <span className="text-xs font-bold text-ink whitespace-nowrap">
                            $ 0 hoy
                          </span>
                        </label>
                      )}

                      {paymentConfig.cod_allow_advance && (
                        <label className="min-h-[48px] flex items-start justify-between gap-3 p-2.5 rounded border border-gold bg-sand/50 cursor-pointer">
                          <span className="flex items-start gap-2">
                            <input
                              type="radio"
                              name="cod_option"
                              value="cod_advance"
                              checked={codOption === "cod_advance"}
                              onChange={() => setCodOption("cod_advance")}
                              className="mt-1 accent-[#8B6720]"
                            />
                            <span>
                              <span className="block text-xs font-semibold text-ink">
                                Adelantar {codAdvancePct}% ahora y pagar saldo al recibir
                              </span>
                              <span className="block text-xs text-inkMuted">
                                Pagas {formatCop(codAdvanceCop)} hoy (
                                {paymentConfig.bold_ready &&
                                paymentConfig.active_provider === "bold"
                                  ? "con Bold"
                                  : "modo demo"}
                                ) y {formatCop(codBalanceCop)} contra entrega.
                              </span>
                            </span>
                          </span>
                          <span className="text-xs font-bold text-goldDark whitespace-nowrap">
                            {formatCop(codAdvanceCop)} hoy
                          </span>
                        </label>
                      )}
                    </div>
                  )}
                </div>
              )}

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
                      Pagar 100% ahora con Bold Colombia ({paymentConfig.bold_environment})
                    </span>
                    <span className="block text-xs text-inkMuted">
                      Genera un Link de Pagos oficial con {paymentConfig.bold_payment_methods.join(", ")}.
                    </span>
                  </span>
                </label>
              ) : (
                <p className="text-xs text-inkMuted px-1">
                  ¿Deseas probar cobros en línea con Bold? Configura tu llave en{" "}
                  <Link href="/admin" className="underline text-goldDark font-medium">
                    Panel Admin (Pagos y Contra Entrega)
                  </Link>
                  .
                </p>
              )}
            </div>

            {boldLinkResult && (
              <div className="p-4 rounded-md bg-goldLight border border-gold space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Link de pagos Bold listo ({formatCop(boldLinkResult.amount_cop)})
                  {boldLinkResult.advance_percent
                    ? ` · Anticipo ${boldLinkResult.advance_percent}%`
                    : ""}
                </p>
                {boldLinkResult.collect_on_delivery_cop ? (
                  <p className="text-xs font-medium text-ink">
                    Saldo restante a pagar contra entrega: {formatCop(boldLinkResult.collect_on_delivery_cop)}
                  </p>
                ) : null}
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
                ? "Procesando pedido..."
                : selectedGateway === "cod"
                  ? codOption === "cod_full"
                    ? "Confirmar pedido Contra Entrega (100% al recibir)"
                    : `Confirmar pedido con anticipo del ${codAdvancePct}%`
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
              <div className="border-t border-sandBorder pt-3 space-y-1.5 text-sm">
                <div className="flex justify-between text-inkMuted">
                  <span>Subtotal piezas</span>
                  <span>{formatCop(piecesSubtotal + flashDiscountCop)}</span>
                </div>
                {flashDiscountCop > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Descuento Flash Sale activo</span>
                    <span>- {formatCop(flashDiscountCop)}</span>
                  </div>
                )}
                <div className="flex justify-between text-inkMuted">
                  <span>Envío estimado</span>
                  <span>{formatCop(shippingCostCop)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-ink pt-1 border-t border-sandBorder">
                  <span>Total pedido</span>
                  <span>{formatCop(estimatedTotalCop)}</span>
                </div>
                {selectedGateway === "cod" && (
                  <div className="mt-2 p-2.5 rounded bg-ivory border border-sandBorder text-xs space-y-1">
                    <div className="flex justify-between font-semibold text-ink">
                      <span>A pagar hoy</span>
                      <span>
                        {codOption === "cod_full"
                          ? "$ 0"
                          : formatCop(codAdvanceCop)}
                      </span>
                    </div>
                    <div className="flex justify-between text-goldDark font-semibold">
                      <span>Saldo contra entrega</span>
                      <span>
                        {codOption === "cod_full"
                          ? formatCop(estimatedTotalCop)
                          : formatCop(codBalanceCop)}
                      </span>
                    </div>
                  </div>
                )}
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
