import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const auditPath = path.join(root, "scripts", "audit-part2-4-accountable-evidence-v2.mjs");
const evidencePath = path.join(root, "docs", "ops", "APR029_ACCOUNTABLE_VISUAL_COUNTS_APPLY.json");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const original = fs.readFileSync(auditPath, "utf8");
let next = original;

const replacements = [
  [
    'P2: { audio: 35, bgm: 7, sfx: 4, voice: 12, scene_voice: 12, visual: 26, inherited: 0 }',
    'P2: { audio: 35, bgm: 7, sfx: 4, voice: 12, scene_voice: 12, visual: 29, inherited: 0 }'
  ],
  [
    'detail: "audio 94=P2 35/P3 20/P4 39 and visual 109=P2 26/P3 38/P4 45"',
    'detail: "audio 94=P2 35/P3 20/P4 39 and visual 112=P2 29/P3 38/P4 45, including three APR-027 CH10 route results"'
  ]
];
for (const [before, after] of replacements) {
  if (next.includes(after)) continue;
  const first = next.indexOf(before);
  if (first < 0 || next.indexOf(before, first + 1) >= 0) throw new Error(`accountable audit anchor drift: ${before}`);
  next = next.replace(before, after);
}

const checks = {
  p2_visual_count_29: next.includes("visual: 29, inherited: 0"),
  total_visual_count_112: next.includes("visual 112=P2 29/P3 38/P4 45"),
  audio_contract_unchanged: next.includes("audio 94=P2 35/P3 20/P4 39"),
  release_guards_unchanged: next.includes("kit.release_go_allowed === false")
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 accountable count checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.accountable_visual_counts_apply.v1",
  mode: apply ? "apply" : "plan",
  pass,
  before_sha256: sha256(original),
  after_sha256: sha256(next),
  checks,
  human_evidence_created: false,
  release_go_allowed: false
};
if (apply) {
  fs.writeFileSync(auditPath, next, "utf8");
  fs.writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(evidence, null, 2));
