import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";

  const tools = [
    {
      name: "search_products",
      method: "POST",
      url: `${baseUrl}/agent/tools/search_products`,
      description:
        "Busca joyas en el catálogo real de Aura Jewelry por nombre, categoría (pulseras, collares, pendientes), material o presupuesto máximo en COP.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Palabra clave o tipo de joya" },
          category: { type: "string", description: "pulseras | collares | pendientes" },
          max_price_cop: { type: "number", description: "Presupuesto máximo en COP" },
          only_discounted: { type: "boolean", description: "Filtrar solo ofertas demo" },
        },
      },
    },
    {
      name: "get_product_details",
      method: "POST",
      url: `${baseUrl}/agent/tools/get_product_details`,
      description:
        "Obtiene ficha completa, fotografías WebP, materiales, variantes y precios COP de un producto por ID, handle, SKU o nombre.",
      parameters: {
        type: "object",
        required: ["identifier"],
        properties: {
          identifier: { type: "string", description: "ID, handle, SKU o título" },
        },
      },
    },
    {
      name: "check_inventory",
      method: "POST",
      url: `${baseUrl}/agent/tools/check_inventory`,
      description:
        "Verifica el inventario disponible (datos simulados de demostración) de un SKU o producto en Medusa.",
      parameters: {
        type: "object",
        required: ["identifier"],
        properties: {
          identifier: { type: "string", description: "SKU, variant_id o nombre" },
        },
      },
    },
    {
      name: "get_price",
      method: "POST",
      url: `${baseUrl}/agent/tools/get_price`,
      description:
        "Consulta precio actual en COP, precio anterior y porcentaje de descuento de una variante o producto.",
      parameters: {
        type: "object",
        required: ["identifier"],
        properties: {
          identifier: { type: "string", description: "SKU, variant_id o nombre" },
          variant: { type: "string", description: "Color o variante opcional" },
        },
      },
    },
    {
      name: "create_cart",
      method: "POST",
      url: `${baseUrl}/agent/tools/create_cart`,
      description:
        "Crea un carrito de compras transaccional en Medusa en moneda COP para la región Colombia.",
      parameters: {
        type: "object",
        properties: {
          email: { type: "string", description: "Correo opcional del cliente" },
          items: {
            type: "array",
            items: {
              type: "object",
              properties: {
                variant_id: { type: "string" },
                sku: { type: "string" },
                quantity: { type: "number" },
              },
            },
          },
        },
      },
    },
    {
      name: "add_to_cart",
      method: "POST",
      url: `${baseUrl}/agent/tools/add_to_cart`,
      description:
        "Agrega una o varias variantes por variant_id o SKU a un carrito existente de Medusa.",
      parameters: {
        type: "object",
        required: ["cart_id"],
        properties: {
          cart_id: { type: "string" },
          variant_id: { type: "string" },
          sku: { type: "string" },
          quantity: { type: "number", default: 1 },
        },
      },
    },
    {
      name: "get_store_features",
      method: "POST",
      url: `${baseUrl}/agent/tools/get_store_features`,
      description:
        "Consulta en tiempo real las características activas en el Panel Administrativo: Pago Contra Entrega (100% o anticipo %), pasarela Bold Colombia, cupones activos, reglas de upsell y prompt sincronizado.",
      parameters: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "get_cart_upsell",
      method: "POST",
      url: `${baseUrl}/agent/tools/get_cart_upsell`,
      description:
        "Obtiene recomendaciones de upsell para un carrito respetando el modo Manual o Automático por categoría configurado en el Panel Admin.",
      parameters: {
        type: "object",
        required: ["cart_id"],
        properties: {
          cart_id: { type: "string" },
        },
      },
    },
    {
      name: "generate_bold_link",
      method: "POST",
      url: `${baseUrl}/agent/tools/generate_bold_link`,
      description:
        "Genera un enlace oficial de pagos Bold Colombia para el 100% del carrito o solo para el % de anticipo contra entrega cuando Bold está activo en el Panel Admin.",
      parameters: {
        type: "object",
        required: ["cart_id"],
        properties: {
          cart_id: { type: "string" },
          payment_mode: {
            type: "string",
            enum: ["prepaid", "cod_advance"],
            description: "prepaid (100%) o cod_advance (anticipo %)",
          },
          advance_percent: { type: "number" },
          description: { type: "string" },
        },
      },
    },
    {
      name: "generate_checkout",
      method: "POST",
      url: `${baseUrl}/agent/tools/generate_checkout`,
      description:
        "Prepara envío y registra el pago (completo, Contra Entrega 100% o Contra Entrega con anticipo %) devolviendo enlace de checkout o completando el pedido.",
      parameters: {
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
          complete_order: { type: "boolean", default: false },
        },
      },
    },
    {
      name: "get_order_status",
      method: "POST",
      url: `${baseUrl}/agent/tools/get_order_status`,
      description:
        "Consulta el estado, ítems y total en COP de un pedido por ID de Medusa, número visible (#) o correo.",
      parameters: {
        type: "object",
        required: ["identifier"],
        properties: {
          identifier: { type: "string" },
        },
      },
    },
    {
      name: "create_lead",
      method: "POST",
      url: `${baseUrl}/agent/tools/create_lead`,
      description:
        "Registra información comercial de un cliente interesado desde WhatsApp o Lety.ai en PostgreSQL.",
      parameters: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string" },
          phone: { type: "string" },
          email: { type: "string" },
          interest: { type: "string" },
          cart_id: { type: "string" },
        },
      },
    },
    {
      name: "apply_promotion",
      method: "POST",
      url: `${baseUrl}/agent/tools/apply_promotion`,
      description:
        "Aplica o remueve un código promocional creado en el panel administrativo sobre un carrito de Medusa.",
      parameters: {
        type: "object",
        required: ["cart_id", "code"],
        properties: {
          cart_id: { type: "string" },
          code: { type: "string" },
          action: { type: "string", enum: ["add", "remove"] },
        },
      },
    },
  ];

  return res.json({
    platform: "Lety.ai Custom HTTP Tools (Compatible)",
    note:
      "Basado en la arquitectura oficial de herramientas HTTP en snake_case de Lety.ai. Importa cada endpoint en el panel de Lety.ai.",
    tools,
  });
}
