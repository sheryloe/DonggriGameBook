// A gate for the gates: which surfaces does each one actually look at?
//
//   node scripts/story/verify-gate-coverage.mjs
//   node scripts/story/verify-gate-coverage.mjs --table
//
// verify-route-enums passed green while four unguarded writes sat in the data.
// It scanned `set_value` and the data also writes route enums with `set_route`.
// Both ops were known to be unconditional assignment - that fact was established
// early and simply never reached the gate.
//
// A gate that inspects one of two doors certifies the half it looked at as the
// whole, which is worse than no gate. And the same shape had already appeared
// twice in verify-survivor-presupposition: names but not speaker_id, event
// conditions but not choice conditions. Three instances of "there are two ways to
// do this and I checked one".
//
// So the surfaces are enumerated HERE, once, and every gate is checked against
// the ones its job requires:
//
//   effects live in   on_enter_effects · on_complete_effects · combat.victory_effects
//                     choices[].effects
//   route enums are written by   set_value AND set_route
//   conditions live in  events · choices · ending_matrix · objectives ·
//                       quest_tracks · nodes[].connections · effect meta.if
//
// This does not prove a gate is correct - it proves it is not blind to a surface
// its own subject matter uses. A gate exempt from a requirement says so below,
// with the reason, so an exemption is a decision rather than an oversight.
//
// Read-only.

import fs from 'node:fs';

const DIR = 'scripts/story';

// what each gate must look at, and why anything is exempt
const REQUIRED = {
  'verify-route-enums.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'set_value', 'set_route'],
    why: 'route enums are assigned by two different ops in four different buckets'
  },
  'verify-flag-surfaces.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'set_flag'],
    why: 'a flag written anywhere counts as written'
  },
  'verify-lineage-consumption.mjs': {
    need: ['ending_matrix', 'objectives', 'quest_tracks', 'connections', 'meta'],
    why: 'it asks whether a flag is READ, so it needs every condition surface. The exemption covers ONLY on_complete_effects and combat.victory_effects - it does scan on_enter_effects guards (line 65), which is where 35 meta.if conditions live, including the chNN_exit_* handshake. Reading the exemption as "all write buckets" would put 15 lineage flags outside the gate.'
  },
  'verify-backer-rail.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'set_flag'],
    why: 'the rail is flags written and read across chapters'
  },
  'verify-part-boundary-postures.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'set_flag'],
    why: 'a posture flag written in any bucket still exists'
  },
  'verify-theme-item-chains.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'grant_item'],
    why: 'an item granted from a victory effect is still granted'
  },
  'verify-p1-axis-carry.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects'],
    why: 'axis ceilings are measured from every stat write'
  },
  'verify-survivor-presupposition.mjs': {
    need: ['scene_blocks', 'choices'],
    why: 'a character is presupposed by being named OR by speaking OR in choice text'
  },
  // Not a verify-* gate: the file that reads the chapters here is the GENERATOR,
  // and verify-p1-condition-text re-runs it with --check. Declaring the surface on
  // the gate instead would have been a requirement nothing could satisfy - the gate
  // never opens a chapter file.
  'generate-flag-labels.mjs': {
    need: ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'set_flag'],
    why: 'it names a flag from wherever that flag is written, and three of the P1 flags asked for in conditions are set only by winning a fight. A first pass over the two obvious buckets reported exactly those three as nameless.'
  },
  'verify-outcome-ownership.mjs': {
    need: ['choices'],
    why: 'ownership is decided by choices[].next_event_id and nothing else. The exemption from the effect buckets is real: an effect cannot point at an event, so no write bucket can create a second owner.'
  },
  'verify-carry-promises.mjs': {
    need: ['ending_matrix', 'objectives', 'quest_tracks', 'connections', 'meta'],
    why: 'a promise is kept if the key is read on any condition surface'
  }
};

let missing = 0;
const rows = [];

for (const [file, spec] of Object.entries(REQUIRED)) {
  const p = `${DIR}/${file}`;
  if (!fs.existsSync(p)) { console.log(`  MISSING FILE  ${file}`); missing += 1; continue; }
  const src = fs.readFileSync(p, 'utf8');
  const gaps = spec.need.filter((token) => !src.includes(token));
  rows.push({ file, gaps, why: spec.why });
  if (gaps.length) missing += gaps.length;
}

for (const r of rows) {
  if (!r.gaps.length) continue;
  console.log(`  ${r.file}`);
  console.log(`      does not mention: ${r.gaps.join(', ')}`);
  console.log(`      needs it because: ${r.why}`);
}

// An exemption that stops being true should stop being an exemption.
//
// verify-lineage-consumption is excused from TWO buckets only - on_complete_effects
// and combat.victory_effects - because it asks solely "is this read", and today no
// effect in either carries a meta.if guard. It is NOT excused from on_enter_effects:
// 35 guards live there, and they are where the chNN_exit_* chapter handshake is read.
//
// The moment a guard appears in either excused bucket, the excuse is void and the
// gate has a read surface it cannot see.
let hiddenGuards = 0;
for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    for (const f of e.on_complete_effects || []) if (f.meta?.if) hiddenGuards += 1;
    for (const f of (e.combat || {}).victory_effects || []) if (f.meta?.if) hiddenGuards += 1;
  }
}
if (hiddenGuards) {
  console.log(`  verify-lineage-consumption.mjs`);
  console.log(`      its exemption from the write buckets assumed no meta.if guards live there`);
  console.log(`      ${hiddenGuards} now do - the exemption is void, widen the gate`);
  missing += hiddenGuards;
}

if (process.argv.includes('--table')) {
  const all = fs.readdirSync(DIR).filter((f) => f.startsWith('verify-')).sort();
  const SURFACES = ['on_enter_effects', 'on_complete_effects', 'victory_effects', 'choices',
    'ending_matrix', 'objectives', 'quest_tracks', 'connections', 'meta', 'scene_blocks',
    'set_value', 'set_route', 'set_flag', 'grant_item'];
  console.log('\ngate                              surfaces mentioned');
  for (const f of all) {
    const src = fs.readFileSync(`${DIR}/${f}`, 'utf8');
    const has = SURFACES.filter((s) => src.includes(s));
    console.log(`  ${f.replace('verify-', '').replace('.mjs', '').padEnd(30)}${has.join(' ')}`);
  }
}

console.log(`\ngates with a declared surface requirement : ${Object.keys(REQUIRED).length}`);
console.log(`surfaces a gate needs but never mentions  : ${missing}   (gate: must be 0)`);
process.exit(missing > 0 ? 1 : 0);
