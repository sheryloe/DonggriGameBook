import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const doctorPath = "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json";
const technicalPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json";
const importerPath = "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.json";
const closeoutPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const runSheetPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json";
const runSheetHtmlPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html";
const consolePath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const consoleHtmlPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html";
const targetExportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";

const jsonPath = "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json";
const htmlPath = "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html";
const mdPath = "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.md";

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("'", "&#39;");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function linkFor(relativePath) {
  return path.basename(relativePath);
}

function buildLauncher({ scorecard, doctor, technical, importer, closeout, runSheet, consoleData }) {
  const pendingManualIds = scorecard.score_semantics?.pending_manual_ids ?? scorecard.items_below_floor_or_unproven?.map((item) => item.id) ?? [];
  const technicalReady = technical.pass === true && technical.ready_for_operator_bgm_listening === true;
  const closeoutWaiting = closeout.status === "waiting_for_operator_download";
  const doctorNext = doctor.next_unblocked_action?.id ?? "";
  const status = doctorNext === "create_tts_human_export"
    ? "bgm_context_complete_continue_tts"
    : technicalReady && closeoutWaiting
      ? "ready_to_start_bgm_evidence_session"
      : "bgm_evidence_session_attention_required";

  return {
    schema: "donggrol.part1.bgm_evidence_session_launcher.v1",
    generated_at: new Date().toISOString(),
    status,
    source_artifacts: {
      scorecard: scorecardPath,
      scorecard_generated_at: scorecard.generated_at ?? "",
      doctor: doctorPath,
      doctor_generated_at: doctor.generated_at ?? "",
      bgm_technical_preflight: technicalPath,
      bgm_technical_preflight_generated_at: technical.generated_at ?? "",
      bgm_context_importer_status: importerPath,
      bgm_context_importer_status_generated_at: importer.generated_at ?? "",
      bgm_evidence_closeout_status: closeoutPath,
      bgm_evidence_closeout_status_generated_at: closeout.generated_at ?? "",
      bgm_context_run_sheet: runSheetPath,
      bgm_context_run_sheet_generated_at: runSheet.generated_at ?? "",
      bgm_listening_console: consolePath,
      bgm_listening_console_generated_at: consoleData.generated_at ?? "",
    },
    score_semantics: {
      score_max_total: scorecard.score_max_total ?? 1000,
      target_total: scorecard.target_total ?? 950,
      release_evidence_score: scorecard.release_evidence_score ?? scorecard.score_semantics?.release_evidence_score ?? null,
      conservative_total: scorecard.conservative_total ?? doctor.score_math?.current_total ?? null,
      conservative_total_usage: scorecard.conservative_total_usage ?? scorecard.score_semantics?.conservative_total_usage ?? "",
      release_evidence_meets_950: scorecard.release_evidence_meets_950 === true,
      conservative_total_meets_950: scorecard.conservative_total_meets_950 === true,
      items_floor_proven: scorecard.items_floor_proven ?? doctor.score_math?.items_floor_proven ?? null,
      item_count: scorecard.item_count ?? 20,
      pending_manual_ids: pendingManualIds,
      public_go_allowed: scorecard.public_go_allowed === true,
      completion_proven: scorecard.completion_proven === true,
    },
    bgm_state: {
      technical_preflight_pass: technical.pass === true,
      technical_preflight_status: technical.status ?? "",
      track_count: technical.track_count ?? 0,
      ready_for_operator_bgm_listening: technical.ready_for_operator_bgm_listening === true,
      substitutes_human_listening: technical.substitutes_human_listening === true,
      importer_status: importer.status ?? "",
      closeout_status: closeout.status ?? "",
      importer_wrote_export: importer.wrote_export === true,
      target_export_path: importer.target_export_path ?? targetExportPath,
      target_present_before: importer.target_present_before === true,
      download_candidate_inspection: importer.download_candidate_inspection ?? null,
      doctor_next_action: doctorNext,
      after_success_expected_next_action: runSheet.after_success_expected_next_action ?? "create_tts_human_export",
    },
    open_first_artifacts: [
      {
        id: "bgm-session-launcher",
        title: "BGM evidence session launcher",
        path: htmlPath,
        why: "Start here to see score meaning, current BGM state, and the exact guarded command order.",
      },
      {
        id: "bgm-context-run-sheet",
        title: "BGM context run sheet",
        path: runSheetHtmlPath,
        why: "Check all 8 track context fields before listening.",
      },
      {
        id: "bgm-chrono-listening-console",
        title: "BGM chronological listening console",
        path: consoleHtmlPath,
        why: "Human-listen the 8 tracks and download the real export JSON.",
      },
    ],
    command_order: [
      {
        step: 1,
        command: "npm run ops:part1:bgm-evidence-session",
        done_when: "Launcher artifacts are refreshed from the latest scorecard, doctor, preflight, importer, run sheet, and console.",
      },
      {
        step: 2,
        command: "npm run qa:part1:bgm-evidence-session",
        done_when: "Launcher routing, score semantics, and no-fabrication guards pass before the operator starts listening.",
      },
      {
        step: 3,
        command: "npm run qa:part1:bgm-technical-preflight",
        done_when: "All 8 MP3 assets pass technical preflight before human listening.",
      },
      {
        step: 4,
        artifact: consoleHtmlPath,
        done_when: "The operator listens to all 8 tracks, fills scores/enums/notes, and downloads PART1_BGM_CHRONO_LISTENING_EXPORT.json.",
      },
      {
        step: 5,
        command: "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
        done_when: "The closeout runner checks default browser download candidates, imports only a valid operator-created BGM export, audits it, and reruns the doctor.",
      },
      {
        step: 6,
        command: "npm run qa:part1:bgm-evidence-closeout",
        done_when: "The closeout runner contract proves BGM remains context-only and Public/App/Release GO stay closed.",
      },
      {
        step: 7,
        command: "npm run qa:part1:bgm-listening-console",
        done_when: "BGM export validates as context-only.",
      },
      {
        step: 8,
        command: "npm run ops:part1:970-real-evidence-doctor",
        done_when: "Doctor advances the next real action to create_tts_human_export.",
      },
    ],
    command_notes: [
      "The default BGM closeout command intentionally omits --input so duplicate-download inspection runs first.",
      "Use --input on the closeout runner only after intentionally selecting an exact numbered browser download reported by the runner.",
      "Use --replace-existing only for an intentional replacement of an existing canonical BGM export.",
      "BGM context is ordered before TTS to catch mood, loop, masking, and mobile-start risks.",
    ],
    no_fabrication_policy: {
      context_only: true,
      proof_generated: false,
      public_go_allowed: false,
      app_go_allowed: false,
      release_go_allowed: false,
      manual_score_autofill_allowed: false,
      substitutes_tts_or_mobile_proof: false,
      score_lift_allowed: false,
      final_goal_proof_allowed: false,
    },
    strategy_reading: {
      actual_game_design_flaw_now: "not proven by current evidence",
      current_blocker: "real BGM export first, then TTS human listening, physical Mobile/Toss proof, filled manual evidence, post-manual review, and completion freshness",
      agy_cross_review_summary: [
        "AGY review 1 and audio review agreed the main gap is real emotional/evidence validation, not broad code rewrites.",
        "AGY Toss/WebView review agreed physical/Toss-like capture is required before app/in-app confidence.",
        "AGY no-false-GO review correctly highlighted score-assumption risk, but it misread some lane titles; local scorecard remains authoritative.",
        "AGY narrative review said broad story rewrite before manual evidence is not warranted.",
      ],
    },
    artifacts: {
      json: jsonPath,
      html: htmlPath,
      markdown: mdPath,
    },
  };
}

function renderHtml(launcher) {
  const artifactLinks = launcher.open_first_artifacts
    .map((item) => `<li><strong>${escapeHtml(item.title)}</strong><a href="${escapeAttribute(linkFor(item.path))}">${escapeHtml(item.path)}</a><small>${escapeHtml(item.why)}</small></li>`)
    .join("\n");
  const commandRows = launcher.command_order
    .map((item) => {
      const action = item.command
        ? `<code>${escapeHtml(item.command)}</code>`
        : `<a href="${escapeAttribute(linkFor(item.artifact))}">${escapeHtml(item.artifact)}</a>`;
      return `<li><strong>${item.step}</strong><span>${action}</span><small>${escapeHtml(item.done_when)}</small></li>`;
    })
    .join("\n");
  const pending = launcher.score_semantics.pending_manual_ids.join(", ");
  const candidates = launcher.bgm_state.download_candidate_inspection?.candidates ?? [];
  const candidateText = candidates.length > 0
    ? candidates.map((item) => `${item.name ?? item.path ?? "candidate"}`).join(", ")
    : "none";

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>Part 1 BGM Evidence Session Launcher</title>",
    "<style>",
    ":root{color-scheme:dark;--bg:#101216;--panel:#181c22;--line:#303743;--text:#f3f5f7;--muted:#aab2bf;--accent:#7cc7ff;--warn:#f1c86b;--ok:#9fe6b1}",
    "*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:Segoe UI,Arial,sans-serif;font-size:14px;line-height:1.45}",
    "header{padding:18px 22px;border-bottom:1px solid var(--line);background:#11161c}main{padding:18px 22px 32px}h1{margin:0 0 8px;font-size:23px;letter-spacing:0}h2{font-size:16px;margin:24px 0 10px}",
    "p{margin:0;color:var(--muted)}.warn{color:var(--warn)}.grid{display:grid;grid-template-columns:repeat(4,minmax(150px,1fr));gap:10px;margin-top:12px}.tile{border:1px solid var(--line);border-radius:6px;background:var(--panel);padding:10px}.tile strong{display:block;font-size:18px}.tile span{display:block;color:var(--muted);font-size:12px}",
    "a{color:var(--accent)}code{font-family:Consolas,monospace;color:#d8ecff}.list{display:grid;gap:8px;padding-left:20px}.list li{padding:9px;border:1px solid var(--line);border-radius:6px;background:var(--panel)}li span,li small{display:block;margin-top:4px;color:var(--muted)}",
    ".policy{display:flex;flex-wrap:wrap;gap:8px}.pill{border:1px solid var(--line);border-radius:6px;padding:6px 8px;background:var(--panel);color:var(--muted)}",
    "@media(max-width:880px){.grid{grid-template-columns:1fr 1fr}}@media(max-width:560px){.grid{grid-template-columns:1fr}}",
    "</style>",
    "</head>",
    "<body>",
    "<header>",
    "<h1>Part 1 BGM Evidence Session Launcher</h1>",
    '<p class="warn">This launcher is context-only. It does not create BGM proof, lift scores, or open Public/App/Release GO.</p>',
    '<div class="grid">',
    `<div class="tile"><span>release evidence</span><strong>${escapeHtml(launcher.score_semantics.release_evidence_score)}/1000</strong></div>`,
    `<div class="tile"><span>tracking total</span><strong>${escapeHtml(launcher.score_semantics.conservative_total)}/1000</strong></div>`,
    `<div class="tile"><span>floor proven</span><strong>${escapeHtml(launcher.score_semantics.items_floor_proven)}/${escapeHtml(launcher.score_semantics.item_count)}</strong></div>`,
    `<div class="tile"><span>pending</span><strong>${escapeHtml(pending)}</strong></div>`,
    "</div>",
    "</header>",
    "<main>",
    "<h2>Open First</h2>",
    `<ol class="list">${artifactLinks}</ol>`,
    "<h2>Command Order</h2>",
    `<ol class="list">${commandRows}</ol>`,
    "<h2>Current BGM State</h2>",
    '<div class="grid">',
    `<div class="tile"><span>status</span><strong>${escapeHtml(launcher.status)}</strong></div>`,
    `<div class="tile"><span>technical</span><strong>${escapeHtml(launcher.bgm_state.technical_preflight_status)}</strong></div>`,
    `<div class="tile"><span>tracks</span><strong>${escapeHtml(launcher.bgm_state.track_count)}</strong></div>`,
    `<div class="tile"><span>importer</span><strong>${escapeHtml(launcher.bgm_state.importer_status)}</strong></div>`,
    "</div>",
    "<h2>Download Candidates</h2>",
    `<p>${escapeHtml(candidateText)}</p>`,
    "<h2>No-Fabrication Policy</h2>",
    '<div class="policy">',
    ...Object.entries(launcher.no_fabrication_policy).map(([key, value]) => `<span class="pill">${escapeHtml(key)}=${escapeHtml(value)}</span>`),
    "</div>",
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

function renderMarkdown(launcher) {
  return [
    "# Part 1 BGM Evidence Session Launcher",
    "",
    `- generated_at: ${launcher.generated_at}`,
    `- status: ${launcher.status}`,
    `- release_evidence_score: ${launcher.score_semantics.release_evidence_score}/1000`,
    `- conservative_total: ${launcher.score_semantics.conservative_total}/1000`,
    `- conservative_total_usage: ${launcher.score_semantics.conservative_total_usage}`,
    `- items_floor_proven: ${launcher.score_semantics.items_floor_proven}/${launcher.score_semantics.item_count}`,
    `- pending_manual_ids: ${launcher.score_semantics.pending_manual_ids.join(", ")}`,
    `- public_go_allowed: ${launcher.no_fabrication_policy.public_go_allowed}`,
    `- app_go_allowed: ${launcher.no_fabrication_policy.app_go_allowed}`,
    `- release_go_allowed: ${launcher.no_fabrication_policy.release_go_allowed}`,
    `- manual_score_autofill_allowed: ${launcher.no_fabrication_policy.manual_score_autofill_allowed}`,
    "",
    "## Open First",
    "",
    ...launcher.open_first_artifacts.map((item) => `- \`${item.path}\`: ${item.why}`),
    "",
    "## Command Order",
    "",
    ...launcher.command_order.map((item) => {
      const action = item.command ? `\`${item.command}\`` : `\`${item.artifact}\``;
      return `${item.step}. ${action} - ${item.done_when}`;
    }),
    "",
    "## Command Notes",
    "",
    ...launcher.command_notes.map((item) => `- ${item}`),
    "",
    "## Strategy Reading",
    "",
    `- actual_game_design_flaw_now: ${launcher.strategy_reading.actual_game_design_flaw_now}`,
    `- current_blocker: ${launcher.strategy_reading.current_blocker}`,
    ...launcher.strategy_reading.agy_cross_review_summary.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

const [scorecard, doctor, technical, importer, closeout, runSheet, consoleData] = await Promise.all([
  readJson(scorecardPath, {}),
  readJson(doctorPath, {}),
  readJson(technicalPath, {}),
  readJson(importerPath, {}),
  readJson(closeoutPath, {}),
  readJson(runSheetPath, {}),
  readJson(consolePath, {}),
]);

const launcher = buildLauncher({ scorecard, doctor, technical, importer, closeout, runSheet, consoleData });

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(root, jsonPath), `${JSON.stringify(launcher, null, 2)}\n`, "utf8");
await writeFile(path.join(root, htmlPath), renderHtml(launcher), "utf8");
await writeFile(path.join(root, mdPath), renderMarkdown(launcher), "utf8");

console.log(
  JSON.stringify(
    {
      schema: launcher.schema,
      generated_at: launcher.generated_at,
      status: launcher.status,
      release_evidence_score: launcher.score_semantics.release_evidence_score,
      conservative_total: launcher.score_semantics.conservative_total,
      items_floor_proven: launcher.score_semantics.items_floor_proven,
      pending_manual_ids: launcher.score_semantics.pending_manual_ids,
      public_go_allowed: launcher.no_fabrication_policy.public_go_allowed,
      json: jsonPath,
      html: htmlPath,
      markdown: mdPath,
    },
    null,
    2,
  ),
);
