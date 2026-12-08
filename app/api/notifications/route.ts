import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      await audit({
        action: "NOTIFICATIONS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        details: { reason: "unauthenticated" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { count } = await prisma.notification.updateMany({
      where: { userId: session.sub, read: false },
      data: { read: true },
    });

    await audit({
      action: "NOTIFICATIONS_READ_ALL",
      category: "NOTIFICATION",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Notification",
      details: { marked: count },
      request: req,
    });

    return NextResponse.json({ ok: true, marked: count });
  } catch (error) {
    console.error("[notifications]", error);
    await audit({
      action: "ERROR_NOTIFICATIONS",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
