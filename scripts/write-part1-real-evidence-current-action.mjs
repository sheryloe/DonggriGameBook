import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_CURRENT_ACTION.json");
const mdOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_CURRENT_ACTION.md");
const htmlOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_CURRENT_ACTION.html");

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function actionFor(nextId) {
  const actions = {
    create_bgm_context_export: {
      id: "create_bgm_context_export",
      title: "BGM context export",
      phase: "STEP-01",
      unlocks: ["TTS human listening", "950-14 path"],
      open_artifact: "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
      required_export: "PART1_BGM_CHRONO_LISTENING_EXPORT.json",
      commands: [
        "npm run ops:part1:bgm-operator-open-packet",
        "npm run qa:part1:bgm-operator-open-packet",
        "open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
        "npm run ops:part1:bgm-evidence-session",
        "open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
        "npm run qa:part1:bgm-evidence-session",
        "open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
        "download PART1_BGM_CHRONO_LISTENING_EXPORT.json after real listening",
        "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
        "npm run qa:part1:bgm-evidence-closeout",
      ],
      guard: "BGM is context-only and does not lift TTS/Mobile/manual scores by itself.",
    },
    create_tts_human_export: {
      id: "create_tts_human_export",
      title: "TTS 20-line human listening export",
      phase: "STEP-02",
      unlocks: ["filled evidence TTS readiness", "Mobile/Toss path"],
      open_artifact: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      required_export: "PART1_TTS_20LINE_COMPARISON_EXPORT.json",
      commands: [
        "npm run ops:part1:tts-evidence-closeout",
        "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
        "human-listen and score all 20 locked lines",
        "download PART1_TTS_20LINE_COMPARISON_EXPORT.json",
        "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
      ],
      guard: "TTS cannot be imported or applied until BGM context is valid and a real listening export exists.",
    },
    apply_validated_tts: {
      id: "apply_validated_tts",
      title: "Apply validated TTS into filled evidence",
      phase: "STEP-02B",
      unlocks: ["Mobile/Toss path"],
      open_artifact: "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md",
      required_export: "PART1_TTS_20LINE_COMPARISON_EXPORT.json",
      commands: ["npm run ops:part1:apply-tts-comparison", "npm run ops:part1:970-real-evidence-doctor"],
      guard: "Apply only through the guarded TTS comparison importer; do not edit filled evidence by hand.",
    },
    create_mobile_toss_export: {
      id: "create_mobile_toss_export",
      title: "Physical Mobile/Toss-like capture export",
      phase: "STEP-03",
      unlocks: ["950-17", "filled evidence mobile readiness"],
      open_artifact: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
      required_export: "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
      commands: [
        "npm run ops:part1:mobile-toss-evidence-closeout",
        "open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
        "save screenshot/video assets under docs/ops/manual-evidence-assets/",
        "npm run ops:part1:evidence-assets",
        "npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <challenge transcript> --operator <name> --note <note> --confirm-visual",
        "download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
        "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
      ],
      guard: "CDP/mobile automation cannot substitute for real physical or Toss-like capture proof.",
    },
    apply_mobile_toss_export: {
      id: "apply_mobile_toss_export",
      title: "Apply validated Mobile/Toss export",
      phase: "STEP-03B",
      unlocks: ["filled manual evidence import"],
      open_artifact: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md",
      required_export: "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
      commands: ["npm run ops:part1:apply-mobile-toss-capture", "npm run ops:part1:970-real-evidence-doctor"],
      guard: "Mobile/Toss apply must only run after TTS filled evidence and validated physical capture evidence are ready.",
    },
    import_filled_evidence: {
      id: "import_filled_evidence",
      title: "Import filled manual evidence",
      phase: "STEP-04",
      unlocks: ["950-05 post-manual review"],
      open_artifact: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      required_export: "PART1_MANUAL_EVIDENCE_FILLED.json",
      commands: [
        "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
        "npm run qa:part1:gates",
      ],
      guard: "Import is allowed only for real filled evidence produced by the guarded BGM/TTS/Mobile path.",
    },
    run_post_manual_review: {
      id: "run_post_manual_review",
      title: "Post-manual 98+ value review",
      phase: "STEP-05",
      unlocks: ["950-05", "final scorecard"],
      open_artifact: "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md",
      required_export: "PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
      commands: [
        "npm run ops:part1:post-manual-review-packet",
        "npm run qa:part1:post-manual-98 -- --require-ready",
      ],
      guard: "Post-manual review must be based on imported real evidence, not template readiness.",
    },
    rerun_scorecard: {
      id: "rerun_scorecard",
      title: "Rerun 20-item scorecard",
      phase: "STEP-06",
      unlocks: ["950-20 completion chain"],
      open_artifact: "docs/ops/PART1_950_SCORECARD_AUDIT.md",
      required_export: "20/20 floor proof",
      commands: ["npm run qa:part1:950-scorecard", "npm run qa:part1:completion-path"],
      guard: "Do not claim 950+ until all 20 items are floor-proven.",
    },
    run_final_completion_path: {
      id: "run_final_completion_path",
      title: "Final completion path",
      phase: "STEP-07",
      unlocks: ["goal completion evidence"],
      open_artifact: "docs/ops/PART1_COMPLETION_PATH_AUDIT.md",
      required_export: "release freshness and completion audits",
      commands: [
        "npm run qa:part1:completion-path",
        "node scripts/write-part1-release-candidate-manifest.mjs",
        "npm run qa:part1:release-candidate",
        "npm run qa:part1:goal",
      ],
      guard: "Release GO remains false until completion path, goal audit, and release freshness all prove it.",
    },
  };
  return actions[nextId] ?? actions.create_bgm_context_export;
}

function renderMarkdown(report) {
  const action = report.primary_actions[0];
  return [
    "# Part 1 Real Evidence Current Action",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- pass: ${report.pass}`,
    `- release_evidence_score: ${report.score.release_evidence_score}/1000`,
    `- conservative_total: ${report.score.conservative_total}/1000`,
    `- items_floor_proven: ${report.score.items_floor_proven}/${report.score.item_count}`,
    `- all_items_48_plus_proven: ${report.score.all_items_48_plus_proven}`,
    `- current_action: ${action.phase} ${action.title}`,
    `- open_artifact: \`${action.open_artifact}\``,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- release_go_allowed: ${report.release_go_allowed}`,
    "",
    "## Do This Now",
    "",
    ...action.commands.map((command, index) => `${index + 1}. \`${command}\``),
    "",
    `Guard: ${action.guard}`,
    "",
    "## Runner Status",
    "",
    "| lane | status | ready | present |",
    "| --- | --- | --- | --- |",
    ...report.runner_status.map((item) => `| ${item.id} | ${item.status} | ${item.ready} | ${item.present} |`),
    "",
    "## Remaining Score Items",
    "",
    ...(report.remaining_items.length
      ? report.remaining_items.map((item) => `- ${item.id}: ${item.score}/50, ${item.status} - ${normalize(item.title)}`)
      : ["- none"]),
    "",
    "## Hard Stops",
    "",
    ...report.hard_stops.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

function renderHtml(report) {
  const action = report.primary_actions[0];
  return [
    "<!doctype html>",
    '<html lang="ko">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    "<title>Part 1 Real Evidence Current Action</title>",
    "<style>",
    "body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;margin:0;background:#111;color:#f5f5f5;line-height:1.5}",
    "main{max-width:980px;margin:0 auto;padding:28px}",
    "section{border-top:1px solid #444;padding:20px 0}",
    ".status{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}",
    ".box{border:1px solid #555;padding:12px;background:#1d1d1d}",
    "code{background:#2a2a2a;padding:2px 5px;border-radius:4px}",
    "li{margin:8px 0}",
    "a{color:#8ed1ff}",
    "</style>",
    "</head>",
    "<body>",
    "<main>",
    "<h1>Part 1 Real Evidence Current Action</h1>",
    `<p><strong>${action.phase} ${action.title}</strong></p>`,
    '<div class="status">',
    `<div class="box">Release evidence<br><strong>${report.score.release_evidence_score}/1000</strong></div>`,
    `<div class="box">Tracking total<br><strong>${report.score.conservative_total}/1000</strong></div>`,
    `<div class="box">Floor proven<br><strong>${report.score.items_floor_proven}/${report.score.item_count}</strong></div>`,
    `<div class="box">GO<br><strong>${report.release_go_allowed ? "READY" : "BLOCKED"}</strong></div>`,
    "</div>",
    "<section>",
    "<h2>Do This Now</h2>",
    `<p>Open: <a href="${path.basename(action.open_artifact)}">${action.open_artifact}</a></p>`,
    "<ol>",
    ...action.commands.map((command) => `<li><code>${command}</code></li>`),
    "</ol>",
    `<p>${action.guard}</p>`,
    "</section>",
    "<section>",
    "<h2>Runner Status</h2>",
    "<ul>",
    ...report.runner_status.map((item) => `<li>${item.id}: ${item.status}, ready=${item.ready}, present=${item.present}</li>`),
    "</ul>",
    "</section>",
    "<section>",
    "<h2>Hard Stops</h2>",
    "<ul>",
    ...report.hard_stops.map((item) => `<li>${item}</li>`),
    "</ul>",
    "</section>",
    "</main>",
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

const [scorecard, doctor, bgm, tts, mobile, goal, release] = await Promise.all([
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  readJson("docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json", {}),
  readJson("docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json", {}),
  readJson("docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json", {}),
  readJson("docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json", {}),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json", {}),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", {}),
]);

const nextId = doctor.next_unblocked_action?.id ?? "create_bgm_context_export";
const primary = actionFor(nextId);
const remainingItems = (scorecard.items ?? [])
  .filter((item) => item.floor_proven !== true)
  .map((item) => ({ id: item.id, title: item.title, score: item.score, status: item.status }));

const report = {
  schema: "donggrol.part1.real_evidence_current_action.v1",
  generated_at: new Date().toISOString(),
  pass: true,
  status: "current_action_ready_real_evidence_pending",
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  manual_score_autofill_allowed: false,
  goal_achieved: false,
  single_next_action_enforced: true,
  score: {
    release_evidence_score: scorecard.score_semantics?.release_evidence_score ?? 0,
    conservative_total: scorecard.conservative_total ?? 0,
    conservative_total_usage: scorecard.score_semantics?.conservative_total_usage ?? "",
    item_count: scorecard.item_count ?? 20,
    items_floor_proven: scorecard.items_floor_proven ?? 0,
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    pending_manual_ids: scorecard.score_semantics?.pending_manual_ids ?? [],
  },
  doctor_next_action: nextId,
  primary_actions: [primary],
  runner_status: [
    {
      id: "BGM",
      status: bgm.status ?? "missing",
      ready: bgm.export_ready_context_only === true,
      present: bgm.target_export_present === true,
      artifact: "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
    },
    {
      id: "TTS",
      status: tts.status ?? "missing",
      ready: tts.tts_export_ready_for_apply === true,
      present: tts.target_export_present === true,
      artifact: "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
    },
    {
      id: "MOBILE_TOSS",
      status: mobile.status ?? "missing",
      ready: mobile.mobile_export_ready_for_filled_evidence === true,
      present: mobile.target_export_present === true,
      artifact: "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
    },
  ],
  remaining_items: remainingItems,
  hard_stops: [
    "Do not claim all-items 48+/50 until scorecard all_items_48_plus_proven is true.",
    "Do not treat conservative_total as release readiness.",
    "Do not create BGM/TTS/Mobile operator exports without real operator action.",
    "Do not create proof sidecars without real visual inspection.",
    "Do not mark Public GO, app GO, release GO, or goal completion from this board.",
  ],
  external_state: {
    release_candidate_fresh: release.candidate_fresh === true,
    release_go_allowed: release.release_go_allowed === true,
    goal_achieved: goal.goal_achieved === true,
  },
  artifacts: {
    json: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
    markdown: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.md",
    html: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.html",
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
      current_action: report.primary_actions[0].id,
      release_evidence_score: report.score.release_evidence_score,
      conservative_total: report.score.conservative_total,
      items_floor_proven: report.score.items_floor_proven,
      public_go_allowed: report.public_go_allowed,
      release_go_allowed: report.release_go_allowed,
      json: report.artifacts.json,
      html: report.artifacts.html,
    },
    null,
    2,
  ),
);
