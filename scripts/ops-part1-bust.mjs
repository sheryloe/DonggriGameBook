import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = path.resolve(process.cwd());
const INBOX_ROOT = path.join(ROOT, "public", "generated", "images", "inbox", "P1", "bust-candidates");
const REFERENCE_ROOT = path.join(INBOX_ROOT, "references");
const CANDIDATE_PARENT = path.join(ROOT, "public", "generated", "candidates", "p1-four-layer-refactor", "bust");
const RECOVERY_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-12\\p1-four-layer-refactor";
const CUTOUT_SCRIPT = path.join(ROOT, "scripts", "make-bust-cutout.ps1");
const TERRA_COMMAND = 'codex exec -m gpt-5.6-terra -c model_reasoning_effort="high" -s read-only --skip-git-repo-check -';
const STYLE = "painted key art, digital painting, visible brushwork, stylised realism, strong directional key light, rim light, limited palette with one accent, high contrast, readable silhouette, game splash art";
const REQUIRED_BUST_SUFFIX = "flat seamless #00ff00 chroma-key background, keep the lower one-third empty for dialogue UI, no readable text, no watermark, not a photograph";

const SUBJECTS = [
  { id: "npc_jung_noah", name: "Jung Noah", role: "black-market courier and smuggling-route guide", mood: "quick-witted, playful, pragmatic", sourceHint: "portrait_npc_jung_noah_ch02_anchor.webp" },
  { id: "npc_seo_jinseo", name: "Seo Jinseo", role: "flooded-river salvager and abandoned-pier boat owner", mood: "direct, calculating, survival-first", sourceHint: "portrait_npc_seo_jinseo_ch02_support.webp" },
  { id: "npc_ryu_seon", name: "Ryu Seon", role: "representative of upper-floor Jamsil survivors", mood: "elegant, selective, controlled", sourceHint: "portrait_npc_ryu_seon_ch03_support.webp" },
  { id: "npc_han_somyeong", name: "Han Somyeong", role: "former night supervisor at an automated sorting center", mood: "cynical, exhausted, stubbornly practical", sourceHint: "portrait_npc_han_somyeong_ch04_anchor.webp" },
  { id: "npc_kim_ara", name: "Kim Ara", role: "disaster mirror-center researcher", mood: "guilty, focused, brutally honest", sourceHint: "portrait_npc_kim_ara_ch05_anchor.webp" },
  { id: "npc_oh_taesik", name: "Oh Taesik", role: "field recovery lead and archive hub manager", mood: "practical, firm, document-minded", sourceHint: null },
  { id: "npc_han_yeji", name: "Han Yeji", role: "isolated survivor turned archive assistant and liaison", mood: "cautious, intuitive, questioning", sourceHint: null },
  { id: "npc_baek_dohyeong", name: "Baek Dohyeong", role: "forged quarantine-pass distributor", mood: "smooth-talking, shallow charisma, cowardly", sourceHint: null }
];

function referenceInput(subject) {
  return path.join(REFERENCE_ROOT, `portrait_${subject.id}.png`);
}

function promptFor(subject) {
  const reference = path.relative(ROOT, referenceInput(subject)).replace(/\\/gu, "/");
  const continuity = `Preserve the exact face, hair, clothing identity, and signature prop from ${reference}.`;
  return `${subject.name}, Korean apocalypse survivor, ${subject.role}, ${subject.mood}, waist-up bust occupying the upper two-thirds, ${continuity} ${STYLE}, ${REQUIRED_BUST_SUFFIX}`;
}

function parseArgs(argv) {
  const parsed = { mode: "plan", confirm: false, attemptId: null, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--plan") parsed.mode = "plan";
    else if (arg === "--apply") parsed.mode = "apply";
    else if (arg === "--confirm-part1-busts") parsed.confirm = true;
    else if (arg === "--self-test") parsed.selfTest = true;
    else if (arg === "--attempt-id") parsed.attemptId = argv[++index];
    else if (arg.startsWith("--attempt-id=")) parsed.attemptId = arg.slice("--attempt-id=".length);
    else throw new Error(`unknown_argument:${arg}`);
  }
  if (parsed.mode === "apply" && !parsed.confirm) throw new Error("apply_requires:--confirm-part1-busts");
  if (parsed.attemptId && !/^[A-Za-z0-9_-]{1,64}$/u.test(parsed.attemptId)) throw new Error("invalid_attempt_id");
  return parsed;
}

function kstAttemptId() {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}${value.month}${value.day}T${value.hour}${value.minute}${value.second}+0900-bust`;
}

function assertInside(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${target}`);
}

async function exists(file) {
  try { await fs.access(file); return true; } catch { return false; }
}

async function sha256(file) {
  return createHash("sha256").update(await fs.readFile(file)).digest("hex");
}

function runProcess(executable, args) {
  return new Promise((resolve) => {
    const child = spawn(executable, args, { cwd: ROOT, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => resolve({ code: -1, stdout, stderr: `${stderr}${error.message}` }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

async function validateGreenCandidate(sharp, file) {
  const metadata = await sharp(file).metadata();
  if (metadata.format !== "png") throw new Error(`candidate_not_png:${file}`);
  if ((metadata.width ?? 0) < 512 || (metadata.height ?? 0) < 512) throw new Error(`candidate_too_small:${file}`);
  const { data, info } = await sharp(file).resize(64, 64, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let bottomGreen = 0;
  let bottomPixels = 0;
  for (let y = 43; y < 64; y += 1) {
    for (let x = 0; x < 64; x += 1) {
      const offset = (y * info.width + x) * info.channels;
      const red = data[offset];
      const green = data[offset + 1];
      const blue = data[offset + 2];
      bottomPixels += 1;
      if (green >= 180 && green >= red + 100 && green >= blue + 100) bottomGreen += 1;
    }
  }
  const ratio = bottomGreen / bottomPixels;
  if (ratio < 0.6) throw new Error(`candidate_bottom_third_not_green:${file}:${ratio.toFixed(3)}`);
  return { width: metadata.width, height: metadata.height, bottom_green_ratio: ratio };
}

async function validatePortraitReference(sharp, file) {
  const metadata = await sharp(file).metadata();
  if (metadata.format !== "png") throw new Error(`portrait_reference_not_png:${file}`);
  if ((metadata.width ?? 0) < 512 || (metadata.height ?? 0) < 512) throw new Error(`portrait_reference_too_small:${file}`);
  return { width: metadata.width, height: metadata.height };
}

async function validateCutout(sharp, file) {
  const metadata = await sharp(file).metadata();
  if (metadata.format !== "png" || !metadata.hasAlpha) throw new Error(`cutout_alpha_missing:${file}`);
  const { data, info } = await sharp(file).resize(64, 64, { fit: "fill" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let transparent = 0;
  let opaque = 0;
  for (let index = 3; index < data.length; index += info.channels) {
    if (data[index] <= 16) transparent += 1;
    if (data[index] >= 239) opaque += 1;
  }
  const pixels = info.width * info.height;
  if (transparent / pixels < 0.15 || opaque / pixels < 0.1) throw new Error(`cutout_alpha_distribution:${file}`);
  return { width: metadata.width, height: metadata.height, transparent_ratio: transparent / pixels, opaque_ratio: opaque / pixels };
}

function candidateInput(subject) {
  return path.join(INBOX_ROOT, `bust_${subject.id}.png`);
}

async function planRecord(subject) {
  const input = candidateInput(subject);
  const reference = referenceInput(subject);
  return {
    npc_id: subject.id,
    prompt: promptFor(subject),
    generator_command: TERRA_COMMAND,
    reference_source_hint: subject.sourceHint ? `public/generated/images/${subject.sourceHint}` : null,
    expected_reference: path.relative(ROOT, reference).replace(/\\/gu, "/"),
    reference_exists: await exists(reference),
    expected_input: path.relative(ROOT, input).replace(/\\/gu, "/"),
    input_exists: await exists(input)
  };
}

async function applyBusts(attemptId, plan) {
  const backupRoot = path.join(RECOVERY_PARENT, attemptId);
  const outputRoot = path.join(CANDIDATE_PARENT, attemptId);
  await fs.mkdir(RECOVERY_PARENT, { recursive: true });
  await fs.mkdir(CANDIDATE_PARENT, { recursive: true });
  assertInside(RECOVERY_PARENT, backupRoot);
  assertInside(CANDIDATE_PARENT, outputRoot);
  if (await exists(backupRoot)) throw new Error(`backup_attempt_exists:${backupRoot}`);
  if (await exists(outputRoot)) throw new Error(`candidate_attempt_exists:${outputRoot}`);
  const missing = plan.filter((record) => !record.input_exists);
  if (missing.length) throw new Error(`missing_bust_candidates:${missing.map((record) => record.npc_id).join(",")}`);
  const missingReferences = plan.filter((record) => !record.reference_exists);
  if (missingReferences.length) throw new Error(`missing_approved_portrait_references:${missingReferences.map((record) => record.npc_id).join(",")}`);

  const sharp = (await import("sharp")).default;
  const validation = [];
  for (const subject of SUBJECTS) {
    validation.push({
      npc_id: subject.id,
      render: await validateGreenCandidate(sharp, candidateInput(subject)),
      portrait_reference: await validatePortraitReference(sharp, referenceInput(subject))
    });
  }

  await fs.mkdir(backupRoot, { recursive: false });
  const backupFiles = [];
  for (const subject of SUBJECTS) {
    for (const [kind, source] of [["render", candidateInput(subject)], ["portrait_reference", referenceInput(subject)]]) {
      const destination = path.join(backupRoot, "source", kind, path.basename(source));
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.copyFile(source, destination);
      backupFiles.push({ npc_id: subject.id, kind, source, backup: destination, bytes: (await fs.stat(source)).size, sha256: await sha256(source) });
    }
  }
  const backupManifest = { schema: "donggrol.p1_bust_backup.v1", attempt_id: attemptId, created_at: new Date().toISOString(), files: backupFiles };
  await fs.writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify(backupManifest, null, 2)}\n`, "utf8");

  await fs.mkdir(outputRoot, { recursive: false });
  const outputs = [];
  for (const subject of SUBJECTS) {
    const source = candidateInput(subject);
    const destination = path.join(outputRoot, `bust_${subject.id}.png`);
    assertInside(outputRoot, destination);
    if (await exists(destination)) throw new Error(`refusing_overwrite:${destination}`);
    const result = await runProcess("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", CUTOUT_SCRIPT, "-InputPath", source, "-OutputPath", destination, "-MaxWidth", "720", "-Tolerance", "40"]);
    if (result.code !== 0) throw new Error(`cutout_failed:${subject.id}:${result.stderr || result.stdout}`);
    outputs.push({ npc_id: subject.id, source, output: destination, bytes: (await fs.stat(destination)).size, sha256: await sha256(destination), ...(await validateCutout(sharp, destination)) });
  }
  const manifest = {
    schema: "donggrol.p1_bust_candidates.v1",
    attempt_id: attemptId,
    created_at: new Date().toISOString(),
    recovery_authority: backupRoot,
    immutable_candidate_root: outputRoot,
    generation_prompts: plan,
    source_validation: validation,
    outputs,
    promotion_performed: false,
    deletion_performed: false
  };
  await fs.writeFile(path.join(outputRoot, "candidate-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return manifest;
}

function selfTest() {
  if (SUBJECTS.length !== 8) throw new Error("self_test_subject_count");
  for (const subject of SUBJECTS) {
    const prompt = promptFor(subject);
    for (const required of ["flat seamless #00ff00 chroma-key background", "lower one-third empty", "no readable text", "no watermark"]) {
      if (!prompt.includes(required)) throw new Error(`self_test_prompt:${subject.id}:${required}`);
    }
  }
  let rejected = false;
  try { assertInside(CANDIDATE_PARENT, path.resolve(CANDIDATE_PARENT, "..", "escape")); } catch { rejected = true; }
  if (!rejected) throw new Error("self_test_boundary");
  rejected = false;
  try { parseArgs(["--apply"]); } catch { rejected = true; }
  if (!rejected) throw new Error("self_test_confirmation");
  return { status: "PASS", subject_count: 8, mutation: false };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    console.log(JSON.stringify({ schema: "donggrol.p1_bust_self_test.v1", ...selfTest() }, null, 2));
    return;
  }
  const plan = await Promise.all(SUBJECTS.map(planRecord));
  if (args.mode === "plan") {
    console.log(JSON.stringify({ schema: "donggrol.p1_bust_plan.v1", mode: "plan", generator_execution: false, mutation: false, subjects: plan }, null, 2));
    return;
  }
  const result = await applyBusts(args.attemptId ?? kstAttemptId(), plan);
  console.log(JSON.stringify({ schema: "donggrol.p1_bust_apply.v1", mode: "apply", mutation: true, recovery_authority: result.recovery_authority, candidate_root: result.immutable_candidate_root, output_count: result.outputs.length }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ schema: "donggrol.p1_bust_error.v1", status: "FAIL", error: error.message }, null, 2));
  process.exitCode = 1;
});
