import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { prisma } from "@/src/lib/prisma";
import { STORE_CONFIG } from "@/src/config/store";
import { Navbar } from "@/src/components/layout/Navbar";
import { CheckoutView } from "@/src/components/checkout/CheckoutView";

export const metadata: Metadata = {
  title: "Checkout — DREEVV",
  description: "Complete your DREEVV streetwear order with Cash on Delivery, bKash, or Nagad.",
};

async function LiveCheckoutLoader() {
  await connection();

  let insideFee: number = STORE_CONFIG.delivery.insideKhulnaFee;
  let outsideFee: number = STORE_CONFIG.delivery.outsideKhulnaFee;
  let bkashNumber = "";
  let nagadNumber = "";

  try {
    const s = await prisma.storeSetting.findUnique({
      where: { id: "default" },
      select: {
        dhakaDeliveryFee: true,
        outsideDhakaFee: true,
        bkashNumber: true,
        nagadNumber: true,
      },
    });
    if (s) {
      insideFee = s.dhakaDeliveryFee;
      outsideFee = s.outsideDhakaFee;
      bkashNumber = s.bkashNumber ?? "";
      nagadNumber = s.nagadNumber ?? "";
    }
  } catch {
    // Fallback to STORE_CONFIG defaults if DB unavailable
  }

  return (
    <CheckoutView
      settings={{
        insideFee,
        outsideFee,
        bkashNumber,
        nagadNumber,
      }}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-[100dvh] bg-[#F6F7F9] text-[#111111]">
      <Navbar />
      <Suspense
        fallback={
          <CheckoutView
            settings={{
              insideFee: STORE_CONFIG.delivery.insideKhulnaFee,
              outsideFee: STORE_CONFIG.delivery.outsideKhulnaFee,
              bkashNumber: "",
              nagadNumber: "",
            }}
          />
        }
      >
        <LiveCheckoutLoader />
      </Suspense>
    </div>
  );
}
