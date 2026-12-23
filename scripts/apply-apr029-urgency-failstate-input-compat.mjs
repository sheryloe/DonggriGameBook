import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const target = path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts");
const apply = process.argv.includes("--apply");
const beforeBytes = fs.readFileSync(target);
const beforeSha256 = crypto.createHash("sha256").update(beforeBytes).digest("hex");
const expectedSha256 = "d16812397c5ce5f0dd2a3d4bc03a6309ec71b52b39e5a7632810405ed6e26127";
if (beforeSha256 !== expectedSha256) throw new Error(`frozen SHA drift ${beforeSha256}`);

const source = beforeBytes.toString("utf8");
const before = `  failState?: { reason?: "fail" | "setback" } | null;`;
const after = `  failState?: { reason?: string } | null;`;
const first = source.indexOf(before);
if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error("expected one failState input anchor");
const afterBytes = Buffer.from(`${source.slice(0, first)}${after}${source.slice(first + before.length)}`, "utf8");
const afterSha256 = crypto.createHash("sha256").update(afterBytes).digest("hex");
if (apply) fs.writeFileSync(target, afterBytes);
console.log(JSON.stringify({
  schema: "donggrol.apr029.urgency_failstate_input_compat.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  runtime_reason_is_narrowed_in_deriver: true,
  path: path.relative(root, target).replaceAll(path.sep, "/"),
  before_sha256: beforeSha256,
  after_sha256: afterSha256
}, null, 2));
