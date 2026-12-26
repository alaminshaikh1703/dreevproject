"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/src/components/layout/Footer";

/**
 * Renders the global storefront Footer on all public routes,
 * hiding it cleanly on `/admin/*` without altering any storefront markup or styles.
 */
export function StorefrontFooterGate() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin") || pathname?.startsWith("/checkout")) {
    return null;
  }
  return <Footer />;
}
