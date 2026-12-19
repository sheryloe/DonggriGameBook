// WI-02 gate: do CH01-CH04 choices survive into the P1 campaign axes?
//
//   node scripts/story/verify-p1-axis-carry.mjs
//
// Two things can silently break this:
//
//   1. An axis loses its accumulating input and goes back to enums alone.
//      `set_value` overwrites enums, so CH05's last three choices erase
//      everything earlier. That was S1-2: 67 of 76 route writes were void.
//      Enum reads as *boolean* terms are fine - `route.truth === "silence"`
//      marks one CH05 decision and is meant to. What must never disappear is
//      the `scoreTerm(...)` call that carries CH01-CH04.
//
//   2. Chapter data shifts a score ceiling and the divisor stops matching. The
//      divisors are pinned so `floor(ceiling / divisor) === 3`; add enough
//      `route.truth_score` grants and it silently becomes 4.
//
// So we re-measure the ceilings from chapter data, check the divisors still land
// on 3, and prove two runs that differ only in CH01-CH04 land on different axes.
//
// Read-only.

import fs from 'node:fs';

const SRC = 'packages/app-runtime/src/services/campaignHandoff.ts';
const AXES = [
  { axis: 'record', score: 'route.truth_score' },
  { axis: 'rescue', score: 'route.compassion_score' },
  { axis: 'order', score: 'route.control_score' },
  { axis: 'debt', score: 'route.strain' },
];

// --- divisors, read from the implementation so the gate cannot drift from it ---
const src = fs.readFileSync(SRC, 'utf8');
const block = src.match(/const PART1_AXIS_DIVISOR = \{([\s\S]*?)\}/u);
if (!block) { console.error('FAIL: PART1_AXIS_DIVISOR not found in ' + SRC); process.exit(2); }
const divisor = {};
for (const m of block[1].matchAll(/(\w+):\s*(\d+)/gu)) divisor[m[1]] = Number(m[2]);

const maxMatch = src.match(/const PART1_AXIS_MAX = (\d+)/u);
const AXIS_MAX = maxMatch ? Number(maxMatch[1]) : null;

// --- enum reads are the regression we are guarding against -------------------
const fn = src.slice(src.indexOf('export function derivePart1CampaignAxes'));
// Each axis must still be built from an accumulating score. Enum reads layered on
// top are informational, not a defect.
const missingScore = AXES
  .map((a) => a.axis)
  .filter((axis) => !new RegExp(`const ${axis} = clampAxis\\(\\s*scoreTerm\\(`, 'u').test(fn));
const enumReads = [...new Set(
  [...fn.matchAll(/stats\["(route\.(?:truth|compassion|control|underworld))"\]/gu)].map((m) => m[1]),
)];

// --- measure the P1 ceiling for each score key --------------------------------
function range(key) {
  let lo = 0; let hi = 0;
  for (let i = 1; i <= 5; i += 1) {
    const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/ch0${i}.json`, 'utf8'));
    for (const e of c.events || []) {
      let base = 0;
      // on_exit_effects does not exist on any event in this data - the third bucket is
      // on_complete_effects. Scanning a bucket that is never populated while missing one
      // that is looks the same from the outside: both report nothing.
      for (const x of [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || [])]) {
        if (x.op === 'add_stat' && x.target === key) base += Number(x.value);
      }
      const chs = e.choices || [];
      if (!chs.length) { lo += base; hi += base; continue; }
      const vals = chs.map((ch) => {
        let t = base;
        for (const x of ch.effects || []) if (x.op === 'add_stat' && x.target === key) t += Number(x.value);
        return t;
      });
      lo += Math.min(...vals); hi += Math.max(...vals);
    }
  }
  return { lo, hi };
}

let bad = 0;
console.log(`axis max: ${AXIS_MAX}\n`);
console.log('axis     score key                 range        divisor  floor(hi/d)  ok');
console.log('-'.repeat(78));
for (const { axis, score } of AXES) {
  const { lo, hi } = range(score);
  const d = divisor[axis];
  const term = Math.floor(Math.max(0, hi) / d);
  const ok = term === 3;
  if (!ok) bad += 1;
  console.log(
    `${axis.padEnd(8)} ${score.padEnd(24)} ${String(lo).padStart(4)}..${String(hi).padStart(3)}   ${String(d).padStart(6)}  ${String(term).padStart(10)}  ${ok ? 'ok' : 'DRIFT'}`,
  );
}

console.log('');
if (missingScore.length) {
  bad += 1;
  console.log(`REGRESSION  axis built without an accumulating input: ${missingScore.join(', ')}`);
  console.log('            without scoreTerm() the axis reads only overwritable state and CH01-CH04 vanish.');
} else {
  console.log('ok          every axis is built from scoreTerm(): CH01-CH04 cannot be overwritten away');
}
console.log(`            enum reads layered as boolean terms (informational): ${enumReads.join(', ') || 'none'}`);

// --- CH01-CH04 must be able to change the outcome on their own ----------------
// Same CH05 tail, different earlier accumulation.
const clamp = (n) => Math.min(AXIS_MAX, Math.max(0, n));
const axesFor = (scores, booleans) => ({
  record: clamp(Math.floor(Math.max(0, scores.truth) / divisor.record) + booleans.record),
  rescue: clamp(Math.floor(Math.max(0, scores.compassion) / divisor.rescue) + booleans.rescue),
  order: clamp(Math.floor(Math.max(0, scores.control) / divisor.order) + booleans.order),
  debt: clamp(Math.floor(Math.max(0, scores.strain) / divisor.debt) + booleans.debt),
});
const booleans = { record: 1, rescue: 1, order: 1, debt: 0 }; // identical CH05 tail
const thrifty = axesFor({ truth: 0, compassion: 0, control: 0, strain: 3 }, booleans);
const full = axesFor({ truth: 35, compassion: 17, control: 24, strain: 77 }, booleans);
const moved = Object.keys(thrifty).filter((k) => thrifty[k] !== full[k]);

console.log('');
console.log(`CH01-CH04 floor run : ${JSON.stringify(thrifty)}`);
console.log(`CH01-CH04 full  run : ${JSON.stringify(full)}`);
if (moved.length < 3) {
  bad += 1;
  console.log(`CARRY FAIL  only ${moved.length} axes move on CH01-CH04 alone: ${moved.join(', ') || 'none'}`);
} else {
  console.log(`ok          ${moved.length} axes move on CH01-CH04 alone: ${moved.join(', ')}`);
}

console.log(`\nproblems: ${bad}`);
process.exit(bad > 0 ? 1 : 0);
