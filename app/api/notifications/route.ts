import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export async function POST() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    await prisma.notification.updateMany({
      where: { userId: session.sub, read: false },
      data: { read: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[notifications]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
