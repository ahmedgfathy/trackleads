import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { saveSettings } from "@/lib/settings";

const schema = z.object({
  destination: z.string().min(1).max(200),
  amount: z.string().min(1).max(50),
  currency: z.string().min(1).max(10),
});

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN" || session.status !== "ACTIVE") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });

    await saveSettings(parsed.data);
    await prisma.auditLog.create({
      data: {
        action: "SETTINGS_UPDATED",
        adminId: session.sub,
        details: JSON.stringify(parsed.data),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin settings]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
