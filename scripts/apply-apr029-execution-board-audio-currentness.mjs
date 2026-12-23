import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const targetPath = path.join(root, "scripts", "audit-part1-4-master-execution.mjs");
const evidencePath = path.join(root, "docs", "ops", "APR029_EXECUTION_BOARD_AUDIO_CURRENTNESS_APPLY.json");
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
  "const expectedBgmByPart = { P2: 4, P3: 4, P4: 10 };",
  "const expectedBgmByPart = { P2: 7, P3: 5, P4: 12 };\nconst expectedVoiceByPart = { P2: 24, P3: 11, P4: 17 };\nconst expectedSfxByPart = { P2: 4, P3: 4, P4: 10 };",
  "part audio counts"
);
replaceOnce(
  `  const runtimeAudioComplete =
    sources.audio_runtime.present_files?.bgm === 18 &&
    sources.audio_runtime.present_files?.sfx === 18 &&
    sources.audio_runtime.present_files?.voice === 18;`,
  `  const runtimeAudioComplete = ["bgm", "sfx", "voice", "scene_voice"].every(
    (channel) => sources.audio_runtime.present_files?.[channel] === sources.audio_runtime.required_files?.[channel]
  );`,
  "part runtime completeness"
);
replaceOnce(
  'action: isP1 ? "Keep all eight bound P1 BGM files technically valid." : `Import and bind ${expectedBgmByPart[partId]} Part-specific BGM files while preserving 18/18 SFX and TTS candidates.`',
  'action: isP1 ? "Keep all eight bound P1 BGM files technically valid." : `Import and bind ${expectedBgmByPart[partId]} Part-specific BGM, ${expectedSfxByPart[partId]} SFX, and ${expectedVoiceByPart[partId]} Voice deliverables without treating generation as listening proof.`',
  "part action"
);
replaceOnce(
  `  const stage3Complete =
    stage2Complete &&
    p1BgmContextReady &&
    sources.audio_runtime.present_files?.bgm === 18 &&
    sources.audio_runtime.present_files?.sfx === 18 &&
    sources.audio_runtime.present_files?.voice === 18;`,
  `  const stage3Complete =
    stage2Complete &&
    p1BgmContextReady &&
    ["bgm", "sfx", "voice", "scene_voice"].every(
      (channel) => sources.audio_runtime.present_files?.[channel] === sources.audio_runtime.required_files?.[channel]
    );`,
  "stage3 completeness"
);
replaceOnce(
  'evidence: `P1 BGM context=${p1BgmContextReady}; P2-P4 BGM=${sources.audio_runtime.present_files?.bgm ?? 0}/18, SFX=${sources.audio_runtime.present_files?.sfx ?? 0}/18, TTS=${sources.audio_runtime.present_files?.voice ?? 0}/18`',
  'evidence: `P1 BGM context=${p1BgmContextReady}; P2-P4 BGM=${sources.audio_runtime.present_files?.bgm ?? 0}/${sources.audio_runtime.required_files?.bgm ?? 24}, SFX=${sources.audio_runtime.present_files?.sfx ?? 0}/${sources.audio_runtime.required_files?.sfx ?? 18}, Voice=${sources.audio_runtime.present_files?.voice ?? 0}/${sources.audio_runtime.required_files?.voice ?? 40}, scene Voice=${sources.audio_runtime.present_files?.scene_voice ?? 0}/${sources.audio_runtime.required_files?.scene_voice ?? 12}`',
  "stage3 evidence"
);
replaceOnce(
  '"P2-P4: generate the exact 18 Gemini BGM filenames, then run the guarded import dry-run before any apply."',
  '"P2-P4: generate the exact 24 BGM filenames (P2 7 / P3 5 / P4 12), then run the guarded import dry-run before any apply."',
  "next action"
);

const checks = {
  part_bgm_7_5_12: next.includes("{ P2: 7, P3: 5, P4: 12 }"),
  part_voice_24_11_17: next.includes("{ P2: 24, P3: 11, P4: 17 }"),
  four_channel_completion: next.match(/\["bgm", "sfx", "voice", "scene_voice"\]/g)?.length === 2,
  stage_evidence_dynamic: next.includes("required_files?.bgm ?? 24") && next.includes("required_files?.scene_voice ?? 12"),
  old_18_bgm_removed: !next.includes("exact 18 Gemini BGM") && !next.includes("BGM=${sources.audio_runtime.present_files?.bgm ?? 0}/18")
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 execution board checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.execution_board_audio_currentness_apply.v1",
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
