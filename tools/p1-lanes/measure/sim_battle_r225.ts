// r225 (copy of sim_battle_r223.ts): adds the threat-move (예고) rule support (the resolver's own usedPatterns carry it), per-fight max presses / >6 share / fatal share / injury p90, and the best-card-change metrics:
//   bestChangeHigh = share of rounds >= 2 where the highest-odds card of this hand is not the highest-odds card of the previous round's hand; bestChangeSmart = same with the SMART value; moveShift = share of rounds where the same hand's best card changes because of the threat move (counterfactual without the move bonus).
// r223 (copy of sim_battle_r222.ts): adds the per-trial press counts (refRun[].FIRST.raw) so the total over the 15 fights can be bootstrapped (sim_total_r223.py).
// r222 (copy of sim_battle_r221.ts): adds the one-press share per fight, the second-phase flag to the hand draw (boss second move) and a noise/stamina summary.
// r221: headless Monte Carlo of one fight, built on the REAL resolver functions of an app source root (apps/part1/src of the checkout to measure).
//   npx tsx tools/p1-lanes/measure/sim_battle_r221.ts <srcRoot> <outJson> [trials=1500] [seed=30]
// It mirrors BattleScreen.handlePattern / applyResolution / updateThreatPressure / bounded recovery (the screen is the only place that stitches them together).
// Policies: FIRST = the driver's hand rule (first enabled card; the 「상처를 묶고 버틴다」 card at injury >= 50; the breath card only when no card is enabled),
//           SMART = a player who reads the cards (an exit card when the face says 「성공하면 이탈」, otherwise the best chance x relief per cost, never a card it already used, reads once when no exit card exists),
//           HIGH  = always the highest success chance on the hand (a careful first-timer).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [srcRoot, outJson, trialsArg = "1500", seedArg = "30"] = process.argv.slice(2);
const TRIALS = Number(trialsArg);
const OBS_BONUS = Number(process.env.OBS_BONUS ?? 0.12);
const SEED = Number(seedArg);
const REPO = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const imp = (rel: string) => import(pathToFileURL(path.join(srcRoot, rel)).href);

// seeded random (mulberry32) replaces Math.random for the resolver's own weighted draws
let rngState = 1;
function reseed(seed: number) { rngState = seed >>> 0; }
function rnd() { rngState = (rngState + 0x6d2b79f5) | 0; let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
Math.random = rnd;

async function main() {
  const R: any = await imp("utils/encounterResolver.ts");
  const items = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/inventory.items.json`, "utf8")).items as any[];
  const itemMap = new Map(items.map((i) => [i.item_id, i]));
  const tables = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/encounter_tables.json`, "utf8")).encounter_tables as any[];
  const enemies = JSON.parse(fs.readFileSync(`${REPO}/private/content/data/enemy.registry.json`, "utf8")).enemies as any[];
  const tableMap = new Map(tables.map((t) => [t.encounter_table_id, t]));
  const enemyMap = new Map(enemies.map((e) => [e.enemy_id, e]));
  const save = JSON.parse(fs.readFileSync("F:/temp/r215/saves/e4_m360_second/save_CH03.json", "utf8"));
  const st0 = save.state ?? save;
  const inventory = st0.inventory as { item_id: string; quantity: number }[];
  const loadoutFull = R.survivalLoadoutBonus(inventory, (id: string) => itemMap.get(id), st0.equippedItems ?? {});
  const loadoutBare = R.survivalLoadoutBonus([], (id: string) => itemMap.get(id), {});

  // fights: every combat event of the five chapters (context key as BattleScreen builds it), plus the reference run sequence below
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
      fights.push({ chapterId: ch.chapter_id, eventId: ev.event_id, tableId, isBoss: isBoss && !human, human, noiseResponse, contextKey: `${ch.chapter_id} ${node?.node_id ?? ""} ${ev.event_id} ${tableId}`.toLowerCase() });
    }
  }
  const fightById = new Map(fights.map((f) => [f.eventId, f]));

  type Hand = any[];
  function simulate(fight: any, start: { injury: number; infection: number; noise: number; stamina: number }, policy: "FIRST" | "SECOND" | "SMART" | "HIGH", loadout: any, seed: number) {
    reseed(seed);
    const s = { injury: start.injury, infection: start.infection, contamination: start.infection, noise: start.noise, stamina: start.stamina, mental: 60 };
    const max = R.initialEncounterPressure(fight.noiseResponse, fight.isBoss);
    let pressure = max; let observed = false; let recoveryUsed = false; let presses = 0; let rounds = 0;
    let supplies = 0; let fatal = false; const trace: string[] = []; const used: Record<string, number> = {}; const pressCount: Record<string, number> = {}; let maxRepeat = 0; let obsRepeat = 0; let maxObsRepeat = 0; let bossFirstDone = false; let prevHigh = ''; let prevSmart = ''; let cmpRounds = 0; let chgHigh = 0; let chgSmart = 0; let shiftRounds = 0; let shiftChg = 0; const answeredShare: number[] = [];
    const startStats = { ...s };
    const usedCounts = () => used;
    while (pressure > 0 && rounds < 60) {
      rounds += 1; const obsNow = observed || (R.encounterReadByRounds ? R.encounterReadByRounds(used) : false);
      const drawn: Hand = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(fight.chapterId, fight.chapterId === "CH01" ? "ruin" : "x", obsNow, loadout, fight.contextKey, s.injury, s.infection, fight.isBoss && (pressure / max) * 100 <= (R.SECOND_PHASE_PERCENT ?? -1)), s.stamina);
      const hand: Hand = R.orderOfferedPatterns ? R.orderOfferedPatterns(drawn, used) : drawn;
      const pressurePercent = Math.max(0, Math.min(100, (pressure / max) * 100));
      const ctx = { chapterId: fight.chapterId, enemyGroupId: fight.tableId, isBoss: fight.isBoss, isHumanThreat: fight.human, observedBonus: obsNow ? OBS_BONUS : 0, noise: s.noise, pressurePercent, injury: s.injury, infection: s.infection, loadout, stamina: s.stamina, usedPatterns: usedCounts() };
      const rated = hand.map((pattern, order) => {
        const preview = R.previewEncounterPattern(pattern, ctx);
        const forced = R.resolveEncounterPattern(pattern, ctx, { outcome: 0, relief: 0, fatal: 1 }, "success");
        const f = preview.failure.exposureStatDeltas;
        return { pattern, order, preview, chance: R.chancePercent(preview.chance), affordable: R.canAffordEncounterPattern(pattern, s.stamina), failCost: preview.failure.fatalChance * 100 + Math.max(0, f.injury ?? 0) + Math.max(0, f.infection ?? 0) + Math.max(0, f.noise ?? 0), spends: forced.consumeAmmo || forced.consumeMedical || forced.consumeSacrifice, exit: preview.success.pressureRelief[0] >= pressure, readCard: pattern.observedAfterUse === true, reliefLow: preview.success.pressureRelief[0], reliefHigh: preview.success.pressureRelief[1], cost: pattern.staminaCost };
      });
      const open = rated.filter((x) => x.affordable);
      if (open.length > 0) {
        const bonus = R.THREAT_MOVE_CHANCE_BONUS ?? 0; const ans = (x: any) => (R.threatMoveAnswered && R.threatMoveFor ? R.threatMoveAnswered(x.pattern, R.threatMoveFor(ctx)) : false);
        const argHigh = open.reduce((a: any, b: any) => (b.chance > a.chance ? b : a), open[0]);
        const valueOf = (x: any) => x.chance / 100 - (1 - x.chance / 100) * (x.failCost / 40) - x.cost / 90 - (x.spends ? 0.12 : 0) + (x.exit ? 0.15 : 0) + (s.injury >= 40 ? -x.failCost / 120 : 0);
        const argSmart = open.reduce((a: any, b: any) => (valueOf(b) > valueOf(a) ? b : a), open[0]);
        if (prevHigh) { cmpRounds += 1; if (argHigh.pattern.id !== prevHigh) chgHigh += 1; if (argSmart.pattern.id !== prevSmart) chgSmart += 1; }
        prevHigh = argHigh.pattern.id; prevSmart = argSmart.pattern.id;
        if (bonus > 0 && open.length >= 2) {
          const without = open.reduce((a: any, b: any) => ((b.chance - (ans(b) ? bonus * 100 : 0)) > (a.chance - (ans(a) ? bonus * 100 : 0)) ? b : a), open[0]);
          shiftRounds += 1; if (without.pattern.id !== argHigh.pattern.id) shiftChg += 1;
          answeredShare.push(open.filter(ans).length / open.length);
        }
      }
      let pick: any = null;
      if (open.length === 0) {
        if (!recoveryUsed) { recoveryUsed = true; const gain = R.boundedRecoveryGain(s.stamina, 100, false); s.stamina = Math.min(100, s.stamina + gain); pressure = Math.min(max, pressure + Math.max(0, Math.min(6, max - pressure))); presses += 1; continue; }
        break;
      }
      if (policy === "FIRST") {
        pick = open[0];
        if (s.injury >= 50) { const tie = open.find((x) => x.pattern.id === "wrap_wound"); if (tie) pick = tie; }
      } else if (policy === "SECOND") {
        // the driver's second-choice rule: the second enabled card of the hand (the first when only one is enabled); the wound card at injury >= 50 as FIRST does
        pick = open[Math.min(1, open.length - 1)];
        if (s.injury >= 50) { const tie = open.find((x) => x.pattern.id === "wrap_wound"); if (tie) pick = tie; }
      } else if (policy === "HIGH") {
        pick = open.reduce((a, b) => (b.chance > a.chance ? b : a), open[0]);
      } else {
        // SMART: what a person who reads the card faces does. Read the threat first (when a read card is on the hand and no safe exit card is), then the card with the best
        // chance for its price: failure damage (fatal points + injury + infection + noise/2), stamina cost, supplies it would spend; an exit card (face says 「성공하면 이탈」) gets a bonus.
        const fresh = open.filter((x) => !(used[x.pattern.id] > 0));
        const pool = fresh.length ? fresh : open;
        const value = (x: any) => x.chance / 100 - (1 - x.chance / 100) * (x.failCost / 40) - x.cost / 90 - (x.spends ? 0.12 : 0) + (x.exit ? 0.15 : 0) + (s.injury >= 40 ? -x.failCost / 120 : 0);
        const reads = pool.filter((x) => x.readCard && !observed);
        const safeExit = pool.filter((x) => x.exit && x.chance >= 62 && x.failCost <= 9 && !x.spends);
        if (reads.length && !safeExit.length) pick = reads.reduce((a, b) => (b.chance > a.chance ? b : a), reads[0]);
        else pick = pool.reduce((a, b) => (value(b) > value(a) ? b : a), pool[0]);
      }
      // resolve (BattleScreen.handlePattern)
      const resolution = R.resolveEncounterPattern(pick.pattern, ctx, { outcome: rnd(), relief: rnd(), fatal: rnd() });
      presses += 1; if (process.env.TRACE) trace.push(`${pick.pattern.id}:${pick.chance}:${resolution.outcome}:${resolution.pressureRelief}:p${Math.round(pressure)}`);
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
      }
      pressure = Math.max(0, Math.min(max, pressure - resolution.pressureRelief));
      if (pick.pattern.observedAfterUse && resolution.outcome !== "failure") observed = true;
      if (resolution.fatal) { fatal = true; break; }
    }
    if (process.env.TRACE && trace.length) console.log("TRACE", fight.eventId, policy, trace.join(" | "));
    const win = !fatal && pressure <= 0;
    return { win, fatal, cmpRounds, chgHigh, chgSmart, shiftRounds, shiftChg, answered: answeredShare.length ? answeredShare.reduce((a, b) => a + b, 0) / answeredShare.length : 0, presses, rounds, supplies, maxRepeat, maxObsRepeat, dInjury: s.injury - startStats.injury, dInfection: s.infection - startStats.infection, dNoise: s.noise - startStats.noise, dStamina: s.stamina - startStats.stamina, endStamina: s.stamina, endInjury: s.injury };
  }

  // reference run: the 15 fights of the eval run R1 (4 bosses), chapter by chapter, with typical entry state of that chapter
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
  const out: any = { srcRoot, trials: TRIALS, seed: SEED, loadoutFull: { weapon: loadoutFull.weaponChance, armor: loadoutFull.armorReduction, utility: loadoutFull.utilityChance, medical: loadoutFull.medicalChance, sacrifice: loadoutFull.sacrificeItemId ?? null }, refRun: [], byTable: [] };
  const agg = (rows: any[]) => {
    const n = rows.length; const m = (k: string) => rows.reduce((a, r) => a + (typeof r[k] === "boolean" ? (r[k] ? 1 : 0) : r[k]), 0) / n;
    const sum = (k: string) => rows.reduce((a, r) => a + r[k], 0); const inj = [...rows].map((r) => r.dInjury).sort((a, b) => a - b); return { fatal: +m("fatal").toFixed(4), maxPresses: Math.max(...rows.map((r) => r.presses)), over6: +(rows.filter((r) => r.presses > 6).length / n).toFixed(4), injP90: inj[Math.floor(n * 0.9)], injP99: inj[Math.floor(n * 0.99)], bestChangeHigh: +(sum("chgHigh") / Math.max(1, sum("cmpRounds"))).toFixed(3), bestChangeSmart: +(sum("chgSmart") / Math.max(1, sum("cmpRounds"))).toFixed(3), moveShift: +(sum("shiftChg") / Math.max(1, sum("shiftRounds"))).toFixed(3), answeredShare: +m("answered").toFixed(3), win: +m("win").toFixed(3), presses: +m("presses").toFixed(2), supplies: +m("supplies").toFixed(3), dInjury: +m("dInjury").toFixed(2), dInfection: +m("dInfection").toFixed(2), dNoise: +m("dNoise").toFixed(1), dStamina: +m("dStamina").toFixed(1), maxRepeat: +m("maxRepeat").toFixed(2), maxObsRepeat: +m("maxObsRepeat").toFixed(2), obsRepeatOver3: +(rows.filter((r) => r.maxObsRepeat > 3).length / n).toFixed(3), hist: [1,2,3,4,5,6].map((k) => +(rows.filter((r) => (k < 6 ? r.presses === k : r.presses >= k)).length / n).toFixed(2)), pressesP90: [...rows].map((r) => r.presses).sort((a, b) => a - b)[Math.floor(n * 0.9)] };
  };
  for (const id of refRun) {
    const f = fightById.get(id); if (!f) throw new Error("missing fight " + id);
    const base0 = chapterStart[f.chapterId]; const start = { ...base0, noise: Math.min(200, base0.noise + Number(process.env.NOISE_ADD ?? 0)) };
    const row: any = { eventId: id, boss: f.isBoss, chapterId: f.chapterId };
    for (const policy of ["FIRST", "SECOND", "SMART", "HIGH"] as const) {
      const rows: any[] = [];
      for (let i = 0; i < TRIALS; i += 1) rows.push(simulate(f, start, policy, loadoutFull, SEED * 100003 + i * 7919 + id.length));
      row[policy] = agg(rows); row[policy].raw = rows.map((r: any) => r.presses);
    }
    out.refRun.push(row);
  }
  // per-table win rate of a first-time player (FIRST and HIGH) from a stressed start, for the boss death-rate check
  for (const f of fights.filter((x) => x.isBoss)) {
    const start = { injury: 35, infection: 18, noise: 80, stamina: 45 };
    const row: any = { eventId: f.eventId, start };
    for (const policy of ["FIRST", "HIGH", "SMART"] as const) {
      const rows: any[] = [];
      for (let i = 0; i < TRIALS; i += 1) rows.push(simulate(f, start, policy, loadoutFull, SEED * 100003 + i * 6007 + 13));
      row[policy] = agg(rows);
    }
    out.byTable.push(row);
  }
  fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
  const fmt = (a: any) => `win ${a.win} pr ${a.presses} one ${a.hist[0]} p90 ${a.pressesP90} inj ${a.dInjury} sta ${a.dStamina} sup ${a.supplies} obsRep>3 ${a.obsRepeatOver3}`;
  console.log("== reference run (15 fights) ==");
  let totF = 0, totS = 0, totH = 0;
  for (const r of out.refRun) { console.log(r.eventId.padEnd(34), "FIRST", fmt(r.FIRST), "| SMART", fmt(r.SMART)); totF += r.FIRST.presses; totS += r.SMART.presses; totH += r.HIGH.presses; }
  const ord = out.refRun.filter((r: any) => !r.boss); const bos = out.refRun.filter((r: any) => r.boss); const avg = (rows: any[], pol: string, k: string) => (rows.reduce((a, r) => a + (k === "one" ? r[pol].hist[0] : r[pol][k]), 0) / rows.length).toFixed(2);
  console.log("SUMMARY ordinary one-press share FIRST", avg(ord, "FIRST", "one"), "SMART", avg(ord, "SMART", "one"), "| ordinary mean presses FIRST", avg(ord, "FIRST", "presses"), "| boss mean presses FIRST", avg(bos, "FIRST", "presses"), "SMART", avg(bos, "SMART", "presses"), "HIGH", avg(bos, "HIGH", "presses"));
  console.log("total presses FIRST", totF.toFixed(1), "SMART", totS.toFixed(1), "HIGH", totH.toFixed(1));
  const pool = (rows: any[], pol: string, k: string) => (rows.reduce((a, r) => a + r[pol][k], 0) / rows.length);
  const bootTotals = (pol: string) => { reseed(777); const tot: number[] = []; for (let i = 0; i < 4000; i += 1) { let t = 0; for (const r of out.refRun) { const raw = r[pol].raw as number[]; t += raw[Math.floor(rnd() * raw.length)]; } tot.push(t); } tot.sort((a, b) => a - b); const mean = tot.reduce((a, b) => a + b, 0) / tot.length; return { mean: +mean.toFixed(1), p10: tot[400], p90: tot[3600], over45: +(tot.filter((t) => t > 45).length / tot.length).toFixed(3), under35: +(tot.filter((t) => t < 35).length / tot.length).toFixed(3) }; };
  for (const pol of ["FIRST", "SECOND", "SMART", "HIGH"]) {
    console.log("POOLED", pol, JSON.stringify({ ordOnePress: +(ord.reduce((a: number, r: any) => a + r[pol].hist[0], 0) / ord.length).toFixed(3), ordMeanPresses: +pool(ord, pol, "presses").toFixed(2), ordMaxPresses: Math.max(...ord.map((r: any) => r[pol].maxPresses)), ordOver6: +pool(ord, pol, "over6").toFixed(4), bossMeanPresses: +pool(bos, pol, "presses").toFixed(2), bossMax: Math.max(...bos.map((r: any) => r[pol].maxPresses)), fatalAll: +pool(out.refRun, pol, "fatal").toFixed(4), fatalBoss: +pool(bos, pol, "fatal").toFixed(4), injMean: +pool(out.refRun, pol, "dInjury").toFixed(2), injP90max: Math.max(...out.refRun.map((r: any) => r[pol].injP90)), injP99max: Math.max(...out.refRun.map((r: any) => r[pol].injP99)), bestChangeHigh: +pool(out.refRun, pol, "bestChangeHigh").toFixed(3), bestChangeSmart: +pool(out.refRun, pol, "bestChangeSmart").toFixed(3), moveShift: +pool(out.refRun, pol, "moveShift").toFixed(3), answeredShare: +pool(out.refRun, pol, "answeredShare").toFixed(3), total: bootTotals(pol) }));
  }
  console.log("== boss win rates (stressed start) ==");
  for (const r of out.byTable) console.log(r.eventId.padEnd(26), "FIRST", r.FIRST.win, "HIGH", r.HIGH.win, "SMART", r.SMART.win, "presses F/H/S", r.FIRST.presses, r.HIGH.presses, r.SMART.presses);
}
main().catch((e) => { console.error(e); process.exit(1); });
