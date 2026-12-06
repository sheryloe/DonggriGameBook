import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const devDrive = path.resolve(root, "..", "..");
const ops = path.join(root, "docs", "ops");
const roadmapPath = path.join(ops, "PART1_4_DETAILED_40_STEP_ROADMAP.json");
const outJson = path.join(ops, "PART1_4_DETAILED_40_STEP_ROADMAP_AUDIT.json");
const outMd = path.join(ops, "PART1_4_DETAILED_40_STEP_ROADMAP_AUDIT.md");
const scorecard = readJson(path.join(ops, "PART1_4_950_SCORECARD_AUDIT.json"));
const audioRuntime = readJson(path.join(ops, "PART2_4_AUDIO_RUNTIME_AUDIT.json"));
const humanSpine = readJson(path.join(ops, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"));
const campaign = readJson(path.join(ops, "PART1_4_FULL_CAMPAIGN_REGRESSION.json"));
const roadmap = readJson(roadmapPath);
const mutation = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;
const allowedStatuses = new Set(["complete", "in_progress", "waiting_external_input", "waiting_human_evidence", "waiting_prerequisite"]);

function readJson(absolutePath) {
  return JSON.parse(fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256File(absolutePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(absolutePath)).digest("hex");
}

function resolveArtifact(entry) {
  if (entry.scope === "repo") return path.join(root, ...entry.path.split("/"));
  if (entry.scope === "devdrive") return path.join(devDrive, ...entry.path.split("/"));
  return null;
}

function clone(value) {
  return structuredClone(value);
}

function acceptedHuman(partId) {
  const row = humanSpine.accepted_imports?.find((entry) => entry.part_id === partId);
  return row?.present === true && row?.valid === true;
}

function scorePart(partId) {
  return scorecard.parts.find((entry) => entry.part_id === partId);
}

function releaseComplete(partId) {
  const part = scorePart(partId);
  return part?.item_count === 20 && part?.items_floor_proven === 20 && part?.all_items_48_plus_proven === true && Number(part?.release_evidence_score ?? 0) >= 950;
}

function stageById(report, stageId) {
  return report.parts.flatMap((part) => part.stages).find((stage) => stage.stage_id === stageId);
}

function applyMutation(report) {
  if (mutation === "--self-test-missing-step") {
    report.parts.find((part) => part.part_id === "P3").stages = report.parts.find((part) => part.part_id === "P3").stages.filter((stage) => stage.stage_id !== "P3-05");
  }
  if (mutation === "--self-test-candidate-as-release") {
    const p2 = report.parts.find((part) => part.part_id === "P2");
    p2.release_evidence_score = p2.candidate_product_score;
    report.score_summary.P2.release = p2.candidate_product_score;
  }
  if (mutation === "--self-test-skip-dependency") {
    const stage = stageById(report, "P3-03");
    stage.complete = true;
    stage.status = "complete";
  }
  if (mutation === "--self-test-false-human-proof") {
    report.asset_decision.audio_human_listening_proven = true;
  }
  if (mutation === "--self-test-false-final-go") {
    report.release_go_allowed = true;
  }
  if (mutation === "--self-test-stale-source") {
    report.source_artifacts.find((entry) => entry.required).sha256 = "0".repeat(64);
  }
  if (mutation === "--self-test-missing-asset-binding") {
    stageById(report, "P3-02").asset_plan.visuals[0].binding_target = "";
  }
}

function validate(report) {
  const errors = [];
  if (report.schema !== "donggrol.part1_4.detailed_40_step_roadmap.v2") errors.push("schema mismatch");
  if (report.integrity_pass !== true) errors.push("roadmap integrity flag is false");
  if (report.immutable_target?.part_count !== 4 || report.immutable_target?.steps_per_part !== 10) errors.push("immutable 4x10 target mismatch");
  if (report.immutable_target?.scorecard_items_per_part !== 20 || report.immutable_target?.item_floor !== 48) errors.push("scorecard target mismatch");
  if (report.immutable_target?.part_release_floor !== 950 || report.immutable_target?.campaign_release_floor !== 970) errors.push("release target mismatch");
  if (report.parts?.length !== 4) errors.push("exactly four Part roadmaps are required");

  const expectedParts = ["P1", "P2", "P3", "P4"];
  const allStages = report.parts?.flatMap((part) => part.stages ?? []) ?? [];
  if (allStages.length !== 40) errors.push(`exactly forty stages are required; found ${allStages.length}`);
  if (new Set(allStages.map((stage) => stage.stage_id)).size !== allStages.length) errors.push("stage IDs must be unique");

  for (const partId of expectedParts) {
    const part = report.parts?.find((entry) => entry.part_id === partId);
    const canonical = scorePart(partId);
    if (!part) {
      errors.push(`${partId}: missing Part roadmap`);
      continue;
    }
    const expectedIds = Array.from({ length: 10 }, (_, index) => `${partId}-${String(index + 1).padStart(2, "0")}`);
    if (part.stages?.length !== 10 || part.stages.some((stage, index) => stage.stage_id !== expectedIds[index] || stage.step !== index + 1)) {
      errors.push(`${partId}: stages must be ordered ${expectedIds.join(",")}`);
    }
    if (part.candidate_product_score !== canonical?.candidate_product_score) errors.push(`${partId}: candidate score drift`);
    if (part.release_evidence_score !== canonical?.release_evidence_score) errors.push(`${partId}: candidate substituted for release evidence`);
    if (part.items_floor_proven !== canonical?.items_floor_proven) errors.push(`${partId}: floor-proof count drift`);
    if (report.score_summary?.[partId]?.candidate !== canonical?.candidate_product_score || report.score_summary?.[partId]?.release !== canonical?.release_evidence_score) {
      errors.push(`${partId}: score summary drift`);
    }
    if (partId !== "P1" && Number(part.release_evidence_score) > 0 && !acceptedHuman(partId)) errors.push(`${partId}: nonzero release evidence without accepted human packet`);

    const stageMap = new Map((part.stages ?? []).map((stage) => [stage.stage_id, stage]));
    for (const stage of part.stages ?? []) {
      if (!allowedStatuses.has(stage.status)) errors.push(`${stage.stage_id}: unknown status ${stage.status}`);
      if (stage.complete !== (stage.status === "complete")) errors.push(`${stage.stage_id}: complete/status disagreement`);
      if (!stage.title || !stage.objective || !stage.player_value_hypothesis || !stage.exit_condition || !stage.next_action) errors.push(`${stage.stage_id}: missing detailed roadmap field`);
      if (!Array.isArray(stage.implementation_actions) || stage.implementation_actions.length === 0) errors.push(`${stage.stage_id}: implementation actions are required`);
      if (!Array.isArray(stage.source_refs) || stage.source_refs.length === 0) errors.push(`${stage.stage_id}: source references are required`);
      if (!Array.isArray(stage.verification?.automatic) || !Array.isArray(stage.verification?.human_or_physical)) errors.push(`${stage.stage_id}: both verification lanes are required`);
      if (!stage.proof_boundary?.includes("cannot substitute")) errors.push(`${stage.stage_id}: proof boundary is missing`);
      for (const dependency of stage.dependencies ?? []) {
        if (!stageMap.has(dependency)) errors.push(`${stage.stage_id}: unknown dependency ${dependency}`);
        if (stage.complete && stageMap.get(dependency)?.complete !== true) errors.push(`${stage.stage_id}: completed with incomplete dependency ${dependency}`);
      }
      const assetPlan = stage.asset_plan;
      for (const collection of ["visuals", "bgm", "sfx", "tts"]) {
        if (!Array.isArray(assetPlan?.[collection])) {
          errors.push(`${stage.stage_id}: asset collection ${collection} is missing`);
          continue;
        }
        for (const asset of assetPlan[collection]) {
          if (!asset.asset_id || !asset.binding_target || !asset.state) errors.push(`${stage.stage_id}: asset lacks id, binding, or state`);
        }
      }
      if (!assetPlan?.generation_decision) errors.push(`${stage.stage_id}: generation decision is missing`);
    }
  }

  if (report.totals?.stages !== 40) errors.push("total stage count mismatch");
  if (report.totals?.stages_complete !== allStages.filter((stage) => stage.complete).length) errors.push("completed stage total mismatch");
  if (report.totals?.floor_proven_items !== scorecard.parts.reduce((sum, part) => sum + part.items_floor_proven, 0)) errors.push("floor-proven item total mismatch");
  if (report.parallel_directors?.length !== 4 || new Set(report.parallel_directors?.map((entry) => entry.part_id)).size !== 4) errors.push("four parallel Part directors are required");
  const agySources = report.source_artifacts?.filter((entry) => entry.id?.startsWith("agy_")) ?? [];
  if (agySources.length !== 4 || agySources.some((entry) => entry.model !== "Gemini 3.1 Pro (High)" || entry.advisory_only !== true)) errors.push("four advisory-only AGY Pro reviews are required");

  for (const artifact of report.source_artifacts ?? []) {
    const absolutePath = resolveArtifact(artifact);
    if (!absolutePath) {
      errors.push(`${artifact.id}: unknown source scope`);
      continue;
    }
    const exists = fs.existsSync(absolutePath);
    if (artifact.required && !exists) errors.push(`${artifact.id}: required source is missing`);
    if (exists && artifact.sha256 !== sha256File(absolutePath)) errors.push(`${artifact.id}: stale source hash`);
    if (!exists && artifact.sha256 !== null) errors.push(`${artifact.id}: absent optional source must have a null hash`);
  }

  if (report.asset_decision?.missing_runtime_visuals !== 0 && report.asset_decision?.new_visual_generation_now !== true) errors.push("missing visuals require a bounded generation decision");
  if (report.asset_decision?.audio_human_listening_proven !== (audioRuntime.human_listening_proven === true)) errors.push("false human audio proof");
  if (report.asset_decision?.p2_p4_bgm_present !== audioRuntime.present_files?.bgm) errors.push("BGM presence drift");
  for (const [stageId, expectedCount] of [["P2-08", 7], ["P3-07", 5], ["P4-07", 12]]) {
    const stage = stageById(report, stageId);
    if (stage?.complete && (stage.asset_plan?.bgm?.length !== expectedCount
      || stage.asset_plan.bgm.some((asset) => !String(asset.state).startsWith("present")))) {
      errors.push(`${stageId}: audio stage completed with missing Part BGM inputs`);
    }
  }

  const allPartsRelease = expectedParts.every((partId) => releaseComplete(partId));
  const finalPrerequisites = allPartsRelease && campaign.campaign_970_proven === true && campaign.release_go_allowed === true;
  if (report.all_parts_release_ready !== allPartsRelease) errors.push("all-Parts release readiness drift");
  if (report.release_go_allowed === true && !finalPrerequisites) errors.push("false final GO detected");
  if (report.web_pwa_release_go_allowed === true && (!finalPrerequisites || campaign.web_pwa_release_go_allowed !== true)) errors.push("false Web/PWA GO detected");
  if (report.toss_release_go_allowed === true && (!finalPrerequisites || campaign.toss_release_go_allowed !== true)) errors.push("false Toss GO detected");
  return errors;
}

const working = clone(roadmap);
applyMutation(working);
const errors = validate(working);

if (mutation) {
  const expected = {
    "--self-test-missing-step": "exactly forty stages",
    "--self-test-candidate-as-release": "candidate substituted for release evidence",
    "--self-test-skip-dependency": "completed with incomplete dependency",
    "--self-test-false-human-proof": "false human audio proof",
    "--self-test-false-final-go": "false final GO detected",
    "--self-test-stale-source": "stale source hash",
    "--self-test-missing-asset-binding": "asset lacks id, binding, or state"
  }[mutation];
  if (!expected || !errors.some((error) => error.includes(expected))) process.exit(1);
  console.log(`[part1-4-detailed-roadmap] negative mutation detected ${mutation}`);
  process.exit(0);
}

const checks = [
  { id: "ROADMAP-001", pass: roadmap.parts?.length === 4 && roadmap.parts.every((part) => part.stages?.length === 10), detail: "four Part plans expose exactly ten ordered stages each" },
  { id: "ROADMAP-002", pass: roadmap.parts?.flatMap((part) => part.stages).length === 40, detail: "roadmap exposes exactly forty stages" },
  { id: "ROADMAP-003", pass: errors.every((error) => !error.includes("stale source hash")), detail: "all required repo and AGY review source hashes are current" },
  { id: "ROADMAP-004", pass: roadmap.parallel_directors?.length === 4, detail: "four advisory Part directors are registered with read-only review boundaries" },
  { id: "ROADMAP-005", pass: roadmap.asset_decision?.missing_runtime_visuals === 0 && roadmap.asset_decision?.new_visual_generation_now === false, detail: "resolved visuals are preserved until a current-fingerprint human reject creates a bounded replacement task" },
  { id: "ROADMAP-006", pass: roadmap.asset_decision?.p2_p4_bgm_present === 0 && roadmap.asset_decision?.p2_p4_bgm_required === 24, detail: "twenty-four missing BGM inputs remain explicit and unscored" },
  { id: "ROADMAP-007", pass: roadmap.asset_decision?.p2_p4_sfx_present === 18
    && roadmap.asset_decision?.p2_p4_sfx_required === 18
    && roadmap.asset_decision?.p2_p4_tts_present === 6
    && roadmap.asset_decision?.p2_p4_tts_required === 40
    && roadmap.asset_decision?.audio_human_listening_proven === false,
  detail: "18/18 technical SFX and 6/40 generated Voice anchors remain separate from human listening" },
  { id: "ROADMAP-008", pass: roadmap.parts?.every((part) => part.release_evidence_score === scorePart(part.part_id)?.release_evidence_score), detail: "candidate and release scores remain separate" },
  { id: "ROADMAP-009", pass: roadmap.release_go_allowed === false && roadmap.web_pwa_release_go_allowed === false && roadmap.toss_release_go_allowed === false, detail: "all final distribution gates remain false" },
  { id: "ROADMAP-010", pass: errors.length === 0, detail: errors.length === 0 ? "all schema, dependency, asset-binding, proof, source, and GO guards pass" : errors.join("; ") }
];

const audit = {
  schema: "donggrol.part1_4.detailed_40_step_roadmap_audit.v2",
  generated_at: new Date().toISOString(),
  roadmap_sha256: sha256File(roadmapPath),
  pass: checks.every((entry) => entry.pass) && errors.length === 0,
  status: errors.length === 0 ? "roadmap_ready_goal_active_release_blocked" : "roadmap_invalid",
  checks,
  validation_errors: errors,
  release_go_allowed: false
};

fs.writeFileSync(outJson, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
fs.writeFileSync(
  outMd,
  `${[
    "# P1-P4 Detailed 40-Step Roadmap Audit",
    "",
    `- pass: ${audit.pass}`,
    `- status: ${audit.status}`,
    `- roadmap sha256: ${audit.roadmap_sha256}`,
    `- release GO: ${audit.release_go_allowed}`,
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...checks.map((entry) => `| ${entry.id} | ${entry.pass} | ${entry.detail} |`),
    ""
  ].join("\n")}\n`,
  "utf8"
);

console.log(`[part1-4-detailed-roadmap-audit] pass=${audit.pass} checks=${checks.filter((entry) => entry.pass).length}/${checks.length} stages=40 release=NO-GO`);
if (!audit.pass) process.exit(1);
