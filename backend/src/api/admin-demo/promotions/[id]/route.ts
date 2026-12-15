import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  deleteDemoPromotion,
  toggleDemoPromotionStatus,
} from "../../../../lib/aura-commerce";

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id;
  const body = (req.body || {}) as { status?: "active" | "inactive" };
  const nextStatus = body.status === "inactive" ? "inactive" : "active";

  try {
    const promotion = await toggleDemoPromotionStatus(req.scope, id, nextStatus);
    return res.json({ ok: true, promotion });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la promoción.",
    });
  }
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id;
  try {
    await deleteDemoPromotion(req.scope, id);
    return res.json({ ok: true, deleted_id: id });
  } catch (err) {
    return res.status(400).json({
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : "No se pudo eliminar la promoción.",
    });
  }
}
