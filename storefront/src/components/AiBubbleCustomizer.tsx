"use client";

import React, { useEffect, useState } from "react";

export type AiBubbleConfig = {
  enabled: boolean;
  embedCode: string;
  color: string;
  icon: string;
  label: string;
};

export const DEFAULT_AI_BUBBLE: AiBubbleConfig = {
  enabled: true,
  embedCode: "",
  color: "#16A34A",
  icon: "whatsapp",
  label: "Asesor IA",
};

export const AI_BUBBLE_STORAGE_KEY = "blue_bloom_ai_bubble_v1";

const ICON_PRESETS = [
  { key: "whatsapp", label: "WhatsApp" },
  { key: "chat", label: "Chat" },
  { key: "sparkles", label: "IA" },
];
const COLOR_PRESETS = ["#0E172A", "#9A742B", "#16A34A", "#2563EB", "#7C3AED", "#E11D48"];

export function AiBubbleCustomizer() {
  const [cfg, setCfg] = useState<AiBubbleConfig>(DEFAULT_AI_BUBBLE);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(AI_BUBBLE_STORAGE_KEY);
      if (raw) {
        setCfg({ ...DEFAULT_AI_BUBBLE, ...JSON.parse(raw) });
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (next: AiBubbleConfig) => {
    setCfg(next);
    try {
      localStorage.setItem(AI_BUBBLE_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("bb-ai-bubble-updated"));
    } catch {
      // ignore
    }
    setSavedMsg("Burbuja actualizada en toda la tienda.");
    setTimeout(() => setSavedMsg(null), 2500);
  };

  return (
    <section className="mb-6 rounded-xl border border-sandBorder bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Burbuja flotante de Agente IA (Embed)
          </h2>
          <p className="text-sm text-inkMuted">
            Pega el código embed o URL de tu agente IA y personaliza el icono y color de la burbuja flotante.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={cfg.enabled}
            onChange={(e) => persist({ ...cfg, enabled: e.target.checked })}
            className="h-4 w-4 accent-[#9A742B]"
          />
          Mostrar en la tienda
        </label>
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Código Embed (iframe / script) o URL del Agente IA
            </label>
            <textarea
              rows={3}
              value={cfg.embedCode}
              onChange={(e) => persist({ ...cfg, embedCode: e.target.value })}
              placeholder='Ej. https://tu-agente.lety.ai/widget  o  <iframe src="..." ...></iframe>'
              className="w-full rounded-md border border-sandBorder bg-ivory px-3 py-2 text-xs font-mono text-ink"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Texto corto de la burbuja
              </label>
              <input
                type="text"
                value={cfg.label}
                onChange={(e) => persist({ ...cfg, label: e.target.value })}
                placeholder="Ej. Asesor IA"
                className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Color de la burbuja
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={cfg.color}
                  onChange={(e) => persist({ ...cfg, color: e.target.value })}
                  className="h-9 w-10 cursor-pointer rounded border border-sandBorder bg-white p-0.5"
                />
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => persist({ ...cfg, color: c })}
                      style={{ backgroundColor: c }}
                      className={`h-6 w-6 rounded-full border ${
                        cfg.color === c ? "border-ink ring-2 ring-gold" : "border-white"
                      }`}
                      aria-label={`Color ${c}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Icono de la burbuja (SVG real)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              {ICON_PRESETS.map((ic) => (
                <button
                  key={ic.key}
                  type="button"
                  onClick={() => persist({ ...cfg, icon: ic.key })}
                  className={`min-h-[38px] rounded-md border px-3 text-xs font-semibold ${
                    cfg.icon === ic.key
                      ? "border-gold bg-sand text-ink ring-1 ring-gold"
                      : "border-sandBorder bg-ivory text-inkMuted hover:bg-sand/60"
                  }`}
                >
                  {ic.label}
                </button>
              ))}
            </div>
          </div>

          {savedMsg && (
            <p className="text-xs font-semibold text-emerald-700">{savedMsg}</p>
          )}
        </div>

        {/* Vista previa en vivo */}
        <div className="lg:col-span-5 rounded-lg border border-sandBorder bg-ivory p-4 flex flex-col items-center justify-center gap-3 min-h-[160px]">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-inkMuted">
            Vista previa en vivo
          </span>
          {cfg.enabled ? (
            <button
              type="button"
              style={{ backgroundColor: cfg.color }}
              className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-105"
            >
              <span className="text-lg">{cfg.icon}</span>
              <span>{cfg.label || "Asesor IA"}</span>
            </button>
          ) : (
            <p className="text-xs text-inkMuted">Burbuja oculta actualmente.</p>
          )}
        </div>
      </div>
    </section>
  );
}
