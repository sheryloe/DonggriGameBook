import type { Choice, Effect, GameEvent, GameState } from "../types/game";
import { shouldApplyEffect } from "../engine/effectConditions";
import { routeAxisLabel, routeValueLabel, withDirectionParticle } from "./koreanLabels";

export type ChoiceEconomyChip = { label: string; value: string; tone: "gain" | "cost" | "time" | "axis"; /** Set on a chip that names a route's new value; the card reads label and value as one clause. */ route?: { key: string; before: unknown; after: unknown } };

const LABELS: Record<string, string> = { noise: "소음", injury: "부상", infection: "감염 위험", contamination: "오염", stamina: "기력", mental: "판단력", battery_charge: "배터리", filter_integrity: "필터", heat: "열", carry_weight: "적재 무게", "route.strain": "누적 부담", "route.current": "지나는 길", "route.truth": "진실 경로", "route.control": "통제 경로", "route.compassion": "구조 경로", "route.underworld": "거래 경로", "route.underworld_score": "거래 경로", "route.control_score": "통제 경로", "route.compassion_score": "구조 경로", "route.truth_score": "진실 경로", reserve_lane: "예비 통로", "trust.npc_yoon_haein": "윤해인 신뢰", "trust.npc_jung_noah": "정노아 신뢰", "trust.npc_seo_jinseo": "서진서 신뢰", "trust.npc_ahn_bogyeong": "안보경 신뢰", "trust.npc_ryu_seon": "류세온 신뢰", "trust.npc_han_somyeong": "한소명 신뢰", "trust.npc_kim_ara": "김아라 신뢰", "reputation.under_market": "지하시장 평판", "reputation.jamsil_lower": "잠실 아래층 평판", "reputation.jamsil_upper": "잠실 상층 평판", "reputation.munjeong_logistics": "문정 물류 평판", "reputation.pangyo_survivors": "판교 생존자 평판", "reputation.record_bureau": "기록국 평판" };
const BURDEN = new Set(["noise", "injury", "infection", "contamination", "heat", "route.strain", "carry_weight"]);

/** Speakers whose trust the game actually tracks (a meter for anyone else can never move). */
export function hasTrackedTrust(speakerId: string | null | undefined): boolean {
  return Boolean(speakerId && LABELS[`trust.${speakerId}`]);
}
type ChoiceEffectState = Pick<GameState, "stats" | "flags" | "inventory">;
const EMPTY_EFFECT_STATE: ChoiceEffectState = { stats: {}, flags: {}, inventory: [] };

export function resolveChoiceTimeCost(event: GameEvent, choice: Choice): number {
  if (String(event.event_type ?? "").toLowerCase() === "outcome") return 0;
  // WI-158: a cutscene with a single "continue" is not a decision; charging it an hour ate the
  // authored deadline slack (CH03 rescue rail had 0h left on the fastest route).
  if ((event.choices?.length ?? 0) === 1 && /_continue$/u.test(String(choice.choice_id ?? "")) && !(choice.effects ?? []).some((effect) => effect.op === "grant_loot_table")) return 0;
  const eventType = String(event.event_type ?? "").toLowerCase();
  const grantsLoot = [...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table");
  return grantsLoot || eventType.includes("loot") || eventType.includes("search") || eventType.includes("scavenge") ? 2 : 1;
}

function numericDelta(effect: Effect): number | null {
  const value = Number(effect.value ?? 0);
  if (!Number.isFinite(value) || value === 0) return null;
  if (effect.op === "sub_stat") return -Math.abs(value);
  if (["add_stat", "add_trust", "add_reputation"].includes(effect.op)) return value;
  return null;
}

export function resolveChoiceTargetLabel(target: string): string | null { return LABELS[target] ?? null; }

export function resolveChoiceEffectChips(
  choice: Choice,
  state: ChoiceEffectState = EMPTY_EFFECT_STATE,
  labelForItem: (target: string) => string | null = () => null,
  suppressRelationship = false,
): ChoiceEconomyChip[] {
  const chips: ChoiceEconomyChip[] = [];
  for (const effect of choice.effects ?? []) {
    if (!shouldApplyEffect(effect, state)) continue;
    // eventRunner skips add_trust/add_reputation on a repeat attempt of a repeatable event.
    if (suppressRelationship && (effect.op === "add_trust" || effect.op === "add_reputation")) continue;
    const target = String(effect.target ?? "").replace(/^(item|flag|loot):/u, "");
    // WI-159: an ending-axis overwrite (set_value/set_route on route.*) was invisible before the choice.
    if ((effect.op === "set_value" || effect.op === "set_route") && routeAxisLabel(target)) {
      const before = state.stats?.[target];
      const after = effect.value;
      if (before !== after) chips.push({ label: routeAxisLabel(target) ?? target, value: `${withDirectionParticle(`「${routeValueLabel(after)}」`)} 바뀐다`, tone: "axis", route: { key: target, before, after } });
      continue;
    }
    const itemLabel = effect.op === "remove_item" || effect.op === "grant_item" || effect.op === "grant_loot_table" ? labelForItem(target) : null;
    const label = resolveChoiceTargetLabel(target) ?? itemLabel;
    if (!label) continue;
    if (effect.op === "remove_item") { chips.push({ label, value: `-${Math.abs(Number(effect.value ?? 1))}`, tone: "cost" }); continue; }
    if (effect.op === "grant_item" || effect.op === "grant_loot_table") { chips.push({ label, value: `+${Math.abs(Number(effect.value ?? 1))}`, tone: "gain" }); continue; }
    const delta = numericDelta(effect);
    if (delta === null) continue;
    if (BURDEN.has(target) && delta < 0 && state.stats && target in state.stats && Number(state.stats[target] ?? 0) <= 0) continue;
    // Balance review 10: nothing in the game reads 적재 무게 (going over the bag only warns), so a computed chip for it
    // presented a cost with no effect; the choice's own written label still names it.
    if (target === "carry_weight") continue;
    const isCost = BURDEN.has(target) ? delta > 0 : delta < 0;
    chips.push({ label, value: `${delta > 0 ? "+" : ""}${delta}`, tone: isCost ? "cost" : "gain" });
    // eventRunner moves the 「감염 위험」 gauge by a quarter of any contamination change (rounded up); that gauge ends
    // the run, so the chip says so instead of letting it appear only in the receipt afterwards.
    if (target === "contamination" && delta !== 0) {
      const infection = Math.ceil(Math.abs(delta) * 0.25) * Math.sign(delta);
      chips.push({ label: "감염 위험", value: `${infection > 0 ? "+" : ""}${infection}`, tone: infection > 0 ? "cost" : "gain" });
    }
  }
  return chips;
}

export function resolveChoiceEconomyChips(
  event: GameEvent,
  choice: Choice,
  state: ChoiceEffectState = EMPTY_EFFECT_STATE,
  labelForTarget?: (target: string) => string | null,
  repeatAttempt = false,
): ChoiceEconomyChip[] {
  // A combat choice opens an encounter: its time is the encounter's hour and its effects apply only on a win (eventRunner).
  const combat = (Boolean(event.combat) || event.event_type === "BATTLE" || event.event_type === "boss") && choice.resolution_mode !== "bypass";
  if (combat) {
    const effectChips = resolveChoiceEffectChips(choice, state, labelForTarget, repeatAttempt);
    return [
      { label: "시간", value: "교전 +1시간", tone: "time" },
      ...(effectChips.length > 0 ? [{ label: "교전", value: "승리 시 적용", tone: "axis" as const }] : []),
      ...effectChips,
    ];
  }
  const hours = resolveChoiceTimeCost(event, choice);
  return [{ label: "시간", value: hours === 0 ? "소모 없음" : `+${hours}시간`, tone: "time" }, ...resolveChoiceEffectChips(choice, state, labelForTarget, repeatAttempt)];
}
