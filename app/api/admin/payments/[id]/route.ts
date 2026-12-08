import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

const schema = z.object({
  action: z.enum(["approve", "reject"]),
  notes: z.string().max(2000).optional(),
});

async function requireAdmin() {
  const session = await getSession();
  if (!session || session.role !== "ADMIN" || session.status !== "ACTIVE") return null;
  return session;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const { action, notes } = parsed.data;

    const { id } = await params;
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) return NextResponse.json({ error: "notFound" }, { status: 404 });
    if (payment.status === "APPROVED" || payment.status === "REJECTED") {
      return NextResponse.json({ error: "alreadyReviewed" }, { status: 409 });
    }
    if (action === "reject" && !notes?.trim()) {
      return NextResponse.json({ error: "notesRequired" }, { status: 400 });
    }

    const approved = action === "approve";
    const now = new Date();
    const newStatus = approved ? "APPROVED" : "REJECTED";

    await prisma.$transaction([
      prisma.payment.update({
        where: { id },
        data: {
          status: newStatus,
          adminNotes: notes?.trim() || payment.adminNotes,
          reviewerId: admin.sub,
          reviewedAt: now,
        },
      }),
      ...(payment.userId
        ? [
            prisma.user.update({
              where: { id: payment.userId },
              data: approved
                ? { status: "ACTIVE", activatedAt: now }
                : { status: "REJECTED" },
            }),
            prisma.notification.create({
              data: {
                userId: payment.userId,
                type: approved ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
                titleEn: approved ? "Payment Approved" : "Payment Rejected",
                titleAr: approved ? "تم قبول الدفع" : "تم رفض الدفع",
                bodyEn: approved
                  ? "Your Track Leads account has been successfully activated. Welcome aboard!"
                  : "Your payment could not be verified. Please contact support.",
                bodyAr: approved
                  ? "تم تفعيل حسابك على Track Leads بنجاح. أهلاً بك معنا!"
                  : "تعذّر التحقق من عملية الدفع. يرجى التواصل مع الدعم الفني.",
              },
            }),
          ]
        : []),
      prisma.auditLog.create({
        data: {
          action: approved ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
          adminId: admin.sub,
          paymentId: id,
          details: notes?.trim() || null,
        },
      }),
    ]);

    return NextResponse.json({ ok: true, status: newStatus });
  } catch (error) {
    console.error("[admin payment]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
