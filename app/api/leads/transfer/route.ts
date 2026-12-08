import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";

const transferSchema = z.object({
  fromUserId: z.string().min(1).max(60),
  toUserId: z.string().min(1).max(60),
});

/**
 * POST /api/leads/transfer — bulk-move every lead owned by one member to
 * another (e.g. a member with 100 leads leaves the job). Needs
 * `leads.transfer.any` (MANAGER/ADMIN, or an individual grant).
 */
export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.status !== "ACTIVE" || !(await hasPermission(session, "leads.transfer.any"))) {
      await audit({
        action: "LEADS_TRANSFER_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "Lead",
        details: { reason: "leads.transfer.any" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = transferSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const { fromUserId, toUserId } = parsed.data;

    if (fromUserId === toUserId) {
      return NextResponse.json({ error: "sameUser" }, { status: 400 });
    }

    const [fromUser, toUser] = await Promise.all([
      prisma.user.findUnique({ where: { id: fromUserId }, select: { id: true, name: true, email: true } }),
      prisma.user.findUnique({ where: { id: toUserId }, select: { id: true, name: true, email: true } }),
    ]);
    if (!fromUser || !toUser) return NextResponse.json({ error: "userNotFound" }, { status: 404 });

    const owned = await prisma.lead.count({ where: { ownerId: fromUserId } });
    if (owned === 0) return NextResponse.json({ error: "noLeads" }, { status: 400 });

    const result = await prisma.lead.updateMany({
      where: { ownerId: fromUserId },
      data: { ownerId: toUserId },
    });

    await audit({
      action: "LEADS_TRANSFERRED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Lead",
      details: {
        from: { id: fromUser.id, email: fromUser.email },
        to: { id: toUser.id, email: toUser.email },
        moved: result.count,
      },
      request: req,
    });

    return NextResponse.json({ ok: true, moved: result.count });
  } catch (error) {
    console.error("[leads transfer]", error);
    await audit({
      action: "ERROR_LEADS_TRANSFER",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
