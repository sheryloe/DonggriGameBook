// WI-57 selection: where is the outcome already different and only the player
// cannot tell?
//
//   node scripts/story/measure-invisible-consequence.mjs
//   node scripts/story/measure-invisible-consequence.mjs --list
//
// Measurement, never a gate. Exits 0.
//
// The first cut for "which events deserve a scene" was positional - anchors,
// bosses, results. That picks by where a thing sits, not by whether the choice
// there carries weight, and it is the same mistake as registering a flag family
// from one chapter's sample.
//
// The rule used here instead (canon owner's):
//   1. every sibling choice leads to the SAME next event  - the scene never differs
//   2. the siblings produce DIFFERENT flags or stats       - mechanically they do differ
//   3. something later READS at least one of those outputs - the difference matters
//
// All three together mean the outcome already diverges and only the presentation
// hides it. Adding a scene there does not invent a consequence; it shows one that
// is already being computed. Condition 3 also excludes, on purpose, choices whose
// outputs nobody reads - those are a WI-16 question, not a scene question.
//
// No target count is set in advance: whatever this counts is the answer. Deciding
// "about fifty" first would only bend the rule toward fifty.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const LIST = process.argv.includes('--list');
const WRITE = process.argv.includes('--write');
const CH = Array.from({ length: 20 }, (_, i) => 'ch' + String(i + 1).padStart(2, '0'));
const load = (c) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${c}.json`, 'utf8'));
const strip = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').replace(/^item:/, '').trim();

// --- what is read anywhere (data conditions + code) -------------------------
const reads = new Set();
for (const cid of CH) {
  const c = load(cid);
  const q = [];
  for (const e of c.events || []) {
    q.push(...(e.conditions || []));
    for (const ch of e.choices || []) q.push(...(ch.conditions || []));
    for (const f of e.on_enter_effects || []) if (f.meta?.if) q.push(f.meta.if);
    for (const ch of e.choices || []) for (const f of ch.effects || []) if (f.meta?.if) q.push(f.meta.if);
  }
  for (const m of c.ending_matrix || []) q.push(...(m.conditions || []));
  for (const o of c.objectives || []) q.push(...(o.complete_when || []));
  for (const t of c.quest_tracks || []) q.push(...(t.unlock_when || []));
  for (const n of c.nodes || []) for (const cn of n.connections || []) q.push(...(cn.requires || []));
  for (const cond of q) {
    for (const atom of String(cond).split(/[|&]/)) {
      const k = strip(atom).replace(/(>=|<=|=|>|<).*$/, '').trim();
      if (k) reads.add(k);
    }
  }
}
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
const isRead = (k) => reads.has(k) || code.includes(k);

// --- the three conditions ---------------------------------------------------
const hits = [];
const perChapter = new Map();

for (const cid of CH) {
  const c = load(cid);
  for (const e of c.events || []) {
    const chs = e.choices || [];
    if (chs.length < 2) continue;

    // 1. all siblings land in the same place
    const nexts = new Set(chs.map((x) => x.next_event_id || e.next_event_id || ''));
    if (nexts.size > 1) continue;

    // 2. siblings produce different things
    const outputs = chs.map((ch) => (ch.effects || [])
      .filter((f) => f.op !== 'consume_slot')
      .map((f) => `${f.op}:${strip(f.target)}`)
      .sort().join(','));
    if (new Set(outputs).size < 2) continue;

    // 3. at least one produced key is read later
    const produced = new Set();
    for (const ch of chs) for (const f of ch.effects || []) produced.add(strip(f.target));
    const readKeys = [...produced].filter(isRead);
    if (!readKeys.length) continue;

    hits.push({
      cid,
      event_id: e.event_id,
      title: e.title ?? '',
      choices: chs.map((ch) => ({
        id: ch.choice_id,
        label: ch.label,
        produces: (ch.effects || []).filter((f) => f.op !== 'consume_slot')
          .map((f) => `${f.op} ${strip(f.target)}${f.value !== undefined && f.op === 'add_stat' ? '=' + f.value : ''}`)
      })),
      readKeys
    });
    perChapter.set(cid, (perChapter.get(cid) ?? 0) + 1);
  }
}

console.log(`events where the outcome already differs but the scene does not: ${hits.length}`);
console.log('');
console.log('chapter  count');
for (const cid of CH) {
  const n = perChapter.get(cid) ?? 0;
  if (n) console.log(`  ${cid}  ${String(n).padStart(5)}`);
}
const p1 = CH.slice(0, 5).reduce((a, c) => a + (perChapter.get(c) ?? 0), 0);
console.log(`\nP1 ${p1}   P2-P4 ${hits.length - p1}`);

if (LIST) {
  console.log('');
  for (const h of hits) {
    console.log(`${h.cid}/${h.event_id}  ${h.title}`);
    for (const c of h.choices) console.log(`    ${c.id}  "${c.label}"  ->  ${c.produces.join(' / ') || '(nothing)'}`);
    console.log(`    read later: ${h.readKeys.join(', ')}`);
  }
}

if (WRITE) {
  fs.writeFileSync('docs/story/invisible-consequence.json', JSON.stringify({
    note: 'WI-57 selection. Events where every sibling choice leads to the same next event, the siblings produce different flags/stats, and at least one of those outputs is read later. The consequence already diverges; only the presentation hides it.',
    rule: ['siblings share next_event_id', 'siblings produce different outputs', 'at least one output is read later'],
    regenerate: 'node scripts/story/measure-invisible-consequence.mjs --write',
    not_a_gate: 'Adding scenes here is a content programme, not remediation. Nothing is created until the user approves the scale.',
    count: hits.length,
    events: hits
  }, null, 2) + String.fromCharCode(10), 'utf8');
  console.error('-> docs/story/invisible-consequence.json');
}
