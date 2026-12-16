export const PRODUCT_CSV_HEADERS = [
  "name*",
  "category*",
  "regular_price*",
  "stock*",
  "brand",
  "gender",
  "cost_price",
  "sale_price",
  "color",
  "size",
  "sku",
  "barcode",
  "batch_code",
  "low_stock_threshold",
  "is_active",
  "description",
  "image_urls",
] as const;

export const PRODUCT_CSV_REQUIRED_COLUMNS = [
  "name*",
  "category*",
  "regular_price*",
  "stock*",
] as const;

export const PRODUCT_CSV_TEMPLATE_ROWS: string[][] = [
  [
    "Air Jordan 1 Low Reverse Mocha",
    "Sneakers",
    "6990",
    "3",
    "Nike",
    "UNISEX",
    "4200",
    "",
    "Mocha",
    "EU 40",
    "",
    "",
    "LOT-2026-01",
    "3",
    "TRUE",
    "Premium low-top sneaker with suede overlays.",
    "",
  ],
  [
    "Air Jordan 1 Low Reverse Mocha",
    "Sneakers",
    "6990",
    "4",
    "Nike",
    "UNISEX",
    "4200",
    "",
    "Mocha",
    "EU 41",
    "",
    "",
    "LOT-2026-01",
    "3",
    "TRUE",
    "",
    "",
  ],
  [
    "DREEVV Heavyweight Boxy Tee",
    "T-Shirts",
    "1490",
    "10",
    "DREEVV",
    "MEN",
    "750",
    "1290",
    "Black",
    "L",
    "",
    "",
    "LOT-2026-02",
    "3",
    "TRUE",
    "280 GSM combed cotton oversized fit.",
    "",
  ],
];

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Builds an Excel-friendly UTF-8 CSV template (with BOM so Excel preserves symbols/UTF-8).
 */
export function buildProductCsvTemplate(): string {
  const lines = [
    PRODUCT_CSV_HEADERS.map(escapeCsvCell).join(","),
    ...PRODUCT_CSV_TEMPLATE_ROWS.map((row) =>
      row.map(escapeCsvCell).join(",")
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

/**
 * RFC-4180 compliant CSV parser supporting quoted commas, escaped quotes, and CRLF/LF.
 */
export function parseCsvText(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

export function normalizeCsvHeader(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\*+$/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export interface ParsedCsvProductRow {
  rowNumber: number;
  name: string;
  category: string;
  regularPrice: number;
  stock: number;
  brand: string | null;
  gender: "MEN" | "WOMEN" | "UNISEX";
  costPrice: number;
  salePrice: number | null;
  color: string | null;
  size: string | null;
  sku: string | null;
  barcode: string | null;
  batchCode: string | null;
  lowStockThreshold: number;
  isActive: boolean;
  description: string | null;
  images: string[];
}

export interface CsvParseResult {
  rows: ParsedCsvProductRow[];
  errors: string[];
}

function parseOptionalInt(raw: string): number | null {
  const cleaned = raw.replace(/[৳$,\s]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return NaN;
  return Math.round(num);
}

function parseBool(raw: string, fallback: boolean): boolean {
  const val = raw.trim().toLowerCase();
  if (!val) return fallback;
  if (["true", "1", "yes", "y", "live", "active"].includes(val)) return true;
  if (["false", "0", "no", "n", "draft", "hidden", "inactive"].includes(val)) {
    return false;
  }
  return fallback;
}

function parseGender(raw: string): "MEN" | "WOMEN" | "UNISEX" {
  const val = raw.trim().toUpperCase();
  if (val === "MEN" || val === "MALE" || val === "M") return "MEN";
  if (val === "WOMEN" || val === "FEMALE" || val === "W") return "WOMEN";
  return "UNISEX";
}

export function parseProductCsv(csvText: string): CsvParseResult {
  const matrix = parseCsvText(csvText);
  if (matrix.length < 2) {
    return {
      rows: [],
      errors: ["CSV file must contain a header row and at least 1 product row."],
    };
  }

  const headerMap = new Map<string, number>();
  matrix[0].forEach((col, idx) => {
    const key = normalizeCsvHeader(col);
    if (key) headerMap.set(key, idx);
  });

  const getCell = (row: string[], ...aliases: string[]): string => {
    for (const alias of aliases) {
      const idx = headerMap.get(alias);
      if (idx !== undefined) {
        return (row[idx] ?? "").trim();
      }
    }
    return "";
  };

  // Verify mandatory columns exist in header
  const missingHeaders: string[] = [];
  if (!headerMap.has("name") && !headerMap.has("product_name")) {
    missingHeaders.push("name*");
  }
  if (!headerMap.has("category") && !headerMap.has("category_name")) {
    missingHeaders.push("category*");
  }
  if (!headerMap.has("regular_price") && !headerMap.has("price")) {
    missingHeaders.push("regular_price*");
  }
  if (!headerMap.has("stock") && !headerMap.has("quantity") && !headerMap.has("qty")) {
    missingHeaders.push("stock*");
  }

  if (missingHeaders.length > 0) {
    return {
      rows: [],
      errors: [
        `Missing mandatory column(s): ${missingHeaders.join(", ")}. Please use the CSV template.`,
      ],
    };
  }

  const rows: ParsedCsvProductRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    const rowNumber = i + 1;

    const name = getCell(rawRow, "name", "product_name");
    const category = getCell(rawRow, "category", "category_name");
    const regularPriceRaw = getCell(rawRow, "regular_price", "price");
    const stockRaw = getCell(rawRow, "stock", "quantity", "qty");

    if (!name || name.length < 2) {
      errors.push(`Row ${rowNumber}: "name*" is required (at least 2 characters).`);
      continue;
    }
    if (!category || category.length < 2) {
      errors.push(`Row ${rowNumber}: "category*" is required.`);
      continue;
    }

    const regularPrice = parseOptionalInt(regularPriceRaw);
    if (regularPrice === null || Number.isNaN(regularPrice) || regularPrice < 1) {
      errors.push(
        `Row ${rowNumber}: "regular_price*" must be a valid number greater than 0.`
      );
      continue;
    }

    const stock = parseOptionalInt(stockRaw);
    if (stock === null || Number.isNaN(stock) || stock < 0) {
      errors.push(`Row ${rowNumber}: "stock*" must be 0 or a positive whole number.`);
      continue;
    }

    const costRaw = getCell(rawRow, "cost_price", "cost");
    const costParsed = parseOptionalInt(costRaw);
    if (costParsed !== null && (Number.isNaN(costParsed) || costParsed < 0)) {
      errors.push(`Row ${rowNumber}: "cost_price" must be 0 or higher.`);
      continue;
    }

    const saleRaw = getCell(rawRow, "sale_price", "discount_price");
    const saleParsed = parseOptionalInt(saleRaw);
    if (saleParsed !== null && (Number.isNaN(saleParsed) || saleParsed < 1)) {
      errors.push(`Row ${rowNumber}: "sale_price" must be blank or greater than 0.`);
      continue;
    }

    const thresholdRaw = getCell(rawRow, "low_stock_threshold");
    const thresholdParsed = parseOptionalInt(thresholdRaw);
    const lowStockThreshold =
      thresholdParsed !== null && !Number.isNaN(thresholdParsed) && thresholdParsed >= 0
        ? thresholdParsed
        : 3;

    const imagesRaw = getCell(rawRow, "image_urls", "images", "image_url", "image");
    const images = imagesRaw
      ? imagesRaw
          .split("|")
          .map((u) => u.trim())
          .filter(Boolean)
      : [];

    rows.push({
      rowNumber,
      name,
      category,
      regularPrice,
      stock,
      brand: getCell(rawRow, "brand") || null,
      gender: parseGender(getCell(rawRow, "gender")),
      costPrice: costParsed ?? 0,
      salePrice: saleParsed,
      color: getCell(rawRow, "color", "option1", "option1_value") || null,
      size: getCell(rawRow, "size", "option2", "option2_value") || null,
      sku: getCell(rawRow, "sku") || null,
      barcode: getCell(rawRow, "barcode") || null,
      batchCode: getCell(rawRow, "batch_code", "batch", "lot") || null,
      lowStockThreshold,
      isActive: parseBool(getCell(rawRow, "is_active", "active", "status"), true),
      description: getCell(rawRow, "description") || null,
      images,
    });
  }

  return { rows, errors };
}

export function slugifyText(raw: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `item-${Date.now().toString(36)}`;
}
