import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  deleteTeamAccount,
  listTeamAccounts,
  saveTeamAccount,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const team = await listTeamAccounts(req.scope);
  return res.json({ ok: true, team });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    id?: string;
    name?: string;
    email?: string;
    role?: "admin" | "vendor" | "editor" | "support";
    commission_pct?: number;
    assigned_category?: string;
    is_active?: boolean;
  };
  if (!body.name?.trim() || !body.email?.trim()) {
    return res
      .status(400)
      .json({ ok: false, message: "Nombre y correo del miembro son obligatorios." });
  }
  const member = await saveTeamAccount(req.scope, {
    id: body.id,
    name: body.name,
    email: body.email,
    role: body.role,
    commission_pct: body.commission_pct,
    assigned_category: body.assigned_category,
    is_active: body.is_active,
  });
  return res.json({ ok: true, member });
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { id?: string };
  if (!body.id) {
    return res.status(400).json({ ok: false, message: "Falta id de miembro." });
  }
  await deleteTeamAccount(req.scope, body.id);
  return res.json({ ok: true });
}
