import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  getRichCatalog,
  listAllOrders,
  listConversations,
  listLeads,
} from "../../../lib/aura-commerce";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [products, orders, leads, conversations] = await Promise.all([
    getRichCatalog(req.scope),
    listAllOrders(req.scope),
    listLeads(req.scope),
    listConversations(req.scope),
  ]);

  const totalVariants = products.reduce((s, p) => s + p.variants.length, 0);
  const totalStock = products.reduce((s, p) => s + p.total_inventory, 0);
  const totalOrdersAmountCop = orders.reduce(
    (s, o) => s + Number(o.total || 0),
    0
  );

  const sheetsConfigured = Boolean(
    process.env.GOOGLE_SPREADSHEET_ID &&
      (process.env.GOOGLE_SERVICE_ACCOUNT_JSON ||
        process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL)
  );

  return res.json({
    ok: true,
    demo_notice:
      "Métricas y registros exclusivamente del entorno de demostración.",
    metrics: {
      products_count: products.length,
      variants_count: totalVariants,
      simulated_stock_total: totalStock,
      orders_count: orders.length,
      orders_total_cop: totalOrdersAmountCop,
      leads_count: leads.length,
      conversations_turns: conversations.length,
    },
    integrations: {
      medusa_admin_url: `${process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"}/app`,
      google_sheets_configured: sheetsConfigured,
      google_spreadsheet_id: process.env.GOOGLE_SPREADSHEET_ID || null,
      whatsapp_live_configured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN),
      lety_tools_schema_url: `${process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"}/agent/tools-schema`,
    },
    products,
    orders,
    leads,
    conversations,
  });
}
