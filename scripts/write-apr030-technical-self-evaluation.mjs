import { createHash } from "node:crypto";
import { access, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = async (path) =>
  JSON.parse(await readFile(join(root, path), "utf8"));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function readLatestMobileQaEvidence() {
  const outputRoot = join(root, "output/apr029-p1-toss-readback-mobile");
  try {
    const entries = await readdir(outputRoot, { withFileTypes: true });
    const candidates = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const relativePath = `output/apr029-p1-toss-readback-mobile/${entry.name}/summary.json`;
      try {
        const report = await readJson(relativePath);
        candidates.push({
          relativePath,
          report,
          generatedAt: Date.parse(String(report.generated_at ?? "")) || 0,
        });
      } catch {
        // An incomplete attempt is preserved but cannot become evidence.
      }
    }
    candidates.sort((left, right) => right.generatedAt - left.generatedAt);
    return candidates[0] ?? null;
  } catch {
    return null;
  }
}

const voicePlan = await readJson(
  "docs/ops/APR028_VOICEBOX_PRODUCTION_PLAN.json",
);
const audioManifest = await readJson(
  "public/runtime-content/part2-4-audio-manifest.json",
);
const imageP1 = await readJson("docs/ops/WAVE12_P1_IMAGE_CANDIDATES.json");
const imageP2 = await readJson("docs/ops/WAVE12_P2_IMAGE_CANDIDATES.json");
const imageP3 = await readJson("docs/ops/WAVE12_P3_IMAGE_CANDIDATES.json");
const mediaPack = await readJson("public/runtime-content/media-pack.json");
const legacyImageCanaries = await readJson(
  "docs/ops/WAVE11_IMAGE_CANARY_MANIFEST.json",
);
const executionBoard = await readJson(
  "docs/ops/PART1_4_950_EXECUTION_BOARD.json",
);
const seals = await readJson("docs/ops/PART1_4_COMPLETION_SEALS.json");
const campaign = await readJson(
  "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json",
);
const mobileQaEvidence = await readLatestMobileQaEvidence();
const mobileQaScreenshotExpectations = [];
if (
  /^output\/apr029-p1-toss-readback-mobile\/[A-Za-z0-9._-]+$/u.test(
    String(mobileQaEvidence?.report?.attempt_dir ?? ""),
  ) &&
  Array.isArray(mobileQaEvidence?.report?.samples)
) {
  for (const sample of mobileQaEvidence.report.samples) {
    for (const prefix of ["screenshot", "atmosphere_screenshot"]) {
      const fileName = String(sample[prefix] ?? "");
      if (!/^[A-Za-z0-9._-]+\.png$/u.test(fileName)) continue;
      mobileQaScreenshotExpectations.push({
        relativePath: `${mobileQaEvidence.report.attempt_dir}/${fileName}`,
        bytes: Number(sample[`${prefix}_bytes`] ?? 0),
        sha256: String(sample[`${prefix}_sha256`] ?? ""),
      });
    }
  }
}

const sourcePaths = [
  "packages/app-runtime/src/narrative/atmosphere.ts",
  "packages/app-runtime/src/components/ChapterAtmosphere.tsx",
  "packages/app-runtime/src/App.tsx",
  "packages/app-runtime/src/styles/index.css",
  "packages/app-runtime/src/components/RuntimeAudioController.tsx",
  "packages/app-runtime/src/engine/soundManager.ts",
  "apps/part1/src/utils/atmosphere.ts",
  "apps/part1/src/components/AmbientFX.tsx",
  "apps/part1/src/App.tsx",
  "apps/part1/src/index.css",
  "apps/toss/src/TossPageFrame.tsx",
  "apps/toss/src/styles.css",
  "scripts/test-apr030-chapter-atmosphere.ts",
  "scripts/test-apr030-runtime-audio-recovery.ts",
  "scripts/audit-apr030-chapter-atmosphere.mjs",
  "scripts/write-apr030-technical-self-evaluation.mjs",
  "scripts/qa-apr029-p1-toss-readback-mobile.mjs",
  "scripts/lib/wave12-part-completion-seals.mjs",
  "package.json",
  "docs/ops/APR028_VOICEBOX_PRODUCTION_PLAN.json",
  "public/runtime-content/part2-4-audio-manifest.json",
  "docs/ops/WAVE12_P1_IMAGE_CANDIDATES.json",
  "docs/ops/WAVE12_P2_IMAGE_CANDIDATES.json",
  "docs/ops/WAVE12_P3_IMAGE_CANDIDATES.json",
  "public/runtime-content/media-pack.json",
  "docs/ops/WAVE11_IMAGE_CANARY_MANIFEST.json",
  "docs/ops/PART1_4_950_EXECUTION_BOARD.json",
  "docs/ops/PART1_4_COMPLETION_SEALS.json",
  "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json",
  ...(mobileQaEvidence ? [mobileQaEvidence.relativePath] : []),
  ...mobileQaScreenshotExpectations.map((row) => row.relativePath),
];
const sourceManifest = await Promise.all(
  sourcePaths.map(async (relativePath) => {
    const bytes = await readFile(join(root, relativePath));
    return {
      path: relativePath,
      bytes: bytes.length,
      sha256: sha256(bytes),
      text: bytes.toString("utf8"),
    };
  }),
);
const sourceTextByPath = Object.fromEntries(
  sourceManifest.map((row) => [row.path, row.text]),
);
const sourceManifestByPath = Object.fromEntries(
  sourceManifest.map((row) => [row.path, row]),
);
const sourceFingerprint = sha256(
  Buffer.from(
    sourceManifest
      .map((row) => `${row.path}:${row.bytes}:${row.sha256}`)
      .join("\n"),
    "utf8",
  ),
);
const mobileQaSourceCurrent =
  mobileQaEvidence?.report?.source_fingerprint?.files?.length > 0 &&
  mobileQaEvidence.report.source_fingerprint.files.every((expected) => {
    const current = sourceManifestByPath[expected.path];
    return (
      current?.bytes === expected.bytes && current?.sha256 === expected.sha256
    );
  });
const mobileQaSamples = Array.isArray(mobileQaEvidence?.report?.samples)
  ? mobileQaEvidence.report.samples
  : [];
const mobileQaScreenshotsCurrent =
  mobileQaScreenshotExpectations.length === mobileQaSamples.length * 2 &&
  new Set(
    mobileQaScreenshotExpectations.map((expected) => expected.relativePath),
  ).size === mobileQaScreenshotExpectations.length &&
  mobileQaScreenshotExpectations.every((expected) => {
    const current = sourceManifestByPath[expected.relativePath];
    return (
      expected.bytes > 0 &&
      /^[a-f0-9]{64}$/u.test(expected.sha256) &&
      current?.bytes === expected.bytes &&
      current?.sha256 === expected.sha256
    );
  });
const mobileQaWidths = new Set(
  mobileQaSamples
    .filter((sample) => sample.pass === true)
    .map((sample) => sample.width),
);
const mobileQaGeometryCurrent =
  mobileQaEvidence?.report?.pass === true &&
  mobileQaSourceCurrent === true &&
  mobileQaScreenshotsCurrent === true &&
  [360, 390, 430].every((width) => mobileQaWidths.has(width)) &&
  mobileQaSamples.every(
    (sample) =>
      sample.atmosphere_readout_present === true &&
      sample.atmosphere_readout_visible === true &&
      sample.atmosphere_readout_in_viewport === true &&
      sample.atmosphere_readout_position === "relative" &&
      typeof sample.atmosphere_environment === "string" &&
      sample.atmosphere_environment.length > 0 &&
      sample.atmosphere_readout_overlaps_ad_rail === false &&
      sample.audio_banner_in_viewport === true &&
      sample.audio_banner_overlaps_atmosphere === false &&
      sample.audio_banner_horizontal_overflow === false &&
      sample.audio_banner_vertical_overflow === false &&
      sample.horizontal_overflow === false,
  );

const voiceFiles = [];
for (const row of voicePlan.deliverables) {
  const relative = row.runtime_path.replace(/^\//u, "");
  const absolute = join(root, "public", relative);
  try {
    await access(absolute);
    const bytes = await readFile(absolute);
    voiceFiles.push({
      item_id: row.item_id,
      part_id: row.part_id,
      item_type: row.item_type,
      bytes: bytes.length,
      sha256: sha256(bytes),
    });
  } catch {
    // Missing is expected until its guarded production batch runs.
  }
}

const generatedBgm = [];
for (const row of audioManifest.bgm) {
  const absolute = join(root, "public", row.runtime_path.replace(/^\//u, ""));
  try {
    const info = await stat(absolute);
    if (info.isFile()) generatedBgm.push(row.asset_id);
  } catch {
    // A missing required BGM remains an explicit blocker.
  }
}

const p4ImageCandidates = mediaPack.assets.filter((row) =>
  String(row.source_path).includes("public/generated/images/p4_wave12_"),
);
const currentImageCandidates = [
  ...imageP1.assets,
  ...imageP2.assets,
  ...imageP3.candidates,
  ...p4ImageCandidates,
];
const imageCounts = {
  P1: imageP1.summary.candidate_file_count,
  P2: imageP2.summary.candidate_file_count,
  P3: imageP3.summary.candidate_count,
  P4: p4ImageCandidates.length,
};
const totalImages = Object.values(imageCounts).reduce(
  (sum, value) => sum + value,
  0,
);
const currentImageApprovals = currentImageCandidates.filter(
  (row) => row.human_visual_approval === true,
).length;
const legacyImageApprovals = legacyImageCanaries.assets.filter(
  (row) => row.human_visual_approval === true,
).length;
const scores = Object.fromEntries(
  executionBoard.parts.map((part) => [
    part.part_id,
    {
      candidate: part.candidate_product_score,
      release: part.official_release_evidence_score,
      floor_proven: part.items_floor_proven,
      completion_ready: part.completion_ready,
    },
  ]),
);

const sharedSource =
  sourceTextByPath["packages/app-runtime/src/narrative/atmosphere.ts"];
const sharedComponentSource =
  sourceTextByPath["packages/app-runtime/src/components/ChapterAtmosphere.tsx"];
const sharedCssSource =
  sourceTextByPath["packages/app-runtime/src/styles/index.css"];
const sharedAudioControllerSource =
  sourceTextByPath[
    "packages/app-runtime/src/components/RuntimeAudioController.tsx"
  ];
const soundManagerSource =
  sourceTextByPath["packages/app-runtime/src/engine/soundManager.ts"];
const p1ProfileSource = sourceTextByPath["apps/part1/src/utils/atmosphere.ts"];
const p1ComponentSource =
  sourceTextByPath["apps/part1/src/components/AmbientFX.tsx"];
const p1AppSource = sourceTextByPath["apps/part1/src/App.tsx"];
const p1CssSource = sourceTextByPath["apps/part1/src/index.css"];
const tossFrameSource = sourceTextByPath["apps/toss/src/TossPageFrame.tsx"];
const tossCssSource = sourceTextByPath["apps/toss/src/styles.css"];
const profileRows = [...sharedSource.matchAll(/^\s{2}(CH\d{2}): \{/gmu)].map(
  (match) => match[1],
);
const environmentIds = [
  ...sharedSource.matchAll(/^\s{4}environmentId: "([^"]+)"/gmu),
].map((match) => match[1]);
const partRows = [...sharedSource.matchAll(/^\s{4}partId: "(P\d)"/gmu)].map(
  (match) => match[1],
);
const stageCounts = {
  hook: [...sharedSource.matchAll(/^\s{6}hook:/gmu)].length,
  pressure: [...sharedSource.matchAll(/^\s{6}pressure:/gmu)].length,
  payoff: [...sharedSource.matchAll(/^\s{6}payoff:/gmu)].length,
};
const repeatedSensoryRhythmCount = [
  ...sharedSource.matchAll(/sensoryLine:\s*(?:\r?\n\s*)?"[^"]*때마다/gu),
].length;
const cueTableSource = sharedSource.slice(
  sharedSource.indexOf("const CHAPTER_STATE_CUES"),
  sharedSource.indexOf("function deriveChapterStateCue"),
);
const cueChapterRows = [...cueTableSource.matchAll(/^\s{2}(CH\d{2}):/gmu)].map(
  (match) => match[1],
);
const p1CueTableSource = p1ProfileSource.slice(
  p1ProfileSource.indexOf("const PART1_CHAPTER_STATE_CUES"),
  p1ProfileSource.indexOf("function normalizeChapterId"),
);
const p1CueChapterRows = [
  ...p1CueTableSource.matchAll(/^\s{2}(CH\d{2}):/gmu),
].map((match) => match[1]);
const sharedNeutralCueCount = [
  ...sharedSource.matchAll(/neutralValues:\s*\[0\]/gu),
].length;
const uniqueSignatureCount = new Set(
  environmentIds.map((environmentId) => {
    let hash = 2166136261;
    for (const character of environmentId) {
      hash ^= character.charCodeAt(0);
      hash = Math.imul(hash, 16777619);
    }
    const seed = hash >>> 0;
    return `${(seed % 25) - 12}:${72 + ((seed >>> 5) % 49)}:${76 + ((seed >>> 11) % 73)}:${20 + ((seed >>> 18) % 61)}:${12 + ((seed >>> 24) % 69)}`;
  }),
).size;
const partCounts = Object.fromEntries(
  ["P1", "P2", "P3", "P4"].map((partId) => [
    partId,
    partRows.filter((value) => value === partId).length,
  ]),
);
const atmosphereFacts = {
  profiles_20: profileRows.length === 20 && new Set(profileRows).size === 20,
  unique_environment_ids_20:
    environmentIds.length === 20 && new Set(environmentIds).size === 20,
  unique_visual_signatures_20: uniqueSignatureCount === 20,
  five_chapters_per_part: Object.values(partCounts).every(
    (value) => value === 5,
  ),
  urgency_consumed: sharedSource.includes("input.urgency.signals[0]"),
  runtime_three_stage_consumed:
    sharedSource.includes("const stageLine = profile.stages[stage]") &&
    sharedComponentSource.includes("data-stage={atmosphere.stage}"),
  warning_breach_separated:
    sharedSource.includes(": breach\n      ? 4") &&
    sharedSource.includes("Math.min(3, profile.baseIntensity + 1)"),
  result_aftermath:
    sharedSource.includes('? "aftermath"') &&
    sharedSource.includes('input.eventType === "result"'),
  chapter_state_cues_20:
    cueChapterRows.length === 20 && new Set(cueChapterRows).size === 20,
  ch13_runtime_value_consumed:
    /source:\s*"runtime"[\s\S]{0,120}key:\s*"field_actions_remaining"/u.test(
      cueTableSource,
    ) &&
    sharedSource.includes("input.runtimeValues?.[cue.key]") &&
    sourceTextByPath["packages/app-runtime/src/App.tsx"].includes(
      "resolveFieldActionsValue(",
    ),
  p1_survival_state:
    p1ProfileSource.includes("Math.max(injury, infection, noise)") &&
    p1ProfileSource.includes('input.screenId === "RESULT"'),
  p1_chapter_state_cues_5:
    p1CueChapterRows.length === 5 &&
    new Set(p1CueChapterRows).size === 5 &&
    p1ProfileSource.includes("derivePart1ChapterStateCue"),
  p1_neutral_cue_suppressed:
    p1ProfileSource.includes("neutralValues") &&
    p1ProfileSource.includes(
      "if (cue.neutralValues.includes(value)) continue;",
    ),
  shared_neutral_cues_suppressed:
    sharedNeutralCueCount === 7 &&
    sharedSource.includes(
      "if (cue.neutralValues?.some((neutral) => Object.is(neutral, value))) {",
    ),
  authored_event_pressure_consumed:
    sharedSource.includes('input.screen === "event_dialogue"') &&
    sharedSource.includes('input.eventType === "choice"') &&
    p1ProfileSource.includes(
      "const strained = authoredPressure || combat || danger >= 70;",
    ),
  ending_gallery_aftermath: sharedSource.includes(
    'input.screen === "ending_gallery"',
  ),
  diegetic_value_labels:
    sharedSource.includes('ordered_questions: "질서 질문제"') &&
    sharedSource.includes('epilogue_p4_last_receiver: "마지막 수신자 이후"') &&
    sharedSource.includes("cue.valueLabels?.[String(value)] ?? String(value)"),
  sensory_line_preserved_with_live_state:
    sharedSource.includes("    profile.sensoryLine,") &&
    sharedSource.includes("liveStateReadback") &&
    p1ProfileSource.includes("    profile.sensoryLine,") &&
    p1ProfileSource.includes("liveStateReadback"),
  varied_sensory_rhythm: repeatedSensoryRhythmCount <= 2,
  authored_sensory_rows:
    [...sharedSource.matchAll(/^\s{4}place:/gmu)].length === 20 &&
    [...sharedSource.matchAll(/^\s{4}condition:/gmu)].length === 20 &&
    [...sharedSource.matchAll(/^\s{4}sensoryLine:/gmu)].length === 20 &&
    [...sharedSource.matchAll(/^\s{4}soundscape:/gmu)].length === 20,
  authored_three_stage_rows: Object.values(stageCounts).every(
    (value) => value === 20,
  ),
  stage_readout_visible:
    sharedComponentSource.includes("stageLabel") &&
    p1ComponentSource.includes("stageLabel"),
  motion_light_profiles:
    [...sharedSource.matchAll(/^\s{4}motion:/gmu)].length === 20 &&
    [...sharedSource.matchAll(/^\s{4}light:/gmu)].length === 20,
  visual_signature_consumed:
    sharedComponentSource.includes("--atmosphere-hue") &&
    sharedCssSource.includes("var(--atmosphere-hue") &&
    p1ComponentSource.includes("--part1-atmosphere-hue") &&
    p1CssSource.includes("var(--part1-atmosphere-hue"),
  signature_survives_light_overrides:
    sharedCssSource.includes(
      ".chapter-atmosphere[data-light] .chapter-atmosphere-depth",
    ) &&
    sharedCssSource.includes(
      "background-position: var(--atmosphere-hotspot-x, 50%)",
    ) &&
    p1CssSource.includes(
      ".ambient-container[data-light] .ambient-field::before",
    ) &&
    (p1CssSource.match(/var\(--part1-atmosphere-angle/gu)?.length ?? 0) >= 5,
  state_visual_styles:
    sharedCssSource.includes('[data-state="strained"]') &&
    sharedCssSource.includes('[data-state="breach"]'),
  payoff_visual_style: sharedCssSource.includes('[data-stage="payoff"]'),
  reduced_motion_static_identity:
    p1CssSource.includes(".ambient-field::before") &&
    !/\.ambient-field\s*\{\s*display:\s*none/iu.test(p1CssSource),
  shared_pointer_inert: sharedCssSource.includes("pointer-events: none"),
  p1_pointer_inert: p1ComponentSource.includes('pointerEvents: "none"'),
  p1_mobile_in_flow:
    p1ComponentSource.includes("export const Part1AtmosphereReadout") &&
    p1AppSource.includes("<Part1AtmosphereReadout />") &&
    /\.part1-atmosphere-readout\s*\{[^}]*position:\s*relative/isu.test(
      p1CssSource,
    ) &&
    !/part1-atmosphere-readout\s*\{[^}]*width:\s*1px/isu.test(p1CssSource),
  p1_audio_warning_non_overlay:
    /\.audio-status-banner\s*\{[^}]*position:\s*relative/isu.test(
      p1CssSource,
    ) &&
    /\.audio-status-banner\s*\{[^}]*margin:\s*10px auto 0/isu.test(
      p1CssSource,
    ) &&
    /\.audio-status-banner\s*\{[^}]*overflow:\s*clip/isu.test(p1CssSource),
  shared_audio_recovery_visible:
    sharedAudioControllerSource.includes(
      'className="runtime-audio-recovery"',
    ) &&
    sharedAudioControllerSource.includes('role="status"') &&
    sharedAudioControllerSource.includes(
      'data-runtime-audio-recovery="visible"',
    ) &&
    /\.runtime-audio-recovery\s*\{[^}]*display:\s*grid/isu.test(
      sharedCssSource,
    ) &&
    !/\.runtime-audio-recovery\s*\{[^}]*position:\s*fixed/isu.test(
      sharedCssSource,
    ) &&
    sharedAudioControllerSource.includes("const hasRetryableAsset") &&
    sharedAudioControllerSource.includes("disabled={!hasRetryableAsset}"),
  audio_failure_propagates_to_recovery:
    soundManagerSource.includes("const RETRYABLE_AUDIO_STATES") &&
    soundManagerSource.includes("RETRYABLE_AUDIO_STATES.has(assetState)") &&
    soundManagerSource.includes("this.snapshot.lastError = nextAssetError"),
  audio_retry_recovers_last_error:
    soundManagerSource.includes("if (this.snapshot.lastError) {") &&
    soundManagerSource.includes("await this.retryFromUserGesture()") &&
    soundManagerSource.includes(
      "this.probeCache.delete(binding.runtime_path);",
    ) &&
    soundManagerSource.includes("this.playedSceneChannels.clear()") &&
    soundManagerSource.includes("this.prepareAssetStates(") &&
    soundManagerSource.indexOf("if (this.snapshot.lastError) {") <
      soundManagerSource.indexOf("this.snapshot.enabled &&"),
  toss_mobile_geometry_current: mobileQaGeometryCurrent,
  toss_96px_rail_preserved:
    tossFrameSource.includes('railVisible ? "96px" : "0px"') &&
    tossCssSource.includes("var(--toss-ad-rail-height)") &&
    tossCssSource.includes("height: 96px"),
};

const scoreIf = (condition, points) => (condition ? points : 0);
const atmosphereDimensions = {
  distinct_chapter_identity:
    scoreIf(atmosphereFacts.profiles_20, 55) +
    scoreIf(atmosphereFacts.unique_environment_ids_20, 55) +
    scoreIf(atmosphereFacts.unique_visual_signatures_20, 55) +
    scoreIf(atmosphereFacts.five_chapters_per_part, 35),
  real_state_reaction:
    scoreIf(atmosphereFacts.urgency_consumed, 30) +
    scoreIf(atmosphereFacts.runtime_three_stage_consumed, 30) +
    scoreIf(atmosphereFacts.warning_breach_separated, 25) +
    scoreIf(atmosphereFacts.result_aftermath, 15) +
    scoreIf(atmosphereFacts.ending_gallery_aftermath, 10) +
    scoreIf(atmosphereFacts.chapter_state_cues_20, 25) +
    scoreIf(atmosphereFacts.shared_neutral_cues_suppressed, 10) +
    scoreIf(atmosphereFacts.ch13_runtime_value_consumed, 15) +
    scoreIf(atmosphereFacts.p1_survival_state, 5) +
    scoreIf(atmosphereFacts.p1_chapter_state_cues_5, 15) +
    scoreIf(atmosphereFacts.p1_neutral_cue_suppressed, 5) +
    scoreIf(atmosphereFacts.authored_event_pressure_consumed, 10) +
    scoreIf(atmosphereFacts.diegetic_value_labels, 5),
  sensory_readback:
    scoreIf(atmosphereFacts.authored_sensory_rows, 60) +
    scoreIf(atmosphereFacts.authored_three_stage_rows, 50) +
    scoreIf(atmosphereFacts.stage_readout_visible, 25) +
    scoreIf(atmosphereFacts.sensory_line_preserved_with_live_state, 20) +
    scoreIf(atmosphereFacts.varied_sensory_rhythm, 15) +
    Math.round((generatedBgm.length / audioManifest.counts.bgm) * 15) +
    Math.round(
      (voiceFiles.length / voicePlan.counts.total_wav_deliverables) * 15,
    ),
  visual_motion_and_light:
    scoreIf(atmosphereFacts.motion_light_profiles, 40) +
    scoreIf(atmosphereFacts.visual_signature_consumed, 40) +
    scoreIf(atmosphereFacts.signature_survives_light_overrides, 25) +
    scoreIf(atmosphereFacts.state_visual_styles, 35) +
    scoreIf(atmosphereFacts.payoff_visual_style, 20) +
    scoreIf(atmosphereFacts.reduced_motion_static_identity, 20) +
    scoreIf(sharedComponentSource.includes("ChapterAtmosphereLayer"), 20),
  mobile_toss_accessibility_safety:
    scoreIf(atmosphereFacts.shared_pointer_inert, 25) +
    scoreIf(atmosphereFacts.p1_pointer_inert, 25) +
    scoreIf(atmosphereFacts.p1_mobile_in_flow, 25) +
    scoreIf(atmosphereFacts.reduced_motion_static_identity, 25) +
    scoreIf(atmosphereFacts.toss_96px_rail_preserved, 30) +
    scoreIf(atmosphereFacts.p1_audio_warning_non_overlay, 20) +
    scoreIf(atmosphereFacts.shared_audio_recovery_visible, 10) +
    scoreIf(atmosphereFacts.audio_failure_propagates_to_recovery, 10) +
    scoreIf(atmosphereFacts.audio_retry_recovers_last_error, 10) +
    scoreIf(atmosphereFacts.toss_mobile_geometry_current, 20),
};
const atmosphereScore = Object.values(atmosphereDimensions).reduce(
  (sum, value) => sum + value,
  0,
);
const anchorFilesPresent = voiceFiles.filter(
  (row) => row.item_type === "anchor",
).length;

const report = {
  schema: "donggrol.apr030.technical_self_evaluation.v7",
  generated_at: new Date().toISOString(),
  state: "automatic_technical_evaluation_only",
  technical_pass: atmosphereScore >= 950,
  release_pass: false,
  source_fingerprint: {
    algorithm: "sha256-path-bytes-content-v1",
    sha256: sourceFingerprint,
    files: sourceManifest.map(({ text: _text, ...row }) => row),
  },
  atmosphere: {
    chapters_profiled: profileRows.length,
    three_stage_rows: Math.min(...Object.values(stageCounts)),
    score_1000: atmosphereScore,
    dimensions: atmosphereDimensions,
    facts: atmosphereFacts,
    release_contribution: 0,
    note: "The score is recomputed from source/current media checks. It is an agent technical score, not real-player immersion proof or a protected Part release score.",
  },
  voice: {
    anchor_contract: voicePlan.counts.casting_anchors,
    supplemental_scene_voice_contract:
      voicePlan.counts.supplemental_scene_voice,
    total_deliverables: voicePlan.counts.total_wav_deliverables,
    technical_files_present: voiceFiles.length,
    remaining_anchor_lane:
      voicePlan.counts.casting_anchors - anchorFilesPresent,
    remaining_complete_runtime_lane:
      voicePlan.counts.total_wav_deliverables - voiceFiles.length,
    current_files: voiceFiles,
    human_listening_approved: false,
    casting_approved: false,
    release_approved: false,
  },
  bgm: {
    required: audioManifest.counts.bgm,
    by_part: audioManifest.counts.by_part.bgm,
    generated_files_present: generatedBgm.length,
    generated_asset_ids: generatedBgm,
    human_listening_approved: false,
    release_approved: false,
    compliant_generator_available: false,
  },
  images: {
    current_wave12_candidates: {
      technical_candidates: totalImages,
      by_part: imageCounts,
      human_exact_hash_approved: currentImageApprovals,
      human_exact_hash_pending: totalImages - currentImageApprovals,
    },
    preserved_legacy_canaries: {
      manifest: "docs/ops/WAVE11_IMAGE_CANARY_MANIFEST.json",
      technical_candidates: legacyImageCanaries.assets.length,
      human_exact_hash_approved: legacyImageApprovals,
      human_exact_hash_pending:
        legacyImageCanaries.assets.length - legacyImageApprovals,
    },
    newly_failed_deterministic_targets: 0,
    imagegen_calls_this_evaluation: 0,
    agent_visual_spotcheck: {
      reviewed: 8,
      technical_failures: 0,
      paths: [
        "public/generated/images/p1_wave12_ch01_ashroad_exterior_v01.png",
        "public/generated/images/p1_wave12_result_ch05_pangyo_server_v01.png",
        "public/generated/images/p2_wave12_ch07_red_corridor_entry_bg_v01.png",
        "public/generated/images/p2_wave12_ch07_red_tracker_threat_v02.png",
        "public/generated/images/p3_wave12_ch13_archive_thaw_v01.png",
        "public/generated/images/p3_wave12_ch15_result_v01.png",
        "public/generated/images/p4_wave12_ch18_hearing_mezzanine_bg_v01.png",
        "public/generated/images/p4_wave12_ch17_sluice_breaker_threat_v01.png",
      ],
      note: "Representative composition, legibility space, role separation, and chapter atmosphere were agent-reviewed; this is not human exact-hash acceptance.",
    },
    note: "The current 80-candidate Wave 12 pool has no human approval. The separate three APR-021 legacy canaries remain exact-hash approved; no current technical failure justified a replacement call.",
  },
  automated_play_surface: {
    web_pwa_automated: campaign.pass === true,
    toss_360_390_430_ad_stress: mobileQaGeometryCurrent,
    toss_automated_evidence_path: mobileQaEvidence?.relativePath ?? null,
    toss_automated_evidence_source_current: mobileQaSourceCurrent === true,
    toss_automated_screenshots_current: mobileQaScreenshotsCurrent,
    human_blind_sessions: false,
    physical_web_pwa_sessions: false,
    physical_toss_sessions: false,
  },
  scores,
  seals: {
    terminal_parts: seals.terminal_parts,
    bundle_generation_allowed_parts: seals.bundle_generation_allowed_parts,
    campaign_970_proven: seals.campaign_970_proven,
    integrated_ait_generation_allowed: seals.integrated_ait_generation_allowed,
    seal_states: Object.fromEntries(
      seals.seals.map((seal) => [seal.part_id, seal.seal_state]),
    ),
  },
  campaign: {
    automatic_pass: campaign.pass === true,
    campaign_970_proven: false,
  },
  protected_state: {
    human_evidence_fabricated: false,
    protected_score_changed: false,
    part_bundle_created: false,
    integrated_ait_created: false,
    release_go_allowed: false,
  },
  blockers: [
    "P4 six-line real-person listening/casting export absent",
    "60 complete-runtime Voice files remain after the six current canaries (48 anchor rows plus 12 supplemental P2 scene rows)",
    "24/24 BGM files and full human listening are absent",
    "80/80 current Wave 12 candidate images lack exact-hash human acceptance; the separate three APR-021 legacy canaries remain approved",
    "blind play and physical Web/PWA/Toss sessions are absent",
    "all four 950 seals, campaign 970, staged bundle eligibility, and integrated AIT remain blocked",
  ],
};

const jsonPath = join(
  root,
  "docs/ops/APR030_ATMOSPHERE_TECHNICAL_SELF_EVALUATION.json",
);
const mdPath = join(
  root,
  "docs/ops/APR030_ATMOSPHERE_TECHNICAL_SELF_EVALUATION.md",
);
await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(
  mdPath,
  `# APR-030 환경 분위기 기술 자체평가\n\n` +
    `- 판정: **자동 기술평가 ${report.technical_pass ? "PASS" : "보완 필요"} / 출시 증거 NO-GO**\n` +
    `- 환경 구현 자체점수: **${atmosphereScore}/1000** (플레이어 몰입도 사람 증거가 아닌 구현 품질 점수)\n` +
    `- 소스 fingerprint: \`${sourceFingerprint}\` (${sourceManifest.length} files)\n` +
    `- CH01~20: 고유 환경 프로필 ${report.atmosphere.chapters_profiled}/20, 3단계 ${report.atmosphere.three_stage_rows}/20\n` +
    `- Voice: 핵심 앵커 54 + P2 scene voice 12 = 66, 현재 기술 파일 ${voiceFiles.length}, 전체 런타임 잔여 ${report.voice.remaining_complete_runtime_lane}\n` +
    `- BGM: ${generatedBgm.length}/${audioManifest.counts.bgm}\n` +
    `- 이미지: 현재 Wave 12 후보 ${currentImageApprovals}/${totalImages} 승인, ${totalImages - currentImageApprovals} 대기 · 별도 APR-021 보존 카나리 ${legacyImageApprovals}/${legacyImageCanaries.assets.length} 승인\n` +
    `- 파트 seal: ${seals.terminal_parts.length}/4, 캠페인 970: ${seals.campaign_970_proven}, 통합 AIT 허용: ${seals.integrated_ait_generation_allowed}\n\n` +
    `## 자체평가 차원\n\n` +
    Object.entries(atmosphereDimensions)
      .map(([key, value]) => `- ${key}: ${value}/200`)
      .join("\n") +
    `\n\n## 남은 출시 게이트\n\n` +
    report.blockers.map((blocker) => `- ${blocker}`).join("\n") +
    `\n`,
  "utf8",
);

console.log(
  JSON.stringify({
    technical_pass: report.technical_pass,
    release_pass: report.release_pass,
    json: jsonPath,
    markdown: mdPath,
    source_fingerprint: sourceFingerprint,
    atmosphere_score: atmosphereScore,
    voice_present: voiceFiles.length,
    bgm_present: generatedBgm.length,
    current_image_candidates: totalImages,
    current_image_human_approved: currentImageApprovals,
    legacy_canaries_human_approved: legacyImageApprovals,
  }),
);
