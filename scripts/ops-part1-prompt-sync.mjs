import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const PROMPT_ROOT = path.join(ROOT, "private", "prompts", "antigravity", "chapters");
const BACKUP_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-quality-hardening";
const CHAPTER_PREFIXES = ["CH01_", "CH02_", "CH03_", "CH04_", "CH05_"];
const REJECTED = /documentary(?: disaster)? realism|documentary lighting|realistic proportions|photorealistic|\bcandid\b|\beditorial\b/giu;
const REPLACEMENTS = [
  [/documentary disaster realism/giu, "painted key art, digital painting, visible brushwork, stylised realism"],
  [/documentary realism/giu, "painterly environmental storytelling"],
  [/documentary lighting/giu, "strong directional key light, rim light"],
  [/realistic proportions/giu, "stylised realism, readable silhouette"],
  [/photorealistic/giu, "digital painting, visible brushwork, not a photograph"],
  [/\bcandid\b/giu, "grounded natural pose"],
  [/\beditorial\b/giu, "game splash art"]
];

function parseArgs(argv) {
  const options = { apply: false, confirm: false, attemptId: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--plan" || arg === "--audit") continue;
    if (arg === "--apply") options.apply = true;
    else if (arg === "--confirm-part1-prompt-sync") options.confirm = true;
    else if (arg === "--attempt-id") options.attemptId = argv[++index];
    else throw new Error(`unknown_argument:${arg}`);
  }
  if (options.apply && !options.confirm) throw new Error("apply_requires:--confirm-part1-prompt-sync");
  if (options.attemptId && !/^[A-Za-z0-9_-]{1,64}$/u.test(options.attemptId)) throw new Error("invalid_attempt_id");
  return options;
}

async function filesUnder(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(target));
    else if (entry.isFile()) files.push(target);
  }
  return files;
}

async function p1PromptFiles() {
  const directories = (await readdir(PROMPT_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && CHAPTER_PREFIXES.some((prefix) => entry.name.startsWith(prefix)))
    .map((entry) => path.join(PROMPT_ROOT, entry.name));
  const files = (await Promise.all(directories.map(filesUnder))).flat().sort();
  return files.filter((file) => /\.(?:md|json|txt)$/iu.test(file));
}

const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");

async function inspect(files) {
  const findings = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    const matches = [...text.matchAll(REJECTED)].map((match) => match[0]);
    if (matches.length) findings.push({ path: path.relative(ROOT, file).replace(/\\/gu, "/"), matches });
  }
  return findings;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const files = await p1PromptFiles();
  const before = await inspect(files);
  const plan = { schema: "donggrol.p1_prompt_sync.v1", mode: options.apply ? "apply" : "plan", files: files.length, stale_files: before.length, stale_directives: before.reduce((sum, row) => sum + row.matches.length, 0), findings: before };
  if (!options.apply) return console.log(JSON.stringify(plan, null, 2));

  const attemptId = options.attemptId ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-prompt-sync`;
  const backupRoot = path.join(BACKUP_PARENT, attemptId);
  await mkdir(BACKUP_PARENT, { recursive: true });
  await mkdir(backupRoot, { recursive: false });
  await mkdir(path.join(backupRoot, "files"), { recursive: false });
  const backupRows = [];
  for (const file of files) {
    const relative = path.relative(ROOT, file);
    const destination = path.join(backupRoot, "files", relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await cp(file, destination, { errorOnExist: true });
    backupRows.push({ path: relative.replace(/\\/gu, "/"), bytes: (await stat(file)).size, sha256: await sha256(file) });
  }
  await writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_prompt_sync_backup.v1", attempt_id: attemptId, files: backupRows }, null, 2)}\n`, "utf8");

  const run = spawnSync(process.execPath, ["scripts/generate-asset-prompt-pack.mjs", "--part", "P1"], { cwd: ROOT, encoding: "utf8" });
  if (run.status !== 0) throw new Error(`generator_failed:${run.stderr || run.stdout}`);
  const afterFiles = await p1PromptFiles();
  for (const file of afterFiles) {
    let text = await readFile(file, "utf8");
    for (const [pattern, replacement] of REPLACEMENTS) text = text.replace(pattern, replacement);
    await writeFile(file, text, "utf8");
  }
  const after = await inspect(afterFiles);
  if (after.length) throw new Error(`photo_style_directives_remain:${after.length}`);
  const report = { ...plan, attempt_id: attemptId, recovery_authority: backupRoot, generated_stdout: run.stdout.trim(), after_files: afterFiles.length, stale_files_after: 0, stale_directives_after: 0 };
  await writeFile(path.join(backupRoot, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
