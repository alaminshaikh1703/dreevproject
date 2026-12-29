import { revalidatePath, revalidateTag } from "next/cache";

export const STOREFRONT_CACHE_TAGS = {
  settings: "storefront-settings",
  products: "storefront-products",
  looks: "storefront-looks",
  tracking: "storefront-tracking",
} as const;

/**
 * Triggers instant Next.js cache invalidation across the live storefront
 * whenever an admin creates/updates/deletes products, inventory, settings,
 * categories, collections, looks, or completes a POS sale/return.
 */
export function revalidateStorefront(productSlugs: string[] = []) {
  try {
    revalidateTag(STOREFRONT_CACHE_TAGS.settings, { expire: 0 });
    revalidateTag(STOREFRONT_CACHE_TAGS.products, { expire: 0 });
    revalidateTag(STOREFRONT_CACHE_TAGS.looks, { expire: 0 });
    revalidateTag(STOREFRONT_CACHE_TAGS.tracking, { expire: 0 });

    revalidatePath("/", "layout");
    revalidatePath("/shop");
    revalidatePath("/admin");
    revalidatePath("/admin/products");
    revalidatePath("/admin/pos");
    for (const slug of productSlugs) {
      if (slug) {
        revalidateTag(`product-${slug.toLowerCase()}`, { expire: 0 });
        revalidatePath(`/product/${slug}`);
      }
    }
  } catch {
    // Ignore outside request context (e.g. seed script)
  }
}
