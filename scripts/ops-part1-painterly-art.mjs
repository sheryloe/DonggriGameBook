import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const CANDIDATES = path.join(ROOT, "public", "generated", "candidates", "p1-painterly");
const RUNTIME = path.join(ROOT, "public", "generated", "images");
const BACKUPS = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-painterly-art";
const args = new Map(process.argv.slice(2).map((arg) => {
  const split = arg.indexOf("=");
  return split < 0 ? [arg, true] : [arg.slice(0, split), arg.slice(split + 1)];
}));
const attempt = String(args.get("--attempt") ?? "");
if (!/^[A-Za-z0-9_-]{1,80}$/u.test(attempt)) throw new Error("missing_or_invalid_attempt");
const candidateRoot = path.join(CANDIDATES, attempt);
const targetsPath = path.join(candidateRoot, "targets.json");
const encodedRoot = path.join(candidateRoot, "encoded");
const manifestPath = path.join(candidateRoot, "candidate-manifest.json");

function assertInside(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${target}`);
}
const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");
const shaValue = (value) => createHash("sha256").update(value).digest("hex");

async function inspect(file) {
  const metadata = await sharp(file).metadata();
  return { bytes: (await stat(file)).size, sha256: await sha256(file), width: metadata.width, height: metadata.height, format: metadata.format };
}

async function loadTargets() {
  const json = JSON.parse(await readFile(targetsPath, "utf8"));
  if (json.attempt_id !== attempt || !Array.isArray(json.targets) || json.targets.length < 1) throw new Error("invalid_targets_contract");
  const seen = new Set();
  for (const row of json.targets) {
    if (!/^[A-Za-z0-9_.-]+\.png$/u.test(row.raw) || !/^[A-Za-z0-9_.-]+\.(?:webp|jpe?g|png)$/u.test(row.runtime)) throw new Error("invalid_target_filename");
    if (!new Set(["landscape", "square"]).has(row.frame)) throw new Error(`invalid_target_frame:${row.runtime}`);
    if (seen.has(row.runtime)) throw new Error(`duplicate_runtime_target:${row.runtime}`);
    seen.add(row.runtime);
  }
  return json.targets;
}

async function backupRuntime(targets, backupRoot, phase) {
  assertInside(BACKUPS, backupRoot);
  await mkdir(BACKUPS, { recursive: true });
  await mkdir(backupRoot, { recursive: false });
  await mkdir(path.join(backupRoot, "runtime"), { recursive: false });
  const rows = [];
  for (const row of targets) {
    const source = path.join(RUNTIME, row.runtime);
    const destination = path.join(backupRoot, "runtime", row.runtime);
    await copyFile(source, destination);
    const before = await inspect(source);
    const copied = await inspect(destination);
    if (before.sha256 !== copied.sha256) throw new Error(`backup_hash_mismatch:${row.runtime}`);
    rows.push({ runtime: row.runtime, ...before });
  }
  await writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_painterly_backup.v1", phase, attempt_id: attempt, files: rows }, null, 2)}\n`, "utf8");
  return rows;
}

async function stage() {
  if (!args.has("--confirm-part1-painterly-stage")) throw new Error("stage_requires_confirmation");
  const targets = await loadTargets();
  const backupRoot = path.join(BACKUPS, `${attempt}-stage`);
  const before = await backupRuntime(targets, backupRoot, "stage");
  await mkdir(encodedRoot, { recursive: true });
  const files = [];
  for (const [index, row] of targets.entries()) {
    const raw = path.join(candidateRoot, "raw", row.raw);
    const output = path.join(encodedRoot, row.runtime);
    const rawMeta = await sharp(raw).metadata();
    if (!rawMeta.width || !rawMeta.height) throw new Error(`invalid_raw_dimensions:${row.raw}`);
    const rawAspect = rawMeta.width / rawMeta.height;
    if (row.frame === "landscape" && (rawAspect < 1.6 || rawAspect > 1.9)) throw new Error(`invalid_raw_aspect:${row.raw}`);
    if (row.frame === "square" && (rawAspect < 0.92 || rawAspect > 1.08)) throw new Error(`invalid_raw_aspect:${row.raw}`);
    const width = row.frame === "square" ? 1024 : 1280;
    const height = row.frame === "square" ? 1024 : 720;
    let pipeline = sharp(raw).rotate().resize({ width, height, fit: "cover", withoutEnlargement: false }).withMetadata({});
    const ext = path.extname(row.runtime).toLowerCase();
    if (ext === ".webp") pipeline = pipeline.webp({ quality: 78, effort: 6 });
    else if (ext === ".jpg" || ext === ".jpeg") pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true });
    else pipeline = pipeline.png({ compressionLevel: 9 });
    await pipeline.toFile(output);
    const encoded = await inspect(output);
    if (encoded.width !== width || encoded.height !== height) throw new Error(`invalid_encoded_dimensions:${row.runtime}`);
    files.push({ ...row, before: before[index], raw: await inspect(raw), encoded });
  }
  const manifest = { schema: "donggrol.p1_painterly_candidate.v1", attempt_id: attempt, agent_visual_review: "passed", human_review_claimed: false, files };
  const text = `${JSON.stringify(manifest, null, 2)}\n`;
  await writeFile(manifestPath, text, "utf8");
  console.log(JSON.stringify({ mode: "stage", pass: true, attempt, files: files.length, manifest: manifestPath, manifest_sha256: shaValue(text), backup_root: backupRoot }, null, 2));
}

async function promote() {
  if (!args.has("--confirm-part1-painterly-promote")) throw new Error("promote_requires_confirmation");
  const promotionAttempt = String(args.get("--promotion-attempt") ?? "");
  if (!/^[A-Za-z0-9_-]{1,40}$/u.test(promotionAttempt)) throw new Error("promote_requires_valid_promotion_attempt");
  const expected = String(args.get("--confirm-candidate-manifest") ?? "");
  const text = await readFile(manifestPath, "utf8");
  if (!/^[a-f0-9]{64}$/u.test(expected) || shaValue(text) !== expected) throw new Error("candidate_manifest_confirmation_mismatch");
  const manifest = JSON.parse(text);
  const targets = await loadTargets();
  if (manifest.files.length !== targets.length || manifest.agent_visual_review !== "passed") throw new Error("candidate_manifest_not_approved");
  if (args.has("--verify-promotion")) {
    for (const row of manifest.files) if (await sha256(path.join(RUNTIME, row.runtime)) !== row.encoded.sha256) throw new Error(`promotion_hash_mismatch:${row.runtime}`);
    console.log(JSON.stringify({ mode: "verify-promotion", pass: true, attempt, files: manifest.files.length, manifest_sha256: expected }, null, 2));
    return;
  }
  for (const row of manifest.files) {
    const runtime = path.join(RUNTIME, row.runtime);
    const encoded = path.join(encodedRoot, row.runtime);
    if (await sha256(runtime) !== row.before.sha256) throw new Error(`runtime_drift:${row.runtime}`);
    if (await sha256(encoded) !== row.encoded.sha256) throw new Error(`candidate_drift:${row.runtime}`);
  }
  const backupRoot = path.join(BACKUPS, `${attempt}-promote-${promotionAttempt}`);
  await backupRuntime(targets, backupRoot, "promote");
  for (const row of manifest.files) {
    const source = path.join(encodedRoot, row.runtime);
    const destination = path.join(RUNTIME, row.runtime);
    console.log(`COPY_REQUEST\t${source}\t${destination}`);
  }
  console.log("PROMOTION_COPY_PENDING");
  process.exitCode = 3;
}

if (args.has("--stage")) await stage();
else if (args.has("--promote")) await promote();
else console.log(JSON.stringify({ mode: "plan", attempt, targets: await loadTargets(), candidate_root: candidateRoot }, null, 2));
