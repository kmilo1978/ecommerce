# Notas de Proyecto - Aura Jewelry (LocalRank WhatsApp Commerce AI)

## Nueva sesión
- **Fecha:** 2026-12-14
- **Solicitud:** Implementar demo funcional completa de joyería (Aura Jewelry) con Medusa.js v2, Next.js, catálogo Shopify CSV traducido a español y convertido a COP, imágenes WebP generadas con IA, Excel/CSV + sincronización Google Sheets, API intermedia compatible con Lety.ai, simulador visual de WhatsApp y panel administrativo.
- **Decisiones clave:**
  - Aislar el proyecto dentro de `aura-jewelry/` para no interferir con la aplicación existente en la raíz del workspace.
  - Levantar un clúster dedicado de PostgreSQL 16 en `127.0.0.1:5433` (`aura_jewelry`) para garantizar persistencia transaccional sin alterar la instancia principal del sistema en el puerto 5432.
  - Utilizar Medusa.js v2.18.0 (`aura-jewelry/backend`) como núcleo ecommerce y Next.js 15 (`aura-jewelry/storefront`) conectado mediante `@medusajs/js-sdk` y rutas HTTP propias.
  - Activar `antislop` en modo `during` (preferencia global) y generar `DESIGN.md` antes de construir la interfaz.
  - Registrar la limitación de cuota de Nano Banana (`HTTP 429 RESOURCE_EXHAUSTED` tras 14 imágenes nuevas generadas) y completar las 46 vistas restantes con fotografías Burst libres de derechos incluidas en el CSV oficial de Shopify.

## Validación completada
- **Fecha:** 2026-12-14
- **Resultado:** Aprobado (10/10 pruebas automatizadas E2E + verificación visual escritorio/móvil sin errores de consola)
- **Resumen:** Catálogo de 20 piezas y 23 variantes en COP importado en Medusa; 60 imágenes WebP 1024x1024 optimizadas; tienda Next.js responsive; carrito y checkout simulado (`pp_system_default`); API HTTP Tools (`/agent/tools/*`) para Lety.ai; simulador WhatsApp conectado en tiempo real; exportación Excel/CSV y sincronización preparada para Google Sheets.
- **Observaciones:** Servidores activos en puertos `9000` (Medusa) y `8000` (Next.js) sobre PostgreSQL local en puerto `5433`.

## Validación completada - Lupa en productos
- **Fecha:** 2026-12-14
- **Resultado:** Aprobado (`tsc --noEmit` sin errores y prueba interactiva en navegador sin errores de consola)
- **Resumen:** Se añadió el componente `ImageZoomModal.tsx` con lupa interactiva `1x / 2x / 3x` y cambio de vistas (`Catálogo`, `Lifestyle`, `Detalle`), botón `Lupa` en `ProductCard.tsx` y modo `Lupa en vivo (2.2x)` + `Ampliar hasta 3x` en la ficha individual de producto.

## Validación completada - Promociones, Upsell y Recuperación de Carrito Abandonado
- **Fecha:** 2026-12-14
- **Resultado:** Aprobado (pruebas API + verificación interactiva en navegador con 0 errores de consola y 0 fallos de red)
- **Resumen:**
  - Promociones nativas de Medusa (`createPromotionsWorkflow` y `updateCartPromotionsWorkflow`) creadas y administrables en `/admin` (`AURA15` 15% y `ORO20K` $20.000 COP), ejecutables en `/carrito` y por el agente WhatsApp (`apply_promotion`).
  - Motor de upsell inteligente (`/store/cart-upsell`) integrado en `/carrito` y en el simulador de WhatsApp según categoría y acabado de las piezas del carrito.
  - Rastreo y recuperación de carritos abandonados (`/admin-demo/abandoned-carts`, `/admin-demo/abandoned-carts/recover` y `/carrito?recover_cart_id=...&promo=...`), restaurando artículos y aplicando automáticamente el incentivo.
