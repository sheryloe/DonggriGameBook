import fs from "node:fs";
import path from "node:path";
import {
  PART1_CONTRACT,
  evaluatePart1Contract,
  loadPart1Chapters
} from "./harden-part1-toss-three-stage.mjs";

const ROOT = process.cwd();
const REPORT_JSON = path.join(ROOT, "docs", "ops", "PART1_TOSS_THREE_STAGE_AUDIT.json");
const REPORT_MD = path.join(ROOT, "docs", "ops", "PART1_TOSS_THREE_STAGE_AUDIT.md");
const RUNTIME_PACK = path.join(ROOT, "public", "runtime-content", "game-content-pack.json");

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function findEvent(chapter, eventId) {
  const event = chapter.events.find((item) => item.event_id === eventId);
  if (!event) throw new Error(`self-test fixture missing event ${eventId}`);
  return event;
}

function findCheck(report, checkId) {
  return report.checks.find((check) => check.id === checkId);
}

function loadRuntimePack() {
  return JSON.parse(fs.readFileSync(RUNTIME_PACK, "utf8"));
}

function appendRuntimeParity(report, chapters, runtimePack) {
  const parityChecks = Object.entries(chapters).map(([chapterId, chapter]) => {
    const runtimeChapter = runtimePack.chapters?.[chapterId];
    const driftedFields = runtimeChapter
      ? Object.keys(chapter).filter(
          (key) => JSON.stringify(chapter[key]) !== JSON.stringify(runtimeChapter[key])
        )
      : ["chapter_missing"];
    return {
      id: `${chapterId}_runtime_export_parity`,
      passed: driftedFields.length === 0,
      detail:
        driftedFields.length === 0
          ? "all private source fields match the exported runtime chapter"
          : `drifted_fields=${driftedFields.join(",")}`
    };
  });
  report.checks.push(...parityChecks);
  report.automatic_passed = report.checks.every((check) => check.passed);
  report.automatic_status = report.automatic_passed
    ? "automatic_authored_contract_passed_human_timing_and_play_pending"
    : "automatic_authored_contract_failed_closed";
  report.runtime_export = {
    path: path.relative(ROOT, RUNTIME_PACK).replaceAll("\\", "/"),
    chapter_source_field_parity: parityChecks.every((check) => check.passed)
  };
  return report;
}

function assertCleanBaseline(chapters, runtimePack) {
  const clean = appendRuntimeParity(evaluatePart1Contract(chapters), chapters, runtimePack);
  if (!clean.automatic_passed) {
    const failed = clean.checks.filter((check) => !check.passed).map((check) => check.id);
    throw new Error(`self-test requires a clean applied baseline; failed=${failed.join(",")}`);
  }
}

function runSelfTest(name) {
  const chapters = loadPart1Chapters();
  const runtimePack = loadRuntimePack();
  assertCleanBaseline(chapters, runtimePack);
  const mutated = clone(chapters);
  let report;
  let expectedCheck;

  if (name === "unknown-event") {
    const protectedIds = new Set([
      ...Object.keys(PART1_CONTRACT.CH01.patches),
      ...PART1_CONTRACT.CH01.first_choice_path,
      ...PART1_CONTRACT.CH01.stages.map((item) => item.scene_id),
      ...PART1_CONTRACT.CH01.ad_ineligible_windows.flatMap((item) => [item.from, item.to])
    ]);
    const victim = mutated.CH01.events.find((event) => !protectedIds.has(event.event_id));
    if (!victim) throw new Error("unknown-event fixture missing a non-contract event");
    victim.event_id = `${victim.event_id}_MUTATED`;
    expectedCheck = "CH01_identity_hash";
    report = evaluatePart1Contract(mutated);
  } else if (name === "effects-drift") {
    const event = mutated.CH01.events.find((item) => item.choices?.some((choice) => choice.effects?.length));
    if (!event) throw new Error("effects-drift fixture missing an effectful choice");
    const choice = event.choices.find((item) => item.effects?.length);
    const effect = choice.effects.find((item) => typeof item.value === "number");
    if (!effect) throw new Error("effects-drift fixture missing numeric effect");
    effect.value += 1;
    expectedCheck = "CH01_gameplay_hash";
    report = evaluatePart1Contract(mutated);
  } else if (name === "stage-order") {
    mutated.CH01.chapter_cinematic.beats.reverse();
    expectedCheck = "CH01_stage_contract";
    report = evaluatePart1Contract(mutated);
  } else if (name === "receipt-metadata") {
    const event = findEvent(mutated.CH01, PART1_CONTRACT.CH01.first_meaningful_choice_event_id);
    delete event.choices[0].gain_label;
    expectedCheck = "CH01_receipt_metadata";
    report = evaluatePart1Contract(mutated);
  } else if (name === "false-human") {
    expectedCheck = "human_claims_protected";
    report = evaluatePart1Contract(mutated, {
      human_evidence_imported: true,
      human_timing_proven: true,
      score_uplift_claimed: true,
      release_go: true
    });
  } else if (name === "runtime-export-drift") {
    const mutatedRuntimePack = clone(runtimePack);
    findEvent(mutatedRuntimePack.chapters.CH01, PART1_CONTRACT.CH01.first_meaningful_choice_event_id)
      .choices[0].label += " 변이";
    expectedCheck = "CH01_runtime_export_parity";
    report = appendRuntimeParity(
      evaluatePart1Contract(mutated),
      mutated,
      mutatedRuntimePack
    );
  } else {
    throw new Error(`unknown self-test ${name}`);
  }

  if (name !== "runtime-export-drift") {
    report = appendRuntimeParity(report, mutated, runtimePack);
  }

  const expected = findCheck(report, expectedCheck);
  if (!expected || expected.passed || report.automatic_passed) {
    throw new Error(`${name} escaped fail-closed guard; expected ${expectedCheck} to fail`);
  }
  process.stdout.write(`${JSON.stringify({ self_test: name, status: "expected_failure_detected", failed_check: expectedCheck }, null, 2)}\n`);
}

function markdown(report) {
  const chapterRows = Object.entries(report.chapter_metrics)
    .map(
      ([chapterId, item]) =>
        `| ${chapterId} | ${item.path.join(" → ")} | ${item.reveal_units} | ${item.bridge_combat_count} | ${item.receipt_choice_count} | ${item.observed_seconds ?? "미측정"} |`
    )
    .join("\n");
  const checkRows = report.checks
    .map((check) => `| ${check.id} | ${check.passed ? "PASS" : "FAIL"} | ${check.detail} |`)
    .join("\n");
  return `# P1 Toss Three-Stage Audit\n\n` +
    `- Task: \`${report.task_id}\`\n` +
    `- Automatic status: \`${report.automatic_status}\`\n` +
    `- First meaningful choice target: <= ${report.first_choice_target_seconds} seconds\n` +
    `- Measured human timing: **not measured**\n` +
    `- Human evidence / score uplift / release GO: **false / false / false**\n\n` +
    `## Chapter proxy\n\n` +
    `The automatic gate proves only a short authored path: at most 10 reveal units, at most one bridge combat, and at least two choices at the target event. It does not prove real elapsed time.\n\n` +
    `| Chapter | Entry-to-choice path | Reveal units | Bridge combats | Receipt choices | Observed seconds |\n` +
    `|---|---|---:|---:|---:|---|\n${chapterRows}\n\n` +
    `## Toss bottom-banner boundary\n\n` +
    `Placement is bottom banner only. Hook, meaningful choice, combat, payoff, and ending critical spans are banner-ineligible; no-fill or SDK failure must continue adless. Runtime SDK integration is outside T-110.\n\n` +
    `## Automatic checks\n\n` +
    `| Check | Result | Detail |\n|---|---|---|\n${checkRows}\n\n` +
    `## Remaining release evidence\n\n` +
    `Stopwatch timing, independent blind play, real-device Web/PWA and Toss WebView sessions, human listening/visual approvals, 950 and per-item 48 gates, and campaign 970 remain pending.\n\n` +
    `## APR-027 speaker identity correction\n\n` +
    `Exactly three CH02 정노아 dialogue blocks use the canonical \`npc_jung_noah\` ID, with source/runtime parity protected by the dedicated 33-row speaker-integrity audit.\n`;
}

function main() {
  const selfTestArg = process.argv.find((arg) => arg.startsWith("--self-test="));
  if (selfTestArg) {
    runSelfTest(selfTestArg.slice("--self-test=".length));
    return;
  }

  const chapters = loadPart1Chapters();
  const report = appendRuntimeParity(
    evaluatePart1Contract(chapters),
    chapters,
    loadRuntimePack()
  );
  if (!report.automatic_passed) {
    const failed = report.checks.filter((check) => !check.passed).map((check) => check.id);
    throw new Error(`P1 Toss three-stage audit failed closed: ${failed.join(", ")}`);
  }
  fs.mkdirSync(path.dirname(REPORT_JSON), { recursive: true });
  fs.writeFileSync(REPORT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(REPORT_MD, markdown(report), "utf8");
  process.stdout.write(`${JSON.stringify({ status: report.automatic_status, checks: report.checks.length, failed: 0 }, null, 2)}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
}
