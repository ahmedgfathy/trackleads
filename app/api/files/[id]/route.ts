import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { getSession } from "@/lib/auth/session";

/**
 * Secure receipt download: only admins can view payment screenshots.
 * Receipts live outside public/ so they are never statically served.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getSession();

  try {
    if (!session || session.role !== "ADMIN") {
      await audit({
        action: "RECEIPT_ACCESS_DENIED",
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

    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) {
      await audit({
        action: "RECEIPT_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Payment",
        entityId: id,
        details: { reason: "not_found" },
        request: req,
      });
      return NextResponse.json({ error: "notFound" }, { status: 404 });
    }

    // basename() prevents any path traversal outside the uploads folder
    const filePath = path.join(process.cwd(), "uploads", path.basename(payment.receiptPath));
    const data = await readFile(filePath);
    const type = filePath.endsWith(".png") ? "image/png" : "image/jpeg";

    await audit({
      action: "RECEIPT_VIEWED",
      category: "PAYMENT",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Receipt",
      entityId: payment.id,
      paymentId: payment.id,
      details: { transactionRef: payment.transactionRef, bytes: data.byteLength },
      request: req,
    });

    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `inline; filename="receipt-${payment.transactionRef}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[receipt]", error);
    await audit({
      action: "ERROR_RECEIPT",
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
