import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-executable-state-graph`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-executable-state-graph");
if (apply !== confirm) throw new Error("double_confirmation_required");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const raw = (relativePath) => readFileSync(resolve(root, relativePath), "utf8");
const normalized = (relativePath) => raw(relativePath).replaceAll("\r\n", "\n");
const preserveEol = (relativePath, body) => raw(relativePath).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;
const expected = {
  "package.json": "2537bfad3d2110e2e6c2bbc1734657ecf087c65e1299833656371cf812bc8ebc",
  "scripts/audit-part1-flow.mjs": "ce79b665a78b4c95208455aac91bc5a2c9b6754754644cc7a9d4eb1cefabd11d",
  "apps/part1/src/engine/eventRunner.ts": "4f00370319fcb29e5e8d3a2dae25f6b0d93fe8fdbce6c13a501331273daf77f0",
  "apps/part1/src/screens/SafehouseScreen.tsx": "20d64494cf2cb2a82370c86998c28e6bbaba8811326bb699e557045f7d6ab42a"
};
for (const [relativePath, digest] of Object.entries(expected)) {
  const actual = sha(readFileSync(resolve(root, relativePath)));
  if (actual !== digest) throw new Error(`preimage:${relativePath}:${actual}`);
}

let flow = normalized("scripts/audit-part1-flow.mjs");
const summaryAnchor = `  const endingEvents = events.filter((event) => {
    const choices = event.choices ?? [];
    return choices.length === 0 || choices.some((choice) => /^END_CH\\d{2}$/u.test(choice.next_event_id ?? ""));
  });

  summaries.push({
    chapterId,
    title: chapter.title,
    events: events.length,
    choices: choiceCount,
    reachableEvents: reachable.size,
    endingEvents: endingEvents.map((event) => event.event_id),
  });`;
const summaryReplacement = `  const nodeEdges = new Map((chapter.nodes ?? []).map((node) => [node.node_id, (node.connections ?? []).map((connection) => connection.to)]));
  const reachableNodes = new Set(chapter.entry_node_id ? [chapter.entry_node_id] : []);
  const nodeStack = [...reachableNodes];
  while (nodeStack.length > 0) {
    const nodeId = nodeStack.pop();
    for (const nextNodeId of nodeEdges.get(nodeId) ?? []) {
      if (reachableNodes.has(nextNodeId)) continue;
      reachableNodes.add(nextNodeId);
      nodeStack.push(nextNodeId);
    }
  }
  const directEventIds = new Set((chapter.nodes ?? []).filter((node) => reachableNodes.has(node.node_id)).flatMap((node) => node.event_ids ?? []));
  const dispatchReachable = new Set([...directEventIds].filter((eventId) => eventById.has(eventId)));
  const dispatchStack = [...dispatchReachable];
  while (dispatchStack.length > 0) {
    const eventId = dispatchStack.pop();
    for (const nextId of edgeMap.get(eventId) ?? []) {
      if (!eventById.has(nextId) || dispatchReachable.has(nextId)) continue;
      dispatchReachable.add(nextId);
      dispatchStack.push(nextId);
    }
  }
  if (dispatchReachable.size !== events.length) {
    const missing = events.filter((event) => !dispatchReachable.has(event.event_id)).map((event) => event.event_id);
    addIssue(issues, "error", chapterId, null, "authored node/event dispatch leaves unreachable events", { missing });
  }

  const endingEvents = events.filter((event) => {
    const choices = event.choices ?? [];
    return choices.length === 0 || choices.some((choice) => /^END_CH\\d{2}$/u.test(choice.next_event_id ?? ""));
  });

  summaries.push({
    chapterId,
    title: chapter.title,
    events: events.length,
    choices: choiceCount,
    linkedReachableEvents: reachable.size,
    reachableEvents: dispatchReachable.size,
    reachableNodes: reachableNodes.size,
    endingEvents: endingEvents.map((event) => event.event_id),
  });`;
if (!flow.includes(summaryAnchor)) throw new Error("flow_summary_anchor_missing");
flow = flow.replace(summaryAnchor, summaryReplacement)
  .replace("| chapter | events | choices | reachable | endings |", "| chapter | events | choices | dispatch reachable | linked from entry | nodes | endings |")
  .replace("|---|---:|---:|---:|---|", "|---|---:|---:|---:|---:|---:|---|")
  .replace("${chapter.reachableEvents} | ${chapter.endingEvents.join(\", \")}", "${chapter.reachableEvents} | ${chapter.linkedReachableEvents} | ${chapter.reachableNodes} | ${chapter.endingEvents.join(\", \")}");

let runner = normalized("apps/part1/src/engine/eventRunner.ts");
const schedulerAnchor = "    const availableEvents = chapter.events.filter((event) => event.node_id === nodeId).filter((event) => this.canTriggerEvent(event)).sort((left, right) => right.priority - left.priority);";
const schedulerReplacement = "    const availableEvents = (node.event_ids ?? []).map((eventId) => chapter.events.find((event) => event.event_id === eventId)).filter((event): event is GameEvent => Boolean(event && this.canTriggerEvent(event))).sort((left, right) => right.priority - left.priority);";
if (!runner.includes(schedulerAnchor)) throw new Error("runner_scheduler_anchor_missing");
runner = runner.replace(schedulerAnchor, schedulerReplacement);
const triggerAnchor = "  triggerEvent(eventId: string) {";
if (!runner.includes(triggerAnchor)) throw new Error("runner_trigger_anchor_missing");
runner = runner.replace(triggerAnchor, `  canOpenEvent(eventId: string): boolean {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const event = chapter?.events.find((entry) => entry.event_id === eventId);
    return Boolean(event && this.canTriggerEvent(event));
  }

${triggerAnchor}`);

let safehouse = normalized("apps/part1/src/screens/SafehouseScreen.tsx");
const safehouseEventsAnchor = "  const nodeEvents = (node?.event_ids ?? []).map((eventId) => chapter?.events.find((event) => event.event_id === eventId)).filter(Boolean);";
const safehouseEventsReplacement = "  const nodeEvents = (node?.event_ids ?? []).map((eventId) => chapter?.events.find((event) => event.event_id === eventId)).filter((event) => Boolean(event && eventRunner.canOpenEvent(event.event_id)));";
if (!safehouse.includes(safehouseEventsAnchor)) throw new Error("safehouse_events_anchor_missing");
safehouse = safehouse.replace(safehouseEventsAnchor, safehouseEventsReplacement);
const firstEventAnchor = `  const enterFirstEvent = () => {
    const eventId = nodeEvents[0]?.event_id;
    if (!eventId) return;
    playChoiceSelect();
    eventRunner.triggerEvent(eventId);
  };`;
const eventHandlerReplacement = `  const enterEvent = (eventId: string) => {
    playChoiceSelect();
    if (!eventRunner.canOpenEvent(eventId)) return;
    eventRunner.triggerEvent(eventId);
  };`;
if (!safehouse.includes(firstEventAnchor)) throw new Error("safehouse_handler_anchor_missing");
safehouse = safehouse.replace(firstEventAnchor, eventHandlerReplacement);
const firstButtonAnchor = '          {nodeEvents.length > 0 ? <button className="primary-action tactical-frame" type="button" onClick={enterFirstEvent}>거점 사건 확인</button> : null}';
const eventButtonsReplacement = '          {nodeEvents.map((event) => <button key={event!.event_id} className="primary-action tactical-frame" type="button" onClick={() => enterEvent(event!.event_id)}>{event!.title}</button>)}';
if (!safehouse.includes(firstButtonAnchor)) throw new Error("safehouse_button_anchor_missing");
safehouse = safehouse.replace(firstButtonAnchor, eventButtonsReplacement);

let pkg = normalized("package.json");
const commandAnchor = '    "qa:part1:flow": "node scripts/audit-part1-flow.mjs",';
if (!pkg.includes(commandAnchor)) throw new Error("package_command_anchor_missing");
pkg = pkg.replace(commandAnchor, `${commandAnchor}
    "qa:part1:executable-state-graph": "node scripts/audit-part1-executable-state-graph.mjs && node scripts/audit-part1-executable-state-graph.mjs --self-test-disconnected-node && node scripts/audit-part1-executable-state-graph.mjs --self-test-dangling-event && node scripts/audit-part1-executable-state-graph.mjs --self-test-trapped-node && node scripts/audit-part1-executable-state-graph.mjs --self-test-orphan-event && node scripts/test-part1-safehouse-event-surface.mjs",`);
const guardAnchor = "npm run qa:part1:flow && npm run qa:part1:long";
if (!pkg.includes(guardAnchor)) throw new Error("package_guard_anchor_missing");
pkg = pkg.replace(guardAnchor, "npm run qa:part1:flow && npm run qa:part1:executable-state-graph && npm run qa:part1:long");
const opsAnchor = '    "ops:part1:ending-authority-consolidation": "scripts\\\\ops-part1-ending-authority-consolidation.bat",';
if (!pkg.includes(opsAnchor)) throw new Error("package_ops_anchor_missing");
pkg = pkg.replace(opsAnchor, `${opsAnchor}
    "ops:part1:executable-state-graph": "scripts\\\\ops-part1-executable-state-graph.bat",`);

const outputs = new Map([
  ["scripts/audit-part1-flow.mjs", preserveEol("scripts/audit-part1-flow.mjs", flow)],
  ["apps/part1/src/engine/eventRunner.ts", preserveEol("apps/part1/src/engine/eventRunner.ts", runner)],
  ["apps/part1/src/screens/SafehouseScreen.tsx", preserveEol("apps/part1/src/screens/SafehouseScreen.tsx", safehouse)],
  ["package.json", preserveEol("package.json", pkg)]
]);
const report = { schema: "donggrol.p1_executable_state_graph_ops.v2", mode: apply ? "apply" : "plan", pass: true, outputs: [], recovery: null };
for (const [relativePath, body] of outputs) {
  report.outputs.push({
    path: relativePath,
    before_sha256: sha(readFileSync(resolve(root, relativePath))),
    after_sha256: sha(Buffer.from(body))
  });
}

if (apply) {
  mkdirSync(backupRoot, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(backupRoot, attemptId);
  mkdirSync(attemptDir);
  const files = [];
  for (const [relativePath] of outputs) {
    const source = resolve(root, relativePath);
    const backup = join(attemptDir, "files", relativePath);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const digest = sha(readFileSync(source));
    if (sha(readFileSync(backup)) !== digest) throw new Error(`backup_hash:${relativePath}`);
    files.push({ path: relativePath, bytes: statSync(source).size, sha256: digest });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_executable_state_graph_backup.v2", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  for (const [relativePath, body] of outputs) writeFileSync(resolve(root, relativePath), body, "utf8");
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
