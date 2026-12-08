import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";

const schema = z.object({
  email: z.string().min(3),
  password: z.string().min(1),
  remember: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  // Fail fast with a self-describing error if deployment config is missing.
  // (Wrong password → 401, but correct password needs AUTH_SECRET to sign
  // the session — without it the route would 500 with no clue.)
  if (!process.env.AUTH_SECRET) {
    console.error("[login] AUTH_SECRET is not set in this deployment");
    return NextResponse.json(
      { error: "config", missing: "AUTH_SECRET" },
      { status: 500 },
    );
  }

  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const { email, password, remember } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "invalid" }, { status: 401 });
    }

    if (user.status === "PENDING") {
      return NextResponse.json({ error: "pending" }, { status: 403 });
    }
    if (user.status === "REJECTED") {
      return NextResponse.json({ error: "rejected" }, { status: 403 });
    }
    if (user.status !== "ACTIVE") {
      return NextResponse.json({ error: "suspended" }, { status: 403 });
    }

    await createSession(
      {
        sub: user.id,
        role: user.role === "ADMIN" ? "ADMIN" : "USER",
        status: user.status,
        name: user.name,
        email: user.email,
      },
      remember,
    );

    return NextResponse.json({ ok: true, role: user.role });
  } catch (error) {
    console.error("[login]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
