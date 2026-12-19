import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-toss-approved-voice-closure`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-toss-approved-voice-closure")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const replaceOnce = (text, before, after, label) => {
  const first = text.indexOf(before);
  if (first < 0 || text.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${text.slice(0, first)}${after}${text.slice(first + before.length)}`;
};
const existing = [
  ["package.json", "ea3af7b4bc52a9a4edcd227c3d1d568ad9526a016adeb180243d5f272c8367e5"],
  ["apps/part1/src/content/approvedVoiceManifest.ts", "494f6185923444c0810ef1d4524991af837b1cf2d4112a4a5a3e4c024a132ab6"],
  ["apps/toss/toss-build-contract.mjs", "45a1455f495c5079ab56f4d090d7c4abf22a688bf19788681a1a6a43fc7f0be3"],
];
const current = new Map(existing.map(([relative, expected]) => {
  const absolute = path.join(ROOT, relative), bytes = readFileSync(absolute), actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage:${relative}:${actual}`);
  return [relative, { relative, absolute, bytes, text: bytes.toString("utf8"), sha256: actual }];
}));

let toss = current.get("apps/toss/toss-build-contract.mjs").text;
const helperAnchor = "export async function collectP1RuntimeAssetPaths(workspaceRoot) {";
const helper = `export function validateApprovedP1VoiceAuthority(authority, immutableIndex) {
  if (authority?.schema !== "donggrol.part1.approved_voice_manifest.v1" || !Array.isArray(authority.cues) || authority.cues.length !== 1) throw new Error("toss_p1_approved_voice_exact_one_required");
  if (immutableIndex?.schema !== "donggrol.p1_immutable_media_index.v1" || !Array.isArray(immutableIndex.rows)) throw new Error("toss_p1_voice_immutable_index_invalid");
  const paths = new Set();
  for (const cue of authority.cues) {
    if (cue?.runtimeApproved !== true || cue?.approval?.transcriptVerifiedBy !== "user-human-listening" || cue?.approval?.referenceCommercialRuntimeRightsConfirmed !== true) throw new Error("toss_p1_voice_approval_or_rights_missing");
    if (!/^\\/generated\\/audio\\/tts\\/P1\\/CH0[1-5]\\/[A-Za-z0-9_.-]+\\.mp3$/u.test(String(cue.runtimePath ?? ""))) throw new Error("toss_p1_voice_path_invalid");
    if (paths.has(cue.runtimePath) || !Number.isInteger(cue.bytes) || cue.bytes <= 0 || !/^[a-f0-9]{64}$/u.test(String(cue.sha256 ?? ""))) throw new Error("toss_p1_voice_identity_invalid");
    const matches = immutableIndex.rows.filter((row) => row.runtime_path === cue.runtimePath);
    if (matches.length !== 1 || matches[0].bytes !== cue.bytes || matches[0].sha256 !== cue.sha256 || matches[0].mime !== "audio/mpeg") throw new Error("toss_p1_voice_immutable_index_mismatch");
    paths.add(cue.runtimePath);
  }
  return authority.cues;
}

async function approvedP1VoicePaths(workspaceRoot) {
  const authority = JSON.parse(await readFile(resolve(workspaceRoot, "apps/part1/src/content/approvedVoiceManifest.json"), "utf8"));
  const immutableIndex = JSON.parse(await readFile(resolve(workspaceRoot, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8"));
  const cues = validateApprovedP1VoiceAuthority(authority, immutableIndex);
  for (const cue of cues) {
    const sourcePath = resolve(workspaceRoot, "public", ...cue.runtimePath.slice(1).split("/"));
    const info = await stat(sourcePath);
    if (!info.isFile() || info.size !== cue.bytes || await sha256(sourcePath) !== cue.sha256) throw new Error("toss_p1_voice_source_mismatch:" + cue.runtimePath);
  }
  return new Set(cues.map((cue) => cue.runtimePath.slice(1)));
}

`;
toss = replaceOnce(toss, helperAnchor, `${helper}${helperAnchor}`, "toss-helper");
toss = replaceOnce(toss, "  const paths = new Set();\n  const manifestPathByKey = new Map();", "  const paths = new Set();\n  const approvedVoicePaths = await approvedP1VoicePaths(workspaceRoot);\n  for (const publicPath of approvedVoicePaths) paths.add(publicPath);\n  const manifestPathByKey = new Map();", "toss-authority-load");
toss = replaceOnce(toss, "  const sourceFiles = (await walkFiles(sourceRoot)).filter((path) => /\\.(?:ts|tsx)$/u.test(path));\n  for (const sourcePath of sourceFiles) {\n    const source = await readFile(sourcePath, \"utf8\");\n    for (const publicPath of collectStaticPublicPaths(source)) paths.add(publicPath);\n  }", "  const sourceFiles = (await walkFiles(sourceRoot)).filter((path) => /\\.(?:ts|tsx)$/u.test(path));\n  for (const sourcePath of sourceFiles) {\n    const source = await readFile(sourcePath, \"utf8\");\n    for (const publicPath of collectStaticPublicPaths(source)) {\n      if (publicPath.startsWith(\"generated/audio/tts/P1/\") && !approvedVoicePaths.has(publicPath)) throw new Error(\"toss_p1_unapproved_voice_path:\" + publicPath);\n      paths.add(publicPath);\n    }\n  }", "toss-static-voice-guard");

let pkg = current.get("package.json").text;
pkg = replaceOnce(pkg, '    "qa:part1:immutable-media-index": "npx tsx scripts/test-part1-immutable-media-index.ts",', '    "qa:part1:immutable-media-index": "npx tsx scripts/test-part1-immutable-media-index.ts",\n    "qa:part1:toss-approved-voice-closure": "node scripts/test-part1-toss-approved-voice-closure.mjs",', "package-command");
pkg = replaceOnce(pkg, "npm run qa:part1:immutable-media-index && npm run qa:part1:toss-locked-stub-navigation", "npm run qa:part1:immutable-media-index && npm run qa:part1:toss-approved-voice-closure && npm run qa:part1:toss-locked-stub-navigation", "package-guard");

const outputs = [
  ["package.json", pkg],
  ["apps/toss/toss-build-contract.mjs", toss],
  ["apps/part1/src/content/approvedVoiceManifest.ts", readFileSync(path.join(ROOT, "scripts/templates/part1-toss-approved-voice/approvedVoiceManifest.ts"), "utf8")],
  ["apps/part1/src/content/approvedVoiceManifest.json", readFileSync(path.join(ROOT, "scripts/templates/part1-toss-approved-voice/approvedVoiceManifest.json"), "utf8")],
  ["scripts/test-part1-toss-approved-voice-closure.mjs", readFileSync(path.join(ROOT, "scripts/templates/part1-toss-approved-voice/test-part1-toss-approved-voice-closure.mjs"), "utf8")],
].map(([relative, body]) => ({ relative, absolute: path.join(ROOT, relative), body, before: existsSync(path.join(ROOT, relative)) ? readFileSync(path.join(ROOT, relative)) : null, after_sha256: sha256(Buffer.from(body)) }));
const report = { schema: "donggrol.p1_toss_approved_voice_closure.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ absolute, body, before, ...row }) => ({ ...row, existed: before !== null })), backup_dir: null, writes_performed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, attemptDir = path.join(BACKUP, attemptId);
  if (existsSync(attemptDir)) throw new Error("backup_exists");
  mkdirSync(attemptDir);
  const files = [];
  for (const output of outputs) {
    if (output.before) {
      const backup = path.join(attemptDir, "files", output.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(output.absolute, backup);
      files.push({ relative: output.relative, backup, existed: true, bytes: output.before.length, sha256: sha256(output.before) });
    } else files.push({ relative: output.relative, existed: false });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_toss_approved_voice_closure_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(attemptDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) { mkdirSync(path.dirname(output.absolute), { recursive: true }); writeFileSync(output.absolute, output.body); }
  report.backup_dir = attemptDir; report.prechange_manifest_sha256 = sha256(Buffer.from(manifest)); report.writes_performed = true;
  writeFileSync(path.join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
