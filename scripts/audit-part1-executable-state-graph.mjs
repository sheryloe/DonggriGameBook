import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;

function readChapter(chapterId) {
  const file = path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function collectEventTargets(value, targets = []) {
  if (Array.isArray(value)) {
    for (const entry of value) collectEventTargets(entry, targets);
    return targets;
  }
  if (!value || typeof value !== "object") return targets;
  for (const [key, entry] of Object.entries(value)) {
    if (["next_event_id", "fail_event_id", "setback_event_id"].includes(key) && typeof entry === "string") {
      targets.push(entry);
    } else {
      collectEventTargets(entry, targets);
    }
  }
  return targets;
}

function reachableFrom(start, adjacency) {
  const seen = new Set(start ? [start] : []);
  const stack = [...seen];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(next);
    }
  }
  return seen;
}

function applyFixture(chapters) {
  if (!fixture) return;
  const chapter = chapters[0];
  if (fixture === "--self-test-disconnected-node") {
    chapter.nodes.push({ node_id: "FIXTURE_NODE", connections: [], event_ids: [] });
    return;
  }
  if (fixture === "--self-test-dangling-event") {
    chapter.events[0].next_event_id = "EV_FIXTURE_MISSING";
    return;
  }
  if (fixture === "--self-test-trapped-node") {
    const target = chapter.nodes.find((node) => node.node_id !== chapter.entry_node_id && !chapter.exit_node_ids.includes(node.node_id));
    target.connections = [];
    for (const node of chapter.nodes) node.connections = (node.connections ?? []).filter((connection) => connection.to !== target.node_id);
    chapter.nodes[0].connections.push({ to: target.node_id, requires: [], cost: {} });
    return;
  }
  if (fixture === "--self-test-orphan-event") {
    chapter.events.push({ event_id: "EV_FIXTURE_ORPHAN", event_type: "story", node_id: "FIXTURE_MISSING_NODE", choices: [] });
    return;
  }
  throw new Error(`unknown_fixture:${fixture}`);
}

const chapters = chapterIds.map(readChapter);
applyFixture(chapters);
const failures = [];
const chapterReports = [];

for (const chapter of chapters) {
  const nodeById = new Map(chapter.nodes.map((node) => [node.node_id, node]));
  const eventById = new Map(chapter.events.map((event) => [event.event_id, event]));
  const nodeEdges = new Map(chapter.nodes.map((node) => [node.node_id, (node.connections ?? []).map((entry) => entry.to)]));
  const reverseNodeEdges = new Map(chapter.nodes.map((node) => [node.node_id, []]));
  for (const [from, targets] of nodeEdges) {
    for (const to of targets) {
      if (!nodeById.has(to)) failures.push(`${chapter.chapter_id}:node_edge_missing:${from}:${to}`);
      if (reverseNodeEdges.has(to)) reverseNodeEdges.get(to).push(from);
    }
  }

  const reachableNodes = reachableFrom(chapter.entry_node_id, nodeEdges);
  const exitReachableNodes = new Set();
  const reverseStack = [...chapter.exit_node_ids];
  while (reverseStack.length > 0) {
    const current = reverseStack.pop();
    if (exitReachableNodes.has(current)) continue;
    exitReachableNodes.add(current);
    reverseStack.push(...(reverseNodeEdges.get(current) ?? []));
  }
  for (const node of chapter.nodes) {
    if (!reachableNodes.has(node.node_id)) failures.push(`${chapter.chapter_id}:node_unreachable:${node.node_id}`);
    if (!exitReachableNodes.has(node.node_id)) failures.push(`${chapter.chapter_id}:node_cannot_reach_exit:${node.node_id}`);
    const hasRuntimeEvent = chapter.events.some((event) => event.node_id === node.node_id);
    if (!chapter.exit_node_ids.includes(node.node_id) && (node.connections ?? []).length === 0 && !hasRuntimeEvent) {
      failures.push(`${chapter.chapter_id}:node_trapped:${node.node_id}`);
    }
  }

  const eventEdges = new Map();
  for (const event of chapter.events) {
    const targets = [...new Set(collectEventTargets(event))];
    eventEdges.set(event.event_id, targets.filter((target) => !target.startsWith("END_")));
    for (const target of targets) {
      if (!target.startsWith("END_") && !eventById.has(target)) failures.push(`${chapter.chapter_id}:event_edge_missing:${event.event_id}:${target}`);
    }
  }

  const safehouseNodeIds = new Set(chapter.nodes.filter((node) => node.node_type === "safehouse").map((node) => node.node_id));
  const safehouseListedEvents = new Set(
    chapter.nodes.filter((node) => safehouseNodeIds.has(node.node_id)).flatMap((node) => node.event_ids ?? [])
  );
  const directEventIds = new Set(
    chapter.nodes.filter((node) => reachableNodes.has(node.node_id)).flatMap((node) => node.event_ids ?? [])
  );
  for (const eventId of directEventIds) {
    if (!eventById.has(eventId)) failures.push(`${chapter.chapter_id}:node_event_missing:${eventId}`);
  }
  const dispatchableEvents = new Set([...directEventIds].filter((eventId) => eventById.has(eventId)));
  const eventStack = [...dispatchableEvents];
  while (eventStack.length > 0) {
    const current = eventStack.pop();
    for (const target of eventEdges.get(current) ?? []) {
      if (!eventById.has(target) || dispatchableEvents.has(target)) continue;
      dispatchableEvents.add(target);
      eventStack.push(target);
    }
  }
  for (const event of chapter.events) {
    if (!dispatchableEvents.has(event.event_id)) failures.push(`${chapter.chapter_id}:event_not_dispatchable:${event.event_id}`);
  }

  const choiceCount = chapter.events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0);
  chapterReports.push({
    chapter_id: chapter.chapter_id,
    nodes: chapter.nodes.length,
    reachable_nodes: reachableNodes.size,
    exit_reachable_nodes: exitReachableNodes.size,
    events: chapter.events.length,
    dispatchable_events: dispatchableEvents.size,
    direct_node_events: directEventIds.size,
    choices: choiceCount,
    exits: chapter.exit_node_ids.length,
    safehouse_nodes: safehouseNodeIds.size,
    safehouse_listed_events: safehouseListedEvents.size
  });
}

const expectedRejected = Boolean(fixture);
const rejected = failures.length > 0;
const pass = expectedRejected ? rejected : !rejected;
const report = {
  schema: "donggrol.p1_executable_state_graph_audit.v1",
  pass,
  expected_rejected: expectedRejected,
  fixture,
  failures,
  chapters: chapterReports,
  totals: {
    nodes: chapterReports.reduce((sum, row) => sum + row.nodes, 0),
    reachable_nodes: chapterReports.reduce((sum, row) => sum + row.reachable_nodes, 0),
    events: chapterReports.reduce((sum, row) => sum + row.events, 0),
    dispatchable_events: chapterReports.reduce((sum, row) => sum + row.dispatchable_events, 0),
    choices: chapterReports.reduce((sum, row) => sum + row.choices, 0)
  },
  claim_boundary: "authored node dispatch plus explicit event transitions; browser completion and condition-state enumeration remain separate"
};
console.log(JSON.stringify(report, null, 2));
if (!pass) process.exitCode = 1;
