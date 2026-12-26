import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireOwnerSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import {
  createCouponSchema,
  getAllStoreCoupons,
  saveAllStoreCoupons,
  type StoreCoupon,
} from "@/src/lib/coupons";

export async function GET() {
  const { error } = await requireOwnerSession();
  if (error) return error;

  const coupons = await getAllStoreCoupons();
  return NextResponse.json({ coupons });
}

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { error } = await requireOwnerSession();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid coupon details" },
        { status: 400 }
      );
    }

    const existing = await getAllStoreCoupons();
    if (existing.some((c) => c.code === parsed.data.code)) {
      return NextResponse.json(
        { error: `Coupon code "${parsed.data.code}" already exists.` },
        { status: 409 }
      );
    }

    const newCoupon: StoreCoupon = {
      id: crypto.randomUUID(),
      ...parsed.data,
      maxDiscountAmount: parsed.data.maxDiscountAmount ?? null,
      createdAt: new Date().toISOString(),
    };

    const updated = [newCoupon, ...existing];
    await saveAllStoreCoupons(updated);
    return NextResponse.json({ coupon: newCoupon, coupons: updated }, { status: 201 });
  } catch (err) {
    console.error("[api/admin/coupons POST]", err);
    return NextResponse.json(
      { error: "Failed to create coupon" },
      { status: 400 }
    );
  }
}

const patchCouponSchema = z.object({
  id: z.string().min(1),
  isActive: z.boolean().optional(),
  discountType: z.enum(["PERCENT", "FLAT"]).optional(),
  discountValue: z.coerce.number().int().min(1).optional(),
  minOrderAmount: z.coerce.number().int().min(0).optional(),
  maxDiscountAmount: z.coerce.number().int().min(0).nullable().optional(),
});

export async function PATCH(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { error } = await requireOwnerSession();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = patchCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const existing = await getAllStoreCoupons();
    const idx = existing.findIndex((c) => c.id === parsed.data.id);
    if (idx === -1) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    const current = existing[idx];
    const nextType = parsed.data.discountType ?? current.discountType;
    const nextVal = parsed.data.discountValue ?? current.discountValue;
    if (nextType === "PERCENT" && nextVal > 100) {
      return NextResponse.json(
        { error: "Percentage discount cannot exceed 100%" },
        { status: 400 }
      );
    }

    const updatedList = [...existing];
    updatedList[idx] = {
      ...current,
      isActive: parsed.data.isActive ?? current.isActive,
      discountType: nextType,
      discountValue: nextVal,
      minOrderAmount: parsed.data.minOrderAmount ?? current.minOrderAmount,
      maxDiscountAmount:
        parsed.data.maxDiscountAmount !== undefined
          ? parsed.data.maxDiscountAmount
          : current.maxDiscountAmount,
    };

    await saveAllStoreCoupons(updatedList);
    return NextResponse.json({ coupons: updatedList });
  } catch (err) {
    console.error("[api/admin/coupons PATCH]", err);
    return NextResponse.json(
      { error: "Failed to update coupon" },
      { status: 400 }
    );
  }
}

export async function DELETE(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { error } = await requireOwnerSession();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Coupon id is required" }, { status: 400 });
  }

  const existing = await getAllStoreCoupons();
  const next = existing.filter((c) => c.id !== id);
  if (next.length === existing.length) {
    return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
  }

  await saveAllStoreCoupons(next);
  return NextResponse.json({ ok: true, coupons: next });
}
