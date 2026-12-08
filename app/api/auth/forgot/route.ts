import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { sendMail } from "@/lib/mailer";

const schema = z.object({ email: z.string().min(3) });

export async function POST(req: Request) {
  let attemptedEmail: string | null = null;

  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "PASSWORD_RESET_REQUESTED",
        category: "AUTH",
        result: "FAILURE",
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    attemptedEmail = email;
    const user = await prisma.user.findUnique({ where: { email } });

    if (user) {
      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(token).digest("hex");

      await prisma.passwordReset.deleteMany({ where: { userId: user.id, usedAt: null } });
      await prisma.passwordReset.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });

      const origin = req.headers.get("origin") ?? "http://localhost:3000";
      const resetUrl = `${origin}/reset-password?token=${token}`;

      await sendMail({
        to: user.email,
        subject: "Reset your Track Leads password",
        text: [
          `Hello ${user.name},`,
          "",
          "Use the link below to reset your Track Leads password (valid for 30 minutes):",
          resetUrl,
          "",
          "If you did not request this, you can safely ignore this email.",
        ].join("\n"),
      });
    }

    await audit({
      action: "PASSWORD_RESET_REQUESTED",
      category: "AUTH",
      actor: { email },
      entity: user ? "User" : undefined,
      entityId: user?.id,
      // Same response either way — but the audit trail records reality.
      details: { userFound: Boolean(user) },
      request: req,
    });

    // Always the same response — never reveals whether the email exists.
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[forgot-password]", error);
    await audit({
      action: "ERROR_FORGOT_PASSWORD",
      category: "ERROR",
      result: "FAILURE",
      actor: attemptedEmail ? { email: attemptedEmail } : null,
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
