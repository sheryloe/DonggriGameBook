// WI-57: turn a choice that changes numbers into a choice that changes the scene.
//
//   node scripts/story/apply-outcome-scenes.mjs <delivery.json> [--dry]
//
// 147 events offer a real choice, produce different flags or stats, and send every
// option to the same next event. The outcome already differs; only the screen
// hides it. scene_blocks hang off the EVENT, so a per-choice scene needs its own
// event - the pattern ch01 already used 28 times and ch06-ch20 used zero.
//
// Delivery format (canon owner writes these) - either shape:
//   { "chapter": "ch01", "scenes":  [ {...} ] }
//   { "chapters": { "ch01": [ {...} ], "ch02": [ {...} ] } }
// and a scene names its new event either way:
//   { "event_id", "choice_id", "narration": ["", ""],
//     "outcome_event_id": "EV_X_OUTCOME_Y"   // or  "suffix": "Y" }
//
// What this does per scene:
//   1. creates EV_<event>_OUTCOME_<suffix> carrying the narration
//   2. its single continue choice goes where the original choice went
//   3. repoints the original choice at the new event
//
// So the flow gains a beat and loses nothing: same destination, one scene in
// between. Effects stay on the original choice - moving them would change when
// they apply relative to the scene the player is reading.
//
// Refuses rather than guesses: unknown event, unknown choice, an id that already
// exists, or a chapter whose JSON does not round-trip all stop the run.

import fs from 'node:fs';

const keyOf = (s) => String(s).replace(/^!/, '').replace(/^flag:/, '').replace(/^item:/, '').replace(/(>=|<=|=|>|<).*$/, '').trim();

const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const DRY = process.argv.includes('--dry');
if (!file) { console.error('usage: apply-outcome-scenes.mjs <delivery.json> [--dry]'); process.exit(2); }

const SKIP_EXISTING = process.argv.includes('--skip-existing');
const delivery = JSON.parse(fs.readFileSync(file, 'utf8'));

// One file may carry several chapters. Each chapter is written on its own, so a
// refusal in one does not half-apply another.
const batches = delivery.chapters
  ? Object.entries(delivery.chapters).map(([cid, scenes]) => ({ cid, scenes }))
  : [{ cid: delivery.chapter, scenes: delivery.scenes ?? [] }];

let totalCreated = 0;
let totalSkipped = 0;
let failed = 0;

for (const batch of batches) {
  const r = applyChapter(batch.cid, batch.scenes);
  totalCreated += r.created;
  totalSkipped += r.skipped;
  if (r.failed) failed += 1;
}
console.log(`
total: ${totalCreated} created, ${totalSkipped} already present, ${failed} chapter(s) refused`);
process.exit(failed > 0 ? 1 : 0);

function applyChapter(cid, scenes) {
const P = `private/content/data/chapters/${cid}.json`;

const raw = fs.readFileSync(P, 'utf8');
if (JSON.stringify(JSON.parse(raw), null, 2) + '\n' !== raw) {
  console.error(`${cid}: round-trip mismatch - refusing to rewrite`);
  return { created: 0, skipped: 0, failed: true };
}
const doc = JSON.parse(raw);
const byId = new Map((doc.events || []).map((e) => [e.event_id, e]));

const problems = [];
const created = [];
let skipped = 0;

for (const s of scenes || []) {
  const ev = byId.get(s.event_id);
  if (!ev) { problems.push(`${s.event_id}: no such event`); continue; }
  const ch = (ev.choices || []).find((c) => c.choice_id === s.choice_id);
  if (!ch) { problems.push(`${s.event_id}/${s.choice_id}: no such choice`); continue; }
  const outId = s.outcome_event_id ?? `${s.event_id}_OUTCOME_${s.suffix}`;
  if (byId.has(outId)) {
    // Re-running a delivery that was partly applied. Reported, never silent: a
    // silent skip hides the case where the canon owner reused an id by mistake.
    if (SKIP_EXISTING) { skipped += 1; console.log(`  ${cid}  ${outId}  already present, skipped`); continue; }
    problems.push(`${outId}: already exists (pass --skip-existing to continue past it)`);
    continue;
  }
  if (!Array.isArray(s.narration) || !s.narration.length) { problems.push(`${outId}: no narration`); continue; }

  const dest = ch.next_event_id ?? ev.next_event_id ?? null;

  // The outcome event is reachable only through this one choice, so the choice's
  // precondition IS the event's precondition - and an event created with an empty
  // conditions list does not say so. EV_CH06_ENTRY_OUTCOME_ARA narrated Kim Ara
  // speaking while the survival guarantee sat one level up, on the choice.
  //
  // Not every condition survives the trip: a choice can invalidate its own gate
  // (noise<140 on a choice that adds noise; item:x>=1 on a choice that spends x).
  // By the time the scene is entered those are false. Copy only the conditions
  // whose keys this choice's own effects do not touch.
  const effectKeys = new Set((ch.effects ?? []).map((f) => keyOf(String(f.target ?? ''))));
  const carried = (ch.conditions ?? []).filter((cond) => {
    if (!String(cond).trim()) return false;
    return !String(cond).split(/[|&]/).map(keyOf).filter(Boolean).some((k) => effectKeys.has(k));
  });
  const lower = outId.toLowerCase();
  const outcome = {
    event_id: outId,
    event_type: 'story',
    node_id: ev.node_id,
    title: s.title ?? `${ev.title ?? ''} 결과`.trim(),
    repeatable: false,
    once_per_run: true,
    priority: ev.priority ?? 50,
    conditions: carried,
    presentation: { ...(ev.presentation ?? {}) },
    text: {
      summary: s.narration[0],
      body: [...s.narration],
      scene_blocks: [{ block_id: `${lower}_n1`, kind: 'narration', lines: [...s.narration] }],
      carry_line: s.carry_line ?? '이 선택의 결과는 다음 장면으로 그대로 이어진다.'
    },
    npc_ids: ev.npc_ids ?? [],
    loot_table_ids: [],
    choices: [{
      choice_id: `${s.choice_id}_continue`,
      label: s.continue_label ?? '이어서 나아간다',
      conditions: [],
      preview: s.continue_preview ?? '지금 남은 것을 안고 다음 장면으로 넘어간다.',
      effects: [],
      // canon 4-1: an outcome event's choice carries NO label and NO effect. This
      // applier used to stamp risk_label '되돌릴 수 없다' on every continue choice,
      // and 416 of the game's 418 clause violations were that one line. The clause
      // predates the applier - it was not a rule we broke, it was a rule nobody
      // checked, because the check looked at event_type and 418 of the 596 outcome
      // events are typed `story`.
      next_event_id: dest
    }],
    on_enter_effects: [],
    on_complete_effects: [],
    next_event_id: dest
  };

  if (!DRY) {
    doc.events.push(outcome);
    byId.set(outId, outcome);
    ch.next_event_id = outId;
  }
  created.push(`${s.event_id}/${s.choice_id} -> ${outId}  (continues to ${dest})`);
}

if (problems.length) {
  console.error(`${cid}: ${problems.length} problem(s), nothing written for this chapter`);
  problems.forEach((p) => console.error('  ' + p));
  return { created: 0, skipped, failed: true };
}

if (!DRY) fs.writeFileSync(P, JSON.stringify(doc, null, 2) + '\n', 'utf8');
console.log(`${cid}: ${created.length} outcome scenes ${DRY ? '(dry run)' : 'created'}` + (skipped ? `, ${skipped} already present` : ''));
return { created: created.length, skipped, failed: false };
}
