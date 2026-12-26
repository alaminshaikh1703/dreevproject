import { NextResponse } from "next/server";

interface RateBucket {
  timestamps: number[];
}

const buckets = new Map<string, RateBucket>();
let lastPruneAt = 0;

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function pruneOldBuckets(now: number) {
  if (now - lastPruneAt < 5 * 60 * 1000) return;
  lastPruneAt = now;
  const maxAge = 30 * 60 * 1000;
  for (const [key, bucket] of buckets.entries()) {
    const recent = bucket.timestamps.filter((t) => now - t < maxAge);
    if (recent.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = recent;
    }
  }
}

/**
 * Lightweight sliding-window IP rate limiter.
 * Returns a 429 NextResponse when exceeded, or null when allowed.
 */
export function checkRateLimit(
  request: Request,
  scope: string,
  maxRequests: number,
  windowMs: number
): NextResponse | null {
  const now = Date.now();
  pruneOldBuckets(now);

  const ip = getClientIp(request);
  const key = `${scope}:${ip}`;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((windowMs - (now - bucket.timestamps[0])) / 1000)
    );
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return null;
}
