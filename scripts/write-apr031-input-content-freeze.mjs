import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const jsonPath = path.join(root, "docs", "ops", "APR031_INPUT_CONTENT_FREEZE.json");
const mdPath = path.join(root, "docs", "ops", "APR031_INPUT_CONTENT_FREEZE.md");
const REGISTRATION_SHA = "13810d39aa5e2a0eff2e99b64d0bd179a69edbbe0eacdb6225458779e72bb5e7";

const selectedInputs = [
  "package.json",
  "apps/part1/src/utils/audio.ts",
  "apps/part1/src/utils/narration.ts",
  "apps/part1/src/utils/atmosphere.ts",
  "apps/part1/src/utils/bgm.ts",
  "apps/part1/src/components/AmbientFX.tsx",
  "apps/part1/src/screens/ResultScreen.tsx",
  "apps/toss/src/Part1TossSurfaceBridge.tsx",
  "apps/toss/src/TossPageFrame.tsx",
  "apps/toss/src/styles.css",
  "public/runtime-content/music-making.json",
  "public/runtime-content/voice-profiles.json",
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "docs/ops/PART1_BGM_SYSTEM_AUDIT.json",
  "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.md",
  "docs/ops/PART1_4_COMPLETION_SEALS.json",
  "docs/ops/PART1_4_COMPLETION_SEAL_AUDIT.json",
  "docs/ops/WAVE12_P1_IMAGE_CANDIDATES.json",
  "scripts/lib/wave12-part-completion-seals.mjs",
  "public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3"
];

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

if (fs.existsSync(jsonPath) || fs.existsSync(mdPath)) {
  throw new Error("Refusing to overwrite the APR-031 input content freeze");
}

const files = selectedInputs.map((relativePath) => {
  const absolutePath = path.resolve(root, ...relativePath.split("/"));
  const relativeBack = path.relative(root, absolutePath);
  if (relativeBack.startsWith("..") || path.isAbsolute(relativeBack)) {
    throw new Error(`Input escaped repository boundary: ${relativePath}`);
  }
  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
    throw new Error(`Required input is missing: ${relativePath}`);
  }
  const bytes = fs.readFileSync(absolutePath);
  return { path: relativePath, bytes: bytes.length, sha256: sha256(bytes) };
});

const statusBytes = execFileSync("git", ["status", "--porcelain=v1", "-z", "--untracked-files=all"], { cwd: root, encoding: "buffer" });
const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const branch = execFileSync("git", ["branch", "--show-current"], { cwd: root, encoding: "utf8" }).trim();
const statusEntries = statusBytes.length === 0 ? 0 : statusBytes.toString("utf8").split("\0").filter(Boolean).length;
const currentListeningAuditJson = files.find((item) => item.path.endsWith("LISTENING_CONSOLE_AUDIT.json"));
const currentListeningAuditMd = files.find((item) => item.path.endsWith("LISTENING_CONSOLE_AUDIT.md"));

const manifest = {
  schema: "donggrol.apr031.input_content_freeze.v1",
  created_at: new Date().toISOString(),
  repo: "G:\\Donggri_DevDrive\\repos\\DonggrolGameBook",
  branch,
  head,
  registration_status_snapshot: {
    entries: 1125,
    tracked: 56,
    untracked: 1069,
    normalized_lf_bytes: 54779,
    sha256: REGISTRATION_SHA,
    semantic_scope: "registration status-set only; not a content hash"
  },
  execution_status_snapshot: {
    porcelain_v1_z_entries: statusEntries,
    porcelain_v1_z_bytes: statusBytes.length,
    porcelain_v1_z_sha256: sha256(statusBytes)
  },
  post_registration_delta: {
    classification: "preserved non-authoritative report regeneration",
    actor: "qa-subagent-readonly-audit-mistake",
    protected_state_changed: false,
    human_state_changed: false,
    release_go_changed: false,
    paths: [
      {
        path: currentListeningAuditJson.path,
        prior_authority_bytes: 5264,
        prior_authority_sha256_prefix: "706da414",
        prior_full_hash_available: false,
        current_bytes: currentListeningAuditJson.bytes,
        current_sha256: currentListeningAuditJson.sha256
      },
      {
        path: currentListeningAuditMd.path,
        prior_authority_bytes: 1534,
        prior_authority_sha256_prefix: "ec588915",
        prior_full_hash_available: false,
        current_bytes: currentListeningAuditMd.bytes,
        current_sha256: currentListeningAuditMd.sha256
      }
    ]
  },
  selected_input_count: files.length,
  selected_input_manifest_sha256: sha256(Buffer.from(JSON.stringify(files), "utf8")),
  files
};

const markdown = [
  "# APR-031 Input Content Freeze",
  "",
  `- branch/head: \`${branch}@${head}\``,
  `- registration status-set: \`${REGISTRATION_SHA}\` (1,125 entries; path/status identity only)`,
  `- execution status snapshot: \`${manifest.execution_status_snapshot.porcelain_v1_z_sha256}\` (${statusEntries} NUL-delimited entries)`,
  `- selected content inputs: ${files.length}`,
  `- selected input manifest SHA-256: \`${manifest.selected_input_manifest_sha256}\``,
  "- human/GO state changed by the preserved QA-report regeneration: no",
  "",
  "## Selected inputs",
  "",
  ...files.map((file) => `- \`${file.path}\` - ${file.bytes} bytes - \`${file.sha256}\``),
  ""
].join("\n");

fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
fs.writeFileSync(jsonPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
fs.writeFileSync(mdPath, markdown, "utf8");
console.log(JSON.stringify({ pass: true, selected_input_count: files.length, selected_input_manifest_sha256: manifest.selected_input_manifest_sha256, status_entries: statusEntries }, null, 2));
