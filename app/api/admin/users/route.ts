import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { hashPassword, requireOwnerSession } from "@/src/lib/adminAuth";
import { verifySameOrigin } from "@/src/lib/verifySameOrigin";
import { getSafeErrorMessage } from "@/src/lib/safeApiError";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").max(120),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  role: z.enum(["OWNER", "STAFF"]).default("STAFF"),
});

export async function GET() {
  const { session, error } = await requireOwnerSession();
  if (error) return error;

  const users = await prisma.adminUser.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ users, currentUserId: session.sub });
}

export async function POST(request: Request) {
  const csrfError = verifySameOrigin(request);
  if (csrfError) return csrfError;

  const { error } = await requireOwnerSession();
  if (error) return error;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid user details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await prisma.adminUser.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const created = await prisma.adminUser.create({
      data: {
        name: parsed.data.name,
        email,
        role: parsed.data.role,
        passwordHash: hashPassword(parsed.data.password),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    console.error("[api/admin/users POST]", err);
    return NextResponse.json(
      { error: getSafeErrorMessage(err, "Could not create team account.") },
      { status: 500 }
    );
  }
}
