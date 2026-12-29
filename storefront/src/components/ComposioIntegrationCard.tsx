"use client";

import React, { useEffect, useState } from "react";

const COMPOSIO_KEY = "blue_bloom_composio_v1";

const COMPOSIO_APPS = [
  { id: "googlesheets", label: "Google Sheets", desc: "Sincronizar catálogo y precios" },
  { id: "gmail", label: "Gmail", desc: "Confirmaciones de pedido" },
  { id: "whatsapp", label: "WhatsApp", desc: "Notificaciones y ventas" },
  { id: "slack", label: "Slack", desc: "Alertas de nuevas órdenes" },
  { id: "notion", label: "Notion", desc: "Base de conocimiento" },
  { id: "hubspot", label: "HubSpot", desc: "CRM y seguimiento de clientes" },
];

type ComposioConfig = {
  enabled: boolean;
  apiKey: string;
  entityId: string;
  selectedApps: string[];
};

export function ComposioIntegrationCard() {
  const [cfg, setCfg] = useState<ComposioConfig>({
    enabled: false,
    apiKey: "",
    entityId: "blue-bloom-store",
    selectedApps: ["googlesheets", "whatsapp"],
  });
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COMPOSIO_KEY);
      if (raw) {
        setCfg((prev) => ({ ...prev, ...JSON.parse(raw) }));
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (next: ComposioConfig) => {
    setCfg(next);
    try {
      localStorage.setItem(COMPOSIO_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleApp = (appId: string) => {
    const exists = cfg.selectedApps.includes(appId);
    const nextApps = exists
      ? cfg.selectedApps.filter((a) => a !== appId)
      : [...cfg.selectedApps, appId];
    persist({ ...cfg, selectedApps: nextApps });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/composio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: cfg.apiKey, entityId: cfg.entityId }),
      });
      const data = await res.json();
      setStatus({ ok: Boolean(data.ok), message: data.message || "Sin respuesta." });
    } catch {
      setStatus({ ok: false, message: "No se pudo validar la conexión." });
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="rounded-xl border border-sandBorder bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Integración nativa con Composio
          </h2>
          <p className="text-sm text-inkMuted">
            Conecta tu tienda con más de 200 herramientas (Google Sheets, Gmail, WhatsApp, CRM, Slack) desde un solo lugar.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => persist({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#9A742B]"
          />
          Activar Composio
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-ink mb-1">
            Composio API Key
          </label>
          <div className="flex gap-2">
            <input
              type={showKey ? "text" : "password"}
              value={cfg.apiKey}
              onChange={(e) => persist({ ...cfg, apiKey: e.target.value })}
              placeholder="ck_xxxxxxxxxxxxxxxx"
              className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-sm font-mono text-ink"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="shrink-0 rounded-md border border-sandBorder bg-ivory px-3 text-xs font-semibold text-ink hover:bg-sand"
            >
              {showKey ? "Ocultar" : "Ver"}
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-ink mb-1">
            Entity ID (identificador de la tienda)
          </label>
          <input
            type="text"
            value={cfg.entityId}
            onChange={(e) => persist({ ...cfg, entityId: e.target.value })}
            placeholder="mi-tienda-ecommerce"
            className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-sm text-ink"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-inkMuted mb-2">
          Apps habilitadas
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {COMPOSIO_APPS.map((app) => {
            const active = cfg.selectedApps.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => toggleApp(app.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? "border-gold bg-sand/60"
                    : "border-sandBorder bg-ivory hover:bg-sand/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">{app.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active ? "bg-emerald-600 text-white" : "bg-sand text-inkMuted"
                    }`}
                  >
                    {active ? "Activa" : "Off"}
                  </span>
                </div>
                <p className="text-[11px] text-inkMuted mt-0.5">{app.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleTestConnection}
          disabled={testing || !cfg.apiKey.trim()}
          className="min-h-[40px] rounded-md bg-ink px-5 text-sm font-semibold text-ivory hover:bg-inkMuted disabled:opacity-50"
        >
          {testing ? "Probando..." : "Probar conexión con Composio"}
        </button>
        {status && (
          <span
            className={`text-xs font-semibold ${
              status.ok ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {status.message}
          </span>
        )}
      </div>
    </section>
  );
}
