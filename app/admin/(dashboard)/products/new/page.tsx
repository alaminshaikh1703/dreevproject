import { prisma } from "@/src/lib/prisma";
import { getAdminSession } from "@/src/lib/adminAuth";
import { isFullAdmin } from "@/src/lib/adminRbac";
import { ProductForm, type AdminOption } from "@/src/components/admin/ProductForm";

export default async function AdminNewProductPage() {
  const session = await getAdminSession();
  const canViewCost = isFullAdmin(session?.role);
  let categories: AdminOption[] = [];
  let collections: AdminOption[] = [];

  try {
    [categories, collections] = await Promise.all([
      prisma.category.findMany({
        select: { id: true, name: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.collection.findMany({
        select: { id: true, name: true },
        orderBy: { sortOrder: "asc" },
      }),
    ]);
  } catch {
    // Database not connected during build/preview
  }

  return (
    <div className="mx-auto max-w-6xl">
      <ProductForm
        categories={categories}
        collections={collections}
        canViewCost={canViewCost}
      />
    </div>
  );
}
