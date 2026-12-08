import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { destroySession, getSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    await destroySession();

    await audit({
      action: "AUTH_LOGOUT",
      category: "AUTH",
      actor: session
        ? { id: session.sub, email: session.email, role: session.role }
        : null,
      entity: session ? "Session" : undefined,
      entityId: session?.sub,
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[logout]", error);
    await audit({
      action: "ERROR_LOGOUT",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
