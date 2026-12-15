"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CustomerAccount,
  formatCop,
  MEDUSA_BACKEND_URL,
  MEDUSA_PUBLISHABLE_KEY,
  RefundRequest,
} from "@/lib/medusa";

type OrderItemSummary = {
  id: string;
  display_id: number;
  status: string;
  total: number;
  created_at: string;
};

export default function CustomerAccountPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Bogotá");
  const [address, setAddress] = useState("");

  const [account, setAccount] = useState<CustomerAccount | null>(null);
  const [orders, setOrders] = useState<OrderItemSummary[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Formulario solicitud de devolución / reembolso
  const [refundOrderNum, setRefundOrderNum] = useState("");
  const [refundEmail, setRefundEmail] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const loadAccountByEmail = async (targetEmail: string) => {
    const clean = targetEmail.trim().toLowerCase();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${MEDUSA_BACKEND_URL}/store/accounts?email=${encodeURIComponent(clean)}`,
        {
          headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
          cache: "no-store",
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (json.account) {
          setAccount(json.account);
          setName(json.account.name || "");
          setEmail(json.account.email || clean);
          setPhone(json.account.phone || "");
          setCity(json.account.city || "Bogotá");
          setAddress(json.account.address_1 || "");
          setRefundEmail(json.account.email || clean);
        }
        setOrders(json.orders || []);
        setRefunds(json.refund_requests || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem("aura_customer_email");
    if (saved) {
      setEmail(saved);
      setRefundEmail(saved);
      void loadAccountByEmail(saved);
    }
  }, []);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setLoading(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/store/accounts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          name,
          email,
          phone,
          city,
          address_1: address,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok || !json.account) {
        throw new Error(json.message || "No se pudo guardar tu cuenta.");
      }
      setAccount(json.account);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("aura_customer_email", json.account.email);
        window.localStorage.setItem(
          "aura_customer_profile",
          JSON.stringify(json.account)
        );
      }
      setMsg("Cuenta guardada. Tus datos se prellenarán automáticamente en el Checkout.");
      await loadAccountByEmail(json.account.email);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Error guardando cuenta.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRefund(true);
    setMsg(null);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/store/refund-requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          order_identifier: refundOrderNum,
          customer_email: refundEmail || email,
          reason: refundReason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(
          json.message || "No se pudo enviar la solicitud de reembolso."
        );
      }
      setRefundOrderNum("");
      setRefundReason("");
      setMsg(
        `Solicitud de devolución/reembolso registrada (${json.refund_request.id}). Se notificó por alerta WhatsApp al equipo.`
      );
      if (refundEmail || email) {
        await loadAccountByEmail(refundEmail || email);
      }
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Error registrando solicitud."
      );
    } finally {
      setSubmittingRefund(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <div className="border-b border-sandBorder pb-5">
        <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-ink">
          Mi Cuenta y Devoluciones
        </h1>
        <p className="mt-2 text-sm text-inkMuted max-w-2xl">
          Guarda tus datos de envío para comprar más rápido, consulta tus pedidos y solicita reembolsos o cambios de forma directa.
        </p>
      </div>

      {msg && (
        <div role="status" className="p-4 rounded-lg bg-sand border border-gold text-sm text-ink">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Perfil / Acceso cuenta cliente */}
        <form
          onSubmit={handleSaveAccount}
          className="lg:col-span-5 bg-white border border-sandBorder rounded-lg p-5 space-y-4"
        >
          <h2 className="font-serif text-2xl font-semibold text-ink">
            {account ? `Hola, ${account.name}` : "Ingresar o crear cuenta"}
          </h2>

          <div>
            <label htmlFor="acc-email" className="block text-xs font-semibold text-ink mb-1">
              Correo electrónico
            </label>
            <input
              id="acc-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="aura-input"
            />
          </div>

          <div>
            <label htmlFor="acc-name" className="block text-xs font-semibold text-ink mb-1">
              Nombre completo
            </label>
            <input
              id="acc-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Sofía Gómez"
              className="aura-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="acc-phone" className="block text-xs font-semibold text-ink mb-1">
                WhatsApp
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+57 300 000 0000"
                className="aura-input"
              />
            </div>
            <div>
              <label htmlFor="acc-city" className="block text-xs font-semibold text-ink mb-1">
                Ciudad
              </label>
              <input
                id="acc-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bogotá"
                className="aura-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="acc-addr" className="block text-xs font-semibold text-ink mb-1">
              Dirección de entrega habitual
            </label>
            <input
              id="acc-addr"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Calle 85 # 12-40"
              className="aura-input"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 min-h-[44px] px-4 rounded-md bg-ink text-ivory text-sm font-semibold hover:bg-inkMuted disabled:opacity-50"
            >
              {loading ? "Cargando..." : "Guardar cuenta y ver pedidos"}
            </button>
          </div>
        </form>

        {/* Pedidos y Solicitudes de reembolso */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Tus pedidos recientes
            </h2>
            {orders.length === 0 ? (
              <p className="text-sm text-inkMuted">
                No hay pedidos asociados todavía a este correo.{" "}
                <Link href="/catalogo" className="underline text-goldDark font-medium">
                  Explora el catálogo
                </Link>
                .
              </p>
            ) : (
              <ul className="divide-y divide-sandBorder text-sm">
                {orders.map((o) => (
                  <li key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">
                        Pedido #{o.display_id} · {o.status}
                      </p>
                      <p className="text-xs text-inkMuted">
                        Total: {formatCop(o.total)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setRefundOrderNum(String(o.display_id));
                        setRefundEmail(email);
                      }}
                      className="min-h-[38px] px-3 rounded border border-sandBorder bg-ivory text-xs font-semibold text-ink hover:bg-sand"
                    >
                      Solicitar devolución / reembolso
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={handleSubmitRefund}
            className="bg-white border border-sandBorder rounded-lg p-5 space-y-4"
          >
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Solicitar devolución o reembolso (Refund Request)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ref-order" className="block text-xs font-semibold text-ink mb-1">
                  Número de pedido (ej: 4)
                </label>
                <input
                  id="ref-order"
                  type="text"
                  required
                  value={refundOrderNum}
                  onChange={(e) => setRefundOrderNum(e.target.value)}
                  placeholder="Ej: 4"
                  className="aura-input"
                />
              </div>
              <div>
                <label htmlFor="ref-email" className="block text-xs font-semibold text-ink mb-1">
                  Correo del pedido
                </label>
                <input
                  id="ref-email"
                  type="email"
                  required
                  value={refundEmail}
                  onChange={(e) => setRefundEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="aura-input"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ref-reason" className="block text-xs font-semibold text-ink mb-1">
                Motivo del reembolso o cambio
              </label>
              <textarea
                id="ref-reason"
                rows={3}
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Ej: Necesito cambio de talla de Talla 7 a Talla 8 o devolución del producto."
                className="aura-input"
              />
            </div>
            <button
              type="submit"
              disabled={submittingRefund}
              className="min-h-[44px] px-5 rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
            >
              {submittingRefund ? "Enviando solicitud..." : "Enviar solicitud de reembolso"}
            </button>

            {refunds.length > 0 && (
              <div className="pt-3 border-t border-sandBorder space-y-2">
                <p className="text-xs font-semibold text-ink">
                  Tus solicitudes registradas
                </p>
                <ul className="space-y-2 text-xs">
                  {refunds.map((rf) => (
                    <li key={rf.id} className="p-2.5 rounded bg-ivory border border-sandBorder">
                      <p className="font-semibold text-ink">
                        {rf.display_id ? `Pedido #${rf.display_id}` : rf.order_id} · Estado:{" "}
                        <span className="uppercase">{rf.status}</span>
                      </p>
                      <p className="text-inkMuted">{rf.reason}</p>
                      {rf.admin_notes ? (
                        <p className="text-goldDark mt-0.5">Nota tienda: {rf.admin_notes}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
