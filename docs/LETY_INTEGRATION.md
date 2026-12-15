# Integración Comercial con Lety.ai y WhatsApp

## Arquitectura verificada
Según la documentación pública y arquitectura oficial de **Lety.ai** (plataforma de agentes multicanal para WhatsApp, Web, Instagram y SMS), los agentes se conectan a sistemas externos mediante:
1. **Custom HTTP Tools (herramientas HTTP personalizadas en `snake_case`)** configuradas en el panel de Lety.ai con URL de endpoint, método (`GET` / `POST`), descripción y parámetros JSON.
2. **Model Context Protocol (MCP)** o webhooks intermedios (por ejemplo vía n8n o API directa).

Para no depender de endpoints no verificados ni credenciales privadas del panel de Lety.ai, Aura Jewelry expone una **API intermedia estándar y autodescriptiva** en Medusa.js.

## Descubrimiento automático de herramientas
- Endpoint de esquema: `GET http://localhost:9000/agent/tools-schema`

## Herramientas disponibles (`snake_case`)

| Herramienta | Método | Endpoint | Propósito |
| :--- | :--- | :--- | :--- |
| `search_products` | `GET` / `POST` | `/agent/tools/search_products` | Buscar por texto, categoría, presupuesto máximo en COP o descuentos demo |
| `get_product_details` | `GET` / `POST` | `/agent/tools/get_product_details` | Obtener ficha completa, 3 fotografías WebP, materiales y variantes |
| `check_inventory` | `GET` / `POST` | `/agent/tools/check_inventory` | Consultar existencias simuladas reales en Medusa Inventory Module |
| `get_price` | `GET` / `POST` | `/agent/tools/get_price` | Consultar precio COP, precio anterior y porcentaje de descuento |
| `create_cart` | `POST` | `/agent/tools/create_cart` | Crear carrito en región Colombia (`cop`) |
| `add_to_cart` | `POST` | `/agent/tools/add_to_cart` | Agregar una o múltiples variantes por `variant_id` o `sku` |
| `generate_checkout` | `POST` | `/agent/tools/generate_checkout` | Preparar envío + sesión `pp_system_default`, retornar enlace o emitir pedido |
| `get_order_status` | `GET` / `POST` | `/agent/tools/get_order_status` | Consultar estado e ítems de un pedido por `display_id`, `id` o `email` |
| `create_lead` | `GET` / `POST` | `/agent/tools/create_lead` | Registrar prospectos comerciales en PostgreSQL (`aura_leads`) |

## Conexión a un número real de WhatsApp
La conexión con un número real de WhatsApp permanece deshabilitada por seguridad hasta disponer de credenciales autorizadas en Lety.ai o Meta WhatsApp Cloud API. Mientras tanto, el simulador (`/whatsapp`) utiliza exactamente la misma lógica sobre PostgreSQL y Medusa.
