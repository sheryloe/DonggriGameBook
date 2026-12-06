import crypto from "node:crypto";
import os from "node:os";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_MANUAL_SESSION_PACKET.json");
const mdOutput = path.join(outputDir, "PART1_950_MANUAL_SESSION_PACKET.md");
const htmlOutput = path.join(outputDir, "PART1_950_MANUAL_SESSION_PACKET.html");

const knownPendingIds = ["950-05", "950-14", "950-17", "950-20"];
const requiredSources = {
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  closeoutBoard: "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
  manualGoKit: "docs/ops/PART1_MANUAL_GO_KIT.json",
  manualStatus: "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  manualEvidencePacket: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
  manualEvidencePacketAudit: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  manualEvidenceDoctor: "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
  manualSessionChallenge: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
  manualSessionChallengeAudit: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json",
  manualCaptureOverlayData: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json",
  manualCaptureOverlayAudit: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json",
  mobileTossCaptureConsole: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json",
  mobileTossCaptureConsoleAudit: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json",
  mobileTossCaptureExportAudit: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json",
  mobileTossCaptureApplyAudit: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json",
  manualFilledTemplate: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
  manualFilledTemplateAudit: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json",
  publicGate: "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  postManual98: "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
  finalClosure: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
  ttsReadiness: "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  ttsComparison: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  ttsComparisonAudit: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json",
  ttsListeningConsole: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json",
  ttsListeningConsoleAudit: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json",
  sessionRunbook: "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json",
  packageJson: "package.json",
};

async function readJson(relativePath, required = true) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (required) throw new Error(`Could not read ${relativePath}: ${error.message}`);
    return null;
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

function hasScript(packageJson, name) {
  return Boolean(packageJson?.scripts?.[name]);
}

function commandAvailable(packageJson, command) {
  const match = command.match(/^npm run ([^ ]+)/u);
  if (!match) return true;
  return hasScript(packageJson, match[1]);
}

function localAddresses(port) {
  const addresses = ["http://localhost:5173/"];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) addresses.push(`http://${entry.address}:${port}/`);
    }
  }
  return [...new Set(addresses)];
}

function primaryMobileUrl(urls) {
  return (
    urls.find((url) => /\/\/192\.168\./u.test(url)) ??
    urls.find((url) => /\/\/10\./u.test(url)) ??
    urls.find((url) => /\/\/172\.(1[6-9]|2\d|3[0-1])\./u.test(url)) ??
    urls.find((url) => !url.includes("localhost") && !url.includes("127.0.0.1")) ??
    urls[0] ??
    null
  );
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function laneByItem(board, itemId) {
  return (board?.closeout_lanes ?? []).find((lane) => lane.scorecard_item_id === itemId) ?? null;
}

function manualGate(manualStatus, id) {
  return (manualStatus?.gates ?? []).find((gate) => gate.id === id) ?? null;
}

function phase(config) {
  return {
    id: config.id,
    title: config.title,
    scorecard_item_ids: config.scorecardItemIds,
    gates: config.gates,
    status: config.status,
    current_score: config.currentScore,
    target_score: 48,
    open_artifacts: config.openArtifacts,
    commands: config.commands,
    checklist: config.checklist,
    pass_criteria: config.passCriteria,
    fail_stop: config.failStop,
    no_fabrication_guards: config.noFabricationGuards,
    owner_input_fields: config.ownerInputFields,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Manual Session Packet",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status_headline: ${report.scorecard.score_semantics.status_headline}`,
    `- release_evidence_score: ${report.scorecard.score_semantics.release_evidence_score}/1000`,
    `- conservative_total: ${report.scorecard.conservative_total}/1000 (${report.scorecard.score_semantics.conservative_total_usage})`,
    `- items_floor_proven: ${report.scorecard.items_floor_proven}/${report.scorecard.item_count}`,
    `- all_items_48_plus_proven: ${report.scorecard.all_items_48_plus_proven}`,
    `- ready_to_execute_manual_session: ${report.ready_to_execute_manual_session}`,
    `- ready_for_public_go: ${report.ready_for_public_go}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Why The Goal Is Not Closed",
    "",
    ...report.gap_strategy.why_not_950_complete.map((item) => `- ${item}`),
    "",
    "## Ten-Step Closeout Strategy",
    "",
    ...report.gap_strategy.ten_step_strategy.map((item) => `- ${item.step}. ${item.action}`),
    "",
    "## Operator Phases",
    "",
    "| phase | items | gates | status | target |",
    "| --- | --- | --- | --- | ---: |",
    ...report.operator_phases.map(
      (entry) =>
        `| ${entry.id} | ${entry.scorecard_item_ids.join(", ")} | ${entry.gates.join(", ")} | ${entry.status} | ${entry.target_score}/50 |`,
    ),
    "",
    "## Open First",
    "",
    ...report.open_first.map((item) => `- ${item.label}: \`${item.path}\``),
    "",
    "## Exact Run Order",
    "",
    ...report.exact_run_order.map((step) => `- ${step.order}. ${step.phase}: \`${step.command}\``),
    "",
    "## Phase Details",
    "",
    ...report.operator_phases.flatMap((entry) => [
      `### ${entry.id} ${entry.title}`,
      "",
      `- status: ${entry.status}`,
      `- gates: ${entry.gates.join(", ")}`,
      "- checklist:",
      ...entry.checklist.map((item) => `  - [ ] ${clean(item)}`),
      "- fail stop:",
      ...entry.fail_stop.map((item) => `  - ${clean(item)}`),
      "",
    ]),
    "## No-Fabrication Guards",
    "",
    ...report.no_fabrication_policy.map((guard) => `- ${guard}`),
    "",
  ].join("\n");
}

function renderHtml(report) {
  const openLinks = report.open_first
    .map((item) => `<a class="open-link" href="${escapeHtml(path.basename(item.path))}">${escapeHtml(item.label)}</a>`)
    .join("\n");
  const urlCards = report.mobile_session.dev_server_urls
    .map(
      (url) =>
        `<div class="url-card"><a href="${escapeHtml(url)}">${escapeHtml(url)}</a><button type="button" data-copy="${escapeHtml(url)}">Copy</button></div>`,
    )
    .join("\n");
  const phaseCards = report.operator_phases
    .map(
      (entry) => `<section class="phase">
  <h2>${escapeHtml(entry.id)} ${escapeHtml(entry.title)}</h2>
  <p><strong>Items:</strong> ${escapeHtml(entry.scorecard_item_ids.join(", "))} / <strong>Gates:</strong> ${escapeHtml(entry.gates.join(", "))}</p>
  <p><strong>Status:</strong> ${escapeHtml(entry.status)} / <strong>Target:</strong> ${escapeHtml(entry.target_score)}/50</p>
  <h3>Checklist</h3>
  <ol>${entry.checklist.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>
  <h3>Fail Stop</h3>
  <ul>${entry.fail_stop.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
  <h3>Commands</h3>
  <ul>${entry.commands.map((command) => `<li><code>${escapeHtml(command)}</code></li>`).join("")}</ul>
</section>`,
    )
    .join("\n");
  const runOrder = report.exact_run_order
    .map((step) => `<li><strong>${escapeHtml(step.phase)}</strong><br><code>${escapeHtml(step.command)}</code></li>`)
    .join("\n");
  const guards = report.no_fabrication_policy.map((guard) => `<li>${escapeHtml(guard)}</li>`).join("\n");

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Part 1 950 Manual Session Packet</title>",
    "<style>",
    "body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:0;background:#f7f8fb;color:#172033;line-height:1.55}",
    "main{max-width:1080px;margin:0 auto;padding:24px}",
    "header,section{background:#fff;border:1px solid #d7deea;border-radius:8px;padding:16px;margin:12px 0}",
    ".status{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px}",
    ".metric{background:#f7f8fb;border:1px solid #d7deea;border-radius:6px;padding:10px}",
    ".open-grid,.url-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px}",
    ".open-link,.url-card{display:block;border:1px solid #b8c4d6;border-radius:6px;background:#fff;padding:10px;overflow-wrap:anywhere}",
    ".url-card{display:grid;gap:8px}",
    "button{width:max-content;border:1px solid #8ea0b8;border-radius:6px;background:#fff;padding:6px 10px;cursor:pointer}",
    "code{background:#eef2f7;border-radius:4px;padding:2px 5px}",
    ".warn{border-left:4px solid #b42318}",
    "</style>",
    "</head>",
    "<body>",
    "<main>",
    "<header>",
    "<h1>Part 1 950 Manual Session Packet</h1>",
    `<p>Generated at <code>${escapeHtml(report.generated_at)}</code>. ${escapeHtml(report.scorecard.score_semantics.status_headline)}. This packet prepares the real manual evidence session and keeps Public GO closed.</p>`,
    '<div class="status">',
    `<div class="metric"><strong>Release Evidence</strong><br>${escapeHtml(report.scorecard.score_semantics.release_evidence_score)}/1000</div>`,
    `<div class="metric"><strong>Tracking Total</strong><br>${escapeHtml(report.scorecard.conservative_total)}/1000</div>`,
    `<div class="metric"><strong>Floor Proven</strong><br>${escapeHtml(report.scorecard.items_floor_proven)}/${escapeHtml(report.scorecard.item_count)}</div>`,
    `<div class="metric"><strong>Manual Ready</strong><br>${escapeHtml(report.ready_to_execute_manual_session)}</div>`,
    `<div class="metric"><strong>Public GO</strong><br>${escapeHtml(report.public_go_allowed)}</div>`,
    "</div>",
    "</header>",
    '<section class="warn"><h2>Do Not Skip These Boundaries</h2><ul>',
    guards,
    "</ul></section>",
    "<section><h2>Open First</h2><div class=\"open-grid\">",
    openLinks,
    "</div></section>",
    "<section><h2>Mobile URLs</h2><p>Start <code>npm run dev:part1 -- --host 0.0.0.0</code>, then open one of these on the physical phone.</p><div class=\"url-grid\">",
    urlCards,
    "</div></section>",
    "<section><h2>Exact Run Order</h2><ol>",
    runOrder,
    "</ol></section>",
    phaseCards,
    "</main>",
    "<script>",
    "document.querySelectorAll('[data-copy]').forEach((button)=>button.addEventListener('click',async()=>{const value=button.getAttribute('data-copy');try{await navigator.clipboard.writeText(value);button.textContent='Copied';setTimeout(()=>button.textContent='Copy',1200);}catch{button.textContent=value;}}));",
    "</script>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

const sources = {};
const missingSources = [];
for (const [key, file] of Object.entries(requiredSources)) {
  const value = await readJson(file, false);
  sources[key] = value;
  if (!value) missingSources.push(file);
}

const scorecard = sources.scorecard ?? {};
const board = sources.closeoutBoard ?? {};
const manualGoKit = sources.manualGoKit ?? {};
const packageJson = sources.packageJson ?? {};
const scorecardPendingIds = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id);
const pendingIds = board?.scorecard?.pending_ids ?? scorecardPendingIds;
const unknownPendingIds = pendingIds.filter((id) => !knownPendingIds.includes(id));
const missingKnownPendingIds = knownPendingIds.filter((id) => !pendingIds.includes(id));
const laneIds = (board.closeout_lanes ?? []).map((lane) => lane.scorecard_item_id);
const mobileUrls = manualGoKit?.mobile?.dev_server_urls?.length ? manualGoKit.mobile.dev_server_urls : localAddresses(5173);
const selectedMobileUrl = manualGoKit?.mobile?.session_launcher?.primary_mobile_url ?? primaryMobileUrl(mobileUrls);

const ttsLane = laneByItem(board, "950-14");
const mobileLane = laneByItem(board, "950-17");
const reviewLane = laneByItem(board, "950-05");
const finalLane = laneByItem(board, "950-20");
const manual001 = manualGate(sources.manualStatus, "MANUAL-001");
const manual002 = manualGate(sources.manualStatus, "MANUAL-002");
const manual003 = manualGate(sources.manualStatus, "MANUAL-003");
const ttsComparisonFresh =
  sources.ttsComparison?.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
  sources.ttsComparisonAudit?.pass === true &&
  sources.ttsComparison?.runtime_audio_set_fingerprint === sources.ttsReadiness?.audio_set_fingerprint &&
  /^[a-f0-9]{64}$/u.test(String(sources.ttsComparison?.runtime_audio_set_fingerprint ?? ""));

const operatorPhases = [
  phase({
    id: "SESSION-01-TTS",
    title: "Human TTS listening and decision closure",
    scorecardItemIds: ["950-14"],
    gates: ["MANUAL-001", "MANUAL-002"],
    status: ttsLane?.status ?? "pending_manual",
    currentScore: ttsLane?.current_score ?? 40,
    openArtifacts: [
      "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
      "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
      "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
      "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
    ],
    commands: [
      ...(ttsLane?.commands ?? []),
      "npm run ops:part1:tts-listening-console",
      "npm run qa:part1:tts-listening-console",
      "npm run qa:part1:tts-listening-console-negative",
      "npm run qa:part1:tts-human-listening-export",
    ],
    checklist: [
      "Open the manual evidence workbench and the TTS comparison packet side by side.",
      "Open the TTS listening console and play runtime and Chatterbox audio controls for all 20 rows.",
      "Listen to all 20 locked lines by ear; do not use script-generated scores.",
      "Enter 20/20 human listening scores with average >= 90 and critical defects = 0.",
      "Choose keep_runtime, promote_chatterbox, regen_needed, or waive for every line.",
      "Add owner notes for every regen_needed or waive decision before import.",
    ],
    passCriteria: ttsLane?.pass_criteria ?? [],
    failStop: [
      "Stop if any line is not scored by a real listener.",
      "Stop if the average is below 90 or a critical defect exists.",
      "Stop if a regen_needed or waive row has no accountable owner note.",
    ],
    noFabricationGuards: ttsLane?.no_fabrication_guards ?? [],
    ownerInputFields: ["tts_scores[20]", "tts_average", "critical_defects", "decision_per_line", "owner_notes"],
  }),
  phase({
    id: "SESSION-02-MOBILE",
    title: "Physical mobile or Toss-like WebView proof",
    scorecardItemIds: ["950-17"],
    gates: ["MANUAL-003"],
    status: mobileLane?.status ?? "pending_manual",
    currentScore: mobileLane?.current_score ?? 47,
    openArtifacts: [
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
      "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
      "docs/ops/PART1_MANUAL_GO_KIT.html",
      "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md",
    ],
    commands: [
      ...(mobileLane?.commands ?? []),
      "npm run ops:part1:apply-mobile-toss-capture",
      "npm run qa:part1:mobile-toss-capture-apply",
      "npm run qa:part1:mobile-toss-capture-apply-negative",
    ],
    checklist: [
      `Start the dev server and open ${selectedMobileUrl ?? "the LAN URL"} on a physical phone.`,
      "Confirm the viewport is between 360 and 430px.",
      "Play the first 3 minutes by hand and record firstThreeScore >= 90.",
      "Confirm scroll, back gesture, and audio unlock after a real device tap.",
      "Record timestamp and screenshot/video SHA-256 through the asset manifest.",
      "Apply the Mobile/Toss capture export only through the guarded apply command after TTS filled evidence is ready.",
    ],
    passCriteria: mobileLane?.pass_criteria ?? [],
    failStop: [
      "Stop if the proof comes only from desktop Chrome or CDP.",
      "Stop if the viewport is outside 360-430px.",
      "Stop if audio unlock, scroll, or back behavior cannot be observed on the physical device.",
    ],
    noFabricationGuards: mobileLane?.no_fabrication_guards ?? [],
    ownerInputFields: ["device_model", "viewport_width", "first_three_score", "audio_unlock", "back_gesture", "asset_sha256"],
  }),
  phase({
    id: "SESSION-03-REVIEW",
    title: "Post-manual fairness and trust review",
    scorecardItemIds: ["950-05"],
    gates: ["RELEASE-001"],
    status: reviewLane?.status ?? "pending_manual_review",
    currentScore: reviewLane?.current_score ?? 40,
    openArtifacts: [
      "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json",
      "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md",
      "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.md",
    ],
    commands: reviewLane?.commands ?? [],
    checklist: [
      "Run this only after MANUAL-001, MANUAL-002, and MANUAL-003 are imported.",
      "Generate the post-manual review packet from current manual evidence.",
      "Run the post-manual Gemini/Director review with the current fingerprint.",
      "Require all post-manual lenses to be 98+ with no P1 or required follow-up.",
    ],
    passCriteria: reviewLane?.pass_criteria ?? [],
    failStop: [
      "Stop if manual evidence is still pending.",
      "Stop if the review fingerprint does not match the current manual evidence.",
      "Stop if any P1 finding or required follow-up remains.",
    ],
    noFabricationGuards: reviewLane?.no_fabrication_guards ?? [],
    ownerInputFields: ["review_fingerprint", "lens_scores", "p1_findings", "required_followups"],
  }),
  phase({
    id: "SESSION-04-FINAL",
    title: "Final 20-item and goal chain closure",
    scorecardItemIds: ["950-20"],
    gates: ["GOAL-001"],
    status: finalLane?.status ?? "pending_final_chain",
    currentScore: finalLane?.current_score ?? 40,
    openArtifacts: [
      "docs/ops/PART1_950_SCORECARD_AUDIT.json",
      "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
      "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
      "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    ],
    commands: finalLane?.commands ?? [],
    checklist: [
      "Rerun the 950 scorecard after manual and post-manual review evidence pass.",
      "Require 20/20 scorecard items to be floor-proven at 48/50 or higher.",
      "Rerun final evidence closure and completion path after the scorecard is current.",
      "Declare completion only when scorecard, final closure, and completion path all agree.",
    ],
    passCriteria: finalLane?.pass_criteria ?? [],
    failStop: [
      "Stop if scorecard floor-proven count is below 20/20.",
      "Stop if final evidence closure still says completion_proven=false or goal_achieved=false.",
      "Stop if release freshness or evidence order is stale.",
    ],
    noFabricationGuards: finalLane?.no_fabrication_guards ?? [],
    ownerInputFields: ["scorecard_20_of_20", "final_closure_goal", "completion_path_status"],
  }),
];

const exactRunOrder = board.exact_run_order ?? [];
const evidencePrepOrder = [
  { order: 1, phase: "refresh TTS comparison packet", command: "npm run ops:part1:tts-comparison" },
  { order: 2, phase: "audit TTS comparison packet", command: "npm run qa:part1:tts-comparison" },
  { order: 3, phase: "refresh manual evidence packet", command: "npm run ops:part1:evidence-packet" },
  { order: 4, phase: "audit manual evidence packet", command: "npm run qa:part1:evidence-packet" },
  { order: 5, phase: "refresh manual session challenge", command: "npm run ops:part1:manual-session-challenge" },
  { order: 6, phase: "audit manual session challenge", command: "npm run qa:part1:manual-session-challenge" },
  { order: 7, phase: "refresh in-game manual capture overlay", command: "npm run ops:part1:manual-capture-overlay" },
  { order: 8, phase: "audit in-game manual capture overlay", command: "npm run qa:part1:manual-capture-overlay" },
  { order: 9, phase: "refresh Mobile/Toss capture console", command: "npm run ops:part1:mobile-toss-capture-console" },
  { order: 10, phase: "audit Mobile/Toss capture console", command: "npm run qa:part1:mobile-toss-capture-console" },
  {
    order: 11,
    phase: "reject unsafe Mobile/Toss capture console states",
    command: "npm run qa:part1:mobile-toss-capture-console-negative",
  },
  { order: 12, phase: "audit Mobile/Toss capture export handoff", command: "npm run qa:part1:mobile-toss-capture-export" },
  {
    order: 13,
    phase: "reject unsafe Mobile/Toss capture exports",
    command: "npm run qa:part1:mobile-toss-capture-export-negative",
  },
  { order: 14, phase: "refresh filled manual evidence template", command: "npm run ops:part1:manual-filled-template" },
  { order: 15, phase: "audit filled manual evidence template", command: "npm run qa:part1:manual-filled-template" },
  { order: 16, phase: "refresh TTS comparison export template", command: "npm run ops:part1:tts-export-template" },
  { order: 17, phase: "audit TTS comparison export template", command: "npm run qa:part1:tts-export-template" },
  { order: 18, phase: "refresh TTS listening console", command: "npm run ops:part1:tts-listening-console" },
  { order: 19, phase: "audit TTS listening console", command: "npm run qa:part1:tts-listening-console" },
  {
    order: 20,
    phase: "reject unsafe TTS listening console states",
    command: "npm run qa:part1:tts-listening-console-negative",
  },
  {
    order: 21,
    phase: "audit TTS human listening export without score substitution",
    command: "npm run qa:part1:tts-human-listening-export",
  },
  {
    order: 22,
    phase: "apply Mobile/Toss capture export after TTS filled evidence is ready",
    command: "npm run ops:part1:apply-mobile-toss-capture",
  },
  {
    order: 23,
    phase: "audit guarded Mobile/Toss capture apply handoff",
    command: "npm run qa:part1:mobile-toss-capture-apply",
  },
  {
    order: 24,
    phase: "reject unsafe Mobile/Toss capture apply states",
    command: "npm run qa:part1:mobile-toss-capture-apply-negative",
  },
];
const baseRunOrder = [
  ...evidencePrepOrder,
  ...exactRunOrder.map((step, index) => ({
    ...step,
    order: evidencePrepOrder.length + Number(step.order ?? index + 1),
  })),
];
const doctorRunOrder = [
  { phase: "run manual evidence doctor before import", command: "npm run ops:part1:manual-evidence-doctor" },
  { phase: "audit manual evidence doctor before import", command: "npm run qa:part1:manual-evidence-doctor" },
];
const hasDoctorRunOrder = baseRunOrder.some((step) => String(step.command).includes("manual-evidence-doctor"));
const importRunOrderIndex = baseRunOrder.findIndex((step) => String(step.command).includes("ops:part1:import-evidence"));
const runOrderWithDoctor = hasDoctorRunOrder
  ? baseRunOrder
  : importRunOrderIndex >= 0
    ? [
        ...baseRunOrder.slice(0, importRunOrderIndex),
        ...doctorRunOrder,
        ...baseRunOrder.slice(importRunOrderIndex),
      ]
    : [...baseRunOrder, ...doctorRunOrder];
const fullRunOrder = runOrderWithDoctor.map((step, index) => ({ ...step, order: index + 1 }));
const packetCommands = [
  "npm run ops:part1:950-manual-session-packet",
  "npm run qa:part1:950-manual-session-packet",
  ...operatorPhases.flatMap((entry) => entry.commands),
  ...fullRunOrder.map((step) => step.command).filter((command) => command.startsWith("npm run ")),
];
const missingCommands = [...new Set(packetCommands.filter((command) => !commandAvailable(packageJson, command)))];
const phaseCoverageMissing = knownPendingIds.filter(
  (id) => !operatorPhases.some((entry) => entry.scorecard_item_ids.includes(id)),
);
const sourceSnapshots = await Promise.all(Object.values(requiredSources).map(snapshot));

const pass =
  missingSources.length === 0 &&
  scorecard.pass === true &&
  board.pass === true &&
  manualGoKit.public_go_allowed === false &&
  manualGoKit.manual_score_autofill_allowed === false &&
  sources.manualCaptureOverlayData?.schema === "donggrol.part1.manual_capture_overlay_data.v1" &&
  sources.manualCaptureOverlayData?.challenge_phrase === sources.manualSessionChallenge?.challenge_phrase &&
  sources.manualCaptureOverlayData?.enabled_by_default === false &&
  sources.manualCaptureOverlayData?.public_go_allowed === false &&
  sources.manualCaptureOverlayAudit?.pass === true &&
  sources.mobileTossCaptureConsole?.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
  sources.mobileTossCaptureConsole?.challenge_phrase === sources.manualSessionChallenge?.challenge_phrase &&
  String(sources.mobileTossCaptureConsole?.primary_capture_url ?? "").includes("manualCapture=1") &&
  sources.mobileTossCaptureConsole?.ready_for_manual_import === false &&
  sources.mobileTossCaptureConsole?.physical_toss_proven === false &&
  sources.mobileTossCaptureConsole?.public_go_allowed === false &&
  sources.mobileTossCaptureConsole?.manual_score_autofill_allowed === false &&
  sources.mobileTossCaptureConsole?.writes_filled_evidence === false &&
  sources.mobileTossCaptureConsole?.writes_asset_sidecar === false &&
  sources.mobileTossCaptureConsoleAudit?.pass === true &&
  sources.mobileTossCaptureExportAudit?.pass === true &&
  ["waiting_for_operator_export", "export_valid_ready_for_filled_evidence"].includes(
    sources.mobileTossCaptureExportAudit?.status,
  ) &&
  sources.mobileTossCaptureExportAudit?.public_go_allowed === false &&
  sources.mobileTossCaptureExportAudit?.manual_score_autofill_allowed === false &&
  sources.mobileTossCaptureExportAudit?.physical_toss_proven === false &&
  sources.mobileTossCaptureApplyAudit?.pass === true &&
  ["waiting_for_operator_export", "waiting_for_tts_filled_evidence", "filled_evidence_ready_for_import"].includes(
    sources.mobileTossCaptureApplyAudit?.status,
  ) &&
  sources.mobileTossCaptureApplyAudit?.public_go_allowed === false &&
  sources.mobileTossCaptureApplyAudit?.manual_score_autofill_allowed === false &&
  sources.mobileTossCaptureApplyAudit?.physical_toss_proven === false &&
  sources.ttsListeningConsole?.schema === "donggrol.part1.tts_20line_listening_console.v1" &&
  sources.ttsListeningConsole?.public_go_allowed === false &&
  sources.ttsListeningConsole?.manual_score_autofill_allowed === false &&
  sources.ttsListeningConsoleAudit?.pass === true &&
  Number(scorecard.automatic_items_below_floor ?? 1) === 0 &&
  scorecard.score_assumption_guard_pass === true &&
  Number(scorecard.manual_only_items_below_floor ?? 0) === 4 &&
  scorecard.all_items_48_plus_proven !== true &&
  unknownPendingIds.length === 0 &&
  missingKnownPendingIds.length === 0 &&
  phaseCoverageMissing.length === 0 &&
  knownPendingIds.every((id) => laneIds.includes(id)) &&
  operatorPhases.every(
    (entry) =>
      entry.gates.length >= 1 &&
      entry.open_artifacts.length >= 1 &&
      entry.commands.length >= 1 &&
      entry.checklist.length >= 1 &&
      entry.fail_stop.length >= 1 &&
      entry.no_fabrication_guards.length >= 1,
  ) &&
  missingCommands.length === 0;
const manualFilledTemplateCurrent =
  sources.manualFilledTemplate?.generated_at === sources.manualEvidencePacket?.generated_at &&
  sources.manualFilledTemplate?.template_only === true &&
  sources.manualFilledTemplate?.public_test_ready === false &&
  sources.manualFilledTemplateAudit?.pass === true &&
  sources.manualEvidencePacketAudit?.pass === true &&
  sources.manualFilledTemplate?.regeneration?.comparison_packet_generated_at === sources.ttsComparison?.generated_at;
const finalPass = pass && manualFilledTemplateCurrent;

const report = {
  schema: "donggrol.part1.950_manual_session_packet.v1",
  generated_at: new Date().toISOString(),
  pass: finalPass,
  public_go_allowed: false,
  ready_to_execute_manual_session: finalPass && scorecard.all_items_48_plus_proven !== true,
  ready_for_public_go: false,
  manual_score_autofill_allowed: false,
  manual_evidence_template: {
    packet: requiredSources.manualEvidencePacket,
    packet_generated_at: sources.manualEvidencePacket?.generated_at ?? null,
    packet_audit_pass: sources.manualEvidencePacketAudit?.pass === true,
    template: requiredSources.manualFilledTemplate,
    template_generated_at: sources.manualFilledTemplate?.generated_at ?? null,
    template_only: sources.manualFilledTemplate?.template_only === true,
    template_audit_pass: sources.manualFilledTemplateAudit?.pass === true,
    current_with_packet: manualFilledTemplateCurrent,
    comparison_packet_generated_at: sources.manualFilledTemplate?.regeneration?.comparison_packet_generated_at ?? null,
    comparison_current_with_template:
      sources.manualFilledTemplate?.regeneration?.comparison_packet_generated_at === sources.ttsComparison?.generated_at,
    public_go_allowed: false,
  },
  manual_evidence_doctor: {
    artifact: requiredSources.manualEvidenceDoctor,
    status: sources.manualEvidenceDoctor?.status ?? "unknown",
    pass: sources.manualEvidenceDoctor?.pass === true,
    public_go_allowed: sources.manualEvidenceDoctor?.public_go_allowed === true,
    declared_public_test_ready: sources.manualEvidenceDoctor?.declared_public_test_ready === true,
    import_ready: sources.manualEvidenceDoctor?.import_ready === true,
    real_evidence_ready: sources.manualEvidenceDoctor?.real_evidence_ready === true,
    unsafe_false_ready_detected: sources.manualEvidenceDoctor?.unsafe_false_ready_detected === true,
    missing_count: (sources.manualEvidenceDoctor?.missing ?? []).length,
    errors_count: (sources.manualEvidenceDoctor?.errors ?? []).length,
  },
  manual_session_challenge: {
    packet: requiredSources.manualSessionChallenge,
    audit: requiredSources.manualSessionChallengeAudit,
    audit_pass: sources.manualSessionChallengeAudit?.pass === true,
    challenge_nonce: sources.manualSessionChallenge?.challenge_nonce ?? null,
    challenge_phrase: sources.manualSessionChallenge?.challenge_phrase ?? null,
    challenge_source_hash: sources.manualSessionChallenge?.challenge_source_hash ?? null,
    current_with_filled_template:
      sources.manualFilledTemplate?.manual_session_challenge?.challenge_phrase ===
        sources.manualSessionChallenge?.challenge_phrase &&
      sources.manualFilledTemplate?.manual_session_challenge?.challenge_source_hash ===
        sources.manualSessionChallenge?.challenge_source_hash,
    public_go_allowed: false,
  },
  manual_capture_overlay: {
    data: requiredSources.manualCaptureOverlayData,
    audit: requiredSources.manualCaptureOverlayAudit,
    audit_pass: sources.manualCaptureOverlayAudit?.pass === true,
    generated_ts: sources.manualCaptureOverlayData?.generated_ts ?? null,
    challenge_phrase: sources.manualCaptureOverlayData?.challenge_phrase ?? null,
    current_with_challenge:
      sources.manualCaptureOverlayData?.challenge_phrase === sources.manualSessionChallenge?.challenge_phrase &&
      sources.manualCaptureOverlayData?.challenge_source_hash ===
        sources.manualSessionChallenge?.challenge_source_hash,
    enabled_by_default: sources.manualCaptureOverlayData?.enabled_by_default === true,
    enable_query_param: sources.manualCaptureOverlayData?.enable_query_param ?? "manualCapture=1",
    public_go_allowed: false,
  },
  mobile_toss_capture_console: {
    artifact: requiredSources.mobileTossCaptureConsole,
    html: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
    audit: requiredSources.mobileTossCaptureConsoleAudit,
    audit_pass: sources.mobileTossCaptureConsoleAudit?.pass === true,
    status: sources.mobileTossCaptureConsoleAudit?.status ?? "missing",
    challenge_phrase: sources.mobileTossCaptureConsole?.challenge_phrase ?? null,
    primary_capture_url: sources.mobileTossCaptureConsole?.primary_capture_url ?? null,
    current_with_challenge:
      sources.mobileTossCaptureConsole?.challenge_phrase === sources.manualSessionChallenge?.challenge_phrase &&
      sources.mobileTossCaptureConsole?.challenge_source_hash === sources.manualSessionChallenge?.challenge_source_hash,
    ready_for_manual_import: sources.mobileTossCaptureConsole?.ready_for_manual_import === true,
    physical_toss_proven: sources.mobileTossCaptureConsole?.physical_toss_proven === true,
    public_go_allowed: sources.mobileTossCaptureConsole?.public_go_allowed === true,
    manual_score_autofill_allowed:
      sources.mobileTossCaptureConsole?.manual_score_autofill_allowed === true,
    writes_filled_evidence: sources.mobileTossCaptureConsole?.writes_filled_evidence === true,
    writes_asset_sidecar: sources.mobileTossCaptureConsole?.writes_asset_sidecar === true,
  },
  mobile_toss_capture_export: {
    audit: requiredSources.mobileTossCaptureExportAudit,
    audit_markdown: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md",
    export_path: sources.mobileTossCaptureExportAudit?.export_path ?? "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    audit_pass: sources.mobileTossCaptureExportAudit?.pass === true,
    status: sources.mobileTossCaptureExportAudit?.status ?? "missing",
    export_present: sources.mobileTossCaptureExportAudit?.export_present === true,
    export_ready_for_filled_evidence:
      sources.mobileTossCaptureExportAudit?.export_ready_for_filled_evidence === true,
    public_go_allowed: sources.mobileTossCaptureExportAudit?.public_go_allowed === true,
    manual_score_autofill_allowed:
      sources.mobileTossCaptureExportAudit?.manual_score_autofill_allowed === true,
    physical_toss_proven: sources.mobileTossCaptureExportAudit?.physical_toss_proven === true,
    scorecard_950_17_status: sources.mobileTossCaptureExportAudit?.scorecard_950_17_status ?? "pending_manual",
    scorecard_950_20_status: sources.mobileTossCaptureExportAudit?.scorecard_950_20_status ?? "pending_manual",
    phrase_bound_file_count: Number(sources.mobileTossCaptureExportAudit?.metrics?.phrase_bound_file_count ?? 0),
  },
  mobile_toss_capture_apply: {
    audit: requiredSources.mobileTossCaptureApplyAudit,
    audit_markdown: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md",
    apply_command: "npm run ops:part1:apply-mobile-toss-capture",
    qa_command: "npm run qa:part1:mobile-toss-capture-apply",
    negative_command: "npm run qa:part1:mobile-toss-capture-apply-negative",
    audit_pass: sources.mobileTossCaptureApplyAudit?.pass === true,
    status: sources.mobileTossCaptureApplyAudit?.status ?? "missing",
    export_present: sources.mobileTossCaptureApplyAudit?.export_present === true,
    tts_filled_evidence_ready: sources.mobileTossCaptureApplyAudit?.tts_filled_evidence_ready === true,
    writes_filled_evidence: sources.mobileTossCaptureApplyAudit?.writes_filled_evidence === true,
    public_go_allowed: sources.mobileTossCaptureApplyAudit?.public_go_allowed === true,
    manual_score_autofill_allowed:
      sources.mobileTossCaptureApplyAudit?.manual_score_autofill_allowed === true,
    physical_toss_proven: sources.mobileTossCaptureApplyAudit?.physical_toss_proven === true,
    output_path:
      sources.mobileTossCaptureApplyAudit?.output_path ?? "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  },
  tts_comparison_packet: {
    packet: requiredSources.ttsComparison,
    packet_generated_at: sources.ttsComparison?.generated_at ?? null,
    packet_audit: requiredSources.ttsComparisonAudit,
    packet_audit_pass: sources.ttsComparisonAudit?.pass === true,
    listening_console: requiredSources.ttsListeningConsole,
    listening_console_audit: requiredSources.ttsListeningConsoleAudit,
    listening_console_audit_pass: sources.ttsListeningConsoleAudit?.pass === true,
    listening_console_status: sources.ttsListeningConsoleAudit?.status ?? "missing",
    listening_console_rows: Number(
      sources.ttsListeningConsole?.row_count ??
        (Array.isArray(sources.ttsListeningConsole?.rows) ? sources.ttsListeningConsole.rows.length : 0),
    ),
    listening_console_public_go_allowed: sources.ttsListeningConsole?.public_go_allowed === true,
    listening_console_autofill_allowed:
      sources.ttsListeningConsole?.manual_score_autofill_allowed === true,
    runtime_audio_set_fingerprint: sources.ttsComparison?.runtime_audio_set_fingerprint ?? null,
    readiness_audio_set_fingerprint: sources.ttsReadiness?.audio_set_fingerprint ?? null,
    current_with_runtime_readiness: ttsComparisonFresh,
    current_with_filled_template:
      sources.manualFilledTemplate?.regeneration?.comparison_packet_generated_at === sources.ttsComparison?.generated_at,
    public_go_allowed: false,
  },
  scorecard: {
    artifact: requiredSources.scorecard,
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
    pending_ids: pendingIds,
    automatic_items_below_floor: Number(scorecard.automatic_items_below_floor ?? 0),
    manual_only_items_below_floor: Number(scorecard.manual_only_items_below_floor ?? 0),
  },
  gap_strategy: {
    why_not_950_complete: [
      "The automatic game/runtime side is already above the 950 total target, but four manual-only items are not floor-proven.",
      "950-14 needs real human TTS listening scores and a real TTS decision record.",
      "950-17 needs a physical 360-430px mobile or Toss-like WebView session, not desktop-only CDP proof.",
      "950-05 can only be reviewed after the real manual evidence is imported.",
      "950-20 can only close after the scorecard, release freshness, final evidence closure, and completion path agree.",
    ],
    ten_step_strategy: [
      { step: 1, action: "Refresh the TTS comparison packet, Manual GO Kit, manual evidence packet, filled evidence template, and this 950 manual session packet." },
      { step: 2, action: "Open the workbench, TTS comparison packet, listening template, filled evidence template, and mobile checklist." },
      { step: 3, action: "Human-listen all 20 locked TTS lines and enter real scores." },
      { step: 4, action: "Record keep/promote/regenerate/waive decision and owner notes for every TTS row." },
      { step: 5, action: "Open the Mobile/Toss capture console, then run the physical phone or Toss-like WebView first-3-minute session with the in-game manual capture overlay enabled via manualCapture=1." },
      { step: 6, action: "Hash screenshot/video evidence assets and link them to the filled manual evidence file." },
      { step: 7, action: "Import the filled manual evidence and rerun public gates." },
      { step: 8, action: "Run post-manual Gemini/Director review only after manual gates pass." },
      { step: 9, action: "Rerun the 950 scorecard and require 20/20 floor-proven items." },
      { step: 10, action: "Rerun final evidence closure and completion path before any GO or Toss packaging decision." },
    ],
  },
  manual_gate_status: {
    manual_001: manual001?.status ?? "missing",
    manual_002: manual002?.status ?? "missing",
    manual_003: manual003?.status ?? "missing",
    manual_decision: sources.manualStatus?.decision ?? "missing",
    post_manual_98_pass: sources.postManual98?.pass === true,
    final_closure_completion_proven: sources.finalClosure?.completion_proven === true,
    final_closure_goal_achieved: sources.finalClosure?.goal_achieved === true,
  },
  open_first: [
    { label: "Manual session packet", path: "docs/ops/PART1_950_MANUAL_SESSION_PACKET.html" },
    { label: "Manual GO Kit", path: "docs/ops/PART1_MANUAL_GO_KIT.html" },
    { label: "Manual session challenge", path: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md" },
    { label: "Manual capture overlay data", path: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md" },
    { label: "Mobile/Toss capture console", path: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html" },
    { label: "Mobile/Toss capture export audit", path: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md" },
    { label: "Mobile/Toss capture apply audit", path: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md" },
    { label: "Manual evidence workbench", path: "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html" },
    { label: "TTS comparison packet", path: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html" },
    { label: "TTS listening console", path: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html" },
    { label: "Manual public test checklist", path: "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md" },
  ],
  mobile_session: {
    dev_server_command: "npm run dev:part1 -- --host 0.0.0.0",
    dev_server_urls: mobileUrls,
    primary_mobile_url: selectedMobileUrl,
    viewport_min: 360,
    viewport_max: 430,
    first_three_minute_score_min: 90,
    physical_device_required: true,
    manual_capture_overlay_query_param: "manualCapture=1",
    mobile_toss_capture_console: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
    mobile_toss_capture_console_primary_url: sources.mobileTossCaptureConsole?.primary_capture_url ?? null,
    mobile_toss_capture_export_audit: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md",
    mobile_toss_capture_apply_audit: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md",
  },
  operator_phases: operatorPhases,
  exact_run_order: fullRunOrder,
  missing_sources: missingSources,
  unknown_pending_ids: unknownPendingIds,
  missing_known_pending_ids: missingKnownPendingIds,
  phase_coverage_missing: phaseCoverageMissing,
  missing_commands: missingCommands,
  no_fabrication_policy: [
    "Do not auto-fill human TTS listening scores or firstThreeScore.",
    "Do not replace the physical mobile/Toss-like WebView session with desktop Chrome or CDP evidence.",
    "Do not run or accept post-manual review before MANUAL-001, MANUAL-002, and MANUAL-003 are imported as real evidence.",
    "Do not set Public GO true until 20/20 scorecard items are floor-proven and final closure plus completion path agree.",
    "Do not mark the active goal complete from conservative total alone.",
  ],
  source_artifacts: sourceSnapshots,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");
await writeFile(htmlOutput, renderHtml(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      ready_to_execute_manual_session: report.ready_to_execute_manual_session,
      ready_for_public_go: report.ready_for_public_go,
      conservative_total: report.scorecard.conservative_total,
      release_evidence_score: report.scorecard.score_semantics.release_evidence_score,
      score_assumption_guard_pass: report.scorecard.score_assumption_guard_pass,
      items_floor_proven: report.scorecard.items_floor_proven,
      item_count: report.scorecard.item_count,
      pending_ids: report.scorecard.pending_ids,
      tts_comparison_current: report.tts_comparison_packet.current_with_runtime_readiness,
      tts_comparison_template_current: report.tts_comparison_packet.current_with_filled_template,
      phases: report.operator_phases.length,
      missing_commands: report.missing_commands.length,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
      html: path.relative(root, htmlOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
