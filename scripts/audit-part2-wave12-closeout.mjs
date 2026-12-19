import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const outJson = path.join(root, "docs", "ops", "PART2_WAVE12_CLOSEOUT_AUDIT.json");
const outMd = path.join(root, "docs", "ops", "PART2_WAVE12_CLOSEOUT_AUDIT.md");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;
const expectedCh06Sha256 = "ff803d4563e2e0c40599b96634e2470d4d966d40348ce1bd00852d2fcf1ee972";
const expectedOrderHashes = {
  CH07: "2bd1a994f4d31f1ed1c3160e7b732d68f2f9f06e1ee4ce5f31b8e0fd04684107",
  CH08: "4c20a266e8f703564e7c090a6be506f6edd79d9b6249db6bc522abaf0f5c1eb2",
  CH09: "264a6eba382d6df9904df7b77a4c2773e0368125591fe7764e29549b9503c471",
  CH10: "5de8466ba05331eb0e825f15ce10fc2346a1ceb9b9738e2a54d883772fe9e474"
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function check(id, pass, detail) {
  return { id, pass: Boolean(pass), detail };
}

function findEvent(chapter, eventId) {
  return chapter.events.find((event) => event.event_id === eventId);
}

function findChoice(chapter, eventId, choiceId) {
  return findEvent(chapter, eventId)?.choices?.find((choice) => choice.choice_id === choiceId);
}

function hasEffect(choice, op, target, value = undefined) {
  return (choice?.effects ?? []).some(
    (effect) => effect.op === op && effect.target === target && (value === undefined || effect.value === value)
  );
}

function hasCondition(choice, condition) {
  return (choice?.conditions ?? []).includes(condition);
}

function orderFingerprint(chapter) {
  return sha256(JSON.stringify({
    events: chapter.events.map((event) => event.event_id),
    choices: chapter.events.map((event) => [
      event.event_id,
      (event.choices ?? []).map((choice) => choice.choice_id)
    ])
  }));
}

function flagConditionPass(condition, flags) {
  return String(condition).split("|").some((term) => {
    if (term.startsWith("!flag:")) return !flags.has(term.slice(1));
    if (term.startsWith("flag:")) return flags.has(term);
    throw new Error(`Unsupported closeout coverage condition: ${term}`);
  });
}

function choiceAvailable(choice, flags) {
  return (choice.conditions ?? []).every((condition) => flagConditionPass(condition, flags));
}

function exactOneCoverage(choices, flagNames) {
  const failures = [];
  for (let mask = 0; mask < 2 ** flagNames.length; mask += 1) {
    const flags = new Set(
      flagNames.filter((_, index) => (mask & (1 << index)) !== 0)
    );
    const available = choices.filter((choice) => choiceAvailable(choice, flags));
    if (available.length !== 1) {
      failures.push({
        mask,
        available: available.map((choice) => choice.choice_id)
      });
    }
  }
  return failures;
}

function graphErrors(chapter) {
  const eventIds = new Set(chapter.events.map((event) => event.event_id));
  const errors = [];
  for (const node of chapter.nodes ?? []) {
    for (const eventId of node.event_ids ?? []) {
      if (!eventIds.has(eventId)) errors.push(`${node.node_id}->${eventId}`);
    }
  }
  for (const event of chapter.events) {
    for (const choice of event.choices ?? []) {
      const target = choice.next_event_id;
      if (!eventIds.has(target) && !String(target).startsWith("END_")) {
        errors.push(`${event.event_id}/${choice.choice_id}->${target}`);
      }
    }
    for (const target of [event.combat?.fail_event_id, event.combat?.setback_event_id].filter(Boolean)) {
      if (!eventIds.has(target) && !String(target).startsWith("END_")) {
        errors.push(`${event.event_id}/combat->${target}`);
      }
    }
  }
  return errors;
}

const ch06Path = path.join(chapterDir, "ch06.json");
let ch06Bytes = fs.readFileSync(ch06Path);
const chapters = Object.fromEntries(
  ["CH07", "CH08", "CH09", "CH10"].map((chapterId) => [
    chapterId,
    clone(readJson(path.join(chapterDir, `${chapterId.toLowerCase()}.json`)))
  ])
);
let releaseBoundary = false;

if (selfTest === "--self-test-ch06-drift") ch06Bytes = Buffer.concat([ch06Bytes, Buffer.from("drift")]);
if (selfTest === "--self-test-id-reorder") {
  [chapters.CH07.events[0], chapters.CH07.events[1]] = [chapters.CH07.events[1], chapters.CH07.events[0]];
}
if (selfTest === "--self-test-ch07-flat-boss") {
  findChoice(chapters.CH07, "EV_CH07_BOSS", "ch07_boss_forward").conditions = [];
}
if (selfTest === "--self-test-ch08-reversible") {
  findChoice(chapters.CH08, "EV_CH08_ACTION_A", "ch08_ledger_2").effects.push({
    op: "clear_flag",
    target: "flag:p2.ch08_ledger_preserved",
    value: true
  });
}
if (selfTest === "--self-test-ch09-speaker-loss") {
  findEvent(chapters.CH09, "EV_CH09_BOSS").text.scene_blocks.find((block) => block.kind === "dialogue").speaker_id = "";
}
if (selfTest === "--self-test-ch09-triad-loss") {
  findChoice(chapters.CH09, "EV_CH09_ROUTE", "ch09_route_broker").effects =
    findChoice(chapters.CH09, "EV_CH09_ROUTE", "ch09_route_broker").effects.filter(
      (effect) => effect.target !== "flag:p2.ch09_triage_supply"
    );
}
if (selfTest === "--self-test-ch10-receipt-bypass") {
  findChoice(chapters.CH10, "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_seizure").conditions =
    ["flag:ch09_handoff_manifest", "flag:ch09_supply_done", "flag:ch10_notice_done", "flag:ch10_lifeline_done"];
}
if (selfTest === "--self-test-ch10-audio-collapse") {
  const source = findEvent(chapters.CH10, "EV_CH10_RESULT_OFFICIAL").text.scene_blocks.find((block) => block.kind === "dialogue");
  for (const eventId of ["EV_CH10_RESULT_BROKER", "EV_CH10_RESULT_WITNESS"]) {
    const target = findEvent(chapters.CH10, eventId).text.scene_blocks.find((block) => block.kind === "dialogue");
    target.lines = clone(source.lines);
    target.emphasis = source.emphasis;
  }
}
if (selfTest === "--self-test-false-go") releaseBoundary = true;

const ch07 = chapters.CH07;
const ch08 = chapters.CH08;
const ch09 = chapters.CH09;
const ch10 = chapters.CH10;

const ch07ApproachQuiet = findChoice(ch07, "EV_CH07_APPROACH", "ch07_approach_a");
const ch07ApproachHot = findChoice(ch07, "EV_CH07_APPROACH", "ch07_approach_b");
const ch07BossForward = findChoice(ch07, "EV_CH07_BOSS", "ch07_boss_forward");
const ch07BossRecord = findChoice(ch07, "EV_CH07_BOSS", "ch07_boss_record");
const ch07Receipts = [
  findChoice(ch07, "EV_CH07_RESULT_OFFICIAL", "ch07_close_official"),
  findChoice(ch07, "EV_CH07_RESULT_BROKER", "ch07_close_broker"),
  findChoice(ch07, "EV_CH07_RESULT_WITNESS", "ch07_close_witness")
];

const ch08LedgerPreserve = findChoice(ch08, "EV_CH08_ACTION_A", "ch08_ledger_1");
const ch08LedgerDamage = findChoice(ch08, "EV_CH08_ACTION_A", "ch08_ledger_2");
const ch08PassKeep = findChoice(ch08, "EV_CH08_ACTION_B", "ch08_passes_1");
const ch08PassBurn = findChoice(ch08, "EV_CH08_ACTION_B", "ch08_passes_2");
const irreversibleFlags = [
  "flag:p2.ch08_ledger_preserved",
  "flag:p2.ch08_ledger_damaged",
  "flag:p2.ch08_forged_pass_intact",
  "flag:p2.ch08_forged_pass_burned"
];
const ch08OwnedChoices = [ch08LedgerPreserve, ch08LedgerDamage, ch08PassKeep, ch08PassBurn];
const ch08BossForward = findChoice(ch08, "EV_CH08_BOSS", "ch08_boss_forward");
const ch08BossFallback = findChoice(ch08, "EV_CH08_BOSS", "ch08_boss_record");

const ch09DialogueBlocks = ch09.events.flatMap((event) =>
  (event.text?.scene_blocks ?? [])
    .filter((block) => block.kind === "dialogue")
    .map((block) => ({ eventId: event.event_id, block }))
);
const ch09LineHashes = new Set(
  ch09DialogueBlocks.map(({ block }) => sha256(JSON.stringify(block.lines)))
);
const ch09RouteChoices = {
  seats: findChoice(ch09, "EV_CH09_ROUTE", "ch09_route_official"),
  supply: findChoice(ch09, "EV_CH09_ROUTE", "ch09_route_broker"),
  witness: findChoice(ch09, "EV_CH09_ROUTE", "ch09_route_witness")
};
const ch09ApproachVent = findChoice(ch09, "EV_CH09_APPROACH", "ch09_approach_a");
const ch09ApproachSeats = findChoice(ch09, "EV_CH09_APPROACH", "ch09_approach_b");
const ch09BossForward = findChoice(ch09, "EV_CH09_BOSS", "ch09_boss_forward");

const ch10Entry = findEvent(ch10, "EV_CH10_ENTRY");
const ch10ResultEvents = [
  findEvent(ch10, "EV_CH10_RESULT_OFFICIAL"),
  findEvent(ch10, "EV_CH10_RESULT_BROKER"),
  findEvent(ch10, "EV_CH10_RESULT_WITNESS")
];
const ch10ResultDialogue = ch10ResultEvents.map((event) =>
  event.text.scene_blocks.find((block) => block.kind === "dialogue")
);
const ch10ResultCopyHashes = new Set(ch10ResultDialogue.map((block) =>
  sha256(JSON.stringify({ lines: block.lines, emphasis: block.emphasis }))
));
const officialSeizure = findChoice(ch10, "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_seizure");
const officialFallback = findChoice(ch10, "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_convoy");
const brokerRed = findChoice(ch10, "EV_CH10_RESULT_BROKER", "ch10_close_broker_red");
const brokerFallback = findChoice(ch10, "EV_CH10_RESULT_BROKER", "ch10_close_broker_sunken");
const witnessFerry = findChoice(ch10, "EV_CH10_RESULT_WITNESS", "ch10_close_witness_ferry");
const witnessFallback = findChoice(ch10, "EV_CH10_RESULT_WITNESS", "ch10_close_witness_sunken");
const officialCoverageFailures = exactOneCoverage(
  [officialFallback, officialSeizure, findChoice(ch10, "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_sunken")],
  [
    "flag:ch09_handoff_manifest", "flag:ch09_supply_done", "flag:ch10_notice_done",
    "flag:ch10_lifeline_done", "flag:p2.ch07_receipt_order", "flag:p2.ch08_receipt_ledger",
    "flag:p2.ch09_receipt_seats"
  ]
);
const brokerCoverageFailures = exactOneCoverage(
  [brokerRed, brokerFallback],
  [
    "flag:ch09_handoff_supply", "flag:ch10_notice_done", "flag:ch10_lifeline_done",
    "flag:p2.ch07_receipt_broker", "flag:p2.ch08_receipt_pass", "flag:p2.ch09_receipt_supply"
  ]
);
const witnessCoverageFailures = exactOneCoverage(
  [witnessFerry, witnessFallback],
  [
    "flag:ch09_handoff_witness", "flag:p2.ch07_receipt_witness",
    "flag:p2.ch08_receipt_witness", "flag:p2.ch09_receipt_witness"
  ]
);

const orderResults = Object.fromEntries(
  Object.entries(chapters).map(([chapterId, value]) => [chapterId, orderFingerprint(value)])
);
const allGraphErrors = Object.fromEntries(
  Object.entries(chapters).map(([chapterId, value]) => [chapterId, graphErrors(value)])
);
const guardedNewSubtractions = [
  { choice: ch07ApproachQuiet, condition: "pursuit_meter>=1" },
  { choice: ch08PassKeep, condition: "flood_pressure>=1" },
  { choice: ch09ApproachVent, condition: "smoke_density>=1" }
];

const checks = [
  check(
    "P2-W12-001",
    sha256(ch06Bytes) === expectedCh06Sha256,
    `CH06 sha256=${sha256(ch06Bytes)}; frozen=${expectedCh06Sha256}`
  ),
  check(
    "P2-W12-002",
    Object.entries(expectedOrderHashes).every(([chapterId, expected]) => orderResults[chapterId] === expected),
    Object.entries(orderResults).map(([chapterId, hash]) => `${chapterId}=${hash}`).join(", ")
  ),
  check(
    "P2-W12-003",
    hasCondition(ch07ApproachQuiet, "pursuit_meter>=1")
      && hasEffect(ch07ApproachQuiet, "sub_stat", "pursuit_meter", 1)
      && hasEffect(ch07ApproachHot, "add_stat", "pursuit_meter", 1)
      && hasCondition(ch07BossForward, "pursuit_meter<=3")
      && hasCondition(ch07BossRecord, "pursuit_meter>=4")
      && hasEffect(ch07BossForward, "set_flag", "flag:p2.ch07_chase_controlled", true)
      && hasEffect(ch07BossRecord, "set_flag", "flag:p2.ch07_chase_overrun", true),
    "CH07 pursuit changes approach cadence and selects exactly one <=3 or >=4 boss path"
  ),
  check(
    "P2-W12-004",
    ch07Receipts.every((choice) =>
      choice.effects.some((effect) => effect.op === "set_flag" && String(effect.target).startsWith("flag:p2.ch07_receipt_"))
    )
      && findEvent(ch07, "EV_CH07_ENTRY").text.summary.includes("추적 지수")
      && findEvent(ch07, "EV_CH07_BOSS").text.scene_blocks.some(
        (block) => block.kind === "dialogue" && block.speaker_id === "npc_jung_noah"
      ),
    "CH07 order/broker/witness receipts and authored chase readback are present"
  ),
  check(
    "P2-W12-005",
    hasEffect(ch08LedgerPreserve, "set_flag", "flag:p2.ch08_ledger_preserved", true)
      && hasEffect(ch08LedgerDamage, "set_flag", "flag:p2.ch08_ledger_damaged", true)
      && hasEffect(ch08PassKeep, "set_flag", "flag:p2.ch08_forged_pass_intact", true)
      && hasEffect(ch08PassBurn, "set_flag", "flag:p2.ch08_forged_pass_burned", true)
      && hasCondition(ch08PassKeep, "flood_pressure>=1")
      && hasCondition(ch08PassKeep, "flood_pressure<=4")
      && ch08OwnedChoices.every((choice) =>
        !(choice.effects ?? []).some((effect) => effect.op === "clear_flag" && irreversibleFlags.includes(effect.target))
      ),
    "CH08 ledger/pass outcomes set mutually authored irreversible flags and never clear them"
  ),
  check(
    "P2-W12-006",
    ch08.ui_profile.special_widgets[0] === "evidence_balance"
      && ch08.events.every((event) => event.presentation.widget_overrides.includes("evidence_balance"))
      && hasCondition(ch08BossForward, "flag:p2.ch08_ledger_preserved")
      && hasCondition(ch08BossForward, "flag:p2.ch08_forged_pass_intact")
      && hasCondition(ch08BossFallback, "!flag:p2.ch08_ledger_preserved|!flag:p2.ch08_forged_pass_intact")
      && ch08OwnedChoices.every((choice) => choice.gain_label && choice.cost_label && choice.risk_label),
    "CH08 evidence state is visible and clean/compromised boss access consumes irreversible choices"
  ),
  check(
    "P2-W12-007",
    ch09DialogueBlocks.length === 17
      && ch09DialogueBlocks.every(({ block }) =>
        block.speaker_id === "npc_lee_soran" && block.speaker_label === "이소란" && block.lines.length >= 2
      )
      && ch09LineHashes.size === 17,
    `Lee Soran bound=${ch09DialogueBlocks.filter(({ block }) => block.speaker_id === "npc_lee_soran").length}/17, distinctCadence=${ch09LineHashes.size}/17`
  ),
  check(
    "P2-W12-008",
    hasEffect(ch09RouteChoices.seats, "set_flag", "flag:p2.ch09_triage_seats", true)
      && hasEffect(ch09RouteChoices.seats, "add_stat", "boarding_capacity", 1)
      && hasEffect(ch09RouteChoices.supply, "set_flag", "flag:p2.ch09_triage_supply", true)
      && hasEffect(ch09RouteChoices.supply, "add_stat", "harbor_force", 1)
      && hasEffect(ch09RouteChoices.witness, "set_flag", "flag:p2.ch09_triage_witness", true)
      && hasEffect(ch09ApproachVent, "sub_stat", "smoke_density", 1)
      && hasEffect(ch09ApproachSeats, "add_stat", "boarding_capacity", 1)
      && hasCondition(ch09BossForward, "smoke_density<=3|boarding_capacity>=2")
      && ["smoke_density", "boarding_capacity"].every((widget) => ch09.ui_profile.special_widgets.includes(widget)),
    "CH09 exposes smoke/seat/supply/witness triage and consumes smoke/seat state at the boss"
  ),
  check(
    "P2-W12-009",
    ch10Entry.text.summary.includes("CH07")
      && ch10Entry.text.summary.includes("CH08")
      && ch10Entry.text.summary.includes("CH09")
      && ch10Entry.choices.length === 4
      && ch10Entry.choices.every((choice) =>
        hasEffect(choice, "set_flag", "flag:p2.ch10_receipts_loaded", true)
          && choice.preview.includes("영수증")
      ),
    "CH10 entry loads prior chapter receipts in every existing entry state"
  ),
  check(
    "P2-W12-010",
    ch10ResultEvents.every((event) => event.presentation.music_key === "ch10_result")
      && ch10ResultDialogue.every((block) =>
        block.speaker_id === "npc_seo_jinseo" && block.speaker_label === "서진서"
      )
      && ch10ResultCopyHashes.size === 3
      && ch10ResultDialogue.every((block) => block.emphasis.includes("음향 회수")),
    `routeResultAudioReady=${ch10ResultEvents.length}/3, distinctSpokenPayoff=${ch10ResultCopyHashes.size}/3`
  ),
  check(
    "P2-W12-011",
    [
      "flag:p2.ch07_receipt_order", "flag:p2.ch08_receipt_ledger", "flag:p2.ch09_receipt_seats"
    ].every((condition) => hasCondition(officialSeizure, condition))
      && officialFallback.conditions.some((condition) => condition.includes("!flag:p2.ch07_receipt_order"))
      && [
        "flag:p2.ch07_receipt_broker", "flag:p2.ch08_receipt_pass", "flag:p2.ch09_receipt_supply"
      ].every((condition) => hasCondition(brokerRed, condition))
      && brokerFallback.conditions.some((condition) => condition.includes("!flag:p2.ch08_receipt_pass"))
      && [
        "flag:p2.ch07_receipt_witness", "flag:p2.ch08_receipt_witness", "flag:p2.ch09_receipt_witness"
      ].every((condition) => hasCondition(witnessFerry, condition))
      && witnessFallback.conditions.some((condition) => condition.includes("!flag:p2.ch09_receipt_witness"))
      && officialCoverageFailures.length === 0
      && brokerCoverageFailures.length === 0
      && witnessCoverageFailures.length === 0,
    `route receipts consumed; exact-one fallback failures official=${officialCoverageFailures.length}, broker=${brokerCoverageFailures.length}, witness=${witnessCoverageFailures.length}`
  ),
  check(
    "P2-W12-012",
    Object.values(allGraphErrors).every((errors) => errors.length === 0),
    Object.entries(allGraphErrors).map(([chapterId, errors]) => `${chapterId}=${errors.length}`).join(", ")
  ),
  check(
    "P2-W12-013",
    guardedNewSubtractions.every(({ choice, condition }) => hasCondition(choice, condition)),
    `guardedNewSubtractions=${guardedNewSubtractions.filter(({ choice, condition }) => hasCondition(choice, condition)).length}/${guardedNewSubtractions.length}`
  ),
  check(
    "P2-W12-014",
    releaseBoundary === false,
    "automatic content closeout cannot assert human listening, blind play, physical-device proof, score 950, or release GO"
  )
];

const report = {
  schema: "donggrol.part2.wave12_closeout_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((entry) => entry.pass),
  status: checks.every((entry) => entry.pass)
    ? "automatic_part2_content_closeout_proven_runtime_export_and_human_gates_pending"
    : "part2_wave12_closeout_failure",
  checks,
  chapter_order_preserved: checks.find((entry) => entry.id === "P2-W12-002")?.pass ?? false,
  ch06_retention_source_preserved: checks.find((entry) => entry.id === "P2-W12-001")?.pass ?? false,
  runtime_export_checked: false,
  human_listening_proven: false,
  blind_play_proven: false,
  physical_device_proven: false,
  part_950_proven: false,
  release_go_allowed: releaseBoundary
};

if (selfTest) {
  if (report.pass) {
    console.error(`[part2-wave12-closeout] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part2-wave12-closeout] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const markdown = [
  "# Part 2 Wave 12 Closeout Audit",
  "",
  `- pass: ${report.pass}`,
  `- status: ${report.status}`,
  "- runtime export checked: false (T-098에서 통합 export 예정)",
  "- human listening / blind play / physical device / Part 950 / release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((entry) => `| ${entry.id} | ${entry.pass} | ${entry.detail} |`),
  ""
].join("\n");
fs.writeFileSync(outMd, `${markdown}\n`, "utf8");
console.log(`[part2-wave12-closeout] pass=${report.pass} checks=${checks.filter((entry) => entry.pass).length}/${checks.length} human=false`);
if (!report.pass) process.exit(1);
