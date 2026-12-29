"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Ruler,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatPrice, type StoreCategory } from "@/src/config/store";
import type { Product } from "@/src/data/products";
import { useCart } from "@/src/context/CartContext";
import {
  getDiscountPercent,
  getSizeStock,
  hasVisibleColorSwatches,
  isNewArrivalProduct,
} from "@/src/lib/catalog";
import { EditorialProductCard } from "@/src/components/catalog/EditorialProductCard";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const COLOR_SWATCH_MAP: Record<string, string> = {
  black: "#111111",
  "core black": "#1A1A1A",
  white: "#FFFFFF",
  "cloud white": "#F5F5F5",
  "off white": "#F5F2EB",
  grey: "#9CA3AF",
  gray: "#9CA3AF",
  charcoal: "#374151",
  cream: "#F5F0E6",
  beige: "#D6C7B2",
  brown: "#6B4423",
  tan: "#C29B6C",
  olive: "#556B2F",
  navy: "#1E293B",
  blue: "#2563EB",
  "sky blue": "#38BDF8",
  red: "#E11D2E",
  crimson: "#E11D2E",
  burgundy: "#7F1D1D",
  maroon: "#7F1D1D",
  green: "#15803D",
  pink: "#F472B6",
  yellow: "#EAB308",
  gold: "#CA8A04",
  orange: "#F97316",
  purple: "#7C3AED",
};

function getSwatchDotBackground(colorName: string, hex?: string): string {
  const lower = colorName.trim().toLowerCase();
  if (lower.includes("multi") || lower.includes("zebra")) {
    return "repeating-linear-gradient(135deg, #111111 0px, #111111 4px, #FFFFFF 4px, #FFFFFF 8px)";
  }
  const mapped = COLOR_SWATCH_MAP[lower];
  const cleaned = hex?.trim();
  if (
    cleaned &&
    cleaned.toLowerCase() !== "#181818" &&
    !(cleaned.toLowerCase() === "#111111" && mapped && mapped !== "#111111")
  ) {
    return cleaned;
  }
  return mapped ?? cleaned ?? "#181818";
}

interface SizeGuideModalProps {
  category: StoreCategory;
  onClose: () => void;
}

function SizeGuideModal({ category, onClose }: SizeGuideModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const [unit, setUnit] = useState<"in" | "cm">("in");

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const isFootwear = category === "Sneakers";

  const sneakerRows = [
    { eu: "40", us: "7", uk: "6.5", cm: 25.0 },
    { eu: "41", us: "8", uk: "7.5", cm: 26.0 },
    { eu: "42", us: "8.5", uk: "8", cm: 26.5 },
    { eu: "43", us: "9.5", uk: "9", cm: 27.5 },
    { eu: "44", us: "10", uk: "9.5", cm: 28.0 },
    { eu: "45", us: "11", uk: "10.5", cm: 29.0 },
  ];

  const apparelRows = [
    { size: "S", chestIn: 42, lengthIn: 27, shoulderIn: 20.5 },
    { size: "M", chestIn: 44, lengthIn: 28, shoulderIn: 21.5 },
    { size: "L", chestIn: 46, lengthIn: 29, shoulderIn: 22.5 },
    { size: "XL", chestIn: 48, lengthIn: 30, shoulderIn: 23.5 },
    { size: "XXL", chestIn: 50, lengthIn: 31, shoulderIn: 24.5 },
  ];

  const fmtMeasure = (inches: number) =>
    unit === "in" ? `${inches}"` : `${(inches * 2.54).toFixed(1)} cm`;

  const fmtFoot = (cm: number) =>
    unit === "cm" ? `${cm.toFixed(1)} cm` : `${(cm / 2.54).toFixed(1)}"`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Size Guide"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden="true"
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
      />

      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        transition={{ duration: 0.24, ease: EASE_OUT }}
        className="relative z-10 w-full max-w-lg overflow-hidden bg-[#FFFFFF] text-[#0A0A0A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-[#E11D2E]" strokeWidth={2} />
            <h2 className="font-sans text-lg leading-none font-semibold tracking-[-0.01em] text-[#111111]">
              Size Guide
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {/* Inches / CM Toggle */}
            <div className="inline-flex border border-neutral-300 bg-neutral-50 p-0.5">
              <button
                type="button"
                onClick={() => setUnit("in")}
                className={`px-2.5 py-1 font-sans text-[11px] font-semibold uppercase transition-colors ${
                  unit === "in"
                    ? "bg-[#111111] text-white"
                    : "text-neutral-600 hover:text-[#111111]"
                }`}
              >
                IN
              </button>
              <button
                type="button"
                onClick={() => setUnit("cm")}
                className={`px-2.5 py-1 font-sans text-[11px] font-semibold uppercase transition-colors ${
                  unit === "cm"
                    ? "bg-[#111111] text-white"
                    : "text-neutral-600 hover:text-[#111111]"
                }`}
              >
                CM
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close size guide"
              className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A]"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        <div className="max-h-[70dvh] overflow-x-auto overflow-y-auto p-5">
          {isFootwear ? (
            <table className="w-full border-collapse text-left font-sans text-xs">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-[10.5px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                  <th className="px-3 py-2.5">EU</th>
                  <th className="px-3 py-2.5">US</th>
                  <th className="px-3 py-2.5">UK</th>
                  <th className="px-3 py-2.5">Foot Length</th>
                </tr>
              </thead>
              <tbody>
                {sneakerRows.map((row) => (
                  <tr
                    key={row.eu}
                    className="border-b border-neutral-100 tabular-nums"
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#111111] uppercase">
                      {row.eu}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600">{row.us}</td>
                    <td className="px-3 py-2.5 text-neutral-600">{row.uk}</td>
                    <td className="px-3 py-2.5 text-neutral-600">
                      {fmtFoot(row.cm)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full border-collapse text-left font-sans text-xs">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-[10.5px] font-semibold tracking-[0.08em] text-neutral-500 uppercase">
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-3 py-2.5">Chest</th>
                  <th className="px-3 py-2.5">Length</th>
                  <th className="px-3 py-2.5">Shoulder</th>
                </tr>
              </thead>
              <tbody>
                {apparelRows.map((row) => (
                  <tr
                    key={row.size}
                    className="border-b border-neutral-100 tabular-nums"
                  >
                    <td className="px-3 py-2.5 font-semibold text-[#111111] uppercase">
                      {row.size}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600">
                      {fmtMeasure(row.chestIn)}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600">
                      {fmtMeasure(row.lengthIn)}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-600">
                      {fmtMeasure(row.shoulderIn)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <p className="mt-4 font-sans text-xs leading-relaxed text-neutral-500">
            {isFootwear
              ? "Standard EU calibration. Between sizes? We recommend sizing up for relaxed daily comfort."
              : "Relaxed studio boxy drape. Measurements are taken flat and may vary by ±0.5 inch."}
          </p>
        </div>
      </motion.div>
    </div>
  );
}

interface LightboxModalProps {
  images: string[];
  activeIdx: number;
  productName: string;
  onSelect: (idx: number) => void;
  onClose: () => void;
}

const LIGHTBOX_ZOOM_SCALE = 2.4;

function ImageLightboxModal({
  images,
  activeIdx,
  productName,
  onSelect,
  onClose,
}: LightboxModalProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragStartRef = useRef({
    clientX: 0,
    clientY: 0,
    offsetX: 0,
    offsetY: 0,
    moved: false,
  });
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setIsDragging(false);
  };

  const clampOffset = (nextX: number, nextY: number, targetScale: number) => {
    const imgEl = imgRef.current;
    const stageEl = stageRef.current;
    if (!imgEl || !stageEl || targetScale <= 1) {
      return { x: 0, y: 0 };
    }
    const baseW = imgEl.offsetWidth;
    const baseH = imgEl.offsetHeight;
    const stageW = stageEl.clientWidth;
    const stageH = stageEl.clientHeight;
    const maxX = Math.max(0, (baseW * targetScale - stageW) / 2);
    const maxY = Math.max(0, (baseH * targetScale - stageH) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const toggleZoomAtPoint = (clientX?: number, clientY?: number) => {
    if (scale > 1) {
      resetZoom();
      return;
    }

    if (
      typeof clientX === "number" &&
      typeof clientY === "number" &&
      stageRef.current
    ) {
      const rect = stageRef.current.getBoundingClientRect();
      const relX = clientX - (rect.left + rect.width / 2);
      const relY = clientY - (rect.top + rect.height / 2);
      const next = clampOffset(
        -relX * (LIGHTBOX_ZOOM_SCALE - 1),
        -relY * (LIGHTBOX_ZOOM_SCALE - 1),
        LIGHTBOX_ZOOM_SCALE
      );
      setScale(LIGHTBOX_ZOOM_SCALE);
      setOffset(next);
    } else {
      setScale(LIGHTBOX_ZOOM_SCALE);
      setOffset({ x: 0, y: 0 });
    }
  };

  const handleChangeImage = (nextIdx: number) => {
    resetZoom();
    lastTapRef.current = null;
    onSelect(nextIdx);
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && images.length > 1) {
        setScale(1);
        setOffset({ x: 0, y: 0 });
        onSelect((activeIdx + 1) % images.length);
      }
      if (e.key === "ArrowLeft" && images.length > 1) {
        setScale(1);
        setOffset({ x: 0, y: 0 });
        onSelect((activeIdx - 1 + images.length) % images.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [activeIdx, images.length, onClose, onSelect]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
      moved: false,
    };
    if (scale > 1) {
      setIsDragging(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;
    if (Math.hypot(dx, dy) > 8) {
      dragStartRef.current.moved = true;
    }
    if (scale > 1) {
      const clamped = clampOffset(
        dragStartRef.current.offsetX + dx,
        dragStartRef.current.offsetY + dy,
        scale
      );
      setOffset(clamped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);

    const dx = e.clientX - dragStartRef.current.clientX;
    const dy = e.clientY - dragStartRef.current.clientY;

    // Swipe left/right to change image when not zoomed
    if (
      scale === 1 &&
      images.length > 1 &&
      Math.abs(dx) > 48 &&
      Math.abs(dx) > Math.abs(dy)
    ) {
      lastTapRef.current = null;
      if (dx < 0) {
        handleChangeImage((activeIdx + 1) % images.length);
      } else {
        handleChangeImage((activeIdx - 1 + images.length) % images.length);
      }
      return;
    }

    // Tap / click detection -> double-tap / double-click toggles zoom
    if (!dragStartRef.current.moved) {
      const now = Date.now();
      const prev = lastTapRef.current;
      if (
        prev &&
        now - prev.time < 320 &&
        Math.hypot(e.clientX - prev.x, e.clientY - prev.y) < 40
      ) {
        lastTapRef.current = null;
        toggleZoomAtPoint(e.clientX, e.clientY);
      } else {
        lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      }
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      setIsDragging(false);
    }
  };

  const isZoomed = scale > 1;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} full screen image viewer`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 backdrop-blur-sm select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isZoomed) {
          onClose();
        }
      }}
    >
      {/* Top Controls Bar */}
      <div className="pointer-events-none absolute top-0 right-0 left-0 z-30 flex items-center justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3">
        <span className="pointer-events-auto rounded-full bg-white/10 px-3 py-1 font-sans text-[11px] font-medium tracking-[0.12em] text-white/90 tabular-nums backdrop-blur-xs">
          {String(activeIdx + 1).padStart(2, "0")} /{" "}
          {String(images.length).padStart(2, "0")}
        </span>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleZoomAtPoint();
            }}
            aria-label={isZoomed ? "Reset zoom" : "Zoom in"}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-[#0A0A0A]"
          >
            {isZoomed ? (
              <ZoomOut className="h-4.5 w-4.5" strokeWidth={2} />
            ) : (
              <ZoomIn className="h-4.5 w-4.5" strokeWidth={2} />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label="Close full screen preview"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-[#0A0A0A]"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Prev / Next Navigation Arrows */}
      {images.length > 1 && !isZoomed && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleChangeImage((activeIdx - 1 + images.length) % images.length);
            }}
            aria-label="Previous image"
            className="absolute top-1/2 left-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-[#0A0A0A] sm:left-5"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleChangeImage((activeIdx + 1) % images.length);
            }}
            aria-label="Next image"
            className="absolute top-1/2 right-3 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white hover:text-[#0A0A0A] sm:right-5"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2} />
          </button>
        </>
      )}

      {/* Interactive Full-Screen Zoom & Pan Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onClick={(e) => e.stopPropagation()}
        className={`relative flex h-full w-full touch-none items-center justify-center overflow-hidden ${
          isZoomed
            ? isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-zoom-in"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={images[activeIdx]}
          alt={`${productName} — angle ${activeIdx + 1}`}
          draggable={false}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
          }}
          className={`max-h-[100dvh] max-w-[100vw] object-contain will-change-transform ${
            isDragging
              ? ""
              : "transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]"
          }`}
        />
      </div>

      {/* Bottom Hint & Dot Strip */}
      <div className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 flex flex-col items-center gap-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {images.length > 1 && (
          <div className="pointer-events-auto flex items-center gap-1.5">
            {images.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleChangeImage(idx);
                }}
                aria-label={`View image ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeIdx
                    ? "w-5 bg-white"
                    : "w-1.5 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        )}
        <span className="rounded-full bg-black/50 px-3 py-1 font-sans text-[11px] font-medium tracking-[0.04em] text-white/75 backdrop-blur-xs">
          {isZoomed
            ? "Drag to pan · Double-tap to reset"
            : "Double-tap to zoom"}
        </span>
      </div>
    </motion.div>
  );
}

interface ProductDetailProps {
  product: Product;
  similarProducts?: Product[];
  relatedProducts: Product[];
  initialColorName?: string;
}

export function ProductDetail({
  product,
  relatedProducts,
  initialColorName,
}: ProductDetailProps) {
  const prefersReducedMotion = useReducedMotion();
  const {
    items: cartItems,
    addToCart,
    openCart,
    isWishlisted,
    toggleWishlist,
  } = useCart();

  const productWithStock = product as Product & {
    sizeStock?: Record<string, number>;
    colorSizeVariants?: Record<
      string,
      { size: string; stock: number; variantId?: string; price?: number }[]
    >;
  };

  const [liveStockOverride, setLiveStockOverride] = useState<{
    sizeStock?: Record<string, number>;
    colorSizeVariants?: Record<
      string,
      { size: string; stock: number; variantId?: string; price?: number }[]
    >;
  } | null>(null);
  const [stockLimitError, setStockLimitError] = useState<string | null>(null);
  const lastStockSyncRef = useRef<number>(0);

  const effectiveColorSizeVariants =
    liveStockOverride?.colorSizeVariants ?? productWithStock.colorSizeVariants;
  const effectiveSizeStock =
    liveStockOverride?.sizeStock ?? productWithStock.sizeStock;

  const getStockMapForColor = (colorName?: string): Record<string, number> => {
    const map: Record<string, number> = {};
    const perColorMap = effectiveColorSizeVariants;
    if (perColorMap && colorName) {
      const colorEntries = perColorMap[colorName] ?? [];
      const bySize = new Map(
        colorEntries.map((entry) => [entry.size, entry.stock])
      );
      for (const sz of product.sizes) {
        map[sz] = bySize.get(sz) ?? 0;
      }
      return map;
    }
    if (effectiveSizeStock) {
      for (const sz of product.sizes) {
        map[sz] = effectiveSizeStock[sz] ?? 0;
      }
      return map;
    }
    for (const sz of product.sizes) {
      map[sz] = getSizeStock(product, sz);
    }
    return map;
  };

  const resolvedInitialColorIdx = (() => {
    if (!initialColorName) return 0;
    const target = initialColorName.trim().toLowerCase();
    const found = product.colors.findIndex(
      (c) => c.name.trim().toLowerCase() === target
    );
    return found >= 0 ? found : 0;
  })();

  const [selectedColorIdx, setSelectedColorIdx] = useState(
    resolvedInitialColorIdx
  );
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [mobileSlideIdx, setMobileSlideIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<string | null>(() => {
    const initialColorNameVal = product.colors[resolvedInitialColorIdx]?.name;
    const initialMap = getStockMapForColor(initialColorNameVal);
    const firstInStock = product.sizes.find((sz) => (initialMap[sz] ?? 0) > 0);
    return firstInStock ?? null;
  });
  const [sizeError, setSizeError] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [buyFeedback, setBuyFeedback] = useState(false);
  const [sizeShakeKey, setSizeShakeKey] = useState(0);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [openAccordion, setOpenAccordion] = useState<
    "description" | "materials" | "delivery" | null
  >("description");
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);

  const primaryCtaRef = useRef<HTMLDivElement>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);
  const mobileCarouselRef = useRef<HTMLDivElement>(null);

  const activeColor = product.colors[selectedColorIdx] ?? product.colors[0];
  const images = useMemo(
    () => (activeColor?.images ?? []).filter(Boolean),
    [activeColor]
  );

  const sizeStockMap = useMemo(() => {
    const map: Record<string, number> = {};
    const perColorMap = effectiveColorSizeVariants;
    if (perColorMap && activeColor?.name) {
      const colorEntries = perColorMap[activeColor.name] ?? [];
      const bySize = new Map(
        colorEntries.map((entry) => [entry.size, entry.stock])
      );
      for (const sz of product.sizes) {
        map[sz] = bySize.get(sz) ?? 0;
      }
      return map;
    }
    if (effectiveSizeStock) {
      for (const sz of product.sizes) {
        map[sz] = effectiveSizeStock[sz] ?? 0;
      }
      return map;
    }
    for (const sz of product.sizes) {
      map[sz] = getSizeStock(product, sz);
    }
    return map;
  }, [product, effectiveColorSizeVariants, effectiveSizeStock, activeColor]);

  const activeVariantInfo = useMemo(() => {
    if (!selectedSize || !activeColor?.name) return null;
    const entries = effectiveColorSizeVariants?.[activeColor.name];
    return entries?.find((e) => e.size === selectedSize) ?? null;
  }, [effectiveColorSizeVariants, activeColor, selectedSize]);

  // Lightweight live stock sync on mount & tab focus (zero polling; keeps POS/offline sales in sync)
  useEffect(() => {
    let cancelled = false;

    const fetchLiveStock = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastStockSyncRef.current < 15_000) return;
      lastStockSyncRef.current = now;
      try {
        const res = await fetch(
          `/api/products/${encodeURIComponent(product.slug)}/stock`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          sizeStock?: Record<string, number>;
          colorSizeVariants?: Record<
            string,
            { size: string; stock: number; variantId?: string; price?: number }[]
          >;
        };
        if (cancelled) return;
        setLiveStockOverride({
          sizeStock: data.sizeStock,
          colorSizeVariants: data.colorSizeVariants,
        });
        // If the currently selected size just sold out, switch to the next in-stock size
        const activeColorKey = activeColor?.name;
        const freshMap: Record<string, number> = {};
        if (data.colorSizeVariants && activeColorKey) {
          const entries = data.colorSizeVariants[activeColorKey] ?? [];
          for (const e of entries) {
            freshMap[e.size] = e.stock;
          }
        } else if (data.sizeStock) {
          Object.assign(freshMap, data.sizeStock);
        }
        setSelectedSize((prev) => {
          if (prev && (freshMap[prev] ?? 0) > 0) return prev;
          return product.sizes.find((sz) => (freshMap[sz] ?? 0) > 0) ?? null;
        });
      } catch {
        // Ignore transient network errors; SSR stock remains shown
      }
    };

    void fetchLiveStock(true);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchLiveStock(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [product.slug, product.sizes, activeColor?.name]);

  const activePrice = activeVariantInfo?.price ?? product.price;

  const totalStock = useMemo(
    () => Object.values(sizeStockMap).reduce((sum, n) => sum + n, 0),
    [sizeStockMap]
  );
  const isSoldOut = totalStock <= 0;
  const selectedSizeStock = selectedSize ? (sizeStockMap[selectedSize] ?? 0) : 0;

  const handleSelectColor = (idx: number) => {
    const nextColor = product.colors[idx];
    setSelectedColorIdx(idx);
    setActiveImageIdx(0);
    setMobileSlideIdx(0);
    setSizeError(false);
    if (mobileCarouselRef.current) {
      mobileCarouselRef.current.scrollTo({ left: 0 });
    }
    if (nextColor) {
      const nextStockMap = getStockMapForColor(nextColor.name);
      if (selectedSize && (nextStockMap[selectedSize] ?? 0) > 0) {
        return;
      }
      const firstInStock = product.sizes.find(
        (sz) => (nextStockMap[sz] ?? 0) > 0
      );
      setSelectedSize(firstInStock ?? null);
    }
  };

  const discountPct = getDiscountPercent(product);
  const isNew = isNewArrivalProduct(product);
  const wishlisted = isWishlisted(product.id);

  // Observe primary CTA to toggle slim glassy mobile sticky bottom bar
  useEffect(() => {
    const el = primaryCtaRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowMobileStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleMobileCarouselScroll = () => {
    const container = mobileCarouselRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    setMobileSlideIdx(Math.max(0, Math.min(images.length - 1, idx)));
  };

  const getCartQuantityForSelection = (size: string) => {
    const key = `${product.name}::${size}::${activeColor?.name ?? ""}`;
    return cartItems.find((item) => item.key === key)?.quantity ?? 0;
  };

  const handleAddToBag = () => {
    if (isSoldOut) return;
    if (!selectedSize) {
      setSizeError(true);
      setStockLimitError(null);
      setSizeShakeKey((k) => k + 1);
      sizeSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    const available = sizeStockMap[selectedSize] ?? 0;
    const inBag = getCartQuantityForSelection(selectedSize);
    if (available <= 0 || inBag >= available) {
      setStockLimitError(
        available <= 0
          ? "This size just sold out."
          : `Only ${available} piece${available === 1 ? "" : "s"} in stock (already in your bag).`
      );
      return;
    }

    addToCart({
      productId: product.id,
      variantId: activeVariantInfo?.variantId,
      name: product.name,
      size: selectedSize,
      price: activePrice,
      colorName: activeColor?.name,
      image: images[0],
    });

    setSizeError(false);
    setStockLimitError(null);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  const handleBuyNow = () => {
    if (isSoldOut || buyFeedback) return;
    if (!selectedSize) {
      setSizeError(true);
      setStockLimitError(null);
      setSizeShakeKey((k) => k + 1);
      sizeSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    const available = sizeStockMap[selectedSize] ?? 0;
    const inBag = getCartQuantityForSelection(selectedSize);
    if (available <= 0) {
      setStockLimitError("This size just sold out.");
      return;
    }

    setSizeError(false);
    setStockLimitError(null);
    setBuyFeedback(true);
    if (inBag < available) {
      addToCart({
        productId: product.id,
        variantId: activeVariantInfo?.variantId,
        name: product.name,
        size: selectedSize,
        price: activePrice,
        colorName: activeColor?.name,
        image: images[0],
      });
    }

    window.setTimeout(() => {
      openCart();
      window.setTimeout(() => setBuyFeedback(false), 300);
    }, 260);
  };

  const statusPill = isSoldOut
    ? { label: "SOLD OUT", className: "bg-[#0A0A0A]/85 text-white" }
    : discountPct
      ? { label: `SALE -${discountPct}%`, className: "bg-[#E11D2E] text-white" }
      : isNew
        ? { label: "NEW", className: "bg-[#0A0A0A] text-white" }
        : null;

  const genderLabel =
    product.gender === "men"
      ? "MEN"
      : product.gender === "women"
        ? "WOMEN"
        : "UNISEX";

  const accordionItems: readonly {
    id: "description" | "materials" | "delivery";
    title: string;
    content: React.ReactNode;
  }[] = [
    {
      id: "description",
      title: "Description & Fit",
      content: (
        <div className="space-y-2.5 font-sans text-sm leading-relaxed text-neutral-600">
          <p>{product.tabs.details.summary || product.shortDescription}</p>
          {product.tabs.details.highlights.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-xs text-neutral-600">
              {product.tabs.details.highlights.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          {product.tabs.sizeAndFit.length > 0 && (
            <p className="pt-1 text-xs font-medium text-[#0A0A0A]">
              Fit Note: {product.tabs.sizeAndFit[0]}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "materials",
      title: "Materials & Care",
      content: (
        <ul className="list-disc space-y-1.5 pl-4 font-sans text-xs leading-relaxed text-neutral-600">
          {product.tabs.materials.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ),
    },
    {
      id: "delivery",
      title: "Delivery & Exchange",
      content: (
        <ul className="list-disc space-y-1.5 pl-4 font-sans text-xs leading-relaxed text-neutral-600">
          <li>Inside Khulna: Same-day / 24-hour express courier delivery.</li>
          <li>Outside Khulna (Nationwide Bangladesh): 48–72 hours via tracked courier.</li>
          <li>
            7-day easy size exchange at our Khulna showroom (Shib Bari Mor) or via courier.
          </li>
        </ul>
      ),
    },
  ];

  return (
    <div className="w-full overflow-x-clip bg-[#FFFFFF] pb-24 text-[#0A0A0A]">
      <div className="mx-auto w-full max-w-[1360px] px-0 sm:px-6 md:px-10 lg:pt-6">
        {/* Main Editorial Split Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10">
          {/* LEFT COLUMN: Editorial Multi-Angle Gallery */}
          <div className="lg:col-span-7">
            {/* Mobile Full-Bleed Swipe Carousel (< lg) */}
            <div className="relative lg:hidden">
              {statusPill && (
                <span
                  className={`pointer-events-none absolute top-3 left-3 z-20 px-2.5 py-1 font-sans text-[10px] font-semibold tracking-[0.08em] uppercase ${statusPill.className}`}
                >
                  {statusPill.label}
                </span>
              )}

              <div
                ref={mobileCarouselRef}
                onScroll={handleMobileCarouselScroll}
                className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
              >
                {images.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(idx);
                      setIsLightboxOpen(true);
                    }}
                    aria-label={`View ${product.name} image ${idx + 1} full screen`}
                    className="relative block aspect-[4/4.4] max-h-[56dvh] w-full shrink-0 cursor-zoom-in snap-center overflow-hidden bg-[#F6F6F6] p-0 text-left"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${product.name} — view ${idx + 1}`}
                      loading={idx === 0 ? "eager" : "lazy"}
                      decoding="async"
                      className={`h-full w-full object-cover object-center ${
                        isSoldOut ? "opacity-70 grayscale" : ""
                      }`}
                    />
                  </button>
                ))}
              </div>

              <span className="pointer-events-none absolute bottom-3 left-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-xs">
                <ZoomIn className="h-3.5 w-3.5" strokeWidth={2} />
              </span>

              {images.length > 1 && (
                <span className="pointer-events-none absolute right-3 bottom-3 z-20 bg-black/70 px-2.5 py-1 font-sans text-[10px] font-medium tracking-[0.12em] text-white tabular-nums backdrop-blur-xs">
                  {String(mobileSlideIdx + 1).padStart(2, "0")} /{" "}
                  {String(images.length).padStart(2, "0")}
                </span>
              )}
            </div>

            {/* Desktop Primary Canvas (482×721 Portrait) + Thumbnail Rail (lg+) */}
            <div className="hidden justify-center gap-3 lg:flex">
              {images.length > 1 && (
                <div className="flex w-20 shrink-0 flex-col gap-2.5">
                  {images.map((src, idx) => {
                    const isActive = idx === activeImageIdx;
                    return (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        aria-label={`View angle ${idx + 1}`}
                        className={`relative aspect-[482/721] w-full overflow-hidden border bg-[#F5F5F5] transition-colors ${
                          isActive
                            ? "border-[#0A0A0A] opacity-100"
                            : "border-transparent opacity-60 hover:opacity-100"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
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

              <div className="group relative aspect-[482/721] w-[482px] max-w-full shrink-0 overflow-hidden bg-[#F6F6F6] lg:h-[721px]">
                {statusPill && (
                  <span
                    className={`pointer-events-none absolute top-4 left-4 z-20 px-2.5 py-1 font-sans text-[10px] font-semibold tracking-[0.08em] uppercase ${statusPill.className}`}
                  >
                    {statusPill.label}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setIsLightboxOpen(true)}
                  aria-label="Zoom product image"
                  className="relative block h-full w-full cursor-zoom-in p-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={images[activeImageIdx] ?? images[0]}
                    alt={`${product.name} — ${activeColor?.name ?? ""}`}
                    className={`h-full w-full object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02] ${
                      isSoldOut ? "opacity-70 grayscale" : ""
                    }`}
                  />
                  <span className="pointer-events-none absolute right-4 bottom-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0A0A0A] opacity-0 shadow-sm transition-opacity duration-200 group-hover:opacity-100">
                    <ZoomIn className="h-4 w-4" strokeWidth={1.8} />
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Purchase & Info Panel */}
          <div className="px-4 sm:px-0 lg:sticky lg:top-20 lg:col-span-5">
            {/* Minimal Breadcrumb (Clean Sans, No Eyebrow Dots) */}
            <nav
              aria-label="Breadcrumb"
              className="mb-3 flex flex-wrap items-center gap-1.5 font-sans text-[11px] font-medium tracking-[0.08em] text-[#737373] uppercase"
            >
              <Link
                href="/shop"
                className="transition-colors hover:text-[#111111]"
              >
                SHOP
              </Link>
              <span>/</span>
              <Link
                href={`/shop?gender=${product.gender}`}
                className="transition-colors hover:text-[#111111]"
              >
                {genderLabel}
              </Link>
              <span>/</span>
              <Link
                href={`/shop/${product.category.toLowerCase()}`}
                className="text-[#111111] transition-colors hover:text-[#E11D2E]"
              >
                {product.category.toUpperCase()}
              </Link>
            </nav>

            {/* Brand / Drop Micro-Label */}
            <p className="font-sans text-[11px] font-medium tracking-[0.09em] text-[#737373] uppercase">
              DREEVV · {product.subCategory}
            </p>

            {/* Clean Editorial Sans Product Title */}
            <h1 className="mt-1.5 font-sans text-2xl leading-[1.15] font-semibold tracking-[-0.02em] text-[#111111] [text-wrap:balance] sm:text-3xl">
              {product.name}
            </h1>

            {/* Price in ৳ */}
            <div className="mt-4 flex flex-wrap items-baseline gap-2.5 border-b border-neutral-200 pb-5 tabular-nums">
              <span className="font-sans text-2xl font-semibold tracking-[-0.01em] text-[#111111]">
                {formatPrice(activePrice)}
              </span>
              {product.originalPrice && product.originalPrice > activePrice && (
                <>
                  <span className="font-sans text-sm font-normal text-neutral-400 line-through">
                    {formatPrice(product.originalPrice)}
                  </span>
                  {discountPct && (
                    <span className="bg-[#E11D2E] px-2 py-0.5 font-sans text-[10.5px] font-semibold tracking-[0.06em] text-white uppercase">
                      -{discountPct}%
                    </span>
                  )}
                </>
              )}
            </div>

            {/* Pure Circular Color Dot Swatches (Hidden for single-color / Standard / Multi products) */}
            {hasVisibleColorSwatches(product.colors) && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {product.colors.map((color, idx) => {
                  const isSelected = idx === selectedColorIdx;
                  const swatchBg = getSwatchDotBackground(color.name, color.hex);
                  return (
                    <button
                      key={color.name}
                      type="button"
                      onClick={() => handleSelectColor(idx)}
                      aria-label={`Select color ${color.name}`}
                      aria-pressed={isSelected}
                      title={color.name}
                      className={`relative h-7 w-7 cursor-pointer rounded-full border border-black/25 transition-all active:scale-90 ${
                        isSelected
                          ? "ring-2 ring-[#111111] ring-offset-2"
                          : "hover:scale-110 hover:border-black/60"
                      }`}
                      style={{ background: swatchBg }}
                    />
                  );
                })}
              </div>
            )}

            {/* Size Selector & Variant Stock Logic */}
            <div ref={sizeSectionRef} className="mt-6">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-[11.5px] font-semibold tracking-[0.08em] text-[#111111] uppercase">
                    SIZE
                  </span>
                  {isSoldOut ? (
                    <span className="font-sans text-[11px] font-semibold tracking-[0.04em] text-[#737373]">
                      Out of stock
                    </span>
                  ) : selectedSize && selectedSizeStock > 0 && selectedSizeStock <= 5 ? (
                    <span className="font-sans text-[11px] font-semibold tracking-[0.04em] text-[#E11D2E]">
                      Only {selectedSizeStock} left
                    </span>
                  ) : selectedSize && selectedSizeStock > 5 ? (
                    <span className="font-sans text-[11px] font-medium tracking-[0.02em] text-[#15803D]">
                      In stock ({selectedSizeStock} available)
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setIsSizeGuideOpen(true)}
                  className="inline-flex cursor-pointer items-center gap-1 font-sans text-[12px] font-medium text-neutral-600 underline underline-offset-4 transition-colors hover:text-[#111111]"
                >
                  <Ruler className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Size Guide</span>
                </button>
              </div>

              <motion.div
                key={`size-grid-${sizeShakeKey}`}
                animate={
                  sizeError && !prefersReducedMotion
                    ? { x: [0, -6, 6, -4, 4, 0] }
                    : { x: 0 }
                }
                transition={{ duration: 0.34, ease: EASE_OUT }}
                className={`grid grid-cols-5 gap-2 transition-shadow sm:grid-cols-6 ${
                  sizeError ? "ring-2 ring-[#E11D2E] ring-offset-2" : ""
                }`}
              >
                {product.sizes.map((size) => {
                  const stock = sizeStockMap[size] ?? 0;
                  const outOfStock = stock <= 0;
                  const isSelected = selectedSize === size;

                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={outOfStock}
                      onClick={() => {
                        setSelectedSize(size);
                        setSizeError(false);
                        setStockLimitError(null);
                      }}
                      className={`relative h-11 cursor-pointer border font-sans text-[13px] font-medium tracking-wide uppercase transition-colors ${
                        outOfStock
                          ? "cursor-not-allowed border-neutral-200 bg-neutral-50 text-neutral-300 line-through"
                          : isSelected
                            ? "border-[#111111] bg-[#111111] text-white"
                            : "border-neutral-300 bg-white text-[#111111] hover:border-[#111111]"
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </motion.div>

              {sizeError && (
                <p
                  role="alert"
                  className="mt-2 font-sans text-[11.5px] font-semibold tracking-[0.04em] text-[#E11D2E]"
                >
                  Select a size first
                </p>
              )}

              {stockLimitError && (
                <p
                  role="alert"
                  className="mt-2 font-sans text-[11.5px] font-semibold tracking-[0.03em] text-[#E11D2E]"
                >
                  {stockLimitError}
                </p>
              )}
            </div>

            {/* Primary Actions: Animated ADD TO BAG + Wishlist + BUY NOW */}
            <div ref={primaryCtaRef} className="mt-6 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <motion.button
                  type="button"
                  disabled={isSoldOut}
                  onClick={handleAddToBag}
                  whileTap={
                    isSoldOut || prefersReducedMotion
                      ? undefined
                      : { scale: 0.965 }
                  }
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  className={`group relative flex h-13 flex-1 cursor-pointer items-center justify-center overflow-hidden font-sans text-[13px] font-semibold tracking-[0.08em] uppercase transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                    isSoldOut
                      ? "cursor-not-allowed bg-neutral-200 text-neutral-500"
                      : "bg-[#111111] text-white hover:bg-[#1E1E1E]"
                  }`}
                >
                  {/* Animated confirmation fill sweep on click */}
                  {!isSoldOut && (
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={{
                        scaleX: addedFeedback ? 1 : 0,
                        opacity: addedFeedback ? 1 : 0,
                      }}
                      transition={{ duration: 0.32, ease: EASE_OUT }}
                      style={{ originX: 0 }}
                      className="pointer-events-none absolute inset-0 bg-[#15803D]"
                    />
                  )}

                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <AnimatePresence mode="wait" initial={false}>
                      {isSoldOut ? (
                        <motion.span key="sold-out">SOLD OUT</motion.span>
                      ) : addedFeedback ? (
                        <motion.span
                          key="added"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 10, scale: 0.92 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -10 }
                          }
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                          className="inline-flex items-center gap-2"
                        >
                          <Check className="h-4 w-4" strokeWidth={2.6} />
                          <span>ADDED TO BAG</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="add"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 8 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: -8 }
                          }
                          transition={{ duration: 0.18, ease: EASE_OUT }}
                          className="inline-flex items-center gap-2"
                        >
                          <ShoppingBag
                            className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5"
                            strokeWidth={1.9}
                          />
                          <span>ADD TO BAG</span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.88 }}
                  transition={{ type: "spring", stiffness: 520, damping: 22 }}
                  aria-label={
                    wishlisted ? "Remove from wishlist" : "Add to wishlist"
                  }
                  aria-pressed={wishlisted}
                  className={`flex h-13 w-13 shrink-0 cursor-pointer items-center justify-center border transition-colors duration-150 ${
                    wishlisted
                      ? "border-[#E11D2E] bg-[#FFF5F6] text-[#E11D2E]"
                      : "border-neutral-300 bg-white text-[#0A0A0A] hover:border-[#0A0A0A]"
                  }`}
                >
                  <motion.span
                    key={wishlisted ? "wished" : "unwished"}
                    initial={
                      wishlisted && !prefersReducedMotion
                        ? { scale: 0.72 }
                        : false
                    }
                    animate={
                      wishlisted && !prefersReducedMotion
                        ? { scale: [0.72, 1.28, 0.94, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center justify-center"
                  >
                    <Heart
                      className="h-5 w-5"
                      strokeWidth={1.8}
                      fill={wishlisted ? "#E11D2E" : "none"}
                    />
                  </motion.span>
                </motion.button>
              </div>

              {/* Tactile Animated BUY NOW Button */}
              {!isSoldOut && (
                <motion.button
                  type="button"
                  onClick={handleBuyNow}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  className="group relative flex h-12 w-full cursor-pointer items-center justify-center overflow-hidden border border-[#111111] bg-white font-sans text-[12.5px] font-semibold tracking-[0.08em] text-[#111111] uppercase transition-colors duration-200 hover:border-[#E11D2E] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  {/* Liquid crimson sweep on hover or click */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 origin-left bg-[#E11D2E] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      buyFeedback
                        ? "scale-x-100"
                        : "scale-x-0 group-hover:scale-x-100"
                    }`}
                  />

                  <span
                    className={`relative z-10 inline-flex items-center gap-2 transition-colors duration-200 ${
                      buyFeedback ? "text-white" : ""
                    }`}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {buyFeedback ? (
                        <motion.span
                          key="buying"
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, y: 8 }
                          }
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.16, ease: EASE_OUT }}
                          className="inline-flex items-center gap-2"
                        >
                          <Check className="h-4 w-4" strokeWidth={2.4} />
                          <span>OPENING CHECKOUT...</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="buy-now"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.16, ease: EASE_OUT }}
                          className="inline-flex items-center gap-2"
                        >
                          <span>BUY NOW</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1"
                            strokeWidth={2}
                          />
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                </motion.button>
              )}
            </div>

            {/* Minimalist Collapsible Accordions */}
            <div className="mt-8 divide-y divide-neutral-200 border-y border-neutral-200">
              {accordionItems.map((item) => {
                const isOpen = openAccordion === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenAccordion((prev) =>
                          prev === item.id ? null : item.id
                        )
                      }
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between py-4 text-left"
                    >
                      <span className="font-sans text-xs font-semibold tracking-[0.06em] text-[#111111] uppercase">
                        {item.title}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-neutral-500 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#0A0A0A]" : ""
                        }`}
                        strokeWidth={2}
                      />
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { height: 0, opacity: 0 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { height: "auto", opacity: 1 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { height: 0, opacity: 0 }
                          }
                          transition={{ duration: 0.22, ease: EASE_OUT }}
                          className="overflow-hidden"
                        >
                          <div className="pb-4">{item.content}</div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* "YOU MAY ALSO LIKE" Related Strip */}
        {relatedProducts.length > 0 && (
          <section
            aria-labelledby="related-heading"
            className="mt-16 border-t border-neutral-200 px-4 pt-12 sm:px-0 md:mt-24 md:pt-16"
          >
            <div className="mb-8 flex items-end justify-between">
              <h2
                id="related-heading"
                className="font-display text-3xl leading-none font-black tracking-[-0.015em] text-[#0A0A0A] uppercase sm:text-4xl"
              >
                YOU MAY ALSO LIKE
              </h2>
              <Link
                href="/shop"
                className="font-sans text-xs font-semibold tracking-[0.08em] text-[#E11D2E] uppercase underline underline-offset-4 hover:opacity-80"
              >
                View All
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-4 lg:grid-cols-4 lg:gap-x-5">
              {relatedProducts.map((item) => (
                <EditorialProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Bottom Bar (< md) */}
      <AnimatePresence>
        {showMobileStickyBar && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-neutral-200 bg-white/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur-xl md:hidden"
          >
            <div className="min-w-0">
              <p className="truncate font-sans text-xs font-medium text-[#111111]">
                {product.name}
              </p>
              <p className="font-sans text-sm font-semibold text-[#111111] tabular-nums">
                {formatPrice(product.price)}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isSoldOut && (
                <motion.button
                  type="button"
                  onClick={handleBuyNow}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  className="h-11 shrink-0 border border-[#111111] bg-white px-3.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#111111] uppercase transition-colors active:bg-[#E11D2E] active:border-[#E11D2E] active:text-white"
                >
                  {buyFeedback ? "OPENING..." : "BUY"}
                </motion.button>
              )}

              <motion.button
                type="button"
                disabled={isSoldOut}
                onClick={handleAddToBag}
                whileTap={
                  isSoldOut || prefersReducedMotion
                    ? undefined
                    : { scale: 0.94 }
                }
                transition={{ type: "spring", stiffness: 520, damping: 24 }}
                className={`relative h-11 shrink-0 overflow-hidden px-4 font-sans text-xs font-semibold tracking-[0.08em] uppercase transition-colors duration-200 ${
                  isSoldOut
                    ? "cursor-not-allowed bg-neutral-200 text-neutral-500"
                    : addedFeedback
                      ? "bg-[#15803D] text-white"
                      : "bg-[#111111] text-white"
                }`}
              >
                {isSoldOut
                  ? "SOLD OUT"
                  : addedFeedback
                    ? "ADDED ✓"
                    : selectedSize
                      ? `ADD · ${selectedSize}`
                      : "ADD TO BAG"}
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Size Guide Modal */}
      <AnimatePresence>
        {isSizeGuideOpen && (
          <SizeGuideModal
            category={product.category}
            onClose={() => setIsSizeGuideOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Full-Screen Lightbox Zoom Modal (Mobile & Desktop) */}
      <AnimatePresence>
        {isLightboxOpen && (
          <ImageLightboxModal
            images={images}
            activeIdx={activeImageIdx}
            productName={product.name}
            onSelect={(nextIdx) => {
              setActiveImageIdx(nextIdx);
              setMobileSlideIdx(nextIdx);
              if (mobileCarouselRef.current) {
                mobileCarouselRef.current.scrollTo({
                  left: nextIdx * mobileCarouselRef.current.clientWidth,
                  behavior: "instant",
                });
              }
            }}
            onClose={() => setIsLightboxOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
