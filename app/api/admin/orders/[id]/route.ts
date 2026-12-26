import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";

const updateOrderStatusSchema = z.object({
  status: z.enum([
    "PENDING",
    "CONFIRMED",
    "PACKED",
    "SHIPPED",
    "DELIVERED",
    "RETURNED",
    "CANCELLED",
  ]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid order status" },
        { status: 400 }
      );
    }

    const nextStatus = parsed.data.status;

    const updated = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.order.findUnique({
          where: { id },
          include: { items: true },
        });
        if (!existing) return null;

        // If transitioning into CANCELLED, automatically return all unreturned stock & serial units
        if (
          nextStatus === "CANCELLED" &&
          existing.status !== "CANCELLED" &&
          existing.status !== "RETURNED"
        ) {
          for (const item of existing.items) {
            const qtyToRestore = Math.max(0, item.quantity - item.returnedQty);
            if (qtyToRestore <= 0) continue;

            const soldUnits = await tx.productUnit.findMany({
              where: {
                variantId: item.variantId,
                status: "SOLD",
                OR: [{ orderItemId: item.id }, { orderId: existing.id }],
              },
              orderBy: { serialNumber: "desc" },
              take: qtyToRestore,
              select: { id: true, barcode: true },
            });

            if (soldUnits.length > 0) {
              await tx.productUnit.updateMany({
                where: {
                  id: { in: soldUnits.map((u) => u.id) },
                  status: "SOLD",
                },
                data: {
                  status: "AVAILABLE",
                  orderId: null,
                  orderItemId: null,
                  soldAt: null,
                },
              });
            }

            await tx.orderItem.update({
              where: { id: item.id },
              data: { returnedQty: item.quantity },
            });

            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: qtyToRestore } },
            });

            await tx.inventoryLog.create({
              data: {
                variantId: item.variantId,
                change: qtyToRestore,
                reason: "RETURN",
                referenceId: existing.invoiceNo,
                note:
                  soldUnits.length > 0
                    ? `Order cancelled ${existing.invoiceNo} — restored (${soldUnits.map((u) => u.barcode).join(", ")})`
                    : `Order cancelled ${existing.invoiceNo} — stock restored`,
                adminUserId: session.sub,
              },
            });
          }
        }

        const markOnlinePaid =
          nextStatus === "DELIVERED" && existing.paidAmount === 0;

        return tx.order.update({
          where: { id },
          data: {
            status: nextStatus,
            ...(markOnlinePaid ? { paidAmount: existing.total } : {}),
          },
          select: { id: true, invoiceNo: true, status: true, paidAmount: true },
        });
      },
      { maxWait: 10000, timeout: 20000 }
    );

    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    revalidateStorefront();
    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    console.error("[api/admin/orders PATCH]", err);
    const message = getSafeErrorMessage(err, "Failed to update order status");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const order = await tx.order.findUnique({
          where: { id },
          include: { items: true },
        });

        if (!order) {
          return null;
        }

        let totalRestored = 0;

        for (const item of order.items) {
          // Only restock units that haven't already been returned (prevents double-restocking)
          const qtyToRestore = Math.max(0, item.quantity - item.returnedQty);
          if (qtyToRestore <= 0) continue;

          // Flip any SOLD serialized ProductUnits for this order item back to AVAILABLE
          const soldUnits = await tx.productUnit.findMany({
            where: {
              variantId: item.variantId,
              status: "SOLD",
              OR: [{ orderItemId: item.id }, { orderId: order.id }],
            },
            orderBy: { serialNumber: "desc" },
            take: qtyToRestore,
            select: { id: true, barcode: true },
          });

          if (soldUnits.length > 0) {
            await tx.productUnit.updateMany({
              where: {
                id: { in: soldUnits.map((u) => u.id) },
                status: "SOLD",
              },
              data: {
                status: "AVAILABLE",
                orderId: null,
                orderItemId: null,
                soldAt: null,
              },
            });
          }

          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: qtyToRestore } },
          });

          await tx.inventoryLog.create({
            data: {
              variantId: item.variantId,
              change: qtyToRestore,
              reason: "RETURN",
              referenceId: order.invoiceNo,
              note:
                soldUnits.length > 0
                  ? `Order cancelled/deleted ${order.invoiceNo} — restored (${soldUnits.map((u) => u.barcode).join(", ")})`
                  : `Order cancelled/deleted ${order.invoiceNo} — stock restored`,
              adminUserId: session.sub,
            },
          });

          totalRestored += qtyToRestore;
        }

        // Clear any remaining orderId references on ProductUnit rows before deleting the order
        await tx.productUnit.updateMany({
          where: { orderId: order.id },
          data: { orderId: null, orderItemId: null },
        });

        // Cascades to OrderItem rows
        await tx.order.delete({ where: { id: order.id } });

        return {
          invoiceNo: order.invoiceNo,
          restoredQty: totalRestored,
        };
      },
      { maxWait: 10000, timeout: 20000 }
    );

    if (!result) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    revalidateStorefront();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[api/admin/orders DELETE]", err);
    const message = getSafeErrorMessage(err, "Failed to delete order");
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
