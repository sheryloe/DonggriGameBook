//
//   node scripts/story/classify-orphan-flags.mjs
//   node scripts/story/classify-orphan-flags.mjs --list
//
// Five classes (canon section 8-7):
//   CONSUMED    something reads it
//   PENDING     unread, but canon cites a named spend site AND a WI number owns
//               the deadline. Requires reading canon, so it is NOT decided here.
//   DEGENERATE  the value cannot differ - every writer is unavoidable, so a
//               condition on it would always be true
//   ALIAS       coextensive with another flag; reading both double-counts one branch
//   DEAD        none of the above
//
// This script decides only what chapter data can prove: CONSUMED, DEGENERATE,
// ALIAS, and UNCLASSIFIED. PENDING needs a canon citation and a deadline, which
// is the canon owner's call - "it is planned" is a permit one issues to oneself,
// and every long-abandoned flag was new once.
//
// UNAVOIDABLE (the DEGENERATE test): a flag written only at sites the player
// cannot route around - an unconditional on_enter effect, or written by EVERY
// choice of an event. Choosing differently cannot change it.
// ALIAS: two unread flags whose write-site sets are identical.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const LIST = process.argv.includes('--list');
const CH = Array.from({ length: 20 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));
const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));
const strip = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').trim();

function flagsIn(cond) {
  const out = [];
  for (const atom of String(cond).split('|')) {
    for (const part of atom.split('&')) {
      const a = part.trim();
      if (!/^!?flag:/.test(a)) continue;
      out.push(strip(a).replace(/(>=|<=|=|>|<).*$/, '').trim());
    }
  }
  return out;
}

const writeSites = new Map();  // flag -> Set(site key)
const unavoidable = new Map(); // flag -> bool (all its sites are unavoidable)
const reads = new Map();

const note = (m, f, v) => { if (!m.has(f)) m.set(f, new Set()); m.get(f).add(v); };

for (const cid of CH) {
  const c = load(cid);
  for (const e of c.events || []) {
    const site = `${cid}/${e.event_id}`;
    const eventGuarded = (e.conditions || []).length > 0;

    for (const eff of e.on_enter_effects || []) {
      if (eff.op !== 'set_flag' && eff.op !== 'clear_flag') continue;
      const f = strip(eff.target);
      note(writeSites, f, site + ':enter');
      const avoidable = eventGuarded || !!eff.meta?.if;
      if (!unavoidable.has(f)) unavoidable.set(f, true);
      if (avoidable) unavoidable.set(f, false);
    }

    const choices = e.choices || [];
    const writtenByChoice = new Map();
    for (const ch of choices) {
      for (const eff of ch.effects || []) {
        if (eff.op !== 'set_flag' && eff.op !== 'clear_flag') continue;
        const f = strip(eff.target);
        note(writeSites, f, site + '/' + ch.choice_id);
        if (!writtenByChoice.has(f)) writtenByChoice.set(f, 0);
        writtenByChoice.set(f, writtenByChoice.get(f) + (eff.meta?.if ? 0 : 1));
      }
    }
    for (const [f, n] of writtenByChoice) {
      const allChoices = choices.length > 0 && n === choices.length;
      const avoidable = eventGuarded || !allChoices;
      if (!unavoidable.has(f)) unavoidable.set(f, true);
      if (avoidable) unavoidable.set(f, false);
    }

    const conds = [...(e.conditions || [])];
    for (const ch of choices) conds.push(...(ch.conditions || []));
    for (const eff of e.on_enter_effects || []) if (eff.meta?.if) conds.push(eff.meta.if);
    for (const ch of choices) for (const eff of ch.effects || []) if (eff.meta?.if) conds.push(eff.meta.if);
    for (const cond of conds) for (const f of flagsIn(cond)) note(reads, f, site);
  }
  for (const o of c.objectives || []) for (const cond of o.complete_when || []) for (const f of flagsIn(cond)) note(reads, f, cid);
  for (const m of c.ending_matrix || []) for (const cond of m.conditions || []) for (const f of flagsIn(cond)) note(reads, f, cid);
  for (const q of c.quest_tracks || []) for (const cond of q.unlock_when || []) for (const f of flagsIn(cond)) note(reads, f, cid);
  for (const n of c.nodes || []) for (const cn of n.connections || []) for (const cond of cn.requires || []) for (const f of flagsIn(cond)) note(reads, f, cid);
}

// code surface
const src = [];
const walk = (d) => {
  for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, ent.name);
    if (ent.isDirectory()) { if (ent.name !== 'node_modules') walk(p); }
    else if (/\.(ts|tsx)$/.test(ent.name)) src.push(fs.readFileSync(p, 'utf8'));
  }
};
for (const d of ['packages', 'apps']) if (fs.existsSync(d)) walk(d);
const code = src.join('\n');
// Code reads. A literal search is not enough: gameStore.ts:173 builds
// `chapter_${chapterId.slice(2)}_completed` and campaignHandoff builds
// `part1_evidence_ch0${chapter}`. The variable can sit anywhere in the name, so
// probe every prefix boundary - at underscores and at digit runs - for
// prefix + "${". Missing this reported all twenty chapter-completion flags as
// orphans when the engine reads every one of them.
// Code reads. Two origins beyond a literal mention:
//   ASSEMBLED - the name is built from a template literal.
//   DERIVED   - the value is computed in code and never set in chapter data
//               (part1_evidence_bundle_complete), which a literal search does find.
//
// The assembly sites are ENUMERATED, not guessed. An earlier version probed every
// prefix boundary, which made the two-character prefix "ch" match any `ch${...}` in
// the codebase and reported every chapter flag as read. Adding a minimum prefix
// length fixed that but would silently drop a future `ch${n}_prep_${m}` - a quieter
// failure than the one it fixed. A sweep found exactly two assembly sites in the
// whole codebase, so they are listed. If a third appears, add it here.
const ASSEMBLED = [
  { re: /^chapter_\d\d_completed$/, at: 'gameStore.ts:174 `chapter_${chapterId.slice(2)}_completed`' },
  { re: /^part1_evidence_ch0\d$/, at: 'campaignHandoff.ts:35 `part1_evidence_ch0${chapter}`' }
];
function codeReads(f) {
  if (code.includes(f)) return true;
  return ASSEMBLED.some((a) => a.re.test(f));
}

const all = [...writeSites.keys()];
const consumed = all.filter((f) => reads.has(f) || codeReads(f));
const unread = all.filter((f) => !consumed.includes(f));

const degenerate = unread.filter((f) => unavoidable.get(f) === true);
const rest = unread.filter((f) => unavoidable.get(f) !== true);

// alias: identical write-site sets among the remaining unread flags
const keyOf = (f) => [...writeSites.get(f)].sort().join('|');
const groups = new Map();
for (const f of rest) {
  const k = keyOf(f);
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(f);
}
const alias = [];
const unclassified = [];
for (const g of groups.values()) {
  if (g.length > 1) alias.push(g); else unclassified.push(g[0]);
}

// --- LEDGER (canon section 8-8) ------------------------------------------
// A registered FAMILY, never an individual flag.
//
// The first attempt inferred it: "the same choice also produces a stat effect,
// so the flag is only a record". That excused 320 of the 409 unread flags -
// four fifths. Almost every choice produces a stat, so the proof was too cheap,
// and a gate that stops being red because it stopped looking is worse than a
// red gate. It also mis-sorted chapter_NN_completed, which is CONSUMED.
//
// To register a family you must give: a NAME RULE (not a single flag), proof
// that EVERY choice writing it carries a real effect, and a reason it may go
// unread. Individual exemptions add up to a blanket one.
//
// p4.recall_* is deliberately NOT registered. It looks similar, but those flags
// record a P1-P3 history converted into P4 score, and canon section 8-3 settled
// that conversion as "the recall is the bridge". A bridge whose crossing log has
// no reader yet is PENDING or DEAD - not a design decision to never read it.
// When the character of a family is unclear it is not LEDGER.
// Registered families (canon section 8-10). A family, never a single flag:
// exempting one at a time ends in exempting all of them. Registration needs a
// NAME RULE, proof that EVERY writing choice carries a real effect, and a reason.
//
// Why the registry and not the earlier inference: "the same choice also has a
// stat effect" excused 320 of 409 unread flags, and 242 of those 320 names occur
// exactly once. A one-off is not an idiom - an idiom repeats by definition. The
// inference also mis-sorted ch05_relay_bypass, which endingReceipt.ts reads.
// Registered families (canon sections 8-8, 8-10, 8-13). A family, never a single
// flag: exempting one at a time ends in exempting all of them. Registration needs
// a NAME RULE, proof that EVERY writing choice carries a real effect, and a reason.
//
// "A real effect" means any op other than set_flag / clear_flag. It is deliberately
// NOT a whitelist - an earlier whitelist omitted set_value and reported the five
// CH20 ending choices as effect-less, when what they set is the epilogue and the
// voice anchor. A whitelist goes quietly stale every time a new op appears.
//
// The route families were registered, withdrawn, and reinstated. The withdrawal
// came from measuring the glob chNN_route_* - sixteen families - and attributing
// its 19 effect-less sites to the five registered ones. Per family: official,
// broker, witness, order and solidarity have zero. The failures all sit in audit /
// evidence / reserve / writer / lower, which are not registered (see WI-54).
const LEDGER_FAMILIES = [
  { name: 'chNN_prep_N', test: (f) => /^ch\d\d_prep_\d+$/.test(f),
    reason: 'the prep choice carries checkpoint_auth / stamp_auth / flood_pressure' },
  { name: 'chNN_chapter_closed', test: (f) => /^ch\d\d_chapter_closed$/.test(f),
    reason: 'distinct from chapter_NN_completed, which the engine does read' },
  { name: 'pN.anchor_*', test: (f) => /^p[1-4]\.anchor_[a-z_]+$/.test(f),
    reason: 'chNN_anchor_secured carries whether the anchor was taken; this names which one' },
  { name: 'pN.chNN_anchor_*', test: (f) => /^p[1-4]\.ch\d\d_anchor_[a-z_]+$/.test(f),
    reason: 'same shape - an identifier beside a real effect' },
  { name: 'chNN_route_official', test: (f) => /^ch\d\d_route_official$/.test(f),
    reason: 'the same choice sets route.current and raises official_lane' },
  { name: 'chNN_route_broker', test: (f) => /^ch\d\d_route_broker$/.test(f),
    reason: 'same choice sets route.current and raises broker_lane' },
  { name: 'chNN_route_witness', test: (f) => /^ch\d\d_route_witness$/.test(f),
    reason: 'same choice sets route.current and raises witness_chain' },
  { name: 'chNN_route_order', test: (f) => /^ch\d\d_route_order$/.test(f),
    reason: 'same choice sets route.current and raises the order lane' },
  { name: 'chNN_route_solidarity', test: (f) => /^ch\d\d_route_solidarity$/.test(f),
    reason: 'same choice sets route.current and raises the solidarity lane' },
  // The recall family splits. Eighteen branches convert a P1-P3 history into a P4
  // score, so the stat carries the crossing and the flag only names which bridge.
  // The six standalone / lineage_without_ending branches carry NO effect - correctly,
  // because there is no prior part to convert. That makes the flag the only record
  // of them, and a sole record is read or it is dead. It cannot be LEDGER: LEDGER
  // excuses a flag BECAUSE the stat already says it.
  { name: 'p4.recall_pN_* (converted branches)',
    test: (f) => /^p4\.recall_p[123]_/.test(f) && !/_standalone$|_unknown$|_lineage_without_ending$/.test(f),
    reason: 'the recall converts prior-part history into a P4 score; the flag names which branch' }
];
const ledgerFamilyOf = (f) => LEDGER_FAMILIES.find((fam) => fam.test(f));

// --- canon citation index ------------------------------------------------
// Built by the canon owner (FLAG_CITATION_INDEX.json). CITED was reviewed by
// hand; WEAK and MENTION_ONLY are unreviewed machine verdicts, and the index is
// string matching, so it cannot see the axis formulas in campaignHandoff.ts.
// That is why the data verdict runs FIRST and CONSUMED wins over any index row.
const IDX = 'private/story/world/story-bible/FLAG_CITATION_INDEX.json';
const index = fs.existsSync(IDX)
  ? new Map(JSON.parse(fs.readFileSync(IDX, 'utf8')).flags.map((r) => [r.flag, r]))
  : new Map();

// A PENDING flag needs a WI that owns its deadline. When that WI closes and the
// flag is still unread, it drops to DEAD and the gate fails - so "planned"
// cannot become a permanent exemption.
const DEADLINE = new Map([
  ['p4.ch18_capsule_matched', 'WI-52'],
  ['p3.witness_capsule_carried', 'WI-52'],
  ['p4.ch19_price_of_pass_named', 'WI-53'],
  ['p4.ch20_slot_prescreen_exposed', 'WI-53'],
  ['p4.ch20_band_count_read', 'WI-53'],
  ['p4.ch20_core_seal_broken', 'WI-53'],
  ['p2.family_stub_matched', 'WI-53'],
  ['p2.ch07_roster_name_filled', 'WI-53'],
  ['p2.ch07_roster_name_blank', 'WI-53'],
  // Deadline moved WI-53 -> WI-52 -> WI-60, each time toward the item that can
  // actually pay: WI-52 built the five-input chain (U-4), but the fold itself is
  // U-7, which is WI-60. Asking "does closing THIS make the flag read?" is the
  // test; "is it related?" is not. WI-53 gave the other seven P4 outputs a
  // reader, but these five do not get one - they FOLD, into the staged
  // writer_testimony value at U-7, which cannot be built until U-4 (WI-52) lands.
  // Leaving the deadline on WI-53 would have dropped all five to DEAD the moment
  // WI-53 closed, which is the self-voiding rule firing on the wrong owner.
  //
  // canon names the aggregate these five fold into (U-7). Note it wants a STAGED
  // value, not five booleans: writer_testimony rises "one step", and the 2x2
  // quadrants are the steps. Folding them as booleans would leave CH19 and CH20
  // recombining the quadrants, putting that rule in two places.
  ['p4.hearing_witness_backed', 'WI-60'],
  ['p4.hearing_witness_alone', 'WI-60'],
  ['p4.hearing_paper_alone', 'WI-60'],
  ['p4.hearing_alone', 'WI-60'],
  ['p4.hearing_hidden_ledger', 'WI-60']
]);

// Agreed classifications the mechanical test cannot reproduce. The CH02 pair is
// constant only once you know all three resolution paths write it and NR-06/NR-07
// are reachable only through NR-04 or NR-05. A per-event test cannot see that, so
// it is pinned here together with the reasoning.
const PINNED_DEGENERATE = new Set(['baek_dohyeong_network_disabled', 'baek_dohyeong_resolved_p1']);
const PINNED_ALIAS = new Map([['baek_dohyeong_expelled', 'baek_forge_destroyed']]);

const aliasPinned = [];
// A deadline that has already passed is not a deadline.
//
// PENDING means "unread, but a named WI owns getting it read". The rule has
// always been that when that WI closes with the flag still unread, PENDING
// drops to DEAD and the gate fails - otherwise "planned" is a permanent
// exemption. That rule was written down and never implemented: this file marked
// anything with a deadline as PENDING and never asked whether the deadline had
// come and gone. p4.ch18_capsule_matched sat PENDING against a closed WI-52.
//
// The register is the source of truth for whether a WI is closed.
const closedWi = new Set();
try {
  const reg = fs.readFileSync('docs/story/DEFECT_REGISTER.csv', 'utf8').split(/\r?\n/);
  const head = reg[0].split(",");
  const idIdx = head.indexOf("item_id");
  const stateIdx = head.indexOf("state");
  for (const line of reg.slice(1)) {
    const f = line.split(",");
    if (f[idIdx] && f[stateIdx] === "Closed") closedWi.add(f[idIdx]);
  }
} catch { /* register unreadable - treat every deadline as still open */ }

const overdue = [];

const pending = [];
const dead = [];
const toCanon = [];
const ledgerOnly = [];
for (const f of unclassified) {
  if (PINNED_DEGENERATE.has(f)) { degenerate.push(f); continue; }
  if (PINNED_ALIAS.has(f)) { aliasPinned.push(f + '  ==  ' + PINNED_ALIAS.get(f)); continue; }
  if (ledgerFamilyOf(f)) { ledgerOnly.push(f); continue; }
  const row = index.get(f);
  const v = row?.verdict;
  if (v === 'CITED') {
    if (DEADLINE.has(f)) {
      const wi = DEADLINE.get(f);
      if (closedWi.has(wi)) { overdue.push(`${f}  <- ${wi} is closed and it is still unread`); dead.push(f); continue; }
      pending.push(`${f}  <- ${wi}  ${row.citation.doc}:${row.citation.line}`);
    }
    else toCanon.push(`${f}  CITED but no deadline WI  ${row.citation.doc}:${row.citation.line}`);
  } else if (v === 'WEAK') {
    toCanon.push(`${f}  WEAK - needs individual judgement`);
  } else if (DEADLINE.has(f)) {
    const wi = DEADLINE.get(f);
    if (closedWi.has(wi)) { overdue.push(`${f}  <- ${wi} is closed and it is still unread`); dead.push(f); continue; }
    pending.push(`${f}  <- ${wi}  (deadline set here, not yet in the index)`);
  } else {
    dead.push(f);
  }
}

// The citation index and this classifier cover different universes: the index
// holds every flag canon NAMES, this holds every flag data WRITES. A flag canon
// specifies that no chapter writes is not an orphan - it is an unbuilt feature.
// Merging the two hides the larger of the two backlogs.
// Some names canon cites are STATS, not flags - p4.ch18_writer_testimony and
// p4.successor_mandate are registry entries carrying a value. "No chapter writes
// this flag" is the wrong question for them: nothing ever will, because they are
// not flags. Counting them as unbuilt features makes the backlog look larger than
// it is and points the next person at a fix that does not apply.
let statKeys = new Set();
try {
  statKeys = new Set(JSON.parse(fs.readFileSync('private/content/data/stats.registry.json', 'utf8')).stats.map((x) => x.key));
} catch { /* registry unreadable - fall back to counting everything */ }

const written = new Set(all);
const unimplemented = [...index.values()]
  // A flag can also be DERIVED in code rather than set in chapter data
  // (part1_evidence_bundle_complete is computed in campaignHandoff.ts and read
  // by survival.ts). Data + code assembly + code derivation - three origins.
  .filter((r) => r.verdict === 'CITED' && !written.has(r.flag) && !code.includes(r.flag) && !statKeys.has(r.flag))
  .map((r) => `${r.flag}  ${r.citation.doc}:${r.citation.line}`);

// DEAD is a state, not a verdict. When U-1..U-9 land, some of these gain a reader.
// A list that lives only in stdout is a list nobody revisits, so it is written to
// disk and each run reports which entries have since been promoted.
const DEAD_FILE = 'docs/story/dead-flags.json';
let previousDead = [];
try { previousDead = JSON.parse(fs.readFileSync(DEAD_FILE, 'utf8')).flags ?? []; } catch { /* first run */ }
// Left the DEAD list since the last run. Two different reasons, and saying
// "now has a reader" for both would be false: a flag can gain a real consumer,
// or it can simply be reclassified (a family registration moves a batch to
// LEDGER without anything reading it). Report which.
const leftDead = previousDead.filter((f) => !dead.includes(f));
const nowRead = leftDead.filter((f) => consumed.includes(f));
const reclassified = leftDead.filter((f) => !consumed.includes(f));

console.log(`flags written   : ${all.length}`);
console.log(`  CONSUMED      : ${consumed.length}`);
console.log(`  DEGENERATE    : ${degenerate.length}`);
console.log(`  ALIAS         : ${alias.reduce((a, g) => a + g.length, 0) + aliasPinned.length}   in ${alias.length + aliasPinned.length} groups`);
console.log(`  LEDGER        : ${ledgerOnly.length}   (registered family - see LEDGER_FAMILIES)`);
console.log(`  PENDING       : ${pending.length}   (cited + named site + a deadline WI)`);
console.log(`  DEAD          : ${dead.length}`);
console.log(`  OVERDUE       : ${overdue.length}   (deadline WI closed, flag still unread - counted in DEAD)`);
overdue.forEach((o) => console.log('    ' + o));
console.log(`  UNIMPLEMENTED : ${unimplemented.length}   (canon names it, no chapter writes it)`);
console.log(`  left DEAD since last run: ${leftDead.length}   (gained a reader ${nowRead.length} / reclassified ${reclassified.length})`);
nowRead.forEach((f) => console.log(`    ${f}  now has a reader`));
console.log(`  -> canon owner: ${toCanon.length}   (WEAK, or cited with no deadline)`);

if (toCanon.length) {
  console.log('');
  console.log('needs the canon owner:');
  toCanon.sort().forEach((l) => console.log('  ' + l));
}
if (LIST) {
  console.log('');
  console.log('--- DEGENERATE ---');
  degenerate.sort().forEach((f) => console.log('  ' + f));
  console.log('');
  console.log('--- ALIAS ---');
  alias.forEach((g) => console.log('  ' + g.join('  ==  ')));
  console.log('');
  console.log('--- LEDGER ---');
  ledgerOnly.sort().forEach((f) => console.log('  ' + f));
  console.log('');
  console.log('--- PENDING ---');
  pending.sort().forEach((f) => console.log('  ' + f));
  console.log('');
  console.log('--- DEAD ---');
  dead.sort().forEach((f) => console.log('  ' + f));
}


if (process.argv.includes('--write')) {
  fs.writeFileSync(DEAD_FILE, JSON.stringify({
    note: 'DEAD = nothing reads it today. NOT permission to delete - removal needs the CLAUDE.md section 4 evidence packet and its own approval (WI-29/WI-30).',
    regenerate: 'node scripts/story/classify-orphan-flags.mjs --write',
    surfaces_checked: ['chapter data conditions', 'code literal', 'code assembled (enumerated)', 'code derived'],
    count: dead.length,
    flags: dead.slice().sort()
  }, null, 2) + String.fromCharCode(10), 'utf8');
  console.error('-> ' + DEAD_FILE);
}
