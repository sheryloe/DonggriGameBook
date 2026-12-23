import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "package.json");
const expectedSourceSha256 = "472a51c51e6a8807539ee574dcd8afe999f8c2b524ea37cacd9fed9a0feb0c02";
const apply = process.argv.includes("--apply");

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const raw = fs.readFileSync(target, "utf8");
const sourceSha256 = hash(raw);
if (sourceSha256 !== expectedSourceSha256) {
  throw new Error(`package.json SHA drift expected ${expectedSourceSha256}, received ${sourceSha256}`);
}
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const pkg = JSON.parse(raw);
const additions = {
  "qa:apr029:narrative-urgency": "npx tsx scripts/test-apr029-narrative-urgency.ts && node scripts/audit-apr029-defeat-lifetime-v5.mjs && node scripts/audit-apr029-p3-entry-initialization-gate-v4.mjs",
  "qa:apr029:urgency-gameplay-state": "node scripts/audit-apr029-urgency-gameplay-state-v2.mjs && node scripts/audit-apr029-urgency-gameplay-state-v2.mjs --self-test",
  "qa:apr029:p1-consequence-readback": "node scripts/audit-apr029-p1-consequence-readback-v2.mjs && node scripts/audit-apr029-p1-extraction-outcome-copy-v4.mjs && npx tsx scripts/test-apr029-p1-readback-runtime.tsx",
  "qa:apr029:ch20-ending-audio": "node scripts/test-ch20-ending-audio-determinism.mjs && node scripts/test-runtime-audio-approval-gate.mjs",
  "qa:apr029:release-score-authority": "node scripts/self-test-part2-4-release-score-promotion.mjs",
  "qa:apr029:bgm-contract:part2-4": "node --check scripts/import-part2-4-bgm-candidates.mjs && node --check scripts/harden-wave12-media-contracts.mjs && node --check scripts/audit-wave11-media-contracts.mjs && node scripts/import-part2-4-bgm-candidates.mjs --self-test-path-escape && node scripts/import-part2-4-bgm-candidates.mjs --self-test-false-go && node scripts/import-part2-4-bgm-candidates.mjs --self-test-count-drift && node scripts/import-part2-4-bgm-candidates.mjs --self-test-target-different-hash && node scripts/import-part2-4-bgm-candidates.mjs --self-test-filename-case-drift && node scripts/import-part2-4-bgm-candidates.mjs --self-test-manifest-promotion && node scripts/import-part2-4-bgm-candidates.mjs --self-test-manifest-approval-leak && node scripts/harden-wave12-media-contracts.mjs --self-test-preserve-generated-bgm && node scripts/harden-wave12-media-contracts.mjs --self-test-reject-generated-bgm-drift && node scripts/harden-wave12-media-contracts.mjs --check && node scripts/audit-wave11-media-contracts.mjs && node scripts/audit-wave11-media-contracts.mjs --self-test-partial-generated-bgm",
  "qa:apr029:toss-evidence-build-readiness": "node scripts/write-apr029-toss-evidence-build-contract.mjs --no-write",
  "qa:apr029:toss-evidence-build-contract": "node scripts/audit-apr029-toss-evidence-build-contract.mjs --no-write",
  "qa:apr029:toss-evidence-build-contract-negative": "node scripts/audit-apr029-toss-evidence-build-contract.mjs --self-test-target-tree-same-size --no-write && node scripts/audit-apr029-toss-evidence-build-contract.mjs --self-test-source-projection --no-write && node scripts/bind-apr029-toss-evidence-build.mjs --self-test-all",
};

for (const key of Object.keys(additions)) {
  if (Object.prototype.hasOwnProperty.call(pkg.scripts, key)) throw new Error(`script already exists: ${key}`);
}
Object.assign(pkg.scripts, additions);

function appendUnique(scriptName, additionsToAppend) {
  const current = pkg.scripts[scriptName];
  if (typeof current !== "string" || current.length === 0) throw new Error(`missing aggregate script: ${scriptName}`);
  for (const item of additionsToAppend) {
    if (current.includes(`npm run ${item}`)) throw new Error(`${scriptName} already includes ${item}`);
  }
  pkg.scripts[scriptName] = `${current} && ${additionsToAppend.map((item) => `npm run ${item}`).join(" && ")}`;
}

const technicalGates = [
  "qa:apr029:narrative-urgency",
  "qa:apr029:urgency-gameplay-state",
  "qa:apr029:p1-consequence-readback",
  "qa:apr029:ch20-ending-audio",
  "qa:apr029:release-score-authority",
  "qa:apr029:bgm-contract:part2-4",
  "qa:apr029:toss-evidence-build-readiness",
  "qa:apr029:toss-evidence-build-contract-negative",
];
appendUnique("qa:wave12:read-only", technicalGates);
appendUnique("qa:toss-first:automatic", [...technicalGates, "qa:apr029:toss-evidence-build-contract"]);

const normalized = `${JSON.stringify(pkg, null, 2)}\n`;
const output = eol === "\r\n" ? normalized.replaceAll("\n", "\r\n") : normalized;
const reparsed = JSON.parse(output);
for (const [key, value] of Object.entries(additions)) {
  if (reparsed.scripts[key] !== value) throw new Error(`round-trip mismatch: ${key}`);
}
const outputSha256 = hash(output);
if (apply) fs.writeFileSync(target, output, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.apr029.package_qa_integration.v1",
  target: "package.json",
  scripts_added: Object.keys(additions),
  aggregates_updated: ["qa:wave12:read-only", "qa:toss-first:automatic"],
  source_sha256: sourceSha256,
  output_sha256: outputSha256,
  applied: apply,
}, null, 2));
