"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { formatPrice } from "@/src/config/store";

interface CouponItem {
  id: string;
  code: string;
  discountType: "PERCENT" | "FLAT";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number | null;
  isActive: boolean;
}

export function AdminCouponsManager() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/admin/coupons");
        if (res.ok) {
          const data = await res.json();
          setCoupons(data.coupons ?? []);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!code.trim() || !discountValue) {
      setError("Enter a coupon code and discount value.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount) || 0,
          maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
          isActive: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || "Could not create coupon.");
        return;
      }
      setCoupons(data.coupons ?? []);
      setCode("");
      setDiscountValue("");
      setMinOrderAmount("");
      setMaxDiscountAmount("");
    } catch {
      setError("Network error while creating coupon.");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (coupon: CouponItem) => {
    const nextActive = !coupon.isActive;
    setCoupons((prev) =>
      prev.map((c) => (c.id === coupon.id ? { ...c, isActive: nextActive } : c))
    );
    const res = await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: coupon.id, isActive: nextActive }),
    });
    if (!res.ok) {
      setCoupons((prev) =>
        prev.map((c) => (c.id === coupon.id ? { ...c, isActive: coupon.isActive } : c))
      );
    }
  };

  const handleDelete = async (coupon: CouponItem) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    const prev = coupons;
    setCoupons((list) => list.filter((c) => c.id !== coupon.id));
    const res = await fetch(
      `/api/admin/coupons?id=${encodeURIComponent(coupon.id)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setCoupons(prev);
    }
  };

  return (
    <section className="space-y-5 rounded-2xl border border-[#ECEEF2] bg-white p-6">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1F2] text-[#E11D2E]">
          <Tag className="h-4.5 w-4.5" />
        </div>
        <div>
          <h3 className="font-sans text-[15px] font-bold text-[#111111]">
            Checkout Coupon Codes
          </h3>
          <p className="font-sans text-xs text-[#6B7280]">
            Create percentage (%) or flat (৳) promo codes customers can apply at checkout
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Create New Coupon Form */}
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 gap-3 rounded-xl border border-[#ECEEF2] bg-[#F6F7F9] p-4 sm:grid-cols-12"
      >
        <label className="block sm:col-span-4">
          <span className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-neutral-500 uppercase">
            Coupon Code *
          </span>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. DREEVV10"
            className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-mono text-xs font-bold text-[#111111] uppercase focus:border-[#111111] focus:outline-none"
          />
        </label>

        <label className="block sm:col-span-3">
          <span className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-neutral-500 uppercase">
            Discount Type
          </span>
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value === "FLAT" ? "FLAT" : "PERCENT")
            }
            className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-sans text-xs font-semibold text-[#111111] focus:border-[#111111] focus:outline-none"
          >
            <option value="PERCENT">Percent (%)</option>
            <option value="FLAT">Flat Amount (৳)</option>
          </select>
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-neutral-500 uppercase">
            {discountType === "PERCENT" ? "Percent *" : "Amount (৳) *"}
          </span>
          <input
            type="number"
            required
            min={1}
            max={discountType === "PERCENT" ? 100 : undefined}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder={discountType === "PERCENT" ? "10" : "200"}
            className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-mono text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </label>

        <label className="block sm:col-span-3">
          <span className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-neutral-500 uppercase">
            Min Order (৳)
          </span>
          <input
            type="number"
            min={0}
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            placeholder="0 (optional)"
            className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-mono text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
          />
        </label>

        {discountType === "PERCENT" && (
          <label className="block sm:col-span-4">
            <span className="mb-1 block font-mono text-[10px] font-bold tracking-[0.12em] text-neutral-500 uppercase">
              Max Discount Cap (৳, optional)
            </span>
            <input
              type="number"
              min={0}
              value={maxDiscountAmount}
              onChange={(e) => setMaxDiscountAmount(e.target.value)}
              placeholder="No limit"
              className="h-10 w-full rounded-xl border border-[#ECEEF2] bg-white px-3 font-mono text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
            />
          </label>
        )}

        <div
          className={`flex items-end ${
            discountType === "PERCENT" ? "sm:col-span-8" : "sm:col-span-12"
          }`}
        >
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#111111] px-4 font-sans text-xs font-semibold text-white transition-colors hover:bg-[#E11D2E] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? "Adding..." : "Add Coupon"}</span>
          </button>
        </div>
      </form>

      {/* Existing Coupons List */}
      {loading ? (
        <p className="text-xs text-[#6B7280]">Loading coupons...</p>
      ) : coupons.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#ECEEF2] py-6 text-center text-xs text-[#6B7280]">
          No coupon codes created yet. Add one above to enable checkout discounts.
        </p>
      ) : (
        <div className="divide-y divide-[#ECEEF2] rounded-xl border border-[#ECEEF2]">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg bg-[#111111] px-2.5 py-1 font-mono text-xs font-bold tracking-wider text-white">
                  {c.code}
                </span>
                <span className="font-sans text-xs font-semibold text-[#E11D2E]">
                  {c.discountType === "PERCENT"
                    ? `${c.discountValue}% OFF`
                    : `${formatPrice(c.discountValue)} OFF`}
                </span>
                {c.minOrderAmount > 0 && (
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    Min {formatPrice(c.minOrderAmount)}
                  </span>
                )}
                {c.discountType === "PERCENT" && c.maxDiscountAmount ? (
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    Max {formatPrice(c.maxDiscountAmount)}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleActive(c)}
                  className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
                    c.isActive
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "bg-neutral-100 text-neutral-500 hover:bg-neutral-200"
                  }`}
                >
                  {c.isActive ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(c)}
                  aria-label={`Delete coupon ${c.code}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#ECEEF2] text-[#6B7280] transition-colors hover:border-red-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
