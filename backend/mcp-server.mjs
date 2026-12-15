#!/usr/bin/env node
/**
 * Servidor MCP STDIO para Aura Jewelry (Medusa.js).
 * Permite conectar Claude Desktop, Cursor, Windsurf, Antigravity o cualquier cliente MCP local.
 * Env opcionales:
 *   MEDUSA_BACKEND_URL (por defecto http://localhost:9000)
 *   AURA_AGENT_API_KEY (necesario si desactivas Acceso Abierto en /admin)
 */
import readline from "node:readline";

const BASE_URL = (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "");
const API_KEY = (process.env.AURA_AGENT_API_KEY || "").trim();

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

function writeOut(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch (err) {
    writeOut({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: `JSON inválido: ${err.message}` },
    });
    return;
  }

  // Las notificaciones JSON-RPC no esperan respuesta por stdout
  if (msg.id === undefined || (typeof msg.method === "string" && msg.method.startsWith("notifications/"))) {
    return;
  }

  const headers = {
    "Content-Type": "application/json",
    "x-agent-name": "STDIO MCP Bridge",
  };
  if (API_KEY) {
    headers["Authorization"] = `Bearer ${API_KEY}`;
    headers["x-aura-agent-key"] = API_KEY;
  }

  try {
    const res = await fetch(`${BASE_URL}/mcp`, {
      method: "POST",
      headers,
      body: JSON.stringify(msg),
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {
        jsonrpc: "2.0",
        id: msg.id ?? null,
        error: { code: -32603, message: text || `HTTP ${res.status}` },
      };
    }
    writeOut(parsed);
  } catch (err) {
    writeOut({
      jsonrpc: "2.0",
      id: msg.id ?? null,
      error: {
        code: -32603,
        message: `No se pudo conectar con Medusa en ${BASE_URL}/mcp: ${err.message}`,
      },
    });
  }
});
