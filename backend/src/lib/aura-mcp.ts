import crypto from "crypto";
import { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  addItemsToCart,
  applyOrRemoveCartPromotion,
  createAndPopulateCart,
  createBoldPaymentLinkForCart,
  createCommercialLead,
  findProductOrVariant,
  formatCop,
  getCartUpsellWithMeta,
  getLiveAgentFeaturesSummary,
  getOrderSummary,
  getRichCatalog,
  prepareCheckoutForCart,
} from "./aura-commerce";
import { listShippingZones } from "./aura-suite";

type PgConn = {
  raw: (
    sql: string,
    bindings?: unknown[]
  ) => Promise<{ rows: Record<string, unknown>[] }>;
};

export type AgentHubSettings = {
  public_agent_access: boolean;
  agent_api_key: string;
  allow_checkout_completion: boolean;
  allow_lead_capture: boolean;
  updated_at: string;
};

export type AgentCallLog = {
  id: number;
  protocol: "mcp" | "http" | "stdio" | "sandbox";
  tool_name: string;
  agent_name: string;
  status: "ok" | "error";
  summary: string;
  created_at: string;
};

export type AgentToolDefinition = {
  name: string;
  description: string;
  http_path: string;
  inputSchema: {
    type: "object";
    required?: string[];
    properties: Record<string, unknown>;
  };
};

export const AURA_AGENT_TOOLS: AgentToolDefinition[] = [
  {
    name: "search_products",
    http_path: "/agent/tools/search_products",
    description:
      "Busca joyas en el catálogo de Aura Jewelry por nombre, categoría (pulseras, collares, anillos, pendientes, accesorios), material o presupuesto máximo en COP.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Palabra clave o tipo de joya" },
        category: {
          type: "string",
          description: "pulseras | collares | anillos | pendientes | accesorios",
        },
        max_price_cop: { type: "number", description: "Presupuesto máximo en COP" },
        min_price_cop: { type: "number", description: "Precio mínimo en COP" },
        only_discounted: { type: "boolean", description: "Solo productos con descuento" },
        only_in_stock: { type: "boolean", description: "Solo variantes con stock disponible" },
      },
    },
  },
  {
    name: "get_product_details",
    http_path: "/agent/tools/get_product_details",
    description:
      "Obtiene ficha completa, fotos WebP, variantes (público Mujer/Hombre/Niños, talla, color), stock y precios COP de una joya.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "ID, handle, SKU o nombre del producto" },
      },
    },
  },
  {
    name: "check_inventory",
    http_path: "/agent/tools/check_inventory",
    description:
      "Verifica cuántas unidades existen en inventario por SKU, nombre o variante.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "SKU, variant_id o nombre" },
      },
    },
  },
  {
    name: "get_price",
    http_path: "/agent/tools/get_price",
    description:
      "Consulta el precio actual en pesos colombianos (COP), precio anterior y descuento.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "SKU, variant_id o nombre" },
        variant: { type: "string", description: "Color o talla opcional" },
      },
    },
  },
  {
    name: "get_shipping_zones",
    http_path: "/agent/tools/get_shipping_zones",
    description:
      "Lista las zonas de envío activas en Colombia con tarifa en COP, monto mínimo para envío gratis y días estimados.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "get_store_features",
    http_path: "/agent/tools/get_store_features",
    description:
      "Consulta reglas activas de la tienda: métodos de pago (Bold Colombia, Contra Entrega 100% o anticipo %), Flash Sales, cupones activos, upsell y zonas de envío.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "create_cart",
    http_path: "/agent/tools/create_cart",
    description:
      "Crea un carrito de compras transaccional en Medusa en COP con uno o varios ítems iniciales.",
    inputSchema: {
      type: "object",
      properties: {
        email: { type: "string", description: "Correo electrónico del comprador" },
        items: {
          type: "array",
          description: "Ítems iniciales del carrito",
          items: {
            type: "object",
            properties: {
              variant_id: { type: "string" },
              sku: { type: "string" },
              identifier: { type: "string" },
              quantity: { type: "number" },
            },
          },
        },
      },
    },
  },
  {
    name: "add_to_cart",
    http_path: "/agent/tools/add_to_cart",
    description:
      "Agrega una o más joyas (por variant_id, sku o nombre) a un carrito existente o crea uno si falta cart_id.",
    inputSchema: {
      type: "object",
      properties: {
        cart_id: { type: "string", description: "ID del carrito de Medusa" },
        variant_id: { type: "string" },
        sku: { type: "string" },
        identifier: { type: "string", description: "Nombre o SKU si no conoces el variant_id" },
        variant: { type: "string", description: "Color o talla preferida" },
        quantity: { type: "number", description: "Cantidad (por defecto 1)" },
      },
    },
  },
  {
    name: "apply_promotion",
    http_path: "/agent/tools/apply_promotion",
    description:
      "Aplica o retira un código promocional o cupón activo en un carrito.",
    inputSchema: {
      type: "object",
      required: ["cart_id", "code"],
      properties: {
        cart_id: { type: "string" },
        code: { type: "string", description: "Código del cupón" },
        action: { type: "string", enum: ["add", "remove"] },
      },
    },
  },
  {
    name: "get_cart_upsell",
    http_path: "/agent/tools/get_cart_upsell",
    description:
      "Devuelve productos complementarios recomendados para aumentar el valor del carrito.",
    inputSchema: {
      type: "object",
      required: ["cart_id"],
      properties: {
        cart_id: { type: "string" },
      },
    },
  },
  {
    name: "generate_bold_link",
    http_path: "/agent/tools/generate_bold_link",
    description:
      "Genera un enlace de pago oficial Bold Colombia para cobrar el 100% o un anticipo porcentual del carrito.",
    inputSchema: {
      type: "object",
      required: ["cart_id"],
      properties: {
        cart_id: { type: "string" },
        payment_mode: { type: "string", enum: ["prepaid", "cod_advance"] },
        advance_percent: { type: "number" },
        description: { type: "string" },
      },
    },
  },
  {
    name: "generate_checkout",
    http_path: "/agent/tools/generate_checkout",
    description:
      "Registra datos de envío y finaliza la venta (complete_order=true) o devuelve enlace web de checkout.",
    inputSchema: {
      type: "object",
      required: ["cart_id"],
      properties: {
        cart_id: { type: "string" },
        email: { type: "string" },
        first_name: { type: "string" },
        last_name: { type: "string" },
        phone: { type: "string" },
        city: { type: "string" },
        address_1: { type: "string" },
        payment_mode: {
          type: "string",
          enum: ["prepaid", "cod_full", "cod_advance"],
        },
        advance_percent: { type: "number" },
        complete_order: { type: "boolean" },
      },
    },
  },
  {
    name: "get_order_status",
    http_path: "/agent/tools/get_order_status",
    description:
      "Consulta el estado, artículos y total en COP de un pedido por ID, número visible o correo.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "Order ID, display_id (#) o email" },
      },
    },
  },
  {
    name: "create_lead",
    http_path: "/agent/tools/create_lead",
    description:
      "Guarda los datos de un cliente interesado para seguimiento comercial en el panel.",
    inputSchema: {
      type: "object",
      required: ["name"],
      properties: {
        name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        interest: { type: "string" },
        source: { type: "string" },
        cart_id: { type: "string" },
      },
    },
  },
];

let agentHubTablesReady = false;

function generateSecretKey(): string {
  return `aura_ag_${crypto.randomBytes(18).toString("hex")}`;
}

export async function ensureAgentHubTables(
  container: MedusaContainer
): Promise<void> {
  if (agentHubTablesReady) return;
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_agent_hub_settings (
      id TEXT PRIMARY KEY,
      public_agent_access BOOLEAN NOT NULL DEFAULT TRUE,
      agent_api_key TEXT NOT NULL,
      allow_checkout_completion BOOLEAN NOT NULL DEFAULT TRUE,
      allow_lead_capture BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_agent_call_logs (
      id SERIAL PRIMARY KEY,
      protocol TEXT NOT NULL DEFAULT 'http',
      tool_name TEXT NOT NULL,
      agent_name TEXT NOT NULL DEFAULT 'Agente externo',
      status TEXT NOT NULL DEFAULT 'ok',
      summary TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  const existing = await pg.raw(
    `SELECT id FROM aura_agent_hub_settings WHERE id = 'default' LIMIT 1;`
  );
  if (!existing.rows.length) {
    await pg.raw(
      `INSERT INTO aura_agent_hub_settings (id, public_agent_access, agent_api_key, allow_checkout_completion, allow_lead_capture)
       VALUES ('default', TRUE, ?, TRUE, TRUE);`,
      [generateSecretKey()]
    );
  }

  agentHubTablesReady = true;
}

export async function getAgentHubSettings(
  container: MedusaContainer
): Promise<AgentHubSettings> {
  await ensureAgentHubTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_agent_hub_settings WHERE id = 'default' LIMIT 1;`
  );
  const r = res.rows[0] || {};
  return {
    public_agent_access: r.public_agent_access !== false,
    agent_api_key: String(r.agent_api_key || generateSecretKey()),
    allow_checkout_completion: r.allow_checkout_completion !== false,
    allow_lead_capture: r.allow_lead_capture !== false,
    updated_at: r.updated_at ? new Date(String(r.updated_at)).toISOString() : new Date().toISOString(),
  };
}

export async function saveAgentHubSettings(
  container: MedusaContainer,
  patch: Partial<AgentHubSettings> & { rotate_key?: boolean }
): Promise<AgentHubSettings> {
  const current = await getAgentHubSettings(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;

  const nextKey = patch.rotate_key
    ? generateSecretKey()
    : current.agent_api_key;
  const publicAccess =
    patch.public_agent_access !== undefined
      ? Boolean(patch.public_agent_access)
      : current.public_agent_access;
  const allowCheckout =
    patch.allow_checkout_completion !== undefined
      ? Boolean(patch.allow_checkout_completion)
      : current.allow_checkout_completion;
  const allowLead =
    patch.allow_lead_capture !== undefined
      ? Boolean(patch.allow_lead_capture)
      : current.allow_lead_capture;

  await pg.raw(
    `UPDATE aura_agent_hub_settings
     SET public_agent_access = ?, agent_api_key = ?, allow_checkout_completion = ?, allow_lead_capture = ?, updated_at = NOW()
     WHERE id = 'default';`,
    [publicAccess, nextKey, allowCheckout, allowLead]
  );

  return getAgentHubSettings(container);
}

export async function authorizeAgentRequest(
  container: MedusaContainer,
  headers: Record<string, string | string[] | undefined>
): Promise<{ authorized: boolean; message?: string }> {
  const settings = await getAgentHubSettings(container);
  if (settings.public_agent_access) {
    return { authorized: true };
  }

  const rawAuth = String(headers["authorization"] || "");
  const bearer = rawAuth.toLowerCase().startsWith("bearer ")
    ? rawAuth.slice(7).trim()
    : "";
  const customKey = String(headers["x-aura-agent-key"] || "").trim();
  const provided = customKey || bearer;

  if (!provided || provided !== settings.agent_api_key) {
    return {
      authorized: false,
      message:
        "Acceso restringido: envía tu clave en el header 'Authorization: Bearer <API_KEY>' o 'x-aura-agent-key'.",
    };
  }
  return { authorized: true };
}

export async function logAgentCall(
  container: MedusaContainer,
  entry: {
    protocol: "mcp" | "http" | "stdio" | "sandbox";
    tool_name: string;
    agent_name?: string;
    status: "ok" | "error";
    summary: string;
  }
): Promise<void> {
  await ensureAgentHubTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(
    `INSERT INTO aura_agent_call_logs (protocol, tool_name, agent_name, status, summary)
     VALUES (?, ?, ?, ?, ?);`,
    [
      entry.protocol,
      entry.tool_name,
      entry.agent_name || "Agente externo",
      entry.status,
      entry.summary.slice(0, 300),
    ]
  );
}

export async function listAgentCallLogs(
  container: MedusaContainer,
  limit = 25
): Promise<AgentCallLog[]> {
  await ensureAgentHubTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_agent_call_logs ORDER BY id DESC LIMIT ?;`,
    [Math.max(1, Math.min(100, limit))]
  );
  return res.rows.map((r) => ({
    id: Number(r.id),
    protocol: (String(r.protocol || "http") as AgentCallLog["protocol"]),
    tool_name: String(r.tool_name || ""),
    agent_name: String(r.agent_name || "Agente externo"),
    status: (String(r.status || "ok") as "ok" | "error"),
    summary: String(r.summary || ""),
    created_at: r.created_at
      ? new Date(String(r.created_at)).toISOString()
      : new Date().toISOString(),
  }));
}

async function resolveCartItemsInput(
  container: MedusaContainer,
  rawItems: {
    variant_id?: string;
    sku?: string;
    identifier?: string;
    variant?: string;
    quantity?: number;
  }[]
): Promise<{ variant_id: string; quantity: number }[]> {
  const resolved: { variant_id: string; quantity: number }[] = [];
  for (const entry of rawItems) {
    const qty = Math.max(1, Number(entry.quantity || 1));
    if (entry.variant_id) {
      resolved.push({ variant_id: entry.variant_id, quantity: qty });
      continue;
    }
    const target = entry.sku || entry.identifier || "";
    if (!target) continue;
    const found = await findProductOrVariant(container, target, entry.variant);
    if (found) {
      resolved.push({ variant_id: found.variant.id, quantity: qty });
    }
  }
  return resolved;
}

export async function executeAgentTool(
  container: MedusaContainer,
  toolName: string,
  rawArgs: Record<string, unknown> = {},
  meta?: { protocol?: AgentCallLog["protocol"]; agentName?: string }
): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const protocol = meta?.protocol || "http";
  const agentName = meta?.agentName || "Agente externo";
  const settings = await getAgentHubSettings(container);

  const recordOk = async (summary: string, data: Record<string, unknown>) => {
    await logAgentCall(container, {
      protocol,
      tool_name: toolName,
      agent_name: agentName,
      status: "ok",
      summary,
    });
    return { ok: true, data: { ok: true, ...data } };
  };

  const recordErr = async (message: string) => {
    await logAgentCall(container, {
      protocol,
      tool_name: toolName,
      agent_name: agentName,
      status: "error",
      summary: message,
    });
    return { ok: false, data: { ok: false, message } };
  };

  try {
    switch (toolName) {
      case "search_products": {
        const products = await getRichCatalog(container, {
          query: rawArgs.query ? String(rawArgs.query) : undefined,
          category: rawArgs.category ? String(rawArgs.category) : undefined,
          maxPriceCop: rawArgs.max_price_cop
            ? Number(rawArgs.max_price_cop)
            : undefined,
          minPriceCop: rawArgs.min_price_cop
            ? Number(rawArgs.min_price_cop)
            : undefined,
          onlyDiscounted:
            rawArgs.only_discounted === true || rawArgs.only_discounted === "true",
          onlyInStock:
            rawArgs.only_in_stock === true || rawArgs.only_in_stock === "true",
        });
        return recordOk(`${products.length} joyas devueltas`, {
          count: products.length,
          products,
        });
      }

      case "get_product_details": {
        const id = String(
          rawArgs.identifier || rawArgs.id || rawArgs.handle || rawArgs.sku || ""
        );
        if (!id) return recordErr("Falta el parámetro 'identifier'.");
        const found = await findProductOrVariant(container, id);
        if (!found) return recordErr(`Producto no encontrado: ${id}`);
        return recordOk(`Ficha de ${found.product.title}`, {
          product: found.product,
          matched_variant: found.variant,
        });
      }

      case "check_inventory": {
        const id = String(rawArgs.identifier || rawArgs.sku || "");
        if (!id) return recordErr("Falta el parámetro 'identifier'.");
        const found = await findProductOrVariant(container, id);
        if (!found) return recordErr(`Producto no encontrado: ${id}`);
        const total = found.product.variants.reduce(
          (acc, v) => acc + v.inventory_qty,
          0
        );
        return recordOk(`${found.variant.sku}: ${found.variant.inventory_qty} uds`, {
          product_id: found.product.id,
          title: found.product.title,
          variant: found.variant,
          total_product_inventory: total,
          available: found.variant.inventory_qty > 0,
        });
      }

      case "get_price": {
        const id = String(rawArgs.identifier || rawArgs.sku || "");
        if (!id) return recordErr("Falta el parámetro 'identifier'.");
        const found = await findProductOrVariant(
          container,
          id,
          rawArgs.variant ? String(rawArgs.variant) : undefined
        );
        if (!found) return recordErr(`Producto no encontrado: ${id}`);
        return recordOk(
          `${found.product.title}: ${formatCop(found.variant.price_cop)}`,
          {
            product_title: found.product.title,
            sku: found.variant.sku,
            price_cop: found.variant.price_cop,
            price_formatted: formatCop(found.variant.price_cop),
            compare_at_price_cop: found.variant.compare_at_price_cop,
            discount_pct: found.variant.discount_pct,
          }
        );
      }

      case "get_shipping_zones": {
        const zones = await listShippingZones(container, true);
        return recordOk(`${zones.length} zonas activas`, { zones });
      }

      case "get_store_features": {
        const summary = await getLiveAgentFeaturesSummary(container);
        return recordOk("Características sincronizadas", { ...summary });
      }

      case "create_cart": {
        const items = await resolveCartItemsInput(
          container,
          Array.isArray(rawArgs.items)
            ? (rawArgs.items as Record<string, unknown>[])
            : []
        );
        const cart = await createAndPopulateCart(
          container,
          items,
          rawArgs.email ? String(rawArgs.email) : undefined
        );
        return recordOk(`Carrito creado (${cart?.id})`, { cart });
      }

      case "add_to_cart": {
        const rawList = Array.isArray(rawArgs.items)
          ? (rawArgs.items as Record<string, unknown>[])
          : [rawArgs];
        const items = await resolveCartItemsInput(container, rawList);
        if (!items.length) {
          return recordErr(
            "No se identificó ninguna variante válida (envía variant_id, sku o identifier)."
          );
        }
        const cartId = rawArgs.cart_id ? String(rawArgs.cart_id) : "";
        const cart = cartId
          ? await addItemsToCart(container, cartId, items)
          : await createAndPopulateCart(container, items);
        return recordOk(`Agregado al carrito (${cart?.id})`, { cart });
      }

      case "apply_promotion": {
        const cartId = String(rawArgs.cart_id || "");
        const code = String(rawArgs.code || "");
        if (!cartId || !code) {
          return recordErr("Faltan cart_id y code.");
        }
        const cart = await applyOrRemoveCartPromotion(
          container,
          cartId,
          code,
          rawArgs.action === "remove" ? "remove" : "add"
        );
        return recordOk(`Cupón ${code} procesado`, { cart });
      }

      case "get_cart_upsell": {
        const cartId = String(rawArgs.cart_id || "");
        if (!cartId) return recordErr("Falta cart_id.");
        const upsell = await getCartUpsellWithMeta(container, cartId);
        return recordOk(`Upsell (${upsell.mode_used})`, { ...upsell });
      }

      case "generate_bold_link": {
        const cartId = String(rawArgs.cart_id || "");
        if (!cartId) return recordErr("Falta cart_id.");
        const result = await createBoldPaymentLinkForCart(
          container,
          cartId,
          rawArgs.description ? String(rawArgs.description) : undefined,
          {
            paymentMode:
              rawArgs.payment_mode === "cod_advance" ? "cod_advance" : "prepaid",
            advancePercent: rawArgs.advance_percent
              ? Number(rawArgs.advance_percent)
              : undefined,
          }
        );
        return recordOk("Enlace Bold generado", result as Record<string, unknown>);
      }

      case "generate_checkout": {
        const cartId = String(rawArgs.cart_id || "");
        if (!cartId) return recordErr("Falta cart_id.");
        const wantComplete =
          rawArgs.complete_order === true && settings.allow_checkout_completion;
        const result = await prepareCheckoutForCart(container, {
          cartId,
          email: rawArgs.email ? String(rawArgs.email) : undefined,
          firstName: rawArgs.first_name ? String(rawArgs.first_name) : undefined,
          lastName: rawArgs.last_name ? String(rawArgs.last_name) : undefined,
          phone: rawArgs.phone ? String(rawArgs.phone) : undefined,
          city: rawArgs.city ? String(rawArgs.city) : undefined,
          address1: rawArgs.address_1 ? String(rawArgs.address_1) : undefined,
          paymentMode: rawArgs.payment_mode as
            | "prepaid"
            | "cod_full"
            | "cod_advance"
            | undefined,
          advancePercent: rawArgs.advance_percent
            ? Number(rawArgs.advance_percent)
            : undefined,
          completeOrder: wantComplete,
          gatewayUsed:
            rawArgs.payment_mode === "cod_full"
              ? "contra_entrega_100"
              : rawArgs.payment_mode === "cod_advance"
                ? "contra_entrega_anticipo"
                : `${protocol}_agent`,
        });
        return recordOk(
          wantComplete ? "Pedido completado por agente" : "Enlace de checkout generado",
          { test_environment: true, ...result }
        );
      }

      case "get_order_status": {
        const id = String(
          rawArgs.identifier || rawArgs.order_id || rawArgs.display_id || rawArgs.email || ""
        );
        if (!id) return recordErr("Falta identifier del pedido.");
        const order = await getOrderSummary(container, id);
        if (!order) return recordErr(`Pedido no encontrado: ${id}`);
        return recordOk(`Pedido #${order.display_id} (${order.status})`, { order });
      }

      case "create_lead": {
        if (!settings.allow_lead_capture) {
          return recordErr("La captura de leads está desactivada en la configuración de agentes.");
        }
        const lead = (await createCommercialLead(container, {
          name: rawArgs.name ? String(rawArgs.name) : "Prospecto Agente Externo",
          phone: rawArgs.phone ? String(rawArgs.phone) : undefined,
          email: rawArgs.email ? String(rawArgs.email) : undefined,
          interest: rawArgs.interest ? String(rawArgs.interest) : undefined,
          source: rawArgs.source ? String(rawArgs.source) : `${protocol}_agent`,
          cart_id: rawArgs.cart_id ? String(rawArgs.cart_id) : undefined,
        })) as Record<string, unknown>;
        return recordOk(
          `Lead guardado (${String(lead?.name || rawArgs.name || "Prospecto")})`,
          { lead }
        );
      }

      default:
        return recordErr(`Herramienta desconocida: ${toolName}`);
    }
  } catch (err) {
    return recordErr(
      err instanceof Error ? err.message : "Error ejecutando herramienta de agente."
    );
  }
}

export function buildOpenApiSpec(baseUrl: string) {
  const paths: Record<string, unknown> = {
    "/agent/invoke": {
      post: {
        operationId: "invokeAuraAgentTool",
        summary: "Ejecuta cualquier herramienta comercial de Aura Jewelry por HTTP",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["tool"],
                properties: {
                  tool: {
                    type: "string",
                    enum: AURA_AGENT_TOOLS.map((t) => t.name),
                  },
                  agent_name: { type: "string" },
                  arguments: { type: "object" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Resultado de la herramienta ejecutada",
          },
        },
      },
    },
  };

  for (const t of AURA_AGENT_TOOLS) {
    paths[t.http_path] = {
      post: {
        operationId: t.name,
        summary: t.description,
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: t.inputSchema,
            },
          },
        },
        responses: {
          "200": {
            description: `Respuesta JSON de ${t.name}`,
          },
        },
      },
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Aura Jewelry Universal Agent Commerce API",
      version: "1.0.0",
      description:
        "API abierta para que cualquier agente de IA (ChatGPT Custom GPTs, Lety.ai, n8n, LangChain, WhatsApp Bots) consulte el catálogo, verifique inventario, calcule envíos, cree carritos y complete ventas.",
    },
    servers: [{ url: baseUrl, description: "Servidor Medusa Ecommerce" }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description:
            "Opcional en modo demostración abierto; obligatorio si desactivas Acceso Abierto en /admin.",
        },
      },
    },
    paths,
  };
}
