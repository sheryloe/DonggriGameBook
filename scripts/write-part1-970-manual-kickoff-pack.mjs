import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_970_MANUAL_EVIDENCE_KICKOFF.json");
const mdOut = path.join(outDir, "PART1_970_MANUAL_EVIDENCE_KICKOFF.md");
const htmlOut = path.join(outDir, "PART1_970_MANUAL_EVIDENCE_KICKOFF.html");

const stageSteps = [
  ["tts-comparison", "scripts/write-part1-tts-comparison-packet.mjs"],
  ["tts-comparison-audit", "scripts/audit-part1-tts-comparison-packet.mjs"],
  ["manual-evidence-packet", "scripts/write-part1-manual-evidence-packet.mjs"],
  ["manual-evidence-packet-audit", "scripts/audit-part1-manual-evidence-packet.mjs"],
  ["manual-filled-template", "scripts/write-part1-manual-filled-template.mjs"],
  ["manual-filled-template-audit", "scripts/audit-part1-manual-filled-template.mjs"],
  ["tts-export-template", "scripts/write-part1-tts-comparison-export-template.mjs"],
  ["tts-export-template-audit", "scripts/audit-part1-tts-comparison-export-template.mjs"],
  ["bgm-listening-console", "scripts/write-part1-bgm-listening-console.mjs"],
  ["bgm-listening-console-audit", "scripts/audit-part1-bgm-listening-console.mjs"],
  ["tts-listening-console", "scripts/write-part1-tts-listening-console.mjs"],
  ["tts-listening-console-audit", "scripts/audit-part1-tts-listening-console.mjs"],
  ["mobile-toss-capture-console", "scripts/write-part1-mobile-toss-capture-console.mjs"],
  ["mobile-toss-capture-console-audit", "scripts/audit-part1-mobile-toss-capture-console.mjs"],
  ["manual-go-kit", "scripts/write-part1-manual-go-kit.mjs"],
  ["manual-go-kit-audit", "scripts/audit-part1-manual-go-kit.mjs"],
  ["950-manual-session-packet", "scripts/write-part1-950-manual-session-packet.mjs"],
  ["950-manual-session-packet-audit", "scripts/audit-part1-950-manual-session-packet.mjs"],
  ["950-manual-execution-preflight", "scripts/audit-part1-950-manual-execution-preflight.mjs"],
  ["970-evidence-strategy", "scripts/write-part1-970-evidence-strategy.mjs"],
  ["970-evidence-strategy-audit", "scripts/audit-part1-970-evidence-strategy.mjs"],
];

const requiredArtifacts = [
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json",
  "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
  "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json",
  "docs/ops/PART1_MANUAL_GO_KIT.html",
  "docs/ops/PART1_MANUAL_GO_KIT_AUDIT.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.html",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET_AUDIT.json",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
  "docs/ops/PART1_970_EVIDENCE_STRATEGY.json",
  "docs/ops/PART1_970_EVIDENCE_STRATEGY_AUDIT.json",
];

function runNode(script) {
  const startedAt = new Date().toISOString();
  try {
    const stdout = execFileSync(process.execPath, [script], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return {
      id: path.basename(script, ".mjs"),
      script,
      status: "pass",
      exit_code: 0,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      stdout_tail: stdout.trim().split(/\r?\n/).slice(-4).join("\n"),
    };
  } catch (error) {
    return {
      id: path.basename(script, ".mjs"),
      script,
      status: "fail",
      exit_code: error.status ?? 1,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      stdout_tail: String(error.stdout ?? "").trim().split(/\r?\n/).slice(-4).join("\n"),
      stderr_tail: String(error.stderr ?? error.message ?? "").trim().split(/\r?\n/).slice(-8).join("\n"),
    };
  }
}

async function readJson(relativePath) {
  return JSON.parse(await fs.readFile(path.join(root, relativePath), "utf8"));
}

async function fileDigest(relativePath) {
  try {
    const filePath = path.join(root, relativePath);
    const buffer = await fs.readFile(filePath);
    const stat = await fs.stat(filePath);
    return {
      file: relativePath,
      exists: true,
      bytes: stat.size,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    };
  } catch {
    return { file: relativePath, exists: false, bytes: 0, sha256: null };
  }
}

function htmlEscape(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function linkFor(file) {
  return path.basename(file);
}

function renderHtml(report) {
  const laneRows = report.remaining_manual_lanes
    .map(
      (lane) => `<tr><td>${htmlEscape(lane.scorecard_item_id)}</td><td>${htmlEscape(lane.title)}</td><td>${lane.current_score}</td><td>${lane.target_floor}</td><td>${htmlEscape(lane.primary_artifact)}</td></tr>`,
    )
    .join("\n");
  const exportRows = report.operator_exports
    .map(
      (item) => `<tr><td>${htmlEscape(item.id)}</td><td><a href="${htmlEscape(linkFor(item.open_html))}">${htmlEscape(item.open_html)}</a></td><td>${htmlEscape(item.target_export_path)}</td><td>${htmlEscape(item.validation_command)}</td><td>${htmlEscape(item.status)}</td></tr>`,
    )
    .join("\n");
  const commandRows = report.execution_commands
    .map((item) => `<li><strong>${htmlEscape(item.phase)}:</strong> <code>${htmlEscape(item.command)}</code></li>`)
    .join("\n");
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Part 1 970 Manual Evidence Kickoff</title>
  <style>
    body { margin: 0; font-family: Arial, sans-serif; color: #17202a; background: #f7f8fb; }
    main { max-width: 1120px; margin: 0 auto; padding: 28px 20px 48px; }
    h1 { font-size: 28px; margin: 0 0 8px; }
    h2 { font-size: 18px; margin: 28px 0 10px; }
    table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid #d8dee9; }
    th, td { border-bottom: 1px solid #e6eaf0; padding: 10px; text-align: left; vertical-align: top; font-size: 14px; }
    th { background: #edf2f7; }
    code { background: #eef1f5; padding: 2px 5px; border-radius: 4px; }
    .status { display: inline-block; padding: 4px 8px; border: 1px solid #b8c2d1; background: #fff; }
    .warn { color: #8a4b00; font-weight: 700; }
  </style>
</head>
<body>
  <main>
    <h1>Part 1 970 Manual Evidence Kickoff</h1>
    <p><span class="status">${htmlEscape(report.status)}</span> generated ${htmlEscape(report.generated_at)}</p>
    <p class="warn">No score, Public GO, app GO, or completion proof is created by this pack.</p>
    <h2>Score Target</h2>
    <p>Current ${report.score_math.current_total}/1000, projected ${report.score_math.projected_total_at_manual_floor}/1000 if all four manual lanes reach ${report.score_math.item_floor}/50.</p>
    <h2>Remaining Manual Lanes</h2>
    <table><thead><tr><th>ID</th><th>Title</th><th>Current</th><th>Target</th><th>Primary Artifact</th></tr></thead><tbody>${laneRows}</tbody></table>
    <h2>Open And Export</h2>
    <table><thead><tr><th>Lane</th><th>Open HTML</th><th>Target Export</th><th>Validate</th><th>Status</th></tr></thead><tbody>${exportRows}</tbody></table>
    <h2>Commands After Real Exports Exist</h2>
    <ol>${commandRows}</ol>
  </main>
</body>
</html>
`;
}

function renderMarkdown(report) {
  return [
    "# Part 1 970 Manual Evidence Kickoff",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- current_total: ${report.score_math.current_total}/1000`,
    `- projected_total_at_manual_floor: ${report.score_math.projected_total_at_manual_floor}/1000`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- app_go_allowed: ${report.app_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    "",
    "## Remaining Manual Lanes",
    "",
    "| id | current | target | artifact | action |",
    "| --- | ---: | ---: | --- | --- |",
    ...report.remaining_manual_lanes.map(
      (lane) => `| ${lane.scorecard_item_id} | ${lane.current_score}/50 | ${lane.target_floor}/50 | ${lane.primary_artifact} | ${lane.proof_action} |`,
    ),
    "",
    "## Open And Export",
    "",
    "| lane | open | target export | validate | status |",
    "| --- | --- | --- | --- | --- |",
    ...report.operator_exports.map(
      (item) => `| ${item.id} | ${item.open_html} | ${item.target_export_path} | \`${item.validation_command}\` | ${item.status} |`,
    ),
    "",
    "## Command Order",
    "",
    ...report.execution_commands.map((item, index) => `${index + 1}. ${item.phase}: \`${item.command}\``),
    "",
    "## No-Fabrication Boundary",
    "",
    ...report.no_fabrication_policy.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

await fs.mkdir(outDir, { recursive: true });

const stage_results = stageSteps.map(([id, script]) => ({ stage_id: id, ...runNode(script) }));
const stage_failed = stage_results.filter((item) => item.status !== "pass");

const [strategy, scorecard, bgmAudit, ttsConsoleAudit, ttsExportAudit, mobileConsoleAudit, mobileExportAudit, mobileApplyAudit] = await Promise.all([
  readJson("docs/ops/PART1_970_EVIDENCE_STRATEGY.json"),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json"),
  readJson("docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json"),
  readJson("docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json"),
  readJson("docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json"),
]);

const stagedArtifacts = await Promise.all(requiredArtifacts.map(fileDigest));
const missingArtifacts = stagedArtifacts.filter((item) => !item.exists).map((item) => item.file);
const remainingManualLanes = strategy.manual_floor_lanes ?? [];

const report = {
  schema: "donggrol.part1.970_manual_evidence_kickoff.v1",
  generated_at: new Date().toISOString(),
  pass: stage_failed.length === 0 && missingArtifacts.length === 0 && scorecard.all_items_48_plus_proven === false,
  status: "kickoff_ready_real_evidence_pending",
  template_only: true,
  proof_generated: false,
  public_go_allowed: false,
  app_go_allowed: false,
  manual_score_autofill_allowed: false,
  real_goal_achieved: false,
  source_strategy_generated_at: strategy.generated_at,
  score_math: strategy.score_math,
  remaining_manual_lanes: remainingManualLanes,
  operator_exports: [
    {
      id: "BGM",
      supports_lane: "950-05 context only",
      open_html: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
      target_export_path: bgmAudit.export_path,
      validation_command: "npm run qa:part1:bgm-listening-console",
      status: bgmAudit.status,
      export_present: bgmAudit.export_present === true,
      ready_context_only: bgmAudit.export_ready_context_only === true,
      cannot_substitute_proof: bgmAudit.substitutes_tts_or_mobile_proof === false,
    },
    {
      id: "TTS",
      supports_lane: "950-14",
      open_html: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      target_export_path: ttsConsoleAudit.target_export_path ?? ttsExportAudit.export_path,
      validation_command: "npm run qa:part1:tts-human-listening-export",
      apply_command: "npm run ops:part1:apply-tts-comparison",
      status: ttsExportAudit.status,
      export_present: ttsExportAudit.export_present === true,
      ready_for_apply: ttsExportAudit.export_ready_for_apply === true,
    },
    {
      id: "MOBILE_TOSS",
      supports_lane: "950-17 / 950-20",
      open_html: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
      target_export_path: mobileConsoleAudit.target_export_path ?? mobileExportAudit.export_path,
      validation_command: "npm run qa:part1:mobile-toss-capture-export",
      apply_command: "npm run ops:part1:apply-mobile-toss-capture",
      status: mobileExportAudit.status,
      capture_url: mobileConsoleAudit.primary_capture_url,
      challenge_phrase: mobileConsoleAudit.challenge_phrase,
      export_present: mobileExportAudit.export_present === true,
      ready_for_filled_evidence: mobileExportAudit.export_ready_for_filled_evidence === true,
      physical_toss_proven: mobileExportAudit.physical_toss_proven === true,
    },
  ],
  execution_commands: [
    { phase: "validate BGM context export", command: "npm run qa:part1:bgm-listening-console" },
    { phase: "validate TTS human export", command: "npm run qa:part1:tts-human-listening-export" },
    { phase: "apply validated TTS", command: "npm run ops:part1:apply-tts-comparison" },
    { phase: "validate Mobile/Toss export", command: "npm run qa:part1:mobile-toss-capture-export" },
    { phase: "hash captured assets", command: "npm run ops:part1:evidence-assets" },
    { phase: "bind captured asset proof", command: "npm run ops:part1:evidence-asset-proof-bind" },
    { phase: "apply Mobile/Toss export", command: "npm run ops:part1:apply-mobile-toss-capture" },
    {
      phase: "import filled evidence",
      command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    },
    { phase: "post-manual review", command: "npm run qa:part1:post-manual-98 -- --require-ready" },
    { phase: "prove all scorecard items", command: "npm run qa:part1:950-scorecard" },
    { phase: "close release candidate", command: "npm run qa:part1:release-candidate" },
    { phase: "verify completion path", command: "npm run qa:part1:completion-path" },
  ],
  staged_artifacts: stagedArtifacts,
  missing_artifacts: missingArtifacts,
  stage_results,
  stage_failed_count: stage_failed.length,
  no_fabrication_policy: [
    "Do not score BGM/TTS/mobile fields without operator-entered evidence.",
    "Do not treat BGM context as TTS or physical mobile proof.",
    "Do not set Public GO, app GO, or goal completion from this kickoff pack.",
    "Do not import filled evidence until TTS and Mobile/Toss exports validate.",
    "Do not run post-manual value review as proof before import passes.",
  ],
  readiness_summary: {
    bgm_status: bgmAudit.status,
    tts_console_status: ttsConsoleAudit.status,
    tts_export_status: ttsExportAudit.status,
    mobile_console_status: mobileConsoleAudit.status,
    mobile_export_status: mobileExportAudit.status,
    mobile_apply_status: mobileApplyAudit.status,
    scorecard_items_floor_proven: scorecard.items_floor_proven,
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven,
  },
  artifacts: {
    json: "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.json",
    markdown: "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.md",
    html: "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.html",
  },
};

await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, renderMarkdown(report), "utf8");
await fs.writeFile(htmlOut, renderHtml(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      current_total: report.score_math.current_total,
      projected_total_at_manual_floor: report.score_math.projected_total_at_manual_floor,
      remaining_manual_lanes: report.remaining_manual_lanes.map((lane) => lane.scorecard_item_id),
      stage_failed_count: report.stage_failed_count,
      missing_artifacts: report.missing_artifacts.length,
      public_go_allowed: report.public_go_allowed,
      html: report.artifacts.html,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);
