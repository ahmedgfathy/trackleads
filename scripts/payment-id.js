/* Dev helper: print a payment id by transaction ref. Usage: node scripts/payment-id.js IGTEST001 */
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
const ref = process.argv[2];

new PrismaClient()
  .payment.findUnique({ where: { transactionRef: ref } })
  .then((payment) => {
    console.log(payment ? payment.id : "NOTFOUND");
    process.exit(0);
  })
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
