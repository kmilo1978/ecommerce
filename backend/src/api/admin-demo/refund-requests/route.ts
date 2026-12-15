import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  listRefundRequests,
  updateRefundRequestStatus,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const refund_requests = await listRefundRequests(req.scope);
  return res.json({ ok: true, refund_requests });
}

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    id?: string;
    status?: "pending" | "approved" | "rejected" | "refunded";
    admin_notes?: string;
  };
  if (!body.id || !body.status) {
    return res.status(400).json({
      ok: false,
      message: "Se requiere id y status de la solicitud.",
    });
  }
  const updated = await updateRefundRequestStatus(
    req.scope,
    body.id,
    body.status,
    body.admin_notes
  );
  return res.json({ ok: true, refund_request: updated });
}
