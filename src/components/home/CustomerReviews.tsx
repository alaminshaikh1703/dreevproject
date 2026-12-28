"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { EditorialHeading } from "@/src/components/ui/EditorialHeading";

interface ReviewEntry {
  id: string;
  initials: string;
  author: string;
  timeAgo: string;
  city: string;
  rating: string;
  quote: string;
}

const REVIEWS: readonly ReviewEntry[] = [
  {
    id: "rev-1",
    initials: "RH",
    author: "Rafiq H.",
    timeAgo: "2 weeks ago",
    city: "Dhaka",
    rating: "5.0",
    quote:
      "Leather grain, toe-box shape, and midsole stitching are dead-on. Arrived double-boxed in under 24 hours after QC inspection.",
  },
  {
    id: "rev-2",
    initials: "FK",
    author: "Farhan K.",
    timeAgo: "3 weeks ago",
    city: "Sylhet",
    rating: "5.0",
    quote:
      "Player-issue crest heat-press and breathable jacquard knit feel identical to match-day kits. Cleanest jersey pickup in my rotation.",
  },
  {
    id: "rev-3",
    initials: "ZA",
    author: "Zahin A.",
    timeAgo: "1 month ago",
    city: "Chattogram",
    rating: "5.0",
    quote:
      "True 480GSM boxy drape that holds its shoulder line after repeated washes. Heavyweight structure without feeling stiff.",
  },
  {
    id: "rev-4",
    initials: "TR",
    author: "Tanvir R.",
    timeAgo: "1 month ago",
    city: "Khulna",
    rating: "5.0",
    quote:
      "Visited the Shib Bari Mor showroom and picked up two pairs on the spot. Quality check and packaging are miles ahead of local pages.",
  },
  {
    id: "rev-5",
    initials: "NC",
    author: "Nafisa C.",
    timeAgo: "2 months ago",
    city: "Dhaka",
    rating: "5.0",
    quote:
      "Ordered an oversized tee and structured cap—sizing was accurate to the chart and delivery arrived neatly packed the next day.",
  },
  {
    id: "rev-6",
    initials: "SI",
    author: "Sajid I.",
    timeAgo: "2 months ago",
    city: "Rajshahi",
    rating: "5.0",
    quote:
      "Exchanged my sneaker size hassle-free within 48 hours. Cushioning and suede finish look unreal in person—easily my go-to store.",
  },
];

function GoogleGIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <path
        d="M21.805 12.23c0-.68-.06-1.36-.19-2.02H12v3.83h5.5a4.71 4.71 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.045-4.4 3.045-7.46Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.92.62-2.1.98-3.46.98-2.66 0-4.92-1.8-5.73-4.21H2.86v2.64A10.22 10.22 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.27 13.74a6.13 6.13 0 0 1 0-3.48V7.62H2.86a10.22 10.22 0 0 0 0 8.76l3.41-2.64Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2A10.22 10.22 0 0 0 2.86 7.62l3.41 2.64C7.08 7.85 9.34 6.05 12 6.05Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function CustomerReviews() {
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => window.removeEventListener("resize", updateScrollState);
  }, [updateScrollState]);

  const scrollByCard = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const isDesktop = window.innerWidth >= 640;
    const firstCard = el.querySelector<HTMLElement>("article");
    const cardWidth = firstCard?.offsetWidth ?? (isDesktop ? 286 : 172);
    const gap = isDesktop ? 14 : 10;
    // Desktop advances 2 cards (or remaining track); mobile advances 1 card cleanly
    const step = isDesktop ? (cardWidth + gap) * 2 : cardWidth + gap;
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  };

  const handleCardPointerMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const mx = ((e.clientX - rect.left) / rect.width) * 100;
    const my = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty("--mx", `${mx.toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${my.toFixed(1)}%`);
  };

  return (
    <section
      aria-labelledby="verified-reviews-heading"
      className="relative w-full overflow-hidden bg-[#F4F4F5] pt-12 pb-5 text-[#0A0A0A] md:pt-16 md:pb-7"
    >
      {/* 5 Ambient Floating Glass Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <span className="animate-dreevv-glass-orb absolute top-1/3 left-[8%] h-44 w-44 rounded-full bg-[#E11D2E]/[0.26] blur-[64px] sm:h-56 sm:w-56" />
        <span className="animate-dreevv-glass-orb-alt absolute top-1/2 left-[42%] h-40 w-40 -translate-y-1/2 rounded-full bg-[#E11D2E]/[0.20] blur-[64px] sm:h-52 sm:w-52" />
        <span className="animate-dreevv-glass-orb absolute right-[10%] bottom-10 h-44 w-44 rounded-full bg-[#E11D2E]/[0.24] blur-[64px] sm:h-56 sm:w-56" />
        <span className="animate-dreevv-glass-orb-alt absolute top-[55%] left-[24%] h-24 w-24 rounded-full bg-white/90 blur-[24px]" />
        <span className="animate-dreevv-glass-orb absolute top-[38%] right-[26%] h-28 w-28 rounded-full bg-white/85 blur-[24px]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1680px] px-3 sm:px-6 md:px-10">
        {/* Header Row: Display Heading + Frosted Google Reviews Summary Pill */}
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end md:mb-8">
          <EditorialHeading
            id="verified-reviews-heading"
            eyebrow="REAL COLLECTORS"
            line1="VERIFIED"
            line2="BUYER REVIEWS"
            sticker="10,000+ Sold"
          />

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-white/85 bg-white/55 px-3.5 py-1.5 shadow-[0_6px_18px_rgba(17,17,17,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl sm:self-auto">
            <GoogleGIcon className="h-4 w-4 shrink-0" />
            <span
              aria-label="Average rating 4.9 out of 5.0 stars"
              className="inline-flex items-center gap-1 font-sans text-[13px] leading-none font-bold tabular-nums select-none"
            >
              <span className="tracking-[0.06em] text-[#E11D2E]">★★★★★</span>
              <span className="text-[#111111]">4.9</span>
            </span>
            <span className="font-sans text-[11.5px] font-medium text-[#6B7280]">
              Google Reviews
            </span>
          </div>
        </div>

        {/* Horizontal Frosted-Glass Snap Carousel + Prev/Next Controls */}
        <div className="relative flex items-center sm:gap-3">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            disabled={!canScrollPrev}
            aria-label="Previous reviews"
            className="absolute left-0 z-20 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/85 bg-white/75 text-[#111111] shadow-[0_6px_16px_rgba(17,17,17,0.1),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl transition-all duration-200 hover:scale-105 hover:border-[#E11D2E] hover:bg-[#E11D2E] hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:scale-100 disabled:hover:border-white/85 disabled:hover:bg-white/75 disabled:hover:text-[#111111] sm:static sm:h-8 sm:w-8"
          >
            <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.2} />
          </button>

          <div
            ref={trackRef}
            onScroll={updateScrollState}
            className="no-scrollbar flex flex-1 flex-nowrap gap-2.5 overflow-x-auto py-2 scroll-smooth snap-x snap-mandatory sm:gap-3.5"
          >
            {REVIEWS.map((review) => (
              <article
                key={review.id}
                onMouseMove={handleCardPointerMove}
                className="group relative flex w-[172px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[18px] border border-white/85 bg-gradient-to-br from-white/55 via-white/25 to-white/10 p-3 shadow-[0_14px_34px_rgba(17,17,17,0.06),inset_0_1.5px_1px_rgba(255,255,255,0.95),inset_0_-1px_16px_rgba(225,29,46,0.12)] backdrop-blur-[22px] backdrop-saturate-[180%] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-white hover:shadow-[0_20px_44px_rgba(225,29,46,0.14),inset_0_1.5px_1px_rgba(255,255,255,1),inset_0_-1px_22px_rgba(225,29,46,0.2)] sm:w-[244px] sm:rounded-[22px] sm:p-4 lg:w-[268px] xl:w-[286px]"
              >
                {/* Top Specular Hairline Sheen */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-0 h-[1px] bg-gradient-to-r from-transparent via-white to-transparent opacity-90"
                />

                {/* Interactive Cursor-Tracking Radial Spotlight */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-60 transition-opacity duration-300 group-hover:opacity-100"
                  style={{
                    background:
                      "radial-gradient(220px circle at var(--mx, 25%) var(--my, 20%), rgba(225, 29, 46, 0.22), rgba(255, 255, 255, 0.32) 45%, transparent 78%)",
                  }}
                />

                <div className="relative z-10">
                  {/* Card Header: Avatar Initials + Name/Meta + Google Badge */}
                  <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/85 bg-gradient-to-br from-[#E11D2E]/15 via-white/80 to-[#111111]/10 font-sans text-[10px] font-bold tracking-[0.04em] text-[#111111] shadow-[0_3px_10px_rgba(17,17,17,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] sm:h-9 sm:w-9 sm:text-[11px]">
                        {review.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[11.5px] leading-tight font-semibold text-[#111111] sm:text-[13px]">
                          {review.author}
                        </p>
                        <p className="mt-0.5 truncate font-sans text-[9.5px] font-normal text-[#6B7280] sm:text-[11px]">
                          {review.timeAgo} · {review.city}
                        </p>
                      </div>
                    </div>

                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/85 bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-md sm:h-7 sm:w-7">
                      <GoogleGIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </span>
                  </div>

                  {/* Frosted Star Rating Pill */}
                  <div className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/45 px-2 py-0.5 shadow-[0_4px_12px_rgba(17,17,17,0.04),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-md sm:mt-3 sm:gap-1.5 sm:px-2.5 sm:py-1">
                    <span
                      aria-label="5 out of 5 stars"
                      className="text-[10px] leading-none tracking-[0.12em] text-[#E11D2E] select-none sm:text-[11px] sm:tracking-[0.14em]"
                    >
                      ★★★★★
                    </span>
                    <span className="font-sans text-[9.5px] leading-none font-bold text-[#111111] tabular-nums sm:text-[10.5px]">
                      {review.rating}
                    </span>
                  </div>

                  {/* 4-Line Clamped Review Quote */}
                  <p className="mt-2.5 line-clamp-4 font-sans text-[11.5px] leading-[1.48] font-normal text-[#1F2937] sm:mt-3 sm:text-[13px] sm:leading-[1.55]">
                    {review.quote}
                  </p>
                </div>

                {/* Footer: Google Verified Checkmark */}
                <div className="relative z-10 mt-4 flex items-center gap-1.5 border-t border-black/[0.06] pt-2.5">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E11D2E]">
                    <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                  </span>
                  <span className="font-sans text-[10.5px] font-semibold text-[#111111]/80">
                    Google Verified
                  </span>
                </div>
              </article>
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollByCard(1)}
            disabled={!canScrollNext}
            aria-label="Next reviews"
            className="absolute right-0 z-20 flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/85 bg-white/75 text-[#111111] shadow-[0_6px_16px_rgba(17,17,17,0.1),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl transition-all duration-200 hover:scale-105 hover:border-[#E11D2E] hover:bg-[#E11D2E] hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:scale-100 disabled:hover:border-white/85 disabled:hover:bg-white/75 disabled:hover:text-[#111111] sm:static sm:h-8 sm:w-8"
          >
            <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </section>
  );
}
