import {
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { authorizeAgentRequest } from "../lib/aura-mcp";

function parseAllowedOrigins(): string[] {
  const raw = [process.env.STORE_CORS, process.env.ADMIN_CORS]
    .filter(Boolean)
    .join(",");
  return raw
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

function allowConfiguredCors(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const reqOrigin = req.headers.origin;
  const allowed = parseAllowedOrigins();
  if (reqOrigin && (allowed.length === 0 || allowed.includes(reqOrigin))) {
    res.setHeader("Access-Control-Allow-Origin", reqOrigin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
  }
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-publishable-api-key, x-aura-agent-key, x-admin-api-key, x-agent-name, mcp-session-id, Accept"
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
}

function guardAdminDemo(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (req.method === "OPTIONS") {
    return next();
  }
  const configuredKey = process.env.ADMIN_DEMO_API_KEY;
  if (!configuredKey) {
    if (process.env.NODE_ENV === "production") {
      return res.status(403).json({
        ok: false,
        message: "SEC-02: ADMIN_DEMO_API_KEY no configurada en producción.",
      });
    }
    return next();
  }
  const headerKey = String(req.headers["x-admin-api-key"] || "");
  if (headerKey !== configuredKey) {
    return res.status(401).json({
      ok: false,
      message: "No autorizado para rutas administrativas.",
    });
  }
  return next();
}

async function guardAgentToken(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  if (req.method === "OPTIONS") {
    return next();
  }
  const check = await authorizeAgentRequest(
    req.scope,
    req.headers as Record<string, string | string[] | undefined>
  );
  if (!check.authorized) {
    return res.status(401).json({ ok: false, message: check.message });
  }
  return next();
}

export default defineMiddlewares({
  routes: [
    { matcher: "/mcp", middlewares: [allowConfiguredCors, guardAgentToken] },
    { matcher: "/mcp/*", middlewares: [allowConfiguredCors, guardAgentToken] },
    { matcher: "/agent/invoke", middlewares: [allowConfiguredCors, guardAgentToken] },
    { matcher: "/agent/tools/*", middlewares: [allowConfiguredCors, guardAgentToken] },
    { matcher: "/agent/*", middlewares: [allowConfiguredCors] },
    { matcher: "/admin-demo/*", middlewares: [allowConfiguredCors, guardAdminDemo] },
    { matcher: "/static-products/*", middlewares: [allowConfiguredCors] },
  ],
});
