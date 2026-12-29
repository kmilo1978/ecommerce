"use client";

import { useEffect } from "react";

const WIZARD_KEY = "blue_bloom_wizard_data_v1";

export function TrackingPixelBridge() {
  useEffect(() => {
    const injectPixels = () => {
      try {
        const raw = localStorage.getItem(WIZARD_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          ga4MeasurementId?: string;
          metaPixelId?: string;
        };

        // Inyectar Google Analytics 4 si tiene ID configurado
        const ga4 = (parsed.ga4MeasurementId || "").trim();
        if (ga4 && /^[A-Za-z0-9-]+$/.test(ga4) && !document.getElementById("bb-ga4-script")) {
          const s = document.createElement("script");
          s.id = "bb-ga4-script";
          s.async = true;
          s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4)}`;
          document.head.appendChild(s);
          const inline = document.createElement("script");
          inline.id = "bb-ga4-inline";
          inline.textContent = `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${ga4}');`;
          document.head.appendChild(inline);
        }

        // Inyectar Meta Pixel si tiene ID configurado
        const metaId = (parsed.metaPixelId || "").trim();
        if (metaId && /^\d+$/.test(metaId) && !document.getElementById("bb-meta-pixel")) {
          const inline = document.createElement("script");
          inline.id = "bb-meta-pixel";
          inline.textContent = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init', '${metaId}');fbq('track', 'PageView');`;
          document.head.appendChild(inline);
        }
      } catch {
        // Silencioso en entorno local
      }
    };

    injectPixels();
    window.addEventListener("bb-wizard-updated", injectPixels);
    return () => window.removeEventListener("bb-wizard-updated", injectPixels);
  }, []);

  return null;
}
