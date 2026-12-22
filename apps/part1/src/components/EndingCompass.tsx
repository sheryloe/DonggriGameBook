import React, { useEffect, useState } from "react";
import { contentLoader } from "../loaders/contentLoader";
import { checkConditions, describeConditions } from "../engine/conditions";
import { useGameStore } from "../store/gameStore";
import { shouldApplyEffect } from "../engine/effectConditions";
import type { Effect, GameState } from "../types/game";
import { findReachableMapPath } from "../utils/chapterMapLayout";
import { routeAxisLabel, routeValueLabel, withDirectionParticle, withObjectParticle, withSubjectParticle, withTopicParticle } from "../utils/koreanLabels";
import { resolvePart1EndingRule } from "@donggrol/app-runtime/ending-resolver";
import type { EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";
import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";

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
    const current = raw == null || raw === "" ? "미정" : routeValueLabel(raw);
    return `${routeAxisLabel(routeValue[1]) ?? "경로"} → ${routeValueLabel(routeValue[2])} (지금 ${current})`;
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

/** r267: for an ending no record fully met, which scene settled each missing condition and which card of that scene fills it. Everything is read from the chapter's own choices and the finished scenes; a condition with no such scene gives no line. */
export function endingMissedChoiceLines(
  chapterOf: (chapterId: string) => TraceChapter | null | undefined,
  unmet: readonly string[],
  state: { stats: Record<string, unknown>; flags: Record<string, boolean>; completedEvents: readonly string[] },
): string[] {
  const finale = chapterOf("CH05");
  if (!finale) return [];
  const taken = (choice: { next_event_id?: string | null }) => (/_OUTCOME_/u.test(choice.next_event_id ?? "") ? state.completedEvents.lastIndexOf(choice.next_event_id!) : -1);
  const sets = (choice: ChoiceLike, target: string, value: unknown) => (choice.effects ?? []).some((effect) => (effect.op === "set_value" || effect.op === "set_route") && effect.target === target && effect.value === value);
  const itemName = (itemId: string) => contentLoader.getItem(itemId)?.name_ko ?? itemId;
  return unmet.flatMap((condition) => {
    const route = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
    if (route) {
      const last = finale.events.flatMap((event) => (event.choices ?? []).filter((choice) => sets(choice, route[1], state.stats[route[1]])).map((choice) => ({ event, choice, at: taken(choice) })))
        .filter((entry) => entry.at >= 0).sort((left, right) => right.at - left.at)[0];
      if (!last) return [];
      const other = (last.event.choices ?? []).find((choice) => sets(choice, route[1], route[2]));
      const asks = other?.conditions?.length ? `(고르려면 ${describeConditions(other.conditions, itemName)})` : "";
      return [`제5장 「${last.event.title}」에서 「${last.choice.label}」 카드를 골라 ${routeAxisLabel(route[1]) ?? "경로"} 값이 ${withDirectionParticle(`「${routeValueLabel(state.stats[route[1]])}」`)} 정해졌습니다.${other ? ` 이 조건을 채우는 카드는 같은 장면의 「${other.label}」입니다${asks}.` : ""}`];
    }
    if (!/part1_evidence_bundle_complete/u.test(condition)) return [];
    const missing = [1, 2, 3, 4].filter((number) => state.flags[`part1_evidence_ch0${number}`] !== true).map((number) => {
      const scene = chapterOf(`CH0${number}`)?.events.find((event) => (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effect.op === "set_flag" && effect.target === `flag:part1_evidence_ch0${number}`)));
      return scene ? `제${number}장 「${scene.title}」` : `제${number}장`;
    });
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
      return routeValue ? [`${routeAxisLabel(routeValue[1]) ?? "경로"} 「${routeValueLabel(routeValue[2])}」`] : [`누적 부담 ${Number(stats["route.strain"] ?? 0)}`];
    }
    if (condition.includes("|")) return /evidence/u.test(condition) ? ["증거 확보"] : [];
    return CONDITION_HINTS[condition] ? [CONDITION_HINTS[condition]] : [];
  });
}

/** What the record held for one condition of an ending, as a value (not what the ending asks for). Alternatives (「a|b」) name no single value and are left out. */
function conditionFact(condition: string, stats: Record<string, unknown>): string | null {
  if (condition.includes("|")) return null;
  const routeValue = /^(route\.[a-z_]+)=([a-z_]+)$/u.exec(condition);
  if (routeValue) return `${routeAxisLabel(routeValue[1]) ?? "경로"} → ${routeValueLabel(routeValue[2])}`;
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

export type ChoiceEndingShift = { text: string; verdict: "farther" | "closer" | "same"; endingName: string; silent: boolean };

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
        shifts.push(`${axis.includes(value) ? `${value} 쪽으로` : `${withObjectParticle(axis)} ${withDirectionParticle(value)}`} ${unset ? "정함" : "바꿈"}`);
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
  const best = retrospectiveEndingId ? rows.find((row) => row.reached) ?? rows[0] : resolverLeadRow(rows, matrix, stats, flags, inventory, settledFlags);
  // r269 (check M2·M3): the lead row (forecast) or the reached ending (ending screen) is the pointed one — its title, and route words only for what the record meets. Every other row is named as r157 approved.
  const record = { stats, flags, inventory };
  const rowName = (id: string) => endingNameFor(matrix, id, id === best.id ? record : undefined);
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
  const forecastFoldMeta = best.met === 0 && best.total > 0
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

const CompassFold: React.FC<{ folded: boolean; label: React.ReactNode; meta: string; title: string; children: React.ReactNode }> = ({ folded, label, meta, title, children }) => {
  if (!folded) return <>{label}{children}</>;
  return (
    <details className="result-record-fold ending-compass-fold" data-result-fold="compass">
      <summary>
        <span className="result-record-fold__title">{title}</span>
        <span className="result-record-fold__meta">{meta}</span>
      </summary>
      <div className="ending-compass-fold__body">{children}</div>
    </details>
  );
};
