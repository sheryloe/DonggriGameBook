// r239 (copy of unit_fatal_line_r237.ts): the head is 「치명이 나오면 이 조우를 잃습니다 · 카드 대가 + 패배 효과(…)」 / 「… 패배 효과 없음, 카드 대가만」 and the compact row ends 「(가장 나쁜 카드)」 or 「(가장 나쁜 카드 · 기록이 끝나는 카드 N장)」; only the two parsing patterns changed.
// r237 (copy of unit_fatal_line_r236.ts): the hand's sure-price floor is in the context (as BattleScreen builds it); also checks that fatalLoseLine's allRows (the list behind 「다른 카드 보기」) equals the full per-card list.
// r236 (copy of unit_fatal_line_r235.ts): adds the compact one-row line of the first fights (fatalLoseLine compact:true): the row's card is the worst one of the hand and its numbers equal the real ones (compact tally), and the head now names the 감염 위험 share of the 오염 part.
// r235 (USER-20261203-P1-R235-FATAL-LINE-TRUTH, rubric 22/23): 「치명 줄 표시 = 치명이 난 뒤의 실제 상태」 over every combat event of CH01~CH05 (5 bosses + ordinary fights), every card kind, both outcomes that can go fatal, seeded stat starts.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_fatal_line_r235.ts [seedsPerCase=6] [outJson]
// It drives the REAL store and eventRunner (same fixture as unit_settlement_r229.ts). For each trial the fight is opened the way the game opens it, the card is resolved with resolveEncounterPattern (fatal roll forced to land),
// its statDeltas go through gameStore.updateStat in the order BattleScreen.applyResolution writes them, and when the record has not ended yet eventRunner.finishBattle(false) runs for real. The real injury / infection (and 「기록 끝」)
// are read from the store and compared with
//   - NEW: the number the line shows (BattleScreen's fatalLoseLine text, parsed back from the sentence; and the details behind it),
//   - R234: the old arithmetic (current gauges + the event's defeat effects only), for the before/after count.
// A mismatch is a displayed gauge (ceil of the real value, the way the HUD rounds) or a missing/extra 「기록이 끝납니다」.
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
const R = await import("../../../apps/part1/src/utils/encounterResolver");
const { ENCOUNTER_PATTERNS } = await import("../../../apps/part1/src/utils/encounterPatterns");
const { shouldApplyEffect } = await import("../../../apps/part1/src/engine/effectConditions");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((c) => contentLoader.ensureChapter(c)));

const SEEDS = Number(process.argv[2] ?? 6);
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

function resetFor(chapterId: string, event: Ev) {
  // two thirds of the starts sit close to the caps (where the sum reaches 100 and the line must warn), the rest spread over the whole range
  const high = rnd() < 0.66;
  const stats = { ...baseStats, injury: high ? int(55, 99) : int(0, 96), infection: high ? int(50, 99) : int(0, 96), contamination: int(0, 70), noise: int(0, 200), stamina: int(0, 100) };
  useGameStore.setState({ currentChapterId: chapterId, currentNodeId: event.node_id, currentEventId: null, currentScreenId: "CHAPTER_MAP", stats, flags: {}, inventory: [], visitedNodes: [], completedEvents: [], battleState: null, failureState: null, pendingTravel: null, pendingDeadlineEvent: null, failedQuestIds: [], survivalLog: [] } as never);
}
const gauges = (s: Record<string, unknown>) => ({ injury: Number(s.injury ?? 0), infection: Number(s.infection ?? 0), noise: Number(s.noise ?? 0), stamina: Number(s.stamina ?? 0), contamination: Number(s.contamination ?? 0) });
const limitsOf = (s: Record<string, unknown>) => ({ maxInjury: Number(s.maxInjury ?? 100), maxInfection: Number(s.maxInfection ?? 100), maxNoise: Number(s.maxNoise ?? 200), maxStamina: Number(s.maxStamina ?? 100) });

/** Opens the fight (same calls as the real game). Returns false when the event does not open a fight for this stat start. */
function openFight(chapterId: string, event: Ev, choiceId: string | null): boolean {
  resetFor(chapterId, event);
  eventRunner.triggerEvent(event.event_id);
  if (choiceId) {
    if (useGameStore.getState().currentScreenId !== "EVENT") return false;
    eventRunner.selectChoice(event.choices.find((c: Ev) => c.choice_id === choiceId));
  }
  const opened = useGameStore.getState();
  return opened.currentScreenId === "BATTLE" && Boolean(opened.battleState?.active);
}

function contextFor(isBoss: boolean, armor: number, observed: boolean, pressurePercent: number) {
  const s = useGameStore.getState();
  const g = gauges(s.stats);
  const loadout = { ...R.survivalLoadoutBonus([], () => undefined), armorReduction: armor };
  return {
    chapterId: s.currentChapterId, enemyGroupId: s.battleState?.enemyGroupId ?? "", isBoss, isHumanThreat: s.battleState?.encounterKind === "human",
    observedBonus: observed ? R.OBSERVED_CHANCE_BONUS : 0, noise: g.noise, pressurePercent, injury: g.injury, infection: g.infection, loadout, stamina: g.stamina, usedPatterns: {} as Record<string, number>,
  };
}

/** What BattleScreen.applyResolution writes, then (when the record has not ended) what finishBattle(false) adds. Returns the real gauges and whether the record ended. */
function applyForReal(event: Ev, resolution: ReturnType<typeof R.resolveEncounterPattern>, patternId: string) {
  const store = useGameStore.getState();
  for (const [key, delta] of Object.entries(resolution.statDeltas)) {
    if (!delta) continue;
    if ((key === "injury" || key === "infection") && delta > 0) store.updateStat(key, delta, { sourceType: "combat_exposure", riskSignal: "test", chapterId: useGameStore.getState().currentChapterId, nodeId: null, eventId: event.event_id, choiceId: null, patternId } as never);
    else store.updateStat(key, delta);
  }
  const afterCard = gauges(useGameStore.getState().stats);
  const endedByCard = useGameStore.getState().currentScreenId === "FAILURE";
  if (!endedByCard) eventRunner.finishBattle(false);
  const afterState = useGameStore.getState();
  const nextEvent = afterState.currentEventId && afterState.currentEventId !== event.event_id ? (contentLoader.getChapter(afterState.currentChapterId ?? "")?.events as Ev[]).find((entry) => entry.event_id === afterState.currentEventId) : undefined;
  const finRaw = gauges(afterState.stats);
  // the scene the fight routes to has its own on_enter cost (not the fight's): take it out, as unit_settlement_r229.ts does
  const entry = nextEvent ? R.effectStatDeltas(nextEvent.on_enter_effects ?? [], finRaw, { maxInjury: 1e9, maxInfection: 1e9, maxNoise: 1e9, maxStamina: 1e9 }, () => true) : { injury: 0, infection: 0, noise: 0, stamina: 0, contamination: 0 };
  const fin = { injury: finRaw.injury - entry.injury, infection: finRaw.infection - entry.infection };
  const max = limitsOf(afterState.stats);
  const ended = endedByCard || afterState.currentScreenId === "FAILURE" || fin.injury >= max.maxInjury || fin.infection >= max.maxInfection;
  return { afterCard, fin, ended };
}

/** Pulls 「부상 a→b% · 감염 위험 p→q%[ · 기록이 끝납니다]」 (where the record ends only the gauge that reached its maximum) out of the sentence for one card; `partial` reads the 「(부분 성공 뒤 치명이면 …)」 part. */
function parseLine(text: string, label: string, which: "failure" | "partial") {
  const body = text.split(" / ").map((segment, index) => (index === 0 ? segment.replace(/^.*?(패배 효과\([^)]*\)|카드 대가만) /u, "") : segment));
  for (const segment of body) {
    const head = segment.match(/^((?:「[^」]+」·?)+) /u);
    if (!head || !head[1].split("·").includes(`「${label}」`)) continue;
    const rest = segment.slice(head[0].length);
    const piece = which === "partial" ? (rest.match(/\(부분이면 (.*)\)$/u)?.[1] ?? rest) : rest.replace(/ \(부분이면 .*\)$/u, "");
    const nf = which === "partial" && rest.match(/\(부분이면 /u) !== null; // the partial piece carries no starting numbers
    const inj = piece.match(nf ? /부상 ()(\d+)%/u : /부상 (\d+)→(\d+)%/u); const inf = piece.match(nf ? /감염 위험 ()(\d+)%/u : /감염 위험 (\d+)→(\d+)%/u);
    return { injuryFrom: inj && inj[1] !== "" ? Number(inj[1]) : null, injury: inj ? Number(inj[2]) : null, infectionFrom: inf && inf[1] !== "" ? Number(inf[1]) : null, infection: inf ? Number(inf[2]) : null, ended: /기록이 끝납니다/u.test(piece) };
  }
  return null;
}

type Tally = { partialChecked: number; partialOwnNumbers: number; trials: number; shownCards: number; mismatchNew: number; mismatchOld: number; mismatchOldShown: number; calcMismatch: number; endedReal: number; endedShown: number; endedMissedOld: number; cardOnlyMismatch: number; fields: Record<string, number>; fieldsOld: Record<string, number>; samples: unknown[] };
const mk = (): Tally => ({ partialChecked: 0, partialOwnNumbers: 0, trials: 0, shownCards: 0, mismatchNew: 0, mismatchOld: 0, mismatchOldShown: 0, calcMismatch: 0, endedReal: 0, endedShown: 0, endedMissedOld: 0, cardOnlyMismatch: 0, fields: {}, fieldsOld: {}, samples: [] });
const groups: Record<string, Tally> = {};
const group = (k: string) => (groups[k] ??= mk());

let allRowsMismatch = 0; let skipped = 0; let compactHands = 0; let compactNotWorst = 0; let compactChecked = 0; let compactMismatch = 0; const compactSamples: unknown[] = []; let countChecked = 0; let countMismatch = 0; let countShown = 0; const countSamples: unknown[] = [];
for (const { chapterId, event, isBoss } of combat) {
  const choiceIds: Array<string | null> = (event.choices?.length ?? 0) > 0 ? (event.choices as Ev[]).filter((c) => c.resolution_mode !== "bypass").map((c) => c.choice_id as string) : [null];
  for (const choiceId of choiceIds) {
    for (let k = 0; k < SEEDS; k += 1) {
      const base = 5000 + k * 13 + (isBoss ? 7 : 0);
      const armor = k % 3 === 0 ? 2 : 0;
      const observed = k % 2 === 1;
      const pressurePercent = [100, 70, 40, 15][k % 4];
      seed(base);
      if (!openFight(chapterId, event, choiceId)) { skipped += 1; continue; }
      const s = useGameStore.getState();
      const from = { ...gauges(s.stats) };
      const limits = limitsOf(s.stats);
      const ctx = contextFor(isBoss, armor, observed, pressurePercent);
      const afterEffects = R.settlementAfterEffects(false, event, s.battleState?.pendingChoiceEffects);
      const applies = (effect: unknown) => shouldApplyEffect(effect as never, useGameStore.getState());
      // the hand as the screen draws it (real picker), plus every card kind one by one for the calculation check
      const hand = R.orderOfferedPatterns(R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(chapterId, "default", observed, ctx.loadout, `${chapterId} ${s.currentNodeId ?? ""} ${event.event_id} ${s.battleState?.enemyGroupId ?? ""}`.toLowerCase(), ctx.injury, ctx.infection, false), ctx.stamina), {});
      (ctx as any).sureFloor = R.handSureFloor(hand, ctx as any); // r237: the price is measured from the hand's lowest-odds card, as the screen builds the context
      const handLine = R.fatalLoseLine({ cards: hand.filter((p) => R.canAffordEncounterPattern(p, ctx.stamina)).map((p) => ({ id: p.id, label: p.label, preview: R.previewEncounterPattern(p, ctx) })), from, limits, afterEffects, applies });
      const handLineCompact = R.fatalLoseLine({ cards: hand.filter((p) => R.canAffordEncounterPattern(p, ctx.stamina)).map((p) => ({ id: p.id, label: p.label, preview: R.previewEncounterPattern(p, ctx) })), from, limits, afterEffects, applies, compact: true });
      if (handLine && handLineCompact) {
        compactHands += 1;
        if (JSON.stringify(handLineCompact.allRows) !== JSON.stringify(handLine.rows)) allRowsMismatch += 1; // r237: the list behind 「다른 카드 보기」 is the full per-card list
        const scoreOf = (d: { total: { injury: number; infection: number }; ended: boolean }) => (d.ended ? 1000 : 0) + d.total.injury + d.total.infection;
        const maxScore = Math.max(...handLine.details.map(scoreOf));
        const named = handLineCompact.rows[0].match(/^(?:가장 나쁜 카드 )?「([^」]+)」/u)?.[1] ?? ""; // r243: the label stands in front of the name (「가장 나쁜 카드 「…」 …[ · 기록이 끝나는 카드 N장]」), one bracket at most
        const namedScore = Math.max(-1, ...handLine.details.filter((d) => d.label === named).map(scoreOf));
        const suffixed = /^가장 나쁜 카드 「/u.test(handLineCompact.rows[0]);
        if (handLineCompact.rows.length !== 1 || (suffixed && namedScore < maxScore - 1e-9)) { compactNotWorst += 1; if (compactSamples.length < 4) compactSamples.push({ event: event.event_id, text: handLineCompact.text, maxScore, namedScore }); }
        if (handLine.rows.length === 1 && handLineCompact.rows[0].replace(/^가장 나쁜 카드 /u, "").replace(/ · 기록이 끝나는 카드 \d+장$/u, "") !== handLine.rows[0]) compactNotWorst += 1;
      }
      const oldEffects = R.effectStatDeltas(afterEffects, from, limits, applies);
      const label = isBoss ? "boss" : "ordinary";
      const realEndIds = new Set<string>(); // r239: cards of this hand that show 「치명 N%」 and whose fatal roll really ends the record (failure or partial)
      for (const pattern of ENCOUNTER_PATTERNS) {
        if (!R.canAffordEncounterPattern(pattern, ctx.stamina)) continue;
        const preview = R.previewEncounterPattern(pattern, ctx);
        for (const outcome of ["failure", "partial"] as const) {
          if (!(preview[outcome].fatalChance > 0)) continue;
          // fresh fight with the same starting numbers
          seed(base);
          if (!openFight(chapterId, event, choiceId)) { skipped += 1; continue; }
          const resolution = R.resolveEncounterPattern(pattern, ctx, { outcome: 0, relief: 0, fatal: 0 }, outcome);
          if (!resolution.fatal) continue;
          const calc = R.fatalLossAfterCard({ cardDeltas: preview[outcome].statDeltas, from, limits, afterEffects, applies });
          const real = applyForReal(event, resolution, pattern.id);
          // the old line: current gauges + defeat effects, the card's own cost left out
          const oldInjury = from.injury + oldEffects.injury;
          const oldInfection = from.infection + oldEffects.infection;
          const oldEnded = Math.ceil(oldInjury) >= limits.maxInjury || Math.ceil(oldInfection) >= limits.maxInfection;
          const handCard = hand.find((p) => p.id === pattern.id);
          const parsed = handLine && handCard ? parseLine(handLine.text, pattern.label, outcome) : null;
          // r243: the compact row reads 「가장 나쁜 카드 「…」 … · 기록이 끝나는 카드 N장」; the label in front and the count behind are taken off before the numbers are read (the count has its own check below)
          const compactRowPlain = handLineCompact ? handLineCompact.rows[0].replace(/^가장 나쁜 카드 /u, "").replace(/ · 기록이 끝나는 카드 \d+장$/u, "") : "";
          const parsedCompact = handLineCompact && handCard && handLineCompact.rows.length === 1 && compactRowPlain.startsWith(`「${pattern.label}」`) ? parseLine(`${handLineCompact.head} ${compactRowPlain}`, pattern.label, outcome) : null;
          const shownByCard = Boolean(handCard) && (preview.failure.fatalChance >= 0.05 || preview.partial.fatalChance > 0) && (outcome === "failure" || preview.partial.fatalChance >= 0.005);
          if (shownByCard && real.ended) realEndIds.add(pattern.id);
          for (const t of [group(label), group("ALL")]) {
            t.trials += 1;
            if (real.ended) t.endedReal += 1;
            // calculation (every card kind, shown or not)
            const badCalc = Math.ceil(calc.total.injury) !== Math.ceil(real.fin.injury) || Math.ceil(calc.total.infection) !== Math.ceil(real.fin.infection) || calc.ended !== real.ended;
            if (badCalc) { t.calcMismatch += 1; t.fields.calc = (t.fields.calc ?? 0) + 1; }
            if (Math.ceil(calc.cardOnly.injury) !== Math.ceil(real.afterCard.injury) || Math.ceil(calc.cardOnly.infection) !== Math.ceil(real.afterCard.infection)) t.cardOnlyMismatch += 1;
            // old arithmetic (every card kind)
            let badOld = false;
            if (Math.ceil(oldInjury) !== Math.ceil(real.fin.injury)) { badOld = true; t.fieldsOld.injury = (t.fieldsOld.injury ?? 0) + 1; }
            if (Math.ceil(oldInfection) !== Math.ceil(real.fin.infection)) { badOld = true; t.fieldsOld.infection = (t.fieldsOld.infection ?? 0) + 1; }
            if (oldEnded !== real.ended) { badOld = true; t.fieldsOld.ended = (t.fieldsOld.ended ?? 0) + 1; if (real.ended) t.endedMissedOld += 1; }
            if (badOld) t.mismatchOld += 1;
            if (badOld && shownByCard) t.mismatchOldShown += 1;
            // the sentence the player reads (cards in the hand that show 「치명 N%」)
            if (shownByCard) {
              t.shownCards += 1;
              if (outcome === "partial") { t.partialChecked += 1; if (/\(부분이면 /u.test(handLine?.text ?? "")) t.partialOwnNumbers += 1; }
              // not ended: both gauges shown and equal to the real ones; ended: every gauge that really reached its maximum is shown (and equals the real one), 「기록이 끝납니다」 present
              const realI = Math.ceil(real.fin.injury), realF = Math.ceil(real.fin.infection);
              const gaugeBad = !parsed || (parsed.injury !== null && parsed.injury !== realI) || (parsed.infection !== null && parsed.infection !== realF) || (parsed.injuryFrom !== null && parsed.injuryFrom !== Math.ceil(from.injury)) || (parsed.infectionFrom !== null && parsed.infectionFrom !== Math.ceil(from.infection));
              const missing = !parsed || (!real.ended && (parsed.injury === null || parsed.infection === null)) || (real.ended && ((realI >= limits.maxInjury && parsed.injury === null) || (realF >= limits.maxInfection && parsed.infection === null)));
              const bad = gaugeBad || missing || !parsed || parsed.ended !== real.ended;
              if (parsedCompact) {
                compactChecked += 1;
                const cBad = (parsedCompact.injury !== null && parsedCompact.injury !== realI) || (parsedCompact.infection !== null && parsedCompact.infection !== realF) || (parsedCompact.injuryFrom !== null && parsedCompact.injuryFrom !== Math.ceil(from.injury)) || (parsedCompact.infectionFrom !== null && parsedCompact.infectionFrom !== Math.ceil(from.infection)) || (!real.ended && (parsedCompact.injury === null || parsedCompact.infection === null)) || (real.ended && ((realI >= limits.maxInjury && parsedCompact.injury === null) || (realF >= limits.maxInfection && parsedCompact.infection === null))) || parsedCompact.ended !== real.ended;
                if (cBad) { compactMismatch += 1; if (compactSamples.length < 4) compactSamples.push({ event: event.event_id, pattern: pattern.id, outcome, parsedCompact, real: { fin: real.fin, ended: real.ended }, text: handLineCompact?.text }); }
              }
              if (parsed?.ended) t.endedShown += 1;
              if (bad) {
                t.mismatchNew += 1;
                if (t === groups.ALL && t.samples.length < 8) t.samples.push({ event: event.event_id, choiceId, pattern: pattern.id, outcome, from, real: { fin: real.fin, ended: real.ended }, parsed, calc, text: handLine?.text });
              }
            }
          }
        }
      }
      // r239: 「(가장 나쁜 카드 · 기록이 끝나는 카드 N장)」 — N is the number of hand cards whose fatal roll really ended the record (store + finishBattle); no count when fewer than two.
      if (handLineCompact && handLineCompact.rows.length === 1 && /^가장 나쁜 카드 「/u.test(handLineCompact.rows[0])) {
        countChecked += 1;
        const shownN = Number(handLineCompact.rows[0].match(/기록이 끝나는 카드 (\d+)장$/u)?.[1] ?? 0);
        const expectN = realEndIds.size >= 2 ? realEndIds.size : 0;
        if (shownN > 0) countShown += 1;
        if (shownN !== expectN) { countMismatch += 1; if (countSamples.length < 4) countSamples.push({ event: event.event_id, row: handLineCompact.rows[0], shownN, real: [...realEndIds] }); }
      }
    }
  }
}

const result = { events: combat.length, seedsPerCase: SEEDS, skipped, groups, endingCardCount: { hands: countChecked, withCount: countShown, mismatch: countMismatch, samples: countSamples } };
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
for (const [name, t] of Object.entries(groups)) {
  console.log(`${name.padEnd(9)} 치명 판 ${String(t.trials).padStart(6)}  줄에 나오는 카드 ${String(t.shownCards).padStart(6)}  r235 줄 표시≠실제 ${String(t.mismatchNew).padStart(5)}  계산(모든 카드)≠실제 ${String(t.calcMismatch).padStart(5)}  카드만 ${t.cardOnlyMismatch}   r234 식≠실제(줄에 나오는 카드) ${String(t.mismatchOldShown).padStart(5)} / 모든 카드 ${String(t.mismatchOld).padStart(6)} (${JSON.stringify(t.fieldsOld)})  부분 성공 비교 ${t.partialChecked} 기록 끝 실제 ${t.endedReal} / 줄 ${t.endedShown} / r234 놓침 ${t.endedMissedOld}`);
}
console.log(`skipped=${skipped} events=${combat.length}`);
console.log(`allRows(다른 카드 보기 목록) ≠ 전체 줄: ${allRowsMismatch}`);
console.log(`compact 한 줄: 손 ${compactHands}  가장 나쁜 카드가 아님 ${compactNotWorst}  카드 비교 ${compactChecked}  표시≠실제 ${compactMismatch}`);
console.log(`기록이 끝나는 카드 N장: 한 줄 손 ${countChecked}  숫자가 붙은 손 ${countShown}  숫자≠실제 ${countMismatch}`);
if (countSamples.length) console.log(JSON.stringify(countSamples));
if (compactSamples.length) console.log(JSON.stringify(compactSamples));
if (groups.ALL?.samples.length) console.log(JSON.stringify(groups.ALL.samples.slice(0, 3)));
