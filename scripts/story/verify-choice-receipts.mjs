// WI-06 / WI-07 gate: does every choice's receipt match what it actually charges?
//
//   node scripts/story/verify-choice-receipts.mjs          # summary
//   node scripts/story/verify-choice-receipts.mjs --list   # plus the first 40 of each
//
// This game's premise is "선택은 영수증을 남긴다". The four fields split the job,
// so the two checks target different fields (canon 4-2):
//
//   UNCHARGED    honesty  - the three LABELS. What they name must actually happen.
//   UNDISCLOSED  completeness - PREVIEW. Every effect must appear there.
//
// Labels are the at-a-glance summary and EventScreen truncates them at 15 chars
// (compactText, EventScreen.tsx:122-124); preview is the full spec and truncates
// at 56. Demanding completeness from a 15-char field cannot ever pass, so that
// check would stay permanently open no matter how much work is done on it.
// Labels may be incomplete. They may never be false - above all, a gain must
// never be printed as a cost.
//
// Neither is decidable without knowing which direction of which stat is a charge,
// which is what `polarity` in stats.registry.json provides (WI-26).
//
//   charge = cost stat UP | gain stat DOWN | resource DOWN | axis DOWN
//          | remove_item | consume_slot | add_trust<0 | add_reputation<0 | sub_stat
//
// `axis DOWN` counts: giving up route commitment is something the player pays,
// and the labels say so - `ch05_data_record` charges route.truth_score -3 under
// the label "진실 점수 -3". Treating axis moves as neutral flagged that correct
// receipt as a defect.
//
// Read-only.

import fs from 'node:fs';

const LIST = process.argv.includes('--list');
const reg = JSON.parse(fs.readFileSync('private/content/data/stats.registry.json', 'utf8'));
const POL = new Map(reg.stats.map((s) => [s.key, s]));

// Effects that are internal bookkeeping, never part of a receipt.
const SILENT_OPS = new Set(['set_flag', 'clear_flag', 'set_value', 'set_route']);

function isCharge(eff) {
  const op = eff.op;
  const target = String(eff.target || '');
  const v = Number(eff.value);
  if (op === 'remove_item' || op === 'consume_slot' || op === 'sub_stat') return true;
  if ((op === 'add_trust' || op === 'add_reputation') && v < 0) return true;
  if (op !== 'add_stat') return false;
  const s = POL.get(target);
  if (!s) return false;
  if (s.polarity === 'cost') return v > 0;
  if (s.polarity === 'gain' || s.polarity === 'resource' || s.polarity === 'axis') return v < 0;
  return false;
}

// Which Korean token should the labels carry for this effect?
function tokensFor(eff) {
  const target = String(eff.target || '');
  if (eff.op === 'grant_item' || eff.op === 'remove_item') return null;      // item names vary
  if (eff.op === 'grant_loot_table') return ['수색', '보급', '물자', '회수', '획득', '전리'];
  if (eff.op === 'consume_slot') return ['현장 행동', '행동'];
  if (eff.op === 'add_trust') return ['신뢰'];
  // add_reputation falls through to the registry: each faction has its own
  // label since WI-26, and hardcoding a generic ['평판'] here made this gate
  // disagree with the script that wrote the disclosures.
  const s = POL.get(target);
  if (!s) return null;
  if (['enum', 'identifier', 'progress', 'capacity'].includes(s.polarity)) return null;
  return s.surface_tokens && s.surface_tokens.length ? s.surface_tokens : [s.label_ko];
}

let choices = 0;
let withCost = 0;
const uncharged = [];
const undisclosed = [];
const byChapter = {};

for (let i = 1; i <= 20; i += 1) {
  const cid = 'ch' + String(i).padStart(2, '0');
  const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
  byChapter[cid] = { choices: 0, cost: 0, uncharged: 0, undisclosed: 0 };

  for (const e of c.events || []) for (const ch of e.choices || []) {
    choices += 1;
    byChapter[cid].choices += 1;
    const effs = ch.effects || [];
    // Honesty reads the labels; completeness reads preview alone.
    const labels = [ch.gain_label, ch.cost_label, ch.risk_label].map((x) => String(x || '')).join(' ');
    const preview = String(ch.preview || '');

    if (String(ch.cost_label || '').trim()) {
      withCost += 1;
      byChapter[cid].cost += 1;
      if (!effs.some(isCharge)) {
        uncharged.push(`${cid} ${e.event_id} / ${ch.choice_id}  cost="${ch.cost_label}"  effects=${effs.length}`);
        byChapter[cid].uncharged += 1;
      }
    }

    for (const eff of effs) {
      if (SILENT_OPS.has(eff.op)) continue;
      const toks = tokensFor(eff);
      if (!toks) continue;
      if (!toks.some((t) => preview.includes(t))) {
        undisclosed.push(`${cid} ${e.event_id} / ${ch.choice_id}  ${eff.op} ${eff.target}=${eff.value}  expected one of [${toks.join(', ')}] in preview`);
        byChapter[cid].undisclosed += 1;
      }
    }
  }
}

console.log(`choices                : ${choices}`);
console.log(`with a cost_label      : ${withCost}`);
console.log(`UNCHARGED   labels honest?   : ${uncharged.length}   ${(uncharged.length / withCost * 100).toFixed(1)}% of those`);
console.log(`UNDISCLOSED preview complete?: ${undisclosed.length}`);

console.log('\nchapter  choices  cost_label  uncharged  undisclosed');
for (const [cid, s] of Object.entries(byChapter)) {
  console.log(`${cid}      ${String(s.choices).padStart(5)}  ${String(s.cost).padStart(9)}  ${String(s.uncharged).padStart(9)}  ${String(s.undisclosed).padStart(11)}`);
}

if (LIST) {
  console.log('\n--- UNCHARGED (first 40) ---');
  uncharged.slice(0, 40).forEach((l) => console.log('  ' + l));
  console.log('\n--- UNDISCLOSED (first 40) ---');
  undisclosed.slice(0, 40).forEach((l) => console.log('  ' + l));
}

process.exit(uncharged.length + undisclosed.length > 0 ? 1 : 0);
