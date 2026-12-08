import { randomBytes } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { getSettings } from "@/lib/settings";

const UPLOAD_DIR = path.join(process.cwd(), "uploads");
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

export async function POST(req: Request) {
  try {
    const form = await req.formData();

    const fullName = String(form.get("fullName") ?? "").trim();
    const email = String(form.get("email") ?? "").toLowerCase().trim();
    const phone = String(form.get("phone") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const transactionRef = String(form.get("transactionRef") ?? "").trim();
    const receipt = form.get("receipt");

    if (!fullName || !email || !phone || !password || !transactionRef || !(receipt instanceof File)) {
      return NextResponse.json({ error: "required" }, { status: 400 });
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "email" }, { status: 400 });
    }
    if (!PHONE_RE.test(phone.replace(/[\s-]/g, ""))) {
      return NextResponse.json({ error: "phone" }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ error: "password" }, { status: 400 });
    }
    if (receipt.size > MAX_SIZE) {
      return NextResponse.json({ error: "fileLarge" }, { status: 400 });
    }
    if (!["image/png", "image/jpeg"].includes(receipt.type)) {
      return NextResponse.json({ error: "fileType" }, { status: 400 });
    }

    // Duplicate checks (friendly messages before the DB constraints)
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ error: "emailTaken" }, { status: 409 });
    }
    const existingPayment = await prisma.payment.findUnique({
      where: { transactionRef },
    });
    if (existingPayment) {
      return NextResponse.json({ error: "duplicate" }, { status: 409 });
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

    await prisma.payment.create({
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

    return NextResponse.json({ ok: true, ref: transactionRef });
  } catch (error) {
    console.error("[subscribe]", error);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
