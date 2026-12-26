"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronDown, Mail, Phone } from "lucide-react";
import { STORE_CONFIG } from "@/src/config/store";
import { EditorialHeading } from "@/src/components/ui/EditorialHeading";

const SHOP_LINKS = [
  { label: "Shop All", href: "/shop" },
  { label: "Sneakers", href: "/shop/sneakers" },
  { label: "Garments", href: "/shop/garments" },
  { label: "Jerseys", href: "/shop/jerseys" },
  { label: "Caps", href: "/shop/caps" },
  { label: "Accessories", href: "/shop/accessories" },
] as const;

const CUSTOMER_SERVICE_LINKS = [
  { label: "Order Tracking", href: "/shop" },
  { label: "Size Guide", href: "/shop/sneakers" },
  { label: "Shipping & Delivery", href: "/shop" },
  { label: "Easy Returns & Exchange", href: "/shop" },
] as const;

const BRAND_LINKS = [
  { label: "Our Story", href: "/#why-dreevv" },
  { label: "Khulna Showroom", href: "/shop" },
  { label: "Verified Reviews", href: "/#verified-reviews-heading" },
  { label: "Call Showroom", href: "tel:01410673090" },
] as const;

export function Footer() {
  const { business } = STORE_CONFIG;
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [openMobileGroup, setOpenMobileGroup] = useState<string | null>("shop");

  const handleSubscribe = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail("");
  };

  const toggleMobileGroup = (id: string) => {
    setOpenMobileGroup((prev) => (prev === id ? null : id));
  };

  return (
    <footer className="mt-auto w-full overflow-x-clip bg-[#C8102E] text-white">
      {/* Compact Community / Newsletter Bar */}
      <div className="border-b border-white/20">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col items-start justify-between gap-4 px-5 py-7 sm:px-6 md:px-10 md:py-9 lg:flex-row lg:items-center lg:gap-8">
          <div className="max-w-xl">
            <EditorialHeading
              tone="red"
              completeAtBottom
              eyebrow="DREEVV INNER CIRCLE"
              line1="WANT FIRST ACCESS"
              line2="TO NEW DROPS?"
              sticker="Drop 01 VIP"
              className="[&_h2]:text-[1.85rem] sm:[&_h2]:text-[2.1rem] md:[&_h2]:text-[clamp(2.2rem,4.5vw,3.4rem)]"
            />
            <p className="mt-2 max-w-md font-sans text-[13px] leading-relaxed text-pretty text-white/90 sm:text-sm">
              Early access to Drop 01 restocks, limited sneakers &amp;
              player-issue club jerseys—straight from our Khulna showroom.
            </p>
          </div>

          {/* Concentric Pill Newsletter Bar (44px+ Mobile Touch Target) */}
          <form
            onSubmit={handleSubscribe}
            className="flex w-full max-w-md items-center gap-1.5 rounded-full border border-white/35 bg-white/10 p-1 transition-[border-color,background-color] duration-150 focus-within:border-white focus-within:bg-white/15"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (subscribed) setSubscribed(false);
              }}
              placeholder="Your email address"
              aria-label="Email address"
              className="h-10 min-w-0 flex-1 bg-transparent px-4 font-sans text-sm text-white placeholder:text-white/75 focus:outline-none md:h-11"
            />
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white px-4.5 font-display text-sm font-black tracking-[0.08em] text-[#C8102E] uppercase shadow-sm transition-[background-color,color,transform] duration-150 ease-out hover:bg-[#0A0A0A] hover:text-white active:scale-[0.96] md:h-11 md:gap-2 md:px-6 md:text-base"
            >
              {subscribed ? (
                <>
                  <Check className="h-3.5 w-3.5 md:h-4 md:w-4" strokeWidth={2.6} />
                  <span>JOINED</span>
                </>
              ) : (
                <>
                  <span>SIGN UP</span>
                  <ArrowUpRight className="h-3.5 w-3.5 md:h-4 md:w-4" strokeWidth={2.4} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* Showroom Info + Mobile Accordions (< md) / 4-Column Desktop Grid (md+) */}
      <div className="mx-auto w-full max-w-[1680px] px-5 py-6 sm:px-6 md:px-10 md:py-9">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:gap-8">
          {/* Column 1: DREEVV Wordmark & Khulna Showroom Info */}
          <div className="md:col-span-4">
            <Link
              href="/"
              aria-label="Dreevv Home"
              className="inline-flex items-center transition-transform duration-150 ease-out hover:scale-[1.03] active:scale-[0.97]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/dreevv-logo-white.png"
                alt="DREEVV"
                className="h-5 w-auto object-contain md:h-6"
              />
            </Link>

            <dl className="mt-3 space-y-1.5 font-sans text-[13px] leading-relaxed text-pretty text-white/90">
              <div>
                <dt className="sr-only">Showroom Address</dt>
                <dd>{business.address}</dd>
              </div>
              <div>
                <dt className="sr-only">Showroom Hours</dt>
                <dd className="tabular-nums">{business.hours}</dd>
              </div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 tabular-nums">
                <a
                  href={`tel:${business.phone.replace(/[^0-9+]/g, "")}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {business.phone}
                </a>
                <span aria-hidden="true" className="opacity-50">
                  ·
                </span>
                <a
                  href={`mailto:${business.email}`}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {business.email}
                </a>
              </div>
            </dl>

            {/* 40x40px Touch-Friendly Social / Contact Buttons */}
            <div className="mt-4 flex items-center gap-2.5">
              <a
                href={`https://instagram.com/${business.instagram.replace(/^@/, "")}`}
                target="_blank"
                rel="noreferrer"
                aria-label="DREEVV Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-white/5 text-white transition-[background-color,color,border-color,transform] duration-150 ease-out hover:border-white hover:bg-white hover:text-[#C8102E] active:scale-[0.95]"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                </svg>
              </a>
              <a
                href={`mailto:${business.email}`}
                aria-label="Email DREEVV"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-white/5 text-white transition-[background-color,color,border-color,transform] duration-150 ease-out hover:border-white hover:bg-white hover:text-[#C8102E] active:scale-[0.95]"
              >
                <Mail className="h-4 w-4" strokeWidth={1.8} />
              </a>
              <a
                href={`tel:${business.phone.replace(/[^0-9+]/g, "")}`}
                aria-label="Call DREEVV"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-white/5 text-white transition-[background-color,color,border-color,transform] duration-150 ease-out hover:border-white hover:bg-white hover:text-[#C8102E] active:scale-[0.95]"
              >
                <Phone className="h-4 w-4" strokeWidth={1.8} />
              </a>
            </div>
          </div>

          {/* Mobile Accordion Navigation (< md) — Clean, Compact, 44px+ Touch Targets */}
          <div className="divide-y divide-white/15 border-y border-white/15 md:hidden">
            {[
              { id: "shop", title: "SHOP", links: SHOP_LINKS },
              {
                id: "service",
                title: "CUSTOMER SERVICE",
                links: CUSTOMER_SERVICE_LINKS,
              },
              { id: "brand", title: "CONTACT & BRAND", links: BRAND_LINKS },
            ].map((group) => {
              const isOpen = openMobileGroup === group.id;
              return (
                <div key={group.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleMobileGroup(group.id)}
                    className="flex h-12 w-full items-center justify-between text-left"
                  >
                    <span className="font-display text-lg leading-none font-black tracking-[0.05em] text-white uppercase">
                      {group.title}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-white/80 transition-transform duration-200 ease-out ${
                        isOpen ? "rotate-180" : "rotate-0"
                      }`}
                      strokeWidth={2.2}
                    />
                  </button>
                  {isOpen && (
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-1 pb-4">
                      {group.links.map((item) => (
                        <li key={item.label}>
                          <Link
                            href={item.href}
                            className="flex min-h-[38px] items-center font-sans text-[13px] font-medium text-white/90 transition-colors duration-150 active:text-white"
                          >
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Column 2: SHOP (md+) */}
          <div className="hidden md:col-span-3 md:block">
            <h3 className="font-display text-xl leading-none font-black tracking-[0.04em] text-white uppercase">
              SHOP
            </h3>
            <ul className="mt-3 space-y-2">
              {SHOP_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="group relative inline-block font-sans text-[13px] font-medium text-white/85 transition-colors duration-150 hover:text-white"
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className="block h-[1.5px] w-full origin-left scale-x-0 bg-white transition-transform duration-200 group-hover:scale-x-100"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Desktop Column 3: CUSTOMER SERVICE (md+) */}
          <div className="hidden md:col-span-3 md:block">
            <h3 className="font-display text-xl leading-none font-black tracking-[0.04em] text-white uppercase">
              CUSTOMER SERVICE
            </h3>
            <ul className="mt-3 space-y-2">
              {CUSTOMER_SERVICE_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="group relative inline-block font-sans text-[13px] font-medium text-white/85 transition-colors duration-150 hover:text-white"
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className="block h-[1.5px] w-full origin-left scale-x-0 bg-white transition-transform duration-200 group-hover:scale-x-100"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Desktop Column 4: CONTACT & BRAND (md+) */}
          <div className="hidden md:col-span-2 md:block">
            <h3 className="font-display text-xl leading-none font-black tracking-[0.04em] text-white uppercase">
              CONTACT &amp; BRAND
            </h3>
            <ul className="mt-3 space-y-2">
              {BRAND_LINKS.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="group relative inline-block font-sans text-[13px] font-medium text-white/85 transition-colors duration-150 hover:text-white"
                  >
                    <span>{item.label}</span>
                    <span
                      aria-hidden="true"
                      className="block h-[1.5px] w-full origin-left scale-x-0 bg-white transition-transform duration-200 group-hover:scale-x-100"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar (Extra Safe-Area Clearance on Mobile) */}
      <div className="border-t border-white/20">
        <div className="mx-auto flex w-full max-w-[1680px] flex-col items-center justify-between gap-2.5 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] text-center sm:flex-row sm:text-left md:px-10 md:py-4">
          <p className="font-sans text-xs font-medium text-white/85">
            © 2026 DREEVV · Khulna, Bangladesh. All rights reserved.
          </p>
          <div className="flex items-center gap-3 font-sans text-xs font-medium text-white/85">
            <Link
              href="/shop"
              className="py-1 transition-colors duration-150 hover:text-white"
            >
              Terms &amp; Conditions
            </Link>
            <span aria-hidden="true" className="opacity-60">
              ·
            </span>
            <Link
              href="/shop"
              className="py-1 transition-colors duration-150 hover:text-white"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
