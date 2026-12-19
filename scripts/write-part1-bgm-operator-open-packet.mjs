import os from "node:os";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_BGM_OPERATOR_OPEN_PACKET.json");
const mdOutput = path.join(outputDir, "PART1_BGM_OPERATOR_OPEN_PACKET.md");
const htmlOutput = path.join(outputDir, "PART1_BGM_OPERATOR_OPEN_PACKET.html");

const sources = {
  currentAction: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
  launcher: "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json",
  consoleAudit: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
  technicalPreflight: "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json",
  closeoutStatus: "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
};

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function fileInfo(filePath) {
  try {
    const info = await stat(filePath);
    return { exists: true, bytes: info.size };
  } catch {
    return { exists: false, bytes: 0 };
  }
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function htmlEscape(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function generatedAt(source) {
  return source?.generated_at ?? "missing";
}

function artifactTarget(id, title, relativePath, why) {
  const absolutePath = path.resolve(root, relativePath);
  return {
    id,
    title,
    path: relativePath,
    absolute_path: absolutePath,
    file_url: pathToFileURL(absolutePath).href,
    why,
  };
}

async function detectPlaywright() {
  try {
    await import("playwright");
    return {
      playwright_available: true,
      mode: "static_console_audio_binding_only",
      browser_playback_proven: false,
      note: "Playwright is available, but this packet does not claim browser playback proof without an explicit browser run.",
    };
  } catch (error) {
    return {
      playwright_available: false,
      mode: "static_console_audio_binding_only_no_playwright",
      browser_playback_proven: false,
      note: `No Playwright module is available here, so this packet uses static audio binding and MP3 preflight evidence only: ${error.code ?? error.message}`,
    };
  }
}

async function exportPresence() {
  const downloads = path.join(os.homedir(), "Downloads");
  const files = {
    bgm: {
      expected_name: "PART1_BGM_CHRONO_LISTENING_EXPORT.json",
      repo_path: path.join(root, "docs", "ops", "PART1_BGM_CHRONO_LISTENING_EXPORT.json"),
      downloads_path: path.join(downloads, "PART1_BGM_CHRONO_LISTENING_EXPORT.json"),
    },
    tts: {
      expected_name: "PART1_TTS_20LINE_COMPARISON_EXPORT.json",
      repo_path: path.join(root, "docs", "ops", "PART1_TTS_20LINE_COMPARISON_EXPORT.json"),
      downloads_path: path.join(downloads, "PART1_TTS_20LINE_COMPARISON_EXPORT.json"),
    },
    mobile_toss: {
      expected_name: "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
      repo_path: path.join(root, "docs", "ops", "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json"),
      downloads_path: path.join(downloads, "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json"),
    },
    manual_filled: {
      expected_name: "PART1_MANUAL_EVIDENCE_FILLED.json",
      repo_path: path.join(root, "docs", "ops", "PART1_MANUAL_EVIDENCE_FILLED.json"),
      downloads_path: path.join(downloads, "PART1_MANUAL_EVIDENCE_FILLED.json"),
    },
  };

  const entries = {};
  for (const [key, value] of Object.entries(files)) {
    const [repo, download] = await Promise.all([fileInfo(value.repo_path), fileInfo(value.downloads_path)]);
    entries[key] = {
      expected_name: value.expected_name,
      repo_path: path.relative(root, value.repo_path).replaceAll("\\", "/"),
      repo_present: repo.exists,
      repo_bytes: repo.bytes,
      downloads_path: value.downloads_path,
      downloads_present: download.exists,
      downloads_bytes: download.bytes,
    };
  }
  return entries;
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Operator Open Packet",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- operator_can_start: ${report.operator_can_start}`,
    `- release_evidence_score: ${report.score_boundary.release_evidence_score}/1000`,
    `- conservative_total: ${report.score_boundary.conservative_total}/1000`,
    `- items_floor_proven: ${report.score_boundary.items_floor_proven}/${report.score_boundary.item_count}`,
    `- current_action: ${report.current_action}`,
    `- browser_playback_proven: ${report.browser_media_preflight.browser_playback_proven}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Open Targets",
    "",
    "| id | path | file URL | why |",
    "| --- | --- | --- | --- |",
    ...report.open_targets.map((target) => `| ${target.id} | \`${target.path}\` | ${target.file_url} | ${clean(target.why)} |`),
    "",
    "## Command Order",
    "",
    ...report.command_order.map((item) => `${item.step}. \`${item.command ?? `open ${item.artifact}`}\` - ${item.done_when}`),
    "",
    "## Hard Stops",
    "",
    ...report.hard_stops.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

function renderHtml(report) {
  return [
    "<!doctype html>",
    '<html lang="ko">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Part 1 BGM Operator Open Packet</title>",
    "<style>",
    "body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:0;background:#0f1115;color:#f7f7f7;line-height:1.5}",
    "main{max-width:1080px;margin:0 auto;padding:28px}",
    "section{border-top:1px solid #3f4652;padding:20px 0}",
    ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}",
    ".box{border:1px solid #4a5260;background:#171b22;padding:12px;border-radius:6px}",
    "a{color:#86d5ff}",
    "code{background:#242a33;padding:2px 5px;border-radius:4px}",
    "li{margin:8px 0}",
    ".warn{color:#ffd18c}",
    "</style>",
    "</head>",
    "<body>",
    "<main>",
    "<h1>Part 1 BGM Operator Open Packet</h1>",
    `<p class="warn">${htmlEscape(report.strategy_resolution)}</p>`,
    '<div class="grid">',
    `<div class="box">Operator can start<br><strong>${report.operator_can_start}</strong></div>`,
    `<div class="box">Release evidence<br><strong>${report.score_boundary.release_evidence_score}/1000</strong></div>`,
    `<div class="box">Tracking total<br><strong>${report.score_boundary.conservative_total}/1000</strong></div>`,
    `<div class="box">Floor proven<br><strong>${report.score_boundary.items_floor_proven}/${report.score_boundary.item_count}</strong></div>`,
    `<div class="box">Browser playback proof<br><strong>${report.browser_media_preflight.browser_playback_proven}</strong></div>`,
    "</div>",
    "<section>",
    "<h2>Open Targets</h2>",
    "<ol>",
    ...report.open_targets.map(
      (target) =>
        `<li><a href="${htmlEscape(target.file_url)}">${htmlEscape(target.title)}</a><br><code>${htmlEscape(target.absolute_path)}</code><br>${htmlEscape(target.why)}</li>`,
    ),
    "</ol>",
    "</section>",
    "<section>",
    "<h2>Command Order</h2>",
    "<ol>",
    ...report.command_order.map((item) => `<li><code>${htmlEscape(item.command ?? `open ${item.artifact}`)}</code><br>${htmlEscape(item.done_when)}</li>`),
    "</ol>",
    "</section>",
    "<section>",
    "<h2>Hard Stops</h2>",
    "<ul>",
    ...report.hard_stops.map((item) => `<li>${htmlEscape(item)}</li>`),
    "</ul>",
    "</section>",
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

const [currentAction, launcher, consoleAudit, technicalPreflight, closeoutStatus, scorecard, mediaPreflight, exports] =
  await Promise.all([
    readJson(sources.currentAction),
    readJson(sources.launcher),
    readJson(sources.consoleAudit),
    readJson(sources.technicalPreflight),
    readJson(sources.closeoutStatus),
    readJson(sources.scorecard),
    detectPlaywright(),
    exportPresence(),
  ]);

const consoleMetrics = consoleAudit.console_metrics ?? {};
const openTargets = [
  artifactTarget(
    "operator-open-packet",
    "BGM operator open packet",
    "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
    "Start here so the BGM listening/export work has one visible cockpit.",
  ),
  artifactTarget(
    "current-action-cockpit",
    "Current real evidence action",
    "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.html",
    "Confirms the single allowed next action and score boundary.",
  ),
  artifactTarget(
    "bgm-evidence-session-launcher",
    "BGM evidence session launcher",
    "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
    "Shows BGM readiness, command order, and no-fabrication rules.",
  ),
  artifactTarget(
    "bgm-context-run-sheet",
    "BGM context run sheet",
    "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html",
    "Gives the chronological context before scoring the music.",
  ),
  artifactTarget(
    "bgm-listening-console",
    "BGM chronological listening console",
    "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
    "The only place to human-listen the 8 tracks and download the real BGM export.",
  ),
];
const openTargetsWithExists = await Promise.all(
  openTargets.map(async (target) => ({
    ...target,
    exists: target.id === "operator-open-packet" ? true : await exists(target.absolute_path),
  })),
);

const operatorCanStart =
  currentAction.doctor_next_action === "create_bgm_context_export" &&
  launcher.status === "ready_to_start_bgm_evidence_session" &&
  technicalPreflight.pass === true &&
  technicalPreflight.ready_for_operator_bgm_listening === true &&
  Number(technicalPreflight.track_count ?? 0) === 8 &&
  consoleAudit.pass === true &&
  consoleAudit.status === "console_ready_waiting_for_operator_bgm_export" &&
  Number(consoleMetrics.html_audio_controls ?? 0) === 8 &&
  Number(consoleMetrics.html_audio_src_bindings ?? 0) === 8 &&
  consoleMetrics.audio_binding_contract_enabled === true &&
  consoleMetrics.scene_fit_guard_enabled === true &&
  consoleMetrics.html_scene_fit_guard === true &&
  consoleMetrics.playback_observation_guard_enabled === true &&
  consoleMetrics.html_playback_observation_guard === true &&
  closeoutStatus.status === "waiting_for_operator_download" &&
  closeoutStatus.target_export_present === false &&
  closeoutStatus.export_ready_context_only === false &&
  exports.bgm.repo_present === false &&
  exports.bgm.downloads_present === false;

const report = {
  schema: "donggrol.part1.bgm_operator_open_packet.v1",
  generated_at: new Date().toISOString(),
  pass: operatorCanStart,
  status: operatorCanStart ? "operator_open_packet_ready_waiting_for_real_bgm_export" : "operator_open_packet_not_ready",
  operator_can_start: operatorCanStart,
  current_action: currentAction.doctor_next_action ?? "missing",
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  manual_score_autofill_allowed: false,
  proof_claimed: false,
  score_lift_allowed: false,
  final_goal_proof_allowed: false,
  score_boundary: {
    release_evidence_score: scorecard.score_semantics?.release_evidence_score ?? currentAction.score?.release_evidence_score ?? 0,
    conservative_total: scorecard.conservative_total ?? currentAction.score?.conservative_total ?? 0,
    conservative_total_usage: scorecard.score_semantics?.conservative_total_usage ?? currentAction.score?.conservative_total_usage ?? "",
    release_evidence_meets_950: scorecard.score_semantics?.release_evidence_meets_950 === true,
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    items_floor_proven: scorecard.items_floor_proven ?? currentAction.score?.items_floor_proven ?? 0,
    item_count: scorecard.item_count ?? currentAction.score?.item_count ?? 20,
    pending_manual_ids: scorecard.score_semantics?.pending_manual_ids ?? currentAction.score?.pending_manual_ids ?? [],
  },
  source_artifacts: {
    current_action: sources.currentAction,
    current_action_generated_at: generatedAt(currentAction),
    bgm_session_launcher: sources.launcher,
    bgm_session_launcher_generated_at: generatedAt(launcher),
    bgm_console_audit: sources.consoleAudit,
    bgm_console_audit_generated_at: generatedAt(consoleAudit),
    bgm_technical_preflight: sources.technicalPreflight,
    bgm_technical_preflight_generated_at: generatedAt(technicalPreflight),
    bgm_closeout_status: sources.closeoutStatus,
    bgm_closeout_status_generated_at: generatedAt(closeoutStatus),
    scorecard: sources.scorecard,
    scorecard_generated_at: generatedAt(scorecard),
  },
  browser_media_preflight: {
    ...mediaPreflight,
    html_audio_controls: consoleMetrics.html_audio_controls ?? 0,
    html_audio_src_bindings: consoleMetrics.html_audio_src_bindings ?? 0,
    audio_binding_contract_enabled: consoleMetrics.audio_binding_contract_enabled === true,
    scene_fit_guard_enabled: consoleMetrics.scene_fit_guard_enabled === true,
    html_scene_fit_guard: consoleMetrics.html_scene_fit_guard === true,
    min_scene_fit_rationale_chars: consoleAudit.console_metrics?.min_scene_fit_rationale_chars ?? 48,
    min_scene_fit_rationale_words: consoleAudit.console_metrics?.min_scene_fit_rationale_words ?? 7,
    playback_observation_guard_enabled: consoleMetrics.playback_observation_guard_enabled === true,
    html_playback_observation_guard: consoleMetrics.html_playback_observation_guard === true,
    min_observed_playback_seconds_per_row: consoleAudit.console_metrics?.min_observed_playback_seconds_per_row ?? 20,
    technical_preflight_pass: technicalPreflight.pass === true,
    track_count: technicalPreflight.track_count ?? 0,
  },
  export_presence: exports,
  open_targets: openTargetsWithExists,
  command_order: [
    {
      step: 1,
      command: "npm run ops:part1:bgm-operator-open-packet",
      done_when: "This packet is refreshed from the current scorecard, BGM console audit, launcher, technical preflight, closeout runner, and current-action cockpit.",
    },
    {
      step: 2,
      command: "npm run qa:part1:bgm-operator-open-packet",
      done_when: "The packet proves it did not claim browser playback, score lift, or GO.",
    },
    {
      step: 3,
      command: "npm run ops:part1:bgm-evidence-session",
      done_when: "BGM session launcher and listening console are refreshed.",
    },
    {
      step: 4,
      command: "npm run qa:part1:bgm-evidence-session",
      done_when: "Launcher routing and BGM evidence session guards pass.",
    },
    {
      step: 5,
      artifact: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
      done_when: "The operator listens to all 8 tracks until playback, scene-fit rationale, and all fields pass, then downloads PART1_BGM_CHRONO_LISTENING_EXPORT.json.",
    },
    {
      step: 6,
      command: "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
      done_when: "Only after the real browser export exists, the closeout runner may import context and advance to TTS.",
    },
    {
      step: 7,
      command: "npm run qa:part1:bgm-evidence-closeout",
      done_when: "The closeout runner status is audited before any TTS step starts.",
    },
  ],
  hard_stops: [
    "Do not claim all-items 48+/50 until the scorecard says all_items_48_plus_proven=true.",
    "Do not treat conservative_total as release readiness.",
    "Do not claim browser playback proof from this static packet.",
    "Do not create or edit BGM/TTS/Mobile/manual operator exports without real operator action.",
    "Do not mark Public GO, app GO, release GO, or goal completion from this packet.",
  ],
  strategy_resolution:
    "The assumption problem is solved only by converting the next pending assumption into a real BGM operator export, then TTS listening, physical Mobile/Toss capture, filled evidence, post-manual review, and final completion checks.",
  artifacts: {
    json: "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.json",
    markdown: "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.md",
    html: "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");
await writeFile(htmlOutput, renderHtml(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      operator_can_start: report.operator_can_start,
      current_action: report.current_action,
      release_evidence_score: report.score_boundary.release_evidence_score,
      conservative_total: report.score_boundary.conservative_total,
      browser_playback_proven: report.browser_media_preflight.browser_playback_proven,
      public_go_allowed: report.public_go_allowed,
      html: report.artifacts.html,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
