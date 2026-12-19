// Does a choice change what the player SEES, or only what the numbers say?
//
//   node scripts/story/measure-choice-consequence.mjs
//
// This is a MEASUREMENT, not a gate. It always exits 0. The gap it reports is a
// content programme, not a defect list, and a red gate that nobody can turn green
// is the "background noise" failure - it would drown the gates that can be fixed.
//
// Found while wiring WI-22. The armband delivery assumed per-choice scenes, which
// scene_blocks cannot express (they hang off the event). ch01 already solved that
// with per-choice OUTCOME events - and had 28 of them. ch06-ch20 had ZERO.
//
// Two numbers say the same thing from different sides:
//   OUTCOME events   - a choice that opens its own scene
//   branching ratio  - of the events offering a real choice, how many send the
//                      options to different places at all
//
// P1 chapters run 55-99 events each; P2-P4 chapters run 17-21. The thinness and
// the missing scenes are the same fact seen twice.
//
// Read-only.

import fs from 'node:fs';

const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));

let rows = [];
for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = load(cid);
  const events = c.events || [];
  const outcome = events.filter((e) => /OUTCOME|HANDOVER/.test(e.event_id)).length;
  let multi = 0;
  let branching = 0;
  for (const e of events) {
    const chs = e.choices || [];
    if (chs.length < 2) continue;
    multi += 1;
    const nexts = new Set(chs.map((x) => x.next_event_id || e.next_event_id || ''));
    if (nexts.size > 1) branching += 1;
  }
  rows.push({ cid, events: events.length, outcome, multi, branching });
}

const sum = (list, k) => list.reduce((a, r) => a + r[k], 0);
const p1 = rows.slice(0, 5);
const rest = rows.slice(5);

console.log('chapter  events  outcome-events  choice-events  branching');
for (const r of rows) {
  const pct = r.multi ? Math.round((r.branching / r.multi) * 100) : 0;
  console.log(`  ${r.cid}  ${String(r.events).padStart(6)}  ${String(r.outcome).padStart(14)}  ${String(r.multi).padStart(13)}  ${String(pct).padStart(8)}%`);
}

const band = (name, list) => {
  const m = sum(list, 'multi');
  const b = sum(list, 'branching');
  console.log(`${name}  events ${String(sum(list, 'events')).padStart(4)}   outcome events ${String(sum(list, 'outcome')).padStart(4)}   branching ${b}/${m} (${m ? Math.round((b / m) * 100) : 0}%)`);
};
console.log('');
band('P1   (ch01-05)', p1);
band('P2-P4(ch06-20)', rest);
console.log('');
console.log('A choice that lands where the other choice lands still moves stats -');
console.log('it just never shows the player a different scene for having chosen.');
