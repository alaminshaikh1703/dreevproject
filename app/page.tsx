import fs from "node:fs";
import path from "node:path";
import { Suspense } from "react";
import { connection } from "next/server";
import { StorefrontShell } from "@/src/components/home/StorefrontShell";
import { ShopByCategory } from "@/src/components/home/ShopByCategory";
import { NewArrivals } from "@/src/components/home/NewArrivals";
import { ShopTheFitLookbook } from "@/src/components/home/ShopTheFitLookbook";
import { SplitVideoShowcase } from "@/src/components/home/SplitVideoShowcase";
import { BrandLogoMarquee } from "@/src/components/home/BrandLogoMarquee";
import { CustomerReviews } from "@/src/components/home/CustomerReviews";
import { SectionTransition } from "@/src/components/home/MotionPrimitives";
import {
  getCachedTryTheLooks,
  getLiveCatalogProducts,
  getLiveStorefrontSettings,
} from "@/src/lib/storefront";

const SUPPORTED_LOGO_EXTENSIONS = new Set([
  ".webp",
  ".png",
  ".svg",
  ".jpg",
  ".jpeg",
  ".avif",
]);

function readLogoDirectory(relativeDir: string): string[] {
  const fullDir = path.join(process.cwd(), "public", relativeDir);
  if (!fs.existsSync(fullDir)) {
    return [];
  }

  try {
    return fs
      .readdirSync(fullDir, { withFileTypes: true })
      .filter((entry) => {
        if (!entry.isFile()) return false;
        const name = entry.name;
        if (name.startsWith(".") || name.toLowerCase() === "readme.txt") {
          return false;
        }
        const ext = path.extname(name).toLowerCase();
        return SUPPORTED_LOGO_EXTENSIONS.has(ext);
      })
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(
        (entry) =>
          `/${relativeDir.replace(/\\/g, "/")}/${encodeURIComponent(entry.name)}`
      );
  } catch {
    return [];
  }
}

function getHomepageLogos(): string[] {
  // Primary folder: public/images/logos/ (also picks up existing public/images/logo/ files automatically)
  const fromLogos = readLogoDirectory("images/logos");
  const fromLogo = readLogoDirectory("images/logo");
  return [...fromLogos, ...fromLogo];
}

async function LiveHomeContent({ logos }: { logos: string[] }) {
  await connection();
  const [liveSettings, liveProducts, liveLooks] = await Promise.all([
    getLiveStorefrontSettings(),
    getLiveCatalogProducts(),
    getCachedTryTheLooks(),
  ]);

  return (
    <StorefrontShell liveSettings={liveSettings}>
      <SectionTransition>
        <ShopByCategory
          liveProducts={liveProducts}
          bentoImages={liveSettings.categoryBentoImages}
        />
      </SectionTransition>
      <SectionTransition>
        <NewArrivals liveProducts={liveProducts} />
      </SectionTransition>
      <ShopTheFitLookbook liveLooks={liveLooks} />
      <SplitVideoShowcase
        liveShowcase={{
          mediaType: liveSettings.showcaseMediaType,
          videoUrl: liveSettings.showcaseVideoUrl,
          altVideoUrl: liveSettings.showcaseAltVideoUrl,
          imageUrl: liveSettings.showcaseImageUrl,
          leftImage: liveSettings.showcaseLeftImage,
          rightImage: liveSettings.showcaseRightImage,
        }}
      />
      <BrandLogoMarquee logos={logos} />
      <SectionTransition>
        <CustomerReviews />
      </SectionTransition>
    </StorefrontShell>
  );
}

function HomePageSkeleton() {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111]">
      {/* Hero placeholder */}
      <div className="h-[88svh] w-full animate-pulse bg-[#111111]" />

      {/* Category & New Arrivals placeholders (no hardcoded demo products) */}
      <div className="mx-auto w-full max-w-[1680px] px-2.5 py-16 sm:px-4 md:px-10 md:py-24">
        <div className="mb-8 h-9 w-64 animate-pulse bg-[#ECEFF1]" />
        <div className="grid grid-cols-2 gap-x-1.5 gap-y-6 sm:gap-x-3 md:gap-x-4 md:gap-y-10 lg:grid-cols-4">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="aspect-[4/5] animate-pulse bg-[#F4F4F5]" />
              <div className="h-3.5 w-24 animate-pulse bg-[#ECEFF1]" />
              <div className="h-4 w-40 animate-pulse bg-[#F4F4F5]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const logos = getHomepageLogos();

  return (
    <Suspense fallback={<HomePageSkeleton />}>
      <LiveHomeContent logos={logos} />
    </Suspense>
  );
}
