/**
 * Pure, client-safe Role-Based Access Control helpers.
 *
 * Role mapping:
 * - OWNER -> "Admin"     (Full access: Online Store, Reports, Settings, Cost/Profit, Team Users)
 * - STAFF -> "Moderator" (Operational POS/Catalog/Orders/Inventory access; NO Online Store, Reports, Settings, or Cost values)
 */
export function isFullAdmin(role: string | null | undefined): boolean {
  return role === "OWNER";
}

export function getRoleDisplayName(role: string | null | undefined): string {
  return role === "OWNER" ? "Admin" : "Moderator";
}

const ADMIN_ONLY_PREFIXES = [
  "/admin/online-store",
  "/admin/reports",
  "/admin/settings",
] as const;

export function isAdminOnlyPath(pathname: string): boolean {
  const lower = pathname.toLowerCase();
  return ADMIN_ONLY_PREFIXES.some(
    (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
  );
}
