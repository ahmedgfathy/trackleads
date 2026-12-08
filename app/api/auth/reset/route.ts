import { createHash } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";

const schema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

export async function POST(req: Request) {
  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "PASSWORD_RESET_FAILED",
        category: "AUTH",
        result: "FAILURE",
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const reset = await prisma.passwordReset.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!reset || reset.usedAt || reset.expiresAt.getTime() < Date.now()) {
      await audit({
        action: "PASSWORD_RESET_FAILED",
        category: "AUTH",
        result: "FAILURE",
        actor: reset ? { id: reset.userId, email: reset.user.email } : null,
        entity: reset ? "PasswordReset" : undefined,
        entityId: reset?.id,
        details: {
          reason: !reset ? "invalid_token" : reset.usedAt ? "already_used" : "expired",
        },
        request: req,
      });
      return NextResponse.json({ error: "token" }, { status: 400 });
    }

    const passwordHash = await hashPassword(parsed.data.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: reset.userId },
        data: { passwordHash },
      }),
      prisma.passwordReset.update({
        where: { id: reset.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await audit({
      action: "PASSWORD_RESET_COMPLETED",
      category: "AUTH",
      actor: { id: reset.userId, email: reset.user.email, role: reset.user.role },
      entity: "User",
      entityId: reset.userId,
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[reset-password]", error);
    await audit({
      action: "ERROR_RESET_PASSWORD",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
