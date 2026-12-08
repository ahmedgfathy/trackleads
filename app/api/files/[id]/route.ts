import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

/**
 * Secure receipt download: only admins can view payment screenshots.
 * Receipts live outside public/ so they are never statically served.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const { id } = await params;
    const payment = await prisma.payment.findUnique({ where: { id } });
    if (!payment) return NextResponse.json({ error: "notFound" }, { status: 404 });

    // basename() prevents any path traversal outside the uploads folder
    const filePath = path.join(process.cwd(), "uploads", path.basename(payment.receiptPath));
    const data = await readFile(filePath);
    const type = filePath.endsWith(".png") ? "image/png" : "image/jpeg";

    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `inline; filename="receipt-${payment.transactionRef}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("[receipt]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
