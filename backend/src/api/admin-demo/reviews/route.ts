import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listProductReviews, updateReviewStatus } from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const reviews = await listProductReviews(req.scope, undefined, false);
  return res.json({ ok: true, reviews });
}

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    id?: string;
    status?: "approved" | "pending" | "hidden";
  };
  if (!body.id || !body.status) {
    return res.status(400).json({ ok: false, message: "Falta id o status." });
  }
  await updateReviewStatus(req.scope, body.id, body.status);
  return res.json({ ok: true });
}
