"use client";

import React, { useRef, useState } from "react";

type UploadResult = {
  ok: boolean;
  message: string;
  count?: number;
  filename?: string;
};

type DraftCandidate = {
  id: string;
  sku: string;
  title: string;
  category: string;
  description: string;
  price_cop: number | null;
  stock: number | null;
  image_url: string;
  source_page: number;
  source_hash: string;
  confidence: "alta" | "media" | "baja";
  approved: boolean;
};

export function BulkCatalogUploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formatMode, setFormatMode] = useState<"csv" | "excel" | "md" | "pdf">("pdf");
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [previewRows, setPreviewRows] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<DraftCandidate[]>([]);
  const [batchMeta, setBatchMeta] = useState<{ pages: number; hash: string } | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setResult(null);
    setPreviewRows([]);
    setDrafts([]);
    setBatchMeta(null);
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (ext === "csv") setFormatMode("csv");
    else if (ext === "xlsx" || ext === "xls") setFormatMode("excel");
    else if (ext === "md") setFormatMode("md");
    else if (ext === "pdf") setFormatMode("pdf");

    if (ext === "csv" || ext === "md" || ext === "txt") {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 6);
      setPreviewRows(lines);
    } else {
      setPreviewRows([
        `Archivo listo para procesar: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
      ]);
    }
  };

  const handleProcessUpload = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setResult(null);
    setDrafts([]);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("format", formatMode);

      const res = await fetch("/api/bulk-import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setResult({
          ok: false,
          message: data.message || "No se pudo procesar el archivo.",
          filename: selectedFile.name,
        });
        return;
      }

      if (data.mode === "pdf_review" && Array.isArray(data.candidates)) {
        setDrafts(
          data.candidates.map((c: DraftCandidate) => ({
            ...c,
            approved: Boolean(c.price_cop && c.price_cop > 0),
          }))
        );
        setBatchMeta({
          pages: Number(data.total_pages || 0),
          hash: String(data.file_hash || "").slice(0, 12),
        });
      }

      setResult({
        ok: true,
        message: data.message || `Archivo ${selectedFile.name} procesado.`,
        count: data.count,
        filename: selectedFile.name,
      });
    } catch {
      setResult({
        ok: false,
        message: `Error de red procesando "${selectedFile.name}".`,
        filename: selectedFile.name,
      });
    } finally {
      setLoading(false);
    }
  };

  const updateDraft = (id: string, patch: Partial<DraftCandidate>) => {
    setDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const toggleAll = (checked: boolean) => {
    setDrafts((prev) => prev.map((d) => ({ ...d, approved: checked })));
  };

  const approvedCount = drafts.filter((d) => d.approved).length;
  const missingPriceApproved = drafts.filter(
    (d) => d.approved && (!d.price_cop || d.price_cop <= 0)
  ).length;

  const handlePublishApproved = async () => {
    const selected = drafts.filter((d) => d.approved);
    if (selected.length === 0) return;
    setPublishing(true);
    setResult(null);

    try {
      const res = await fetch("/api/catalog-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidates: selected }),
      });
      const data = await res.json();
      setResult({
        ok: Boolean(data.ok),
        message: data.message || "Publicación finalizada.",
      });
      if (data.ok) {
        const publishedIds = new Set(
          selected.filter((d) => d.price_cop && d.price_cop > 0).map((d) => d.id)
        );
        setDrafts((prev) => prev.filter((d) => !publishedIds.has(d.id)));
      }
    } catch {
      setResult({ ok: false, message: "Error publicando los productos aprobados." });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-sandBorder bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Importador inteligente (PDF / CSV / Excel / MD)
          </h2>
          <p className="text-sm text-inkMuted">
            Sube un catálogo en <strong>PDF</strong> para extraer candidatos en borrador y revisarlos antes de publicar, o un <strong>CSV</strong> para actualizar precios.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["pdf", "csv", "excel", "md"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatMode(fmt)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold uppercase border ${
                formatMode === fmt
                  ? "bg-ink text-white border-ink"
                  : "bg-ivory text-inkMuted border-sandBorder hover:bg-sand"
              }`}
            >
              {fmt === "excel" ? "Excel" : fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.xlsx,.xls,.md,.txt,.pdf"
          onChange={handleFileChange}
          className="block w-full text-sm text-inkMuted file:mr-3 file:rounded-md file:border file:border-sandBorder file:bg-sand file:px-4 file:py-2 file:text-sm file:font-semibold file:text-ink hover:file:bg-ivory cursor-pointer"
        />
        <button
          type="button"
          onClick={handleProcessUpload}
          disabled={!selectedFile || loading}
          className="min-h-[42px] shrink-0 rounded-md bg-gold px-5 text-sm font-semibold text-white hover:bg-goldDark disabled:opacity-50"
        >
          {loading
            ? "Analizando..."
            : formatMode === "pdf"
              ? "Extraer borradores PDF"
              : "Subir archivo"}
        </button>
      </div>

      {previewRows.length > 0 && drafts.length === 0 && (
        <div className="rounded-lg border border-sandBorder bg-ivory p-3">
          <p className="text-xs font-semibold text-ink mb-1.5">
            Vista previa ({selectedFile?.name}):
          </p>
          <ul className="space-y-1 text-xs font-mono text-inkMuted overflow-x-auto">
            {previewRows.map((row, idx) => (
              <li key={idx} className="truncate">
                {row}
              </li>
            ))}
          </ul>
        </div>
      )}

      {result && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            result.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {result.message}
        </div>
      )}

      {/* Bandeja de revisión humana para PDF */}
      {drafts.length > 0 && (
        <div className="rounded-lg border border-gold/50 bg-ivory p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-sandBorder pb-3">
            <div>
              <h3 className="text-base font-bold text-ink">
                Bandeja de revisión ({drafts.length} borradores)
              </h3>
              <p className="text-xs text-inkMuted">
                {batchMeta ? `${batchMeta.pages} páginas · Hash ${batchMeta.hash} · ` : ""}
                Ningún precio o stock ausente se inventa: completa el precio antes de publicar.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAll(approvedCount < drafts.length)}
                className="min-h-[36px] rounded-md border border-sandBorder bg-white px-3 text-xs font-semibold text-ink hover:bg-sand"
              >
                {approvedCount < drafts.length ? "Marcar todos" : "Desmarcar todos"}
              </button>
              <button
                type="button"
                onClick={handlePublishApproved}
                disabled={publishing || approvedCount === 0}
                className="min-h-[36px] rounded-md bg-ink px-4 text-xs font-semibold text-white hover:bg-inkMuted disabled:opacity-50"
              >
                {publishing
                  ? "Publicando..."
                  : `Publicar aprobados (${approvedCount})`}
              </button>
            </div>
          </div>

          {missingPriceApproved > 0 && (
            <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-2">
              Atención: {missingPriceApproved} borrador(es) marcado(s) no tienen precio válido; serán omitidos hasta que ingreses su precio en COP.
            </p>
          )}

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {drafts.map((d) => {
              const noPrice = !d.price_cop || d.price_cop <= 0;
              return (
                <div
                  key={d.id}
                  className={`rounded-lg border bg-white p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center ${
                    d.approved ? "border-emerald-300" : "border-sandBorder"
                  }`}
                >
                  <div className="lg:col-span-4 flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={d.approved}
                      onChange={(e) => updateDraft(d.id, { approved: e.target.checked })}
                      className="h-4 w-4 accent-[#9A742B] shrink-0"
                    />
                    {d.image_url ? (
                      <img
                        src={d.image_url}
                        alt={d.title}
                        className="h-14 w-14 rounded-md border border-sandBorder object-cover shrink-0 bg-ivory"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-md border border-dashed border-sandBorder bg-ivory flex items-center justify-center text-[10px] text-inkMuted shrink-0">
                        Sin foto
                      </div>
                    )}
                    <div className="min-w-0 space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-sand px-1.5 py-0.5 text-[10px] font-bold text-ink">
                          Pág. {d.source_page}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            d.confidence === "alta"
                              ? "bg-emerald-100 text-emerald-800"
                              : d.confidence === "media"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-800"
                          }`}
                        >
                          Conf. {d.confidence}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={d.sku}
                        onChange={(e) => updateDraft(d.id, { sku: e.target.value })}
                        placeholder="SKU"
                        className="w-full rounded border border-sandBorder px-2 py-1 text-xs font-mono text-ink"
                      />
                    </div>
                  </div>

                  <div className="lg:col-span-4 space-y-1.5">
                    <input
                      type="text"
                      value={d.title}
                      onChange={(e) => updateDraft(d.id, { title: e.target.value })}
                      placeholder="Nombre del producto"
                      className="w-full rounded border border-sandBorder px-2 py-1 text-xs font-semibold text-ink"
                    />
                    <input
                      type="text"
                      value={d.category}
                      onChange={(e) => updateDraft(d.id, { category: e.target.value })}
                      placeholder="Categoría"
                      className="w-full rounded border border-sandBorder px-2 py-1 text-xs text-inkMuted"
                    />
                  </div>

                  <div className="lg:col-span-4 grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-inkMuted">
                        Precio COP {noPrice ? "(falta!)" : ""}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={d.price_cop ?? ""}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            price_cop: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="Ej. 85000"
                        className={`w-full rounded border px-2 py-1 text-xs font-semibold ${
                          noPrice
                            ? "border-amber-400 bg-amber-50 text-amber-900"
                            : "border-sandBorder bg-white text-ink"
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-inkMuted">
                        Stock (opcional)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={d.stock ?? ""}
                        onChange={(e) =>
                          updateDraft(d.id, {
                            stock: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        placeholder="Sin dato"
                        className="w-full rounded border border-sandBorder bg-white px-2 py-1 text-xs text-ink"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
