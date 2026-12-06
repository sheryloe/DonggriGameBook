import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CONFIRM = "--confirm-p1-step14-mandatory-priority";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
const priorities = {
  EV_CH01_ARCHIVE_DECISION: 80,
  EV_CH01_POWER_RELAY: 80,
  EV_CH01_ROOFTOP_CALIBRATION: 75,
  EV_CH01_BOSS_BROADCAST: 80,
  EV_CH02_BLACKMARKET_LEDGER: 80,
  EV_CH02_BLACKMARKET: 75,
  EV_CH02_DRAINAGE_CTRL: 70,
  EV_CH02_PIER_BARGAIN: 80,
  EV_CH02_SLUICE_DIAGNOSTIC: 80,
  EV_CH02_SLUICE_PREP: 75,
  EV_CH02_SLUICE_BOSS: 70,
  EV_CH03_BLACKOUT_REPAIR: 80,
  EV_CH03_UPPER_NEGOTIATION: 80,
  EV_CH03_BOSS_GARDEN: 80,
  EV_CH04_VENDOR_BARTER: 80,
  EV_CH04_ROUTE_SELECTION: 80,
  EV_CH04_LINE_REPAIR: 90,
  EV_CH04_PRE_BOSS_CHECK: 85,
  EV_CH04_BOSS_PICKER: 80,
  EV_CH04_SECURITY_BADGES: 80,
  EV_CH04_EXIT_CHECK: 80,
  EV_CH04_EXTRACTION: 75,
  EV_CH05_ARC_RELAY: 90,
  EV_CH05_SERVER_PURGE: 85,
  EV_CH05_DATA_ACCESS: 80,
  EV_CH05_KIM_ARA: 80,
  EV_CH05_CORE_PREP: 90,
  EV_CH05_PREP_FINAL: 85,
  EV_CH05_BOSS_LINES: 80,
  EV_CH05_EXTRACTION: 75,
};
const files = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"].map((name) => path.join(ROOT, "private", "content", "data", "chapters", name));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const rows = [];

for (const file of files) {
  const before = fs.readFileSync(file);
  let text = before.toString("utf8");
  const changes = [];
  for (const [eventId, priority] of Object.entries(priorities)) {
    const marker = `"event_id": "${eventId}"`;
    if (!text.includes(marker)) continue;
    const pattern = new RegExp(`("event_id": "${eventId}"[\\s\\S]{0,700}?"priority": )(-?\\d+)`, "u");
    const match = text.match(pattern);
    if (!match) throw new Error(`priority_not_found:${eventId}`);
    const beforePriority = Number(match[2]);
    text = text.replace(pattern, `$1${priority}`);
    changes.push({ event_id: eventId, before: beforePriority, after: priority });
  }
  const after = Buffer.from(text, "utf8");
  rows.push({ file, before, after, changes, before_sha256: sha(before), after_sha256: sha(after) });
}

const found = rows.flatMap((row) => row.changes).map((row) => row.event_id).sort();
const expected = Object.keys(priorities).sort();
if (JSON.stringify(found) !== JSON.stringify(expected)) throw new Error(`priority_inventory_mismatch:${found.length}:${expected.length}`);
const report = {
  schema: "donggrol.part1.step14.mandatory-priority.v1",
  mode: apply ? "apply" : "plan",
  changed_files: rows.filter((row) => !row.before.equals(row.after)).length,
  changed_events: rows.flatMap((row) => row.changes).filter((row) => row.before !== row.after).length,
  files: rows.map((row) => ({ relative: path.relative(ROOT, row.file).replace(/\\/gu, "/"), before_sha256: row.before_sha256, after_sha256: row.after_sha256, changes: row.changes })),
};

if (!apply) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(0);
}
if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);

const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step14-pacing", `${attemptId}-mandatory-priority`);
if (fs.existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
const manifestRows = [];
for (const row of rows) {
  const relative = path.relative(ROOT, row.file);
  const backup = path.join(backupDir, "preimages", relative);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(row.file, backup, fs.constants.COPYFILE_EXCL);
  const readback = fs.readFileSync(backup);
  if (!readback.equals(row.before)) throw new Error(`backup_readback_mismatch:${relative}`);
  manifestRows.push({ relative: relative.replace(/\\/gu, "/"), bytes: row.before.length, sha256: row.before_sha256, backup });
}
const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.part1.step14.mandatory-priority-backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), files: manifestRows }, null, 2)}\n`, "utf8");
const manifestPath = path.join(backupDir, "prechange-manifest.json");
fs.writeFileSync(manifestPath, manifest, { flag: "wx" });
if (!fs.readFileSync(manifestPath).equals(manifest)) throw new Error("manifest_readback_mismatch");

for (const row of rows) {
  if (!row.before.equals(row.after)) fs.writeFileSync(row.file, row.after);
  if (!fs.readFileSync(row.file).equals(row.after)) throw new Error(`target_readback_mismatch:${row.file}`);
}
const finalReport = { ...report, writes_performed: true, recovery_authority: backupDir, manifest_sha256: sha(manifest) };
fs.writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(finalReport, null, 2)}\n`, { flag: "wx" });
process.stdout.write(`${JSON.stringify(finalReport, null, 2)}\n`);
