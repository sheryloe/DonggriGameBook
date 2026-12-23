#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, p2p4Fingerprint, readJson, stableJson } from "./part1-combat-reward-authority-lib.mjs";

const CONFIRM = "--confirm-part1-combat-reward-closure";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-combat-reward-closure";
const PACKAGE_PATH = "package.json";
const FROZEN = {
  "apps/part1/src/types/game.ts": "e975adaa0c35d7dc994a6394594c46a568382b61e72b59141548b4e04e86be46",
  "apps/part1/src/store/gameStore.ts": "35fc09cc043419bc17cc8cd72d38d3bc440e1f722c77ed1e06a2581ad31cb1e2",
  "apps/part1/src/engine/eventRunner.ts": "14b160ab3c18662856af54ee2cd8fcbc7b46511bb4cc0eeab110c2e5f4b6acce",
  "apps/part1/src/App.tsx": "d05f8424a63719d87d820230e59620793ca0ee60e719b443927ba4b0a63f72e5",
  "apps/part1/src/utils/combatRewardReceipt.ts": "297bb7b894bbce96bc96697ba260663cc9e2c998aab7dd4870af1861741c55f5",
  "apps/part1/src/components/CombatRewardReceiptPanel.tsx": "55acc9c78f3e9a2fd3466a3d4ccb44c85435be3dc3be353cae4a2b9fbd6655bb",
  "scripts/part1-combat-reward-authority-lib.mjs": "f95e4c0da2e151eb7f440965f38c6559046159ebfacb9c168e8a7ed1def4a5d1",
  "scripts/audit-part1-combat-reward-closure.mjs": "43a80ae2cefbfd251452563ba3bd0511140fa7b3a05cdf6ec926be64ae33e03b",
  "scripts/test-part1-combat-reward-closure.tsx": "79442e5eab9b38ac3e0f02928fd6af56f742f944bc980e9e319bc3f347ad5619",
  "scripts/run-part1-combat-reward-closure.mjs": "2e3bd3ea5ea76d7088f7329faf51f8f5d8ce0079c22f5aee6fea018159bb0a63",
  "private/content/data/part1.quest-terminal-witness-authority.json": "5e26e577fd03737c209031f6df7cd4f8305af932485a4eb5df913d0a79c610f8",
  "public/runtime-content/game-content-pack.json": "1622ca352124b367beb4632e0e5688f15b6942eab150eb29fdfdc1b147655892",
  "package.json": "c3e0ff2fb04bcde539303c54f0c5ec4024f7e846cc5a2332ffa376a6899535b6",
};
const TARGETS = [...Object.keys(FROZEN), AUTHORITY_PATH, "scripts/ops-part1-combat-reward-closure.mjs", "scripts/ops-part1-combat-reward-closure.bat"];
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const record = (relative) => {
  const path = resolve(ROOT, relative);
  if (!existsSync(path)) return { path: relative, exists: false, bytes: 0, sha256: null };
  const bytes = readFileSync(path);
  return { path: relative, exists: true, bytes: bytes.length, sha256: sha(bytes) };
};

function nextPackage(raw) {
  if (raw.includes('"qa:part1:combat-reward-closure"')) return raw;
  const anchor = '    "qa:part1:quest-terminal-witnesses-negative":';
  const index = raw.indexOf(anchor);
  if (index < 0) throw new Error("package_anchor_missing");
  const lineEnd = raw.indexOf("\n", index);
  const addition = '\n    "ops:part1:combat-reward-closure": "scripts\\\\ops-part1-combat-reward-closure.bat",\n    "qa:part1:combat-reward-closure": "node scripts/audit-part1-combat-reward-closure.mjs && npm run qa:part1:combat-reward-closure-negative && node scripts/run-part1-combat-reward-closure.mjs",\n    "qa:part1:combat-reward-closure-negative": "node scripts/audit-part1-combat-reward-closure.mjs --self-test-missing-battle && node scripts/audit-part1-combat-reward-closure.mjs --self-test-duplicate-effect && node scripts/audit-part1-combat-reward-closure.mjs --self-test-unreachable && node scripts/audit-part1-combat-reward-closure.mjs --self-test-payload-drift && node scripts/audit-part1-combat-reward-closure.mjs --self-test-empty-exclusion && node scripts/audit-part1-combat-reward-closure.mjs --self-test-runtime-drift && node scripts/audit-part1-combat-reward-closure.mjs --self-test-p2-p4-drift",';
  let next = raw.slice(0, lineEnd) + addition + raw.slice(lineEnd);
  const guardBefore = "npm run qa:part1:quest-terminal-witnesses && npm run qa:part1:quest-player-surface";
  const guardAfter = "npm run qa:part1:quest-terminal-witnesses && npm run qa:part1:combat-reward-closure && npm run qa:part1:quest-player-surface";
  if (!next.includes(guardBefore)) throw new Error("content_guard_anchor_missing");
  next = next.replace(guardBefore, guardAfter);
  JSON.parse(next);
  return next;
}

function assertFrozen() {
  for (const [path, expected] of Object.entries(FROZEN)) {
    const actual = record(path).sha256;
    if (path === PACKAGE_PATH && actual !== expected) {
      const raw = readFileSync(resolve(ROOT, path), "utf8");
      if (raw.includes('"qa:part1:combat-reward-closure"')) continue;
    }
    if (actual !== expected) throw new Error(`preimage_drift:${path}:${expected}:${actual}`);
  }
  const runtime = readJson("public/runtime-content/game-content-pack.json");
  const f13 = readJson("private/content/data/part1.quest-terminal-witness-authority.json");
  if (f13.source_bindings?.persist_version !== 6) throw new Error("f13_persist_semantic_drift");
  return { p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime), f13_authority_sha256: record("private/content/data/part1.quest-terminal-witness-authority.json").sha256 };
}

const apply = process.argv.includes("--apply");
if (apply && !process.argv.includes(CONFIRM)) {
  console.error(`REFUSED: --apply requires ${CONFIRM}`);
  process.exit(2);
}
let bindings;
try { bindings = assertFrozen(); } catch (error) { console.error(String(error)); process.exit(1); }
const authority = buildCombatRewardAuthority();
const packageNext = nextPackage(readFileSync(resolve(ROOT, PACKAGE_PATH), "utf8"));
const before = TARGETS.map(record);
const plan = { mode: "plan", approval: "APR-P1-LOCAL-CONTINUATION-002", confirm: CONFIRM, inventory: authority.inventory, authority_projection_sha256: authority.authority_projection_sha256, bindings, targets: before };
if (!apply) { console.log(JSON.stringify(plan, null, 2)); process.exit(0); }

const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "")}-${randomBytes(4).toString("hex")}`;
const attemptDir = resolve(BACKUP_ROOT, attemptId);
for (const entry of before) {
  const destination = resolve(attemptDir, "files", entry.path);
  mkdirSync(dirname(destination), { recursive: true });
  if (entry.exists) {
    copyFileSync(resolve(ROOT, entry.path), destination);
    if (sha(readFileSync(destination)) !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.path}`);
  } else {
    writeFileSync(`${destination}.absent`, "absent-before-apply\n", "utf8");
  }
}
const manifest = { schema: "donggrol.part1.combat_reward_backup.v1", attempt_id: attemptId, created_at: new Date().toISOString(), approval: "APR-P1-LOCAL-CONTINUATION-002", before, bindings };
mkdirSync(attemptDir, { recursive: true });
writeFileSync(resolve(attemptDir, "manifest.json"), stableJson(manifest), "utf8");

writeFileSync(resolve(ROOT, AUTHORITY_PATH), stableJson(authority), "utf8");
writeFileSync(resolve(ROOT, PACKAGE_PATH), packageNext, "utf8");
const audit = process.platform === "win32"
  ? spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:combat-reward-closure"], { cwd: ROOT, encoding: "utf8", shell: false })
  : spawnSync("npm", ["run", "qa:part1:combat-reward-closure"], { cwd: ROOT, encoding: "utf8", shell: false });
const evidence = {
  schema: "donggrol.part1.combat_reward_apply.v1", attempt_id: attemptId, approval: "APR-P1-LOCAL-CONTINUATION-002",
  state: audit.status === 0 ? "committed-precleanup" : "failed-closed committed", created_at: new Date().toISOString(),
  recovery_authority: attemptDir, manifest_sha256: sha(readFileSync(resolve(attemptDir, "manifest.json"))), before, after: TARGETS.map(record), bindings,
  audit_rc: audit.status, audit_stdout: audit.stdout, audit_stderr: audit.stderr,
};
writeFileSync(resolve(attemptDir, "apply-evidence.json"), stableJson(evidence), "utf8");
console.log(JSON.stringify({ mode: "apply", attempt_id: attemptId, recovery_authority: attemptDir, state: evidence.state, audit_rc: audit.status }, null, 2));
process.exit(audit.status ?? 1);
