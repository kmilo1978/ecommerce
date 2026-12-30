"use client";

import React, { useEffect, useState } from "react";
import { formatCop } from "@/lib/medusa";
import {
  calculateWholesalePrice,
  DEFAULT_WHOLESALE_CONFIG,
  loadWholesaleConfig,
  WholesaleConfig,
} from "@/lib/wholesalePricing";

export function WholesaleTiersTable({
  unitPriceCop,
  quantity = 1,
}: {
  unitPriceCop: number;
  quantity?: number;
}) {
  const [cfg, setCfg] = useState<WholesaleConfig>(DEFAULT_WHOLESALE_CONFIG);

  useEffect(() => {
    const sync = () => setCfg(loadWholesaleConfig());
    sync();
    window.addEventListener("bb-wholesale-updated", sync);
    return () => window.removeEventListener("bb-wholesale-updated", sync);
  }, []);

  if (!cfg.enabled || cfg.tiers.length <= 1) return null;

  const calc = calculateWholesalePrice(unitPriceCop, quantity, cfg);

  return (
    <div className="rounded-lg border border-sandBorder bg-ivory p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-ink">
          Precios por volumen / mayorista
        </p>
        {calc.savingsCop > 0 && (
          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
            Ahorras {formatCop(calc.savingsCop)}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {cfg.tiers.map((tier) => {
          const isCurrent = calc.activeTier?.id === tier.id;
          const tierUnit = Math.round(unitPriceCop * (1 - tier.discountPct / 100));
          return (
            <div
              key={tier.id}
              className={`rounded-md border p-2 text-center ${
                isCurrent
                  ? "border-gold bg-white ring-1 ring-gold"
                  : "border-sandBorder bg-white/60"
              }`}
            >
              <p className="text-[10px] font-bold text-inkMuted uppercase">
                {tier.minQty}+ uds
              </p>
              <p className="text-xs font-bold text-ink mt-0.5">
                {formatCop(tierUnit)}
              </p>
              <p className="text-[10px] font-semibold text-emerald-700">
                {tier.discountPct > 0 ? `-${tier.discountPct}% dto.` : "Detal"}
              </p>
            </div>
          );
        })}
      </div>

      {calc.nextTier && calc.unitsToNextTier > 0 && (
        <p className="text-[11px] text-inkMuted">
          Agrega <strong>{calc.unitsToNextTier}</strong> unidad(es) más para desbloquear{" "}
          <strong>-{calc.nextTier.discountPct}%</strong> ({calc.nextTier.label}).
        </p>
      )}
    </div>
  );
}
