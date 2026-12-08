import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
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
    await audit({
      action: "AUTH_LOGIN_ERROR",
      category: "AUTH",
      result: "FAILURE",
      details: { reason: "AUTH_SECRET missing" },
      request: req,
    });
    return NextResponse.json(
      { error: "config", missing: "AUTH_SECRET" },
      { status: 500 },
    );
  }

  let attemptedEmail: string | null = null;

  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "AUTH_LOGIN_FAILED",
        category: "AUTH",
        result: "FAILURE",
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const { email, password, remember } = parsed.data;
    attemptedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: attemptedEmail },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      await audit({
        action: "AUTH_LOGIN_FAILED",
        category: "AUTH",
        result: "FAILURE",
        actor: { email: attemptedEmail },
        entity: user ? "User" : undefined,
        entityId: user?.id,
        details: { reason: user ? "bad_password" : "unknown_email" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 401 });
    }

    if (user.status !== "ACTIVE") {
      await audit({
        action: "AUTH_LOGIN_BLOCKED",
        category: "AUTH",
        result: "FAILURE",
        actor: { id: user.id, email: user.email, role: user.role },
        entity: "User",
        entityId: user.id,
        details: { reason: `status_${user.status}` },
        request: req,
      });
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

    await audit({
      action: "AUTH_LOGIN_SUCCESS",
      category: "AUTH",
      actor: { id: user.id, email: user.email, role: user.role },
      entity: "User",
      entityId: user.id,
      details: { remember },
      request: req,
    });

    return NextResponse.json({ ok: true, role: user.role });
  } catch (error) {
    console.error("[login]", error);
    await audit({
      action: "AUTH_LOGIN_ERROR",
      category: "ERROR",
      result: "FAILURE",
      actor: attemptedEmail ? { email: attemptedEmail } : null,
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
