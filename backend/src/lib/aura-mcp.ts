import crypto from "crypto";
import { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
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
  {
    name: "list_categories",
    http_path: "/agent/tools/list_categories",
    description:
      "Lista las categorías activas del catálogo con el número de productos disponibles en cada una.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "browse_catalog",
    http_path: "/agent/tools/browse_catalog",
    description:
      "Navega el catálogo de forma paginada por categoría, ordenamiento y disponibilidad en stock.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Handle o nombre de categoría opcional" },
        page: { type: "number", description: "Página (por defecto 1)" },
        limit: { type: "number", description: "Resultados por página (por defecto 6, máx 24)" },
        sort: { type: "string", description: "price_asc | price_desc | discount_desc" },
        only_in_stock: { type: "boolean", description: "Solo productos con stock disponible" },
      },
    },
  },
  {
    name: "compare_products",
    http_path: "/agent/tools/compare_products",
    description:
      "Compara de 2 a 4 productos verificados lado a lado (precio COP, descuento, stock, categoría y atributos).",
    inputSchema: {
      type: "object",
      required: ["identifiers"],
      properties: {
        identifiers: {
          type: "array",
          items: { type: "string" },
          description: "Lista de IDs, SKUs, handles o nombres a comparar (2 a 4)",
        },
      },
    },
  },
  {
    name: "get_cart",
    http_path: "/agent/tools/get_cart",
    description:
      "Obtiene el contenido actual de un carrito (artículos, cantidades, subtotal, descuento y total en COP).",
    inputSchema: {
      type: "object",
      required: ["cart_id"],
      properties: {
        cart_id: { type: "string", description: "ID del carrito" },
      },
    },
  },
  {
    name: "update_cart_item",
    http_path: "/agent/tools/update_cart_item",
    description:
      "Actualiza la cantidad de una línea existente en el carrito (si quantity <= 0 la elimina).",
    inputSchema: {
      type: "object",
      required: ["cart_id", "line_item_id", "quantity"],
      properties: {
        cart_id: { type: "string" },
        line_item_id: { type: "string" },
        quantity: { type: "number" },
      },
    },
  },
  {
    name: "remove_cart_item",
    http_path: "/agent/tools/remove_cart_item",
    description:
      "Elimina un artículo específico del carrito de compras.",
    inputSchema: {
      type: "object",
      required: ["cart_id", "line_item_id"],
      properties: {
        cart_id: { type: "string" },
        line_item_id: { type: "string" },
      },
    },
  },
  {
    name: "quote_shipping",
    http_path: "/agent/tools/quote_shipping",
    description:
      "Cotiza el costo de envío en COP y días estimados según ciudad/zona y subtotal del pedido.",
    inputSchema: {
      type: "object",
      properties: {
        city: { type: "string", description: "Ciudad de destino (ej. Bogotá, Medellín, Cali)" },
        subtotal_cop: { type: "number", description: "Subtotal del carrito en COP para evaluar envío gratis" },
      },
    },
  },
  {
    name: "get_payment_status",
    http_path: "/agent/tools/get_payment_status",
    description:
      "Consulta el estado de pago verificable de un pedido exigiendo correo de titularidad.",
    inputSchema: {
      type: "object",
      required: ["order_id", "verification_email"],
      properties: {
        order_id: { type: "string", description: "ID o display_id del pedido" },
        verification_email: { type: "string", description: "Correo del comprador para verificar titularidad" },
      },
    },
  },
  {
    name: "get_product_alternatives",
    http_path: "/agent/tools/get_product_alternatives",
    description:
      "Sugiere hasta 4 alternativas similares disponibles en stock según categoría y presupuesto.",
    inputSchema: {
      type: "object",
      required: ["identifier"],
      properties: {
        identifier: { type: "string", description: "ID, SKU, handle o nombre del producto base" },
        max_price_cop: { type: "number", description: "Presupuesto máximo opcional en COP" },
        limit: { type: "number", description: "Cantidad máxima de alternativas (por defecto 3)" },
      },
    },
  },
  {
    name: "calculate_wholesale_price",
    http_path: "/agent/tools/calculate_wholesale_price",
    description:
      "Calcula el precio unitario, total y ahorro por volumen/mayorista para un producto y cantidad dada.",
    inputSchema: {
      type: "object",
      required: ["quantity"],
      properties: {
        identifier: { type: "string", description: "ID, SKU, handle o nombre del producto" },
        unit_price_cop: { type: "number", description: "Precio unitario base opcional en COP si no se envía identifier" },
        quantity: { type: "number", description: "Cantidad solicitada por el cliente" },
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
          rawArgs.identifier || rawArgs.order_id || rawArgs.display_id || ""
        ).trim();
        const verificationEmail = String(
          rawArgs.verification_email || rawArgs.email || ""
        )
          .trim()
          .toLowerCase();
        if (!id || !verificationEmail) {
          return recordErr(
            "Faltan identifier y verification_email para verificar titularidad del pedido."
          );
        }
        const order = await getOrderSummary(container, id);
        if (!order) return recordErr(`Pedido no encontrado: ${id}`);
        const orderEmail = String((order as { email?: string }).email || "")
          .trim()
          .toLowerCase();
        if (orderEmail && orderEmail !== verificationEmail) {
          return recordErr("Los datos de verificación no coinciden con el titular del pedido.");
        }
        return recordOk(`Pedido #${order.display_id} (${order.status})`, {
          order: {
            id: order.id,
            display_id: order.display_id,
            status: order.status,
            total: order.total,
            created_at: order.created_at,
          },
        });
      }

      case "list_categories": {
        const products = await getRichCatalog(container);
        const catMap = new Map<string, { name: string; handle: string; product_count: number }>();
        for (const p of products) {
          const handle = p.category_handle || "general";
          const name = p.category || "General";
          const existing = catMap.get(handle);
          if (existing) {
            existing.product_count += 1;
          } else {
            catMap.set(handle, { name, handle, product_count: 1 });
          }
        }
        const categories = Array.from(catMap.values());
        return recordOk(`${categories.length} categorías activas`, {
          count: categories.length,
          categories,
        });
      }

      case "browse_catalog": {
        const page = Math.max(1, Number(rawArgs.page) || 1);
        const limit = Math.min(24, Math.max(1, Number(rawArgs.limit) || 6));
        const catFilter = String(rawArgs.category || "").trim().toLowerCase();
        const onlyInStock = Boolean(rawArgs.only_in_stock);
        const sort = String(rawArgs.sort || "").trim();

        let list = [...(await getRichCatalog(container))];
        if (catFilter) {
          list = list.filter(
            (p) =>
              p.category_handle.toLowerCase() === catFilter ||
              p.category.toLowerCase().includes(catFilter)
          );
        }
        if (onlyInStock) {
          list = list.filter((p) => p.total_inventory > 0);
        }
        if (sort === "price_asc") {
          list.sort((a, b) => a.min_price_cop - b.min_price_cop);
        } else if (sort === "price_desc") {
          list.sort((a, b) => b.min_price_cop - a.min_price_cop);
        } else if (sort === "discount_desc") {
          list.sort((a, b) => b.max_discount_pct - a.max_discount_pct);
        }

        const total = list.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const start = (page - 1) * limit;
        const products = list.slice(start, start + limit).map((p) => ({
          id: p.id,
          handle: p.handle,
          sku: p.base_sku,
          title: p.title,
          category: p.category,
          price_cop: p.min_price_cop,
          price_formatted: formatCop(p.min_price_cop),
          discount_pct: p.max_discount_pct,
          total_inventory: p.total_inventory,
          thumbnail: p.thumbnail,
        }));

        return recordOk(`Catálogo pág. ${page}/${totalPages} (${products.length} de ${total})`, {
          page,
          limit,
          total,
          total_pages: totalPages,
          products,
        });
      }

      case "compare_products": {
        const ids = Array.isArray(rawArgs.identifiers)
          ? rawArgs.identifiers.map((x) => String(x || "").trim()).filter(Boolean).slice(0, 4)
          : [];
        if (ids.length < 2) {
          return recordErr("Envía entre 2 y 4 identificadores en 'identifiers' para comparar.");
        }
        const compared: Record<string, unknown>[] = [];
        for (const ident of ids) {
          const found = await findProductOrVariant(container, ident);
          if (found?.product) {
            const p = found.product;
            compared.push({
              id: p.id,
              sku: p.base_sku,
              title: p.title,
              category: p.category,
              material: p.material,
              price_cop: p.min_price_cop,
              price_formatted: formatCop(p.min_price_cop),
              discount_pct: p.max_discount_pct,
              total_inventory: p.total_inventory,
              variants_count: p.variants.length,
              thumbnail: p.thumbnail,
            });
          }
        }
        return recordOk(`Comparados ${compared.length} productos`, {
          count: compared.length,
          products: compared,
        });
      }

      case "get_cart": {
        const cartId = String(rawArgs.cart_id || "").trim();
        if (!cartId) return recordErr("Falta cart_id.");
        const cartModule = container.resolve(Modules.CART) as {
          retrieveCart: (id: string, cfg?: Record<string, unknown>) => Promise<Record<string, unknown>>;
        };
        const cart = await cartModule.retrieveCart(cartId, {
          relations: ["items", "shipping_methods", "promotions"],
        });
        return recordOk(`Carrito ${cartId} consultado`, { cart });
      }

      case "update_cart_item": {
        const cartId = String(rawArgs.cart_id || "").trim();
        const lineItemId = String(rawArgs.line_item_id || "").trim();
        const quantity = Number(rawArgs.quantity);
        if (!cartId || !lineItemId || !Number.isFinite(quantity)) {
          return recordErr("Faltan cart_id, line_item_id o quantity válido.");
        }
        const cartModule = container.resolve(Modules.CART) as {
          updateLineItems: (id: string, data: Record<string, unknown>) => Promise<unknown>;
          deleteLineItems: (ids: string[]) => Promise<unknown>;
          retrieveCart: (id: string, cfg?: Record<string, unknown>) => Promise<Record<string, unknown>>;
        };
        if (quantity <= 0) {
          await cartModule.deleteLineItems([lineItemId]);
        } else {
          await cartModule.updateLineItems(lineItemId, { quantity: Math.floor(quantity) });
        }
        const cart = await cartModule.retrieveCart(cartId, {
          relations: ["items", "shipping_methods", "promotions"],
        });
        return recordOk(`Línea actualizada en carrito ${cartId}`, { cart });
      }

      case "remove_cart_item": {
        const cartId = String(rawArgs.cart_id || "").trim();
        const lineItemId = String(rawArgs.line_item_id || "").trim();
        if (!cartId || !lineItemId) {
          return recordErr("Faltan cart_id y line_item_id.");
        }
        const cartModule = container.resolve(Modules.CART) as {
          deleteLineItems: (ids: string[]) => Promise<unknown>;
          retrieveCart: (id: string, cfg?: Record<string, unknown>) => Promise<Record<string, unknown>>;
        };
        await cartModule.deleteLineItems([lineItemId]);
        const cart = await cartModule.retrieveCart(cartId, {
          relations: ["items", "shipping_methods", "promotions"],
        });
        return recordOk(`Artículo eliminado del carrito ${cartId}`, { cart });
      }

      case "quote_shipping": {
        const city = String(rawArgs.city || "").trim().toLowerCase();
        const subtotal = Math.max(0, Number(rawArgs.subtotal_cop) || 0);
        const zones = await listShippingZones(container);
        const matched =
          zones.find((z) => {
            const cities = String((z as { cities?: string }).cities || "").toLowerCase();
            const name = String((z as { name?: string }).name || "").toLowerCase();
            return city && (cities.includes(city) || name.includes(city));
          }) || zones[0];
        if (!matched) {
          return recordOk("Sin zonas configuradas", { city, shipping_cop: 0, free_shipping: false });
        }
        const rate = Number((matched as { rate_cop?: number }).rate_cop || 0);
        const freeMin = Number(
          (matched as { free_above_cop?: number; free_shipping_min_cop?: number }).free_above_cop ??
            (matched as { free_shipping_min_cop?: number }).free_shipping_min_cop ??
            0
        );
        const isFree = freeMin > 0 && subtotal >= freeMin;
        return recordOk(`Cotización envío ${city || "nacional"}`, {
          zone: matched,
          city: city || "nacional",
          subtotal_cop: subtotal,
          shipping_cop: isFree ? 0 : rate,
          shipping_formatted: formatCop(isFree ? 0 : rate),
          free_shipping: isFree,
          free_above_cop: freeMin,
        });
      }

      case "get_payment_status": {
        const id = String(rawArgs.order_id || rawArgs.identifier || "").trim();
        const verificationEmail = String(rawArgs.verification_email || "").trim().toLowerCase();
        if (!id || !verificationEmail) {
          return recordErr("Debes indicar order_id y verification_email.");
        }
        const order = await getOrderSummary(container, id);
        if (!order) return recordErr(`Pedido no encontrado: ${id}`);
        const orderEmail = String((order as { email?: string }).email || "").trim().toLowerCase();
        if (orderEmail && orderEmail !== verificationEmail) {
          return recordErr("No autorizado para consultar el pago de este pedido.");
        }
        return recordOk(`Estado de pago pedido #${order.display_id}`, {
          order_id: order.id,
          display_id: order.display_id,
          order_status: order.status,
          payment_status: (order as { payment_status?: string }).payment_status || "pending",
          total_cop: order.total,
          total_formatted: formatCop(order.total),
        });
      }

      case "get_product_alternatives": {
        const ident = String(rawArgs.identifier || "").trim();
        if (!ident) return recordErr("Falta identifier.");
        const limit = Math.min(6, Math.max(1, Number(rawArgs.limit) || 3));
        const maxPrice = rawArgs.max_price_cop ? Number(rawArgs.max_price_cop) : null;
        const found = await findProductOrVariant(container, ident);
        const allProducts = await getRichCatalog(container);
        const base = found?.product;
        const candidates = allProducts
          .filter((p) => (!base || p.id !== base.id) && p.total_inventory > 0)
          .filter((p) => !base || p.category_handle === base.category_handle)
          .filter((p) => !maxPrice || p.min_price_cop <= maxPrice)
          .sort((a, b) => {
            if (!base) return a.min_price_cop - b.min_price_cop;
            return (
              Math.abs(a.min_price_cop - base.min_price_cop) -
              Math.abs(b.min_price_cop - base.min_price_cop)
            );
          })
          .slice(0, limit)
          .map((p) => ({
            id: p.id,
            sku: p.base_sku,
            title: p.title,
            category: p.category,
            price_cop: p.min_price_cop,
            price_formatted: formatCop(p.min_price_cop),
            total_inventory: p.total_inventory,
            thumbnail: p.thumbnail,
          }));
        return recordOk(`${candidates.length} alternativas encontradas`, {
          base_product: base ? { id: base.id, title: base.title } : null,
          alternatives: candidates,
        });
      }

      case "calculate_wholesale_price": {
        const qty = Math.max(1, Math.floor(Number(rawArgs.quantity) || 1));
        let baseUnit = Number(rawArgs.unit_price_cop || 0);
        let productTitle = "";
        if (rawArgs.identifier) {
          const found = await findProductOrVariant(container, String(rawArgs.identifier));
          if (found?.variant) {
            baseUnit = found.variant.price_cop;
            productTitle = found.product.title;
          }
        }
        if (baseUnit <= 0) {
          return recordErr("Debes indicar un 'identifier' válido o 'unit_price_cop' > 0.");
        }
        const tiers = [
          { label: "Detal", min_qty: 1, discount_pct: 0 },
          { label: "Pack x3+", min_qty: 3, discount_pct: 10 },
          { label: "Mayorista x6+", min_qty: 6, discount_pct: 18 },
          { label: "Distribuidor x12+", min_qty: 12, discount_pct: 25 },
        ];
        const active = [...tiers].reverse().find((t) => qty >= t.min_qty) || tiers[0];
        const next = tiers.find((t) => t.min_qty > qty) || null;
        const unitPriceCop = Math.round(baseUnit * (1 - active.discount_pct / 100));
        const baseTotalCop = baseUnit * qty;
        const totalCop = unitPriceCop * qty;
        const savingsCop = Math.max(0, baseTotalCop - totalCop);
        return recordOk(`Precio mayorista (${active.label}: -${active.discount_pct}%)`, {
          product: productTitle || null,
          quantity: qty,
          tier: active.label,
          discount_pct: active.discount_pct,
          base_unit_price_cop: baseUnit,
          unit_price_cop: unitPriceCop,
          unit_price_formatted: formatCop(unitPriceCop),
          total_cop: totalCop,
          total_formatted: formatCop(totalCop),
          savings_cop: savingsCop,
          savings_formatted: formatCop(savingsCop),
          units_to_next_tier: next ? next.min_qty - qty : 0,
          next_tier: next,
        });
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
