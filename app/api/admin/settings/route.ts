import { NextResponse } from "next/server";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/session";
import { getSettings, saveSettings } from "@/lib/settings";

const schema = z.object({
  destination: z.string().min(1).max(200),
  amount: z.string().min(1).max(50),
  currency: z.string().min(1).max(10),
});

export async function PUT(req: Request) {
  const session = await getSession();

  try {
    if (!session || session.role !== "ADMIN" || session.status !== "ACTIVE") {
      await audit({
        action: "SETTINGS_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session
          ? { id: session.sub, email: session.email, role: session.role }
          : null,
        entity: "Setting",
        details: { reason: session ? "not_admin" : "unauthenticated" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "SETTINGS_UPDATE_FAILED",
        category: "SETTINGS",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Setting",
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const before = await getSettings();
    await saveSettings(parsed.data);

    await audit({
      action: "SETTINGS_UPDATED",
      category: "SETTINGS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Setting",
      details: {
        before: { destination: before.destination, amount: before.amount, currency: before.currency },
        after: parsed.data,
      },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[admin settings]", error);
    await audit({
      action: "ERROR_SETTINGS_UPDATE",
      category: "ERROR",
      result: "FAILURE",
      actor: session
        ? { id: session.sub, email: session.email, role: session.role }
        : null,
      entity: "Setting",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
