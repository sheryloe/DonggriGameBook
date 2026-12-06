import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const actionPath = "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json";
const auditJsonPath = "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION_AUDIT.json";
const auditMdPath = "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION_AUDIT.md";

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-multiple-actions") args.selfTest = "multiple-actions";
    else if (token === "--self-test-skip-bgm") args.selfTest = "skip-bgm";
  }
  return args;
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function check(id, title, pass, evidence) {
  return { id, title, pass: Boolean(pass), status: pass ? "pass" : "fail", evidence };
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function commandText(action) {
  return (action?.commands ?? []).join("\n");
}

function mutateForSelfTest(report, mode) {
  const next = structuredClone(report);
  if (mode === "false-go") {
    next.public_go_allowed = true;
    next.release_go_allowed = true;
    next.goal_achieved = true;
  } else if (mode === "multiple-actions") {
    next.primary_actions = [...(next.primary_actions ?? []), { id: "create_tts_human_export", commands: [] }];
    next.single_next_action_enforced = false;
  } else if (mode === "skip-bgm") {
    next.primary_actions = [
      {
        ...(next.primary_actions?.[0] ?? {}),
        id: "create_tts_human_export",
        commands: ["npm run ops:part1:tts-evidence-closeout", "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html"],
      },
    ];
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 Real Evidence Current Action Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- expected_rejected: ${report.expected_rejected}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${normalize(item.evidence)} |`),
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));
const [source, scorecard, doctor, packageJson] = await Promise.all([
  readJson(actionPath, {}),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  readJson("docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json", {}),
  readJson("package.json", {}),
]);
const report = args.selfTest ? mutateForSelfTest(source, args.selfTest) : source;
const action = report.primary_actions?.[0] ?? {};
const commands = commandText(action);
const doctorNext = doctor.next_unblocked_action?.id ?? "";
const hasScript = (name) => Boolean(packageJson.scripts?.[name]);
const expectedCommandByDoctor = {
  create_bgm_context_export: [
    "ops:part1:bgm-operator-open-packet",
    "qa:part1:bgm-operator-open-packet",
    "PART1_BGM_OPERATOR_OPEN_PACKET.html",
    "ops:part1:bgm-evidence-session",
    "PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
    "ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
    "qa:part1:bgm-evidence-closeout",
  ],
  create_tts_human_export: ["ops:part1:tts-evidence-closeout", "PART1_TTS_20LINE_LISTENING_CONSOLE.html", "ops:part1:tts-evidence-closeout -- --confirm-real-listening"],
  create_mobile_toss_export: ["ops:part1:mobile-toss-evidence-closeout", "PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html", "ops:part1:evidence-assets", "ops:part1:evidence-asset-proof-bind", "ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture"],
  import_filled_evidence: ["ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json"],
  run_post_manual_review: ["ops:part1:post-manual-review-packet", "qa:part1:post-manual-98 -- --require-ready"],
  rerun_scorecard: ["qa:part1:950-scorecard", "qa:part1:completion-path"],
  run_final_completion_path: ["qa:part1:completion-path", "write-part1-release-candidate-manifest", "qa:part1:release-candidate"],
};
const expectedFragments = expectedCommandByDoctor[doctorNext] ?? expectedCommandByDoctor.create_bgm_context_export;

const checks = [
  check(
    "CURRENT-ACTION-001",
    "Current-action report uses the expected schema and pending status.",
    report.schema === "donggrol.part1.real_evidence_current_action.v1" &&
      report.status === "current_action_ready_real_evidence_pending" &&
      report.pass === true,
    `schema=${report.schema}, status=${report.status}, pass=${report.pass}`,
  ),
  check(
    "CURRENT-ACTION-002",
    "Current-action board cannot open GO, release GO, autofill, or goal completion.",
    report.public_go_allowed === false &&
      report.app_go_allowed === false &&
      report.release_go_allowed === false &&
      report.manual_score_autofill_allowed === false &&
      report.goal_achieved === false,
    `public=${report.public_go_allowed}, app=${report.app_go_allowed}, release=${report.release_go_allowed}, autofill=${report.manual_score_autofill_allowed}, goal=${report.goal_achieved}`,
  ),
  check(
    "CURRENT-ACTION-003",
    "Exactly one primary next action is exposed.",
    report.single_next_action_enforced === true && Array.isArray(report.primary_actions) && report.primary_actions.length === 1,
    `single=${report.single_next_action_enforced}, count=${report.primary_actions?.length}`,
  ),
  check(
    "CURRENT-ACTION-004",
    "Primary next action matches the 970 real evidence doctor.",
    action.id === doctorNext && expectedFragments.every((fragment) => commands.includes(fragment)),
    `action=${action.id}, doctor=${doctorNext}, commands=${commands}`,
  ),
  check(
    "CURRENT-ACTION-005",
    "Score semantics still block release readiness.",
    Number(report.score?.release_evidence_score ?? 1000) < 950 &&
      report.score?.all_items_48_plus_proven === false &&
      scorecard.all_items_48_plus_proven === false,
    `releaseScore=${report.score?.release_evidence_score}, all=${report.score?.all_items_48_plus_proven}, scorecardAll=${scorecard.all_items_48_plus_proven}`,
  ),
  check(
    "CURRENT-ACTION-006",
    "Runner status tracks BGM, TTS, and Mobile/Toss lanes.",
    ["BGM", "TTS", "MOBILE_TOSS"].every((id) => (report.runner_status ?? []).some((item) => item.id === id)),
    `runners=${(report.runner_status ?? []).map((item) => item.id).join(",")}`,
  ),
  check(
    "CURRENT-ACTION-007",
    "Required package commands for the current evidence flow exist.",
    hasScript("ops:part1:bgm-evidence-session") &&
      hasScript("ops:part1:bgm-operator-open-packet") &&
      hasScript("qa:part1:bgm-operator-open-packet") &&
      hasScript("ops:part1:bgm-evidence-closeout") &&
      hasScript("ops:part1:tts-evidence-closeout") &&
      hasScript("ops:part1:mobile-toss-evidence-closeout") &&
      hasScript("qa:part1:completion-path"),
    "package command presence for BGM/TTS/Mobile/current completion flow",
  ),
  check(
    "CURRENT-ACTION-008",
    "Hard stops explicitly block score/GO/proof substitution assumptions.",
    /conservative_total/i.test((report.hard_stops ?? []).join("\n")) &&
      /operator exports/i.test((report.hard_stops ?? []).join("\n")) &&
      /proof sidecars/i.test((report.hard_stops ?? []).join("\n")) &&
      /Public GO/i.test((report.hard_stops ?? []).join("\n")),
    `hardStops=${(report.hard_stops ?? []).join(" / ")}`,
  ),
];

const failed = checks.filter((item) => !item.pass);
const reportPass = failed.length === 0;
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;
const audit = {
  schema: "donggrol.part1.real_evidence_current_action_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "real_evidence_current_action_ready" : "real_evidence_current_action_invalid",
  self_test: args.selfTest || null,
  expected_rejected: expectedRejected,
  public_go_allowed: false,
  failed: failed.map((item) => item.id),
  checks,
  artifacts: {
    source_json: actionPath,
    json: auditJsonPath,
    markdown: auditMdPath,
  },
};

if (!args.selfTest) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(root, auditJsonPath), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, auditMdPath), renderMarkdown(audit), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: audit.pass,
      status: audit.status,
      failed: audit.failed,
      expected_rejected: audit.expected_rejected,
      public_go_allowed: audit.public_go_allowed,
      json: audit.artifacts.json,
      markdown: audit.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
