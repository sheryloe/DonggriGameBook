import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const manifestPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md");
const selfTestForgedPublicGo = process.argv.includes("--self-test-forged-public-go");
const selfTestInvalidHash = process.argv.includes("--self-test-invalid-hash");

function runGenerator() {
  const result = spawnSync(process.execPath, ["scripts/hash-part1-manual-evidence-assets.mjs"], {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  return {
    exit_code: typeof result.status === "number" ? result.status : 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

async function readJson(filePath, fallback = null) {
  try {
    const text = await readFile(filePath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function isSha256(value) {
  return /^[a-f0-9]{64}$/iu.test(String(value ?? ""));
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function evaluateManifest(manifest, generator) {
  const files = Array.isArray(manifest.files) ? manifest.files : [];
  const hashFiles = files.filter((item) => item.sha256);
  const invalidHashes = hashFiles.filter((item) => !isSha256(item.sha256));
  const unreadableFiles = files.filter((item) => item.error);
  const allowedKinds = new Set(["screenshot", "video"]);
  const unsupportedKinds = files.filter((item) => !allowedKinds.has(item.kind));
  const checks = [
    {
      id: "ASSET-001",
      status:
        generator.exit_code === 0 && generator.parsed?.schema === "donggrol.part1.manual_evidence_asset_manifest.v1"
          ? "pass"
          : "fail",
      requirement: "모바일 증거 파일 해시 manifest 생성기가 실행 가능해야 한다.",
      evidence: `exit=${generator.exit_code}, schema=${generator.parsed?.schema ?? "missing"}`,
    },
    {
      id: "ASSET-002",
      status: manifest?.schema === "donggrol.part1.manual_evidence_asset_manifest.v1" ? "pass" : "fail",
      requirement: "manifest schema가 고정되어야 한다.",
      evidence: `schema=${manifest?.schema ?? "missing"}`,
    },
    {
      id: "ASSET-003",
      status: invalidHashes.length === 0 && unreadableFiles.length === 0 && unsupportedKinds.length === 0 ? "pass" : "fail",
      requirement: "기록된 파일은 읽을 수 있고 screenshot/video SHA-256만 포함해야 한다.",
      evidence: `files=${files.length}, hashed=${hashFiles.length}, invalidHashes=${invalidHashes.length}, unreadable=${unreadableFiles.length}, unsupported=${unsupportedKinds.length}`,
    },
    {
      id: "ASSET-004",
      status: manifest.public_go_allowed === false ? "pass" : "fail",
      requirement: "해시 manifest만으로 공개 테스트 GO가 열리면 안 된다.",
      evidence: `public_go_allowed=${manifest.public_go_allowed}`,
    },
  ];
  return { files, checks };
}

if (selfTestForgedPublicGo || selfTestInvalidHash) {
  const syntheticManifest = {
    schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
    public_go_allowed: selfTestForgedPublicGo,
    ready_for_manual_003_hash_entry: true,
    screenshot_count: 1,
    video_count: 0,
    files: [
      {
        file: "docs/ops/manual-evidence-assets/self-test.png",
        kind: "screenshot",
        sha256: selfTestInvalidHash ? "not-a-sha256" : "a".repeat(64),
      },
    ],
  };
  const synthetic = evaluateManifest(syntheticManifest, {
    exit_code: 0,
    parsed: { schema: "donggrol.part1.manual_evidence_asset_manifest.v1" },
  });
  const rejectedChecks = synthetic.checks.filter((item) => item.status === "fail").map((item) => item.id);
  const expectedRejected = selfTestInvalidHash
    ? rejectedChecks.includes("ASSET-003")
    : rejectedChecks.includes("ASSET-004");
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        self_test_forged_public_go: selfTestForgedPublicGo,
        self_test_invalid_hash: selfTestInvalidHash,
        rejected_checks: rejectedChecks,
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
  process.exit();
}

const generator = runGenerator();
const generatorParsed = parseLastJson(generator.stdout);
const manifest = await readJson(manifestPath, {});
const { files, checks } = evaluateManifest(manifest, {
  exit_code: generator.exit_code,
  parsed: generatorParsed,
});

const pass = checks.every((item) => item.status === "pass");
const report = {
  schema: "donggrol.part1.manual_evidence_asset_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  ready_for_manual_003_hash_entry: Boolean(manifest.ready_for_manual_003_hash_entry),
  files: files.length,
  screenshots: manifest.screenshot_count ?? 0,
  videos: manifest.video_count ?? 0,
  checks,
  manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  next_step:
    files.length > 0
      ? "실제 screenshot/video sha256을 docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json의 mobile 증거 필드에 입력한다."
      : "실제 기기 screenshot/video 증거를 docs/ops/manual-evidence-assets/ 아래에 둔 뒤 npm run ops:part1:evidence-assets를 다시 실행한다.",
};

function markdown() {
  return [
    "# Part 1 수동 모바일 증거 파일 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 감사 통과: ${report.pass}`,
    `- MANUAL-003 해시 입력 준비: ${report.ready_for_manual_003_hash_entry}`,
    `- 파일 수: ${report.files}`,
    `- screenshot: ${report.screenshots}`,
    `- video: ${report.videos}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    "",
    "## 검사",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.requirement)} | ${normalize(item.evidence)} |`),
    "",
    "## 다음 단계",
    "",
    `- ${report.next_step}`,
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      ready_for_manual_003_hash_entry: report.ready_for_manual_003_hash_entry,
      files: report.files,
      screenshots: report.screenshots,
      videos: report.videos,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
