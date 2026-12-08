// r229 (USER-20261202-P1-R229-BOSS-DEFEAT-TRUTH, rubric 22/23): 「정산 표시 합 = 실제 상태 변화」 over every combat event of CH01~CH05, both ways out of the fight, many seeded stat starts.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_settlement_r229.ts [seedsPerCase=40] [outJson]
// It drives the REAL store and eventRunner (same fixture as scripts/test-part1-combat-choice-contract.ts): the battle is started the way the game starts it (event, then the choice that opens the fight),
// the rounds are replaced by seeded stat changes (injury/infection/contamination/noise/stamina move the way card exposures move them, some start near the 100 caps), then
//   - the settlement the screen would show is computed with the SAME function BattleScreen calls (encounterSettlement + settlementAfterEffects),
//   - and for comparison the r228 settlement (ceil(now - start), no event effects),
//   - eventRunner.finishBattle(success) runs for real and the stat change the HUD shows is read from the store.
// A mismatch is a displayed stat total (부상·감염 위험·소음·기력) that is not the real change, or an event-effect 오염 part that is not the real 오염 change after the rounds.
import fs from "node:fs";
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
const { encounterSettlement, settlementAfterEffects, effectStatDeltas } = await import("../../../apps/part1/src/utils/encounterResolver");
const { shouldApplyEffect } = await import("../../../apps/part1/src/engine/effectConditions");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((c) => contentLoader.ensureChapter(c)));

const SEEDS = Number(process.argv[2] ?? 40);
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
    if (event.combat || event.event_type === "BATTLE" || event.event_type === "boss") combat.push({ chapterId, event, isBoss: /BOSS/u.test(event.event_id) });
  }
}

type Tally = { cases: number; mismatchNew: number; mismatchOld: number; hudMismatchNew: number; contaminationMismatch: number; afterLineCases: number; mismatchFields: Record<string, number>; mismatchFieldsOld: Record<string, number>; samples: any[] };
const tally = (): Tally => ({ cases: 0, mismatchNew: 0, mismatchOld: 0, hudMismatchNew: 0, contaminationMismatch: 0, afterLineCases: 0, mismatchFields: {}, mismatchFieldsOld: {}, samples: [] });
const groups: Record<string, Tally> = {};
const group = (k: string) => (groups[k] ??= tally());

function resetFor(chapterId: string, event: Ev) {
  const stats = { ...baseStats, injury: int(0, 96), infection: int(0, 96), contamination: int(0, 70), noise: int(0, 150), stamina: int(0, 100) };
  useGameStore.setState({ currentChapterId: chapterId, currentNodeId: event.node_id, currentEventId: null, currentScreenId: "CHAPTER_MAP", stats, flags: {}, inventory: [], visitedNodes: [], completedEvents: [], battleState: null, failureState: null, pendingTravel: null, pendingDeadlineEvent: null, failedQuestIds: [], survivalLog: [] } as never);
}
const fightKeys = (s: Record<string, unknown>) => ({ injury: Number(s.injury ?? 0), infection: Number(s.infection ?? 0), contamination: Number(s.contamination ?? 0), noise: Number(s.noise ?? 0), stamina: Number(s.stamina ?? 0) });

let skipped = 0;
for (const { chapterId, event, isBoss } of combat) {
  const choiceIds: Array<string | null> = (event.choices?.length ?? 0) > 0 ? (event.choices as Ev[]).filter((c) => c.resolution_mode !== "bypass").map((c) => c.choice_id as string) : [null];
  for (const choiceId of choiceIds) {
    for (const success of [true, false]) {
      for (let k = 0; k < SEEDS; k += 1) {
        seed(1000 + k * 7 + (success ? 1 : 0));
        resetFor(chapterId, event);
        eventRunner.triggerEvent(event.event_id);
        if (choiceId) {
          if (useGameStore.getState().currentScreenId !== "EVENT") { skipped += 1; continue; }
          const choice = event.choices.find((c: Ev) => c.choice_id === choiceId);
          eventRunner.selectChoice(choice);
        }
        const opened = useGameStore.getState();
        if (opened.currentScreenId !== "BATTLE" || !opened.battleState?.active) { skipped += 1; continue; }
        const s0 = fightKeys(opened.stats);
        const start = { injury: s0.injury, infection: s0.infection, noise: s0.noise, stamina: s0.stamina };
        // The rounds: exposures move injury/infection (contamination with infection), noise, stamina, the way card exposures do (never past 99 on the two run-ending gauges: a fatal roll comes first in the game).
        const store = useGameStore.getState();
        const rounds = int(1, 5);
        for (let r = 0; r < rounds; r += 1) {
          const cur = fightKeys(useGameStore.getState().stats);
          const dInj = Math.min(99 - cur.injury, rnd() < 0.7 ? int(0, 12) : 0);
          const dInf = Math.min(99 - cur.infection, rnd() < 0.5 ? int(0, 6) : 0);
          if (dInj > 0) store.updateStat("injury", dInj);
          if (dInf > 0) { store.updateStat("infection", dInf); store.updateStat("contamination", dInf); }
          if (rnd() < 0.6) store.updateStat("noise", int(0, 9));
          store.updateStat("stamina", -int(0, 12));
        }
        const now = fightKeys(useGameStore.getState().stats);
        const battle = useGameStore.getState().battleState!;
        const stateNow = useGameStore.getState().stats;
        const shown = encounterSettlement({
          success,
          start,
          now,
          limits: { maxInjury: Number(stateNow.maxInjury ?? 100), maxInfection: Number(stateNow.maxInfection ?? 100), maxNoise: Number(stateNow.maxNoise ?? 200), maxStamina: Number(stateNow.maxStamina ?? 100) },
          afterEffects: settlementAfterEffects(success, event, battle.pendingChoiceEffects),
          applies: (effect) => shouldApplyEffect(effect as never, useGameStore.getState()),
        });
        const shownVal = (label: string) => shown.rows.find((row) => row.label === label)?.value ?? 0;
        const oldVal = (key: "injury" | "infection" | "noise" | "stamina") => Math.ceil(now[key] - start[key]);
        eventRunner.finishBattle(success);
        const afterState = useGameStore.getState();
        // finishBattle ends by routing to the next scene, whose on_enter_effects are that scene's own cost (not the fight's): take them out of the real change before comparing.
        const nextEvent = afterState.currentEventId && afterState.currentEventId !== event.event_id ? (contentLoader.getChapter(afterState.currentChapterId ?? "")?.events as Ev[]).find((entry) => entry.event_id === afterState.currentEventId) : undefined;
        const finRaw = fightKeys(afterState.stats);
        const entry = nextEvent ? effectStatDeltas(nextEvent.on_enter_effects ?? [], finRaw, { maxInjury: 1e9, maxInfection: 1e9, maxNoise: 1e9, maxStamina: 1e9 }, () => true) : { injury: 0, infection: 0, noise: 0, stamina: 0, contamination: 0 };
        const fin = { injury: finRaw.injury - entry.injury, infection: finRaw.infection - entry.infection, contamination: finRaw.contamination - entry.contamination, noise: finRaw.noise - entry.noise, stamina: finRaw.stamina - entry.stamina };
        const real = { 부상: Math.ceil(fin.injury - start.injury), "감염 위험": Math.ceil(fin.infection - start.infection), 소음: Math.ceil(fin.noise - start.noise), 기력: Math.ceil(fin.stamina - start.stamina) };
        const hud = { 부상: Math.ceil(fin.injury) - Math.ceil(start.injury), "감염 위험": Math.ceil(fin.infection) - Math.ceil(start.infection), 소음: Math.ceil(fin.noise) - Math.ceil(start.noise), 기력: Math.ceil(fin.stamina) - Math.ceil(start.stamina) };
        const oldShown = { 부상: oldVal("injury"), "감염 위험": oldVal("infection"), 소음: oldVal("noise"), 기력: oldVal("stamina") };
        const label = `${isBoss ? "boss" : "ordinary"}/${success ? "escape" : "defeat"}`;
        const g = group(label); const all = group("ALL");
        for (const target of [g, all]) {
          target.cases += 1;
          let bad = false, badOld = false, badHud = false;
          for (const key of ["부상", "감염 위험", "소음", "기력"] as const) {
            if (shownVal(key) !== real[key]) { bad = true; target.mismatchFields[key] = (target.mismatchFields[key] ?? 0) + 1; }
            if (shownVal(key) !== hud[key]) badHud = true;
            if (oldShown[key] !== real[key]) { badOld = true; target.mismatchFieldsOld[key] = (target.mismatchFieldsOld[key] ?? 0) + 1; }
          }
          const afterContamination = shown.afterRows.find((row) => row.label === "오염")?.value ?? 0;
          const realContamination = Math.ceil(fin.contamination - now.contamination);
          if (afterContamination !== realContamination) { target.contaminationMismatch += 1; bad = true; }
          if (shown.afterRows.length > 0) target.afterLineCases += 1;
          if (bad) target.mismatchNew += 1;
          if (badOld) target.mismatchOld += 1;
          if (badHud) target.hudMismatchNew += 1;
          if ((bad || badHud) && target === all && target.samples.length < 8) target.samples.push({ event: event.event_id, choiceId, success, start, now, fin, shown: shown.rows, after: shown.afterRows, real, hud });
        }
      }
    }
  }
}

const result = { events: combat.length, seedsPerCase: SEEDS, skipped, groups };
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
for (const [name, t] of Object.entries(groups)) {
  console.log(`${name.padEnd(18)} cases=${String(t.cases).padStart(5)}  r229 표시≠실제 ${String(t.mismatchNew).padStart(4)}  (HUD 올림 기준 ${t.hudMismatchNew}, 오염 ${t.contaminationMismatch})   r228 표시≠실제 ${String(t.mismatchOld).padStart(4)}  event-line cases=${t.afterLineCases}`);
}
console.log(`skipped=${skipped} events=${combat.length}`);
if (groups.ALL?.samples.length) console.log(JSON.stringify(groups.ALL.samples.slice(0, 3)));
