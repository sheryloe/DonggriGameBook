#!/usr/bin/env node
/**
 * Is a deadline actually reachable?
 *
 * Deadlines are declared as hours after the chapter is entered, but the numbers
 * were never checked against how long the chapter takes. Measuring the shortest
 * route to each boss showed every chapter losing at least one quest — CH02 two —
 * on a run that took no detours at all. That is not tension, it is a scripted
 * loss, and two failures force the ashen escape regardless of anything else.
 *
 * This walks the same weighted graph the boss-distance audit uses and reports,
 * for every quest, the earliest in-game hour its completion event can be reached.
 * A deadline has to sit above that with room to spare, or the quest is decorative.
 *
 * r276: the graph above cannot see that some completion events are missing from their own place's
 * list. Arriving there opens nothing; only a card or scene that chains into the event does (CH05
 * relay: one lobby card, or the scene in the isolation lab). The quest hours now come from the chain
 * solver, which walks by eventRunner's own rules (forced scenes, travel targets, fights won in an
 * hour), and such a quest is also reported once per opener: the shortest number holds only for the
 * player who takes that one card. The graph is kept for the boss reference.
 *
 * Usage:
 *   node scripts/audit-part1-deadline-reach.mjs
 *   node scripts/audit-part1-deadline-reach.mjs --suggest   # proposed table
 */

import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { solve } from "../tools/p1-lanes/measure/quest_chain_solver.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_DIR = join(ROOT, "private", "content", "data", "chapters");
const SURVIVAL = join(ROOT, "apps", "part1", "src", "utils", "survival.ts");

/** `eventRunner.choiceTimeCost`: an hour a choice, two if it grants loot, plus
 *  an hour to resolve a fight. */
function eventHours(event) {
  const grantsLoot = [...(event?.choices ?? []).flatMap((c) => c.effects ?? []), ...(event?.on_complete_effects ?? [])]
    .some((effect) => effect.op === "grant_loot_table");
  const fight = event?.combat || event?.event_type === "combat" || event?.event_type === "boss" ? 1 : 0;
  return (grantsLoot ? 2 : 1) + fight;
}

/** Earliest in-game hour at which each event can be reached, from chapter entry. */
export function earliestHours(chapter) {
  const byId = new Map(chapter.events.map((e) => [e.event_id, e]));
  const nodeById = new Map(chapter.nodes.map((n) => [n.node_id, n]));

  const next = new Map();
  const edge = (from, to, cost) => {
    if (!byId.has(to) || from === to) return;
    if (!next.has(from)) next.set(from, []);
    next.get(from).push({ to, cost });
  };

  for (const event of chapter.events) {
    for (const choice of event.choices ?? []) {
      if (choice.next_event_id) edge(event.event_id, choice.next_event_id, eventHours(event));
    }
    const ends = !(event.choices ?? []).some((c) => byId.has(c.next_event_id ?? ""));
    if (!ends) continue;
    const node = nodeById.get(event.node_id);
    const reachable = [
      { node, travel: 0 },
      ...(node?.connections ?? []).map((l) => ({ node: nodeById.get(l.to), travel: Number(l.cost?.time ?? 0) })),
    ];
    for (const { node: target, travel } of reachable) {
      let hours = travel + eventHours(event);
      for (const id of target?.event_ids ?? []) {
        edge(event.event_id, id, hours);
        hours += eventHours(byId.get(id));
      }
    }
  }

  const dist = new Map();
  let clock = 0;
  for (const id of nodeById.get(chapter.entry_node_id)?.event_ids ?? []) {
    clock += eventHours(byId.get(id));
    dist.set(id, clock);
  }

  const visited = new Set();
  for (;;) {
    let at = null;
    let best = Infinity;
    for (const [id, d] of dist) {
      if (visited.has(id) || d >= best) continue;
      at = id; best = d;
    }
    if (at === null) break;
    visited.add(at);
    for (const { to, cost } of next.get(at) ?? []) {
      if (best + cost >= (dist.get(to) ?? Infinity)) continue;
      dist.set(to, best + cost);
    }
  }
  return dist;
}

export function readQuests() {
  const source = readFileSync(SURVIVAL, "utf8");
  return [...source.matchAll(
    /questId:\s*"([^"]+)",\s*\n\s*label:\s*"([^"]+)",\s*\n\s*chapterId:\s*"([^"]+)",\s*\n\s*completionEventId:\s*"([^"]+)",\s*\n\s*hoursAfterChapterEntry:\s*(\d+)/gu,
  )].map(([, questId, label, chapterId, completionEventId, hours]) => ({
    questId, label, chapterId, completionEventId, hours: Number(hours),
  }));
}

/** The scenes that lead into a completion event its own place does not list, result scenes followed back to the card. Empty: walking in opens it. */
export function chainOpeners(chapter, eventId) {
  const target = chapter.events.find((e) => e.event_id === eventId);
  if (!target || (chapter.nodes.find((n) => n.node_id === target.node_id)?.event_ids ?? []).includes(eventId)) return [];
  const openers = new Set();
  const seen = new Set([eventId]);
  const back = (id) => {
    for (const event of chapter.events) {
      const leads = (event.choices ?? []).length ? event.choices.some((c) => (c.next_event_id ?? event.next_event_id) === id) : event.next_event_id === id;
      if (!leads || seen.has(event.event_id)) continue;
      if (event.event_type === "outcome") { seen.add(event.event_id); back(event.event_id); } else openers.add(event.event_id);
    }
  };
  back(eventId);
  return [...openers];
}

/** Least hours until the event opens, by the engine's rules, from the chapter entry. `shut`: scenes whose cards into it are left out. null: no way. */
export function leastHours(chapter, eventId, shut = []) {
  const leadsIn = (id, seen = new Set()) => {
    if (id === eventId) return true;
    const event = chapter.events.find((e) => e.event_id === id);
    if (event?.event_type !== "outcome" || seen.has(id)) return false;
    seen.add(id);
    return [event.next_event_id, ...(event.choices ?? []).map((c) => c.next_event_id)].some((next) => next && leadsIn(next, seen));
  };
  const cut = shut.length === 0 ? chapter : { ...chapter, events: chapter.events.map((event) => !shut.includes(event.event_id) ? event : {
    ...event, next_event_id: leadsIn(event.next_event_id) ? null : event.next_event_id,
    choices: (event.choices ?? []).filter((c) => !leadsIn(c.next_event_id ?? event.next_event_id)),
  }) };
  return solve(cut, { target: eventId, deadline: 40, cap: 400_000 }).minT;
}

/** Per opener, least hours when the other openers are not used, soonest first. */
export function openerHours(chapter, eventId) {
  const openers = chainOpeners(chapter, eventId);
  return openers.map((id) => ({
    eventId: id, nodeId: chapter.events.find((e) => e.event_id === id)?.node_id, hours: leastHours(chapter, eventId, openers.filter((other) => other !== id)),
  })).sort((a, b) => (a.hours ?? Infinity) - (b.hours ?? Infinity));
}

export function readReach() {
  const reach = new Map();
  const quests = readQuests();
  for (let n = 1; n <= 5; n += 1) {
    const id = `ch${String(n).padStart(2, "0")}`;
    const chapter = JSON.parse(readFileSync(join(CHAPTER_DIR, `${id}.json`), "utf8"));
    const dist = earliestHours(chapter);
    for (const quest of quests.filter((q) => q.chapterId === chapter.chapter_id)) {
      const hours = leastHours(chapter, quest.completionEventId);
      if (hours === null) dist.delete(quest.completionEventId); else dist.set(quest.completionEventId, hours);
    }
    reach.set(chapter.chapter_id, { dist, boss: chapter.boss_event_id, chapter });
  }
  return reach;
}

/**
 * The margin is what makes the deadline a decision rather than a formality: it
 * is how many extra screens of side content a player can afford before the quest
 * slips. Four hours is roughly four optional beats.
 */
export const MARGIN = 4;

/** Above this much slack the deadline stops applying any pressure at all.
 * 2026-10-28 (user decision, row 44): 12 -> 20 hours. The CH03 rescue is 13 h from the chapter entry on the shortest route, but nine natural runs took 30-37 h and failed it every time;
 * 33 h (20 h of slack) leaves it a real deadline (79% of the chapter) while a first run can still make it. */
// 2026-10-29 (user decision, row 44 option B, r187): 20 -> 26 hours. The CH03 rescue event moved from the skybridge (JS-07) to the upper lounge (JS-06), so its shortest reach fell from 13 h to 7 h while the deadline stays 33 h (26 h of slack); the elevator shortcut that skipped the lounge no longer defines the minimum.
export const MAX_SLACK = 26;

// Importable: the deadline test asserts against the same measurement, so the
// report only runs when this file is the entry point.
if (resolve(process.argv[1] ?? "") !== fileURLToPath(import.meta.url)) {
  // imported as a library
} else {
  report();
}

function report() {
const quests = readQuests();
const reach = readReach();

console.log("quest              최단 도달  현재 기한  판정        제안");
const suggestions = [];
for (const q of quests) {
  const info = reach.get(q.chapterId);
  const earliest = info?.dist.get(q.completionEventId);
  if (earliest === undefined) {
    console.log(`  ${q.questId.padEnd(18)}${"도달 불가".padStart(9)}  ${String(`${q.hours}h`).padStart(8)}  완료 이벤트에 닿을 수 없다`);
    continue;
  }
  const suggested = earliest + MARGIN;
  const verdict = q.hours < earliest ? "구조적 실패" : q.hours < suggested ? "여유 없음" : "여유 있음";
  suggestions.push({ ...q, earliest, suggested });
  console.log(
    `  ${q.questId.padEnd(18)}${String(`${earliest}h`).padStart(9)}  ${String(`${q.hours}h`).padStart(8)}  ${verdict.padEnd(12)}${suggested}h`,
  );
  for (const opener of openerHours(info.chapter, q.completionEventId)) {
    console.log(`      이어져야 열림 · ${opener.eventId} (${opener.nodeId}): ${opener.hours === null ? "닿지 않음" : `최단 ${opener.hours}h, 기한까지 ${q.hours - opener.hours}h`}`);
  }
}

console.log("\n보스 도달 시각 (참고)");
for (const [chapterId, info] of reach) {
  console.log(`  ${chapterId}  ${info.dist.get(info.boss) ?? "?"}h`);
}

if (process.argv.includes("--suggest")) {
  console.log("\n제안 테이블 (hoursAfterChapterEntry)");
  for (const s of suggestions) console.log(`  ${s.questId}: ${s.hours} → ${s.suggested}`);
}
}
