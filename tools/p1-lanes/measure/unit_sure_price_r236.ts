// (header: same real-store fixture as unit_fatal_line_r235.ts)
// r253: kept as the r236 face = rule = real check under the current rule (r237 stamina taper, r239 curve); the hand floor is covered by unit_sure_price_r237.ts / r239.ts.
import { installPart1ContentFetchFixture } from "../../../scripts/lib/part1ContentFetchFixture";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k), clear: () => memory.clear(), key: (i: number) => [...memory.keys()][i] ?? null, get length() { return memory.size; } },
});
installPart1ContentFetchFixture();

const { contentLoader } = await import("../../../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../../../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../../../apps/part1/src/engine/eventRunner");
const R = await import("../../../apps/part1/src/utils/encounterResolver");
const { ENCOUNTER_PATTERNS } = await import("../../../apps/part1/src/utils/encounterPatterns");
const { shouldApplyEffect } = await import("../../../apps/part1/src/engine/effectConditions");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((c) => contentLoader.ensureChapter(c)));
// r236 (USER-20261204-P1-R236-EVENT-CARDS-BATTLE-RULES, rubric 17/23): 「카드 앞면의 성공해도 기력 −N = 실제로 깎인 기력」 over every combat event of CH01~CH05, every card kind, seeded stat starts / pressures / used cards / noise,
// with the REAL store (updateStat in the order BattleScreen.applyResolution writes them, store clamps). Per trial and card:
//   face price   = the number the card face / chip / describedby text carries: max(0, round(-(preview.success.statDeltas.stamina) - card.staminaCost))  (BattleScreen.keyCostLine / successPriceLabel)
//   rule price   = encounterResolver.surePricePoints(card, chance)
//   real price   = (stamina before - stamina after the real success) - card's own cost, with the store's 0 clamp taken out (min(stamina, cost + price))
// plus: a partial or failure result never carries the price; a medical card never pays it; the resolver's success statDeltas and the preview's agree; the price never exceeds SURE_PRICE_CAP.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_sure_price_r236.ts [seedsPerCase=8] [outJson]
const SEEDS = Number(process.argv[2] ?? 8);
const OUT = process.argv[3] ?? "";
let rng = 1;
const seed = (n: number) => { rng = n >>> 0; };
const rnd = () => { rng = (rng + 0x6d2b79f5) | 0; let t = Math.imul(rng ^ (rng >>> 15), 1 | rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (lo: number, hi: number) => lo + Math.floor(rnd() * (hi - lo + 1));
const baseStats = { ...useGameStore.getState().stats };
type Ev = any;
const combat: Array<{ chapterId: string; event: Ev; isBoss: boolean }> = [];
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  for (const event of contentLoader.getChapter(chapterId)!.events as Ev[]) {
    if (event.combat) combat.push({ chapterId, event, isBoss: /BOSS/u.test(event.event_id) });
  }
}
let trials = 0; let cardsChecked = 0; let priced = 0; let faceVsRule = 0; let faceVsReal = 0; let partialFailurePriced = 0; let medicalPriced = 0; let previewVsApplied = 0; let overCap = 0; let clampCases = 0; let taperOutOfRange = 0; let taperLowered = 0;
const samples: unknown[] = [];
const byChance: Record<string, number> = {};
for (const { chapterId, event, isBoss } of combat) {
  for (let k = 0; k < SEEDS; k += 1) {
    seed(9000 + k * 31 + (isBoss ? 5 : 0));
    const stamina = [100, 70, 35, 12, 3, 0][k % 6] ?? int(0, 100);
    const stats = { ...baseStats, injury: int(0, 60), infection: int(0, 40), contamination: int(0, 40), noise: int(0, 160), stamina };
    const used: Record<string, number> = {};
    for (let u = 0; u < k % 4; u += 1) { const p = ENCOUNTER_PATTERNS[int(0, ENCOUNTER_PATTERNS.length - 1)]; used[p.id] = (used[p.id] ?? 0) + 1; }
    const loadout = { ...R.survivalLoadoutBonus([], () => undefined), armorReduction: k % 3 === 0 ? 2 : 0, utilityChance: k % 2 ? 0.08 : 0, weaponChance: k % 5 === 0 ? 0.1 : 0 };
    const ctx = { chapterId, enemyGroupId: `${event.combat.encounter_table_id}`, isBoss, isHumanThreat: false, observedBonus: k % 2 ? R.OBSERVED_CHANCE_BONUS : 0, noise: stats.noise, pressurePercent: [100, 70, 40, 15][k % 4], injury: stats.injury, infection: stats.infection, loadout, stamina, usedPatterns: used };
    trials += 1;
    for (const pattern of ENCOUNTER_PATTERNS) {
      if (!R.canAffordEncounterPattern(pattern, stamina)) continue;
      cardsChecked += 1;
      const preview = R.previewEncounterPattern(pattern, ctx);
      const facePrice = Math.max(0, Math.round(-(preview.success.statDeltas.stamina ?? 0) - pattern.staminaCost));
      // r253 (regression repair): since r237 the card face carries the stamina taper (a worn-down body is not charged on top, SURE_PRICE_TAPER_FULL..NONE), so the rule is measured with the same stamina the context carries;
      // this fixture has no hand floor (sureFloor undefined = the fixed line). The old two-argument call (no taper) is kept as the flat price: the face may be lower than it only below SURE_PRICE_TAPER_FULL, and never higher.
      const rulePrice = R.surePricePoints(pattern, preview.chance, undefined, stamina);
      const flatPrice = R.surePricePoints(pattern, preview.chance);
      if (facePrice > flatPrice || (facePrice < flatPrice && stamina >= R.SURE_PRICE_TAPER_FULL)) { taperOutOfRange += 1; if (samples.length < 6) samples.push({ kind: "taper-out-of-range", id: pattern.id, stamina, facePrice, flatPrice }); }
      if (facePrice < flatPrice) taperLowered += 1;
      if (facePrice !== rulePrice) { faceVsRule += 1; if (samples.length < 6) samples.push({ kind: "face!=rule", id: pattern.id, facePrice, rulePrice }); }
      if (facePrice > R.SURE_PRICE_CAP) overCap += 1;
      if (pattern.tags.includes("medical") && facePrice > 0) medicalPriced += 1;
      if (facePrice > 0) { priced += 1; const bucket = String(Math.floor(preview.chance * 10) * 10); byChance[bucket] = (byChance[bucket] ?? 0) + 1; }
      // partial / failure never carry the price: their stamina delta is the card's own cost plus its exposure (never more than the success delta's price part)
      for (const outcome of ["partial", "failure"] as const) {
        const o = preview[outcome]; const own = -(o.statDeltas.stamina ?? 0) - pattern.staminaCost - Math.max(0, -(o.exposureStatDeltas.stamina ?? 0));
        if (Math.round(own) !== 0) { partialFailurePriced += 1; if (samples.length < 6) samples.push({ kind: "outcome-priced", id: pattern.id, outcome, own }); }
      }
      // resolver vs preview for the success branch
      const resolved = R.resolveEncounterPattern(pattern, ctx, { outcome: 0, relief: 0, fatal: 1 }, "success");
      if (JSON.stringify(resolved.statDeltas) !== JSON.stringify(preview.success.statDeltas)) previewVsApplied += 1;
      // the real store: reset, then the real updateStat calls
      useGameStore.setState({ stats: { ...stats } });
      const before = Number(useGameStore.getState().stats.stamina ?? 0);
      const store = useGameStore.getState();
      for (const [key, delta] of Object.entries(resolved.statDeltas)) {
        if (!delta) continue;
        if ((key === "injury" || key === "infection") && delta > 0) store.updateStat(key, delta, { sourceType: "combat_exposure", riskSignal: "test", chapterId, nodeId: null, eventId: event.event_id, choiceId: null, patternId: pattern.id } as never);
        else store.updateStat(key, delta);
      }
      const after = Number(useGameStore.getState().stats.stamina ?? 0);
      const realSpent = before - after;
      const expected = Math.min(before, pattern.staminaCost + facePrice);
      if (before < pattern.staminaCost + facePrice) clampCases += 1;
      if (Math.abs(realSpent - expected) > 1e-9) { faceVsReal += 1; if (samples.length < 6) samples.push({ kind: "face!=real", id: pattern.id, before, after, realSpent, expected, facePrice }); }
    }
  }
}
const result = { trials, cardsChecked, cardsWithPrice: priced, faceVsRuleMismatch: faceVsRule, faceVsRealMismatch: faceVsReal, partialOrFailurePriced: partialFailurePriced, medicalPriced, previewVsAppliedMismatch: previewVsApplied, overCap, clampCases, taperOutOfRange, taperLoweredCards: taperLowered, pricedByChanceBucket: byChance, samples };
console.log(JSON.stringify(result, null, 1));
if (OUT) (await import("node:fs")).writeFileSync(OUT, JSON.stringify(result, null, 1));
const bad = faceVsRule + faceVsReal + partialFailurePriced + medicalPriced + previewVsApplied + overCap + taperOutOfRange;
console.log(bad === 0 ? "[sure-price] PASS face = rule = real, outcomes other than success carry no price" : `[sure-price] FAIL ${bad}`);
process.exit(bad === 0 ? 0 : 1);
