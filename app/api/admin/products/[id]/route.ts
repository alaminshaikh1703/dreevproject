import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";
import { isFullAdmin } from "@/src/lib/adminRbac";
import { productInputSchema } from "@/src/lib/adminValidators";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";
import {
  allocateBarcodePrefixInMemory,
  buildSerialUnitRows,
  removeAvailableUnits,
} from "@/src/lib/serialBarcodes";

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
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid product payload" },
        { status: 400 }
      );
    }

    const canEditCost = isFullAdmin(session.role);
    const { variants, costPrice: incomingCostPrice, ...restProductData } = parsed.data;
    const productData = canEditCost
      ? { ...restProductData, costPrice: incomingCostPrice }
      : restProductData;

    // Preload all existing prefixes outside transaction for fast in-memory allocation
    const allPrefixes = await prisma.productVariant.findMany({
      where: { barcodePrefix: { not: null } },
      select: { barcodePrefix: true },
    });
    const reservedPrefixes = new Set(
      allPrefixes
        .map((v) => v.barcodePrefix)
        .filter((p): p is string => Boolean(p))
    );

    const updated = await prisma.$transaction(
      async (tx) => {
        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
          include: {
            _count: { select: { orderItems: true } },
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
            colorImages:
              productData.colorImages &&
              Object.keys(productData.colorImages).length > 0
                ? Object.fromEntries(
                    Object.entries(productData.colorImages)
                      .map(([k, arr]) => [k.trim(), arr.filter(Boolean)] as const)
                      .filter(([k, arr]) => k.length > 0 && arr.length > 0)
                  )
                : undefined,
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

        for (const v of variants) {
          const match =
            (v.id ? byId.get(v.id) : undefined) ?? bySku.get(v.sku.toUpperCase());

          if (match) {
            keptVariantIds.add(match.id);
            const stockDelta = v.stock - match.stock;
            const prefix =
              match.barcodePrefix ??
              allocateBarcodePrefixInMemory(reservedPrefixes);
            const startSerial = Math.max(1, match.nextSerial);
            const nextSerial =
              stockDelta > 0 ? startSerial + stockDelta : startSerial;

            await tx.productVariant.update({
              where: { id: match.id },
              data: {
                option1Value: v.option1Value || null,
                option2Value: v.option2Value || null,
                colorHex: v.colorHex || null,
                variantImage: v.variantImage || null,
                sku: v.sku,
                barcode: v.barcode,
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
                sku: v.sku,
                barcode: v.barcode,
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
          await tx.productUnit.createMany({ data: batchNewUnitRows });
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
    return NextResponse.json({ product: updated });
  } catch (err) {
    console.error("[api/admin/products PATCH]", err);
    return NextResponse.json(
      { error: "Failed to update product" },
      { status: 400 }
    );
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
