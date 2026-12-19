import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const CANDIDATE = path.join(ROOT, "public/generated/candidates/p1-four-layer-refactor/20260812T-media-03");
const SOURCE_MANIFEST = path.join(CANDIDATE, "candidate-manifest.json");
const BACKUP_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-12\\p1-four-layer-refactor";
const EDITED = [
  "packages/app-runtime/src/assets/runtimeArtOverrides.json",
  "apps/part1/src/utils/audio.ts",
  "apps/toss/src/toss-shell.test.mjs"
];

function args(argv) {
  const out = { apply: false, confirm: false, attempt: null };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === "--plan") out.apply = false;
    else if (v === "--apply") out.apply = true;
    else if (v === "--confirm-part1-media-promote") out.confirm = true;
    else if (v === "--attempt-id") out.attempt = argv[++i];
    else throw new Error(`unknown_argument:${v}`);
  }
  if (out.apply && !out.confirm) throw new Error("apply_requires:--confirm-part1-media-promote");
  if (out.attempt && !/^[A-Za-z0-9_-]{1,64}$/u.test(out.attempt)) throw new Error("invalid_attempt_id");
  return out;
}

const slash = (v) => v.replace(/\\/gu, "/");
const sha = async (file) => createHash("sha256").update(await fs.readFile(file)).digest("hex");
const rel = (file) => slash(path.relative(ROOT, file));

function destination(record) {
  if (record.format === "jpeg") return path.join(ROOT, record.source.replace(/\.png$/iu, ".jpg"));
  if (record.source.endsWith(".wav")) return path.join(ROOT, record.source.replace(/\.wav$/iu, ".mp3"));
  return path.join(ROOT, record.source);
}

async function main() {
  const options = args(process.argv.slice(2));
  const source = JSON.parse(await fs.readFile(SOURCE_MANIFEST, "utf8"));
  const records = [...source.images, ...source.audio].map((record) => ({
    ...record,
    input: path.join(ROOT, record.output),
    destination: destination(record)
  }));
  for (const record of records) {
    if ((await sha(record.input)) !== record.sha256) throw new Error(`candidate_sha_mismatch:${record.output}`);
  }
  const report = {
    schema: "donggrol.p1_media_promotion.v1",
    mode: options.apply ? "apply" : "plan",
    candidate_manifest: rel(SOURCE_MANIFEST),
    files: records.map((r) => ({ input: rel(r.input), destination: rel(r.destination), bytes: r.bytes, sha256: r.sha256 })),
    edited_contracts: EDITED,
    mutation: options.apply
  };
  if (!options.apply) return console.log(JSON.stringify(report, null, 2));

  const attempt = options.attempt ?? `${Date.now()}-media-promote`;
  const backup = path.join(BACKUP_PARENT, attempt);
  try { await fs.access(backup); throw new Error(`backup_exists:${backup}`); } catch (error) { if (error.code !== "ENOENT") throw error; }
  await fs.mkdir(path.join(backup, "files"), { recursive: true });

  const backupTargets = [...new Set([...records.map((r) => r.destination), ...EDITED.map((p) => path.join(ROOT, p))])];
  const backups = [];
  for (const target of backupTargets) {
    try {
      const bytes = (await fs.stat(target)).size;
      const targetRel = rel(target);
      const copy = path.join(backup, "files", targetRel);
      await fs.mkdir(path.dirname(copy), { recursive: true });
      await fs.copyFile(target, copy);
      backups.push({ path: targetRel, bytes, sha256: await sha(copy) });
    } catch (error) { if (error.code !== "ENOENT") throw error; }
  }
  await fs.writeFile(path.join(backup, "backup-manifest.json"), `${JSON.stringify({ attempt, backups }, null, 2)}\n`);

  for (const record of records) {
    await fs.mkdir(path.dirname(record.destination), { recursive: true });
    await fs.copyFile(record.input, record.destination);
    if ((await sha(record.destination)) !== record.sha256) throw new Error(`promotion_sha_mismatch:${rel(record.destination)}`);
  }

  const overridesPath = path.join(ROOT, EDITED[0]);
  const overrides = JSON.parse(await fs.readFile(overridesPath, "utf8"));
  const jpegNames = new Set(source.images.filter((r) => r.format === "jpeg").map((r) => path.basename(r.source)));
  let jpgUpdates = 0;
  for (const mapping of overrides.mappings) {
    const name = path.basename(mapping.src ?? "");
    if (jpegNames.has(name)) { mapping.src = mapping.src.replace(/\.png$/iu, ".jpg"); jpgUpdates += 1; }
  }
  if (jpgUpdates !== 7) throw new Error(`jpg_mapping_count:${jpgUpdates}`);
  await fs.writeFile(overridesPath, `${JSON.stringify(overrides, null, 2)}\n`);

  for (const contract of EDITED.slice(1)) {
    const file = path.join(ROOT, contract);
    const before = await fs.readFile(file, "utf8");
    const after = before.replace(/(P1_CH01_(?:ARCHIVE_CONFIRM_BEEP|CHOICE_SIGNAL_CUT|CORRUPTED_SIGNAL_BURST|LOW_EMERGENCY_HUM_LOOP|RADIO_STATIC_CHIRP|TEXT_TICK))\.wav/gu, "$1.mp3");
    if (after === before) throw new Error(`sfx_contract_not_updated:${contract}`);
    await fs.writeFile(file, after);
  }

  report.attempt_id = attempt;
  report.recovery_authority = backup;
  report.promoted_bytes = records.reduce((sum, r) => sum + r.bytes, 0);
  await fs.writeFile(path.join(backup, "promotion-manifest.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => { console.error(error.stack ?? String(error)); process.exitCode = 1; });
