import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const packPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const outJson = path.join(root, "docs", "ops", "PART2_3_GAMEPLAY_RULES_AUDIT.json");
const outMarkdown = path.join(root, "docs", "ops", "PART2_3_GAMEPLAY_RULES_AUDIT.md");
const p2StatePattern = /(?:flood_pressure|queue_pressure|pursuit_meter|stamp_auth)/u;
const p3StatePattern = /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u;
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

const pack = JSON.parse(fs.readFileSync(packPath, "utf8").replace(/^\uFEFF/u, ""));
let appSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "App.tsx"), "utf8");
let cssSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "styles", "index.css"), "utf8");

function partChapters(from, to) {
  return Array.from({ length: to - from + 1 }, (_, index) => pack.chapters[`CH${String(from + index).padStart(2, "0")}`]);
}

function event(chapter, suffix) {
  return chapter.events.find((entry) => entry.event_id === `EV_${chapter.chapter_id}_${suffix}`);
}

function effect(choice, op, target) {
  return (choice.effects ?? []).some((entry) => entry.op === op && entry.target === target);
}

function choiceById(targetEvent, choiceId) {
  return targetEvent?.choices?.find((entry) => entry.choice_id === choiceId);
}

function conditionsMention(choice, pattern) {
  return (choice.conditions ?? []).some((condition) => pattern.test(condition));
}

function resolveValue(reference, state) {
  if (reference.startsWith("flag:")) return state.flags?.[reference.slice(5)] ?? false;
  if (reference === "field_actions_remaining") return state.field_actions_remaining ?? 0;
  return state.stats?.[reference] ?? 0;
}

function scalar(value) {
  if (/^-?\d+(?:\.\d+)?$/u.test(value)) return Number(value);
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

function evaluateCondition(condition, state) {
  const normalized = condition.trim();
  if (!normalized) return true;
  if (normalized.includes("|")) return normalized.split("|").some((entry) => evaluateCondition(entry, state));
  if (normalized.startsWith("!")) return !evaluateCondition(normalized.slice(1), state);
  if (normalized.startsWith("flag:") && !normalized.includes("=")) return resolveValue(normalized, state) === true;
  const comparison = /^([a-zA-Z0-9_.:-]+)\s*(>=|<=|=|>|<)\s*([a-zA-Z0-9_.:-]+)$/u.exec(normalized);
  if (!comparison) return Boolean(resolveValue(normalized, state));
  const [, reference, operator, rightRaw] = comparison;
  const left = resolveValue(reference, state);
  const right = scalar(rightRaw);
  if (operator === "=") return String(left) === String(right);
  const leftNumber = Number(left ?? 0);
  const rightNumber = Number(right);
  if (!Number.isFinite(leftNumber) || !Number.isFinite(rightNumber)) return false;
  if (operator === ">=") return leftNumber >= rightNumber;
  if (operator === "<=") return leftNumber <= rightNumber;
  if (operator === ">") return leftNumber > rightNumber;
  return leftNumber < rightNumber;
}

function choiceAvailable(choice, state) {
  return (choice.conditions ?? []).every((condition) => evaluateCondition(condition, state));
}

function deadEnds(chapters, suffixes, states) {
  const findings = [];
  for (const chapter of chapters) {
    for (const suffix of suffixes) {
      const target = event(chapter, suffix);
      if (!target) {
        findings.push({ chapter_id: chapter.chapter_id, event_suffix: suffix, state: "missing_event" });
        continue;
      }
      for (const state of states) {
        const available = target.choices.filter((choice) => choiceAvailable(choice, state));
        if (available.length === 0) findings.push({ chapter_id: chapter.chapter_id, event_id: target.event_id, state: state.id });
      }
    }
  }
  return findings;
}

function applyEconomyEffects(choice, state) {
  for (const item of choice.effects ?? []) {
    if (item.target === "power_router" && item.op === "sub_stat") state.power -= Number(item.value ?? 1);
    if (item.target === "p3.power_margin" && item.op === "add_stat") state.margin += Number(item.value ?? 1);
    if (item.target === "p3.sacrifice_load" && item.op === "add_stat") state.sacrifice += Number(item.value ?? 1);
  }
  state.power = Math.max(0, state.power);
}

function runP3EconomyPlan(chapter, plan) {
  const budgetEffect = event(chapter, "ENTRY").on_enter_effects.find((item) => item.op === "set_value" && item.target === "power_router");
  const state = { power: Number(budgetEffect?.value ?? 0), margin: 0, sacrifice: 0 };
  for (const suffix of ["ACTION_A", "ACTION_B", "PREP", "BOSS"]) {
    const [powered, fallback] = event(chapter, suffix).choices;
    const wantsPower = plan === "early" || suffix === "PREP" || suffix === "BOSS";
    applyEconomyEffects(wantsPower && state.power >= 1 ? powered : fallback, state);
  }
  return state;
}

const p2 = partChapters(6, 10);
const p3 = partChapters(11, 15);

if (selfTest === "--self-test-no-p2-gates") {
  for (const chapter of p2) for (const entry of chapter.events) for (const choice of entry.choices ?? []) choice.conditions = (choice.conditions ?? []).filter((condition) => !p2StatePattern.test(condition));
}
if (selfTest === "--self-test-p2-dead-end") {
  for (const choice of event(p2[0], "PREP").choices) choice.conditions = ["flood_pressure>=999"];
}
if (selfTest === "--self-test-p2-entry-dead-end") {
  event(p2[0], "ENTRY").choices = event(p2[0], "ENTRY").choices.filter((choice) => choice.choice_id !== "ch06_entry_handoff_neutral");
  event(p2[4], "ENTRY").choices = event(p2[4], "ENTRY").choices.filter((choice) => choice.choice_id !== "ch10_entry_unprepared");
}
if (selfTest === "--self-test-p2-route-coercion") {
  for (const chapter of p2) event(chapter, "ROUTE").choices = event(chapter, "ROUTE").choices.filter((choice) => !choice.choice_id.endsWith("_emergency"));
}
if (selfTest === "--self-test-no-p3-drain") {
  for (const chapter of p3) for (const entry of chapter.events) for (const choice of entry.choices ?? []) choice.effects = (choice.effects ?? []).filter((item) => !(item.op === "sub_stat" && item.target === "power_router"));
}
if (selfTest === "--self-test-p3-dead-end") {
  for (const choice of event(p3[0], "BOSS").choices) choice.conditions = ["power_router>=999"];
}
if (selfTest === "--self-test-no-power-state") {
  appSource = appSource.replaceAll("data-power-state", "data-no-power-state");
  cssSource = cssSource.replaceAll("data-power-state", "data-no-power-state");
}
if (selfTest === "--self-test-p3-hoard-dominance") {
  for (const chapter of p3) for (const suffix of ["ACTION_A", "ACTION_B"]) {
    const powered = event(chapter, suffix).choices[0];
    powered.effects = powered.effects.filter((item) => !(item.op === "add_stat" && item.target === "p3.power_margin"));
  }
}
if (selfTest === "--self-test-p2-free-witness") {
  const target = choiceById(event(p2[0], "ROUTE"), "ch06_route_witness");
  target.effects = target.effects.filter((item) => !(item.op === "add_stat" && item.target === "queue_pressure"));
}
if (selfTest === "--self-test-no-p2-broker-climax") {
  event(p2[4], "BOSS").choices = event(p2[4], "BOSS").choices.filter((item) => item.choice_id !== "ch10_boss_broker");
}
if (selfTest === "--self-test-p3-route-bleed") {
  choiceById(event(p3[0], "ROUTE"), "ch11_route_audit").effects.push({ op: "add_stat", target: "queue_pressure", value: 1 });
}
if (selfTest === "--self-test-no-p3-reveal-climax") {
  event(p3[4], "BOSS").choices = event(p3[4], "BOSS").choices.filter((item) => item.choice_id !== "ch15_boss_reveal");
}

const p2States = [
  { id: "low", stats: { flood_pressure: 0, queue_pressure: 0, pursuit_meter: 0, stamp_auth: 0 }, field_actions_remaining: 2, flags: {} },
  { id: "pressured", stats: { flood_pressure: 12, queue_pressure: 16, pursuit_meter: 10, stamp_auth: 0 }, field_actions_remaining: 2, flags: {} },
  { id: "certified", stats: { flood_pressure: 12, queue_pressure: 16, pursuit_meter: 10, stamp_auth: 12 }, field_actions_remaining: 2, flags: {} },
  { id: "handoff-neutral", stats: { flood_pressure: 0, queue_pressure: 0, pursuit_meter: 0, stamp_auth: 0 }, field_actions_remaining: 2, flags: { "campaign.handoff.applied": true } }
];
const p3States = [
  { id: "blackout", stats: { power_router: 0, "p3.power_margin": 0, "p3.sacrifice_load": 4 }, field_actions_remaining: 2, flags: {} },
  { id: "strained", stats: { power_router: 1, "p3.power_margin": 1, "p3.sacrifice_load": 2 }, field_actions_remaining: 2, flags: {} },
  { id: "stable", stats: { power_router: 3, "p3.power_margin": 3, "p3.sacrifice_load": 0 }, field_actions_remaining: 2, flags: {} },
  { id: "handoff-low-queue", stats: { power_router: 0, queue_pressure: 2, "p3.power_margin": 0, "p3.sacrifice_load": 0 }, field_actions_remaining: 2, flags: { "campaign.handoff.applied": true } },
  { id: "handoff-high-queue", stats: { power_router: 0, queue_pressure: 14, "p3.power_margin": 0, "p3.sacrifice_load": 0 }, field_actions_remaining: 2, flags: { "campaign.handoff.applied": true } }
];

const p2DeadEnds = deadEnds(p2, ["ENTRY", "ROUTE", "ACTION_A", "ACTION_B", "PREP", "BOSS"], p2States);
const p3DeadEnds = deadEnds(p3, ["ENTRY", "ACTION_A", "ACTION_B", "PREP", "BOSS"], p3States);
const p3Economy = p3.map((chapter) => ({
  chapter_id: chapter.chapter_id,
  early_spend: runP3EconomyPlan(chapter, "early"),
  climax_hoard: runP3EconomyPlan(chapter, "climax")
}));

const p2ConditionText = p2.flatMap((chapter) => chapter.events.flatMap((entry) => entry.choices.flatMap((choice) => choice.conditions ?? []))).join("\n");
const p3ConditionText = p3.flatMap((chapter) => chapter.events.flatMap((entry) => entry.choices.flatMap((choice) => choice.conditions ?? []))).join("\n");
const p3LegacyEffects = p3.flatMap((chapter) => chapter.events.flatMap((entry) => [
  ...(entry.on_enter_effects ?? []),
  ...(entry.on_complete_effects ?? []),
  ...entry.choices.flatMap((choice) => choice.effects ?? [])
])).filter((entry) => entry.target === "sacrifice_load" || (entry.op === "add_stat" && entry.target === "power_router"));

const p2Checks = [
  { id: "P2-RULE-001", pass: Boolean(pack.stats_registry.flood_pressure), detail: "flood_pressure is registered" },
  { id: "P2-RULE-002", pass: p2.every((chapter) => effect({ effects: event(chapter, "ENTRY")?.on_enter_effects ?? [] }, "add_stat", "flood_pressure")), detail: "each chapter raises flood pressure on entry" },
  { id: "P2-RULE-003", pass: ["flood_pressure", "queue_pressure", "pursuit_meter", "stamp_auth"].every((key) => p2ConditionText.includes(key)), detail: "all four P2 states constrain choices" },
  { id: "P2-RULE-004", pass: p2.every((chapter) => ["ACTION_A", "ACTION_B"].every((suffix) => event(chapter, suffix).choices.every((choice) => effect(choice, "consume_slot", "field_actions_remaining")))), detail: "all field actions consume the real runtime budget" },
  { id: "P2-RULE-005", pass: p2.every((chapter) => ["ACTION_A", "ACTION_B", "PREP", "BOSS"].every((suffix) => { const choices = event(chapter, suffix).choices; return choices.some((choice) => conditionsMention(choice, p2StatePattern)) && choices.some((choice) => !conditionsMention(choice, p2StatePattern)); })), detail: "every pressure gate has a fallback" },
  { id: "P2-RULE-006", pass: p2.every((chapter) => chapter.ui_profile.special_widgets.includes("flood_pressure") && chapter.events.some((entry) => entry.presentation.widget_overrides.includes("flood_pressure"))), detail: "flood pressure is visible in every chapter" },
  { id: "P2-RULE-007", pass: p2DeadEnds.length === 0, detail: `representative dead ends=${p2DeadEnds.length}` },
  { id: "P2-RULE-008", pass: p2.every((chapter) => event(chapter, "BOSS").choices.every((choice) => typeof choice.preview === "string" && choice.preview.length >= 24)), detail: "boss choices expose distinct consequences" },
  { id: "P2-RULE-009", pass: event(p2[0], "ENTRY").choices.some((choice) => choice.choice_id === "ch06_entry_handoff_neutral") && event(p2[4], "ENTRY").choices.some((choice) => choice.choice_id === "ch10_entry_unprepared"), detail: "neutral handoff and unprepared CH10 entry remain playable with explicit costs" },
  { id: "P2-RULE-010", pass: p2.every((chapter) => p2States.every((state) => ["official", "broker"].every((family) => event(chapter, "ROUTE").choices.some((choice) => choice.choice_id.includes(`_route_${family}`) && choiceAvailable(choice, state))))), detail: "pressure never coerces the player into the witness ideology" },
  { id: "P2-RULE-011", pass: (() => { const target = choiceById(event(p2[0], "ROUTE"), "ch06_route_witness"); return effect(target, "add_stat", "queue_pressure") && target.cost_label.includes("대기열 압력"); })(), detail: "CH06 witness documentation immediately pays a visible queue-pressure cost" },
  { id: "P2-RULE-012", pass: (() => { const target = choiceById(event(p2[4], "BOSS"), "ch10_boss_broker"); return target?.conditions?.includes("route.current=broker_lane") && effect(target, "add_stat", "broker_lane") && effect(target, "add_stat", "pursuit_meter"); })(), detail: "CH10 broker investment receives a route-specific climax payoff and pursuit cost" }
];

const p3Checks = [
  { id: "P3-RULE-001", pass: p3.every((chapter) => (event(chapter, "ENTRY").on_enter_effects ?? []).some((item) => item.op === "set_value" && item.target === "power_router" && Number(item.value) >= 2)), detail: "each chapter starts with an explicit power budget" },
  { id: "P3-RULE-002", pass: p3.every((chapter) => ["ACTION_A", "ACTION_B"].every((suffix) => event(chapter, suffix).choices.every((choice) => effect(choice, "consume_slot", "field_actions_remaining")))), detail: "all field actions consume the real runtime budget" },
  { id: "P3-RULE-003", pass: p3.every((chapter) => ["ACTION_A", "ACTION_B", "PREP", "BOSS"].every((suffix) => { const [powered, fallback] = event(chapter, suffix).choices; return conditionsMention(powered, p3StatePattern) && effect(powered, "sub_stat", "power_router") && !conditionsMention(fallback, p3StatePattern) && effect(fallback, "add_stat", "p3.sacrifice_load"); })), detail: "powered choice drains power and blackout fallback records sacrifice" },
  { id: "P3-RULE-004", pass: p3ConditionText.includes("power_router"), detail: "power state constrains live choices" },
  { id: "P3-RULE-005", pass: p3LegacyEffects.length === 0, detail: `legacy unconsumed effects=${p3LegacyEffects.length}` },
  { id: "P3-RULE-006", pass: p3DeadEnds.length === 0, detail: `representative dead ends=${p3DeadEnds.length}` },
  { id: "P3-RULE-007", pass: appSource.includes('data-power-state={powerState}') && cssSource.includes('[data-power-state="critical"]'), detail: "live P3 blackout has a visible sensory state" },
  { id: "P3-RULE-008", pass: appSource.includes('return Number(runtime.stats.power_router ?? 0)') && appSource.includes('case "power_margin"'), detail: "current power and cumulative margin are displayed separately" },
  { id: "P3-RULE-009", pass: p3.every((chapter) => ["ACTION_A", "ACTION_B", "PREP", "BOSS"].every((suffix) => effect(event(chapter, suffix).choices[0], "add_stat", "p3.power_margin"))), detail: "every powered spend earns equal cumulative power-margin credit" },
  { id: "P3-RULE-010", pass: p3Economy.every((entry) => entry.early_spend.margin >= entry.climax_hoard.margin && entry.early_spend.sacrifice <= entry.climax_hoard.sacrifice), detail: "hoarding power until prep/boss is not a dominant economy" },
  { id: "P3-RULE-011", pass: (() => { const choices = event(p3[0], "ENTRY").choices; const inherited = choices.filter((choice) => !choice.choice_id.endsWith("_standalone")); const standalone = choices.find((choice) => choice.choice_id.endsWith("_standalone")); return inherited.every((choice) => choice.conditions.includes("flag:campaign.handoff.applied")) && standalone?.conditions.includes("!flag:campaign.handoff.applied") && inherited.flatMap((choice) => choice.conditions).some((condition) => condition.includes("queue_pressure")); })(), detail: "CH10 queue pressure changes CH11 handoff routes without contaminating standalone start" },
  { id: "P3-RULE-012", pass: event(p3[0], "ROUTE").choices.every((target) => !(target.effects ?? []).some((item) => item.target === "queue_pressure")), detail: "CH11 reads inherited P2 pressure at handoff but does not continue mutating the P2 queue economy" },
  { id: "P3-RULE-013", pass: (() => { const target = choiceById(event(p3[4], "BOSS"), "ch15_boss_reveal"); const required = ["route.current=evidence_lane", "p3.public_evidence>=2", "p3.power_margin>=2", "power_router>=1"]; return required.every((condition) => target?.conditions?.includes(condition)) && effect(target, "sub_stat", "power_router") && effect(target, "add_stat", "p3.sacrifice_load") && effect(target, "set_flag", "flag:p3.archive_revealed"); })(), detail: "CH15 exposes a reachable evidence-and-power climax payoff with an authored sacrifice cost" }
];

const sharedChecks = [
  { id: "RULE-UI-001", pass: appSource.includes("canSelectChoice(event.event_id") && appSource.includes("choice.condition_hint") && appSource.includes("choice-lock-reason"), detail: "unavailable choices are disabled with an authored reason" },
  { id: "RULE-UI-002", pass: cssSource.includes(".choice-card:disabled") && cssSource.includes(".choice-lock-reason"), detail: "locked state is visually distinct" }
];

const checks = [...p2Checks, ...p3Checks, ...sharedChecks];
const report = {
  schema: "donggrol.part2_3.gameplay_rules_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((check) => check.pass),
  status: checks.every((check) => check.pass) ? "automatic_gameplay_rules_passed_human_playtest_pending" : "gameplay_rule_failure",
  checks,
  representative_state_tests: { p2_dead_ends: p2DeadEnds, p3_dead_ends: p3DeadEnds, p3_economy: p3Economy },
  human_agency_proven: false,
  release_go_allowed: false,
  pending_manual_evidence: ["blind playtest", "fairness", "human audio listening", "physical mobile/Toss", "release evidence"]
};

if (selfTest) {
  if (report.pass) {
    console.error(`[part2-3-gameplay] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part2-3-gameplay] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const markdown = [
  "# Part 2-3 Gameplay Rules Audit",
  "",
  `- pass: ${report.pass}`,
  `- status: ${report.status}`,
  "- human agency proven: false",
  "- release GO allowed: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
].join("\n");
fs.writeFileSync(outMarkdown, markdown, "utf8");
console.log(`[part2-3-gameplay] pass=${report.pass} checks=${checks.filter((check) => check.pass).length}/${checks.length}`);
if (!report.pass) process.exit(1);
