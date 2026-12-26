import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_WELL_KNOWN_PATHS = new Set([
  "/.well-known/security.txt",
  "/.well-known/agent.json",
]);

const BLOCKED_PATH_PREFIXES = [
  "/.git",
  "/.env",
  "/.npmrc",
  "/.yarnrc.yml",
  "/package.json",
  "/package-lock.json",
  "/pnpm-lock.yaml",
  "/yarn.lock",
  "/docker-compose.yml",
];

const NOINDEX_HEADER_VALUE = "noindex, nofollow, noarchive";

function normalizeHost(raw: string | null | undefined): string {
  if (!raw) return "";
  const first = raw.split(",")[0]?.trim().toLowerCase() ?? "";
  return first
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");
}

function isLocalDevHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.startsWith("192.168.") ||
    hostname.startsWith("10.")
  );
}

/**
 * Next.js 16 edge proxy:
 * 1. Blocks direct access to hidden dotfiles, git metadata, registry configs, and lockfiles.
 * 2. Enforces strict host-based separation when POS_SUBDOMAIN_HOST is set:
 *    - Main domain: serves public storefront only; returns 404 for /admin & /api/admin.
 *    - POS subdomain (e.g. pos.yourdomain.com): routes "/" -> "/admin", blocks public storefront
 *      pages, serves "Disallow: /" at /robots.txt, and attaches X-Robots-Tag: noindex, nofollow, noarchive.
 * 3. Always attaches X-Robots-Tag: noindex, nofollow, noarchive on /admin & /api/admin responses.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const lower = pathname.toLowerCase();

  if (
    (lower.startsWith("/.") && !PUBLIC_WELL_KNOWN_PATHS.has(lower)) ||
    BLOCKED_PATH_PREFIXES.some(
      (prefix) => lower === prefix || lower.startsWith(`${prefix}/`)
    )
  ) {
    return new NextResponse(null, { status: 404 });
  }

  const isAdminPath =
    lower === "/admin" ||
    lower.startsWith("/admin/") ||
    lower === "/api/admin" ||
    lower.startsWith("/api/admin/");

  const posHost = normalizeHost(
    process.env.POS_SUBDOMAIN_HOST || process.env.NEXT_PUBLIC_POS_HOST
  );

  if (posHost) {
    const requestHost = normalizeHost(
      request.headers.get("x-forwarded-host") || request.headers.get("host")
    );
    const isPosSubdomain = requestHost === posHost;
    const testingLocalSubdomain = posHost.endsWith(".localhost");

    if (isPosSubdomain) {
      if (lower === "/robots.txt") {
        return new NextResponse("User-agent: *\nDisallow: /\n", {
          status: 200,
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "X-Robots-Tag": NOINDEX_HEADER_VALUE,
          },
        });
      }

      if (pathname === "/") {
        const redirectUrl = request.nextUrl.clone();
        redirectUrl.pathname = "/admin";
        const redirectRes = NextResponse.redirect(redirectUrl, 307);
        redirectRes.headers.set("X-Robots-Tag", NOINDEX_HEADER_VALUE);
        return redirectRes;
      }

      if (
        !isAdminPath &&
        !lower.startsWith("/api/media/") &&
        !PUBLIC_WELL_KNOWN_PATHS.has(lower)
      ) {
        return new NextResponse(null, {
          status: 404,
          headers: { "X-Robots-Tag": NOINDEX_HEADER_VALUE },
        });
      }

      const res = NextResponse.next();
      res.headers.set("X-Robots-Tag", NOINDEX_HEADER_VALUE);
      return res;
    }

    // Main domain (or any non-POS host): hide /admin & /api/admin with 404
    const bypassForLocalDev = !testingLocalSubdomain && isLocalDevHost(requestHost);
    if (!bypassForLocalDev && isAdminPath) {
      return new NextResponse(null, {
        status: 404,
        headers: { "X-Robots-Tag": NOINDEX_HEADER_VALUE },
      });
    }
  }

  const res = NextResponse.next();
  if (isAdminPath) {
    res.headers.set("X-Robots-Tag", NOINDEX_HEADER_VALUE);
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|videos/).*)",
  ],
};
