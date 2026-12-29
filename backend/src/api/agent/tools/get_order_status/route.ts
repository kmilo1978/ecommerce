import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { getOrderSummary } from "../../../../lib/aura-commerce";

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const input = (req.method === "GET" ? req.query : req.body || {}) as {
    identifier?: string;
    order_id?: string;
    display_id?: string;
    email?: string;
    verification_email?: string;
  };
  const target = String(
    input.identifier || input.order_id || input.display_id || ""
  ).trim();
  const verificationEmail = String(
    input.verification_email || input.email || ""
  )
    .trim()
    .toLowerCase();

  if (!target) {
    return res.status(400).json({
      ok: false,
      message: "Debes indicar 'order_id' o 'display_id' para consultar el pedido.",
    });
  }

  // SEC-04: Exigir correo de verificación para evitar enumeración sin titularidad
  if (!verificationEmail) {
    return res.status(400).json({
      ok: false,
      message:
        "Debes indicar 'verification_email' (correo del comprador) para verificar titularidad.",
    });
  }

  const order = await getOrderSummary(req.scope, target);

  if (!order) {
    return res.status(404).json({
      ok: false,
      message: "No se encontró ningún pedido con ese identificador.",
    });
  }

  const orderEmail = String((order as { email?: string }).email || "")
    .trim()
    .toLowerCase();
  if (orderEmail && orderEmail !== verificationEmail) {
    return res.status(403).json({
      ok: false,
      message: "Los datos de verificación no coinciden con el titular del pedido.",
    });
  }

  return res.json({
    ok: true,
    order: {
      id: (order as { id?: string }).id,
      display_id: (order as { display_id?: number }).display_id,
      status: (order as { status?: string }).status,
      total: (order as { total?: number }).total,
      created_at: (order as { created_at?: string }).created_at,
    },
  });
}

export const GET = handle;
export const POST = handle;
