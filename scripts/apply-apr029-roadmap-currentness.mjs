import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const targetPath = path.join(root, "scripts", "write-part1-4-detailed-roadmap.mjs");
const evidencePath = path.join(root, "docs", "ops", "APR029_ROADMAP_CURRENTNESS_APPLY.json");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const original = fs.readFileSync(targetPath, "utf8");
let next = original;
const replacements = [
  ["Create the exact five files from the existing batch prompts and dry-run the importer.", "Create the exact seven files from the existing batch prompts and dry-run the importer."],
  ["Generate five missing BGM files now; review existing SFX/Voice before regenerating rejected candidates.", "Generate seven missing BGM files now; review existing SFX/Voice before regenerating rejected candidates."],
  [
    '    audio_human_listening_proven: audioRuntime.human_listening_proven === true,\n    production_action: "Generate the exact 24 missing BGM filenames and the remaining 34 Voice anchors; listen before scoring. Preserve the 18 technical SFX unless an accountable human reject requires regeneration."',
    '    audio_human_listening_proven: audioRuntime.human_listening_proven === true,\n    total_voice_deliverables_required: 66,\n    voice_anchors_required: 54,\n    supplemental_scene_voice_required: 12,\n    current_voice_deliverables_present: 6,\n    remaining_voice_deliverables: 60,\n    production_action: "Generate the exact 24 missing BGM filenames and the remaining 60 Voice deliverables in the guarded order P4 11 -> P3 11 -> P2 24 -> P1 14; listen before scoring. Preserve the 18 technical SFX unless an accountable human reject requires regeneration."'
  ]
];
for (const [before, after] of replacements) {
  if (next.includes(after)) continue;
  const first = next.indexOf(before);
  if (first < 0 || next.indexOf(before, first + 1) >= 0) throw new Error(`roadmap anchor drift: ${before}`);
  next = next.replace(before, after);
}
const checks = {
  p2_bgm_seven_consistent: next.includes("exact seven files") && next.includes("Generate seven missing BGM files now"),
  voice_contract_66_total: next.includes("total_voice_deliverables_required: 66") && next.includes("voice_anchors_required: 54") && next.includes("supplemental_scene_voice_required: 12"),
  voice_remaining_60: next.includes("remaining_voice_deliverables: 60") && next.includes("remaining 60 Voice deliverables"),
  old_voice_remaining_removed: !next.includes("remaining 34 Voice anchors")
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 roadmap checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.roadmap_currentness_apply.v1",
  mode: apply ? "apply" : "plan",
  pass,
  before_sha256: sha256(original),
  after_sha256: sha256(next),
  checks,
  human_evidence_created: false,
  release_go_allowed: false
};
if (apply) {
  fs.writeFileSync(targetPath, next, "utf8");
  fs.writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(evidence, null, 2));
