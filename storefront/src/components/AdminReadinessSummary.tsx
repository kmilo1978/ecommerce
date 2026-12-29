"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getLocalCatalog } from "@/lib/localCatalog";
import { useBrandTheme } from "./BrandThemeProvider";
import { FontCustomizer } from "./FontCustomizer";
import { AiBubbleCustomizer } from "./AiBubbleCustomizer";
import { ComposioIntegrationCard } from "./ComposioIntegrationCard";
import { FooterLogosCustomizer } from "./FooterLogosCustomizer";
import { SubdomainAccountsCard } from "./SubdomainAccountsCard";

const WIZARD_STORE_KEY = "blue_bloom_wizard_data_v1";

type WizardData = {
  brandName: string;
  logoDataUrl: string;
  colorIvory: string;
  colorInk: string;
  colorGold: string;
  returnPolicy: string;
  socialInstagram: string;
  socialFacebook: string;
  socialTiktok: string;
  socialWhatsapp: string;
  socialYoutube: string;
  shippingSummary: string;
  paymentSummary: string;
  metaPixelId: string;
  ga4MeasurementId: string;
  tiktokPixelId: string;
};

export function AdminReadinessSummary() {
  const { brand, applyBrandState } = useBrandTheme();
  const [stepIdx, setStepIdx] = useState(0);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [hasCustomFont, setHasCustomFont] = useState(false);

  const [form, setForm] = useState<WizardData>({
    brandName: brand.brand_name || "Blue Bloom",
    logoDataUrl: brand.logo_data_url || "/images/blue-bloom-logo.png",
    colorIvory: brand.color_ivory || "#F7F8FC",
    colorInk: brand.color_ink || "#0E172A",
    colorGold: brand.color_gold || "#9A742B",
    returnPolicy: "",
    socialInstagram: "https://instagram.com/blue_bloom_perfums",
    socialFacebook: "https://facebook.com",
    socialTiktok: "",
    socialWhatsapp: "",
    socialYoutube: "",
    shippingSummary: "Envíos nacionales en Colombia · Pago contraentrega o prepagado.",
    paymentSummary: "Contraentrega, Addi, Sistecrédito y transferencias bancarias.",
    metaPixelId: "",
    ga4MeasurementId: "",
    tiktokPixelId: "",
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WIZARD_STORE_KEY);
      if (raw) {
        setForm((prev) => ({ ...prev, ...JSON.parse(raw) }));
      }
      setHasCustomFont(Boolean(localStorage.getItem("blue_bloom_font_settings_v1")));
    } catch {
      // ignore
    }
  }, []);

  const updateForm = (patch: Partial<WizardData>) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(WIZARD_STORE_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("bb-wizard-updated"));
      } catch {
        // ignore
      }
      applyBrandState({
        ...brand,
        brand_name: next.brandName,
        logo_data_url: next.logoDataUrl,
        color_ivory: next.colorIvory,
        color_ink: next.colorInk,
        color_gold: next.colorGold,
        color_gold_light: next.colorGold,
        color_gold_dark: next.colorGold,
      });
      return next;
    });
    setSavedMsg("Guardado automáticamente.");
    setTimeout(() => setSavedMsg(null), 2000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateForm({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const catalog = getLocalCatalog();
  const total = catalog.count;
  const withImages = catalog.products.filter(
    (p) => p.thumbnail && p.thumbnail.startsWith("/images/products/")
  ).length;
  const withNotes = catalog.products.filter((p) =>
    p.description.includes("Acordes principales:")
  ).length;

  const socialsCount = [
    form.socialInstagram,
    form.socialFacebook,
    form.socialTiktok,
    form.socialWhatsapp,
    form.socialYoutube,
  ].filter((u) => u.trim().length > 0).length;

  const stepMeta = [
    { id: "brand", title: "1. Marca, logo y colores", done: Boolean(form.brandName && form.logoDataUrl) },
    { id: "fonts", title: "2. Tipografías", done: hasCustomFont },
    { id: "policies", title: "3. Pagos, envíos y políticas", done: form.returnPolicy.trim().length > 10 },
    { id: "socials", title: `4. Redes (${socialsCount}/5), píxeles e IA`, done: socialsCount === 5 },
  ];

  const completedSteps = stepMeta.filter((s) => s.done).length;
  const progressPct = Math.round(((stepIdx + 1) / stepMeta.length) * 100);

  return (
    <section className="rounded-xl border border-sandBorder bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Configuración paso a paso — {form.brandName || "Tu tienda"}
          </h2>
          <p className="text-sm text-inkMuted">
            Edita manualmente lo que falte o sube tu logo y archivos. Todo se guarda en vivo y puedes regresar cuando quieras.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {savedMsg && (
            <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>
          )}
          <span className="rounded-full bg-sand px-3 py-1 text-xs font-bold text-ink">
            {completedSteps}/{stepMeta.length} completos · Paso {stepIdx + 1}/{stepMeta.length}
          </span>
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="mt-3 h-2 w-full rounded-full bg-sand overflow-hidden">
        <div
          className="h-full bg-gold transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Pestañas de pasos */}
      <div className="mt-4 flex flex-wrap gap-2">
        {stepMeta.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStepIdx(idx)}
            className={`min-h-[34px] rounded-md px-3 text-xs font-semibold border transition-colors ${
              idx === stepIdx
                ? "bg-ink text-ivory border-ink"
                : s.done
                  ? "bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100"
                  : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
            }`}
          >
            {s.done ? "✓ " : "! "}{s.title}
          </button>
        ))}
      </div>

      {/* Contenido editable del paso actual */}
      <div className="mt-4 rounded-lg border border-sandBorder bg-ivory p-4 space-y-4">
        {stepIdx === 0 && (
          <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Nombre de la tienda
                </label>
                <input
                  type="text"
                  value={form.brandName}
                  onChange={(e) => updateForm({ brandName: e.target.value })}
                  className="w-full min-h-[40px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Subir logotipo oficial (PNG, JPG o SVG)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="block w-full text-xs text-inkMuted file:mr-3 file:rounded-md file:border file:border-sandBorder file:bg-sand file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ink"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-md border border-sandBorder bg-white p-3">
                <img
                  src={form.logoDataUrl}
                  alt="Logo actual"
                  className="h-12 w-12 rounded-md object-contain bg-sand/40 p-1"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">{form.brandName}</p>
                  <p className="text-xs text-inkMuted">Vista previa del logotipo activo</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink">
                  Fondo
                  <input
                    type="color"
                    value={form.colorIvory}
                    onChange={(e) => updateForm({ colorIvory: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded border border-sandBorder bg-white p-0.5"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink">
                  Texto
                  <input
                    type="color"
                    value={form.colorInk}
                    onChange={(e) => updateForm({ colorInk: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded border border-sandBorder bg-white p-0.5"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink">
                  Acento
                  <input
                    type="color"
                    value={form.colorGold}
                    onChange={(e) => updateForm({ colorGold: e.target.value })}
                    className="h-9 w-full cursor-pointer rounded border border-sandBorder bg-white p-0.5"
                  />
                </label>
              </div>
            </div>
          </div>
          <SubdomainAccountsCard />
          </div>
        )}

        {stepIdx === 1 && (
          <FontCustomizer />
        )}

        {stepIdx === 2 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Métodos de pago
                </label>
                <input
                  type="text"
                  value={form.paymentSummary}
                  onChange={(e) => updateForm({ paymentSummary: e.target.value })}
                  placeholder="Ej. Contraentrega, Addi, Sistecrédito, Bancolombia..."
                  className="w-full min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-xs text-ink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">
                  Zonas y tarifas de envío
                </label>
                <input
                  type="text"
                  value={form.shippingSummary}
                  onChange={(e) => updateForm({ shippingSummary: e.target.value })}
                  placeholder="Ej. Nacional $15.000 COP · Gratis desde $200.000..."
                  className="w-full min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-xs text-ink"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Políticas de devolución, cambios y garantía (obligatorio para completar este paso)
              </label>
              <textarea
                rows={3}
                value={form.returnPolicy}
                onChange={(e) => updateForm({ returnPolicy: e.target.value })}
                placeholder="Ej. Aceptamos cambios por defectos de fábrica dentro de los primeros 5 días hábiles tras recibir el pedido..."
                className="w-full rounded-md border border-sandBorder bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <FooterLogosCustomizer />
          </div>
        )}

        {stepIdx === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="url"
                value={form.socialInstagram}
                onChange={(e) => updateForm({ socialInstagram: e.target.value })}
                placeholder="URL de Instagram"
                className="min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink"
              />
              <input
                type="url"
                value={form.socialFacebook}
                onChange={(e) => updateForm({ socialFacebook: e.target.value })}
                placeholder="URL de Facebook"
                className="min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink"
              />
              <input
                type="url"
                value={form.socialTiktok}
                onChange={(e) => updateForm({ socialTiktok: e.target.value })}
                placeholder="URL de TikTok (pendiente)"
                className="min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink"
              />
              <input
                type="url"
                value={form.socialWhatsapp}
                onChange={(e) => updateForm({ socialWhatsapp: e.target.value })}
                placeholder="URL de WhatsApp (pendiente)"
                className="min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink"
              />
              <input
                type="url"
                value={form.socialYoutube}
                onChange={(e) => updateForm({ socialYoutube: e.target.value })}
                placeholder="URL de YouTube (pendiente)"
                className="min-h-[38px] rounded-md border border-sandBorder bg-white px-3 text-sm text-ink sm:col-span-2"
              />
            </div>
            <div className="rounded-lg border border-sandBorder bg-white p-4 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-ink">
                  Píxeles de seguimiento (Meta, Google Analytics, TikTok)
                </h4>
                <p className="text-xs text-inkMuted">
                  Opcional. Pega tus IDs para medir visitas y conversiones en toda la tienda.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={form.metaPixelId}
                  onChange={(e) => updateForm({ metaPixelId: e.target.value })}
                  placeholder="Meta Pixel ID"
                  className="min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
                />
                <input
                  type="text"
                  value={form.ga4MeasurementId}
                  onChange={(e) => updateForm({ ga4MeasurementId: e.target.value })}
                  placeholder="GA4 (G-XXXXXXX)"
                  className="min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
                />
                <input
                  type="text"
                  value={form.tiktokPixelId}
                  onChange={(e) => updateForm({ tiktokPixelId: e.target.value })}
                  placeholder="TikTok Pixel ID"
                  className="min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
                />
              </div>
            </div>
            <AiBubbleCustomizer />
            <ComposioIntegrationCard />
          </div>
        )}

        {/* Botones Anterior / Siguiente */}
        <div className="pt-2 flex items-center justify-between gap-3 border-t border-sandBorder">
          <button
            type="button"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="min-h-[40px] rounded-md border border-sandBorder bg-white px-4 text-sm font-semibold text-ink hover:bg-sand disabled:opacity-40"
          >
            ← Regresar
          </button>
          <button
            type="button"
            disabled={stepIdx === stepMeta.length - 1}
            onClick={() => setStepIdx((i) => Math.min(stepMeta.length - 1, i + 1))}
            className="min-h-[40px] rounded-md bg-ink px-5 text-sm font-semibold text-ivory hover:bg-inkMuted disabled:opacity-40"
          >
            Continuar →
          </button>
        </div>
      </div>
    </section>
  );
}
