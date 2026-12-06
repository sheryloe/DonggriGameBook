import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-effect-accessibility";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-effect-accessibility";
const TARGETS = ["apps/part1/src/index.css", "package.json", "scripts/audit-part1-effect-accessibility.mjs", "scripts/qa-part1-effect-accessibility-self-host.mjs", "scripts/ops-part1-effect-accessibility.mjs", "scripts/ops-part1-effect-accessibility.bat"];
const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (file) => readFileSync(resolve(ROOT, file), "utf8");
const before = Object.fromEntries(TARGETS.map((file) => [file, read(file)]));
const after = { ...before };
const forcedColors = `

/* P1_EFFECT_ACCESSIBILITY_V1: preserve boundaries and non-color cues in Windows high contrast. */
@media (forced-colors: active) {
  button,
  input,
  select,
  .tactical-frame,
  .choice-card,
  .status-chip,
  .part1-atmosphere-readout,
  .damage-number {
    forced-color-adjust: auto;
    border-color: CanvasText !important;
  }

  button:focus-visible,
  input:focus-visible,
  select:focus-visible,
  [role="button"]:focus-visible {
    outline: 3px solid Highlight !important;
    outline-color: Highlight !important;
    outline-offset: 3px;
  }

  .glitch-text::before,
  .glitch-text::after,
  body.signal-transition::after,
  body[class*="hf-cue-"]::before,
  .ambient-container {
    display: none !important;
  }
}
`;
if (!after["apps/part1/src/index.css"].includes("P1_EFFECT_ACCESSIBILITY_V1")) after["apps/part1/src/index.css"] += forcedColors;
const pkg = JSON.parse(after["package.json"]);
const qa = "node scripts/qa-part1-effect-accessibility-self-host.mjs";
const ops = "scripts\\ops-part1-effect-accessibility.bat";
if (pkg.scripts["qa:part1:effect-accessibility"] && pkg.scripts["qa:part1:effect-accessibility"] !== qa) throw new Error("qa_gate_drift");
if (pkg.scripts["ops:part1:effect-accessibility"] && pkg.scripts["ops:part1:effect-accessibility"] !== ops) throw new Error("ops_gate_drift");
pkg.scripts["qa:part1:effect-accessibility"] = qa;
pkg.scripts["ops:part1:effect-accessibility"] = ops;
after["package.json"] = `${JSON.stringify(pkg, null, 2)}\n`;
const changed = TARGETS.filter((file) => before[file] !== after[file]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  const files = [];
  for (const file of TARGETS) {
    const source = resolve(ROOT, file);
    if (!existsSync(source)) throw new Error(`target_missing:${file}`);
    const backup = resolve(attemptDir, file);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const hash = sha(readFileSync(source));
    if (hash !== sha(readFileSync(backup))) throw new Error(`backup_hash_mismatch:${file}`);
    files.push({ path: file, bytes: statSync(source).size, sha256: hash });
  }
  const manifestText = `${JSON.stringify({ schema: "donggrol.part1.effect_accessibility_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const file of changed) writeFileSync(resolve(ROOT, file), after[file], "utf8");
  recovery = { path: attemptDir, manifest_sha256: sha(manifestText), files: files.length, bytes: files.reduce((sum, row) => sum + row.bytes, 0) };
}
console.log(JSON.stringify({ schema: "donggrol.part1.effect_accessibility_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed, recovery }, null, 2));
