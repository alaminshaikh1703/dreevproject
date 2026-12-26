import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { STORE_CONFIG } from "@/src/config/store";
import { BD_DISTRICTS } from "@/src/data/bdDistricts";
import { evaluateCouponDiscount, getAllStoreCoupons } from "@/src/lib/coupons";
import { checkRateLimit } from "@/src/lib/rateLimit";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";

const VALID_DISTRICTS_LOWER = new Set(BD_DISTRICTS.map((d) => d.toLowerCase()));

const onlineOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Full name is required").max(120),
  customerPhone: z
    .string()
    .trim()
    .regex(
      /^(\+?88)?01[3-9]\d{8}$/,
      "Enter a valid Bangladesh phone number (01XXXXXXXXX)"
    ),
  district: z
    .string()
    .trim()
    .min(2, "District is required")
    .max(80)
    .refine(
      (d) => VALID_DISTRICTS_LOWER.has(d.toLowerCase()),
      "Please select a valid Bangladesh district"
    ),
  thana: z.string().trim().min(2, "Thana / Upazila is required").max(100),
  address: z.string().trim().min(5, "Full shipping address is required").max(400),
  paymentMethod: z.enum(["COD", "BKASH", "NAGAD"]),
  paymentTrxId: z.string().trim().max(80).optional(),
  note: z.string().trim().max(400).optional(),
  couponCode: z.string().trim().max(32).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).optional(),
        variantId: z.string().trim().min(1).optional(),
        name: z.string().trim().min(1).max(200),
        size: z.string().trim().max(40).default("One Size"),
        colorName: z.string().trim().max(80).optional(),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, "Your cart is empty")
    .max(30, "Too many items in a single order"),
});

function buildOnlineInvoiceNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = String(crypto.randomInt(1000, 10000));
  return `DRV-WEB-${y}${m}${d}-${rand}`;
}

export async function POST(request: Request) {
  // 1. CSRF same-origin enforcement
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  // 2. Per-IP order rate limiting (max 6 orders per 15 minutes)
  const rateError = checkRateLimit(request, "online-order", 6, 15 * 60 * 1000);
  if (rateError) return rateError;

  try {
    const body = await request.json();
    const parsed = onlineOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check all required checkout fields.",
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // 3. Authoritative shipping fees & district-locked delivery zone (never trust client fee/zone)
    const settings = await prisma.storeSetting
      .findUnique({
        where: { id: "default" },
        select: { dhakaDeliveryFee: true, outsideDhakaFee: true },
      })
      .catch(() => null);

    const insideFee =
      settings?.dhakaDeliveryFee ?? STORE_CONFIG.delivery.insideKhulnaFee;
    const outsideFee =
      settings?.outsideDhakaFee ?? STORE_CONFIG.delivery.outsideKhulnaFee;
    const resolvedZone: "inside" | "outside" =
      data.district.trim().toLowerCase() === "khulna" ? "inside" : "outside";
    const shippingFee = resolvedZone === "inside" ? insideFee : outsideFee;

    // 4. Resolve EVERY item strictly from live PostgreSQL ProductVariants (NEVER trust browser prices!)
    const resolvedItems: {
      productId: string;
      variantId: string;
      productName: string;
      variantLabel: string;
      barcode: string;
      quantity: number;
      availableStock: number;
      unitCost: number;
      unitPrice: number;
      lineTotal: number;
    }[] = [];

    for (const item of data.items) {
      let dbVariant = item.variantId
        ? await prisma.productVariant.findFirst({
            where: {
              id: item.variantId,
              isActive: true,
              product: { isActive: true },
            },
            include: { product: true },
          })
        : null;

      if (!dbVariant && item.productId) {
        const candidates = await prisma.productVariant.findMany({
          where: {
            productId: item.productId,
            isActive: true,
            product: { isActive: true },
          },
          include: { product: true },
        });

        dbVariant =
          candidates.find(
            (v) =>
              (v.option2Value ?? "").toLowerCase() === item.size.toLowerCase() &&
              (!item.colorName ||
                (v.option1Value ?? "").toLowerCase() ===
                  item.colorName.toLowerCase())
          ) ??
          candidates.find(
            (v) =>
              (v.option2Value ?? "").toLowerCase() === item.size.toLowerCase()
          ) ??
          candidates[0] ??
          null;
      }

      if (!dbVariant) {
        return NextResponse.json(
          {
            error: `"${item.name}" is no longer available. Please refresh your cart and try again.`,
          },
          { status: 400 }
        );
      }

      const unitPrice =
        dbVariant.salePrice ??
        dbVariant.product.salePrice ??
        dbVariant.regularPrice ??
        dbVariant.product.regularPrice;

      if (!Number.isFinite(unitPrice) || unitPrice < 1) {
        return NextResponse.json(
          { error: `Invalid pricing configuration for "${dbVariant.product.name}".` },
          { status: 400 }
        );
      }

      resolvedItems.push({
        productId: dbVariant.productId,
        variantId: dbVariant.id,
        productName: dbVariant.product.name,
        variantLabel:
          [dbVariant.option1Value, dbVariant.option2Value]
            .filter(Boolean)
            .join(" / ") || "One Size",
        barcode: dbVariant.barcode,
        quantity: item.quantity,
        availableStock: dbVariant.stock,
        unitCost: dbVariant.costPrice ?? dbVariant.product.costPrice,
        unitPrice,
        lineTotal: unitPrice * item.quantity,
      });
    }

    // 5. Validate aggregated stock per variant (prevents duplicate-line stock bypass)
    const qtyByVariant = new Map<string, { qty: number; stock: number; name: string }>();
    for (const ri of resolvedItems) {
      const prev = qtyByVariant.get(ri.variantId);
      if (prev) {
        prev.qty += ri.quantity;
      } else {
        qtyByVariant.set(ri.variantId, {
          qty: ri.quantity,
          stock: ri.availableStock,
          name: `${ri.productName} (${ri.variantLabel})`,
        });
      }
    }
    for (const entry of qtyByVariant.values()) {
      if (entry.qty > entry.stock) {
        return NextResponse.json(
          {
            error:
              entry.stock <= 0
                ? `${entry.name} is currently out of stock.`
                : `Only ${entry.stock} piece${entry.stock === 1 ? "" : "s"} left in stock for ${entry.name}.`,
          },
          { status: 409 }
        );
      }
    }

    const subtotal = resolvedItems.reduce((sum, i) => sum + i.lineTotal, 0);

    // 6. Server-side Look Bundle discount computation (NEVER trust client bundleDiscountAmount!)
    let bundleDisc = 0;
    const activeLooks = await prisma.look
      .findMany({
        where: { isActive: true, bundleDiscountPercent: { gt: 0 } },
        select: {
          bundleDiscountPercent: true,
          hotspots: { select: { productId: true } },
        },
      })
      .catch(() => []);

    const priceByProductId = new Map<string, number>();
    for (const ri of resolvedItems) {
      if (!priceByProductId.has(ri.productId)) {
        priceByProductId.set(ri.productId, ri.unitPrice);
      }
    }

    for (const look of activeLooks) {
      const reqIds = Array.from(new Set(look.hotspots.map((h) => h.productId)));
      if (reqIds.length < 2) continue;
      if (reqIds.every((pid) => priceByProductId.has(pid))) {
        const matchedBase = reqIds.reduce(
          (sum, pid) => sum + (priceByProductId.get(pid) ?? 0),
          0
        );
        bundleDisc += Math.round(
          (matchedBase * Math.min(50, look.bundleDiscountPercent)) / 100
        );
      }
    }
    bundleDisc = Math.min(subtotal, bundleDisc);
    const afterBundles = Math.max(0, subtotal - bundleDisc);

    // 7. Server-side Coupon verification
    let couponDiscount = 0;
    let appliedCouponCode: string | null = null;
    let appliedDiscountType: "FLAT" | "PERCENT" | null = null;
    let appliedDiscountValue = 0;

    if (data.couponCode) {
      const normalizedCode = data.couponCode.trim().toUpperCase();
      const allCoupons = await getAllStoreCoupons();
      const matched = allCoupons.find((c) => c.code === normalizedCode);
      if (!matched) {
        return NextResponse.json(
          { error: `Coupon code "${normalizedCode}" is invalid.` },
          { status: 400 }
        );
      }
      const evalRes = evaluateCouponDiscount(matched, afterBundles);
      if (!evalRes.valid) {
        return NextResponse.json({ error: evalRes.error }, { status: 400 });
      }
      couponDiscount = evalRes.discountAmount;
      appliedCouponCode = matched.code;
      appliedDiscountType = matched.discountType;
      appliedDiscountValue = matched.discountValue;
    }

    const discountAmount = Math.min(subtotal, bundleDisc + couponDiscount);
    const total = Math.max(0, subtotal - discountAmount) + shippingFee;

    const invoiceNo = buildOnlineInvoiceNo();
    const shippingSummary = [
      `Address: ${data.address}`,
      `Thana: ${data.thana}`,
      `District: ${data.district}`,
      `Delivery: ${resolvedZone === "inside" ? "Inside Khulna" : "Outside Khulna"} (৳${shippingFee})`,
      data.paymentTrxId ? `TrxID: ${data.paymentTrxId}` : null,
      appliedCouponCode ? `Coupon: ${appliedCouponCode} (-৳${couponDiscount})` : null,
      data.note ? `Note: ${data.note}` : null,
    ]
      .filter(Boolean)
      .join(" | ");

    // Online orders always start as PENDING with paidAmount: 0 until admin verifies payment/delivery.
    // Atomically deduct ProductVariant stock, reserve serialized ProductUnits, and log InventoryLog.
    const now = new Date();
    await prisma.$transaction(
      async (tx) => {
        const createdOrder = await tx.order.create({
          data: {
            invoiceNo,
            channel: "ONLINE",
            status: "PENDING",
            customerName: data.customerName,
            customerPhone: data.customerPhone,
            subtotal,
            discountType: appliedDiscountType,
            discountValue: appliedDiscountValue,
            discountAmount,
            vatAmount: 0,
            total,
            paidAmount: 0,
            changeAmount: 0,
            paymentMethod: data.paymentMethod,
            note: shippingSummary,
          },
          select: { id: true },
        });

        for (const item of resolvedItems) {
          // 1. Atomic stock deduction (prevents overselling across POS & Website)
          const dec = await tx.productVariant.updateMany({
            where: {
              id: item.variantId,
              stock: { gte: item.quantity },
            },
            data: { stock: { decrement: item.quantity } },
          });
          if (dec.count !== 1) {
            throw new Error(
              `Insufficient stock for ${item.productName} (${item.variantLabel}).`
            );
          }

          // 2. Claim oldest AVAILABLE serialized ProductUnits (if minted for this variant)
          const availableUnits = await tx.productUnit.findMany({
            where: { variantId: item.variantId, status: "AVAILABLE" },
            orderBy: [{ serialNumber: "asc" }, { createdAt: "asc" }],
            take: item.quantity,
            select: { id: true, barcode: true },
          });

          if (availableUnits.length > 0) {
            const claimed = await tx.productUnit.updateMany({
              where: {
                id: { in: availableUnits.map((u) => u.id) },
                status: "AVAILABLE",
              },
              data: { status: "SOLD", soldAt: now },
            });
            if (claimed.count !== availableUnits.length) {
              throw new Error(
                `Concurrent stock update on ${item.productName}. Please try again.`
              );
            }
          }

          const unitBarcodes = availableUnits.map((u) => u.barcode);

          // 3. Create OrderItem linked to claimed serial barcodes
          const createdItem = await tx.orderItem.create({
            data: {
              orderId: createdOrder.id,
              variantId: item.variantId,
              productName: item.productName,
              variantLabel: item.variantLabel,
              barcode: unitBarcodes[0] ?? item.barcode,
              unitBarcodes,
              quantity: item.quantity,
              unitCost: item.unitCost,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal,
            },
            select: { id: true },
          });

          if (availableUnits.length > 0) {
            await tx.productUnit.updateMany({
              where: { id: { in: availableUnits.map((u) => u.id) } },
              data: { orderId: createdOrder.id, orderItemId: createdItem.id },
            });
          }

          // 4. Write audit log entry
          await tx.inventoryLog.create({
            data: {
              variantId: item.variantId,
              change: -item.quantity,
              reason: "ONLINE_ORDER",
              referenceId: invoiceNo,
              note:
                unitBarcodes.length > 0
                  ? `Online order ${invoiceNo} (${unitBarcodes.join(", ")})`
                  : `Online order ${invoiceNo}`,
            },
          });
        }
      },
      { maxWait: 10000, timeout: 20000 }
    );

    revalidateStorefront();

    return NextResponse.json(
      {
        ok: true,
        invoiceNo,
        subtotal,
        discountAmount,
        couponCode: appliedCouponCode,
        couponDiscount,
        shippingFee,
        total,
        paymentMethod: data.paymentMethod,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[api/orders POST]", err);
    const message = getSafeErrorMessage(
      err,
      "Could not place your order. Please try again."
    );
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
