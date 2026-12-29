"use client";

import React, { useEffect, useState } from "react";
import {
  AI_BUBBLE_STORAGE_KEY,
  AiBubbleConfig,
  DEFAULT_AI_BUBBLE,
} from "./AiBubbleCustomizer";

const BUBBLE_SVGS: Record<string, React.ReactNode> = {
  whatsapp: (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.49 15l-1.3 4.76 4.88-1.28A9.9 9.9 0 1 0 12.04 2Zm5.78 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11a16.5 16.5 0 0 1-1.66-.61 12.66 12.66 0 0 1-4.88-4.31c-.37-.5-.88-1.33-.88-2.53 0-1.2.63-1.79.85-2.03.22-.24.49-.3.65-.3h.47c.15 0 .35-.06.55.42.2.48.69 1.68.75 1.8.06.12.1.26.02.42-.08.16-.12.26-.24.4-.12.14-.25.31-.36.42-.12.12-.24.25-.1.49.14.24.62 1.02 1.33 1.65.91.81 1.68 1.06 1.92 1.18.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.58-.18 1.26Z" />
    </svg>
  ),
  chat: (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  ),
  sparkles: (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
    </svg>
  ),
};

export function FloatingAiBubble() {
  const [cfg, setCfg] = useState<AiBubbleConfig>(DEFAULT_AI_BUBBLE);
  const [open, setOpen] = useState(false);

  const load = () => {
    try {
      const raw = localStorage.getItem(AI_BUBBLE_STORAGE_KEY);
      if (raw) {
        setCfg({ ...DEFAULT_AI_BUBBLE, ...JSON.parse(raw) });
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    load();
    window.addEventListener("bb-ai-bubble-updated", load);
    return () => window.removeEventListener("bb-ai-bubble-updated", load);
  }, []);

  if (!cfg.enabled) return null;

  const isUrl = cfg.embedCode.trim().startsWith("http");

  return (
    <div className="fixed bottom-20 md:bottom-5 right-4 z-40 flex flex-col items-end gap-2">
      {open && (
        <div className="w-[340px] max-w-[90vw] rounded-xl border border-sandBorder bg-white shadow-2xl overflow-hidden">
          <div
            style={{ backgroundColor: cfg.color }}
            className="flex items-center justify-between px-4 py-3 text-white"
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span>{cfg.icon}</span>
              <span>{cfg.label || "Asesor IA"}</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold opacity-90 hover:opacity-100"
            >
              Cerrar
            </button>
          </div>
          <div className="h-[380px] bg-ivory">
            {cfg.embedCode.trim() ? (
              isUrl ? (
                <iframe
                  src={cfg.embedCode.trim()}
                  title={cfg.label || "Agente IA"}
                  className="h-full w-full border-0"
                />
              ) : (
                <div
                  className="h-full w-full"
                  dangerouslySetInnerHTML={{ __html: cfg.embedCode }}
                />
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-5 text-center space-y-2">
                <span className="text-3xl">{cfg.icon}</span>
                <p className="text-sm font-semibold text-ink">
                  Agente IA listo para conectar
                </p>
                <p className="text-xs text-inkMuted">
                  Pega tu código embed o URL en el Panel Administrativo (/admin) para activar el chat aquí.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        style={{ backgroundColor: cfg.color }}
        className="inline-flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition-transform hover:scale-105"
        aria-label={cfg.label || "Abrir Agente IA"}
        title={cfg.label || "Abrir Agente IA"}
      >
        {BUBBLE_SVGS[cfg.icon] || BUBBLE_SVGS.whatsapp}
      </button>
    </div>
  );
}
