// WI-31 / WI-32 gate: walk the P4 verdict chain and prove the player always has
// something to pick.
//
//   node scripts/story/verify-p4-verdict-chain.mjs
//
// The chain is:
//   EV_CH18_VOTE   (3 unconditional) -> flag p4.verdict_seed_{order|witness|solidarity}
//   EV_CH19_ROUTE  (3 unconditional) -> route.current = {order|witness|solidarity}_score
//   EV_CH19_VERDICT_DRAFT            -> flag p4.execution_lock_*        <- required by all of CH20
//   EV_CH20_VERDICT                  -> the ending
//
// We enumerate every (vote x route) state, then probe CH20 at the MEASURED floor
// for that state's lock - the least generous choice at every event on the path,
// which is what a thrifty player actually arrives with. Probing at zero would
// over-report, since the path itself forces some accumulation.
//
// Read-only.

import fs from 'node:fs';

const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));
const ch18 = load('ch18');
const ch19 = load('ch19');
const ch20 = load('ch20');
const ev = (doc, id) => (doc.events || []).find((e) => e.event_id === id);

function parseAtom(s) {
  const neg = s.startsWith('!');
  const body = neg ? s.slice(1) : s;
  const m = body.match(/^(.*?)(>=|<=|=|>|<)(.*)$/);
  if (m && !body.startsWith('flag:')) return { kind: 'cmp', key: m[1].trim(), op: m[2], value: m[3].trim(), neg };
  return { kind: 'flag', key: body.replace(/^flag:/, ''), neg };
}
const parseCond = (c) => String(c).split('|').map((s) => parseAtom(s.trim()));

function evalAtom(a, st) {
  if (a.kind === 'flag') { const v = st.flags.has(a.key); return a.neg ? !v : v; }
  const lhs = Object.prototype.hasOwnProperty.call(st.nums, a.key) ? st.nums[a.key] : 0;
  const n = Number(a.value);
  let r;
  if (Number.isNaN(n)) r = a.op === '=' ? String(lhs) === a.value : false;
  else if (a.op === '>=') r = lhs >= n; else if (a.op === '<=') r = lhs <= n;
  else if (a.op === '>') r = lhs > n; else if (a.op === '<') r = lhs < n; else r = lhs === n;
  return a.neg ? !r : r;
}
const open = (e, st) => (e.choices || []).filter((ch) =>
  (ch.conditions || []).every((c) => parseCond(c).some((a) => evalAtom(a, st))));

const apply = (choice, st) => {
  for (const eff of choice.effects || []) {
    const t = String(eff.target || '');
    if (eff.op === 'set_flag' && eff.value !== false) st.flags.add(t.replace(/^flag:/, ''));
    if (eff.op === 'clear_flag') st.flags.delete(t.replace(/^flag:/, ''));
    if (eff.op === 'set_route') { st.nums['route.current'] = eff.value; st.nums[t] = eff.value; }
    if (eff.op === 'set_value') st.nums[t] = eff.value;
    if (eff.op === 'add_stat') st.nums[t] = (Number(st.nums[t]) || 0) + Number(eff.value);
  }
};

const VOTE = ev(ch18, 'EV_CH18_VOTE');
const ROUTE = ev(ch19, 'EV_CH19_ROUTE');
const DRAFT = ev(ch19, 'EV_CH19_VERDICT_DRAFT');
const VERDICT = ev(ch20, 'EV_CH20_VERDICT');
for (const [n, e] of [['EV_CH18_VOTE', VOTE], ['EV_CH19_ROUTE', ROUTE], ['EV_CH19_VERDICT_DRAFT', DRAFT], ['EV_CH20_VERDICT', VERDICT]]) {
  if (!e) { console.error(`missing ${n}`); process.exit(2); }
}

// ---- measured floors ---------------------------------------------------
// Probing with every stat at 0 over-reports: the path itself forces accumulation.
// Floor(stat) = sum over chapters of (min over each event's choices of its delta).
const P4_KEYS = ['order_score', 'witness_score', 'solidarity_score', 'public_support', 'broadcast_ready', 'capacity_pressure'];

function eventMinDelta(e, key) {
  let base = 0;
  for (const x of [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || [])]) {
    if (x.op === 'add_stat' && x.target === key) base += Number(x.value);
  }
  const chs = e.choices || [];
  if (!chs.length) return base;
  return Math.min(...chs.map((ch) => {
    let t = base;
    for (const x of ch.effects || []) if (x.op === 'add_stat' && x.target === key) t += Number(x.value);
    return t;
  }));
}

// CH16..CH19 floor: every event is assumed visited, cheapest choice taken.
const carryFloor = {};
for (const k of P4_KEYS) {
  let f = 0;
  for (let i = 16; i <= 19; i += 1) for (const e of load('ch' + i).events || []) f += eventMinDelta(e, k);
  carryFloor[k] = f;
}

// CH20 before the verdict. EV_CH20_ROUTE is gated by execution_lock, so exactly one
// EV_CH20_RESULT_* fires per lock. Everything else on the pre-verdict path is common.
const RESULT_FOR_LOCK = {
  'p4.execution_lock_order': 'EV_CH20_RESULT_ORDER',
  'p4.execution_lock_witness': 'EV_CH20_RESULT_WITNESS',
  'p4.execution_lock_solidarity': 'EV_CH20_RESULT_SOLIDARITY',
};
const EXCLUSIVE = new Set(Object.values(RESULT_FOR_LOCK));

function ch20Floor(lock) {
  const out = {};
  for (const k of P4_KEYS) {
    let f = carryFloor[k];
    for (const e of ch20.events || []) {
      if (e.event_id === 'EV_CH20_VERDICT') continue;
      if (EXCLUSIVE.has(e.event_id) && e.event_id !== RESULT_FOR_LOCK[lock]) continue;
      f += eventMinDelta(e, k);
    }
    out[k] = f;
  }
  return out;
}

let draftDead = 0;
let verdictDeadLow = 0;
const rows = [];

for (const vote of VOTE.choices || []) {
  for (const route of ROUTE.choices || []) {
    const st = { flags: new Set(['p4.emotional_midboss_cleared', 'ch19_prep_ready']), nums: {} };
    apply(vote, st);
    apply(route, st);

    const d = open(DRAFT, st);
    if (!d.length) { draftDead += 1; rows.push([vote.choice_id, route.choice_id, 'DRAFT DEAD-END', '-', '-']); continue; }
    apply(d[0], st);

    const lock = [...st.flags].filter((f) => /^p4\.execution_lock_/.test(f));

    // CH20 probed at the MEASURED floor for this lock, not at zero.
    const floorNums = { ...st.nums, ...ch20Floor(lock[0]) };
    const low = open(VERDICT, { flags: st.flags, nums: floorNums });
    if (!low.length) verdictDeadLow += 1;

    rows.push([vote.choice_id, route.choice_id, d.map((x) => x.choice_id).join('/'),
      (lock[0] || 'NONE').replace('p4.execution_lock_', ''),
      `cap>=${floorNums.capacity_pressure} br>=${floorNums.broadcast_ready} -> ${low.length} open`]);
  }
}

const w = [0, 1, 2, 3, 4].map((i) => Math.max(...rows.map((r) => String(r[i]).length), 6));
console.log('\nCH18 vote x CH19 route -> VERDICT_DRAFT -> CH20 verdict options\n');
console.log(['vote', 'route', 'draft opens', 'lock', 'ch20 at measured floor'].map((h, i) => h.padEnd(w[i])).join('  '));
console.log(w.map((n) => '-'.repeat(n)).join('  '));
for (const r of rows) console.log(r.map((c, i) => String(c).padEnd(w[i])).join('  '));

console.log(`\ncombinations              : ${rows.length}`);
console.log(`VERDICT_DRAFT dead-ends   : ${draftDead}   (WI-31 gate: must be 0)`);
console.log(`CH20 verdict dead at floor : ${verdictDeadLow}   (WI-32 gate: must be 0)`);
process.exit(draftDead + verdictDeadLow > 0 ? 1 : 0);
