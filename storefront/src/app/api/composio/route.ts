import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const apiKey = String(body.apiKey || "").trim();
    const entityId = String(body.entityId || "default").trim();

    if (!apiKey) {
      return NextResponse.json(
        { ok: false, message: "Ingresa tu Composio API Key para probar la conexión." },
        { status: 400 }
      );
    }

    const res = await fetch(
      `https://backend.composio.dev/api/v1/connectedAccounts?entityIds=${encodeURIComponent(entityId)}`,
      {
        headers: {
          "X-API-Key": apiKey,
        },
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          message: `Composio respondió con estado ${res.status}. Verifica tu API Key.`,
        },
        { status: 401 }
      );
    }

    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];

    return NextResponse.json({
      ok: true,
      connectedCount: items.length,
      apps: items.map((i: { appName?: string; status?: string }) => ({
        app: i.appName || "app",
        status: i.status || "ACTIVE",
      })),
      message: `Conexión exitosa con Composio (${items.length} cuentas conectadas para "${entityId}").`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message:
          err instanceof Error
            ? `No se pudo conectar con Composio: ${err.message}`
            : "Error conectando con Composio.",
      },
      { status: 500 }
    );
  }
}
