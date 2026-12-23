import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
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
const flowAnchor = `  const endingEvents = events.filter((event) => {\n    const choices = event.choices ?? [];\n    return choices.length === 0 || choices.some((choice) => /^END_CH\\d{2}$/u.test(choice.next_event_id ?? \"\"));\n  });\n\n  summaries.push({\n    chapterId,\n    title: chapter.title,\n    events: events.length,\n    choices: choiceCount,\n    reachableEvents: reachable.size,\n    endingEvents: endingEvents.map((event) => event.event_id),\n  });`;
const flowReplacement = `  const nodeEdges = new Map((chapter.nodes ?? []).map((node) => [node.node_id, (node.connections ?? []).map((connection) => connection.to)]));\n  const reachableNodes = new Set(chapter.entry_node_id ? [chapter.entry_node_id] : []);\n  const nodeStack = [...reachableNodes];\n  while (nodeStack.length > 0) {\n    const nodeId = nodeStack.pop();\n    for (const nextNodeId of nodeEdges.get(nodeId) ?? []) {\n      if (reachableNodes.has(nextNodeId)) continue;\n      reachableNodes.add(nextNodeId);\n      nodeStack.push(nextNodeId);\n    }\n  }\n  const dispatchReachable = new Set(events.filter((event) => reachableNodes.has(event.node_id)).map((event) => event.event_id));\n  const dispatchStack = [...dispatchReachable];\n  while (dispatchStack.length > 0) {\n    const eventId = dispatchStack.pop();\n    for (const nextId of edgeMap.get(eventId) ?? []) {\n      if (!eventById.has(nextId) || dispatchReachable.has(nextId)) continue;\n      dispatchReachable.add(nextId);\n      dispatchStack.push(nextId);\n    }\n  }\n  if (dispatchReachable.size !== events.length) {\n    const missing = events.filter((event) => !dispatchReachable.has(event.event_id)).map((event) => event.event_id);\n    addIssue(issues, \"error\", chapterId, null, \"authored node/event dispatch leaves unreachable events\", { missing });\n  }\n\n  const endingEvents = events.filter((event) => {\n    const choices = event.choices ?? [];\n    return choices.length === 0 || choices.some((choice) => /^END_CH\\d{2}$/u.test(choice.next_event_id ?? \"\"));\n  });\n\n  summaries.push({\n    chapterId,\n    title: chapter.title,\n    events: events.length,\n    choices: choiceCount,\n    linkedReachableEvents: reachable.size,\n    reachableEvents: dispatchReachable.size,\n    reachableNodes: reachableNodes.size,\n    endingEvents: endingEvents.map((event) => event.event_id),\n  });`;
if (!flow.includes(flowAnchor)) throw new Error("flow_anchor_missing");
flow = flow.replace(flowAnchor, flowReplacement);
flow = flow.replace("| chapter | events | choices | reachable | endings |", "| chapter | events | choices | dispatch reachable | linked from entry | nodes | endings |")
  .replace("|---|---:|---:|---:|---|", "|---|---:|---:|---:|---:|---:|---|")
  .replace("${chapter.reachableEvents} | ${chapter.endingEvents.join(\", \")}", "${chapter.reachableEvents} | ${chapter.linkedReachableEvents} | ${chapter.reachableNodes} | ${chapter.endingEvents.join(\", \")}");

let pkg = normalized("package.json");
const commandAnchor = '    "qa:part1:flow": "node scripts/audit-part1-flow.mjs",';
if (!pkg.includes(commandAnchor)) throw new Error("package_command_anchor_missing");
pkg = pkg.replace(commandAnchor, `${commandAnchor}\n    "qa:part1:executable-state-graph": "node scripts/audit-part1-executable-state-graph.mjs && node scripts/audit-part1-executable-state-graph.mjs --self-test-disconnected-node && node scripts/audit-part1-executable-state-graph.mjs --self-test-dangling-event && node scripts/audit-part1-executable-state-graph.mjs --self-test-trapped-node && node scripts/audit-part1-executable-state-graph.mjs --self-test-orphan-event",`);
const guardAnchor = "npm run qa:part1:flow && npm run qa:part1:long";
if (!pkg.includes(guardAnchor)) throw new Error("package_guard_anchor_missing");
pkg = pkg.replace(guardAnchor, "npm run qa:part1:flow && npm run qa:part1:executable-state-graph && npm run qa:part1:long");
const opsAnchor = '    "ops:part1:ending-authority-consolidation": "scripts\\\\ops-part1-ending-authority-consolidation.bat",';
if (!pkg.includes(opsAnchor)) throw new Error("package_ops_anchor_missing");
pkg = pkg.replace(opsAnchor, `${opsAnchor}\n    "ops:part1:executable-state-graph": "scripts\\\\ops-part1-executable-state-graph.bat",`);

const outputs = new Map([
  ["scripts/audit-part1-flow.mjs", preserveEol("scripts/audit-part1-flow.mjs", flow)],
  ["package.json", preserveEol("package.json", pkg)]
]);
const report = { schema: "donggrol.p1_executable_state_graph_ops.v1", mode: apply ? "apply" : "plan", pass: true, outputs: [], recovery: null };
for (const [relativePath, body] of outputs) {
  const before = readFileSync(resolve(root, relativePath));
  report.outputs.push({ path: relativePath, before_sha256: sha(before), after_sha256: sha(Buffer.from(body)) });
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
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_executable_state_graph_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  for (const [relativePath, body] of outputs) writeFileSync(resolve(root, relativePath), body, "utf8");
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
