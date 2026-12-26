import { NextResponse } from "next/server";
import { requireOwnerSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import {
  getTrackingTags,
  saveTrackingTags,
  trackingTagsSchema,
} from "@/src/lib/trackingTags";
import { revalidateStorefront } from "@/src/lib/revalidateStorefront";

export async function GET() {
  const { error } = await requireOwnerSession();
  if (error) return error;

  const tags = await getTrackingTags();
  return NextResponse.json({ tags }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { error } = await requireOwnerSession();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = trackingTagsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Please check your tag / verification format.",
        },
        { status: 400 }
      );
    }

    const saved = await saveTrackingTags(parsed.data);
    revalidateStorefront();
    return NextResponse.json({ ok: true, tags: saved });
  } catch (err) {
    console.error("[api/admin/tracking PATCH]", err);
    return NextResponse.json(
      { error: "Failed to save tags & verification settings." },
      { status: 400 }
    );
  }
}
