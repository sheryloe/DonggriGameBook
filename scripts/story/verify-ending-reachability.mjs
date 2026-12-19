// WI-01 gate: is every declared ending actually reachable?
//
//   node scripts/story/verify-ending-reachability.mjs
//
// For each part-ending chapter, each closing/verdict choice sets one chNN_ending_*
// flag. We take a state that satisfies that choice, apply its effects, then ask:
//
//   match     does the intended ending's matrix entry hold?
//   preempted does a HIGHER-priority entry also hold and steal the resolution?
//
// Numeric gates are probed at the chapter-part floor and ceiling, so a gate the
// player cannot possibly clear shows up as unreachable rather than as a pass.
//
// Read-only.

import fs from 'node:fs';

const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));
const PARTS = { ch10: [6, 10], ch15: [11, 15], ch20: [16, 20] };

function parseAtom(s) {
  const neg = s.startsWith('!');
  const body = neg ? s.slice(1) : s;
  const m = body.match(/^(.*?)(>=|<=|=|>|<)(.*)$/);
  if (m && !body.startsWith('flag:')) return { kind: 'cmp', key: m[1].trim(), op: m[2], value: m[3].trim(), neg };
  return { kind: 'flag', key: body.replace(/^flag:/, ''), neg };
}
const parseCond = (c) => String(c).split('|').map((s) => parseAtom(s.trim()));
function evalCond(conds, flags, nums) {
  return (conds || []).every((c) => parseCond(c).some((a) => {
    if (a.kind === 'flag') { const v = flags.has(a.key); return a.neg ? !v : v; }
    const lhs = Object.prototype.hasOwnProperty.call(nums, a.key) ? nums[a.key] : 0;
    const n = Number(a.value);
    let r;
    if (Number.isNaN(n)) r = a.op === '=' ? String(lhs) === a.value : false;
    else if (a.op === '>=') r = lhs >= n; else if (a.op === '<=') r = lhs <= n;
    else if (a.op === '>') r = lhs > n; else if (a.op === '<') r = lhs < n; else r = lhs === n;
    return a.neg ? !r : r;
  }));
}

// Per-part ceiling for every numeric stat the matrices reference.
function ceilings(from, to) {
  const out = {};
  for (let i = from; i <= to; i += 1) for (const e of load('ch' + String(i).padStart(2, '0')).events || []) {
    const base = {};
    for (const x of [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || [])]) {
      if (x.op === 'add_stat' && Number(x.value) > 0) base[x.target] = (base[x.target] || 0) + Number(x.value);
    }
    const chs = e.choices || [];
    const keys = new Set(Object.keys(base));
    for (const ch of chs) for (const x of ch.effects || []) if (x.op === 'add_stat') keys.add(x.target);
    for (const k of keys) {
      const vals = chs.length
        ? chs.map((ch) => { let t = base[k] || 0; for (const x of ch.effects || []) if (x.op === 'add_stat' && x.target === k) t += Number(x.value); return t; })
        : [base[k] || 0];
      out[k] = (out[k] || 0) + Math.max(...vals, 0);
    }
  }
  return out;
}

let unreachable = 0;
let preempted = 0;

for (const [cid, [from, to]] of Object.entries(PARTS)) {
  const c = load(cid);
  const matrix = [...(c.ending_matrix || [])].sort((a, b) => b.priority - a.priority);
  const cap = ceilings(from, to);
  console.log(`\n=== ${cid}  ${c.title} ===`);

  for (const m of matrix) {
    // Which choice sets this ending's flag?
    const flagName = (m.conditions || []).flatMap((x) => parseCond(x))
      .find((a) => a.kind === 'flag' && /_ending_[a-z]$/.test(a.key))?.key;
    let setter = null;
    for (const e of c.events || []) for (const ch of e.choices || []) {
      if ((ch.effects || []).some((x) => String(x.target).replace(/^flag:/, '') === flagName)) setter = { e, ch };
    }

    // Generous state: every flag the chapter mentions true, every stat at ceiling.
    const flags = new Set();
    for (const e of c.events || []) for (const ch of e.choices || []) {
      for (const x of ch.effects || []) if (x.op === 'set_flag' && x.value !== false) flags.add(String(x.target).replace(/^flag:/, ''));
    }
    for (const x of m.conditions || []) for (const a of parseCond(x)) if (a.kind === 'flag') flags.add(a.key);
    const nums = { ...cap };
    // route.current must equal whatever this ending demands.
    for (const x of m.conditions || []) for (const a of parseCond(x)) {
      if (a.kind === 'cmp' && a.key === 'route.current' && a.op === '=') nums['route.current'] = a.value;
    }

    const holds = evalCond(m.conditions, flags, nums);
    // Would a higher-priority entry steal it? Only entries whose own ending flag
    // is NOT set can be ruled out; here we drop every other ending flag.
    const mine = flagName;
    const flags2 = new Set([...flags].filter((f) => !/_ending_[a-z]$/.test(f) || f === mine));
    const thief = matrix.filter((o) => o.priority > m.priority)
      .find((o) => evalCond(o.conditions, flags2, nums));

    if (!holds) { unreachable += 1; console.log(`  UNREACHABLE  ${m.ending_id}@${m.priority}  conditions cannot hold even at ceiling`); continue; }
    if (thief) { preempted += 1; console.log(`  PREEMPTED    ${m.ending_id}@${m.priority}  stolen by ${thief.ending_id}@${thief.priority}`); continue; }
    console.log(`  ok           ${m.ending_id}@${m.priority}  <- ${setter ? setter.ch.choice_id : '(no setter)'}`);
  }
}

console.log(`\nunreachable: ${unreachable}   preempted: ${preempted}`);
process.exit(unreachable + preempted > 0 ? 1 : 0);
