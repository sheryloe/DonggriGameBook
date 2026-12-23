import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const ops = path.join(root, "docs", "ops");
const outJson = path.join(ops, "PART1_4_950_EXECUTION_BOARD.json");
const outMd = path.join(ops, "PART1_4_950_EXECUTION_BOARD.md");
const selfTestCandidateAsRelease = process.argv.includes("--self-test-candidate-as-release");
const selfTestSkipPrerequisite = process.argv.includes("--self-test-skip-prerequisite");
const selfTestFalseFinalGo = process.argv.includes("--self-test-false-final-go");
const selfTest = selfTestCandidateAsRelease || selfTestSkipPrerequisite || selfTestFalseFinalGo;

const sourceNames = {
  scorecard: "PART1_4_950_SCORECARD_AUDIT.json",
  gaps: "PART1_4_SCORE_GAP_MATRIX.json",
  typescript: "PART1_4_TYPESCRIPT_AUDIT.json",
  qa_spine: "PART1_4_QA_SPINE_AUDIT.json",
  audio_runtime: "PART2_4_AUDIO_RUNTIME_AUDIT.json",
  bgm_import: "PART2_4_BGM_CANDIDATE_IMPORT.json",
  human_spine: "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json",
  campaign: "PART1_4_FULL_CAMPAIGN_REGRESSION.json",
  p1_doctor: "PART1_970_REAL_EVIDENCE_DOCTOR.json"
};

function readJson(name, required = true) {
  const absolutePath = path.join(ops, name);
  if (!fs.existsSync(absolutePath)) {
    if (required) throw new Error(`Required execution-board source is missing: ${name}`);
    return null;
  }
  return JSON.parse(fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256File(name) {
  const absolutePath = path.join(ops, name);
  return fs.existsSync(absolutePath)
    ? crypto.createHash("sha256").update(fs.readFileSync(absolutePath)).digest("hex")
    : null;
}

const sources = {
  scorecard: readJson(sourceNames.scorecard),
  gaps: readJson(sourceNames.gaps),
  typescript: readJson(sourceNames.typescript),
  qa_spine: readJson(sourceNames.qa_spine),
  audio_runtime: readJson(sourceNames.audio_runtime),
  bgm_import: readJson(sourceNames.bgm_import, false),
  human_spine: readJson(sourceNames.human_spine),
  campaign: readJson(sourceNames.campaign),
  p1_doctor: readJson(sourceNames.p1_doctor)
};

const sourceArtifacts = Object.entries(sourceNames).map(([id, name]) => ({
  id,
  path: `docs/ops/${name}`,
  sha256: sha256File(name),
  present: fs.existsSync(path.join(ops, name))
}));

const partFocus = {
  P1: "BGM evidence order, TTS listening, fairness, and physical Mobile/Toss closeout",
  P2: "checkpoint, flood, queue, pursuit, and harbor-contract consequence identity",
  P3: "investigation, evidence custody, power budget, and sacrifice rhythm",
  P4: "CH19-to-CH20 verdict payoff, finale freshness, and ending audiovisual identity"
};
const expectedBgmByPart = { P2: 7, P3: 5, P4: 12 };
const expectedVoiceByPart = { P2: 24, P3: 11, P4: 17 };
const expectedSfxByPart = { P2: 4, P3: 4, P4: 10 };
const allowedStatuses = new Set([
  "complete",
  "in_progress",
  "waiting_external_input",
  "waiting_human_evidence",
  "waiting_prerequisite"
]);

function exportReady(id) {
  return sources.p1_doctor.export_status?.find((entry) => entry.id === id)?.ready === true;
}

function scorePart(scorecard, partId) {
  return scorecard.parts.find((part) => part.part_id === partId);
}

function gapPart(partId) {
  return sources.gaps.parts.find((part) => part.part_id === partId);
}

function itemAtFloor(part, itemId) {
  const item = part.items.find((candidate) => candidate.id === itemId);
  return Boolean(item) && Number(item.current_score) >= Number(item.floor ?? 48);
}

function itemsAtFloor(part, itemIds) {
  return itemIds.every((itemId) => itemAtFloor(part, itemId));
}

function releaseComplete(part) {
  return (
    part.item_count === 20 &&
    part.items_floor_proven === 20 &&
    part.all_items_48_plus_proven === true &&
    Number(part.release_evidence_score) >= 950
  );
}

function acceptedHumanPart(partId) {
  const row = sources.human_spine.accepted_imports?.find((entry) => entry.part_id === partId);
  return row?.present === true && row?.valid === true;
}

function buildPartTrack(scorecard, partId) {
  const score = scorePart(scorecard, partId);
  const gaps = gapPart(partId);
  const isP1 = partId === "P1";
  const p1BgmContextReady = exportReady("BGM");
  const p1TtsReady = exportReady("TTS");
  const p1PhysicalReady = exportReady("MOBILE_TOSS");
  const runtimeAudioComplete = ["bgm", "sfx", "voice", "scene_voice"].every(
    (channel) => sources.audio_runtime.present_files?.[channel] === sources.audio_runtime.required_files?.[channel]
  );
  const humanPartReady = isP1 ? p1BgmContextReady && p1TtsReady : acceptedHumanPart(partId);
  const physicalReady = isP1 ? p1PhysicalReady : acceptedHumanPart(partId);
  const technicalAudioReady = isP1
    ? sources.campaign.audio?.p1_bgm_asset_count === 8
    : runtimeAudioComplete;
  const productFloorReady = gaps.items.every((item) => Number(item.current_score) >= Number(item.floor ?? 48));
  const completionReady = releaseComplete(score) && humanPartReady && physicalReady;
  const steps = [
    { step: 1, gate: "baseline", status: score.item_count === 20 ? "complete" : "in_progress", complete: score.item_count === 20, action: "Reproduce the current 20-item Part baseline from authoritative reports." },
    { step: 2, gate: "first_30_seconds", status: itemAtFloor(gaps, "950-01") ? "complete" : "in_progress", complete: itemAtFloor(gaps, "950-01"), action: "Raise and verify the first 30-second hook." },
    { step: 3, gate: "retention_and_clarity", status: itemsAtFloor(gaps, ["950-02", "950-03"]) ? "complete" : "in_progress", complete: itemsAtFloor(gaps, ["950-02", "950-03"]), action: "Raise first-three-minute retention and choice clarity." },
    { step: 4, gate: "agency_and_fairness", status: itemsAtFloor(gaps, ["950-04", "950-05"]) ? "complete" : isP1 ? "waiting_human_evidence" : "in_progress", complete: itemsAtFloor(gaps, ["950-04", "950-05"]), action: "Prove meaningful agency and non-dominated fairness without coaching." },
    { step: 5, gate: "identity_and_payoff", status: itemsAtFloor(gaps, ["950-06", "950-07", "950-08", "950-09", "950-10"]) ? "complete" : "in_progress", complete: itemsAtFloor(gaps, ["950-06", "950-07", "950-08", "950-09", "950-10"]), action: `Raise variety, climax, atmosphere, NPC cadence, and replay value: ${partFocus[partId]}.` },
    { step: 6, gate: "technical_audio", status: technicalAudioReady ? "complete" : "waiting_external_input", complete: technicalAudioReady, action: isP1 ? "Keep all eight bound P1 BGM files technically valid." : `Import and bind ${expectedBgmByPart[partId]} Part-specific BGM, ${expectedSfxByPart[partId]} SFX, and ${expectedVoiceByPart[partId]} Voice deliverables without treating generation as listening proof.` },
    { step: 7, gate: "human_audio_blind_visual", status: humanPartReady ? "complete" : "waiting_human_evidence", complete: humanPartReady, action: isP1 ? "Complete chronological BGM context and 20-line TTS human exports." : "Complete accountable audio, blind-play, and visual evidence imports." },
    { step: 8, gate: "physical_mobile_toss", status: physicalReady ? "complete" : "waiting_human_evidence", complete: physicalReady, action: "Prove 360-430px layout, Back, lifecycle, storage, and restore on physical targets." },
    { step: 9, gate: "part_950", status: completionReady ? "complete" : "waiting_prerequisite", complete: completionReady, action: "Prove all 20 item floors and at least 950 release evidence." },
    { step: 10, gate: "part_boundary_regression", status: completionReady && sources.campaign.automatic_campaign_regression_proven === true ? "complete" : "waiting_prerequisite", complete: completionReady && sources.campaign.automatic_campaign_regression_proven === true, action: "Re-run false-GO, full-path, save, and Part-boundary regression." }
  ];
  return {
    part_id: partId,
    focus: partFocus[partId],
    candidate_product_score: score.candidate_product_score,
    official_release_evidence_score: score.release_evidence_score,
    official_release_gap_to_950: Math.max(0, 950 - Number(score.release_evidence_score ?? 0)),
    candidate_items_at_floor: gaps.items.filter((item) => Number(item.current_score) >= Number(item.floor ?? 48)).length,
    items_floor_proven: score.items_floor_proven,
    product_floor_ready: productFloorReady,
    human_evidence_ready: humanPartReady,
    physical_device_ready: physicalReady,
    completion_ready: completionReady,
    current_step: steps.find((step) => !step.complete)?.step ?? 10,
    steps
  };
}

function buildStages(scorecard, partTracks) {
  const scorecardHashMatches = sources.gaps.source_sha256 === sha256File(sourceNames.scorecard);
  const stage1Complete =
    sources.scorecard.pass === true &&
    sources.gaps.totals?.items === 80 &&
    scorecard.parts.length === 4 &&
    scorecard.parts.every((part) => part.item_count === 20) &&
    scorecardHashMatches;
  const stage2Complete =
    stage1Complete &&
    sources.typescript.pass === true &&
    sources.typescript.parts?.length === 4 &&
    sources.typescript.parts.every((part) => part.pass === true) &&
    sources.qa_spine.pass === true &&
    sources.audio_runtime.pass === true &&
    sources.campaign.automatic_campaign_regression_proven === true;
  const p1BgmContextReady = exportReady("BGM");
  const stage3Complete =
    stage2Complete &&
    p1BgmContextReady &&
    ["bgm", "sfx", "voice", "scene_voice"].every(
      (channel) => sources.audio_runtime.present_files?.[channel] === sources.audio_runtime.required_files?.[channel]
    );
  const byPart = Object.fromEntries(partTracks.map((part) => [part.part_id, part]));
  const stage4Complete = byPart.P1.completion_ready;
  const stage5Complete = byPart.P2.product_floor_ready;
  const stage6Complete = byPart.P2.completion_ready;
  const stage7Complete = byPart.P3.completion_ready;
  const stage8Complete = byPart.P4.completion_ready;
  const stage9Complete =
    stage4Complete &&
    stage6Complete &&
    stage7Complete &&
    stage8Complete &&
    sources.campaign.human_long_session_proven === true &&
    sources.campaign.physical_device_proven === true &&
    sources.campaign.campaign_970_proven === true;
  const stage10Complete =
    stage9Complete &&
    sources.campaign.web_pwa_release_go_allowed === true &&
    sources.campaign.release_go_allowed === true;
  return [
    { id: "STAGE-01", step: 1, title: "Goal and baseline contract", dependencies: [], status: stage1Complete ? "complete" : "in_progress", complete: stage1Complete, work_can_progress: true, evidence: "4 Parts, 80 items, scorecard/hash-aligned gap matrix" },
    { id: "STAGE-02", step: 2, title: "Technical release spine", dependencies: ["STAGE-01"], status: stage2Complete ? "complete" : "in_progress", complete: stage2Complete, work_can_progress: stage1Complete, evidence: "strict TypeScript, QA Spine, audio runtime, and automatic campaign regression" },
    { id: "STAGE-03", step: 3, title: "Production audio inputs", dependencies: ["STAGE-02"], status: stage3Complete ? "complete" : "waiting_external_input", complete: stage3Complete, work_can_progress: stage2Complete, evidence: `P1 BGM context=${p1BgmContextReady}; P2-P4 BGM=${sources.audio_runtime.present_files?.bgm ?? 0}/${sources.audio_runtime.required_files?.bgm ?? 24}, SFX=${sources.audio_runtime.present_files?.sfx ?? 0}/${sources.audio_runtime.required_files?.sfx ?? 18}, Voice=${sources.audio_runtime.present_files?.voice ?? 0}/${sources.audio_runtime.required_files?.voice ?? 40}, scene Voice=${sources.audio_runtime.present_files?.scene_voice ?? 0}/${sources.audio_runtime.required_files?.scene_voice ?? 12}` },
    { id: "STAGE-04", step: 4, title: "P1 release 950", dependencies: ["STAGE-02"], status: stage4Complete ? "complete" : "waiting_human_evidence", complete: stage4Complete, work_can_progress: stage2Complete, evidence: `P1 official=${scorePart(scorecard, "P1").release_evidence_score}/950, BGM context=${p1BgmContextReady}` },
    { id: "STAGE-05", step: 5, title: "P2 product floor", dependencies: ["STAGE-02"], status: stage5Complete ? "complete" : "in_progress", complete: stage5Complete, work_can_progress: stage2Complete, evidence: `P2 candidate-floor=${byPart.P2.candidate_items_at_floor}/20` },
    { id: "STAGE-06", step: 6, title: "P2 release 950", dependencies: ["STAGE-03", "STAGE-05"], status: stage6Complete ? "complete" : "waiting_prerequisite", complete: stage6Complete, work_can_progress: stage2Complete, evidence: `P2 official=${scorePart(scorecard, "P2").release_evidence_score}/950, accepted human=${acceptedHumanPart("P2")}` },
    { id: "STAGE-07", step: 7, title: "P3 product and release 950", dependencies: ["STAGE-02", "STAGE-03"], status: stage7Complete ? "complete" : "in_progress", complete: stage7Complete, work_can_progress: stage2Complete, evidence: `P3 candidate-floor=${byPart.P3.candidate_items_at_floor}/20, official=${scorePart(scorecard, "P3").release_evidence_score}/950` },
    { id: "STAGE-08", step: 8, title: "P4 finale and release 950", dependencies: ["STAGE-02", "STAGE-03"], status: stage8Complete ? "complete" : "in_progress", complete: stage8Complete, work_can_progress: stage2Complete, evidence: `P4 candidate-floor=${byPart.P4.candidate_items_at_floor}/20, official=${scorePart(scorecard, "P4").release_evidence_score}/950` },
    { id: "STAGE-09", step: 9, title: "CH01-CH20 campaign 970", dependencies: ["STAGE-04", "STAGE-06", "STAGE-07", "STAGE-08"], status: stage9Complete ? "complete" : "waiting_prerequisite", complete: stage9Complete, work_can_progress: false, evidence: `automatic=${sources.campaign.automatic_campaign_regression_proven}, human=${sources.campaign.human_long_session_proven}, campaign970=${sources.campaign.campaign_970_proven}` },
    { id: "STAGE-10", step: 10, title: "Web/PWA RC and Toss decision", dependencies: ["STAGE-09"], status: stage10Complete ? "complete" : "waiting_prerequisite", complete: stage10Complete, work_can_progress: false, evidence: `web=${sources.campaign.web_pwa_release_go_allowed}, toss=${sources.campaign.toss_release_go_allowed}, release=${sources.campaign.release_go_allowed}` }
  ];
}

function validateReport(report, scorecard) {
  const errors = [];
  if (report.master_stages.length !== 10) errors.push("exactly ten master stages are required");
  if (report.parts.length !== 4 || report.parts.some((part) => part.steps.length !== 10)) errors.push("every Part requires exactly ten steps");
  if (report.master_stages.some((stage) => !allowedStatuses.has(stage.status))) errors.push("unknown master stage status");
  const stageById = new Map(report.master_stages.map((stage) => [stage.id, stage]));
  for (const stage of report.master_stages) {
    if (!stage.complete) continue;
    for (const dependency of stage.dependencies) {
      if (stageById.get(dependency)?.complete !== true) errors.push(`${stage.id}: completed with incomplete dependency ${dependency}`);
    }
  }
  for (const partId of ["P2", "P3", "P4"]) {
    const part = scorePart(scorecard, partId);
    if (Number(part.release_evidence_score) > 0 && !acceptedHumanPart(partId)) {
      errors.push(`${partId}: candidate or technical score substituted for release evidence`);
    }
  }
  const p1Stage = stageById.get("STAGE-04");
  if (p1Stage?.complete && !exportReady("BGM")) errors.push("P1: release stage bypassed chronological BGM context export");
  const finalPrerequisites = ["STAGE-04", "STAGE-06", "STAGE-07", "STAGE-08", "STAGE-09"].every(
    (stageId) => stageById.get(stageId)?.complete === true
  );
  if (
    report.release_go_allowed &&
    (!finalPrerequisites || sources.campaign.campaign_970_proven !== true || sources.campaign.release_go_allowed !== true)
  ) {
    errors.push("false final GO detected");
  }
  return errors;
}

const workingScorecard = structuredClone(sources.scorecard);
if (selfTestCandidateAsRelease) {
  const p2 = scorePart(workingScorecard, "P2");
  p2.release_evidence_score = p2.candidate_product_score;
}
const parts = ["P1", "P2", "P3", "P4"].map((partId) => buildPartTrack(workingScorecard, partId));
const masterStages = buildStages(workingScorecard, parts);
const automaticActions = sources.gaps.parts
  .filter((part) => part.part_id !== "P1")
  .flatMap((part) =>
    part.items
      .filter((item) => item.automatic_leverage_available && Number(item.current_score) < Number(item.floor ?? 48))
      .map((item) => ({
        part_id: part.part_id,
        item_id: item.id,
        title: item.title,
        current_score: item.current_score,
        gap_to_floor: item.product_gap_to_floor
      }))
  )
  .sort((left, right) => right.gap_to_floor - left.gap_to_floor || left.part_id.localeCompare(right.part_id));

const report = {
  schema: "donggrol.part1_4.execution_board.v2",
  generated_at: new Date().toISOString(),
  target: {
    part_count: 4,
    items_per_part: 20,
    item_floor: 48,
    part_release_floor: 950,
    campaign_release_floor: 970,
    web_pwa_default: true,
    toss_vertical_slice_requires_physical_proof: true
  },
  status: "goal_active_release_blocked",
  pass: false,
  source_artifacts: sourceArtifacts,
  official_scores: Object.fromEntries(
    workingScorecard.parts.map((part) => [part.part_id, { candidate: part.candidate_product_score, release: part.release_evidence_score }])
  ),
  master_stages: masterStages,
  parts,
  next_automatic_actions: automaticActions,
  next_external_actions: [
    "P1: human-listen the eight tracks in PART1_BGM_CHRONO_LISTENING_CONSOLE.html and export the guarded JSON.",
    "P2-P4: generate the exact 24 BGM filenames (P2 7 / P3 5 / P4 12), then run the guarded import dry-run before any apply.",
    "After audio inputs, collect accountable blind, visual, and physical-device packets without autofill."
  ],
  campaign_automatic_proven: sources.campaign.automatic_campaign_regression_proven === true,
  campaign_970_proven: sources.campaign.campaign_970_proven === true,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  validation_errors: []
};

if (selfTestSkipPrerequisite) {
  const stage6 = report.master_stages.find((stage) => stage.id === "STAGE-06");
  stage6.complete = true;
  stage6.status = "complete";
}
if (selfTestFalseFinalGo) report.release_go_allowed = true;
report.validation_errors = validateReport(report, workingScorecard);
report.pass = report.validation_errors.length === 0;

if (selfTest) {
  const expectedFailure =
    (selfTestCandidateAsRelease && report.validation_errors.some((error) => error.includes("substituted for release evidence"))) ||
    (selfTestSkipPrerequisite && report.validation_errors.some((error) => error.includes("incomplete dependency"))) ||
    (selfTestFalseFinalGo && report.validation_errors.includes("false final GO detected"));
  if (!expectedFailure || report.pass) process.exit(1);
  console.log(
    `[part1-4-master-execution] negative mutation detected ${
      selfTestCandidateAsRelease ? "candidate-as-release" : selfTestSkipPrerequisite ? "skipped-prerequisite" : "false-final-go"
    }`
  );
  process.exit(0);
}

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = [
  "# P1-P4 950 / Campaign 970 Master Execution Board",
  "",
  `- integrity pass: ${report.pass}`,
  "- final objective: every Part 20/20 at 48+, every Part release 950+, campaign 970+",
  "- Web/PWA: default full-game target",
  "- Toss: gated vertical slice until physical proof",
  `- release GO: ${report.release_go_allowed}`,
  "",
  "## Current Scores",
  "",
  "| Part | Candidate | Official release | Candidate floor | Proven floor | Current step |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
  ...parts.map(
    (part) =>
      `| ${part.part_id} | ${part.candidate_product_score} | ${part.official_release_evidence_score} | ${part.candidate_items_at_floor}/20 | ${part.items_floor_proven}/20 | ${part.current_step}/10 |`
  ),
  "",
  "## Ten Master Stages",
  "",
  "| Stage | Objective | Status | Dependencies | Work now | Evidence |",
  "| --- | --- | --- | --- | --- | --- |",
  ...masterStages.map(
    (stage) =>
      `| ${stage.step} | ${stage.title} | ${stage.status} | ${stage.dependencies.join(", ") || "none"} | ${stage.work_can_progress} | ${stage.evidence} |`
  ),
  "",
  "## Next Automatic Actions",
  "",
  ...automaticActions.slice(0, 12).map(
    (item, index) => `${index + 1}. ${item.part_id} ${item.item_id} ${item.title}: ${item.current_score}/50, floor gap ${item.gap_to_floor}.`
  ),
  "",
  "## Next Human Or External Actions",
  "",
  ...report.next_external_actions.map((action, index) => `${index + 1}. ${action}`),
  "",
  ...parts.flatMap((part) => [
    `## ${part.part_id} Ten-Step Track`,
    "",
    `Focus: ${part.focus}`,
    "",
    ...part.steps.map((step) => `${step.step}. **${step.gate}** [${step.status}] ${step.action}`),
    ""
  ])
];
fs.writeFileSync(outMd, `${lines.join("\n")}\n`, "utf8");
console.log(
  `[part1-4-master-execution] pass=${report.pass} stages=${masterStages.filter((stage) => stage.complete).length}/10 scores=${parts
    .map((part) => `${part.part_id}:${part.candidate_product_score}/${part.official_release_evidence_score}`)
    .join(" ")} release=false`
);
if (!report.pass) process.exit(1);
