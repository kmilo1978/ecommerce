import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  createRefundRequest,
  listRefundRequests,
} from "../../../lib/aura-suite";
import { getOrderSummary } from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const email = String(req.query.email || "");
  const refund_requests = await listRefundRequests(req.scope, email || undefined);
  return res.json({ ok: true, refund_requests });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    order_identifier?: string;
    customer_email?: string;
    reason?: string;
  };
  if (!body.order_identifier?.trim() || !body.customer_email?.trim() || !body.reason?.trim()) {
    return res.status(400).json({
      ok: false,
      message: "Completa número de pedido, correo registrado y motivo de devolución.",
    });
  }

  const order = await getOrderSummary(req.scope, body.order_identifier.trim());
  const reqRecord = await createRefundRequest(req.scope, {
    order_id: order ? String(order.id) : body.order_identifier.trim(),
    display_id: order?.display_id ? Number(order.display_id) : undefined,
    customer_email: body.customer_email,
    reason: body.reason,
    amount_cop: order?.total ? Number(order.total) : 0,
  });

  return res.json({ ok: true, refund_request: reqRecord });
}
