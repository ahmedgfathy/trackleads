import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { can, GRANTABLE, ROLES } from "@/lib/auth/rbac";
import { getGrants, setGrants } from "@/lib/auth/permissions";
import { hashPassword } from "@/lib/auth/password";
import { getSession } from "@/lib/auth/session";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(40).optional(),
  role: z.string().optional(),
  status: z.string().optional(),
  password: z.string().min(8).max(200).optional(),
  permissions: z.array(z.string().max(40)).max(10).optional(),
});

async function adminGuard() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN" || session.status !== "ACTIVE") return null;
  return session;
}

/** Would this change remove the last active administrator? */
async function isLastActiveAdmin(targetId: string) {
  const activeAdmins = await prisma.user.count({
    where: { role: "ADMIN", status: "ACTIVE" },
  });
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: { role: true, status: true },
  });
  return Boolean(
    target && target.role === "ADMIN" && target.status === "ACTIVE" && activeAdmins <= 1,
  );
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await adminGuard();
    if (!session || !can(session.role, "users.update")) {
      await audit({
        action: "USERS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "User",
        entityId: id,
        details: { reason: "users.update" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: "notFound" }, { status: 404 });

    const parsed = updateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const data = parsed.data;

    if (data.role !== undefined && !ROLES.includes(data.role as (typeof ROLES)[number])) {
      return NextResponse.json({ error: "invalidRole" }, { status: 400 });
    }
    if (data.status !== undefined && !["ACTIVE", "PENDING", "REJECTED", "SUSPENDED"].includes(data.status)) {
      return NextResponse.json({ error: "invalidStatus" }, { status: 400 });
    }
    if (data.email !== undefined && !EMAIL_RE.test(data.email.toLowerCase())) {
      return NextResponse.json({ error: "invalidEmail" }, { status: 400 });
    }

    // Lockout protections
    if (data.role !== undefined && id === session.sub && data.role !== target.role) {
      return NextResponse.json({ error: "selfRole" }, { status: 400 });
    }
    const removesAdmin =
      (data.role !== undefined && data.role !== "ADMIN") ||
      (data.status !== undefined && data.status !== "ACTIVE");
    if (removesAdmin && (await isLastActiveAdmin(id))) {
      return NextResponse.json({ error: "lastAdmin" }, { status: 400 });
    }
    if (data.email !== undefined) {
      const email = data.email.toLowerCase();
      const clash = await prisma.user.findUnique({ where: { email } });
      if (clash && clash.id !== id) {
        return NextResponse.json({ error: "emailTaken" }, { status: 409 });
      }
    }

    const next: Record<string, unknown> = {};
    if (data.name !== undefined) next.name = data.name;
    if (data.email !== undefined) next.email = data.email.toLowerCase();
    if (data.phone !== undefined) next.phone = data.phone || null;
    if (data.role !== undefined) next.role = data.role;
    if (data.status !== undefined) {
      next.status = data.status;
      if (data.status === "ACTIVE" && !target.activatedAt) next.activatedAt = new Date();
    }

    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const [key, to] of Object.entries(next)) {
      const from = (target as unknown as Record<string, unknown>)[key];
      if (JSON.stringify(from) !== JSON.stringify(to)) changed[key] = { from, to };
    }

    let passwordReset = false;
    if (data.password) {
      next.passwordHash = await hashPassword(data.password);
      passwordReset = true;
    }

    // Individual permission grants on top of the role (GRANTABLE only)
    let grantsChanged: { from: string[]; to: string[] } | null = null;
    if (data.permissions !== undefined) {
      const current = (await getGrants(id)).sort();
      const wanted = [
        ...new Set(data.permissions.filter((p) => (GRANTABLE as string[]).includes(p))),
      ].sort();
      if (JSON.stringify(current) !== JSON.stringify(wanted)) {
        grantsChanged = { from: current, to: wanted };
      }
    }

    if (Object.keys(next).length === 0 && !grantsChanged) {
      return NextResponse.json({ ok: true, unchanged: true });
    }

    if (Object.keys(next).length > 0) {
      await prisma.user.update({ where: { id }, data: next });
    }

    if (grantsChanged) {
      await setGrants(id, grantsChanged.to, session.sub);
      await audit({
        action: "USER_PERMISSIONS_CHANGED",
        category: "SECURITY",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "User",
        entityId: id,
        details: { targetEmail: target.email, ...grantsChanged },
        request: req,
      });
    }

    await audit({
      action: "USER_UPDATED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "User",
      entityId: id,
      details: {
        targetEmail: target.email,
        changed,
        ...(passwordReset ? { passwordReset: true } : {}),
      },
      request: req,
    });

    if (data.role !== undefined && data.role !== target.role) {
      await audit({
        action: "USER_ROLE_CHANGED",
        category: "SECURITY",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "User",
        entityId: id,
        details: { targetEmail: target.email, from: target.role, to: data.role },
        request: req,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin user update]", error);
    await audit({
      action: "ERROR_USER_UPDATE",
      category: "ERROR",
      result: "FAILURE",
      details: { id, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    const session = await adminGuard();
    if (!session || !can(session.role, "users.delete")) {
      await audit({
        action: "USERS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "User",
        entityId: id,
        details: { reason: "users.delete" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    if (id === session.sub) {
      return NextResponse.json({ error: "selfDelete" }, { status: 400 });
    }

    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) return NextResponse.json({ error: "notFound" }, { status: 404 });
    if (await isLastActiveAdmin(id)) {
      return NextResponse.json({ error: "lastAdmin" }, { status: 400 });
    }

    // Optional: move this member's leads to someone else first (merge scenario —
    // "the member left, give their 100 leads to X before removing the account").
    const body = await req.json().catch(() => null);
    const transferTo =
      body && typeof body.transferTo === "string" && body.transferTo.trim()
        ? body.transferTo.trim()
        : null;
    let transferredLeads = 0;
    if (transferTo) {
      if (transferTo === id) {
        return NextResponse.json({ error: "sameUser" }, { status: 400 });
      }
      const dest = await prisma.user.findUnique({
        where: { id: transferTo },
        select: { id: true, email: true },
      });
      if (!dest) return NextResponse.json({ error: "transferTargetNotFound" }, { status: 404 });
      const moved = await prisma.lead.updateMany({
        where: { ownerId: id },
        data: { ownerId: transferTo },
      });
      transferredLeads = moved.count;
    }

    // Required relations must go first (payments/leads reference the user
    // optionally and are detached automatically by the schema).
    await prisma.$transaction([
      prisma.notification.deleteMany({ where: { userId: id } }),
      prisma.passwordReset.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } }),
    ]);

    await audit({
      action: "USER_DELETED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "User",
      entityId: id,
      details: {
        snapshot: { name: target.name, email: target.email, role: target.role, status: target.status },
        ...(transferTo ? { leadsTransferredTo: transferTo, transferredLeads } : {}),
      },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin user delete]", error);
    await audit({
      action: "ERROR_USER_DELETE",
      category: "ERROR",
      result: "FAILURE",
      details: { id, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
