"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useCart, type CartItem } from "@/src/context/CartContext";
import { formatPrice } from "@/src/config/store";
import { BD_DISTRICTS, getThanasForDistrict } from "@/src/data/bdDistricts";

interface CheckoutSettings {
  insideFee: number;
  outsideFee: number;
  bkashNumber: string;
  nagadNumber: string;
}

interface ConfirmedOrder {
  invoiceNo: string;
  customerName: string;
  customerPhone: string;
  district: string;
  thana: string;
  address: string;
  deliveryZone: "inside" | "outside";
  paymentMethod: "COD" | "BKASH" | "NAGAD";
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  items: CartItem[];
}

export function CheckoutView({ settings }: { settings: CheckoutSettings }) {
  const {
    items,
    subtotal,
    bundleDiscountAmount,
    finalTotal,
    appliedBundles,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  // Form fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [districtInput, setDistrictInput] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [districtOpen, setDistrictOpen] = useState(false);
  const [districtTyping, setDistrictTyping] = useState(false);

  const [thanaInput, setThanaInput] = useState("");
  const [selectedThana, setSelectedThana] = useState("");
  const [thanaOpen, setThanaOpen] = useState(false);
  const [thanaTyping, setThanaTyping] = useState(false);

  const [address, setAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "BKASH" | "NAGAD">(
    "COD"
  );
  const [paymentTrxId, setPaymentTrxId] = useState("");
  const [note, setNote] = useState("");

  // Coupon state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountType: "PERCENT" | "FLAT";
    discountValue: number;
    discountAmount: number;
    label: string;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ConfirmedOrder | null>(null);
  const districtBoxRef = useRef<HTMLDivElement>(null);

  const filteredDistricts = useMemo(() => {
    // When reopening the field without typing, always show ALL 64 districts
    if (!districtTyping) return BD_DISTRICTS;
    const q = districtInput.trim().toLowerCase();
    if (!q) return BD_DISTRICTS;
    return BD_DISTRICTS.filter((d) => d.toLowerCase().includes(q));
  }, [districtInput, districtTyping]);

  const availableThanas = useMemo(
    () => getThanasForDistrict(selectedDistrict || districtInput),
    [selectedDistrict, districtInput]
  );

  const filteredThanas = useMemo(() => {
    // When reopening the thana field without typing, show all thanas for the selected district
    if (!thanaTyping) return availableThanas;
    const q = thanaInput.trim().toLowerCase();
    if (!q) return availableThanas;
    return availableThanas.filter((t) => t.toLowerCase().includes(q));
  }, [availableThanas, thanaInput, thanaTyping]);

  // Shipping zone is strictly derived from the selected/typed district
  const activeDistrict = (selectedDistrict || districtInput).trim();
  const deliveryZone: "inside" | "outside" =
    activeDistrict.toLowerCase() === "khulna" ? "inside" : "outside";

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const shippingCost =
    items.length === 0
      ? 0
      : deliveryZone === "inside"
        ? settings.insideFee
        : settings.outsideFee;

  const couponDiscountAmount = useMemo(() => {
    if (!appliedCoupon || finalTotal <= 0) return 0;
    if (appliedCoupon.discountType === "PERCENT") {
      return Math.min(
        finalTotal,
        Math.round((finalTotal * appliedCoupon.discountValue) / 100)
      );
    }
    return Math.min(finalTotal, appliedCoupon.discountValue);
  }, [appliedCoupon, finalTotal]);

  const grandTotal = Math.max(0, finalTotal - couponDiscountAmount) + shippingCost;

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase();
    setCouponError(null);
    if (!clean) {
      setCouponError("Enter a coupon code first.");
      return;
    }
    if (items.length === 0) {
      setCouponError("Add an item to your cart first.");
      return;
    }

    setCouponLoading(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, subtotal: finalTotal }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data?.error || "Invalid coupon code.");
        return;
      }

      setAppliedCoupon({
        code: data.code,
        discountType: data.discountType,
        discountValue: Number(data.discountValue),
        discountAmount: Number(data.discountAmount),
        label: data.label,
      });
      setCouponInput(data.code);
      setCouponError(null);
    } catch {
      setCouponError("Could not verify coupon. Please try again.");
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponError(null);
  };

  const handleSelectDistrict = (districtName: string) => {
    const changed = districtName !== selectedDistrict;
    setSelectedDistrict(districtName);
    setDistrictInput(districtName);
    setDistrictOpen(false);
    setDistrictTyping(false);
    if (changed) {
      setSelectedThana("");
      setThanaInput("");
      setThanaTyping(false);
    }
  };

  const handleSelectThana = (thanaName: string) => {
    setSelectedThana(thanaName);
    setThanaInput(thanaName);
    setThanaOpen(false);
    setThanaTyping(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError("Your cart is empty. Please add a product first.");
      return;
    }

    const districtValue = (selectedDistrict || districtInput).trim();
    const thanaValue = (selectedThana || thanaInput).trim();
    if (!customerName.trim() || customerName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(customerPhone.trim())) {
      setError("Please enter a valid 11-digit Bangladesh phone number (01XXXXXXXXX).");
      return;
    }
    if (!districtValue) {
      setError("Please select your district.");
      return;
    }
    if (!thanaValue) {
      setError("Please select or enter your Thana / Upazila.");
      return;
    }
    if (!address.trim() || address.trim().length < 5) {
      setError("Please enter your full shipping address.");
      return;
    }

    setSubmitting(true);
    try {
      const snapshotItems = [...items];
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          district: districtValue,
          thana: thanaValue,
          address: address.trim(),
          paymentMethod,
          paymentTrxId:
            paymentMethod === "COD" ? undefined : paymentTrxId.trim() || undefined,
          note: note.trim() || undefined,
          couponCode: appliedCoupon?.code || undefined,
          items: snapshotItems.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            name: i.name,
            size: i.size,
            colorName: i.colorName,
            quantity: i.quantity,
          })),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not place your order. Please try again.");
        return;
      }

      setConfirmed({
        invoiceNo: data.invoiceNo,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        district: districtValue,
        thana: thanaValue,
        address: address.trim(),
        deliveryZone,
        paymentMethod,
        subtotal: Number(data.subtotal ?? subtotal),
        discountAmount: Number(data.discountAmount ?? bundleDiscountAmount),
        shippingFee: Number(data.shippingFee ?? shippingCost),
        total: Number(data.total ?? grandTotal),
        items: snapshotItems,
      });
      clearCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("Network error while placing your order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      id="main-content"
      className="mx-auto max-w-6xl px-4 pt-[calc(5.25rem+env(safe-area-inset-top,0px))] pb-12 sm:px-6 lg:px-8"
    >
      {/* Clean Top Row */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#E11D2E] uppercase">
            EXPRESS CHECKOUT
          </p>
          <h1 className="font-display text-2xl font-black tracking-tight text-[#111111] uppercase sm:text-3xl">
            COMPLETE YOUR ORDER
          </h1>
        </div>
        <Link
          href="/shop"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 font-sans text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Continue Shopping</span>
        </Link>
      </div>
        {confirmed ? (
          /* Order Confirmation State */
          <div className="mx-auto max-w-xl rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" strokeWidth={2} />
              </div>
              <p className="mt-4 font-mono text-[11px] font-bold tracking-[0.16em] text-[#E11D2E] uppercase">
                ORDER CONFIRMED
              </p>
              <h1 className="mt-1 font-display text-3xl font-black tracking-tight text-[#111111] uppercase sm:text-4xl">
                THANK YOU, {confirmed.customerName.split(" ")[0]}!
              </h1>
              <p className="mt-2 font-sans text-sm text-[#6B7280]">
                We&apos;ve received your order and will confirm delivery shortly
                at{" "}
                <span className="font-mono font-semibold text-[#111111]">
                  {confirmed.customerPhone}
                </span>
                .
              </p>

              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#F6F7F9] px-4 py-1.5 font-mono text-xs font-bold text-[#111111]">
                <span>INVOICE</span>
                <span className="text-[#E11D2E]">#{confirmed.invoiceNo}</span>
              </div>
            </div>

            <div className="mt-6 space-y-3 border-y border-[#ECEEF2] py-4 font-sans text-xs">
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Shipping to</span>
                <span className="text-right font-medium text-[#111111]">
                  {confirmed.address}, {confirmed.thana}, {confirmed.district}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Payment method</span>
                <span className="font-semibold text-[#111111]">
                  {confirmed.paymentMethod === "COD"
                    ? "Cash on Delivery (COD)"
                    : confirmed.paymentMethod === "BKASH"
                      ? "bKash"
                      : "Nagad"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6B7280]">Delivery</span>
                <span className="font-medium text-[#111111]">
                  {confirmed.deliveryZone === "inside"
                    ? "Inside Khulna"
                    : "Outside Khulna"}{" "}
                  ({formatPrice(confirmed.shippingFee)})
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {confirmed.items.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 font-sans text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#111111]">
                      {item.name}
                    </p>
                    <p className="text-[11px] text-[#6B7280]">
                      {[item.colorName, item.size].filter(Boolean).join(" · ")} ×{" "}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono font-semibold text-[#111111] tabular-nums">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-[#ECEEF2] pt-4">
              <span className="font-sans text-sm font-bold text-[#111111]">
                Total Payable
              </span>
              <span className="font-mono text-lg font-bold text-[#E11D2E] tabular-nums">
                {formatPrice(confirmed.total)}
              </span>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/shop"
                className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#111111] px-6 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#E11D2E]"
              >
                Continue Shopping
              </Link>
              <Link
                href="/"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white px-6 font-sans text-sm font-semibold text-[#111111] transition-colors hover:border-[#111111]"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          /* 2-Column Desktop / 1-Column Mobile Checkout Layout */
          <form
            onSubmit={handleSubmit}
            noValidate
            className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-10"
          >
            {/* LEFT COLUMN (Desktop cols 1-7): Contact -> Shipping Address -> Payment Method -> Special Notes */}
            <div className="space-y-6 lg:col-span-7">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#E11D2E]/30 bg-[#FFF5F6] px-4 py-3 font-sans text-xs font-medium text-[#C8102E]"
                >
                  {error}
                </div>
              )}

              {/* 1. Contact */}
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <h2 className="font-sans text-[15px] font-bold text-[#111111]">
                  Contact
                </h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="mb-1.5 block font-sans text-xs font-semibold text-[#111111]"
                    >
                      Full Name <span className="text-[#E11D2E]">*</span>
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Your full name"
                      className="h-[46px] w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 font-sans text-sm text-[#111111] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="mb-1.5 block font-sans text-xs font-semibold text-[#111111]"
                    >
                      Phone Number <span className="text-[#E11D2E]">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="h-[46px] w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 font-mono text-sm text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* 2. Shipping Address */}
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <h2 className="font-sans text-[15px] font-bold text-[#111111]">
                  Shipping address
                </h2>
                <div className="mt-4 space-y-4">
                  {/* District + Thana (2-col on desktop, stacked on mobile) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div ref={districtBoxRef} className="relative">
                      <label
                        htmlFor="checkout-district"
                        className="mb-1.5 block font-sans text-xs font-semibold text-[#111111]"
                      >
                        District <span className="text-[#E11D2E]">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="checkout-district"
                          type="text"
                          required
                          autoComplete="off"
                          value={districtInput}
                          onFocus={() => {
                            setDistrictTyping(false);
                            setDistrictOpen(true);
                          }}
                          onClick={() => {
                            setDistrictTyping(false);
                            setDistrictOpen(true);
                          }}
                          onBlur={() => {
                            window.setTimeout(() => {
                              setDistrictOpen(false);
                              setDistrictTyping(false);
                            }, 160);
                          }}
                          onChange={(e) => {
                            setDistrictInput(e.target.value);
                            setSelectedDistrict("");
                            setSelectedThana("");
                            setThanaInput("");
                            setDistrictTyping(true);
                            setDistrictOpen(true);
                          }}
                          placeholder="Select or type district"
                          className="h-[46px] w-full rounded-lg border border-[#D9D9D9] bg-white pr-9 pl-3.5 font-sans text-sm font-medium text-[#0A0A0A] placeholder:font-normal placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none"
                        />
                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#111111]" />
                      </div>

                      {districtOpen && (
                        <ul
                          role="listbox"
                          aria-label="Bangladesh districts"
                          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#D9D9D9] bg-white py-1.5 shadow-xl"
                        >
                          {filteredDistricts.length === 0 ? (
                            <li className="px-4 py-2.5 font-sans text-sm text-[#6B7280]">
                              No matching district
                            </li>
                          ) : (
                            filteredDistricts.map((d) => {
                              const isPicked =
                                selectedDistrict.toLowerCase() ===
                                d.toLowerCase();
                              return (
                                <li key={d}>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      handleSelectDistrict(d);
                                    }}
                                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left font-sans text-[14px] leading-snug transition-colors ${
                                      isPicked
                                        ? "bg-[#FFF5F6] font-bold text-[#E11D2E]"
                                        : "font-semibold text-[#0A0A0A] hover:bg-[#F3F4F6]"
                                    }`}
                                  >
                                    <span>{d}</span>
                                    {isPicked && (
                                      <Check className="h-4 w-4 text-[#E11D2E]" />
                                    )}
                                  </button>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      )}
                    </div>

                    <div className="relative">
                      <label
                        htmlFor="checkout-thana"
                        className="mb-1.5 block font-sans text-xs font-semibold text-[#111111]"
                      >
                        Thana / Upazila <span className="text-[#E11D2E]">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="checkout-thana"
                          type="text"
                          required
                          autoComplete="off"
                          disabled={!selectedDistrict && !districtInput.trim()}
                          value={thanaInput}
                          onFocus={() => {
                            setThanaTyping(false);
                            setThanaOpen(true);
                          }}
                          onClick={() => {
                            setThanaTyping(false);
                            setThanaOpen(true);
                          }}
                          onBlur={() => {
                            window.setTimeout(() => {
                              setThanaOpen(false);
                              setThanaTyping(false);
                            }, 160);
                          }}
                          onChange={(e) => {
                            setThanaInput(e.target.value);
                            setSelectedThana("");
                            setThanaTyping(true);
                            setThanaOpen(true);
                          }}
                          placeholder={
                            selectedDistrict || districtInput.trim()
                              ? "Select or type thana / upazila"
                              : "Select district first"
                          }
                          className="h-[46px] w-full rounded-lg border border-[#D9D9D9] bg-white pr-9 pl-3.5 font-sans text-sm font-medium text-[#0A0A0A] placeholder:font-normal placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F6F7F9] disabled:text-[#9CA3AF]"
                        />
                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#111111]" />
                      </div>

                      {thanaOpen && availableThanas.length > 0 && (
                        <ul
                          role="listbox"
                          aria-label="Thanas and Upazilas"
                          className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#D9D9D9] bg-white py-1.5 shadow-xl"
                        >
                          {filteredThanas.length === 0 ? (
                            <li className="px-4 py-2.5 font-sans text-sm text-[#6B7280]">
                              No matching thana — you can type yours directly
                            </li>
                          ) : (
                            filteredThanas.map((t) => {
                              const isPicked =
                                selectedThana.toLowerCase() === t.toLowerCase();
                              return (
                                <li key={t}>
                                  <button
                                    type="button"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      handleSelectThana(t);
                                    }}
                                    className={`flex w-full items-center justify-between px-4 py-2.5 text-left font-sans text-[14px] leading-snug transition-colors ${
                                      isPicked
                                        ? "bg-[#FFF5F6] font-bold text-[#E11D2E]"
                                        : "font-semibold text-[#0A0A0A] hover:bg-[#F3F4F6]"
                                    }`}
                                  >
                                    <span>{t}</span>
                                    {isPicked && (
                                      <Check className="h-4 w-4 text-[#E11D2E]" />
                                    )}
                                  </button>
                                </li>
                              );
                            })
                          )}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="mb-1.5 block font-sans text-xs font-semibold text-[#111111]"
                    >
                      Shipping Address <span className="text-[#E11D2E]">*</span>
                    </label>
                    <textarea
                      id="checkout-address"
                      required
                      rows={3}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="House no., Building, Street, Area"
                      className="w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 py-3 font-sans text-sm text-[#111111] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* 3. Payment Method */}
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <h2 className="font-sans text-[15px] font-bold text-[#111111]">
                  Payment method
                </h2>

                <div className="mt-4 space-y-2.5">
                  {/* Cash on Delivery (default) */}
                  <label
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      paymentMethod === "COD"
                        ? "border-[#E11D2E] bg-[#FFF5F6]/70 ring-1 ring-[#E11D2E]/20"
                        : "border-[#D9D9D9] bg-white hover:border-[#111111]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="COD"
                        checked={paymentMethod === "COD"}
                        onChange={() => setPaymentMethod("COD")}
                        className="h-4 w-4 accent-[#E11D2E]"
                      />
                      <div>
                        <span className="block font-sans text-sm font-semibold text-[#111111]">
                          Cash on Delivery (COD)
                        </span>
                        <span className="block font-sans text-[11px] text-[#6B7280]">
                          Pay cash when your order arrives at your doorstep
                        </span>
                      </div>
                    </div>
                    <Banknote className="h-5 w-5 shrink-0 text-[#111111]" />
                  </label>

                  {/* bKash */}
                  <label
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      paymentMethod === "BKASH"
                        ? "border-[#E11D2E] bg-[#FFF5F6]/70 ring-1 ring-[#E11D2E]/20"
                        : "border-[#D9D9D9] bg-white hover:border-[#111111]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="BKASH"
                        checked={paymentMethod === "BKASH"}
                        onChange={() => setPaymentMethod("BKASH")}
                        className="h-4 w-4 accent-[#E11D2E]"
                      />
                      <span className="font-sans text-sm font-semibold text-[#111111]">
                        bKash
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#E2136E] px-2.5 py-1 font-sans text-[11px] font-bold text-white">
                      <Smartphone className="h-3 w-3" />
                      bKash
                    </span>
                  </label>

                  {/* Nagad */}
                  <label
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition-all ${
                      paymentMethod === "NAGAD"
                        ? "border-[#E11D2E] bg-[#FFF5F6]/70 ring-1 ring-[#E11D2E]/20"
                        : "border-[#D9D9D9] bg-white hover:border-[#111111]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="NAGAD"
                        checked={paymentMethod === "NAGAD"}
                        onChange={() => setPaymentMethod("NAGAD")}
                        className="h-4 w-4 accent-[#E11D2E]"
                      />
                      <span className="font-sans text-sm font-semibold text-[#111111]">
                        Nagad
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#F26522] px-2.5 py-1 font-sans text-[11px] font-bold text-white">
                      <Smartphone className="h-3 w-3" />
                      Nagad
                    </span>
                  </label>

                  {/* MFS Instructions & Optional TrxID */}
                  {paymentMethod !== "COD" && (
                    <div className="rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] p-3.5 text-xs">
                      <p className="font-sans text-[#4B5563]">
                        Send{" "}
                        <span className="font-mono font-bold text-[#111111]">
                          {formatPrice(grandTotal)}
                        </span>{" "}
                        via{" "}
                        <span className="font-semibold text-[#111111]">
                          {paymentMethod === "BKASH" ? "bKash" : "Nagad"}
                        </span>{" "}
                        to{" "}
                        <span className="font-mono font-bold text-[#E11D2E]">
                          {paymentMethod === "BKASH"
                            ? settings.bkashNumber || "01410-673090"
                            : settings.nagadNumber || "01410-673090"}
                        </span>{" "}
                        and enter the Transaction ID below (optional).
                      </p>
                      <input
                        type="text"
                        value={paymentTrxId}
                        onChange={(e) => setPaymentTrxId(e.target.value)}
                        placeholder="Transaction ID (e.g. 9K4X7A2B1C)"
                        className="mt-2.5 h-10 w-full rounded-lg border border-[#D9D9D9] bg-white px-3 font-mono text-xs text-[#111111] placeholder:font-sans placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* 4. Special Notes */}
              <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <label
                  htmlFor="checkout-note"
                  className="block font-sans text-[15px] font-bold text-[#111111]"
                >
                  Special notes
                </label>
                <textarea
                  id="checkout-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Write any delivery instructions (optional)"
                  className="mt-3 w-full rounded-lg border border-[#D9D9D9] bg-white px-3.5 py-2.5 font-sans text-sm text-[#111111] placeholder:text-[#9CA3AF] transition-colors focus:border-[#111111] focus:outline-none"
                />
              </section>
            </div>

            {/* RIGHT COLUMN (Desktop cols 8-12 / Mobile below Special Notes): Order Review + Place Order CTA */}
            <aside className="lg:sticky lg:top-20 lg:col-span-5">
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
                <div className="flex items-baseline justify-between border-b border-[#ECEEF2] pb-3.5">
                  <h2 className="font-sans text-[15px] font-bold text-[#111111]">
                    Order review
                  </h2>
                  <span className="font-mono text-xs font-medium text-[#6B7280] tabular-nums">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </span>
                </div>

                {items.length === 0 ? (
                  <div className="flex flex-col items-center py-10 text-center">
                    <ShoppingBag className="h-9 w-9 text-[#D1D5DB]" />
                    <p className="mt-3 font-sans text-sm font-bold text-[#111111]">
                      Your cart is empty.
                    </p>
                    <p className="mt-1 max-w-xs font-sans text-xs text-[#6B7280]">
                      Please choose a product and its size, then tap the order
                      button again.
                    </p>
                    <Link
                      href="/shop"
                      className="mt-4 font-sans text-xs font-semibold text-[#E11D2E] underline underline-offset-4 hover:text-[#111111]"
                    >
                      Continue shopping
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Line Items */}
                    <ul className="divide-y divide-[#ECEEF2]">
                      {items.map((item) => (
                        <li key={item.key} className="flex gap-3.5 py-4">
                          <div className="h-18 w-16 shrink-0 overflow-hidden rounded-lg border border-[#ECEEF2] bg-[#F6F7F9]">
                            {item.image ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-mono text-[10px] text-[#9CA3AF]">
                                IMG
                              </div>
                            )}
                          </div>

                          <div className="flex min-w-0 flex-1 flex-col justify-between">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="line-clamp-2 font-sans text-[13px] leading-snug font-semibold text-[#111111]">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 font-sans text-[11px] text-[#6B7280]">
                                  {[item.colorName, item.size]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              </div>
                              <span className="shrink-0 font-mono text-[13px] font-bold text-[#111111] tabular-nums">
                                {formatPrice(item.price * item.quantity)}
                              </span>
                            </div>

                            <div className="mt-2.5 flex items-center gap-2">
                              <div className="inline-flex items-center rounded-lg border border-[#D9D9D9] bg-white">
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.key, -1)}
                                  aria-label={`Decrease quantity of ${item.name}`}
                                  className="flex h-7 w-7 items-center justify-center text-[#111111] transition-colors hover:bg-[#F6F7F9]"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="min-w-[26px] text-center font-mono text-xs font-semibold tabular-nums">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQuantity(item.key, 1)}
                                  aria-label={`Increase quantity of ${item.name}`}
                                  className="flex h-7 w-7 items-center justify-center text-[#111111] transition-colors hover:bg-[#F6F7F9]"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => removeItem(item.key)}
                                aria-label={`Remove ${item.name}`}
                                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#6B7280] transition-colors hover:border-[#E11D2E] hover:bg-[#FFF5F6] hover:text-[#E11D2E]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Shipping Rate (Auto-Locked by Selected District) */}
                    <div className="border-t border-[#ECEEF2] pt-4">
                      <div className="mb-2.5 flex items-baseline justify-between gap-2">
                        <p className="font-sans text-xs font-bold text-[#111111]">
                          Shipping rate
                        </p>
                        <span className="font-sans text-[11px] text-[#6B7280]">
                          {activeDistrict
                            ? `Auto-set for ${activeDistrict}`
                            : "Auto-set by district"}
                        </span>
                      </div>
                      <div className="space-y-2">
                        <div
                          aria-checked={deliveryZone === "outside"}
                          role="radio"
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
                            deliveryZone === "outside"
                              ? "border-[#E11D2E] bg-[#FFF5F6]/70 ring-1 ring-[#E11D2E]/20"
                              : "border-[#ECEEF2] bg-[#F9FAFB] opacity-55"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                deliveryZone === "outside"
                                  ? "border-[#E11D2E]"
                                  : "border-[#D1D5DB]"
                              }`}
                            >
                              {deliveryZone === "outside" && (
                                <span className="h-2 w-2 rounded-full bg-[#E11D2E]" />
                              )}
                            </span>
                            <span className="font-sans text-xs font-semibold text-[#111111]">
                              Outside Khulna (Nationwide)
                            </span>
                          </span>
                          <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
                            {formatPrice(settings.outsideFee)}
                          </span>
                        </div>

                        <div
                          aria-checked={deliveryZone === "inside"}
                          role="radio"
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-all ${
                            deliveryZone === "inside"
                              ? "border-[#E11D2E] bg-[#FFF5F6]/70 ring-1 ring-[#E11D2E]/20"
                              : "border-[#ECEEF2] bg-[#F9FAFB] opacity-55"
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                                deliveryZone === "inside"
                                  ? "border-[#E11D2E]"
                                  : "border-[#D1D5DB]"
                              }`}
                            >
                              {deliveryZone === "inside" && (
                                <span className="h-2 w-2 rounded-full bg-[#E11D2E]" />
                              )}
                            </span>
                            <span className="font-sans text-xs font-semibold text-[#111111]">
                              Inside Khulna City
                            </span>
                          </span>
                          <span className="font-mono text-xs font-bold text-[#111111] tabular-nums">
                            {formatPrice(settings.insideFee)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Coupon Code Field (Right Before Subtotal) */}
                    <div className="mt-4 border-t border-[#ECEEF2] pt-4">
                      <label
                        htmlFor="checkout-coupon"
                        className="mb-2 block font-sans text-xs font-bold text-[#111111]"
                      >
                        Coupon code{" "}
                        <span className="font-normal text-[#6B7280]">
                          (if any)
                        </span>
                      </label>

                      {appliedCoupon ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                          <div className="flex items-center gap-2">
                            <Tag className="h-3.5 w-3.5 text-emerald-700" />
                            <span className="font-mono text-xs font-bold text-emerald-800">
                              {appliedCoupon.label}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleRemoveCoupon}
                            aria-label="Remove coupon"
                            className="flex h-6 w-6 items-center justify-center rounded-full text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            id="checkout-coupon"
                            type="text"
                            value={couponInput}
                            onChange={(e) => {
                              setCouponInput(e.target.value.toUpperCase());
                              if (couponError) setCouponError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleApplyCoupon();
                              }
                            }}
                            placeholder="Enter coupon code"
                            className="h-10 min-w-0 flex-1 rounded-lg border border-[#D9D9D9] bg-white px-3 font-mono text-xs font-semibold text-[#0A0A0A] uppercase placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-[#9CA3AF] focus:border-[#111111] focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={couponLoading || !couponInput.trim()}
                            onClick={() => void handleApplyCoupon()}
                            className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[#111111] px-4 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#E11D2E] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {couponLoading ? "..." : "Apply"}
                          </button>
                        </div>
                      )}

                      {couponError && (
                        <p className="mt-1.5 font-sans text-[11px] font-medium text-[#E11D2E]">
                          {couponError}
                        </p>
                      )}
                    </div>

                    {/* Totals Breakdown */}
                    <div className="mt-4 space-y-2 border-t border-[#ECEEF2] pt-4 font-sans text-xs">
                      <div className="flex items-center justify-between text-[#6B7280]">
                        <span>Subtotal</span>
                        <span className="font-mono font-semibold text-[#111111] tabular-nums">
                          {formatPrice(subtotal)}
                        </span>
                      </div>

                      {appliedBundles.map((b) => (
                        <div
                          key={b.lookId}
                          className="flex items-center justify-between font-semibold text-[#E11D2E]"
                        >
                          <span>
                            {b.lookTitle} Bundle (-{b.discountPercent}%)
                          </span>
                          <span className="font-mono tabular-nums">
                            -{formatPrice(b.discountAmount)}
                          </span>
                        </div>
                      ))}

                      {appliedCoupon && couponDiscountAmount > 0 && (
                        <div className="flex items-center justify-between font-semibold text-emerald-700">
                          <span>Coupon ({appliedCoupon.code})</span>
                          <span className="font-mono tabular-nums">
                            -{formatPrice(couponDiscountAmount)}
                          </span>
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[#6B7280]">
                        <span>
                          Shipping cost (
                          {deliveryZone === "inside"
                            ? "Inside Khulna"
                            : "Outside Khulna"}
                          )
                        </span>
                        <span className="font-mono font-semibold text-[#111111] tabular-nums">
                          {formatPrice(shippingCost)}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between border-t border-[#ECEEF2] pt-3">
                        <span className="font-sans text-sm font-bold text-[#111111]">
                          Total
                        </span>
                        <span className="font-mono text-lg font-bold text-[#111111] tabular-nums">
                          {formatPrice(grandTotal)}
                        </span>
                      </div>
                    </div>

                    {/* Primary Place Order CTA directly below Total (Desktop & Mobile) */}
                    <button
                      type="submit"
                      disabled={submitting || items.length === 0}
                      className="mt-5 flex h-[54px] w-full cursor-pointer items-center justify-center rounded-xl bg-[#111111] font-sans text-[15px] font-bold text-white transition-colors duration-200 hover:bg-[#E11D2E] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {submitting
                        ? "Placing Order..."
                        : paymentMethod === "COD"
                          ? `Place Order · ${formatPrice(grandTotal)}`
                          : `Confirm & Pay · ${formatPrice(grandTotal)}`}
                    </button>
                  </>
                )}
              </div>
            </aside>
      </form>
        )}
    </main>
  );
}
