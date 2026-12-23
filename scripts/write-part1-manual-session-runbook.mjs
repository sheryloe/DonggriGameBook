import crypto from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md");

const sourceArtifacts = [
  "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
  "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  "docs/ops/PART1_MANUAL_GO_KIT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
];

const requiredFollowUpCommands = [
  "npm run ops:part1:manual-workbench",
  "npm run qa:part1:manual-workbench",
  "npm run qa:part1:manual-workbench-session",
  "npm run ops:part1:manual-session",
  "npm run qa:part1:manual-session",
  "npm run ops:part1:manual-go-kit",
  "npm run qa:part1:manual-go-kit",
  "npm run ops:part1:evidence-assets",
  "npm run qa:part1:evidence-assets",
  "npm run ops:part1:manual-evidence-doctor",
  "npm run qa:part1:manual-evidence-doctor",
  "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  "npm run qa:part1:gates",
  "npm run ops:part1:post-manual-template",
  "npm run qa:part1:post-manual-template",
  "node scripts/write-part1-release-candidate-manifest.mjs",
  "npm run qa:part1:release-candidate",
  "npm run qa:part1:post-manual-contract",
  "npm run ops:part1:post-manual-review-packet",
  "npm run qa:part1:post-manual-review-packet",
  "npm run ops:part1:post-manual-gemini-prompt",
  "npm run qa:part1:post-manual-gemini-prompt",
  "create docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json from the template using real reviewer evidence",
  "node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint",
  "npm run qa:part1:post-manual-98 -- --require-ready",
  "npm run qa:part1:950-scorecard",
  "npm run qa:part1:98-evidence",
  "npm run qa:part1:goal",
  "npm run qa:part1:final-evidence-closure",
  "npm run qa:part1:completion-path",
];

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function snapshot(relativePath) {
  const fullPath = path.join(root, relativePath);
  try {
    const info = await stat(fullPath);
    const buffer = await readFile(fullPath);
    return {
      file: relativePath,
      exists: true,
      bytes: info.size,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    };
  } catch {
    return { file: relativePath, exists: false, bytes: 0, sha256: null };
  }
}

function countReadyLines(comparison, provider) {
  return (comparison?.lines ?? []).filter((line) => line?.[provider]?.exists === true).length;
}

function pendingBlockerCount(goalBlockers) {
  const numeric = Number(goalBlockers?.pending_blocker_count ?? goalBlockers?.pending_blockers ?? NaN);
  return Number.isFinite(numeric) ? numeric : 5;
}

function pendingBlockers(goalBlockers) {
  const candidates = [
    goalBlockers?.pending_blocker_details,
    goalBlockers?.pending_details,
    goalBlockers?.blockers,
    goalBlockers?.remaining,
  ].find((value) => Array.isArray(value));
  if (candidates) return candidates.map((item) => (typeof item === "string" ? item : JSON.stringify(item)));
  return [
    "TTS 20-line human listening average >=90 and critical defects 0",
    "TTS regen or waiver decision recorded with owner notes",
    "physical mobile 360-430px first 3 minutes score >=90 with audio unlock pass",
    "post-manual Gemini/director 98+ review from real manual evidence",
    "final 950 scorecard/final closure/completion-path rerun after manual and review evidence",
  ];
}

function manualProofCommands(manualProof) {
  const direct = manualProof?.next_commands_after_real_evidence;
  if (Array.isArray(direct) && direct.length > 0) return direct;
  const commandRows = manualProof?.commands_to_audit;
  if (Array.isArray(commandRows) && commandRows.length > 0) {
    return commandRows.map((row) => row.command).filter(Boolean);
  }
  return [];
}

function orderedCommands(commands) {
  const seen = new Set();
  return [...requiredFollowUpCommands, ...(commands ?? [])].filter((command) => {
    if (!command || seen.has(command)) return false;
    seen.add(command);
    return true;
  });
}

function pendingScorecardItems(scorecard) {
  return (scorecard?.items ?? [])
    .filter((item) => item?.floor_proven !== true)
    .map((item) => ({
      id: item.id,
      title: item.title,
      score: item.score,
      next_action: item.next_action,
    }));
}

function replacePipes(value) {
  return String(value ?? "").replaceAll("|", "/");
}

function markdown(runbook) {
  return [
    "# Part 1 950+ 수동 증거 세션 Runbook",
    "",
    `- generated_at: ${runbook.generated_at}`,
    `- public_go_allowed: ${runbook.public_go_allowed}`,
    `- scorecard: ${runbook.scorecard.conservative_total}/1000`,
    `- floor_proven: ${runbook.scorecard.items_floor_proven}/${runbook.scorecard.item_count}`,
    `- all_items_48_plus_proven: ${runbook.scorecard.all_items_48_plus_proven}`,
    `- pending_scorecard_items: ${runbook.scorecard.pending_items.map((item) => item.id).join(", ")}`,
    `- manual_evidence_doctor_status: ${runbook.manual_evidence_doctor.status}`,
    `- manual_evidence_field_checklist: ${runbook.manual_evidence_doctor.field_checklist_pending}/${runbook.manual_evidence_doctor.field_checklist_total} pending`,
    `- pending_blocker_count: ${runbook.pending_blocker_count}`,
    `- runtime_audio_set_fingerprint: ${runbook.fingerprints.runtime_audio_set_fingerprint}`,
    "",
    "## 목적",
    "",
    "이 runbook은 954/1000에서 멈춘 상태를 20/20 항목 48점 이상 증명으로 끌어올리기 위한 10단계 실행 순서다. 자동 점수는 이미 950을 넘었지만, 실제 인간 TTS 청취, 실제 모바일/Toss-like WebView 증거, post-manual review, final closure가 들어오기 전에는 Public GO를 열지 않는다.",
    "",
    "## 남은 950 항목",
    "",
    "| id | score | title | next_action |",
    "| --- | --- | --- | --- |",
    ...runbook.scorecard.pending_items.map(
      (item) => `| ${item.id} | ${item.score} | ${replacePipes(item.title)} | ${replacePipes(item.next_action)} |`,
    ),
    "",
    "## 필드 체크리스트",
    "",
    "| id | gate | status | target | ready_when |",
    "| --- | --- | --- | --- | --- |",
    ...runbook.manual_evidence_doctor.field_checklist.map(
      (item) => `| ${item.id} | ${item.gate} | ${item.status} | ${replacePipes(item.target)} | ${replacePipes(item.ready_when)} |`,
    ),
    "",
    "## 입력 산출물",
    "",
    "| artifact | exists | sha256 |",
    "| --- | --- | --- |",
    ...runbook.source_artifacts.map((item) => `| ${item.file} | ${item.exists} | ${item.sha256 ?? "missing"} |`),
    "",
    "## 10단계 해결 순서",
    "",
    ...runbook.session_steps.map((step) => `${step.order}. ${step.title}\n   - ${step.evidence}`),
    "",
    "## 수동 증거 후속 명령",
    "",
    ...runbook.follow_up_commands.map((command) => `- \`${command}\``),
    "",
    "## 판정 기준",
    "",
    "- TTS selected average는 90 이상이어야 한다.",
    "- TTS critical defect는 0이어야 한다.",
    "- regen_needed 또는 waive 선택 시 owner와 근거 note가 필요하다.",
    "- 실제 모바일 viewport는 360-430px이어야 한다.",
    "- mobile first-three-minute score는 90 이상이어야 한다.",
    "- mobile audio unlock은 pass여야 한다.",
    "- screenshot/video 증거가 있으면 SHA-256과 manifest link가 있어야 한다.",
    "- post-manual Gemini/director review는 실제 수동 증거 fingerprint를 사용해야 한다.",
    "- 모든 조건이 닫힌 뒤에만 950 scorecard, final evidence closure, completion path를 다시 실행한다.",
    "",
    "## 현재 판정",
    "",
    runbook.public_go_allowed === false
      ? "현재 runbook은 증거 입력 준비 상태만 증명한다. Public GO를 증명하지 않는다."
      : "경고: 이 문서가 Public GO를 열면 안 된다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [
  scorecard,
  preflight,
  sessionPacket,
  ttsReadiness,
  comparison,
  packet,
  workbench,
  doctor,
  manualProof,
  geminiPrompt,
  goalBlockers,
] = await Promise.all([
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  readJson("docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json", {}),
  readJson("docs/ops/PART1_950_MANUAL_SESSION_PACKET.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json", {}),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json", {}),
  readJson("docs/ops/PART1_GOAL_BLOCKER_AUDIT.json", {}),
]);

const artifactSnapshots = await Promise.all(sourceArtifacts.map(snapshot));
const followUpCommands = orderedCommands(manualProofCommands(manualProof));
const fieldChecklist = doctor.field_checklist ?? [];
const runtimeFingerprint =
  comparison.runtime_audio_set_fingerprint ??
  workbench.runtime_audio_set_fingerprint ??
  ttsReadiness.runtime_audio_set_fingerprint ??
  "";

const runbook = {
  schema: "donggrol.part1.manual_evidence_session_runbook.v1",
  generated_at: new Date().toISOString(),
  public_go_allowed: false,
  scope: "Part 1 CH01-CH05 all-lenses 950+ manual evidence session",
  source_artifacts: artifactSnapshots,
  scorecard: {
    artifact: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
    conservative_total: Number(scorecard.conservative_total ?? 0),
    item_count: Number(scorecard.item_count ?? 0),
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    pending_items: pendingScorecardItems(scorecard),
  },
  pending_blocker_count: pendingBlockerCount(goalBlockers),
  pending_blockers: pendingBlockers(goalBlockers),
  thresholds: {
    tts_selected_average_min: 90,
    tts_critical_defect_max: 0,
    mobile_viewport_min: 360,
    mobile_viewport_max: 430,
    mobile_first_three_minute_min: 90,
    audio_unlock_required: true,
  },
  readiness: {
    tts_readiness_pass: ttsReadiness.pass === true,
    tts_readiness_total: ttsReadiness.summary?.total ?? null,
    comparison_lines: (comparison.lines ?? []).length,
    runtime_ready: countReadyLines(comparison, "runtime"),
    chatterbox_ready: countReadyLines(comparison, "chatterbox"),
    manual_packet_schema: packet.schema ?? null,
    workbench_lines: (workbench.lines ?? []).length,
    workbench_runtime_ready: workbench.summary?.runtime_ready ?? null,
    workbench_chatterbox_ready: workbench.summary?.chatterbox_ready ?? null,
    manual_execution_ready: preflight.manual_execution_ready === true,
    manual_session_ready_to_execute: sessionPacket.ready_to_execute_manual_session === true,
    post_manual_gemini_ready: geminiPrompt.ready_for_post_manual_review === true,
  },
  manual_evidence_doctor: {
    artifact: "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
    status: doctor.status ?? "unknown",
    pass: doctor.pass === true,
    import_ready: doctor.import_ready === true,
    real_evidence_ready: doctor.real_evidence_ready === true,
    public_go_allowed: doctor.public_go_allowed === true,
    field_checklist_total: Number(doctor.field_checklist_total ?? fieldChecklist.length),
    field_checklist_pending: Number(
      doctor.field_checklist_pending ?? fieldChecklist.filter((item) => item.status !== "pass").length,
    ),
    field_checklist: fieldChecklist,
  },
  fingerprints: {
    runtime_audio_set_fingerprint: runtimeFingerprint,
    manual_packet_source_fingerprint: packet.source_fingerprint ?? null,
    comparison_packet_generated_at: comparison.generated_at ?? null,
    workbench_generated_at: workbench.generated_at ?? null,
    post_manual_review_source_fingerprint: geminiPrompt.review_source_fingerprint ?? null,
  },
  input_workbench: "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
  expected_export: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  expected_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  post_manual_status_artifact: "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  gemini_usage_log: "docs/ops/PART1_GEMINI_USAGE_LOG.json",
  session_steps: [
    {
      order: 1,
      title: "Refresh the 950 scorecard and open the run surfaces",
      evidence: "Confirm conservative_total >= 950, floor_proven is still 16/20 until real evidence, then open the Manual GO Kit, session packet, doctor, workbench, and TTS comparison packet.",
    },
    {
      order: 2,
      title: "Verify TTS source fingerprint before listening",
      evidence: "Confirm runtime_audio_set_fingerprint matches the current TTS comparison packet and filled template source fingerprint.",
    },
    {
      order: 3,
      title: "Score all 20 TTS lines by human listening",
      evidence: "Fill acting, Korean, scene, technical, runtime, total, and note fields for all 20 rows; average must be >=90 and critical defects must be 0.",
    },
    {
      order: 4,
      title: "Record runtime versus Chatterbox decisions",
      evidence: "Choose keep_runtime, promote_chatterbox, regen_candidate, or waiver for exactly 20 rows and add owner notes for regen or waiver.",
    },
    {
      order: 5,
      title: "Run physical mobile or Toss-like WebView playthrough",
      evidence: "Use a real 360-430px phone/WebView, play the first 3 minutes, record score >=90, back/scroll behavior, and audio unlock pass.",
    },
    {
      order: 6,
      title: "Capture and hash screenshot or video proof",
      evidence: "Place screenshot/video under docs/ops/manual-evidence-assets, run the asset manifest, and link at least one SHA-256 from the filled evidence JSON.",
    },
    {
      order: 7,
      title: "Run the manual evidence doctor before import",
      evidence: "Run ops and QA doctor commands; import only when status is import_ready, real_evidence_ready is true, and field_checklist_pending is 0.",
    },
    {
      order: 8,
      title: "Import the filled evidence and rerun public gates",
      evidence: "Import docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then rerun gates and manual proof audits; keep Public GO closed if any gate is pending.",
    },
    {
      order: 9,
      title: "Run post-manual Gemini and director review",
      evidence: "Generate the post-manual review packet and Gemini prompt only after imported real evidence is ready, then create the director status JSON from real reviewer evidence.",
    },
    {
      order: 10,
      title: "Rerun 950 scorecard, final closure, and completion path",
      evidence: "Require 20/20 floor-proven scorecard, fresh release candidate, passing final evidence closure, and completion path before declaring the goal done.",
    },
  ],
  follow_up_commands: followUpCommands,
};

await writeFile(jsonOutput, `${JSON.stringify(runbook, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(runbook), "utf8");

console.log(
  JSON.stringify(
    {
      schema: runbook.schema,
      generated_at: runbook.generated_at,
      public_go_allowed: runbook.public_go_allowed,
      scorecard_conservative_total: runbook.scorecard.conservative_total,
      scorecard_items_floor_proven: runbook.scorecard.items_floor_proven,
      scorecard_item_count: runbook.scorecard.item_count,
      pending_scorecard_items: runbook.scorecard.pending_items.map((item) => item.id),
      pending_blocker_count: runbook.pending_blocker_count,
      field_checklist_total: runbook.manual_evidence_doctor.field_checklist_total,
      field_checklist_pending: runbook.manual_evidence_doctor.field_checklist_pending,
      session_steps: runbook.session_steps.length,
      runtime_ready: runbook.readiness.runtime_ready,
      chatterbox_ready: runbook.readiness.chatterbox_ready,
      workbench_lines: runbook.readiness.workbench_lines,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
