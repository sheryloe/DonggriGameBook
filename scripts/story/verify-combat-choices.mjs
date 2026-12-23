// WI-13 gate: combat choices.
//
//   node scripts/story/verify-combat-choices.mjs
//   node scripts/story/verify-combat-choices.mjs --list
//
// TWO ENGINES. This is the whole reason the original audit finding was wrong,
// so it is pinned here rather than left to be rediscovered.
//
//   apps/part1  -> apps/part1/src/engine/eventRunner.ts   (its own store)
//   apps/part2..4 -> packages/app-runtime                  (main.tsx imports it)
//
// eventRunner.ts:134-141 reads:
//     if (this.isCombatEvent(event)) {
//       if ((event.choices?.length ?? 0) > 0) { store.setScreen("EVENT"); return; }
//       this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", ...);
//     }
// so in P1 a combat event with ZERO choices is not a dead end - it is the
// encoding for "ambush, no time to decide, straight into the fight". The five
// P1 ambushes (EV_CH01_PATROL_AMBUSH .. EV_CH05_RAMP_SWARM) are correct as-is.
// Do not "fix" them.
//
// app-runtime has no such path: createBattleState is reachable only from
// selectChoice (gameStore.ts:1969) and startBossCombat (:2012), both of which
// require a choice. A choiceless combat event in ch06..ch20 WOULD soft-lock.
// That is what CHECK 1 guards.
//
// CHECK 2 is label duplication. Labels are the at-a-glance identity of a fight;
// four boss events sharing one pair of labels makes four different battles read
// as the same battle.
//
// Read-only.

import fs from 'node:fs';

const LIST = process.argv.includes('--list');
const P1_LAST = 5; // ch01..ch05 run on the part1 engine

const isCombat = (e) => e.event_type === 'combat' || e.event_type === 'boss' || !!e.combat;

const softlock = [];
const labels = new Map();
let combatEvents = 0;
let combatChoices = 0;
let p1Choiceless = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    if (!isCombat(e)) continue;
    combatEvents += 1;
    const n = (e.choices || []).length;
    if (n === 0) {
      if (i <= P1_LAST) p1Choiceless += 1;
      else softlock.push(`${cid} ${e.event_id}  type=${e.event_type}`);
      continue;
    }
    for (const ch of e.choices) {
      combatChoices += 1;
      const k = String(ch.label || '');
      if (!labels.has(k)) labels.set(k, []);
      labels.get(k).push(`${cid}/${e.event_id}/${ch.choice_id}`);
    }
  }
}

const dupes = [...labels.entries()].filter(([, v]) => v.length > 1).sort((a, b) => b[1].length - a[1].length);
const dupChoices = dupes.reduce((a, [, v]) => a + v.length, 0);

console.log(`combat/boss events        : ${combatEvents}`);
console.log(`  choiceless in P1 (fine) : ${p1Choiceless}`);
console.log(`  choiceless in P2-P4     : ${softlock.length}   (gate: must be 0 - app-runtime cannot start these)`);
console.log(`combat choices            : ${combatChoices}   unique labels ${labels.size}`);
console.log(`  DUPLICATED labels       : ${dupes.length} distinct / ${dupChoices} choices   (gate: must be 0)`);

if (softlock.length) {
  console.log('\nsoft-lock risk:');
  softlock.forEach((l) => console.log('  ' + l));
}
if (dupes.length) {
  console.log('\nduplicated labels:');
  for (const [k, v] of dupes) {
    console.log(`  [${v.length}x] "${k}"`);
    if (LIST) v.forEach((x) => console.log('        ' + x));
  }
}

process.exit(softlock.length + dupes.length > 0 ? 1 : 0);
