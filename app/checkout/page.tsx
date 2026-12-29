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

function CheckoutSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-[calc(5.5rem+env(safe-area-inset-top,0px))] sm:px-6">
      <div className="mb-8 h-8 w-48 animate-pulse rounded bg-[#E5E7EB]" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="h-56 animate-pulse rounded-xl bg-white" />
          <div className="h-44 animate-pulse rounded-xl bg-white" />
        </div>
        <div className="lg:col-span-5">
          <div className="h-80 animate-pulse rounded-xl bg-white" />
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-[100dvh] bg-[#F6F7F9] text-[#111111]">
      <Navbar />
      <Suspense fallback={<CheckoutSkeleton />}>
        <LiveCheckoutLoader />
      </Suspense>
    </div>
  );
}
