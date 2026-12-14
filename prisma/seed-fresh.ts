import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/adminAuth";

const prisma = new PrismaClient();

const BASE_CATEGORIES = [
  { name: "Garments", slug: "garments", showOnHomepage: true },
  { name: "Sneakers", slug: "sneakers", showOnHomepage: true },
  { name: "Jerseys", slug: "jerseys", showOnHomepage: true },
  { name: "Caps", slug: "caps", showOnHomepage: true },
  { name: "Accessories", slug: "accessories", showOnHomepage: true },
] as const;

/**
 * Clean production bootstrap script:
 * - Creates the initial OWNER admin account from ADMIN_EMAIL / ADMIN_PASSWORD
 * - Creates the default StoreSetting row
 * - Creates clean starter categories (editable/deletable from /admin/categories)
 * - Inserts ZERO dummy products, ZERO dummy stock, ZERO dummy orders, ZERO dummy looks
 */
async function main() {
  const email = (
    process.env.ADMIN_EMAIL ||
    process.env.ADMIN_SEED_EMAIL ||
    "owner@dreevv.com"
  )
    .trim()
    .toLowerCase();

  const password = (
    process.env.ADMIN_PASSWORD ||
    process.env.ADMIN_SEED_PASSWORD ||
    ""
  ).trim();

  if (!password || password.length < 8) {
    throw new Error(
      "Set a strong ADMIN_PASSWORD (at least 8 characters) in .env before running prisma/seed-fresh.ts."
    );
  }

  const name = (process.env.ADMIN_SEED_NAME || "DREEVV Owner").trim();

  // 1. OWNER admin account
  const owner = await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      role: "OWNER",
      passwordHash: hashPassword(password),
    },
  });
  console.log(`[seed-fresh] OWNER ready: ${owner.email}`);

  // 2. Clean base categories (0 dummy products)
  for (let i = 0; i < BASE_CATEGORIES.length; i++) {
    const cat = BASE_CATEGORIES[i];
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: {
        name: cat.name,
        slug: cat.slug,
        sortOrder: i,
        showInNavbar: true,
        showOnHomepage: cat.showOnHomepage,
        isActive: true,
      },
    });
  }
  console.log(`[seed-fresh] Base categories ready (${BASE_CATEGORIES.length})`);

  // 3. Default StoreSetting row
  await prisma.storeSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      announcementEnabled: true,
      announcementItems: ["WELCOME TO DREEVV"],
      announcementLink: "/shop",
      heroHeadline: "ELEVATE YOUR EVERYDAY STYLE",
      heroTag: "DROP 01",
      heroVideoUrl: "",
      dhakaDeliveryFee: 80,
      outsideDhakaFee: 150,
      receiptFooter:
        "Thank you for shopping with DREEVV. Exchange within 7 days with receipt.",
    },
  });
  console.log("[seed-fresh] Default StoreSetting ready.");
  console.log(
    "[seed-fresh] Done! Fresh production database initialized with 0 dummy products."
  );
}

main()
  .catch((err) => {
    console.error("[seed-fresh] Error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
