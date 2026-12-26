import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/gif": ".gif",
};

const VIDEO_MIME_TO_EXT: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/webm": ".webm",
};

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".avif",
  ".gif",
  ".mp4",
  ".webm",
]);

export function getMediaUploadDir(): string {
  const custom = process.env.MEDIA_UPLOAD_DIR?.trim();
  return custom
    ? path.resolve(custom)
    : path.join(process.cwd(), "uploads");
}

/**
 * Protected image & video upload endpoint for Admin Panel (`/admin/products`, `/admin/online-store`).
 * Saves directly to local hosting disk (`uploads/`) and returns a clean `/api/media/<filename>` URL
 * that streams immediately without rebuilding Next.js or using Cloudinary.
 */
export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No media file provided." },
        { status: 400 }
      );
    }

    const isImage = file.type in IMAGE_MIME_TO_EXT;
    const isVideo = file.type in VIDEO_MIME_TO_EXT;
    const origExt = path.extname(file.name).toLowerCase();

    if ((!isImage && !isVideo) || (origExt && !ALLOWED_EXTENSIONS.has(origExt))) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Allowed: JPG, PNG, WebP, AVIF, GIF, MP4, WebM.",
        },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? "Video must be under 50MB."
            : "Image must be under 10MB.",
        },
        { status: 400 }
      );
    }

    let safeExt = isImage
      ? IMAGE_MIME_TO_EXT[file.type]
      : VIDEO_MIME_TO_EXT[file.type];
    const originalBuffer = Buffer.from(await file.arrayBuffer());
    let outputBuffer: Buffer = originalBuffer;

    // Shopify-style automatic WebP optimization for all static images (JPG/PNG/WebP/AVIF)
    // Leaves animated GIFs and MP4/WebM videos untouched.
    if (isImage && file.type !== "image/gif") {
      try {
        const sharpMod = await import("sharp");
        const sharp = sharpMod.default;
        // Keep libvips single-threaded so shared hosting (Hostnin) never hits thread limits
        sharp.concurrency(1);
        const optimized = await sharp(originalBuffer)
          .rotate()
          .resize({
            width: 1400,
            height: 1800,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 82, effort: 4 })
          .toBuffer();

        if (optimized.length > 0 && optimized.length < originalBuffer.length) {
          outputBuffer = optimized;
          safeExt = ".webp";
        } else if (file.type !== "image/webp" && optimized.length > 0) {
          outputBuffer = optimized;
          safeExt = ".webp";
        }
      } catch (optErr) {
        console.warn("[api/admin/upload] Sharp WebP fallback to original:", optErr);
      }
    }

    const filename = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${safeExt}`;
    const uploadDir = getMediaUploadDir();
    await fs.mkdir(uploadDir, { recursive: true });

    const targetPath = path.join(uploadDir, filename);
    await fs.writeFile(targetPath, outputBuffer);

    return NextResponse.json({
      url: `/api/media/${filename}`,
      filename,
      kind: isVideo ? "video" : "image",
      originalSize: file.size,
      size: outputBuffer.length,
    });
  } catch (err) {
    console.error("[api/admin/upload POST]", err);
    return NextResponse.json(
      { error: "Failed to save uploaded media to hosting storage." },
      { status: 500 }
    );
  }
}
