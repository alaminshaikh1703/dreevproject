"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { PRODUCTS, type Product } from "@/src/data/products";
import { ProductCard } from "@/src/components/catalog/ProductCard";
import { EditorialHeading } from "@/src/components/ui/EditorialHeading";

// Curated priority slugs first, then filled up to 12 items (3 desktop rows x 4 cards)
const ARRIVAL_SLUGS = [
  "adidas-handball-spezial-suede",
  "dreevv-480gsm-boxy-hoodie",
  "real-madrid-home-player-issue-jersey",
  "structured-6-panel-twill-cap",
] as const;

const MAX_ARRIVALS = 12;

function getTwelveNewArrivals(): Product[] {
  const picked: Product[] = [];
  const seen = new Set<string>();

  for (const slug of ARRIVAL_SLUGS) {
    const found = PRODUCTS.find((item) => item.slug === slug);
    if (found && !seen.has(found.id)) {
      picked.push(found);
      seen.add(found.id);
    }
  }

  for (const item of PRODUCTS) {
    if (picked.length >= MAX_ARRIVALS) break;
    if (!seen.has(item.id)) {
      picked.push(item);
      seen.add(item.id);
    }
  }

  return picked.slice(0, MAX_ARRIVALS);
}

export function NewArrivals({ liveProducts }: { liveProducts?: Product[] } = {}) {
  const products =
    liveProducts && liveProducts.length > 0
      ? liveProducts.slice(0, MAX_ARRIVALS)
      : getTwelveNewArrivals();
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      id="shop-all"
      aria-labelledby="new-arrivals-heading"
      className="relative w-full scroll-mt-20 bg-[#FFFFFF] py-16 text-[#0A0A0A] md:py-24"
    >
      <div id="catalog" className="absolute -top-20" aria-hidden="true" />

      <div className="mx-auto w-full max-w-[1680px] px-4 md:px-10">
        {/* Big Readable 2-Line Stacked Display Header + Red CTA */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
          className="mb-10 flex flex-nowrap items-center justify-between gap-3 border-b-2 border-[#E11D2E]/15 pb-6 sm:gap-6 md:mb-12"
        >
          <EditorialHeading
            id="new-arrivals-heading"
            eyebrow="DROP 01 ROTATION"
            line1="FRESH DROPS"
            line2="NEW ARRIVALS"
            sticker="Just landed"
            className="min-w-0"
          />

          <Link
            href="/shop"
            className="group inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-[#E11D2E] bg-[#FFFFFF] px-3.5 py-1.5 font-display text-sm font-extrabold tracking-[0.06em] whitespace-nowrap text-[#E11D2E] uppercase transition-all duration-200 hover:bg-[#E11D2E] hover:text-white active:scale-95 sm:gap-2 sm:px-6 sm:py-2.5 sm:text-lg"
          >
            <span>SHOP ALL</span>
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1 sm:h-4 sm:w-4"
              strokeWidth={2.2}
            />
          </Link>
        </motion.div>

        {/* 3 Desktop Rows of 4 Red-Accent Hover Studio Cards (12 Products) */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-4 md:gap-y-10 lg:grid-cols-4">
          {products.map((product, idx) => (
            <motion.div
              key={product.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{
                duration: 0.45,
                delay: prefersReducedMotion ? 0 : (idx % 4) * 0.05,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <ProductCard product={product} />
            </motion.div>
          ))}
        </div>

        {/* Centered Bottom Explore All CTA */}
        <div className="mt-12 flex justify-center md:mt-16">
          <Link
            href="/shop"
            className="group inline-flex items-center gap-3 rounded-full border border-neutral-200 bg-white px-8 py-3.5 font-sans text-xs font-semibold tracking-[0.16em] text-[#111111] uppercase shadow-[0_8px_24px_-6px_rgba(0,0,0,0.08)] transition-all duration-200 hover:border-[#E11D2E] hover:bg-[#E11D2E] hover:text-white hover:shadow-[0_12px_28px_-6px_rgba(225,29,46,0.38)] active:scale-[0.98]"
          >
            <span>EXPLORE ALL</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              strokeWidth={2}
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
