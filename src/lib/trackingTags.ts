import { z } from "zod";
import { prisma } from "@/src/lib/prisma";

const TRACKING_RECORD_ID = "tracking_tags";

/**
 * Extracts the `content="..."` value if a user pastes a full <meta ...> tag
 * from Google Search Console or Meta Business Suite, otherwise returns the trimmed token.
 */
export function extractMetaContent(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const match = trimmed.match(/content\s*=\s*["']([^"']+)["']/i);
  return (match?.[1] ?? trimmed).trim();
}

export const trackingTagsSchema = z.object({
  googleSiteVerification: z
    .string()
    .trim()
    .max(300)
    .transform(extractMetaContent)
    .default(""),
  facebookDomainVerification: z
    .string()
    .trim()
    .max(300)
    .transform(extractMetaContent)
    .default(""),
  facebookPixelId: z
    .string()
    .trim()
    .max(40)
    .refine(
      (v) => v === "" || /^\d{5,25}$/.test(v),
      "Facebook Pixel ID must be numbers only (e.g. 123456789012345)"
    )
    .default(""),
  googleTagManagerId: z
    .string()
    .trim()
    .max(40)
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => v === "" || /^GTM-[A-Z0-9]{4,16}$/.test(v),
      "Google Tag Manager ID must look like GTM-XXXXXXX"
    )
    .default(""),
  googleAnalyticsId: z
    .string()
    .trim()
    .max(40)
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => v === "" || /^(G|AW|GT)-[A-Z0-9]{4,20}$/.test(v),
      "Google Tag / GA4 ID must look like G-XXXXXXXXXX or AW-XXXXXXXXX"
    )
    .default(""),
  tiktokPixelId: z
    .string()
    .trim()
    .max(50)
    .refine(
      (v) => v === "" || /^[A-Za-z0-9_-]{6,40}$/.test(v),
      "TikTok Pixel ID must contain only letters and numbers"
    )
    .default(""),
  clarityProjectId: z
    .string()
    .trim()
    .max(40)
    .refine(
      (v) => v === "" || /^[A-Za-z0-9_-]{4,30}$/.test(v),
      "Microsoft Clarity ID must contain only letters and numbers"
    )
    .default(""),
});

export type TrackingTagsConfig = z.infer<typeof trackingTagsSchema>;

export const EMPTY_TRACKING_TAGS: TrackingTagsConfig = {
  googleSiteVerification: "",
  facebookDomainVerification: "",
  facebookPixelId: "",
  googleTagManagerId: "",
  googleAnalyticsId: "",
  tiktokPixelId: "",
  clarityProjectId: "",
};

/**
 * Reads tracking & verification tags from PostgreSQL without requiring a schema migration
 * (persisted in dedicated StoreSetting row id = "tracking_tags").
 */
export async function getTrackingTags(): Promise<TrackingTagsConfig> {
  try {
    const row = await prisma.storeSetting.findUnique({
      where: { id: TRACKING_RECORD_ID },
      select: { categoryBentoImages: true },
    });
    if (!row || !row.categoryBentoImages || typeof row.categoryBentoImages !== "object") {
      return EMPTY_TRACKING_TAGS;
    }
    const parsed = trackingTagsSchema.safeParse(row.categoryBentoImages);
    return parsed.success ? parsed.data : EMPTY_TRACKING_TAGS;
  } catch {
    return EMPTY_TRACKING_TAGS;
  }
}

export async function saveTrackingTags(
  tags: TrackingTagsConfig
): Promise<TrackingTagsConfig> {
  await prisma.storeSetting.upsert({
    where: { id: TRACKING_RECORD_ID },
    update: {
      categoryBentoImages: tags as unknown as object,
    },
    create: {
      id: TRACKING_RECORD_ID,
      announcementEnabled: false,
      categoryBentoImages: tags as unknown as object,
    },
  });
  return tags;
}
