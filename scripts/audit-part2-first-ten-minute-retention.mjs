import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const privatePath = path.join(root, "private", "content", "data", "chapters", "ch06.json");
const runtimePath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const appPath = path.join(root, "packages", "app-runtime", "src", "App.tsx");
const outJson = path.join(root, "docs", "ops", "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json");
const outMd = path.join(root, "docs", "ops", "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.md");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function findEvent(chapter, eventId) {
  return chapter.events.find((event) => event.event_id === eventId);
}

function findChoice(event, choiceId) {
  return event?.choices?.find((choice) => choice.choice_id === choiceId);
}

function hasEffect(choice, op, target, value = undefined) {
  return (choice?.effects ?? []).some(
    (effect) => effect.op === op && effect.target === target && (value === undefined || effect.value === value)
  );
}

function check(id, pass, detail) {
  return { id, pass: Boolean(pass), detail };
}

function weightedGatePressure(stats) {
  return Number(stats.queue_pressure ?? 0)
    + Number(stats.flood_pressure ?? 0) * 2
    + Number(stats.pursuit_meter ?? 0) * 2;
}

function applyPressureEffects(base, choice) {
  const next = { ...base };
  for (const effect of choice.effects ?? []) {
    if (!pressureTargets.has(effect.target)) continue;
    const direction = effect.op === "sub_stat" ? -1 : effect.op === "add_stat" ? 1 : 0;
    next[effect.target] = Number(next[effect.target] ?? 0) + direction * Number(effect.value ?? 0);
  }
  return next;
}

function retentionSurface(chapter) {
  const eventIds = [
    "EV_CH06_ENTRY",
    "EV_CH06_ROUTE",
    "EV_CH06_ROUTE_OFFICIAL",
    "EV_CH06_APPROACH",
    "EV_CH06_APPROACH_QUEUE",
    "EV_CH06_APPROACH_FLOOD",
    "EV_CH06_APPROACH_REGISTER",
    "EV_CH06_ANCHOR",
    "EV_CH06_FIELD_HUB",
    "EV_CH06_PREP",
    "EV_CH06_BOSS"
  ];
  return {
    ui_widgets: chapter.ui_profile?.special_widgets ?? [],
    route_node_events: chapter.nodes.find((node) => node.node_id === "CH06_N02")?.event_ids ?? [],
    events: eventIds.map((eventId) => {
      const event = findEvent(chapter, eventId);
      return {
        event_id: event?.event_id,
        title: event?.title,
        conditions: event?.conditions,
        presentation: event?.presentation,
        text: event?.text,
        npc_ids: event?.npc_ids,
        choices: event?.choices
      };
    })
  };
}

const privateRoot = readJson(privatePath);
const runtimeRoot = readJson(runtimePath);
const privateChapter = clone(privateRoot);
const runtimeChapter = clone(runtimeRoot.chapters.CH06);
let appSource = fs.readFileSync(appPath, "utf8");

if (selfTest === "--self-test-no-gate-widget") appSource = appSource.replace(/case "gate_stability":[\s\S]*?return resolveGateStabilityValue\(runtime\);/u, "");
if (selfTest === "--self-test-net-pressure-flat") appSource = appSource.replace("queue + flood * 2 + pursuit * 2", "queue + flood + pursuit");
if (selfTest === "--self-test-free-handoff") {
  const compassion = findChoice(findEvent(privateChapter, "EV_CH06_ENTRY"), "ch06_entry_from_compassion");
  compassion.effects = compassion.effects.filter((effect) => effect.target !== "queue_pressure");
}
if (selfTest === "--self-test-same-next-approach") {
  for (const choice of findEvent(privateChapter, "EV_CH06_APPROACH").choices) choice.next_event_id = "EV_CH06_ANCHOR";
}
if (selfTest === "--self-test-missing-broker-anchor") {
  const anchor = findEvent(privateChapter, "EV_CH06_ANCHOR");
  anchor.choices = anchor.choices.filter((choice) => choice.choice_id !== "ch06_anchor_broker");
}
if (selfTest === "--self-test-callback-loss") {
  privateChapter.events = privateChapter.events.filter((event) => event.event_id !== "EV_CH06_APPROACH_FLOOD");
}
if (selfTest === "--self-test-stale-export") findEvent(runtimeChapter, "EV_CH06_APPROACH").title = "SELF TEST STALE EXPORT";
if (selfTest === "--self-test-route-bleed") {
  const register = findChoice(findEvent(privateChapter, "EV_CH06_APPROACH"), "ch06_approach_register_people");
  const ethics = register.effects.find((effect) => effect.target === "capacity_ethics");
  ethics.target = "witness_chain";
}
if (selfTest === "--self-test-negative-underflow") {
  findChoice(findEvent(privateChapter, "EV_CH06_ACTION_B"), "ch06_sluice_1").conditions = ["flood_pressure<=2"];
}

const entry = findEvent(privateChapter, "EV_CH06_ENTRY");
const route = findEvent(privateChapter, "EV_CH06_ROUTE");
const approach = findEvent(privateChapter, "EV_CH06_APPROACH");
const anchor = findEvent(privateChapter, "EV_CH06_ANCHOR");
const pressureTargets = new Set(["queue_pressure", "flood_pressure", "pursuit_meter"]);
const callbackIds = ["EV_CH06_APPROACH_QUEUE", "EV_CH06_APPROACH_FLOOD", "EV_CH06_APPROACH_REGISTER"];
const callbacks = callbackIds.map((eventId) => findEvent(privateChapter, eventId));
const routePressureChoices = route.choices.filter((choice) =>
  choice.effects.some((effect) => effect.op === "add_stat" && pressureTargets.has(effect.target) && Number(effect.value) > 0)
);
const approachSignatures = approach.choices.map((choice) => JSON.stringify(
  choice.effects
    .filter((effect) => pressureTargets.has(effect.target))
    .map((effect) => [effect.op, effect.target, effect.value])
    .sort()
));
const anchorRouteTargets = new Set(
  anchor.choices.flatMap((choice) => choice.effects.filter((effect) => effect.op === "add_stat").map((effect) => effect.target))
);
const routeCurrencyTargets = new Set(["official_lane", "broker_lane", "witness_chain"]);
const registerPeople = findChoice(approach, "ch06_approach_register_people");
const pressureSubtractions = privateChapter.events.flatMap((event) =>
  event.choices.flatMap((choice) =>
    choice.effects
      .filter((effect) => effect.op === "sub_stat" && pressureTargets.has(effect.target))
      .map((effect) => ({ event, choice, effect }))
  )
);
const pressureBaseline = { queue_pressure: 2, flood_pressure: 2, pursuit_meter: 1 };
const pressureReliefChoices = approach.choices.filter((choice) => choice.choice_id.includes("relieve"));
const pressureDeltas = pressureReliefChoices.map((choice) =>
  weightedGatePressure(applyPressureEffects(pressureBaseline, choice)) - weightedGatePressure(pressureBaseline)
);
const earlyWidgetEvents = [entry, route, approach, ...callbacks, anchor].filter(Boolean);
const knownSpeakerBlocks = [approach, anchor, ...callbacks]
  .flatMap((event) => event?.text?.scene_blocks ?? [])
  .filter((block) => block.kind === "dialogue" && block.speaker_label === "도재윤");

const checks = [
  check(
    "P2-RET-001",
    entry.text.summary.includes("남부 관문") && entry.text.body.join(" ").includes("다음 경보") && entry.text.body.join(" ").includes("공식 근거"),
    "opening names the place, alarm deadline, and single-rule conflict"
  ),
  check(
    "P2-RET-002",
    appSource.includes('gate_stability: "관문 붕괴도"')
      && appSource.includes("function resolveGateStabilityValue")
      && appSource.includes('case "gate_stability"')
      && appSource.includes("return resolveGateStabilityValue(runtime)"),
    "dynamic gate-stability widget has a label, resolver, and runtime binding"
  ),
  check(
    "P2-RET-003",
    earlyWidgetEvents.length === 7
      && earlyWidgetEvents.every((event) => event.presentation.widget_overrides.includes("gate_stability")),
    `gateWidgetEvents=${earlyWidgetEvents.filter((event) => event.presentation.widget_overrides.includes("gate_stability")).length}/7`
  ),
  check(
    "P2-RET-004",
    hasEffect(findChoice(entry, "ch06_entry_from_truth"), "add_stat", "queue_pressure", 1)
      && hasEffect(findChoice(entry, "ch06_entry_from_compassion"), "add_stat", "queue_pressure", 1)
      && hasEffect(findChoice(entry, "ch06_entry_from_underworld"), "add_stat", "pursuit_meter", 1)
      && hasEffect(findChoice(entry, "ch06_entry_handoff_neutral"), "add_stat", "queue_pressure", 1)
      && entry.on_enter_effects.some((effect) => effect.op === "add_stat" && effect.target === "flood_pressure" && effect.value === 1),
    "every rewarded handoff exposes pressure while standalone still enters an already flooding gate"
  ),
  check(
    "P2-RET-005",
    route.choices.length === 5 && routePressureChoices.length === route.choices.length,
    `routePressureChoices=${routePressureChoices.length}/${route.choices.length}`
  ),
  check(
    "P2-RET-006",
    approach.choices.length === 3
      && new Set(approach.choices.map((choice) => choice.next_event_id)).size === 3
      && new Set(approachSignatures).size === 3
      && approach.choices.some((choice) => hasEffect(choice, "sub_stat", "queue_pressure", 1))
      && approach.choices.some((choice) => hasEffect(choice, "sub_stat", "flood_pressure", 1)),
    `approachChoices=${approach.choices.length}, distinctNext=${new Set(approach.choices.map((choice) => choice.next_event_id)).size}`
  ),
  check(
    "P2-RET-007",
    callbacks.every((event) => event && event.choices.length === 1 && event.choices[0].next_event_id === "EV_CH06_ANCHOR")
      && callbackIds.every((eventId) => privateChapter.nodes.find((node) => node.node_id === "CH06_N02")?.event_ids.includes(eventId)),
    `approachCallbacks=${callbacks.filter(Boolean).length}/3`
  ),
  check(
    "P2-RET-008",
    anchor.choices.length === 3
      && ["official_lane", "witness_chain", "broker_lane"].every((target) => anchorRouteTargets.has(target))
      && anchor.choices.every((choice) => choice.effects.some((effect) => effect.op === "add_stat" && pressureTargets.has(effect.target))),
    `anchorRoutes=${[...anchorRouteTargets].filter((target) => ["official_lane", "witness_chain", "broker_lane"].includes(target)).sort().join(",")}`
  ),
  check(
    "P2-RET-009",
    knownSpeakerBlocks.length === 5 && knownSpeakerBlocks.every((block) => block.speaker_id === "npc_do_jaeyoon"),
    `doJaeyoonBoundDialogue=${knownSpeakerBlocks.filter((block) => block.speaker_id === "npc_do_jaeyoon").length}/5`
  ),
  check(
    "P2-RET-010",
    crypto.createHash("sha256").update(JSON.stringify(retentionSurface(privateChapter))).digest("hex")
      === crypto.createHash("sha256").update(JSON.stringify(retentionSurface(runtimeChapter))).digest("hex"),
    "private/runtime CH06 retention surfaces are hash-identical"
  ),
  check(
    "P2-RET-011",
    appSource.includes("queue + flood * 2 + pursuit * 2")
      && appSource.includes("대기 ${queue} / 침수 ${flood} / 추적 ${pursuit}")
      && pressureDeltas.length === 2
      && pressureDeltas.every((delta) => delta !== 0),
    `weightedReliefDeltas=${pressureDeltas.join(",")}; component breakdown is visible`
  ),
  check(
    "P2-RET-012",
    hasEffect(registerPeople, "add_stat", "capacity_ethics", 1)
      && !registerPeople.effects.some((effect) => effect.op === "add_stat" && routeCurrencyTargets.has(effect.target)),
    "unconditional registration grants ethics, not an off-route currency"
  ),
  check(
    "P2-RET-013",
    pressureSubtractions.length === 3
      && pressureSubtractions.every(({ choice, effect }) => choice.conditions.includes(`${effect.target}>=${effect.value}`)),
    `guardedPressureSubtractions=${pressureSubtractions.filter(({ choice, effect }) => choice.conditions.includes(`${effect.target}>=${effect.value}`)).length}/${pressureSubtractions.length}`
  )
];

const report = {
  schema: "donggrol.part2.first_ten_minute_retention_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((entryCheck) => entryCheck.pass),
  status: checks.every((entryCheck) => entryCheck.pass)
    ? "automatic_retention_structure_proven_human_retention_pending"
    : "part2_retention_structure_failure",
  checks,
  first_30_second_structure_proven: checks.slice(0, 5).every((entryCheck) => entryCheck.pass),
  first_three_minute_divergence_proven: checks.slice(5, 13).every((entryCheck) => entryCheck.pass),
  blind_retention_proven: false,
  felt_agency_proven: false,
  fairness_proven: false,
  physical_device_proven: false,
  release_go_allowed: false
};

if (selfTest) {
  if (report.pass) process.exit(1);
  console.log(`[part2-retention] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const markdown = [
  "# Part 2 First Ten-Minute Retention Audit",
  "",
  `- pass: ${report.pass}`,
  `- status: ${report.status}`,
  "- blind retention / felt agency / fairness / physical device / release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((entryCheck) => `| ${entryCheck.id} | ${entryCheck.pass} | ${entryCheck.detail} |`),
  ""
].join("\n");
fs.writeFileSync(outMd, `${markdown}\n`, "utf8");
console.log(`[part2-retention] pass=${report.pass} checks=${checks.filter((entryCheck) => entryCheck.pass).length}/${checks.length} human=false`);
if (!report.pass) process.exit(1);
