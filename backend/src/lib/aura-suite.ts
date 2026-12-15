import { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";

type PgConn = {
  raw: (
    sql: string,
    bindings?: unknown[]
  ) => Promise<{ rows: Record<string, unknown>[] }>;
};

let suiteTablesReady = false;

export async function ensureSuiteTables(
  container: MedusaContainer
): Promise<void> {
  if (suiteTablesReady) return;
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_shipping_zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cities TEXT NOT NULL DEFAULT '',
      rate_cop INTEGER NOT NULL DEFAULT 12000,
      free_above_cop INTEGER NOT NULL DEFAULT 0,
      estimated_days TEXT NOT NULL DEFAULT '2 a 4 días hábiles',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_flash_sales (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      product_id TEXT NOT NULL DEFAULT 'ALL',
      discount_percent INTEGER NOT NULL DEFAULT 20,
      ends_at TIMESTAMPTZ NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_refund_requests (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      display_id INTEGER,
      customer_email TEXT NOT NULL,
      reason TEXT NOT NULL,
      amount_cop NUMERIC NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_whatsapp_alert_settings (
      id TEXT PRIMARY KEY,
      admin_phone TEXT DEFAULT '+57 300 000 0000',
      on_new_order BOOLEAN NOT NULL DEFAULT TRUE,
      on_low_stock BOOLEAN NOT NULL DEFAULT TRUE,
      low_stock_threshold INTEGER NOT NULL DEFAULT 5,
      on_refund_request BOOLEAN NOT NULL DEFAULT TRUE,
      on_abandoned_cart BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_whatsapp_alerts (
      id SERIAL PRIMARY KEY,
      event_type TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued_demo',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_team_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'vendor',
      commission_pct INTEGER NOT NULL DEFAULT 12,
      assigned_category TEXT DEFAULT 'ALL',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_tracking_pixels (
      id TEXT PRIMARY KEY,
      meta_pixel_id TEXT DEFAULT '',
      ga4_measurement_id TEXT DEFAULT '',
      tiktok_pixel_id TEXT DEFAULT '',
      gtm_container_id TEXT DEFAULT '',
      track_view_content BOOLEAN NOT NULL DEFAULT TRUE,
      track_add_to_cart BOOLEAN NOT NULL DEFAULT TRUE,
      track_initiate_checkout BOOLEAN NOT NULL DEFAULT TRUE,
      track_purchase BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_pixel_events (
      id SERIAL PRIMARY KEY,
      event_name TEXT NOT NULL,
      payload JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_product_reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      product_title TEXT DEFAULT '',
      author_name TEXT NOT NULL,
      author_email TEXT DEFAULT '',
      rating INTEGER NOT NULL DEFAULT 5,
      comment TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await pg.raw(`
    CREATE TABLE IF NOT EXISTS aura_customer_accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'Bogotá',
      address_1 TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Semilla inicial mínima de zonas de envío Colombia (si está vacía)
  const existingZones = await pg.raw(
    `SELECT COUNT(*)::int AS cnt FROM aura_shipping_zones`
  );
  if (Number(existingZones.rows[0]?.cnt || 0) === 0) {
    await pg.raw(
      `INSERT INTO aura_shipping_zones (id, name, cities, rate_cop, free_above_cop, estimated_days, is_active)
       VALUES
         ('zone_bogota', 'Bogotá y Sabana', 'Bogotá, Chía, Cota, Soacha, Cajicá', 9500, 180000, '1 a 2 días hábiles', TRUE),
         ('zone_principales', 'Ciudades Principales', 'Medellín, Cali, Barranquilla, Bucaramanga, Cartagena', 14000, 240000, '2 a 3 días hábiles', TRUE),
         ('zone_nacional', 'Resto de Colombia', 'Nacional', 18000, 300000, '3 a 5 días hábiles', TRUE)`
    );
  }

  // Semilla inicial de Equipo / Roles (Admin + Vendedor Demo)
  const existingTeam = await pg.raw(
    `SELECT COUNT(*)::int AS cnt FROM aura_team_accounts`
  );
  if (Number(existingTeam.rows[0]?.cnt || 0) === 0) {
    await pg.raw(
      `INSERT INTO aura_team_accounts (id, name, email, role, commission_pct, assigned_category, is_active)
       VALUES
         ('team_admin_1', 'Camila Admin Principal', 'admin@aurajewelry.co', 'admin', 0, 'ALL', TRUE),
         ('team_vendor_1', 'Laura Vendedora Pulseras', 'vendor.pulseras@aurajewelry.co', 'vendor', 15, 'pulseras', TRUE),
         ('team_support_1', 'Mateo Soporte & Devoluciones', 'soporte@aurajewelry.co', 'support', 0, 'ALL', TRUE)`
    );
  }

  // Semilla inicial de Reseñas de ejemplo (2 reseñas verificables)
  const existingRev = await pg.raw(
    `SELECT COUNT(*)::int AS cnt FROM aura_product_reviews`
  );
  if (Number(existingRev.rows[0]?.cnt || 0) === 0) {
    await pg.raw(
      `INSERT INTO aura_product_reviews (id, product_id, product_title, author_name, author_email, rating, comment, status)
       VALUES
         ('rev_demo_1', 'ALL', 'Catálogo Aura Jewelry', 'Valentina R.', 'valen@ejemplo.co', 5, 'Excelente acabado dorado y la entrega en Bogotá fue muy rápida con pago contra entrega.', 'approved'),
         ('rev_demo_2', 'ALL', 'Catálogo Aura Jewelry', 'Andrés M.', 'andres@ejemplo.co', 5, 'Muy buena atención por WhatsApp, las tallas coincidieron perfecto.', 'approved')`
    );
  }

  suiteTablesReady = true;
}

// ---------- 1. SHIPPING ZONES ----------
export type ShippingZone = {
  id: string;
  name: string;
  cities: string;
  rate_cop: number;
  free_above_cop: number;
  estimated_days: string;
  is_active: boolean;
};

export async function listShippingZones(
  container: MedusaContainer,
  onlyActive = false
): Promise<ShippingZone[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    onlyActive
      ? `SELECT * FROM aura_shipping_zones WHERE is_active = TRUE ORDER BY rate_cop ASC`
      : `SELECT * FROM aura_shipping_zones ORDER BY rate_cop ASC`
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    cities: String(r.cities || ""),
    rate_cop: Number(r.rate_cop || 0),
    free_above_cop: Number(r.free_above_cop || 0),
    estimated_days: String(r.estimated_days || "2 a 4 días hábiles"),
    is_active: Boolean(r.is_active),
  }));
}

export async function saveShippingZone(
  container: MedusaContainer,
  input: Partial<ShippingZone> & { name: string }
): Promise<ShippingZone> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const id =
    input.id || `zone_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await pg.raw(
    `INSERT INTO aura_shipping_zones (id, name, cities, rate_cop, free_above_cop, estimated_days, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       cities = EXCLUDED.cities,
       rate_cop = EXCLUDED.rate_cop,
       free_above_cop = EXCLUDED.free_above_cop,
       estimated_days = EXCLUDED.estimated_days,
       is_active = EXCLUDED.is_active`,
    [
      id,
      input.name.trim(),
      (input.cities || "").trim(),
      Math.max(0, Math.round(Number(input.rate_cop ?? 12000))),
      Math.max(0, Math.round(Number(input.free_above_cop ?? 0))),
      (input.estimated_days || "2 a 4 días hábiles").trim(),
      input.is_active !== false,
    ]
  );
  const zones = await listShippingZones(container);
  return zones.find((z) => z.id === id) || zones[0];
}

export async function deleteShippingZone(
  container: MedusaContainer,
  id: string
): Promise<void> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(`DELETE FROM aura_shipping_zones WHERE id = ?`, [id]);
}

// ---------- 2. FLASH SALES ----------
export type FlashSale = {
  id: string;
  title: string;
  product_id: string;
  discount_percent: number;
  ends_at: string;
  is_active: boolean;
};

export async function listFlashSales(
  container: MedusaContainer,
  onlyActiveValid = false
): Promise<FlashSale[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    onlyActiveValid
      ? `SELECT * FROM aura_flash_sales WHERE is_active = TRUE AND ends_at > NOW() ORDER BY discount_percent DESC`
      : `SELECT * FROM aura_flash_sales ORDER BY created_at DESC`
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    product_id: String(r.product_id || "ALL"),
    discount_percent: Number(r.discount_percent || 0),
    ends_at: new Date(String(r.ends_at)).toISOString(),
    is_active: Boolean(r.is_active),
  }));
}

export async function createOrUpdateFlashSale(
  container: MedusaContainer,
  input: {
    id?: string;
    title: string;
    product_id?: string;
    discount_percent: number;
    duration_hours?: number;
    ends_at?: string;
    is_active?: boolean;
  }
): Promise<FlashSale> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const id =
    input.id || `flash_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const hours = Math.min(720, Math.max(1, Number(input.duration_hours || 24)));
  const endsAt = input.ends_at
    ? new Date(input.ends_at).toISOString()
    : new Date(Date.now() + hours * 3600 * 1000).toISOString();
  const pct = Math.min(80, Math.max(5, Math.round(input.discount_percent)));

  await pg.raw(
    `INSERT INTO aura_flash_sales (id, title, product_id, discount_percent, ends_at, is_active)
     VALUES (?, ?, ?, ?, ?::timestamptz, ?)
     ON CONFLICT (id) DO UPDATE SET
       title = EXCLUDED.title,
       product_id = EXCLUDED.product_id,
       discount_percent = EXCLUDED.discount_percent,
       ends_at = EXCLUDED.ends_at,
       is_active = EXCLUDED.is_active`,
    [
      id,
      input.title.trim(),
      input.product_id?.trim() || "ALL",
      pct,
      endsAt,
      input.is_active !== false,
    ]
  );
  const all = await listFlashSales(container);
  return all.find((f) => f.id === id) || all[0];
}

export async function deleteFlashSale(
  container: MedusaContainer,
  id: string
): Promise<void> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(`DELETE FROM aura_flash_sales WHERE id = ?`, [id]);
}

// ---------- 3. WHATSAPP ALERTS ----------
export type WhatsAppAlertSettings = {
  admin_phone: string;
  on_new_order: boolean;
  on_low_stock: boolean;
  low_stock_threshold: number;
  on_refund_request: boolean;
  on_abandoned_cart: boolean;
};

export type WhatsAppAlertLog = {
  id: number;
  event_type: string;
  recipient_phone: string;
  message: string;
  status: string;
  created_at: string;
};

export async function getWhatsAppAlertSettings(
  container: MedusaContainer
): Promise<WhatsAppAlertSettings> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_whatsapp_alert_settings WHERE id = 'default' LIMIT 1`
  );
  const r = res.rows[0];
  if (!r) {
    return {
      admin_phone: "+57 300 000 0000",
      on_new_order: true,
      on_low_stock: true,
      low_stock_threshold: 5,
      on_refund_request: true,
      on_abandoned_cart: true,
    };
  }
  return {
    admin_phone: String(r.admin_phone || "+57 300 000 0000"),
    on_new_order: r.on_new_order !== false,
    on_low_stock: r.on_low_stock !== false,
    low_stock_threshold: Math.max(1, Number(r.low_stock_threshold || 5)),
    on_refund_request: r.on_refund_request !== false,
    on_abandoned_cart: r.on_abandoned_cart !== false,
  };
}

export async function saveWhatsAppAlertSettings(
  container: MedusaContainer,
  input: Partial<WhatsAppAlertSettings>
): Promise<WhatsAppAlertSettings> {
  const cur = await getWhatsAppAlertSettings(container);
  const next: WhatsAppAlertSettings = {
    admin_phone:
      input.admin_phone !== undefined
        ? input.admin_phone.trim() || cur.admin_phone
        : cur.admin_phone,
    on_new_order:
      typeof input.on_new_order === "boolean"
        ? input.on_new_order
        : cur.on_new_order,
    on_low_stock:
      typeof input.on_low_stock === "boolean"
        ? input.on_low_stock
        : cur.on_low_stock,
    low_stock_threshold:
      typeof input.low_stock_threshold === "number"
        ? Math.min(100, Math.max(1, Math.round(input.low_stock_threshold)))
        : cur.low_stock_threshold,
    on_refund_request:
      typeof input.on_refund_request === "boolean"
        ? input.on_refund_request
        : cur.on_refund_request,
    on_abandoned_cart:
      typeof input.on_abandoned_cart === "boolean"
        ? input.on_abandoned_cart
        : cur.on_abandoned_cart,
  };

  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(
    `INSERT INTO aura_whatsapp_alert_settings (
       id, admin_phone, on_new_order, on_low_stock, low_stock_threshold,
       on_refund_request, on_abandoned_cart, updated_at
     ) VALUES ('default', ?, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (id) DO UPDATE SET
       admin_phone = EXCLUDED.admin_phone,
       on_new_order = EXCLUDED.on_new_order,
       on_low_stock = EXCLUDED.on_low_stock,
       low_stock_threshold = EXCLUDED.low_stock_threshold,
       on_refund_request = EXCLUDED.on_refund_request,
       on_abandoned_cart = EXCLUDED.on_abandoned_cart,
       updated_at = NOW()`,
    [
      next.admin_phone,
      next.on_new_order,
      next.on_low_stock,
      next.low_stock_threshold,
      next.on_refund_request,
      next.on_abandoned_cart,
    ]
  );
  return next;
}

export async function triggerWhatsAppAlert(
  container: MedusaContainer,
  input: {
    eventType: "new_order" | "low_stock" | "refund_request" | "abandoned_cart" | "manual_test";
    message: string;
    recipientPhone?: string;
  }
): Promise<WhatsAppAlertLog | null> {
  const settings = await getWhatsAppAlertSettings(container);
  if (
    (input.eventType === "new_order" && !settings.on_new_order) ||
    (input.eventType === "low_stock" && !settings.on_low_stock) ||
    (input.eventType === "refund_request" && !settings.on_refund_request) ||
    (input.eventType === "abandoned_cart" && !settings.on_abandoned_cart)
  ) {
    return null;
  }
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const liveConfigured = Boolean(process.env.WHATSAPP_CLOUD_TOKEN);
  const res = await pg.raw(
    `INSERT INTO aura_whatsapp_alerts (event_type, recipient_phone, message, status)
     VALUES (?, ?, ?, ?)
     RETURNING *`,
    [
      input.eventType,
      input.recipientPhone?.trim() || settings.admin_phone,
      input.message,
      liveConfigured ? "dispatched_cloud_api" : "ready_wa_me_demo",
    ]
  );
  const r = res.rows[0];
  return {
    id: Number(r.id),
    event_type: String(r.event_type),
    recipient_phone: String(r.recipient_phone),
    message: String(r.message),
    status: String(r.status),
    created_at: new Date(String(r.created_at)).toISOString(),
  };
}

export async function listWhatsAppAlerts(
  container: MedusaContainer
): Promise<WhatsAppAlertLog[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_whatsapp_alerts ORDER BY id DESC LIMIT 40`
  );
  return res.rows.map((r) => ({
    id: Number(r.id),
    event_type: String(r.event_type),
    recipient_phone: String(r.recipient_phone),
    message: String(r.message),
    status: String(r.status),
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

// ---------- 4. REFUND REQUESTS ----------
export type RefundRequest = {
  id: string;
  order_id: string;
  display_id: number | null;
  customer_email: string;
  reason: string;
  amount_cop: number;
  status: "pending" | "approved" | "rejected" | "refunded";
  admin_notes: string;
  created_at: string;
};

export async function listRefundRequests(
  container: MedusaContainer,
  customerEmail?: string
): Promise<RefundRequest[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = customerEmail?.trim()
    ? await pg.raw(
        `SELECT * FROM aura_refund_requests WHERE LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC`,
        [customerEmail.trim()]
      )
    : await pg.raw(
        `SELECT * FROM aura_refund_requests ORDER BY created_at DESC LIMIT 60`
      );
  return res.rows.map((r) => ({
    id: String(r.id),
    order_id: String(r.order_id),
    display_id: r.display_id ? Number(r.display_id) : null,
    customer_email: String(r.customer_email),
    reason: String(r.reason),
    amount_cop: Number(r.amount_cop || 0),
    status: (String(r.status || "pending") as RefundRequest["status"]),
    admin_notes: String(r.admin_notes || ""),
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function createRefundRequest(
  container: MedusaContainer,
  input: {
    order_id: string;
    display_id?: number;
    customer_email: string;
    reason: string;
    amount_cop?: number;
  }
): Promise<RefundRequest> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const id = `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await pg.raw(
    `INSERT INTO aura_refund_requests (id, order_id, display_id, customer_email, reason, amount_cop, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [
      id,
      input.order_id.trim(),
      input.display_id ?? null,
      input.customer_email.trim(),
      input.reason.trim(),
      Math.max(0, Math.round(Number(input.amount_cop || 0))),
    ]
  );

  await triggerWhatsAppAlert(container, {
    eventType: "refund_request",
    message: `Nueva solicitud de reembolso ${id} para pedido ${input.display_id ? `#${input.display_id}` : input.order_id} (${input.customer_email}): ${input.reason}`,
  });

  const all = await listRefundRequests(container);
  return all.find((x) => x.id === id) || all[0];
}

export async function updateRefundRequestStatus(
  container: MedusaContainer,
  id: string,
  status: "pending" | "approved" | "rejected" | "refunded",
  adminNotes?: string
): Promise<RefundRequest | null> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(
    `UPDATE aura_refund_requests
     SET status = ?, admin_notes = COALESCE(?, admin_notes), updated_at = NOW()
     WHERE id = ?`,
    [status, adminNotes ?? null, id]
  );
  const all = await listRefundRequests(container);
  return all.find((x) => x.id === id) || null;
}

// ---------- 5. ROLE MANAGEMENT & VENDORS ----------
export type TeamAccount = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "vendor" | "editor" | "support";
  commission_pct: number;
  assigned_category: string;
  is_active: boolean;
};

export async function listTeamAccounts(
  container: MedusaContainer
): Promise<TeamAccount[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_team_accounts ORDER BY created_at ASC`
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    role: (String(r.role || "vendor") as TeamAccount["role"]),
    commission_pct: Number(r.commission_pct || 0),
    assigned_category: String(r.assigned_category || "ALL"),
    is_active: r.is_active !== false,
  }));
}

export async function saveTeamAccount(
  container: MedusaContainer,
  input: Partial<TeamAccount> & { name: string; email: string }
): Promise<TeamAccount> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const id =
    input.id || `team_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const validRole =
    input.role === "admin" ||
    input.role === "vendor" ||
    input.role === "editor" ||
    input.role === "support"
      ? input.role
      : "vendor";
  await pg.raw(
    `INSERT INTO aura_team_accounts (id, name, email, role, commission_pct, assigned_category, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name,
       email = EXCLUDED.email,
       role = EXCLUDED.role,
       commission_pct = EXCLUDED.commission_pct,
       assigned_category = EXCLUDED.assigned_category,
       is_active = EXCLUDED.is_active`,
    [
      id,
      input.name.trim(),
      input.email.trim(),
      validRole,
      Math.min(50, Math.max(0, Math.round(Number(input.commission_pct ?? 12)))),
      (input.assigned_category || "ALL").trim(),
      input.is_active !== false,
    ]
  );
  const all = await listTeamAccounts(container);
  return all.find((t) => t.id === id) || all[0];
}

export async function deleteTeamAccount(
  container: MedusaContainer,
  id: string
): Promise<void> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(`DELETE FROM aura_team_accounts WHERE id = ?`, [id]);
}

// ---------- 6. TRACKING PIXELS ----------
export type TrackingPixelSettings = {
  meta_pixel_id: string;
  ga4_measurement_id: string;
  tiktok_pixel_id: string;
  gtm_container_id: string;
  track_view_content: boolean;
  track_add_to_cart: boolean;
  track_initiate_checkout: boolean;
  track_purchase: boolean;
  recent_events?: {
    id: number;
    event_name: string;
    payload: Record<string, unknown>;
    created_at: string;
  }[];
};

export async function getTrackingPixelSettings(
  container: MedusaContainer,
  includeEvents = false
): Promise<TrackingPixelSettings> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_tracking_pixels WHERE id = 'default' LIMIT 1`
  );
  const r = res.rows[0];
  const base: TrackingPixelSettings = {
    meta_pixel_id: String(r?.meta_pixel_id || ""),
    ga4_measurement_id: String(r?.ga4_measurement_id || ""),
    tiktok_pixel_id: String(r?.tiktok_pixel_id || ""),
    gtm_container_id: String(r?.gtm_container_id || ""),
    track_view_content: r ? r.track_view_content !== false : true,
    track_add_to_cart: r ? r.track_add_to_cart !== false : true,
    track_initiate_checkout: r ? r.track_initiate_checkout !== false : true,
    track_purchase: r ? r.track_purchase !== false : true,
  };
  if (includeEvents) {
    const ev = await pg.raw(
      `SELECT id, event_name, payload, created_at FROM aura_pixel_events ORDER BY id DESC LIMIT 25`
    );
    base.recent_events = ev.rows.map((e) => ({
      id: Number(e.id),
      event_name: String(e.event_name),
      payload: (e.payload as Record<string, unknown>) || {},
      created_at: new Date(String(e.created_at)).toISOString(),
    }));
  }
  return base;
}

export async function saveTrackingPixelSettings(
  container: MedusaContainer,
  input: Partial<TrackingPixelSettings>
): Promise<TrackingPixelSettings> {
  const cur = await getTrackingPixelSettings(container, false);
  const next: TrackingPixelSettings = {
    meta_pixel_id:
      input.meta_pixel_id !== undefined
        ? input.meta_pixel_id.trim()
        : cur.meta_pixel_id,
    ga4_measurement_id:
      input.ga4_measurement_id !== undefined
        ? input.ga4_measurement_id.trim()
        : cur.ga4_measurement_id,
    tiktok_pixel_id:
      input.tiktok_pixel_id !== undefined
        ? input.tiktok_pixel_id.trim()
        : cur.tiktok_pixel_id,
    gtm_container_id:
      input.gtm_container_id !== undefined
        ? input.gtm_container_id.trim()
        : cur.gtm_container_id,
    track_view_content:
      typeof input.track_view_content === "boolean"
        ? input.track_view_content
        : cur.track_view_content,
    track_add_to_cart:
      typeof input.track_add_to_cart === "boolean"
        ? input.track_add_to_cart
        : cur.track_add_to_cart,
    track_initiate_checkout:
      typeof input.track_initiate_checkout === "boolean"
        ? input.track_initiate_checkout
        : cur.track_initiate_checkout,
    track_purchase:
      typeof input.track_purchase === "boolean"
        ? input.track_purchase
        : cur.track_purchase,
  };
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(
    `INSERT INTO aura_tracking_pixels (
       id, meta_pixel_id, ga4_measurement_id, tiktok_pixel_id, gtm_container_id,
       track_view_content, track_add_to_cart, track_initiate_checkout, track_purchase, updated_at
     ) VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (id) DO UPDATE SET
       meta_pixel_id = EXCLUDED.meta_pixel_id,
       ga4_measurement_id = EXCLUDED.ga4_measurement_id,
       tiktok_pixel_id = EXCLUDED.tiktok_pixel_id,
       gtm_container_id = EXCLUDED.gtm_container_id,
       track_view_content = EXCLUDED.track_view_content,
       track_add_to_cart = EXCLUDED.track_add_to_cart,
       track_initiate_checkout = EXCLUDED.track_initiate_checkout,
       track_purchase = EXCLUDED.track_purchase,
       updated_at = NOW()`,
    [
      next.meta_pixel_id,
      next.ga4_measurement_id,
      next.tiktok_pixel_id,
      next.gtm_container_id,
      next.track_view_content,
      next.track_add_to_cart,
      next.track_initiate_checkout,
      next.track_purchase,
    ]
  );
  return getTrackingPixelSettings(container, true);
}

export async function logPixelEvent(
  container: MedusaContainer,
  eventName: string,
  payload: Record<string, unknown> = {}
) {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(
    `INSERT INTO aura_pixel_events (event_name, payload) VALUES (?, ?::jsonb)`,
    [eventName, JSON.stringify(payload)]
  );
}

// ---------- 7. PRODUCT REVIEWS ----------
export type ProductReview = {
  id: string;
  product_id: string;
  product_title: string;
  author_name: string;
  author_email: string;
  rating: number;
  comment: string;
  status: "approved" | "pending" | "hidden";
  created_at: string;
};

export async function listProductReviews(
  container: MedusaContainer,
  productId?: string,
  onlyApproved = true
): Promise<ProductReview[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const whereParts: string[] = [];
  const params: unknown[] = [];
  if (onlyApproved) {
    whereParts.push(`status = 'approved'`);
  }
  if (productId) {
    whereParts.push(`(product_id = ? OR product_id = 'ALL')`);
    params.push(productId);
  }
  const whereSql = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
  const res = await pg.raw(
    `SELECT * FROM aura_product_reviews ${whereSql} ORDER BY created_at DESC LIMIT 80`,
    params
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    product_id: String(r.product_id),
    product_title: String(r.product_title || ""),
    author_name: String(r.author_name),
    author_email: String(r.author_email || ""),
    rating: Math.min(5, Math.max(1, Number(r.rating || 5))),
    comment: String(r.comment),
    status: (String(r.status || "approved") as ProductReview["status"]),
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function createProductReview(
  container: MedusaContainer,
  input: {
    product_id: string;
    product_title?: string;
    author_name: string;
    author_email?: string;
    rating: number;
    comment: string;
  }
): Promise<ProductReview> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating || 5))));
  await pg.raw(
    `INSERT INTO aura_product_reviews (id, product_id, product_title, author_name, author_email, rating, comment, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'approved')`,
    [
      id,
      input.product_id.trim(),
      (input.product_title || "").trim(),
      input.author_name.trim(),
      (input.author_email || "").trim(),
      rating,
      input.comment.trim(),
    ]
  );
  const all = await listProductReviews(container, undefined, false);
  return all.find((r) => r.id === id) || all[0];
}

export async function updateReviewStatus(
  container: MedusaContainer,
  id: string,
  status: "approved" | "pending" | "hidden"
): Promise<void> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  await pg.raw(`UPDATE aura_product_reviews SET status = ? WHERE id = ?`, [
    status,
    id,
  ]);
}

// ---------- 8. CUSTOMER ACCOUNTS ----------
export type CustomerAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address_1: string;
  created_at: string;
};

export async function listCustomerAccounts(
  container: MedusaContainer
): Promise<CustomerAccount[]> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const res = await pg.raw(
    `SELECT * FROM aura_customer_accounts ORDER BY updated_at DESC LIMIT 80`
  );
  return res.rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone || ""),
    city: String(r.city || "Bogotá"),
    address_1: String(r.address_1 || ""),
    created_at: new Date(String(r.created_at)).toISOString(),
  }));
}

export async function upsertCustomerAccount(
  container: MedusaContainer,
  input: {
    name: string;
    email: string;
    phone?: string;
    city?: string;
    address_1?: string;
  }
): Promise<CustomerAccount> {
  await ensureSuiteTables(container);
  const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as PgConn;
  const cleanEmail = input.email.trim().toLowerCase();
  const id = `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  await pg.raw(
    `INSERT INTO aura_customer_accounts (id, name, email, phone, city, address_1, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, NOW())
     ON CONFLICT (email) DO UPDATE SET
       name = EXCLUDED.name,
       phone = COALESCE(NULLIF(EXCLUDED.phone, ''), aura_customer_accounts.phone),
       city = COALESCE(NULLIF(EXCLUDED.city, ''), aura_customer_accounts.city),
       address_1 = COALESCE(NULLIF(EXCLUDED.address_1, ''), aura_customer_accounts.address_1),
       updated_at = NOW()`,
    [
      id,
      input.name.trim(),
      cleanEmail,
      (input.phone || "").trim(),
      (input.city || "Bogotá").trim(),
      (input.address_1 || "").trim(),
    ]
  );
  const res = await pg.raw(
    `SELECT * FROM aura_customer_accounts WHERE email = ? LIMIT 1`,
    [cleanEmail]
  );
  const r = res.rows[0];
  return {
    id: String(r.id),
    name: String(r.name),
    email: String(r.email),
    phone: String(r.phone || ""),
    city: String(r.city || "Bogotá"),
    address_1: String(r.address_1 || ""),
    created_at: new Date(String(r.created_at)).toISOString(),
  };
}
