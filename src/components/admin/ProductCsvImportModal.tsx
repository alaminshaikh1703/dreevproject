"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import {
  PRODUCT_CSV_REQUIRED_COLUMNS,
  parseProductCsv,
  type CsvParseResult,
} from "@/src/lib/productCsv";

interface ImportSummary {
  createdProducts: number;
  createdVariants: number;
  createdUnits: number;
  createdCategories: number;
  skippedRows: number;
  warnings: string[];
}

export function ProductCsvImportModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (summary: ImportSummary) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CsvParseResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportSummary | null>(null);

  const groupedProductCount = useMemo(() => {
    if (!preview) return 0;
    return new Set(preview.rows.map((r) => r.name.trim().toLowerCase())).size;
  }, [preview]);

  const totalUnitsPreview = useMemo(() => {
    if (!preview) return 0;
    return preview.rows.reduce((sum, r) => sum + r.stock, 0);
  }, [preview]);

  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    setError(null);
    setResult(null);
    if (!file) {
      setPreview(null);
      return;
    }

    try {
      const text = await file.text();
      setPreview(parseProductCsv(text));
    } catch {
      setPreview(null);
      setError("Could not read the selected CSV file.");
    }
  };

  const handleImport = async () => {
    if (!selectedFile || !preview || preview.rows.length === 0) return;
    setImporting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(data?.error || `Import failed (HTTP ${res.status}).`);
        return;
      }

      const summary: ImportSummary = {
        createdProducts: Number(data?.createdProducts ?? 0),
        createdVariants: Number(data?.createdVariants ?? 0),
        createdUnits: Number(data?.createdUnits ?? 0),
        createdCategories: Number(data?.createdCategories ?? 0),
        skippedRows: Number(data?.skippedRows ?? 0),
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
      };
      setResult(summary);
      onImported(summary);
    } catch {
      setError("Network error while importing CSV.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import Products via CSV"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#ECEEF2] bg-white shadow-2xl"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#ECEEF2] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D2E]">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="font-sans text-[15px] font-semibold text-[#111111]">
                Import Products (CSV / Excel)
              </h3>
              <p className="font-sans text-[11px] text-[#6B7280]">
                Bulk add products, variants, stock &amp; serialized barcodes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#F4F4F5] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* Step 1: Download Template */}
          <div className="rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-sans text-[12px] font-semibold text-[#111111]">
                  Step 1 · Download CSV Template
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-[#6B7280]">
                  Open in Excel or Google Sheets, fill rows, and save as{" "}
                  <span className="font-mono font-semibold text-[#111111]">
                    .csv
                  </span>
                </p>
              </div>
              <a
                href="/api/admin/products/import"
                download="dreevv-products-import-template.csv"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#111111] bg-white px-3 font-sans text-[12px] font-semibold text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Template</span>
              </a>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-[#ECEEF2] pt-3 text-[11px] text-[#4B5563]">
              <p>
                <span className="font-semibold text-[#E11D2E]">
                  Mandatory columns:
                </span>{" "}
                <span className="font-mono text-[#111111]">
                  {PRODUCT_CSV_REQUIRED_COLUMNS.join(", ")}
                </span>
              </p>
              <p>
                <span className="font-semibold text-[#111111]">
                  Optional columns:
                </span>{" "}
                <span className="font-mono text-[#6B7280]">
                  brand, gender, cost_price, sale_price, color, size, sku,
                  barcode, batch_code, low_stock_threshold, is_active,
                  description, image_urls
                </span>
              </p>
              <p className="text-[#6B7280]">
                Tip: Use the same{" "}
                <span className="font-mono font-semibold text-[#111111]">
                  name*
                </span>{" "}
                on multiple rows to add multiple sizes/colors to the same
                product. Leave{" "}
                <span className="font-mono text-[#111111]">sku</span> &amp;{" "}
                <span className="font-mono text-[#111111]">barcode</span> blank
                to auto-generate them.
              </p>
            </div>
          </div>

          {/* Step 2: Upload CSV */}
          <div>
            <p className="mb-2 font-sans text-[12px] font-semibold text-[#111111]">
              Step 2 · Upload Your Filled CSV File
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#D1D5DB] bg-white px-4 py-6 text-center transition-colors hover:border-[#111111] hover:bg-[#FAFAFA]"
            >
              <Upload className="h-5 w-5 text-[#6B7280]" />
              <span className="font-sans text-[12px] font-semibold text-[#111111]">
                {selectedFile
                  ? selectedFile.name
                  : "Click to choose a .csv file"}
              </span>
              <span className="font-sans text-[11px] text-[#6B7280]">
                Max 500 rows · UTF-8 CSV from Excel or Google Sheets
              </span>
            </button>
          </div>

          {/* Client-side Validation Preview */}
          {preview && !result && (
            <div className="space-y-2 rounded-xl border border-[#ECEEF2] bg-white p-3.5 text-[12px]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                  {groupedProductCount} product
                  {groupedProductCount === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-[#F6F7F9] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#111111]">
                  {preview.rows.length} variant row
                  {preview.rows.length === 1 ? "" : "s"}
                </span>
                <span className="rounded-full bg-[#FFF1F2] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#E11D2E]">
                  {totalUnitsPreview} serial barcode
                  {totalUnitsPreview === 1 ? "" : "s"} to mint
                </span>
              </div>

              {preview.errors.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
                  <p className="font-semibold">
                    {preview.errors.length} row issue
                    {preview.errors.length === 1 ? "" : "s"} detected:
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {preview.errors.slice(0, 6).map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                    {preview.errors.length > 6 && (
                      <li>...and {preview.errors.length - 6} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[12px] text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Result */}
          {result && (
            <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-[12px] text-emerald-800">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4" />
                <span>Import completed successfully!</span>
              </div>
              <p>
                Created <strong>{result.createdProducts}</strong> product
                {result.createdProducts === 1 ? "" : "s"},{" "}
                <strong>{result.createdVariants}</strong> variant
                {result.createdVariants === 1 ? "" : "s"}, and{" "}
                <strong>{result.createdUnits}</strong> serialized barcode
                {result.createdUnits === 1 ? "" : "s"}
                {result.createdCategories > 0
                  ? ` (+${result.createdCategories} new categor${result.createdCategories === 1 ? "y" : "ies"})`
                  : ""}
                .
              </p>
              {result.skippedRows > 0 && (
                <p className="text-amber-800">
                  Skipped {result.skippedRows} invalid row
                  {result.skippedRows === 1 ? "" : "s"}.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#ECEEF2] bg-white px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-4 font-sans text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
          >
            {result ? "Done" : "Cancel"}
          </button>
          {!result && (
            <button
              type="button"
              disabled={
                importing || !selectedFile || !preview || preview.rows.length === 0
              }
              onClick={() => void handleImport()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#E11D2E] px-4 font-sans text-[13px] font-semibold text-white transition-colors hover:bg-[#C81626] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>
                {importing
                  ? "Importing..."
                  : `Import ${groupedProductCount || ""} Product${groupedProductCount === 1 ? "" : "s"}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
