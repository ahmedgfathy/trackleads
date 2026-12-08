import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hashPassword } from "@/lib/auth/password";
import { getSettings } from "@/lib/settings";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

type Failure = { reason: string; error: string; status: number };

function failure(f: Failure) {
  return NextResponse.json({ error: f.error }, { status: f.status });
}

export async function POST(req: Request) {
  let context: Record<string, unknown> = {};

  try {
    const form = await req.formData();

    const fullName = String(form.get("fullName") ?? "").trim();
    const email = String(form.get("email") ?? "").toLowerCase().trim();
    const phone = String(form.get("phone") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const transactionRef = String(form.get("transactionRef") ?? "").trim();
    const receipt = form.get("receipt");
    context = { email, transactionRef };

    if (!fullName || !email || !phone || !password || !transactionRef || !(receipt instanceof File)) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        details: { reason: "missing_fields" },
        request: req,
      });
      return failure({ reason: "missing_fields", error: "required", status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        details: { reason: "bad_email" },
        request: req,
      });
      return failure({ reason: "bad_email", error: "email", status: 400 });
    }
    if (!PHONE_RE.test(phone.replace(/[\s-]/g, ""))) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        details: { reason: "bad_phone" },
        request: req,
      });
      return failure({ reason: "bad_phone", error: "phone", status: 400 });
    }
    if (password.length < 8) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        details: { reason: "weak_password" },
        request: req,
      });
      return failure({ reason: "weak_password", error: "password", status: 400 });
    }
    if (receipt.size > MAX_SIZE) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        details: { reason: "file_too_large", bytes: receipt.size },
        request: req,
      });
      return failure({ reason: "file_too_large", error: "fileLarge", status: 400 });
    }
    if (!["image/png", "image/jpeg"].includes(receipt.type)) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        details: { reason: "bad_file_type", mimeType: receipt.type },
        request: req,
      });
      return failure({ reason: "bad_file_type", error: "fileType", status: 400 });
    }

    // Duplicate checks (friendly messages before the DB constraints)
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      await audit({
        action: "PAYMENT_SUBMIT_FAILED",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        entity: "User",
        entityId: existingUser.id,
        details: { reason: "duplicate_email", transactionRef },
        request: req,
      });
      return failure({ reason: "duplicate_email", error: "emailTaken", status: 409 });
    }
    const existingPayment = await prisma.payment.findUnique({
      where: { transactionRef },
    });
    if (existingPayment) {
      await audit({
        action: "PAYMENT_SUBMIT_DUPLICATE",
        category: "PAYMENT",
        result: "FAILURE",
        actor: { email },
        entity: "Payment",
        entityId: existingPayment.id,
        paymentId: existingPayment.id,
        details: { reason: "duplicate_transaction_ref", transactionRef },
        request: req,
      });
      return failure({ reason: "duplicate_transaction_ref", error: "duplicate", status: 409 });
    }

    // Persist the receipt outside public/ — served only through an authenticated route
    await mkdir(UPLOAD_DIR, { recursive: true });
    const ext = receipt.type === "image/png" ? "png" : "jpg";
    const fileName = `${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
    await writeFile(path.join(UPLOAD_DIR, fileName), Buffer.from(await receipt.arrayBuffer()));

    const passwordHash = await hashPassword(password);
    const settings = await getSettings();

    const user = await prisma.user.create({
      data: { email, name: fullName, phone, passwordHash, role: "USER", status: "PENDING" },
    });

    const payment = await prisma.payment.create({
      data: {
        fullName,
        email,
        phone,
        transactionRef,
        receiptPath: fileName,
        amount: `${settings.amount} ${settings.currency}`,
        status: "PENDING",
        userId: user.id,
      },
    });

    await audit({
      action: "PAYMENT_SUBMITTED",
      category: "PAYMENT",
      actor: { id: user.id, email, role: "USER" },
      entity: "Payment",
      entityId: payment.id,
      paymentId: payment.id,
      details: {
        transactionRef,
        amount: payment.amount,
        userId: user.id,
        note: "user created with status PENDING — awaiting admin verification",
      },
      request: req,
    });
    await audit({
      action: "USER_CREATED",
      category: "DATA",
      actor: { id: user.id, email, role: "USER" },
      entity: "User",
      entityId: user.id,
      details: { status: "PENDING", via: "payment_submission" },
      request: req,
    });

    return NextResponse.json({ ok: true, ref: transactionRef });
  } catch (error) {
    console.error("[subscribe]", error);
    await audit({
      action: "ERROR_SUBSCRIBE",
      category: "ERROR",
      result: "FAILURE",
      details: { ...context, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
