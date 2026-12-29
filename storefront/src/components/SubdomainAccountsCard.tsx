"use client";

import React, { useEffect, useState } from "react";

type SubAccount = {
  id: string;
  name: string;
  slug: string;
  mode: "subdomain" | "path";
  active: boolean;
  createdAt: string;
};

const STORAGE_KEY = "blue_bloom_subaccounts_v1";

function toSlug(val: string) {
  return val
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function SubdomainAccountsCard() {
  const [mainDomain, setMainDomain] = useState("mitienda.com");
  const [accounts, setAccounts] = useState<SubAccount[]>([]);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [mode, setMode] = useState<"subdomain" | "path">("subdomain");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.mainDomain) setMainDomain(parsed.mainDomain);
        if (Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
      }
    } catch {
      // ignore
    }
  }, []);

  const persist = (nextDomain: string, nextAccounts: SubAccount[]) => {
    setMainDomain(nextDomain);
    setAccounts(nextAccounts);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ mainDomain: nextDomain, accounts: nextAccounts })
      );
    } catch {
      // ignore
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanSlug = toSlug(slug || cleanName);
    if (!cleanName || !cleanSlug) return;
    const item: SubAccount = {
      id: `sub_${Date.now()}`,
      name: cleanName,
      slug: cleanSlug,
      mode,
      active: true,
      createdAt: new Date().toLocaleDateString("es-CO"),
    };
    persist(mainDomain, [item, ...accounts]);
    setName("");
    setSlug("");
  };

  const buildUrl = (acc: SubAccount) => {
    const domain = mainDomain.trim().replace(/^https?:\/\//, "").replace(/\/$/, "") || "mitienda.com";
    return acc.mode === "subdomain"
      ? `https://${acc.slug}.${domain}`
      : `https://${domain}/${acc.slug}`;
  };

  const toggleActive = (id: string) => {
    persist(
      mainDomain,
      accounts.map((a) => (a.id === id ? { ...a, active: !a.active } : a))
    );
  };

  const removeAccount = (id: string) => {
    persist(
      mainDomain,
      accounts.filter((a) => a.id !== id)
    );
  };

  const copyUrl = (acc: SubAccount) => {
    try {
      void navigator.clipboard.writeText(buildUrl(acc));
      setCopiedId(acc.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-lg border border-sandBorder bg-white p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-ink">
            Subcuentas sobre el dominio principal
          </h4>
          <p className="text-xs text-inkMuted">
            Crea tiendas o sedes independientes (por subdominio o ruta) bajo tu dominio principal.
          </p>
        </div>
        <div className="w-full sm:w-56">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Dominio principal
          </label>
          <input
            type="text"
            value={mainDomain}
            onChange={(e) => persist(e.target.value, accounts)}
            placeholder="tudominio.com"
            className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
          />
        </div>
      </div>

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <div className="sm:col-span-4">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Nombre de la subcuenta
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slug) setSlug(toSlug(e.target.value));
            }}
            placeholder="Ej. Sede Medellín / Cliente VIP"
            className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs text-ink"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Subdominio / ruta
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(toSlug(e.target.value))}
            placeholder="medellin"
            className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-3 text-xs font-mono text-ink"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-ink mb-1">
            Formato
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "subdomain" | "path")}
            className="w-full min-h-[38px] rounded-md border border-sandBorder bg-ivory px-2 text-xs text-ink"
          >
            <option value="subdomain">Subdominio</option>
            <option value="path">Ruta (/slug)</option>
          </select>
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full min-h-[38px] rounded-md bg-ink px-4 text-xs font-semibold text-white hover:bg-inkMuted disabled:opacity-40"
          >
            + Crear subcuenta
          </button>
        </div>
      </form>

      {accounts.length > 0 ? (
        <div className="space-y-2">
          {accounts.map((acc) => {
            const url = buildUrl(acc);
            return (
              <div
                key={acc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sandBorder bg-ivory px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">{acc.name}</p>
                  <p className="text-[11px] font-mono text-inkMuted truncate">{url}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyUrl(acc)}
                    className="rounded border border-sandBorder bg-white px-2.5 py-1 text-[11px] font-semibold text-ink hover:bg-sand"
                  >
                    {copiedId === acc.id ? "Copiado ✓" : "Copiar URL"}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(acc.id)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      acc.active
                        ? "bg-emerald-600 text-white"
                        : "bg-sand text-inkMuted"
                    }`}
                  >
                    {acc.active ? "Activa" : "Pausada"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAccount(acc.id)}
                    className="text-xs font-bold text-red-600 hover:text-red-800 px-1"
                    title="Eliminar subcuenta"
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[11px] text-inkMuted">
          Aún no hay subcuentas creadas. Ejemplo: <code>demo.{mainDomain}</code> o <code>{mainDomain}/demo</code>.
        </p>
      )}
    </div>
  );
}
