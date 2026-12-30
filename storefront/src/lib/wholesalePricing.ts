export type WholesaleTier = {
  id: string;
  label: string;
  minQty: number;
  discountPct: number;
};

export type WholesaleConfig = {
  enabled: boolean;
  tiers: WholesaleTier[];
};

export const WHOLESALE_STORAGE_KEY = "bb_wholesale_tiers_v1";

export const DEFAULT_WHOLESALE_CONFIG: WholesaleConfig = {
  enabled: true,
  tiers: [
    { id: "tier_1", label: "Detal", minQty: 1, discountPct: 0 },
    { id: "tier_3", label: "Pack x3+", minQty: 3, discountPct: 10 },
    { id: "tier_6", label: "Mayorista x6+", minQty: 6, discountPct: 18 },
    { id: "tier_12", label: "Distribuidor x12+", minQty: 12, discountPct: 25 },
  ],
};

export function loadWholesaleConfig(): WholesaleConfig {
  if (typeof window === "undefined") return DEFAULT_WHOLESALE_CONFIG;
  try {
    const raw = localStorage.getItem(WHOLESALE_STORAGE_KEY);
    if (!raw) return DEFAULT_WHOLESALE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<WholesaleConfig>;
    if (!Array.isArray(parsed.tiers) || parsed.tiers.length === 0) {
      return DEFAULT_WHOLESALE_CONFIG;
    }
    return {
      enabled: parsed.enabled !== false,
      tiers: [...parsed.tiers].sort((a, b) => a.minQty - b.minQty),
    };
  } catch {
    return DEFAULT_WHOLESALE_CONFIG;
  }
}

export function saveWholesaleConfig(cfg: WholesaleConfig): void {
  if (typeof window === "undefined") return;
  try {
    const normalized: WholesaleConfig = {
      enabled: cfg.enabled,
      tiers: [...cfg.tiers].sort((a, b) => a.minQty - b.minQty),
    };
    localStorage.setItem(WHOLESALE_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new Event("bb-wholesale-updated"));
  } catch {
    // ignore
  }
}

export function calculateWholesalePrice(
  baseUnitPriceCop: number,
  quantity: number,
  config?: WholesaleConfig
): {
  activeTier: WholesaleTier | null;
  nextTier: WholesaleTier | null;
  discountPct: number;
  unitPriceCop: number;
  baseTotalCop: number;
  lineTotalCop: number;
  savingsCop: number;
  unitsToNextTier: number;
} {
  const cfg = config || loadWholesaleConfig();
  const qty = Math.max(1, Math.floor(quantity || 1));
  const baseUnit = Math.max(0, Number(baseUnitPriceCop) || 0);
  const baseTotal = baseUnit * qty;

  if (!cfg.enabled || cfg.tiers.length === 0) {
    return {
      activeTier: null,
      nextTier: null,
      discountPct: 0,
      unitPriceCop: baseUnit,
      baseTotalCop: baseTotal,
      lineTotalCop: baseTotal,
      savingsCop: 0,
      unitsToNextTier: 0,
    };
  }

  const sorted = [...cfg.tiers].sort((a, b) => a.minQty - b.minQty);
  let activeTier: WholesaleTier | null = null;
  let nextTier: WholesaleTier | null = null;

  for (const t of sorted) {
    if (qty >= t.minQty) {
      activeTier = t;
    } else if (!nextTier) {
      nextTier = t;
    }
  }

  const discountPct = activeTier ? Math.max(0, Math.min(90, activeTier.discountPct)) : 0;
  const unitPriceCop = Math.round(baseUnit * (1 - discountPct / 100));
  const lineTotalCop = unitPriceCop * qty;
  const savingsCop = Math.max(0, baseTotal - lineTotalCop);

  return {
    activeTier,
    nextTier,
    discountPct,
    unitPriceCop,
    baseTotalCop: baseTotal,
    lineTotalCop,
    savingsCop,
    unitsToNextTier: nextTier ? Math.max(0, nextTier.minQty - qty) : 0,
  };
}
