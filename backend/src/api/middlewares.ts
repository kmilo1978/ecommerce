import {
  defineMiddlewares,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { authorizeAgentRequest } from "../lib/aura-mcp";

function allowDemoCors(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) {
  const origin = req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS"
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-publishable-api-key, x-aura-agent-key, x-agent-name, mcp-session-id, Accept"
  );
  res.setHeader("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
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
    { matcher: "/mcp", middlewares: [allowDemoCors, guardAgentToken] },
    { matcher: "/mcp/*", middlewares: [allowDemoCors, guardAgentToken] },
    { matcher: "/agent/invoke", middlewares: [allowDemoCors, guardAgentToken] },
    { matcher: "/agent/tools/*", middlewares: [allowDemoCors, guardAgentToken] },
    { matcher: "/agent/*", middlewares: [allowDemoCors] },
    { matcher: "/admin-demo/*", middlewares: [allowDemoCors] },
    { matcher: "/static-products/*", middlewares: [allowDemoCors] },
  ],
});
