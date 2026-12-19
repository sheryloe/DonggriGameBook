#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "scripts/audit-part1-choice-resource-repeat-safety.mjs";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const CONFIRM = "--confirm-part1-choice-resource-authority-retry-005";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-choice-resource-authority-retry-005";
const OLD_CURRENT = "fd61f77359425fa2c18ee3802520d82aa07f285e0bae505b388f7a5871cb5e28";
const OLD_PRIOR = "72f4020a8b723fbd670c016f06680cefa763674fae6eff7067fcbd21fee0d539";
const NEW_CURRENT = "f7f6f7c69f02b7b1778b43a38269581e89460d1e0173862406593775a767c7bb";
const NEW_PRIOR = "58821d2ebce9018b6dba022972c56c9649ac04f1afb827ac4583b33da10f90fc";
const EXPECTED_P2P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const parse = (relative) => JSON.parse(readFileSync(path.join(ROOT, relative), "utf8"));
const chapters = Object.fromEntries([1, 2, 3, 4, 5].map((number) => { const chapter = parse(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`); return [chapter.chapter_id, chapter]; }));
const runtime = parse("public/runtime-content/game-content-pack.json");
const flatten = (input) => Object.values(input).flatMap((chapter) => chapter.events.flatMap((event) => (event.choices ?? []).map((choice) => ({ chapter: chapter.chapter_id, event, ...choice }))));
const projection = (rows) => rows.map((row) => { const { chapter, event, ...choice } = row; return [chapter, event.event_id, choice]; });
const time = (event, choice) => event.event_type === "outcome" ? 0 : ([...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table") || /loot|search|scavenge/u.test(String(event.event_type).toLowerCase()) ? 2 : 1);
const distribution = (rows) => ({ choices: rows.length, outcomes: rows.filter((row) => row.event.event_type === "outcome").length, actionable: rows.filter((row) => row.event.event_type !== "outcome").length, time1: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 1).length, time2: rows.filter((row) => row.event.event_type !== "outcome" && time(row.event, row) === 2).length });
const rows = flatten(chapters), runtimeRows = flatten(Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, runtime.chapters[id]])));
if (JSON.stringify(distribution(rows)) !== JSON.stringify({ choices: 540, outcomes: 211, actionable: 329, time1: 266, time2: 63 })) throw new Error("current_distribution_drift");
if (JSON.stringify(projection(rows)) !== JSON.stringify(projection(runtimeRows))) throw new Error("source_runtime_projection_drift");
if (sha(JSON.stringify(projection(rows))) !== NEW_CURRENT) throw new Error("current_projection_not_frozen_value");
const retro = structuredClone(chapters), entry = retro.CH05.events.find((event) => event.event_id === "EV_CH05_ENTRY");
entry.choices = entry.choices.filter((choice) => choice.choice_id !== "ch05_contingency_entry");
const priorRows = flatten(retro);
if (JSON.stringify(distribution(priorRows)) !== JSON.stringify({ choices: 539, outcomes: 211, actionable: 328, time1: 265, time2: 63 })) throw new Error("prior_distribution_drift");
if (sha(JSON.stringify(projection(priorRows))) !== NEW_PRIOR) throw new Error("prior_projection_not_frozen_value");
const protectedManifest = parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
let protectedMatches = 0;
for (const row of protectedManifest.choices ?? []) { const choice = chapters[row.chapter_id]?.events.find((event) => event.event_id === row.event_id)?.choices?.find((item) => item.choice_id === row.choice_id); if (choice && sha(Buffer.from(String(choice.preview ?? ""), "utf8")) === row.accepted_preview_sha256) protectedMatches += 1; }
if (protectedMatches !== 48) throw new Error(`protected_preview_drift:${protectedMatches}`);
if (p2p4Fingerprint(runtime) !== EXPECTED_P2P4) throw new Error("p2_p4_fingerprint_drift");
const before = readFileSync(TARGET); let desired = before.toString("utf8");
const replaceOnce = (source, oldValue, newValue, label) => { const first = source.indexOf(oldValue); if (first < 0 || source.indexOf(oldValue, first + oldValue.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`); return source.slice(0, first) + newValue + source.slice(first + oldValue.length); };
desired = replaceOnce(desired, OLD_CURRENT, NEW_CURRENT, "current_projection");
desired = replaceOnce(desired, OLD_PRIOR, NEW_PRIOR, "prior_projection");
desired = replaceOnce(desired, "time1:265,time2:64", "time1:266,time2:63", "current_distribution");
desired = replaceOnce(desired, "time1:264,time2:64", "time1:265,time2:63", "prior_distribution");
const after = Buffer.from(desired), changed = !before.equals(after);
const report = { schema: "donggrol.p1_choice_resource_authority_retry_005_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed ? (apply ? "committed-preverification" : "planned") : "already-applied-no-write", semantic_population_unchanged: true, protected_preview_hashes: protectedMatches, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime), distribution: { current: distribution(rows), prior: distribution(priorRows) }, projection: { old_current: OLD_CURRENT, new_current: NEW_CURRENT, old_prior: OLD_PRIOR, new_prior: NEW_PRIOR }, target: { relative: TARGET_RELATIVE, before_sha256: sha(before), after_sha256: sha(after), changed }, required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed) {
    const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id), backup = path.join(dir, "files", TARGET_RELATIVE);
    if (existsSync(dir)) throw new Error(`backup_exists:${dir}`);
    mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(TARGET, backup);
    if (!readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
    const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_choice_resource_authority_retry_005_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), target: { absolute: TARGET, backup, bytes: before.length, sha256: sha(before) } }, null, 2)}\n`);
    writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
    if (!readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
    writeFileSync(TARGET, after); if (!readFileSync(TARGET).equals(after)) throw new Error("target_readback_mismatch");
    const gate = spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:choice-resource-repeat-safety"], { cwd: ROOT, encoding: "utf8", maxBuffer: 20_000_000 });
    report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; report.focused_gate_exit_code = gate.status;
    writeFileSync(path.join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
    if (gate.status !== 0) throw new Error(`package_gate_failed:${gate.stderr || gate.stdout}`);
  }
}
console.log(JSON.stringify(report, null, 2));
