#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(ROOT, relative), "utf8"));
const chapters = [1, 2, 3, 4, 5].map((number) =>
  readJson(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`),
);
const runtime = readJson("public/runtime-content/game-content-pack.json");
const npcRegistry = readJson("private/content/data/npc.registry.json");

const staticResources = [
  ["reputation.pangyo_survivors", /판교(?: 생존자)? 평판/gu],
  ["reputation.munjeong_logistics", /문정(?: 물류)? 평판/gu],
  ["reputation.record_bureau", /기록국 평판/gu],
  ["reputation.jamsil_upper", /잠실 상층 평판/gu],
  ["reputation.jamsil_lower", /잠실 아래층 평판/gu],
  ["reputation.under_market", /(?:지하시장|암시장) 평판/gu],
  ["route.underworld_score", /뒷길 점수/gu],
  ["route.compassion_score", /연민 점수/gu],
  ["route.control_score", /질서 점수/gu],
  ["route.truth_score", /진실(?: 점수)?/gu],
  ["route.strain", /(?:누적 부담|경로 부담|긴장)/gu],
  ["carry_weight", /적재 무게/gu],
  ["contamination", /오염/gu],
  ["injury", /부상/gu],
  ["noise", /(?:소음|소리)/gu],
];

const npcResources = (npcRegistry.npcs ?? [])
  .filter((npc) => npc.npc_id && (npc.display_name || npc.name))
  .map((npc) => [
    `trust.${npc.npc_id}`,
    new RegExp(`${escapeRegExp(npc.display_name || npc.name)} 신뢰`, "gu"),
  ]);
const resources = [...staticResources, ...npcResources];

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function effectAmounts(choice) {
  const amounts = new Map();
  for (const effect of choice.effects ?? []) {
    if (typeof effect.value !== "number") continue;
    const target = String(effect.target ?? "");
    amounts.set(target, (amounts.get(target) ?? 0) + effect.value);
  }
  return amounts;
}

function numericClaims(text) {
  const source = String(text ?? "");
  const claims = [];
  for (const [target, regex] of resources) {
    regex.lastIndex = 0;
    for (const match of source.matchAll(regex)) {
      const tail = source.slice(match.index + match[0].length, match.index + match[0].length + 18);
      const numberMatch = tail.match(/^\s*(?:은|는|이|가|을|를)?\s*([+-]?\d+)/u);
      if (!numberMatch) continue;
      claims.push({ target, token: match[0], amount: Number(numberMatch[1]) });
    }
  }
  return claims;
}

function compareText({ chapterId, eventId, choice, field, text, origin }) {
  const actual = effectAmounts(choice);
  return numericClaims(text).flatMap((claim) => {
    const value = actual.get(claim.target);
    if (typeof value !== "number") {
      return [{ chapter_id: chapterId, event_id: eventId, choice_id: choice.choice_id, origin, field, text, ...claim, actual: null, reason: "missing_effect" }];
    }
    if (Math.abs(value) !== Math.abs(claim.amount)) {
      return [{ chapter_id: chapterId, event_id: eventId, choice_id: choice.choice_id, origin, field, text, ...claim, actual: value, reason: "wrong_amount" }];
    }
    return [];
  });
}

function audit(chapterInput = chapters, runtimeInput = runtime) {
  const mismatches = [];
  let actionableChoices = 0;
  let checkedClaims = 0;
  for (const chapter of chapterInput) {
    const runtimeChapter = runtimeInput.chapters?.[chapter.chapter_id];
    const runtimeEvents = new Map((runtimeChapter?.events ?? []).map((event) => [event.event_id, event]));
    const events = new Map((chapter.events ?? []).map((event) => [event.event_id, event]));
    for (const event of chapter.events ?? []) {
      if (event.event_type === "outcome") continue;
      for (const choice of event.choices ?? []) {
        actionableChoices += 1;
        for (const field of ["preview", "gain_label", "cost_label"]) {
          const text = choice[field];
          checkedClaims += numericClaims(text).length;
          mismatches.push(...compareText({ chapterId: chapter.chapter_id, eventId: event.event_id, choice, field, text, origin: "choice" }));
        }
        const outcome = events.get(choice.next_event_id);
        if (outcome?.event_type === "outcome") {
          const outcomeFields = [
            ["summary", outcome.text?.summary],
            ...((outcome.text?.body ?? []).map((line, index) => [`body[${index}]`, line])),
          ];
          for (const [field, text] of outcomeFields) {
            checkedClaims += numericClaims(text).length;
            mismatches.push(...compareText({ chapterId: chapter.chapter_id, eventId: event.event_id, choice, field, text, origin: outcome.event_id }));
          }
        }
        const runtimeEvent = runtimeEvents.get(event.event_id);
        const runtimeChoice = runtimeEvent?.choices?.find((entry) => entry.choice_id === choice.choice_id);
        if (!runtimeChoice || JSON.stringify(runtimeChoice) !== JSON.stringify(choice)) {
          mismatches.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, choice_id: choice.choice_id, origin: "runtime", field: "choice", reason: "source_runtime_drift" });
        }
      }
    }
  }
  return { actionableChoices, checkedClaims, mismatches };
}

const mode = process.argv[2] ?? "--audit";
let source = chapters;
let runtimeInput = runtime;
let expectedReason = null;
if (mode === "--self-test-wrong-amount") {
  source = structuredClone(chapters);
  source[4].events.find((event) => event.event_id === "EV_CH05_DATA_ACCESS")
    .choices.find((choice) => choice.choice_id === "ch05_data_record").cost_label = "진실 점수 -99";
  expectedReason = "wrong_amount";
} else if (mode === "--self-test-missing-effect") {
  source = structuredClone(chapters);
  const choice = source[4].events.find((event) => event.event_id === "EV_CH05_DATA_ACCESS")
    .choices.find((entry) => entry.choice_id === "ch05_data_broadcast");
  choice.effects = choice.effects.filter((effect) => effect.target !== "noise");
  expectedReason = "missing_effect";
} else if (mode === "--self-test-runtime-drift") {
  runtimeInput = structuredClone(runtime);
  runtimeInput.chapters.CH05.events.find((event) => event.event_id === "EV_CH05_DATA_ACCESS")
    .choices.find((choice) => choice.choice_id === "ch05_data_record").cost_label = "진실 점수 -99";
  expectedReason = "source_runtime_drift";
} else if (!new Set(["--audit", "--list"]).has(mode)) {
  throw new Error(`unknown_mode:${mode}`);
}

const result = audit(source, runtimeInput);
if (expectedReason) {
  if (!result.mismatches.some((row) => row.reason === expectedReason)) throw new Error(`negative_fixture_not_rejected:${mode}`);
  console.log(`[P1 choice effect amounts] PASS negative=${mode}`);
} else {
  console.log(JSON.stringify({
    schema: "donggrol.part1_choice_effect_amount_audit.v1",
    pass: result.mismatches.length === 0,
    actionable_choices: result.actionableChoices,
    checked_numeric_claims: result.checkedClaims,
    mismatch_count: result.mismatches.length,
    mismatches: mode === "--list" ? result.mismatches : result.mismatches.slice(0, 30),
  }, null, 2));
  if (result.mismatches.length) process.exitCode = 1;
}
