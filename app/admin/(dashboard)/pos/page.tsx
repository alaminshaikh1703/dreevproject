"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Banknote,
  Barcode,
  Camera,
  CreditCard,
  Minus,
  Plus,
  Search,
  Smartphone,
  Split,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatPrice } from "@/src/config/store";
import { CameraBarcodeScannerModal } from "@/src/components/admin/CameraBarcodeScannerModal";
import { GlobalScannerListener } from "@/src/components/admin/GlobalScannerListener";
import {
  ThermalReceiptModal,
  type ReceiptOrderData,
} from "@/src/components/admin/ThermalReceiptModal";

interface ScannedUnitRef {
  id: string;
  barcode: string;
  serialNumber: number;
}

interface PosVariant {
  id: string;
  productId: string;
  productName: string;
  categoryName?: string;
  variantLabel: string;
  sku: string;
  barcode: string;
  stock: number;
  unitPrice: number;
  regularPrice?: number;
  salePrice?: number | null;
  image?: string | null;
}

interface PosCartLine extends PosVariant {
  quantity: number;
  itemDiscount: number;
  scannedUnits: ScannedUnitRef[];
}

const CART_STORAGE_KEY = "dreevv_pos_cart_v2";
const POS_PAGE_SIZE = 48;

function getVariantDiscountInfo(v: {
  unitPrice: number;
  regularPrice?: number;
  salePrice?: number | null;
}) {
  const regular =
    v.regularPrice && v.regularPrice > 0 ? v.regularPrice : v.unitPrice;
  const hasSale = regular > v.unitPrice;
  const saleDiscountPerUnit = hasSale ? regular - v.unitPrice : 0;
  const discountPct =
    hasSale && regular > 0
      ? Math.round(((regular - v.unitPrice) / regular) * 100)
      : 0;
  return { regular, hasSale, saleDiscountPerUnit, discountPct };
}

function playTone(type: "ok" | "err", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type === "ok" ? "sine" : "sawtooth";
    osc.frequency.value = type === "ok" ? 1046 : 220;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (type === "ok" ? 0.09 : 0.22));
  } catch {
    // Ignore audio errors
  }
}

export default function AdminPosPage() {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const catalogScrollRef = useRef<HTMLDivElement>(null);
  const lastCatalogFetchRef = useRef<number>(0);
  const catalogInFlightRef = useRef<boolean>(false);
  const [thumbFailedId, setThumbFailedId] = useState<string | null>(null);

  // Catalog & merchant numbers
  const [catalogVariants, setCatalogVariants] = useState<PosVariant[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>(
    []
  );
  const [activeCategory, setActiveCategory] = useState("All");
  const [bkashNumber, setBkashNumber] = useState("");
  const [nagadNumber, setNagadNumber] = useState("");

  // Search & scanner controls
  const [searchQ, setSearchQ] = useState("");
  const [catalogPage, setCatalogPage] = useState(1);
  const [muted, setMuted] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"catalog" | "bill">("catalog");

  // Non-blocking slide-in scanned product inspector
  const [inspected, setInspected] = useState<{
    variant: PosVariant;
    scannedUnit: ScannedUnitRef | null;
    siblings: PosVariant[];
    related: PosVariant[];
  } | null>(null);

  // Persistent POS cart + green flash highlight
  const [cart, setCart] = useState<PosCartLine[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [flashedVariantId, setFlashedVariantId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Optional Customer drawer toggle
  const [extrasOpen, setExtrasOpen] = useState(false);

  // Checkout state (customer fields strictly optional)
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [manualDiscount, setManualDiscount] = useState<{
    type: "FLAT" | "PERCENT";
    value: string;
  } | null>(null);
  const [vatPercent, setVatPercent] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "BKASH" | "NAGAD" | "CARD" | "SPLIT"
  >("CASH");
  const [paymentRef, setPaymentRef] = useState("");
  const [cashTendered, setCashTendered] = useState("");
  const [splitCash, setSplitCash] = useState("0");
  const [splitBkash, setSplitBkash] = useState("0");
  const [splitNagad, setSplitNagad] = useState("0");
  const [splitCard, setSplitCard] = useState("0");
  const [checkingOut, setCheckingOut] = useState(false);
  const [receipt, setReceipt] = useState<{
    order: ReceiptOrderData;
    footer: string;
  } | null>(null);

  // Hydrate persistent cart from localStorage
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(CART_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setCart(
              parsed.map((line) => ({
                ...line,
                scannedUnits: Array.isArray(line.scannedUnits)
                  ? line.scannedUnits
                  : [],
              }))
            );
          }
        }
      } catch {
        // Ignore storage errors
      } finally {
        setCartHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart, cartHydrated]);

  // Preload clickable POS catalog + store merchant numbers (deduped & throttled to keep Hostnin server light)
  const loadCatalog = useCallback(async (force = false) => {
    const now = Date.now();
    if (catalogInFlightRef.current) return;
    if (!force && now - lastCatalogFetchRef.current < 15000) return;

    catalogInFlightRef.current = true;
    lastCatalogFetchRef.current = now;
    try {
      const res = await fetch(`/api/admin/pos/scan?catalog=1&_t=${now}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      const freshVariants: PosVariant[] = data.variants ?? [];
      setCatalogVariants(freshVariants);
      setCategories(data.categories ?? []);
      setBkashNumber(data.bkashNumber ?? "");
      setNagadNumber(data.nagadNumber ?? "");

      // Keep any items already in the POS cart synced with updated prices/stock (skip state write if unchanged)
      if (freshVariants.length > 0) {
        const byId = new Map(freshVariants.map((v) => [v.id, v]));
        setCart((prev) => {
          if (prev.length === 0) return prev;
          let changed = false;
          const next = prev.map((line) => {
            const latest = byId.get(line.id);
            if (!latest) return line;
            if (
              line.productName === latest.productName &&
              line.variantLabel === latest.variantLabel &&
              line.stock === latest.stock &&
              line.unitPrice === latest.unitPrice &&
              line.regularPrice === latest.regularPrice &&
              line.salePrice === latest.salePrice
            ) {
              return line;
            }
            changed = true;
            return {
              ...line,
              productName: latest.productName,
              variantLabel: latest.variantLabel,
              stock: latest.stock,
              unitPrice: latest.unitPrice,
              regularPrice: latest.regularPrice,
              salePrice: latest.salePrice,
            };
          });
          return changed ? next : prev;
        });
      }
    } catch {
      // Non-blocking refresh
    } finally {
      catalogInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadCatalog(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadCatalog]);

  // Gently refresh POS catalog when returning to this tab (throttled to at most once per 15s)
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void loadCatalog(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadCatalog]);

  const flashItem = (id: string) => {
    setFlashedVariantId(id);
    window.setTimeout(() => {
      setFlashedVariantId((curr) => (curr === id ? null : curr));
    }, 1500);
  };

  const addVariantToCart = useCallback(
    (v: PosVariant, scannedUnit: ScannedUnitRef | null = null) => {
      if (v.stock <= 0) {
        playTone("err", muted);
        setFeedback({
          type: "err",
          text: `${v.productName} (${v.variantLabel}) is out of stock.`,
        });
        return;
      }

      setCart((prev) => {
        // Duplicate serial guard: never add the same physical unit twice
        if (scannedUnit) {
          const duplicateExists = prev.some((line) =>
            line.scannedUnits.some((u) => u.id === scannedUnit.id)
          );
          if (duplicateExists) {
            playTone("err", muted);
            setFeedback({
              type: "err",
              text: `Serial ${scannedUnit.barcode} is already in the bill.`,
            });
            return prev;
          }
        }

        const existing = prev.find((i) => i.id === v.id);
        if (existing) {
          if (existing.quantity >= v.stock) {
            playTone("err", muted);
            setFeedback({
              type: "err",
              text: `Max available stock (${v.stock}) reached for ${v.productName}.`,
            });
            return prev;
          }
          playTone("ok", muted);
          flashItem(v.id);
          setFeedback({
            type: "ok",
            text: scannedUnit
              ? `+1 ${v.productName} (${v.variantLabel}) · Serial ${scannedUnit.barcode}`
              : `+1 ${v.productName} (${v.variantLabel})`,
          });
          return prev.map((i) =>
            i.id === v.id
              ? {
                  ...i,
                  quantity: i.quantity + 1,
                  scannedUnits: scannedUnit
                    ? [...i.scannedUnits, scannedUnit]
                    : i.scannedUnits,
                }
              : i
          );
        }

        playTone("ok", muted);
        flashItem(v.id);
        setFeedback({
          type: "ok",
          text: scannedUnit
            ? `Added ${v.productName} (${v.variantLabel}) · Serial ${scannedUnit.barcode}`
            : `Added ${v.productName} (${v.variantLabel})`,
        });
        return [
          ...prev,
          {
            ...v,
            quantity: 1,
            itemDiscount: 0,
            scannedUnits: scannedUnit ? [scannedUnit] : [],
          },
        ];
      });
    },
    [muted]
  );

  // Full scan lookup: checks serialized ProductUnit first, enforces sold/duplicate guards, opens non-blocking side popup
  const inspectAndAddByCode = useCallback(
    async (code: string, addToBill = true) => {
      const clean = code.trim();
      if (!clean) return;
      const res = await fetch(
        `/api/admin/pos/scan?code=${encodeURIComponent(clean)}&_t=${Date.now()}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok || !data.variant) {
        playTone("err", muted);
        setFeedback({
          type: "err",
          text: data.error || `Barcode "${clean}" not found`,
        });
        return;
      }

      const scannedUnit: ScannedUnitRef | null = data.scannedUnit ?? null;

      setInspected({
        variant: data.variant,
        scannedUnit,
        siblings: data.siblings ?? [],
        related: data.related ?? [],
      });

      if (addToBill) {
        addVariantToCart(data.variant, scannedUnit);
      }
    },
    [addVariantToCart, muted]
  );

  const handleSearchEnter = async (e: FormEvent) => {
    e.preventDefault();
    const clean = searchQ.trim();
    if (!clean) return;
    setSearchQ("");
    await inspectAndAddByCode(clean, true);
  };

  // Category counts for pill badges
  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of catalogVariants) {
      const cat = v.categoryName || "Other";
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return map;
  }, [catalogVariants]);

  const filteredCatalog = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    return catalogVariants.filter((v) => {
      if (activeCategory !== "All" && v.categoryName !== activeCategory) {
        return false;
      }
      if (q) {
        const hay =
          `${v.productName} ${v.variantLabel} ${v.sku} ${v.barcode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalogVariants, activeCategory, searchQ]);

  const totalCatalogPages = Math.max(
    1,
    Math.ceil(filteredCatalog.length / POS_PAGE_SIZE)
  );
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const pagedCatalog = useMemo(() => {
    const start = (safeCatalogPage - 1) * POS_PAGE_SIZE;
    return filteredCatalog.slice(start, start + POS_PAGE_SIZE);
  }, [filteredCatalog, safeCatalogPage]);

  const goToCatalogPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalCatalogPages, nextPage));
    setCatalogPage(clamped);
    catalogScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Totals: bill from regularPrice and auto-fill the editable Discount field with website sale %
  const totalItemCount = cart.reduce((s, i) => s + i.quantity, 0);
  const regularSubtotal = cart.reduce((s, i) => {
    const { regular } = getVariantDiscountInfo(i);
    return s + regular * i.quantity;
  }, 0);
  const autoProductDiscount = cart.reduce((s, i) => {
    const { saleDiscountPerUnit } = getVariantDiscountInfo(i);
    return s + saleDiscountPerUnit * i.quantity;
  }, 0);
  const autoSuggestedPct =
    regularSubtotal > 0 && autoProductDiscount > 0
      ? Math.round((autoProductDiscount / regularSubtotal) * 100)
      : 0;

  const discountType: "FLAT" | "PERCENT" =
    manualDiscount !== null
      ? manualDiscount.type
      : autoSuggestedPct > 0
        ? "PERCENT"
        : "FLAT";
  const discountValue: string =
    manualDiscount !== null
      ? manualDiscount.value
      : autoSuggestedPct > 0
        ? String(autoSuggestedPct)
        : "0";

  const manualItemDiscount = cart.reduce((s, i) => {
    const { regular } = getVariantDiscountInfo(i);
    return s + Math.min(regular, i.itemDiscount) * i.quantity;
  }, 0);
  const subtotalAfterItemDisc = Math.max(
    0,
    regularSubtotal - manualItemDiscount
  );
  const discNum = Number(discountValue) || 0;
  const orderDiscountAmount =
    discountType === "FLAT"
      ? Math.min(subtotalAfterItemDisc, discNum)
      : Math.round((subtotalAfterItemDisc * Math.min(100, discNum)) / 100);
  const afterDiscount = Math.max(0, subtotalAfterItemDisc - orderDiscountAmount);
  const vatAmount = Math.round(
    (afterDiscount * (Number(vatPercent) || 0)) / 100
  );
  const grandTotal = afterDiscount + vatAmount;

  const splitSum =
    (Number(splitCash) || 0) +
    (Number(splitBkash) || 0) +
    (Number(splitNagad) || 0) +
    (Number(splitCard) || 0);

  // Empty Cash field = exact total received (NEVER blocks selling!)
  const cashNumeric = Number(cashTendered) || 0;
  const effectivePaid =
    paymentMethod === "SPLIT"
      ? splitSum
      : paymentMethod === "CASH"
        ? cashNumeric > 0
          ? cashNumeric
          : grandTotal
        : grandTotal;

  const changeReturn = Math.max(0, effectivePaid - grandTotal);

  const decrementCartLine = (variantId: string) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.id !== variantId) return c;
          const nextQty = c.quantity - 1;
          return {
            ...c,
            quantity: nextQty,
            scannedUnits:
              c.scannedUnits.length > nextQty
                ? c.scannedUnits.slice(0, Math.max(0, nextQty))
                : c.scannedUnits,
          };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      setFeedback({
        type: "err",
        text: "Scan or tap at least 1 product to bill.",
      });
      return;
    }

    setCheckingOut(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/pos/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((c) => ({
            variantId: c.id,
            quantity: c.quantity,
            itemDiscount: c.itemDiscount,
            unitIds: c.scannedUnits.map((u) => u.id),
          })),
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim() || undefined,
          discountType: discNum > 0 ? discountType : null,
          discountValue: discNum,
          useRegularPricing: true,
          vatPercent: Number(vatPercent) || 0,
          paymentMethod,
          paymentRef: paymentRef.trim() || undefined,
          paidAmount: effectivePaid,
          paymentSplit:
            paymentMethod === "SPLIT"
              ? {
                  CASH: Number(splitCash) || 0,
                  BKASH: Number(splitBkash) || 0,
                  NAGAD: Number(splitNagad) || 0,
                  CARD: Number(splitCard) || 0,
                }
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playTone("err", muted);
        setFeedback({ type: "err", text: data.error || "Checkout failed" });
        setCheckingOut(false);
        return;
      }

      playTone("ok", muted);
      setReceipt({ order: data.order, footer: data.receiptFooter });
      setCart([]);
      setInspected(null);
      setCustomerName("");
      setCustomerPhone("");
      setManualDiscount(null);
      setVatPercent("0");
      setPaymentRef("");
      setCashTendered("");
      setSplitCash("0");
      setSplitBkash("0");
      setSplitNagad("0");
      setSplitCard("0");
      setExtrasOpen(false);
      void loadCatalog(true);
    } catch {
      setFeedback({ type: "err", text: "Network error during checkout" });
    } finally {
      setCheckingOut(false);
    }
  };

  const inspectedCartLine = inspected
    ? cart.find((c) => c.id === inspected.variant.id) ?? null
    : null;

  // Keyboard shortcuts: F2 focus search, F9 complete sale, Esc close popup
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F9" && cart.length > 0 && !checkingOut && !receipt) {
        e.preventDefault();
        void handleCheckout();
      } else if (e.key === "Escape" && inspected) {
        setInspected(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length, checkingOut, receipt, inspected]);

  return (
    <div className="flex flex-col pb-20 lg:h-[calc(100vh-116px)] lg:min-h-[580px] lg:pb-0">
      {/* Always-On Hands-Free Global USB/Bluetooth HID Hardware Scanner Listener */}
      <GlobalScannerListener
        onScan={(code) => {
          void inspectAndAddByCode(code, true);
        }}
      />

      {/* Mobile Tab Switcher (< lg) */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-full border border-[#ECEEF2] bg-[#F6F7F9] p-1 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("catalog")}
          className={`h-9 rounded-full font-sans text-xs font-semibold transition-colors ${
            mobileTab === "catalog"
              ? "bg-[#111111] text-white"
              : "text-[#6B7280]"
          }`}
        >
          {"Products"}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("bill")}
          className={`h-9 rounded-full font-sans text-xs font-semibold transition-colors ${
            mobileTab === "bill"
              ? "bg-[#E11D2E] text-white"
              : "text-[#6B7280]"
          }`}
        >
          {"Bill"} ({totalItemCount})
        </button>
      </div>

      {/* 2-COLUMN VIEWPORT-LOCKED RETAIL POS SPLIT (~63% Left / ~37% Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (~63%): Category Pills + Search/Scan Toolbar + Slide-In Inspector + Scrollable Product Grid */}
        <div
          className={`flex min-h-0 flex-col gap-3.5 lg:col-span-7 xl:col-span-8 ${
            mobileTab === "bill" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Top Search & Hardware Controls Bar */}
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <form
              onSubmit={handleSearchEnter}
              className="relative flex min-w-[200px] flex-1 items-center"
            >
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6B7280]" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQ}
                onChange={(e) => {
                  setSearchQ(e.target.value);
                  setCatalogPage(1);
                }}
                placeholder="Scan barcode or search product name... (F2)"
                className="h-11 w-full rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] pr-16 pl-10 font-sans text-[13px] text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:bg-white focus:outline-none"
              />
              {searchQ.trim() && (
                <button
                  type="submit"
                  className="absolute right-1.5 h-8 rounded-lg bg-[#E11D2E] px-3 font-sans text-[12px] font-medium text-white hover:bg-[#C81626]"
                >
                  {"Add"}
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#ECEEF2] bg-white px-3.5 font-sans text-[13px] font-medium text-[#111111] transition-colors hover:border-[#111111]"
            >
              <Camera className="h-4 w-4 text-[#E11D2E]" />
              <span>Camera</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute beep" : "Mute beep"}
              title={muted ? "Sound Muted" : "Beep Sound On"}
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#ECEEF2] bg-white text-[#6B7280] transition-colors hover:border-[#111111] hover:text-[#111111]"
            >
              {muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Horizontal Pill Category Tabs with Inline Count Badges */}
          <div className="flex shrink-0 items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => {
                setActiveCategory("All");
                setCatalogPage(1);
              }}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold transition-all ${
                activeCategory === "All"
                  ? "border-[#111111] bg-white text-[#111111] shadow-xs"
                  : "border-transparent bg-[#F6F7F9] text-[#6B7280] hover:bg-[#ECEEF2] hover:text-[#111111]"
              }`}
            >
              <span>All Products</span>
              <span
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  activeCategory === "All"
                    ? "bg-[#E11D2E] text-white"
                    : "bg-white text-[#6B7280]"
                }`}
              >
                {catalogVariants.length}
              </span>
            </button>

            {categories.map((c) => {
              const count = categoryCounts.get(c.name) ?? 0;
              const isActive = activeCategory === c.name;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(c.name);
                    setCatalogPage(1);
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 font-sans text-xs font-semibold transition-all ${
                    isActive
                      ? "border-[#111111] bg-white text-[#111111] shadow-xs"
                      : "border-transparent bg-[#F6F7F9] text-[#6B7280] hover:bg-[#ECEEF2] hover:text-[#111111]"
                  }`}
                >
                  <span>{c.name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      isActive
                        ? "bg-[#E11D2E] text-white"
                        : "bg-white text-[#6B7280]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline Scan / Cart Feedback */}
          {feedback && (
            <div
              className={`flex shrink-0 items-center justify-between rounded-2xl border px-3.5 py-2 font-sans text-xs font-medium ${
                feedback.type === "err"
                  ? "border-[#E11D2E]/30 bg-[#FFF1F2] text-[#C81626]"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="ml-2 opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* NON-BLOCKING SLIDE-IN SCANNED PRODUCT POPUP (With Fast Cached Thumbnail) */}
          {inspected && (
            <div className="shrink-0 space-y-3 rounded-2xl border border-[#ECEEF2] bg-white p-4 shadow-[0_14px_34px_-14px_rgba(17,17,17,0.12)] ring-1 ring-[#E11D2E]/15">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3.5">
                  {thumbFailedId !== inspected.variant.id && (
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#ECEEF2] bg-[#F6F7F9]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        key={inspected.variant.id}
                        src={`/api/admin/pos/thumb/${inspected.variant.id}`}
                        alt={inspected.variant.productName}
                        onError={() => setThumbFailedId(inspected.variant.id)}
                        className="h-full w-full object-cover object-center"
                      />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-block rounded-full bg-[#FFF1F2] px-2.5 py-0.5 text-[11px] font-medium text-[#E11D2E]">
                        {"Scanned Item"}
                      </span>
                      {inspected.scannedUnit ? (
                        <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-700">
                          #{inspected.scannedUnit.barcode}
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-[#F6F7F9] px-2.5 py-0.5 font-mono text-[11px] text-[#6B7280]">
                          {inspected.variant.barcode}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1.5 truncate font-sans text-[15px] font-semibold text-[#111111]">
                      {inspected.variant.productName}
                    </h2>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="rounded-lg bg-[#111111] px-2.5 py-0.5 text-[12px] font-medium text-white">
                        {inspected.variant.variantLabel}
                      </span>
                      <span className="font-semibold text-[#111111] tabular-nums">
                        {formatPrice(inspected.variant.unitPrice)}
                      </span>
                      {(() => {
                        const disc = getVariantDiscountInfo(inspected.variant);
                        if (!disc.hasSale) return null;
                        return (
                          <>
                            <span className="text-[12px] text-[#9CA3AF] line-through tabular-nums">
                              {formatPrice(disc.regular)}
                            </span>
                            <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#E11D2E] tabular-nums">
                              -{disc.discountPct}% Sale
                            </span>
                          </>
                        );
                      })()}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                          inspected.variant.stock <= 3
                            ? "bg-[#FFF1F2] text-[#E11D2E]"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {inspected.variant.stock} {"in stock"}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspected(null)}
                  aria-label="Dismiss inspection panel"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F6F7F9] text-[#6B7280] transition-colors hover:bg-[#111111] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Quick Controls (+1/-1, Per-Item Discount, Print Sticker) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#ECEEF2] py-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#F6F7F9] p-1">
                  <button
                    type="button"
                    onClick={() => decrementCartLine(inspected.variant.id)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-[#111111] hover:text-white"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-7 text-center font-mono text-xs font-bold tabular-nums">
                    {String(inspectedCartLine?.quantity ?? 0).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={() => addVariantToCart(inspected.variant, null)}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-[#E11D2E] text-white hover:bg-[#C81626]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {inspectedCartLine && (
                  <label className="flex items-center gap-1.5 font-sans text-xs font-medium text-[#6B7280]">
                    <span>Item Disc ৳</span>
                    <input
                      type="number"
                      min={0}
                      max={inspectedCartLine.unitPrice}
                      value={inspectedCartLine.itemDiscount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setCart((prev) =>
                          prev.map((c) =>
                            c.id === inspected.variant.id
                              ? { ...c, itemDiscount: val }
                              : c
                          )
                        );
                      }}
                      className="h-8 w-20 rounded-full border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-mono text-xs font-bold text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                    />
                  </label>
                )}

                <Link
                  href={`/admin/barcodes?productId=${inspected.variant.productId}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-sans text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <Barcode className="h-3.5 w-3.5 text-[#E11D2E]" />
                  <span>Print Label</span>
                </Link>
              </div>

              {/* Sibling Variants (Other Sizes & Colors — 1-Click Add/Swap) */}
              {inspected.siblings.length > 1 && (
                <div>
                  <p className="mb-1.5 font-sans text-[11px] font-semibold text-[#6B7280]">
                    Other Sizes &amp; Colors
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {inspected.siblings.map((sib) => {
                      const isCur = sib.id === inspected.variant.id;
                      return (
                        <button
                          key={sib.id}
                          type="button"
                          disabled={sib.stock <= 0}
                          onClick={() => {
                            setInspected((prev) =>
                              prev
                                ? { ...prev, variant: sib, scannedUnit: null }
                                : prev
                            );
                            addVariantToCart(sib, null);
                          }}
                          className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                            isCur
                              ? "border-[#E11D2E] bg-[#E11D2E] text-white"
                              : "border-[#ECEEF2] bg-[#F6F7F9] text-[#111111] hover:border-[#111111] hover:bg-white"
                          }`}
                        >
                          {sib.variantLabel} ({sib.stock})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Related Products Upsell Strip (Zero-Image Text Chips) */}
              {inspected.related.length > 0 && (
                <div>
                  <p className="mb-1.5 font-sans text-[12px] font-medium text-[#6B7280]">
                    Quick add-ons
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {inspected.related.map((rel) => (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => addVariantToCart(rel, null)}
                        className="flex flex-col justify-between rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 py-2 text-left transition-colors hover:border-[#E11D2E] hover:bg-white"
                      >
                        <p className="truncate font-sans text-[12px] font-medium text-[#111111]">
                          {rel.productName}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] text-[#6B7280]">
                            {rel.variantLabel}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold text-[#E11D2E] tabular-nums">
                            +{formatPrice(rel.unitPrice)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SCROLLABLE ZERO-IMAGE FAST TEXT-ONLY POS PRODUCT GRID */}
          <div
            ref={catalogScrollRef}
            className="min-h-0 flex-1 overflow-y-auto pr-1"
          >
            {filteredCatalog.length === 0 ? (
              <div className="flex h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-[#ECEEF2] bg-[#F6F7F9]/60 text-center">
                <p className="font-sans text-[14px] font-medium text-[#111111]">
                  No matching items found
                </p>
                <p className="mt-1 font-sans text-[12px] text-[#6B7280]">
                  Try another category tab or scan a product serial barcode.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2.5 pb-2 sm:grid-cols-2 xl:grid-cols-3">
                  {pagedCatalog.map((v) => {
                  const isLow = v.stock > 0 && v.stock <= 3;
                  const isOut = v.stock <= 0;
                  return (
                    <div
                      key={v.id}
                      onClick={() => {
                        if (!isOut) {
                          void inspectAndAddByCode(v.id, true);
                        }
                      }}
                      className={`group flex flex-col justify-between rounded-xl border border-[#ECEEF2] bg-white p-3 transition-all ${
                        isOut
                          ? "cursor-not-allowed opacity-50"
                          : "cursor-pointer hover:border-[#111111]/30 hover:shadow-xs"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-2 font-sans text-[13px] font-medium leading-snug text-[#111111]">
                            {v.productName}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                              isOut
                                ? "bg-[#F6F7F9] text-[#6B7280]"
                                : isLow
                                  ? "bg-[#FFF1F2] text-[#E11D2E]"
                                  : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {isOut ? "Out" : `${v.stock} pcs`}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-[#F6F7F9] px-2 py-0.5 text-[11px] font-medium text-[#111111]">
                            {v.variantLabel}
                          </span>
                          <span className="font-mono text-[11px] text-[#6B7280]">
                            {v.barcode}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECEEF2]/80 pt-2.5">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          <span className="font-sans text-[14px] font-semibold text-[#111111] tabular-nums">
                            {formatPrice(v.unitPrice)}
                          </span>
                          {(() => {
                            const disc = getVariantDiscountInfo(v);
                            if (!disc.hasSale) return null;
                            return (
                              <>
                                <span className="font-sans text-[11.5px] text-[#9CA3AF] line-through tabular-nums">
                                  {formatPrice(disc.regular)}
                                </span>
                                <span className="rounded bg-[#FFF1F2] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#E11D2E] tabular-nums">
                                  -{disc.discountPct}%
                                </span>
                              </>
                            );
                          })()}
                        </div>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={(e) => {
                            e.stopPropagation();
                            void inspectAndAddByCode(v.id, true);
                          }}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#F6F7F9] px-2.5 font-sans text-[12px] font-medium text-[#111111] transition-colors group-hover:bg-[#E11D2E] group-hover:text-white disabled:pointer-events-none"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
                </div>

                {totalCatalogPages > 1 && (
                  <div className="mt-2 flex items-center justify-between rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-3.5 py-2 font-sans text-xs text-[#6B7280]">
                    <span className="tabular-nums">
                      Showing {(safeCatalogPage - 1) * POS_PAGE_SIZE + 1}–
                      {Math.min(
                        safeCatalogPage * POS_PAGE_SIZE,
                        filteredCatalog.length
                      )}{" "}
                      of {filteredCatalog.length} · Page {safeCatalogPage} /{" "}
                      {totalCatalogPages}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeCatalogPage <= 1}
                        onClick={() => goToCatalogPage(safeCatalogPage - 1)}
                        className="h-8 rounded-lg border border-[#ECEEF2] bg-white px-3 font-sans text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={safeCatalogPage >= totalCatalogPages}
                        onClick={() => goToCatalogPage(safeCatalogPage + 1)}
                        className="h-8 rounded-lg border border-[#ECEEF2] bg-white px-3 font-sans text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (~37%): FULL-HEIGHT "DETAIL TRANSACTION" PANEL — ZERO BOTTOM GAP */}
        <aside
          className={`flex min-h-0 flex-col rounded-3xl border border-[#ECEEF2] bg-[#F6F7F9] p-4 lg:col-span-5 lg:h-full xl:col-span-4 ${
            mobileTab === "catalog" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Panel Header (shrink-0) */}
          <div className="flex shrink-0 items-center justify-between pb-3">
            <div className="flex items-center gap-2">
              <h2 className="font-sans text-[15px] font-semibold text-[#111111]">
                {"Current Sale"}
              </h2>
              <span className="rounded-full bg-[#111111] px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                {totalItemCount}
              </span>
            </div>

            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setCart([]);
                  setInspected(null);
                  setManualDiscount(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ECEEF2] bg-white px-3 py-1.5 font-sans text-[11px] font-semibold text-[#6B7280] transition-colors hover:border-[#E11D2E] hover:text-[#E11D2E]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Scrollable Cart List (flex-1 min-h-0 overflow-y-auto — fills all available height) */}
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {cart.length === 0 ? (
              <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#ECEEF2] bg-white/70 p-6 text-center">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#E11D2E]">
                  <Barcode className="h-5 w-5" />
                </div>
                <p className="mt-3 font-sans text-[13px] font-medium text-[#111111]">
                  {"Ready to sell"}
                </p>
                <p className="mt-1 max-w-[220px] font-sans text-[12px] text-[#6B7280]">
                  {"Scan a barcode or tap any product on the left"}
                </p>
              </div>
            ) : (
              cart.map((item) => {
                const { regular, hasSale, discountPct } =
                  getVariantDiscountInfo(item);
                const netUnit = Math.max(0, regular - item.itemDiscount);
                const lineTotal = netUnit * item.quantity;
                const isFlashed = flashedVariantId === item.id;

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      void inspectAndAddByCode(item.id, false);
                    }}
                    className={`cursor-pointer rounded-xl border p-3 transition-colors duration-300 ${
                      isFlashed
                        ? "border-emerald-300 bg-emerald-50"
                        : "border-[#ECEEF2] bg-white hover:border-[#111111]/20"
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-sans text-[13px] font-medium text-[#111111]">
                            {item.productName}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[#F6F7F9] px-2 py-0.5 text-[11px] font-medium text-[#6B7280]">
                              {item.variantLabel}
                            </span>
                            <span className="font-mono text-[11px] text-[#9CA3AF]">
                              {item.barcode}
                            </span>
                            {hasSale && (
                              <span className="rounded-md bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold text-[#E11D2E] tabular-nums">
                                Web -{discountPct}%
                              </span>
                            )}
                            {item.itemDiscount > 0 && (
                              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 tabular-nums">
                                -{formatPrice(item.itemDiscount * item.quantity)}
                              </span>
                            )}
                          </div>
                          {item.scannedUnits.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {item.scannedUnits.map((u) => (
                                <span
                                  key={u.id}
                                  className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700"
                                >
                                  #{u.barcode}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCart((prev) =>
                              prev.filter((c) => c.id !== item.id)
                            );
                          }}
                          aria-label={`Remove ${item.productName}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF1F2] text-[#E11D2E] transition-colors hover:bg-[#E11D2E] hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div
                        className="mt-2.5 flex items-center justify-between"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F6F7F9] p-0.5">
                          <button
                            type="button"
                            onClick={() => decrementCartLine(item.id)}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#111111] shadow-2xs hover:bg-[#111111] hover:text-white"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-6 text-center font-mono text-[11px] font-bold text-[#111111] tabular-nums">
                            {String(item.quantity).padStart(2, "0")}
                          </span>
                          <button
                            type="button"
                            onClick={() => addVariantToCart(item, null)}
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-[#E11D2E] text-white hover:bg-[#C81626]"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
                            {formatPrice(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* PINNED BOTTOM SHOPIFY-STYLE CHECKOUT STACK */}
          <div className="mt-auto shrink-0 space-y-2.5 pt-3">
            {/* Inline Discount + Optional Customer Toggle (No Dropdowns!) */}
            <div className="space-y-2 rounded-2xl border border-[#ECEEF2] bg-white p-3">
              {/* Direct Discount Row (Auto-filled from website sale %, fully editable) */}
              <div className="flex items-center gap-2">
                <span className="shrink-0 font-sans text-[12px] font-medium text-[#6B7280]">
                  Discount
                </span>
                <div className="inline-flex shrink-0 rounded-lg border border-[#ECEEF2] bg-[#F6F7F9] p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() =>
                      setManualDiscount({ type: "FLAT", value: discountValue })
                    }
                    className={`h-6 rounded-md px-2 transition-colors ${
                      discountType === "FLAT"
                        ? "bg-[#111111] text-white"
                        : "text-[#6B7280]"
                    }`}
                  >
                    ৳
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setManualDiscount({
                        type: "PERCENT",
                        value: discountValue,
                      })
                    }
                    className={`h-6 rounded-md px-2 transition-colors ${
                      discountType === "PERCENT"
                        ? "bg-[#111111] text-white"
                        : "text-[#6B7280]"
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min={0}
                  max={discountType === "PERCENT" ? 100 : undefined}
                  value={discountValue === "0" ? "" : discountValue}
                  onChange={(e) =>
                    setManualDiscount({
                      type: discountType,
                      value: e.target.value === "" ? "0" : e.target.value,
                    })
                  }
                  placeholder="0"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-mono text-[12px] font-medium text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
                {manualDiscount !== null && autoSuggestedPct > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualDiscount(null)}
                    title={`Reset to website discount (${autoSuggestedPct}%)`}
                    className="h-8 shrink-0 rounded-lg bg-[#FFF1F2] px-2 font-mono text-[10.5px] font-semibold text-[#E11D2E] hover:bg-[#E11D2E] hover:text-white"
                  >
                    Auto {autoSuggestedPct}%
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExtrasOpen((o) => !o)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-sans text-[11px] font-medium text-[#111111] transition-colors hover:border-[#111111] hover:bg-white"
                >
                  <User className="h-3.5 w-3.5 text-[#6B7280]" />
                  <span>
                    {extrasOpen
                      ? "Hide customer"
                      : customerName.trim() ||
                        customerPhone.trim() ||
                        "Walk-in customer"}
                  </span>
                </button>
              </div>

              {extrasOpen && (
                <div className="grid grid-cols-2 gap-2 border-t border-[#ECEEF2] pt-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Customer name (optional)"
                    className="h-9 w-full rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-sans text-[12px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone number (optional)"
                    className="h-9 w-full rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-mono text-[12px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Totals White Card */}
            <div className="space-y-1.5 rounded-2xl border border-[#ECEEF2] bg-white p-3.5 font-sans text-[13px]">
              <div className="flex justify-between text-[#6B7280]">
                <span>Subtotal</span>
                <span className="font-medium text-[#111111] tabular-nums">
                  {formatPrice(regularSubtotal)}
                </span>
              </div>
              {manualItemDiscount > 0 && (
                <div className="flex justify-between text-[#E11D2E]">
                  <span>Item Discount</span>
                  <span className="font-medium tabular-nums">
                    -{formatPrice(manualItemDiscount)}
                  </span>
                </div>
              )}
              {orderDiscountAmount > 0 && (
                <div className="flex justify-between text-[#E11D2E]">
                  <span>
                    Discount
                    {discountType === "PERCENT" ? ` (${discNum}%)` : ""}
                  </span>
                  <span className="font-medium tabular-nums">
                    -{formatPrice(orderDiscountAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-dashed border-[#ECEEF2] pt-2 text-[15px] font-semibold text-[#111111]">
                <span>Total</span>
                <span className="text-[18px] font-bold tabular-nums">
                  {formatPrice(grandTotal)}
                </span>
              </div>
              {paymentMethod === "CASH" && cashNumeric > grandTotal && (
                <div className="flex justify-between pt-0.5 text-[13px] font-semibold text-emerald-700 tabular-nums">
                  <span>Change due</span>
                  <span>{formatPrice(changeReturn)}</span>
                </div>
              )}
            </div>

            {/* LARGE ONE-TAP PAYMENT TILES (Zero Dropdowns!) */}
            <div className="space-y-2.5 rounded-2xl border border-[#ECEEF2] bg-white p-3">
              <div className="grid grid-cols-5 gap-1.5">
                {(
                  [
                    { id: "CASH", label: "Cash", icon: Banknote },
                    { id: "BKASH", label: "bKash", icon: Smartphone },
                    { id: "NAGAD", label: "Nagad", icon: Smartphone },
                    { id: "CARD", label: "Card", icon: CreditCard },
                    { id: "SPLIT", label: "Split", icon: Split },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex h-12 flex-col items-center justify-center gap-0.5 rounded-xl border font-sans text-[11px] font-medium transition-all ${
                        active
                          ? "border-[#111111] bg-[#111111] text-white shadow-xs"
                          : "border-[#ECEEF2] bg-[#F6F7F9] text-[#6B7280] hover:border-[#111111]/40 hover:text-[#111111]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                      <span className="truncate">{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === "CASH" && (
                <div className="space-y-1.5">
                  <input
                    type="number"
                    min={0}
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder="Cash received (blank = exact total)"
                    className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-mono text-[13px] font-semibold text-[#111111] placeholder:font-sans placeholder:text-[12px] placeholder:font-normal focus:border-[#111111] focus:bg-white focus:outline-none"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashTendered(String(grandTotal))}
                      className="h-8 rounded-lg border border-[#ECEEF2] bg-[#F6F7F9] font-sans text-[11px] font-medium text-[#111111] hover:border-[#111111] hover:bg-white"
                    >
                      {"Exact"}
                    </button>
                    {[500, 1000, 2000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() =>
                          setCashTendered(
                            String((Number(cashTendered) || 0) + amt)
                          )
                        }
                        className="h-8 rounded-lg border border-[#ECEEF2] bg-[#F6F7F9] font-mono text-[11px] font-semibold text-[#111111] hover:border-[#111111] hover:bg-white"
                      >
                        +৳{amt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {(paymentMethod === "BKASH" || paymentMethod === "NAGAD") && (
                <div className="space-y-1.5 rounded-xl bg-[#F6F7F9] p-2.5">
                  <p className="font-sans text-[11px] text-[#6B7280]">
                    {paymentMethod}:{" "}
                    <span className="font-mono font-semibold text-[#111111]">
                      {(paymentMethod === "BKASH"
                        ? bkashNumber
                        : nagadNumber) || "Set in Settings"}
                    </span>
                  </p>
                  <input
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="TrxID / Last 4 digits (optional)"
                    className="h-9 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-mono text-[12px] text-[#111111]"
                  />
                </div>
              )}

              {paymentMethod === "CARD" && (
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Card last 4 / slip no (optional)"
                  className="h-9 w-full rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-3 font-mono text-[12px] text-[#111111] focus:border-[#111111] focus:bg-white focus:outline-none"
                />
              )}

              {paymentMethod === "SPLIT" && (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={splitCash}
                    onChange={(e) => setSplitCash(e.target.value)}
                    placeholder="Cash ৳"
                    className="h-9 rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-mono text-[12px]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={splitBkash}
                    onChange={(e) => setSplitBkash(e.target.value)}
                    placeholder="bKash ৳"
                    className="h-9 rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-mono text-[12px]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={splitNagad}
                    onChange={(e) => setSplitNagad(e.target.value)}
                    placeholder="Nagad ৳"
                    className="h-9 rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-mono text-[12px]"
                  />
                  <input
                    type="number"
                    min={0}
                    value={splitCard}
                    onChange={(e) => setSplitCard(e.target.value)}
                    placeholder="Card ৳"
                    className="h-9 rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] px-2.5 font-mono text-[12px]"
                  />
                </div>
              )}
            </div>

            {/* Full-Width Large DREEVV Crimson Charge CTA */}
            <button
              type="button"
              disabled={checkingOut || cart.length === 0}
              onClick={handleCheckout}
              className="h-12 w-full rounded-xl bg-[#E11D2E] font-sans text-[14px] font-semibold text-white shadow-[0_10px_24px_-8px_rgba(225,29,46,0.7)] transition-all hover:bg-[#C81626] active:scale-[0.99] disabled:opacity-45"
            >
              {checkingOut
                ? "Processing..."
                : `${"Charge"} · ${formatPrice(grandTotal)}`}
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Persistent Bottom Bar (< lg) */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between border-t border-[#ECEEF2] bg-white/95 px-4 py-3 shadow-lg backdrop-blur-md lg:hidden">
        <div className="font-sans text-xs">
          <span className="text-[#6B7280]">{totalItemCount} items · </span>
          <strong className="font-mono text-sm font-bold text-[#111111]">
            {formatPrice(grandTotal)}
          </strong>
        </div>
        <button
          type="button"
          onClick={() => setMobileTab("bill")}
          className="rounded-full bg-[#E11D2E] px-5 py-2 font-sans text-xs font-bold text-white"
        >
          Checkout →
        </button>
      </div>

      {cameraOpen && (
        <CameraBarcodeScannerModal
          onDetected={(code) => {
            void inspectAndAddByCode(code, true);
          }}
          onClose={() => setCameraOpen(false)}
        />
      )}

      {receipt && (
        <ThermalReceiptModal
          order={receipt.order}
          receiptFooter={receipt.footer}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );
}
