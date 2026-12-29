"use client";

import React, { useEffect, useRef, useState } from "react";

export type FooterLogoItem = {
  id: string;
  name: string;
  kind: "pago" | "marca" | "respaldo";
  dataUrl: string;
};

export const FOOTER_LOGOS_KEY = "blue_bloom_footer_logos_v1";
const MAX_LOGOS = 5;

export function FooterLogosCustomizer() {
  const [logos, setLogos] = useState<FooterLogoItem[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"pago" | "marca" | "respaldo">("pago");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(FOOTER_LOGOS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setLogos(parsed);
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (next: FooterLogoItem[]) => {
    setLogos(next);
    try {
      localStorage.setItem(FOOTER_LOGOS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("bb-footer-logos-updated"));
    } catch {
      // ignore
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logos.length >= MAX_LOGOS) {
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const cleanName =
          name.trim() || file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        persist([
          ...logos,
          {
            id: `logo_${Date.now()}`,
            name: cleanName,
            kind,
            dataUrl: reader.result,
          },
        ]);
        setName("");
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleRemove = (id: string) => {
    persist(logos.filter((l) => l.id !== id));
  };

  const canAddMore = logos.length < MAX_LOGOS;

  return (
    <div className="rounded-lg border border-sandBorder bg-white p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-bold text-ink">
            Logos de respaldo en el footer (hasta {MAX_LOGOS})
          </h4>
          <p className="text-xs text-inkMuted">
            Agrega logos de bancos, pasarelas de pago, certificaciones o marcas aliadas. Se muestran automáticamente en el footer.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-sand px-3 py-1 text-xs font-bold text-ink">
          {logos.length}/{MAX_LOGOS}
        </span>
      </div>

      {/* Formulario claro con botón explícito "+ Agregar logo" */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-5">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Nombre del logo
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Addi, Sistecrédito, Bancolombia, Marca..."
            className="w-full min-h-[40px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Categoría
          </label>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as "pago" | "marca" | "respaldo")}
            className="w-full min-h-[40px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
          >
            <option value="pago">Método de pago / banco</option>
            <option value="marca">Marca aliada</option>
            <option value="respaldo">Sello / certificación</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={!canAddMore}
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[40px] rounded-md bg-ink px-4 text-xs font-semibold text-white hover:bg-inkMuted disabled:opacity-40"
          >
            {canAddMore ? `+ Agregar logo (${logos.length}/${MAX_LOGOS})` : "Máximo 5 logos"}
          </button>
        </div>
      </div>

      {/* Grilla visual de los 5 espacios */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {Array.from({ length: MAX_LOGOS }).map((_, idx) => {
          const item = logos[idx];
          if (item) {
            return (
              <div
                key={item.id}
                className="relative flex flex-col items-center justify-center rounded-lg border border-sandBorder bg-ivory p-3 min-h-[82px]"
              >
                <button
                  type="button"
                  onClick={() => handleRemove(item.id)}
                  className="absolute top-1 right-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[11px] font-bold text-white hover:bg-red-700"
                  title="Eliminar logo"
                >
                  ×
                </button>
                <img
                  src={item.dataUrl}
                  alt={item.name}
                  className="h-8 w-auto max-w-[90px] object-contain"
                />
                <span className="mt-1.5 text-[10px] font-semibold text-ink truncate max-w-full">
                  {item.name}
                </span>
              </div>
            );
          }
          return (
            <button
              key={`slot-${idx}`}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center rounded-lg border border-dashed border-sandBorder bg-ivory/60 p-3 min-h-[82px] text-[11px] font-medium text-inkMuted hover:border-gold hover:text-ink transition-colors"
            >
              <span className="text-lg leading-none">+</span>
              <span className="mt-1">Logo {idx + 1}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
