// r295: how many rounds a fight takes, per chapter, bosses and ordinary fights apart. Runs the REAL resolver of an app source root (r270 and later).
// Per boss: share of fights that end on the first card, rounds, wounds, losses, and the cards of the first hand that end the fight when they land (sure = even at the lowest relief, may = at the highest).
// Policies: TOP highest odds, HABIT the card that answers the announced move, RAND any card, BIG the card with the longest success (the player who hunts the one-card win).
// Usage: npx tsx tools/p1-lanes/measure/rounds_r295.ts <srcRoot> <out.json> [trials=2000]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [srcRoot, outJson, trialsArg = "2000"] = process.argv.slice(2);
const TRIALS = Number(trialsArg);
const DATA = new URL("../../../private/content/data/", import.meta.url);
const SAVES = "F:/temp/p1-r280/impl/play/final390";
let state = 1;
const rnd = () => { state = (state + 0x6d2b79f5) | 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
Math.random = rnd;
const read = (name: string) => JSON.parse(fs.readFileSync(new URL(name, DATA), "utf8"));

const R: any = await import(pathToFileURL(path.join(srcRoot, "utils/encounterResolver.ts")).href);
const items = new Map(read("inventory.items.json").items.map((entry: any) => [entry.item_id, entry]));
const tables = new Map(read("encounter_tables.json").encounter_tables.map((entry: any) => [entry.encounter_table_id, entry])) as Map<string, any>;
const enemies = new Map(read("enemy.registry.json").enemies.map((entry: any) => [entry.enemy_id, entry])) as Map<string, any>;
const START: Record<string, any> = {
  CH01: { injury: 5, infection: 2, noise: 15, stamina: 85 }, CH02: { injury: 15, infection: 8, noise: 35, stamina: 70 }, CH03: { injury: 20, infection: 10, noise: 50, stamina: 60 },
  CH04: { injury: 25, infection: 12, noise: 70, stamina: 50 }, CH05: { injury: 30, infection: 14, noise: 90, stamina: 45 },
};
const fights: any[] = [];
for (let n = 1; n <= 5; n += 1) {
  const chapter = read(`chapters/ch0${n}.json`), save = JSON.parse(fs.readFileSync(`${SAVES}/save_CH0${n}.json`, "utf8")), s0 = save.state ?? save;
  const loadout = R.survivalLoadoutBonus(s0.inventory ?? [], (id: string) => items.get(id), s0.equippedItems ?? {});
  for (const event of chapter.events) {
    if (!event.combat) continue;
    const id = event.combat.encounter_table_id, table = tables.get(id), enemy = enemies.get(table?.units?.[0]?.enemy_id);
    const node = chapter.nodes.find((entry: any) => (entry.events ?? entry.event_ids ?? []).includes?.(event.event_id));
    const human = /human|raider|survivor/u.test(String(enemy?.archetype ?? "").toLowerCase());
    fights.push({ chapterId: chapter.chapter_id, eventId: event.event_id, id, boss: table?.threat_level === "boss" && !human, human, noise: Number(enemy?.base_stats?.noise_response ?? 12), loadout, key: `${chapter.chapter_id} ${node?.node_id ?? ""} ${event.event_id} ${id}`.toLowerCase() });
  }
}

function hand(fight: any, s: any, used: Record<string, number>, observed: boolean, pressure: number, max: number) {
  const readNow = observed || R.encounterReadByRounds(used), percent = Math.max(0, Math.min(100, pressure / max * 100));
  const base: any = { chapterId: fight.chapterId, enemyGroupId: fight.id, isBoss: fight.boss, isHumanThreat: fight.human, observedBonus: readNow ? R.OBSERVED_CHANCE_BONUS : 0, noise: s.noise, pressurePercent: percent, injury: s.injury, infection: s.infection, loadout: fight.loadout, stamina: s.stamina, usedPatterns: used, maxPressure: max };
  const drawn = R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(fight.chapterId, "x", readNow, fight.loadout, fight.key, s.injury, s.infection, R.inBossSecondPhase({ isBoss: fight.boss, pressurePercent: percent }), R.threatMoveFor(base)), s.stamina);
  const cards = R.orderOfferedPatterns(drawn, used), context = { ...base, sureFloor: R.handSureFloor(cards, base) };
  return { context, open: cards.filter((card: any) => R.canAffordEncounterPattern(card, s.stamina)).map((card: any) => { const preview = R.previewEncounterPattern(card, context); return { card, preview, chance: preview.chance, harm: preview.failure.fatalChance * 100 + Math.max(0, preview.failure.statDeltas.injury ?? 0) + Math.max(0, preview.failure.statDeltas.infection ?? 0) }; }) };
}
const best = (rows: any[], of: (row: any) => number) => rows.reduce((a, b) => (of(b) > of(a) ? b : a), rows[0]);
function play(fight: any, policy: string) {
  const s: any = { ...START[fight.chapterId], contamination: 5, mental: 60 }, from = { ...s }, used: Record<string, number> = {}, max = R.initialEncounterPressure(fight.noise, fight.boss);
  let pressure = max, observed = false, breath = false, lost = false, sure = 0, may = 0, size = 0, rounds = 0, half = 0;
  while (pressure > 0 && rounds < 60 && !lost) {
    const { open, context } = hand(fight, s, used, observed, pressure, max);
    if (!open.length) { if (breath) { lost = true; break; } breath = true; s.stamina += 15; pressure = Math.min(max, pressure + 6); continue; }
    if (rounds === 0) { size = open.length; for (const row of open) { const [low, high] = row.preview.success.pressureRelief; if (low >= pressure) sure += 1; else if (high >= pressure) may += 1; } }
    rounds += 1;
    if (fight.boss && R.inBossSecondPhase(context)) half += 1;
    const answers = open.filter((row: any) => R.threatMoveAnswered(row.card, R.threatMoveFor(context)) || R.bossSecondMoveCard?.(row.card, context));
    const mean = (row: any) => row.preview.success.pressureRelief[0] + row.preview.success.pressureRelief[1];
    const pick = policy === "TOP" ? best(open, (row) => row.chance) : policy === "BIG" ? best(open, mean) : policy === "RAND" ? open[Math.floor(rnd() * open.length)] : answers.length ? best(answers, (row) => row.chance) : best(open, (row) => -row.harm);
    const result = R.resolveEncounterPattern(pick.card, context, { outcome: rnd(), relief: rnd(), fatal: rnd() });
    used[pick.card.id] = (used[pick.card.id] ?? 0) + 1;
    for (const [key, value] of Object.entries(result.statDeltas) as [string, number][]) s[key] = Math.max(0, key === "contamination" ? (s[key] ?? 0) + value : Math.min(key === "noise" ? 200 : 100, (s[key] ?? 0) + value));
    pressure = Math.max(0, Math.min(max, pressure - result.pressureRelief));
    if (pick.card.observedAfterUse && result.outcome !== "failure") observed = true;
    if (result.fatal || s.injury >= 100 || s.infection >= 100) lost = true;
  }
  return { rounds, lost: lost || pressure > 0, one: !lost && rounds === 1 && pressure <= 0, injury: s.injury - from.injury, infection: s.infection - from.infection, sure, may, size, half };
}
const out: any = { srcRoot, trials: TRIALS, rows: [], all: [] };
const show = (rows: any[]) => {
  const mean = (of: (row: any) => number) => rows.reduce((sum, row) => sum + of(row), 0) / Math.max(1, rows.length), percent = (of: (row: any) => boolean) => +(100 * mean((row) => (of(row) ? 1 : 0))).toFixed(1);
  return { n: rows.length, one: percent((row) => row.one), rounds: +mean((row) => row.rounds).toFixed(2), dist: [1, 2, 3, 4, 5, 6].map((k) => Math.round(percent((row) => (k < 6 ? row.rounds === k : row.rounds >= k)))), injury: +mean((row) => row.injury).toFixed(2), infection: +mean((row) => row.infection).toFixed(2), lost: percent((row) => row.lost), sure: +mean((row) => row.sure).toFixed(2), may: +mean((row) => row.may).toFixed(2), noHalf: percent((row) => !row.lost && row.half === 0) };
};
for (const policy of ["TOP", "HABIT", "RAND", "BIG"]) {
  const bag: Record<string, any[]> = {};
  fights.forEach((fight, order) => { for (let i = 0; i < TRIALS; i += 1) { state = (30 * 100003 + i * 7919 + order * 104729) >>> 0; const row = play(fight, policy); (bag[`${fight.boss ? "보스" : "보통"} ${fight.chapterId}`] ??= []).push(row); (bag[`${fight.boss ? "보스" : "보통"} 모두`] ??= []).push(row); } });
  for (const key of Object.keys(bag).sort()) { const row = { policy, key, ...show(bag[key]) }; out.rows.push(row); console.log(`${policy.padEnd(5)} ${key} | 첫 카드로 끝 ${row.one}% | 라운드 ${row.rounds} [${row.dist.join(",")}] | 부상 ${row.injury} 감염 ${row.infection} 짐 ${row.lost}% | 첫 손패 이탈 ${row.sure} 이탈 가능 ${row.may}${key.startsWith("보스") ? ` | 후반 없이 끝 ${row.noHalf}%` : ""}`); }
}
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
