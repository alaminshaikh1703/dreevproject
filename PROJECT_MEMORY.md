# DREEVV — Project Knowledge Base & Upgrade Memory

> **Purpose:** Persistent architectural reference, complete skills catalog, security/quality baseline, and prioritized upgrade roadmap for future development and scaling of the **DREEVV** E-Commerce Storefront + Serialized Retail POS system.
> **Last Analyzed:** 2026-12-13

---

## 1. Project Summary

**DREEVV** (`package.json` name: `rifty-ecomrs`, v`0.1.0`) is a full-stack **streetwear & sneakers e-commerce storefront + omnichannel retail POS & inventory ERP** built for a Bangladesh-based fashion brand (Khulna showroom at Shib Bari Mor + nationwide courier delivery, currency in BDT `৳`).

### Core Pillars
1. **Editorial Public Storefront (`/`, `/shop`, `/shop/[category]`, `/product/[slug]`):**
   - High-contrast streetwear aesthetic with preloader, announcement marquee, video/image hero, interactive **Shop The Fit** lookbook with clickable product hotspots & bundle discounts, category bento grid, brand marquee, split video showcase, and slide-out cart drawer.
   - Reads live PostgreSQL data via `src/lib/storefront.ts` with automatic fallback to static datasets (`src/data/*`) so the storefront never crashes if the DB is empty or unreachable.
   - Instant cache invalidation via `revalidateStorefront()` on every admin mutation.
   - **Strict Isolation Rule (see `DESIGN.md`):** Never alter public storefront UI files when working on Admin or POS tasks.
2. **Obsidian Icon-Rail Admin & Serialized POS (`/admin/*`):**
   - Protected by salted `scrypt` password hashing + `jose` HS256 JWT stored in `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies (`dreevv_admin_session`, 7-day TTL).
   - **Bilingual UI:** Full Bengali (`bn`) and English (`en`) support via `AdminLangProvider.tsx` and `src/lib/adminI18n.ts`.
   - **Per-Unit Serialized Barcodes (`ProductUnit`):** Every physical item in stock gets a globally unique Code-128C numeric barcode (`<6-7 digit variant prefix><3+ digit monotonic serial>`, e.g. `260142001`), preventing double-selling, enabling anti-fraud photo verification on scan, and powering serial-aware returns/exchanges.
   - **Hardware-Ready POS Counter (`/admin/pos`):** Viewport-locked 2-column layout with global hands-free USB/Bluetooth HID keyboard-wedge listener (`GlobalScannerListener.tsx`), camera barcode fallback (`html5-qrcode`), `jsbarcode` thermal sticker printing (`38×25mm`, `50×30mm`, `A4`), and `80mm` thermal receipt printing.

---

## 2. Tech Stack & Runtime Configuration

| Layer | Technology | Version / Notes |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router, Turbopack) | `16.4.6` (`cacheComponents: true`, `partialPrefetching: true`) |
| **UI Runtime** | React / React DOM | `19.3.0` |
| **Language** | TypeScript | `^5` (`strict: true`, path alias `@/*` → `./*`) |
| **Styling** | Tailwind CSS + `@tailwindcss/turbopack` | `4.3.3` |
| **Motion & Icons** | `framer-motion` + `lucide-react` | `^14.14.0` / `^1.82.0` |
| **Database & ORM** | PostgreSQL + Prisma ORM | `6.19.3` (pinned in `package.json`, `postinstall: prisma generate`) |
| **Auth & Validation** | `jose` (HS256 JWT) + `zod` | `^6.3.1` / `^4.6.7` |
| **Barcode & Scanning** | `jsbarcode` + `html5-qrcode` | `^3.12.3` / `^2.3.9` |
| **Media Uploads** | Cloudinary unsigned direct upload | Optional; falls back to client-side Canvas WebP/JPEG compression |
| **Edge Proxy** | `proxy.ts` (Next.js 16 convention) | Blocks dotfiles, `.git`, `.env`, lockfiles; allows `/.well-known/security.txt` & `agent.json`; enforces `POS_SUBDOMAIN_HOST` split (main domain returns `404` on `/admin` & `/api/admin`; POS subdomain redirects `/` → `/admin`, serves `Disallow: /` `robots.txt`, and sets `X-Robots-Tag: noindex, nofollow, noarchive`) |

### Important Next.js 16 Notice (`AGENTS.md`)
- This project runs **Next.js 16.4.6** with `cacheComponents: true`, `partialPrefetching: true`, and `proxy.ts` (replacing legacy `middleware.ts`). Always consult `node_modules/next/dist/docs/` before using deprecated or changed Next.js APIs.

---

## 3. Database Schema (`prisma/schema.prisma`)

**11 Models** and **7 Enums** on PostgreSQL:

- **Auth & Staff:** `AdminUser` (`AdminRole`: `OWNER | STAFF`, `hasSeenPosGuide` onboarding flag)
- **Catalog:**
  - `Category` (self-referencing parent/child hierarchy, `showInNavbar`, `showOnHomepage`, `sortOrder`)
  - `Collection` (`CollectionStatus`: `ACTIVE | SCHEDULED | ARCHIVED`, `season`, `startsAt`/`endsAt`)
  - `Product` (`Gender`: `MEN | WOMEN | UNISEX`, `batchCode`, `costPrice`/`regularPrice`/`salePrice`, `images` JSON, `colorImages` JSON, `option1Name`/`option2Name`)
  - `ProductVariant` (`sku`, `barcode`, `barcodePrefix`, monotonic `nextSerial`, `stock`, `lowStockThreshold`, variant-level price/cost overrides)
  - `ProductUnit` (per-piece serialized barcode tracking: `serialNumber`, `barcode`, `status`: `AVAILABLE | SOLD | REMOVED`, `printedAt`, `orderId`, `orderItemId`, `soldAt`)
- **Sales & Audit:**
  - `Order` (`invoiceNo`, `OrderChannel`: `POS | ONLINE`, `OrderStatus`: `PENDING | CONFIRMED | PACKED | SHIPPED | DELIVERED | RETURNED | CANCELLED`, `DiscountType`: `FLAT | PERCENT`, `PaymentMethod`: `CASH | BKASH | NAGAD | CARD | SPLIT | COD`, `paymentSplit` JSON, `vatAmount`, `paidAmount`, `changeAmount`)
  - `OrderItem` (snapshot of `productName`, `variantLabel`, `barcode`, `unitBarcodes` JSON, `quantity`, `returnedQty`, `unitCost`, `unitPrice`, `lineTotal`)
  - `InventoryLog` (`InventoryReason`: `STOCK_IN | POS_SALE | ONLINE_ORDER | RETURN | EXCHANGE | ADJUSTMENT`, `change`, `referenceId`, `adminUserId`)
- **CMS & Merchandising:**
  - `StoreSetting` (singleton `id = "default"`: announcement bar, hero media/copy, split video showcase, `categoryBentoImages`, delivery fees, `bkashNumber`/`nagadNumber`, exchange policy, `receiptFooter`)
  - `Look` & `LookHotspot` (Shop The Fit lookbook slides, `bundleDiscountPercent`, pin coordinates `xPercent`/`yPercent` linked to `Product`)

---

## 4. Application Route & API Map

### Public Storefront Pages
- `/` — `app/page.tsx` (Hero, Lookbook, New Arrivals, Shop By Category, Brand Marquee, Split Video Showcase, Editorial Features, Customer Reviews)
- `/shop` & `/shop/[category]` — Filterable catalog view
- `/product/[slug]` — Product detail page with color/size stock matrix & `not-found.tsx`

### Admin & POS Pages (`app/admin/`)
- `/admin/login` — Admin sign-in
- `/admin` — Store Overview / Dashboard KPIs
- `/admin/pos` — Viewport-locked 2-column Retail POS Counter
- `/admin/orders` — Orders list, invoice/serial search, 80mm receipt reprint, returns & size exchanges
- `/admin/products`, `/admin/products/new`, `/admin/products/[id]` — Catalog & variant/stock management
- `/admin/barcodes` — Per-unit Code-128C thermal sticker printer (`Not Printed Yet` filter + auto mark-printed)
- `/admin/inventory` — Stock manager & `InventoryLog` audit trail
- `/admin/categories` — Category hierarchy manager
- `/admin/collections` — Seasonal drops manager
- `/admin/online-store` — Live CMS for Announcement Bar, Hero, Showcase, Bento Images & Lookbook Hotspots
- `/admin/reports` — Net profit, payment mix, China batch/lot valuation & CSV export
- `/admin/settings` — Delivery fees, bKash/Nagad merchant numbers, exchange rules, receipt footer

### Admin REST API Endpoints (`app/api/admin/`)
- **Auth:** `auth/login`, `auth/logout`, `auth/me`, `auth/onboarding`
- **POS:** `pos/scan`, `pos/checkout`, `pos/thumb/[variantId]`
- **Orders:** `orders`, `orders/[id]/return-exchange`
- **Catalog:** `products`, `products/[id]`, `categories`, `categories/[id]`, `collections`, `collections/[id]`
- **Barcodes & Stock:** `barcodes/units`, `barcodes/mark-printed`, `barcodes/backfill-units`, `barcodes/shorten`, `inventory`
- **Storefront CMS & Media:** `online-store`, `lookbook`, `lookbook/[id]`, `lookbook/reorder`, `settings`, `upload`, `reports`

> **Note:** There are currently **no public `/api/*` endpoints** (e.g., no `POST /api/orders` for online storefront checkout yet).

---

## 5. Security & Design Posture

### Already Implemented (Strengths)
- **Perimeter Hardening (`next.config.ts`, `proxy.ts`, `public/.well-known/security.txt`, `public/robots.txt`):**
  - Strict CSP, HSTS (configurable preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy: camera=(self), microphone=(), geolocation=()`, `poweredByHeader: false`, `productionBrowserSourceMaps: false`.
  - Edge `proxy.ts` returns `404` for dotfiles, `/.git`, `/.env`, lockfiles, and `docker-compose.yml`.
- **Auth & API Safety:**
  - `scryptSync` + `timingSafeEqual` password verification (`src/lib/adminAuth.ts`).
  - `verifySameOrigin()` CSRF guard (`src/lib/verifySameOrigin.ts`) for state-changing admin endpoints.
  - `getSafeErrorMessage()` (`src/lib/safeApiError.ts`) prevents Prisma/internal stack traces from leaking to clients.
  - Per-IP sliding-window brute-force rate limiter (10 attempts / 15 min) on `/api/admin/auth/login`.
  - Server-side price, discount, VAT, and atomic `ProductUnit` reservation inside `prisma.$transaction()` in `/api/admin/pos/checkout`.
- **Design System (`DESIGN.md`):**
  - DREEVV Crimson (`#E11D2E`) + Obsidian (`#111111`) + `#FFFFFF` / `#F6F7F9` surfaces, `print:hidden` chrome for clean thermal printing.

---

## 6. Complete Skills Inventory

### A. Installed Project Skills (`.agents/skills/` — 16 Active Skills, origin: `affaan-m/ECC`)

| Category | Skill Name | Purpose & When to Use |
| :--- | :--- | :--- |
| **Backend & API** | `api-design` | REST URL conventions, HTTP status codes, pagination, filtering, error contracts, versioning, rate limiting. |
| | `backend-patterns` | Node.js / Next.js API route architecture, service/repository layering, DB query optimization (N+1, indexing), caching, middleware. |
| **Frontend & UI** | `frontend-patterns` | React 19 / Next.js component composition, state management, data fetching, forms (Zod), accessibility, responsive UI. |
| | `react-performance` | 70+ Vercel Engineering React/Next.js performance rules across 8 categories (waterfalls, bundle size, SSR, re-renders, Core Web Vitals). |
| | `design-system` | Extract or audit design tokens (colors, typography, spacing, shadows), score UI across 10 dimensions, flag AI-slop. |
| | `frontend-design-direction` | Product-specific visual hierarchy, typography, color, layout, and polish (includes `scripts/check-evidence.js`). |
| | `make-interfaces-feel-better` | Design-engineering micro-details: concentric radius, spacing, borders, shadows, motion, hit areas, icons, interaction states. |
| **Security** | `security-review` | Auth, RBAC, input validation, secrets, file uploads, payments, sensitive data, and cloud security (`cloud-infrastructure-security.md`). |
| | `web-perimeter-owasp-2025-audit` | Non-destructive OWASP Top 10:2025 perimeter audit: CSP/HSTS headers, cache poisoning (`X-Forwarded-Host`), manifest/git exposure, AI crawler governance. |
| **Testing & QA** | `tdd-workflow` | Red-green-refactor TDD cycle targeting 80%+ coverage across unit, integration, and E2E tests. |
| | `e2e-testing` | Playwright E2E patterns, Page Object Model, CI/CD artifacts, and flaky test mitigation. |
| | `verification-loop` | 6-phase pre-PR/release verification: build, typecheck, lint, tests + coverage, security grep, diff review. |
| | `delivery-gate` | Deterministic Stop-hook quality gate (`hooks/quality-gate.py`) checking rationalization patterns, stale learning logs, and disk space. |
| **Engineering Workflow** | `coding-standards` | Baseline naming, readability, immutability, and code-quality conventions. |
| | `search-first` | Research-before-coding workflow: search npm, MCP servers, skills, and GitHub before writing custom utilities. |
| | `plan-orchestrate` | Decompose a multi-step plan/PRD/RFC into ordered, ready-to-paste ECC slash commands. |

### B. Additional Locked Skills in `skills-lock.json` (6 Skills from `emilkowalski/skills`)
These 6 motion/craft skills are recorded in `skills-lock.json` (commit `64eb3deb...`) but are **not currently unpacked in `.agents/skills/`**:
1. `animation-performance` — 60fps GPU-composited animation guidelines.
2. `apple-design` — Apple-grade tactile UI & visual craft standards.
3. `break-ui` — Stress-testing UI layouts against edge cases.
4. `gestures` — Touch/drag gesture physics and spring choreography.
5. `mobile-native` — Mobile-first native-feeling web interactions.
6. `review-animations` — Reviewing motion curves, timing, and reduced-motion compliance.

*(If needed in future UI upgrades, re-install or sync them from `emilkowalski/skills`.)*

---

## 7. Prioritized Future Upgradation Roadmap

### P0 — Critical Functional Gaps (Production Readiness)
1. **Real Online Storefront Checkout (`POST /api/orders`):**
   - Currently `src/context/CartContext.tsx` simulates order placement client-side, pre-populates `INITIAL_CART_ITEMS` with 2 demo items, and lacks `localStorage` persistence.
   - **Upgrade:**
     - Remove hardcoded `INITIAL_CART_ITEMS` and persist cart/wishlist in `localStorage`.
     - Fix minor UI bug in `CartContext.tsx` (~L542): button displays `finalTotal` instead of `totalWithDelivery`.
     - Build a public `POST /api/orders` route (Zod-validated, rate-limited) that creates `Order` (`channel: "ONLINE"`, `status: "PENDING"`), atomically decrements stock & claims `ProductUnit`s, logs `InventoryLog` (`ONLINE_ORDER`), and triggers `revalidateStorefront()`.
     - Add customer name, phone, shipping address, and payment method (`COD`, `BKASH`, `NAGAD` transaction ID) to the checkout drawer or `/checkout` page.
     - Unify delivery fee naming & source of truth: DB `StoreSetting` currently uses `dhakaDeliveryFee` / `outsideDhakaFee`, while `CartContext` / `STORE_CONFIG` uses `insideKhulnaFee` / `outsideKhulnaFee`. Pass live DB fees into `CartProvider`.
2. **Initialize Git Repository & CI Pipeline:**
   - Workspace currently has no `.git` directory. Initialize Git, set up branch protection, and add a CI workflow running `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

### P1 — Reliability, Security & Team Scaling
3. **Automated Test Suite (Zero Tests Currently):**
   - Add **Vitest** unit/integration tests for `src/lib/serialBarcodes.ts`, `src/lib/adminAuth.ts`, `src/lib/verifySameOrigin.ts`, `/api/admin/pos/checkout`, and `/api/admin/orders/[id]/return-exchange` (using `tdd-workflow`).
   - Add **Playwright** E2E tests for Admin Login, Product Creation + Barcode Minting, POS Scan & Checkout, and Storefront Cart flow (using `e2e-testing`).
4. **Role-Based Access Control (RBAC) & Staff Management UI:**
   - Schema already defines `AdminRole` (`OWNER | STAFF`), but staff management CRUD and strict `OWNER`-only guards on sensitive routes (e.g., `/api/admin/reports`, `/api/admin/settings`, cost prices/profit margins, product deletion) should be enforced and exposed in `/admin/settings` or `/admin/staff`.
5. **Distributed Rate Limiting & CSRF Consistency:**
   - Replace in-memory `failedLoginBuckets` Map in `app/api/admin/auth/login/route.ts` with Upstash Redis or PostgreSQL-backed rate limiting so limits survive Vercel serverless cold starts.
   - Audit every state-changing `/api/admin/**` route (`POST`/`PATCH`/`DELETE`) to ensure `verifySameOrigin()` is applied consistently.
6. **Sync `CLIENT_GUIDE.md` & `README.md`:**
   - `CLIENT_GUIDE.md` still reflects Phase 1 static file edits and marks Phases 2–6 as uncompleted; update it to reflect the live Admin CMS (`/admin/online-store`).

### P2 — Growth & Omnichannel Features
7. **Bangladesh Courier & Notification Integrations:**
   - Integrate **Steadfast / Pathao / RedX** courier APIs for 1-click parcel booking and consignment tracking from `/admin/orders`.
   - Automated SMS / WhatsApp order confirmation & dispatch updates.
8. **Customer Order Tracking & Accounts:**
   - Public `/track-order` page (lookup by invoice number + phone number) and optional customer accounts / loyalty points.
9. **Database-Backed Reviews & Analytics:**
   - Replace static `CustomerReviews.tsx` with a moderated `Review` Prisma model linked to verified orders.
   - Add low-stock automated alerts, supplier/China batch purchase orders, and multi-branch inventory support if expanding beyond the Khulna showroom.

---

## 8. Quick Commands Reference

```bash
# Development
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev

# Verification
npx tsc --noEmit
npm run lint
npm run build
```
