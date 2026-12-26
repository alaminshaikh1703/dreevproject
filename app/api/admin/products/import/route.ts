import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import { isFullAdmin } from "@/src/lib/adminRbac";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";
import {
  allocateBarcodePrefixInMemory,
  buildSerialUnitRows,
} from "@/src/lib/serialBarcodes";
import {
  buildProductCsvTemplate,
  parseProductCsv,
  slugifyText,
  type ParsedCsvProductRow,
} from "@/src/lib/productCsv";

const MAX_CSV_ROWS = 500;
const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2MB

function makeShortNumericBarcode(seed = 0) {
  const yy = String(new Date().getFullYear()).slice(-2);
  const rand = String(Math.floor(100000 + Math.random() * 899999));
  const tail = String((Date.now() + seed) % 100).padStart(2, "0");
  return `${yy}${rand}${tail}`;
}

function makeAutoSku(name: string, color: string | null, size: string | null, idx: number) {
  const prefix = name
    .replace(/[^a-zA-Z0-9]+/g, "")
    .slice(0, 4)
    .toUpperCase() || "PROD";
  const c = (color ?? "").replace(/[^a-zA-Z0-9]+/g, "").slice(0, 3).toUpperCase();
  const s = (size ?? "").replace(/[^a-zA-Z0-9]+/g, "").slice(0, 4).toUpperCase();
  const parts = [prefix, c, s].filter(Boolean).join("-");
  return `${parts}-${String(Date.now()).slice(-4)}${idx + 1}`;
}

/**
 * GET /api/admin/products/import -> Downloads the Excel-ready UTF-8 CSV template.
 */
export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const csv = buildProductCsvTemplate();
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="dreevv-products-import-template.csv"',
      "Cache-Control": "no-store",
    },
  });
}

/**
 * POST /api/admin/products/import -> Bulk-imports products + variants + serialized barcodes from CSV.
 */
export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let csvText = "";
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Please upload a valid .csv file." },
          { status: 400 }
        );
      }
      if (file.size > MAX_CSV_BYTES) {
        return NextResponse.json(
          { error: "CSV file is too large (max 2MB)." },
          { status: 400 }
        );
      }
      csvText = await file.text();
    } else {
      const body = await request.json();
      if (typeof body?.csv !== "string" || !body.csv.trim()) {
        return NextResponse.json(
          { error: "CSV content is required." },
          { status: 400 }
        );
      }
      if (body.csv.length > MAX_CSV_BYTES) {
        return NextResponse.json(
          { error: "CSV content is too large (max 2MB)." },
          { status: 400 }
        );
      }
      csvText = body.csv;
    }

    const parsed = parseProductCsv(csvText);
    if (parsed.errors.length > 0 && parsed.rows.length === 0) {
      return NextResponse.json(
        {
          error: parsed.errors[0],
          errors: parsed.errors.slice(0, 20),
        },
        { status: 400 }
      );
    }

    if (parsed.rows.length > MAX_CSV_ROWS) {
      return NextResponse.json(
        {
          error: `Maximum ${MAX_CSV_ROWS} rows per import. Please split your CSV into smaller files.`,
        },
        { status: 400 }
      );
    }

    // Group rows by normalized product name so multiple rows with the same name become variants
    const productGroups = new Map<string, ParsedCsvProductRow[]>();
    for (const row of parsed.rows) {
      const key = row.name.trim().toLowerCase();
      const existing = productGroups.get(key);
      if (existing) {
        existing.push(row);
      } else {
        productGroups.set(key, [row]);
      }
    }

    const canEditCost = isFullAdmin(session.role);

    // Preload existing categories, product slugs, and variant uniqueness sets in parallel
    const [existingCategories, existingProducts, existingVariants] =
      await Promise.all([
        prisma.category.findMany({
          select: { id: true, name: true, slug: true },
        }),
        prisma.product.findMany({
          select: { slug: true },
        }),
        prisma.productVariant.findMany({
          select: { sku: true, barcode: true, barcodePrefix: true },
        }),
      ]);

    const categoryByKey = new Map<string, string>();
    const usedCategorySlugs = new Set<string>();
    for (const c of existingCategories) {
      categoryByKey.set(c.name.trim().toLowerCase(), c.id);
      categoryByKey.set(c.slug.trim().toLowerCase(), c.id);
      usedCategorySlugs.add(c.slug.trim().toLowerCase());
    }

    const usedProductSlugs = new Set(
      existingProducts.map((p) => p.slug.toLowerCase())
    );
    const usedSkus = new Set(
      existingVariants.map((v) => v.sku.toUpperCase())
    );
    const usedBarcodes = new Set(
      existingVariants.map((v) => v.barcode.toUpperCase())
    );
    const reservedPrefixes = new Set(
      existingVariants
        .map((v) => v.barcodePrefix)
        .filter((p): p is string => Boolean(p))
    );

    const createdSlugs: string[] = [];
    let createdProducts = 0;
    let createdVariants = 0;
    let createdUnits = 0;
    let createdCategories = 0;

    await prisma.$transaction(
      async (tx) => {
        // 1. Ensure all referenced categories exist (auto-create missing ones)
        const neededCategories = new Map<string, string>(); // lower -> display name
        for (const rows of productGroups.values()) {
          const catName = rows[0].category.trim();
          const lower = catName.toLowerCase();
          const slugKey = slugifyText(catName);
          if (!categoryByKey.has(lower) && !categoryByKey.has(slugKey)) {
            if (!neededCategories.has(lower)) {
              neededCategories.set(lower, catName);
            }
          }
        }

        for (const [lower, displayName] of neededCategories.entries()) {
          let slug = slugifyText(displayName);
          let suffix = 2;
          while (usedCategorySlugs.has(slug)) {
            slug = `${slugifyText(displayName)}-${suffix++}`;
          }
          usedCategorySlugs.add(slug);

          const createdCat = await tx.category.create({
            data: {
              name: displayName,
              slug,
              showInNavbar: true,
              showOnHomepage: false,
              isActive: true,
            },
            select: { id: true },
          });
          categoryByKey.set(lower, createdCat.id);
          categoryByKey.set(slug, createdCat.id);
          createdCategories++;
        }

        // 2. Create each grouped product + its variants + batch-insert serialized ProductUnits
        let globalVarIdx = 0;
        const allUnitRows: {
          variantId: string;
          serialNumber: number;
          barcode: string;
          status: string;
        }[] = [];

        for (const rows of productGroups.values()) {
          const lead = rows[0];
          const categoryId =
            categoryByKey.get(lead.category.trim().toLowerCase()) ??
            categoryByKey.get(slugifyText(lead.category));
          if (!categoryId) {
            throw new Error(`Could not resolve category "${lead.category}"`);
          }

          let slug = slugifyText(lead.name);
          if (usedProductSlugs.has(slug)) {
            let suffix = 2;
            while (usedProductSlugs.has(`${slug}-${suffix}`)) {
              suffix++;
            }
            slug = `${slug}-${suffix}`;
          }
          usedProductSlugs.add(slug);

          // Collect unique images across rows of the same product
          const mergedImages = Array.from(
            new Set(rows.flatMap((r) => r.images).filter(Boolean))
          );
          const hasColor = rows.some((r) => Boolean(r.color));
          const hasSize = rows.some((r) => Boolean(r.size));
          const leadDescription =
            rows.find((r) => Boolean(r.description))?.description ?? null;

          const variantCreates = rows.map((r) => {
            globalVarIdx++;
            let sku = (r.sku ?? "").trim();
            if (!sku || usedSkus.has(sku.toUpperCase())) {
              do {
                sku = makeAutoSku(lead.name, r.color, r.size, globalVarIdx++);
              } while (usedSkus.has(sku.toUpperCase()));
            }
            usedSkus.add(sku.toUpperCase());

            let barcode = (r.barcode ?? "").trim();
            if (!barcode || usedBarcodes.has(barcode.toUpperCase())) {
              do {
                barcode = makeShortNumericBarcode(globalVarIdx++);
              } while (usedBarcodes.has(barcode.toUpperCase()));
            }
            usedBarcodes.add(barcode.toUpperCase());

            const barcodePrefix = allocateBarcodePrefixInMemory(reservedPrefixes);

            return {
              option1Value: r.color,
              option2Value: r.size,
              sku,
              barcode,
              barcodePrefix,
              nextSerial: Math.max(0, r.stock) + 1,
              costPrice: canEditCost
                ? r.costPrice !== lead.costPrice
                  ? r.costPrice
                  : null
                : null,
              regularPrice:
                r.regularPrice !== lead.regularPrice ? r.regularPrice : null,
              salePrice: r.salePrice !== lead.salePrice ? r.salePrice : null,
              stock: r.stock,
              lowStockThreshold: r.lowStockThreshold,
              batchCode: r.batchCode ?? lead.batchCode,
              isActive: r.isActive,
            };
          });

          const created = await tx.product.create({
            data: {
              name: lead.name,
              slug,
              description: leadDescription,
              brand: lead.brand || "DREEVV",
              gender: lead.gender,
              categoryId,
              batchCode: lead.batchCode,
              costPrice: canEditCost ? lead.costPrice : 0,
              regularPrice: lead.regularPrice,
              salePrice: lead.salePrice,
              images: mergedImages,
              option1Name: hasColor ? "Color" : null,
              option2Name: hasSize ? "Size" : null,
              isActive: lead.isActive,
              variants: { create: variantCreates },
            },
            include: { variants: true },
          });

          createdSlugs.push(created.slug);
          createdProducts++;
          createdVariants += created.variants.length;

          for (const variant of created.variants) {
            if (variant.stock > 0 && variant.barcodePrefix) {
              const unitRows = buildSerialUnitRows(
                variant.id,
                variant.barcodePrefix,
                1,
                variant.stock
              );
              allUnitRows.push(...unitRows);
              createdUnits += unitRows.length;
            }
          }
        }

        if (allUnitRows.length > 0) {
          await tx.productUnit.createMany({ data: allUnitRows });
        }
      },
      { maxWait: 15000, timeout: 45000 }
    );

    revalidateStorefront(createdSlugs);

    return NextResponse.json(
      {
        ok: true,
        createdProducts,
        createdVariants,
        createdUnits,
        createdCategories,
        skippedRows: parsed.errors.length,
        warnings: parsed.errors.slice(0, 20),
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/admin/products/import POST]", err);
    const message = getSafeErrorMessage(err, "Failed to import products CSV.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
