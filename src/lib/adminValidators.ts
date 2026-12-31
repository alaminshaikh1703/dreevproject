import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

const optionalPositiveInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}, z.number().int().min(1).nullable().optional());

const optionalNonNegInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num);
}, z.number().int().min(0).nullable().optional());

const roundedNonNegInt = z.preprocess((val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : val;
}, z.number().int().min(0));

const roundedPositiveInt = z.preprocess((val) => {
  const num = Number(val);
  return Number.isFinite(num) ? Math.round(num) : val;
}, z.number().int().min(1, "Price must be greater than 0"));

export const variantInputSchema = z.object({
  id: z.string().optional(),
  option1Value: z.string().trim().nullable().optional(),
  option2Value: z.string().trim().nullable().optional(),
  colorHex: z.string().trim().nullable().optional(),
  variantImage: z.string().trim().nullable().optional(),
  sku: z.string().trim().min(1, "SKU is required"),
  barcode: z.string().trim().min(1, "Barcode is required"),
  costPrice: optionalNonNegInt,
  regularPrice: optionalPositiveInt,
  salePrice: optionalPositiveInt,
  stock: roundedNonNegInt.default(0),
  lowStockThreshold: roundedNonNegInt.default(3),
  batchCode: z.string().trim().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z.object({
  name: z.string().trim().min(2, "Product name is required"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug must be at least 2 characters")
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, hyphens"),
  description: z.string().trim().nullable().optional(),
  brand: z.string().trim().nullable().optional(),
  gender: z.enum(["MEN", "WOMEN", "UNISEX"]).default("UNISEX"),
  categoryId: z.string().min(1, "Category is required"),
  collectionId: z.string().nullable().optional(),
  batchCode: z.string().trim().nullable().optional(),
  costPrice: roundedNonNegInt.default(0),
  regularPrice: roundedPositiveInt,
  salePrice: optionalPositiveInt,
  images: z.array(z.string().trim().min(1)).default([]),
  colorImages: z
    .record(z.string(), z.array(z.string().trim().min(1)))
    .nullable()
    .optional(),
  option1Name: z.string().trim().nullable().optional(),
  option2Name: z.string().trim().nullable().optional(),
  isNew: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  variants: z.array(variantInputSchema).min(1, "At least 1 variant is required"),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Category name is required"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, hyphens"),
  parentId: z.string().nullable().optional(),
  image: z.string().trim().nullable().optional(),
  tagline: z.string().trim().nullable().optional(),
  showInNavbar: z.boolean().default(true),
  showOnHomepage: z.boolean().default(false),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});

export const collectionInputSchema = z.object({
  name: z.string().trim().min(2, "Collection name is required"),
  slug: z
    .string()
    .trim()
    .min(2)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, hyphens"),
  season: z.string().trim().min(1).default("ALL"),
  status: z.enum(["ACTIVE", "SCHEDULED", "ARCHIVED"]).default("ACTIVE"),
  startsAt: z.string().nullable().optional(),
  endsAt: z.string().nullable().optional(),
  bannerImage: z.string().trim().nullable().optional(),
  sortOrder: z.coerce.number().int().default(0),
});

export const inventoryAdjustSchema = z.object({
  variantId: z.string().min(1, "Variant ID is required"),
  change: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, "Stock change cannot be 0"),
  reason: z.enum([
    "STOCK_IN",
    "POS_SALE",
    "ONLINE_ORDER",
    "RETURN",
    "EXCHANGE",
    "ADJUSTMENT",
  ]),
  referenceId: z.string().trim().optional(),
  note: z.string().trim().max(300).optional(),
});

export const storeSettingsSchema = z.object({
  announcementEnabled: z.boolean(),
  announcementItems: z.array(z.string().trim().min(1)),
  heroHeadline: z.string().trim().min(1),
  heroTag: z.string().trim().min(1),
  heroVideoUrl: z.string().trim().nullable().optional(),
  dhakaDeliveryFee: z.coerce.number().int().min(0),
  outsideDhakaFee: z.coerce.number().int().min(0),
  bkashNumber: z.string().trim().nullable().optional(),
  nagadNumber: z.string().trim().nullable().optional(),
  exchangeEnabled: z.boolean().default(true),
  noExchangeOnDiscount: z.boolean().default(true),
  receiptFooter: z.string().trim().min(1),
});
