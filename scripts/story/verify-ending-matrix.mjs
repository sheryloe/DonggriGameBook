// Ending-matrix INVENTORY. Screening only - this is not a gate.
//
//   node scripts/story/verify-ending-matrix.mjs
//
// Two of its three findings were investigated and settled on 2026-08-26. Read the
// output as a map, not as a defect list:
//
//   dead-end       Probed with every stat at ZERO, which is not a state the game
//                  can reach - the path itself forces accumulation. This over-
//                  reports. The authoritative floor check is
//                  scripts/story/verify-p4-verdict-chain.mjs (WI-31 / WI-32).
//
//   identity-relay NOT a defect (WI-01, disproven). The chNN_ending_* flag is not
//                  a redundant echo: with CH16-19 lane floors at 8-12 against a
//                  threshold of 3, removing it lets the top-priority lane ending
//                  always win, and ARCHIVE_OF_ABSENCE@97 / LAST_RECEIVER@96 become
//                  permanently unreachable. Canon (CANON_APPENDIX_01_20.md:47-49)
//                  calls those two "누적 메타 렌즈", not failure states.
//
//   menu           NOT a defect in CH20. P4's promise is 「공개 심판대에서 선별을
//                  판결한다」, so choosing the verdict IS the player's agency.
//                  CH10/CH15 were never menus - their closes are state-partitioned.
//
// Reachability is verified by scripts/story/verify-ending-reachability.mjs.
// Exits 0 always; it reports, it does not judge.

import fs from 'node:fs';

const CH = Array.from({ length: 20 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));
const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));

// ---- conditions --------------------------------------------------------
// One condition string is an AND-term; `|` inside it is OR; `!` negates.
function parseAtom(s) {
  const neg = s.startsWith('!');
  const body = neg ? s.slice(1) : s;
  const m = body.match(/^(.*?)(>=|<=|=|>|<)(.*)$/);
  if (m && !body.startsWith('flag:')) {
    return { kind: 'cmp', key: m[1].trim(), op: m[2], value: m[3].trim(), neg };
  }
  return { kind: 'flag', key: body.replace(/^flag:/, ''), neg };
}
const parseCond = (c) => String(c).split('|').map((s) => parseAtom(s.trim()));

// Evaluate one atom against a probe state.
function evalAtom(a, flagsTrue, numbers) {
  if (a.kind === 'flag') {
    const v = flagsTrue.has(a.key);
    return a.neg ? !v : v;
  }
  const lhs = Object.prototype.hasOwnProperty.call(numbers, a.key) ? numbers[a.key] : 0;
  const rhsNum = Number(a.value);
  let r;
  if (Number.isNaN(rhsNum)) {
    // enum comparison such as route.current=official_lane
    r = a.op === '=' ? String(lhs) === a.value : false;
  } else if (a.op === '>=') r = lhs >= rhsNum;
  else if (a.op === '<=') r = lhs <= rhsNum;
  else if (a.op === '>') r = lhs > rhsNum;
  else if (a.op === '<') r = lhs < rhsNum;
  else r = lhs === rhsNum;
  return a.neg ? !r : r;
}
const evalChoice = (ch, flagsTrue, numbers) =>
  (ch.conditions || []).every((cond) => parseCond(cond).some((a) => evalAtom(a, flagsTrue, numbers)));

// ---- which flags does an event's gating mention? ------------------------
function eventFlags(chs) {
  const s = new Set();
  for (const ch of chs) for (const cond of ch.conditions || []) {
    for (const a of parseCond(cond)) if (a.kind === 'flag') s.add(a.key);
  }
  return s;
}
// Exclusive selectors: a choice demanding exactly one of these defines a branch.
function branchesOf(chs) {
  const sel = new Map(); // selector -> choices requiring it
  const shared = [];
  for (const ch of chs) {
    const keys = [];
    for (const cond of ch.conditions || []) {
      const atoms = parseCond(cond);
      if (atoms.length !== 1) continue;
      const a = atoms[0];
      if (a.kind === 'flag' && !a.neg && /execution_lock_/.test(a.key)) keys.push({ t: 'flag', k: a.key });
      if (a.kind === 'cmp' && a.key === 'route.current' && a.op === '=' && !a.neg) keys.push({ t: 'route', k: a.value });
    }
    if (keys.length === 1) {
      const id = keys[0].t === 'flag' ? keys[0].k : `route.current=${keys[0].k}`;
      if (!sel.has(id)) sel.set(id, { sel: keys[0], choices: [] });
      sel.get(id).choices.push(ch);
    } else shared.push(ch);
  }
  if (!sel.size) return [{ id: '(single)', sel: null, choices: shared }];
  return [...sel.entries()].map(([id, v]) => ({ id, sel: v.sel, choices: [...v.choices, ...shared] }));
}

// ---- setters of this chapter's own ending flags -------------------------
function endingFlagSetters(chapter) {
  const out = new Map();
  const re = new RegExp(`^${chapter.chapter_id.toLowerCase()}_ending_[a-z]$`);
  for (const e of chapter.events || []) for (const ch of e.choices || []) {
    for (const eff of ch.effects || []) {
      const t = String(eff.target || '').replace(/^flag:/, '');
      if (re.test(t)) {
        if (!out.has(t)) out.set(t, []);
        out.get(t).push({ choice: ch.choice_id, conditions: ch.conditions || [] });
      }
    }
  }
  return out;
}

let deadEnds = 0;
let pureRelays = 0;
let menus = 0;

for (const cid of CH) {
  const c = load(cid);
  const matrix = c.ending_matrix || [];
  const setters = endingFlagSetters(c);
  const out = [];

  // --- dead-end -------------------------------------------------------
  for (const e of c.events || []) {
    if (!/RESULT|VERDICT|DRAFT/.test(e.event_id)) continue;
    const chs = e.choices || [];
    if (chs.length < 1) continue;
    if (chs.some((ch) => !(ch.conditions || []).length)) continue; // an always-open option exists

    const allFlags = eventFlags(chs);
    for (const br of branchesOf(chs)) {
      // Probe: every mentioned flag TRUE, every number 0.
      // In a branch, only that branch's selector is TRUE among the exclusive set.
      const exclusive = new Set(
        branchesOf(chs).filter((b) => b.sel && b.sel.t === 'flag').map((b) => b.sel.k),
      );
      const flagsTrue = new Set([...allFlags].filter((f) => !exclusive.has(f)));
      const numbers = {};
      if (br.sel) {
        if (br.sel.t === 'flag') flagsTrue.add(br.sel.k);
        else numbers['route.current'] = br.sel.k;
      }
      const open = br.choices.filter((ch) => evalChoice(ch, flagsTrue, numbers));
      if (!open.length) {
        deadEnds += 1;
        const tag = br.id === '(single)' ? '' : ` [${br.id}]`;
        out.push(`    DEAD-END  ${e.event_id}${tag}`);
        out.push(`                probe: all gating flags set, all stats 0 -> 0 of ${br.choices.length} choices open`);
        for (const ch of br.choices) out.push(`                  ${ch.choice_id}: ${JSON.stringify(ch.conditions)}`);
      }
    }
  }

  // --- identity relay -------------------------------------------------
  for (const m of matrix) {
    for (const cond of m.conditions || []) {
      for (const atom of parseCond(cond)) {
        if (atom.kind !== 'flag' || !setters.has(atom.key)) continue;
        const src = setters.get(atom.key);
        const setterConds = new Set(src.flatMap((s) => s.conditions.map(String)));
        const endConds = new Set((m.conditions || []).map(String).filter((x) => x !== cond));
        const pure = [...setterConds].every((sc) => endConds.has(sc));
        if (pure) pureRelays += 1;
        out.push(`    ${pure ? 'PURE RELAY ' : 'partial    '} ${m.ending_id}  <- ${atom.key}  set by ${src.map((s) => s.choice).join(', ')}`);
      }
    }
  }

  // --- menu -----------------------------------------------------------
  const verdict = (c.events || []).find((e) => /VERDICT$/.test(e.event_id));
  if (verdict) {
    const brs = branchesOf(verdict.choices || []);
    const agnostic = (verdict.choices || []).filter((ch) => {
      const t = (ch.conditions || []).some((cond) => parseCond(cond).length > 1
        && parseCond(cond).every((a) => a.kind === 'flag' && /execution_lock_/.test(a.key)));
      return t;
    });
    if (brs.length > 1 && agnostic.length) {
      menus += 1;
      out.push(`    MENU  ${verdict.event_id}: up to ${1 + agnostic.length} endings open at once`);
      out.push(`            lock-agnostic: ${agnostic.map((a) => a.choice_id).join(', ')}`);
    }
  }

  if (out.length) {
    console.log(`\n=== ${cid}  ${c.title}${matrix.length ? `  (endings: ${matrix.length})` : ''} ===`);
    out.forEach((l) => console.log(l));
  }
}

console.log(`\nzero-probe dead-ends: ${deadEnds}   identity-relays: ${pureRelays}   menus: ${menus}`);
console.log('screening only - gates are verify-p4-verdict-chain.mjs and verify-ending-reachability.mjs.');
process.exit(0);
