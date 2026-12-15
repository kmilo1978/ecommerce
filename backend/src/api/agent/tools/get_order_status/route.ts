import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getOrderSummary } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    identifier?: string;
    order_id?: string;
    display_id?: string;
    email?: string;
  };
  const target =
    input.identifier || input.order_id || input.display_id || input.email || "";
  const order = await getOrderSummary(req.scope, String(target));

  if (!order) {
    return res.status(404).json({
      ok: false,
      message: "No se encontró ningún pedido con ese identificador.",
    });
  }

  return res.json({ ok: true, order });
}

export const GET = handle;
export const POST = handle;
