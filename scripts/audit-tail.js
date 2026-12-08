/* Print the latest audit-trail entries. Usage: node scripts/audit-tail.js [count] */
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
const count = Math.max(1, Math.min(200, Number.parseInt(process.argv[2] ?? "20", 10) || 20));

new PrismaClient()
  .auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: count,
  })
  .then((rows) => {
    if (rows.length === 0) {
      console.log("(audit trail is empty)");
      return;
    }
    for (const row of rows) {
      const time = row.createdAt.toISOString().replace("T", " ").slice(0, 19);
      const actor = row.actorEmail ?? "-";
      const entity = row.entity ? `${row.entity}${row.entityId ? `#${row.entityId.slice(0, 8)}` : ""}` : "-";
      console.log(
        `${time} | ${row.result.padEnd(7)} | ${row.category.padEnd(13)} | ${row.action.padEnd(28)} | ${actor.padEnd(28)} | ${entity} | ${row.ip ?? "-"}`,
      );
      if (row.details) console.log(`${" ".repeat(11)}details: ${row.details.slice(0, 300)}`);
    }
    console.log(`\n${rows.length} entr${rows.length === 1 ? "y" : "ies"} (newest first)`);
    process.exit(0);
  })
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
