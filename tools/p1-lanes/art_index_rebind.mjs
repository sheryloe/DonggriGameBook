// Fixes the immutable media index rows (bytes + sha256 + totals) for image files that were overwritten in place.
// Usage: node tools/p1-lanes/art_index_rebind.mjs /generated/images/a.webp [/generated/images/b.webp ...]
// Rows are matched by runtime_path; a path with no row is an error (new files need a binding lane, not a drop-in).
import fs from "node:fs";
import crypto from "node:crypto";

const indexPath = "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";
const raw = fs.readFileSync(indexPath, "utf8");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const idx = JSON.parse(raw);
const changed = [];
for (const runtimePath of process.argv.slice(2)) {
  const row = idx.rows.find((r) => r.runtime_path === runtimePath);
  if (!row) throw new Error(`no index row for ${runtimePath}`);
  const buf = fs.readFileSync("public" + runtimePath);
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
  if (row.sha256 !== sha256 || row.bytes !== buf.length) {
    changed.push({ runtimePath, bytes: [row.bytes, buf.length], sha256: [row.sha256.slice(0, 12), sha256.slice(0, 12)] });
    row.sha256 = sha256;
    row.bytes = buf.length;
  }
}
idx.files = idx.rows.length;
idx.bytes = idx.rows.reduce((s, r) => s + r.bytes, 0);
let text = JSON.stringify(idx, null, 2) + "\n";
if (eol === "\r\n") text = text.replace(/\n/g, "\r\n");
fs.writeFileSync(indexPath, text);
console.log(JSON.stringify({ changed, rows: idx.rows.length, bytes: idx.bytes }, null, 1));
