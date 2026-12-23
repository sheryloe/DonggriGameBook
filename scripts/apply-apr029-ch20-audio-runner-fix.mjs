import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "package.json");
const expectedSourceSha256 = "3d9359113103db6775ba055b22ec5b940e5e590511280e42268baf6836c1617b";
const apply = process.argv.includes("--apply");
const before = "node scripts/test-ch20-ending-audio-determinism.mjs && node scripts/test-runtime-audio-approval-gate.mjs";
const after = "node scripts/test-ch20-ending-audio-determinism.mjs && npx tsx scripts/test-runtime-audio-approval-gate.mjs";

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const raw = fs.readFileSync(target, "utf8");
const sourceSha256 = hash(raw);
if (sourceSha256 !== expectedSourceSha256) {
  throw new Error(`package.json SHA drift expected ${expectedSourceSha256}, received ${sourceSha256}`);
}
const count = raw.split(before).length - 1;
if (count !== 1) throw new Error(`expected one CH20 audio command, received ${count}`);
const output = raw.replace(before, after);
JSON.parse(output);
const outputSha256 = hash(output);
if (apply) fs.writeFileSync(target, output, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.apr029.command_runner_fix.v1",
  target: "package.json",
  script: "qa:apr029:ch20-ending-audio",
  runner: "tsx",
  source_sha256: sourceSha256,
  output_sha256: outputSha256,
  applied: apply,
}, null, 2));
