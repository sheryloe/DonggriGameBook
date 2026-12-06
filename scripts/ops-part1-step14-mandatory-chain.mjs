import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TARGET = path.join(ROOT, "apps", "part1", "src", "engine", "eventRunner.ts");
const CONFIRM = "--confirm-p1-step14-mandatory-chain";
const apply = process.argv.includes("--apply");
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const before = fs.readFileSync(TARGET);
let text = before.toString("utf8");

const replacements = [
  [
    '      if (nextEventId) this.routeToNext(nextEventId); else store.setScreen("CHAPTER_MAP");',
    '      if (nextEventId) this.routeToNext(nextEventId); else this.routeToPacingEventOrMap();',
  ],
  [
    '    store.setEvent(null);\n    store.setScreen("CHAPTER_MAP");\n  }\n\n  canSelectChoice(choice: Choice): boolean {',
    '    this.routeToPacingEventOrMap();\n  }\n\n  canSelectChoice(choice: Choice): boolean {',
  ],
  [
    '  private canTriggerEvent(event: GameEvent): boolean {',
    `  private routeToPacingEventOrMap(): void {
    const store = useGameStore.getState();
    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");
    const node = chapter?.nodes.find((entry) => entry.node_id === store.currentNodeId);
    const nextMandatory = (node?.event_ids ?? [])
      .map((eventId) => chapter?.events.find((event) => event.event_id === eventId))
      .filter((event): event is GameEvent => Boolean(event && Number(event.priority ?? 0) >= 70 && this.canTriggerEvent(event)))
      .sort((left, right) => right.priority - left.priority)[0];
    store.setEvent(null);
    if (nextMandatory) {
      this.triggerEvent(nextMandatory.event_id);
      return;
    }
    store.setScreen("CHAPTER_MAP");
  }

  private canTriggerEvent(event: GameEvent): boolean {`,
  ],
];
for (const [from, to] of replacements) {
  if (text.split(from).length !== 2) throw new Error(`replacement_cardinality:${from.slice(0, 60)}`);
  text = text.replace(from, to);
}
const after = Buffer.from(text, "utf8");
const report = { schema: "donggrol.part1.step14.mandatory-chain-ops.v1", mode: apply ? "apply" : "plan", target: path.relative(ROOT, TARGET).replace(/\\/gu, "/"), before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after), writes_performed: false };
if (!apply) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(0);
}
if (!process.argv.includes(CONFIRM)) throw new Error(`missing_confirmation:${CONFIRM}`);
const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const backupDir = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-09-01\\p1-9500-step14-pacing", `${attemptId}-mandatory-chain`);
const backup = path.join(backupDir, "preimages", path.relative(ROOT, TARGET));
fs.mkdirSync(path.dirname(backup), { recursive: true });
fs.copyFileSync(TARGET, backup, fs.constants.COPYFILE_EXCL);
if (!fs.readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.part1.step14.mandatory-chain-backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), files: [{ relative: report.target, bytes: before.length, sha256: report.before_sha256, backup }] }, null, 2)}\n`, "utf8");
const manifestPath = path.join(backupDir, "prechange-manifest.json");
fs.writeFileSync(manifestPath, manifest, { flag: "wx" });
if (!fs.readFileSync(manifestPath).equals(manifest)) throw new Error("manifest_readback_mismatch");
fs.writeFileSync(TARGET, after);
if (!fs.readFileSync(TARGET).equals(after)) throw new Error("target_readback_mismatch");
const final = { ...report, writes_performed: true, recovery_authority: backupDir, manifest_sha256: sha(manifest) };
fs.writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(final, null, 2)}\n`, { flag: "wx" });
process.stdout.write(`${JSON.stringify(final, null, 2)}\n`);
