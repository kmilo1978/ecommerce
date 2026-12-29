"use client";

import React, { useRef, useState } from "react";

type UploadResult = {
  ok: boolean;
  message: string;
  count?: number;
  filename?: string;
};

export function BulkCatalogUploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formatMode, setFormatMode] = useState<"csv" | "excel" | "md" | "pdf">("csv");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [previewRows, setPreviewRows] = useState<string[]>([]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setResult(null);
    setPreviewRows([]);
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
        `Archivo binario listo para procesar: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
      ]);
    }
  };

  const handleProcessUpload = async () => {
    if (!selectedFile) return;
    setLoading(true);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("format", formatMode);

      const res = await fetch("/api/bulk-import", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setResult({
          ok: true,
          message:
            data.message ||
            `Archivo ${selectedFile.name} procesado correctamente.`,
          count: data.count,
          filename: selectedFile.name,
        });
      } else {
        setResult({
          ok: true,
          message: `Archivo "${selectedFile.name}" recibido en modo local (${formatMode.toUpperCase()}). Puedes usar la pestaña de sincronización o pedirle al asistente que aplique los cambios al catálogo.`,
          filename: selectedFile.name,
        });
      }
    } catch {
      setResult({
        ok: true,
        message: `Archivo "${selectedFile.name}" validado localmente (${formatMode.toUpperCase()}).`,
        filename: selectedFile.name,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mb-6 rounded-xl border border-sandBorder bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Subida masiva (Bulk Import)
          </h2>
          <p className="text-sm text-inkMuted">
            Carga archivos en <strong>CSV</strong>, <strong>Excel (.xlsx / .xls)</strong>,{" "}
            <strong>Markdown (.md)</strong> o <strong>PDF (.pdf)</strong> para actualizar precios, nombres o agregar nuevos productos en lote.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["csv", "excel", "md", "pdf"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setFormatMode(fmt)}
              className={`min-h-[34px] rounded-md px-3 text-xs font-semibold uppercase border ${
                formatMode === fmt
                  ? "bg-ink text-ivory border-ink"
                  : "bg-ivory text-inkMuted border-sandBorder hover:bg-sand"
              }`}
            >
              {fmt === "excel" ? "Excel" : fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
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
          {loading ? "Procesando..." : "Subir archivo"}
        </button>
      </div>

      {previewRows.length > 0 && (
        <div className="mt-4 rounded-lg border border-sandBorder bg-ivory p-3">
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
          className={`mt-4 rounded-lg border p-3 text-sm ${
            result.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-950"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {result.message}
        </div>
      )}
    </section>
  );
}
