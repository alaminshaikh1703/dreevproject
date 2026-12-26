import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateCouponDiscount, getAllStoreCoupons } from "@/src/lib/coupons";
import { checkRateLimit } from "@/src/lib/rateLimit";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";

const validateSchema = z.object({
  code: z.string().trim().min(1, "Enter a coupon code").max(32),
  subtotal: z.coerce.number().int().min(0),
});

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const rateError = checkRateLimit(request, "coupon-validate", 15, 10 * 60 * 1000);
  if (rateError) return rateError;

  try {
    const body = await request.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid coupon code" },
        { status: 400 }
      );
    }

    const normalized = parsed.data.code.trim().toUpperCase();
    const coupons = await getAllStoreCoupons();
    const match = coupons.find((c) => c.code === normalized);

    if (!match) {
      return NextResponse.json(
        { error: "Invalid coupon code." },
        { status: 404 }
      );
    }

    const result = evaluateCouponDiscount(match, parsed.data.subtotal);
    if (!result.valid) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      code: match.code,
      discountType: match.discountType,
      discountValue: match.discountValue,
      discountAmount: result.discountAmount,
      label: result.label,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not validate coupon code." },
      { status: 400 }
    );
  }
}
