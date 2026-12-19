import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-last-choice-receipt";
const CONFIRM = "--confirm-part1-last-choice-receipt";
const TARGETS = [
  "apps/part1/src/types/game.ts", "apps/part1/src/store/gameStore.ts", "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/App.tsx", "apps/part1/src/index.css", "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/utils/choiceEconomy.ts",
  "apps/part1/src/content/part1RelationGateAuthority.ts", "apps/part1/src/utils/lastChoiceReceipt.ts",
  "apps/part1/src/utils/lastChoiceSelector.ts", "apps/part1/src/components/LastChoiceReceiptPanel.tsx",
  "scripts/test-part1-last-choice-receipt.ts", "scripts/audit-part1-last-choice-receipt.mjs",
  "scripts/audit-part1-choice-resource-repeat-safety.mjs",
  "scripts/test-part1-encounter-choice-copy.mjs",
  "scripts/audit-part1-relation-gates.mjs",
  "scripts/test-part1-quest-lifecycle-contract.ts",
  "scripts/audit-part1-item-semantics.mjs", "scripts/test-part1-item-runtime-contract.ts", "scripts/audit-part1-evidence-archive.mjs",
  "scripts/ops-part1-last-choice-receipt.mjs", "scripts/ops-part1-last-choice-receipt.bat", "package.json",
];
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const record = (relative) => {
  const path = resolve(ROOT, relative);
  if (!existsSync(path)) return { path: relative, exists: false, bytes: 0, sha256: null };
  const bytes = readFileSync(path);
  return { path: relative, exists: true, bytes: bytes.length, sha256: sha(bytes) };
};
const missing = TARGETS.filter((path) => !existsSync(resolve(ROOT, path)));
const apply = process.argv.includes("--apply");
if (apply && !process.argv.includes(CONFIRM)) {
  console.error(`REFUSED: --apply requires ${CONFIRM}`);
  process.exit(2);
}
if (missing.length > 0) {
  console.error(JSON.stringify({ pass: false, reason: "authority_target_missing", missing }, null, 2));
  process.exit(1);
}
const before = TARGETS.map(record);
if (!apply) {
  console.log(JSON.stringify({ mode: "plan", approval: "APR-P1-LOCAL-CONTINUATION-002", confirm: CONFIRM, targets: before, mutation: "idempotent-authority-validation" }, null, 2));
  process.exit(0);
}
const attemptId = `apr-p1-local-continuation-002-f12-${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 14)}`;
const attemptDir = resolve(BACKUP_ROOT, attemptId);
for (const entry of before) {
  const destination = resolve(attemptDir, "files", entry.path);
  mkdirSync(dirname(destination), { recursive: true });
  copyFileSync(resolve(ROOT, entry.path), destination);
  if (sha(readFileSync(destination)) !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.path}`);
}
const result = spawnSync(process.execPath, ["scripts/audit-part1-last-choice-receipt.mjs"], { cwd: ROOT, encoding: "utf8" });
const evidence = { schema: "donggrol.part1.last_choice_receipt_apply.v1", attempt_id: attemptId, approval: "APR-P1-LOCAL-CONTINUATION-002", state: result.status === 0 ? "terminal-verified" : "failed-closed", created_at: new Date().toISOString(), before, after: TARGETS.map(record), audit_rc: result.status, audit_stdout: result.stdout, audit_stderr: result.stderr };
mkdirSync(attemptDir, { recursive: true });
writeFileSync(resolve(attemptDir, "apply-evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ mode: "apply", attempt_id: attemptId, recovery_authority: attemptDir, state: evidence.state, audit_rc: result.status }, null, 2));
process.exit(result.status ?? 1);
