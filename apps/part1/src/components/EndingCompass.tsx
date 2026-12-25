import React, { useEffect, useState, useSyncExternalStore } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { checkConditions, describeConditions } from "../engine/conditions";
import { useGameStore } from "../store/gameStore";
import { shouldApplyEffect } from "../engine/effectConditions";
import type { Choice, Effect, GameState } from "../types/game";
import { findReachableMapPath } from "../utils/chapterMapLayout";
import { routeAxisLabel, routeValueLabel, withDirectionParticle, withObjectParticle, withSubjectParticle, withTopicParticle } from "../utils/koreanLabels";
import { resolvePart1EndingRule } from "@donggrol/app-runtime/ending-resolver";
import type { EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";
import { expiredDeadlineEventRoute } from "../utils/deadlineEventPolicy";
import { canAffordChoiceItemCosts } from "../utils/itemSemantics";
import { readRouteGoal, subscribeRouteGoal, writeRouteGoal } from "../utils/runClock";

// Gamer review 17/27/95: between chapters, show which way the record is leaning — the route axes the player has set and,
// for each of the five endings, how many of its conditions already hold. r269: the ending a forecast or the ending screen points to carries its title (endingNameFor with the record);
// every other ending is named as r157 approved — its title once this browser has seen it, else its route words and one scene line.
const SEEN_KEY = "donggri-part1-endings-seen-v1";
const AXES = ["route.truth", "route.control", "route.compassion", "route.underworld"] as const;

// r157 (2026-10-27, user-approved wording): an unseen ending shows one scene line under its route words (no title, no result, no condition).
// r269 (check M3, Fable check recommendation B): r268 had put every title on screen. One exception to r157 stays — the ending the forecast points to (briefing line, map strip lead row,
// card line, and on a card the ending it would turn the forecast to) is named with its title, so the card, the map and the ending screen read as one ending.
// The gallery, the other compass rows, the 「다른 결말 N곳」 line and the map's 「방금」 line are r157 again (title only once this browser has seen the ending).
// r161: the final ending screen's gallery (retrospective view) shows it for the endings not seen yet too (rescore r159 defect 5).
// Scorecard row 17: the unseen cards carried only the direction words.
export const ENDING_SCENE_HINT: Readonly<Record<string, string>> = {
  P1_END_MIRROR_WITNESS: "꺼진 중계실에서 두 사람이 같은 페이지를 펴 보는 장면",
  P1_END_SIGNAL_KEEPERS: "잠긴 회선 앞에서 열쇠를 누가 쥘지 따지는 장면",
  P1_END_SMUGGLER_TIDE: "장부에 적힌 빚을 말없이 세어 보는 장면",
  P1_END_CONTROLLED_PASSAGE: "문 앞에 남은 이름을 따로 적어 내려가는 장면",
  P1_END_ASHEN_ESCAPE: "젖어 번진 이름을 소리 내어 다시 읽는 장면",
};

function seenEndings(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

/** Conditions that only the final chapter can settle (its own flags) are shown as pending, not as misses. */
function isFinalChapterOnly(condition: string): boolean {
  return /ch05_/u.test(condition);
}

/** Flag names a condition reads (「flag:a」「!flag:a」, alternatives 「x|y」 give each part's flag). */
function conditionFlagNames(condition: string): string[] {
  return condition.split("|").map((part) => /^!?flag:(.+)$/u.exec(part.trim())?.[1]).filter((name): name is string => Boolean(name));
}

/** r215 (F1): a chapter 5 flag condition stays pending (not counted) until the event that decides that flag has been passed; after that it counts like any other condition. */
function isUndecidedFinalChapter(condition: string, settledFlags?: ReadonlySet<string>): boolean {
  if (!isFinalChapterOnly(condition)) return false;
  const names = conditionFlagNames(condition);
  return !(settledFlags && names.length > 0 && names.every((name) => settledFlags.has(name)));
}

type EffectLike = { op?: string; target?: unknown; value?: unknown; meta?: Record<string, unknown> };
type ChoiceLike = { choice_id: string; effects?: ReadonlyArray<EffectLike> };
export type ChapterEventLike = { event_id: string; node_id?: string | null; repeatable?: boolean; choices?: ReadonlyArray<ChoiceLike>; on_enter_effects?: ReadonlyArray<EffectLike>; on_complete_effects?: ReadonlyArray<EffectLike> };

const flagNameOf = (target: unknown): string => String(target ?? "").replace(/^flag:/u, "");
const flagWriteOps = new Set(["set_flag", "clear_flag", "unlock_node", "unlock_route"]);
const eventEffects = (event: ChapterEventLike): EffectLike[] => [...(event.on_enter_effects ?? []), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? []), ...(event.on_complete_effects ?? [])];

/** r215 (F1): the chapter 5 flags (named by the ending rules) whose deciding event has been passed — or that are already set, or that no event of the chapter writes.
 *  r269 review: with `place` (the chapter's map and where the player stands), an event whose place no road leads to any more is decided too. At 하부 비상벙커 (no way out) with the rescue scene skipped, the forecast
 *  kept 「김아라 생존」 open and named 「신호 수호자」 up to the ending screen of 「통제된 통로」. A locked road counts as open here, so only a place that is out of reach for good is closed. */
export function settledFinalChapterFlags(matrix: readonly EndingMatrixRule[] | null | undefined, events: readonly ChapterEventLike[] | null | undefined, completedEvents: readonly string[], flags: Record<string, boolean>, place?: { nodes: Parameters<typeof findReachableMapPath>[0]; nodeId: string | null | undefined }): Set<string> {
  const settled = new Set<string>();
  const done = new Set(completedEvents);
  const outOfReach = (event: ChapterEventLike) => Boolean(place && event.node_id && place.nodes.some((node) => node.node_id === place.nodeId) && findReachableMapPath(place.nodes, place.nodeId!, event.node_id, () => true).length === 0);
  const names = new Set((matrix ?? []).flatMap((rule) => (rule.conditions ?? []).map((condition: unknown) => String(condition)).filter(isFinalChapterOnly).flatMap(conditionFlagNames)));
  for (const name of names) {
    const setters = (events ?? []).filter((event) => eventEffects(event).some((effect) => flagWriteOps.has(String(effect.op)) && flagNameOf(effect.target) === name));
    if (flags[name] || setters.every((event) => done.has(event.event_id) || outOfReach(event))) settled.add(name);
  }
  return settled;
}

/** r215 (F2): flags another card of the same event sets while this card does not. The event is not repeatable, so choosing this card closes them for good. */
export function choiceClosedFlags(event: ChapterEventLike, choice: ChoiceLike, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown): Set<string> {
  const closed = new Set<string>();
  if (event.repeatable) return closed;
  const state = { stats, flags, inventory } as unknown as Pick<GameState, "stats" | "flags" | "inventory">;
  const setsTrue = (effect: EffectLike) => effect.op === "set_flag" && (effect.value === undefined ? true : Boolean(effect.value)) && shouldApplyEffect(effect as Effect, state);
  const own = new Set([...(choice.effects ?? []), ...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])].filter(setsTrue).map((effect) => flagNameOf(effect.target)));
  for (const sibling of event.choices ?? []) {
    if (sibling.choice_id === choice.choice_id) continue;
    for (const effect of sibling.effects ?? []) {
      const name = flagNameOf(effect.target);
      if (setsTrue(effect) && !own.has(name)) closed.add(name);
    }
  }
  return closed;
}

// Gamer review 17: the dots said how close each ending was, not what was missing. Each unmet condition now reads as the
// route value it needs next to the value the record holds now, so "how do I reach a different ending" has an answer.
const CONDITION_HINTS: Record<string, string> = {
  "flag:part1_evidence_bundle_complete": "증거 묶음 완성",
  "flag:part1_hidden_evidence_ch05": "숨은 증거 회수",
  "campaign.P1.axis.record>=3": "기록 3건 이상",
  "flag:ch05_kim_ara_alive": "김아라 생존",
  "!flag:ch05_kim_ara_alive": "김아라를 잃음",
};

// r88-r89 shadowed the value word with the raw stat, so the screen printed "(lock 통제 유지)" — keep the stat in `raw`.
function conditionHint(condition: string, stats: Record<string, unknown>): string {
  const alternatives = condition.split("|");
  if (alternatives.length > 1) return alternatives.map((part) => conditionHint(part, stats)).join(" 또는 ");
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) {
    const raw = stats[routeValue[1]];
    return `${routeAxisLabel(routeValue[1]) ?? "경로"} 「${routeValueLabel(routeValue[2])}」 (${raw == null || raw === "" ? "아직 고른 적 없음" : `지금 「${routeValueLabel(raw)}」`})`;
  }
  const strain = /^route\.strain>=(\d+)$/u.exec(condition);
  if (strain) return `누적 부담 ${strain[1]} 이상 (지금 ${Number(stats["route.strain"] ?? 0)})`;
  return CONDITION_HINTS[condition] ?? "숨은 조건";
}

/** r261: on the ending screen the run is over, so an unmet condition reads as what happened instead of 「경로 → 값 (이번 기록 값)」. */
const MISS_STORY: Record<string, string> = {
  "flag:part1_evidence_bundle_complete": "증거 묶음을 완성하지 못했습니다",
  "flag:part1_hidden_evidence_ch05": "숨은 증거를 회수하지 못했습니다",
  "flag:ch05_kim_ara_alive": "김아라를 구하지 못했습니다",
  "!flag:ch05_kim_ara_alive": "이번에는 김아라가 살았습니다",
};

function conditionMissStory(condition: string, stats: Record<string, unknown>): string {
  const alternatives = condition.split("|");
  if (alternatives.length > 1 && alternatives.every((part) => CONDITION_HINTS[part])) return `${alternatives.map((part) => CONDITION_HINTS[part]).join(", ")} 중 어느 것도 채우지 못했습니다`;
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) {
    const axis = routeAxisLabel(routeValue[1]) ?? "경로";
    const want = routeValueLabel(routeValue[2]);
    const raw = stats[routeValue[1]];
    return raw == null || raw === "" ? `${withObjectParticle(axis)} 「${want}」 쪽으로 정하지 않았습니다` : `${withSubjectParticle(axis)} 「${want}」 쪽이 아니라 「${routeValueLabel(raw)}」 쪽이었습니다`;
  }
  const strain = /^route\.strain>=(\d+)$/u.exec(condition);
  if (strain) return `누적 부담이 ${strain[1]}까지 쌓이지 않았습니다(이번 ${Number(stats["route.strain"] ?? 0)})`;
  return MISS_STORY[condition] ?? conditionHint(condition, stats);
}

type TraceChoice = ChoiceLike & { label: string; conditions?: string[]; next_event_id?: string | null };
type TraceChapter = { events: ReadonlyArray<Omit<ChapterEventLike, "choices"> & { title: string; choices?: ReadonlyArray<TraceChoice> }> };

const setsFlag = (choice: ChoiceLike, name: string): boolean => (choice.effects ?? []).some((effect) => effect.op === "set_flag" && effect.value !== false && flagNameOf(effect.target) === name);

/** Where in the finished scenes this card was played, or -1. The record names a card by its own outcome scene, or by a flag no other card of the scene sets. */
function takenAt(event: { event_id: string; choices?: ReadonlyArray<TraceChoice> }, choice: TraceChoice, state: { flags: Record<string, boolean>; completedEvents: readonly string[] }): number {
  const at = state.completedEvents.lastIndexOf(event.event_id);
  const siblings = (event.choices ?? []).filter((entry) => entry.choice_id !== choice.choice_id);
  const next = choice.next_event_id ?? "";
  if (/_OUTCOME_/u.test(next) && !siblings.some((entry) => entry.next_event_id === next)) return state.completedEvents.lastIndexOf(next);
  const own = (choice.effects ?? []).filter((effect) => effect.op === "set_flag" && effect.value !== false).map((effect) => flagNameOf(effect.target)).filter((name) => !siblings.some((entry) => setsFlag(entry, name)));
  return at >= 0 && own.some((name) => state.flags[name] === true) ? at : -1;
}

/** r267: for an ending no record fully met, which scene settled each missing condition and which card of that scene fills it. Everything is read from the chapter's own choices and the finished scenes; a condition with no such scene gives no line. */
export function endingMissedChoiceLines(
  chapterOf: (chapterId: string) => TraceChapter | null | undefined,
  unmet: readonly string[],
  state: { stats: Record<string, unknown>; flags: Record<string, boolean>; completedEvents: readonly string[] },
  /** r277: only where the card that would have filled the condition was, for the one line under the ending's title. */
  brief = false,
): string[] {
  const finale = chapterOf("CH05");
  if (!finale) return [];
  const sets = (choice: ChoiceLike, target: string, value: unknown) => (choice.effects ?? []).some((effect) => (effect.op === "set_value" || effect.op === "set_route") && effect.target === target && effect.value === value);
  const itemName = (itemId: string) => contentLoader.getItem(itemId)?.name_ko ?? itemId;
  // r270: the value may have been settled before chapter 5, so the search goes back chapter by chapter.
  const chapters = [5, 4, 3, 2, 1].map((number) => ({ number, chapter: chapterOf(`CH0${number}`) }));
  return unmet.flatMap((condition) => {
    const route = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
    if (route) {
      for (const { number, chapter } of chapters) {
        const last = (chapter?.events ?? []).flatMap((event) => (event.choices ?? []).filter((choice) => sets(choice, route[1], state.stats[route[1]])).map((choice) => ({ event, choice, at: takenAt(event, choice, state) })))
          .filter((entry) => entry.at >= 0).sort((left, right) => right.at - left.at)[0];
        if (!last) continue;
        const other = (last.event.choices ?? []).find((choice) => sets(choice, route[1], route[2]));
        if (brief) return [other ? `제${number}장 「${last.event.title}」의 「${other.label}」` : `제${number}장 「${last.event.title}」에서 고른 「${last.choice.label}」`];
        const asks = other?.conditions?.length ? `(고르려면 ${describeConditions(other.conditions, itemName)})` : "";
        return [`제${number}장 「${last.event.title}」에서 「${last.choice.label}」 카드를 골라 ${withSubjectParticle(routeAxisLabel(route[1]) ?? "경로")} ${withDirectionParticle(`「${routeValueLabel(state.stats[route[1]])}」`)} 정해졌습니다.${other ? ` 이 조건을 채우는 카드는 같은 장면의 「${other.label}」입니다${asks}.` : ""}`];
      }
      return [];
    }
    const flag = /^!?flag:(ch05_[a-z_]+)$/u.exec(condition);
    if (flag) {
      const scene = finale.events.find((event) => (event.choices ?? []).some((choice) => setsFlag(choice, flag[1])));
      const chosen = scene?.choices?.find((choice) => takenAt(scene, choice, state) >= 0);
      return scene && chosen ? [brief ? `제5장 「${scene.title}」에서 고른 「${chosen.label}」` : `제5장 「${scene.title}」에서 「${chosen.label}」 카드를 골랐습니다.`] : [];
    }
    if (!/part1_evidence_bundle_complete/u.test(condition)) return [];
    const missing = [1, 2, 3, 4].filter((number) => state.flags[`part1_evidence_ch0${number}`] !== true).map((number) => {
      const scene = chapterOf(`CH0${number}`)?.events.find((event) => (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effect.op === "set_flag" && effect.target === `flag:part1_evidence_ch0${number}`)));
      return scene ? `제${number}장 「${scene.title}」` : `제${number}장`;
    });
    if (brief) return [`${missing[0]}의 증거`];
    const hidden = finale.events.flatMap((event) => (event.choices ?? []).filter((choice) => (choice.effects ?? []).some((effect) => effect.op === "set_flag" && effect.target === "flag:part1_hidden_evidence_ch05")).map((choice) => ({ event, choice })))[0];
    return [`증거는 제1장부터 제4장까지 넷을 모아야 하는데 ${missing.join(", ")}에서 빠졌습니다.${hidden ? ` 제5장 「${hidden.event.title}」에서 「${hidden.choice.label}」 카드를 골라도 이 조건이 채워집니다.` : ""}`];
  });
}

/** r261: what a reached ending's conditions say the record held, for the result screen. `routes: false` leaves out the values the 「… 쪽 결말」 name already carries. */
export function endingRecordFacts(matrix: readonly EndingMatrixRule[], id: string, stats: Record<string, unknown>, routes = true): string[] {
  return (matrix.find((rule) => rule.ending_id === id)?.conditions ?? []).map(String).flatMap((condition) => {
    if (/^route\./u.test(condition)) {
      if (!routes) return [];
      const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
      // r296 (r295 eval C): the ending's text (chapter file) calls this 「우회 회선」, so the condition under its title says both once.
      const alias = condition === "route.control=bypass" ? "(우회 회선)" : "";
      return routeValue ? [`${routeAxisLabel(routeValue[1]) ?? "경로"} 「${routeValueLabel(routeValue[2])}」${alias}`] : [`누적 부담 ${Number(stats["route.strain"] ?? 0)}`];
    }
    if (condition.includes("|")) return /evidence/u.test(condition) ? ["증거 확보"] : [];
    return CONDITION_HINTS[condition] ? [CONDITION_HINTS[condition]] : [];
  });
}

/** What the record held for one condition of an ending, as a value (not what the ending asks for). Alternatives (「a|b」) name no single value and are left out. */
function conditionFact(condition: string, stats: Record<string, unknown>): string | null {
  if (condition.includes("|")) return null;
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) return `${routeAxisLabel(routeValue[1]) ?? "경로"} 「${routeValueLabel(routeValue[2])}」`;
  if (/^route\.strain>=\d+$/u.test(condition)) return `누적 부담 ${Number(stats["route.strain"] ?? 0)}`;
  return CONDITION_HINTS[condition] ?? null;
}

// Gamer review 95/96: at the end of the run the compass turns round — every condition is settled, so for each ending the
// player did not reach it lists what this record lacked. That is the concrete answer to "what would a second run change".
type EndingRow = { id: string; seen: boolean; met: number; total: number; pending: number; needs: string[]; pendingNeeds: string[]; reached: boolean };

/** One row per ending: how many of its conditions the record meets and what each missing one needs (shared by the compass and the chapter 5 briefing line). */
function buildEndingRows(matrix: readonly EndingMatrixRule[], stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, retrospectiveEndingId?: string, includeFinalChapter = false, settledFlags?: ReadonlySet<string>): EndingRow[] {
  const seen = seenEndings();
  // The ending resolver derives the evidence bundle from the four chapter evidence flags (survival.ts); the raw store
  // never holds it, so the compass must derive it the same way or 「거울의 증언」 always shows one condition missing.
  const state = { stats, flags: { ...flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(flags) }, inventory } as Parameters<typeof checkConditions>[1];
  return matrix.map((rule) => {
    const conditions = (rule.conditions ?? []).map((condition: unknown) => String(condition));
    const decidable = retrospectiveEndingId || includeFinalChapter ? conditions : conditions.filter((condition: string) => !isUndecidedFinalChapter(condition, settledFlags));
    const unmet = decidable.filter((condition: string) => !checkConditions([condition], state));
    const met = decidable.length - unmet.length;
    const needs = unmet.map((condition: string) => (retrospectiveEndingId ? conditionMissStory : conditionHint)(condition, stats));
    const reached = rule.ending_id === retrospectiveEndingId;
    // Conditions only chapter 5 can settle: named for the briefing line, never counted as misses.
    const pendingNeeds = conditions.filter((condition: string) => !decidable.includes(condition) && !checkConditions([condition], state)).map((condition: string) => conditionHint(condition, stats));
    // r221: the reached ending keeps its list when its own conditions were not all met (it was the closest ending, not a match).
    return { id: rule.ending_id, seen: seen.includes(rule.ending_id) || reached, met, total: decidable.length, pending: conditions.length - decidable.length, needs: reached && unmet.length === 0 ? [] : needs, pendingNeeds, reached };
  });
}

/** r210 (final review N1): a row whose conditions all hold was still not the ending because a higher-priority rule matched first (the resolver takes the highest priority that matches).
 *  Returns that rule's title and the values the record held for its conditions; null when the applied rule does not outrank the row (nothing to explain). */
function overriddenBy(matrix: readonly EndingMatrixRule[], rowId: string, appliedId: string, stats: Record<string, unknown>): { title: string; facts: string } | null {
  const applied = matrix.find((rule) => rule.ending_id === appliedId);
  const row = matrix.find((rule) => rule.ending_id === rowId);
  if (!applied || !row || Number(applied.priority ?? 0) <= Number(row.priority ?? 0)) return null;
  const facts = (applied.conditions ?? []).map((condition: unknown) => conditionFact(String(condition), stats)).filter((fact): fact is string => Boolean(fact)).join(" · ");
  return { title: applied.title, facts };
}

/** r269 (check M1, Fable check recommendation): the forecast's pick. A chapter 5 flag condition whose deciding scene has not been passed (김아라 생존 before the rescue card) is taken out of every rule first,
 *  so it counts as neither met nor missed. Before, it counted as missed, and the resolver never takes an ending with a missed fact condition as the closest one, so 「거울의 증언」 and 「신호 수호자」
 *  could not be forecast at all before that card (CH05 start, 324 records: 0 and 0). The resolver (part1EndingResolver.ts) is unchanged; the ending screen still runs it on the whole record. */
function forecastResolution(matrix: readonly EndingMatrixRule[], stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, settledFlags?: ReadonlySet<string>) {
  const open = matrix
    .map((rule) => ({ ...rule, conditions: (rule.conditions ?? []).filter((condition: unknown) => !isUndecidedFinalChapter(String(condition), settledFlags)) }))
    .filter((rule) => rule.conditions.length > 0);
  const state = stateOf(stats, flags, inventory);
  return resolvePart1EndingRule(open, (condition) => checkConditions([condition], state));
}

/** r222 (rubric 14/30): the ending the record is nearest to is the ending the result screen's rule picks (conditions, else the closest ending, else the default one).
 *  r269: with the chapter 5 conditions not decided yet left out (forecastResolution), so it can differ from 「지금 이대로 끝나면」 until the rescue scene; that line says so.
 *  The briefing line, the compass lead and every card line call this one function, so none of them can name a different ending from each other. The share of conditions met is shown beside it, not used to choose. */
function resolverLeadRow(rows: EndingRow[], matrix: readonly EndingMatrixRule[], stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, settledFlags?: ReadonlySet<string>): EndingRow {
  const id = forecastResolution(matrix, stats, flags, inventory, settledFlags).rule?.ending_id;
  return rows.find((row) => row.id === id) ?? closestForecastRow(rows);
}

function closestForecastRow(rows: EndingRow[]): EndingRow {
  return rows.reduce((top, row) => (row.total > 0 && row.met / row.total > (top.total > 0 ? top.met / top.total : -1) ? row : top), rows[0]);
}

/** The route words an ending leans on. r269 (check M2): with `met`, only the words of the conditions the record meets. */
export function endingLean(matrix: readonly EndingMatrixRule[], id: string, met?: (condition: string) => boolean): string | null {
  const rule = matrix.find((entry) => entry.ending_id === id);
  const words = (rule?.conditions ?? []).flatMap((condition: unknown) => {
    const text = String(condition);
    if (met && !met(text)) return [];
    const route = /^route\.([a-z_]+)=([a-z_]+)$/u.exec(text);
    if (route) return [routeValueLabel(route[2])];
    if (/^route\.strain>=/u.test(text)) return ["누적 부담"];
    return [];
  });
  return words.length ? `${Array.from(new Set(words)).join(" · ")} 쪽` : null;
}

/** 「… 쪽 결말 「제목」」 → 「제목」, for a line that has no room for both. */
const shortEndingName = (name: string) => /「[^」]+」$/u.exec(name)?.[0] ?? name;

export type ChoiceEndingShift = { text: string; verdict: "farther" | "closer" | "same"; endingName: string; silent: boolean; /** r270: 「예상 결말 A → B」 alone, for the aimed-path line. */ forecastChange?: string };

const stateOf = (stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown) => ({ stats, flags: { ...flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(flags) }, inventory }) as unknown as Parameters<typeof checkConditions>[1];

export type EndingNameRecord = { stats: Record<string, unknown>; flags: Record<string, boolean>; inventory: unknown };

/** r268 (r267 eval A1·B10·C1·C4): one name per ending on the choice cards, the briefing, the map strip, the settlement and the ending screen.
 *  r269 (check M2·M3): two kinds of name.
 *  - `pointed` given (the ending a forecast or the ending screen points to): its title, after the route words of only those conditions that record meets — 「구조 · 우회 쪽 결말 「거울의 증언」」,
 *    or the title alone when it meets none. r268 printed every word the rule asks for, so a closest ending reached with the truth route at 「침묵」 was headed 「진실 · 구조 · 우회 쪽」.
 *  - no record (a list row): as before r268 — the title once this browser has seen the ending, else the route words the rule asks for (r157). */
export function endingNameFor(matrix: readonly EndingMatrixRule[], id: string, pointed?: EndingNameRecord): string {
  const title = matrix.find((rule) => rule.ending_id === id)?.title;
  if (pointed) {
    const state = stateOf(pointed.stats, pointed.flags, pointed.inventory);
    const lean = endingLean(matrix, id, (condition) => checkConditions([condition], state));
    return [lean ? `${lean} 결말` : title ? "" : "결말", title ? `「${title}」` : ""].filter(Boolean).join(" ");
  }
  if (title && seenEndings().includes(id)) return `「${title}」`;
  const lean = endingLean(matrix, id);
  return lean ? `${lean} 결말` : "미발견 결말";
}

/** r215 (F1): the one place that picks the ending the record leans to — the briefing line and every card line call it, so they can not name different endings.
 *  A chapter 5 flag condition does not count until the event that decides it has been passed. */
function leaningRow(matrix: readonly EndingMatrixRule[], stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, settledFlags?: ReadonlySet<string>): EndingRow | null {
  const best = resolverLeadRow(buildEndingRows(matrix, stats, flags, inventory, undefined, false, settledFlags), matrix, stats, flags, inventory, settledFlags);
  return best && best.total > 0 ? best : null;
}

/** r214 (decision 3-2) / r215 (F1·F2·F3·F5): the line on a chapter 5 choice card. It applies the card's own effects (each one only when the engine would, `meta.if` included) to a copy of the record
 *  and says what that does to the ending the briefing line names. Every condition of that ending counts here, because this chapter's own choices settle the final-chapter flags.
 *  A card that changes nothing about it returns `silent` (no line). The ending rules and the card's effects are only read. */
export function choiceEndingShiftLine(matrix: readonly EndingMatrixRule[] | null | undefined, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, effects: ReadonlyArray<EffectLike>, context: { settledFlags?: ReadonlySet<string>; closedFlags?: ReadonlySet<string>; laterEvents?: ReadonlyArray<ChapterEventLike>; showGainedConditions?: boolean } = {}): ChoiceEndingShift | null {
  if (!matrix || matrix.length === 0) return null;
  const best = leaningRow(matrix, stats, flags, inventory, context.settledFlags);
  const rule = best ? matrix.find((entry) => entry.ending_id === best.id) : undefined;
  if (!best || !rule) return null;
  const nextStats: Record<string, unknown> = { ...stats };
  const nextFlags: Record<string, boolean> = { ...flags };
  const shifts: string[] = [];
  const shiftedAxes = new Set<string>();
  for (const effect of effects) {
    if (!shouldApplyEffect(effect as Effect, { stats: nextStats, flags: nextFlags, inventory } as unknown as Pick<GameState, "stats" | "flags" | "inventory">)) continue;
    const target = String(effect.target ?? "");
    if (effect.op === "set_value" || effect.op === "set_route") {
      if (/^route\.(truth|control|compassion|underworld)$/u.test(target) && String(nextStats[target] ?? "") !== String(effect.value ?? "")) {
        const unset = nextStats[target] == null || nextStats[target] === "";
        const axis = routeAxisLabel(target) ?? "경로";
        const value = routeValueLabel(effect.value);
        shifts.push(`${withSubjectParticle(axis)} ${withDirectionParticle(`「${value}」`)} ${unset ? "정해짐" : "바뀜"}`);
        shiftedAxes.add(target);
      }
      nextStats[target] = effect.value;
    } else if (effect.op === "add_stat" && target === "route.strain") {
      const amount = Number(effect.value ?? 0);
      if (amount !== 0) shifts.push(`누적 부담이 ${Math.abs(amount)} ${amount > 0 ? "늘어남" : "줄어듦"}`);
      nextStats[target] = Number(nextStats[target] ?? 0) + amount;
    } else if (effect.op === "set_flag" || effect.op === "clear_flag") {
      nextFlags[flagNameOf(target)] = effect.op === "set_flag" && (effect.value === undefined ? true : Boolean(effect.value));
    }
  }
  // r219 (rubric 13 / F7): an axis this card sets is not final when an event that has not been played yet sets the same axis again (read from the chapter's own events, not a list).
  const laterEvents = context.laterEvents ?? [];
  const resetLater = [...shiftedAxes].some((axis) => laterEvents.some((later) => eventEffects(later).some((effect) => (effect.op === "set_value" || effect.op === "set_route") && String(effect.target ?? "") === axis)));
  if (resetLater) shifts.push("뒤에서 다시 정할 수 있음");
  const stateBefore = stateOf(stats, flags, inventory);
  const stateAfter = stateOf(nextStats, nextFlags, inventory);
  if (context.showGainedConditions) {
    const gained = matrix.filter((candidate) => (candidate.conditions ?? []).some((condition) =>
      !checkConditions([condition], stateBefore) && checkConditions([condition], stateAfter)));
    if (gained.length === 0) return null;
    const names = gained.map((candidate) => endingNameFor(matrix, candidate.ending_id));
    return { text: `이 선택으로 조건을 채우는 결말 · ${names.join(" / ")}`, verdict: "closer", endingName: names[0], silent: false };
  }
  const conditions = (rule.conditions ?? []).map((condition: unknown) => String(condition));
  const metBefore = conditions.filter((condition) => checkConditions([condition], stateBefore)).length;
  const metAfter = conditions.filter((condition) => checkConditions([condition], stateAfter)).length;
  // Flag conditions of that ending the card changes (named as people say them), and the one it shuts for good.
  let closes = false;
  for (const condition of conditions) {
    const parts = condition.split("|").map((part) => part.trim());
    for (const part of parts) {
      const label = /^!?flag:/u.test(part) ? CONDITION_HINTS[part] : undefined;
      if (!label) continue;
      const was = checkConditions([part], stateBefore);
      const now = checkConditions([part], stateAfter);
      if (was !== now) shifts.push(`「${label}」 조건 ${now ? "충족" : "불충족"}`);
      else if (parts.length === 1 && !was && part.startsWith("flag:") && context.closedFlags?.has(part.slice(5))) { shifts.push(`${label} 조건을 닫음`); closes = true; }
    }
  }
  const direction = closes || metAfter < metBefore ? "farther" : metAfter > metBefore ? "closer" : "same";
  const endingName = endingNameFor(matrix, best.id, { stats, flags, inventory });
  // The strain ending is what the record falls to when nothing else is reached; moving toward or away from it is told but never coloured as a gain or a loss.
  const strainEnding = conditions.some((condition) => /^route\.strain>=/u.test(condition));
  // r269 (check M1): the ending after this card is forecast by the same rule as the one before it. Choosing the card passes its scene, so the flags this card writes and the ones it shuts are decided from then on.
  const settledAfter = new Set<string>([...(context.settledFlags ?? []), ...(context.closedFlags ?? []), ...effects.filter((effect) => effect.op === "set_flag" || effect.op === "clear_flag").map((effect) => flagNameOf(effect.target))]);
  const after = forecastResolution(matrix, nextStats, nextFlags, inventory, settledAfter);
  // 「조건 충족」 only when every condition of that ending holds, the undecided chapter 5 ones included. r269 review: read from the authored rule; forecastResolution returns a copy
  // without the undecided conditions, so a card said 「신호 수호자」 조건을 충족 before 김아라 was rescued.
  const afterRule = after.rule ? matrix.find((entry) => entry.ending_id === after.rule!.ending_id) : undefined;
  const afterMetAll = Boolean(afterRule) && (afterRule!.conditions ?? []).every((condition: unknown) => checkConditions([String(condition)], stateAfter));
  const changedEnding = after.rule && after.rule.ending_id !== best.id ? endingNameFor(matrix, after.rule.ending_id, { stats: nextStats, flags: nextFlags, inventory }) : null;
  // r269 review: 「이대로 끝나면」 is the briefing's wording for the ending of the whole record as it stands. While a chapter 5 condition is open the forecast can be another ending than that one, so the card says 「예상 결말」 there.
  const forecastOpen = matrix.some((entry) => (entry.conditions ?? []).some((condition: unknown) => isUndecidedFinalChapter(String(condition), context.settledFlags)));
  const prediction = changedEnding
    ? `${forecastOpen ? "예상 결말" : "이대로 끝나면"} ${endingName} → ${changedEnding}${afterMetAll ? " (조건 충족)" : forecastOpen ? "" : " (예상)"}`
    : afterMetAll
      ? `${endingName} 조건을 ${metBefore === conditions.length ? "계속 " : ""}충족`
      : direction === "same" ? `예상 결말 유지 · ${endingName} (조건 ${metAfter}/${conditions.length})`
      : `${endingName}${direction === "farther" ? "에서 멀어짐" : "에 가까워짐"} (조건 ${metAfter}/${conditions.length})`;
  return {
    text: [...shifts, prediction].join(" · "),
    verdict: strainEnding ? "same" : direction,
    endingName,
    silent: !changedEnding && direction === "same" && shifts.length === 0,
    ...(changedEnding ? { forecastChange: `${forecastOpen ? "예상 결말" : "이대로 끝나면"} ${shortEndingName(endingName)} → ${shortEndingName(changedEnding)}` } : {}),
  };
}

/** r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 10): which endings the route values a choice just moved brought closer or pushed away, for the map's first 「방금」 line (shown once per browser; the chapter result's compass shows it from then on).
 *  Only the conditions that read a moved axis are compared, before against after, with the engine's own condition check. r269 (check M3): an ending is named as before r268 — its title once this browser has seen it, else the route words it
 *  leans on. No condition string and no condition count is printed, so the line says nothing the compass's 「다른 결말 N곳의 조건 보기」 does not already list. */
export function routeMoveEndingLine(matrix: readonly EndingMatrixRule[] | null | undefined, moves: ReadonlyArray<{ key: string; before: unknown; after: unknown }>, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, namesMax: number = ROUTE_MOVE_ENDING_NAMES_MAX): string | null {
  if (!matrix || matrix.length === 0 || moves.length === 0) return null;
  const keys = new Set(moves.map((move) => move.key));
  const beforeStats: Record<string, unknown> = { ...stats };
  const afterStats: Record<string, unknown> = { ...stats };
  for (const move of moves) { beforeStats[move.key] = move.before; afterStats[move.key] = move.after; }
  const before = stateOf(beforeStats, flags, inventory);
  const after = stateOf(afterStats, flags, inventory);
  const closer: string[] = [];
  const farther: string[] = [];
  for (const rule of matrix) {
    const conditions = (rule.conditions ?? []).map((condition: unknown) => String(condition)).filter((condition: string) => condition.split("|").some((part) => keys.has(/^!?(route\.[a-z_]+)(?:=|>=|<=|>|<)/u.exec(part.trim())?.[1] ?? "")));
    if (conditions.length === 0) continue;
    const was = conditions.filter((condition: string) => checkConditions([condition], before)).length;
    const now = conditions.filter((condition: string) => checkConditions([condition], after)).length;
    if (now === was) continue;
    (now > was ? closer : farther).push(endingNameFor(matrix, rule.ending_id));
  }
  if (closer.length === 0 && farther.length === 0) return null;
  // r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-2): with four unseen endings the r245 line (both sides by name) made the 320 folded map row 139px and the bar 179px. The line now names only the endings that came closer,
  // three at most and then 「외 N곳」; a move that brought none closer says how many it pushed away, without names.
  if (closer.length === 0) return `이 변화로 멀어진 결말 ${farther.length}곳`;
  // r247 (USER-20261206-P1-R247-SHORTCUT-BOSS, r246 report ⑥-5): the caller may ask for fewer names (the map asks for two on a phone, where three names and 「외 1곳」 made the folded row 104px at 320 and 360).
  const cap = Math.max(1, Math.min(ROUTE_MOVE_ENDING_NAMES_MAX, Math.floor(namesMax)));
  return `이 변화로 가까워진 결말: ${closer.slice(0, cap).join(", ")}${closer.length > cap ? ` 외 ${closer.length - cap}곳` : ""}`;
}
const ROUTE_MOVE_ENDING_NAMES_MAX = 3;
/** r247: the names the map's ending line prints on a phone (480px and narrower). */
export const ROUTE_MOVE_ENDING_NAMES_PHONE = 2;

/** Chapter 5 briefing line (r208, C1): the ending the record leans to now and one condition it still lacks. Ending rules are untouched. */
export function closestEndingBriefingLine(matrix: readonly EndingMatrixRule[] | null | undefined, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, settledFlags?: ReadonlySet<string>): string | null {
  if (!matrix || matrix.length === 0) return null;
  const best = leaningRow(matrix, stats, flags, inventory, settledFlags);
  if (!best) return null;
  const name = endingNameFor(matrix, best.id, { stats, flags, inventory });
  // r209: the denominator counts the conditions this chapter still has to settle, so 「2/2 · 남은 조건」 can no longer read as "all met but one".
  // r210 (final review N5): a chapter-5 condition that is true right now (the other half of 「누적 부담 7 이상 + 김아라를 잃음」) is still undecided, so the tail says how many this chapter settles.
  const pendingTail = best.pendingNeeds.length
    ? ` · 이 장에서 정할 조건: ${best.pendingNeeds[0] === "숨은 조건" ? `${best.pending}개` : best.pendingNeeds[0]}`
    : best.pending > 0 ? ` · 이 장에서 ${best.pending}개 결정` : "";
  // r210 (final review N4): chapter 5's choices also move the truth and control routes, so an ending that asks for one of them can change before the end. r211 (E10): the rescue (compassion) and trade (underworld) routes move there too.
  const routeTail = (matrix.find((rule) => rule.ending_id === best.id)?.conditions ?? []).some((condition: unknown) => /^route\.(truth|control|compassion|underworld)=/u.test(String(condition))) ? " · 이 장의 선택으로 경로가 바뀌면 달라짐" : "";
  return `지금 기록에 가장 가까운 결말: ${name} · 조건 ${best.met}/${best.total + best.pending}${best.needs.length ? ` · 모자란 조건: ${best.needs[0]}` : pendingTail}${routeTail}`;
}

/** r215 (decision 2-2): the ending the result screen would pick if the run ended with the record as it is (the resolver's own rule; nothing unmet is hidden). The default ending is named as it is.
 *  r269 (check M1): the line keeps that meaning. With `settledFlags` it says when it is read before the rescue scene, where 김아라 is not alive yet and the forecast above leaves that condition open. */
export function endingIfEndedNowLine(matrix: readonly EndingMatrixRule[] | null | undefined, stats: Record<string, unknown>, flags: Record<string, boolean>, inventory: unknown, settledFlags?: ReadonlySet<string>): string | null {
  if (!matrix || matrix.length === 0) return null;
  const state = stateOf(stats, flags, inventory);
  const resolution = resolvePart1EndingRule(matrix, (condition) => checkConditions([condition], state));
  const rule = resolution.rule;
  if (!rule) return null;
  const name = endingNameFor(matrix, rule.ending_id, { stats, flags, inventory });
  const beforeRescue = Boolean(settledFlags) && matrix.some((entry) => (entry.conditions ?? []).some((condition: unknown) => /ch05_kim_ara_alive/u.test(String(condition)) && isUndecidedFinalChapter(String(condition), settledFlags)));
  // r221: the same resolver says which of the three ways the ending was chosen; the line names it.
  return `지금 이대로 끝나면${beforeRescue ? "(김아라 구조 장면 전 기준)" : ""}: ${name}${resolution.basis === "closest" ? " · 조건을 다 채운 결말이 없어 가장 가까운 결말로 정해짐" : resolution.basis === "default" ? " · 가까운 결말이 없어 기본 결말이 됨" : ""}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------
// r270 「노리는 길」: the player picks one of the five endings to aim at. Everything below reads the same ending table, the same condition check and the same card effects as the forecast above;
// it adds no rule of its own. The screens and the headless proof (tools/p1-lanes/measure/proof_route_goal_r270.ts) call the same functions.
export type GoalRecord = { stats: Record<string, unknown>; flags: Record<string, boolean>; inventory: unknown };
type GoalNode = Parameters<typeof findReachableMapPath>[0][number] & { name?: string; event_ids?: readonly string[] };
export type GoalChapter = { chapter_id: string; nodes: readonly GoalNode[]; events: ReadonlyArray<Omit<ChapterEventLike, "choices"> & { title: string; conditions?: string[]; priority?: number; next_event_id?: string | null; choices?: ReadonlyArray<TraceChoice> }> };
export type GoalPlace = {
  chapter: GoalChapter | null | undefined;
  chapterId: string | null | undefined;
  nodeId: string | null | undefined;
  completedEvents: readonly string[];
  /** The chapter is settled: none of its scenes can be played any more. */
  chapterOver?: boolean;
  /** Scenes a passed deadline has shut. */
  isShut?: (eventId: string) => boolean;
  /** The story's move target: it opens at its place even when the place does not list it. */
  targetEventId?: string | null;
};

export function goalPlaceOf(state: Pick<GameState, "currentChapterId" | "currentNodeId" | "completedEvents" | "pendingTravel"> & Parameters<typeof expiredDeadlineEventRoute>[1], chapterOver = false): GoalPlace {
  return {
    chapter: contentLoader.getChapter(state.currentChapterId ?? "") as unknown as GoalChapter | undefined,
    chapterId: state.currentChapterId,
    nodeId: state.currentNodeId,
    completedEvents: state.completedEvents,
    chapterOver,
    isShut: (eventId) => Boolean(expiredDeadlineEventRoute(eventId, state)),
    targetEventId: state.pendingTravel?.chapterId === state.currentChapterId ? state.pendingTravel?.eventId : null,
  };
}

const BUNDLE = "flag:part1_evidence_bundle_complete";
const EVIDENCE_FLAG = /^part1_evidence_ch0([1-4])$/u;
const chapterNumber = (chapterId: string | null | undefined): number => Number(/^CH0?(\d+)$/u.exec(chapterId ?? "")?.[1] ?? 1);
const evidenceHeld = (flags: Record<string, boolean>): number => [1, 2, 3, 4].filter((number) => flags[`part1_evidence_ch0${number}`] === true).length;
const isSet = (effect: EffectLike) => effect.op === "set_value" || effect.op === "set_route";

/** Scenes of the current chapter that can still be played: not finished, not shut by a deadline, on a place some road still leads to. */
function openScenes(place: GoalPlace, repeats = false): GoalChapter["events"] {
  const { chapter, nodeId } = place;
  if (!chapter || place.chapterOver) return [];
  const here = Boolean(nodeId && chapter.nodes.some((node) => node.node_id === nodeId));
  return chapter.events.filter((event) => (!place.completedEvents.includes(event.event_id) || (repeats && event.repeatable)) && !place.isShut?.(event.event_id)
    && !(here && event.node_id && findReachableMapPath(chapter.nodes, nodeId!, event.node_id, () => true).length === 0));
}

/** Whether a card effect moves the record toward one part of a condition (「a|b」 has two). */
function effectServes(part: string, effect: EffectLike, flags: Record<string, boolean>): boolean {
  const route = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(part);
  if (route) return isSet(effect) && effect.target === route[1] && effect.value === route[2];
  if (/^route\.strain>=/u.test(part)) return effect.op === "add_stat" && effect.target === "route.strain" && Number(effect.value ?? 0) > 0;
  if (effect.op !== "set_flag" || effect.value === false) return false;
  const name = flagNameOf(effect.target);
  return part === BUNDLE ? EVIDENCE_FLAG.test(name) && flags[name] !== true : part === `flag:${name}`;
}

/** Can this part still come true in what is left of the run? Chapters after this one count as open (each of them sets every route value again); the last chapter is read scene by scene. */
function partOpen(part: string, record: GoalRecord, place: GoalPlace): boolean {
  const now = chapterNumber(place.chapterId);
  const last = now >= 5;
  const scenes = openScenes(place, true);
  const served = () => scenes.some((event) => (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effectServes(part, effect, record.flags))));
  if (part.startsWith("!flag:")) return record.flags[part.slice(6)] !== true;
  if (part === BUNDLE) return [1, 2, 3, 4].every((number) => record.flags[`part1_evidence_ch0${number}`] === true || number > now
    || (number === now && scenes.some((event) => (event.choices ?? []).some((choice) => setsFlag(choice, `part1_evidence_ch0${number}`)))));
  if (part.startsWith("flag:")) return record.flags[part.slice(5)] === true || !last || served();
  const strain = /^route\.strain>=(\d+)$/u.exec(part);
  if (strain) return !last || Number(record.stats["route.strain"] ?? 0) + scenes.reduce((sum, event) => sum + Math.max(0, ...(event.choices ?? []).map((choice) => (choice.effects ?? []).filter((effect) => effectServes(part, effect, record.flags)).reduce((total, effect) => total + Number(effect.value ?? 0), 0))), 0) >= Number(strain[1]);
  if (/^route\./u.test(part)) return !last || served();
  // The campaign axes are written when the ending is settled, never before, so no card of Part 1 can fill them.
  return false;
}

/** A missing condition as the goal lines say it. */
function goalNeed(condition: string, record: GoalRecord, place: GoalPlace): string {
  if (condition.split("|").includes(BUNDLE)) return partOpen(BUNDLE, record, place) ? `증거 ${evidenceHeld(record.flags)}/4` : chapterNumber(place.chapterId) >= 5 ? "숨은 증거 회수" : "숨은 증거 회수(제5장)";
  return conditionHint(condition, record.stats);
}

/** r278: a condition as something a person does, for the list to pick from. The axis words (「진실 경로 「공개」」) stay on the cards, where the changed value stands beside them. */
const PLAIN_CONDITION: Record<string, string> = {
  "route.truth=truth": "본 것을 바깥에 알린다",
  "route.truth=silence": "본 것을 알리지 않고 둔다",
  "route.compassion=rescue": "사람을 먼저 구한다",
  "route.control=bypass": "통제선을 피해 간다",
  "route.control=lock": "통제선을 지킨다",
  "route.underworld=forge": "위조 통행권을 쓴다",
  "flag:ch05_kim_ara_alive": "제5장에서 김아라를 구한다",
  "!flag:ch05_kim_ara_alive": "제5장에서 김아라를 구하지 못한다",
};
function plainCondition(condition: string, record: GoalRecord): string {
  if (condition.split("|").includes(BUNDLE)) return `제1~4장의 증거를 모은다(${evidenceHeld(record.flags)}/4). 놓치면 제5장의 숨은 증거로 채운다`;
  const strain = /^route\.strain>=(\d+)$/u.exec(condition);
  if (strain) return `누적 부담을 ${strain[1]}까지 쌓는다(지금 ${Number(record.stats["route.strain"] ?? 0)})`;
  return PLAIN_CONDITION[condition] ?? conditionHint(condition, record.stats);
}

/** r278: the numbers a locked card of a later scene waits for, told while they can still be raised. */
export type GoalGate = { condition: string; chapterId: string; have: number; /** Chapters whose open scenes raise it. */ raiseIn: string[] };
const GATE = /^((?:trust|reputation)\.[a-z_]+)>=(\d+)$/u;

/** Cards the aimed path hangs on that would be locked with the record as it is. A card counts when its scene decides the condition: another card there sets the same value the other way, or the condition is a flag only one scene
 *  writes. A scene where a free card does the same is left out. Read from the chapters' own cards (their condition list), so nothing here names a scene. */
export function goalGates(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, place: GoalPlace, chapters: ReadonlyArray<GoalChapter | null | undefined>): GoalGate[] {
  const goal = goalStateOf(matrix, id, record, place);
  const rule = matrix?.find((entry) => entry.ending_id === id);
  if (!goal || goal.closed || !rule) return [];
  const now = chapterNumber(place.chapterId);
  const parts = (rule.conditions ?? []).map(String).flatMap((condition) => condition.split("|").map((part) => part.trim())
    .filter((part) => /^route\.[a-z]+=/u.test(part) || (/^flag:/u.test(part) && goal.unmet.includes(condition) && (part === BUNDLE || condition === part))));
  const scenesOf = (chapter: GoalChapter) => chapter.chapter_id === place.chapterId ? openScenes(place) : chapterNumber(chapter.chapter_id) > now ? chapter.events : [];
  const known = chapters.filter((chapter): chapter is GoalChapter => Boolean(chapter)).sort((left, right) => chapterNumber(left.chapter_id) - chapterNumber(right.chapter_id));
  const state = stateOf(record.stats, record.flags, record.inventory);
  // A scene that cannot turn the axis away still counts once it is the last one that could fill it.
  const unmet = new Set(goal.unmet.flatMap((condition) => condition.split("|").map((part) => part.trim())));
  const freeElsewhere = (part: string) => known.some((chapter) => scenesOf(chapter).some((event) => (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effectServes(part, effect, record.flags)) && !(choice.conditions ?? []).some((condition) => GATE.test(condition) && !checkConditions([condition], state)))));
  const gates = new Map<string, GoalGate>();
  for (const chapter of known) for (const event of scenesOf(chapter)) for (const part of parts) {
    const choices = event.choices ?? [];
    const serving = choices.filter((choice) => (choice.effects ?? []).some((effect) => effectServes(part, effect, record.flags)));
    const waits = (choice: TraceChoice) => (choice.conditions ?? []).filter((condition) => GATE.test(condition) && !checkConditions([condition], state));
    if (serving.length === 0 || serving.some((choice) => waits(choice).length === 0)) continue;
    const axis = /^(route\.[a-z_]+)=/u.exec(part)?.[1];
    if (axis && !choices.some((choice) => (choice.effects ?? []).some((effect) => isSet(effect) && effect.target === axis && `${axis}=${effect.value}` !== part)) && (!unmet.has(part) || freeElsewhere(part))) continue;
    for (const condition of waits(serving[0])) {
      const [, stat] = GATE.exec(condition)!;
      const raiseIn = known.filter((entry) => chapterNumber(entry.chapter_id) <= chapterNumber(chapter.chapter_id) && scenesOf(entry).some((other) => other.event_id !== event.event_id && (other.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effect.target === stat && /^add_/u.test(String(effect.op)) && Number(effect.value ?? 0) > 0)))).map((entry) => entry.chapter_id);
      if (!gates.has(condition)) gates.set(condition, { condition, chapterId: chapter.chapter_id, have: Number(record.stats[stat] ?? 0), raiseIn });
    }
  }
  return [...gates.values()];
}

/** One line for the nearest chapter with such a card: what it waits for, what the record holds, and where that is raised. No scene is named. `only` keeps the gates this chapter can raise (the map). */
export function goalGateLine(gates: readonly GoalGate[], here: string | null | undefined, only = false): string | null {
  const wanted = only ? gates.filter((gate) => gate.raiseIn.includes(here ?? "")) : gates;
  if (wanted.length === 0) return null;
  const first = wanted.reduce((left, right) => (chapterNumber(right.chapterId) < chapterNumber(left.chapterId) ? right : left)).chapterId;
  const rows = wanted.filter((gate) => gate.chapterId === first);
  const label = (chapterId: string) => (chapterId === here ? "이 장" : `제${chapterNumber(chapterId)}장`);
  const list = rows.map((gate) => `${describeConditions([gate.condition])}(지금 ${gate.have})`).join(" · ");
  const raise = [...new Set(rows.flatMap((gate) => gate.raiseIn))].sort();
  return `${label(first)}에 ${list}이어야 열리는 이 길의 카드가 있습니다.${only || raise.length === 0 ? "" : ` 올릴 수 있는 곳: ${raise.map(label).join("·")}`}`;
}

/** r278: one card or piece of this chapter that would have filled a condition the path still lacks. A scene that was never opened is not named. */
export function goalMissedHere(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord & { completedEvents: readonly string[] }, place: GoalPlace): string | null {
  const goal = goalStateOf(matrix, id, record, place);
  if (!goal || !place.chapter) return null;
  let unseen = false;
  for (const condition of goal.unmet) for (const event of place.chapter.events) {
    const serving = (event.choices ?? []).filter((choice) => (choice.effects ?? []).some((effect) => condition.split("|").some((part) => effectServes(part.trim(), effect, record.flags))));
    if (serving.length === 0 || serving.some((choice) => takenAt(event, choice, record) >= 0)) continue;
    if (record.completedEvents.includes(event.event_id)) return `「${event.title}」의 「${serving[0].label}」`;
    unseen = true;
  }
  return unseen ? "열지 않은 장면에 이 길의 카드가 있었습니다" : null;
}

function goalClosedReason(condition: string): string {
  if (condition.split("|").includes(BUNDLE)) return "증거를 더 모을 수 없습니다";
  const route = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (route) return `남은 장면에서 ${withObjectParticle(routeAxisLabel(route[1]) ?? "경로")} 「${routeValueLabel(route[2])}」 쪽으로 바꿀 수 없습니다`;
  return MISS_STORY[condition] ?? "남은 장면으로는 채울 수 없습니다";
}

/** The ending that would be taken before the aimed one because all of its conditions hold (the resolver takes the highest priority). Only 「누적 부담」 has such rivals. */
function goalRival(matrix: readonly EndingMatrixRule[], id: string, record: GoalRecord): EndingMatrixRule | null {
  const own = matrix.find((rule) => rule.ending_id === id);
  const state = stateOf(record.stats, record.flags, record.inventory);
  return matrix.find((rule) => rule.ending_id !== id && Number(rule.priority ?? 0) > Number(own?.priority ?? 0) && (rule.conditions ?? []).every((condition: unknown) => checkConditions([String(condition)], state))) ?? null;
}

export type GoalState = { id: string; name: string; met: number; total: number; unmet: string[]; needs: string[]; closed: string | null; rival: string | null };

/** The aimed ending in this record: conditions met, what is missing, and whether a missing one can never be met any more. */
export function goalStateOf(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, place: GoalPlace): GoalState | null {
  const rule = matrix?.find((entry) => entry.ending_id === id);
  if (!matrix || !rule) return null;
  const conditions = (rule.conditions ?? []).map(String);
  const settled = chapterNumber(place.chapterId) >= 5 ? settledFinalChapterFlags(matrix, place.chapter?.events, place.completedEvents, record.flags, place.chapter ? { nodes: place.chapter.nodes, nodeId: place.nodeId } : undefined) : new Set<string>();
  const state = stateOf(record.stats, record.flags, record.inventory);
  const unmet = conditions.filter((condition) => isUndecidedFinalChapter(condition, settled) ? true : !checkConditions([condition], state));
  const shut = unmet.find((condition) => {
    const names = conditionFlagNames(condition);
    if (!condition.includes("|") && names.length > 0 && names.every((name) => settled.has(name))) return true;
    return !condition.split("|").some((part) => partOpen(part.trim(), record, place));
  });
  const rival = goalRival(matrix, rule.ending_id, record);
  return {
    id: rule.ending_id,
    name: goalNameOf(matrix, rule.ending_id),
    met: conditions.length - unmet.length,
    total: conditions.length,
    unmet,
    needs: unmet.map((condition) => goalNeed(condition, record, place)),
    closed: shut ? goalClosedReason(shut) : null,
    rival: rival ? goalNameOf(matrix, rival.ending_id) : null,
  };
}

/** The aimed ending's name in every goal line: its title once this browser has seen it, else the route words (r157). */
export function goalNameOf(matrix: readonly EndingMatrixRule[], id: string): string {
  const title = matrix.find((rule) => rule.ending_id === id)?.title;
  return title && seenEndings().includes(id) ? `「${title}」` : endingLean(matrix, id) ?? "미발견 결말";
}

/** The trust/reputation numbers a scene's wanted cards still wait for; empty when one of those cards is free of them. */
function gateWaits(event: GoalChapter["events"][number], serves: (effect: EffectLike) => boolean, state: Parameters<typeof checkConditions>[1]): string[] {
  const lists = (event.choices ?? []).filter((choice) => (choice.effects ?? []).some(serves)).map((choice) => (choice.conditions ?? []).filter((condition) => GATE.test(condition) && !checkConditions([condition], state)));
  return lists.some((list) => list.length === 0) ? [] : lists[0] ?? [];
}

export type GoalStep = { need: string; places: string[]; /** Places whose scene can open now; empty while it is still locked. A place that would shut another condition for good is left out (r297). */ nodeIds: string[]; /** r297: those scenes at the player's own place. The map button and the safehouse both open the first. */ hereEventIds: string[]; /** The wanted scene is locked; these places unlock it. */ unlocks: boolean; later: string | null };

/** One thing to do next for the aimed ending and the places of this chapter where a card settles it. What only one scene can settle comes first (evidence, the rescue), then route values, then the strain.
 *  Places are read from the chapter's own scenes; only the ones the caller says are named on the map are returned, and no scene title is.
 *  r297: a place counts only when a press there opens a scene with a card that comes closer, and the player's own place goes before every other. 「폐선착장」 was named for a scene that only follows another one, so the map sent the
 *  player there, found nothing to open, and sent them back (9 of 240 headless runs never left the two places). */
export function goalNextStep(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, place: GoalPlace, visibleNodeIds?: ReadonlySet<string>): GoalStep | null {
  const goal = goalStateOf(matrix, id, record, place);
  if (!matrix || !goal || goal.closed) return null;
  const rival = goalRival(matrix, goal.id, record);
  const rivalParts = goal.unmet.length === 0 && rival ? (rival.conditions ?? []).map(String).filter((condition) => /^route\.[a-z]+=/u.test(condition)) : [];
  if (goal.unmet.length === 0 && rivalParts.length === 0) return null;
  const state = record as unknown as Parameters<typeof checkConditions>[1];
  type Scene = GoalChapter["events"][number];
  const nodeOf = (event: Scene) => place.chapter?.nodes.find((node) => node.node_id === event.node_id);
  const listed = (event: Scene) => Boolean(nodeOf(event)?.event_ids?.includes(event.event_id)) || place.targetEventId === event.event_id;
  const canPick = (choice: TraceChoice) => checkConditions(choice.conditions ?? [], state) && canAffordChoiceItemCosts(choice as unknown as Choice, record.inventory as GameState["inventory"]);
  const canOpen = (event: Scene) => listed(event) && checkConditions(event.conditions ?? [], state) && (!event.choices?.length || event.choices.some(canPick));
  const left = openScenes(place);
  /** The listed scenes that lead on to a scene no place lists, at most four steps back. */
  const openersOf = (event: Scene): Scene[] => {
    const found: Scene[] = [];
    const seen = new Set([event.event_id]);
    let wanted = [event.event_id];
    for (let depth = 0; depth < 4 && wanted.length > 0; depth += 1) {
      const before = left.filter((entry) => !seen.has(entry.event_id) && [entry.next_event_id, ...(entry.choices ?? []).map((choice) => choice.next_event_id)].some((id) => Boolean(id && wanted.includes(id))));
      before.forEach((entry) => seen.add(entry.event_id));
      found.push(...before.filter(listed));
      wanted = before.filter((entry) => !listed(entry)).map((entry) => entry.event_id);
    }
    return found;
  };
  const scenes = left.filter((event) => listed(event) || openersOf(event).length > 0);
  /** The same verdict the card itself prints. */
  const comesCloser = (event: Scene, choice: TraceChoice) => {
    const shift = choiceGoalShift(matrix, goal.id, record, choice.effects ?? [], place, { closedFlags: choiceClosedFlags(event, choice, record.stats, record.flags, record.inventory) });
    return shift !== null && shift.verdict !== "farther";
  };
  const hereFirst = (events: Scene[]) => [...events].sort((one, other) => Number(one.node_id !== place.nodeId) - Number(other.node_id !== place.nodeId) || (one.node_id === place.nodeId && other.node_id === place.nodeId ? Number(other.priority ?? 0) - Number(one.priority ?? 0) : 0));
  type Wanted = { condition: string; need: string; rank: number; serves: (effect: EffectLike) => boolean; lone: string | null };
  const wanted: Wanted[] = rivalParts.length
    ? rivalParts.map((condition) => ({ condition, lone: null, need: `${routeAxisLabel(condition.split("=")[0]) ?? "경로"} 바꾸기`, rank: 1, serves: (effect: EffectLike) => isSet(effect) && effect.target === condition.split("=")[0] && effect.value !== condition.split("=")[1] }))
    : goal.unmet.map((condition) => {
      const parts = condition.split("|").map((part) => part.trim()).filter((part) => partOpen(part, record, place));
      const lone = condition.startsWith("!flag:") ? condition.slice(6) : null;
      return {
        condition,
        need: goalNeed(condition, record, place).replace(/ \((?:지금 [^)]*|아직 고른 적 없음)\)$/u, ""),
        rank: /flag:/u.test(condition) ? 0 : /^route\.strain/u.test(condition) ? 2 : 1,
        serves: (effect: EffectLike) => lone ? false : parts.some((part) => effectServes(part, effect, record.flags)),
        // 「김아라를 잃음」 is settled in the scene that could save her.
        lone,
      };
    });
  // Scenes the map itself can open now and that write a flag a locked scene waits for (a scene missing from its place's event_ids only follows another one).
  const keyScenes = (locked: GoalChapter["events"]) => scenes.filter((event) => canOpen(event) && eventEffects(event).some((effect) => effect.op === "set_flag" && locked.some((entry) => (entry.conditions ?? []).some((condition) => !checkConditions([condition], state) && conditionFlagNames(condition).includes(flagNameOf(effect.target))))));
  const rows = wanted.map((row) => {
    const { lone } = row;
    const serving = scenes.filter((event) => (event.choices ?? []).some((choice) => lone ? setsFlag(choice, lone) : (choice.effects ?? []).some(row.serves)));
    const found = serving
      .map((event) => ({ event, node: nodeOf(event), unlocked: listed(event) && checkConditions(event.conditions ?? [], state), free: canOpen(event) && (event.choices ?? []).some((choice) => canPick(choice) && (lone ? !setsFlag(choice, lone) : (choice.effects ?? []).some(row.serves)) && comesCloser(event, choice)), open: (event.choices ?? []).some((choice) => (choice.effects ?? []).some(row.serves) && checkConditions(choice.conditions ?? [], state)) ? 0 : 1, waits: gateWaits(event, row.serves, state) }))
      .filter((entry) => entry.node?.name && (!visibleNodeIds || visibleNodeIds.has(entry.node.node_id)))
      .sort((left, right) => left.open - right.open);
    const placesOf = (events: Scene[]) => [...new Map(events.map(nodeOf).filter((node) => node?.name && (!visibleNodeIds || visibleNodeIds.has(node.node_id))).map((node) => [node!.node_id, node!])).values()].slice(0, 2);
    // r278: a place whose card waits for a trust or reputation the record does not hold is not offered as the next place; when it is the only one, the line says the number.
    const unlocked = found.filter((entry) => entry.unlocked);
    const free = hereFirst(unlocked.filter((entry) => entry.waits.length === 0 && entry.free).map((entry) => entry.event));
    const waits = free.length === 0 ? unlocked.find((entry) => entry.waits.length > 0)?.waits ?? [] : [];
    const ready = placesOf(free);
    // The scene is locked: send the player to what opens it. Without this the row named 하부 비상벙커, a place with no way out, while its scene was still locked.
    const keyEvents = ready.length > 0 || serving.length === 0 ? [] : hereFirst([...new Set([...keyScenes(serving), ...serving.filter((event) => !listed(event)).flatMap(openersOf).filter(canOpen)])]);
    const keys = placesOf(keyEvents);
    const here = (ready.length > 0 ? free : keyEvents).filter((event) => event.node_id === place.nodeId).map((event) => event.event_id);
    return { ...row, waits, here, unlocks: keys.length > 0, ready: ready.length > 0 || keys.length > 0, nodes: ready.length > 0 ? ready : keys.length > 0 ? keys : placesOf(found.flatMap(({ event }) => listed(event) ? [event] : openersOf(event))) };
  });
  // A place with no road on to another place this path still needs is named last. Without this the row sent the player to 하부 비상벙커 (no way out) for the hidden evidence before 김아라 was rescued.
  const nodes = place.chapter?.nodes ?? [];
  const needed = goal.unmet.map((condition) => scenes.filter((event) => event.node_id && (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => condition.split("|").some((part) => effectServes(part.trim(), effect, record.flags))) || (condition.startsWith("!flag:") && setsFlag(choice, condition.slice(6))))).map((event) => event.node_id!));
  // In the last chapter a condition with no scene left to play is as good as shut: no other place is offered for the rest of the path.
  const lost = chapterNumber(place.chapterId) >= 5 && needed.some((list) => list.length === 0);
  const shutsPath = (row: (typeof rows)[number], node: GoalNode) => lost || goal.unmet.some((condition, index) => condition !== row.condition && needed[index].length > 0 && !needed[index].some((nodeId) => findReachableMapPath(nodes, node.node_id, nodeId, () => true).length > 0));
  const cutsOff = (row: (typeof rows)[number]) => row.nodes.some((node) => shutsPath(row, node));
  const playHere = (row: (typeof rows)[number]) => row.here.length > 0 && !row.unlocks;
  rows.sort((left, right) => Number(!playHere(left)) - Number(!playHere(right)) || Number(left.nodes.length === 0) - Number(right.nodes.length === 0) || Number(!left.ready) - Number(!right.ready) || Number(cutsOff(left)) - Number(cutsOff(right)) || left.rank - right.rank);
  const step = rows[0];
  const later = step.nodes.length > 0 ? step.ready ? null : step.waits.length > 0 ? `${step.waits.map((condition) => `${describeConditions([condition])}, 지금 ${Number(record.stats[GATE.exec(condition)![1]] ?? 0)}`).join(" · ")}` : "아직 잠긴 사건" : chapterNumber(place.chapterId) >= 5 ? null : /ch05_|숨은 증거/u.test(`${step.condition}${step.need}`) && step.rank === 0 && !step.need.startsWith("증거 ") ? "제5장에서 정합니다" : "이 장 뒤에서 정합니다";
  return { need: step.need, places: step.nodes.map((node) => node.name!), nodeIds: step.ready ? step.nodes.filter((node) => node.node_id === place.nodeId || !shutsPath(step, node)).map((node) => node.node_id) : [], hereEventIds: step.here, unlocks: step.unlocks, later };
}

function goalProgress(part: string, record: GoalRecord, place: GoalPlace): number {
  const state = stateOf(record.stats, record.flags, record.inventory);
  if (checkConditions([part], state)) return 1;
  if (part === BUNDLE) return partOpen(BUNDLE, record, place) ? evidenceHeld(record.flags) / 4 : 0;
  const strain = /^route\.strain>=(\d+)$/u.exec(part);
  return strain ? Math.max(0, Number(record.stats["route.strain"] ?? 0)) / Number(strain[1]) : 0;
}

/** The record after a card's own effects, each one applied only when the engine would. */
function recordAfter(record: GoalRecord, effects: ReadonlyArray<EffectLike>): GoalRecord {
  const stats = { ...record.stats };
  const flags = { ...record.flags };
  for (const effect of effects) {
    if (!shouldApplyEffect(effect as Effect, { stats, flags, inventory: record.inventory } as unknown as Pick<GameState, "stats" | "flags" | "inventory">)) continue;
    const target = String(effect.target ?? "");
    if (isSet(effect)) stats[target] = effect.value;
    else if (effect.op === "add_stat" && target.startsWith("route.")) stats[target] = Number(stats[target] ?? 0) + Number(effect.value ?? 0);
    else if (effect.op === "set_flag" || effect.op === "clear_flag") flags[flagNameOf(target)] = effect.op === "set_flag" && (effect.value === undefined ? true : Boolean(effect.value));
  }
  return { stats, flags, inventory: record.inventory };
}

type GoalMove = { weight: number; reason: string };
export type GoalShift = { verdict: "closer" | "farther" | "mixed"; reason: string; met: number; total: number; text: string };

/** What each condition of the aimed ending gains or loses between two records. `closed` = flags the chosen card shuts for good. */
function goalMoves(matrix: readonly EndingMatrixRule[], id: string, before: GoalRecord, after: GoalRecord, place: GoalPlace, closed: ReadonlySet<string> = new Set()): GoalMove[] {
  const conditions = (matrix.find((rule) => rule.ending_id === id)?.conditions ?? []).map(String);
  const moves: GoalMove[] = [];
  for (const condition of conditions) {
    const route = /^(route\.[a-z_]+)=/u.exec(condition)?.[1];
    if (route) {
      const delta = goalProgress(condition, after, place) - goalProgress(condition, before, place);
      if (delta !== 0) moves.push({ weight: delta, reason: `${routeAxisLabel(route) ?? "경로"} 「${routeValueLabel(after.stats[route])}」` });
      continue;
    }
    if (/^route\.strain>=/u.test(condition)) {
      const delta = goalProgress(condition, after, place) - goalProgress(condition, before, place);
      const goalAt = /(\d+)$/u.exec(condition)?.[1];
      if (delta !== 0) moves.push({ weight: delta, reason: Number(after.stats["route.strain"] ?? 0) >= Number(goalAt) ? `누적 부담 ${goalAt} 채움` : `누적 부담 ${Number(after.stats["route.strain"] ?? 0)}/${goalAt}` });
      continue;
    }
    if (condition.startsWith("!flag:")) {
      const name = condition.slice(6);
      if (after.flags[name] === true && before.flags[name] !== true) moves.push({ weight: -2, reason: CONDITION_HINTS[`flag:${name}`] ?? "조건을 닫음" });
      else if (closed.has(name) && before.flags[name] !== true) moves.push({ weight: 2, reason: CONDITION_HINTS[condition] ?? "조건을 채움" });
      continue;
    }
    const parts = condition.split("|").map((part) => part.trim());
    const best = (record: GoalRecord) => Math.max(...parts.map((part) => goalProgress(part, record, place)));
    if (parts.includes(BUNDLE)) {
      if (best(before) === 1) continue;
      if (parts.some((part) => part !== BUNDLE && part.startsWith("flag:") && after.flags[part.slice(5)] === true && before.flags[part.slice(5)] !== true)) moves.push({ weight: 2, reason: "숨은 증거 확보" });
      else if (evidenceHeld(after.flags) > evidenceHeld(before.flags) && partOpen(BUNDLE, before, place)) moves.push({ weight: 1.2, reason: `증거 ${evidenceHeld(after.flags)}/4` });
      else if (partOpen(BUNDLE, before, place) && [...closed].some((name) => EVIDENCE_FLAG.test(name) && before.flags[name] !== true)) moves.push({ weight: -1.2, reason: "증거를 놓침" });
      else if (!partOpen(BUNDLE, before, place) && parts.some((part) => part !== BUNDLE && part.startsWith("flag:") && closed.has(part.slice(5)))) moves.push({ weight: -2, reason: "숨은 증거를 놓침" });
      continue;
    }
    const delta = best(after) - best(before);
    if (delta !== 0) moves.push({ weight: delta * 2, reason: CONDITION_HINTS[condition] ?? "조건" });
    else if (parts.length === 1 && best(before) === 0 && closed.has(condition.slice(5))) moves.push({ weight: -2, reason: `${CONDITION_HINTS[condition] ?? "조건"}을 놓침` });
  }
  const rivalBefore = goalRival(matrix, id, before);
  const rivalAfter = goalRival(matrix, id, after);
  if (Boolean(rivalBefore) !== Boolean(rivalAfter)) moves.push({ weight: rivalAfter ? -1 : 1, reason: rivalAfter ? "다른 결말의 조건이 먼저 갖춰짐" : "먼저 갖춰진 다른 결말이 풀림" });
  return moves.sort((left, right) => Math.abs(right.weight) - Math.abs(left.weight));
}

/** The line on a choice card once a path is aimed at: closer or farther, one reason, and the count after the card. Null when the card changes nothing about it. */
export function choiceGoalShift(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, effects: ReadonlyArray<EffectLike>, place: GoalPlace, context: { closedFlags?: ReadonlySet<string>; /** The card's effects land only when the fight is won. */ ifWon?: boolean; forecastChange?: string } = {}): GoalShift | null {
  if (!matrix || !id) return null;
  const goal = goalStateOf(matrix, id, record, place);
  if (!goal || goal.closed) return null;
  const after = recordAfter(record, effects);
  const moves = goalMoves(matrix, id, record, after, place, context.closedFlags);
  if (moves.length === 0) return null;
  const sum = moves.reduce((total, move) => total + move.weight, 0);
  const verdict = Math.abs(sum) < 0.05 ? "mixed" : sum > 0 ? "closer" : "farther";
  const agree = moves.find((move) => (verdict === "farther" ? move.weight < 0 : move.weight > 0)) ?? moves[0];
  const against = moves.find((move) => (verdict === "farther" ? move.weight > 0 : move.weight < 0));
  const settledByCard = new Set([...(context.closedFlags ?? []), ...effects.filter((effect) => effect.op === "set_flag").map((effect) => flagNameOf(effect.target))]);
  const next = goalStateOf(matrix, id, after, { ...place, chapter: place.chapter });
  // A chapter 5 flag this card decides counts from the card on (the scene is passed by choosing).
  const decided = (matrix.find((rule) => rule.ending_id === id)?.conditions ?? []).map(String).filter((condition) => next?.unmet.includes(condition) && !condition.includes("|") && conditionFlagNames(condition).some((name) => settledByCard.has(name)) && checkConditions([condition], stateOf(after.stats, after.flags, after.inventory))).length;
  const met = (next?.met ?? goal.met) + decided;
  const reason = against ? `${agree.reason}, 대신 ${against.reason}` : agree.reason;
  const head = verdict === "closer" ? "노리는 길에 가까워짐" : verdict === "farther" ? "노리는 길에서 멀어짐" : "노리는 길 조건이 맞바뀜";
  return { verdict, reason, met, total: goal.total, text: `${context.ifWon ? "이기면 " : ""}${head} · ${reason} · 조건 ${met}/${goal.total}${context.forecastChange ? ` · ${context.forecastChange}` : ""}` };
}

/** The settlement's lines: the cards of this chapter that moved the aimed path, the last one for each condition that changed. */
export function goalChapterChoices(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, chapter: GoalChapter | null | undefined, start: GoalRecord, end: GoalRecord & { completedEvents: readonly string[] }, startedWith: readonly string[] = []): Array<{ direction: "closer" | "farther"; reason: string; scene: string; card: string }> {
  if (!matrix || !id || !chapter) return [];
  const place: GoalPlace = { chapter, chapterId: chapter.chapter_id, nodeId: null, completedEvents: startedWith };
  const played = chapter.events.flatMap((event) => (event.choices ?? []).map((choice) => ({ event, choice, at: takenAt(event, choice, end) }))).filter((entry) => entry.at >= startedWith.length).sort((left, right) => left.at - right.at);
  let record: GoalRecord = { stats: start.stats, flags: start.flags, inventory: end.inventory };
  const rows: Array<{ direction: "closer" | "farther"; reason: string; scene: string; card: string; key: string }> = [];
  for (const { event, choice } of played) {
    const after = recordAfter(record, choice.effects ?? []);
    for (const move of goalMoves(matrix, id, record, after, place, choiceClosedFlags(event, choice, record.stats, record.flags, record.inventory))) {
      rows.push({ direction: move.weight > 0 ? "closer" : "farther", reason: move.reason, scene: event.title, card: choice.label, key: move.reason.split(/ → | 쪽| \d/u)[0] });
    }
    record = after;
  }
  const last = new Map(rows.map((row) => [row.key, row]));
  return [...last.values()].map(({ key: _key, ...row }) => row);
}

/** The one line of the 「노리는 길」 row: the path, its count, the next thing to do and where. Null when nothing is aimed at. */
export function goalLineText(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, place: GoalPlace, visibleNodeIds?: ReadonlySet<string>, /** The briefing leaves the places to the map. */ withPlaces = true): string | null {
  const goal = goalStateOf(matrix, id, record, place);
  if (!goal) return null;
  if (goal.closed) return `${goal.name} · 닫힌 길 · ${goal.closed}`;
  const step = place.chapterOver ? null : goalNextStep(matrix, id, record, place, visibleNodeIds);
  return [`${goal.name} ${goal.met}/${goal.total}`, step ? `다음: ${step.need}${withPlaces && step.places.length ? ` — ${step.unlocks ? "먼저 " : ""}${step.places.join(", ")}` : ""}${step.later ? `(${step.later})` : ""}` : place.chapterOver ? "" : "조건을 모두 채웠습니다"].filter(Boolean).join(" · ");
}

/** The same row in the phone bar, where one line of about fifteen letters fits: the count and the place. */
export function goalBarText(matrix: readonly EndingMatrixRule[] | null | undefined, id: string | null | undefined, record: GoalRecord, place: GoalPlace, visibleNodeIds?: ReadonlySet<string>): string | null {
  const goal = goalStateOf(matrix, id, record, place);
  if (!goal) return null;
  if (goal.closed) return "노리는 길 · 닫힌 길";
  const step = goalNextStep(matrix, id, record, place, visibleNodeIds);
  return [`노리는 길 ${goal.met}/${goal.total}`, step?.places[0]].filter(Boolean).join(" · ");
}

export function useRouteGoal(): string | null {
  return useSyncExternalStore(subscribeRouteGoal, readRouteGoal, () => null);
}

/** The chapters from here on, for the lines that look ahead. They are small text files the game loads anyway; until they are in, the lines wait. */
function useGoalChapters(goalId: string | null, chapterId: string | null | undefined): ReadonlyArray<GoalChapter | undefined> {
  const ids = [1, 2, 3, 4, 5].filter((number) => number >= chapterNumber(chapterId)).map((number) => `CH0${number}`);
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!goalId) return undefined;
    let cancelled = false;
    void Promise.allSettled(ids.filter((id) => !contentLoader.getChapter(id)).map((id) => contentLoader.ensureChapter(id))).then((rows) => { if (!cancelled && rows.length) setLoaded((value) => value + 1); });
    return () => { cancelled = true; };
  }, [goalId, chapterId]);
  return goalId ? ids.map((id) => contentLoader.getChapter(id) as unknown as GoalChapter | undefined) : [];
}

/** r278: exported because a scene can be the first screen after a reload. EventScreen read the table without loading it, so its cards had no 「가까워짐 · 멀어짐」 line until a map had been drawn. */
export function useEndingMatrix(): readonly EndingMatrixRule[] | null {
  const [matrix, setMatrix] = useState<readonly EndingMatrixRule[] | null>(() => contentLoader.getChapter("CH05")?.ending_matrix ?? null);
  useEffect(() => {
    if (matrix) return undefined;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then((chapter) => { if (!cancelled) setMatrix(chapter.ending_matrix ?? []); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [matrix]);
  return matrix;
}

/** The chapter settlement's 「노리는 길 2/4 → 3/4」 with the cards of the chapter that moved it, and the list to pick or change the path. */
export const RouteGoalSettlement: React.FC = () => {
  const store = useGameStore();
  const goalId = useRouteGoal();
  const matrix = useEndingMatrix();
  const chapters = useGoalChapters(goalId, store.currentChapterId);
  if (!matrix || !goalId) return <RouteGoalPanel where="result" />;
  const place = goalPlaceOf(store, true);
  const end: GoalRecord = { stats: store.stats, flags: store.flags, inventory: store.inventory };
  const checkpoint = store.chapterCheckpoint?.chapterId === store.currentChapterId ? store.chapterCheckpoint.state as { stats?: Record<string, unknown>; flags?: Record<string, boolean>; completedEvents?: string[] } : null;
  const start: GoalRecord | null = checkpoint?.stats ? { stats: checkpoint.stats, flags: checkpoint.flags ?? {}, inventory: store.inventory } : null;
  const before = start ? goalStateOf(matrix, goalId, start, { ...place, chapterOver: false, nodeId: null, completedEvents: checkpoint?.completedEvents ?? [] }) : null;
  const after = goalStateOf(matrix, goalId, end, place);
  if (!after) return <RouteGoalPanel where="result" />;
  const rows = start ? goalChapterChoices(matrix, goalId, place.chapter, start, { ...end, completedEvents: store.completedEvents }, checkpoint?.completedEvents ?? []) : [];
  // r296 (r295 evals A and C): three lines at most, and a card that pushed the path away is never the one cut.
  const away = rows.filter((row) => row.direction === "farther").slice(-2);
  const kept = new Set([...away, ...rows.filter((row) => row.direction === "closer").slice(0, 3 - away.length)]);
  const shown = rows.filter((row) => kept.has(row));
  const gateLine = goalGateLine(goalGates(matrix, goalId, end, place, chapters), null);
  return (
    <>
      <section className="route-goal-delta tactical-frame" data-part1-goal-delta={`${before?.met ?? after.met}-${after.met}`} aria-label="노리는 길 변화">
        <p><span className="route-goal-delta__label">노리는 길</span> {after.name} <strong>{before && before.met !== after.met ? `${before.met}/${after.total} → ${after.met}/${after.total}` : `${after.met}/${after.total}`}</strong>{after.closed ? ` · 닫힌 길 · ${after.closed}` : rows.length === 0 ? " · 이번 장에서는 그대로" : ""}</p>
        {shown.length ? <ul>{shown.map((row) => <li key={`${row.reason}-${row.card}`} data-goal-move={row.direction}><b>{row.direction === "closer" ? "가까워짐" : "멀어짐"} · {row.reason}</b> 「{row.card}」</li>)}</ul> : null}
        {gateLine ? <p data-part1-goal-gate="true"><b>미리 알 것</b> {gateLine}</p> : null}
      </section>
      <RouteGoalPanel where="result" />
    </>
  );
};

/** The folded 「노리는 길」 row of the settlement, the briefing and the map. Closed it is one line (the path, its count, the next thing to do and where); opened it is the list to pick from. */
export const RouteGoalPanel: React.FC<{ where: "result" | "briefing" | "map"; visibleNodeIds?: ReadonlySet<string>; /** The map's 「다음 행동」 already names this path's next place. */ samePlace?: boolean; /** 「다음 행동」 is a deadline somewhere else. */ deadlineFirst?: boolean }> = ({ where, visibleNodeIds, samePlace = false, deadlineFirst = false }) => {
  const store = useGameStore();
  const goalId = useRouteGoal();
  const matrix = useEndingMatrix();
  const chapters = useGoalChapters(where === "map" ? goalId : null, store.currentChapterId);
  if (!matrix || matrix.length === 0) return null;
  const record: GoalRecord = { stats: store.stats, flags: store.flags, inventory: store.inventory };
  const place = goalPlaceOf(store, where === "result");
  const goal = goalStateOf(matrix, goalId, record, place);
  const finalChapter = store.currentChapterId === "CH05";
  const settled = finalChapter ? settledFinalChapterFlags(matrix, place.chapter?.events, store.completedEvents, store.flags, place.chapter ? { nodes: place.chapter.nodes, nodeId: store.currentNodeId } : undefined) : new Set<string>();
  const lead = leaningRow(matrix, record.stats, record.flags, record.inventory, settled);
  const leadText = lead && lead.met > 0 ? `지금 기록은 ${endingNameFor(matrix, lead.id, record)}에 가장 가까움` : null;
  const meta = goal
    ? where === "result" ? null : samePlace && !goal.closed ? `${goal.name} ${goal.met}/${goal.total} · 다음 행동과 같은 곳` : deadlineFirst && !goal.closed && goal.unmet.length > 0 ? `${goal.name} ${goal.met}/${goal.total} · 지금은 기한이 먼저` : goalLineText(matrix, goalId, record, place, visibleNodeIds, where === "map")
    : where === "map" ? "정하지 않음" : ["정하지 않음", leadText].filter(Boolean).join(" · ");
  // r278: nothing picked at a settlement. The row says so without being opened, names the path the record fills most and one thing this chapter could have added to it.
  const asking = where === "result" && !goal;
  // Chapter 1 has no nearest ending worth the name yet, so it names the path with the most conditions met; later settlements name the forecast's own pick.
  const mostFilled = matrix.map((rule) => goalStateOf(matrix, rule.ending_id, record, place)!).filter((option) => !option.closed && option.met > 0).sort((left, right) => right.met - left.met || right.met / right.total - left.met / left.total)[0] ?? null;
  const byForecast = store.currentChapterId !== "CH01" && Boolean(lead && lead.met > 0);
  const leadGoal = asking ? byForecast && lead ? goalStateOf(matrix, lead.id, record, place) : mostFilled : null;
  const missedHere = leadGoal ? goalMissedHere(matrix, leadGoal.id, { ...record, completedEvents: store.completedEvents }, place) : null;
  const gateLine = where === "map" && goal ? goalGateLine(goalGates(matrix, goalId, record, place, chapters), store.currentChapterId, true) : null;
  const axes = AXES.map((key) => ({ key, label: routeAxisLabel(key) ?? key, value: record.stats[key] })).filter((axis) => axis.value != null && axis.value !== "");
  const forecast = finalChapter ? [closestEndingBriefingLine(matrix, record.stats, record.flags, record.inventory, settled), endingIfEndedNowLine(matrix, record.stats, record.flags, record.inventory, settled)] : [];
  const options = matrix.map((rule) => goalStateOf(matrix, rule.ending_id, record, place)!);
  return (
    <section className="objective-panel tactical-frame ending-compass ending-compass--folded route-goal" aria-label="노리는 길" data-part1-route-goal={goal?.id ?? "none"} data-part1-goal-ask={asking ? "true" : undefined} data-part1-ending-compass={lead?.id} data-compass-mode="goal" data-compass-final={finalChapter ? "true" : undefined}>
      <details className="result-record-fold ending-compass-fold route-goal__fold" data-result-fold="compass">
        <summary role="button">
          <span className="result-record-fold__title">{asking ? store.currentChapterId === "CH01" ? "아직 정하지 않았다. 정하면 다음 장부터 카드에 가까워짐·멀어짐이 적힌다" : "노리는 길을 아직 정하지 않았다" : where === "map" ? "노리는 길" : goal ? where === "result" ? "노리는 길 바꾸기" : "노리는 길" : "노리는 길 고르기"}</span>
          {asking ? leadGoal ? <span className="result-record-fold__meta" data-route-goal-line="true" data-route-goal-lead={leadGoal.id}>{byForecast ? "지금 가장 가까운 결말" : "지금 가장 많이 채운 길"}: {leadGoal.name} {leadGoal.met}/{leadGoal.total}{missedHere ? ` · 이번 장에서 놓친 것: ${missedHere}` : ""}</span> : null
            : meta ? <span className="result-record-fold__meta" data-route-goal-line="true">{meta}</span> : null}
          {gateLine ? <span className="result-record-fold__meta route-goal__gate" data-part1-goal-gate="true">{gateLine}</span> : null}
          <FoldWord open={asking ? "고르기" : "펼치기"} close={asking ? "닫기" : "접기"} />
        </summary>
        <div className="ending-compass-fold__body">
          <fieldset className="route-goal__options">
            <legend>{where === "result" && store.currentChapterId === "CH01" ? "어느 결말을 노릴까요? 다섯 길 모두 필수 목표와 함께 채울 수 있고, 언제든 바꿀 수 있습니다." : "어느 결말을 노릴까요? 언제든 바꿀 수 있습니다."}</legend>
            {[null, ...options].map((option) => {
              const id = option?.id ?? null;
              const checked = (goal?.id ?? null) === id;
              return (
                <label key={id ?? "none"} className="route-goal__option" data-goal-option={id ?? "none"} data-checked={checked ? "true" : undefined} data-closed={option?.closed ? "true" : undefined}>
                  <input type="radio" name={`route-goal-${where}`} value={id ?? ""} checked={checked} disabled={Boolean(option?.closed) && !checked} onChange={() => writeRouteGoal(id)} />
                  <span className="route-goal__text">
                    <strong data-ending-scene-hint={id ?? undefined}>{option ? ENDING_SCENE_HINT[option.id] ?? option.name : "정하지 않고 가기"}</strong>
                    {option ? <span>{option.name}<em>{option.closed ? "닫힌 길" : `조건 ${option.met}/${option.total}`}</em></span> : null}
                    {option ? <small>{option.closed ?? (option.unmet.length ? `할 일: ${option.unmet.map((condition) => plainCondition(condition, record)).join(" · ")}` : option.rival ? `지금은 ${option.rival} 조건이 먼저 갖춰져 있습니다` : "조건을 모두 채웠습니다")}</small> : null}
                  </span>
                </label>
              );
            })}
          </fieldset>
          {axes.length ? <p className="ending-compass-axes">{axes.map((axis) => <span key={axis.key} className="status-chip">{axis.label} · {routeValueLabel(axis.value)}</span>)}</p> : null}
          {forecast.filter(Boolean).map((line) => <p key={line} className="route-goal__forecast">{line}</p>)}
        </div>
      </details>
    </section>
  );
};

/** Phone width (<= 480px); the forecast compass between chapters folds there (about 280px saved). */
function usePhoneCompass(): boolean {
  const query = "(max-width: 480px)";
  const [phone, setPhone] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return undefined;
    const media = window.matchMedia(query);
    const sync = () => setPhone(media.matches);
    sync();
    media.addEventListener?.("change", sync);
    return () => media.removeEventListener?.("change", sync);
  }, []);
  return phone;
}

export const EndingCompass: React.FC<{ retrospectiveEndingId?: string; folded?: boolean; phoneFold?: boolean }> = ({ retrospectiveEndingId, folded = false, phoneFold = false }) => {
  const stats = useGameStore((state) => state.stats);
  const flags = useGameStore((state) => state.flags);
  const inventory = useGameStore((state) => state.inventory);
  const currentChapterId = useGameStore((state) => state.currentChapterId);
  const completedEvents = useGameStore((state) => state.completedEvents);
  const currentNodeId = useGameStore((state) => state.currentNodeId);
  const [matrix, setMatrix] = useState<readonly EndingMatrixRule[] | null>(() => contentLoader.getChapter("CH05")?.ending_matrix ?? null);

  useEffect(() => {
    if (matrix) return;
    let cancelled = false;
    contentLoader.ensureChapter("CH05").then((chapter) => { if (!cancelled) setMatrix(chapter.ending_matrix ?? []); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [matrix]);
  // Gamer review 20/68: between chapters all five endings listed every missing condition — about 700px on a phone for
  // mostly 「미정」. Only the leading ending spells its conditions out; the rest open on request.
  const [showAllNeeds, setShowAllNeeds] = useState(false);
  const isPhone = usePhoneCompass();

  if (!matrix || matrix.length === 0) return null;
  // r268 (r267 eval C1): in chapter 5 a flag condition counts once its deciding event has passed, as it does on the cards and in the briefing; the map said 2/5 where the card and the briefing said 3/5.
  const inFinalChapter = currentChapterId === "CH05" && !retrospectiveEndingId;
  const finale = inFinalChapter ? contentLoader.getChapter("CH05") : null;
  const settledFlags = inFinalChapter ? settledFinalChapterFlags(matrix, finale?.events, completedEvents, flags, finale ? { nodes: finale.nodes, nodeId: currentNodeId } : undefined) : undefined;
  const rows = buildEndingRows(matrix, stats, flags, inventory, retrospectiveEndingId, false, settledFlags);
  const forecastLead = retrospectiveEndingId ? null : resolverLeadRow(rows, matrix, stats, flags, inventory, settledFlags);
  // r295: while the forecast's own row has nothing met, the row a set route already counts for leads the list (the fold kept saying 「아직 뚜렷한 결말이 없습니다」 after the truth route was set).
  const started = forecastLead && forecastLead.met === 0 && closestForecastRow(rows).met > 0 ? closestForecastRow(rows) : null;
  const best = retrospectiveEndingId ? rows.find((row) => row.reached) ?? rows[0] : started ?? forecastLead ?? rows[0];
  // r269 (check M2·M3): the lead row (forecast) or the reached ending (ending screen) is the pointed one — its title, and route words only for what the record meets. Every other row is named as r157 approved.
  const record = { stats, flags, inventory };
  const rowName = (id: string) => endingNameFor(matrix, id, id === best.id && !started ? record : undefined);
  const defaultEnding = Boolean(retrospectiveEndingId) && resolvePart1EndingRule(matrix, (condition) => checkConditions([condition], stateOf(stats, flags, inventory))).basis === "default";
  const foldableNeeds = rows.filter((row) => row.id !== best.id && row.needs.length > 0).length;
  // Gamer review 17 (2026-10-03): between chapters five rows all read 「미발견 결말」 — nothing told them apart. Each unseen
  // ending now carries the route words it leans on, and the closest one is listed first. The ending screen keeps its order.
  // Gamer review 20/66 (2026-10-11): between chapters only the leading ending is listed until 「다른 결말 N곳의 조건 보기」.
  const forecastOrder = [best, ...rows.filter((row) => row.id !== best.id)];
  const listed = retrospectiveEndingId ? rows : showAllNeeds ? forecastOrder : forecastOrder.slice(0, 1);
  const hiddenForecastRows = retrospectiveEndingId ? 0 : rows.length - 1;
  const axes = AXES.map((key) => ({ key, label: routeAxisLabel(key) ?? key, value: stats[key] })).filter((axis) => axis.value != null && axis.value !== "");

  // Gamer review 95 (2026-10-03): on the ending screen the full retrospective (~700px on a phone) folds behind one line
  // that already answers "how close was the nearest other ending".
  const others = rows.filter((row) => !row.reached && row.total > 0);
  const nearest = others.reduce<(typeof rows)[number] | null>((top, row) => (!top || row.met / row.total > top.met / top.total ? row : top), null);
  // r210 (final review N1): an unseen ending is called by its route words (as the chapter 5 briefing does), and a nearest ending with nothing missing says why it still lost instead of printing 「조건 2/2」.
  const nearestName = nearest ? rowName(nearest.id) : "";
  const nearestOverride = nearest && retrospectiveEndingId && nearest.needs.length === 0 ? overriddenBy(matrix, nearest.id, retrospectiveEndingId, stats) : null;
  // r214 (N10): the fold line names the winning ending only; its facts (「통제 경로 → 통제 유지 · …」) stay in the opened row (overrideLine), which kept the 360 fold at 6 lines.
  const foldMeta = nearest
    ? nearestOverride
      ? `다른 결말 ${rows.length - 1}곳 · 그중 가장 가까웠던 ${withTopicParticle(nearestName)} 조건을 모두 채웠지만, 「${nearestOverride.title}」의 조건도 갖춰져 그쪽이 먼저였습니다`
      : `다른 결말 ${rows.length - 1}곳 중 가장 가까웠던 것: ${nearestName} · 조건 ${nearest.met}/${nearest.total}${nearest.needs.length ? ` — ${nearest.needs[0]}` : ""}`
    : `다른 결말 ${rows.length - 1}곳`;
  const overrideLine = (id: string): string => {
    const reason = retrospectiveEndingId ? overriddenBy(matrix, id, retrospectiveEndingId, stats) : null;
    return reason ? `조건은 모두 채웠지만, 「${reason.title}」의 조건${reason.facts ? `(${reason.facts})` : ""}도 갖춰져 그쪽이 먼저였습니다` : "조건은 모두 채웠지만 이번 기록의 다른 흐름이 더 강했습니다";
  };
  const label = <p className="panel-label">{retrospectiveEndingId ? "다른 결말까지 이번 기록에 모자랐던 것" : "결말 조건"}</p>;
  const asFold = Boolean(retrospectiveEndingId && folded) || Boolean(phoneFold && isPhone && !retrospectiveEndingId);
  const forecastFoldMeta = started
    ? `조건이 채워지기 시작한 곳: ${rowName(best.id)} · 조건 ${best.met}/${best.total + best.pending}`
    : best.met === 0 && best.total > 0
    ? "아직 뚜렷한 결말이 없습니다. 조건을 펼쳐 보세요."
    : best.total > 0
    ? `지금은 ${rowName(best.id)} · 조건 ${best.met}/${best.total + best.pending}`
    : `마지막 장에서 ${best.pending}개 결정`;

  return (
    <section className={`objective-panel tactical-frame ending-compass${asFold ? " ending-compass--folded" : ""}`} aria-label={retrospectiveEndingId ? "다른 결말까지 모자랐던 것" : "결말 나침반"} data-part1-ending-compass={best.id} data-compass-final={inFinalChapter ? "true" : undefined} data-compass-mode={retrospectiveEndingId ? "retrospective" : "forecast"}>
      <CompassFold folded={asFold} label={label} meta={retrospectiveEndingId ? foldMeta : forecastFoldMeta} title={retrospectiveEndingId ? "다른 결말까지 모자랐던 것" : "결말 조건 보기"}>
      {!retrospectiveEndingId ? <p className="ending-compass-guide">선택하기 전에 원하는 결말의 조건을 확인하세요. 증거는 초반 장부터 모아야 하고, 제5장에서 정할 조건은 아래에 따로 표시합니다.</p> : null}
      {axes.length ? (
        <p className="ending-compass-axes">
          {axes.map((axis) => <span key={axis.key} className="status-chip">{axis.label} · {routeValueLabel(axis.value)}</span>)}
        </p>
      ) : <p className="ending-compass-axes"><span className="status-chip">아직 정해진 경로 없음</span></p>}
      <ul className="ending-compass-list">
        {listed.map((row) => (
          <li key={row.id} data-leading={row.id === best.id ? "true" : "false"}>
            <strong>{rowName(row.id)}</strong>
            <span className="ending-compass-dots" role="img" aria-label={row.total > 0 ? `조건 ${row.met}/${row.total + row.pending}` : `마지막 장에서 ${row.pending}개 결정`}>
              {/* r210 (final review N7): the dots match the written count (met/total+pending); conditions chapter 5 settles are empty outlines. */}
              {Array.from({ length: row.total + row.pending }, (_, index) => <i key={index} data-met={index < row.met ? "true" : "false"} data-pending={index >= row.total ? "true" : undefined} />)}
            </span>
            <small>
              {row.reached
                ? (row.needs.length > 0 ? `이번 결말 · 조건 ${row.met}/${row.total} · 조건을 다 채운 결말이 없어 ${defaultEnding ? "기본 결말인" : "가장 가까운"} 이곳으로 이어졌습니다` : "이번 결말")
                : row.total > 0
                  ? `${row.met}/${row.total + row.pending}${row.pending ? ` · 마지막 장에서 ${row.pending}개 결정` : ""}`
                  : `마지막 장에서 ${row.pending}개 결정`}
            </small>
            {!row.seen && ENDING_SCENE_HINT[row.id] ? <small className="ending-compass-scene" data-ending-scene-hint={row.id}>{ENDING_SCENE_HINT[row.id]}</small> : null}
            {row.needs.length && (retrospectiveEndingId || showAllNeeds || row.id === best.id) ? <small className="ending-compass-need" data-need-count={row.needs.length}>{row.reached ? "못 채운 조건" : retrospectiveEndingId ? "갈린 지점" : "필요"} · {row.needs.join(" · ")}</small> : null}
            {!retrospectiveEndingId && row.pendingNeeds.length > 0 ? <small className="ending-compass-need">제5장에서 결정 · {row.pendingNeeds.join(" · ")}</small> : null}
            {retrospectiveEndingId && !row.reached && row.needs.length === 0 && row.total > 0 ? <small className="ending-compass-need" data-need-count="0">{overrideLine(row.id)}</small> : null}
          </li>
        ))}
      </ul>
      {!retrospectiveEndingId && (hiddenForecastRows > 0 || foldableNeeds > 0) ? (
        <button type="button" className="ending-compass-more" aria-expanded={showAllNeeds} data-hidden-rows={showAllNeeds ? 0 : hiddenForecastRows} onClick={() => setShowAllNeeds((value) => !value)}>
          {showAllNeeds ? "가장 가까운 결말만 보기" : `다른 결말 ${Math.max(hiddenForecastRows, foldableNeeds)}곳의 조건 보기`}
        </button>
      ) : null}
      </CompassFold>
    </section>
  );
};

/** r282: 「펼치기」「접기」「고르기」 were drawn by CSS alone, so a screen reader and a text search had no name for the fold. Both words are in the page; result-polish.css shows the one that fits the state. */
export const FoldWord: React.FC<{ open?: string; close?: string }> = ({ open = "펼치기", close = "접기" }) => (
  <span className="fold-word"><span className="fold-word__open">{open}</span><span className="fold-word__close">{close}</span></span>
);

const CompassFold: React.FC<{ folded: boolean; label: React.ReactNode; meta: string; title: string; children: React.ReactNode }> = ({ folded, label, meta, title, children }) => {
  if (!folded) return <>{label}{children}</>;
  return (
    <details className="result-record-fold ending-compass-fold" data-result-fold="compass">
      <summary role="button">
        <span className="result-record-fold__title">{title}</span>
        <span className="result-record-fold__meta">{meta}</span>
        <FoldWord />
      </summary>
      <div className="ending-compass-fold__body">{children}</div>
    </details>
  );
};
