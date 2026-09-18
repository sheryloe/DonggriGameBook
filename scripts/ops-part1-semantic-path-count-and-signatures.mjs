#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-semantic-path-count-and-signatures");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-count-and-signatures";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (absolute) => readFileSync(absolute);
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => { const first = source.indexOf(before); if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`); return source.slice(0, first) + after + source.slice(first + before.length); };

const counter = spawnSync(process.execPath, [path.join(ROOT, "node_modules/tsx/dist/cli.mjs"), path.join(ROOT, "scripts/audit-part1-semantic-path-count.ts")], { cwd: ROOT, encoding: "utf8", maxBuffer: 10_000_000 });
if (counter.status !== 0) throw new Error(`exact_counter_failed:${counter.stderr || counter.stdout}`);
const exact = JSON.parse(counter.stdout);
if (!exact.pass) throw new Error(`exact_counter_not_pass:${JSON.stringify(exact.failures)}`);

const chapters = [1, 2, 3, 4, 5].map((number) => JSON.parse(read(path.join(ROOT, `private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`)).toString("utf8")));
const rawGraph = {
  nodes: chapters.reduce((sum, chapter) => sum + chapter.nodes.length, 0),
  events: chapters.reduce((sum, chapter) => sum + chapter.events.length, 0),
  choices: chapters.reduce((sum, chapter) => sum + chapter.events.reduce((eventSum, event) => eventSum + (event.choices?.length ?? 0), 0), 0),
  chapters: Object.fromEntries(chapters.map((chapter) => [chapter.chapter_id, { nodes: chapter.nodes.length, events: chapter.events.length, choices: chapter.events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0) }])),
};
if (rawGraph.nodes !== 37 || rawGraph.events !== 370 || rawGraph.choices !== 539) throw new Error(`raw_graph_drift:${JSON.stringify(rawGraph)}`);
const questAuthority = JSON.parse(read(path.join(ROOT, "private/content/data/part1.quest-terminal-witness-authority.json")).toString("utf8"));
const separated = {
  schema: "donggrol.p1_path_and_signature_report.v1",
  raw_authored_graph: { ...rawGraph, meaning: "authored dispatch inventory; not a path count" },
  progress_normalized_semantic_paths: { count: exact.progress_normalized_semantic_paths, population_sha256: exact.semantic_population_sha256, meaning: "unique nine-axis terminal determinant signatures" },
  ending_signatures: { count: Object.keys(exact.endings).length, rows: exact.endings, meaning: "ending-partitioned semantic determinant signatures" },
  quest_terminal_signatures: { quests: questAuthority.inventory.quests, canonical_witnesses: questAuthority.inventory.canonical_witnesses, successful: questAuthority.inventory.successful_witnesses, policy_failure: questAuthority.inventory.policy_failure_witnesses, authority_projection_sha256: questAuthority.authority_projection_sha256, meaning: "quest terminal witnesses; never multiplied into ending path count" },
  mixed_or_multiplied_claims: 0,
  p2_p4_runtime_fingerprint_sha256: questAuthority.source_bindings.p2_p4_runtime_fingerprint_sha256,
};

const targets = [];
function addTarget(absolute, body) { const existed = existsSync(absolute); const previous = existed ? read(absolute) : Buffer.alloc(0); const next = Buffer.from(body); targets.push({ absolute, relative: path.relative(ROOT, absolute).replaceAll("\\", "/"), existed, previous, next, before_sha256: existed ? sha256(previous) : null, after_sha256: sha256(next), changed: !existed || !previous.equals(next) }); }
addTarget(path.join(ROOT, "docs/ops/PART1_EXACT_SEMANTIC_PATH_COUNT.json"), json(exact));
addTarget(path.join(ROOT, "docs/ops/PART1_PATH_AND_SIGNATURE_REPORT.json"), json(separated));

const packagePath = path.join(ROOT, "package.json");
const packageJson = JSON.parse(read(packagePath).toString("utf8"));
packageJson.scripts["qa:part1:semantic-path-count"] = "tsx scripts/audit-part1-semantic-path-count.ts";
packageJson.scripts["ops:part1:semantic-path-count"] = "scripts\\ops-part1-semantic-path-count-and-signatures.bat";
packageJson.scripts["qa:part1:content-guard"] = replaceOnce(packageJson.scripts["qa:part1:content-guard"], "npm run qa:part1:executable-state-graph &&", "npm run qa:part1:executable-state-graph && npm run qa:part1:semantic-path-count &&", "content-guard-semantic-count");
addTarget(packagePath, json(packageJson));

const checklistPath = path.join(SPEC, "checklist.md"), evidencePath = path.join(SPEC, "evidence.md"), handoffPath = path.join(SPEC, "handoff.md");
let checklist = read(checklistPath).toString("utf8");
checklist = replaceOnce(checklist, "- [ ] D-05 `TODO` Compute the exact progress-normalized semantic path count. Cap exhaustion or another fail-closed reason may be recorded as an honest non-terminal result but can never satisfy PASS.", `- [x] D-05 \`PASS\` Exact independent enumeration completed without a cap: ${exact.progress_normalized_semantic_paths} progress-normalized nine-axis semantic paths. All five endings are nonzero and inside the D-15 predeclared ranges; authority/source/canonicalizer drift is fail-closed.`, "checklist-d05");
checklist = replaceOnce(checklist, "- [ ] D-06 `TODO` Report raw graph size, semantic paths, ending signatures, and quest signatures separately.", "- [x] D-06 `PASS` Report raw graph 37 nodes/370 events/539 choices, 512 semantic paths, five ending signature partitions, and 54 quest terminal witnesses in separate non-multiplied sections.", "checklist-d06");
addTarget(checklistPath, checklist);
let evidence = read(evidencePath).toString("utf8");
evidence = replaceOnce(evidence, "| D-05 | TODO | checklist.md#D-05 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |", "| D-05 | PASS | checklist.md#D-05 | Independent exact enumeration: 512 semantic paths; five endings nonzero and within frozen D-15 ranges | CONTROL |", "evidence-d05");
evidence = replaceOnce(evidence, "| D-06 | TODO | checklist.md#D-06 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |", "| D-06 | PASS | checklist.md#D-06 | Raw graph, semantic path, ending signature, and quest signature claims reported separately | CONTROL |", "evidence-d06");
evidence += `\n## D-05/D-06 exact semantic path and separated signature report — 2026-08-17 KST\n\n- Exact counter PASS: ${exact.progress_normalized_semantic_paths} signatures; population SHA-256 \`${exact.semantic_population_sha256}\`; authority \`${exact.authority_sha256}\`; source \`${exact.source_fingerprint_sha256}\`.\n- Counts: Mirror ${exact.endings.P1_END_MIRROR_WITNESS.count}, Signal ${exact.endings.P1_END_SIGNAL_KEEPERS.count}, Smuggler ${exact.endings.P1_END_SMUGGLER_TIDE.count}, Controlled ${exact.endings.P1_END_CONTROLLED_PASSAGE.count}, Ashen ${exact.endings.P1_END_ASHEN_ESCAPE.count}; every count is nonzero and every share is inside the frozen D-15 range.\n- D-06 separation: raw graph 37/370/539; semantic paths 512; ending signature partitions 5; quest terminal witnesses 54 across 27 quests. These values are not multiplied or mislabeled as one another.\n`;
addTarget(evidencePath, evidence);
let handoff = read(handoffPath).toString("utf8");
handoff = replaceOnce(handoff, "- Next safe action: run the independent D-05 exact semantic-path counter against the already frozen D-15 authority, then publish the D-06 separated raw-graph/semantic-path/ending/quest signature report. J-12/J-12A and external K gates remain open and unchanged.", "- Next safe action: continue D-07 through D-12 local route/replay/handoff closure, while D-13 blind-player and D-14 two-reviewer evidence remain human gates. J-12/J-12A and external K gates remain open and unchanged.", "handoff-next");
handoff += `\n## D-05/D-06 terminal handoff — 2026-08-17 KST\n\n- D-05 and D-06 are PASS. Exact counter result is 512 with all five endings nonzero/in-range; the separated report prevents raw graph, semantic, ending, and quest signature counts from being conflated.\n- No ending threshold or D-15 range changed after counter execution.\n`;
addTarget(handoffPath, handoff);

const report = { schema: "donggrol.p1_semantic_path_count_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", exact_summary: { total: exact.progress_normalized_semantic_paths, endings: Object.fromEntries(Object.entries(exact.endings).map(([key, value]) => [key, value.count])), population_sha256: exact.semantic_population_sha256 }, targets: targets.map(({ previous: _p, next: _n, absolute: _a, ...row }) => row), required_apply_flags: ["--apply", "--confirm-part1-semantic-path-count-and-signatures"], writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: true });
  const files = [];
  for (const target of targets) { if (target.existed) { const backup = path.join(backupDir, "files", target.relative.replace(/^\.\.\//u, "control-plane/")); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(target.absolute, backup); if (sha256(read(backup)) !== target.before_sha256) throw new Error(`backup_readback:${target.relative}`); } files.push({ relative: target.relative, existed: target.existed, bytes: target.previous.length, sha256: target.before_sha256 }); }
  const manifest = json({ schema: "donggrol.p1_semantic_path_count_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const target of targets) if (target.changed) { mkdirSync(path.dirname(target.absolute), { recursive: true }); writeFileSync(target.absolute, target.next); }
  report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) }; writeFileSync(path.join(backupDir, "result.json"), json(report));
}
console.log(JSON.stringify(report, null, 2));
