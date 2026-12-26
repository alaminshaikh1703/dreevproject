import { z } from "zod";
import { prisma } from "@/src/lib/prisma";

const COUPONS_RECORD_ID = "coupons";

export const couponItemSchema = z.object({
  id: z.string().min(1),
  code: z
    .string()
    .trim()
    .min(2, "Coupon code must be at least 2 characters")
    .max(32, "Coupon code must be 32 characters or less")
    .regex(/^[A-Za-z0-9_-]+$/, "Use only letters, numbers, hyphens, or underscores")
    .transform((s) => s.toUpperCase()),
  discountType: z.enum(["PERCENT", "FLAT"]),
  discountValue: z.coerce.number().int().min(1, "Discount must be greater than 0"),
  minOrderAmount: z.coerce.number().int().min(0).default(0),
  maxDiscountAmount: z.coerce.number().int().min(0).nullable().optional(),
  isActive: z.boolean().default(true),
  createdAt: z.string().optional(),
});

export type StoreCoupon = z.infer<typeof couponItemSchema>;

export const createCouponSchema = couponItemSchema
  .omit({ id: true, createdAt: true })
  .refine(
    (c) => (c.discountType === "PERCENT" ? c.discountValue <= 100 : true),
    { message: "Percentage discount cannot exceed 100%", path: ["discountValue"] }
  );

/**
 * Reads all store coupons from PostgreSQL without requiring a new table migration
 * (persisted in a dedicated StoreSetting row id = "coupons").
 */
export async function getAllStoreCoupons(): Promise<StoreCoupon[]> {
  try {
    const row = await prisma.storeSetting.findUnique({
      where: { id: COUPONS_RECORD_ID },
      select: { announcementItems: true },
    });
    if (!row || !Array.isArray(row.announcementItems)) return [];

    const coupons: StoreCoupon[] = [];
    for (const entry of row.announcementItems) {
      const parsed = couponItemSchema.safeParse(entry);
      if (parsed.success) {
        coupons.push(parsed.data);
      }
    }
    return coupons;
  } catch {
    return [];
  }
}

export async function saveAllStoreCoupons(
  coupons: StoreCoupon[]
): Promise<StoreCoupon[]> {
  await prisma.storeSetting.upsert({
    where: { id: COUPONS_RECORD_ID },
    update: {
      announcementItems: coupons as unknown as object[],
    },
    create: {
      id: COUPONS_RECORD_ID,
      announcementEnabled: false,
      announcementItems: coupons as unknown as object[],
    },
  });
  return coupons;
}

export function evaluateCouponDiscount(
  coupon: StoreCoupon,
  subtotalAfterBundles: number
):
  | { valid: true; discountAmount: number; label: string }
  | { valid: false; error: string } {
  if (!coupon.isActive) {
    return { valid: false, error: "This coupon code is currently inactive." };
  }

  if (subtotalAfterBundles < coupon.minOrderAmount) {
    return {
      valid: false,
      error: `Minimum order of ৳${coupon.minOrderAmount.toLocaleString("en-US")} required for ${coupon.code}.`,
    };
  }

  let discountAmount =
    coupon.discountType === "PERCENT"
      ? Math.round((subtotalAfterBundles * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (
    coupon.discountType === "PERCENT" &&
    coupon.maxDiscountAmount &&
    coupon.maxDiscountAmount > 0
  ) {
    discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
  }

  discountAmount = Math.max(0, Math.min(subtotalAfterBundles, discountAmount));

  const label =
    coupon.discountType === "PERCENT"
      ? `${coupon.code} (${coupon.discountValue}% OFF)`
      : `${coupon.code} (৳${coupon.discountValue.toLocaleString("en-US")} OFF)`;

  return { valid: true, discountAmount, label };
}
