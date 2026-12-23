import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import sharp from "sharp";

const ROOT = process.cwd();
const BACKUP_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-quality-hardening";
const RUNTIME = path.join(ROOT, "public", "generated", "images");
const INBOX = path.join(RUNTIME, "inbox", "P1", "bust-candidates");
const IDS = ["ahn_bogyeong", "baek_dohyeong", "han_somyeong", "han_yeji", "jung_noah", "kim_ara", "oh_taesik", "ryu_seon", "seo_jinseo", "yoon_haein"];

function parseArgs(argv) {
  const options = { apply: false, confirm: false, attemptId: null, yoon: null, ahn: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--plan") continue;
    if (arg === "--apply") options.apply = true;
    else if (arg === "--confirm-part1-bust-quality") options.confirm = true;
    else if (arg === "--attempt-id") options.attemptId = argv[++index];
    else if (arg === "--yoon-source") options.yoon = argv[++index];
    else if (arg === "--ahn-source") options.ahn = argv[++index];
    else throw new Error(`unknown_argument:${arg}`);
  }
  if (options.apply && !options.confirm) throw new Error("apply_requires:--confirm-part1-bust-quality");
  if (options.apply && (!options.yoon || !options.ahn)) throw new Error("apply_requires:--yoon-source_and_--ahn-source");
  if (options.attemptId && !/^[A-Za-z0-9_-]{1,64}$/u.test(options.attemptId)) throw new Error("invalid_attempt_id");
  return options;
}

const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");

async function inspectPng(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let transparent = 0;
  let visibleGreen = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) transparent += 1;
    if (data[index + 3] > 0 && data[index + 1] > Math.max(data[index], data[index + 2]) + 24) visibleGreen += 1;
  }
  const pixels = info.width * info.height;
  return {
    width: info.width,
    height: info.height,
    transparent_percent: Number((transparent / pixels * 100).toFixed(3)),
    visible_green_percent: Number((visibleGreen / pixels * 100).toFixed(3))
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const current = [];
  for (const id of IDS) {
    const file = path.join(RUNTIME, `bust_npc_${id}.png`);
    current.push({ id, file, bytes: (await stat(file)).size, sha256: await sha256(file), ...(await inspectPng(file)) });
  }
  if (!options.apply) return console.log(JSON.stringify({ schema: "donggrol.p1_bust_quality.v1", mode: "plan", count: current.length, current }, null, 2));

  const attemptId = options.attemptId ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-bust-quality`;
  const backupRoot = path.join(BACKUP_PARENT, attemptId);
  const candidateRoot = path.join(ROOT, "public", "generated", "candidates", "p1-quality-hardening", attemptId);
  await mkdir(BACKUP_PARENT, { recursive: true });
  await mkdir(backupRoot, { recursive: false });
  await mkdir(path.join(backupRoot, "runtime"), { recursive: false });
  await mkdir(path.join(candidateRoot, "sources"), { recursive: true });
  await mkdir(path.join(candidateRoot, "cutouts"), { recursive: true });
  for (const row of current) await copyFile(row.file, path.join(backupRoot, "runtime", path.basename(row.file)));
  await writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_bust_quality_backup.v1", attempt_id: attemptId, files: current }, null, 2)}\n`, "utf8");

  const sourceById = Object.fromEntries(IDS.map((id) => [id, path.join(INBOX, `bust_npc_${id}.png`)]));
  sourceById.yoon_haein = path.resolve(options.yoon);
  sourceById.ahn_bogyeong = path.resolve(options.ahn);
  const candidates = [];
  for (const id of IDS) {
    const stagedSource = path.join(candidateRoot, "sources", `bust_npc_${id}.png`);
    const output = path.join(candidateRoot, "cutouts", `bust_npc_${id}.png`);
    await copyFile(sourceById[id], stagedSource);
    const run = spawnSync("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "scripts/make-bust-cutout.ps1", "-InputPath", stagedSource, "-OutputPath", output, "-MaxWidth", "720", "-Tolerance", "40"], { cwd: ROOT, encoding: "utf8" });
    if (run.status !== 0) throw new Error(`cutout_failed:${id}:${run.stderr || run.stdout}`);
    const quality = await inspectPng(output);
    if (quality.transparent_percent < 25 || quality.visible_green_percent > 0.2) throw new Error(`cutout_quality_failed:${id}:${JSON.stringify(quality)}`);
    candidates.push({ id, source_sha256: await sha256(stagedSource), output, bytes: (await stat(output)).size, sha256: await sha256(output), ...quality });
  }

  for (const row of candidates) await copyFile(row.output, path.join(RUNTIME, `bust_npc_${row.id}.png`));
  const report = { schema: "donggrol.p1_bust_quality.v1", mode: "apply", attempt_id: attemptId, recovery_authority: backupRoot, candidate_root: candidateRoot, count: candidates.length, files: candidates };
  await writeFile(path.join(candidateRoot, "candidate-manifest.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(path.join(backupRoot, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
