# MANIFIESTO DEL PROYECTO — Plataforma Ecommerce + PDF + WhatsApp + Lety.ai

> **Visión:** *Sube tu catálogo en PDF, Excel o CSV y conviértelo en una tienda web móvil que vende por WhatsApp las 24 horas, asistida por inteligencia artificial (Lety.ai).*

**Última actualización:** 29 de diciembre de 2026  
**Repositorio:** `https://github.com/kmilo1978/ecommerce`  
**Ramas:**
- `main` → **Plantilla madre limpia** (genérica para cualquier negocio/producto).
- `demo-blue-bloom` → **Piloto / Demo real** (216 perfumes, 216 fotos, 3 portadas, logo Blue Bloom).

---

## 1. Reglas de oro (no negociables)

1. **Un solo lugar por función:** nada duplicado entre configuración inicial, gestión diaria, menú ni footer.
2. **Genérico para cualquier negocio:** el código base no debe depender de perfumería, joyería ni ningún sector fijo.
3. **Fuente de verdad única:** Medusa.js + PostgreSQL controlan precios, SKU, stock, promociones, totales y pedidos. Lety.ai **nunca** inventa precios ni stock.
4. **No inventar datos faltantes:** si un PDF o CSV no trae precio o stock, se marca como `pendiente / borrador` para revisión humana.
5. **Seguridad antes de producción:** no exponer la tienda ni las rutas de agente a compradores reales hasta cerrar todos los puntos `P0` de seguridad.
6. **Aislamiento de proyectos:** el puerto `9000` pertenece a otro proyecto local. El backend propio de esta plataforma debe correr en **`9001`** con base PostgreSQL independiente (`blue_bloom`).

---

## 2. Lo que ya está construido (en `demo-blue-bloom`)

- [x] Repositorio clonado y rama `demo-blue-bloom` subida a GitHub (`2472a01`).
- [x] Extracción de **216 perfumes**, **216 fotos reales**, **3 portadas** y **acordes olfativos** desde los 3 PDFs de Blue Bloom.
- [x] Catálogo web navegable (`localhost:8005`) con filtros dinámicos por categoría, buscador, lupa de zoom y carrito local funcional.
- [x] Panel administrativo (`/admin`) separado en 3 bloques claros:
  - `1. Marca y Configuración` (4 pasos: Marca/Logo/Colores + Subcuentas · Tipografías en vivo · Pagos/Envíos/Políticas/5 Logos · 5 Redes/Píxeles/Burbuja IA/Composio).
  - `2. Catálogo` (Subida masiva Bulk Import + Productos/Variantes + Inventario + Pedidos + Devoluciones).
  - `3. Marketing y Ventas` (Promociones + Ofertas Flash + Upsell dinámico + Carritos abandonados + Reseñas).
- [x] Página `/politicas` sincronizada con el Paso 3 y `/faq` sincronizada con el catálogo.
- [x] Footer con 5 iconos circulares SVG reales de redes sociales y franja de hasta 5 logos de respaldo.
- [x] Burbuja flotante circular SVG configurable y tarjeta nativa de Composio.
- [x] Integración local de `Bulk Import` CSV que actualiza `blue_bloom_catalog.json`.
- [x] `npm run typecheck` (`tsc --noEmit`) pasando con **0 errores**.

---

## 3. Hoja de ruta maestra (Checklist de ejecución)

### Fase 0 — Pulido visual y limpieza local (Rápido)
- [x] Corregir contraste del enlace `Mi Cuenta y Devoluciones` en la barra superior oscura (`SiteShell.tsx`).
- [x] Ajustar espacio blanco en la tarjeta pequeña `Catálogo Femenino` en la portada (`page.tsx`).
- [x] Silenciar/evitar llamadas CORS al antiguo puerto `9000` (`/store/pixels` y `/store/flash-sales`).
- [x] Limpiar textos de ejemplo restantes en sub-pestañas heredadas (`AdminSuiteModules.tsx`, `AdminAgentHub.tsx`).

### Fase 1 — Seguridad y preparación (P0 — Obligatorio antes de salir a vivo)
- [x] **SEC-07:** Quitar fallback `"supersecret"` de `jwtSecret` y `cookieSecret` en `backend/medusa-config.ts`.
- [x] **SEC-02:** Proteger `/admin-demo/*` con autenticación/RBAC y restringir CORS en `backend/src/api/middlewares.ts`.
- [x] **SEC-01 & SEC-06:** Unificar permisos en `generate_checkout` (`allow_checkout_completion`) junto a `/mcp`, `/agent/invoke` y `/agent/tools/*`.
- [x] **SEC-03:** Validar firma HMAC, importe, moneda e idempotencia (`event_id`) en el webhook de Bold (`hooks/payment/bold/route.ts`).
- [x] **SEC-04:** Exigir verificación de titularidad (`verification_email`) en `get_order_status` y devolver datos mínimos.
- [x] **SEC-05:** Proteger historial de simulador WhatsApp (`whatsapp-simulator`) exigiendo `session_id` o `x-admin-api-key`.
- [ ] **DATA-01 & PAY-01:** Eliminar precios/stock/direcciones ficticias automáticas en importador CSV y `prepareCheckoutForCart`.
- [x] **DOC-01:** Alinear README y OpenAPI con las herramientas reales (`23` herramientas: `14` existentes + `9` nuevas).
- [x] Levantar backend Medusa propio en puerto **`9001`** con PostgreSQL `blue_bloom` (puerto `5434`, `216` productos importados, `23` herramientas verificadas en vivo).

### Fase 2 — Importador inteligente de PDF con revisión humana (P0)
- [x] Subida segura de PDF digital o escaneado (validación de tamaño máx. 25 MB y tipo permitido).
- [x] Extractor reutilizable (`scripts/extract_generic_pdf.py`: texto + imágenes + página + hash SHA-256 + nivel de confianza por campo).
- [x] Estado de **borrador** obligatorio (ningún precio o stock ausente se inventa ni se publica solo).
- [x] Bandeja de revisión editable dentro de `/admin → 2. Catálogo` (aprobar, corregir o publicar por lote vía `/api/catalog-publish`).
- [x] Reimportación sin duplicados (comparación por hash de archivo + SKU/handle).
- [ ] Publicación controlada en Medusa.js (`:9001` cuando esté activa la base PostgreSQL `blue_bloom`).

### Fase 3 — Integración real WhatsApp + Lety.ai (P0)
- [x] Agregar las **9 herramientas faltantes** sobre el contrato común HTTP/MCP (`aura-mcp.ts` + `/agent/tools/*`):
  - [x] `list_categories`
  - [x] `browse_catalog` (paginado)
  - [x] `compare_products`
  - [x] `get_cart`, `update_cart_item`, `remove_cart_item`
  - [x] `quote_shipping`
  - [x] `get_payment_status`
  - [x] `get_product_alternatives`
- [ ] Configurar toolkit en Lety.ai con HTTPS + autenticación por tienda.
- [ ] Conectar canal oficial de WhatsApp desde Lety.ai.
- [ ] Validar compra completa de 6 etapas desde un número real de prueba (bienvenida → búsqueda → selección → carrito → pago/contraentrega → seguimiento).

### Fase 4 — Diferenciadores comerciales (P1)
- [x] Precios mayoristas / por volumen (`calculate_wholesale_price` + escalas configurables en `/admin → 3. Marketing y Ventas`, ficha de producto y carrito).
- [ ] Búsqueda por fotografía recibida en WhatsApp.
- [ ] Alternativas automáticas por presupuesto y atributos.
- [ ] Recuperación de carritos abandonados con consentimiento y entrega real comprobable.
- [ ] Métricas de conversión, búsquedas sin resultado, latencia y errores.

### Fase 5 — Escala agencia / SaaS (P2)
- [ ] Aislamiento multitienda real en base de datos por `store_id`.
- [ ] Marca blanca, dominios/subcuentas funcionales y roles/permisos reales.
- [ ] Límites de consumo y planes de suscripción.
- [ ] Onboarding automatizado para nuevos clientes.

---

## 4. Criterio para dar por listo el MVP (Piloto Blue Bloom)

1. Subir un PDF real → revisar borradores → corregir precios → publicar en Medusa sin duplicados.
2. Consultar un producto desde WhatsApp/Lety.ai por marca, categoría o presupuesto.
3. Ver fotos, confirmar variante exacta, crear carrito y cambiar cantidades.
4. Abrir el enlace del catálogo web móvil y ver el mismo carrito sincronizado.
5. Calcular promoción, envío y total real desde el backend.
6. Confirmar pedido por pago real/contraentrega sin duplicar órdenes ante reintentos de webhook.
7. Consultar estado de pedido solo desde una sesión autorizada.
8. Confirmar que otra tienda no puede ver ni modificar los datos de Blue Bloom.

---

## 5. Registro de decisiones

| Fecha | Decisión | Motivo |
| :--- | :--- | :--- |
| 29/12/2026 | Usar 1 solo repositorio con 2 ramas (`main` limpia + `demo-blue-bloom`) | Evita mantener 2 bases de código separadas |
| 29/12/2026 | Backend propio en puerto `9001` (PostgreSQL `blue_bloom` en `5434`) | No interferir con el proyecto del puerto `9000` (`aura_jewelry`) |
| 29/12/2026 | No duplicar motor conversacional ni inventario en prompts | Medusa es fuente de verdad; Lety.ai es canal conversacional |
| 29/12/2026 | Cerrar Seguridad P0 antes de conectar compradores reales | Cerrados `SEC-01` a `SEC-07` en código |
| 29/12/2026 | Dejar integración con Lety.ai / WhatsApp para una siguiente etapa | Priorizar núcleo ecommerce, importador PDF, mayorista y seguridad |

---

## 6. Guía rápida para retomar en la próxima sesión

### Estado exacto en GitHub
- **`main`** (`4fbb031`) → Plantilla madre limpia (genérica para cualquier producto, 0 datos de Blue Bloom).
  - *Pendiente menor:* sincronizar los últimos 2 commits (`5dfff5e` y `1c82555`: precios mayoristas + `SEC-05` + limpieza final).
- **`demo-blue-bloom`** (`1c82555` + este manifiesto) → Piloto completo con **216 perfumes**, **216 fotos reales**, **24 herramientas HTTP/MCP**, asistente de 4 pasos, Importador PDF con revisión humana, Precios mayoristas y backend propio en `:9001`.

### Cómo volver a encender todo en local (PowerShell)
```powershell
# Terminal 1 — Backend Medusa propio (:9001 -> PostgreSQL blue_bloom :5434)
Set-Location "blue-bloom-ecommerce\backend"
npx medusa develop -p 9001

# Terminal 2 — Tienda Next.js (:8005)
Set-Location "blue-bloom-ecommerce\storefront"
npx next dev -p 8005
```

### Próximo bloque recomendado al retomar
1. **`DATA-01` & `PAY-01`:** quitar precios/stock/direcciones ficticias automáticas en `import-csv` y `prepareCheckoutForCart`.
2. **Publicación directa del Importador PDF → Medusa `:9001`** (no solo JSON local).
3. **Sincronizar `main`** con los últimos cambios de precios mayoristas + `SEC-05`.
4. **Cargar precios oficiales reales** de los 216 perfumes de Blue Bloom (cuando estén listos).
5. **Retomar Lety.ai + WhatsApp** (toolkit de 24 herramientas en HTTPS y prueba de compra de 6 etapas).
