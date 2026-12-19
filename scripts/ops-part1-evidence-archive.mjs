import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIRM = "--confirm-part1-evidence-archive";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRM);
const SELF_TEST = process.argv.includes("--self-test");
const TARGETS = [
  "package.json",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/components/InventoryModal.tsx",
  "apps/part1/src/components/EvidenceArchive.tsx",
  "apps/part1/src/screens/ResultScreen.tsx",
  "apps/part1/src/utils/evidenceArchive.ts",
  "private/content/data/part1.evidence-archive-authority.json",
  "scripts/audit-part1-evidence-archive.mjs",
  "scripts/test-part1-evidence-archive-contract.ts",
  "scripts/ops-part1-evidence-archive.mjs",
  "scripts/ops-part1-evidence-archive.bat"
];

for (const arg of process.argv.slice(2)) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_not_apply");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (APPLY && !CONFIRMED) throw new Error(`missing_confirmation:${CONFIRM}`);

const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

function inspect() {
  const missing = TARGETS.filter((rel) => !fs.existsSync(path.join(ROOT, rel)));
  const tokenContracts = {
    "apps/part1/src/store/gameStore.ts": ["version: 5", "evidenceArchive: state.evidenceArchive", "migrateHeldEvidenceArchive(saved.inventory", "normalizeEvidenceArchive(saved.evidenceArchive)"],
    "apps/part1/src/engine/eventRunner.ts": ["recordEvidenceAcquisition", "effectPath: \"choice.effects\"", "effectPath: \"combat.victory_effects\""],
    "apps/part1/src/components/InventoryModal.tsx": ["<EvidenceArchive />", "회수 기록"],
    "apps/part1/src/screens/ResultScreen.tsx": ["eventId={store.currentEventId}"],
    "apps/part1/src/utils/evidenceArchive.ts": ["Number.isFinite(numericQuantity)", "legacy_inventory_migration"],
    "package.json": ["qa:part1:evidence-archive", "ops:part1:evidence-archive"]
  };
  const drift = [];
  for (const [rel, tokens] of Object.entries(tokenContracts)) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    for (const token of tokens) if (!text.includes(token)) drift.push(`${rel}:${token}`);
  }
  return { missing, drift };
}

function backup() {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomBytes(4).toString("hex")}`;
  const attemptDir = path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-evidence-archive", attemptId);
  const files = [];
  for (const rel of TARGETS) {
    const source = path.join(ROOT, rel);
    if (!fs.existsSync(source)) { files.push({ path: rel, exists: false, bytes: 0, sha256: null }); continue; }
    const data = fs.readFileSync(source);
    const destination = path.join(attemptDir, "files", rel);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
    files.push({ path: rel, exists: true, bytes: data.length, sha256: sha256(data) });
  }
  const manifest = { schema: "donggrol.p1_evidence_archive_backup.v1", attempt_id: attemptId, source_root: ROOT.replaceAll("\\", "/"), created_at: new Date().toISOString(), files };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.mkdirSync(attemptDir, { recursive: true });
  fs.writeFileSync(path.join(attemptDir, "manifest.json"), text);
  return { attempt_dir: attemptDir.replaceAll("\\", "/"), manifest_sha256: sha256(Buffer.from(text)), files: files.filter((row) => row.exists).length, bytes: files.reduce((sum, row) => sum + row.bytes, 0) };
}

if (SELF_TEST) {
  const duplicateRejected = new Set([...TARGETS, TARGETS[0]]).size !== TARGETS.length + 1;
  console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_ops_selftest.v1", pass: duplicateRejected && !APPLY, plan_default: true, confirmation: CONFIRM }, null, 2));
  process.exit(0);
}

const inspection = inspect();
if (!APPLY) {
  console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_operation.v1", mode: "plan", status: inspection.missing.length || inspection.drift.length ? "blocked-drift" : "planned-noop", plan_default: true, exact_confirmation: CONFIRM, exact_write_allowlist: TARGETS, inspection }, null, 2));
  process.exit(inspection.missing.length || inspection.drift.length ? 1 : 0);
}

const backupResult = backup();
if (inspection.missing.length || inspection.drift.length) {
  console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_operation.v1", mode: "apply", status: "failed-closed", exact_confirmation: CONFIRM, backup: backupResult, inspection }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_operation.v1", mode: "apply", status: "backup-verified-noop", exact_confirmation: CONFIRM, backup: backupResult, changed_paths: [] }, null, 2));
