import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keyFightLostBefore, recordKeyFightDefeat } from "../utils/runClock";

import { FoldWord } from "../components/EndingCompass";
import { useGameStore } from "../store/gameStore";
import { contentLoader } from "../loaders/contentLoader";
import { eventRunner } from "../engine/eventRunner";
import { chapterLabel, withObjectParticle, withTopicParticle } from "../utils/koreanLabels";
import { getPlayerSettings, isSettingsPanelOpen, subscribeSettingsPanel } from "../utils/playerSettings";
import { playBattleAction, playBossReveal, playCombatJudgement, playFrameCue, playPressureRise, playSignalBurst, playResultReveal } from "../utils/audio";
import { startPart1Bgm } from "../utils/bgm";
import { isItemEligibleForChapter } from "../utils/itemSemantics";
import { itemUseHelpsNow } from "../utils/itemUseAvailability";
import { checkConditions } from "../engine/conditions";
import { fastestMapRouteHours } from "../utils/chapterMapLayout";
import { LOW_STAMINA_WARNING, REST_ADVICE_AT, getSafehouseRestAvailability } from "../utils/safehouseRest";
import { getItemUseEffect, isRestEligibleNode } from "../utils/survival";
import { applyFrameTone, frameToneLabel, part1FrameTone, runFrameCue } from "../utils/frameFx";
import { markInteraction } from "../utils/telemetry";
import { shouldApplyEffect } from "../engine/effectConditions";
import type { EncounterPattern, PatternTag } from "../utils/encounterPatterns";
import {
  EXHAUSTION_NOTE, PRESSURE_OVERFLOW_RATIO, isExhausted, boundedRecoveryGain, winBreatherGain, bossRuleLabel, canAffordEncounterPattern, chancePercent, partialChancePercent, chapterEncounterHint, encounterReadByRounds, ensureAffordableEncounterPatterns, orderOfferedPatterns, pickEncounterPatterns, previewEncounterPattern, repeatNote, repeatShortNote, bossSecondPhaseNote, BOSS_SECOND_MOVE, SECOND_PHASE_PERCENT, encounterBossProfile, inBossSecondPhase, resolveEncounterPattern, survivalLoadoutBonus, OBSERVED_CHANCE_BONUS, THREAT_MOVES, THREAT_MOVE_WORTH, BOSS_RELIEF_CAP, SURE_PRICE_BAND, SURE_PRICE_PER_POINT, SURE_PRICE_KNEE, SURE_PRICE_SLOW_PER_POINT, SURE_PRICE_CAP, handSureFloor, threatMoveAnswered, threatMoveCardNote, threatMoveExplain, threatMoveFor, type EncounterPatternPreview, type EncounterResolution, encounterSettlement, settlementAfterEffects, fatalLoseLine, ENCOUNTER_HAND_STORAGE_KEY, encodeEncounterHand, restoreEncounterHand } from "../utils/encounterResolver";

import "../styles/battle-polish.css";

// r270: what a card does, in a word, for the unfolded card (it was a glyph before the name; ◎ read as a recommendation).
function patternKind(tags: readonly PatternTag[] = []): string | null {
  if (tags.includes("medical")) return "회복";
  if (tags.includes("observe")) return "살피기";
  if (tags.includes("weapon") || tags.includes("barrier") || tags.includes("armor")) return "막기";
  if (tags.includes("decoy") || tags.includes("signal")) return "유인";
  if (tags.includes("stealth") || tags.includes("retreat")) return "숨기·물러나기";
  if (tags.includes("water") || tags.includes("light") || tags.includes("utility")) return "주변 이용";
  return null;
}
const ENEMY_ART_KEY_MAP: Record<string, string> = {
  erosion_basic: "threat_p1_ch01_broadcast_hall_infected",
  // Gamer review 86: the CH01 boss scene already uses the painterly 「편집괴」 (boss_editing_aberration, same set as the
  // CH02/CH03 bosses); the encounter swapped in a flat, bright TV-robot illustration from an older pass.
  editing_aberration: "boss_editing_aberration",
  mirror_core_lines: "boss_mirror_lines",
  picker_prime: "boss_picker_prime",
  sluice_sac_cheongeum: "boss_cheongeum",
  vista_amalgam_glassgarden: "boss_glassgarden",
  gate_mauler: "threat_gate_mauler_v01",
  // 2026-10-03: the CH02–CH05 regular infected had no figure (the stage fell back to the scene art); painted in the
  // same oil set. Literal paths resolve through the media index like every other runtime image.
  floater: "/generated/images/threat_floater.webp",
  windowling: "/generated/images/threat_windowling.webp",
  sorter: "/generated/images/threat_sorter.webp",
  echoer: "/generated/images/threat_echoer.webp",
};

type SignalPopupType = "distance" | "risk" | "noise";

interface SignalPopup {
  id: number;
  label: string;
  type: SignalPopupType;
}

function safeEnemyName(name: string | undefined, enemyGroupId: string): string {
  const brokenName = name ? /\?\?/u.test(name) || [...name].some((ch) => ch.charCodeAt(0) === 0xfffd || ch.charCodeAt(0) === 0x5360) : true;
  if (name && !brokenName) return name;
  if (enemyGroupId.includes("ch01") || enemyGroupId.includes("broadcast") || enemyGroupId.includes("aberration")) return "편집괴 잔향";
  if (enemyGroupId.includes("ch02") || enemyGroupId.includes("sluice") || enemyGroupId.includes("water")) return "청음낭 울림";
  if (enemyGroupId.includes("ch03") || enemyGroupId.includes("garden")) return "유리정원 반사체";
  if (enemyGroupId.includes("ch04") || enemyGroupId.includes("picker")) return "피커 집게선";
  if (enemyGroupId.includes("ch05") || enemyGroupId.includes("mirror") || enemyGroupId.includes("lines")) return "미러 회선";
  if (enemyGroupId.includes("human") || enemyGroupId.includes("raider")) return "무장 생존자";
  return "침식자 접근";
}

// Gamer review 34/39: the pressure gauge is a percentage of the encounter's own maximum (36-48 units for ordinary
// threats, 85-95 for bosses), but cards, stamps and popups printed raw units — 「거리 -28」 moved the bar by 23%. Every
// distance figure is now gauge percent. Signed: a failure's relief is negative (pressure rises) and stays negative here.
function gaugePercent(units: number, gaugeMax: number): number {
  const magnitude = Math.max(1, Math.round((Math.abs(units) / Math.max(1, gaugeMax)) * 100));
  return units < 0 ? -magnitude : magnitude;
}

function reliefRangeLabel(relief: readonly [number, number], gaugeMax: number, capUnits = Infinity): string {
  const cap = Math.max(0, capUnits);
  const a = Math.abs(gaugePercent(Math.min(Math.abs(relief[0]), cap), gaugeMax)), b = Math.abs(gaugePercent(Math.min(Math.abs(relief[1]), cap), gaugeMax));
  const low = Math.min(a, b), high = Math.max(a, b);
  return low === high ? `${low}%` : `${low}-${high}%`;
}

/**
 * 「압박 −30~45%」 when the outcome opens distance; 「압박 최대 +15%」 when it closes it (a failure raises the pressure).
 * r131 review 35/39 + bugs 2·3 (2026-10-13): pressure is clamped to 0..maxThreatPressure × PRESSURE_OVERFLOW_RATIO
 * (gameStore.updateThreatPressure), so with `pressureNow` (units) the range is cut to what can actually move — a success
 * cannot open more distance than the pressure left, a failure cannot add more than the headroom, and at the cap the
 * failure says 「압박 이미 최대」 instead of a rise that will not happen.
 */
function reliefLabel(relief: readonly [number, number], gaugeMax: number, pressureNow?: number): string {
  if (relief[1] < 0) {
    if (pressureNow === undefined) return `압박 최대 +${reliefRangeLabel(relief, gaugeMax)}`;
    const headroom = Math.max(0, gaugeMax * PRESSURE_OVERFLOW_RATIO - pressureNow);
    return headroom <= 0 ? "압박 이미 최대" : `압박 최대 +${reliefRangeLabel(relief, gaugeMax, headroom)}`;
  }
  return `압박 −${reliefRangeLabel(relief, gaugeMax, pressureNow === undefined ? Infinity : pressureNow).replace("-", "~")}`;
}

/** Signed gauge percent of the change the store actually applied (positive = distance opened, negative = pressure rose). */
function appliedReliefPercent(pressureBefore: number, pressureAfter: number, gaugeMax: number): number {
  const units = pressureBefore - pressureAfter;
  return Math.abs(units) < 1e-9 ? 0 : gaugePercent(units, gaugeMax);
}

// A low card can leave the settlement above the viewport. A stable ref reveals it only on mount.
function focusSettlement(node: HTMLDivElement | null) {
  if (!node) return;
  (node.querySelector<HTMLElement>("[data-part1-settlement-next]") ?? node).focus({ preventScroll: true });
  node.scrollIntoView({ block: node.offsetHeight > window.innerHeight ? "start" : "center", behavior: "instant" });
}

/** A fatal roll is not a success chance: no 6–94% clamp — tiny risks read 「<1」, certain ones 「100」. */
function fatalPercent(chance: number): string {
  if (!(chance > 0)) return "0";
  if (chance >= 0.995) return "100";
  if (chance < 0.01) return "<1";
  return String(Math.round(chance * 100));
}

/**
 * r126 review (2026-10-03): the log printed the pattern's own line as written, so a failure could read
 * 「[실패] 스피커 잡음이 모든 방향을 흔들었지만 한 걸음은 물러났다.」 — a fail tag on a retreat. The tag now always names the
 * real outcome, a failure line never keeps a "…지만 (got away)" clause, and the pressure a failure adds is said in
 * failure terms (「거리가 좁혀졌다 (압박 +15%)」; gamer review 34/38: a failure now raises the pressure). A
 * non-negative `reliefPercent` on a failure (legacy callers) keeps the old 「…밖에 줄지 않았다」 wording.
 */
export function battleOutcomeLogLine(input: {
  outcome: "success" | "partial" | "failure";
  text: string;
  chancePercent: number;
  reliefPercent: number;
  /** r131 bug 2: the failure would have raised the pressure but it was already at its cap (applied change 0). */
  pressureAtCap?: boolean;
}): string {
  const tagMatch = /^\s*\[([^\]]+)\]\s*/u.exec(input.text);
  const ownTag = tagMatch?.[1]?.trim() ?? null;
  let body = (tagMatch ? input.text.slice(tagMatch[0].length) : input.text).trim();
  let tag: string;
  if (input.outcome === "success") tag = ownTag && !/실패|부분/u.test(ownTag) ? ownTag : "성공";
  else if (input.outcome === "partial") tag = ownTag && /부분/u.test(ownTag) ? ownTag : "부분 성공";
  else tag = "실패";
  if (input.outcome === "failure") {
    // 「…흔들었지만 한 걸음은 물러났다」 → 「…흔들었다」: the concessive clause claimed the escape the tag denies.
    const concessive = /(.+?)지만\s+[^.]*?(물러났|빠져나왔|벌었|피했|열렸|빠졌)[^.]*\.?$/u.exec(body);
    if (concessive) body = `${concessive[1]}다.`;
    if (!/[.!?]$/u.test(body)) body += ".";
    body += input.pressureAtCap
      ? " 거리를 벌리지 못했다 (압박은 이미 최대)."
      : input.reliefPercent < 0
        ? ` 거리가 좁혀졌다 (압박 +${Math.abs(input.reliefPercent)}%).`
        : ` 압박은 ${input.reliefPercent}%밖에 줄지 않았다.`;
  } else if (!/[.!?]$/u.test(body)) {
    body += ".";
  }
  // r129 review 39 (2026-10-12): the 「성공률 N%.」 tail repeated on every log line (≈517 per run) what the card and the
  // readout above already show; the log keeps the outcome only. `chancePercent` stays in the input for callers.
  return `[${tag}] ${body}`;
}

function outcomeCostLabel(outcome: EncounterPatternPreview["partial"], gaugeMax = 100, pressureNow?: number): string {
  const parts = [reliefLabel(outcome.pressureRelief, gaugeMax, pressureNow)];
  const deltas = outcome.exposureStatDeltas;
  if ((deltas.injury ?? 0) > 0) parts.push(`부상 +${deltas.injury}`);
  // Gamer review 9/24: `infection` is the 「감염 위험」 gauge that ends a run (HUD, onboarding); the encounter screen
  // called it 「오염」, which on the map is the separate contamination stat. Use the HUD label for the infection gauge.
  if ((deltas.infection ?? 0) > 0) parts.push(`감염 위험 +${deltas.infection}`);
  if ((deltas.noise ?? 0) > 0) parts.push(`소음 +${deltas.noise}`);
  if ((deltas.mental ?? 0) < 0) parts.push(`판단력 ${deltas.mental}`);
  if ((deltas.stamina ?? 0) < 0) parts.push(`추가 기력 ${deltas.stamina}`);
  if (outcome.fatalChance > 0) parts.push(`치명 ${fatalPercent(outcome.fatalChance)}%`);
  if (outcome.bossProfile) parts.push("보스 반영");
  return parts.join(" / ");
}

/**
 * Gamer review 37/9: 「상처를 묶고 버틴다」 said 「부상 -8」 and left the player to subtract. This is the same number
 * applyResolution writes — preview.success.statDeltas is the merged state-outcome + exposure delta for a forced
 * success — applied to the gauge the way updateStat clamps it (0..100, shown with Math.ceil like the meter).
 */
// r275: a partial success heals too (half); that line keeps a gauge that ends where it was, because the listed 「부상 +2」 is cancelled there.
function recoveryAfterLine(outcome: EncounterPatternPreview["success"], injuryNow: number, infectionNow: number, partial = false): string | null {
  const parts: Array<{ text: string; drop: number }> = [];
  const injuryDelta = outcome.statDeltas.injury ?? 0;
  const infectionDelta = outcome.statDeltas.infection ?? 0;
  if ((outcome.stateOutcome.statDeltas.injury ?? 0) < 0 && injuryDelta !== 0) {
    parts.push({ text: `부상 ${Math.ceil(injuryNow)}% → ${Math.max(0, Math.min(100, Math.ceil(injuryNow + injuryDelta)))}%`, drop: Math.abs(injuryDelta) });
  }
  if ((outcome.stateOutcome.statDeltas.infection ?? 0) < 0 && infectionDelta !== 0) {
    parts.push({ text: `감염 위험 ${Math.ceil(infectionNow)}% → ${Math.max(0, Math.min(100, Math.ceil(infectionNow + infectionDelta)))}%`, drop: Math.abs(infectionDelta) });
  }
  // r183 (row 32): the folded card names the larger recovery only (four number tokens became two); the unfolded 「회복」 chip still lists both.
  // r270: 「부상 0% → 0%」 recovers nothing, so the card does not say it.
  const real = parts.filter((part) => { const [from, to] = [...part.text.matchAll(/(\d+)%/gu)].map((match) => match[1]); return partial || from !== to; });
  real.sort((left, right) => right.drop - left.drop);
  return real.length > 0 ? `${partial ? "부분 성공 시" : "성공 시"} ${real.map((part) => part.text).join(" · ")}` : null;
}

/** r275: what heals most on a clean success, as one number for the folded card (「부상 −12」). The before and after of every gauge stay in bp-cost-* and the opened numbers. */
function recoveryDropLabel(line: string | null): string | null {
  const drops = [...(line ?? "").matchAll(/(부상|감염 위험) (\d+)% → (\d+)%/gu)].map((match) => ({ name: match[1], drop: Number(match[2]) - Number(match[3]) })).filter((row) => row.drop > 0);
  drops.sort((left, right) => right.drop - left.drop);
  return drops[0] ? `${drops[0].name} −${drops[0].drop}` : null;
}

function stateBenefitLabel(outcome: EncounterPatternPreview["partial"]): string | null {
  const deltas = outcome.stateOutcome.statDeltas;
  const parts = [];
  if ((deltas.injury ?? 0) < 0) parts.push(`부상 ${deltas.injury}`);
  if ((deltas.infection ?? 0) < 0) parts.push(`감염 위험 ${deltas.infection}`);
  if ((deltas.contamination ?? 0) < 0) parts.push(`오염 ${deltas.contamination}`);
  return parts.length > 0 ? parts.join(" / ") : null;
}

// Use the same total as applyResolution. The escape breather is awarded separately, only after a win.
function successStaminaCost(preview: EncounterPatternPreview, stamina: number): number {
  return Math.min(stamina, Math.max(0, -(preview.success.statDeltas.stamina ?? 0)));
}

/** r295: from this much noise a failure's noise is named on the folded card. */
const LOUD_FAILURE_NOISE = 10;
/** r296 (r295 eval A): from this much more stamina than a success takes, a failure's stamina is named on the folded card (「기력 −8」 went 97 to 80 on a failure). */
const HEAVY_FAILURE_STAMINA = 5;

/** The folded card's numbers: the price of a success, everything a failure costs with the run-ending gauges first, and the fatal chance on its own. */
function keyCostLine(preview: EncounterPatternPreview, stats: Record<string, unknown>, gaugeMax: number, pressureNow: number) {
  const stamina = Math.max(0, Number(stats.stamina ?? 0));
  const price = successStaminaCost(preview, stamina);
  const left = Math.round((stamina - price) * 10) / 10;
  const failure: string[] = [];
  // The failure total includes the base price. Exposure alone omits that cost.
  const { fatalChance, statDeltas: deltas } = preview.failure;
  if ((deltas.injury ?? 0) > 0) failure.push(`부상 +${deltas.injury}`);
  if ((deltas.infection ?? 0) > 0) failure.push(`감염 위험 +${deltas.infection}`);
  const noiseGain = Math.min(deltas.noise ?? 0, Number(stats.maxNoise ?? 200) - Number(stats.noise ?? 0));
  const staminaLoss = Math.min(stamina, -(deltas.stamina ?? 0));
  const mentalLoss = Math.min(Number(stats.mental ?? 0), -(deltas.mental ?? 0));
  if (noiseGain > 0) failure.push(`소음 +${noiseGain}`);
  if (staminaLoss > 0) failure.push(`기력 −${staminaLoss}`);
  if (mentalLoss > 0) failure.push(`판단력 −${mentalLoss}`);
  if (preview.failure.pressureRelief[1] < 0 && gaugeMax * PRESSURE_OVERFLOW_RATIO > pressureNow) failure.push(reliefLabel(preview.failure.pressureRelief, gaugeMax, pressureNow));
  const partial = preview.partial.fatalChance;
  const fatal = fatalChance > 0 || partial > 0 ? `치명 ${fatalPercent(fatalChance)}%${partial > 0 ? ` (부분도 ${fatalPercent(partial)}%)` : ""}` : null;
  // r275: the folded card names one cost of a failure: the gauge it would fill, otherwise the larger of injury and infection, otherwise the first cost there is.
  const injuryAfter = Number(stats.injury ?? 0) + (deltas.injury ?? 0);
  const infectionAfter = Number(stats.infection ?? 0) + (deltas.infection ?? 0);
  const injuryFills = injuryAfter >= Number(stats.maxInjury ?? 100);
  const infectionFirst = !injuryFills && (infectionAfter >= Number(stats.maxInfection ?? 100) || (deltas.infection ?? 0) > (deltas.injury ?? 0));
  const worst = (infectionFirst ? failure.find((entry) => entry.startsWith("감염 위험")) : null) ?? failure[0] ?? null;
  // r290: a face names two costs of a failure. The gauges that end the run come first, then the larger of the others; stamina only where a failure takes more of it than a success, which the chance line prices.
  const amount = (entry: string) => Math.abs(Number(/[+−-]\s*(\d+(?:\.\d+)?)/u.exec(entry)?.[1] ?? 0));
  const others = failure.filter((entry) => entry !== worst && !entry.startsWith("압박") && (!entry.startsWith("기력") || staminaLoss > price));
  const rank = (entry: string) => (/^(부상|감염 위험)/u.test(entry) ? 1 : 0);
  others.sort((left2, right2) => rank(right2) - rank(left2) || amount(right2) - amount(left2));
  // r295: a large noise gain takes the second place; the smaller of injury and infection stays in the unfolded card.
  const second = Number(others.length ? amount(others[0]) : 0);
  const loud = noiseGain >= LOUD_FAILURE_NOISE && noiseGain >= second * 2 && injuryAfter < 80 && infectionAfter < 80 ? others.find((entry) => entry.startsWith("소음")) : undefined;
  const top = [...(worst ? [worst] : []), ...(loud ? [loud] : others)].slice(0, 2);
  const heavyStamina = staminaLoss - price >= HEAVY_FAILURE_STAMINA ? `기력 −${staminaLoss}` : null;
  return { top, heavyStamina, heavyStaminaGap: staminaLoss - price, amount, stamina: price > 0 && left < 30 ? (left <= 0 ? "탈진" : `남음 ${left}`) : null, left, failure, worst, fatal, fatalWorst: fatalPercent(Math.max(fatalChance, partial)), fatalShown: Math.max(fatalChance, partial) >= 0.01, price };
}

/** r275: whether this card can end the record from the gauges as they stand, by the cost of a partial result or of a failure. */
function gaugeReach(preview: EncounterPatternPreview, stats: Record<string, unknown>): "failure" | "partial" | null {
  const fills = (deltas: { injury?: number; infection?: number }) => ((deltas.injury ?? 0) > 0 && Number(stats.injury ?? 0) + (deltas.injury ?? 0) >= Number(stats.maxInjury ?? 100)) || ((deltas.infection ?? 0) > 0 && Number(stats.infection ?? 0) + (deltas.infection ?? 0) >= Number(stats.maxInfection ?? 100));
  return fills(preview.partial.statDeltas) ? "partial" : fills(preview.failure.statDeltas) ? "failure" : null;
}

/** r270: how a card differs from the others in this hand, in one phrase. Every part is read from the preview: the relief against the gauge, the injury and infection of a failure, the noise and the healing of a success. */
function traitLabel(card: { ends: "sure" | "maybe" | null; risky: boolean; lightest: boolean; quiet: boolean; heals: boolean }): { text: string; tone: "risk" | "safe" | "plain" } | null {
  const end = card.ends === "sure" ? "바로 이탈" : card.ends === "maybe" ? "이탈 가능" : null;
  if (card.risky) return { text: end ? `위험하지만 ${end}` : "위험하고 끝나지 않음", tone: "risk" };
  if (card.heals) return { text: end ? "회복하면서 이탈" : "회복 · 끝나지 않음", tone: "safe" };
  if (card.lightest) return { text: end ? "실패해도 덜 다침" : "덜 다치지만 끝나지 않음", tone: "safe" };
  if (card.quiet) return { text: end ? "조용히 이탈" : "조용하지만 끝나지 않음", tone: "safe" };
  return end ? null : { text: "끝나지 않음", tone: "plain" };
}
/** r290: which of the cards that answer the threat's move carry 「잘 듣는다」: all of them up to two, else the two with the best chance. */
export function markedAnswers(answers: ReadonlyArray<{ id: string; chance: number }>): string[] {
  return (answers.length <= 2 ? [...answers] : [...answers].sort((left, right) => right.chance - left.chance).slice(0, 2)).map((entry) => entry.id);
}
/** Whether a clean success on this card ends the encounter from where the gauge stands now. */
function escapeReachLabel(preview: EncounterPatternPreview, threatPressure: number): string | null {
  if (!(threatPressure > 0)) return null;
  const [low, high] = preview.success.pressureRelief;
  if (low >= threatPressure) return "성공하면 이탈";
  if (high >= threatPressure) return "성공하면 이탈 가능";
  return null;
}

function staminaAfterLabel(cost: number, stamina: number): string {
  const left = Math.max(0, Math.round((stamina - cost) * 10) / 10);
  return left <= 0 ? `기력 ${cost} → 남음 0 · 탈진` : `기력 ${cost} → 남음 ${left}`;
}

// Gamer review 38: bosses already differ in the resolver — each one rewards one kind of response (encounterResolver
// `bossProfile` chance terms) — but the only trace of that on screen was the intro card and the after-the-fact log.
// Cards whose response is the boss's weakness now say so, and the rule stays in the header after the card closes.
const BOSS_WEAKNESS: Record<string, { tags: readonly PatternTag[]; label: string }> = {
  editing: { tags: ["observe"], label: "관찰" },
  listening: { tags: ["water"], label: "물길" },
  glass: { tags: ["light"], label: "빛 접기" },
  picker: { tags: ["barrier"], label: "차단" },
  mirror: { tags: ["light", "stealth"], label: "사각" },
};

function bossWeaknessLabel(pattern: EncounterPattern): string | null {
  const edge = pattern.bossProfile ? BOSS_WEAKNESS[pattern.bossProfile] : undefined;
  return edge && edge.tags.some((tag) => pattern.tags.includes(tag)) ? `보스 약점 · ${edge.label}` : null;
}

// r183 (row 39): the settlement named what the encounter cost, never what it brought. A victory grants what the event's victory effects and the enemy's drops say
// (named items, loot-table draws counted — a draw's content is only known when it is rolled); a lost encounter grants nothing.
function encounterGainLine(success: boolean, chapterId: string | null, eventId: string | undefined, enemyId: string | undefined, inventory: ReadonlyArray<{ item_id: string; quantity?: number }>): string {
  // r229 (rubric 22/23): every lost fight here ends on a fatal roll, and the 0%-pressure case was read 「이탈 실패」 although the pressure had reached 0; the line now says only that the fight was lost.
  if (!success) return "없음 (이 조우는 잃음)";
  const event = chapterId && eventId ? contentLoader.getChapter(chapterId)?.events.find((entry) => entry.event_id === eventId) : undefined;
  const enemy = enemyId ? contentLoader.getEnemy(enemyId) : undefined;
  // Same order as eventRunner.finishBattle: victory effects first, then the enemy's drops (a non-stackable drop already at its cap is skipped there, so it is skipped here).
  const gained = new Map<string, number>();
  const owned = (itemId: string) => Number(inventory.find((entry) => entry.item_id === itemId)?.quantity ?? 0) + (gained.get(itemId) ?? 0);
  let draws = 0;
  for (const effect of event?.combat?.victory_effects ?? []) {
    if (effect.op === "grant_item") {
      const item = contentLoader.getItem(String(effect.target ?? ""));
      if (item) gained.set(item.item_id, (gained.get(item.item_id) ?? 0) + Math.max(1, Math.abs(Number(effect.value ?? 1))));
    } else if (effect.op === "grant_loot_table") draws += Math.max(1, Math.abs(Number(effect.value ?? 1)));
  }
  for (const itemId of enemy?.drops ?? []) {
    const item = contentLoader.getItem(itemId);
    if (!item || !isItemEligibleForChapter(item, chapterId)) continue;
    if (item.stackable === false && owned(item.item_id) >= Math.max(1, Number(item.max_stack ?? 1))) continue;
    gained.set(item.item_id, (gained.get(item.item_id) ?? 0) + 1);
  }
  if (enemy?.loot_table_id) draws += 1;
  const parts = [...Array.from(gained.entries()).map(([itemId, quantity]) => `${contentLoader.getItem(itemId)?.name_ko ?? itemId} ${quantity}`), ...(draws > 0 ? [`물자 회수 ${draws}회`] : [])];
  return parts.length ? parts.join(" · ") : "없음";
}

function patternChips(pattern: EncounterPattern, preview: EncounterPatternPreview, stamina: number, sacrificeItemLabel?: string, gaugeMax = 100, spend: { medicalLabel?: string; ammoLabel?: string; observed?: boolean; used?: Record<string, number>; exhausted?: boolean; phase?: { chapterId: string | null; enemyGroupId: string; isBoss: boolean; pressurePercent: number } } = {}, pressureNow?: number): Array<{ label: string; value: string }> {
  const total = successStaminaCost(preview, stamina);
  const extra = total - pattern.staminaCost;
  const chips = [
    { label: "성공", value: `${chancePercent(preview.chance)}% · ${reliefLabel(preview.success.pressureRelief, gaugeMax, pressureNow)}${(preview.success.statDeltas.noise ?? 0) < 0 ? ` · 소음 −${-preview.success.statDeltas.noise!}` : ""}` },
    // The folded card shows vital risks; the unfolded one spells out every cost of a partial
    // result and a failure (it used to end in 「외 2」, whose contents only a mouse hover could read).
    { label: "부분 성공", value: `${partialChancePercent(preview.chance)}% · ${outcomeCostLabel(preview.partial, gaugeMax, pressureNow)}` },
    { label: "실패 시", value: outcomeCostLabel(preview.failure, gaugeMax, pressureNow) },
    // Gamer review 36: exhaustion costs -10% success and 1.5x exposure, but the card only ever showed the price,
    // leaving the player to subtract. Show what is left after this action, and name the one that empties the bar.
    // A card the player cannot afford says what it needs instead of 「→ 남음 0 · 탈진」, which read as playable.
    { label: "성공 시 소모", value: canAffordEncounterPattern(pattern, stamina) ? `${staminaAfterLabel(total, stamina)} (이탈 회복 전)${extra > 0 ? ` · 기본 ${pattern.staminaCost} + 추가 ${extra}` : ""}` : `기력 ${pattern.staminaCost} 필요 · 현재 ${Math.floor(stamina)}` },
  ];
  const kind = patternKind(pattern.tags);
  if (kind) chips.push({ label: "행동", value: kind });
  if (pattern.id === "wrap_wound" && spend.medicalLabel) chips.push({ label: "물자", value: `성공·부분 ${spend.medicalLabel} 1` });
  if (pattern.tags.includes("weapon") && spend.ammoLabel) chips.push({ label: "탄약", value: `성공·부분 ${spend.ammoLabel} 1` });
  if (spend.observed && pattern.observedAfterUse && !(spend.used && spend.used[pattern.id])) chips.push({ label: "관찰", value: "이미 관찰함 · 추가 이점 없음" });
  const again = spend.used ? repeatNote(pattern, spend.used[pattern.id] ?? 0, spend.exhausted === true) : null;
  const secondNote = spend.phase ? bossSecondPhaseNote(pattern, spend.phase) : null;
  if (secondNote) chips.push({ label: "보스 후반", value: secondNote.replace(/^후반 · /u, "") });
  const moveNote = spend.phase ? threatMoveCardNote(pattern, { chapterId: spend.phase.chapterId, enemyGroupId: spend.phase.enemyGroupId, usedPatterns: spend.used }) : null;
  if (moveNote) chips.push({ label: "예고", value: moveNote });
  if (spend.phase?.isBoss && preview.success.pressureRelief[1] >= BOSS_RELIEF_CAP) chips.push({ label: "보스", value: `카드 한 장으로 줄어드는 압박은 많아야 ${gaugePercent(BOSS_RELIEF_CAP, gaugeMax)}%` });
  if (again) chips.push({ label: "되풀이", value: again });
  else if (pattern.observedAfterUse && !spend.observed) chips.push({ label: "관찰", value: "압박이 줄고, 교전이 이어지면 다음 카드부터 성공률이 오릅니다" });
  const successBenefit = stateBenefitLabel(preview.success);
  const partialBenefit = stateBenefitLabel(preview.partial);
  if (successBenefit || partialBenefit) chips.splice(4, 0, { label: "회복", value: `성공 ${successBenefit ?? "없음"} / 부분 ${partialBenefit ?? "없음"}` });
  if (pattern.id === "sacrifice_pack" && sacrificeItemLabel) chips.splice(4, 0, { label: "미끼", value: `성공·부분 ${sacrificeItemLabel} 1` });
  return chips;
}

// The detail fold is a per-player preference (one toggle for all cards); a viewer without storage just starts folded.
const ENCOUNTER_DETAIL_KEY = "donggri-part1-encounter-detail-v1";
function readEncounterDetail(): "full" | "compact" {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(ENCOUNTER_DETAIL_KEY) === "full" ? "full" : "compact";
  } catch {
    return "compact";
  }
}
function writeEncounterDetail(mode: "full" | "compact"): void {
  try {
    window.localStorage.setItem(ENCOUNTER_DETAIL_KEY, mode);
  } catch {
    // storage blocked: the fold still works for this encounter
  }
}


// r165 (Haiku playtest): a one-line note shown on the first two visits of a screen in this browser (localStorage; failures are ignored). Nothing is stored in the save.
// r244 (USER-20261206-P1-R244-FIRST-NOTE, r243 report ⑥-1): the visit counter was raised inside the state initialiser. React runs an initialiser again when it throws a first render away before it is committed
// (on the r243 build: two runs 20 ms apart at the first fight of 3 of 6 new browsers; in DEV StrictMode always), and the second run read its own write, so the first-fight note was never drawn and the counter said it had been.
// The initialiser now only reads; the counter is raised once after the screen is on the page (the ref keeps StrictMode's second effect run from counting twice). Same storage key, same value format.
function useFirstVisitsNote(key: string, times: number): boolean {
  const [show] = useState(() => {
    try { return (Number(localStorage.getItem(key) ?? "0") || 0) < times; } catch { return false; }
  });
  const countedRef = useRef(false);
  useEffect(() => {
    if (countedRef.current) return;
    countedRef.current = true;
    try { localStorage.setItem(key, String((Number(localStorage.getItem(key) ?? "0") || 0) + 1)); } catch { /* storage blocked: the note was not shown either */ }
  }, [key]);
  return show;
}

// r212: 「이 교전 자동 진행」 plays the rest of one encounter. Every round it takes the card with the best success chance in the hand now (ties: the smaller price of a failure)
// and presses it through the same handlePattern a tap runs, so the card draw, the odds, the rewards and the order of the dice are exactly what pressing those cards by hand gives.
// It hands the screen back to the player at one of these. (It replaces r211's 「같은 카드로 계속」, which only swapped one press for one press.)
const AUTO_RUN_STOP_VITALS = 80;
const AUTO_RUN_FATAL_CHANCE = 0.05; // the card line already names a fatal roll from 5%
// r223 (USER-20261128-P1-R223-AUTO-BOSS-READING, rubric 19): a boss's failed card carries a fatal chance of 6-14% (x2.5), so every card sat above 5% and the run stopped every round (9-13 times a run).
// Cards under 5% still go first; when none is left the run takes the highest-odds card under this limit (an injury or infection bar near its end pushes a card past it) and stops only above it.
const AUTO_RUN_HARD_FATAL_CHANCE = 0.2;
const AUTO_RUN_MAX_ROUNDS = 30;
const AUTO_RUN_DELAY_MS = 1100;
// r237: the fast run (「건너뛰기」) waits for the next hand (rerollPatterns draws it 120 ms after a card) before it chooses; at 60 ms it chose from the hand that had just been played, so its price floor and its card came from the old hand.
const AUTO_RUN_FAST_DELAY_MS = 200;
const AUTO_RUN_LOG_LINES = 4;

// r245: the 「+N ▾」 button of the folded chip row is at least 44px wide; the row keeps this much room for it and the gap before it.
const TAGS_MORE_RESERVE_PX = 50;
// r247: the tallest card of the folded large-text boss hand under 375px.
const BOSS_FOLD_CARD_MAX_PX = 170;
function bossTagsFoldWanted(): boolean {
  try {
    return typeof window !== "undefined" && document.documentElement.dataset.fontScale === "large" && window.matchMedia("(max-width: 374px)").matches;
  } catch {
    return false;
  }
}

export const BattleScreen: React.FC = () => {
  const battleState = useGameStore((state) => state.battleState);
  return battleState ? <BattleEncounter key={battleState.instanceId} /> : null;
};

const BattleEncounter: React.FC = () => {
  const { battleState, stats, inventory, equippedItems, currentChapterId, currentNodeId, currentEventId, updateStat, addBattleLog, updateThreatPressure, removeInventoryItem, consumeEncounterResource } = useGameStore();
  const [isProcessing, setIsProcessing] = useState(false);
  const battleNote = useFirstVisitsNote("donggri-part1-battle-note-v1", 1);
  const [battleNoteOpen, setBattleNoteOpen] = React.useState(false);
  // r245: the folded state-chip row of a boss fight at the large text size under 375px (see tagChips below)
  const tagsRef = useRef<HTMLDivElement>(null);
  const tagsMeasuredKeyRef = useRef<string | null>(null);
  const tagsFoldOnRef = useRef(false);
  const [tagsFit, setTagsFit] = useState<number | null>(null);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [tagsTick, setTagsTick] = useState(0);
  // r245: the boss header at that size keeps the name and the rule line; 「설명 ▾」 draws the other lines (kind, chapter, ambush line, place line, key-fight line) and 「설명 접기 ▴」 takes them back.
  const [headOpen, setHeadOpen] = useState(false);
  // r247 (r246 report ⑥-3): in the folded large-text boss fight under 375px a card is 170px at most, so the second card shows more than its top edge (a 200px first card left 55px of it). battle-polish.css cuts the card's notes
  // (partial chance, repeat note, second-half note) after two lines; a card that is still taller is measured here and its notes go to one line (data-bp-tight="1"), then to none with 「…」 after the cost line ("2").
  // Chance, price, tags and the failure cost are never cut. Nothing is measured outside that fold (the attribute is taken off again when 「설명 ▾」 opens the header or the fight is not folded).
  const handBoxRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const box = handBoxRef.current;
    if (!box) return;
    const cards = Array.from(box.querySelectorAll<HTMLElement>(".bp-card"));
    const folded = tagsFoldOnRef.current && Boolean(box.closest("[data-boss-head-fold]"));
    for (const card of cards) {
      if (card.dataset.bpTight) delete card.dataset.bpTight;
      if (!folded) continue;
      if (card.offsetHeight > BOSS_FOLD_CARD_MAX_PX) card.dataset.bpTight = "1";
      if (card.offsetHeight > BOSS_FOLD_CARD_MAX_PX) card.dataset.bpTight = "2";
    }
  });
  // Counts how many chips stand on the first line beside the button. It runs after every render (the row is five or six spans) and only writes when the chips or the window changed:
  // tagsFit null = every chip is drawn so the row can be measured, a number = the chips from that index on are folded.
  useLayoutEffect(() => {
    const box = tagsRef.current;
    if (!box || !tagsFoldOnRef.current || tagsOpen) return;
    const chips = [...box.querySelectorAll<HTMLElement>(":scope > span.status-chip")];
    if (chips.length === 0) return;
    // (the row's own width is not part of the key: the row is as wide as its chips, so folding them would change the key and count for ever)
    const key = `${chips.map((chip) => chip.textContent).join("|")}#${tagsTick}#${window.innerWidth}`;
    if (tagsMeasuredKeyRef.current !== key) {
      tagsMeasuredKeyRef.current = key;
      if (tagsFit !== null) { setTagsFit(null); return; }
    }
    if (tagsFit !== null) return;
    const firstTop = chips[0].offsetTop, half = chips[0].offsetHeight / 2;
    const onFirstRow = (chip: HTMLElement) => chip.offsetTop < firstTop + half;
    if (chips.every(onFirstRow)) { setTagsFit(chips.length); return; }
    const right = box.getBoundingClientRect().right - TAGS_MORE_RESERVE_PX;
    setTagsFit(Math.max(1, chips.filter((chip) => onFirstRow(chip) && chip.getBoundingClientRect().right <= right).length));
  });
  useEffect(() => {
    const onResize = () => setTagsTick((value) => value + 1);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  // r224 (rubric 43): a fight reopened after a reload carries its round state in the battle record (`progress`): cards used and how often, the read, the breath, rounds, the tally and the stats it began with.
  const resumed = battleState?.progress;
  const [recoveryUsed, setRecoveryUsed] = useState(() => resumed?.recovery === true);
  const [readLanded, setIsObserved] = useState(() => resumed?.read === true);
  // r221: how often each card has been resolved in this encounter (the odds and the distance of a repeated card are lower; used cards sit last on the hand).
  const [usedPatterns, setUsedPatterns] = useState<Record<string, number>>(() => ({ ...(resumed?.used ?? {}) }));
  const usedPatternsRef = useRef<Record<string, number>>({ ...(resumed?.used ?? {}) });
  // r221: a read card that landed, or three cards played: the threat counts as read (weak point open, read bonus on every card).
  const isObserved = readLanded || encounterReadByRounds(usedPatterns);
  const [patternRoll, setPatternRoll] = useState(0);
  // r241 (rubric 43): a fight reopened after a reload reads the hand that was written when it was last drawn (see restoreEncounterHand); a new fight never reads it.
  const [savedHandRaw] = useState<string | null>(() => { if (!resumed) return null; try { return localStorage.getItem(ENCOUNTER_HAND_STORAGE_KEY); } catch { return null; } });
  // r212: 「이 교전 자동 진행」: whether it is running, the short record of what it chose and how each round went, the line that says why it stopped, and 「건너뛰기」 (no wait between rounds).
  const [autoRun, setAutoRun] = useState(false);
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [autoLog, setAutoLog] = useState<string[]>([]);
  const autoRunRef = useRef(false);
  const autoFastRef = useRef(false);
  const autoRoundsRef = useRef(0);
  const autoStepLockRef = useRef(false);
  const autoSkipExplainedRef = useRef(false);
  const autoTimerRef = useRef<number | null>(null);
  const roundsPlayedRef = useRef(resumed?.rounds ?? 0);
  /** r298: the card and the result of each round, for the settlement of a fight the auto run played in. */
  const roundCardsRef = useRef<Array<{ round: number; label: string; result: string; auto: boolean }>>([]);
  const [stamp, setStamp] = useState<{ outcome: "success" | "partial" | "failure"; text: string; key: number } | null>(null);
  // r250 (stamp lane): the last judgement of this fight stays as one line above the stage on a phone-height window (battle-polish.css), so the 1.2 s stamp no longer has to stand over the rule line and the name.
  const [lastResult, setLastResult] = useState<{ outcome: "success" | "partial" | "failure"; beat: string; numbers: string; key: number } | null>(null);
  const [shake, setShake] = useState(false);
  // Gamer review D2: the impact strength tells failure from a partial result before the log does.
  const [impact, setImpact] = useState<"partial" | "failure" | null>(null);
  // D3/D32: cards open folded on every width (chance + two deciding costs); 「펼치기」 shows every number and the
  // flavour line, and the choice is remembered. The desktop used to open unfolded: 296px cards, two above the fold.
  const [detailMode, setDetailModeState] = useState<"full" | "compact">(readEncounterDetail);
  const setDetailMode = (update: (mode: "full" | "compact") => "full" | "compact") => setDetailModeState((mode) => {
    const next = update(mode);
    writeEncounterDetail(next);
    return next;
  });
  // D5: a boss encounter opens on a card that names the rule before the first choice.
  const [bossCardSeen, setBossCardSeen] = useState(() => (resumed?.rounds ?? 0) > 0);
  // D6: pressure history + stat deltas since the encounter began, shown on the settlement panel.
  const historyRef = useRef<number[]>([]);
  // r266 (review S3): the settlement caption printed 「100% →」 for every fight. Its start is the first pressure sampled on this mount (history[0] before the 32-sample cut).
  const firstPressureRef = useRef<number | null>(null);
  const startStatsRef = useRef<{ injury: number; infection: number; noise: number; stamina: number } | null>(resumed?.start ?? null);
  const [settlement, setSettlement] = useState<ReturnType<typeof encounterSettlement> & { success: boolean; cause: string | null; history: number[]; tally: { success: number; partial: number; failure: number }; gain: string; breather?: number } | null>(null);
  // Gamer review 39: the settlement said what the encounter cost but not how it went — count each response's result.
  const tallyRef = useRef({ success: resumed?.tally.success ?? 0, partial: resumed?.tally.partial ?? 0, failure: resumed?.tally.failure ?? 0 });
  const settlementShownRef = useRef(false);
  // r280 (r271 eval C 8): the page was closed on the settlement of a won fight. The save then holds the fight at 0% pressure, and reopening it drew the hand again for half a second and skipped the settlement.
  // The settlement is drawn again from the saved round state instead. The breath it gave is read from the fight's own log, so it is not given twice.
  const [reopenedWon] = useState(() => (resumed?.rounds ?? 0) > 0 && Number(battleState?.threatPressure ?? 1) <= 0);
  const savedBreath = reopenedWon ? Number(/^\[이탈 회복\].*기력 (\d+) 회복/u.exec(battleState?.log.find((line) => line.startsWith("[이탈 회복]")) ?? "")?.[1] ?? 0) : 0;
  const breatherGivenRef = useRef(savedBreath > 0);
  const settleReopenedRef = useRef<(() => void) | null>(null);
  useLayoutEffect(() => { if (reopenedWon) settleReopenedRef.current?.(); }, [reopenedWon]);
  const [popups, setPopups] = useState<SignalPopup[]>([]);
  const popupSequenceRef = useRef(0);
  const logEndRef = useRef<HTMLDivElement>(null);
  const instanceId = battleState?.instanceId;
  const mountedRef = useRef(true);
  const timersRef = useRef(new Set<number>());
  const completionRef = useRef<{ timer: number; success: boolean; fallback: boolean; completed: boolean; finish?: () => void } | null>(null);
  const frameTone = part1FrameTone(currentChapterId);

  const isCurrentEncounter = () => {
    const current = useGameStore.getState();
    return mountedRef.current && current.currentScreenId === "BATTLE"
      && current.battleState?.active && current.battleState.instanceId === instanceId;
  };

  const scheduleEncounterTimer = (callback: () => void, delay: number): number => {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      if (!isCurrentEncounter()) return;
      const away = () => (typeof document !== "undefined" && document.hidden) || isSettingsPanelOpen();
      if (away()) {
        // Hidden tab or app (r268: or the 설정 panel over the fight): run the same beat again, in full, once the player is back.
        const onVisible = () => {
          if (away()) return;
          document.removeEventListener("visibilitychange", onVisible);
          stopPanelWatch();
          scheduleEncounterTimer(callback, delay);
        };
        document.addEventListener("visibilitychange", onVisible);
        const stopPanelWatch = subscribeSettingsPanel(onVisible);
        return;
      }
      callback();
    }, delay);
    timersRef.current.add(timer);
    return timer;
  };

  const scheduleCompletion = (success: boolean, delay: number, fallback = false) => {
    if (!isCurrentEncounter()) return;
    const pending = completionRef.current;
    if (pending) {
      // A fatal result wins over success; an explicit result wins over the fallback.
      if (pending.completed || fallback || !pending.success || (success && !pending.fallback)) return;
      window.clearTimeout(pending.timer);
      timersRef.current.delete(pending.timer);
    }
    setIsProcessing(true);
    if (!fallback) {
      runFrameCue("encounter-resolve", currentChapterId, "encounter");
      playFrameCue("encounter-resolve");
    }
    const completion: { timer: number; success: boolean; fallback: boolean; completed: boolean; finish?: () => void } = { timer: 0, success, fallback, completed: false };
    completionRef.current = completion;
    const finish = () => {
      if (completionRef.current !== completion || completion.completed) return;
      if (fallback && Number(useGameStore.getState().battleState?.threatPressure ?? 0) > 0) {
        completionRef.current = null;
        setIsProcessing(false);
        return;
      }
      completion.completed = true;
      setIsProcessing(false);
      eventRunner.finishBattle(success);
    };
    completion.finish = finish;
    // r290: the settlement waits for the player (tap, Enter or Space on the card), also after an auto run.
    if (!fallback && settlementShownRef.current) return;
    completion.timer = scheduleEncounterTimer(finish, delay);
  };

  const skipSettlement = () => {
    const pending = completionRef.current;
    if (!pending || pending.completed || pending.fallback || !pending.finish || !isCurrentEncounter()) return;
    window.clearTimeout(pending.timer);
    timersRef.current.delete(pending.timer);
    pending.finish();
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      for (const timer of timersRef.current) window.clearTimeout(timer);
      timersRef.current.clear();
      completionRef.current = null;
    };
  }, []);

  useEffect(() => {
    setPatternRoll((value) => value + 1);
    applyFrameTone(currentChapterId, "encounter");
    runFrameCue("encounter-start", currentChapterId, "encounter");
    playFrameCue("encounter-start");
  }, [currentChapterId, instanceId]);

  useEffect(() => {
    // r280: a reopened won fight waits on its settlement like any other, not on this fallback.
    if (reopenedWon) { if (!completionRef.current) settleReopenedRef.current?.(); return; }
    if (battleState && Number(battleState.threatPressure ?? 0) <= 0) {
      scheduleCompletion(true, 520, true);
    }
  }, [instanceId, battleState?.threatPressure]);

  useEffect(() => {
    // gamer review F/G: scrolling the page to the log pushed the stage and action cards off-screen every turn.
    const list = logEndRef.current?.parentElement;
    if (list) list.scrollTop = list.scrollHeight;
  }, [battleState?.log]);

  // An encounter that no choice started (an ambush event with no choices) opens with the scene's first line.
  const ambushLine = useMemo(() => {
    if (!battleState || battleState.pendingChoiceId || !battleState.sourceEventId) return null;
    const source = contentLoader.getChapter(currentChapterId ?? "")?.events.find((entry) => entry.event_id === battleState.sourceEventId);
    const line = source?.text?.scene_blocks?.find((block) => (block.lines?.length ?? 0) > 0)?.lines?.[0] ?? source?.text?.summary ?? null;
    return line ? String(line) : null;
  }, [battleState?.instanceId, currentChapterId]);

  const encounterPlaceLine = useMemo(() => {
    const node = contentLoader.getChapter(currentChapterId ?? "")?.nodes.find((entry) => entry.node_id === currentNodeId);
    return node?.name && node.description ? `${node.name} — ${node.description}` : null;
  }, [currentChapterId, currentNodeId]);

  const enemyInfo = useMemo(() => {
    if (!battleState) return null;
    const { enemyId, enemy, encounter } = contentLoader.getPrimaryEnemy(battleState.enemyGroupId);
    const artKey = enemy?.art_key ?? (encounter?.threat_level === "boss" ? `boss_${enemyId}` : null);
    const enemyImagePath = contentLoader.resolveImageUrl(
      currentChapterId,
      ENEMY_ART_KEY_MAP[enemyId] ?? artKey,
    );
    const bgImage = contentLoader.resolveImageUrl(currentChapterId, currentChapterId ? `briefing_p1_${currentChapterId.toLowerCase()}` : null);
    const currentEvent = contentLoader.getChapter(currentChapterId ?? "")?.events.find((event) => event.event_id === currentEventId);
    const sceneArtKey = currentEvent?.presentation?.art_key;
    const sceneImagePath = !enemyImagePath
      ? contentLoader.resolveImageUrl(currentChapterId, sceneArtKey)
        ?? contentLoader.resolveImageUrl(currentChapterId, currentChapterId ? `map_p1_${currentChapterId.toLowerCase()}` : null)
      : null;
    const imagePath = enemyImagePath ?? sceneImagePath;
    return { enemyId, enemy, encounter, imagePath, bgImage, imageIsScene: !enemyImagePath && Boolean(sceneImagePath) };
  }, [battleState, currentChapterId, currentEventId]);

  const threatPressure = Number(battleState?.threatPressure ?? 0);
  const maxThreatPressure = Number(battleState?.maxThreatPressure ?? 100);
  const pressurePercent = Math.max(0, Math.min(100, (threatPressure / maxThreatPressure) * 100));
  // Round progress is persisted, but the chart samples only exist since this mount.
  const [resumePressure] = useState(() => (resumed?.rounds ?? 0) > 0 ? Math.ceil(pressurePercent) : null);
  const injury = Number(stats.injury ?? 0);
  const infection = Number(stats.infection ?? stats.contamination ?? 0);
  const noise = Number(stats.noise ?? 0);
  const injuryPercent = Math.max(0, Math.min(100, injury));
  const infectionPercent = Math.max(0, Math.min(100, infection));
  const enemyName = safeEnemyName(enemyInfo?.enemy?.name_ko, battleState?.enemyGroupId ?? "");
  const recentLogs = battleState?.log.slice(-5) ?? [];
  const isBoss = enemyInfo?.encounter?.threat_level === "boss";
  const isHumanThreat = battleState?.encounterKind === "human";
  const observedBonus = isObserved ? OBSERVED_CHANCE_BONUS : 0;
  const stamina = Math.max(0, Number(stats.stamina ?? 0));
  const maxStamina = Math.max(stamina, Number(stats.maxStamina ?? 100));
  const recoveryGain = boundedRecoveryGain(stamina, maxStamina, recoveryUsed);
  const loadout = useMemo(() => survivalLoadoutBonus(inventory, (itemId) => contentLoader.getItem(itemId), equippedItems), [equippedItems, inventory]);
  const baseResolutionContext = useMemo(() => ({
    chapterId: currentChapterId,
    enemyGroupId: battleState?.enemyGroupId ?? "",
    isBoss,
    isHumanThreat,
    observedBonus,
    noise,
    pressurePercent,
    injury,
    infection,
    loadout,
    stamina,
    usedPatterns,
  }), [battleState?.enemyGroupId, currentChapterId, infection, injury, isBoss, isHumanThreat, loadout, noise, observedBonus, pressurePercent, stamina, usedPatterns]);
  /* r197 (row 47): same test as eventRunner isKeyEvent (boss / extraction / priority >= 70); a lost key fight does not close its event (WI-175). */ const keyEvt = contentLoader.getChapter(currentChapterId ?? "")?.events.find((event) => event.event_id === currentEventId); const keyFight = Boolean(keyEvt && (["boss", "extraction"].includes(String(keyEvt.event_type ?? "").toLowerCase()) || Number(keyEvt.priority ?? 0) >= 70));
  // r258 (r257 eval B 4/5): a lost key fight leaves its event open (eventRunner.finishBattle) and the choice that started it is not recorded, so the 「방금 선택」 strip on the same scene still shows the one before. This fight is a retry when the log carries the defeat line eventRunner wrote ("조우 패배: <title> —", last 30 lines); read once, so the card says the state the retry really starts from.
  // r266 (review S10): the loss is now read from the per-run record the settlement below writes (runClock `keyFightLostBefore`), so it no longer drops out after 30 log lines.
  // The log line stays as the fallback for a loss recorded by an older build.
  const [isRetry] = useState(() => {
    const title = keyEvt?.title;
    if (!keyFight || !keyEvt) return false;
    const state = useGameStore.getState();
    const entered = state.chapterEnteredAt?.[currentChapterId ?? ""];
    return keyFightLostBefore(keyEvt.event_id, Number(state.elapsedHours ?? 0), typeof entered === "number" ? entered : null)
      || (Boolean(title) && state.survivalLog.some((line) => line.startsWith(`조우 패배: ${title} —`)));
  });
  // r232 (rubric 8/33): the key-fight rule (two sentences, two lines at 375) was word for word the same on every key fight of a run; the first one in this browser shows it in full, later ones one short line (the full rule stays in 내 정보).
  const [keyRuleFull] = useState(() => { try { return localStorage.getItem("donggri-part1-key-rule-v1") !== "1"; } catch { return true; } });
  // r235 (rubric 33): on a phone the first key fight's two sentences took two lines (33px) and pushed card two of a 320x640 boss hand out of the window in 14 of 20 new-browser hands (T-ref). Under 400px the first time shows the one-line form and a ▾ that opens the full text (nothing removed; the second sentence is also in the button's name).
  const [keyRuleOpen, setKeyRuleOpen] = useState(false);
  // r237 (rubric 23): the line under the hand names the worst card only; the per-card list opens behind 「다른 카드 보기」 and goes back to one row with every new hand.
  const [fatalListOpenRoll, setFatalListOpenRoll] = useState<number | null>(null);
  useEffect(() => { if (keyFight) { try { localStorage.setItem("donggri-part1-key-rule-v1", "1"); } catch { /* shows in full again next time */ } } }, [keyFight]);
  const bossRule = isBoss ? bossRuleLabel(currentChapterId, battleState?.enemyGroupId ?? "") : null; /* r196 (row 31): an ordinary fight shows its enemy's own registry line (behavior + weak points) as the one-line rule. */ const kindEnemy = enemyInfo?.enemy as { behavior?: string; weak_points?: string[] } | undefined; const kindRule = !isBoss && !isHumanThreat && kindEnemy?.behavior ? `${kindEnemy.behavior}${kindEnemy.weak_points?.length ? ` · 약점 ${kindEnemy.weak_points.join("·")}` : ""}` : null;
  useEffect(() => {
    if (!startStatsRef.current) startStatsRef.current = { injury: injuryPercent, infection: infectionPercent, noise, stamina };
    const last = historyRef.current[historyRef.current.length - 1];
    if (last === undefined && firstPressureRef.current === null) firstPressureRef.current = pressurePercent;
    if (last !== pressurePercent) historyRef.current = [...historyRef.current, pressurePercent].slice(-32);
    // The approach pressure rose by 8 points or more since the last reading (a failed or partial answer): its own cue.
    if (last !== undefined && pressurePercent >= last + 8) playPressureRise(pressurePercent >= 75);
  }, [pressurePercent, injuryPercent, infectionPercent, noise, stamina]);
  // r224 (rubric 43): after every card (and the read, the breath) the round state goes into the battle record, which the save carries; a reload then reopens the fight at this round (eventRunner.resumeInterruptedFight).
  useEffect(() => {
    // The final card also changes usedPatterns. Keep the defeat marker finishEncounter just saved.
    const store = useGameStore.getState();
    if (!store.battleState?.active) return;
    store.setBattleProgress({ lost: store.battleState.progress?.lost, used: usedPatterns, read: readLanded, recovery: recoveryUsed, rounds: roundsPlayedRef.current, tally: { ...tallyRef.current }, start: startStatsRef.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usedPatterns, readLanded, recoveryUsed, instanceId]);
  useEffect(() => {
    if (!isBoss || bossCardSeen) return;
    playBossReveal();
    if (!getPlayerSettings().autoAdvance) return;
    const timer = scheduleEncounterTimer(() => setBossCardSeen(true), 3200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBoss, bossCardSeen]);
  // r250 (boss/HUD/image lane, r249 report rubric 34): on a phone a boss fight starts under 120px of in-flow strips (the 「현장 감각」 row and the 「방금 선택」 band), and in the large-text 320x568 window the first hand's second card showed 7px.
  // Once App.tsx's own scroll resets (0, next frame, 80ms) are done, the fight's top edge is brought to 8px under the window's top, once per fight and only if the reader has not moved the page. Nothing is removed from the page: the strips are one scroll up,
  // and the entry card is up at that moment, so the hand does not move when the card leaves (r246).
  useEffect(() => {
    if (!isBoss || typeof window === "undefined" || window.innerWidth > 480) return undefined;
    const timer = window.setTimeout(() => {
      const top = document.querySelector(".encounter-screen")?.getBoundingClientRect().top;
      if (top === undefined || window.scrollY > 4 || top < 24) return;
      window.scrollTo({ top: window.scrollY + top - 8, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 160);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBoss, instanceId]);
  const pressureBand = pressurePercent >= 70 ? "high" : pressurePercent >= 35 ? "mid" : "low";
  const contextKey = `${currentChapterId ?? ""} ${currentNodeId ?? ""} ${currentEventId ?? ""} ${battleState?.enemyGroupId ?? ""}`.toLowerCase();
  const drawInputsRef = useRef({ loadout, injury, infection, stamina });
  drawInputsRef.current = { loadout, injury, infection, stamina };
  // r222: in a boss's second half (distance at or under SECOND_PHASE_PERCENT) the hand carries one card of the kind that lands now; crossing that line redraws the hand once.
  const bossSecondPhase = inBossSecondPhase({ isBoss, pressurePercent });
  const offeredPatterns = useMemo(() => {
    const draw = drawInputsRef.current;
    // r241: the same four cards as before the reload, as long as nothing was played since (round, cards used, read and boss half are the ones the hand was written with).
    const restored = savedHandRaw ? restoreEncounterHand(savedHandRaw, { fight: contextKey, rounds: roundsPlayedRef.current, observed: isObserved, secondPhase: bossSecondPhase, used: usedPatternsRef.current }) : null;
    if (restored) return restored;
    return orderOfferedPatterns(ensureAffordableEncounterPatterns(pickEncounterPatterns(currentChapterId, frameTone, isObserved, draw.loadout, contextKey, draw.injury, draw.infection, bossSecondPhase, threatMoveFor({ chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", usedPatterns: usedPatternsRef.current })), draw.stamina), usedPatternsRef.current);
  }, [contextKey, currentChapterId, frameTone, isObserved, patternRoll, bossSecondPhase]);
  // r241: every hand that reaches the screen is written with the state it was drawn in; a reload reads it back above.
  useEffect(() => {
    if (!battleState?.active) return;
    try { localStorage.setItem(ENCOUNTER_HAND_STORAGE_KEY, encodeEncounterHand({ fight: contextKey, rounds: roundsPlayedRef.current, observed: isObserved, secondPhase: bossSecondPhase, used: usedPatternsRef.current }, offeredPatterns.map((pattern) => pattern.id))); } catch { /* without it the hand is drawn again after a reload, as before r241 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offeredPatterns]);
  // r237 (rubric 17): the certainty price is measured from the lowest-odds card of this hand (handSureFloor), so every hand has a card with no price; the same floor goes into the preview, the press, the auto run and the settlement.
  const resolutionContext = useMemo(() => ({ ...baseResolutionContext, sureFloor: handSureFloor(offeredPatterns, baseResolutionContext) }), [baseResolutionContext, offeredPatterns]);
  const minPatternCost = Math.min(...offeredPatterns.map((pattern) => pattern.staminaCost), 999);
  const anyPatternLocked = offeredPatterns.some((pattern) => !canAffordEncounterPattern(pattern, stamina));
  const spendLabels = {
    medicalLabel: loadout.medicalItemId ? loadout.medicalItemLabel ?? contentLoader.getItem(loadout.medicalItemId)?.name_ko ?? undefined : undefined,
    ammoLabel: loadout.mainHandAmmoItemId ? contentLoader.getItem(loadout.mainHandAmmoItemId)?.name_ko ?? "탄약" : undefined,
    observed: isObserved,
    used: usedPatterns,
    exhausted: isExhausted(stamina),
    phase: { chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", isBoss, pressurePercent },
  };
  const offeredPreviews = useMemo(() => new Map(offeredPatterns.map((pattern) => [pattern.id, previewEncounterPattern(pattern, resolutionContext)])), [offeredPatterns, resolutionContext]);

  useEffect(() => {
    if (!battleState) return;
    void startPart1Bgm({
      chapterId: currentChapterId,
      enemyGroupId: battleState.enemyGroupId,
      isBoss,
      screen: "battle",
    });
  }, [battleState?.enemyGroupId, currentChapterId, isBoss]);

  useEffect(() => {
    if (!import.meta.env.DEV || !battleState || typeof window === "undefined") return;
    window.__part1EncounterDebug = {
      chapterId: currentChapterId,
      nodeId: currentNodeId,
      eventId: currentEventId,
      enemyGroupId: battleState.enemyGroupId,
      pressure: Math.ceil(pressurePercent),
      injury: Math.ceil(injuryPercent),
      infection: Math.ceil(infectionPercent),
      noise,
      offeredPatterns: offeredPatterns.map((pattern) => ({
        id: pattern.id,
        label: pattern.label,
        chance: chancePercent(offeredPreviews.get(pattern.id)?.chance ?? 0),
        tags: pattern.tags,
      })),
    };
  }, [battleState, currentChapterId, currentEventId, currentNodeId, infectionPercent, injuryPercent, noise, offeredPatterns, offeredPreviews, pressurePercent]);

  // r295: the pressed card (or the boss intro) leaves the page and the keyboard focus fell to <body>; the next hand takes it. A focus that still stands on another control is left alone.
  const handReady = !isProcessing && !settlement && !autoRun && (isBoss ? bossCardSeen : roundsPlayedRef.current > 0);
  useEffect(() => {
    if (!handReady) return undefined;
    const timer = window.setTimeout(() => {
      if (document.activeElement !== document.body || document.querySelector("[role='dialog'][aria-modal='true']")) return;
      document.querySelector<HTMLElement>(".encounter-buttons .bp-card:not([disabled])")?.focus({ preventScroll: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [handReady, patternRoll]);

  // Gamer review 98/34: the action cards already carry [01]..[0N]; on a keyboard those number keys play them and 0 catches a breath.
  const keyActionsRef = useRef<{ pattern: (index: number) => void; recover: () => void; auto: () => void } | null>(null);
  // r212: after each re-draw the auto run waits long enough to read the result stamp (or not at all after 「건너뛰기」), then takes its next step.
  useEffect(() => {
    autoStepLockRef.current = false;
    if (!autoRunRef.current) return undefined;
    const timer = scheduleEncounterTimer(() => keyActionsRef.current?.auto(), autoFastRef.current ? AUTO_RUN_FAST_DELAY_MS : AUTO_RUN_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patternRoll]);
  useEffect(() => {
    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.defaultPrevented || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.repeat || !/^[0-9]$/u.test(keyEvent.key)) return;
      const target = keyEvent.target instanceof HTMLElement ? keyEvent.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']") || document.querySelector("[role='dialog'][aria-modal='true'], [data-part1-boss-card='true']")) return;
      const actions = keyActionsRef.current;
      if (!actions) return;
      keyEvent.preventDefault();
      if (keyEvent.key === "0") actions.recover();
      else actions.pattern(Number(keyEvent.key) - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!battleState) return null;

  const addPopup = (label: string, type: SignalPopupType) => {
    const id = ++popupSequenceRef.current;
    setPopups((prev) => [...prev, { id, label, type }]);
    scheduleEncounterTimer(() => setPopups((prev) => prev.filter((p) => p.id !== id)), 900);
  };

  const triggerShake = (strength: "partial" | "failure" = "failure") => {
    setImpact(strength);
    scheduleEncounterTimer(() => setImpact(null), 420);
    // The impact is heard whether or not the screen may shake (turning shake off used to mute it too).
    playFrameCue("encounter-impact");
    if (!getPlayerSettings().screenShake) return;
    setShake(true);
    runFrameCue("encounter-impact", currentChapterId, "encounter");
    scheduleEncounterTimer(() => setShake(false), 320);
  };

  const lostNext = (() => {
    if (!settlement || settlement.success || !keyFight || settlement.projected.injury >= 100 || settlement.projected.infection >= 100) return null;
    const state = useGameStore.getState();
    const nodes = contentLoader.getChapter(currentChapterId ?? "")?.nodes ?? [];
    const canRest = getSafehouseRestAvailability("short", state, (id) => contentLoader.getItem(id)).allowed;
    const hoursTo = (nodeId: string) => nodeId === currentNodeId ? 0 : fastestMapRouteHours(nodes, currentNodeId, nodeId, (requires) => checkConditions(requires, state));
    const safehouse = canRest ? nodes.filter((node) => isRestEligibleNode(currentChapterId, node)).map((node) => ({ node, hours: hoursTo(node.node_id) })).filter((row) => row.hours !== null).sort((left, right) => Number(left.hours) - Number(right.hours))[0]?.node : undefined;
    const injuryAfter = Math.round(settlement.projected.injury), infectionAfter = Math.round(settlement.projected.infection), staminaAfter = Math.floor(settlement.projected.stamina);
    const weak = [injuryAfter >= REST_ADVICE_AT.injury ? `부상 ${injuryAfter}%` : "", infectionAfter >= REST_ADVICE_AT.infection ? `감염 위험 ${infectionAfter}%` : "", staminaAfter < LOW_STAMINA_WARNING ? `기력 ${staminaAfter}` : ""].filter(Boolean).join(", ");
    const startChoice = keyEvt?.choices?.find((entry) => entry.choice_id === battleState?.pendingChoiceId);
    const unapplied = startChoice ? `고른 「${startChoice.label}」의 결과는 이겨야 적용됩니다.` : null;
    if (weak && safehouse) return { kind: "rest", text: `${weak}입니다. 「${safehouse.name}」에서 먼저 쉽니다.`, unapplied };
    if (weak) {
      const hasMedicine = state.inventory.some((entry) => { const effect = getItemUseEffect(contentLoader.getItem(entry.item_id)); return entry.quantity > 0 && Boolean(effect) && itemUseHelpsNow({ ...state.stats, ...settlement.projected }, effect!, true); });
      return { kind: hasMedicine ? "item" : "search", text: `${weak}인데 ${canRest ? "여기서는 은신처로 돌아갈 길이 없습니다" : "이 장의 휴식을 다 썼습니다"}. ${hasMedicine ? "보관함의 의료품을 먼저 씁니다" : "다른 곳에서 의료품을 먼저 찾습니다"}.`, unapplied };
    }
    return { kind: "retry", text: `부상 ${injuryAfter}%, 감염 위험 ${infectionAfter}%라 바로 다시 싸울 수 있습니다.`, unapplied };
  })();
  /** r284: what to answer with next time. The fight opens with the same move every time (threatMoveFor), and a boss's second half is known (BOSS_SECOND_MOVE). */
  const lostAnswer = (() => {
    if (!lostNext) return null;
    const opening = THREAT_MOVES[threatMoveFor({ chapterId: currentChapterId, enemyGroupId: battleState.enemyGroupId, usedPatterns: {} })];
    const profile = encounterBossProfile(resolutionContext);
    return `첫 움직임 「${opening.label}」에는 ${opening.answers}${profile ? `, 압박 ${SECOND_PHASE_PERCENT}%부터는 ${BOSS_SECOND_MOVE[profile].label}` : ""}.`;
  })();
  /** One button for the next try: a fit body goes straight back in; a hurt one gets the rest screen when the safehouse is here, else the map, whose next action is the rest. */
  const retryLost = () => {
    const kind = lostNext?.kind, eventId = keyEvt?.event_id;
    skipSettlement();
    const after = useGameStore.getState();
    if (after.currentScreenId !== "CHAPTER_MAP") return;
    if (kind === "retry" && eventId && eventRunner.canOpenEvent(eventId)) eventRunner.triggerEvent(eventId);
    else if (kind === "item" && !after.isInventoryOpen) after.toggleInventory();
    else if (kind === "rest" && isRestEligibleNode(currentChapterId, contentLoader.getChapter(currentChapterId ?? "")?.nodes.find((node) => node.node_id === currentNodeId))) after.setScreen("SAFEHOUSE");
  };
  const finishEncounter = (success: boolean, delay = 900, cause: string | null = null) => {
    // r224: a lost fight is recorded in the fight's progress at once, so a reload during the settlement settles it as lost (eventRunner.resumeInterruptedFight) instead of reopening a fight whose fatal roll already landed.
    if (!success) { const current = useGameStore.getState().battleState?.progress; if (current) useGameStore.getState().setBattleProgress({ ...current, lost: true }); }
    // D6: settle the encounter on screen (pressure curve + what it cost) before the runner moves on.
    // r238 (rubric 20): an escape gives a breath back (winBreatherGain) before the settlement reads the numbers, so the 기력 row, the HUD and the event effects after it start from the same stamina. Once per fight.
    let breather = success ? savedBreath : 0;
    if (success && !breatherGivenRef.current) {
      const before = useGameStore.getState().stats;
      breather = winBreatherGain(Number(before.stamina ?? 0), Number(before.maxStamina ?? 100));
      breatherGivenRef.current = true;
      if (breather > 0) { updateStat("stamina", breather); addBattleLog(`[이탈 회복] 빠져나온 뒤 기력 ${breather} 회복했다.`); }
    }
    const now = useGameStore.getState().stats;
    const start = startStatsRef.current ?? { injury: injuryPercent, infection: infectionPercent, noise, stamina };
    // r229 (rubric 22/23): eventRunner.finishBattle adds the event's own effects after this screen (defeat_effects: CH05 boss injury +23, contamination +15; after an escape the pending choice's, victory and on-complete effects: noise +3, injury +2).
    // The rows are the total the HUD will show, and the event's part is named in one line under them.
    const settledEvent = contentLoader.getChapter(currentChapterId ?? "")?.events.find((entry) => entry.event_id === (battleState?.sourceEventId ?? currentEventId));
    const summary = encounterSettlement({
      success,
      start,
      now: { injury: Number(now.injury ?? 0), infection: Number(now.infection ?? 0), noise: Number(now.noise ?? 0), stamina: Number(now.stamina ?? 0), contamination: Number(now.contamination ?? 0) },
      limits: { maxInjury: Number(now.maxInjury ?? 100), maxInfection: Number(now.maxInfection ?? 100), maxNoise: Number(now.maxNoise ?? 200), maxStamina: Number(now.maxStamina ?? 100) },
      afterEffects: settlementAfterEffects(success, settledEvent, battleState?.pendingChoiceEffects),
      applies: (effect) => shouldApplyEffect(effect as never, useGameStore.getState()),
    });
    // The curve ends where the encounter ended: at zero only when the player actually got away.
    const lastPressure = Math.max(0, Math.min(100, (Number(useGameStore.getState().battleState?.threatPressure ?? 0) / maxThreatPressure) * 100));
    setSettlement({ ...summary, breather, success, cause, history: [...historyRef.current, success ? 0 : lastPressure], tally: { ...tallyRef.current }, gain: encounterGainLine(success, currentChapterId, battleState?.sourceEventId ?? currentEventId ?? undefined, battleState?.primaryEnemyId, useGameStore.getState().inventory) });
    settlementShownRef.current = true;
    // r266 (review S10): a lost key fight leaves its event open; keep the loss for the 「다시 도전」 line of the next attempt (see `isRetry`).
    if (!success && keyFight && keyEvt) {
      const after = useGameStore.getState();
      const entered = after.chapterEnteredAt?.[currentChapterId ?? ""];
      recordKeyFightDefeat(keyEvt.event_id, Number(after.elapsedHours ?? 0), typeof entered === "number" ? entered : null);
    }
    // r214 (N2): the settlement is the end of the run; its 「자동 진행 중」 panel and 「건너뛰기」 button come down with it.
    if (autoRunRef.current) stopAutoRun(null);
    playResultReveal();
    scheduleCompletion(success, delay);
  };

  settleReopenedRef.current = () => finishEncounter(true);

  const rerollPatterns = () => {
    scheduleEncounterTimer(() => setPatternRoll((value) => value + 1), 120);
  };

  const applyResolution = (pattern: EncounterPattern, resolution: EncounterResolution) => {
    for (const [key, delta] of Object.entries(resolution.statDeltas)) {
      if (!delta) continue;
      if ((key === "injury" || key === "infection") && delta > 0) {
        updateStat(key, delta, { sourceType: "combat_exposure", riskSignal: `대응 ${resolution.outcome === "success" ? "성공" : resolution.outcome === "partial" ? "부분 성공" : "실패"} ${key === "injury" ? "부상" : "감염"} +${delta}`, chapterId: currentChapterId, nodeId: currentNodeId, eventId: currentEventId, choiceId: battleState.pendingChoiceId ?? null, patternId: pattern.id });
      } else {
        updateStat(key, delta);
      }
    }
    const exposure = resolution.exposureStatDeltas;
    if ((exposure.injury ?? 0) > 0) addPopup(`부상 +${exposure.injury}`, "risk");
    if ((exposure.infection ?? 0) > 0) addPopup(`감염 위험 +${exposure.infection}`, "risk");
    if ((exposure.noise ?? 0) > 0) addPopup(`소음 +${exposure.noise}`, "noise");
    // r259: a quiet card that worked takes noise off (quietNoiseRelief).
    const quieted = -(resolution.statDeltas.noise ?? 0);
    if (quieted > 0) { addPopup(`소음 −${quieted}`, "noise"); addBattleLog(`[소음 억제] 흔적을 남기지 않았다. 소음이 ${quieted} 줄었다.`); }
    if (pattern.id === "wrap_wound" && Object.keys(resolution.stateOutcome.statDeltas).length > 0) {
      const heal = resolution.stateOutcome.statDeltas;
      const label = [
        heal.injury ? `부상 ${heal.injury}` : null,
        heal.infection ? `감염 위험 ${heal.infection}` : null,
        heal.contamination ? `오염 ${heal.contamination}` : null,
      ].filter(Boolean).join(" / ");
      const net = resolution.statDeltas.injury ?? 0;
      addBattleLog(`[응급 처치 반영] ${label}${(resolution.exposureStatDeltas.injury ?? 0) > 0 ? ` — 노출을 더하면 부상 ${net > 0 ? "+" : ""}${net}` : ""}.`);
      addPopup(resolution.outcome === "success" ? "상처 안정" : "임시 지혈", "distance");
    }
    if (resolution.consumeSacrifice && loadout.sacrificeItemId) {
      removeInventoryItem(loadout.sacrificeItemId, 1);
      addBattleLog(`[미끼 소모] ${loadout.sacrificeItemLabel ?? contentLoader.getItem(loadout.sacrificeItemId ?? "")?.name_ko ?? "미끼"} 1개를 실제로 내줬다.`);
      addPopup("물자 -1", "risk");
    }
    if (resolution.consumeAmmo && loadout.mainHandAmmoItemId && consumeEncounterResource(loadout.mainHandAmmoItemId, resolution.outcome === "success" ? "success" : "partial", pattern.id)) {
      addBattleLog(`[탄약 소모] ${(loadout.mainHandItemId ? contentLoader.getItem(loadout.mainHandItemId)?.name_ko : null) ?? "주무장"} 사용으로 9mm 탄약 1발을 소모했다.`);
      addPopup("탄약 -1", "risk");
    }
    if (resolution.consumeMedical && loadout.medicalItemId && consumeEncounterResource(loadout.medicalItemId, resolution.outcome === "success" ? "success" : "partial", pattern.id)) {
      addBattleLog(`[의료 소모] ${loadout.medicalItemLabel ?? contentLoader.getItem(loadout.medicalItemId ?? "")?.name_ko ?? "의료품"} 1개를 실제로 사용했다.`);
      addPopup("의료 물자 -1", "distance");
    }
    if (resolution.bossNote) addBattleLog(resolution.bossNote);
    if (resolution.exhausted) addBattleLog(EXHAUSTION_NOTE);
  };

  const stopAutoRun = (note: string | null) => {
    if (autoTimerRef.current !== null) { window.clearTimeout(autoTimerRef.current); timersRef.current.delete(autoTimerRef.current); autoTimerRef.current = null; }
    autoRunRef.current = false;
    autoFastRef.current = false;
    autoStepLockRef.current = false;
    setAutoRun(false);
    setAutoNote(note);
  };

  const handlePattern = (pattern: EncounterPattern, fromAuto = false) => {
    if (!isCurrentEncounter() || completionRef.current || isProcessing || threatPressure <= 0 || !canAffordEncounterPattern(pattern, stamina)) return;
    // A card the player presses while the run is going takes the screen back.
    if (!fromAuto && autoRunRef.current) stopAutoRun("직접 골라서 자동 진행을 껐습니다");
    const startedAt = performance.now();
    if (isBoss && !bossCardSeen) setBossCardSeen(true);
    setIsProcessing(true);
    playBattleAction(pattern.audio);
    if (pattern.tags.includes("observe")) playFrameCue("encounter-watch");

    const resolution = resolveEncounterPattern(pattern, resolutionContext, { outcome: Math.random(), relief: Math.random(), fatal: Math.random() });
    markInteraction("battle_pattern_select", startedAt, {
      chapterId: currentChapterId,
      patternId: pattern.id,
      chance: Math.round(resolution.chance * 100),
      outcome: resolution.outcome,
    });
    tallyRef.current[resolution.outcome] += 1;
    roundsPlayedRef.current += 1;
    roundCardsRef.current.push({ round: roundsPlayedRef.current, label: pattern.label, result: resolution.outcome === "success" ? "성공" : resolution.outcome === "partial" ? "부분 성공" : "실패", auto: fromAuto });
    // r221: counted after the card was resolved with the earlier counts; the next hand and the next previews use the new count.
    usedPatternsRef.current = { ...usedPatternsRef.current, [pattern.id]: (usedPatternsRef.current[pattern.id] ?? 0) + 1 };
    setUsedPatterns(usedPatternsRef.current);
    const repeatObserve = isObserved && pattern.observedAfterUse && resolution.outcome !== "failure";
    const outcomeLog = repeatObserve
      ? `${resolution.outcome === "success" ? "[관찰]" : "[부분 성공]"} 이미 읽은 박자를 다시 확인했다 — 관찰 이점은 한 번뿐이라 더 오르지 않는다.`
      : resolution.outcome === "success" ? pattern.successLog : resolution.outcome === "partial" ? pattern.partialLog : pattern.failLog;
    // r131 review 35/39 + bugs 2·3 (2026-10-13): the stamp, popup and log said the nominal relief — 「압박 +34%」 on a bar
    // already at its cap, 「거리 -156%」 on a bar at 40%. The store clamps the pressure (0..max × PRESSURE_OVERFLOW_RATIO),
    // so the change is applied first and every line below says what actually moved.
    const pressureBefore = Number(useGameStore.getState().battleState?.threatPressure ?? threatPressure);
    updateThreatPressure(-resolution.pressureRelief);
    const pressureAfter = Number(useGameStore.getState().battleState?.threatPressure ?? Math.max(0, pressureBefore - resolution.pressureRelief));
    const reliefPct = appliedReliefPercent(pressureBefore, pressureAfter, maxThreatPressure);
    const pressureAtCap = resolution.pressureRelief < 0 && reliefPct === 0;
    const outcomeLine = battleOutcomeLogLine({ outcome: resolution.outcome, text: outcomeLog, chancePercent: chancePercent(resolution.chance), reliefPercent: reliefPct, pressureAtCap });
    addBattleLog(outcomeLine);
    // Gamer review D1: a 1.2s stamp says what just happened before the numbers move.
    const stampDeltas = Object.entries(resolution.statDeltas).filter(([key, value]) => value && key !== "stamina").map(([key, value]) => `${({ injury: "부상", infection: "감염 위험", contamination: "오염", noise: "소음", mental: "판단력" } as Record<string, string>)[key] ?? key} ${Number(value) > 0 ? "+" : ""}${value}`).slice(0, 3).join(" · ");
    const reliefStamp = pressureAtCap ? "압박 최대 유지" : reliefPct < 0 ? `압박 +${-reliefPct}%` : reliefPct > 0 ? `압박 -${reliefPct}%` : "압박 그대로";
    const stampText = `${resolution.outcome === "success" ? "성공" : resolution.outcome === "partial" ? "부분 성공" : "실패"} · ${reliefStamp}${stampDeltas ? ` · ${stampDeltas}` : ""}`;
    setStamp({ outcome: resolution.outcome, text: stampText, key: Date.now() });
    // r270: what happened is read first (the card's own log sentence), the numbers after it.
    setLastResult({ outcome: resolution.outcome, beat: outcomeLine.replace(/^\[[^\]]+\]\s*/u, "").replace(/\s*\(압박[^)]*\)/gu, "").replace(/ 압박은 -?\d+%밖에 줄지 않았다\./u, ""), numbers: stampText.replace(/^[^·]+· /u, ""), key: Date.now() });
    // r212: the auto run keeps one short line per round (round, the card, its chance, the result) so the encounter can be read afterwards.
    if (fromAuto) {
      const logLine = `${autoRoundsRef.current}. ${pattern.label} ${chancePercent(resolution.chance)}% → ${stampText}`;
      setAutoLog((lines) => [...lines, logLine].slice(-AUTO_RUN_LOG_LINES));
    }
    scheduleEncounterTimer(() => setStamp(null), 1200);
    // Gamer review 76: each judgement tier has its own short cue (rising / flat / falling); a clean success also keeps
    // the signal burst, and partial/failure add the impact cue when the encounter goes on.
    playCombatJudgement(resolution.outcome);
    if (resolution.outcome === "success") playSignalBurst();
    applyResolution(pattern, resolution);
    if (pattern.observedAfterUse && resolution.outcome !== "failure") setIsObserved(true);
    if (pressureAtCap) addPopup("압박은 이미 최대", "risk");
    else if (reliefPct < 0) addPopup(`압박 +${-reliefPct}%`, "risk");
    else if (reliefPct > 0) addPopup(`압박 -${reliefPct}%`, "distance");

    if (resolution.fatal) {
      addBattleLog(isHumanThreat ? "[치명] 상처가 깊다. 이 조우는 잃었고, 빠져나갈 시간부터 사라진다." : "[치명] 상처 안쪽의 열이 번진다. 더 버티지 못하고 이 조우에서 밀려난다.");
      // r229 (rubric 22/23): the fatal roll is checked before the pressure (a card at 6% pressure that clears it still loses the fight when its fatal roll lands); the settlement says which one ended it instead of 「이탈 실패」.
      // r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 30): the roll that ends the fight here is the one the card face calls 「치명 N%」 (resolveEncounterPattern: fatal = roll < fatalChance, the same fatalChance the preview shows),
      // so the settlement, the readout under the bar and the log tag say 「치명」 too (they said 「감염 위기」 for an infected threat and 「치명상」 for a human one).
      const fatalWord = "치명";
      const fatalOutcome = resolution.outcome === "partial" ? "부분 성공" : "실패";
      const pressureLeft = Math.ceil(Math.max(0, Math.min(100, (pressureAfter / maxThreatPressure) * 100)));
      finishEncounter(false, 1100, pressureAfter <= 0
        ? `압박은 0%까지 내려갔지만, 같은 카드(${fatalOutcome})에서 ${fatalWord}(${fatalPercent(resolution.fatalChance)}%)이 먼저 나와 이 싸움을 졌습니다.`
        : `마지막 카드(${fatalOutcome})에서 ${fatalWord}(${fatalPercent(resolution.fatalChance)}%)이 나와 이 싸움을 졌습니다. 압박은 ${pressureLeft}% 남아 있었습니다.`);
      return;
    }
    // The exposure line said 「오염과 상처가 함께 번진다」 when only the injury moved (infection stayed 0) — say what spread.
    const exposureInjury = (resolution.exposureStatDeltas.injury ?? 0) > 0;
    const exposureInfection = (resolution.exposureStatDeltas.infection ?? 0) > 0;
    if (resolution.exposure && (exposureInjury || exposureInfection)) addBattleLog(isHumanThreat
      ? "[노출] 치명적이지는 않지만 움직임이 무거워졌다."
      // r126 review: the tag read 「감염 노출」 while the settlement and HUD say 「감염 위험」 — one name for one gauge.
      : exposureInjury && exposureInfection ? "[감염 위험] 물린 것은 아니지만 오염과 상처가 함께 번진다."
        : exposureInfection ? "[감염 위험] 물린 것은 아니지만 오염이 몸 안으로 스민다."
          : "[노출] 물리지는 않았지만 부딪히고 긁힌 자리가 남는다.");
    if (pressureAfter <= 0) {
      addBattleLog(resolution.outcome === "failure" ? "[아슬한 이탈] 실패한 움직임 끝에서도 몸 하나 빠져나갈 틈은 남았다." : "[생존] 위협의 박자에서 빠져나왔다. 지금 움직이면 된다.");
      finishEncounter(true);
      return;
    }
    if (resolution.outcome !== "success") triggerShake(resolution.outcome === "failure" ? "failure" : "partial");
    setIsProcessing(false);
    rerollPatterns();
  };

  const recoveryPressureRise = Math.max(0, Math.min(6, maxThreatPressure - threatPressure));
  const recoveryPressurePercent = recoveryPressureRise > 0 ? gaugePercent(recoveryPressureRise, maxThreatPressure) : 0;
  const handleBoundedRecovery = () => {
    if (!isCurrentEncounter() || completionRef.current || isProcessing || recoveryGain <= 0) return;
    setRecoveryUsed(true);
    updateStat("stamina", recoveryGain);
    // Capped at the encounter maximum: above it the bar stayed at 100% and the next relief looked like it did nothing.
    updateThreatPressure(recoveryPressureRise);
    addBattleLog(`[한정 회복] 숨을 한 번 고르고 ${withObjectParticle(`기력 ${recoveryGain}`)} 회복했다. ${recoveryPressurePercent > 0 ? `멈춘 사이 압박이 ${recoveryPressurePercent}% 늘었다.` : "압박은 이미 최대라 더 늘지 않았다."}`);
    addPopup(`기력 +${recoveryGain}`, "distance");
  };
  // r212: the card the auto run presses now. Spent supplies (ammo, medical item, bait) are never spent without the player: cards that would use one are left out, and the run stops when only those are left.
  // At zero stamina the run may still use a free card. At high injury or infection the player takes over.
  // r214 (N3/N4): at stamina 0 the run takes 「숨 고르기」 first (once per encounter; its price, the pressure it adds, goes in the record line). When no other card is left it presses an already-read observation card
  // rather than stopping on a hand that still has a playable card. A stop names the kinds of card it left out, only the kinds that are in this hand.
  // r215 (F6/F8): the hand as the run reads it, at the stamina and pressure it is rated at (now, or the way it would stand after 「숨 고르기」).
  const rateHand = (context: typeof resolutionContext, reuse: boolean) => offeredPatterns.map((pattern, order) => {
    const preview = (reuse ? offeredPreviews.get(pattern.id) : undefined) ?? previewEncounterPattern(pattern, context);
    const forced = resolveEncounterPattern(pattern, context, { outcome: 0, relief: 0, fatal: 1 }, "success");
    const failure = preview.failure.exposureStatDeltas;
    // The price of a failure: the fatal chance in points plus what the failure adds to injury, infection and noise.
    const failureCost = preview.failure.fatalChance * 100 + Math.max(0, failure.injury ?? 0) + Math.max(0, failure.infection ?? 0) + Math.max(0, failure.noise ?? 0);
    return { pattern, order, chance: chancePercent(preview.chance), failureCost, fatal: preview.failure.fatalChance, affordable: canAffordEncounterPattern(pattern, context.stamina), read: isObserved && pattern.tags.includes("observe"), spends: forced.consumeAmmo || forced.consumeMedical || forced.consumeSacrifice };
  });
  const autoPlayable = (list: ReturnType<typeof rateHand>, limit = AUTO_RUN_FATAL_CHANCE) => list.filter((entry) => !entry.spends && entry.fatal < limit);
  // r223: the cards the run may press, tried at the 5% limit first and then at AUTO_RUN_HARD_FATAL_CHANCE (the unread cards first inside each).
  const autoPools = (open: ReturnType<typeof rateHand>) => {
    for (const limit of [AUTO_RUN_FATAL_CHANCE, AUTO_RUN_HARD_FATAL_CHANCE]) {
      const fresh = autoPlayable(open.filter((entry) => !entry.read), limit);
      const pool = fresh.length > 0 ? fresh : autoPlayable(open, limit);
      if (pool.length > 0) return { fresh, pool, limit };
    }
    return { fresh: [] as ReturnType<typeof rateHand>, pool: [] as ReturnType<typeof rateHand>, limit: AUTO_RUN_HARD_FATAL_CHANCE };
  };
  // The stop sentence names the cards it left out (the folded card face does not say which one spends supplies), only the kinds that are in this hand.
  const leftOutSentence = (rated: ReturnType<typeof rateHand>, limit = AUTO_RUN_HARD_FATAL_CHANCE): string => {
    const names = (list: ReturnType<typeof rateHand>) => list.slice(0, 2).map((entry) => `「${entry.pattern.label}」`).join("·");
    const parts = [
      ["기력이 모자란", rated.filter((entry) => !entry.affordable)],
      ["물자를 쓰는", rated.filter((entry) => entry.affordable && entry.spends)],
      [`실패하면 치명 ${Math.round(limit * 100)}% 이상인`, rated.filter((entry) => entry.affordable && !entry.spends && entry.fatal >= limit)],
    ] as const;
    return parts.filter(([, list]) => list.length > 0).map(([kind, list]) => `${kind} ${names(list)}`).join(", ");
  };
  const chooseAutoCard = (): { pattern: EncounterPattern; chance: number; skippedSupply: boolean; skippedFatal: boolean; skippedFatalCard: { label: string; fatalPercent: number; weakness: boolean } | null; reusedRead: boolean; riskyPick: boolean } | { breath: true } | { stop: string } => {
    const rated = rateHand(resolutionContext, true);
    const open = rated.filter((entry) => entry.affordable);
    const { fresh, pool, limit } = autoPools(open);
    if (recoveryGain > 0 && !isProcessing && (isExhausted(stamina) || (fresh.length === 0 && rated.some((entry) => !entry.affordable)))) {
      // r215 (F6): the breath is taken only when the hand after it has a card the run may press. Otherwise the run stops before it, so the player can use the breath themselves.
      const afterBase = { ...baseResolutionContext, stamina: Math.min(maxStamina, stamina + recoveryGain), pressurePercent: Math.max(0, Math.min(100, ((threatPressure + recoveryPressureRise) / maxThreatPressure) * 100)) };
      const afterContext = { ...afterBase, sureFloor: handSureFloor(offeredPatterns, afterBase) };
      const ratedAfter = rateHand(afterContext, false);
      if (autoPools(ratedAfter.filter((entry) => entry.affordable)).pool.length > 0) return { breath: true };
      if (pool.length === 0) return { stop: `숨 고르기를 써도 남은 것은 ${leftOutSentence(ratedAfter)}뿐이라 자동으로 고르지 않습니다` };
    }
    if (pool.length === 0) {
      return { stop: `남은 것은 ${leftOutSentence(rated)}뿐이라 자동으로 고르지 않습니다` };
    }
    pool.sort((left, right) => right.chance - left.chance || left.failureCost - right.failureCost || left.order - right.order);
    const best = pool[0];
    // r224: the stronger card the run passes over, named with the fatal chance that put it behind (a boss-weakness card carries 6-14%, the run takes under 5% first).
    const passedOver = open.filter((entry) => !entry.spends && entry.fatal >= limit && entry.chance > best.chance).sort((left, right) => right.chance - left.chance)[0];
    return {
      skippedFatalCard: passedOver ? { label: passedOver.pattern.label, fatalPercent: Math.round(passedOver.fatal * 100), weakness: isBoss && bossWeaknessLabel(passedOver.pattern) !== null } : null,
      pattern: best.pattern,
      chance: best.chance,
      skippedSupply: open.some((entry) => entry.spends && entry.chance > best.chance),
      skippedFatal: open.some((entry) => !entry.spends && entry.fatal >= limit && entry.chance > best.chance),
      reusedRead: fresh.length === 0,
      riskyPick: limit > AUTO_RUN_FATAL_CHANCE,
    };
  };
  const highVital = injuryPercent >= AUTO_RUN_STOP_VITALS ? `부상 ${Math.ceil(injuryPercent)}%` : infectionPercent >= AUTO_RUN_STOP_VITALS ? `감염 위험 ${Math.ceil(infectionPercent)}%` : null;
  const autoBlockedBy = (): string | null => {
    if (highVital) return highVital;
    if (autoRoundsRef.current >= AUTO_RUN_MAX_ROUNDS) return `${AUTO_RUN_MAX_ROUNDS}라운드를 넘김`;
    return null;
  };
  const autoStartBlockedBy = (): string | null => {
    if (isProcessing || settlement || completionRef.current || threatPressure <= 0) return "지금은 시작할 수 없습니다";
    if (isBoss && (!bossCardSeen || roundsPlayedRef.current === 0)) return "보스전은 규칙을 읽고 첫 라운드를 직접 고릅니다. 첫 카드를 낸 뒤부터 자동 진행을 쓸 수 있습니다.";
    return autoBlockedBy();
  };
  const autoRunStep = () => {
    if (!autoRunRef.current || autoStepLockRef.current) return; // one press per hand: a 「건너뛰기」 and the wait timer can both ask for the same step
    if (!isCurrentEncounter() || completionRef.current || threatPressure <= 0) { stopAutoRun(null); return; }
    if (isProcessing) { scheduleEncounterTimer(() => keyActionsRef.current?.auto(), 200); return; }
    const blocked = autoBlockedBy();
    if (blocked) {
      stopAutoRun(`자동 진행 멈춤 · ${blocked} — 여기서부터 직접 고르세요`);
      scheduleEncounterTimer(() => document.querySelector<HTMLElement>(".encounter-buttons .bp-card:not([disabled])")?.focus({ preventScroll: true }), 150);
      return;
    }
    const choice = chooseAutoCard();
    if ("stop" in choice) {
      stopAutoRun(`자동 진행 멈춤 · ${choice.stop} — 직접 고르세요`);
      // r224 (rubric 48): the run handed the screen back; the focus goes to the first open card so a keyboard or screen reader continues from the hand (the stop line above is a polite live region).
      scheduleEncounterTimer(() => document.querySelector<HTMLElement>(".encounter-buttons .bp-card:not([disabled])")?.focus({ preventScroll: true }), 150);
      return;
    }
    if ("breath" in choice) {
      // 「숨 고르기」 re-draws nothing, so the next step is scheduled here (a 「건너뛰기」 clears this wait and takes it at once).
      autoRoundsRef.current += 1;
      const gain = recoveryGain, rise = recoveryPressurePercent;
      setAutoNote(isExhausted(stamina) ? "기력 0이라 숨 고르기를 먼저 씀" : "쓸 수 있는 카드가 없어 숨 고르기를 먼저 씀");
      roundCardsRef.current.push({ round: 0, label: "숨 고르기", result: `기력 +${gain}`, auto: true });
      setAutoLog((lines) => [...lines, `${autoRoundsRef.current}. 숨 고르기 → 기력 +${gain}${rise > 0 ? ` · 압박 +${rise}%` : ""}`].slice(-AUTO_RUN_LOG_LINES));
      handleBoundedRecovery();
      autoStepLockRef.current = false;
      autoTimerRef.current = scheduleEncounterTimer(() => keyActionsRef.current?.auto(), autoFastRef.current ? AUTO_RUN_FAST_DELAY_MS : AUTO_RUN_DELAY_MS);
      return;
    }
    autoRoundsRef.current += 1;
    // r224 (rubric 19): the first time a stronger card is passed over in a fight, the line names it and says why (「보스 약점」 cards fail with a fatal chance the run does not take while a card under 5% is left); later rounds keep the short form.
    const explainSkip = choice.skippedFatal && choice.skippedFatalCard && !autoSkipExplainedRef.current;
    if (explainSkip) autoSkipExplainedRef.current = true;
    const skipLine = choice.skippedFatal
      ? (explainSkip && choice.skippedFatalCard
        ? `성공률이 더 높은 ${choice.skippedFatalCard.weakness ? "「보스 약점」 " : ""}카드 ${withTopicParticle(`「${choice.skippedFatalCard.label}」`)} 실패하면 치명 ${choice.skippedFatalCard.fatalPercent}%라 건너뜀 (자동은 치명 5% 미만 카드를 먼저 고름)`
        : "성공률이 더 높은 치명 위험 카드는 건너뜀")
      : null;
    setAutoNote([choice.riskyPick ? "남은 카드가 모두 실패하면 치명 5% 이상이라 그중 성공률이 가장 높은 카드를 고름" : null, choice.reusedRead ? "다른 카드가 없어 이미 읽은 관찰 카드를 다시 고름" : null, choice.skippedSupply ? "성공률이 더 높은 물자 카드는 건너뜀" : null, skipLine].filter(Boolean).join(" · ") || null);
    autoStepLockRef.current = true;
    handlePattern(choice.pattern, true);
  };
  const toggleAutoRun = () => {
    if (autoRun) { stopAutoRun("자동 진행을 멈췄습니다"); return; }
    if (autoStartBlockedBy()) return;
    autoRunRef.current = true;
    autoFastRef.current = false;
    autoRoundsRef.current = 0;
    setAutoRun(true);
    setAutoLog([]);
    setAutoNote(null);
    autoRunStep();
  };
  const skipAutoWaits = () => {
    if (!autoRunRef.current) return;
    autoFastRef.current = true;
    if (autoTimerRef.current !== null) { window.clearTimeout(autoTimerRef.current); timersRef.current.delete(autoTimerRef.current); autoTimerRef.current = null; }
    keyActionsRef.current?.auto();
  };
  keyActionsRef.current = {
    pattern: (index) => { const pattern = offeredPatterns[index]; if (pattern) handlePattern(pattern); },
    recover: handleBoundedRecovery,
    auto: autoRunStep,
  };

  const recoveryUrgent = recoveryGain > 0 && (isExhausted(stamina) || stamina < minPatternCost || stamina < 30);
  // r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 34): the state chips under the two gauges. In a boss fight on a phone under 375px at the large text size the row is one line: the chips that do not fit beside a 「+N ▾」 button
  // are folded behind it (one press shows every chip, a second press folds them again; the button is 44px tall and stands 22px into the gauge row above it, which has nothing to press). Every other width, text size and fight draws the row as before.
  const tagChips: Array<{ label: string; exhausted?: boolean }> = [
    ...(isObserved ? [{ label: "동선 확인" }] : []),
    { label: `소음 ${noise}/${Number(stats.maxNoise ?? 200)}` },
    { label: `기력 ${Math.ceil(stamina)}/${Math.ceil(maxStamina)}` },
    ...(isExhausted(stamina) ? [{ label: "탈진", exhausted: true }] : []),
    ...(loadout.labels.length > 0 ? loadout.labels.map((label) => ({ label })) : [{ label: "맨몸 대응" }]),
  ];
  const tagsFoldOn = isBoss && bossTagsFoldWanted();
  tagsFoldOnRef.current = tagsFoldOn;
  // r248 (USER-20261206-P1-R248-BOSS-STAMP, r247 report ⑥-1): in the folded large-text boss fight under 375px the first hand's second card showed 14px in a 640px window. Until the first card is played the auto-run button is disabled there
  // (autoStartBlockedBy: 「보스전은 첫 라운드를 직접 고릅니다」) and the sentence was a 16px line of its own above the hand; in the fold the disabled button says it (「첫 라운드 직접 고름」, two lines in its 88px) and the sentence stays in the page for a screen reader.
  const bossFirstFold = tagsFoldOn && !headOpen && isBoss && !settlement && threatPressure > 0 && (!bossCardSeen || roundsPlayedRef.current === 0);
  const tagsFolded = tagsFoldOn && !tagsOpen && tagsFit !== null && tagsFit < tagChips.length;
  // Gamer review 37 (UI polish): the folded line said 「기력 +15 / 압박 그대로」 — the player still had to add. It now says
  // where the bar lands and what it costs, and an idle card (full bar / already used) folds to a single line.
  const recoveryIdle = recoveryGain <= 0;
  const recoveryCard = (
    <button type="button" className="tactical-frame encounter-action-card bp-recovery-card" data-part1-bounded-recovery="true" data-recovery-highlight={recoveryUrgent ? "true" : "false"} data-bp-idle={recoveryIdle ? "true" : "false"} onClick={handleBoundedRecovery} disabled={isProcessing || recoveryIdle}>
      <span className="bp-card-title"><em className="encounter-action-icon" aria-hidden="true">✚</em>숨 고르기<small className="bp-card-num">[0]</small></span>
      <span className="bp-card-key">
        {recoveryUsed ? <span className="bp-card-costs">이번 교전에서 이미 썼습니다</span>
          : recoveryIdle ? <span className="bp-card-costs">기력이 가득 차 지금은 필요 없습니다</span>
            : <>
              <b className="bp-chance bp-chance-gain">기력 {Math.floor(stamina)} → {Math.floor(stamina + recoveryGain)}</b>
              <span className="bp-card-costs">{recoveryPressurePercent > 0 ? `대신 압박 +${recoveryPressurePercent}%` : "압박은 이미 최대라 그대로"} · 교전당 한 번</span>
            </>}
      </span>
    </button>
  );

  // r258 (r257 eval A 1/2, B 3): the card with the best chance is often the one whose failure hurts most (a read card: 64% and 「부상 +33」 beside 「부상 +4」). The hand names that card once, from the numbers its own line prints (injury + infection of a failure):
  // only when it is at least 12 points and at least twice any other open card, so a hand of similar cards gets no tag.
  const worstFailureId = (() => {
    const rows = offeredPatterns.filter((pattern) => canAffordEncounterPattern(pattern, stamina)).map((pattern) => {
      const failure = (offeredPreviews.get(pattern.id) ?? previewEncounterPattern(pattern, resolutionContext)).failure.statDeltas;
      return { id: pattern.id, hurt: Math.max(0, failure.injury ?? 0) + Math.max(0, failure.infection ?? 0) };
    }).sort((left, right) => right.hurt - left.hurt);
    return rows.length >= 2 && !settlement && rows[0].hurt >= 12 && rows[0].hurt >= rows[1].hurt * 2 ? rows[0].id : null;
  })();
  // r234 (rubric 22): a card that shows 「치명 N%」 has its consequence next to the hand, before it is pressed (no new button, no extra press): a fatal roll ends this encounter as lost.
  const cardFatalShown = (preview: EncounterPatternPreview) => preview.failure.fatalChance > 0 || preview.partial.fatalChance > 0;
  // r235 (rubric 22/23): the line is built by fatalLoseLine (encounterResolver.ts) from what a fatal roll really leaves behind, card by card: the card's own cost for the outcome that went fatal (the same statDeltas applyResolution writes, with the store clamps),
  // then the event's defeat effects, and 「기록이 끝납니다」 when either step reaches 100%. The r234 line added only the defeat effects to the gauges as they stand now.
  const fatalLose = (() => {
    if (settlement || threatPressure <= 0) return null;
    const cards = offeredPatterns.filter((pattern) => canAffordEncounterPattern(pattern, stamina)).map((pattern) => ({ id: pattern.id, label: pattern.label, preview: offeredPreviews.get(pattern.id) ?? previewEncounterPattern(pattern, resolutionContext) }));
    if (!cards.some((card) => cardFatalShown(card.preview))) return null;
    const lostEvent = contentLoader.getChapter(currentChapterId ?? "")?.events.find((entry) => entry.event_id === (battleState?.sourceEventId ?? currentEventId));
    const gauges = stats;
    const from = { injury: Number(gauges.injury ?? 0), infection: Number(gauges.infection ?? 0), noise: Number(gauges.noise ?? 0), stamina: Number(gauges.stamina ?? 0), contamination: Number(gauges.contamination ?? 0) };
    const limits = { maxInjury: Number(gauges.maxInjury ?? 100), maxInfection: Number(gauges.maxInfection ?? 100), maxNoise: Number(gauges.maxNoise ?? 200), maxStamina: Number(gauges.maxStamina ?? 100) };
    return fatalLoseLine({ cards, from, limits, afterEffects: settlementAfterEffects(false, lostEvent, battleState?.pendingChoiceEffects), applies: (effect) => shouldApplyEffect(effect as never, useGameStore.getState()), compact: true });
  })();
  const fatalLoseLineText = fatalLose?.text ?? null;
  // The last card's sentence in the settlement; a sentence about the next response has nothing to say there.
  // r298 (r296 eval A): a fight the auto run finished said how many rounds it took and not which cards were played. The list takes the place of the counts.
  const playedRounds = roundCardsRef.current.filter((entry) => entry.round > 0).length;
  const roundCards = settlement && roundCardsRef.current.some((entry) => entry.auto) ? (
    <p className="encounter-settlement-rounds" data-part1-settlement-rounds={playedRounds}><b>{roundCardsRef.current.every((entry) => entry.auto) ? "자동 진행" : "낸 카드"} {playedRounds}라운드{roundsPlayedRef.current > playedRounds ? " · 이어 하기 전 라운드는 빠짐" : ""}</b>{roundCardsRef.current.map((entry, index) => <span key={index}>{entry.round > 0 ? `${entry.round}. ` : ""}{entry.label} <em>{entry.result}</em></span>)}</p>
  ) : null;
  const lastBeat = lastResult?.beat.split(/(?<=\.)\s+/u).filter((sentence) => !sentence.includes("다음")).join(" ") ?? "";
  const resultLine = lastResult ? <><b>{lastResult.outcome === "success" ? "성공" : lastResult.outcome === "partial" ? "부분 성공" : "실패"}</b> {lastResult.beat} <small>{lastResult.numbers}</small></> : null;
  // r270: the threat's next move and the cards that answer it, as a sentence above the hand (THREAT_MOVES, threatMoveAnswered).
  const moveNow = THREAT_MOVES[threatMoveFor(resolutionContext)];
  const answering = offeredPatterns.filter((pattern) => threatMoveAnswered(pattern, threatMoveFor(resolutionContext)) && canAffordEncounterPattern(pattern, stamina)).length;
  // r290: a mark on every card says nothing. When more than two answer the move, the two likeliest to land carry it, and the line above the hand says so.
  const markedIds = (() => {
    const answers = offeredPatterns.filter((pattern) => threatMoveAnswered(pattern, threatMoveFor(resolutionContext)) && canAffordEncounterPattern(pattern, stamina));
    return new Set(markedAnswers(answers.map((pattern) => ({ id: pattern.id, chance: (offeredPreviews.get(pattern.id) ?? previewEncounterPattern(pattern, resolutionContext)).chance }))));
  })();
  // The card whose failure hurts least (injury + infection), named only when it is clearly lighter than every other open card.
  const lightestFailureId = (() => {
    const rows = offeredPatterns.filter((pattern) => canAffordEncounterPattern(pattern, stamina)).map((pattern) => {
      const failure = (offeredPreviews.get(pattern.id) ?? previewEncounterPattern(pattern, resolutionContext)).failure.statDeltas;
      return { id: pattern.id, hurt: Math.max(0, failure.injury ?? 0) + Math.max(0, failure.infection ?? 0) };
    }).sort((left, right) => left.hurt - right.hurt);
    return rows.length >= 2 && rows[1].hurt >= rows[0].hurt * 1.25 && rows[1].hurt - rows[0].hurt >= 2 ? rows[0].id : null;
  })();

  return (
    <main
      className={`battle-screen encounter-screen ${injuryPercent > 74 || infectionPercent > 74 ? "encounter-critical" : ""}`}
      data-frame-tone={frameTone}
      data-encounter-kind={isBoss ? "boss" : "threat"}
      data-first-note={battleNote ? "true" : undefined}
      data-encounter-head={headOpen ? "open" : "folded"}
      data-encounter-settled={settlement ? "true" : undefined}
      data-boss-entry={isBoss && !bossCardSeen && !settlement ? "true" : undefined}
      data-boss-head-fold={tagsFoldOn && !headOpen && !settlement ? (bossCardSeen ? "rule" : "entry") : undefined}
      data-boss-first-hand={tagsFoldOn && !settlement && roundsPlayedRef.current === 0 ? "true" : undefined}
      data-result-lane={lastResult ? "true" : undefined}
      style={{ backgroundImage: enemyInfo?.bgImage ? `linear-gradient(rgba(5,7,8,0.8), rgba(5,7,8,0.96)), url('${enemyInfo.bgImage}')` : undefined, overflow: "hidden" }}
    >
      <div className="scanline-overlay" />

      <header className="battle-header encounter-header">
        <div>
          <p className="eyebrow" data-text={`위협 기록 / ${chapterLabel(currentChapterId)} / ${frameToneLabel(frameTone)}`}>위협 기록 / {chapterLabel(currentChapterId)} / {frameToneLabel(frameTone)}</p>
          <h1>{enemyName}</h1>
          {ambushLine ? <p className="encounter-ambush-line" data-part1-ambush-intro="true" title={isBoss ? ambushLine : undefined}>{ambushLine}</p> : null}
          {/* The chapter hint was one fixed sentence for every fight in a chapter (「폐방송동의 스피커가…」 in the street
              outside too); name where this fight is happening instead, and keep the chapter line as the fallback. */}
          <p className="encounter-hint" title={encounterPlaceLine ?? chapterEncounterHint(currentChapterId)}>{encounterPlaceLine ?? chapterEncounterHint(currentChapterId)}</p>{kindRule ? <p className="encounter-kind-rule" data-part1-kind-rule="true">{kindRule}</p> : null}
          {isBoss && bossRule && bossCardSeen ? <p className="encounter-boss-rule" data-part1-boss-rule="true" data-boss-observed={isObserved ? "true" : "false"} data-boss-late={bossSecondPhase && encounterBossProfile({ chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", isBoss }) ? "true" : undefined}><span className="encounter-boss-rule__early">{bossRule}{isObserved ? "" : " · 관찰 후 약점 대응이 열립니다"}</span>{bossSecondPhase && encounterBossProfile({ chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", isBoss }) ? <><span className="encounter-boss-rule__early">{" · "}</span>{`후반: 약점 대응은 덜 먹히고 ${BOSS_SECOND_MOVE[encounterBossProfile({ chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", isBoss })!].label}이 먹힙니다`}</> : ""}</p> : null}
          {keyFight && isRetry ? (
            <p className="encounter-key-rule" data-part1-key-rule="true" data-part1-retry-note="true">다시 도전 · 지금 부상 {Math.ceil(injuryPercent)}% · 감염 위험 {Math.ceil(infectionPercent)}% · 기력 {Math.floor(stamina)}. 져도 이 사건은 닫히지 않습니다.</p>
          ) : keyFight ? (keyRuleFull ? (
            <p className="encounter-key-rule" data-part1-key-rule="true" data-key-rule-open={keyRuleOpen ? "true" : "false"}>
              <span className="encounter-key-rule-long">핵심 교전에서 져도 그 사건은 닫히지 않습니다. 숨을 고른 뒤 다시 도전할 수 있습니다.</span>
              <span className="encounter-key-rule-short">핵심 교전 · 져도 그 사건은 닫히지 않습니다.</span>
              <button type="button" className="encounter-key-rule-more" aria-expanded={keyRuleOpen} aria-label={keyRuleOpen ? "핵심 교전 안내 접기" : "핵심 교전 안내 펼치기: 숨을 고른 뒤 다시 도전할 수 있습니다"} onClick={() => setKeyRuleOpen((value) => !value)}>{keyRuleOpen ? "▴" : "▾"}</button>
            </p>
          ) : <p className="encounter-key-rule" data-part1-key-rule="true">핵심 교전 · 져도 그 사건은 닫히지 않습니다.</p>) : null}
        </div>
        <div className="status-chip tactical-frame encounter-alert">{isHumanThreat ? "인간 위협" : isBoss ? "중대 감염체" : "감염체 접근"}</div>
        {/* r245 (rubric 34): large text under 375px, boss fight. While the entry card is up the header is the name alone (the card repeats kind, chapter and rule; pressing it, or its 3.2 s timer, starts the fight). After that the header keeps the name and
            the rule line, and this button draws the other lines. It is 44px tall and reaches 10px above and below the name line (the gap under the 「방금 선택」 band, the first rule line), where nothing can be pressed. */}
        {/* r246 (USER-20261206-P1-R246-FOLD-LINES, r245 report ⑥-3): the button is also there while the entry card is up (its lower 10px lie over the card's top right corner; the button is on top), and the header keeps one height when the card
            leaves: battle-polish.css shows two lines of the rule (the button draws all of it) and gives the folded header the room the taller stage had, so the hand does not move at that moment (it moved 16px down in r245).
            The entry card takes the focus at every render (its ref), so the button takes it back after its own press. */}
        {!settlement ? (
          <button type="button" className={`encounter-head-more${tagsFoldOn ? "" : " encounter-head-more--narrow"}`} data-part1-head-more={headOpen ? "open" : "folded"} aria-expanded={headOpen} aria-label={headOpen ? "위협 설명 접기" : "위협 설명 펼치기"} onClick={(clickEvent) => { const button = clickEvent.currentTarget; setHeadOpen((value) => !value); window.requestAnimationFrame(() => button.focus({ preventScroll: true })); }}>
            <span className="status-chip" aria-hidden="true">{headOpen ? "설명 접기 ▴" : "설명 ▾"}</span>
          </button>
        ) : null}
      </header>

      <div className="battle-layout encounter-layout">
        {/* r250 (stamp lane): the stamp (role=status, below) is still what a screen reader hears; this line is the same sentence kept in view, so it is aria-hidden. Shown only on phones tall enough for it (battle-polish.css). */}
        {lastResult ? <p key={lastResult.key} className="encounter-result-lane" data-outcome={lastResult.outcome} aria-hidden="true"><span className="encounter-result-lane__label">직전 </span>{resultLine}</p> : null}
        <section className={`battle-stage encounter-stage tactical-frame ${shake ? "encounter-impact-active" : ""}`} data-impact={impact ?? "none"} data-pressure-band={pressureBand}>
          {/* UI polish (gamer review 33): four popups used to land at random spots over the stamp and each other
              (「부상 +2」「감염 +1」「비틀린 거리 -4%」「소음 +1」 piled into one blot). They now rise in one column on the
              stage edge; the stamp keeps the centre (and on a phone stands in for them — see battle-polish.css). */}
          {stamp ? <div key={stamp.key} className="encounter-stamp" data-outcome={stamp.outcome} role="status" aria-live="polite">{stamp.text}</div> : null}
          {popups.length ? <div className="bp-popup-stack" aria-hidden="true">{popups.map((p) => <div key={p.id} className={`damage-number ${p.type}`}>{p.label}</div>)}</div> : null}
          {isBoss && !bossCardSeen ? (
            <div className="encounter-boss-card tactical-frame" role="button" tabIndex={0} ref={(node) => node?.focus({ preventScroll: true })} data-part1-boss-card="true" onClick={() => setBossCardSeen(true)} onKeyDown={(keyEvent) => { if (keyEvent.key === "Enter" || keyEvent.key === " ") { keyEvent.preventDefault(); setBossCardSeen(true); } }}>
              <p className="eyebrow">중대 감염체 · {chapterLabel(currentChapterId)}</p>
              <strong>{enemyName}</strong>
              <span>{bossRule ?? "다 쓰러뜨리지 않아도 됩니다. 길이 열리면 빠져나갑니다."}</span>
              <small>압박을 0%로 내리면 길이 열린다 · 누르면 시작</small>
            </div>
          ) : null}
          {settlement && !settlement.success ? (
            <div className="encounter-settlement tactical-frame" role="group" aria-label="조우 손실" ref={focusSettlement} tabIndex={-1} data-part1-encounter-settlement="lost" onClick={(clickEvent) => { if (!(clickEvent.target as HTMLElement).closest("details, button")) skipSettlement(); }}>
              {/* r275: why it was lost, what to do now, what it cost; the rest of the numbers are in the fold. */}
              <p className="eyebrow">조우 손실</p>
              {settlement.cause ? <p className="encounter-settlement-cause" data-part1-settlement-cause="true">{settlement.cause}</p> : null}
              {lostAnswer ? <p className="encounter-settlement-retry" data-part1-settlement-answer="true"><b>다음 대응</b> {lostAnswer}</p> : null}
              {lostNext ? <p className="encounter-settlement-retry" data-part1-settlement-retry="true" data-part1-settlement-next-step={lostNext.kind}><b>지금 할 일</b> {lostNext.text}</p> : null}
              <ul>
                {settlement.rows.length ? settlement.rows.map((row) => <li key={row.label} data-part1-settlement-stat={row.label} data-part1-settlement-value={row.value} data-sign={(row.label === "기력" ? row.value < 0 : row.value > 0) ? "up" : "down"}>{row.label} {row.value > 0 ? "+" : ""}{row.value}</li>) : <li>수치 변화 없음</li>}
              </ul>
              <details className="encounter-settlement-fold" data-part1-settlement-fold="true">
                <summary role="button">자세한 수치<FoldWord /></summary>
                <p className="encounter-settlement-vitals" data-part1-settlement-vitals="true">지금 상태 · 부상 {Math.round(settlement.projected.injury)}% · 감염 위험 {Math.round(settlement.projected.infection)}% · 소음 {settlement.projected.noise} · 기력 {Math.floor(settlement.projected.stamina)}</p>
                <p className="encounter-settlement-tally" data-part1-settlement-tally="true">{settlement.tally.success + settlement.tally.partial + settlement.tally.failure}라운드 · 성공 {settlement.tally.success} · 부분 {settlement.tally.partial} · 실패 {settlement.tally.failure} · 압박 {resumePressure !== null ? `재개 ${resumePressure}%` : `${Math.ceil(firstPressureRef.current ?? settlement.history[0] ?? 100)}%`} → {Math.ceil(settlement.history[settlement.history.length - 1] ?? 0)}%</p>
                {roundCards}
                <p className="encounter-settlement-gain" data-part1-settlement-gain="true"><b>획득</b> {settlement.gain}</p>
                {lostNext?.unapplied ? <p className="encounter-settlement-gain">{lostNext.unapplied}</p> : null}
                {settlement.afterRows.length > 0 ? <p className="encounter-settlement-defeat" data-part1-settlement-after={settlement.afterRows.map((row) => `${row.label}:${row.value}`).join(",")}>{settlement.afterLabel} {settlement.afterRows.map((row) => `${row.label} ${row.value > 0 ? "+" : ""}${row.value}`).join(" · ")} ({settlement.afterRows.some((row) => row.label === "오염") ? "오염 말고는 " : ""}위 숫자에 들어 있음)</p> : null}
              </details>
              <button type="button" className="primary-action tactical-frame encounter-settlement-next" data-part1-settlement-next="true" onClick={lostNext ? retryLost : skipSettlement}>{!lostNext ? "다음으로" : lostNext.kind === "retry" ? "바로 다시 싸우기" : lostNext.kind === "search" ? "지도로 나가기" : "회복한 뒤 다시 싸우기"}</button>
            </div>
          ) : settlement ? (
            <div className="encounter-settlement tactical-frame" role="button" tabIndex={0} ref={focusSettlement} data-part1-encounter-settlement="escaped" onClick={skipSettlement} onKeyDown={(keyEvent) => { if (keyEvent.key === "Enter" || keyEvent.key === " ") { keyEvent.preventDefault(); skipSettlement(); } }}>
              <p className="eyebrow">이탈 정산{isBoss ? " · 압박 0%, 길이 열렸다" : ""}</p>
              {settlement.cause ? <p className="encounter-settlement-cause" data-part1-settlement-cause="true">{settlement.cause}</p> : null}
              {lastBeat ? <p className="encounter-settlement-beat" data-part1-settlement-beat="true">{lastBeat}</p> : null}
              {roundCards ?? (settlement.tally.success + settlement.tally.partial + settlement.tally.failure > 0 ? (
                <p className="encounter-settlement-tally" data-part1-settlement-tally="true">{settlement.tally.success + settlement.tally.partial + settlement.tally.failure}라운드 · 성공 {settlement.tally.success} · 부분 {settlement.tally.partial} · 실패 {settlement.tally.failure}</p>
              ) : null)}
              <p className="encounter-settlement-gain" data-part1-settlement-gain="true"><b>획득</b> {settlement.gain}</p>
              {/* r239 (rubric 23/30/8): the line is named 「이탈 회복」 (the card that gives stamina back inside a fight is 「숨 고르기」; the two shared the word 숨 on one screen), has no bracketed aside, and when the stamina given back equals what the fight cost (no 기력 row below) it says so instead of pointing at a row that is not there. */}
              {settlement.breather ? <p className="encounter-settlement-breather" data-part1-settlement-breather={settlement.breather} data-part1-settlement-breather-net={settlement.rows.some((row) => row.label === "기력") ? "row" : "zero"}>이탈 회복 · 기력 +{settlement.breather}{settlement.rows.some((row) => row.label === "기력") ? " · 아래 기력 숫자에 포함" : " · 쓴 기력과 상쇄되어 기력 변화 0"}</p> : null}
              {reopenedWon ? null : <p className="bp-settlement-caption">
                <span>압박</span>
                {/* On a resumed fight the first sample is the resume point (the start before the reload was not sampled), so that one reads 「재개 N%」 alone. */}
                <span>{resumePressure !== null ? `재개 ${resumePressure}%` : `${Math.ceil(firstPressureRef.current ?? settlement.history[0] ?? 100)}%`} → {Math.ceil(settlement.history[settlement.history.length - 1] ?? 0)}%</span>
              </p>}
              {reopenedWon ? null : <svg viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true">
                <polyline fill="none" strokeWidth="2" points={settlement.history.map((value, index) => `${settlement.history.length > 1 ? (index / (settlement.history.length - 1)) * 120 : 0},${32 - (value / 100) * 30}`).join(" ")} />
              </svg>}
              <ul>
                {settlement.rows.length ? settlement.rows.map((row) => <li key={row.label} data-part1-settlement-stat={row.label} data-part1-settlement-value={row.value} data-sign={(row.label === "기력" ? row.value < 0 : row.value > 0) ? "up" : "down"}>{row.label} {row.value > 0 ? "+" : ""}{row.value}</li>) : <li>수치 변화 없음</li>}
              </ul>
              <p className="encounter-settlement-vitals" data-part1-settlement-vitals="true">정산 후 상태 · 부상 {Math.round(settlement.projected.injury)}% · 감염 위험 {Math.round(settlement.projected.infection)}% · 소음 {settlement.projected.noise} · 기력 {Math.floor(settlement.projected.stamina)}</p>
              {settlement.afterRows.length > 0 ? <p className="encounter-settlement-defeat" data-part1-settlement-after={settlement.afterRows.map((row) => `${row.label}:${row.value}`).join(",")}>{settlement.afterLabel} {settlement.afterRows.map((row) => `${row.label} ${row.value > 0 ? "+" : ""}${row.value}`).join(" · ")} ({settlement.afterRows.some((row) => row.label === "오염") ? "오염 말고는 " : ""}위 숫자에 들어 있음)</p> : null}
              <small className="encounter-settlement-skip">누르면 다음 장면</small>
            </div>
          ) : null}
          <div className="visual-scanner encounter-scanner" aria-hidden="true">
            <div />
            {isObserved ? <span /> : null}
          </div>

          {enemyInfo?.imagePath ? (
            <>
              <img src={enemyInfo.imagePath} className={`enemy-sprite encounter-threat ${shake ? "impact-active" : ""}`} style={{ filter: `brightness(${(0.72 + pressurePercent / 250).toFixed(2)}) contrast(${(1 + pressurePercent / 500).toFixed(2)})` }} alt={enemyInfo.imageIsScene ? "현재 위협 구역" : enemyName} data-battle-art-kind={enemyInfo.imageIsScene ? "scene" : "enemy"} onError={(event) => { event.currentTarget.style.display = "none"; }} />
              {enemyInfo.imageIsScene ? <span className="status-chip" style={{ position: "absolute", top: "24px", left: "24px", zIndex: 1 }}>현재 위협 구역</span> : null}
            </>
          ) : (
            <div className="battle-placeholder glitch-text" data-text="시각 자료 연결 실패">시각 자료 연결 실패</div>
          )}

          {/* Gamer review 34/21: the bar showed a number with no goal — nothing said that emptying it is how the
              encounter ends, so the player could not tell whether a turn had made progress or how many were left. */}
          <div className="enemy-meter encounter-pressure glass-panel tactical-frame" role="progressbar" aria-label="압박, 0%가 되면 이탈" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.ceil(pressurePercent)}>
            <div>
              <span className="eyebrow">압박 · 0%가 되면 이탈</span>
              <strong>{Math.ceil(pressurePercent)}<span>%</span></strong>
            </div>
            <span className="meter">
              <span style={{ width: `${pressurePercent}%` }} />
            </span>
            <div className="encounter-readout" data-has-odds={lastResult ? "true" : "false"} data-outcome={lastResult?.outcome}>{resultLine ?? (battleNote ? null : "다 쓰러뜨리지 않아도, 길이 열리면 빠져나갈 수 있습니다.")}</div>
          </div>
        </section>

        <aside className="battle-actions encounter-actions glass-panel tactical-frame">
          <div className="survivor-panel">
            <p className="panel-label">노출 상태</p>
            <div className="survivor-vitals danger-vitals">
              <span>부상</span>
              <strong>{Math.ceil(injuryPercent)}</strong>
            </div>
            <span className="meter survivor-meter injury-meter">
              <span style={{ width: `${injuryPercent}%` }} />
            </span>
            <div className="survivor-vitals danger-vitals compact">
              <span>감염 위험</span>
              <strong>{Math.ceil(infectionPercent)}</strong>
            </div>
            <span className="meter survivor-meter infection-meter">
              <span style={{ width: `${infectionPercent}%` }} />
            </span>
            <div className="encounter-tags" ref={tagsRef} data-tags-fold={tagsFolded ? "on" : undefined}>
              {tagChips.map((chip, index) => (
                <span key={chip.label} className={chip.exhausted ? "status-chip tactical-frame flicker-anim" : "status-chip"} data-battle-exhausted={chip.exhausted ? "true" : undefined} title={chip.exhausted ? "기력 0: 성공률 -10%, 실패·부분 성공 시 부상·감염 위험 1.5배" : undefined} data-tag-folded={tagsFolded && index >= (tagsFit ?? 0) ? "true" : undefined} style={tagsFolded && index >= (tagsFit ?? 0) ? { display: "none" } : chip.exhausted ? { color: "var(--danger-color, #e06a5a)" } : undefined}>{chip.label}</span>
              ))}
              {tagsFoldOn && (tagsOpen || tagsFolded) ? (
                <button type="button" className="encounter-tags-more" data-part1-tags-more={tagsOpen ? "open" : "folded"} aria-expanded={tagsOpen} aria-label={tagsOpen ? "접기 ▴ 상태 칩 한 줄로" : `+${tagChips.length - (tagsFit ?? 0)} ▾ 상태 칩 더 보기: ${tagChips.slice(tagsFit ?? 0).map((chip) => chip.label).join(", ")}`} onClick={() => setTagsOpen((value) => !value)}>
                  <span className="status-chip" aria-hidden="true">{tagsOpen ? "접기 ▴" : `+${tagChips.length - (tagsFit ?? 0)} ▾`}</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Gamer review 68: on a 375x812 phone the recovery card sat first even when it could do nothing ("기력이 가득 참"),
              so the only card on the first screen was a disabled one and the first real response began at 811px, just
              below the fold. It now leads only when the player actually needs breath; otherwise it closes the list. */}
          {!settlement && threatPressure > 0 ? (
            <p className="encounter-threat-line" data-part1-threat-move={threatMoveFor(resolutionContext)} data-part1-threat-move-line="true" title={`${threatMoveExplain(resolutionContext)}${` 손패에서 성공률이 가장 낮은 카드보다 ${Math.round(SURE_PRICE_BAND * 100)}%p 넘게 높은 카드는 성공해도 기력이 더 듭니다(그 위로 약 ${Math.round(100 / SURE_PRICE_PER_POINT)}%p마다 1, ${SURE_PRICE_KNEE}부터는 ${Math.round(100 / SURE_PRICE_SLOW_PER_POINT)}%p마다 1, 많아야 ${SURE_PRICE_CAP}. 가장 낮은 카드는 추가 비용이 없습니다).`}`}>
              <strong>다음 움직임: {moveNow.label}.</strong> {answering > 2 ? `손패 ${answering}장이 맞는다. 성공률이 높은 두 장에 표시했다.` : answering > 0 ? `${moveNow.answers}가 잘 듣는다.` : `${moveNow.answers}가 잘 듣지만 지금 손패에는 없다.`} {battleNote && roundsPlayedRef.current === 0 ? <small data-part1-battle-note="true" data-bp-note-tag={answering > 0 ? "true" : undefined}>{answering > 0 ? "「잘 듣는다」 카드는 성공하면 압박이 더 줄고, 실패해도 덜 다친다." : "맞는 카드가 없을 때는 성공률과 실패 대가를 견준다."}</small> : <small>그다음은 {THREAT_MOVES[threatMoveFor(resolutionContext, 1)].label}.</small>}
            </p>
          ) : null}
          {!settlement && (autoRun || autoLog.length > 0 || autoNote || highVital) ? (
            <div className="encounter-auto-panel" role="status" aria-live="polite" data-part1-auto-panel={autoRun ? "running" : "stopped"}>
              {highVital && !autoNote?.includes(highVital) ? <p className="encounter-auto-vitals" data-part1-auto-vitals="true">{highVital} · 직접 고르세요.</p> : null}
              {autoLog.length > 0 ? <ol className="encounter-auto-log" data-part1-auto-log="true">{autoLog.map((line, index) => <li key={`${autoRoundsRef.current}-${index}-${line}`}>{line}</li>)}</ol> : null}
              {autoRun || autoNote ? <p className="encounter-auto-note" data-part1-auto-note={autoRun ? "running" : "stopped"}>{autoRun ? `자동 진행 중${autoNote ? ` · ${autoNote}` : ""}` : autoNote}</p> : null}
              {autoRun ? <button type="button" className="encounter-detail-toggle encounter-auto-skip" data-part1-auto-skip="true" onClick={skipAutoWaits}>건너뛰기</button> : null}
            </div>
          ) : null}
          {isExhausted(stamina) || anyPatternLocked ? (
            <div className="encounter-exhaustion-banner" role="status" data-part1-exhaustion-banner={isExhausted(stamina) ? "exhausted" : "low"}>
              {isExhausted(stamina) ? "탈진 — 성공률 -10%, 실패 시 노출 1.5배. 숨을 고르거나 가장 싼 대응부터." : `기력 ${Math.floor(stamina)} — 일부 대응은 잠깁니다. 회복 카드가 남아 있다면 지금입니다.`}
            </div>
          ) : null}
          <div ref={handBoxRef} className="battle-buttons encounter-buttons" data-detail={detailMode} data-recovery-position={recoveryUrgent ? "first" : "last"}>
            {recoveryUrgent ? recoveryCard : null}
            {offeredPatterns.map((pattern, index) => {
              const preview = offeredPreviews.get(pattern.id) ?? previewEncounterPattern(pattern, resolutionContext);
              const affordable = canAffordEncounterPattern(pattern, stamina);
              const recoveryAfter = affordable ? recoveryAfterLine(preview.success, injuryPercent, infectionPercent) : null;
              const partialRecovery = affordable ? recoveryAfterLine(preview.partial, injuryPercent, infectionPercent, true) : null;
              const chips = [...patternChips(pattern, preview, stamina, loadout.sacrificeItemLabel, maxThreatPressure, spendLabels, threatPressure), ...(recoveryAfter ? [{ label: "회복 뒤", value: recoveryAfter.replace(/^성공 시 /u, "") }] : []), ...(partialRecovery ? [{ label: "부분 회복 뒤", value: partialRecovery.replace(/^부분 성공 시 /u, "") }] : [])];
              // Gamer review 31: this is a game about getting out, and the slip-past options are measurably the safer
              // ones (0.62 success / 8 injury against 0.54 / 12). Name them so that reading is available at the decision.
              const isSlipPast = pattern.tags.includes("retreat") || pattern.tags.includes("stealth");
              const bossWeakness = isBoss ? bossWeaknessLabel(pattern) : null;
              // Gamer review 38 (UI polish): the header says 「먼저 살피면 약점을 찌르는 대응이 열린다」 but no card said which
              // one 살피는 — the observing card is now marked until the boss has been read.
              const opensWeakness = isBoss && !isObserved && Boolean(pattern.observedAfterUse);
              const escapeReach = affordable ? escapeReachLabel(preview, threatPressure) : null;
              const key = keyCostLine(preview, stats, maxThreatPressure, threatPressure);
              const dangerous = Math.max(preview.failure.fatalChance, preview.partial.fatalChance) >= AUTO_RUN_HARD_FATAL_CHANCE;
              const chancePct = chancePercent(preview.chance);
              const quiet = -(preview.success.statDeltas.noise ?? 0);
              const usedCount = usedPatterns[pattern.id] ?? 0;
              const foldedRepeat = repeatShortNote(pattern, usedCount, isObserved, isExhausted(stamina));
              const answersMove = affordable && threatMoveAnswered(pattern, threatMoveFor(resolutionContext));
              const moveHit = markedIds.has(pattern.id);
              const foldedPhase = bossSecondPhaseNote(pattern, { chapterId: currentChapterId, enemyGroupId: battleState?.enemyGroupId ?? "", isBoss, pressurePercent });
              // r228 (rubric 33/34): the tag row (성공하면 이탈, 빠져나가기, boss weakness) was its own 28px line between the title and the chance line; it now rides in the chance line (same flex-wrap row), so a card with a tag is one row shorter wherever the line has room.
              const worstFailure = affordable && worstFailureId === pattern.id;
              // r275: a folded card has three numbers at most. At 80% injury or infection, or when this card can fill a gauge, it also writes both costs and the whole fatal chance.
              const reach = affordable ? gaugeReach(preview, stats) : null;
              const fatalEnds = Boolean(fatalLose?.details.some((detail) => detail.id === pattern.id && detail.ended));
              const exposed = affordable && (injuryPercent >= 80 || infectionPercent >= 80 || Boolean(reach) || fatalEnds);
              const gain = dangerous && !exposed ? null : recoveryDropLabel(recoveryAfter);
              // r290: five numbers at most on a face: chance, the stamina a success takes, two costs of a failure, the fatal chance. A card that heals gives up its second cost when it can also be fatal.
              const failureShown = key.top.slice(0, gain && key.fatalShown && !exposed ? 1 : 2);
              // r296: the heavy stamina loss takes a free place; with none left it takes the second one when that cost is the smaller number and not the noise.
              if (key.heavyStamina && !exposed && !failureShown.includes(key.heavyStamina)) {
                if (failureShown.length + 1 + (key.price > 0 ? 1 : 0) + (gain ? 1 : 0) + (key.fatalShown ? 1 : 0) < 5) failureShown.push(key.heavyStamina);
                else if (failureShown.length === 2 && !failureShown[1].startsWith("소음") && key.amount(failureShown[1]) < key.heavyStaminaGap) failureShown[1] = key.heavyStamina;
              }
              // r298 (r296 eval C): the base price goes on every result, the extra one on a success alone (「기력 −4」 stayed at 100 after a failure).
              const priceAlways = -(preview.failure.statDeltas.stamina ?? 0) === key.price && -(preview.partial.statDeltas.stamina ?? 0) === key.price;
              const staminaNote = key.price > 0 ? `${priceAlways ? "쓰면" : "성공 시"} 기력 −${key.price}${!key.stamina ? "" : key.left <= 0 ? " (바닥남)" : " (얼마 안 남음)"}` : null;
              const trait = affordable ? traitLabel({ ends: !escapeReach ? null : escapeReach === "성공하면 이탈" ? "sure" : "maybe", risky: dangerous || worstFailure, lightest: lightestFailureId === pattern.id, quiet: quiet > 0, heals: Boolean(recoveryAfter) }) : null;
              const cardTags = bossWeakness || opensWeakness ? (
                <span className="bp-card-tags">
                  {bossWeakness ? <small className="encounter-slip-tag encounter-boss-weakness" data-boss-weakness={pattern.bossProfile}>{bossWeakness}</small> : null}
                  {opensWeakness ? <small className="encounter-slip-tag encounter-boss-weakness bp-tag-observe">관찰 후 약점 노출</small> : null}
                </span>
              ) : null;
              return (
                <button key={`${pattern.id}-${patternRoll}-${index}`} type="button" className="tactical-frame encounter-action-card bp-card" data-affordable={affordable} data-bp-danger={dangerous || undefined} data-bp-move={moveHit ? threatMoveFor(resolutionContext) : undefined} data-encounter-slip={isSlipPast ? "true" : undefined} data-bp-chance={chancePct >= 55 ? "high" : chancePct >= 40 ? "mid" : "low"} onClick={() => handlePattern(pattern)} disabled={isProcessing || !affordable} aria-describedby={`bp-cost-${index}${fatalLoseLineText && affordable && cardFatalShown(preview) ? " encounter-fatal-lose" : ""}`} title={`실패 시 전체: ${outcomeCostLabel(preview.failure, maxThreatPressure, threatPressure)}\n부분 성공: ${outcomeCostLabel(preview.partial, maxThreatPressure, threatPressure)}`}>
                  <span className="bp-card-title">{dangerous ? <em className="encounter-action-icon" aria-hidden="true">!</em> : null}<span className="bp-card-name">{dangerous ? "위험 · " : ""}{pattern.label}</span>{moveHit ? <i className="bp-card-move">잘 듣는다</i> : null}{answersMove ? <span className="sr-only">{` (${moveNow.label} 대응, ${THREAT_MOVE_WORTH})`}</span> : null}<small className="bp-card-num" aria-hidden="true">[{index + 1}]</small></span>
                  {/* UI polish (gamer review 32/40): folded, a card is the chance and the costs that decide it. */}
                  <span className="bp-card-key">
                    {affordable ? (
                      <>
                        {/* r275: a success and what it gives, a failure and its heaviest cost, the card's character. The other numbers are in 「수치 펼치기」 and bp-cost-*. */}
                        <span className="bp-line"><b className="bp-chance">성공 {chancePct}%</b>{escapeReach ? <span className="bp-gain"> → {escapeReach.replace(/^성공하면 /u, "")}</span> : null}{gain ? <span className="bp-gain" data-bp-recovery-after="true"> · {gain}</span> : null}{staminaNote ? <span className="bp-card-price" data-bp-stamina-low={key.left}> · <span className="bp-keep">{staminaNote}</span></span> : null}</span>
                        <span className="bp-line bp-card-costs" data-bp-exposed={exposed || undefined} data-bp-more-costs={key.failure.length > failureShown.length ? key.failure.length - failureShown.length : undefined}>{failureShown.length ? <>실패하면 <strong>{failureShown.join(" · ")}</strong>{reach ? <strong data-bp-reach={reach}>{reach === "partial" ? " — 부분 성공이어도 기록 끝" : " — 기록 끝"}</strong> : null}</> : "실패 대가 적음"}</span>
                        {key.fatalShown || (exposed && key.fatal) || trait || cardTags ? <span className="bp-line bp-line-trait">{trait ? <em className="bp-trait" data-bp-trait={trait.tone}>{trait.text}</em> : null}{exposed && key.fatal ? <span className="bp-fatal">{key.fatal}</span> : key.fatalShown ? <span className="bp-fatal">치명 {key.fatalWorst}%</span> : null}{cardTags}</span> : null}
                        {foldedRepeat || foldedPhase ? <span className="bp-line bp-card-notes">
                          {foldedRepeat ? <small className="bp-card-repeat" data-bp-repeat={usedCount}>다시 쓰는 카드 · 효과가 줄었다</small> : null}
                          {foldedPhase ? <small className="bp-card-repeat bp-card-phase" data-bp-phase="true">{foldedPhase.split(" · ").slice(0, 2).join(" · ")}</small> : null}
                        </span> : null}
                      </>
                    ) : <><span className="bp-card-costs encounter-locked-need">{`기력 ${pattern.staminaCost} 필요 · 지금 ${Math.floor(stamina)}`}</span>{cardTags}</>}
                  </span>
                  <small className="encounter-preview-full bp-card-flavor">{pattern.preview}</small>
                  {/* r70 folded the card to its two run-ending costs; the full failure and partial costs stayed only in the
                      hover title, which touch and screen-reader players never get. They are read out here instead. */}
                  {/* r183 (rows 32/63): this sentence sat in the card as screen-reader-only text, which still counts in the card's innerText (about ten of the ~15 number tokens the scorecard counted per card at 375).
                      It is now a hidden node that the button names with aria-describedby: readers still get it, the visible card text is only what a sighted player sees. */}
                  <span id={`bp-cost-${index}`} hidden style={{ display: "none" }} data-bp-price={key.price > 0 ? key.price : undefined} data-bp-quiet={quiet > 0 ? quiet : undefined} className="sr-only">{`실패 시 전체: ${key.failure.join(" / ") || "없음"}${key.fatal ? ` / ${key.fatal}` : ""}. 부분 성공 ${partialChancePercent(preview.chance)}%: ${outcomeCostLabel(preview.partial, maxThreatPressure, threatPressure)}.${key.price > 0 ? ` ${priceAlways ? "쓰면" : "성공 시"} 기력 −${key.price}, 남음 ${key.left}.` : ""}${quiet > 0 ? ` 성공 시 소음 −${quiet}.` : ""}${recoveryAfter ? ` ${recoveryAfter}.` : ""}${partialRecovery ? ` ${partialRecovery}.` : ""}${foldedRepeat ? ` ${foldedRepeat}.` : ""}${foldedPhase ? ` ${foldedPhase}.` : ""}`}</span>
                  <span className="encounter-action-chip-row">
                    {chips.map((chip) => (
                      <span key={`${pattern.id}-${chip.label}`} className="encounter-action-chip">
                        <strong>{chip.label}</strong>{chip.value}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
            {recoveryUrgent ? null : recoveryCard}
          </div>
          {/* r270: the auto run, the numbers toggle and the first-fight note stand under the hand; above it is only the move to answer. While the auto run is on they come back over the hand (CSS order), so 「멈추기」 is at reach. */}
          <div className="encounter-buttons-head" data-auto-running={autoRun ? "true" : undefined}>
            {/* UI polish: one toggle folds every card; the label says what it will do, aria-expanded says the state. */}
            <span className="encounter-head-actions">
              <button type="button" className="encounter-detail-toggle encounter-auto-toggle" data-part1-auto-run={autoRun ? "on" : "off"} aria-pressed={autoRun} disabled={!autoRun && Boolean(autoStartBlockedBy())} title={autoRun ? "자동 진행을 멈추고 직접 고릅니다" : (autoStartBlockedBy() ?? "라운드마다 지금 손패에서 성공률이 가장 높은 카드를 대신 고릅니다(같으면 실패했을 때 잃는 게 작은 쪽). 기력 0이면 먼저 「숨 고르기」를 한 번 씁니다(압박이 늘 수 있습니다). 그 뒤에도 고를 카드가 없으면 숨 고르기 전에 멈춥니다. 다른 카드가 없으면 이미 읽은 관찰 카드를 다시 고릅니다. 실패 시 치명 5% 이상인 카드는 뒤로 미루고, 그런 카드뿐이면 그중 성공률이 가장 높은 카드를 고릅니다(보스 카드는 대개 여기에 듭니다). 치명 20% 이상인 카드나 물자를 쓰는 카드만 남으면 멈추고 직접 고르게 합니다. 부상이나 감염 위험이 80% 이상일 때, 또는 30라운드를 넘기기 전에도 멈춥니다.")} data-part1-auto-first={bossFirstFold ? "true" : undefined} aria-describedby={!autoRun ? "bp-auto-why" : undefined} onClick={toggleAutoRun}>{autoRun ? "자동 진행 멈추기" : bossFirstFold ? "자동 진행 첫 카드 뒤" : "이 교전 자동 진행"}</button>
              <button type="button" className="encounter-detail-toggle" data-part1-encounter-detail={detailMode} aria-expanded={detailMode === "full"} onClick={() => setDetailMode((mode) => (mode === "full" ? "compact" : "full"))}>{detailMode === "full" ? "수치 접기" : "수치 펼치기"}</button>
            </span>
          </div>
          {/* r296 (r295 eval C): when the auto run stops was only in the button's title. */}
          {!settlement && !autoRun && threatPressure > 0 ? <p id="bp-auto-why" className={bossFirstFold ? "encounter-head-note sr-only" : "encounter-head-note"} aria-hidden={bossFirstFold ? true : undefined} data-part1-auto-why={bossFirstFold ? "label" : "true"}>{isBoss && (!bossCardSeen || roundsPlayedRef.current === 0) ? "보스전 첫 카드는 직접 고릅니다. 자동 진행은 부상이나 감염 위험이 80% 이상이면 멈춥니다." : "자동 진행은 부상이나 감염 위험이 80% 이상이거나 고를 카드가 없으면 멈춥니다."}</p> : null}
          {battleNote && !settlement ? (
            <div className="encounter-head-note-fold" data-part1-battle-guide="true">
              <button type="button" className="encounter-head-note-toggle" aria-expanded={battleNoteOpen} aria-controls="encounter-battle-guide" onClick={() => setBattleNoteOpen((value) => !value)}>
                <span>첫 교전 안내 · 카드 읽는 법</span><span aria-hidden="true">{battleNoteOpen ? "접기 ▴" : "펼치기 ▾"}</span>
              </button>
              <ul id="encounter-battle-guide" className="encounter-head-note encounter-guide-list" hidden={!battleNoteOpen}>
                <li>「이탈」은 성공하면 교전이 끝나는 카드입니다. 「이탈 가능」은 압박이 0%까지 내려갈 때만 끝납니다.</li>
                <li>「잘 듣는다」는 위협의 다음 움직임에 맞는 카드입니다. 성공하면 압박이 더 줄고, 실패해도 부상과 감염이 적습니다. 성공률이 가장 높은 카드라는 표시는 아닙니다.</li>
                <li>「성공 시 기력 −N」은 성공했을 때, 「쓰면 기력 −N」은 어떤 결과든 빠지는 기력입니다. 0이 되면 탈진합니다.</li>
                <li>「치명 N%」는 실패했을 때 이 교전을 그대로 잃을 확률입니다. 부상이나 감염 위험이 100%가 되면 기록이 끝납니다.</li>
              </ul>
            </div>
          ) : null}
          {fatalLose ? (
            <div className="encounter-fatal-wrap" data-part1-fatal-wrap="true">
              <p className="encounter-fatal-lose" id="encounter-fatal-lose" data-part1-fatal-lose="true" data-part1-fatal-list={fatalListOpenRoll === patternRoll ? "all" : "worst"} data-part1-fatal-detail={JSON.stringify(fatalLose.details)}><span className="encounter-fatal-lose-head">{fatalLose.head}</span>{(fatalListOpenRoll === patternRoll ? fatalLose.allRows : fatalLose.rows).map((row) => <React.Fragment key={row}>{" "}<span className="encounter-fatal-lose-row">{row}</span></React.Fragment>)}</p>
              {fatalLose.allRows.length > 1 ? (
                <button type="button" className="encounter-fatal-more" aria-expanded={fatalListOpenRoll === patternRoll} aria-controls="encounter-fatal-lose" onClick={() => setFatalListOpenRoll((current) => (current === patternRoll ? null : patternRoll))}>
                  {fatalListOpenRoll === patternRoll ? "카드별 줄 접기 ▴" : "다른 카드 보기 ▾"}
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="battle-log encounter-log">
            <p className="panel-label">최근 흔적</p>
            <div className="battle-log-list scrollbar-hide" role="log" aria-live="polite" aria-relevant="additions" aria-label="전투 기록" tabIndex={0}>
              {recentLogs.map((log, index) => {
                const isWarning = /노출|실패|부상|오염|치명|전환|걸림/u.test(log);
                const isSuccess = /생존|통과|차단|우회|제압|거리 확보|응급|시선 유도/u.test(log);
                return <p key={`${log}-${index}`} className={isWarning ? "log-warning" : isSuccess ? "log-success" : undefined}>{log}</p>;
              })}
              <div ref={logEndRef} />
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
};
