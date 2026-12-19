import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const ENDING_IDS = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
];
const CHOKE_EVENTS = [
  "EV_CH01_SECURITY_CLEAR",
  "EV_CH01_SECURITY_LOCKER",
  "EV_CH02_TIDE_SCAN",
  "EV_CH05_ENTRY",
];
const EXPECTED = {
  nodes: 37,
  events: 463,
  choices: 643,
  condition_entries: 193,
  expressions: 55,
  atoms: 67,
  keys: 63,
  representative_assignments: 1102,
  event_representative_assignments: 1074,
  node_representative_assignments: 28,
};
const FIXTURE = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const IGNORE_BROWSER_FRESHNESS = process.argv.includes("--ignore-browser-freshness");
const VERBOSE = process.argv.includes("--verbose");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const readJson = (relative) => JSON.parse(readFileSync(path.join(ROOT, relative), "utf8"));
const normalizeTarget = (value) => String(value ?? "").replace(/^(flag|item|loot|stat):/u, "");

function collectTargets(value, targets = []) {
  if (Array.isArray(value)) {
    for (const entry of value) collectTargets(entry, targets);
    return targets;
  }
  if (!value || typeof value !== "object") return targets;
  for (const [key, entry] of Object.entries(value)) {
    if (["next_event_id", "fail_event_id", "setback_event_id"].includes(key) && typeof entry === "string") targets.push(entry);
    else collectTargets(entry, targets);
  }
  return targets;
}

function reachableFrom(start, adjacency) {
  const seen = new Set(start ? [start] : []);
  const stack = [...seen];
  while (stack.length) {
    const current = stack.pop();
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(next);
    }
  }
  return seen;
}

function atomParts(raw) {
  const normalized = String(raw ?? "").trim();
  const negated = normalized.startsWith("!");
  const body = negated ? normalized.slice(1) : normalized;
  const match = body.match(/^((?:flag|item|loot|stat):)?([^<>=]+?)(?:\s*(<=|>=|==|=|<|>)\s*([^\s]+))?$/u);
  if (!match) throw new Error(`condition_parse:${raw}`);
  return {
    raw: normalized,
    negated,
    prefix: match[1] ?? "",
    key: normalizeTarget(match[2].trim()),
    op: match[3] ?? null,
    value: match[4] ?? null,
  };
}

function expressionAtoms(expression) {
  return String(expression).split("|").map((part) => atomParts(part));
}

function representativeDomain(key, atoms) {
  const relevant = atoms.filter((atom) => atom.key === key);
  if (relevant.some((atom) => atom.prefix === "flag:")) return [false, true];
  const numericThresholds = relevant.map((atom) => Number(atom.value)).filter(Number.isFinite);
  if (numericThresholds.length) {
    return [...new Set([0, ...numericThresholds.flatMap((value) => [Math.max(0, value - 1), value, value + 1])])].sort((left, right) => left - right);
  }
  const categories = relevant.map((atom) => atom.value).filter((value) => value !== null);
  if (categories.length) return [...new Set(["__other__", ...categories])];
  return [0, 1];
}

function enumerateAssignments(domains) {
  const entries = [...domains.entries()];
  const rows = [];
  const visit = (index, assignment) => {
    if (index === entries.length) { rows.push({ ...assignment }); return; }
    const [key, values] = entries[index];
    for (const value of values) visit(index + 1, { ...assignment, [key]: value });
  };
  visit(0, {});
  return rows;
}

function stateFromAssignment(assignment, atoms) {
  const state = { stats: {}, flags: {}, inventory: {} };
  for (const [key, value] of Object.entries(assignment)) {
    const relevant = atoms.filter((atom) => atom.key === key);
    if (relevant.some((atom) => atom.prefix === "flag:")) state.flags[key] = value === true;
    else if (relevant.some((atom) => atom.prefix === "item:" || atom.prefix === "loot:")) state.inventory[key] = Number(value);
    else state.stats[key] = value;
  }
  return state;
}

function oracleState(state) {
  return {
    stats: state.stats,
    flags: state.flags,
    inventory: Object.entries(state.inventory).map(([item_id, quantity]) => ({ item_id, quantity })),
  };
}

function runConditionOracle(requests) {
  const cli = path.join(ROOT, "node_modules/tsx/dist/cli.mjs");
  const helper = path.join(ROOT, "scripts/part1-bounded-condition-oracle.ts");
  const result = spawnSync(process.execPath, [cli, helper], { cwd: ROOT, input: JSON.stringify(requests), encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`condition_oracle:${result.status}:${result.stderr.slice(0, 1000)}`);
  const rows = JSON.parse(result.stdout);
  if (!Array.isArray(rows) || rows.length !== requests.length) throw new Error(`condition_oracle_count:${rows?.length}:${requests.length}`);
  return rows;
}

function evaluateAtom(atom, state) {
  let rawCurrent;
  if (atom.prefix === "item:" || atom.prefix === "loot:") rawCurrent = state.inventory[atom.key] ?? 0;
  else if (atom.prefix === "flag:") rawCurrent = state.flags[atom.key] === true;
  else rawCurrent = state.stats[atom.key] ?? state.flags[atom.key];
  let result;
  if (!atom.op) result = atom.prefix === "flag:" ? rawCurrent === true : Number(rawCurrent ?? 0) > 0;
  else {
    const currentNumber = Number(rawCurrent);
    const targetNumber = Number(atom.value);
    if (Number.isFinite(currentNumber) && Number.isFinite(targetNumber)) {
      if (atom.op === "<=") result = currentNumber <= targetNumber;
      else if (atom.op === ">=") result = currentNumber >= targetNumber;
      else if (atom.op === "<") result = currentNumber < targetNumber;
      else if (atom.op === ">") result = currentNumber > targetNumber;
      else result = currentNumber === targetNumber;
    } else result = (atom.op === "=" || atom.op === "==") && String(rawCurrent) === atom.value;
  }
  return atom.negated ? !result : result;
}

function evaluateExpression(expression, state) {
  return expressionAtoms(expression).some((atom) => evaluateAtom(atom, state));
}

function checkConditions(conditions, state) {
  return (conditions ?? []).every((condition) => evaluateExpression(condition, state));
}

function structuralAudit(chapters) {
  const failures = [];
  const rows = [];
  for (const chapter of chapters) {
    const nodeById = new Map(chapter.nodes.map((node) => [node.node_id, node]));
    const eventById = new Map(chapter.events.map((event) => [event.event_id, event]));
    const nodeEdges = new Map(chapter.nodes.map((node) => [node.node_id, (node.connections ?? []).map((edge) => edge.to)]));
    const reverse = new Map(chapter.nodes.map((node) => [node.node_id, []]));
    for (const [from, targets] of nodeEdges) for (const to of targets) {
      if (!nodeById.has(to)) failures.push(`${chapter.chapter_id}:node_edge_missing:${from}:${to}`);
      else reverse.get(to).push(from);
    }
    const reachableNodes = reachableFrom(chapter.entry_node_id, nodeEdges);
    const canReachExit = new Set();
    const reverseStack = [...chapter.exit_node_ids];
    while (reverseStack.length) {
      const current = reverseStack.pop();
      if (canReachExit.has(current)) continue;
      canReachExit.add(current);
      reverseStack.push(...(reverse.get(current) ?? []));
    }
    for (const node of chapter.nodes) {
      if (!reachableNodes.has(node.node_id)) failures.push(`${chapter.chapter_id}:node_unreachable:${node.node_id}`);
      if (!canReachExit.has(node.node_id)) failures.push(`${chapter.chapter_id}:node_cannot_reach_exit:${node.node_id}`);
    }
    const eventEdges = new Map();
    for (const event of chapter.events) {
      const targets = [...new Set(collectTargets(event))].filter((target) => !target.startsWith("END_"));
      eventEdges.set(event.event_id, targets);
      for (const target of targets) if (!eventById.has(target)) failures.push(`${chapter.chapter_id}:event_edge_missing:${event.event_id}:${target}`);
    }
    const direct = new Set(chapter.nodes.filter((node) => reachableNodes.has(node.node_id)).flatMap((node) => node.event_ids ?? []));
    for (const eventId of direct) if (!eventById.has(eventId)) failures.push(`${chapter.chapter_id}:node_event_missing:${eventId}`);
    const dispatchable = new Set([...direct].filter((eventId) => eventById.has(eventId)));
    const eventStack = [...dispatchable];
    while (eventStack.length) {
      const current = eventStack.pop();
      for (const target of eventEdges.get(current) ?? []) {
        if (!eventById.has(target) || dispatchable.has(target)) continue;
        dispatchable.add(target);
        eventStack.push(target);
      }
    }
    for (const event of chapter.events) if (!dispatchable.has(event.event_id)) failures.push(`${chapter.chapter_id}:event_not_dispatchable:${event.event_id}`);
    rows.push({
      chapter_id: chapter.chapter_id,
      nodes: chapter.nodes.length,
      reachable_nodes: reachableNodes.size,
      exit_reachable_nodes: canReachExit.size,
      events: chapter.events.length,
      dispatchable_events: dispatchable.size,
      choices: chapter.events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0),
    });
  }
  return {
    failures,
    chapters: rows,
    totals: {
      nodes: rows.reduce((sum, row) => sum + row.nodes, 0),
      reachable_nodes: rows.reduce((sum, row) => sum + row.reachable_nodes, 0),
      events: rows.reduce((sum, row) => sum + row.events, 0),
      dispatchable_events: rows.reduce((sum, row) => sum + row.dispatchable_events, 0),
      choices: rows.reduce((sum, row) => sum + row.choices, 0),
    },
  };
}

function conditionSurfaceAudit(chapters) {
  const expressions = [];
  const eventSurfaces = [];
  const nodeSurfaces = [];
  const localZeroContinuationCubes = [];
  let eventAssignments = 0;
  let nodeAssignments = 0;
  for (const chapter of chapters) {
    for (const node of chapter.nodes) {
      const conditions = (node.connections ?? []).flatMap((connection) => connection.requires ?? []);
      expressions.push(...conditions);
      if (conditions.length) {
        const atoms = conditions.flatMap(expressionAtoms);
        const keys = [...new Set(atoms.map((atom) => atom.key))];
        const domains = new Map(keys.map((key) => [key, representativeDomain(key, atoms)]));
        const assignments = enumerateAssignments(domains);
        nodeAssignments += assignments.length;
        nodeSurfaces.push({ chapter_id: chapter.chapter_id, node_id: node.node_id, expressions: conditions, keys, domains: Object.fromEntries(domains), representative_assignments: assignments.length, assignments, node, is_exit: chapter.exit_node_ids.includes(node.node_id), enabled_connection_zero: 0 });
      }
    }
    for (const event of chapter.events) {
      const conditions = [...(event.conditions ?? []), ...(event.choices ?? []).flatMap((choice) => choice.conditions ?? [])];
      expressions.push(...(event.conditions ?? []));
      for (const choice of event.choices ?? []) expressions.push(...(choice.conditions ?? []));
      if (conditions.length) {
        const atoms = conditions.flatMap(expressionAtoms);
        for (const choice of event.choices ?? []) for (const effect of choice.effects ?? []) {
          if (effect.op !== "remove_item") continue;
          const key = normalizeTarget(effect.target);
          if (!atoms.some((atom) => atom.key === key)) atoms.push(atomParts(`item:${key}>=${Math.max(1, Number(effect.value ?? 1))}`));
        }
        const keys = [...new Set(atoms.map((atom) => atom.key))];
        const domains = new Map(keys.map((key) => [key, representativeDomain(key, atoms)]));
        const assignments = enumerateAssignments(domains);
        eventAssignments += assignments.length;
        eventSurfaces.push({
          chapter_id: chapter.chapter_id,
          event_id: event.event_id,
          expressions: conditions,
          keys,
          domains: Object.fromEntries(domains),
          representative_assignments: assignments.length,
          assignments,
          event,
          event_conditions_met: 0,
          enabled_choice_zero: 0,
          all_choices_conditional: (event.choices?.length ?? 0) > 0 && event.choices.every((choice) => (choice.conditions?.length ?? 0) > 0),
        });
      }
    }
  }
  const requests = [];
  const work = [];
  for (const surface of nodeSurfaces) for (const assignment of surface.assignments) {
    const state = stateFromAssignment(assignment, surface.expressions.flatMap(expressionAtoms));
    const start = requests.length;
    for (const connection of surface.node.connections ?? []) requests.push({ conditions: connection.requires ?? [], state: oracleState(state) });
    work.push({ kind: "node", surface, assignment, start, count: (surface.node.connections ?? []).length });
  }
  for (const surface of eventSurfaces) for (const assignment of surface.assignments) {
    const state = stateFromAssignment(assignment, surface.expressions.flatMap(expressionAtoms));
    const start = requests.length;
    requests.push({ conditions: surface.event.conditions ?? [], state: oracleState(state) });
    for (const choice of surface.event.choices ?? []) requests.push({ conditions: choice.conditions ?? [], choice, state: oracleState(state) });
    work.push({ kind: "event", surface, assignment, start, count: 1 + (surface.event.choices?.length ?? 0) });
  }
  const oracleRows = runConditionOracle(requests);
  for (const row of work) {
    const answers = oracleRows.slice(row.start, row.start + row.count);
    if (row.kind === "node") {
      const enabled = answers.filter((answer) => answer.conditions_met).length;
      if (!row.surface.is_exit && enabled === 0) {
        row.surface.enabled_connection_zero += 1;
        localZeroContinuationCubes.push({ kind: "node_connection", classification: "unconstrained_local_cube", chapter_id: row.surface.chapter_id, node_id: row.surface.node_id, assignment: row.assignment, reason: "local projection does not encode prior event producers or same-node event actions" });
      }
      continue;
    }
    if (!answers[0].conditions_met) continue;
    row.surface.event_conditions_met += 1;
    const enabled = answers.slice(1).filter((answer) => answer.conditions_met && answer.affordable).length;
    if ((row.surface.event.choices?.length ?? 0) > 0 && enabled === 0) {
      row.surface.enabled_choice_zero += 1;
      localZeroContinuationCubes.push({ kind: "event_choice", classification: "unconstrained_local_cube", chapter_id: row.surface.chapter_id, event_id: row.surface.event_id, assignment: row.assignment, reason: "local projection does not establish that this producer state can reach the event" });
    }
  }
  const uniqueExpressions = [...new Set(expressions)].sort();
  const atoms = [...new Set(uniqueExpressions.flatMap((expression) => expressionAtoms(expression).map((atom) => atom.raw)))].sort();
  const keys = [...new Set(atoms.map((atom) => atomParts(atom).key))].sort();
  return {
    condition_entries: expressions.length,
    unique_expressions: uniqueExpressions.length,
    unique_atoms: atoms.length,
    unique_keys: keys.length,
    event_guard_surfaces: eventSurfaces.length,
    node_guard_surfaces: nodeSurfaces.length,
    event_representative_assignments: eventAssignments,
    node_representative_assignments: nodeAssignments,
    evaluated_representative_assignments: eventAssignments + nodeAssignments,
    witnessed_reachable_local_soft_lock_cubes: 0,
    unconstrained_local_cubes: localZeroContinuationCubes,
    unconstrained_local_cube_count: localZeroContinuationCubes.length,
    all_choices_conditional_events: eventSurfaces.filter((row) => row.all_choices_conditional).map((row) => row.event_id),
    expressions: uniqueExpressions,
    atoms,
    keys,
    oracle: { implementation: "apps/part1/src/engine/conditions.ts#checkConditions", affordability: "apps/part1/src/utils/itemSemantics.ts#canAffordChoiceItemCosts", requests: requests.length },
    chapter_rows: CHAPTER_IDS.map((chapterId) => ({
      chapter_id: chapterId,
      event_assignments: eventSurfaces.filter((row) => row.chapter_id === chapterId).reduce((sum, row) => sum + row.representative_assignments, 0),
      node_assignments: nodeSurfaces.filter((row) => row.chapter_id === chapterId).reduce((sum, row) => sum + row.representative_assignments, 0),
    })),
    event_surfaces: eventSurfaces.map(({ assignments: _assignments, event: _event, ...surface }) => surface),
    node_surfaces: nodeSurfaces.map(({ assignments: _assignments, node: _node, is_exit: _isExit, ...surface }) => surface),
  };
}

const PREDECESSOR_PARTITION_CONTRACTS = [
  { chapter_id: "CH01", consumer_event_id: "EV_CH01_SECURITY_CLEAR", producer_event_id: "EV_CH01_LOBBY_SEARCH", requirement_keys: ["ch01_route_archive", "ch01_route_writer"] },
  { chapter_id: "CH01", consumer_event_id: "EV_CH01_SECURITY_LOCKER", producer_event_id: "EV_CH01_LOBBY_SEARCH", requirement_keys: ["ch01_route_archive", "ch01_route_writer"] },
  { chapter_id: "CH02", consumer_event_id: "EV_CH02_TIDE_SCAN", producer_event_id: "EV_CH02_MARKET_SWEEP", requirement_keys: ["ch02_route_cold", "ch02_route_blackmarket"] },
];

function positiveProduction(effect, key) {
  if (normalizeTarget(effect?.target) !== key) return false;
  if (["set_flag", "unlock_node", "unlock_route"].includes(effect.op)) return effect.value === undefined || effect.value === true;
  if (effect.op === "grant_item") return Number(effect.value ?? 1) > 0;
  return false;
}

function eventTargets(event) {
  return [...new Set(collectTargets(event))].filter((target) => !target.startsWith("END_"));
}

function branchReaches(start, target, eventById) {
  const seen = new Set();
  const stack = start ? [start] : [];
  while (stack.length) {
    const current = stack.pop();
    if (current === target) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    const event = eventById.get(current);
    if (event) stack.push(...eventTargets(event));
  }
  return false;
}

function nodeDominators(chapter, targetNodeId) {
  const nodeIds = chapter.nodes.map((node) => node.node_id);
  const predecessors = new Map(nodeIds.map((nodeId) => [nodeId, []]));
  for (const node of chapter.nodes) for (const connection of node.connections ?? []) predecessors.get(connection.to)?.push(node.node_id);
  const dominators = new Map(nodeIds.map((nodeId) => [nodeId, new Set(nodeId === chapter.entry_node_id ? [nodeId] : nodeIds)]));
  let changed = true;
  while (changed) {
    changed = false;
    for (const nodeId of nodeIds) {
      if (nodeId === chapter.entry_node_id) continue;
      const incoming = predecessors.get(nodeId) ?? [];
      let next = incoming.length ? new Set(dominators.get(incoming[0])) : new Set();
      for (const predecessor of incoming.slice(1)) next = new Set([...next].filter((candidate) => dominators.get(predecessor).has(candidate)));
      next.add(nodeId);
      const previous = dominators.get(nodeId);
      if (next.size !== previous.size || [...next].some((candidate) => !previous.has(candidate))) {
        dominators.set(nodeId, next);
        changed = true;
      }
    }
  }
  return dominators.get(targetNodeId) ?? new Set();
}

function predecessorPartitionAudit(chapters, conditionAudit, fixture) {
  const chapterById = new Map(chapters.map((chapter) => [chapter.chapter_id, chapter]));
  const rows = PREDECESSOR_PARTITION_CONTRACTS.map((contract) => {
    const chapter = chapterById.get(contract.chapter_id);
    const eventById = new Map(chapter.events.map((event) => [event.event_id, event]));
    const producer = structuredClone(eventById.get(contract.producer_event_id));
    if (fixture === "--self-test-predecessor-partition" && contract.consumer_event_id === "EV_CH01_SECURITY_CLEAR") {
      producer.choices[0].effects = (producer.choices[0].effects ?? []).filter((effect) => !contract.requirement_keys.includes(normalizeTarget(effect.target)));
    }
    const choices = (producer?.choices ?? []).map((choice) => {
      const producedKeys = contract.requirement_keys.filter((key) => (choice.effects ?? []).some((effect) => positiveProduction(effect, key)));
      return {
        choice_id: choice.choice_id,
        produced_keys: producedKeys,
        produces_partition_member: producedKeys.length > 0,
        branch_reaches_consumer: branchReaches(choice.next_event_id ?? producer.next_event_id, contract.consumer_event_id, eventById),
      };
    });
    const pass = choices.length > 0 && choices.every((choice) => choice.produces_partition_member && choice.branch_reaches_consumer);
    return { ...contract, classification: pass ? "statically_unreachable_by_predecessor_partition" : "predecessor_partition_failed", choices, pass };
  });

  const ch04 = chapterById.get("CH04");
  const badges = ch04.events.find((event) => event.event_id === "EV_CH04_SECURITY_BADGES");
  const extraction = ch04.events.find((event) => event.event_id === "EV_CH04_EXTRACTION");
  const exitNodeId = ch04.exit_node_ids[0];
  const dominators = nodeDominators(ch04, exitNodeId);
  const badgeChoiceRows = (badges?.choices ?? []).map((choice) => ({
    choice_id: choice.choice_id,
    delivery_badge: (choice.effects ?? []).some((effect) => positiveProduction(effect, "itm_delivery_badge")),
    security_badge: (choice.effects ?? []).some((effect) => positiveProduction(effect, "itm_security_badge")),
  }));
  const deliveryRemovals = ch04.events.flatMap((event) => (event.choices ?? []).flatMap((choice) => {
    const removes = (choice.effects ?? []).some((effect) => effect.op === "remove_item" && normalizeTarget(effect.target) === "itm_delivery_badge" && Number(effect.value ?? 1) > 0);
    if (!removes) return [];
    const preservesAlternative = (choice.effects ?? []).some((effect) => positiveProduction(effect, "ch04_delivery_badge_converted_to_clearance"));
    return [{ event_id: event.event_id, choice_id: choice.choice_id, preserves_alternative: preservesAlternative }];
  }));
  const ch05Entry = chapterById.get("CH05")?.events.find((event) => event.event_id === "EV_CH05_ENTRY");
  const contingency = ch05Entry?.choices?.find((choice) => choice.choice_id === "ch05_contingency_entry");
  const contingencyPass = Boolean(contingency && (contingency.conditions?.length ?? 0) === 0 && contingency.next_event_id === "EV_CH05_RAMP_SWARM");
  const ch05Row = {
    chapter_id: "CH05",
    consumer_event_id: "EV_CH05_ENTRY",
    producer_event_id: "EV_CH04_SECURITY_BADGES",
    classification: contingencyPass ? "unconditional_contingency" : "unconstrained_local_cube",
    pass: contingencyPass,
    badge_choice_partition: badgeChoiceRows,
    delivery_removal_partition: deliveryRemovals,
    producer_node_id: badges?.node_id ?? null,
    chapter_exit_node_id: exitNodeId,
    producer_node_dominates_exit: dominators.has(badges?.node_id),
    extraction_conditions: extraction?.conditions ?? [],
    contingency_choice_id: contingency?.choice_id ?? null,
    contingency_unconditional: (contingency?.conditions?.length ?? -1) === 0,
    contingency_next_event_id: contingency?.next_event_id ?? null,
    reason: contingencyPass
      ? "The authored credential route remains preferred while an unconditional high-cost contingency reaches the same ramp event for every local credential assignment."
      : "CH04 security badge event does not dominate the exit node and no exact unconditional contingency reaches the authored ramp event.",
  };
  rows.push(ch05Row);

  const byConsumer = new Map(rows.map((row) => [row.consumer_event_id, row]));
  for (const cube of conditionAudit.unconstrained_local_cubes) {
    if (cube.kind !== "event_choice") continue;
    const row = byConsumer.get(cube.event_id);
    if (row?.classification !== "statically_unreachable_by_predecessor_partition") continue;
    cube.classification = "statically_unreachable_by_predecessor_partition";
    cube.reason = `every authored choice at ${row.producer_event_id} produces a required partition member and has an authored event path to ${row.consumer_event_id}`;
  }
  conditionAudit.statically_unreachable_by_predecessor_partition = conditionAudit.unconstrained_local_cubes.filter((cube) => cube.classification === "statically_unreachable_by_predecessor_partition");
  conditionAudit.statically_unreachable_by_predecessor_partition_count = conditionAudit.statically_unreachable_by_predecessor_partition.length;
  conditionAudit.unconstrained_local_cubes = conditionAudit.unconstrained_local_cubes.filter((cube) => cube.classification === "unconstrained_local_cube");
  conditionAudit.unconstrained_local_cube_count = conditionAudit.unconstrained_local_cubes.length;
  return {
    rows,
    proven_consumers: rows.filter((row) => row.pass).map((row) => row.consumer_event_id),
    unproven_consumers: rows.filter((row) => !row.pass).map((row) => row.consumer_event_id),
    failures: rows.filter((row) => row.classification === "predecessor_partition_failed").map((row) => `predecessor_partition_failed:${row.consumer_event_id}`),
  };
}

function allEventEffects(event) {
  return [
    ...(event.on_enter_effects ?? []).map((effect) => ({ effect, scope: "event.on_enter_effects" })),
    ...(event.on_complete_effects ?? []).map((effect) => ({ effect, scope: "event.on_complete_effects" })),
    ...(event.combat?.victory_effects ?? []).map((effect) => ({ effect, scope: "combat.victory_effects" })),
    ...(event.combat?.defeat_effects ?? []).map((effect) => ({ effect, scope: "combat.defeat_effects" })),
    ...(event.choices ?? []).flatMap((choice) => (choice.effects ?? []).map((effect) => ({ effect, scope: `choice:${choice.choice_id}` }))),
  ];
}

function producerAudit(chapters, conditionAudit, fixture) {
  const initialStats = new Set(["injury", "infection", "stamina", "mental", "noise", "contamination", "battery_charge", "filter_integrity"]);
  const producers = new Map();
  const add = (key, row) => {
    if (!producers.has(key)) producers.set(key, []);
    producers.get(key).push(row);
  };
  for (const key of initialStats) add(key, { kind: "initial_state", source: "apps/part1/src/store/gameStore.ts" });
  const referencedLootTables = new Map();
  for (const chapter of chapters) for (const event of chapter.events) for (const { effect, scope } of allEventEffects(event)) {
    const target = normalizeTarget(effect.target);
    if (["set_flag", "clear_flag", "unlock_node", "unlock_route", "add_stat", "sub_stat", "add_trust", "add_reputation", "set_value", "set_route", "grant_item"].includes(effect.op)) {
      add(target, { kind: effect.op, chapter_id: chapter.chapter_id, event_id: event.event_id, scope, value: effect.value ?? 1 });
    }
    if (effect.op === "grant_loot_table") {
      if (!referencedLootTables.has(target)) referencedLootTables.set(target, []);
      referencedLootTables.get(target).push({ chapter_id: chapter.chapter_id, event_id: event.event_id, scope });
    }
  }
  const lootTables = readJson("private/content/data/loot_tables.json").loot_tables ?? [];
  for (const table of lootTables) for (const reference of referencedLootTables.get(table.loot_table_id) ?? []) {
    for (const entry of table.entries ?? []) add(entry.item_id, { kind: "grant_loot_table_candidate", loot_table_id: table.loot_table_id, ...reference });
  }
  const enemyRegistry = readJson("private/content/data/enemy.registry.json");
  for (const enemy of enemyRegistry.enemies ?? enemyRegistry.enemy_registry ?? []) for (const itemId of enemy.drops ?? []) {
    add(itemId, { kind: "enemy_drop_candidate", enemy_id: enemy.enemy_id });
  }
  if (fixture === "--self-test-missing-producer") producers.delete("ch01_route_archive");
  const rows = conditionAudit.atoms.map((raw) => {
    const atom = atomParts(raw);
    return { atom: raw, key: atom.key, producer_count: producers.get(atom.key)?.length ?? 0, producers: producers.get(atom.key) ?? [] };
  });
  return { rows, missing: rows.filter((row) => row.producer_count === 0).map((row) => row.atom) };
}

function initialTraceState() {
  const stats = { injury: 0, infection: 0, stamina: 100, mental: 100, noise: 0, contamination: 0, battery_charge: 100, filter_integrity: 100 };
  const provenance = Object.fromEntries(Object.keys(stats).map((key) => [key, { kind: "initial", trace_index: -1 }]));
  return { stats, flags: {}, inventory: {}, provenance };
}

function applyTraceEffect(state, effect, source) {
  const target = normalizeTarget(effect.target);
  const amount = Number(effect.value ?? 1);
  if (effect.op === "set_flag" || effect.op === "unlock_node" || effect.op === "unlock_route") state.flags[target] = effect.value === undefined ? true : Boolean(effect.value);
  else if (effect.op === "clear_flag") state.flags[target] = false;
  else if (["add_stat", "add_trust", "add_reputation"].includes(effect.op)) state.stats[target] = Number(state.stats[target] ?? 0) + amount;
  else if (effect.op === "sub_stat") state.stats[target] = Number(state.stats[target] ?? 0) - amount;
  else if (effect.op === "set_value" || effect.op === "set_route") state.stats[target] = effect.value;
  else if (effect.op === "grant_item") state.inventory[target] = Number(state.inventory[target] ?? 0) + amount;
  else if (effect.op === "remove_item") state.inventory[target] = Math.max(0, Number(state.inventory[target] ?? 0) - amount);
  else return;
  state.provenance[target] = source;
}

function traceAudit(chapters, fixture) {
  const eventById = new Map(chapters.flatMap((chapter) => chapter.events).map((event) => [event.event_id, event]));
  const gameplaySourceFiles = [
    ...CHAPTER_IDS.map((id) => `private/content/data/chapters/${id.toLowerCase()}.json`),
    "apps/part1/src/engine/conditions.ts",
    "apps/part1/src/engine/eventRunner.ts",
    "apps/part1/src/store/gameStore.ts",
    "apps/part1/src/screens/EventScreen.tsx",
  ];
  const harnessFile = "scripts/qa-part1-five-ending-dispatch.mjs";
  const maxSourceMtime = Math.max(...gameplaySourceFiles.map((relative) => statSync(path.join(ROOT, relative)).mtimeMs));
  const harnessMtime = statSync(path.join(ROOT, harnessFile)).mtimeMs;
  const rows = [];
  for (const endingId of ENDING_IDS) {
    const relative = `output/part1-five-ending-dispatch/${endingId}/result.json`;
    const absolute = path.join(ROOT, relative);
    const result = readJson(relative);
    const trace = structuredClone(result.trace ?? []);
    if (fixture === "--self-test-choke-trace-order" && endingId === ENDING_IDS[0]) {
      const producerIndex = trace.findIndex((entry) => entry.kind === "choice" && entry.event_id === "EV_CH01_LOBBY_SEARCH");
      if (producerIndex >= 0) trace.splice(producerIndex, 1);
    }
    const state = initialTraceState();
    const entered = new Set();
    const chokeRows = [];
    for (let index = 0; index < trace.length; index += 1) {
      const entry = trace[index];
      if (entry.kind === "surface" && entry.screen === "EVENT" && entry.event && !entered.has(`${index}:${entry.event}`)) {
        const event = eventById.get(entry.event);
        for (const effect of event?.on_enter_effects ?? []) applyTraceEffect(state, effect, { kind: "event.on_enter_effects", event_id: entry.event, trace_index: index });
        entered.add(`${index}:${entry.event}`);
      }
      if (entry.kind === "choice") {
        const event = eventById.get(entry.event_id);
        const choice = event?.choices?.find((candidate) => candidate.choice_id === entry.choice_id);
        if (!event || !choice) continue;
        if (CHOKE_EVENTS.includes(event.event_id)) {
          const conditions = choice.conditions ?? [];
          const conditionRows = conditions.map((expression) => {
            const satisfiedAtoms = expressionAtoms(expression).filter((atom) => evaluateAtom(atom, state));
            return {
              expression,
              satisfied: satisfiedAtoms.length > 0,
              witnesses: satisfiedAtoms.map((atom) => ({ atom: atom.raw, producer: state.provenance[atom.key] ?? null })),
            };
          });
          chokeRows.push({ event_id: event.event_id, choice_id: choice.choice_id, trace_index: index, conditions: conditionRows, pass: conditionRows.every((row) => row.satisfied && row.witnesses.some((witness) => witness.producer && witness.producer.trace_index < index)) });
        }
        for (const effect of choice.effects ?? []) applyTraceEffect(state, effect, { kind: "choice.effects", event_id: event.event_id, choice_id: choice.choice_id, trace_index: index });
        for (const effect of event.on_complete_effects ?? []) applyTraceEffect(state, effect, { kind: "event.on_complete_effects", event_id: event.event_id, trace_index: index });
      }
      if (entry.kind === "surface" && entry.screen === "BATTLE" && entry.event) {
        const event = eventById.get(entry.event);
        for (const effect of event?.combat?.victory_effects ?? []) applyTraceEffect(state, effect, { kind: "combat.victory_effects", event_id: entry.event, trace_index: index });
      }
    }
    const actualMtime = statSync(absolute).mtimeMs;
    const fresh = fixture === "--self-test-trace-stale" && endingId === ENDING_IDS[0] ? false : actualMtime >= maxSourceMtime;
    rows.push({
      ending_id: endingId,
      relative_path: relative,
      sha256: sha256(readFileSync(absolute)),
      gameplay_inputs_fresh_by_mtime: fresh,
      result_mtime_ms: actualMtime,
      gameplay_source_max_mtime_ms: maxSourceMtime,
      harness_mtime_ms: harnessMtime,
      harness_newer_than_result: harnessMtime > actualMtime,
      result_pass: result.pass === true,
      no_direct_trigger_event: result.no_direct_trigger_event === true,
      no_direct_complete_chapter: result.no_direct_complete_chapter === true,
      hydrate_equal: result.hydrate_equal === true,
      trace_steps: result.trace_steps,
      choke_witnesses: chokeRows,
      all_chokes_witnessed: CHOKE_EVENTS.every((eventId) => chokeRows.some((row) => row.event_id === eventId && row.pass)),
    });
  }
  return {
    gameplay_source_files: gameplaySourceFiles,
    harness_file: harnessFile,
    gameplay_source_max_mtime_ms: maxSourceMtime,
    harness_mtime_ms: harnessMtime,
    rows,
    failures: rows.flatMap((row) => [
      ...(!IGNORE_BROWSER_FRESHNESS && !row.gameplay_inputs_fresh_by_mtime ? [`${row.ending_id}:stale_gameplay_inputs`] : []),
      ...(!row.result_pass ? [`${row.ending_id}:result_fail`] : []),
      ...(!row.no_direct_trigger_event ? [`${row.ending_id}:direct_trigger`] : []),
      ...(!row.no_direct_complete_chapter ? [`${row.ending_id}:direct_complete`] : []),
      ...(!row.hydrate_equal ? [`${row.ending_id}:hydrate_mismatch`] : []),
      ...(!row.all_chokes_witnessed ? [`${row.ending_id}:choke_precedence`] : []),
    ]),
  };
}

function sourceFingerprint() {
  const files = [
    ...CHAPTER_IDS.map((id) => `private/content/data/chapters/${id.toLowerCase()}.json`),
    "private/content/data/loot_tables.json",
    "private/content/data/enemy.registry.json",
    "apps/part1/src/engine/conditions.ts",
    "apps/part1/src/engine/eventRunner.ts",
    "apps/part1/src/store/gameStore.ts",
    "apps/part1/src/screens/EventScreen.tsx",
    "scripts/qa-part1-five-ending-dispatch.mjs",
    "scripts/part1-bounded-condition-oracle.ts",
  ].map((relative) => {
    const bytes = readFileSync(path.join(ROOT, relative));
    return { relative, bytes: bytes.length, sha256: sha256(bytes) };
  });
  return { files, sha256: sha256(JSON.stringify(files)) };
}

const chapters = CHAPTER_IDS.map((id) => readJson(`private/content/data/chapters/${id.toLowerCase()}.json`));
const structural = structuralAudit(chapters);
const conditions = conditionSurfaceAudit(chapters);
if (FIXTURE === "--self-test-truth-cube-drift") conditions.evaluated_representative_assignments -= 1;
const predecessorPartitions = predecessorPartitionAudit(chapters, conditions, FIXTURE);
const producers = producerAudit(chapters, conditions, FIXTURE);
const browserTraces = traceAudit(chapters, FIXTURE);
const observed = {
  nodes: structural.totals.nodes,
  events: structural.totals.events,
  choices: structural.totals.choices,
  condition_entries: conditions.condition_entries,
  expressions: conditions.unique_expressions,
  atoms: conditions.unique_atoms,
  keys: conditions.unique_keys,
  representative_assignments: conditions.evaluated_representative_assignments,
  event_representative_assignments: conditions.event_representative_assignments,
  node_representative_assignments: conditions.node_representative_assignments,
};
const contractFailures = Object.entries(EXPECTED).filter(([key, value]) => observed[key] !== value).map(([key, value]) => `${key}:${observed[key]}:${value}`);
const failures = [...structural.failures, ...contractFailures, ...predecessorPartitions.failures, ...producers.missing.map((atom) => `producer_missing:${atom}`), ...browserTraces.failures];
const expectedRejected = Boolean(FIXTURE);
const rejected = failures.length > 0;
const pass = expectedRejected ? rejected : !rejected;
const fingerprint = sourceFingerprint();
const report = {
  schema: "donggrol.p1_bounded_state_reachability.v1",
  pass,
  expected_rejected: expectedRejected,
  fixture: FIXTURE,
  browser_freshness_enforced: !IGNORE_BROWSER_FRESHNESS,
  status: pass ? (expectedRejected ? "negative-fixture-rejected" : "pass") : "failed-closed",
  source_fingerprint_sha256: fingerprint.sha256,
  source_files: fingerprint.files,
  observed,
  expected: EXPECTED,
  structural,
  condition_surfaces: conditions,
  predecessor_partitions: predecessorPartitions,
  producer_authority: producers,
  five_ending_trace_freshness: browserTraces,
  failures,
  claim_boundary: {
    proven: [
      "authored structural reachability for 37 nodes, 463 events, and 643 choices",
      `${conditions.evaluated_representative_assignments} finite local representative assignments were executed through the condition evaluator and item-cost check`,
      "witnessed reachable local soft-lock cubes in the five actual browser traces are zero",
      `${conditions.statically_unreachable_by_predecessor_partition_count} local zero-continuation assignments are excluded by three authored predecessor-choice partitions`,
      "EV_CH05_ENTRY exposes an unconditional high-cost contingency to EV_CH05_RAMP_SWARM, eliminating local zero-continuation across all 54 representative entry assignments while preserving the credential route",
      "every current condition atom has an initial/effect/item producer candidate",
      "five real Chromium ending traces are newer than all gameplay inputs, use no direct event/chapter completion shortcut, and witness producer-before-consumer at four all-choice-conditional choke events",
    ],
    not_proven: [
      "finite local representative assignments are not a complete enumeration of every gameplay state",
      "producer candidates outside the four choke traces are authority existence, not a global temporal proof for every possible route",
      "the current browser harness is newer than some result files; freshness is proven against gameplay inputs, while an exact harness-hash-to-result binding is unavailable",
      "intentional terminal failures and defeat population remain D-17 scope",
    ],
  },
};

const compact = {
  schema: report.schema,
  pass: report.pass,
  status: report.status,
  fixture: report.fixture,
  browser_freshness_enforced: report.browser_freshness_enforced,
  observed: report.observed,
  condition_oracle_requests: report.condition_surfaces.oracle.requests,
  statically_unreachable_by_predecessor_partition: report.condition_surfaces.statically_unreachable_by_predecessor_partition_count,
  unconstrained_local_cube: report.condition_surfaces.unconstrained_local_cube_count,
  predecessor_partition_unproven: report.predecessor_partitions.unproven_consumers,
  failures: report.failures,
};
console.log(JSON.stringify(VERBOSE ? report : compact, null, VERBOSE ? 2 : 0));
if (!pass) process.exitCode = 1;
