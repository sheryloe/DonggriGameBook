// WI-42 gate: prose must not assume someone survived who may not have.
//
//   node scripts/story/verify-survivor-presupposition.mjs
//
// Kim Ara's survival is a branch: EV_CH05_KIM_ARA/ch05_ara_first sets
// ch05_kim_ara_alive, and the other branch does not. A later chapter that
// narrates her acting, with no condition on that flag, tells a player who let
// her die that she is there.
//
// One such line existed - CH08's witness route had her scanning the torn ledger,
// unconditionally, in an event whose cast list did not even include her. It was
// the only one in ch06-ch20.
//
// Scene blocks now share the event/choice requirement-expression contract. A
// survivor's speech or action is honest when its block requires the alive flag;
// a narration block that requires the inverse flag may name the missing person
// while recording the loss. Event-level and choice-level conditions remain valid
// licences as well. Unconditional speech/name-action prose must still fail.
//
// The check is deliberately narrow: a character whose survival is conditional,
// named in prose in a chapter after the branch, in an event that neither gates
// on the flag nor lists them in its cast.
//
// Read-only.

import fs from 'node:fs';

// `after` skipped the branch chapter itself, and that is where the branch is - the
// remainder of CH05 after EV_CH05_KIM_ARA is downstream of the decision just like
// CH06 is. Two blocks there had her speaking on the branch where she is never
// rescued. `branch_event` walks next_event_id from the decision and checks that tail.
const CONDITIONAL_SURVIVORS = [
  { npc: 'npc_kim_ara', name: '김아라', flag: 'ch05_kim_ara_alive', after: 5, branch_chapter: 'ch05', branch_event: 'EV_CH05_KIM_ARA' }
];

// Requirement arrays are ANDed, while `|` inside one string is OR. Therefore an
// expression such as `route.safe|flag:...` does not guarantee survival. A state
// is required only when one AND term consists solely of that exact atom.
function requiresFlagState(conditions, atom) {
  return (conditions || []).some((expression) => {
    const alternatives = String(expression).split('|').map((part) => part.trim()).filter(Boolean);
    return alternatives.length > 0 && alternatives.every((entry) => entry === atom);
  });
}

function blockPresuppositions(block, survivor, eventAliveGated = false, eventLostGated = false) {
  if (eventAliveGated) return [];

  const aliveAtom = `flag:${survivor.flag}`;
  const lostAtom = `!flag:${survivor.flag}`;
  const aliveGated = requiresFlagState(block.conditions, aliveAtom);
  const lostNarration = (eventLostGated || requiresFlagState(block.conditions, lostAtom))
    && !block.speaker_id
    && ['narration', 'system'].includes(block.kind);
  if (aliveGated) return [];

  const found = [];
  // A missing survivor cannot speak even if the block is accidentally placed on
  // the loss branch. Only non-speaking loss narration receives the exception.
  if (block.speaker_id === survivor.npc) {
    found.push(`[speaks] ${(block.lines || [])[0] ?? ''}`);
  }
  if (!lostNarration) {
    for (const line of block.lines || []) {
      if (String(line).includes(survivor.name)) found.push(String(line));
    }
  }
  return found;
}

const predicateSelfTest = [
  ['alive-gated speaker', blockPresuppositions({ kind: 'dialogue', speaker_id: 'npc_kim_ara', conditions: ['flag:ch05_kim_ara_alive'], lines: ['살아 있다.'] }, CONDITIONAL_SURVIVORS[0]).length, 0],
  ['loss narration', blockPresuppositions({ kind: 'narration', conditions: ['!flag:ch05_kim_ara_alive'], lines: ['김아라의 자리는 비었다.'] }, CONDITIONAL_SURVIVORS[0]).length, 0],
  ['unconditional speaker', blockPresuppositions({ kind: 'dialogue', speaker_id: 'npc_kim_ara', lines: ['여기 있다.'] }, CONDITIONAL_SURVIVORS[0]).length > 0, true],
  ['unconditional name action', blockPresuppositions({ kind: 'narration', lines: ['김아라가 문을 열었다.'] }, CONDITIONAL_SURVIVORS[0]).length > 0, true],
  ['unconditional raw body action', blockPresuppositions({ kind: 'narration', lines: ['김아라가 송신기를 켰다.'] }, CONDITIONAL_SURVIVORS[0]).length > 0, true],
  ['loss-gated raw body', blockPresuppositions({ kind: 'narration', lines: ['김아라의 자리는 비었다.'] }, CONDITIONAL_SURVIVORS[0], false, true).length, 0],
  ['loss-branch speaker', blockPresuppositions({ kind: 'dialogue', speaker_id: 'npc_kim_ara', conditions: ['!flag:ch05_kim_ara_alive'], lines: ['돌아왔다.'] }, CONDITIONAL_SURVIVORS[0]).length > 0, true],
  ['OR does not require alive', blockPresuppositions({ kind: 'dialogue', speaker_id: 'npc_kim_ara', conditions: ['route.safe|flag:ch05_kim_ara_alive'], lines: ['여기 있다.'] }, CONDITIONAL_SURVIVORS[0]).length > 0, true]
].filter(([, got, want]) => got !== want);

function firstEventByNode(doc) {
  return new Map((doc.nodes || [])
    .map((node) => [node.node_id, (node.event_ids || [])[0]])
    .filter(([, eventId]) => Boolean(eventId)));
}

function applyFlagEffects(state, effects, flag) {
  let next = state;
  for (const effect of effects || []) {
    if (effect.target !== `flag:${flag}`) continue;
    if (effect.op === 'clear_flag' || (effect.op === 'set_flag' && effect.value === false)) next = 'lost';
    if (effect.op === 'set_flag' && effect.value === true) next = 'alive';
  }
  return next;
}

function flowEdges(item, nodeEntries, state, flag) {
  if (!item) return [];
  const completeState = applyFlagEffects(
    applyFlagEffects(state, item.on_enter_effects, flag),
    item.on_complete_effects,
    flag
  );
  const eventTarget = (eventId, nodeId, effects = []) => {
    const targetId = eventId || nodeEntries.get(nodeId);
    return targetId ? [{ id: targetId, state: applyFlagEffects(completeState, effects, flag) }] : [];
  };
  const edges = [];
  edges.push(...eventTarget(item.next_event_id, item.next_node_id, item.combat?.victory_effects));
  edges.push(...eventTarget(item.fail_event_id, null, item.combat?.defeat_effects));
  edges.push(...eventTarget(item.setback_event_id, null, item.combat?.defeat_effects));
  edges.push(...eventTarget(item.combat?.fail_event_id, null, item.combat?.defeat_effects));
  edges.push(...eventTarget(item.combat?.setback_event_id, item.combat?.next_node_id, item.combat?.defeat_effects));
  for (const choice of item.choices || []) {
    edges.push(...eventTarget(choice.next_event_id, choice.next_node_id, choice.effects));
    edges.push(...eventTarget(choice.fail_event_id, null, choice.effects));
    edges.push(...eventTarget(choice.setback_event_id, null, choice.effects));
  }
  return edges;
}

// Events reachable from the decision, within its own chapter. Runtime flow can
// cross by event id, fail/setback combat edges, or by selecting a node whose
// first event becomes the next entry point.
function downstream(chapterId, fromEventId, flag) {
  const doc = JSON.parse(fs.readFileSync(`private/content/data/chapters/${chapterId}.json`, 'utf8'));
  const byId = Object.fromEntries((doc.events || []).map((e) => [e.event_id, e]));
  const nodeEntries = firstEventByNode(doc);
  const seen = new Set();
  const statesByEvent = new Map();
  const stack = byId[fromEventId] ? flowEdges(byId[fromEventId], nodeEntries, 'lost', flag) : [];
  while (stack.length) {
    const { id, state } = stack.pop();
    const visitKey = `${id}\u0000${state}`;
    if (!id || seen.has(visitKey) || !byId[id]) continue;
    seen.add(visitKey);
    if (!statesByEvent.has(id)) statesByEvent.set(id, new Set());
    statesByEvent.get(id).add(state);
    stack.push(...flowEdges(byId[id], nodeEntries, state, flag));
  }
  return [...statesByEvent].map(([id, states]) => ({ event: byId[id], states }));
}

let offences = 0;
for (const s of CONDITIONAL_SURVIVORS) {
  const scopes = [];
  if (s.branch_chapter && s.branch_event) {
    scopes.push({ cid: s.branch_chapter, events: downstream(s.branch_chapter, s.branch_event, s.flag) });
  }
  for (let i = s.after + 1; i <= 20; i += 1) {
    const cid = 'ch' + String(i).padStart(2, '0');
    const c = JSON.parse(fs.readFileSync(`private/content/data/chapters/${cid}.json`, 'utf8'));
    scopes.push({ cid, events: (c.events || []).map((event) => ({ event, states: new Set(['unknown']) })) });
  }
  for (const { cid, events } of scopes) {
    for (const { event: e, states } of events) {
      const pathAlive = states.size > 0 && [...states].every((state) => state === 'alive');
      const pathLost = states.size > 0 && [...states].every((state) => state === 'lost');
      const gated = pathAlive || requiresFlagState(e.conditions, `flag:${s.flag}`);
      const lostGated = pathLost || requiresFlagState(e.conditions, `!flag:${s.flag}`);
      const inCast = (e.npc_ids || []).includes(s.npc);
      // Two ways to presuppose someone: name them, or let them SPEAK. The second
      // is the stronger claim and was missed on the first pass - CH20's P1 recall
      // had Kim Ara delivering a line at the final judgment with no survival
      // condition anywhere on the event.
      const named = [];
      named.push(...blockPresuppositions({ kind: 'narration', lines: (e.text || {}).body || [] }, s, gated, lostGated));
      for (const b of (e.text || {}).scene_blocks || []) {
        named.push(...blockPresuppositions(b, s, gated, lostGated));
      }
      // A mention inside a CHOICE is licensed by that choice's own condition, not
      // the event's. Checking only event conditions flagged a correctly gated
      // choice - the CH06 entry option that exists precisely because she lived.
      for (const ch of e.choices || []) {
        const choiceGated = requiresFlagState(ch.conditions, `flag:${s.flag}`);
        if (choiceGated) continue;
        for (const field of [ch.label, ch.preview, ch.gain_label, ch.cost_label, ch.risk_label]) {
          if (field && String(field).includes(s.name)) named.push(String(field));
        }
      }
      if (!named.length) continue;
      // Being in the cast is not a licence on its own, but a gated event is fine,
      // and a line spoken TO them in a scene they are cast in is a different case.
      if (gated) continue;
      offences += 1;
      console.log(`  ${cid}/${e.event_id}  names ${s.name} with no ${s.flag} condition  (in cast: ${inCast ? 'yes' : 'no'})`);
      named.slice(0, 2).forEach((l) => console.log(`      "${l.slice(0, 60)}"`));
    }
  }
}

console.log(`conditional survivors tracked : ${CONDITIONAL_SURVIVORS.length}`);
console.log(`predicate self-test failures   : ${predicateSelfTest.length}   (gate: must be 0)`);
console.log(`ungated presuppositions       : ${offences}   (gate: must be 0)`);
predicateSelfTest.forEach(([name]) => console.log(`  ! predicate self-test failed: ${name}`));
process.exit(predicateSelfTest.length + offences > 0 ? 1 : 0);
