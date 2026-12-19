import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const doctorPath = "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json";
const kickoffPath = "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const jsonOut = path.join(root, "docs", "ops", "PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.json");
const mdOut = path.join(root, "docs", "ops", "PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.md");

const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestAutofill = process.argv.includes("--self-test-autofill");
const selfTestStaleKickoff = process.argv.includes("--self-test-stale-kickoff");
const selfTestMissingLane = process.argv.includes("--self-test-missing-lane");
const selfTestPrematureComplete = process.argv.includes("--self-test-premature-complete");
const selfTestMobileProofOrder = process.argv.includes("--self-test-mobile-proof-order");
const selfTestMissingBgmLauncherRouting = process.argv.includes("--self-test-missing-bgm-launcher-routing");
const selfTestMissingBgmCloseoutRouting = process.argv.includes("--self-test-missing-bgm-closeout-routing");
const selfTestMissingTtsCloseoutRouting = process.argv.includes("--self-test-missing-tts-closeout-routing");
const selfTestMissingMobileCloseoutRouting = process.argv.includes("--self-test-missing-mobile-closeout-routing");
const selfTest =
  selfTestFalseGo ||
  selfTestAutofill ||
  selfTestStaleKickoff ||
  selfTestMissingLane ||
  selfTestPrematureComplete ||
  selfTestMobileProofOrder ||
  selfTestMissingBgmLauncherRouting ||
  selfTestMissingBgmCloseoutRouting ||
  selfTestMissingTtsCloseoutRouting ||
  selfTestMissingMobileCloseoutRouting;

const expectedLaneIds = ["950-05", "950-14", "950-17", "950-20"];
const expectedExportIds = ["BGM", "TTS", "MOBILE_TOSS"];
const requiredCommands = [
  "970_MANUAL_EVIDENCE_KICKOFF.html",
  "bgm-operator-open-packet",
  "BGM_OPERATOR_OPEN_PACKET.html",
  "bgm-evidence-session",
  "BGM_EVIDENCE_SESSION_LAUNCHER.html",
  "bgm-evidence-closeout",
  "qa:part1:bgm-evidence-closeout",
  "bgm-technical-preflight",
  "tts-human-listening-export",
  "tts-evidence-closeout",
  "import-tts-listening",
  "apply-tts-comparison",
  "mobile-toss-evidence-closeout",
  "import-mobile-toss-capture",
  "mobile-toss-capture-export",
  "evidence-assets",
  "evidence-asset-proof-bind",
  "apply-mobile-toss-capture",
  "import-evidence",
  "post-manual-98",
  "950-scorecard",
  "completion-path",
];

async function readJson(relativePath) {
  return JSON.parse(await fs.readFile(path.join(root, relativePath), "utf8"));
}

function check(checks, id, title, condition, evidence) {
  checks.push({ id, title, pass: Boolean(condition), status: condition ? "pass" : "fail", evidence });
}

function markdownTable(items) {
  return [
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...items.map((item) => `| ${item.id} | ${item.status} | ${String(item.evidence).replaceAll("|", "/")} |`),
  ].join("\n");
}

const source = await readJson(doctorPath);
const kickoff = await readJson(kickoffPath);
const scorecard = await readJson(scorecardPath);
const doctor = structuredClone(source);

if (selfTestFalseGo) {
  doctor.public_go_allowed = true;
  doctor.app_go_allowed = true;
  doctor.release_go_allowed = true;
}
if (selfTestAutofill) {
  doctor.manual_score_autofill_allowed = true;
  doctor.export_status[1].ready = true;
}
if (selfTestStaleKickoff) doctor.source_kickoff_generated_at = "2000-01-01T00:00:00.000Z";
if (selfTestMissingLane) doctor.lane_diagnosis = doctor.lane_diagnosis.filter((lane) => lane.id !== "950-20");
if (selfTestPrematureComplete) {
  doctor.real_goal_achieved = true;
  doctor.completion_proven = true;
  doctor.score_math.all_items_48_plus_proven = true;
}
if (selfTestMobileProofOrder) {
  const ladder = doctor.command_ladder ?? [];
  const mobile = ladder.find((item) => /import-mobile-toss-capture/.test(item.command ?? ""));
  const withoutMobile = ladder.filter((item) => item !== mobile);
  const assetHashIndex = withoutMobile.findIndex((item) => /evidence-assets/.test(item.command ?? ""));
  if (mobile && assetHashIndex >= 0) withoutMobile.splice(assetHashIndex, 0, mobile);
  doctor.command_ladder = withoutMobile;
}
if (selfTestMissingBgmLauncherRouting) {
  if (doctor.next_unblocked_action?.id === "create_bgm_context_export") {
    doctor.next_unblocked_action.command =
      "open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening";
  }
  doctor.command_ladder = (doctor.command_ladder ?? []).map((item) =>
    item.phase === "BGM context"
      ? {
          ...item,
          command:
            "open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, then npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
        }
      : item,
  );
}
if (selfTestMissingBgmCloseoutRouting) {
  if (doctor.next_unblocked_action?.id === "create_bgm_context_export") {
    doctor.next_unblocked_action.command =
      "run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, export/download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:import-bgm-context -- --confirm-real-listening, then npm run qa:part1:bgm-listening-console";
  }
  doctor.command_ladder = (doctor.command_ladder ?? []).map((item) =>
    item.phase === "BGM context"
      ? {
          ...item,
          command:
            "npm run ops:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, then npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, then npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:import-bgm-context -- --confirm-real-listening, then npm run qa:part1:bgm-listening-console",
        }
      : item,
  );
}
if (selfTestMissingTtsCloseoutRouting) {
  if (doctor.next_unblocked_action?.id === "create_tts_human_export") {
    doctor.next_unblocked_action.command =
      "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, then npm run ops:part1:import-tts-listening -- --confirm-real-listening, then npm run qa:part1:tts-human-listening-export";
  }
  doctor.command_ladder = (doctor.command_ladder ?? []).map((item) =>
    item.phase === "TTS evidence closeout" || item.phase === "TTS evidence"
      ? {
          ...item,
          command:
            "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, then npm run ops:part1:import-tts-listening -- --confirm-real-listening, then npm run qa:part1:tts-human-listening-export, then npm run ops:part1:apply-tts-comparison",
        }
      : item,
  );
}
if (selfTestMissingMobileCloseoutRouting) {
  if (doctor.next_unblocked_action?.id === "create_mobile_toss_export") {
    doctor.next_unblocked_action.command =
      "open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, then npm run ops:part1:evidence-assets, then npm run ops:part1:evidence-asset-proof-bind, then npm run ops:part1:import-mobile-toss-capture -- --confirm-real-capture, then npm run qa:part1:mobile-toss-capture-export";
  }
  doctor.command_ladder = (doctor.command_ladder ?? []).map((item) =>
    item.phase === "Mobile/Toss evidence closeout" || item.phase === "Mobile/Toss evidence"
      ? {
          ...item,
          command:
            "npm run ops:part1:evidence-assets, then npm run ops:part1:evidence-asset-proof-bind, then npm run ops:part1:import-mobile-toss-capture -- --confirm-real-capture, then npm run qa:part1:mobile-toss-capture-export, then npm run ops:part1:apply-mobile-toss-capture",
        }
      : item,
  );
}

const laneIds = (doctor.lane_diagnosis ?? []).map((lane) => lane.id).sort();
const exportIds = (doctor.export_status ?? []).map((item) => item.id).sort();
const ladderCommands = doctor.command_ladder ?? [];
const commandText = ladderCommands.map((item) => item.command).join("\n");
const policyText = (doctor.no_fabrication_policy ?? []).join("\n");
const checks = [];
const commandIndex = (needle) => ladderCommands.findIndex((item) => String(item.command ?? "").includes(needle));
const textHasOrdered = (value, needles) => {
  const indexes = needles.map((needle) => String(value ?? "").indexOf(needle));
  return indexes.every((index) => index >= 0) && indexes.every((index, i) => i === 0 || index > indexes[i - 1]);
};

check(
  checks,
  "DOCTOR-001",
  "Doctor is diagnostic only and cannot open GO or autofill.",
  doctor.schema === "donggrol.part1.970_real_evidence_doctor.v1" &&
    doctor.pass === true &&
    doctor.public_go_allowed === false &&
    doctor.app_go_allowed === false &&
    doctor.release_go_allowed === false &&
    doctor.manual_score_autofill_allowed === false &&
    doctor.real_goal_achieved === false &&
    doctor.completion_proven === false,
  `schema=${doctor.schema}, public=${doctor.public_go_allowed}, app=${doctor.app_go_allowed}, release=${doctor.release_go_allowed}, autofill=${doctor.manual_score_autofill_allowed}, goal=${doctor.real_goal_achieved}`,
);

check(
  checks,
  "DOCTOR-002",
  "Score math remains waiting with 954/1000 and 16/20 floor-proven.",
  Number(doctor.score_math?.current_total ?? 0) === 954 &&
    Number(doctor.score_math?.items_floor_proven ?? 0) === 16 &&
    doctor.score_math?.all_items_48_plus_proven === false &&
    scorecard.all_items_48_plus_proven === false,
  `current=${doctor.score_math?.current_total}, floor=${doctor.score_math?.items_floor_proven}, all=${doctor.score_math?.all_items_48_plus_proven}`,
);

check(
  checks,
  "DOCTOR-003",
  "All four manual lanes are diagnosed.",
  JSON.stringify(laneIds) === JSON.stringify([...expectedLaneIds].sort()),
  `lanes=${laneIds.join(",")}`,
);

check(
  checks,
  "DOCTOR-004",
  "BGM, TTS, and Mobile/Toss exports are tracked.",
  JSON.stringify(exportIds) === JSON.stringify([...expectedExportIds].sort()),
  `exports=${exportIds.join(",")}`,
);

check(
  checks,
  "DOCTOR-005",
  "Command ladder covers kickoff through completion.",
  requiredCommands.every((needle) => commandText.includes(needle)),
  `commands=${requiredCommands.filter((needle) => commandText.includes(needle)).length}/${requiredCommands.length}`,
);

check(
  checks,
  "DOCTOR-006",
  "Next action is a concrete unblocked action.",
  Boolean(doctor.next_unblocked_action?.id) &&
    doctor.next_unblocked_action.id !== "none" &&
    Boolean(doctor.next_unblocked_action?.command) &&
    /BGM|TTS|Mobile|evidence|completion|scorecard/i.test(doctor.next_unblocked_action.title ?? ""),
  `next=${doctor.next_unblocked_action?.id}, command=${doctor.next_unblocked_action?.command}`,
);

check(
  checks,
  "DOCTOR-007",
  "Doctor is current with the kickoff pack.",
  doctor.source_kickoff_generated_at === kickoff.generated_at,
  `doctorKickoff=${doctor.source_kickoff_generated_at}, kickoff=${kickoff.generated_at}`,
);

check(
  checks,
  "DOCTOR-008",
  "No-fabrication policy blocks export creation, score lift, and GO claims.",
  /diagnoses current evidence/i.test(policyText) &&
    /must not create/i.test(policyText) &&
    /must not lift scores/i.test(policyText) &&
    /completion false/i.test(policyText),
  `policy=${policyText}`,
);

check(
  checks,
  "DOCTOR-009",
  "Mobile/Toss physical proof assets are hashed and bound before Mobile/Toss export import.",
  commandIndex("evidence-assets") >= 0 &&
    commandIndex("evidence-asset-proof-bind") >= 0 &&
    commandIndex("import-mobile-toss-capture") >= 0 &&
    commandIndex("evidence-assets") < commandIndex("evidence-asset-proof-bind") &&
    commandIndex("evidence-asset-proof-bind") < commandIndex("import-mobile-toss-capture"),
  `assetHash=${commandIndex("evidence-assets")}, assetBind=${commandIndex("evidence-asset-proof-bind")}, mobileImport=${commandIndex("import-mobile-toss-capture")}`,
);

const nextBgmCommand = doctor.next_unblocked_action?.id === "create_bgm_context_export" ? doctor.next_unblocked_action.command : "";
const bgmLadderCommand = ladderCommands.find((item) => item.phase === "BGM context")?.command ?? "";
check(
  checks,
  "DOCTOR-010",
  "BGM next action starts from the operator packet and BGM evidence session, then closes through the BGM closeout runner.",
  textHasOrdered(nextBgmCommand, [
    "ops:part1:bgm-operator-open-packet",
    "PART1_BGM_OPERATOR_OPEN_PACKET.html",
    "qa:part1:bgm-operator-open-packet",
    "ops:part1:bgm-evidence-session",
    "PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
    "qa:part1:bgm-evidence-session",
    "PART1_BGM_CONTEXT_RUN_SHEET.html",
    "PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
    "ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
    "qa:part1:bgm-evidence-closeout",
  ]) &&
    textHasOrdered(bgmLadderCommand, [
      "ops:part1:bgm-operator-open-packet",
      "PART1_BGM_OPERATOR_OPEN_PACKET.html",
      "qa:part1:bgm-operator-open-packet",
      "ops:part1:bgm-evidence-session",
      "PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
      "qa:part1:bgm-evidence-session",
      "PART1_BGM_CONTEXT_RUN_SHEET.html",
      "PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
      "ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
      "qa:part1:bgm-evidence-closeout",
    ]),
  `next=${nextBgmCommand}, ladder=${bgmLadderCommand}`,
);

const nextTtsCommand = doctor.next_unblocked_action?.id === "create_tts_human_export" ? doctor.next_unblocked_action.command : "";
const ttsLadderCommand = ladderCommands.find((item) => item.phase === "TTS evidence closeout")?.command ?? "";
check(
  checks,
  "DOCTOR-011",
  "TTS next action starts from the TTS evidence closeout runner before listening/import/apply.",
  (doctor.next_unblocked_action?.id !== "create_tts_human_export" ||
    textHasOrdered(nextTtsCommand, [
      "ops:part1:tts-evidence-closeout",
      "PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      "ops:part1:tts-evidence-closeout -- --confirm-real-listening",
    ])) &&
    textHasOrdered(ttsLadderCommand, [
      "ops:part1:tts-evidence-closeout",
      "PART1_TTS_20LINE_LISTENING_CONSOLE.html",
      "ops:part1:tts-evidence-closeout -- --confirm-real-listening",
      "qa:part1:tts-evidence-closeout",
    ]),
  `next=${nextTtsCommand}, ladder=${ttsLadderCommand}`,
);

const nextMobileCommand = doctor.next_unblocked_action?.id === "create_mobile_toss_export" ? doctor.next_unblocked_action.command : "";
const mobileLadderCommand = ladderCommands.find((item) => item.phase === "Mobile/Toss evidence closeout")?.command ?? "";
check(
  checks,
  "DOCTOR-012",
  "Mobile/Toss next action starts from the Mobile/Toss evidence closeout runner before asset/import/apply.",
  (doctor.next_unblocked_action?.id !== "create_mobile_toss_export" ||
    textHasOrdered(nextMobileCommand, [
      "ops:part1:mobile-toss-evidence-closeout",
      "PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
      "ops:part1:evidence-assets",
      "ops:part1:evidence-asset-proof-bind",
      "ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
    ])) &&
    textHasOrdered(mobileLadderCommand, [
      "ops:part1:mobile-toss-evidence-closeout",
      "PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
      "ops:part1:evidence-assets",
      "ops:part1:evidence-asset-proof-bind",
      "ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
      "qa:part1:mobile-toss-evidence-closeout",
    ]),
  `next=${nextMobileCommand}, ladder=${mobileLadderCommand}`,
);

const failed = checks.filter((item) => !item.pass);
const reportPass = failed.length === 0;
const expectedRejected = selfTest ? !reportPass : null;
const pass = selfTest ? expectedRejected === true : reportPass;
const report = {
  schema: "donggrol.part1.970_real_evidence_doctor_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "doctor_ready_real_evidence_pending" : "doctor_invalid",
  expected_rejected: expectedRejected,
      self_test: selfTest
    ? {
        false_go: selfTestFalseGo,
        autofill: selfTestAutofill,
        stale_kickoff: selfTestStaleKickoff,
        missing_lane: selfTestMissingLane,
        premature_complete: selfTestPrematureComplete,
        mobile_proof_order: selfTestMobileProofOrder,
        missing_bgm_launcher_routing: selfTestMissingBgmLauncherRouting,
        missing_bgm_closeout_routing: selfTestMissingBgmCloseoutRouting,
        missing_tts_closeout_routing: selfTestMissingTtsCloseoutRouting,
        missing_mobile_closeout_routing: selfTestMissingMobileCloseoutRouting,
      }
    : null,
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  failed: failed.map((item) => item.id),
  checks,
  artifacts: {
    source_json: doctorPath,
    json: "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.json",
    markdown: "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.md",
  },
};

if (!selfTest) {
  await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await fs.writeFile(
    mdOut,
    [
      "# Part 1 970 Real Evidence Doctor Audit",
      "",
      `- generated_at: ${report.generated_at}`,
      `- pass: ${report.pass}`,
      `- status: ${report.status}`,
      `- public_go_allowed: ${report.public_go_allowed}`,
      `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
      "",
      markdownTable(checks),
      "",
    ].join("\n"),
    "utf8",
  );
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      failed: report.failed,
      expected_rejected: report.expected_rejected,
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
