"use client";

import React, { useEffect, useState } from "react";
import { formatCop } from "@/lib/medusa";
import {
  calculateWholesalePrice,
  DEFAULT_WHOLESALE_CONFIG,
  loadWholesaleConfig,
  saveWholesaleConfig,
  WholesaleConfig,
  WholesaleTier,
} from "@/lib/wholesalePricing";

export function WholesalePricingCard() {
  const [cfg, setCfg] = useState<WholesaleConfig>(DEFAULT_WHOLESALE_CONFIG);
  const [samplePrice, setSamplePrice] = useState(85000);
  const [sampleQty, setSampleQty] = useState(6);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setCfg(loadWholesaleConfig());
  }, []);

  const persist = (next: WholesaleConfig) => {
    setCfg(next);
    saveWholesaleConfig(next);
    setSavedMsg("Escalas mayoristas actualizadas en toda la tienda.");
    setTimeout(() => setSavedMsg(null), 2200);
  };

  const updateTier = (id: string, patch: Partial<WholesaleTier>) => {
    persist({
      ...cfg,
      tiers: cfg.tiers.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  };

  const addTier = () => {
    const maxMin = cfg.tiers.reduce((m, t) => Math.max(m, t.minQty), 0);
    persist({
      ...cfg,
      tiers: [
        ...cfg.tiers,
        {
          id: `tier_${Date.now()}`,
          label: `Volumen x${maxMin + 6}+`,
          minQty: maxMin + 6,
          discountPct: 20,
        },
      ],
    });
  };

  const removeTier = (id: string) => {
    if (cfg.tiers.length <= 1) return;
    persist({ ...cfg, tiers: cfg.tiers.filter((t) => t.id !== id) });
  };

  const preview = calculateWholesalePrice(samplePrice, sampleQty, cfg);

  return (
    <section className="rounded-xl border border-sandBorder bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-ink">
            Precios mayoristas / por volumen
          </h3>
          <p className="text-sm text-inkMuted">
            Configura escalas de descuento automáticas por cantidad. Se aplican al instante en la ficha de producto y el carrito.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => persist({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#9A742B]"
          />
          Activo
        </label>
      </div>

      <div className="space-y-2">
        {cfg.tiers.map((t) => (
          <div
            key={t.id}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-sandBorder bg-ivory p-2.5"
          >
            <input
              type="text"
              value={t.label}
              onChange={(e) => updateTier(t.id, { label: e.target.value })}
              placeholder="Nombre escala"
              className="sm:col-span-5 min-h-[36px] rounded border border-sandBorder bg-white px-2.5 text-xs font-semibold text-ink"
            />
            <div className="sm:col-span-3 flex items-center gap-1.5 text-xs">
              <span className="text-inkMuted shrink-0">Desde</span>
              <input
                type="number"
                min={1}
                value={t.minQty}
                onChange={(e) =>
                  updateTier(t.id, { minQty: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full min-h-[36px] rounded border border-sandBorder bg-white px-2 text-xs font-semibold text-ink"
              />
              <span className="text-inkMuted">uds</span>
            </div>
            <div className="sm:col-span-3 flex items-center gap-1.5 text-xs">
              <span className="text-inkMuted shrink-0">Desc.</span>
              <input
                type="number"
                min={0}
                max={90}
                value={t.discountPct}
                onChange={(e) =>
                  updateTier(t.id, {
                    discountPct: Math.max(0, Math.min(90, Number(e.target.value) || 0)),
                  })
                }
                className="w-full min-h-[36px] rounded border border-sandBorder bg-white px-2 text-xs font-semibold text-ink"
              />
              <span className="text-inkMuted">%</span>
            </div>
            <div className="sm:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={() => removeTier(t.id)}
                disabled={cfg.tiers.length <= 1}
                className="text-sm font-bold text-red-600 hover:text-red-800 disabled:opacity-30 px-2"
                title="Eliminar escala"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={addTier}
          className="min-h-[38px] rounded-md border border-sandBorder bg-ivory px-4 text-xs font-semibold text-ink hover:bg-sand"
        >
          + Agregar escala
        </button>
        {savedMsg && (
          <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>
        )}
      </div>

      {/* Calculadora de ejemplo */}
      <div className="rounded-lg border border-sandBorder bg-sand/40 p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Precio base (COP)
          </label>
          <input
            type="number"
            min={0}
            value={samplePrice}
            onChange={(e) => setSamplePrice(Math.max(0, Number(e.target.value) || 0))}
            className="w-full min-h-[36px] rounded border border-sandBorder bg-white px-2.5 text-xs font-semibold text-ink"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Cantidad
          </label>
          <input
            type="number"
            min={1}
            value={sampleQty}
            onChange={(e) => setSampleQty(Math.max(1, Number(e.target.value) || 1))}
            className="w-full min-h-[36px] rounded border border-sandBorder bg-white px-2.5 text-xs font-semibold text-ink"
          />
        </div>
        <div className="sm:col-span-7 text-xs space-y-0.5">
          <p className="text-ink">
            <strong>Escala aplicada:</strong> {preview.activeTier?.label || "Ninguna"} ({preview.discountPct}% dto.)
          </p>
          <p className="text-ink">
            <strong>Unitario:</strong> {formatCop(preview.unitPriceCop)} · <strong>Total:</strong> {formatCop(preview.lineTotalCop)}
          </p>
          {preview.savingsCop > 0 && (
            <p className="font-semibold text-emerald-700">
              Ahorro automático: {formatCop(preview.savingsCop)}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
