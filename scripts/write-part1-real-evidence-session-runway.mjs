import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const home = process.env.USERPROFILE ?? "C:\\Users\\wlflq";
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_SESSION_RUNWAY.json");
const mdOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_SESSION_RUNWAY.md");
const htmlOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_SESSION_RUNWAY.html");

const sources = {
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  assumptionClosure: "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY.json",
  currentAction: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
  bgmCloseout: "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  ttsCloseout: "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  mobileCloseout: "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  manualSessionPacket: "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  completionPath: "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
  releaseFreshness: "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
};

const exportTargets = {
  bgm: {
    canonical_name: "PART1_BGM_CHRONO_LISTENING_EXPORT.json",
    repo_path: "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json",
    downloads_path: path.join(home, "Downloads", "PART1_BGM_CHRONO_LISTENING_EXPORT.json"),
  },
  tts: {
    canonical_name: "PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    repo_path: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    downloads_path: path.join(home, "Downloads", "PART1_TTS_20LINE_COMPARISON_EXPORT.json"),
  },
  mobile: {
    canonical_name: "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    repo_path: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    downloads_path: path.join(home, "Downloads", "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json"),
  },
  manualFilled: {
    canonical_name: "PART1_MANUAL_EVIDENCE_FILLED.json",
    repo_path: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    downloads_path: path.join(home, "Downloads", "PART1_MANUAL_EVIDENCE_FILLED.json"),
  },
};

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function fileState(target) {
  async function one(filePath, displayPath) {
    try {
      const info = await stat(filePath);
      return {
        path: displayPath,
        exists: true,
        bytes: info.size,
        modified_at: info.mtime.toISOString(),
      };
    } catch {
      return {
        path: displayPath,
        exists: false,
        bytes: 0,
        modified_at: null,
      };
    }
  }

  const repoFull = path.join(root, target.repo_path);
  return {
    canonical_name: target.canonical_name,
    repo: await one(repoFull, target.repo_path),
    downloads: await one(target.downloads_path, target.downloads_path),
  };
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

function fileHref(relativePath) {
  return `file:///${path.join(root, relativePath).replaceAll("\\", "/")}`;
}

function isReadyStatus(status, ready) {
  return ready === true || /ready|valid|pass|complete/i.test(String(status ?? ""));
}

function renderMarkdown(report) {
  return [
    "# Part 1 Real Evidence Session Runway",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- current_action: ${report.current_action.current_action}`,
    `- release_evidence_score: ${report.score_boundary.release_evidence_score}/1000`,
    `- conservative_total: ${report.score_boundary.conservative_total}/1000`,
    `- items_floor_proven: ${report.score_boundary.items_floor_proven}/${report.score_boundary.item_count}`,
    `- public_go_allowed: ${report.go_boundaries.public_go_allowed}`,
    `- app_go_allowed: ${report.go_boundaries.app_go_allowed}`,
    `- release_go_allowed: ${report.go_boundaries.release_go_allowed}`,
    `- goal_achieved: ${report.go_boundaries.goal_achieved}`,
    "",
    "## Current Export Watch",
    "",
    "| lane | export | repo exists | downloads exists |",
    "| --- | --- | ---: | ---: |",
    ...report.export_watch.map(
      (item) => `| ${item.lane} | ${item.canonical_name} | ${item.repo.exists} | ${item.downloads.exists} |`,
    ),
    "",
    "## Runway",
    "",
    "| order | lane | state | action | command |",
    "| ---: | --- | --- | --- | --- |",
    ...report.runway_steps.map(
      (step) => `| ${step.order} | ${step.id} | ${step.state} | ${clean(step.operator_action)} | ${clean(step.closeout_command)} |`,
    ),
    "",
    "## Hard Stops",
    "",
    ...report.hard_stops.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

function renderHtml(report) {
  const rows = report.runway_steps
    .map(
      (step) => `<tr>
  <td>${step.order}</td>
  <td><strong>${htmlEscape(step.title)}</strong><br><span>${htmlEscape(step.id)}</span></td>
  <td><span class="state ${htmlEscape(step.state)}">${htmlEscape(step.state)}</span></td>
  <td>${htmlEscape(step.operator_action)}</td>
  <td><code>${htmlEscape(step.closeout_command)}</code></td>
  <td>${step.open_artifact ? `<a href="${htmlEscape(fileHref(step.open_artifact))}">open</a>` : ""}</td>
</tr>`,
    )
    .join("\n");
  const exportRows = report.export_watch
    .map(
      (item) => `<tr>
  <td>${htmlEscape(item.lane)}</td>
  <td>${htmlEscape(item.canonical_name)}</td>
  <td>${item.repo.exists ? "yes" : "no"}</td>
  <td>${item.downloads.exists ? "yes" : "no"}</td>
</tr>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Part 1 Real Evidence Session Runway</title>
  <style>
    :root { color-scheme: dark; --bg: #101214; --panel: #181c20; --text: #f4f7f8; --muted: #aeb8bd; --line: #2d3439; --accent: #7cc7a8; --warn: #e2b35b; --lock: #9aa5aa; }
    body { margin: 0; font-family: Arial, sans-serif; background: var(--bg); color: var(--text); }
    main { max-width: 1180px; margin: 0 auto; padding: 24px; }
    h1 { font-size: 28px; margin: 0 0 16px; }
    h2 { font-size: 18px; margin: 28px 0 10px; }
    .summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .metric { background: var(--panel); border: 1px solid var(--line); border-radius: 6px; padding: 12px; }
    .metric span { display: block; color: var(--muted); font-size: 12px; }
    .metric strong { display: block; margin-top: 6px; font-size: 20px; }
    table { width: 100%; border-collapse: collapse; background: var(--panel); border: 1px solid var(--line); }
    th, td { border-bottom: 1px solid var(--line); padding: 10px; text-align: left; vertical-align: top; font-size: 14px; }
    th { color: var(--muted); font-size: 12px; text-transform: uppercase; }
    code { color: var(--accent); white-space: normal; word-break: break-word; }
    a { color: var(--accent); }
    .state { display: inline-block; padding: 3px 7px; border-radius: 999px; font-size: 12px; border: 1px solid var(--line); }
    .unlocked { color: var(--accent); }
    .locked { color: var(--lock); }
    .waiting { color: var(--warn); }
    ul { color: var(--muted); }
    @media (max-width: 760px) {
      main { padding: 14px; }
      .summary { grid-template-columns: 1fr 1fr; }
      table { display: block; overflow-x: auto; }
    }
  </style>
</head>
<body>
<main>
  <h1>Part 1 Real Evidence Session Runway</h1>
  <section class="summary">
    <div class="metric"><span>Release evidence</span><strong>${report.score_boundary.release_evidence_score}/1000</strong></div>
    <div class="metric"><span>Tracking score</span><strong>${report.score_boundary.conservative_total}/1000</strong></div>
    <div class="metric"><span>Floor-proven</span><strong>${report.score_boundary.items_floor_proven}/${report.score_boundary.item_count}</strong></div>
    <div class="metric"><span>Current action</span><strong>${htmlEscape(report.current_action.current_action)}</strong></div>
  </section>
  <h2>Export Watch</h2>
  <table>
    <thead><tr><th>Lane</th><th>Export</th><th>Repo</th><th>Downloads</th></tr></thead>
    <tbody>${exportRows}</tbody>
  </table>
  <h2>Runway</h2>
  <table>
    <thead><tr><th>#</th><th>Lane</th><th>State</th><th>Operator Action</th><th>Command</th><th>Open</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <h2>Hard Stops</h2>
  <ul>${report.hard_stops.map((item) => `<li>${htmlEscape(item)}</li>`).join("")}</ul>
</main>
</body>
</html>
`;
}

const data = {};
for (const [key, file] of Object.entries(sources)) {
  data[key] = await readJson(file);
}

const exportWatch = await Promise.all(
  Object.entries(exportTargets).map(async ([lane, target]) => ({
    lane,
    ...(await fileState(target)),
  })),
);
const exportByLane = new Map(exportWatch.map((entry) => [entry.lane, entry]));
const bgmExportPresent = exportByLane.get("bgm")?.repo.exists === true || exportByLane.get("bgm")?.downloads.exists === true;
const ttsExportPresent = exportByLane.get("tts")?.repo.exists === true || exportByLane.get("tts")?.downloads.exists === true;
const mobileExportPresent = exportByLane.get("mobile")?.repo.exists === true || exportByLane.get("mobile")?.downloads.exists === true;
const manualFilledPresent = exportByLane.get("manualFilled")?.repo.exists === true || exportByLane.get("manualFilled")?.downloads.exists === true;

const currentActionId = data.currentAction.doctor_next_action ?? data.assumptionClosure.next_action_policy?.current_action ?? "";
const scoreBoundary = {
  release_evidence_score: Number(data.assumptionClosure.score_boundary?.release_evidence_score ?? 0),
  conservative_total: Number(data.assumptionClosure.score_boundary?.conservative_total ?? 0),
  release_gap_to_950: Number(data.assumptionClosure.score_boundary?.release_gap_to_950 ?? 0),
  item_count: Number(data.assumptionClosure.score_boundary?.item_count ?? data.scorecard.item_count ?? 0),
  items_floor_proven: Number(data.assumptionClosure.score_boundary?.items_floor_proven ?? data.scorecard.items_floor_proven ?? 0),
  all_items_48_plus_proven: data.assumptionClosure.score_boundary?.all_items_48_plus_proven === true,
  pending_item_ids: data.assumptionClosure.score_boundary?.pending_item_ids ?? [],
};

const bgmReady = isReadyStatus(data.bgmCloseout.status, data.bgmCloseout.ready);
const ttsReady = isReadyStatus(data.ttsCloseout.status, data.ttsCloseout.ready);
const mobileReady = isReadyStatus(data.mobileCloseout.status, data.mobileCloseout.ready);

const runwaySteps = [
  {
    order: 1,
    id: "BGM_CONTEXT",
    title: "BGM chronological context export",
    state: currentActionId === "create_bgm_context_export" ? "unlocked" : bgmReady ? "complete" : "waiting",
    open_artifact: "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
    expected_export: exportTargets.bgm.canonical_name,
    export_present: bgmExportPresent,
    runner_status: data.bgmCloseout.status ?? "missing",
    operator_action: "Open the BGM operator packet, listen through all 8 BGM rows, complete guarded fields, and download the BGM context export.",
    closeout_command: "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
    qa_command: "npm run qa:part1:bgm-evidence-closeout",
    unlocks: ["TTS_HUMAN_LISTENING"],
  },
  {
    order: 2,
    id: "TTS_HUMAN_LISTENING",
    title: "TTS 20-line human listening export",
    state: bgmReady ? "unlocked" : "locked",
    open_artifact: "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
    expected_export: exportTargets.tts.canonical_name,
    export_present: ttsExportPresent,
    runner_status: data.ttsCloseout.status ?? "missing",
    operator_action: "Listen to all 20 locked TTS lines, require average 90+, critical defects 0, and owner decisions.",
    closeout_command: "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
    qa_command: "npm run qa:part1:tts-evidence-closeout",
    unlocks: ["MOBILE_TOSS_PHYSICAL"],
  },
  {
    order: 3,
    id: "MOBILE_TOSS_PHYSICAL",
    title: "Physical Mobile/Toss capture export",
    state: ttsReady ? "unlocked" : "locked",
    open_artifact: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
    expected_export: exportTargets.mobile.canonical_name,
    export_present: mobileExportPresent,
    runner_status: data.mobileCloseout.status ?? "missing",
    operator_action: "Run a real 360-430px phone or Toss-like WebView session with audio unlock, scroll, back, challenge, and asset hash proof.",
    closeout_command: "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
    qa_command: "npm run qa:part1:mobile-toss-evidence-closeout",
    unlocks: ["MANUAL_FILLED_EVIDENCE"],
  },
  {
    order: 4,
    id: "MANUAL_FILLED_EVIDENCE",
    title: "Filled manual evidence import",
    state: mobileReady ? "unlocked" : "locked",
    open_artifact: "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
    expected_export: exportTargets.manualFilled.canonical_name,
    export_present: manualFilledPresent,
    runner_status: manualFilledPresent ? "export_present" : "waiting_for_bgm_tts_mobile",
    operator_action: "Import the filled manual evidence only after BGM, TTS, and Mobile/Toss exports validate.",
    closeout_command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    qa_command: "npm run qa:part1:gates",
    unlocks: ["POST_MANUAL_REVIEW"],
  },
  {
    order: 5,
    id: "POST_MANUAL_FINAL_PROOF",
    title: "Post-manual review and final proof",
    state: manualFilledPresent ? "unlocked" : "locked",
    open_artifact: "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md",
    expected_export: "PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
    export_present: false,
    runner_status: data.completionPath.overall_status ?? "missing",
    operator_action: "Run post-manual review, scorecard, final evidence closure, completion path, release manifest, and release freshness after real manual evidence passes.",
    closeout_command:
      "npm run ops:part1:post-manual-gemini-review -- --execute && npm run qa:part1:post-manual-98 -- --require-ready && npm run qa:part1:950-scorecard && npm run qa:part1:final-evidence-closure && npm run qa:part1:completion-path",
    qa_command: "npm run qa:part1:release-candidate",
    unlocks: ["PUBLIC_GO_REVIEW"],
  },
];

const report = {
  schema: "donggrol.part1.real_evidence_session_runway.v1",
  generated_at: new Date().toISOString(),
  pass:
    data.scorecard.pass === true &&
    data.assumptionClosure.pass === true &&
    data.currentAction.pass === true &&
    data.manualSessionPacket.pass === true &&
    data.releaseFreshness.candidate_fresh === true &&
    scoreBoundary.release_evidence_score < 950 &&
    scoreBoundary.conservative_total >= 950 &&
    scoreBoundary.items_floor_proven === 16 &&
    scoreBoundary.all_items_48_plus_proven === false &&
    currentActionId === "create_bgm_context_export" &&
    runwaySteps.length === 5 &&
    runwaySteps[0].state === "unlocked" &&
    runwaySteps.slice(1).every((step) => step.state === "locked") &&
    bgmExportPresent === false &&
    ttsExportPresent === false &&
    mobileExportPresent === false &&
    manualFilledPresent === false,
  status: "runway_ready_waiting_for_real_bgm_export",
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  score_boundary: scoreBoundary,
  go_boundaries: {
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    goal_achieved: false,
    completion_path_status: data.completionPath.overall_status ?? "missing",
    release_candidate_fresh: data.releaseFreshness.candidate_fresh === true,
  },
  current_action: {
    single_next_action_enforced: data.currentAction.single_next_action_enforced === true,
    current_action: currentActionId,
    open_artifact: data.currentAction.primary_actions?.[0]?.open_artifact ?? "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
    required_export: data.currentAction.primary_actions?.[0]?.required_export ?? exportTargets.bgm.canonical_name,
  },
  export_watch: exportWatch,
  runner_status: {
    bgm: data.bgmCloseout.status ?? "missing",
    tts: data.ttsCloseout.status ?? "missing",
    mobile_toss: data.mobileCloseout.status ?? "missing",
  },
  runway_steps: runwaySteps,
  hard_stops: [
    "Do not create or edit operator exports without real operator action.",
    "Do not unlock TTS until BGM closeout validates a real BGM export.",
    "Do not unlock Mobile/Toss until TTS closeout validates real human listening evidence.",
    "Do not import filled evidence until BGM, TTS, and Mobile/Toss exports validate.",
    "Do not claim Public GO, app GO, release GO, or goal completion from conservative_total.",
  ],
  source_artifacts: sources,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, `${renderMarkdown(report)}\n`, "utf8");
await writeFile(htmlOutput, renderHtml(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      current_action: report.current_action.current_action,
      release_evidence_score: report.score_boundary.release_evidence_score,
      conservative_total: report.score_boundary.conservative_total,
      items_floor_proven: report.score_boundary.items_floor_proven,
      runway_steps: report.runway_steps.length,
      first_step_state: report.runway_steps[0]?.state,
      locked_after_first: report.runway_steps.slice(1).every((step) => step.state === "locked"),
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
