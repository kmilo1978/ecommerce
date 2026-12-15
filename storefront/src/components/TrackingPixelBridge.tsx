"use client";

import React, { useEffect } from "react";
import {
  MEDUSA_BACKEND_URL,
  MEDUSA_PUBLISHABLE_KEY,
  TrackingPixelSettings,
} from "@/lib/medusa";

export function TrackingPixelBridge() {
  useEffect(() => {
    const loadPixels = async () => {
      try {
        const res = await fetch(`${MEDUSA_BACKEND_URL}/store/pixels`, {
          headers: { "x-publishable-api-key": MEDUSA_PUBLISHABLE_KEY },
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = await res.json();
        const cfg: TrackingPixelSettings | undefined = json.pixels;
        if (!cfg) return;

        // Inyectar Google Analytics 4 si tiene ID configurado
        if (cfg.ga4_measurement_id && !document.getElementById("aura-ga4-script")) {
          const s = document.createElement("script");
          s.id = "aura-ga4-script";
          s.async = true;
          s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.ga4_measurement_id)}`;
          document.head.appendChild(s);
          const inline = document.createElement("script");
          inline.innerHTML = `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${cfg.ga4_measurement_id}');`;
          document.head.appendChild(inline);
        }

        // Inyectar Meta Pixel si tiene ID configurado
        if (cfg.meta_pixel_id && !document.getElementById("aura-meta-pixel")) {
          const inline = document.createElement("script");
          inline.id = "aura-meta-pixel";
          inline.innerHTML = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '${cfg.meta_pixel_id}');fbq('track', 'PageView');`;
          document.head.appendChild(inline);
        }
      } catch {
        // Silencioso en demo
      }
    };
    void loadPixels();
  }, []);

  return null;
}
