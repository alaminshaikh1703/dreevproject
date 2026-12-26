import { NextResponse } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";

export interface ClientOrderSummary {
  id: string;
  invoiceNo: string;
  createdAt: string;
  total: number;
  channel: string;
  status: string;
  paymentMethod: string;
  itemCount: number;
}

export interface AdminClientSummary {
  key: string;
  name: string;
  phone: string | null;
  totalSpent: number;
  orderCount: number;
  totalItems: number;
  channels: string[];
  lastPurchaseAt: string;
  firstPurchaseAt: string;
  orders: ClientOrderSummary[];
}

function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw.replace(/[\s\-()]/g, "").replace(/^\+?88/, "");
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  const channel = searchParams.get("channel")?.trim().toUpperCase() ?? "";

  const orders = await prisma.order.findMany({
    where: {
      ...(channel === "POS" || channel === "ONLINE"
        ? { channel: channel as "POS" | "ONLINE" }
        : {}),
      OR: [
        { customerName: { not: null } },
        { customerPhone: { not: null } },
      ],
    },
    select: {
      id: true,
      invoiceNo: true,
      channel: true,
      status: true,
      customerName: true,
      customerPhone: true,
      total: true,
      paymentMethod: true,
      createdAt: true,
      items: {
        select: { quantity: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });

  const clientMap = new Map<string, AdminClientSummary>();

  for (const order of orders) {
    const cleanName = order.customerName?.trim() ?? "";
    const cleanPhone = order.customerPhone?.trim() ?? "";
    if (!cleanName && !cleanPhone) continue;

    const normPhone = normalizePhone(cleanPhone);
    const key = normPhone ? `phone:${normPhone}` : `name:${cleanName.toLowerCase()}`;
    const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
    const isCountedSpend = order.status !== "CANCELLED" && order.status !== "RETURNED";
    const orderIso = order.createdAt.toISOString();

    const orderSummary: ClientOrderSummary = {
      id: order.id,
      invoiceNo: order.invoiceNo,
      createdAt: orderIso,
      total: order.total,
      channel: order.channel,
      status: order.status,
      paymentMethod: order.paymentMethod,
      itemCount,
    };

    const existing = clientMap.get(key);
    if (!existing) {
      clientMap.set(key, {
        key,
        name: cleanName || "Unnamed Client",
        phone: cleanPhone || null,
        totalSpent: isCountedSpend ? order.total : 0,
        orderCount: 1,
        totalItems: itemCount,
        channels: [order.channel],
        lastPurchaseAt: orderIso,
        firstPurchaseAt: orderIso,
        orders: [orderSummary],
      });
    } else {
      if (existing.name === "Unnamed Client" && cleanName) {
        existing.name = cleanName;
      }
      if (!existing.phone && cleanPhone) {
        existing.phone = cleanPhone;
      }
      if (isCountedSpend) {
        existing.totalSpent += order.total;
      }
      existing.orderCount += 1;
      existing.totalItems += itemCount;
      if (!existing.channels.includes(order.channel)) {
        existing.channels.push(order.channel);
      }
      if (orderIso > existing.lastPurchaseAt) {
        existing.lastPurchaseAt = orderIso;
      }
      if (orderIso < existing.firstPurchaseAt) {
        existing.firstPurchaseAt = orderIso;
      }
      existing.orders.push(orderSummary);
    }
  }

  let clients = Array.from(clientMap.values()).sort((a, b) =>
    b.lastPurchaseAt.localeCompare(a.lastPurchaseAt)
  );

  if (q) {
    clients = clients.filter((c) => {
      const hay = `${c.name} ${c.phone ?? ""} ${c.orders.map((o) => o.invoiceNo).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  const totalSpentAll = clients.reduce((sum, c) => sum + c.totalSpent, 0);
  const repeatBuyers = clients.filter((c) => c.orderCount > 1).length;

  return NextResponse.json(
    {
      clients,
      summary: {
        totalClients: clients.length,
        repeatBuyers,
        totalSpent: totalSpentAll,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
