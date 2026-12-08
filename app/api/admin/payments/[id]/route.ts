import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit, buildAuditData } from "@/lib/audit";
import { getSession } from "@/lib/auth/session";

const schema = z.object({
  action: z.enum(["approve", "reject"]),
  notes: z.string().max(2000).optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  const { id } = await params;

  try {
    if (!session || session.role !== "ADMIN" || session.status !== "ACTIVE") {
      await audit({
        action: "PAYMENT_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session
          ? { id: session.sub, email: session.email, role: session.role }
          : null,
        entity: "Payment",
        entityId: id,
        paymentId: id,
        details: { reason: session ? "not_admin" : "unauthenticated" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "PAYMENT_REVIEW_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Payment",
        entityId: id,
        paymentId: id,
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const { action, notes } = parsed.data;

    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) {
      await audit({
        action: "PAYMENT_REVIEW_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Payment",
        entityId: id,
        paymentId: id,
        details: { reason: "not_found" },
        request: req,
      });
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }
    if (payment.status === "APPROVED" || payment.status === "REJECTED") {
      await audit({
        action: "PAYMENT_REVIEW_CONFLICT",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Payment",
        entityId: id,
        paymentId: id,
        details: { reason: "already_reviewed", currentStatus: payment.status, attempted: action },
        request: req,
      });
      return NextResponse.json({ error: "alreadyReviewed" }, { status: 409 });
    }
    if (action === "reject" && !notes?.trim()) {
      await audit({
        action: "PAYMENT_REVIEW_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Payment",
        entityId: id,
        paymentId: id,
        details: { reason: "notes_required_for_reject" },
        request: req,
      });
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
          reviewerId: session.sub,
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
      // Audit row is part of the transaction: the decision and its record
      // commit together (or not at all).
      prisma.auditLog.create({
        data: buildAuditData({
          action: approved ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
          category: "PAYMENT",
          actor: { id: session.sub, email: session.email, role: session.role },
          entity: "Payment",
          entityId: id,
          paymentId: id,
          details: {
            transactionRef: payment.transactionRef,
            previousStatus: payment.status,
            notes: notes?.trim() || null,
            activatedUser: approved ? payment.userId : null,
          },
          request: req,
        }),
      }),
      ...(payment.userId
        ? [
            // The user record also changed (status PENDING→ACTIVE/REJECTED)
            prisma.auditLog.create({
              data: buildAuditData({
                action: "USER_STATUS_CHANGED",
                category: "DATA",
                actor: { id: session.sub, email: session.email, role: session.role },
                entity: "User",
                entityId: payment.userId,
                details: {
                  from: "PENDING",
                  to: approved ? "ACTIVE" : "REJECTED",
                  via: "payment_review",
                },
                request: req,
              }),
            }),
          ]
        : []),
    ]);

    return NextResponse.json({ ok: true, status: newStatus });
  } catch (error) {
    console.error("[admin payment]", error);
    await audit({
      action: "ERROR_PAYMENT_REVIEW",
      category: "ERROR",
      result: "FAILURE",
      actor: session
        ? { id: session.sub, email: session.email, role: session.role }
        : null,
      entity: "Payment",
      entityId: id,
      paymentId: id,
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
