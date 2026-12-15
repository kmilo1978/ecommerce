import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { listAllOrders } from "../../../lib/aura-commerce";
import {
  listCustomerAccounts,
  listRefundRequests,
  upsertCustomerAccount,
} from "../../../lib/aura-suite";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const email = String(req.query.email || "").trim().toLowerCase();
  if (!email) {
    return res
      .status(400)
      .json({ ok: false, message: "Indica el correo de tu cuenta." });
  }
  const [accounts, allOrders, refunds] = await Promise.all([
    listCustomerAccounts(req.scope),
    listAllOrders(req.scope),
    listRefundRequests(req.scope, email),
  ]);
  const account = accounts.find((a) => a.email.toLowerCase() === email) || null;
  const orders = allOrders.filter(
    (o) => String(o.email || "").toLowerCase() === email
  );
  return res.json({ ok: true, account, orders, refund_requests: refunds });
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as {
    name?: string;
    email?: string;
    phone?: string;
    city?: string;
    address_1?: string;
  };
  if (!body.name?.trim() || !body.email?.trim()) {
    return res.status(400).json({
      ok: false,
      message: "Nombre y correo son obligatorios para crear o ingresar a tu cuenta.",
    });
  }
  const account = await upsertCustomerAccount(req.scope, {
    name: body.name,
    email: body.email,
    phone: body.phone,
    city: body.city,
    address_1: body.address_1,
  });
  return res.json({ ok: true, account });
}
