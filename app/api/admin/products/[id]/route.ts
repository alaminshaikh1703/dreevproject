import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";
import { isFullAdmin } from "@/src/lib/adminRbac";
import { productInputSchema } from "@/src/lib/adminValidators";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";
import {
  allocateBarcodePrefixInMemory,
  buildSerialUnitRows,
  removeAvailableUnits,
} from "@/src/lib/serialBarcodes";

function makeShortNumericBarcode(seed = 0) {
  const yy = String(new Date().getFullYear()).slice(-2);
  const rand = String(Math.floor(100000 + Math.random() * 899999));
  const tail = String((Date.now() + seed) % 100).padStart(2, "0");
  return `${yy}${rand}${tail}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: { variants: true, category: true, collection: true },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const canSeeCost = isFullAdmin(session.role);
  const sanitizedProduct = canSeeCost
    ? product
    : {
        ...product,
        costPrice: 0,
        variants: product.variants.map((v) => ({ ...v, costPrice: null })),
      };

  return NextResponse.json({ product: sanitizedProduct });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();

    if (typeof body.isActive === "boolean" && Object.keys(body).length === 1) {
      const updated = await prisma.product.update({
        where: { id },
        data: { isActive: body.isActive },
      });
      revalidateStorefront([updated.slug]);
      return NextResponse.json({ product: updated });
    }

    const parsed = productInputSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const field = firstIssue?.path?.join(".");
      return NextResponse.json(
        {
          error: firstIssue?.message
            ? `${firstIssue.message}${field ? ` (${field})` : ""}`
            : "Invalid product payload",
        },
        { status: 400 }
      );
    }

    const canEditCost = isFullAdmin(session.role);
    const {
      variants,
      colorImages,
      costPrice: incomingCostPrice,
      ...restProductData
    } = parsed.data;
    const productData = canEditCost
      ? { ...restProductData, costPrice: incomingCostPrice }
      : restProductData;

    const normalizedColorImages =
      colorImages && Object.keys(colorImages).length > 0
        ? Object.fromEntries(
            Object.entries(colorImages)
              .map(([k, arr]) => [k.trim(), arr.filter(Boolean)] as const)
              .filter(([k, arr]) => k.length > 0 && arr.length > 0)
          )
        : null;

    // Preload uniqueness sets outside transaction (prevents P2002 crashes on slug/SKU/barcode collisions)
    const [categoryExists, slugCollision, allVariants] = await Promise.all([
      prisma.category.findUnique({
        where: { id: productData.categoryId },
        select: { id: true },
      }),
      prisma.product.findFirst({
        where: { slug: productData.slug, id: { not: id } },
        select: { id: true },
      }),
      prisma.productVariant.findMany({
        select: {
          id: true,
          productId: true,
          sku: true,
          barcode: true,
          barcodePrefix: true,
        },
      }),
    ]);

    if (!categoryExists) {
      return NextResponse.json(
        { error: "Please select a valid category before saving." },
        { status: 400 }
      );
    }

    const uniqueSlug = slugCollision
      ? `${productData.slug}-${String(Date.now()).slice(-4)}`
      : productData.slug;

    const reservedPrefixes = new Set(
      allVariants
        .map((v) => v.barcodePrefix)
        .filter((p): p is string => Boolean(p))
    );
    // Track SKUs & barcodes owned by OTHER products so this product's own variants keep theirs
    const usedSkus = new Set(
      allVariants
        .filter((v) => v.productId !== id)
        .map((v) => v.sku.toUpperCase())
    );
    const usedBarcodes = new Set(
      allVariants
        .filter((v) => v.productId !== id)
        .map((v) => v.barcode.toUpperCase())
    );

    const updated = await prisma.$transaction(
      async (tx) => {
        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
          include: {
            _count: { select: { orderItems: true } },
            units: {
              orderBy: { serialNumber: "desc" },
              take: 1,
              select: { serialNumber: true },
            },
          },
        });
        const byId = new Map(existingVariants.map((ev) => [ev.id, ev]));
        const bySku = new Map(
          existingVariants.map((ev) => [ev.sku.toUpperCase(), ev])
        );

        await tx.product.update({
          where: { id },
          data: {
            ...productData,
            slug: uniqueSlug,
            colorImages:
              normalizedColorImages &&
              Object.keys(normalizedColorImages).length > 0
                ? normalizedColorImages
                : Prisma.DbNull,
            description: productData.description || null,
            brand: productData.brand || null,
            collectionId: productData.collectionId || null,
            batchCode: productData.batchCode || null,
            salePrice: productData.salePrice ?? null,
            option1Name: productData.option1Name || null,
            option2Name: productData.option2Name || null,
          },
        });

        const keptVariantIds = new Set<string>();
        const batchNewUnitRows: {
          variantId: string;
          serialNumber: number;
          barcode: string;
          status: string;
        }[] = [];

        for (let idx = 0; idx < variants.length; idx++) {
          const v = variants[idx];
          const match =
            (v.id ? byId.get(v.id) : undefined) ?? bySku.get(v.sku.toUpperCase());

          let safeSku = v.sku.trim();
          if (!safeSku || usedSkus.has(safeSku.toUpperCase())) {
            const suffix = String(Date.now()).slice(-4) + String(idx + 1);
            safeSku = `${safeSku || "DRV-VAR"}-${suffix}`;
          }
          usedSkus.add(safeSku.toUpperCase());

          let safeBarcode = v.barcode.trim();
          if (!safeBarcode || usedBarcodes.has(safeBarcode.toUpperCase())) {
            do {
              safeBarcode = makeShortNumericBarcode(idx);
            } while (usedBarcodes.has(safeBarcode.toUpperCase()));
          }
          usedBarcodes.add(safeBarcode.toUpperCase());

          if (match) {
            keptVariantIds.add(match.id);
            const stockDelta = v.stock - match.stock;
            const prefix =
              match.barcodePrefix ??
              allocateBarcodePrefixInMemory(reservedPrefixes);
            const highestExistingSerial = match.units[0]?.serialNumber ?? 0;
            const startSerial = Math.max(
              1,
              match.nextSerial,
              highestExistingSerial + 1
            );
            const nextSerial =
              stockDelta > 0 ? startSerial + stockDelta : startSerial;

            await tx.productVariant.update({
              where: { id: match.id },
              data: {
                option1Value: v.option1Value || null,
                option2Value: v.option2Value || null,
                colorHex: v.colorHex || null,
                variantImage: v.variantImage || null,
                sku: safeSku,
                barcode: safeBarcode,
                barcodePrefix: prefix,
                nextSerial,
                costPrice: canEditCost ? (v.costPrice ?? null) : match.costPrice,
                regularPrice:
                  v.regularPrice && v.regularPrice !== productData.regularPrice
                    ? v.regularPrice
                    : null,
                salePrice:
                  v.salePrice && v.salePrice !== productData.salePrice
                    ? v.salePrice
                    : null,
                stock: v.stock,
                lowStockThreshold: v.lowStockThreshold,
                batchCode: v.batchCode || productData.batchCode || null,
                isActive: v.isActive,
              },
            });

            if (stockDelta > 0) {
              batchNewUnitRows.push(
                ...buildSerialUnitRows(match.id, prefix, startSerial, stockDelta)
              );
            } else if (stockDelta < 0) {
              await removeAvailableUnits(tx, match.id, Math.abs(stockDelta));
            }
          } else {
            const barcodePrefix = allocateBarcodePrefixInMemory(reservedPrefixes);
            const createdVar = await tx.productVariant.create({
              data: {
                productId: id,
                option1Value: v.option1Value || null,
                option2Value: v.option2Value || null,
                colorHex: v.colorHex || null,
                variantImage: v.variantImage || null,
                sku: safeSku,
                barcode: safeBarcode,
                barcodePrefix,
                nextSerial: Math.max(0, v.stock) + 1,
                costPrice: canEditCost ? (v.costPrice ?? null) : null,
                regularPrice:
                  v.regularPrice && v.regularPrice !== productData.regularPrice
                    ? v.regularPrice
                    : null,
                salePrice:
                  v.salePrice && v.salePrice !== productData.salePrice
                    ? v.salePrice
                    : null,
                stock: v.stock,
                lowStockThreshold: v.lowStockThreshold,
                batchCode: v.batchCode || productData.batchCode || null,
                isActive: v.isActive,
              },
            });
            keptVariantIds.add(createdVar.id);
            if (createdVar.stock > 0) {
              batchNewUnitRows.push(
                ...buildSerialUnitRows(
                  createdVar.id,
                  barcodePrefix,
                  1,
                  createdVar.stock
                )
              );
            }
          }
        }

        // Batch-insert all newly minted serialized units in one fast DB call
        if (batchNewUnitRows.length > 0) {
          await tx.productUnit.createMany({
            data: batchNewUnitRows,
            skipDuplicates: true,
          });
        }

        // Safely handle removed variants without breaking order history
        for (const ev of existingVariants) {
          if (keptVariantIds.has(ev.id)) continue;
          if (ev._count.orderItems === 0) {
            await tx.productVariant.delete({ where: { id: ev.id } });
          } else {
            await removeAvailableUnits(tx, ev.id, Math.max(ev.stock, 10000));
            await tx.productVariant.update({
              where: { id: ev.id },
              data: { isActive: false, stock: 0 },
            });
          }
        }

        return tx.product.findUniqueOrThrow({
          where: { id },
          include: { variants: true },
        });
      },
      { maxWait: 10000, timeout: 25000 }
    );

    revalidateStorefront([updated.slug]);
    const safeUpdated = canEditCost
      ? updated
      : {
          ...updated,
          costPrice: 0,
          variants: updated.variants.map((v) => ({ ...v, costPrice: null })),
        };
    return NextResponse.json({ product: safeUpdated });
  } catch (err) {
    console.error("[api/admin/products PATCH]", err);
    const message = getSafeErrorMessage(err, "Failed to update product.");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        slug: true,
        variants: { select: { id: true } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const variantIds = product.variants.map((v) => v.id);
    if (variantIds.length > 0) {
      const orderItemCount = await prisma.orderItem.count({
        where: { variantId: { in: variantIds } },
      });
      if (orderItemCount > 0) {
        return NextResponse.json(
          {
            error: `Cannot permanently delete this product because it is linked to ${orderItemCount} order item${orderItemCount === 1 ? "" : "s"}. Hide (Draft) it instead to keep sales history & reports accurate.`,
            code: "HAS_ORDERS",
            orderCount: orderItemCount,
          },
          { status: 409 }
        );
      }
    }

    await prisma.product.delete({ where: { id } });
    revalidateStorefront([product.slug]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/admin/products DELETE]", err);
    return NextResponse.json(
      { error: "Failed to delete product" },
      { status: 400 }
    );
  }
}
