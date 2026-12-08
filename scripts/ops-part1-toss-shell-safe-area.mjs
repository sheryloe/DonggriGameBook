import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGETS = ["apps/toss/index.html", "apps/toss/part.html", "apps/toss/src/styles.css", "apps/toss/src/TossPageFrame.tsx", "package.json"];
const CONFIRM = "--confirm-part1-toss-shell-safe-area";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-shell-safe-area";
const GATE = "qa:part1:toss-shell-safe-area";
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const hashFile = (path) => sha256(readFileSync(resolve(ROOT, path)));
const protectedFiles = {
  "index.html": "6ef3057b395e4c35fc7a1c34f4acb59799e1a7f6bf878c334161c1bd76f82412",
  "apps/part1/src/content/prologueSequence.ts": "08b4515cf8d846c7873afe5ee57630474069d9bae3ec2ee066b63defbf4dd95f",
  "apps/part1/src/utils/prologueVoice.ts": "2fc75f01e23003568346f155cb034c4e2f95430adf7fe50aa90f26c90ef3e039",
  "apps/part1/src/utils/combatRewardReceipt.ts": "297bb7b894bbce96bc96697ba260663cc9e2c998aab7dd4870af1861741c55f5",
  "apps/part1/src/utils/lastChoiceReceipt.ts": "5b52d4f6ccce32139d265e92fbaeba22e375fc7f15072d1ebf89b794f8dfc4fc"
};
for (const [path, expected] of Object.entries(protectedFiles)) if (hashFile(path) !== expected) throw new Error(`protected_hash_drift:${path}`);

const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = { ...before };
for (const path of ["apps/toss/index.html", "apps/toss/part.html"]) {
  after[path] = before[path].replace("width=device-width, initial-scale=1.0, viewport-fit=cover", "width=device-width, initial-scale=1.0, maximum-scale=1, user-scalable=no, viewport-fit=cover");
  if (!after[path].includes("maximum-scale=1")) throw new Error(`viewport_anchor_missing:${path}`);
}
after["apps/toss/src/TossPageFrame.tsx"] = before["apps/toss/src/TossPageFrame.tsx"].replace(
  /(?:    "--toss-decision-rail-height": decisionCueVisible \? "60px" : "0px",\r?\n)*    "--toss-ad-rail-height": railVisible \? "96px" : "0px"(?:,\r?\n    "--toss-fixed-bottom-clearance": `calc\([^\n]+\)`)*/u,
  '    "--toss-decision-rail-height": decisionCueVisible ? "60px" : "0px",\n    "--toss-ad-rail-height": railVisible ? "96px" : "0px"'
);
if (!after["apps/toss/src/TossPageFrame.tsx"].includes('"--toss-decision-rail-height"')) throw new Error("frame_anchor_missing");
const cssMarker = "/* P1_TOSS_SHELL_SAFE_AREA_V1 */";
if (!before["apps/toss/src/styles.css"].includes(cssMarker)) {
  let css = before["apps/toss/src/styles.css"]
    .replace("  --toss-ad-rail-height: 0px;", "  --toss-decision-rail-height: 0px;\n  --toss-ad-rail-height: 0px;\n  --toss-fixed-bottom-clearance: calc(var(--toss-safe-bottom) + 12px);")
    .replace("    auto\n    var(--toss-ad-rail-height)", "    var(--toss-decision-rail-height)\n    var(--toss-ad-rail-height)")
    .replace("  min-height: 60px;\n  padding: 8px", "  height: var(--toss-decision-rail-height);\n  min-height: 0;\n  overflow: hidden;\n  padding: 8px");
  css += `\n\n${cssMarker}\n.toss-page-frame--part .toss-part-heading strong {\n  display: none;\n}\n\n.toss-page-frame--part .toss-part-heading span {\n  color: #b8c2cf;\n  font-size: 13px;\n  font-weight: 750;\n}\n\n.toss-page-frame--part .toss-runtime-mount {\n  scroll-padding-bottom: 12px;\n}\n\n.toss-page-frame--part .audio-mixer-shell {\n  bottom: var(--toss-fixed-bottom-clearance);\n}\n`;
  after["apps/toss/src/styles.css"] = css;
}
after["apps/toss/src/styles.css"] = after["apps/toss/src/styles.css"].replace(
  "  --toss-fixed-bottom-clearance: calc(var(--toss-safe-bottom) + 12px);",
  "  --toss-bottom-rails-height: calc(var(--toss-decision-rail-height) + var(--toss-ad-rail-height) + var(--toss-safe-bottom));\n  --toss-fixed-bottom-clearance: 12px;"
);
const pkg = JSON.parse(before["package.json"]);
const expectedGate = "node scripts/audit-part1-toss-shell-safe-area.mjs";
if (pkg.scripts?.[GATE] && pkg.scripts[GATE] !== expectedGate) throw new Error("package_gate_drift");
if (!pkg.scripts?.[GATE]) {
  const anchor = '    "qa:part1:mobile-reading-density":';
  const index = before["package.json"].indexOf(anchor);
  if (index < 0) throw new Error("package_anchor_missing");
  after["package.json"] = `${before["package.json"].slice(0, index)}    "${GATE}": "${expectedGate}",\n${before["package.json"].slice(index)}`;
}

const changed = TARGETS.filter((path) => before[path] !== after[path]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  let bytes = 0;
  for (const path of TARGETS) {
    const target = resolve(attemptDir, path); mkdirSync(dirname(target), { recursive: true }); copyFileSync(resolve(ROOT, path), target);
    if (hashFile(path) !== sha256(readFileSync(target))) throw new Error(`backup_hash_mismatch:${path}`);
    bytes += statSync(resolve(ROOT, path)).size;
  }
  const manifest = { schema: "donggrol.part1.toss_shell_safe_area_backup.v1", attempt_id: attemptId, targets: TARGETS.map((path) => ({ path, bytes: statSync(resolve(ROOT, path)).size, sha256: hashFile(path) })), protected: protectedFiles };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`; writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(resolve(ROOT, path), after[path], "utf8");
  for (const [path, expected] of Object.entries(protectedFiles)) if (hashFile(path) !== expected) throw new Error(`protected_postwrite_drift:${path}`);
  recovery = { path: attemptDir, manifest_sha256: sha256(manifestText), files: TARGETS.length, bytes };
}
console.log(JSON.stringify({ schema: "donggrol.part1.toss_shell_safe_area_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed, targets: TARGETS.map((path) => ({ path, before_sha256: sha256(before[path]), after_sha256: sha256(after[path]) })), recovery }, null, 2));
