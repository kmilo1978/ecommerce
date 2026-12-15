import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createCommercialLead, listLeads } from "../../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const leads = await listLeads(req.scope);
  return res.json({ ok: true, leads });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    name?: string;
    phone?: string;
    email?: string;
    interest?: string;
    source?: string;
    cart_id?: string;
    metadata?: Record<string, unknown>;
  };

  if (!body.name && !body.phone && !body.email) {
    return res.status(400).json({
      ok: false,
      message: "Debes proporcionar al menos name, phone o email.",
    });
  }

  const lead = await createCommercialLead(req.scope, {
    name: body.name || "Prospecto WhatsApp Demo",
    phone: body.phone,
    email: body.email,
    interest: body.interest,
    source: body.source || "lety_agent",
    cart_id: body.cart_id,
    metadata: body.metadata,
  });

  return res.status(201).json({ ok: true, lead });
}
