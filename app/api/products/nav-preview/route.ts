import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import type { StoreCategory } from "@/src/config/store";

export interface NavPreviewProduct {
  id: string;
  slug: string;
  name: string;
  category: StoreCategory;
  dbCategoryName: string;
  subCategory: string;
  gender: "men" | "women" | "unisex";
  price: number;
  originalPrice?: number;
  discountLabel?: string;
  badge?: string;
  image: string;
  stock: number;
}

function normalizeStoreCategory(name: string): StoreCategory {
  const lower = name.toLowerCase();
  if (lower.includes("sneaker") || lower.includes("shoe")) return "Sneakers";
  if (lower.includes("jersey")) return "Jerseys";
  if (lower.includes("cap") || lower.includes("hat")) return "Caps";
  if (
    lower.includes("accessor") ||
    lower.includes("bag") ||
    lower.includes("belt") ||
    lower.includes("sock")
  ) {
    return "Accessories";
  }
  return "Garments";
}

/**
 * Lightweight live catalog feed for the Navbar mega-menu.
 * Returns ONLY active, currently in-stock products from PostgreSQL (never demo data).
 */
export async function GET() {
  try {
    const dbProducts = await prisma.product.findMany({
      where: {
        isActive: true,
        variants: {
          some: {
            isActive: true,
            stock: { gt: 0 },
          },
        },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        brand: true,
        gender: true,
        regularPrice: true,
        salePrice: true,
        images: true,
        isNew: true,
        category: { select: { name: true } },
        variants: {
          where: { isActive: true, stock: { gt: 0 } },
          select: {
            stock: true,
            variantImage: true,
            regularPrice: true,
            salePrice: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 48,
    });

    const products: NavPreviewProduct[] = dbProducts.map((p) => {
      const totalStock = p.variants.reduce((sum, v) => sum + v.stock, 0);
      const rawImages = Array.isArray(p.images)
        ? p.images.filter((x): x is string => typeof x === "string" && x.length > 0)
        : [];
      const firstVariantImg = p.variants.find((v) => v.variantImage)?.variantImage;
      const image = rawImages[0] ?? firstVariantImg ?? "";

      const hasSale = p.salePrice !== null && p.salePrice < p.regularPrice;
      const price = hasSale ? p.salePrice! : p.regularPrice;
      const originalPrice = hasSale ? p.regularPrice : undefined;
      const discountLabel =
        hasSale && originalPrice
          ? `${Math.round(((originalPrice - price) / originalPrice) * 100)}% OFF`
          : undefined;

      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        category: normalizeStoreCategory(p.category.name),
        dbCategoryName: p.category.name,
        subCategory: p.brand || p.category.name,
        gender:
          p.gender === "MEN"
            ? "men"
            : p.gender === "WOMEN"
              ? "women"
              : "unisex",
        price,
        originalPrice,
        discountLabel,
        badge: p.isNew ? "New Arrival" : undefined,
        image,
        stock: totalStock,
      };
    });

    return NextResponse.json(
      { products },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (err) {
    console.error("[api/products/nav-preview GET]", err);
    return NextResponse.json(
      { products: [] },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
