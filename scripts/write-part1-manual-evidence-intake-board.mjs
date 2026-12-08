import crypto from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_BOARD.md");
const htmlOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html");

const sourceArtifacts = [
  "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json",
  "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
];

const laneDefinitions = [
  {
    id: "tts_listening_ready_for_operator",
    title: "TTS listening scores",
    status: "ready_for_operator_input",
    gate: "MANUAL-001",
  },
  {
    id: "tts_regen_decision_ready_for_operator",
    title: "TTS regeneration or waiver decisions",
    status: "ready_for_operator_input",
    gate: "MANUAL-002",
  },
  {
    id: "mobile_physical_capture_required",
    title: "Physical mobile or Toss-like capture",
    status: "physical_device_required",
    gate: "MANUAL-003",
  },
  {
    id: "asset_proof_waiting_for_assets",
    title: "Screenshot/video asset proof sidecars",
    status: "waiting_for_assets",
    gate: "MANUAL-003",
  },
  {
    id: "session_challenge_ready_to_display",
    title: "Current session challenge display",
    status: "ready_for_operator_input",
    gate: "MANUAL-003",
  },
  {
    id: "import_blocked_until_manual_gates",
    title: "Import unlock",
    status: "blocked_until_filled_evidence",
    gate: "IMPORT",
  },
  {
    id: "post_manual_waiting_for_import",
    title: "Post-manual review and final chain",
    status: "blocked_until_filled_evidence",
    gate: "RELEASE-001",
  },
  {
    id: "final_completion_waiting_for_review",
    title: "Final completion proof",
    status: "blocked_until_filled_evidence",
    gate: "GOAL-001",
  },
];

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function repoPath(value) {
  return String(value ?? "").replaceAll("\\", "/");
}

async function snapshot(relativePath) {
  const fullPath = path.join(root, relativePath);
  try {
    const info = await stat(fullPath);
    const buffer = await readFile(fullPath);
    return {
      file: repoPath(relativePath),
      exists: true,
      bytes: info.size,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    };
  } catch {
    return { file: repoPath(relativePath), exists: false, bytes: 0, sha256: null };
  }
}

function pendingScorecardItems(scorecard) {
  return (scorecard.items ?? [])
    .filter((item) => item?.floor_proven !== true)
    .map((item) => ({
      id: item.id,
      title: item.title,
      proof_class: item.proof_class,
      score: Number(item.score ?? 0),
      floor: Number(item.floor ?? 48),
      next_action: item.next_action ?? "",
    }));
}

function laneForField(field, assetCount) {
  if (field.gate === "MANUAL-001") return "tts_listening_ready_for_operator";
  if (field.gate === "MANUAL-002") return "tts_regen_decision_ready_for_operator";
  if (field.gate === "IMPORT") return "import_blocked_until_manual_gates";
  if (["FIELD-010", "FIELD-014"].includes(field.id)) {
    return assetCount > 0 ? "mobile_physical_capture_required" : "asset_proof_waiting_for_assets";
  }
  if (["FIELD-013", "FIELD-015"].includes(field.id)) return "session_challenge_ready_to_display";
  if (field.gate === "MANUAL-003") return "mobile_physical_capture_required";
  return "post_manual_waiting_for_import";
}

function statusForLane(laneId, fieldStatus) {
  if (fieldStatus === "pass") return "complete";
  const lane = laneDefinitions.find((item) => item.id === laneId);
  return lane?.status ?? "pending";
}

function checklistItems(doctor, assetCount) {
  return (doctor.field_checklist ?? []).map((field) => {
    const lane = laneForField(field, assetCount);
    return {
      id: field.id,
      source: "doctor",
      gate: field.gate,
      lane,
      status: statusForLane(lane, field.status),
      original_status: field.status,
      target: field.target,
      ready_when: field.ready_when,
      source_artifact: field.source,
    };
  });
}

function blockerItems(scorecard) {
  return (scorecard.remaining_blockers ?? []).map((blocker) => {
    const lane =
      blocker.id === "RELEASE-001"
        ? "post_manual_waiting_for_import"
        : blocker.id === "GOAL-001"
          ? "final_completion_waiting_for_review"
          : blocker.id === "MANUAL-001"
            ? "tts_listening_ready_for_operator"
            : blocker.id === "MANUAL-002"
              ? "tts_regen_decision_ready_for_operator"
              : "mobile_physical_capture_required";
    return {
      id: blocker.id,
      source: "scorecard_blocker",
      gate: blocker.id,
      lane,
      status: blocker.status ?? "pending_external",
      tracked: blocker.tracked === true,
      required_action: blocker.required_action ?? "",
    };
  });
}

function laneGroups(items) {
  return laneDefinitions.map((lane) => {
    const laneItems = items.filter((item) => item.lane === lane.id);
    return {
      ...lane,
      item_count: laneItems.length,
      items: laneItems.map((item) => item.id),
    };
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderMarkdown(board) {
  const checklistRows = board.checklist_items.map(
    (item) =>
      `| ${item.id} | ${item.gate} | ${item.lane} | ${item.status} | ${String(item.target ?? "").replaceAll("|", "/")} | ${String(item.ready_when ?? "").replaceAll("|", "/")} |`,
  );
  const laneRows = board.lanes.map(
    (lane) => `| ${lane.id} | ${lane.gate} | ${lane.status} | ${lane.item_count} | ${lane.items.join(", ")} |`,
  );
  const scoreRows = board.scorecard.pending_items.map(
    (item) => `| ${item.id} | ${item.score}/${item.floor} | ${item.title} | ${String(item.next_action).replaceAll("|", "/")} |`,
  );
  const artifactRows = board.source_artifacts.map(
    (item) => `| ${item.file} | ${item.exists} | ${item.sha256 ?? "missing"} |`,
  );
  return [
    "# Part 1 Manual Evidence Intake Board",
    "",
    `- generated_at: ${board.generated_at}`,
    `- status: ${board.status}`,
    `- public_go_allowed: ${board.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${board.manual_score_autofill_allowed}`,
    `- writes_filled_evidence: ${board.writes_filled_evidence}`,
    `- status_headline: ${board.scorecard.score_semantics.status_headline}`,
    `- release_evidence_score: ${board.scorecard.score_semantics.release_evidence_score}/1000`,
    `- conservative_total: ${board.scorecard.conservative_total}/1000 (${board.scorecard.score_semantics.conservative_total_usage})`,
    `- floor_proven: ${board.scorecard.items_floor_proven}/${board.scorecard.item_count}`,
    `- pending_scorecard_items: ${board.scorecard.pending_ids.join(", ")}`,
    `- doctor_status: ${board.doctor.status}`,
    `- field_checklist_pending: ${board.doctor.field_checklist_pending}/${board.doctor.field_checklist_total}`,
    `- asset_count: ${board.asset_evidence.asset_count}`,
    `- proof_template_count: ${board.asset_evidence.proof_template_count}`,
    `- proof_binder_status: ${board.asset_evidence.proof_binder_status}`,
    `- proof_binder_audit_pass: ${board.asset_evidence.proof_binder_audit_pass}`,
    `- proof_binder_writes_sidecars: ${board.asset_evidence.proof_binder_writes_completed_sidecars}`,
    `- challenge_phrase: ${board.challenge.challenge_phrase}`,
    "",
    "## Lanes",
    "",
    "| lane | gate | status | items | ids |",
    "| --- | --- | --- | ---: | --- |",
    ...laneRows,
    "",
    "## Pending 950 Scorecard Items",
    "",
    "| id | score | title | next action |",
    "| --- | ---: | --- | --- |",
    ...scoreRows,
    "",
    "## Doctor Field Checklist",
    "",
    "| id | gate | lane | board status | target | ready when |",
    "| --- | --- | --- | --- | --- | --- |",
    ...checklistRows,
    "",
    "## Next Commands",
    "",
    ...board.next_commands.map((command) => `- \`${command}\``),
    "",
    "## Source Artifacts",
    "",
    "| file | exists | sha256 |",
    "| --- | --- | --- |",
    ...artifactRows,
    "",
  ].join("\n");
}

function renderHtml(board) {
  const lanes = board.lanes
    .map(
      (lane) =>
        `<tr><td>${escapeHtml(lane.id)}</td><td>${escapeHtml(lane.gate)}</td><td>${escapeHtml(lane.status)}</td><td>${escapeHtml(lane.item_count)}</td><td>${escapeHtml(lane.items.join(", "))}</td></tr>`,
    )
    .join("\n");
  const checklist = board.checklist_items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.id)}</td><td>${escapeHtml(item.gate)}</td><td>${escapeHtml(item.lane)}</td><td>${escapeHtml(item.status)}</td><td>${escapeHtml(item.target)}</td><td>${escapeHtml(item.ready_when)}</td></tr>`,
    )
    .join("\n");
  const commands = board.next_commands.map((command) => `<li><code>${escapeHtml(command)}</code></li>`).join("\n");
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Part 1 Manual Evidence Intake Board</title>",
    "<style>",
    "body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:24px;line-height:1.55;color:#1f2937;background:#f8fafc}",
    "main{max-width:1120px;margin:auto}",
    "section{background:#fff;border:1px solid #dbe3ef;border-radius:8px;padding:16px;margin:14px 0}",
    "table{border-collapse:collapse;width:100%;font-size:13px}td,th{border:1px solid #dbe3ef;padding:6px;text-align:left;vertical-align:top}",
    "code{background:#eef2f7;padding:2px 5px;border-radius:4px}",
    ".guard{border-left:4px solid #b91c1c}",
    "</style>",
    "</head>",
    "<body><main>",
    "<h1>Part 1 Manual Evidence Intake Board</h1>",
    `<p><code>${escapeHtml(board.status)}</code> generated at <code>${escapeHtml(board.generated_at)}</code></p>`,
    `<section class="guard"><p>Public GO: <code>${escapeHtml(board.public_go_allowed)}</code> / Autofill: <code>${escapeHtml(board.manual_score_autofill_allowed)}</code> / Writes filled evidence: <code>${escapeHtml(board.writes_filled_evidence)}</code></p></section>`,
    `<section><p><strong>${escapeHtml(board.scorecard.score_semantics.status_headline)}</strong></p><p>Release evidence score: <code>${escapeHtml(board.scorecard.score_semantics.release_evidence_score)}/1000</code> / tracking total: <code>${escapeHtml(board.scorecard.conservative_total)}/1000</code> / floor proven: <code>${escapeHtml(board.scorecard.items_floor_proven)}/${escapeHtml(board.scorecard.item_count)}</code> / pending: <code>${escapeHtml(board.scorecard.pending_ids.join(", "))}</code></p><p>Doctor: <code>${escapeHtml(board.doctor.status)}</code> / checklist pending: <code>${escapeHtml(board.doctor.field_checklist_pending)}/${escapeHtml(board.doctor.field_checklist_total)}</code> / challenge: <code>${escapeHtml(board.challenge.challenge_phrase)}</code></p></section>`,
    "<section><h2>Lanes</h2><table><thead><tr><th>lane</th><th>gate</th><th>status</th><th>items</th><th>ids</th></tr></thead><tbody>",
    lanes,
    "</tbody></table></section>",
    "<section><h2>Doctor Field Checklist</h2><table><thead><tr><th>id</th><th>gate</th><th>lane</th><th>status</th><th>target</th><th>ready when</th></tr></thead><tbody>",
    checklist,
    "</tbody></table></section>",
    "<section><h2>Next Commands</h2><ol>",
    commands,
    "</ol></section>",
    "</main></body></html>",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [
  scorecard,
  doctor,
  intake,
  assetManifest,
  proofTemplates,
  proofTemplatesAudit,
  proofBinder,
  proofBinderAudit,
  challenge,
  challengeAudit,
  ttsExportTemplate,
  ttsExportTemplateAudit,
] =
  await Promise.all([
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json"),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json"),
    readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json"),
    readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json"),
    readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json"),
    readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json"),
  ]);

const assetCount = Number(assetManifest.files?.length ?? proofTemplates.asset_count ?? 0);
const doctorItems = checklistItems(doctor, assetCount);
const blockers = blockerItems(scorecard);
const allLaneItems = [...doctorItems, ...blockers];
const pendingItems = pendingScorecardItems(scorecard);
const pendingIds = pendingItems.map((item) => item.id);

const board = {
  schema: "donggrol.part1.manual_evidence_intake_board.v1",
  generated_at: new Date().toISOString(),
  pass: true,
  status: doctor.import_ready === true ? "ready_for_import" : "waiting_for_operator_evidence",
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  writes_filled_evidence: false,
  filled_evidence_target: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  scorecard: {
    artifact: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
    conservative_total: Number(scorecard.conservative_total ?? 0),
    score_assumption_guard_pass: scorecard.score_assumption_guard_pass === true,
    score_semantics: {
      status_headline: scorecard.score_semantics?.status_headline ?? "RELEASE BLOCKED: score semantics unavailable",
      release_evidence_score: Number(scorecard.score_semantics?.release_evidence_score ?? 0),
      release_evidence_meets_950: scorecard.score_semantics?.release_evidence_meets_950 === true,
      proven_score: Number(scorecard.score_semantics?.proven_score ?? 0),
      proven_score_max: Number(scorecard.score_semantics?.proven_score_max ?? 0),
      unverified_pending_score: Number(scorecard.score_semantics?.unverified_pending_score ?? 0),
      unverified_pending_score_max: Number(scorecard.score_semantics?.unverified_pending_score_max ?? 0),
      conservative_total_usage:
        scorecard.score_semantics?.conservative_total_usage ?? "product_value_tracking_not_release_readiness",
      pending_manual_ids: scorecard.score_semantics?.pending_manual_ids ?? pendingIds,
    },
    item_count: Number(scorecard.item_count ?? 0),
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    manual_only_items_below_floor: Number(scorecard.manual_only_items_below_floor ?? 0),
    pending_ids: pendingIds,
    pending_items: pendingItems,
  },
  doctor: {
    artifact: "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
    status: doctor.status ?? "unknown",
    pass: doctor.pass === true,
    public_go_allowed: doctor.public_go_allowed === true,
    import_ready: doctor.import_ready === true,
    real_evidence_ready: doctor.real_evidence_ready === true,
    unsafe_false_ready_detected: doctor.unsafe_false_ready_detected === true,
    field_checklist_total: Number(doctor.field_checklist_total ?? (doctor.field_checklist ?? []).length),
    field_checklist_pending: Number(
      doctor.field_checklist_pending ?? (doctor.field_checklist ?? []).filter((item) => item.status !== "pass").length,
    ),
  },
  intake: {
    artifact: "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json",
    status: intake.status ?? "unknown",
    pass: intake.pass === true,
    filled_exists: intake.filled_evidence?.exists === true,
    import_allowed_now: intake.import_allowed_now === true,
    downloads_scanned: intake.file_policy?.downloads_scanned === true,
  },
  asset_evidence: {
    manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    asset_count: assetCount,
    screenshot_count: Number(assetManifest.screenshot_count ?? assetManifest.screenshots ?? 0),
    video_count: Number(assetManifest.video_count ?? assetManifest.videos ?? 0),
    ready_for_manual_003_hash_entry: assetManifest.ready_for_manual_003_hash_entry === true,
    proof_templates: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json",
    proof_template_status: proofTemplates.status ?? "unknown",
    proof_template_count: Number(proofTemplates.template_count ?? 0),
    proof_template_audit_pass: proofTemplatesAudit.pass === true,
    proof_binder: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json",
    proof_binder_status: proofBinder.status ?? "unknown",
    proof_binder_audit_pass: proofBinderAudit.pass === true,
    proof_binder_writes_completed_sidecars: proofBinder.writes_completed_proof_sidecars === true,
  },
  tts_export_template: {
    artifact: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json",
    markdown: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md",
    audit: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json",
    audit_pass: ttsExportTemplateAudit.pass === true,
    status: ttsExportTemplateAudit.status ?? "unknown",
    rows: Number((ttsExportTemplate.rows ?? []).length),
    pending_rows: Number(ttsExportTemplateAudit.metrics?.pending_rows ?? 0),
    scored_rows: Number(ttsExportTemplateAudit.metrics?.scored_rows ?? 0),
    decided_rows: Number(ttsExportTemplate.decided_rows ?? 0),
    ready_for_manual_import: ttsExportTemplate.ready_for_manual_import === true,
    public_go_allowed: ttsExportTemplate.public_go_allowed === true,
    manual_score_autofill_allowed: ttsExportTemplate.manual_score_autofill_allowed === true,
    scorecard_950_14_status: ttsExportTemplateAudit.scorecard_950_14_status ?? "pending_manual",
  },
  challenge: {
    artifact: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    audit: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json",
    audit_pass: challengeAudit.pass === true,
    challenge_nonce: challenge.challenge_nonce ?? "",
    challenge_phrase: challenge.challenge_phrase ?? "",
    challenge_source_hash: challenge.challenge_source_hash ?? "",
  },
  summary: {
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    writes_filled_evidence: false,
    field_checklist_total: Number(doctor.field_checklist_total ?? (doctor.field_checklist ?? []).length),
    field_checklist_pending: Number(
      doctor.field_checklist_pending ?? (doctor.field_checklist ?? []).filter((item) => item.status !== "pass").length,
    ),
    pending_scorecard_items: pendingIds,
    ready_for_operator_input_count: doctorItems.filter((item) => item.status === "ready_for_operator_input").length,
    waiting_for_asset_count: doctorItems.filter((item) => item.status === "waiting_for_assets").length,
    blocked_until_filled_evidence_count: allLaneItems.filter((item) => item.status === "blocked_until_filled_evidence").length,
    asset_count: assetCount,
    proof_template_count: Number(proofTemplates.template_count ?? 0),
    proof_binder_status: proofBinder.status ?? "unknown",
    proof_binder_writes_completed_sidecars: proofBinder.writes_completed_proof_sidecars === true,
    tts_export_template_status: ttsExportTemplateAudit.status ?? "unknown",
    tts_export_template_ready_for_manual_import: ttsExportTemplate.ready_for_manual_import === true,
    challenge_phrase: challenge.challenge_phrase ?? "",
  },
  checklist_items: doctorItems,
  blocker_items: blockers,
  lanes: laneGroups(allLaneItems),
  lane_coverage: {
    gates: [...new Set(allLaneItems.map((item) => item.gate))],
    blocker_ids: blockers.map((item) => item.id),
  },
  next_commands: [
    "npm run ops:part1:manual-workbench",
    "npm run qa:part1:manual-workbench",
    "npm run ops:part1:tts-export-template",
    "npm run qa:part1:tts-export-template",
    "npm run qa:part1:tts-export-template-negative",
    "npm run qa:part1:tts-human-listening-export",
    "npm run ops:part1:evidence-assets",
    "npm run ops:part1:evidence-asset-proof-templates",
    "npm run ops:part1:evidence-asset-proof-bind",
    "npm run qa:part1:evidence-asset-proof-bind",
    "npm run qa:part1:evidence-asset-proof-bind-negative",
    "npm run ops:part1:manual-intake-status",
    "npm run ops:part1:manual-intake-board",
    "npm run qa:part1:manual-intake-board",
    "npm run ops:part1:manual-evidence-doctor",
    "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    "npm run qa:part1:post-manual-98 -- --require-ready",
    "npm run qa:part1:950-scorecard",
    "npm run qa:part1:final-evidence-closure",
    "npm run qa:part1:completion-path",
  ],
  source_artifacts: await Promise.all(sourceArtifacts.map(snapshot)),
};

await writeFile(jsonOutput, `${JSON.stringify(board, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(board), "utf8");
await writeFile(htmlOutput, renderHtml(board), "utf8");

console.log(
  JSON.stringify(
    {
      schema: board.schema,
      generated_at: board.generated_at,
      status: board.status,
      public_go_allowed: board.public_go_allowed,
      manual_score_autofill_allowed: board.manual_score_autofill_allowed,
      writes_filled_evidence: board.writes_filled_evidence,
      scorecard_conservative_total: board.scorecard.conservative_total,
      release_evidence_score: board.scorecard.score_semantics.release_evidence_score,
      score_assumption_guard_pass: board.scorecard.score_assumption_guard_pass,
      pending_scorecard_items: board.scorecard.pending_ids,
      field_checklist_total: board.doctor.field_checklist_total,
      field_checklist_pending: board.doctor.field_checklist_pending,
      ready_for_operator_input_count: board.summary.ready_for_operator_input_count,
      waiting_for_asset_count: board.summary.waiting_for_asset_count,
      blocked_until_filled_evidence_count: board.summary.blocked_until_filled_evidence_count,
      asset_count: board.asset_evidence.asset_count,
      proof_template_count: board.asset_evidence.proof_template_count,
      proof_binder_status: board.asset_evidence.proof_binder_status,
      proof_binder_audit_pass: board.asset_evidence.proof_binder_audit_pass,
      proof_binder_writes_sidecars: board.asset_evidence.proof_binder_writes_completed_sidecars,
      tts_export_template_status: board.tts_export_template.status,
      tts_export_template_audit_pass: board.tts_export_template.audit_pass,
      tts_export_template_rows: board.tts_export_template.rows,
      tts_export_template_ready_for_manual_import: board.tts_export_template.ready_for_manual_import,
      challenge_phrase: board.challenge.challenge_phrase,
      lanes: board.lanes.length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
      html: path.relative(root, htmlOutput),
    },
    null,
    2,
  ),
);
