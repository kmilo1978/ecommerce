# Reporte de Pruebas Funcionales - Aura Jewelry

## 1. Pruebas automatizadas de extremo a extremo (`scripts/e2e_test.py`)

Ejecutadas tras la última edición de backend (`2026-12-14`, salida registrada en `data/e2e_report.json`):

| # | Verificación | Resultado | Evidencia observada |
| :--- | :--- | :--- | :--- |
| 1 | Productos en Medusa | PASS | `20` productos publicados vía `GET /store/aura-catalog` |
| 2 | Categorías válidas | PASS | `Pulseras`, `Pendientes`, `Collares` |
| 3 | Precios en COP | PASS | Conversión activa (ej. `Pulsera Ancla en Cuero = 220000 COP`) |
| 4 | Imágenes WebP 1024x1024 | PASS | HTTP `200` en backend `/static-products/*` y storefront `/images/products/*` |
| 5 | Variantes seleccionables | PASS | Productos multivariante activos (ej. Azul/Negro, Dorado/Plateado) |
| 6, 10, 11 | Edición reflejada en tienda y agente | PASS | `PATCH /admin-demo/products/:id` reflejado al instante en `get_price` y `check_inventory` |
| 7 | Carrito con múltiples piezas | PASS | `create_cart` + `add_to_cart` con `2` productos |
| 8, 9 | Checkout y pedido de prueba | PASS | `generate_checkout` con `pp_system_default` generó pedido `#3` |
| 11b | Simulador WhatsApp real | PASS | Búsqueda (`4` resultados), `3` fotos `AURA-001` exactas y consulta de pedido `#3` |
| 12 | Exportación Excel/CSV y rutas Next.js | PASS | `.xlsx`, `.csv` y las `8` rutas principales devolvieron HTTP `200` |

## 2. Verificación interactiva en navegador (Escritorio `1280x800` y Móvil `390x844`)

- **Inicio (`/`):** 17 imágenes cargadas (`zeroSizedImgs: []`), 3 categorías visibles, promociones en COP hidratadas, 0 errores de consola y 0 fallos de red.
- **Catálogo (`/catalogo`):** Filtro por `Pulseras` (`5` resultados) y búsqueda `"Chakras"` (`1` resultado: `Pulsera 7 Chakras`).
- **Producto (`/productos/chain-bracelet`):** Cambio de variante `Azul` -> `Negro` actualizó SKU (`AURA-CHAINB-BLA-12`) y stock (`9` uds.); cambio entre las 3 vistas (`main`, `lifestyle`, `detail`); clic en `Agregar al carrito` aumentó el contador del encabezado de `0` a `1`.
- **Simulador WhatsApp (`/whatsapp`):** Escenario rápido `"Busco una pulsera"` devolvió 4 piezas reales en COP; tras corregir el selector explícito en `aura-commerce.ts`, `"Muéstrame fotografías de la Pulsera 7 Chakras"` devuelve las 3 vistas `AURA-001`.
- **Panel Admin (`/admin`):** Cargó tabla de 20 piezas / 23 SKUs, pestaña de pedidos y leads, historial de conversaciones WhatsApp e importador CSV / sincronización Google Sheets.
- **Responsive móvil (`390x844`):** `scrollWidth <= innerWidth` (sin desbordamiento horizontal); botón `Menú` abrió el `<dialog>` nativo con los enlaces de navegación y botón `Cerrar` lo cerró correctamente.
