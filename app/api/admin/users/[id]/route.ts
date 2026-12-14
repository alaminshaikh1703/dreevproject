import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { hashPassword, requireOwnerSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: z.enum(["OWNER", "STAFF"]).optional(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { session, error } = await requireOwnerSession();
  if (error) return error;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
        { status: 400 }
      );
    }

    const target = await prisma.adminUser.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Prevent demoting self or removing the last Admin
    if (target.role === "OWNER" && parsed.data.role === "STAFF") {
      if (target.id === session.sub) {
        return NextResponse.json(
          { error: "You cannot downgrade your own Admin account." },
          { status: 400 }
        );
      }
      const ownerCount = await prisma.adminUser.count({
        where: { role: "OWNER" },
      });
      if (ownerCount <= 1) {
        return NextResponse.json(
          { error: "At least one Admin account must remain." },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.adminUser.update({
      where: { id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.role ? { role: parsed.data.role } : {}),
        ...(parsed.data.password
          ? { passwordHash: hashPassword(parsed.data.password) }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("[api/admin/users/[id] PATCH]", err);
    return NextResponse.json(
      { error: getSafeErrorMessage(err, "Could not update user.") },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { session, error } = await requireOwnerSession();
  if (error) return error;

  const { id } = await context.params;
  if (id === session.sub) {
    return NextResponse.json(
      { error: "You cannot delete your own active account." },
      { status: 400 }
    );
  }

  try {
    const target = await prisma.adminUser.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role === "OWNER") {
      const ownerCount = await prisma.adminUser.count({
        where: { role: "OWNER" },
      });
      if (ownerCount <= 1) {
        return NextResponse.json(
          { error: "At least one Admin account must remain." },
          { status: 400 }
        );
      }
    }

    await prisma.adminUser.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/admin/users/[id] DELETE]", err);
    return NextResponse.json(
      { error: getSafeErrorMessage(err, "Could not delete user.") },
      { status: 500 }
    );
  }
}
