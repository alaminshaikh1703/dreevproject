import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import type { ColorSizeVariantInfo } from "@/src/lib/catalog";

/**
 * Ultra-lightweight live stock endpoint for product detail pages.
 * Guarantees real-time stock accuracy across separate POS and Storefront Node.js apps
 * sharing the same PostgreSQL database (no stale RSC/router cache).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const cleanSlug = slug?.trim();
    if (!cleanSlug || cleanSlug.length > 200) {
      return NextResponse.json(
        { error: "Invalid product slug" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const dbProduct = await prisma.product.findFirst({
      where: {
        slug: { equals: cleanSlug, mode: "insensitive" },
        isActive: true,
      },
      select: {
        id: true,
        regularPrice: true,
        salePrice: true,
        variants: {
          where: { isActive: true },
          select: {
            id: true,
            option1Value: true,
            option2Value: true,
            regularPrice: true,
            salePrice: true,
            stock: true,
          },
        },
      },
    });

    if (!dbProduct) {
      return NextResponse.json(
        { error: "Product not found" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const baseHasSale =
      dbProduct.salePrice !== null &&
      dbProduct.salePrice < dbProduct.regularPrice;
    const basePrice = baseHasSale
      ? dbProduct.salePrice!
      : dbProduct.regularPrice;

    const sizeStock: Record<string, number> = {};
    const colorSizeVariants: Record<string, ColorSizeVariantInfo[]> = {};
    let totalStock = 0;

    for (const v of dbProduct.variants) {
      const size = v.option2Value?.trim() || "One Size";
      const colorName = v.option1Value?.trim() || "Default";
      sizeStock[size] = (sizeStock[size] ?? 0) + v.stock;
      totalStock += v.stock;

      const varPrice =
        v.salePrice && v.salePrice > 0
          ? v.salePrice
          : v.regularPrice && v.regularPrice > 0
            ? v.regularPrice
            : basePrice;

      if (!colorSizeVariants[colorName]) {
        colorSizeVariants[colorName] = [];
      }
      colorSizeVariants[colorName].push({
        size,
        stock: v.stock,
        variantId: v.id,
        price: varPrice,
      });
    }

    return NextResponse.json(
      {
        inStock: dbProduct.variants.length > 0 ? totalStock > 0 : true,
        totalStock,
        sizeStock,
        colorSizeVariants,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("[api/products/[slug]/stock GET]", err);
    return NextResponse.json(
      { error: "Failed to load live stock" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
