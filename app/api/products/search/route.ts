import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { PRODUCTS } from "@/src/data/products";
import { checkRateLimit } from "@/src/lib/rateLimit";

export interface SearchProductHit {
  id: string;
  name: string;
  slug: string;
  brand: string;
  categoryName: string;
  price: number;
  originalPrice: number | null;
  image: string | null;
}

function extractPrimaryImage(images: unknown, colorImages: unknown): string | null {
  if (Array.isArray(images)) {
    const first = images.find((x): x is string => typeof x === "string" && x.length > 0);
    if (first) return first;
  }
  if (colorImages && typeof colorImages === "object") {
    for (const val of Object.values(colorImages as Record<string, unknown>)) {
      if (Array.isArray(val)) {
        const first = val.find((x): x is string => typeof x === "string" && x.length > 0);
        if (first) return first;
      }
    }
  }
  return null;
}

export async function GET(request: Request) {
  const rateError = checkRateLimit(request, "product-search", 60, 60 * 1000);
  if (rateError) return rateError;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q")?.trim() ?? "").slice(0, 80);

  if (q.length < 1) {
    return NextResponse.json({ products: [] as SearchProductHit[] });
  }

  try {
    const rows = await prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { brand: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { category: { name: { contains: q, mode: "insensitive" } } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        brand: true,
        regularPrice: true,
        salePrice: true,
        images: true,
        colorImages: true,
        category: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    });

    if (rows.length > 0) {
      const products: SearchProductHit[] = rows.map((p) => {
        const hasSale =
          typeof p.salePrice === "number" &&
          p.salePrice > 0 &&
          p.salePrice < p.regularPrice;
        return {
          id: p.id,
          name: p.name,
          slug: p.slug,
          brand: p.brand || "DREEVV",
          categoryName: p.category.name,
          price: hasSale ? (p.salePrice as number) : p.regularPrice,
          originalPrice: hasSale ? p.regularPrice : null,
          image: extractPrimaryImage(p.images, p.colorImages),
        };
      });

      return NextResponse.json(
        { products },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
  } catch {
    // Fall back to static catalog below if DB is unavailable
  }

  // Fallback to static PRODUCTS dataset
  const lower = q.toLowerCase();
  const staticMatches: SearchProductHit[] = PRODUCTS.filter((p) =>
    `${p.name} ${p.category} ${p.subCategory}`.toLowerCase().includes(lower)
  )
    .slice(0, 8)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      brand: "DREEVV",
      categoryName: p.category,
      price: p.price,
      originalPrice: p.originalPrice ?? null,
      image: p.colors[0]?.images[0] ?? null,
    }));

  return NextResponse.json({ products: staticMatches });
}
