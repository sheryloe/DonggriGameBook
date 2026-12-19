import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-brand-icon");
const SOURCE = String.raw`C:\Users\wlflq\.codex\generated_images\019ff16e-8c69-7fa1-844f-9ca80490561d\exec-16fa1866-e158-456c-9523-d0859ece9dc8.png`;
const SOURCE_SHA256 = "945d1d48aa5da8b81605aa916709a816fc9d08d62300285b608828920f117b20";
const TARGET_RELATIVE = "public/generated/candidates/p1-brand-icon/20260815-k01-v1";
const TARGET_ROOT = resolve(ROOT, TARGET_RELATIVE);
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-brand-icon`;

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-brand-icon");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || isAbsolute(rel) || rel.startsWith("..")) throw new Error(`path_boundary:${label}:${child}`);
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

const sourceBytes = readFileSync(SOURCE);
if (sha256(sourceBytes) !== SOURCE_SHA256) throw new Error(`source_hash_drift:${sha256(sourceBytes)}`);

const sourceMeta = await sharp(sourceBytes).metadata();
if (sourceMeta.format !== "png" || sourceMeta.width !== 1254 || sourceMeta.height !== 1254 || sourceMeta.hasAlpha || sourceMeta.channels !== 3) {
  throw new Error(`source_shape_drift:${JSON.stringify(sourceMeta)}`);
}

assertInside(ROOT, TARGET_ROOT, "target");
if (existsSync(TARGET_ROOT)) throw new Error(`target_already_exists:${TARGET_ROOT}`);

const icon600 = await sharp(sourceBytes)
  .resize(600, 600, { fit: "fill", kernel: sharp.kernel.lanczos3 })
  .removeAlpha()
  .png({ compressionLevel: 9, palette: false })
  .toBuffer();
const preview96 = await sharp(icon600).resize(96, 96, { fit: "fill" }).png({ compressionLevel: 9 }).toBuffer();
const preview48 = await sharp(icon600).resize(48, 48, { fit: "fill" }).png({ compressionLevel: 9 }).toBuffer();
const iconMeta = await sharp(icon600).metadata();
if (iconMeta.format !== "png" || iconMeta.width !== 600 || iconMeta.height !== 600 || iconMeta.hasAlpha || iconMeta.channels !== 3) {
  throw new Error(`candidate_shape_failed:${JSON.stringify(iconMeta)}`);
}

const outputs = [
  { name: "donggrolgamebook-brand-icon-600.png", bytes: icon600 },
  { name: "preview-96.png", bytes: preview96 },
  { name: "preview-48.png", bytes: preview48 },
];
const report = {
  schema: "donggrol.p1_brand_icon_candidate.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  source: { path: SOURCE, bytes: sourceBytes.byteLength, sha256: SOURCE_SHA256, width: 1254, height: 1254, format: "png", opaque: true },
  candidate: { path: `${TARGET_RELATIVE}/donggrolgamebook-brand-icon-600.png`, bytes: icon600.byteLength, sha256: sha256(icon600), width: 600, height: 600, format: "png", opaque: true },
  previews: outputs.slice(1).map((row) => ({ path: `${TARGET_RELATIVE}/${row.name}`, bytes: row.bytes.byteLength, sha256: sha256(row.bytes) })),
  prompt_summary: "Painterly apocalypse game icon: field recorder plus paper logbook divided by an ember-red emergency signal; no readable text, no people, opaque square background.",
  promotion_authorized: false,
  console_upload_authorized: false,
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  const backupDir = join(BACKUP_PARENT, attemptId());
  assertInside(BACKUP_PARENT, backupDir, "backup");
  if (existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const backupSource = join(backupDir, "generated-master.png");
  copyFileSync(SOURCE, backupSource);
  const copied = readFileSync(backupSource);
  if (copied.byteLength !== sourceBytes.byteLength || sha256(copied) !== SOURCE_SHA256) throw new Error("backup_verification_failed");
  const prechange = {
    schema: "donggrol.p1_brand_icon_backup.v1",
    generated_at: new Date().toISOString(),
    source: { path: SOURCE, backup: backupSource, bytes: copied.byteLength, sha256: sha256(copied) },
    target: { path: TARGET_ROOT, existed_before: false },
  };
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(prechange, null, 2)}\n`, "utf8");

  mkdirSync(dirname(TARGET_ROOT), { recursive: true });
  mkdirSync(TARGET_ROOT, { recursive: false });
  for (const output of outputs) writeFileSync(join(TARGET_ROOT, output.name), output.bytes);
  for (const output of outputs) {
    const current = readFileSync(join(TARGET_ROOT, output.name));
    if (current.byteLength !== output.bytes.byteLength || sha256(current) !== sha256(output.bytes)) throw new Error(`postwrite_drift:${output.name}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(TARGET_ROOT, "candidate-manifest.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
