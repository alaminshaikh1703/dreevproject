import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Navbar } from "@/src/components/layout/Navbar";
import { ProductDetail } from "@/src/components/catalog/ProductDetail";
import { getAllCatalogSlugs } from "@/src/lib/catalog";
import {
  getLiveCatalogProducts,
  getLiveProductBySlug,
  getLiveRelatedProducts,
} from "@/src/lib/storefront";

export async function generateStaticParams() {
  return getAllCatalogSlugs().map((slug) => ({
    slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getLiveProductBySlug(slug);

  if (!product) {
    return {
      title: "Product Not Found — DREEVV",
    };
  }

  return {
    title: `${product.name} — DREEVV`,
    description: product.shortDescription,
  };
}

function ProductDetailSkeleton() {
  return (
    <div className="w-full overflow-x-clip bg-[#FFFFFF] pb-24">
      <div className="mx-auto w-full max-w-[1360px] px-0 sm:px-6 md:px-10 lg:pt-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* Left gallery skeleton matching mobile full-bleed & 482x721 desktop portrait frame */}
          <div className="lg:col-span-7">
            <div className="aspect-[4/4.4] max-h-[56dvh] w-full animate-pulse bg-[#F4F4F4] lg:hidden" />
            <div className="hidden justify-center gap-3 lg:flex">
              <div className="flex w-20 shrink-0 flex-col gap-2.5">
                <div className="aspect-[482/721] w-full animate-pulse bg-[#F4F4F4]" />
                <div className="aspect-[482/721] w-full animate-pulse bg-[#F4F4F4]" />
                <div className="aspect-[482/721] w-full animate-pulse bg-[#F4F4F4]" />
              </div>
              <div className="aspect-[482/721] w-[482px] max-w-full shrink-0 animate-pulse bg-[#F4F4F4] lg:h-[721px]" />
            </div>
          </div>

          {/* Right details skeleton */}
          <div className="space-y-4 px-4 sm:px-0 lg:col-span-5">
            <div className="h-4 w-32 animate-pulse bg-[#F4F4F4]" />
            <div className="h-9 w-3/4 animate-pulse bg-[#F4F4F4]" />
            <div className="h-7 w-40 animate-pulse bg-[#F4F4F4]" />
            <div className="h-12 w-full animate-pulse bg-[#F4F4F4]" />
            <div className="h-12 w-full animate-pulse bg-[#F4F4F4]" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function ProductDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string }>;
}) {
  await connection();
  const [{ slug }, { color }] = await Promise.all([params, searchParams]);
  const [product, allProducts] = await Promise.all([
    getLiveProductBySlug(slug),
    getLiveCatalogProducts(),
  ]);

  if (!product) {
    notFound();
  }

  const relatedProducts = getLiveRelatedProducts(allProducts, product, 4);

  return (
    <ProductDetail
      product={product}
      relatedProducts={relatedProducts}
      initialColorName={color}
    />
  );
}

export default function ProductDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ color?: string }>;
}) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      {/* Fixed top-0 Frosted Glassy Navbar (no Announcement Marquee on /product/[slug]) */}
      <Navbar />

      {/* Clean top-0 navbar clearance (h-18 = 72px) with zero extra dead space */}
      <main
        id="main-content"
        className="pt-[calc(4.5rem+env(safe-area-inset-top,0px))]"
      >
        <Suspense fallback={<ProductDetailSkeleton />}>
          <ProductDetailContent params={params} searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
