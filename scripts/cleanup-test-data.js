/* Dev helper: remove journey-test data (test users, payments, logs, receipts). */
const fs = require("fs");
const path = require("path");

try {
  const env = fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8");
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    if (!process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // rely on process environment
}

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

const TEST_EMAILS = ["test@example.com", "reject@example.com", "dup@example.com"];

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { in: TEST_EMAILS } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);

  const payments = await prisma.payment.findMany({
    where: { transactionRef: { startsWith: "IGTEST" } },
    select: { id: true, receiptPath: true },
  });
  const paymentIds = payments.map((p) => p.id);

  await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.passwordReset.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.auditLog.deleteMany({ where: { paymentId: { in: paymentIds } } });
  await prisma.payment.deleteMany({ where: { id: { in: paymentIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });

  // Remove test receipts from disk
  for (const payment of payments) {
    try {
      fs.unlinkSync(path.join(__dirname, "..", "uploads", path.basename(payment.receiptPath)));
    } catch {
      // already gone
    }
  }

  console.log(
    `✓ cleaned: ${users.length} users, ${payments.length} payments (+ receipts, notifications, audit logs)`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
