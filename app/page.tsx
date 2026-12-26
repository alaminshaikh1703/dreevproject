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
  getLiveCatalogProducts,
  getLiveStorefrontSettings,
} from "@/src/lib/storefront";
import { getLiveTryTheLooks } from "@/src/lib/lookbook";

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
    getLiveTryTheLooks(),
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

export default function HomePage() {
  const logos = getHomepageLogos();

  return (
    <Suspense
      fallback={
        <StorefrontShell>
          <SectionTransition>
            <ShopByCategory />
          </SectionTransition>
          <SectionTransition>
            <NewArrivals />
          </SectionTransition>
          <ShopTheFitLookbook />
          <SplitVideoShowcase />
          <BrandLogoMarquee logos={logos} />
          <SectionTransition>
            <CustomerReviews />
          </SectionTransition>
        </StorefrontShell>
      }
    >
      <LiveHomeContent logos={logos} />
    </Suspense>
  );
}
