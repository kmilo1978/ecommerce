# Ecommerce Medusa.js v2 + Next.js + WhatsApp AI / Lety.ai (Base sin productos)

Repositorio limpio de comercio electrónico y ventas conversacionales construido sobre **Medusa.js v2.18.0**, **Next.js 15** y **PostgreSQL 16**, listo para importar tu propio catálogo sin productos precargados.

---

## Funcionalidades incluidas

- **Motor ecommerce Medusa.js v2 (`backend/`):**
  - Configuración inicial en pesos colombianos (`COP`) con región Colombia (`co`), envíos nacionales y proveedor de pago de pruebas (`pp_system_default`).
  - Importación y actualización desde CSV/Excel (`POST /admin-demo/import-csv` y `scripts/transform_catalog.py`), exportación `.xlsx` / `.csv` y sincronización preparada para Google Sheets (`POST /admin-demo/sheets-sync`).
  - Promociones nativas creables desde el panel administrativo y ejecutables en el carrito (`createPromotionsWorkflow` / `updateCartPromotionsWorkflow`).
  - Motor de upsell inteligente según categoría y material del carrito (`GET /store/cart-upsell`).
  - Seguimiento y recuperación de carritos abandonados con enlace directo y mensaje personalizado para WhatsApp (`GET /admin-demo/abandoned-carts`, `POST /admin-demo/abandoned-carts/recover`).
  - Capa unificada de **`23` herramientas** HTTP/MCP en `snake_case` listas para **Lety.ai** (`/agent/tools/*`, `/agent/invoke`, `/agent/tools-schema`, `/agent/openapi.json` y `/mcp`).
- **Tienda Next.js 15 (`storefront/`):**
  - Inicio, Catálogo filtrable, Categorías, Ficha de producto con **lupa óptica en vivo (`2.2x`) y visor modal hasta `3x`**, Carrito con cupones y upsell, Checkout de pruebas, Simulador de WhatsApp AI, Preguntas frecuentes y Panel Administrativo (`/admin`).

---

## Instalación rápida desde cero

### 1. Requisitos previos
- Node.js `>= 20`
- PostgreSQL `16` (base de datos vacía, por ejemplo `aura_jewelry`)
- Python `3.12+` (opcional, solo para ejecutar scripts de transformación CSV/WebP en `scripts/`)

### 2. Backend Medusa.js (Puerto 9000)
```bash
cd backend
cp ../.env.example .env   # Configura DATABASE_URL con tu PostgreSQL
npm install --legacy-peer-deps
npx medusa db:migrate
npx medusa user -e admin@tu-tienda.com -p TuClaveSegura123!
npx medusa exec ./src/scripts/seed-aura.ts
npm run dev
```
- Al ejecutar `seed-aura.ts` sin `data/medusa_catalog_seed.json`, la tienda se inicializa **sin productos** y genera `data/publishable_key.txt`.

### 3. Frontend Next.js (Puerto 8000)
```bash
cd storefront
cp .env.example .env.local   # Pega el valor de data/publishable_key.txt en NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
npm install
npm run dev
```

### 4. Cargar tu propio catálogo
- **Opción A (Panel Admin web):** entra a `http://localhost:8000/admin`, ve a la pestaña **CSV y Google Sheets** y carga tu archivo usando el formato de [data/catalogo_plantilla.csv](data/catalogo_plantilla.csv).
- **Opción B (Medusa Admin nativo):** entra a `http://localhost:9000/app` e importa o crea productos manualmente.
- **Opción C (Script Python):** usa `scripts/transform_catalog.py` y `scripts/convert_images_webp.py` para transformar un CSV fuente y generar `medusa_catalog_seed.json` antes de correr `seed-aura.ts`.
