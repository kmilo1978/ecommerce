"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MEDUSA_BACKEND_URL } from "@/lib/medusa";

type HubSettings = {
  public_agent_access: boolean;
  agent_api_key: string;
  allow_checkout_completion: boolean;
  allow_lead_capture: boolean;
  updated_at: string;
};

type HubEndpoints = {
  mcp_http_url: string;
  http_invoke_url: string;
  openapi_url: string;
  tools_schema_url: string;
  stdio_script_path: string;
};

type HubTool = {
  name: string;
  description: string;
  http_path: string;
};

type HubLog = {
  id: number;
  protocol: "mcp" | "http" | "stdio" | "sandbox";
  tool_name: string;
  agent_name: string;
  status: "ok" | "error";
  summary: string;
  created_at: string;
};

const DEFAULT_ARGS_BY_TOOL: Record<string, string> = {
  search_products: JSON.stringify({ query: "producto", max_price_cop: 150000 }, null, 2),
  get_product_details: JSON.stringify({ identifier: "leather-anchor" }, null, 2),
  check_inventory: JSON.stringify({ identifier: "leather-anchor" }, null, 2),
  get_price: JSON.stringify({ identifier: "leather-anchor" }, null, 2),
  get_shipping_zones: JSON.stringify({}, null, 2),
  get_store_features: JSON.stringify({}, null, 2),
  create_cart: JSON.stringify({ email: "cliente.agente@aurajewelry.co" }, null, 2),
  add_to_cart: JSON.stringify({ identifier: "leather-anchor", quantity: 1 }, null, 2),
  get_order_status: JSON.stringify({ identifier: "1" }, null, 2),
  create_lead: JSON.stringify(
    { name: "Cliente desde IA", phone: "3001112233", interest: "Producto destacado" },
    null,
    2
  ),
};

export function AdminAgentHub({
  onStatusMessage,
}: {
  onStatusMessage: (msg: string) => void;
}) {
  const [settings, setSettings] = useState<HubSettings | null>(null);
  const [endpoints, setEndpoints] = useState<HubEndpoints | null>(null);
  const [tools, setTools] = useState<HubTool[]>([]);
  const [logs, setLogs] = useState<HubLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Probador en vivo
  const [testProtocol, setTestProtocol] = useState<"mcp" | "http">("mcp");
  const [testTool, setTestTool] = useState("search_products");
  const [testArgsText, setTestArgsText] = useState(
    DEFAULT_ARGS_BY_TOOL.search_products
  );
  const [testing, setTesting] = useState(false);
  const [testResponse, setTestResponse] = useState<string>("");

  const loadHub = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/agent-hub`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.settings) setSettings(json.settings);
      if (json.endpoints) setEndpoints(json.endpoints);
      if (json.tools) setTools(json.tools);
      if (json.logs) setLogs(json.logs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      onStatusMessage("No se pudo copiar automáticamente; selecciona el texto manualmente.");
    }
  };

  const handleSaveSettings = async (patch: Partial<HubSettings> & { action?: "save_settings" | "rotate_key" }) => {
    setSaving(true);
    try {
      const res = await fetch(`${MEDUSA_BACKEND_URL}/admin-demo/agent-hub`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: patch.action || "save_settings",
          public_agent_access: patch.public_agent_access,
          allow_checkout_completion: patch.allow_checkout_completion,
          allow_lead_capture: patch.allow_lead_capture,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok && json.settings) {
        setSettings(json.settings);
        onStatusMessage(
          patch.action === "rotate_key"
            ? "Nueva clave secreta generada para agentes externos."
            : "Configuración de acceso HTTP y MCP actualizada."
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSelectTool = (toolName: string) => {
    setTestTool(toolName);
    setTestArgsText(
      DEFAULT_ARGS_BY_TOOL[toolName] || JSON.stringify({ cart_id: "" }, null, 2)
    );
  };

  const handleRunLiveTest = async () => {
    setTesting(true);
    setTestResponse("");
    try {
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = testArgsText.trim() ? JSON.parse(testArgsText) : {};
      } catch {
        setTestResponse("Error: El JSON de argumentos no es válido.");
        setTesting(false);
        return;
      }

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-agent-name": "Probador Admin",
      };
      if (settings && !settings.public_agent_access && settings.agent_api_key) {
        headers["Authorization"] = `Bearer ${settings.agent_api_key}`;
        headers["x-aura-agent-key"] = settings.agent_api_key;
      }

      if (testProtocol === "mcp" && endpoints) {
        const res = await fetch(endpoints.mcp_http_url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: Date.now(),
            method: "tools/call",
            params: { name: testTool, arguments: parsedArgs },
          }),
        });
        const json = await res.json();
        setTestResponse(JSON.stringify(json, null, 2));
      } else if (endpoints) {
        const res = await fetch(endpoints.http_invoke_url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            tool: testTool,
            agent_name: "Probador Admin HTTP",
            arguments: parsedArgs,
          }),
        });
        const json = await res.json();
        setTestResponse(JSON.stringify(json, null, 2));
      }

      onStatusMessage(
        `Prueba enviada vía ${testProtocol.toUpperCase()} (${testTool}). Revisa la bitácora abajo.`
      );
      await loadHub();
    } catch (err) {
      setTestResponse(
        err instanceof Error ? err.message : "Error conectando con el servidor."
      );
    } finally {
      setTesting(false);
    }
  };

  if (loading || !settings || !endpoints) {
    return (
      <div className="bg-white border border-sandBorder rounded-lg p-6 text-sm text-inkMuted">
        Cargando puertas de enlace HTTP y MCP...
      </div>
    );
  }

  const stdioConfigJson = JSON.stringify(
    {
      mcpServers: {
        "ecommerce-store": {
          command: "node",
          args: [endpoints.stdio_script_path],
          env: {
            MEDUSA_BACKEND_URL: endpoints.mcp_http_url.replace(/\/mcp$/, ""),
            ...(settings.public_agent_access
              ? {}
              : { AURA_AGENT_API_KEY: settings.agent_api_key }),
          },
        },
      },
    },
    null,
    2
  );

  const remoteMcpJson = JSON.stringify(
    {
      mcpServers: {
        "ecommerce-store-http": {
          url: endpoints.mcp_http_url,
          transport: "http",
          ...(settings.public_agent_access
            ? {}
            : {
                headers: {
                  Authorization: `Bearer ${settings.agent_api_key}`,
                },
              }),
        },
      },
    },
    null,
    2
  );

  const curlExample = `curl -X POST "${endpoints.http_invoke_url}" ^
  -H "Content-Type: application/json" ^${
    settings.public_agent_access
      ? ""
      : `\n  -H "Authorization: Bearer ${settings.agent_api_key}" ^`
  }
  -d "{\\"tool\\":\\"search_products\\",\\"arguments\\":{\\"query\\":\\"producto\\"}}"`;

  return (
    <div className="space-y-6">
      {/* Encabezado y seguridad */}
      <div className="bg-white border border-gold/50 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Conexión Universal para Agentes (HTTP y MCP)
            </h2>
            <p className="text-xs text-inkMuted mt-1 max-w-3xl">
              Conecta cualquier agente de inteligencia artificial (ChatGPT, Claude Desktop, Cursor, n8n, Lety.ai, LangChain o bots propios de WhatsApp) para consultar inventario en tiempo real, cotizar envíos, crear carritos y cerrar ventas.
            </p>
          </div>
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border self-start ${
              settings.public_agent_access
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {settings.public_agent_access
              ? "Modo Demo Abierto (sin clave obligatoria)"
              : "Modo Protegido (requiere API Key Bearer)"}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-sandBorder">
          <div className="p-3.5 rounded-lg bg-ivory border border-sandBorder space-y-2 text-xs">
            <p className="font-semibold text-ink">Control de acceso</p>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.public_agent_access}
                disabled={saving}
                onChange={(e) =>
                  void handleSaveSettings({
                    public_agent_access: e.target.checked,
                  })
                }
              />
              Acceso abierto sin token (recomendado para pruebas)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allow_checkout_completion}
                disabled={saving}
                onChange={(e) =>
                  void handleSaveSettings({
                    allow_checkout_completion: e.target.checked,
                  })
                }
              />
              Permitir que los agentes cierren pedidos reales
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allow_lead_capture}
                disabled={saving}
                onChange={(e) =>
                  void handleSaveSettings({
                    allow_lead_capture: e.target.checked,
                  })
                }
              />
              Permitir guardar prospectos (leads)
            </label>
          </div>

          <div className="md:col-span-2 p-3.5 rounded-lg bg-ivory border border-sandBorder space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-ink">
                Clave secreta de agente (`Authorization: Bearer` o `x-aura-agent-key`)
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveSettings({ action: "rotate_key" })}
                className="min-h-[36px] px-3 rounded border border-sandBorder bg-white font-semibold hover:bg-sand disabled:opacity-50"
              >
                Generar nueva clave
              </button>
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <input
                type={showKey ? "text" : "password"}
                readOnly
                aria-label="Clave API para agentes externos"
                value={settings.agent_api_key}
                className="aura-input font-mono text-xs flex-1 min-w-[220px]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="min-h-[44px] px-3 rounded border border-sandBorder bg-white font-semibold hover:bg-sand"
              >
                {showKey ? "Ocultar" : "Mostrar"}
              </button>
              <button
                type="button"
                onClick={() => void handleCopy("apikey", settings.agent_api_key)}
                className="min-h-[44px] px-4 rounded bg-ink text-ivory font-semibold hover:bg-inkMuted"
              >
                {copiedId === "apikey" ? "Copiado" : "Copiar clave"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3 opciones listas para conectar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Opcion 1: MCP Remoto HTTP */}
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-ink">
              1. MCP Remoto (HTTP)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-ivory border border-sandBorder">
              JSON-RPC 2.0
            </span>
          </div>
          <p className="text-xs text-inkMuted">
            Pega esta URL en clientes MCP compatibles con red (n8n AI Agent MCP Client, LangGraph, Flowise o servidores cloud).
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={endpoints.mcp_http_url}
              className="aura-input font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => void handleCopy("mcp_url", endpoints.mcp_http_url)}
              className="min-h-[44px] px-3 rounded bg-gold text-white text-xs font-semibold hover:bg-goldDark shrink-0"
            >
              {copiedId === "mcp_url" ? "Copiado" : "Copiar URL"}
            </button>
          </div>
          <pre className="p-3 rounded bg-ivory border border-sandBorder font-mono text-[11px] overflow-x-auto max-h-44">
            {remoteMcpJson}
          </pre>
          <button
            type="button"
            onClick={() => void handleCopy("mcp_remote_json", remoteMcpJson)}
            className="w-full min-h-[44px] rounded border border-sandBorder bg-ivory text-xs font-semibold hover:bg-sand"
          >
            {copiedId === "mcp_remote_json"
              ? "JSON MCP remoto copiado"
              : "Copiar configuración JSON MCP"}
          </button>
        </div>

        {/* Opcion 2: MCP Local STDIO */}
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-ink">
              2. MCP Desktop (STDIO)
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-ivory border border-sandBorder">
              Claude / Cursor
            </span>
          </div>
          <p className="text-xs text-inkMuted">
            Copia este bloque en la configuración MCP de Claude Desktop, Cursor, Windsurf o Antigravity para vender desde tu escritorio.
          </p>
          <pre className="p-3 rounded bg-ivory border border-sandBorder font-mono text-[11px] overflow-x-auto max-h-56">
            {stdioConfigJson}
          </pre>
          <button
            type="button"
            onClick={() => void handleCopy("mcp_stdio", stdioConfigJson)}
            className="w-full min-h-[44px] rounded bg-ink text-ivory text-xs font-semibold hover:bg-inkMuted"
          >
            {copiedId === "mcp_stdio"
              ? "Configuración STDIO copiada"
              : "Copiar bloque Claude / Cursor"}
          </button>
        </div>

        {/* Opcion 3: HTTP REST / OpenAPI */}
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-ink">
              3. HTTP / OpenAPI 3.1
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-ivory border border-sandBorder">
              ChatGPT / Lety / Make
            </span>
          </div>
          <p className="text-xs text-inkMuted">
            Importa el esquema OpenAPI en ChatGPT Custom GPT Actions o usa el webhook único HTTP desde Make, Zapier o WhatsApp.
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex gap-2 items-center">
              <input
                type="text"
                readOnly
                value={endpoints.openapi_url}
                aria-label="URL OpenAPI 3.1"
                className="aura-input font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => void handleCopy("openapi", endpoints.openapi_url)}
                className="min-h-[40px] px-2.5 rounded border border-sandBorder bg-ivory font-semibold hover:bg-sand shrink-0"
              >
                {copiedId === "openapi" ? "OK" : "OpenAPI"}
              </button>
            </div>
            <div className="flex gap-2 items-center">
              <input
                type="text"
                readOnly
                value={endpoints.http_invoke_url}
                aria-label="URL webhook único HTTP"
                className="aura-input font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => void handleCopy("invoke", endpoints.http_invoke_url)}
                className="min-h-[40px] px-2.5 rounded border border-sandBorder bg-ivory font-semibold hover:bg-sand shrink-0"
              >
                {copiedId === "invoke" ? "OK" : "Invoke"}
              </button>
            </div>
          </div>
          <pre className="p-3 rounded bg-ivory border border-sandBorder font-mono text-[11px] overflow-x-auto max-h-28">
            {curlExample}
          </pre>
          <button
            type="button"
            onClick={() => void handleCopy("curl", curlExample)}
            className="w-full min-h-[44px] rounded border border-sandBorder bg-ivory text-xs font-semibold hover:bg-sand"
          >
            {copiedId === "curl" ? "Comando copiado" : "Copiar ejemplo HTTP (cURL)"}
          </button>
        </div>
      </div>

      {/* Probador en vivo + Bitácora */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
          <h3 className="font-serif text-xl font-semibold text-ink">
            Probador en vivo (HTTP o MCP)
          </h3>
          <p className="text-xs text-inkMuted">
            Simula en tiempo real lo que recibe cualquier agente externo al conectarse a tu tienda.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="hub-proto" className="block font-semibold mb-1">
                Protocolo
              </label>
              <select
                id="hub-proto"
                value={testProtocol}
                onChange={(e) => setTestProtocol(e.target.value as "mcp" | "http")}
                className="aura-input text-xs"
              >
                <option value="mcp">MCP (POST /mcp JSON-RPC 2.0)</option>
                <option value="http">HTTP REST (POST /agent/invoke)</option>
              </select>
            </div>
            <div>
              <label htmlFor="hub-tool" className="block font-semibold mb-1">
                Herramienta a ejecutar ({tools.length})
              </label>
              <select
                id="hub-tool"
                value={testTool}
                onChange={(e) => handleSelectTool(e.target.value)}
                className="aura-input text-xs font-mono"
              >
                {tools.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="hub-args" className="block text-xs font-semibold mb-1">
              Argumentos JSON
            </label>
            <textarea
              id="hub-args"
              rows={4}
              value={testArgsText}
              onChange={(e) => setTestArgsText(e.target.value)}
              className="aura-input font-mono text-xs"
            />
          </div>

          <button
            type="button"
            disabled={testing}
            onClick={() => void handleRunLiveTest()}
            className="w-full min-h-[44px] rounded-md bg-gold text-white text-sm font-semibold hover:bg-goldDark disabled:opacity-50"
          >
            {testing ? "Ejecutando..." : "Probar llamada ahora"}
          </button>

          {testResponse && (
            <pre className="p-3 rounded bg-ivory border border-sandBorder font-mono text-[11px] overflow-x-auto max-h-64">
              {testResponse}
            </pre>
          )}
        </div>

        <div className="bg-white border border-sandBorder rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-semibold text-ink">
              Bitácora de conexiones ({logs.length})
            </h3>
            <button
              type="button"
              onClick={() => void loadHub()}
              className="min-h-[36px] px-3 rounded border border-sandBorder bg-ivory text-xs font-semibold hover:bg-sand"
            >
              Actualizar
            </button>
          </div>
          {logs.length === 0 ? (
            <p className="text-sm text-inkMuted">
              Aún no hay llamadas registradas. Usa el probador de la izquierda o conecta tu agente en `/mcp` o `/agent/invoke`.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {logs.map((lg) => (
                <div
                  key={lg.id}
                  className="p-3 rounded bg-ivory border border-sandBorder text-xs space-y-1"
                >
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-mono font-semibold text-ink">
                      [{lg.protocol.toUpperCase()}] {lg.tool_name}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        lg.status === "ok"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {lg.status}
                    </span>
                  </div>
                  <p className="text-ink">{lg.summary}</p>
                  <p className="text-[11px] text-inkMuted">
                    Agente: {lg.agent_name} ·{" "}
                    {new Date(lg.created_at).toLocaleString("es-CO")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
