import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { can, ROLES } from "@/lib/auth/rbac";
import { hashPassword } from "@/lib/auth/password";
import { getSession } from "@/lib/auth/session";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(200),
  phone: z.string().trim().max(40).default(""),
  password: z.string().min(8).max(200),
  role: z.string().default("USER"),
  status: z.string().default("ACTIVE"),
});

function adminGuard() {
  return getSession().then((session) =>
    session && session.role === "ADMIN" && session.status === "ACTIVE"
      ? session
      : null,
  );
}

export async function GET(req: Request) {
  try {
    const session = await adminGuard();
    if (!session || !can(session.role, "users.view")) {
      await audit({
        action: "USERS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "User",
        details: { reason: "users.view" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        activatedAt: true,
        _count: { select: { payments: true, leadsOwned: true } },
      },
    });

    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        status: u.status,
        createdAt: u.createdAt.toISOString(),
        activatedAt: u.activatedAt?.toISOString() ?? null,
        paymentCount: u._count.payments,
        leadCount: u._count.leadsOwned,
      })),
    });
  } catch (error) {
    console.error("[admin users list]", error);
    await audit({
      action: "ERROR_USERS_LIST",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await adminGuard();
    if (!session || !can(session.role, "users.create")) {
      await audit({
        action: "USERS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "User",
        details: { reason: "users.create" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const data = parsed.data;
    const email = data.email.toLowerCase();

    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "invalidEmail" }, { status: 400 });
    }
    if (!ROLES.includes(data.role as (typeof ROLES)[number])) {
      return NextResponse.json({ error: "invalidRole" }, { status: 400 });
    }
    if (!["ACTIVE", "PENDING", "SUSPENDED"].includes(data.status)) {
      return NextResponse.json({ error: "invalidStatus" }, { status: 400 });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      await audit({
        action: "USER_CREATE_FAILED",
        category: "DATA",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "User",
        details: { reason: "duplicate_email", email },
        request: req,
      });
      return NextResponse.json({ error: "emailTaken" }, { status: 409 });
    }

    const passwordHash = await hashPassword(data.password);
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email,
        phone: data.phone || null,
        passwordHash,
        role: data.role,
        status: data.status,
        activatedAt: data.status === "ACTIVE" ? new Date() : null,
      },
    });

    await audit({
      action: "USER_CREATED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "User",
      entityId: user.id,
      details: { email: user.email, role: user.role, status: user.status, via: "admin" },
      request: req,
    });

    return NextResponse.json({ ok: true, id: user.id }, { status: 201 });
  } catch (error) {
    console.error("[admin user create]", error);
    await audit({
      action: "ERROR_USER_CREATE",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
