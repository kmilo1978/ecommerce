"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { fetchStoreFlashSales, FlashSale } from "@/lib/medusa";

function formatRemaining(endsAtIso: string): string {
  const diff = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
  if (diff <= 0) return "00:00:00";
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export function FlashSaleBanner({ productId }: { productId?: string }) {
  const [sale, setSale] = useState<FlashSale | null>(null);
  const [countdown, setCountdown] = useState("");

  useEffect(() => {
    const load = async () => {
      const sales = await fetchStoreFlashSales();
      const matched =
        sales.find(
          (s) => s.product_id === productId || s.product_id === "ALL"
        ) || null;
      setSale(matched);
      if (matched) setCountdown(formatRemaining(matched.ends_at));
    };
    void load();
  }, [productId]);

  useEffect(() => {
    if (!sale) return;
    const timer = setInterval(() => {
      setCountdown(formatRemaining(sale.ends_at));
    }, 1000);
    return () => clearInterval(timer);
  }, [sale]);

  if (!sale) return null;

  return (
    <div className="bg-gold text-white px-4 py-2.5 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="px-2 py-0.5 rounded bg-ink text-ivory font-bold text-xs">
          FLASH SALE -{sale.discount_percent}%
        </span>
        <span className="font-semibold">{sale.title}</span>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono font-bold bg-black/20 px-2.5 py-1 rounded">
          Termina en {countdown}
        </span>
        {!productId && (
          <Link
            href="/catalogo"
            className="underline font-semibold hover:opacity-90"
          >
            Ver ofertas
          </Link>
        )}
      </div>
    </div>
  );
}
