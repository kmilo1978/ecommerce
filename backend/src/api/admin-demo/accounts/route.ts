import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listCustomerAccounts } from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const accounts = await listCustomerAccounts(req.scope);
  return res.json({ ok: true, accounts });
}
