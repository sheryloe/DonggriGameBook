import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const noWrite = process.argv.includes("--no-write");
const sourcePath = path.join(root, "private", "content", "data", "chapters", "ch02.json");
const registryPath = path.join(root, "private", "content", "data", "npc.registry.json");
const runtimePath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const outJson = path.join(root, "docs", "ops", "APR027_CH02_SPEAKER_INTEGRITY.json");
const outMd = path.join(root, "docs", "ops", "APR027_CH02_SPEAKER_INTEGRITY.md");

const EXPECTED_SPEAKER_ROW_COUNT = 33;
const expectedJungNoahBlocks = [
  "EV_CH02_ENTRY_lit_dialogue",
  "EV_CH02_BLACKMARKET_lit_dialogue",
  "EV_CH02_SLUICE_BOSS_lit_dialogue",
  "EV_CH02_EXTRACTION_lit_dialogue",
  "EV_CH02_BLACKMARKET_LEDGER_lit_dialogue"
];
const correctedBlocks = [
  "EV_CH02_ENTRY_lit_dialogue",
  "EV_CH02_SLUICE_BOSS_lit_dialogue",
  "EV_CH02_EXTRACTION_lit_dialogue"
];

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
const clone = (value) => JSON.parse(JSON.stringify(value));
const sameValue = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const pointerToken = (value) => String(value).replaceAll("~", "~0").replaceAll("/", "~1");

function parseSelfTest() {
  const assigned = process.argv.find((arg) => arg.startsWith("--self-test="));
  if (assigned) return assigned.slice("--self-test=".length);
  if (process.argv.includes("--self-test-mismatch") || process.argv.includes("--self-test-wrong-id")) {
    return "wrong-id";
  }
  if (process.argv.includes("--self-test-unknown-id")) return "unknown-id";
  if (process.argv.includes("--self-test-runtime-stale")) return "runtime-stale";
  return null;
}

function collectSpeakerRowsFromEvents(events, pointerPrefix) {
  const rows = [];
  (events ?? []).forEach((event, eventIndex) => {
    (event.text?.scene_blocks ?? []).forEach((block, blockIndex) => {
      const hasSpeakerMetadata =
        Object.prototype.hasOwnProperty.call(block, "speaker_id")
        || Object.prototype.hasOwnProperty.call(block, "speaker_label");
      if (!hasSpeakerMetadata) return;
      const blockPointer = `${pointerPrefix}/${eventIndex}/text/scene_blocks/${blockIndex}`;
      rows.push({
        pointer: blockPointer,
        speaker_id_pointer: `${blockPointer}/speaker_id`,
        speaker_label_pointer: `${blockPointer}/speaker_label`,
        event_id: event.event_id ?? null,
        block_id: block.block_id ?? null,
        speaker_id: block.speaker_id ?? null,
        speaker_label: block.speaker_label ?? null
      });
    });
  });
  return rows;
}

function collectSpeakerRowsFromEventMap(eventsById, pointerPrefix) {
  const rows = [];
  for (const [eventId, event] of Object.entries(eventsById ?? {})) {
    (event.text?.scene_blocks ?? []).forEach((block, blockIndex) => {
      const hasSpeakerMetadata =
        Object.prototype.hasOwnProperty.call(block, "speaker_id")
        || Object.prototype.hasOwnProperty.call(block, "speaker_label");
      if (!hasSpeakerMetadata) return;
      const blockPointer = `${pointerPrefix}/${pointerToken(eventId)}/text/scene_blocks/${blockIndex}`;
      rows.push({
        pointer: blockPointer,
        speaker_id_pointer: `${blockPointer}/speaker_id`,
        speaker_label_pointer: `${blockPointer}/speaker_label`,
        event_id: event.event_id ?? null,
        event_map_key: eventId,
        block_id: block.block_id ?? null,
        speaker_id: block.speaker_id ?? null,
        speaker_label: block.speaker_label ?? null
      });
    });
  }
  return rows;
}

function resolveSpeakerRows(rows, registryById) {
  return rows.map((row) => {
    const registryRow = registryById.get(row.speaker_id);
    let status = "ok";
    if (!row.speaker_id) status = "missing_speaker_id";
    else if (!row.speaker_label) status = "missing_speaker_label";
    else if (!registryRow) status = "unknown_speaker_id";
    else if (registryRow.name_ko !== row.speaker_label) status = "label_id_mismatch";
    return {
      ...row,
      registry_label: registryRow?.name_ko ?? null,
      status
    };
  });
}

function eventMapFromSource(source) {
  return Object.fromEntries((source.events ?? []).map((event) => [event.event_id, event]));
}

export function evaluate(source, registry, runtimePack) {
  const runtime = runtimePack.chapters?.CH02 ?? null;
  if (!runtime) throw new Error("Runtime CH02 export is missing");

  const registryRows = Array.isArray(registry.npcs) ? registry.npcs : [];
  const registryById = new Map(registryRows.map((row) => [row.npc_id, row]));
  const jungNoah = registryById.get("npc_jung_noah") ?? null;
  const hanSomyeong = registryById.get("npc_han_somyeong") ?? null;

  const sourceRows = resolveSpeakerRows(
    collectSpeakerRowsFromEvents(source.events, "/events"),
    registryById
  );
  const runtimeEventRows = resolveSpeakerRows(
    collectSpeakerRowsFromEvents(runtime.events, "/chapters/CH02/events"),
    registryById
  );
  const runtimeByIdRows = resolveSpeakerRows(
    collectSpeakerRowsFromEventMap(runtime.events_by_id, "/chapters/CH02/events_by_id"),
    registryById
  );
  const sourceIssues = sourceRows.filter((row) => row.status !== "ok");
  const runtimeEventIssues = runtimeEventRows.filter((row) => row.status !== "ok");
  const runtimeByIdIssues = runtimeByIdRows.filter((row) => row.status !== "ok");
  const sourceJungRows = sourceRows.filter((row) => row.speaker_label === "정노아");
  const runtimeEventJungRows = runtimeEventRows.filter((row) => row.speaker_label === "정노아");
  const runtimeByIdJungRows = runtimeByIdRows.filter((row) => row.speaker_label === "정노아");
  const expectedById = eventMapFromSource(source);

  const checks = [
    {
      id: "CH02-SPEAKER-001",
      pass:
        jungNoah?.name_ko === "정노아"
        && jungNoah?.first_chapter === "CH02"
        && hanSomyeong?.name_ko === "한소명"
        && hanSomyeong?.first_chapter === "CH04",
      detail: "registry resolves npc_jung_noah=정노아/CH02 and npc_han_somyeong=한소명/CH04"
    },
    {
      id: "CH02-SPEAKER-002",
      pass: sourceRows.length === EXPECTED_SPEAKER_ROW_COUNT && sourceIssues.length === 0,
      detail: `source speaker metadata registry match ${sourceRows.length - sourceIssues.length}/${sourceRows.length}; expected rows=${EXPECTED_SPEAKER_ROW_COUNT}`
    },
    {
      id: "CH02-SPEAKER-003",
      pass:
        sameValue(sourceJungRows.map((row) => row.block_id), expectedJungNoahBlocks)
        && sourceJungRows.every((row) => row.speaker_id === "npc_jung_noah"),
      detail: `source Jung Noah canonical blocks ${sourceJungRows.filter((row) => row.speaker_id === "npc_jung_noah").length}/${expectedJungNoahBlocks.length}`
    },
    {
      id: "CH02-SPEAKER-004",
      pass:
        correctedBlocks.every((blockId) =>
          sourceRows.some((row) => row.block_id === blockId && row.speaker_id === "npc_jung_noah")
        )
        && sourceRows.every((row) => row.speaker_id !== "npc_han_somyeong"),
      detail: "exactly the three approved blocks use npc_jung_noah and CH02 has zero npc_han_somyeong speaker bindings"
    },
    {
      id: "CH02-SPEAKER-005",
      pass: runtimeEventRows.length === EXPECTED_SPEAKER_ROW_COUNT && runtimeEventIssues.length === 0,
      detail: `runtime.events speaker metadata registry match ${runtimeEventRows.length - runtimeEventIssues.length}/${runtimeEventRows.length}`
    },
    {
      id: "CH02-SPEAKER-006",
      pass:
        runtimeByIdRows.length === EXPECTED_SPEAKER_ROW_COUNT
        && runtimeByIdIssues.length === 0
        && runtimeByIdRows.every((row) => row.event_map_key === row.event_id),
      detail: `runtime.events_by_id speaker metadata registry/key match ${runtimeByIdRows.length - runtimeByIdIssues.length}/${runtimeByIdRows.length}`
    },
    {
      id: "CH02-SPEAKER-007",
      pass: sameValue(source.events, runtime.events),
      detail: "private CH02 events and runtime.events are exact semantic peers"
    },
    {
      id: "CH02-SPEAKER-008",
      pass: sameValue(expectedById, runtime.events_by_id),
      detail: "private CH02 events derive the exact runtime.events_by_id map"
    },
    {
      id: "CH02-SPEAKER-009",
      pass:
        sameValue(runtimeEventJungRows.map((row) => row.block_id), expectedJungNoahBlocks)
        && sameValue(runtimeByIdJungRows.map((row) => row.block_id), expectedJungNoahBlocks)
        && runtimeEventJungRows.every((row) => row.speaker_id === "npc_jung_noah")
        && runtimeByIdJungRows.every((row) => row.speaker_id === "npc_jung_noah"),
      detail: `runtime Jung Noah blocks events/events_by_id=${runtimeEventJungRows.length}/${runtimeByIdJungRows.length}`
    }
  ];

  return {
    schema: "donggrol.apr027.ch02_speaker_integrity.v1",
    generated_at: new Date().toISOString(),
    pass: checks.every((check) => check.pass),
    canonical_npc_id: "npc_jung_noah",
    approved_correction_count: correctedBlocks.length,
    source_rows: sourceRows,
    runtime_event_rows: runtimeEventRows,
    runtime_events_by_id_rows: runtimeByIdRows,
    issue_counts: {
      source: sourceIssues.length,
      runtime_events: runtimeEventIssues.length,
      runtime_events_by_id: runtimeByIdIssues.length
    },
    checks
  };
}

function findEvent(events, eventId) {
  const matches = (events ?? []).filter((event) => event.event_id === eventId);
  if (matches.length !== 1) throw new Error(`expected exactly one event ${eventId}, found ${matches.length}`);
  return matches[0];
}

function findBlock(event, blockId) {
  const matches = (event.text?.scene_blocks ?? []).filter((block) => block.block_id === blockId);
  if (matches.length !== 1) throw new Error(`expected exactly one block ${blockId}, found ${matches.length}`);
  return matches[0];
}

function mutateBlockInEvents(events, eventId, blockId, speakerId) {
  findBlock(findEvent(events, eventId), blockId).speaker_id = speakerId;
}

function assertCleanBaseline(source, registry, runtimePack) {
  const clean = evaluate(source, registry, runtimePack);
  if (!clean.pass) {
    const failed = clean.checks.filter((check) => !check.pass).map((check) => check.id);
    throw new Error(`self-test requires a clean applied baseline; failed=${failed.join(",")}`);
  }
}

export function runSelfTest(name, source, registry, runtimePack) {
  assertCleanBaseline(source, registry, runtimePack);
  const mutatedSource = clone(source);
  const mutatedRuntime = clone(runtimePack);
  let expectedFailedChecks;

  if (name === "wrong-id") {
    mutateBlockInEvents(
      mutatedSource.events,
      "EV_CH02_ENTRY",
      "EV_CH02_ENTRY_lit_dialogue",
      "npc_han_somyeong"
    );
    expectedFailedChecks = ["CH02-SPEAKER-002", "CH02-SPEAKER-004", "CH02-SPEAKER-007", "CH02-SPEAKER-008"];
  } else if (name === "unknown-id") {
    mutateBlockInEvents(
      mutatedSource.events,
      "EV_CH02_ENTRY",
      "EV_CH02_ENTRY_lit_dialogue",
      "npc_apr027_unknown"
    );
    expectedFailedChecks = ["CH02-SPEAKER-002", "CH02-SPEAKER-003", "CH02-SPEAKER-007", "CH02-SPEAKER-008"];
  } else if (name === "runtime-stale") {
    mutateBlockInEvents(
      mutatedRuntime.chapters.CH02.events,
      "EV_CH02_ENTRY",
      "EV_CH02_ENTRY_lit_dialogue",
      "npc_han_somyeong"
    );
    findBlock(
      mutatedRuntime.chapters.CH02.events_by_id.EV_CH02_ENTRY,
      "EV_CH02_ENTRY_lit_dialogue"
    ).speaker_id = "npc_han_somyeong";
    expectedFailedChecks = ["CH02-SPEAKER-005", "CH02-SPEAKER-006", "CH02-SPEAKER-007", "CH02-SPEAKER-008"];
  } else {
    throw new Error(`unknown self-test ${name}`);
  }

  const report = evaluate(mutatedSource, registry, mutatedRuntime);
  const failedIds = report.checks.filter((check) => !check.pass).map((check) => check.id);
  const escaped = expectedFailedChecks.filter((checkId) => !failedIds.includes(checkId));
  if (report.pass || escaped.length > 0) {
    throw new Error(`${name} escaped fail-closed guard; escaped=${escaped.join(",")}`);
  }
  process.stdout.write(`${JSON.stringify({
    self_test: name,
    status: "expected_failure_detected",
    failed_checks: failedIds
  }, null, 2)}\n`);
}

function markdown(report) {
  return `${[
    "# APR-027 CH02 Speaker Integrity",
    "",
    `- pass: ${report.pass}`,
    `- approved corrections: ${report.approved_correction_count}`,
    `- source/runtime.events/runtime.events_by_id speaker rows: ${report.source_rows.length}/${report.runtime_event_rows.length}/${report.runtime_events_by_id_rows.length}`,
    `- issue counts: ${report.issue_counts.source}/${report.issue_counts.runtime_events}/${report.issue_counts.runtime_events_by_id}`,
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...report.checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
    ""
  ].join("\n")}\n`;
}

function main() {
  const source = readJson(sourcePath);
  const registry = readJson(registryPath);
  const runtimePack = readJson(runtimePath);
  const selfTest = parseSelfTest();
  if (selfTest) {
    runSelfTest(selfTest, source, registry, runtimePack);
  } else {
    const report = evaluate(source, registry, runtimePack);
    if (!noWrite) {
      fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
      fs.writeFileSync(outMd, markdown(report), "utf8");
    }
    process.stdout.write(`[apr027-ch02-speaker] pass=${report.pass} source=${report.source_rows.length} runtime.events=${report.runtime_event_rows.length} runtime.events_by_id=${report.runtime_events_by_id_rows.length}\n`);
    if (!report.pass) process.exitCode = 1;
  }
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : "";
if (import.meta.url === invokedPath) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  }
}
