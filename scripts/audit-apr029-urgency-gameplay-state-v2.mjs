import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const selfTest = process.argv.includes("--self-test");
const jsonOnly = process.argv.includes("--json");

const PRESSURE = /(pressure|meter|risk|capacity|headcount|over_capacity|power|noise|contamination|temperature|thaw|flood|stability|load|countdown|deadline|queue|pursuit|injury|strain)/iu;
const LOSS_TARGET = /(pressure|risk|load|sacrifice|casualty|wound|injury|noise|contamination|thaw|overflow|pursuit|loss|debt|exposure|strain)/iu;
const EXPLICIT_LOCK_TARGET = /(route\.|locked|lock_|_lock|ending|epilogue|verdict|policy|mandate|responsib|lineage|handoff|closure|bias_exposed|score_override|preserved|abandoned|destroyed|burned|intact)/iu;
const ENDING_TARGET = /(?:^|\.)(?:ending_id|ending_epilogue_key|ending_audio_key|ending_voice_key|ending_voice_anchor)$/iu;
const LOSS_OPS = new Set(["sub_stat", "consume_slot", "remove_item", "clear_flag"]);
const IRREVERSIBLE_OPS = new Set(["set_route", "set_flag", "clear_flag", "set_value"]);
const RESULT_TYPES = new Set(["result", "outcome", "ending", "extraction"]);
const DECISION_BEATS = new Set(["decision", "moral_choice"]);
const HOOK_BEATS = new Set(["hook", "opening_pressure"]);

function readChapter(number) {
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  const relativePath = path.join("private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  const absolutePath = path.join(root, relativePath);
  const raw = fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, "");
  return { chapterId, relativePath: relativePath.replaceAll(path.sep, "/"), raw, data: JSON.parse(raw) };
}

function lineFor(chapter, needle) {
  const lines = chapter.raw.split(/\r?\n/u);
  const index = lines.findIndex((line) => line.includes(String(needle)));
  return `${chapter.relativePath}:${index >= 0 ? index + 1 : 1}`;
}

function evidence(chapter, needle, reason, extra = {}) {
  return { source: lineFor(chapter, needle), needle: String(needle), reason, ...extra };
}

function effectSignature(effect) {
  return `${effect?.op ?? ""}:${effect?.target ?? ""}:${JSON.stringify(effect?.value)}`;
}

function annotatedEventEffects(event) {
  const rows = [];
  const append = (effects, scope, choiceId = null) => {
    for (const effect of effects ?? []) rows.push({ event_id: event.event_id, choice_id: choiceId, scope, effect });
  };
  append(event.on_enter_effects, "on_enter");
  append(event.on_complete_effects, "on_complete");
  append(event.combat?.victory_effects, "combat_victory");
  append(event.combat?.defeat_effects, "combat_defeat");
  for (const choice of event.choices ?? []) append(choice.effects, "choice", choice.choice_id);
  return rows;
}

function chapterEffectRows(chapter) {
  return (chapter.data.events ?? []).flatMap(annotatedEventEffects);
}

function isPressureEffect(effect) {
  return Number.isFinite(effect?.value) && PRESSURE.test(effect?.target ?? "");
}

function isLossEffect(effect) {
  if (!effect) return false;
  if (LOSS_OPS.has(effect.op)) return true;
  return effect.op === "add_stat" && Number(effect.value) > 0 && LOSS_TARGET.test(effect.target ?? "");
}

function isExplicitLockEffect(effect) {
  if (!effect || !IRREVERSIBLE_OPS.has(effect.op)) return false;
  if (effect.op === "set_route") return true;
  return EXPLICIT_LOCK_TARGET.test(`${effect.target ?? ""}:${effect.value ?? ""}`);
}

function isEndingEffect(effect) {
  return ENDING_TARGET.test(effect?.target ?? "");
}

function eventMap(chapter) {
  return new Map((chapter.data.events ?? []).map((event) => [event.event_id, event]));
}

function entryEvent(chapter, eventsById = eventMap(chapter)) {
  const questEntry = (chapter.data.quest_tracks ?? []).find((track) => track.kind === "main")?.entry_event_id;
  const conventional = `EV_${chapter.chapterId}_ENTRY`;
  return eventsById.get(questEntry) ?? eventsById.get(conventional) ?? (chapter.data.events ?? [])[0] ?? null;
}

function successorIds(event, eventsById) {
  const ids = new Set();
  if (event?.next_event_id && eventsById.has(event.next_event_id)) ids.add(event.next_event_id);
  for (const choice of event?.choices ?? []) {
    if (choice.next_event_id && eventsById.has(choice.next_event_id)) ids.add(choice.next_event_id);
  }
  return [...ids].sort((left, right) => left.localeCompare(right));
}

function isTransparentWrapper(event) {
  if (!event || event.event_type !== "outcome") return false;
  const choices = event.choices ?? [];
  const effectCount = annotatedEventEffects(event).length;
  return choices.length <= 1 && effectCount === 0;
}

function traverseGraph(chapter, startId, { maxSemanticDepth = Number.POSITIVE_INFINITY, maxEvents = 1000 } = {}) {
  const eventsById = eventMap(chapter);
  if (!startId || !eventsById.has(startId)) return [];
  const queue = [{ event_id: startId, depth: 0, path: [startId] }];
  const bestDepth = new Map();
  const rows = [];
  while (queue.length > 0 && rows.length < maxEvents) {
    const current = queue.shift();
    if (current.depth > maxSemanticDepth) continue;
    const previousDepth = bestDepth.get(current.event_id);
    if (previousDepth !== undefined && previousDepth <= current.depth) continue;
    bestDepth.set(current.event_id, current.depth);
    const event = eventsById.get(current.event_id);
    rows.push({ event, depth: current.depth, path: current.path });
    const nextDepth = current.depth + (isTransparentWrapper(event) ? 0 : 1);
    for (const nextId of successorIds(event, eventsById)) {
      if (current.path.includes(nextId)) continue;
      queue.push({ event_id: nextId, depth: nextDepth, path: [...current.path, nextId] });
    }
    queue.sort((left, right) => left.depth - right.depth || left.event_id.localeCompare(right.event_id));
  }
  return rows;
}

function exactCinematicAnchor(chapter, acceptedBeats, eventsById = eventMap(chapter)) {
  for (const beat of chapter.data.chapter_cinematic?.beats ?? []) {
    if (acceptedBeats.has(beat.beat) && eventsById.has(beat.scene_id)) return beat.scene_id;
  }
  return null;
}

function visibleForEffect(effect, widgets) {
  const target = String(effect?.target ?? "");
  const shortTarget = target.replace(/^p[1-4]\./u, "");
  return widgets.some((widget) => target.includes(widget) || widget.includes(shortTarget));
}

function choiceIrreversibleRows(event, choice) {
  return (choice.effects ?? [])
    .filter((effect) => IRREVERSIBLE_OPS.has(effect.op))
    .map((effect) => ({ event_id: event.event_id, choice_id: choice.choice_id, scope: "choice", effect }));
}

function branchLockRows(event) {
  const choices = event.choices ?? [];
  const byChoice = choices.map((choice) => choiceIrreversibleRows(event, choice));
  const explicit = byChoice.flat().filter((row) => isExplicitLockEffect(row.effect));
  if (choices.length < 2) return explicit;

  const signatureSets = byChoice.map((rows) => new Set(rows.map((row) => effectSignature(row.effect))));
  const common = signatureSets.length === 0
    ? new Set()
    : new Set([...signatureSets[0]].filter((signature) => signatureSets.every((set) => set.has(signature))));
  const branchSpecific = byChoice.map((rows) => rows.filter((row) => !common.has(effectSignature(row.effect))));
  const nonempty = branchSpecific.filter((rows) => rows.length > 0);
  const uniqueBranches = new Set(nonempty.map((rows) => rows.map((row) => effectSignature(row.effect)).sort().join("|")));
  const divergent = nonempty.length >= 2 && uniqueBranches.size >= 2 ? nonempty.flat() : [];
  return dedupeEffectRows([...explicit, ...divergent]);
}

function dedupeEffectRows(rows) {
  const seen = new Set();
  return rows.filter((row) => {
    const key = `${row.event_id}|${row.choice_id ?? ""}|${row.scope}|${effectSignature(row.effect)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function chapterLockRows(chapter) {
  const rows = [];
  for (const event of chapter.data.events ?? []) {
    rows.push(...branchLockRows(event));
    rows.push(...annotatedEventEffects(event).filter((row) => row.scope !== "choice" && isExplicitLockEffect(row.effect)));
  }
  return dedupeEffectRows(rows);
}

function meaningfulChoice(event, choice) {
  const effects = choice.effects ?? [];
  const branchLocks = new Set(branchLockRows(event).map((row) => row.choice_id).filter(Boolean));
  return effects.some((effect) => isLossEffect(effect) || isPressureEffect(effect) || isExplicitLockEffect(effect))
    || branchLocks.has(choice.choice_id);
}

function decisionRank(event) {
  const choices = event.choices ?? [];
  if (choices.length < 2) return Number.NEGATIVE_INFINITY;
  const lockChoices = new Set(branchLockRows(event).map((row) => row.choice_id).filter(Boolean));
  const lossChoices = choices.filter((choice) => (choice.effects ?? []).some(isLossEffect));
  const pressureChoices = choices.filter((choice) => (choice.effects ?? []).some(isPressureEffect));
  const meaningfulChoices = choices.filter((choice) => meaningfulChoice(event, choice));
  if (meaningfulChoices.length < 2) return Number.NEGATIVE_INFINITY;
  const both = choices.filter((choice) => lockChoices.has(choice.choice_id) && (choice.effects ?? []).some(isLossEffect)).length;
  const idBonus = /VERDICT/u.test(event.event_id) ? 1000
    : /DECISION/u.test(event.event_id) ? 900
      : /HEARING/u.test(event.event_id) ? 800
        : /VOTE/u.test(event.event_id) ? 750
          : /ROUTE/u.test(event.event_id) ? 700
            : /ACTION/u.test(event.event_id) ? 600
              : /APPROACH/u.test(event.event_id) ? 500
                : /BOSS/u.test(event.event_id) ? 300
                  : 0;
  return lossChoices.length * 100
    + lockChoices.size * 80
    + both * 40
    + pressureChoices.length * 20
    + meaningfulChoices.length * 5
    + idBonus
    + Math.min(Number(event.priority ?? 0), 99) / 100;
}

function scoreHook(chapter) {
  const eventsById = eventMap(chapter);
  const entry = entryEvent(chapter, eventsById);
  if (!entry) return { entry_event_id: null, selected_event_id: null, runtime_reachable: false, evidence: [] };
  const graph = traverseGraph(chapter, entry.event_id, { maxSemanticDepth: 5, maxEvents: 80 });
  const reachableIds = new Set(graph.map((row) => row.event.event_id));
  const cinematicId = exactCinematicAnchor(chapter, HOOK_BEATS, eventsById);
  const cinematicReachable = Boolean(cinematicId && reachableIds.has(cinematicId));
  const fallback = graph.find(({ event }) => (event.choices ?? []).filter((choice) => meaningfulChoice(event, choice)).length >= 2)
    ?? graph.find(({ event }) => (event.choices ?? []).length >= 2)
    ?? graph[0];
  const selectedId = cinematicReachable ? cinematicId : fallback?.event.event_id ?? entry.event_id;
  const selectedNode = graph.find((row) => row.event.event_id === selectedId) ?? graph[0];
  const opening = graph.filter((row) => row.depth <= Math.min(5, (selectedNode?.depth ?? 0) + 1));
  const effectRows = opening.flatMap(({ event }) => annotatedEventEffects(event));
  const pressureRows = effectRows.filter((row) => isPressureEffect(row.effect));
  const lossRows = effectRows.filter((row) => isLossEffect(row.effect));
  const widgets = [...new Set(opening.flatMap(({ event }) => event.presentation?.widget_overrides ?? []))];
  const visiblePressure = pressureRows.filter((row) => visibleForEffect(row.effect, widgets));
  const selectedPath = selectedNode?.path ?? [];
  const refs = [evidence(chapter, entry.event_id, "runtime graph entry")];
  if (selectedId) refs.push(evidence(chapter, selectedId, `${cinematicReachable ? "cinematic" : "BFS fallback"} hook anchor`));
  if (pressureRows[0]) refs.push(evidence(chapter, pressureRows[0].effect.target, `reachable pressure ${effectSignature(pressureRows[0].effect)}`));
  return {
    entry_event_id: entry.event_id,
    selected_event_id: selectedId,
    selected_by: cinematicReachable ? "cinematic_hook_anchor" : "runtime_bfs_fallback",
    cinematic_anchor_id: cinematicId,
    cinematic_anchor_reachable: cinematicReachable,
    runtime_reachable: reachableIds.has(selectedId),
    semantic_depth: selectedNode?.depth ?? null,
    path: selectedPath,
    opening_event_ids: opening.map((row) => row.event.event_id),
    pressure_effect_count: pressureRows.length,
    loss_effect_count: lossRows.length,
    visible_pressure_effect_count: visiblePressure.length,
    evidence: refs
  };
}

function scoreDecision(chapter) {
  const eventsById = eventMap(chapter);
  const entry = entryEvent(chapter, eventsById);
  const graph = entry ? traverseGraph(chapter, entry.event_id) : [];
  const reachableIds = new Set(graph.map((row) => row.event.event_id));
  const cinematicId = exactCinematicAnchor(chapter, DECISION_BEATS, eventsById);
  const cinematicReachable = Boolean(cinematicId && reachableIds.has(cinematicId));
  const candidates = graph
    .map(({ event }) => ({ event, rank: decisionRank(event) }))
    .filter((row) => Number.isFinite(row.rank))
    .sort((left, right) => right.rank - left.rank || left.event.event_id.localeCompare(right.event.event_id));
  const anchor = cinematicReachable ? eventsById.get(cinematicId) : candidates[0]?.event ?? null;
  if (!anchor) return { event_id: null, selected_by: "none", chain_event_ids: [], loss_effect_count: 0, lock_effect_count: 0, evidence: [] };

  const chainGraph = traverseGraph(chapter, anchor.event_id, { maxSemanticDepth: 2, maxEvents: 40 });
  const chainEvents = chainGraph
    .map((row) => row.event)
    .filter((event, index) => index === 0 || decisionRank(event) > Number.NEGATIVE_INFINITY || /(?:ACTION|HEARING|VOTE|VERDICT)/u.test(event.event_id));
  const lossRows = dedupeEffectRows(chainEvents.flatMap(annotatedEventEffects).filter((row) => isLossEffect(row.effect)));
  const lockRows = dedupeEffectRows(chainEvents.flatMap((event) => branchLockRows(event)));
  const refs = [evidence(chapter, anchor.event_id, `${cinematicReachable ? "cinematic decision" : "semantic decision fallback"} anchor`)];
  if (lossRows[0]) refs.push(evidence(chapter, lossRows[0].effect.target, `decision-chain loss ${effectSignature(lossRows[0].effect)}`));
  if (lockRows[0]) refs.push(evidence(chapter, lockRows[0].effect.target, `decision-chain lock ${effectSignature(lockRows[0].effect)}`));
  return {
    event_id: anchor.event_id,
    selected_by: cinematicReachable ? "cinematic_decision_anchor" : "semantic_effect_rank",
    cinematic_anchor_id: cinematicId,
    cinematic_anchor_reachable: cinematicReachable,
    semantic_rank: cinematicReachable ? decisionRank(anchor) : candidates[0]?.rank ?? null,
    chain_event_ids: chainEvents.map((event) => event.event_id),
    loss_effect_count: lossRows.length,
    lock_effect_count: lockRows.length,
    loss_choice_ids: [...new Set(lossRows.map((row) => row.choice_id).filter(Boolean))],
    lock_choice_ids: [...new Set(lockRows.map((row) => row.choice_id).filter(Boolean))],
    evidence: refs
  };
}

function appendConditions(rows, values, location, ownerId) {
  for (const value of values ?? []) {
    if (typeof value === "string" && value.trim()) rows.push({ raw: value.trim(), location, owner_id: ownerId });
  }
}

function structuredConditions(chapter) {
  const rows = [];
  for (const event of chapter.data.events ?? []) {
    appendConditions(rows, event.conditions, "event.conditions", event.event_id);
    for (const choice of event.choices ?? []) {
      appendConditions(rows, choice.conditions, "choice.conditions", choice.choice_id);
    }
    for (const effectRow of annotatedEventEffects(event)) {
      appendConditions(rows, [effectRow.effect?.meta?.if], "effect.meta.if", effectRow.choice_id ?? event.event_id);
    }
  }
  for (const ending of chapter.data.ending_matrix ?? []) appendConditions(rows, ending.conditions, "ending_matrix.conditions", ending.ending_id);
  for (const objective of chapter.data.objectives ?? []) appendConditions(rows, objective.complete_when, "objective.complete_when", objective.objective_id);
  for (const track of chapter.data.quest_tracks ?? []) appendConditions(rows, track.unlock_when, "quest_track.unlock_when", track.quest_track_id);
  for (const node of chapter.data.nodes ?? []) {
    for (const connection of node.connections ?? []) appendConditions(rows, connection.requires, "connection.requires", `${node.node_id}->${connection.to}`);
  }
  return rows;
}

function conditionAtoms(conditionRow) {
  return String(conditionRow.raw)
    .split(/[|&]/u)
    .map((atom) => atom.trim().replace(/^!+/u, ""))
    .filter(Boolean)
    .map((atom) => {
      const match = atom.match(/^([^<>=!\s]+)\s*(<=|>=|=|<|>)?\s*(.*)$/u);
      return {
        ...conditionRow,
        atom,
        key: match?.[1] ?? atom,
        operator: match?.[2] ?? null,
        value: match?.[3] || null
      };
    });
}

function sourceEffectMatchesAtom(effect, atom) {
  if (!effect?.target || atom.key !== effect.target) return false;
  if (!atom.operator || atom.value === null) return true;
  if (!["set_route", "set_flag", "clear_flag", "set_value"].includes(effect.op)) return true;
  if (atom.operator !== "=") return true;
  const expected = String(effect.value);
  return atom.value === expected || (effect.op === "set_flag" && atom.value === "true") || (effect.op === "clear_flag" && atom.value === "false");
}

function structuredRecovery(chapter, nextChapter) {
  if (!nextChapter) return {
    exists: false,
    kind: "none",
    next_chapter_id: null,
    match_count: 0,
    matched_source_targets: [],
    matches: [],
    evidence: []
  };
  const atoms = structuredConditions(nextChapter).flatMap(conditionAtoms);
  const sourceRows = chapterEffectRows(chapter).filter((row) => row.effect?.target);
  const matches = [];
  for (const sourceRow of sourceRows) {
    for (const atom of atoms) {
      if (!sourceEffectMatchesAtom(sourceRow.effect, atom)) continue;
      matches.push({
        source_event_id: sourceRow.event_id,
        source_choice_id: sourceRow.choice_id,
        source_effect: effectSignature(sourceRow.effect),
        source_target: sourceRow.effect.target,
        next_owner_id: atom.owner_id,
        next_location: atom.location,
        next_condition: atom.raw
      });
    }
  }
  const unique = [];
  const seen = new Set();
  for (const match of matches) {
    const key = `${match.source_effect}|${match.next_owner_id}|${match.next_location}|${match.next_condition}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(match);
  }
  const refs = unique.slice(0, 4).map((match) => evidence(
    nextChapter,
    match.next_condition,
    `structured recovery of ${match.source_target} from ${chapter.chapterId}`,
    { source_event_id: match.source_event_id, next_owner_id: match.next_owner_id, next_location: match.next_location }
  ));
  return {
    exists: unique.length > 0,
    kind: unique.length > 0 ? "next_chapter_structured" : "none",
    next_chapter_id: nextChapter.chapterId,
    match_count: unique.length,
    matched_source_targets: [...new Set(unique.map((match) => match.source_target))].sort(),
    matches: unique,
    evidence: refs
  };
}

function semanticEndingSignature(choice) {
  return (choice.effects ?? [])
    .filter(isEndingEffect)
    .map(effectSignature)
    .sort()
    .join("|");
}

function terminalRecovery(chapter) {
  const events = chapter.data.events ?? [];
  const verdict = events.find((event) => event.event_id === "EV_CH20_VERDICT")
    ?? events.find((event) => /VERDICT/u.test(event.event_id) && (event.choices ?? []).length > 0);
  const choices = verdict?.choices ?? [];
  const signatures = choices.map(semanticEndingSignature);
  const nonemptySignatures = signatures.filter(Boolean);
  const semanticBranchCount = new Set(nonemptySignatures).size;
  const endings = chapter.data.ending_matrix ?? [];
  const matrixIds = [...new Set(endings.map((ending) => ending.ending_id).filter(Boolean))];
  const endingConditionKeys = new Map(endings.map((ending) => [
    ending.ending_id,
    new Set((ending.conditions ?? []).flatMap((rawCondition) => conditionAtoms({ raw: rawCondition }).map((atom) => atom.key)))
  ]));
  const choiceEndingIds = choices.map((choice) => {
    const direct = (choice.effects ?? []).find((effect) => /(?:^|\.)ending_id$/iu.test(effect.target ?? ""))?.value;
    if (direct) return direct;
    const setFlags = new Set((choice.effects ?? [])
      .filter((effect) => effect.op === "set_flag" && effect.value === true)
      .map((effect) => effect.target));
    const matches = matrixIds.filter((endingId) => [...setFlags].some((flag) => endingConditionKeys.get(endingId)?.has(flag)));
    return matches.length === 1 ? matches[0] : null;
  });
  const mappedIds = choiceEndingIds.filter((endingId) => matrixIds.includes(endingId));
  const complete = matrixIds.length > 0
    && choices.length === matrixIds.length
    && nonemptySignatures.length === choices.length
    && semanticBranchCount === choices.length
    && new Set(mappedIds).size === matrixIds.length;
  const refs = [];
  if (verdict) refs.push(evidence(chapter, verdict.event_id, `${semanticBranchCount}/${choices.length} unique semantic ending branches`));
  if (matrixIds.length > 0) refs.push(evidence(chapter, "ending_matrix", `${matrixIds.length} unique ending IDs`));
  return {
    exists: complete,
    kind: "terminal_semantic",
    next_chapter_id: null,
    verdict_event_id: verdict?.event_id ?? null,
    verdict_choice_count: choices.length,
    semantic_branch_count: semanticBranchCount,
    ending_matrix_count: matrixIds.length,
    mapped_ending_id_count: new Set(mappedIds).size,
    ending_ids: matrixIds,
    choice_ending_ids: choiceEndingIds,
    complete,
    evidence: refs
  };
}

function resultBranchFacts(chapter) {
  const resultEvents = (chapter.data.events ?? []).filter((event) => RESULT_TYPES.has(event.event_type)
    || /(?:RESULT|ENDING|VERDICT|PAYOFF|EXTRACTION)/u.test(event.event_id));
  const signatures = [];
  for (const event of resultEvents) {
    for (const choice of event.choices ?? []) {
      const effects = (choice.effects ?? []).map(effectSignature).sort().join("|");
      if (effects) signatures.push(`${event.event_id}:${effects}`);
    }
  }
  return {
    result_event_count: resultEvents.length,
    semantic_effect_branch_count: new Set(signatures).size
  };
}

function effectRowEvidence(chapter, row, reason) {
  return evidence(chapter, row.effect.target ?? row.event_id, `${reason}: ${effectSignature(row.effect)}`, {
    event_id: row.event_id,
    choice_id: row.choice_id,
    scope: row.scope
  });
}

function evaluate(chapters) {
  const rows = chapters.map((chapter, index) => {
    const hook = scoreHook(chapter);
    const decision = scoreDecision(chapter);
    const lossRows = dedupeEffectRows(chapterEffectRows(chapter).filter((row) => isLossEffect(row.effect)));
    const lockRows = chapterLockRows(chapter);
    const readback = chapter.chapterId === "CH20" ? terminalRecovery(chapter) : structuredRecovery(chapter, chapters[index + 1]);
    const loss = {
      exists: lossRows.length > 0,
      effect_count: lossRows.length,
      in_selected_decision: decision.loss_effect_count > 0,
      selected_decision_effect_count: decision.loss_effect_count,
      evidence: lossRows.slice(0, 4).map((row) => effectRowEvidence(chapter, row, "actual loss"))
    };
    const lock = {
      exists: lockRows.length > 0,
      effect_count: lockRows.length,
      in_selected_decision: decision.lock_effect_count > 0,
      selected_decision_effect_count: decision.lock_effect_count,
      evidence: lockRows.slice(0, 4).map((row) => effectRowEvidence(chapter, row, "irreversible branch lock"))
    };
    return {
      chapter_id: chapter.chapterId,
      part_id: `P${Math.ceil(Number(chapter.chapterId.slice(2)) / 5)}`,
      hook,
      decision,
      payoff: resultBranchFacts(chapter),
      mechanics: { loss, lock, readback },
      complete_mechanical_spine: loss.exists && lock.exists && readback.exists
    };
  });
  return {
    schema: "donggrol.apr029.urgency_gameplay_state_evaluation_b.v2",
    generated_at: new Date().toISOString(),
    evaluator: "runtime_graph_and_structured_state_v2",
    interpretation: {
      loss: "actual event/combat effect only; prose and labels do not count",
      lock: "explicit semantic lock or divergent irreversible choice state; routine started/done flags alone do not count",
      readback: "next-chapter structured conditions or effect.meta.if only; raw text and carryover_keys do not count; CH20 uses terminal ending semantics"
    },
    summary: {
      chapters_total: rows.length,
      hook_runtime_reachable: rows.filter((row) => row.hook.runtime_reachable).length,
      loss_exists: rows.filter((row) => row.mechanics.loss.exists).length,
      loss_in_selected_decision: rows.filter((row) => row.mechanics.loss.in_selected_decision).length,
      lock_exists: rows.filter((row) => row.mechanics.lock.exists).length,
      lock_in_selected_decision: rows.filter((row) => row.mechanics.lock.in_selected_decision).length,
      readback_exists: rows.filter((row) => row.mechanics.readback.exists).length,
      complete_mechanical_spine: rows.filter((row) => row.complete_mechanical_spine).length
    },
    pass: rows.every((row) => row.complete_mechanical_spine && row.hook.runtime_reachable),
    rows
  };
}

function stableProjection(report) {
  return report.rows.map((row) => ({
    chapter_id: row.chapter_id,
    hook: {
      entry: row.hook.entry_event_id,
      selected: row.hook.selected_event_id,
      selected_by: row.hook.selected_by,
      reachable: row.hook.runtime_reachable,
      path: row.hook.path,
      opening: row.hook.opening_event_ids,
      pressure: row.hook.pressure_effect_count,
      loss: row.hook.loss_effect_count
    },
    decision: {
      event_id: row.decision.event_id,
      selected_by: row.decision.selected_by,
      chain: row.decision.chain_event_ids,
      loss: row.decision.loss_effect_count,
      lock: row.decision.lock_effect_count
    },
    mechanics: {
      loss: row.mechanics.loss.exists,
      loss_count: row.mechanics.loss.effect_count,
      lock: row.mechanics.lock.exists,
      lock_count: row.mechanics.lock.effect_count,
      readback: row.mechanics.readback.exists,
      readback_kind: row.mechanics.readback.kind,
      readback_targets: row.mechanics.readback.matched_source_targets ?? [],
      terminal_branches: row.mechanics.readback.semantic_branch_count ?? null
    }
  }));
}

function runSelfTests(chapters) {
  const baseline = evaluate(chapters);
  const results = [];

  const shuffled = structuredClone(chapters);
  for (const chapter of shuffled) chapter.data.events.reverse();
  const shuffledReport = evaluate(shuffled);
  results.push({
    id: "array_shuffle_invariance",
    pass: JSON.stringify(stableProjection(baseline)) === JSON.stringify(stableProjection(shuffledReport)),
    detail: "reversing every chapter event array must not change graph/semantic evaluation"
  });

  const fieldHubMutation = structuredClone(chapters);
  const ch12 = fieldHubMutation.find((chapter) => chapter.chapterId === "CH12");
  const fieldHub = ch12.data.events.find((event) => event.event_id === "EV_CH12_FIELD_HUB");
  const originalDecision = baseline.rows.find((row) => row.chapter_id === "CH12")?.decision.event_id;
  for (let index = 0; index < 10; index += 1) {
    fieldHub.choices.push({
      choice_id: `negative_effectless_${index}`,
      label: `negative effectless ${index}`,
      conditions: [],
      preview: "must not affect semantic decision selection",
      effects: [],
      next_event_id: "EV_CH12_FIELD_HUB"
    });
  }
  const mutatedFieldHubDecision = evaluate(fieldHubMutation).rows.find((row) => row.chapter_id === "CH12")?.decision.event_id;
  results.push({
    id: "effectless_field_hub_ignored",
    pass: originalDecision === mutatedFieldHubDecision,
    detail: `CH12 decision ${originalDecision} -> ${mutatedFieldHubDecision}`
  });

  const rawTextMutation = structuredClone(chapters);
  const ch01 = rawTextMutation.find((chapter) => chapter.chapterId === "CH01");
  const ch02 = rawTextMutation.find((chapter) => chapter.chapterId === "CH02");
  const fakeTarget = "flag:negative_raw_text_only";
  const extraction = ch01.data.events.find((event) => event.event_id === "EV_CH01_EXTRACTION");
  extraction.on_complete_effects = [...(extraction.on_complete_effects ?? []), { op: "set_flag", target: fakeTarget, value: true }];
  const nextEntry = ch02.data.events.find((event) => event.event_id === "EV_CH02_ENTRY");
  nextEntry.text.body = [...(nextEntry.text.body ?? []), `raw prose mention ${fakeTarget}`];
  ch02.data.carryover_keys = [...(ch02.data.carryover_keys ?? []), fakeTarget];
  const rawTextReadback = evaluate(rawTextMutation).rows.find((row) => row.chapter_id === "CH01")?.mechanics.readback;
  results.push({
    id: "raw_text_false_positive_rejected",
    pass: !rawTextReadback.matched_source_targets.includes(fakeTarget),
    detail: `${fakeTarget} appears only in prose/carryover_keys and must not become a structured readback`
  });

  const endingMutation = structuredClone(chapters);
  const ch20 = endingMutation.find((chapter) => chapter.chapterId === "CH20");
  const verdict = ch20.data.events.find((event) => event.event_id === "EV_CH20_VERDICT");
  const [firstChoice, secondChoice] = verdict.choices;
  const firstValues = new Map((firstChoice.effects ?? []).filter(isEndingEffect).map((effect) => [effect.target, effect.value]));
  for (const effect of secondChoice.effects ?? []) {
    if (isEndingEffect(effect) && firstValues.has(effect.target)) effect.value = firstValues.get(effect.target);
  }
  const baselineTerminal = baseline.rows.find((row) => row.chapter_id === "CH20")?.mechanics.readback;
  const mutatedTerminal = evaluate(endingMutation).rows.find((row) => row.chapter_id === "CH20")?.mechanics.readback;
  results.push({
    id: "ch20_semantic_ending_mutation_detected",
    pass: baselineTerminal.complete
      && !mutatedTerminal.complete
      && mutatedTerminal.semantic_branch_count < baselineTerminal.semantic_branch_count,
    detail: `semantic branches ${baselineTerminal.semantic_branch_count} -> ${mutatedTerminal.semantic_branch_count}`
  });

  const graphMutation = structuredClone(chapters);
  const ch04 = graphMutation.find((chapter) => chapter.chapterId === "CH04");
  const entry = ch04.data.events.find((event) => event.event_id === "EV_CH04_ENTRY");
  entry.choices[0].next_event_id = "EV_CH04_NEGATIVE_DISCONNECTED";
  const baselineHook = baseline.rows.find((row) => row.chapter_id === "CH04")?.hook;
  const mutatedHook = evaluate(graphMutation).rows.find((row) => row.chapter_id === "CH04")?.hook;
  results.push({
    id: "runtime_graph_edge_break_detected",
    pass: baselineHook.cinematic_anchor_reachable && !mutatedHook.cinematic_anchor_reachable,
    detail: `CH04 cinematic hook reachable ${baselineHook.cinematic_anchor_reachable} -> ${mutatedHook.cinematic_anchor_reachable}`
  });

  return {
    schema: "donggrol.apr029.urgency_gameplay_state_evaluation_b.v2.self_test",
    pass: results.every((result) => result.pass),
    results
  };
}

const chapters = Array.from({ length: 20 }, (_, index) => readChapter(index + 1));

if (selfTest) {
  const report = runSelfTests(chapters);
  if (jsonOnly) console.log(JSON.stringify(report, null, 2));
  else {
    console.log(`[urgency-gameplay-state-v2] self-test pass=${report.pass} tests=${report.results.filter((result) => result.pass).length}/${report.results.length}`);
    for (const result of report.results) console.log(`  ${result.id}: ${result.pass ? "PASS" : "FAIL"} - ${result.detail}`);
  }
  if (!report.pass) process.exitCode = 1;
} else {
  const report = evaluate(chapters);
  if (jsonOnly) console.log(JSON.stringify(report, null, 2));
  else {
    const summary = report.summary;
    console.log(`[urgency-gameplay-state-v2] pass=${report.pass} spine=${summary.complete_mechanical_spine}/${summary.chapters_total} hook=${summary.hook_runtime_reachable}/${summary.chapters_total}`);
    console.log(`  loss exists=${summary.loss_exists}/${summary.chapters_total} selected-decision=${summary.loss_in_selected_decision}/${summary.chapters_total}`);
    console.log(`  lock exists=${summary.lock_exists}/${summary.chapters_total} selected-decision=${summary.lock_in_selected_decision}/${summary.chapters_total}`);
    console.log(`  readback exists=${summary.readback_exists}/${summary.chapters_total}`);
    for (const row of report.rows) {
      const readback = row.mechanics.readback;
      console.log(`${row.chapter_id} hook=${row.hook.selected_event_id ?? "none"} decision=${row.decision.event_id ?? "none"} loss=${row.mechanics.loss.exists ? row.mechanics.loss.effect_count : 0}${row.mechanics.loss.in_selected_decision ? "*" : ""} lock=${row.mechanics.lock.exists ? row.mechanics.lock.effect_count : 0}${row.mechanics.lock.in_selected_decision ? "*" : ""} readback=${readback.exists ? readback.kind : "none"}${row.complete_mechanical_spine ? " COMPLETE" : " GAP"}`);
    }
  }
  if (!report.pass) process.exitCode = 2;
}
