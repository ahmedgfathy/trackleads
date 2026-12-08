/* Verify every t("...") key used in source exists in both dictionaries.
   Usage: node scripts/check-i18n.js */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const en = JSON.parse(fs.readFileSync(path.join(ROOT, "messages", "en.json"), "utf8"));
const ar = JSON.parse(fs.readFileSync(path.join(ROOT, "messages", "ar.json"), "utf8"));

function lookup(obj, key) {
  return key.split(".").reduce((cur, part) => {
    if (cur && typeof cur === "object" && part in cur) return cur[part];
    return undefined;
  }, obj);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = [
  ...walk(path.join(ROOT, "app")),
  ...walk(path.join(ROOT, "components")),
  ...walk(path.join(ROOT, "lib")),
];

const used = new Map(); // key -> files
for (const file of files) {
  const src = fs.readFileSync(file, "utf8");
  for (const match of src.matchAll(/\bt\(\s*"([A-Za-z0-9_.]+)"/g)) {
    const key = match[1];
    if (!used.has(key)) used.set(key, []);
    used.get(key).push(path.relative(ROOT, file));
  }
}

const missingEn = [];
const missingAr = [];
for (const [key, where] of used) {
  if (typeof lookup(en, key) !== "string") missingEn.push(`${key}  (${where[0]})`);
  if (typeof lookup(ar, key) !== "string") missingAr.push(`${key}  (${where[0]})`);
}

// Reverse: keys defined but never used (informational)
function flatten(obj, prefix = "", out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object") flatten(v, key, out);
    else out.push(key);
  }
  return out;
}
const unused = flatten(en).filter((k) => !used.has(k));

console.log(`t() keys in use: ${used.size}`);
console.log(`missing in en.json: ${missingEn.length}${missingEn.length ? "\n  " + missingEn.join("\n  ") : ""}`);
console.log(`missing in ar.json: ${missingAr.length}${missingAr.length ? "\n  " + missingAr.join("\n  ") : ""}`);
console.log(`defined but unused: ${unused.length}${unused.length ? "\n  " + unused.join("\n  ") : ""}`);
process.exit(missingEn.length || missingAr.length ? 1 : 0);
