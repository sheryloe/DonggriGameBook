import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "scripts", "run-apr029-toss-evidence-build.bat");
const expectedSha256 = "beb3fcbc8fda2edb152a5535feb61d49e8f7c1a703c0b2da6e8786e3e8b6b69f";
const apply = process.argv.includes("--apply");
const check = process.argv.includes("--check");
if (apply === check) throw new Error("Specify exactly one of --check or --apply");

const before = fs.readFileSync(target);
const beforeSha256 = crypto.createHash("sha256").update(before).digest("hex");
if (beforeSha256 !== expectedSha256) throw new Error(`source_sha_drift:${beforeSha256}`);
if (before.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))) throw new Error("bat_bom_forbidden");
const source = before.toString("utf8");
if (source.includes("\r\n") || !source.includes("\n")) throw new Error("unexpected_bat_line_endings");
const after = Buffer.from(source.replaceAll("\n", "\r\n"), "utf8");
const afterSha256 = crypto.createHash("sha256").update(after).digest("hex");
if (apply) fs.writeFileSync(target, after);
console.log(JSON.stringify({
  schema: "donggrol.apr029_bat_format.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  path: target,
  before_bytes: before.byteLength,
  before_sha256: beforeSha256,
  after_bytes: after.byteLength,
  after_sha256: afterSha256,
  utf8_bom: false,
  line_endings: "CRLF"
}, null, 2));
