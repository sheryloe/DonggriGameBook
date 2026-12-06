#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-19\\p1-relation-ledger-social-control-refresh-001";
const CONFIRM = "--confirm-part1-relation-ledger-social-control-refresh-001";
const TARGETS = ["scripts/audit-part1-relation-ledger.mjs", "scripts/test-part1-ch01-social-consequence.ts", "package.json"];
const TEST = `import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key), clear: () => memory.clear(), key: (index: number) => [...memory.keys()][index] ?? null, get length() { return memory.size; } } });
const runtimeContent = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const runtimeAssets = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (input: string | URL | Request) => ({ ok: true, json: async () => String(input).includes("runtime-asset-manifest") ? runtimeAssets : runtimeContent }) as Response });
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
const chapter = contentLoader.getChapter("CH01");
assert.ok(chapter);
const writerEvent = chapter.events.find((event) => event.event_id === "EV_CH01_WRITER_SAFEHOUSE");
const signalEvent = chapter.events.find((event) => event.event_id === "EV_CH01_ROOFTOP_SIGNAL");
const writerChoice = writerEvent?.choices?.find((choice) => choice.choice_id === "ch01_writer_safe_loot");
const signalChoice = signalEvent?.choices?.find((choice) => choice.choice_id === "ch01_signal_keep_broadcast");
assert.ok(writerEvent && signalEvent && writerChoice && signalChoice);
assert.equal(writerChoice.effects?.filter((effect) => effect.op === "set_flag" && effect.target === "flag:ch01_writer_testimony_shared" && effect.value === true).length, 1);
assert.equal(signalChoice.effects?.filter((effect) => effect.op === "add_reputation" && effect.target === "reputation.record_bureau" && effect.value === 1 && effect.meta?.if === "flag:ch01_writer_testimony_shared").length, 1);
const baseStats = { ...useGameStore.getState().stats, "reputation.record_bureau": 0 };
const reset = (flags: Record<string, boolean>, eventId: string) => useGameStore.setState({ currentChapterId: "CH01", currentNodeId: "YD-08", currentEventId: eventId, currentScreenId: "EVENT", stats: { ...baseStats }, flags: { ...flags }, inventory: [], visitedNodes: ["YD-08"], completedEvents: [], failureState: null });
reset({}, signalEvent.event_id);
eventRunner.selectChoice(signalChoice);
assert.equal(Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0), 0, "conditional reputation leaked without producer flag");
reset({}, writerEvent.event_id);
eventRunner.selectChoice(writerChoice);
assert.equal(useGameStore.getState().flags.ch01_writer_testimony_shared, true, "producer did not set testimony flag");
assert.equal(Number(useGameStore.getState().stats["trust.npc_yoon_haein"] ?? 0), 1, "producer trust consequence missing");
useGameStore.setState({ currentEventId: signalEvent.event_id, currentScreenId: "EVENT" });
eventRunner.selectChoice(signalChoice);
assert.equal(Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0), 1, "conditional reputation did not apply after producer");
console.log("[part1-ch01-social-consequence] PASS producer=flag+trust control=0 treatment=1 leakage=0");
`;
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const abs = (relative) => path.join(ROOT, relative);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const before = new Map(TARGETS.map((relative) => [relative, fs.existsSync(abs(relative)) ? fs.readFileSync(abs(relative)) : null]));
const auditText = before.get(TARGETS[0]).toString("utf8");
if ((auditText.match(/effects\.length !== 146/gu) ?? []).length !== 1) throw new Error("relation_count_preimage_mismatch");
const packageValue = JSON.parse(before.get(TARGETS[2]).toString("utf8"));
const oldCommand = packageValue.scripts["qa:part1:relation-ledger"];
if (!oldCommand || oldCommand.includes("test-part1-ch01-social-consequence")) throw new Error("relation_script_preimage_mismatch");
const desired = new Map([
  [TARGETS[0], Buffer.from(auditText.replace("effects.length !== 146", "effects.length !== 148"))],
  [TARGETS[1], Buffer.from(TEST)],
  [TARGETS[2], json({ ...packageValue, scripts: { ...packageValue.scripts, "qa:part1:relation-ledger": `${oldCommand} && npx tsx scripts/test-part1-ch01-social-consequence.ts` } })],
]);
const report = { schema: "donggrol.p1_relation_ledger_social_control_refresh_ops.v1", approval: "APR-P1-LOCAL-AUTONOMOUS-CLOSEOUT-001", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned", contract: { relationship_effects_before: 146, relationship_effects_after: 148, producer: "ch01_writer_safe_loot", consumer: "ch01_signal_keep_broadcast", paired_control: { flag_absent_reputation_delta: 0, flag_present_reputation_delta: 1 } }, targets: [...desired].map(([relative, bytes]) => ({ relative, existed_before: before.get(relative) !== null, before_bytes: before.get(relative)?.length ?? 0, before_sha256: before.get(relative) ? sha(before.get(relative)) : null, after_bytes: bytes.length, after_sha256: sha(bytes) })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const dir = path.join(BACKUP_ROOT, attemptId);
  const rows = [];
  for (const relative of TARGETS) {
    const bytes = before.get(relative);
    if (bytes) {
      const backup = path.join(dir, "files", relative);
      fs.mkdirSync(path.dirname(backup), { recursive: true });
      fs.writeFileSync(backup, bytes);
      if (!fs.readFileSync(backup).equals(bytes)) throw new Error(`backup_readback_mismatch:${relative}`);
      rows.push({ relative, existed: true, backup, bytes: bytes.length, sha256: sha(bytes) });
    } else rows.push({ relative, existed: false, backup: null, bytes: 0, sha256: null });
  }
  const manifest = json({ schema: "donggrol.p1_relation_ledger_social_control_refresh_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: rows });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  for (const [relative, bytes] of desired) { fs.mkdirSync(path.dirname(abs(relative)), { recursive: true }); fs.writeFileSync(abs(relative), bytes); if (!fs.readFileSync(abs(relative)).equals(bytes)) throw new Error(`target_readback_mismatch:${relative}`); }
  report.writes_performed = true;
  report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest), new_file_requires_delete_approval_for_rollback: TARGETS[1] };
  fs.writeFileSync(path.join(dir, "result.json"), json(report));
}
console.log(JSON.stringify(report));
