// r239 (USER-20261204-P1-R239-RELEASE-STEP1): campaign mode retries a lost key (boss) fight (RETRY=1, up to 3 times, presses counted), reports the press distribution of finished runs (mean / p50 / p90 / share over 40) and, for every run whose record ended, what the screen had shown on the card that ended it (「치명 N%」 on the face, the fatal line's 「기록이 끝납니다」, gauges before the press) and how many flagged cards the run had pressed before.
// r238 (USER-20261204-P1-R238-STAMINA-BALANCE): POST_APP=1 takes the breather from the app's own winBreatherGain (srcRoot), POST_FRAC/POST_FLAT/POST_MAX are the exploration knobs; campaign mode runs the fights a real driver run meets (ROUTE=real: 18 fights, CH03 six), puts the non-combat stamina in (CH02 WATERLOCK -6/-10), takes the chapter-entry gain and the rest cards from env (ENTRY_GAIN, REST=DRV|HUM|NONE) and reports chapter-entry mean / p5 / share of runs that reach exhaustion.
// r238 (USER-20261204-P1-R238-STAMINA-BALANCE): campaign mode runs the fights a real driver run meets (ROUTE=real: 18 fights, CH03 six), puts the non-combat stamina in (CH02 WATERLOCK -6/-10), takes the chapter-entry gain and the rest cards from env (ENTRY_GAIN, REST=DRV|HUM|NONE) and reports chapter-entry mean / p5 / share of runs that reach exhaustion.
// r237 (copy of sim_battle_r236.ts): the hand's sure-price floor (R.handSureFloor) goes into every context, hands mode adds allPay / freeCardShare / meanPrice, campaign takes SEEDS bases (env) and CALIB_FILE/EVAL_SAVES.
// r236 (USER-20261204-P1-R236-EVENT-CARDS-BATTLE-RULES, rubric 17/18/20): headless Monte Carlo built on the REAL resolver functions of an app source root (copy of apps/part1/src/utils + types).
//   MODE=press    npx tsx sim_battle_r236.ts <srcRoot> <out.json> [trials=1500] [seed=30]   15-fight reference run, per-policy press counts (as sim_battle_r225.ts)
//   MODE=hands    ... [hands=3000]                                                            random hands: share where the highest-odds card is also the lowest expected-harm card
//   MODE=calib    ... [runs=400]                                                              fits the per-chapter non-combat gains so FIRST matches the real chapter-entry stats of the r235 eval runs (written to F:/temp/r236/calib.json)
//   MODE=campaign ... [runs=200]                                                              safe / risky / random / first / smart strategies through 5 chapters with carried state, chapter-entry table, deaths
// Expected harm of a card (HARM_W): sum over success / partial / failure outcomes (P = chance, partial band, rest) of
//   injury + infection + 0.5 * noise + 0.5 * stamina spent + FATAL_W * fatal chance, all from the card's own preview (the numbers the card face shows).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [srcRoot, outJson, trialsArg = "1500", seedArg = "30"] = process.argv.slice(2);
const MODE = process.env.MODE ?? "press";
const TRIALS = Number(trialsArg);
const SEED = Number(seedArg);
const OBS_BONUS = 0.12;
const REPO = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const EVAL_SAVES = "F:/temp/eval-5000-r235/runs/f_m375_first";
const CALIB = "F:/temp/r236/calib.json";
const FATAL_W = Number(process.env.FATAL_W ?? 40);
const NOISE_W = Number(process.env.NOISE_W ?? 0.5);
const STAMINA_W = Number(process.env.STAMINA_W ?? 0.5);
const imp = (rel: string) => import(pathToFileURL(path.join(srcRoot, rel)).href);

let rngState = 1;
function reseed(seed: number) { rngState = seed >>> 0; }
function rnd() { rngState = (rngState + 0x6d2b79f5) | 0; let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
Math.random = rnd;

type Stats = { injury: number; infection: number; contamination: number; noise: number; stamina: number; mental: number };

async function main() {
  const R: any = await imp("utils/encounterResolver.ts");
  const items = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/inventory.items.json`, "utf8")).items as any[];
  const itemMap = new Map(items.map((i) => [i.item_id, i]));
  const tables = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/encounter_tables.json`, "utf8")).encounter_tables as any[];
  const enemies = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/enemy.registry.json`, "utf8")).enemies as any[];
  const tableMap = new Map(tables.map((t) => [t.encounter_table_id, t]));
  const enemyMap = new Map(enemies.map((e) => [e.enemy_id, e]));
  const loadouts: Record<string, any> = {};
  for (let n = 1; n <= 5; n += 1) {
    const p = `${EVAL_SAVES}/save_CH0${n}.json`;
    if (fs.existsSync(p)) { const st = JSON.parse(fs.readFileSync(p, "utf8")); const s0 = st.state ?? st; loadouts[`CH0${n}`] = R.survivalLoadoutBonus(s0.inventory ?? [], (id: string) => itemMap.get(id), s0.equippedItems ?? {}); }
    else loadouts[`CH0${n}`] = R.survivalLoadoutBonus([], (id: string) => itemMap.get(id), {});
  }
  const fights: any[] = [];
  for (let n = 1; n <= 5; n += 1) {
    const ch = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/chapters/ch0${n}.json`, "utf8"));
    for (const ev of ch.events) {
      if (!ev.combat) continue;
      const tableId = ev.combat.encounter_table_id as string;
      const t = tableMap.get(tableId); const enemy = enemyMap.get(t?.units?.[0]?.enemy_id);
      const node = ch.nodes.find((nd: any) => (nd.events ?? nd.event_ids ?? []).includes?.(ev.event_id));
      const isBoss = t?.threat_level === "boss";
      const archetype = String(enemy?.archetype ?? "").toLowerCase();
      const human = archetype.includes("human") || archetype.includes("raider") || archetype.includes("survivor");
      const noiseResponse = Number(enemy?.base_stats?.noise_response ?? 12);
      fights.push({ chapterId: ch.chapter_id, eventId: ev.event_id, tableId, isBoss: isBoss && !human, human, noiseResponse, contextKey: `${ch.chapter_id} ${node?.node_id ?? ""} ${ev.event_id} ${tableId}`.toLowerCase(), defeat: ev.combat.defeat_effects ?? [], victory: [...(ev.combat.victory_effects ?? []), ...(ev.on_complete_effects ?? [])] });
    }
  }
  const fightById = new Map(fights.map((f) => [f.eventId, f]));
  const refRun = [
    "EV_CH01_PATROL_AMBUSH", "EV_CH01_ARCHIVE_AMBUSH", "EV_CH01_BOSS_BROADCAST",
    "EV_CH02_FLOOD_AMBUSH", "EV_CH02_WATERLOGGED_AMBUSH", "EV_CH02_SLUICE_BOSS",
    "EV_CH03_STAIR_AMBUSH", "EV_CH03_SERVICE_AMBUSH", "EV_CH03_BOSS_GARDEN",
    "EV_CH04_TUNNEL_AMBUSH", "EV_CH04_RAIL_JAM", "EV_CH04_BOSS_PICKER",
    "EV_CH05_RAMP_SWARM", "EV_CH05_COOLING_AMBUSH", "EV_CH05_BOSS_LINES",
  ];
  const chapterStart: Record<string, { injury: number; infection: number; noise: number; stamina: number }> = {
    CH01: { injury: 5, infection: 2, noise: 15, stamina: 85 }, CH02: { injury: 15, infection: 8, noise: 35, stamina: 70 }, CH03: { injury: 20, infection: 10, noise: 50, stamina: 60 },
    CH04: { injury: 25, infection: 12, noise: 70, stamina: 50 }, CH05: { injury: 30, infection: 14, noise: 90, stamina: 45 },
  };

  // harm of one card from its preview (what the card face says)
  const harmOf = (preview: any): number => {
    const c = preview.chance; const pPartial = Math.min(1, c + R.PARTIAL_BAND) - c; const pFail = Math.max(0, 1 - c - pPartial);
    const h = (o: any) => { const d = o.statDeltas; return Math.max(0, d.injury ?? 0) + Math.max(0, d.infection ?? 0) + NOISE_W * Math.max(0, d.noise ?? 0) + STAMINA_W * Math.max(0, -(d.stamina ?? 0)) + FATAL_W * (o.fatalChance ?? 0); };
    return c * h(preview.success) + pPartial * h(preview.partial) + pFail * h(preview.failure);
  };

  type Hand = any[];
  function simulate(fight: any, start: Stats, policy: "FIRST" | "SECOND" | "SMART" | "HIGH" | "LOW" | "RAND" | "GREEDY", loadout: any, seed: number) {
    reseed(seed);
    const s: Stats = { ...start };
    const max = R.initialEncounterPressure(fight.noiseResponse, fight.isBoss);
    let pressure = max; let observed = false; let recoveryUsed = false; let presses = 0; let rounds = 0; let supplies = 0; let fatal = false; let dead = false;
    const used: Record<string, number> = {}; const pressCount: Record<string, number> = {}; let maxRepeat = 0; let obsRepeat = 0; let maxObsRepeat = 0;
    const startStats = { ...s };
    let sureSuccess = 0; let minSt = s.stamina; let noAfford = 0; let flaggedPresses = 0; let flagged5 = 0; let flagged10 = 0; let lastPress: any = null; const faceHist: number[] = [];
    while (pressure > 0 && rounds < 60) {
      rounds += 1; const obsNow = observed || (R.encounterReadByRounds ? R.encounterReadByRounds(used) : false);
      const drawn: Hand = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(fight.chapterId, fight.chapterId === "CH01" ? "ruin" : "x", obsNow, loadout, fight.contextKey, s.injury, s.infection, fight.isBoss && (pressure / max) * 100 <= (R.SECOND_PHASE_PERCENT ?? -1)), s.stamina);
      const hand: Hand = R.orderOfferedPatterns ? R.orderOfferedPatterns(drawn, used) : drawn;
      const pressurePercent = Math.max(0, Math.min(100, (pressure / max) * 100));
      const ctx = { chapterId: fight.chapterId, enemyGroupId: fight.tableId, isBoss: fight.isBoss, isHumanThreat: fight.human, observedBonus: obsNow ? OBS_BONUS : 0, noise: s.noise, pressurePercent, injury: s.injury, infection: s.infection, loadout, stamina: s.stamina, usedPatterns: used };
      if (R.handSureFloor) (ctx as any).sureFloor = R.handSureFloor(hand, ctx);
      const rated = hand.map((pattern, order) => {
        const preview = R.previewEncounterPattern(pattern, ctx);
        const forced = R.resolveEncounterPattern(pattern, ctx, { outcome: 0, relief: 0, fatal: 1 }, "success");
        const f = preview.failure.exposureStatDeltas;
        return { pattern, order, preview, chance: R.chancePercent(preview.chance), affordable: R.canAffordEncounterPattern(pattern, s.stamina), failCost: preview.failure.fatalChance * 100 + Math.max(0, f.injury ?? 0) + Math.max(0, f.infection ?? 0) + Math.max(0, f.noise ?? 0), spends: forced.consumeAmmo || forced.consumeMedical || forced.consumeSacrifice, exit: preview.success.pressureRelief[0] >= pressure, readCard: pattern.observedAfterUse === true, cost: pattern.staminaCost };
      });
      const open = rated.filter((x) => x.affordable);
      let pick: any = null;
      if (open.length === 0) {
        noAfford += 1;
        if (!recoveryUsed) { recoveryUsed = true; const gain = R.boundedRecoveryGain(s.stamina, 100, false); s.stamina = Math.min(100, s.stamina + gain); pressure = Math.min(max, pressure + Math.max(0, Math.min(6, max - pressure))); presses += 1; continue; }
        break;
      }
      if (policy === "FIRST") {
        pick = open[0];
        if (s.injury >= 50) { const tie = open.find((x) => x.pattern.id === "wrap_wound"); if (tie) pick = tie; }
      } else if (policy === "SECOND") {
        pick = open[Math.min(1, open.length - 1)];
        if (s.injury >= 50) { const tie = open.find((x) => x.pattern.id === "wrap_wound"); if (tie) pick = tie; }
      } else if (policy === "HIGH") {
        // the auto run's rule in spirit: the highest displayed success chance among cards that do not spend supplies and carry under 5% fatal odds (else any card)
        const safe = open.filter((x) => !x.spends && x.preview.failure.fatalChance < 0.05);
        const pool = safe.length ? safe : open;
        pick = pool.reduce((a, b) => (b.chance > a.chance ? b : a), pool[0]);
      } else if (policy === "GREEDY") {
        // the player who ignores the odds and takes the card that opens the most distance (success relief mid-point), the "무리" way to play
        const reliefOf = (x: any) => (x.preview.success.pressureRelief[0] + x.preview.success.pressureRelief[1]) / 2;
        pick = open.reduce((a, b) => (reliefOf(b) > reliefOf(a) ? b : a), open[0]);
      } else if (policy === "LOW") {
        pick = open.reduce((a, b) => (b.chance < a.chance ? b : a), open[0]);
      } else if (policy === "RAND") {
        pick = open[Math.floor(rnd() * open.length)];
      } else {
        const fresh = open.filter((x) => !(used[x.pattern.id] > 0));
        const pool = fresh.length ? fresh : open;
        const value = (x: any) => x.chance / 100 - (1 - x.chance / 100) * (x.failCost / 40) - x.cost / 90 - (x.spends ? 0.12 : 0) + (x.exit ? 0.15 : 0) + (s.injury >= 40 ? -x.failCost / 120 : 0);
        const reads = pool.filter((x) => x.readCard && !observed);
        const safeExit = pool.filter((x) => x.exit && x.chance >= 62 && x.failCost <= 9 && !x.spends);
        if (reads.length && !safeExit.length) pick = reads.reduce((a, b) => (b.chance > a.chance ? b : a), reads[0]);
        else pick = pool.reduce((a, b) => (value(b) > value(a) ? b : a), pool[0]);
      }
      {
        const shown = pick.preview.failure.fatalChance >= 0.05 || pick.preview.partial.fatalChance > 0;
        if (shown) flaggedPresses += 1; if (pick.preview.failure.fatalChance >= 0.05) flagged5 += 1; if (pick.preview.failure.fatalChance >= 0.10) flagged10 += 1; faceHist.push(pick.preview.failure.fatalChance);
        let lineEnded = false; let lineShown = false; let visibleNamed = false; let endedCards = 0; let visibleSaysEnd = false;
        if (R.fatalLoseLine) {
          const line = R.fatalLoseLine({ cards: open.map((x: any) => ({ id: x.pattern.id, label: x.pattern.label, preview: x.preview })), from: { injury: s.injury, infection: s.infection, noise: s.noise, stamina: s.stamina, contamination: s.contamination }, limits: { maxInjury: 100, maxInfection: 100, maxNoise: 200, maxStamina: 100 }, afterEffects: fight.defeat, compact: true });
          lineShown = Boolean(line);
          lineEnded = Boolean(line?.details.some((d: any) => d.id === pick.pattern.id && d.ended));
          visibleNamed = Boolean(line?.rows.some((row: string) => row.includes(`「${pick.pattern.label}」`)));
          visibleSaysEnd = Boolean(line?.rows.some((row: string) => row.includes("기록이 끝납니다")));
          endedCards = new Set((line?.details ?? []).filter((d: any) => d.ended).map((d: any) => d.id)).size;
        }
        lastPress = { shown, lineShown, lineEnded, visibleNamed, visibleSaysEnd, endedCards, faceFatal: +(pick.preview.failure.fatalChance * 100).toFixed(1), facePartialFatal: +(pick.preview.partial.fatalChance * 100).toFixed(1), chance: pick.chance, injuryBefore: s.injury, infectionBefore: s.infection, handMinFaceFatal: +(Math.min(...open.map((x: any) => x.preview.failure.fatalChance)) * 100).toFixed(1), fightStartInjury: startStats.injury, fightStartInfection: startStats.infection, handHadUnflagged: open.some((x: any) => !(x.preview.failure.fatalChance >= 0.05 || x.preview.partial.fatalChance > 0)) };
      }
      const resolution = R.resolveEncounterPattern(pick.pattern, ctx, { outcome: rnd(), relief: rnd(), fatal: rnd() });
      presses += 1;
      used[pick.pattern.id] = (used[pick.pattern.id] ?? 0) + 1;
      pressCount[pick.pattern.id] = (pressCount[pick.pattern.id] ?? 0) + 1;
      maxRepeat = Math.max(maxRepeat, pressCount[pick.pattern.id]);
      if (pick.readCard) { obsRepeat = pressCount[pick.pattern.id]; maxObsRepeat = Math.max(maxObsRepeat, obsRepeat); }
      if (resolution.consumeAmmo || resolution.consumeMedical || resolution.consumeSacrifice) supplies += 1;
      for (const [k, v] of Object.entries(resolution.statDeltas) as [string, number][]) {
        if (!v) continue;
        const cur = (s as any)[k] ?? 0; let nv = cur + v;
        if (k === "injury" || k === "infection" || k === "stamina" || k === "mental") nv = Math.max(0, Math.min(100, nv));
        if (k === "noise") nv = Math.max(0, Math.min(200, nv));
        if (k === "contamination") nv = Math.max(0, nv);
        (s as any)[k] = nv;
        if ((k === "injury" || k === "infection") && nv >= 100) dead = true;
      }
      minSt = Math.min(minSt, s.stamina);
      pressure = Math.max(0, Math.min(max, pressure - resolution.pressureRelief));
      if (pick.pattern.observedAfterUse && resolution.outcome !== "failure") observed = true;
      if (resolution.fatal) { fatal = true; break; }
      if (dead) break;
    }
    const win = !fatal && !dead && pressure <= 0;
    return { flaggedPresses, flagged5, flagged10, faceHist, lastPress, minSt, noAfford, win, fatal, dead, presses, rounds, supplies, maxRepeat, maxObsRepeat, sureSuccess, dInjury: s.injury - startStats.injury, dInfection: s.infection - startStats.infection, dNoise: s.noise - startStats.noise, dStamina: s.stamina - startStats.stamina, end: s };
  }

  const out: any = { mode: MODE, srcRoot, trials: TRIALS, seed: SEED };

  if (MODE === "press") {
    const agg = (rows: any[]) => { const n = rows.length; const m = (k: string) => rows.reduce((a, r) => a + (typeof r[k] === "boolean" ? (r[k] ? 1 : 0) : r[k]), 0) / n; return { fatal: +m("fatal").toFixed(4), win: +m("win").toFixed(3), presses: +m("presses").toFixed(2), maxPresses: Math.max(...rows.map((r) => r.presses)), over6: +(rows.filter((r) => r.presses > 6).length / n).toFixed(4), dInjury: +m("dInjury").toFixed(2), dInfection: +m("dInfection").toFixed(2), dNoise: +m("dNoise").toFixed(1), dStamina: +m("dStamina").toFixed(1), hist: [1, 2, 3, 4, 5, 6].map((k) => +(rows.filter((r) => (k < 6 ? r.presses === k : r.presses >= k)).length / n).toFixed(2)) }; };
    out.refRun = [];
    for (const id of refRun) {
      const f = fightById.get(id)!; const start = { ...chapterStart[f.chapterId], contamination: chapterStart[f.chapterId].infection, mental: 60 };
      const row: any = { eventId: id, boss: f.isBoss, chapterId: f.chapterId };
      for (const policy of ["FIRST", "SECOND", "SMART", "HIGH"] as const) {
        const rows: any[] = [];
        for (let i = 0; i < TRIALS; i += 1) rows.push(simulate(f, start, policy, loadouts[f.chapterId], SEED * 100003 + i * 7919 + id.length));
        row[policy] = agg(rows); row[policy].raw = rows.map((r: any) => r.presses);
      }
      out.refRun.push(row);
    }
    const ord = out.refRun.filter((r: any) => !r.boss); const bos = out.refRun.filter((r: any) => r.boss);
    const pool = (rows: any[], pol: string, k: string) => rows.reduce((a, r) => a + r[pol][k], 0) / rows.length;
    const boot = (pol: string) => { reseed(777); const tot: number[] = []; for (let i = 0; i < 4000; i += 1) { let t = 0; for (const r of out.refRun) { const raw = r[pol].raw as number[]; t += raw[Math.floor(rnd() * raw.length)]; } tot.push(t); } tot.sort((a, b) => a - b); return { mean: +(tot.reduce((a, b) => a + b, 0) / tot.length).toFixed(1), p10: tot[400], p90: tot[3600], over40: +(tot.filter((t) => t > 40).length / tot.length).toFixed(3), over45: +(tot.filter((t) => t > 45).length / tot.length).toFixed(3), under30: +(tot.filter((t) => t < 30).length / tot.length).toFixed(3) }; };
    out.summary = {};
    for (const pol of ["FIRST", "SECOND", "SMART", "HIGH"]) {
      out.summary[pol] = { ordOnePress: +pool(ord, pol, "presses") && +(ord.reduce((a: number, r: any) => a + r[pol].hist[0], 0) / ord.length).toFixed(3), ordMeanPresses: +pool(ord, pol, "presses").toFixed(2), ordMax: Math.max(...ord.map((r: any) => r[pol].maxPresses)), bossMeanPresses: +pool(bos, pol, "presses").toFixed(2), bossMax: Math.max(...bos.map((r: any) => r[pol].maxPresses)), fatalAll: +pool(out.refRun, pol, "fatal").toFixed(4), fatalBoss: +pool(bos, pol, "fatal").toFixed(4), injMean: +pool(out.refRun, pol, "dInjury").toFixed(2), noiseMean: +pool(out.refRun, pol, "dNoise").toFixed(1), total: boot(pol) };
      console.log("POOLED", pol, JSON.stringify(out.summary[pol]));
    }
    for (const r of out.refRun) { delete r.FIRST.raw; delete r.SECOND.raw; delete r.SMART.raw; delete r.HIGH.raw; }
    for (const r of out.refRun) console.log(r.eventId.padEnd(30), "FIRST", r.FIRST.presses, "one", r.FIRST.hist[0], "| HIGH", r.HIGH.presses, "| SMART", r.SMART.presses, "fatal F/H", r.FIRST.fatal, r.HIGH.fatal);
  }

  if (MODE === "hands") {
    const N = Number(trialsArg);
    reseed(SEED * 7 + 1);
    let top1Min = 0; let top1MinInj = 0; let n = 0; let topPays = 0; let gapSum = 0; let topIsRead = 0; let topCount = 0; let distinctBest = 0; let secondBest = 0;
    let topIsMinHarmRelief = 0; let allPayN = 0; let freeN = 0; let priceSum = 0; let pricedCards = 0; let cappedCards = 0;
    const byChapter: Record<string, { n: number; hit: number }> = {};
    const topIds: Record<string, number> = {};
    for (let i = 0; i < N; i += 1) {
      const f = fights[Math.floor(rnd() * fights.length)];
      const st: Stats = { injury: rnd() * 60, infection: rnd() * 35, contamination: 10, noise: rnd() * 130, stamina: 25 + rnd() * 75, mental: 60 };
      const max = R.initialEncounterPressure(f.noiseResponse, f.isBoss);
      const frac = 0.2 + rnd() * 0.8; const pressure = max * frac;
      const used: Record<string, number> = {};
      const k = Math.floor(rnd() * 4);
      const loadout = loadouts[f.chapterId];
      let observed = rnd() < 0.35;
      for (let j = 0; j < k; j += 1) { const probe = R.pickEncounterPatterns(f.chapterId, "x", observed, loadout, f.contextKey, st.injury, st.infection, false); const p = probe[Math.floor(rnd() * probe.length)]; if (p) used[p.id] = (used[p.id] ?? 0) + 1; if (p?.observedAfterUse) observed = true; }
      const obsNow = observed || R.encounterReadByRounds(used);
      const drawn = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(f.chapterId, "x", obsNow, loadout, f.contextKey, st.injury, st.infection, f.isBoss && frac * 100 <= R.SECOND_PHASE_PERCENT), st.stamina);
      const hand = R.orderOfferedPatterns(drawn, used);
      const ctx = { chapterId: f.chapterId, enemyGroupId: f.tableId, isBoss: f.isBoss, isHumanThreat: f.human, observedBonus: obsNow ? OBS_BONUS : 0, noise: st.noise, pressurePercent: frac * 100, injury: st.injury, infection: st.infection, loadout, stamina: st.stamina, usedPatterns: used };
      if (R.handSureFloor) (ctx as any).sureFloor = R.handSureFloor(hand, ctx);
      const rows = hand.filter((p: any) => R.canAffordEncounterPattern(p, st.stamina)).map((p: any) => { const pv = R.previewEncounterPattern(p, ctx); const exp = (pv.chance) * ((pv.success.pressureRelief[0] + pv.success.pressureRelief[1]) / 2) ; return { id: p.id, chance: R.chancePercent(pv.chance), raw: pv.chance, harm: harmOf(pv), relief: exp, sureNoise: R.surePricePoints ? R.surePricePoints(p, pv.chance, (ctx as any).sureFloor, (ctx as any).stamina) : 0 }; });
      if (rows.length < 2) continue;
      n += 1;
      if (rows.every((r: any) => r.sureNoise > 0)) allPayN += 1;
      if (rows.some((r: any) => r.sureNoise === 0)) freeN += 1;
      priceSum += rows.reduce((a: number, r: any) => a + r.sureNoise, 0) / rows.length;
      for (const r of rows) { if (r.sureNoise > 0) { pricedCards += 1; if (r.sureNoise >= R.SURE_PRICE_CAP) cappedCards += 1; } }
      const top = rows.reduce((a: any, b: any) => (b.chance > a.chance ? b : a), rows[0]);
      const minH = rows.reduce((a: any, b: any) => (b.harm < a.harm ? b : a), rows[0]);
      const ranked = [...rows].sort((a, b) => a.harm - b.harm);
      if (top.id === minH.id) top1Min += 1;
      if ((top.sureNoise ?? 0) > 0) topPays += 1;
      gapSum += top.harm - minH.harm;
      const key = f.chapterId; byChapter[key] ??= { n: 0, hit: 0 }; byChapter[key].n += 1; if (top.id === minH.id) byChapter[key].hit += 1;
      topIds[top.id] = (topIds[top.id] ?? 0) + 1;
      // injury+infection only (fatal included) as a second reading of "harm"
      // (kept simple: recompute from previews would need a second pass; the broad reading above is the one reported)
      // distribution of the best-harm card rank by chance
      const byChance = [...rows].sort((a, b) => b.chance - a.chance);
      const rankOfMin = byChance.findIndex((r: any) => r.id === minH.id);
      if (rankOfMin === 1) secondBest += 1;
      // relief-adjusted harm per expected distance
      const per = rows.reduce((a: any, b: any) => (b.harm / Math.max(1, b.relief) < a.harm / Math.max(1, a.relief) ? b : a), rows[0]);
      if (per.id === top.id) topIsMinHarmRelief += 1;
      void ranked; void topIsRead; void topCount; void distinctBest; void top1MinInj;
    }
    out.hands = { n, allPay: +(allPayN / n).toFixed(3), freeCardShare: +(freeN / n).toFixed(3), meanPricePerCard: +(priceSum / n).toFixed(2), cappedShareOfPriced: +(cappedCards / Math.max(1, pricedCards)).toFixed(3), pricedCardsPerHand: +(pricedCards / n).toFixed(2), top1IsMinHarm: +(top1Min / n).toFixed(3), top1IsMinHarmPerRelief: +(topIsMinHarmRelief / n).toFixed(3), topCardPaysSuccessNoise: +(topPays / n).toFixed(3), meanHarmGap: +(gapSum / n).toFixed(2), minHarmIsSecondByChance: +(secondBest / n).toFixed(3), byChapter: Object.fromEntries(Object.entries(byChapter).map(([k, v]) => [k, +(v.hit / v.n).toFixed(3)])), topCards: Object.entries(topIds).sort((a, b) => b[1] - a[1]).slice(0, 8) };
    console.log("HANDS", JSON.stringify(out.hands));
  }

  const endChapterField = (s: Stats, g: any, ch: string) => {
    const t = g?.[ch] ?? { injury: 0, infection: 0, noise: 0 };
    s.injury = Math.max(0, Math.min(100, s.injury + t.injury)); s.infection = Math.max(0, Math.min(100, s.infection + t.infection)); s.noise = Math.max(0, Math.min(200, s.noise + t.noise));
  };
  const finishFight = (fight: any, r: any, s: Stats) => {
    const effects = (r.win ? fight.victory : fight.defeat) as any[];
    const from = { injury: s.injury, infection: s.infection, noise: s.noise, stamina: s.stamina, contamination: s.contamination };
    const d = R.effectStatDeltas(effects, from, {});
    s.injury = Math.max(0, Math.min(100, s.injury + d.injury)); s.infection = Math.max(0, Math.min(100, s.infection + d.infection)); s.noise = Math.max(0, Math.min(200, s.noise + d.noise)); s.stamina = Math.max(0, Math.min(100, s.stamina + d.stamina)); s.contamination = Math.max(0, s.contamination + d.contamination);
    return s.injury >= 100 || s.infection >= 100;
  };
  // the driver's rule (driver_r235 heal=true): at a safehouse with injury >= 25 or stamina < 40 take the first-aid rest (gameStore restSpec.medical), at most 2 per chapter
  const REST = process.env.REST ?? "DRV";
  const ENTRY_GAIN = Number(process.env.ENTRY_GAIN ?? 35);
  const ROUTE = process.env.ROUTE ?? "real";
  const WATERLOCK = Number(process.env.WATERLOCK ?? 1);
  // POST_*: a breather when a fight is won (the stamina given back after the last card, before the event effects): max(POST_FLAT, min(POST_MAX, round(POST_FRAC x missing)))
  const POST_FRAC = Number(process.env.POST_FRAC ?? 0); const POST_FLAT = Number(process.env.POST_FLAT ?? 0); const POST_MAX = Number(process.env.POST_MAX ?? 99);
  const doRest = (s: Stats, kind: "short" | "medical" | "overnight") => {
    const spec = { short: { injury: -12, infection: 0, stamina: 24, noise: -4 }, medical: { injury: -25, infection: -10, stamina: 12, noise: -2 }, overnight: { injury: -35, infection: -8, stamina: 48, noise: -15 } }[kind];
    s.injury = Math.max(0, s.injury + spec.injury); s.infection = Math.max(0, s.infection + spec.infection); s.contamination = Math.max(0, s.contamination + spec.infection); s.stamina = Math.min(100, s.stamina + spec.stamina); s.noise = Math.max(0, s.noise + spec.noise);
  };
  const maybeRest = (s: Stats, left: { n: number }) => {
    if (REST === "NONE") return;
    if (REST === "DRV") { while (left.n > 0 && (s.injury >= 25 || s.stamina < 40)) { left.n -= 1; doRest(s, "medical"); } return; }
    // HUM: a player who reads the rest cards: stamina under 40 takes the night, under 60 or injury 30+ the short rest
    while (left.n > 0 && (s.stamina < 60 || s.injury >= 30)) { left.n -= 1; doRest(s, s.stamina < 40 ? "overnight" : "short"); }
  };
  const ROUTES: Record<string, string[][]> = {
    real: [
      ["EV_CH01_PATROL_AMBUSH", "EV_CH01_CONCOURSE_SKIRMISH", "EV_CH01_SECURITY_CLEAR", "EV_CH01_BOSS_BROADCAST"],
      ["EV_CH02_FLOOD_AMBUSH", "EV_CH02_SLUICE_BOSS"],
      ["EV_CH03_STAIR_AMBUSH", "EV_CH03_SERVICE_AMBUSH", "EV_CH03_SERVICE_SPIRAL", "EV_CH03_SHOWROOM_AMBUSH", "EV_CH03_UPPER_SECURITY_SWEEP", "EV_CH03_BOSS_GARDEN"],
      ["EV_CH04_TUNNEL_AMBUSH", "EV_CH04_RAIL_JAM", "EV_CH04_BOSS_PICKER"],
      ["EV_CH05_RAMP_SWARM", "EV_CH05_COOLING_BREAK", "EV_CH05_BOSS_LINES"],
    ],
    // first15: the fights the first-choice hand runs of r237 met (375 first / 320 first: 15 fights, CH01 two, CH03 five without the upper sweep)
    first15: [
      ["EV_CH01_PATROL_AMBUSH", "EV_CH01_CONCOURSE_SKIRMISH"],
      ["EV_CH02_FLOOD_AMBUSH", "EV_CH02_SLUICE_BOSS"],
      ["EV_CH03_STAIR_AMBUSH", "EV_CH03_SERVICE_AMBUSH", "EV_CH03_SERVICE_SPIRAL", "EV_CH03_SHOWROOM_AMBUSH", "EV_CH03_BOSS_GARDEN"],
      ["EV_CH04_TUNNEL_AMBUSH", "EV_CH04_RAIL_JAM", "EV_CH04_BOSS_PICKER"],
      ["EV_CH05_RAMP_SWARM", "EV_CH05_COOLING_BREAK", "EV_CH05_BOSS_LINES"],
    ],
    ref: [0, 1, 2, 3, 4].map((c) => [refRun[c * 3], refRun[c * 3 + 1], refRun[c * 3 + 2]]),
  };
  const campaignRun = (policy: any, seed: number, g: any, forceNoField = false) => {
    const s: Stats = { injury: 0, infection: 0, contamination: 0, noise: 0, stamina: 100, mental: 60 };
    const entries: Stats[] = []; let presses = 0; let losses = 0; let lossesBoss = 0; let died = -1; let fightsDone = 0; let bossLost = 0; let minSt = 100; let noAfford = 0; const endSt: number[] = []; let flagged = 0; let flagged5 = 0; let flagged10 = 0; let retries = 0; let bossPresses = 0; let ordPresses = 0; let deathInfo: any = null; const RETRY = Number(process.env.RETRY ?? 0);
    const route = ROUTES[ROUTE];
    for (let c = 1; c <= 5; c += 1) {
      const ch = `CH0${c}`;
      if (c > 1) s.stamina = Math.min(100, s.stamina + ENTRY_GAIN);
      entries.push({ ...s });
      const restsLeft = { n: 2 };
      const ids = route[c - 1]; const stopAfter = Math.floor(ids.length / 2);
      for (let k = 0; k < ids.length; k += 1) {
        if (k === stopAfter) maybeRest(s, restsLeft);
        const f = fightById.get(ids[k])!;
        if (WATERLOCK && ids[k] === "EV_CH02_SLUICE_BOSS") { rngState = (seed * 31 + 7) >>> 0; s.stamina = Math.max(0, s.stamina - (rnd() < 0.5 ? 6 : 10)); }
        for (let attempt = 0; attempt <= (f.isBoss ? RETRY * 3 : 0); attempt += 1) {
        if (attempt > 0 && process.env.RETRY_REST !== "0") maybeRest(s, restsLeft); // a lost key fight sends the run back to the map: the driver's rest rule applies before the next try
        const r = simulate(f, s, policy, loadouts[ch], seed * 977 + c * 131 + k * 17 + attempt * 7919);
        Object.assign(s, r.end); presses += r.presses; fightsDone += 1; minSt = Math.min(minSt, r.minSt); noAfford += r.noAfford ? 1 : 0; flagged += r.flaggedPresses; flagged5 += r.flagged5; flagged10 += r.flagged10; if (f.isBoss) bossPresses += r.presses; else ordPresses += r.presses; if (attempt > 0) retries += 1;
        if (!r.win) { losses += 1; if (f.isBoss) { lossesBoss += 1; bossLost += 1; } }
        if (!r.dead && r.win && process.env.POST_APP && R.winBreatherGain) s.stamina = Math.min(100, s.stamina + R.winBreatherGain(s.stamina, 100));
        if (!r.dead && r.win && (POST_FRAC > 0 || POST_FLAT > 0)) s.stamina = Math.min(100, s.stamina + Math.max(POST_FLAT, Math.min(POST_MAX, Math.round(POST_FRAC * (100 - s.stamina)))));
        const ended = r.dead || finishFight(f, r, s);
        minSt = Math.min(minSt, s.stamina);
        if (ended) { died = c; deathInfo = { ...(r.lastPress ?? {}), how: r.dead ? "card" : r.fatal ? "fatal+defeat" : r.win ? "after-win effects" : "lost+defeat", boss: f.isBoss, flaggedBefore: flagged - (r.lastPress?.shown ? 1 : 0), flagged5Before: flagged5 - ((r.lastPress?.faceFatal ?? 0) >= 5 ? 1 : 0), flagged10Before: flagged10 - ((r.lastPress?.faceFatal ?? 0) >= 10 ? 1 : 0), fatalRoll: r.fatal }; return { entries, presses, losses, lossesBoss, died, final: { ...s }, fightsDone, minSt, noAfford, flagged, flagged5, flagged10, retries, bossPresses, ordPresses, deathInfo }; }
        if (r.win) break;
        }
      }
      endSt.push(s.stamina);
      if (!forceNoField) endChapterField(s, g, ch);
    }
    return { entries, presses, losses, lossesBoss, died, final: { ...s }, fightsDone, minSt, noAfford, flagged, flagged5, flagged10, retries, bossPresses, ordPresses, deathInfo };
  };

  if (MODE === "calib") {
    // real chapter-entry stats of the r235 eval hand runs (f_m375_first, f_m360_second, f_m375_second_auto): mean of the three
    const real = { CH02: { injury: 7.3, infection: 10.3, noise: 36.3 }, CH03: { injury: 0.3, infection: 4.7, noise: 39.3 }, CH04: { injury: 14.3, infection: 12.3, noise: 65.7 }, CH05: { injury: 19.3, infection: 11.7, noise: 79.7 } } as any;
    const g: any = { CH01: { injury: 0, infection: 0, noise: 0 }, CH02: { injury: 0, infection: 0, noise: 0 }, CH03: { injury: 0, infection: 0, noise: 0 }, CH04: { injury: 0, infection: 0, noise: 0 }, CH05: { injury: 0, infection: 0, noise: 0 } };
    const RUNS = Number(trialsArg);
    // fit chapter by chapter: for each stat find the gain so the mean of the next entry equals the real value (bisection on max(0, end + gain))
    for (let c = 1; c <= 4; c += 1) {
      const ch = `CH0${c}`; const next = `CH0${c + 1}`;
      // sample the entry states of chapter c under the gains fitted so far, run its three fights, collect end states
      const ends: Stats[] = [];
      for (let i = 0; i < RUNS; i += 1) {
        const s: Stats = { injury: 0, infection: 0, contamination: 0, noise: 0, stamina: 100, mental: 60 };
        // replay earlier chapters with fitted gains
        let seedBase = 5000 + i;
        let aborted = false;
        for (let cc = 1; cc <= c && !aborted; cc += 1) {
          if (cc > 1) s.stamina = Math.min(100, s.stamina + 35);
          const restsLeft = { n: 2 };
          for (let k = 0; k < 3; k += 1) {
            maybeRest(s, restsLeft);
            const f = fightById.get(ROUTES.ref[cc - 1][k])!; const r = simulate(f, s, "FIRST", loadouts[`CH0${cc}`], seedBase * 977 + cc * 131 + k * 17); Object.assign(s, r.end);
            if (r.dead || finishFight(f, r, s)) { aborted = true; break; }
          }
          if (aborted) break;
          if (cc < c) endChapterField(s, g, `CH0${cc}`);
        }
        if (!aborted) ends.push({ ...s });
      }
      for (const stat of ["injury", "infection", "noise"] as const) {
        let lo = -120; let hi = 120;
        const target = real[next][stat];
        for (let it = 0; it < 40; it += 1) {
          const mid = (lo + hi) / 2; const mean = ends.reduce((a, e) => a + Math.max(0, Math.min(stat === "noise" ? 200 : 100, e[stat] + mid)), 0) / Math.max(1, ends.length);
          if (mean < target) lo = mid; else hi = mid;
        }
        g[ch][stat] = +((lo + hi) / 2).toFixed(1);
      }
    }
    fs.writeFileSync(CALIB, JSON.stringify(g, null, 1)); out.calib = g; console.log("CALIB", JSON.stringify(g));
  }

  if (MODE === "campaign") {
    const g = JSON.parse(fs.readFileSync(process.env.CALIB_FILE ?? CALIB, "utf8"));
    const RUNS = Number(trialsArg) * 1;
    out.strategies = {};
    for (const policy of (process.env.POLICIES ?? "HIGH,GREEDY,LOW,RAND,FIRST,SMART").split(",") as any[]) {
      const runs: any[] = [];
      const SEEDS = Number(process.env.SEEDS ?? 1);
      for (let b = 0; b < SEEDS; b += 1) for (let i = 0; i < RUNS; i += 1) runs.push(campaignRun(policy, 9000 + b * 100003 + i, g));
      const pct = (arr: number[], q: number) => { const a2 = [...arr].sort((x, y) => x - y); return a2.length ? +a2[Math.min(a2.length - 1, Math.floor(q * a2.length))].toFixed(1) : null; };
      const row: any = { runs: runs.length, presses: +(runs.reduce((a, r) => a + r.presses, 0) / runs.length).toFixed(1), losses: +(runs.reduce((a, r) => a + r.losses, 0) / runs.length).toFixed(2), bossLosses: +(runs.reduce((a, r) => a + r.lossesBoss, 0) / runs.length).toFixed(3), recordEnded: +(runs.filter((r) => r.died > 0).length / runs.length).toFixed(3), diedByChapter: [1, 2, 3, 4, 5].map((c) => runs.filter((r) => r.died === c).length), entry: {} };
      const alive = runs.filter((r) => r.died < 0);
      row.exhaust = { le5: +(runs.filter((r) => r.minSt <= 5).length / runs.length).toFixed(3), le0: +(runs.filter((r) => r.minSt <= 0).length / runs.length).toFixed(3), noAffordFights: +(runs.reduce((a, r) => a + r.noAfford, 0) / runs.length).toFixed(2), le5Alive: +(alive.filter((r) => r.minSt <= 5).length / Math.max(1, alive.length)).toFixed(3) };
      const allEntry: number[] = [];
      for (let c = 2; c <= 5; c += 1) {
        const rows = runs.filter((r) => r.entries.length >= c).map((r) => r.entries[c - 1]);
        const mean = (k: keyof Stats) => +(rows.reduce((a, e) => a + e[k], 0) / Math.max(1, rows.length)).toFixed(1);
        for (const e of rows) allEntry.push(e.stamina);
        row.entry[`CH0${c}`] = { n: rows.length, injury: mean("injury"), infection: mean("infection"), noise: mean("noise"), stamina: mean("stamina"), p5: pct(rows.map((e) => e.stamina), 0.05), p25: pct(rows.map((e) => e.stamina), 0.25), staminaLt35: +(rows.filter((e) => e.stamina < 35).length / Math.max(1, rows.length)).toFixed(3), injuryPos: +(rows.filter((e) => e.injury > 0).length / Math.max(1, rows.length)).toFixed(2), injuryGe10: +(rows.filter((e) => e.injury >= 10).length / Math.max(1, rows.length)).toFixed(2) };
      }
      row.entryAll = { mean: +(allEntry.reduce((a, b) => a + b, 0) / Math.max(1, allEntry.length)).toFixed(1), p5: pct(allEntry, 0.05), lt35: +(allEntry.filter((v) => v < 35).length / Math.max(1, allEntry.length)).toFixed(3) };
      const fin = runs.filter((r) => r.died < 0);
      row.final = { n: fin.length, injury: +(fin.reduce((a, r) => a + r.final.injury, 0) / Math.max(1, fin.length)).toFixed(1), infection: +(fin.reduce((a, r) => a + r.final.infection, 0) / Math.max(1, fin.length)).toFixed(1), noise: +(fin.reduce((a, r) => a + r.final.noise, 0) / Math.max(1, fin.length)).toFixed(1) };
      {
        const done = runs.filter((r) => r.died < 0); const pr = done.map((r) => r.presses).sort((a, b) => a - b);
        const q = (x: number) => (pr.length ? pr[Math.min(pr.length - 1, Math.floor(x * pr.length))] : null);
        row.pressDist = { n: done.length, mean: +(pr.reduce((a, b) => a + b, 0) / Math.max(1, pr.length)).toFixed(2), p50: q(0.5), p90: q(0.9), p95: q(0.95), max: pr[pr.length - 1] ?? null, over40: +(pr.filter((v) => v > 40).length / Math.max(1, pr.length)).toFixed(4), over45: +(pr.filter((v) => v > 45).length / Math.max(1, pr.length)).toFixed(4), bossMean: +(done.reduce((a, r) => a + r.bossPresses, 0) / Math.max(1, done.length)).toFixed(2), ordMean: +(done.reduce((a, r) => a + r.ordPresses, 0) / Math.max(1, done.length)).toFixed(2), retriesPerRun: +(done.reduce((a, r) => a + r.retries, 0) / Math.max(1, done.length)).toFixed(3), runsWithRetry: +(done.filter((r) => r.retries > 0).length / Math.max(1, done.length)).toFixed(4), over40NoRetryRuns: +(done.filter((r) => r.retries === 0 && r.presses > 40).length / Math.max(1, done.filter((r) => r.retries === 0).length)).toFixed(4) };
        const dead = runs.filter((r) => r.died > 0 && r.deathInfo);
        const share = (fn: (d: any) => boolean) => +(dead.filter((r) => fn(r.deathInfo)).length / Math.max(1, dead.length)).toFixed(4);
        const meanD = (fn: (d: any) => number) => +(dead.reduce((a, r) => a + fn(r.deathInfo), 0) / Math.max(1, dead.length)).toFixed(2);
        const hows: Record<string, number> = {}; for (const r of dead) hows[r.deathInfo.how] = (hows[r.deathInfo.how] ?? 0) + 1;
        row.deathForecast = { n: dead.length, faceShowedFatal: share((d) => d.shown), lineShown: share((d) => d.lineShown), lineSaidRecordEnds: share((d) => d.lineEnded), handHadUnflaggedCard: share((d) => d.handHadUnflagged), meanFaceFatalPct: meanD((d) => d.faceFatal ?? 0), meanChance: meanD((d) => d.chance ?? 0), meanInjuryBefore: meanD((d) => d.injuryBefore ?? 0), meanInfectionBefore: meanD((d) => d.infectionBefore ?? 0), meanFlaggedPressesBefore: meanD((d) => d.flaggedBefore ?? 0), face5: share((d) => (d.faceFatal ?? 0) >= 5), face10: share((d) => (d.faceFatal ?? 0) >= 10), face20: share((d) => (d.faceFatal ?? 0) >= 20), meanFlagged5Before: meanD((d) => d.flagged5Before ?? 0), meanFlagged10Before: meanD((d) => d.flagged10Before ?? 0), noFlag5Before: share((d) => (d.flagged5Before ?? 0) === 0), flagged5PerRunAll: +(runs.reduce((a, r) => a + r.flagged5, 0) / runs.length).toFixed(2), flagged10PerRunAll: +(runs.reduce((a, r) => a + r.flagged10, 0) / runs.length).toFixed(2), pressesPerRunAll: +(runs.reduce((a, r) => a + r.presses, 0) / runs.length).toFixed(2), injuryBeforeGe75: share((d) => (d.injuryBefore ?? 0) >= 75 || (d.infectionBefore ?? 0) >= 75), injuryBeforeGe50: share((d) => (d.injuryBefore ?? 0) >= 50 || (d.infectionBefore ?? 0) >= 50), pressedCardNamedInVisibleRow: share((d) => d.visibleNamed), visibleRowSaysRecordEnds: share((d) => d.visibleSaysEnd), endedCardsGe2: share((d) => (d.endedCards ?? 0) >= 2), meanEndedCards: meanD((d) => d.endedCards ?? 0), handHadCardUnder5: share((d) => (d.handMinFaceFatal ?? 100) < 5), handHadCardUnder20: share((d) => (d.handMinFaceFatal ?? 100) < 20), fightStartedInjuryGe80: share((d) => (d.fightStartInjury ?? 0) >= 80), fightStartedInjuryGe75orInfectionGe75: share((d) => (d.fightStartInjury ?? 0) >= 75 || (d.fightStartInfection ?? 0) >= 75), fightStartedInjuryLt80InfectionGe72: share((d) => (d.fightStartInjury ?? 0) < 80 && (d.fightStartInfection ?? 0) >= 72), fightStartedBothUnder50: share((d) => (d.fightStartInjury ?? 0) < 50 && (d.fightStartInfection ?? 0) < 50), meanFightStartInjury: meanD((d) => d.fightStartInjury ?? 0), meanFightStartInfection: meanD((d) => d.fightStartInfection ?? 0), noFlagBefore: share((d) => (d.flaggedBefore ?? 0) === 0), how: hows, flaggedPressesPerRunAll: +(runs.reduce((a, r) => a + r.flagged, 0) / runs.length).toFixed(2) };
      }
      out.strategies[policy] = row;
      console.log("STRAT", policy, JSON.stringify(row));
    }
  }
  fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
