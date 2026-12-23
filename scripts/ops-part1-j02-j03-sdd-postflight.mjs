import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = path.resolve(ROOT, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-j02-j03-sdd-postflight`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-j02-j03-sdd-postflight");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-j02-j03-sdd-postflight");

const targets = [
  ["checklist.md", "72bbc1b877566a067c3fbee8d67089d3e772ac04bfa2c3236f8b16451c81c1e4"],
  ["evidence.md", "d808a713e967ee58079e8f507bf4be3125347f04dd9b8d1c8043c999f6ec64d8"],
  ["handoff.md", "2570c289046176c5c725bcd5155599cfb02e8c101f7630e4fdb44e4ff1bd5aaa"],
];

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

const current = new Map();
for (const [relative, expected] of targets) {
  const absolute = path.join(SPEC, relative);
  assertInside(SPEC, absolute, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  current.set(relative, { relative, absolute, bytes, text: bytes.toString("utf8"), sha256: actual });
}

let checklist = current.get("checklist.md").text;
checklist = replaceOnce(checklist,
  "- [ ] J-02 `TODO` Use one resolver and immutable manifest for image, BGM, SFX, and approved TTS.",
  "- [x] J-02 `PASS` Use one resolver and immutable manifest for image, BGM, SFX, and approved TTS. The provisional local index binds 125 exact paths / 44,537,035 bytes and rejects non-P1 media.",
  "checklist-j02");
checklist = replaceOnce(checklist,
  "- [ ] J-03 `TODO` Remove hard-coded extensions and use exact manifest filenames.",
  "- [x] J-03 `PASS` Remove hard-coded extensions and use exact manifest filenames. Five `.webp` guesses are removed and CH01-CH05 alias resolution is bounded before immutable lookup.",
  "checklist-j03");

let evidence = current.get("evidence.md").text;
evidence = replaceOnce(evidence,
  "| J-02 | TODO | checklist.md#J-02 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |\n| J-03 | TODO | checklist.md#J-03 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |",
  "| J-02 | PASS | checklist.md#J-02 | One immutable P1 media index and resolver cover image, BGM, SFX, and approved TTS; exact 125-path closure and negative fixtures pass | CONTROL |\n| J-03 | PASS | checklist.md#J-03 | Hard-coded extension guesses are removed; exact manifest filenames and CH01-CH05-only alias indexing pass | CONTROL |",
  "evidence-ledger-j02-j03");
evidence += `\n## 2026-08-17 T-010 J-02/J-03 immutable P1 media closure\n\n- J-02/J-03 are PASS. One provisional immutable P1 index covers exactly 125 image/BGM/SFX/approved-TTS paths, 44,537,035 bytes, object prefix \`p1/f284197203d5ebdd\`, and closure SHA-256 \`f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01\`. All runtime media resolves through the same fail-closed URL/index adapter.\n- Exact filename closure passes 59 P1 runtime-art overrides, 69 CH01-CH05 alias mappings, and 75 direct consumer paths. Five hard-coded \`.webp\` fallbacks were removed. The dependency-free \`part1AssetBoundary.ts\` limits alias indexing and \`knownArtKeys\` derivation to CH01-CH05; the CH20 \`portrait_npc_cha_munsik_ch20_anchor_v01.webp\` poison fixture is rejected.\n- Retry 002 remains preserved as \`failed-closed committed\`: the CH01-CH05 filter was applied, but the new executable fixture contained an accidental literal \`+);\`. Recovery authority: \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-immutable-media-index-retry-002/20260817T064103240Z-ce892a9f\`; prechange manifest SHA-256 \`ca58bef4c4548b93c5725d120dbeae829919329332bfdbd78b7c40b6219e3562\`.\n- Retry 003 remains preserved as \`failed-closed committed\`: the syntax correction passed, but importing \`contentLoader\` from the Node fixture evaluated Vite-only \`import.meta.env\`; typecheck also exposed literal metadata widening in the new adapter. Recovery authority: \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-immutable-media-index-retry-003/20260817T064306274Z-08edfa04\`; prechange manifest SHA-256 \`12dd2a56b889c966d63b67382eeceeb0cb7da1e170b84c185f95ede4378f4be3\`.\n- Retry 004 is terminal-verified. It introduced the dependency-free boundary predicate and validated literal schema/status metadata without weakening immutable lookup. Recovery authority: \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-immutable-media-index-retry-004/20260817T064559492Z-756e8899\`; prechange manifest SHA-256 \`adcaae4e109bf2090e63db47335d05c60bfe95b260ac435f187f9a9a7ad7a93a\`.\n- Focused gates pass: immutable index 125 / 44,537,035 / negative fixtures 7; asset URL contract positives 6 / unsafe bases 12 / unsafe paths 16; apps typecheck 4/4 over 184 sources. Root aggregate \`npm run qa:part1:content-guard\` exited 0. Safe, balanced, and risky routes all reached CH05 RESULT with soft locks, console errors, page errors, bad responses, and failed requests at zero. Long-route summary SHA-256 is \`d642ad9f665bdce5311df0d031c8ce229857d35740017e9a959caf4b1b3a8b63\`.\n- P2-P4 content was not modified. Commit, push, delete, deploy, upload, Cloudflare, secrets, and auth mutation did not occur.\n`;

let handoff = current.get("handoff.md").text;
handoff = replaceOnce(handoff,
  "- Next safe action: continue T-010 J-02/J-03 with one provisional immutable P1 media index and exact manifest filenames, then J-04/J-05/J-05A progressive content/media loading. J-01/J-01A and T-009 I-09B are terminal-verified; ordinary Web 200%/400% reflow, exhaustive non-text contrast, maximum physical OS text scale/high contrast, native-back/safe-area/IME remain explicit HOLD/VERIFY.",
  "- Next safe action: continue T-010 J-04/J-05/J-05A progressive content/media loading. J-02/J-03 are terminal-verified with a 125-object immutable P1 index and exact manifest filenames; ordinary Web 200%/400% reflow, exhaustive non-text contrast, maximum physical OS text scale/high contrast, native-back/safe-area/IME remain explicit HOLD/VERIFY.",
  "handoff-next-action");
handoff += `\n## T-010 J-02/J-03 terminal handoff\n\n- J-02/J-03 are PASS. The exact provisional immutable closure is 125 paths / 44,537,035 bytes; images, BGM, SFX, and approved TTS share the P1 resolver/index, and five extension guesses are gone. CH01-CH05-only alias indexing rejects the preserved CH20 poison fixture.\n- Retry 002 and retry 003 remain \`failed-closed committed\` with their original E evidence. Retry 004 is the terminal recovery authority at \`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-immutable-media-index-retry-004/20260817T064559492Z-756e8899\`, prechange manifest SHA-256 \`adcaae4e109bf2090e63db47335d05c60bfe95b260ac435f187f9a9a7ad7a93a\`.\n- Root aggregate content guard RC0 is current: safe/balanced/risky all finish at CH05 RESULT, with page/console/network errors zero; long-route summary SHA-256 \`d642ad9f665bdce5311df0d031c8ce229857d35740017e9a959caf4b1b3a8b63\`. Next local implementation is J-04/J-05/J-05A.\n`;

const outputs = [
  ["checklist.md", checklist],
  ["evidence.md", evidence],
  ["handoff.md", handoff],
].map(([relative, body]) => ({ relative, body, absolute: path.join(SPEC, relative), bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));

const report = {
  schema: "donggrol.p1_j02_j03_sdd_postflight.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "terminal-verified" : "planned",
  approval: "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002 plus root attributed J02/J03 postflight authority",
  outputs: outputs.map(({ body, absolute, ...row }) => row),
  protected_rows_untouched: ["J-01", "J-11", "I-09"],
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, backupDir, "backup-attempt");
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const files = [];
  for (const entry of current.values()) {
    const backup = path.join(backupDir, "files", entry.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(entry.absolute, backup);
    const backupBytes = readFileSync(backup);
    if (sha256(backupBytes) !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    files.push({ relative: entry.relative, source: entry.absolute, backup, bytes: backupBytes.length, sha256: entry.sha256 });
  }
  const prechangeText = `${JSON.stringify({ schema: "donggrol.p1_j02_j03_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
  for (const output of outputs) {
    const bytes = readFileSync(output.absolute);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(prechangeText));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
