import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const targetPath = path.join(root, "scripts", "audit-part1-4-full-campaign-regression.mjs");
const evidencePath = path.join(root, "docs", "ops", "APR029_FULL_CAMPAIGN_AUDIO_CURRENTNESS_APPLY.json");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const original = fs.readFileSync(targetPath, "utf8");
let next = original;
const replaceOnce = (before, after, label) => {
  if (next.includes(after)) return;
  const first = next.indexOf(before);
  if (first < 0 || next.indexOf(before, first + 1) >= 0) throw new Error(`${label} anchor drift`);
  next = next.replace(before, after);
};

replaceOnce(
  "  && recallAssetReport.release_go_allowed === false\n  && audioFileCounts.bgm === 0;",
  "  && recallAssetReport.release_go_allowed === false\n  && audioManifest.human_listening_approved === false\n  && audioManifest.voice_casting_approved === false\n  && audioManifest.release_go_allowed === false;",
  "evidence truth"
);
replaceOnce(
  '{ id: "CAMPAIGN-010", pass: audioBindingPass, detail: `P2-P4 structural fallback coverage ${audioCoverage.filter((entry) => entry.pass).length}/15; present BGM/SFX/TTS=${audioFileCounts.bgm}/${audioFileCounts.sfx}/${audioFileCounts.voice}; production/listening remains a separate release gate` }',
  '{ id: "CAMPAIGN-010", pass: audioBindingPass, detail: `P2-P4 structural fallback coverage ${audioCoverage.filter((entry) => entry.pass).length}/15; present/required BGM=${audioFileCounts.bgm}/24, SFX=${audioFileCounts.sfx}/18, Voice=${audioFileCounts.voice}/40, scene Voice=${audioFileCounts.scene_voice}/12; production/listening remains a separate release gate` }',
  "campaign audio detail"
);
replaceOnce(
  "    present_files: audioFileCounts,\n    p1_bgm_asset_count: p1BgmAudit.asset_count,",
  "    present_files: audioFileCounts,\n    required_files: { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 },\n    p1_bgm_asset_count: p1BgmAudit.asset_count,",
  "report required files"
);

const checks = {
  four_channel_detail: next.includes("present/required BGM=") && next.includes("scene Voice=${audioFileCounts.scene_voice}/12"),
  generated_bgm_no_longer_breaks_truth: !next.includes("audioFileCounts.bgm === 0"),
  human_gate_explicit: next.includes("audioManifest.human_listening_approved === false") && next.includes("audioManifest.release_go_allowed === false"),
  required_files_reported: next.includes("required_files: { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 }")
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 full campaign checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.full_campaign_audio_currentness_apply.v1",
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
