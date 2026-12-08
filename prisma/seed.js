/* Seed: admin account + default subscription settings. Run: npm run db:seed */
const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

// Minimal .env loader (plain node does not load .env automatically)
try {
  const envPath = path.join(__dirname, "..", ".env");
  const env = fs.readFileSync(envPath, "utf8");
  for (const line of env.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2];
    if (!process.env[key]) {
      process.env[key] = value.replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // .env not found — rely on process environment
}

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "admin@trackleads.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Administrator",
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  const defaults = [
    { key: "instapay_destination", value: "REPLACE_WITH_OFFICIAL_INSTAPAY_ID" },
    { key: "price_amount", value: "299" },
    { key: "price_currency", value: "EGP" },
  ];
  for (const setting of defaults) {
    await prisma.setting.upsert({
      where: { key: setting.key },
      update: {},
      create: setting,
    });
  }

  // Lead dropdown master data (system values are idempotently re-seeded)
  const statuses = [
    { key: "NEW", labelEn: "New", labelAr: "جديد", color: "blue", sortOrder: 10 },
    { key: "CONTACTED", labelEn: "Contacted", labelAr: "تم التواصل", color: "sky", sortOrder: 20 },
    { key: "QUALIFIED", labelEn: "Qualified", labelAr: "مؤهل", color: "violet", sortOrder: 30 },
    { key: "PROPOSAL", labelEn: "Proposal", labelAr: "عرض سعر", color: "amber", sortOrder: 40 },
    { key: "WON", labelEn: "Won", labelAr: "مكسوب", color: "emerald", sortOrder: 50 },
    { key: "LOST", labelEn: "Lost", labelAr: "مفقود", color: "red", sortOrder: 60 },
  ];
  for (const s of statuses) {
    await prisma.leadStatus.upsert({
      where: { key: s.key },
      update: {},
      create: { ...s, system: true },
    });
  }

  const sources = [
    { key: "manual", labelEn: "Manual", labelAr: "يدوي", sortOrder: 10 },
    { key: "website", labelEn: "Website", labelAr: "الموقع", sortOrder: 20 },
    { key: "referral", labelEn: "Referral", labelAr: "ترشيح", sortOrder: 30 },
    { key: "social", labelEn: "Social", labelAr: "سوشيال ميديا", sortOrder: 40 },
    { key: "ads", labelEn: "Ads", labelAr: "إعلانات", sortOrder: 50 },
  ];
  for (const s of sources) {
    await prisma.leadSource.upsert({
      where: { key: s.key },
      update: {},
      create: { ...s, system: true },
    });
  }

  console.log(`✓ Admin seeded: ${email} (password from ADMIN_PASSWORD env)`);
  console.log(`✓ Default subscription settings seeded`);
  console.log(`✓ Lead dropdown master data seeded (${statuses.length} statuses, ${sources.length} sources)`);
  console.log(`  Admin user id: ${admin.id}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
