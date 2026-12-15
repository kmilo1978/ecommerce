import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getWhatsAppAlertSettings,
  listWhatsAppAlerts,
  saveWhatsAppAlertSettings,
  triggerWhatsAppAlert,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [settings, alerts] = await Promise.all([
    getWhatsAppAlertSettings(req.scope),
    listWhatsAppAlerts(req.scope),
  ]);
  return res.json({ ok: true, settings, alerts });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    action?: "save_settings" | "send_test";
    admin_phone?: string;
    on_new_order?: boolean;
    on_low_stock?: boolean;
    low_stock_threshold?: number;
    on_refund_request?: boolean;
    on_abandoned_cart?: boolean;
    test_message?: string;
  };

  if (body.action === "send_test") {
    const alert = await triggerWhatsAppAlert(req.scope, {
      eventType: "manual_test",
      message:
        body.test_message ||
        "Alerta de prueba Aura Jewelry: tu sistema de notificaciones WhatsApp funciona correctamente.",
    });
    const alerts = await listWhatsAppAlerts(req.scope);
    return res.json({ ok: true, alert, alerts });
  }

  const settings = await saveWhatsAppAlertSettings(req.scope, {
    admin_phone: body.admin_phone,
    on_new_order: body.on_new_order,
    on_low_stock: body.on_low_stock,
    low_stock_threshold: body.low_stock_threshold,
    on_refund_request: body.on_refund_request,
    on_abandoned_cart: body.on_abandoned_cart,
  });
  return res.json({ ok: true, settings });
}
