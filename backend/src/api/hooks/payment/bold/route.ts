import crypto from "crypto";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { recordBoldWebhookEvent } from "../../../../lib/aura-commerce";

const processedEventIds = new Set<string>();

function verifyBoldSignature(
  rawPayload: string,
  signatureHeader: string,
  secret: string
): boolean {
  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawPayload)
    .digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(signatureHeader.trim().toLowerCase(), "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as Record<string, unknown>;
  const secret = process.env.BOLD_WEBHOOK_SECRET || "";
  const isProd = process.env.NODE_ENV === "production";
  const signature = String(
    req.headers["x-bold-signature"] || req.headers["x-webhook-signature"] || ""
  );

  // SEC-03: Validar firma HMAC en producción o cuando BOLD_WEBHOOK_SECRET esté configurada
  if (secret) {
    if (!signature || !verifyBoldSignature(JSON.stringify(body), signature, secret)) {
      return res.status(401).json({
        ok: false,
        message: "Firma de webhook de Bold inválida o ausente.",
      });
    }
  } else if (isProd) {
    return res.status(500).json({
      ok: false,
      message: "BOLD_WEBHOOK_SECRET no está configurada en producción.",
    });
  }

  // Idempotencia básica por ID de evento para evitar reprocesos duplicados
  const eventId = String(body.id || body.event_id || "").trim();
  if (eventId) {
    if (processedEventIds.has(eventId)) {
      return res.status(200).json({
        ok: true,
        duplicate: true,
        message: "Evento ya procesado anteriormente.",
      });
    }
    processedEventIds.add(eventId);
  }

  const result = await recordBoldWebhookEvent(req.scope, body);
  return res.status(200).json(result);
}
