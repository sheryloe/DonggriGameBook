// WI-24 gate: can the ending matrix still read the route the player took?
//
//   node scripts/story/verify-route-enums.mjs
//
// set_value is unconditional assignment, so a route enum records the latest
// stance. Four of the five P1 endings are decided by these enums, and the matrix
// only recognises eight values:
//
//   route.truth       truth | silence
//   route.control     lock | bypass
//   route.compassion  rescue
//   route.underworld  forge
//
// Chapter data wrote nineteen. The extra eleven were not drift - each is a route
// NAME the preview shows the player ("급습 노선을 굳힌다"). The fiction had more
// routes than the matrix had learned, so a choice promised to settle a route and
// then quietly closed four endings, which is the false receipt canon 4-2 forbids.
// They now fold into the recognised vocabulary; the route names stay in the prose,
// because the variety is an asset. Only the enum folds.
//
// TWO APPROVED DEPARTURES, and they are not the same kind of thing:
//   route.compassion = pragmatic    leaving the rescue route IS the choice
//   route.underworld = broker/clean/force/service   none of these is forgery
//
// FORGE IS STICKY. canon 8-2 excludes underworld from cumulative conversion, so
// the enum is that axis's only record - and set_value was erasing it. Forging a
// badge in ch04 stopped having happened if ch05 went another way, which closed
// the smuggler ending. The axis asks "did you ever forge", not "what last". Every
// non-forge write therefore carries a !route.underworld=forge guard.
//
// TWO OPS ASSIGN THESE. `set_value` and `set_route` both write a route enum and
// both are unconditional assignment (rewards.ts). An earlier pass of this gate
// scanned only `set_value` and reported zero unguarded writes while four
// `set_route route.underworld` writes sat unguarded - including the CH03 pair
// that erases a forge set in CH02. A gate that inspects one of two doors is worse
// than no gate: it certifies the half it looked at as the whole.
//
// Read-only.

import fs from 'node:fs';

const RECOGNISED = {
  'route.truth': ['truth', 'silence'],
  'route.control': ['lock', 'bypass'],
  'route.compassion': ['rescue'],
  'route.underworld': ['forge']
};
const DEPARTURES = {
  'route.compassion': ['pragmatic'],
  'route.underworld': ['broker', 'clean', 'force', 'service']
};

const unrecognised = [];
const unguarded = [];
let writes = 0;

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  for (const e of c.events || []) {
    const groups = [
      [e.on_enter_effects || [], e.event_id],
      [e.on_complete_effects || [], `${e.event_id}:complete`],
      [(e.combat || {}).victory_effects || [], `${e.event_id}:victory`]
    ];
    for (const ch of e.choices || []) groups.push([ch.effects || [], `${e.event_id}/${ch.choice_id}`]);
    for (const [effs, where] of groups) {
      for (const f of effs) {
        if (f.op !== 'set_value' && f.op !== 'set_route') continue;
        const key = String(f.target || '');
        if (!RECOGNISED[key]) continue;
        writes += 1;
        const v = String(f.value);
        const ok = RECOGNISED[key].includes(v) || (DEPARTURES[key] ?? []).includes(v);
        if (!ok) unrecognised.push(`${cid}/${where}  ${key}=${v}`);

        if (key === 'route.underworld' && v !== 'forge') {
          const guard = String(f.meta?.if ?? '');
          if (!guard.includes('!route.underworld=forge')) {
            unguarded.push(`${cid}/${where}  ${key}=${v}  would erase a standing forge`);
          }
        }
      }
    }
  }
}

console.log(`route enum writes        : ${writes}`);
console.log(`values the matrix cannot read: ${unrecognised.length}   (gate: must be 0)`);
unrecognised.forEach((l) => console.log('  ' + l));
console.log(`non-forge writes with no guard: ${unguarded.length}   (gate: must be 0)`);
unguarded.forEach((l) => console.log('  ' + l));

process.exit(unrecognised.length + unguarded.length > 0 ? 1 : 0);
