"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatCop, resolveImageUrl, RichProduct } from "@/lib/medusa";

type ImageZoomModalProps = {
  open: boolean;
  onClose: () => void;
  product: RichProduct;
  initialIndex?: number;
};

const SHOT_LABELS = ["Catálogo", "Lifestyle", "Detalle"];

export function ImageZoomModal({
  open,
  onClose,
  product,
  initialIndex = 0,
}: ImageZoomModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeIdx, setActiveIdx] = useState(initialIndex);
  const [zoomScale, setZoomScale] = useState<1 | 2 | 3>(2);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });

  useEffect(() => {
    setActiveIdx(initialIndex);
  }, [initialIndex, product.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setZoomScale(2);
      setOrigin({ x: 50, y: 50 });
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const images = product.images.length ? product.images : [product.thumbnail];
  const currentUrl = resolveImageUrl(images[activeIdx] || images[0]);
  const primaryVariant =
    product.variants.find((v) => v.inventory_qty > 0) || product.variants[0];

  const updatePan = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoomScale === 1) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setOrigin({ x, y });
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="zoom-modal-title"
      onClose={onClose}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
      className="m-auto w-[min(96vw,960px)] max-h-[92dvh] rounded-xl bg-ivory text-ink border border-sandBorder p-0 overflow-hidden shadow-2xl"
    >
      <div className="flex flex-col max-h-[92dvh]">
        {/* Cabecera */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-sandBorder flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1
              id="zoom-modal-title"
              className="font-serif text-xl sm:text-2xl font-semibold text-ink truncate"
            >
              Inspección con lupa: {product.title}
            </h1>
            <p className="text-xs text-inkMuted truncate">
              {product.material} · {formatCop(primaryVariant?.price_cop)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="min-w-[44px] min-h-[44px] px-4 rounded-md border border-sandBorder bg-ivory text-sm font-medium text-ink hover:bg-sand shrink-0"
          >
            Cerrar
          </button>
        </div>

        {/* Lienzo de lupa */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <div className="md:col-span-8 space-y-3">
            <div
              onPointerMove={updatePan}
              onClick={() =>
                setZoomScale((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1))
              }
              title="Mueve el puntero para inspeccionar detalles o haz clic para cambiar aumento"
              className={`relative aspect-square w-full rounded-lg overflow-hidden border border-sandBorder bg-white select-none ${
                zoomScale > 1 ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
            >
              {currentUrl ? (
                <img
                  src={currentUrl}
                  alt={`${product.title} ampliada (${SHOT_LABELS[activeIdx] || "detalle"})`}
                  width={1024}
                  height={1024}
                  style={{
                    transform: `scale(${zoomScale})`,
                    transformOrigin: `${origin.x}% ${origin.y}%`,
                  }}
                  className="w-full h-full object-cover transition-transform duration-75 ease-out"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-sand text-sm text-inkMuted">
                  Sin fotografía cargada para esta pieza
                </div>
              )}
              <span className="absolute bottom-3 left-3 px-3 py-1 rounded bg-ink/85 text-ivory text-xs font-medium pointer-events-none">
                Aumento {zoomScale}x · Mueve el cursor o toca para ajustar
              </span>
            </div>

            {/* Controles de aumento accesibles por teclado */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2" role="group" aria-label="Nivel de aumento de lupa">
                {([1, 2, 3] as const).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setZoomScale(level)}
                    className={`min-h-[44px] min-w-[52px] px-3 rounded-md text-sm font-medium border ${
                      zoomScale === level
                        ? "bg-ink text-ivory border-ink"
                        : "bg-white text-ink border-sandBorder hover:bg-sand"
                    }`}
                  >
                    {level}x
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setOrigin({ x: 50, y: 50 })}
                className="min-h-[44px] px-3.5 rounded-md border border-sandBorder bg-white text-xs font-medium text-ink hover:bg-sand"
              >
                Centrar vista
              </button>
            </div>
          </div>

          {/* Selector de vistas y acción */}
          <div className="md:col-span-4 space-y-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-ink">
                Vistas disponibles (1024 x 1024 WebP)
              </p>
              <div className="grid grid-cols-3 md:grid-cols-1 gap-2">
                {images.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`min-h-[44px] p-2 rounded-md border flex items-center gap-2.5 text-left ${
                      activeIdx === idx
                        ? "border-gold bg-sand/70 ring-1 ring-gold"
                        : "border-sandBorder bg-white hover:bg-sand/40"
                    }`}
                  >
                    <img
                      src={resolveImageUrl(url)}
                      alt={SHOT_LABELS[idx] || `Vista ${idx + 1}`}
                      className="w-10 h-10 rounded object-cover shrink-0 border border-sandBorder"
                    />
                    <span className="text-xs font-medium text-ink">
                      {SHOT_LABELS[idx] || `Vista ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-md bg-white border border-sandBorder space-y-2 text-xs text-inkMuted">
              <p className="text-ink font-semibold">Detalle de la pieza</p>
              <p>{product.description}</p>
              <p>
                Disponibilidad simulada:{" "}
                <span className="font-semibold text-ink">
                  {product.total_inventory} uds.
                </span>
              </p>
            </div>

            <Link
              href={`/productos/${product.handle}`}
              onClick={onClose}
              className="w-full min-h-[44px] inline-flex items-center justify-center rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark"
            >
              Ir a ficha completa
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}
