"use client";

import { useMemo, useState, type MouseEvent } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Heart } from "lucide-react";
import { formatPrice } from "@/src/config/store";
import type { Product } from "@/src/data/products";
import { useCart } from "@/src/context/CartContext";
import {
  getDiscountPercent,
  hasVisibleColorSwatches,
  isNewArrivalProduct,
  isProductInStock,
} from "@/src/lib/catalog";

interface ProductCardProps {
  product: Product;
}

interface MiniThumbOption {
  id: string;
  label: string;
  src: string;
  colorIdx: number;
}

function getCategoryDisplayLabel(category: Product["category"]): string {
  if (category === "Jerseys") return "Football Jerseys";
  return category;
}

export function ProductCard({ product }: ProductCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const { isWishlisted, toggleWishlist } = useCart();

  const [selectedThumbIdx, setSelectedThumbIdx] = useState(0);
  const [hoveredThumbIdx, setHoveredThumbIdx] = useState<number | null>(null);
  const [isCardHovered, setIsCardHovered] = useState(false);

  const showColorSwatches = hasVisibleColorSwatches(product.colors);

  // Build 2–4 mini thumbnails only when product has 2+ real visible colors
  const miniThumbs = useMemo<MiniThumbOption[]>(() => {
    if (!showColorSwatches) return [];
    return product.colors.slice(0, 4).map((color, idx) => ({
      id: `color-${idx}-${color.name}`,
      label: color.name,
      src: color.images[0] ?? "",
      colorIdx: idx,
    }));
  }, [product.colors, showColorSwatches]);

  const activeThumbIdx = hoveredThumbIdx ?? selectedThumbIdx;
  const activeThumb = miniThumbs[activeThumbIdx] ?? miniThumbs[0];
  const activeColor =
    product.colors[activeThumb?.colorIdx ?? 0] ?? product.colors[0];

  const primaryImg = activeThumb?.src || activeColor?.images[0] || "";
  const secondAngleImg = activeColor?.images[1] ?? primaryImg;
  const showSecondAngle =
    isCardHovered &&
    hoveredThumbIdx === null &&
    selectedThumbIdx === 0 &&
    secondAngleImg !== primaryImg;

  const inStock = isProductInStock(product);
  const discountPct = getDiscountPercent(product);
  const isNew = isNewArrivalProduct(product);
  const wishlisted = isWishlisted(product.id);

  const microStatus = !inStock
    ? "Sold out"
    : isNew
      ? "New"
      : product.badge &&
          !product.badge.toLowerCase().includes("off") &&
          !product.badge.toLowerCase().includes("sale")
        ? product.badge
        : null;

  const metaLine4Parts = [
    showColorSwatches ? `${product.colors.length} colors` : null,
    microStatus,
  ].filter(Boolean);

  const handleWishlistClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  const handleMiniThumbClick = (
    e: MouseEvent<HTMLButtonElement>,
    idx: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedThumbIdx(idx);
    setHoveredThumbIdx(null);
  };

  const handleCardMouseEnter = () => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      setIsCardHovered(true);
    }
  };

  return (
    <Link
      href={
        showColorSwatches && activeColor?.name
          ? `/product/${product.slug}?color=${encodeURIComponent(activeColor.name)}`
          : `/product/${product.slug}`
      }
      onMouseEnter={handleCardMouseEnter}
      onMouseLeave={() => {
        setIsCardHovered(false);
        setHoveredThumbIdx(null);
      }}
      className="group relative flex min-w-0 flex-col rounded-none bg-[#FFFFFF] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] lg:border lg:border-transparent lg:hover:border-[#111111]"
    >
      {/* Sharp Full-Bleed Portrait Image Container (Zero Inner Padding / Gray Borders) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-none bg-[#F4F4F5] p-0">
        {/* Top-Right Minimal Bare Wishlist Heart Button */}
        <motion.button
          type="button"
          whileTap={shouldReduceMotion ? undefined : { scale: 0.84 }}
          transition={{ type: "spring", stiffness: 520, damping: 22 }}
          onClick={handleWishlistClick}
          aria-label={
            wishlisted
              ? `Remove ${product.name} from wishlist`
              : `Add ${product.name} to wishlist`
          }
          aria-pressed={wishlisted}
          className="absolute top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-none text-[#111111] transition-colors duration-150 before:absolute before:-inset-1 before:content-[''] hover:text-[#E11D2E] focus-visible:outline-2 focus-visible:outline-[#0A0A0A] sm:top-2.5 sm:right-2.5"
        >
          <motion.span
            key={wishlisted ? "saved" : "unsaved"}
            initial={wishlisted && !shouldReduceMotion ? { scale: 0.7 } : false}
            animate={
              wishlisted && !shouldReduceMotion
                ? { scale: [0.7, 1.35, 0.92, 1] }
                : { scale: 1 }
            }
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-center"
          >
            <Heart
              className={`h-4 w-4 transition-colors ${
                wishlisted ? "text-[#E11D2E]" : ""
              }`}
              strokeWidth={1.7}
              fill={wishlisted ? "#E11D2E" : "none"}
            />
          </motion.span>
        </motion.button>

        {/* Primary Full-Bleed Variant Image */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={primaryImg}
          alt={
            showColorSwatches && activeColor?.name
              ? `${product.name} — ${activeColor.name}`
              : product.name
          }
          loading="lazy"
          decoding="async"
          className={`h-full w-full object-cover object-center ${
            !inStock ? "opacity-60 grayscale" : ""
          } ${
            secondAngleImg && secondAngleImg !== primaryImg
              ? `transition-opacity duration-200 ease-out ${
                  showSecondAngle ? "opacity-0" : "opacity-100"
                }`
              : `transition-transform duration-300 ease-out ${
                  isCardHovered ? "scale-[1.05]" : "scale-100"
                }`
          }`}
        />

        {/* 2nd-Angle Image Swap on Desktop Hover */}
        {secondAngleImg && secondAngleImg !== primaryImg && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={secondAngleImg}
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-200 ease-out ${
              showSecondAngle ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>

      {/* Clean Minimal Editorial Card Info Area */}
      <div className="flex min-w-0 flex-1 flex-col px-1.5 pt-2.5 pb-2 sm:p-3">
        {/* Interactive Variant / Angle Mini-Thumbnail Strip (Desktop Hover Only) */}
        {miniThumbs.length > 1 && (
          <div className="mb-2 hidden h-9 items-center gap-1.5 opacity-0 transition-opacity duration-200 lg:flex lg:group-hover:opacity-100">
            {miniThumbs.map((thumb, idx) => {
              const isActive = idx === activeThumbIdx;
              return (
                <button
                  key={thumb.id}
                  type="button"
                  onMouseEnter={() => setHoveredThumbIdx(idx)}
                  onClick={(e) => handleMiniThumbClick(e, idx)}
                  aria-label={`Preview ${thumb.label}`}
                  className={`relative h-9 w-9 shrink-0 overflow-hidden border-b-2 bg-[#F5F5F5] transition-colors ${
                    isActive
                      ? "border-[#111111] opacity-100"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumb.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-center"
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* 1. Price Row (Red Sale Price + Strikethrough + -XX% + Circular Color Dots on Mobile) */}
        <div className="flex items-center justify-between gap-1.5 tabular-nums">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-sans">
            {product.originalPrice && product.originalPrice > product.price ? (
              <>
                <span className="text-[13.5px] leading-snug font-semibold text-[#E11D2E] sm:text-[14px]">
                  {formatPrice(product.price)}
                </span>
                <span className="text-[11.5px] font-normal text-[#767677] line-through sm:text-xs">
                  {formatPrice(product.originalPrice)}
                </span>
                {discountPct && (
                  <span className="text-[11px] font-medium text-[#E11D2E]">
                    -{discountPct}%
                  </span>
                )}
              </>
            ) : (
              <span className="text-[13.5px] leading-snug font-semibold text-[#111111] sm:text-[14px]">
                {formatPrice(product.price)}
              </span>
            )}
          </div>

          {/* Mobile Circular Color Swatch Dots */}
          {showColorSwatches && (
            <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
              {product.colors.slice(0, 4).map((color, idx) => {
                const isSelected = idx === activeThumbIdx;
                return (
                  <button
                    key={`${product.id}-dot-${color.name}-${idx}`}
                    type="button"
                    onClick={(e) => handleMiniThumbClick(e, idx)}
                    aria-label={`Select color ${color.name}`}
                    aria-pressed={isSelected}
                    className={`h-3.5 w-3.5 rounded-full border border-black/20 transition-transform ${
                      isSelected
                        ? "ring-1 ring-[#111111] ring-offset-1"
                        : "opacity-85"
                    }`}
                    style={{ backgroundColor: color.hex || "#111111" }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Clean Sans Product Title */}
        <h3 className="mt-1 line-clamp-1 font-sans text-[13px] leading-snug font-medium text-[#111111]">
          {product.name}
        </h3>

        {/* 3. Muted Category Label */}
        <p className="mt-0.5 truncate font-sans text-[11.5px] leading-snug font-normal text-[#767677]">
          {getCategoryDisplayLabel(product.category)}
        </p>

        {/* 4. Subtle Color Count / Status Micro-Line */}
        {metaLine4Parts.length > 0 && (
          <p className="mt-0.5 truncate font-sans text-[11.5px] leading-snug font-normal text-[#767677] tabular-nums">
            {metaLine4Parts.join(" · ")}
          </p>
        )}
      </div>
    </Link>
  );
}
