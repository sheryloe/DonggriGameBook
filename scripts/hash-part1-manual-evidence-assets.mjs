import crypto from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const defaultInputDir = path.join(root, "docs", "ops", "manual-evidence-assets");
const outputDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.md");
const allowedExtensions = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".heic",
  ".heif",
  ".mp4",
  ".mov",
  ".webm",
  ".m4v",
]);

function parseArgs(argv) {
  const inputs = [];
  let inputDir = defaultInputDir;
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input-dir") {
      const next = argv[index + 1];
      if (!next) throw new Error("--input-dir requires a path");
      inputDir = path.resolve(root, next);
      index += 1;
    } else if (token === "--file") {
      const next = argv[index + 1];
      if (!next) throw new Error("--file requires a path");
      inputs.push(path.resolve(root, next));
      index += 1;
    } else if (!token.startsWith("--")) {
      inputs.push(path.resolve(root, token));
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return { inputDir, inputs };
}

function toRelative(filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, "/");
}

function classify(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".webp", ".heic", ".heif"].includes(extension)) return "screenshot";
  if ([".mp4", ".mov", ".webm", ".m4v"].includes(extension)) return "video";
  return "other";
}

async function listFiles(directory) {
  const found = [];
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) found.push(...(await listFiles(absolute)));
      else if (entry.isFile()) found.push(absolute);
    }
  } catch {
    return [];
  }
  return found;
}

async function sha256(filePath) {
  const buffer = await readFile(filePath);
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

async function readProofSidecar(filePath) {
  const candidates = [`${filePath}.proof.json`, `${filePath}.proof.txt`, `${filePath}.txt`];
  for (const sidecarPath of candidates) {
    try {
      const text = await readFile(sidecarPath, "utf8");
      const base = {
        proof_sidecar: toRelative(sidecarPath),
        proof_sidecar_sha256: crypto.createHash("sha256").update(text).digest("hex"),
      };
      if (path.extname(sidecarPath).toLowerCase() === ".json") {
        const parsed = JSON.parse(text.replace(/^\uFEFF/u, ""));
        return {
          ...base,
          challenge_phrase_visible: parsed.challenge_phrase_visible === true,
          operator_visual_ack: parsed.operator_visual_ack === true,
          visible_text_transcript: String(
            parsed.visible_text_transcript ??
              parsed.challenge_phrase_transcript ??
              parsed.manual_visible_text_transcript ??
              parsed.ocr_text ??
              "",
          ),
          challenge_phrase_transcript: String(parsed.challenge_phrase_transcript ?? ""),
        };
      }
      return {
        ...base,
        challenge_phrase_visible: false,
        operator_visual_ack: false,
        visible_text_transcript: text.trim(),
        challenge_phrase_transcript: "",
      };
    } catch {
      // Public-ready import requires a valid sidecar; hashing still works before evidence exists.
    }
  }
  return {
    proof_sidecar: null,
    proof_sidecar_sha256: null,
    challenge_phrase_visible: false,
    operator_visual_ack: false,
    visible_text_transcript: "",
    challenge_phrase_transcript: "",
  };
}

const { inputDir, inputs } = parseArgs(process.argv.slice(2));
const candidateFiles = inputs.length > 0 ? inputs : await listFiles(inputDir);
const files = [];

for (const filePath of candidateFiles) {
  const extension = path.extname(filePath).toLowerCase();
  if (!allowedExtensions.has(extension)) continue;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) continue;
    const proof = await readProofSidecar(filePath);
    files.push({
      file: toRelative(filePath),
      kind: classify(filePath),
      extension,
      bytes: info.size,
      sha256: await sha256(filePath),
      mtime: info.mtime.toISOString(),
      ...proof,
    });
  } catch {
    files.push({
      file: toRelative(filePath),
      kind: "missing",
      extension,
      bytes: 0,
      sha256: null,
      mtime: null,
      error: "file could not be read",
    });
  }
}

files.sort((left, right) => left.file.localeCompare(right.file));

const screenshotCount = files.filter((item) => item.kind === "screenshot" && item.sha256).length;
const videoCount = files.filter((item) => item.kind === "video" && item.sha256).length;
const manifest = {
  schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
  generated_at: new Date().toISOString(),
  source: {
    default_input_dir: toRelative(defaultInputDir),
    input_dir: toRelative(inputDir),
    explicit_files: inputs.map(toRelative),
  },
  public_go_allowed: false,
  ready_for_manual_003_hash_entry: screenshotCount + videoCount > 0,
  screenshot_count: screenshotCount,
  video_count: videoCount,
  files,
  usage: {
    copy_to_manual_evidence:
      "Use one screenshot or video sha256 value in docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json mobile.screenshot_sha256 or mobile.video_sha256.",
    challenge_sidecar:
      "For Public GO evidence, add <asset>.proof.json with challenge_phrase_visible=true, operator_visual_ack=true, and visible_text_transcript containing the current challenge phrase.",
    proof_template_helper:
      "Run npm run ops:part1:evidence-asset-proof-templates after this manifest to generate blank non-proof templates for each screenshot/video sidecar.",
    proof_binder_helper:
      "After real visual inspection, run npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <transcript> --operator <name> --note <note> --confirm-visual to write the sidecar without guessing JSON fields.",
    safety:
      "This manifest only hashes local evidence files. It does not prove the files are real, recent, reviewed, or sufficient for Public GO by itself.",
  },
};

function markdown() {
  const extensions = [...allowedExtensions].sort().join(", ");
  return [
    "# Part 1 수동 모바일 증거 파일 해시 manifest",
    "",
    `- 생성 시각: ${manifest.generated_at}`,
    `- 입력 폴더: \`${manifest.source.input_dir}\``,
    `- 허용 확장자: ${extensions}`,
    `- screenshot 파일: ${manifest.screenshot_count}`,
    `- video 파일: ${manifest.video_count}`,
    `- MANUAL-003 해시 입력 준비: ${manifest.ready_for_manual_003_hash_entry}`,
    `- Public GO 허용: ${manifest.public_go_allowed}`,
    "",
    "## 사용 방법",
    "",
    "- 실제 기기에서 찍은 screenshot 또는 video 파일을 `docs/ops/manual-evidence-assets/` 아래에 둔다.",
    "- `npm run ops:part1:evidence-assets`를 실행해 SHA-256을 계산한다.",
    "- manifest의 `sha256` 값을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`의 `mobile.screenshot_sha256` 또는 `mobile.video_sha256`에 입력한다.",
    "- 이 manifest는 해시 계산 도구일 뿐이며, 실제 모바일/audio 품질 판정을 대체하지 않는다.",
    "- Public GO는 MANUAL-001/002/003 입력과 post-manual 98+ 리뷰가 모두 통과한 뒤에만 가능하다.",
    "",
    "## Files",
    "",
    "| kind | file | bytes | sha256 |",
    "| --- | --- | ---: | --- |",
    ...files.map((item) => `| ${item.kind} | ${item.file} | ${item.bytes} | ${item.sha256 ?? "missing"} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      schema: manifest.schema,
      files: manifest.files.length,
      screenshots: manifest.screenshot_count,
      videos: manifest.video_count,
      ready_for_manual_003_hash_entry: manifest.ready_for_manual_003_hash_entry,
      public_go_allowed: manifest.public_go_allowed,
      json: toRelative(jsonOut),
      markdown: toRelative(mdOut),
    },
    null,
    2,
  ),
);
