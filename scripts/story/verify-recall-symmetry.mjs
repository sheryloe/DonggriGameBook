// WI-04 gate: does the finale actually read the three parts that came before it?
//
//   node scripts/story/verify-recall-symmetry.mjs
//
// CH20 recalls each earlier part. The plumbing was never the problem:
// campaignHandoff.ts spreads lineage.stats into runtime.stats when the part
// starts (createCampaignLineageSnapshot writes campaign.{part}.ending_id, and
// CAMPAIGN_LINEAGE_STAT_KEYS allows campaign.P1.axis.*, the P2 lane keys and
// p3.*). The values arrive. The data just did not read them: RECALL_P2 and
// RECALL_P3 branched on campaign.P{2,3}.ending_id five ways each, while
// RECALL_P1 branched on one character flag and read campaign.P1.ending_id
// zero times.
//
// CHECK 1 - every recall covers every ending its source chapter can produce,
//           plus a damaged-code branch and a standalone branch.
// CHECK 2 - guard syntax parity between the two engines.
//           apps/part1 splits effect guards on "&" (effectConditions.ts);
//           app-runtime did not until requirements.ts:evaluateEffectGuard was
//           taught to. A "&" guard in ch06-ch20 used to fall through to
//           "Unsupported event condition" and skip the effect in silence.
//           If that support is ever reverted, this check fails loudly.
//
// Read-only.

import fs from 'node:fs';

const SOURCE = { P1: 'ch05', P2: 'ch10', P3: 'ch15' };
const RECALL = { P1: 'EV_CH20_RECALL_P1', P2: 'EV_CH20_RECALL_P2', P3: 'EV_CH20_RECALL_P3' };

const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));
const ch20 = load('ch20');

let fail = 0;

for (const part of ['P1', 'P2', 'P3']) {
  const endings = (load(SOURCE[part]).ending_matrix || []).map((m) => m.ending_id);
  const ev = (ch20.events || []).find((e) => e.event_id === RECALL[part]);
  if (!ev) { console.log(`${part}  MISSING event ${RECALL[part]}`); fail += 1; continue; }

  const conds = (ev.choices || []).map((c) => (c.conditions || []).join(' && '));
  const covered = endings.filter((id) => conds.some((c) => c.includes(`campaign.${part}.ending_id=${id}`)));
  const missing = endings.filter((id) => !covered.includes(id));
  const damaged = conds.some((c) => c.includes(`!campaign.${part}.ending_id`));
  const standalone = conds.some((c) => c.includes(`!flag:campaign.lineage.${part}`));

  const bad = missing.length || !damaged || !standalone;
  if (bad) fail += 1;
  console.log(`${part}  ${RECALL[part]}`);
  console.log(`     endings in ${SOURCE[part]} : ${endings.length}   branched: ${covered.length}   ${missing.length ? 'MISSING ' + missing.join(', ') : 'all covered'}`);
  console.log(`     damaged-code branch  : ${damaged ? 'yes' : 'MISSING'}`);
  console.log(`     standalone branch    : ${standalone ? 'yes' : 'MISSING'}`);
  console.log(`     choices              : ${(ev.choices || []).length}`);
}

// --- CHECK 2: guard syntax parity ---------------------------------------
const runtimeSrc = fs.readFileSync('packages/app-runtime/src/engine/requirements.ts', 'utf8');
const part1Src = fs.readFileSync('apps/part1/src/engine/effectConditions.ts', 'utf8');
const runtimeAnd = /evaluateEffectGuard[\s\S]{0,1400}?condition\.split\("&"\)/.test(runtimeSrc);
const part1And = part1Src.includes('split("&")');
console.log(`\nguard "&" support   part1: ${part1And ? 'yes' : 'no'}   app-runtime: ${runtimeAnd ? 'yes' : 'no'}`);
if (part1And !== runtimeAnd) {
  console.log('  engines disagree - a "&" guard would behave differently per part');
  fail += 1;
}

// How many guards actually rely on it?
let andGuards = 0;
for (let i = 1; i <= 20; i += 1) {
  const c = load('ch' + String(i).padStart(2, '0'));
  for (const e of c.events || []) {
    const all = [...(e.on_enter_effects || []), ...((e.combat || {}).victory_effects || []), ...(e.on_complete_effects || [])];
    for (const ch of e.choices || []) all.push(...(ch.effects || []));
    for (const f of all) {
      const g = f.meta?.if;
      if (typeof g === 'string' && g.includes('&')) andGuards += 1;
    }
  }
}
console.log(`  guards using "&"  : ${andGuards}`);

process.exit(fail > 0 ? 1 : 0);
