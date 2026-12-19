import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGETS = ["apps/part1/src/index.css", "package.json"];
const CONFIRM = "--confirm-part1-mobile-reading-density";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-mobile-reading-density";
const MARKER = "/* P1_MOBILE_READING_DENSITY_V1 */";
const PACKAGE_GATE = "qa:part1:mobile-reading-density";
const LANDSCAPE_SUPPORT_MARKER = "/* P1_MOBILE_READING_DENSITY_V1_LANDSCAPE_SUPPORT */";
const PROTECTED = {
  "apps/part1/src/content/prologueSequence.ts": "08b4515cf8d846c7873afe5ee57630474069d9bae3ec2ee066b63defbf4dd95f",
  "apps/part1/src/utils/prologueVoice.ts": "2fc75f01e23003568346f155cb034c4e2f95430adf7fe50aa90f26c90ef3e039",
  "apps/part1/src/content/outcomePresentationManifest.ts": "7fa4086866033dcae025a195cfc192f117c21046cc52630e621f31c7d9c083c6",
  "apps/part1/src/content/part1RelationGateAuthority.ts": "84159710568afde47d46b4f7c48cb05b1058ab493d6b140022052441edb4009c",
  "apps/part1/src/utils/combatRewardReceipt.ts": "297bb7b894bbce96bc96697ba260663cc9e2c998aab7dd4870af1861741c55f5",
  "apps/part1/src/utils/lastChoiceReceipt.ts": "5b52d4f6ccce32139d265e92fbaeba22e375fc7f15072d1ebf89b794f8dfc4fc",
  "apps/part1/src/utils/lastChoiceSelector.ts": "4ef8fc5a426b1a34fe740b227d4b439eb1ff6d05e35772209916301286d622ca",
};

const DENSITY_CSS = `

${MARKER}
/* Body remains the only vertical scroll owner on compact gameplay screens. */
.novel-scene-stack,
.event-screen[data-frame-kind="outcome"] .event-copy.is-outcome-compact .novel-scene-stack {
  max-height: none;
  overflow: visible;
  padding-right: 0;
}

@media (max-width: 560px) {
  .event-copy .scene-stack {
    max-height: none !important;
    overflow: visible;
  }

  .scene-block p,
  .novel-choice-card strong,
  .encounter-action-card > span,
  .prologue-literary,
  .prologue-transmission,
  .prologue-role-grid dd,
  .prologue-sequence__ready > p:not(.prologue-sequence__status),
  .prologue-sequence__copy p,
  .prologue-sequence__voice-subtitle p,
  .prologue-sequence__mission dd,
  .prologue-sequence__mission blockquote {
    font-size: 1rem;
  }

  .novel-choice-card small,
  .choice-intent,
  .choice-lock-note,
  .choice-condition-note,
  .choice-chip,
  .choice-chip em,
  .first-run-cue strong,
  .first-run-cue li,
  .first-run-cue li span,
  .encounter-action-card small,
  .encounter-action-card .encounter-action-chip,
  .encounter-action-card .encounter-action-chip strong,
  .prologue-sequence__pause,
  .prologue-sequence__skip,
  .prologue-sequence__beat-index,
  .prologue-sequence__voice-subtitle span,
  .prologue-sequence__mission dt {
    font-size: 0.8125rem;
  }

  .prologue-layout {
    height: auto;
    min-height: calc(100dvh - 20px);
    overflow: visible;
  }

  .prologue-screen--sequence.is-mission {
    height: auto;
    overflow: visible;
  }

  .prologue-screen--sequence.is-mission .prologue-sequence__mission {
    height: auto;
    min-height: 100dvh;
  }

  .prologue-sequence__mission-scroll {
    max-height: none;
    overflow: visible;
    overscroll-behavior: auto;
  }
}

@media (max-height: 520px) and (orientation: landscape) {
  ${LANDSCAPE_SUPPORT_MARKER}
  .choice-intent,
  .choice-lock-note,
  .choice-condition-note,
  .choice-chip,
  .choice-chip em,
  .encounter-action-card .encounter-action-chip,
  .encounter-action-card .encounter-action-chip strong {
    font-size: 0.8125rem;
  }

  .prologue-screen--sequence.is-mission {
    height: auto;
    overflow: visible;
  }

  .prologue-screen--sequence.is-mission .prologue-sequence__mission {
    height: auto;
    min-height: 100dvh;
  }

  .prologue-sequence__mission-scroll {
    max-height: none;
    overflow: visible;
  }

  .prologue-sequence__copy p,
  .prologue-sequence__voice-subtitle p,
  .prologue-sequence__mission dd,
  .prologue-sequence__mission blockquote {
    font-size: 1rem;
  }
}
`;

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const absolute = (path) => resolve(ROOT, path);
const read = (path) => readFileSync(absolute(path), "utf8");
const hashFile = (path) => sha256(readFileSync(absolute(path)));

function desiredCss(source) {
  if (source.includes(MARKER)) {
    if (source.includes(LANDSCAPE_SUPPORT_MARKER)) return `${source.trimEnd()}\n`;
    const anchor = "@media (max-height: 520px) and (orientation: landscape) {\n";
    const index = source.lastIndexOf(anchor);
    if (index < 0) throw new Error("landscape_density_anchor_missing");
    const addition = `${anchor}  ${LANDSCAPE_SUPPORT_MARKER}\n  .choice-intent,\n  .choice-lock-note,\n  .choice-condition-note,\n  .choice-chip,\n  .choice-chip em,\n  .encounter-action-card .encounter-action-chip,\n  .encounter-action-card .encounter-action-chip strong {\n    font-size: 0.8125rem;\n  }\n\n`;
    return `${`${source.slice(0, index)}${addition}${source.slice(index + anchor.length)}`.trimEnd()}\n`;
  }
  return `${`${source.trimEnd()}${DENSITY_CSS}`.trimEnd()}\n`;
}

function desiredPackage(source) {
  const parsed = JSON.parse(source);
  const expected = "node scripts/audit-part1-mobile-reading-density.mjs";
  if (parsed.scripts?.[PACKAGE_GATE] === expected) return source;
  if (parsed.scripts?.[PACKAGE_GATE]) throw new Error(`package_gate_drift:${parsed.scripts[PACKAGE_GATE]}`);
  const anchor = '    "qa:part1:mobile-lifecycle":';
  const index = source.indexOf(anchor);
  if (index < 0) throw new Error("package_anchor_missing:qa:part1:mobile-lifecycle");
  return `${source.slice(0, index)}    "${PACKAGE_GATE}": "${expected}",\n${source.slice(index)}`;
}

for (const [path, expected] of Object.entries(PROTECTED)) {
  const actual = hashFile(path);
  if (actual !== expected) throw new Error(`protected_hash_drift:${path}:${expected}:${actual}`);
}

const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = {
  "apps/part1/src/index.css": desiredCss(before["apps/part1/src/index.css"]),
  "package.json": desiredPackage(before["package.json"]),
};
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
    const backupPath = resolve(attemptDir, path);
    mkdirSync(dirname(backupPath), { recursive: true });
    copyFileSync(absolute(path), backupPath);
    if (sha256(readFileSync(backupPath)) !== hashFile(path)) throw new Error(`backup_hash_mismatch:${path}`);
    bytes += statSync(absolute(path)).size;
  }
  const manifest = {
    schema: "donggrol.part1.mobile_reading_density_backup.v1",
    attempt_id: attemptId,
    targets: TARGETS.map((path) => ({ path, bytes: statSync(absolute(path)).size, sha256: hashFile(path) })),
    protected: PROTECTED,
  };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(absolute(path), after[path], "utf8");
  for (const [path, expected] of Object.entries(PROTECTED)) {
    if (hashFile(path) !== expected) throw new Error(`protected_postwrite_drift:${path}`);
  }
  recovery = { path: attemptDir, manifest_sha256: sha256(manifestText), files: TARGETS.length, bytes };
}

console.log(JSON.stringify({
  schema: "donggrol.part1.mobile_reading_density_ops.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  changed,
  targets: TARGETS.map((path) => ({ path, before_sha256: sha256(before[path]), after_sha256: sha256(after[path]) })),
  protected: PROTECTED,
  recovery,
}, null, 2));
