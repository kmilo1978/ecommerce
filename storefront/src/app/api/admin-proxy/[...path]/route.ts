import { NextRequest, NextResponse } from "next/server";
import { readFileSync } from "fs";
import path from "path";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9001";

let cachedAdminKey: string | null = null;

function getAdminApiKey(): string {
  if (process.env.ADMIN_DEMO_API_KEY) return process.env.ADMIN_DEMO_API_KEY;
  if (cachedAdminKey) return cachedAdminKey;
  try {
    const envPath = path.join(process.cwd(), "..", "backend", ".env");
    const content = readFileSync(envPath, "utf-8");
    const line = content
      .split(/\r?\n/)
      .find((l) => l.startsWith("ADMIN_DEMO_API_KEY="));
    if (line) {
      cachedAdminKey = line.split("=").slice(1).join("=").trim();
      return cachedAdminKey;
    }
  } catch {
    // ignore
  }
  return "";
}

async function forward(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path: parts } = await context.params;
  const subPath = parts.join("/");
  const search = req.nextUrl.search || "";
  const targetUrl = `${BACKEND_URL}/admin-demo/${subPath}${search}`;

  const headers: Record<string, string> = {
    "x-admin-api-key": getAdminApiKey(),
  };
  const contentType = req.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  const init: RequestInit = {
    method: req.method,
    headers,
    cache: "no-store",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.text();
  }

  try {
    const res = await fetch(targetUrl, init);
    const text = await res.text();
    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") || "application/json",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? `No se pudo conectar con backend :9001: ${err.message}`
            : "Error comunicando con backend :9001",
      },
      { status: 502 }
    );
  }
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
