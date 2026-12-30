import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  ensureDemoTables,
  processWhatsAppMessage,
} from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  await ensureDemoTables(req.scope);
  const sessionId =
    typeof req.query.session_id === "string" ? req.query.session_id : "";
  const pg = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as {
    raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: unknown[] }>;
  };

  if (sessionId) {
    const result = await pg.raw(
      `SELECT * FROM aura_conversations WHERE session_id = ? ORDER BY id ASC`,
      [sessionId]
    );
    return res.json({ session_id: sessionId, messages: result.rows });
  }

  // SEC-05: No exponer historial global de conversaciones sin session_id ni clave admin
  const adminKey = process.env.ADMIN_DEMO_API_KEY;
  const headerKey = String(req.headers["x-admin-api-key"] || "");
  if (!adminKey || headerKey !== adminKey) {
    return res.status(401).json({
      ok: false,
      message:
        "Debes indicar 'session_id' para ver tu conversación o autenticarte como administrador.",
    });
  }

  const result = await pg.raw(
    `SELECT * FROM aura_conversations ORDER BY id DESC LIMIT 100`
  );
  return res.json({ messages: result.rows });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    session_id?: string;
    message?: string;
    cart_id?: string | null;
    last_product_handle?: string | null;
    customer_name?: string;
    customer_phone?: string;
  };

  if (!body.message || !body.message.trim()) {
    return res.status(400).json({ message: "El campo 'message' es obligatorio." });
  }

  const sessionId = body.session_id || `wa_demo_${Date.now()}`;
  const result = await processWhatsAppMessage(req.scope, {
    sessionId,
    message: body.message,
    cartId: body.cart_id,
    lastProductHandle: body.last_product_handle,
    customerName: body.customer_name,
    customerPhone: body.customer_phone,
  });

  return res.json({
    session_id: sessionId,
    ...result,
  });
}
