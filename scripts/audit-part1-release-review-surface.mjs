import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_RELEASE_REVIEW_SURFACE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_RELEASE_REVIEW_SURFACE_AUDIT.md");

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

async function readJson(relativePath) {
  return JSON.parse((await readText(relativePath)).replace(/^\uFEFF/u, ""));
}

function hasAll(text, snippets) {
  return snippets.every((snippet) => text.includes(snippet));
}

function row(id, requirement, status, evidence, artifact) {
  return { id, requirement, status: status ? "pass" : "fail", evidence, artifact };
}

const [generator, html, example] = await Promise.all([
  readText("scripts/generate-part1-release-review.mjs"),
  readText("apps/part1/part1-release-review.html"),
  readJson("docs/ops/PART1_RELEASE_REVIEW_RESULTS.example.json"),
]);

function hasMojibakeMarker(text) {
  for (const char of String(text ?? "")) {
    const code = char.codePointAt(0);
    if (code === 0xfffd) return true;
    if (code >= 0x4e00 && code <= 0x9fff) return true;
    if (code >= 0xf900 && code <= 0xfaff) return true;
  }
  return /[?][\uA6E9\uC12E\u314C\uB6AF\u0080\uC392\uACEC\u03BB\uACE0\uB300\uBEE4\uAE43\uC74C\uB181]/u.test(text);
}
const requiredKoreanLabels = [
  "Part 1 공개 테스트 검수",
  "공개 테스트 직전 검수",
  "치명 결함",
  "임시 저장",
  "결과 파일 저장",
  "청취자",
  "TTS 재생성 판단",
  "총점",
  "한국어",
  "장면감",
  "실제 모바일 첫 3분",
  "테스트 시작 시각",
  "오디오 unlock 확인 시각",
  "screenshot SHA-256",
  "video SHA-256",
  "내보내기 미리보기",
];
const requiredV2Fields = [
  "test_started_at",
  "audio_unlock_observed_at",
  "evidence_asset_manifest",
  "evidence_asset_file",
  "screenshot_sha256",
  "video_sha256",
];

const exampleMobileFields = Object.keys(example.mobile_review ?? {});
const checks = [
  row(
    "RELEASE-REVIEW-SURFACE-001",
    "Generated release review HTML uses Korean-first visible labels.",
    hasAll(html, requiredKoreanLabels),
    `missing=${requiredKoreanLabels.filter((label) => !html.includes(label)).join(",") || "none"}`,
    "apps/part1/part1-release-review.html",
  ),
  row(
    "RELEASE-REVIEW-SURFACE-002",
    "Generator source uses the same Korean-first visible labels.",
    hasAll(generator, requiredKoreanLabels),
    `missing=${requiredKoreanLabels.filter((label) => !generator.includes(label)).join(",") || "none"}`,
    "scripts/generate-part1-release-review.mjs",
  ),
  row(
    "RELEASE-REVIEW-SURFACE-003",
    "Release review export schema is v2 and includes mobile timestamp/hash evidence fields.",
    example.schema === "donggrol.part1.release_review_results.v2" &&
      requiredV2Fields.every((field) => exampleMobileFields.includes(field)),
    `schema=${example.schema}, missing=${requiredV2Fields.filter((field) => !exampleMobileFields.includes(field)).join(",") || "none"}`,
    "docs/ops/PART1_RELEASE_REVIEW_RESULTS.example.json",
  ),
  row(
    "RELEASE-REVIEW-SURFACE-004",
    "Release review artifacts do not contain known mojibake markers.",
    !hasMojibakeMarker(generator) && !hasMojibakeMarker(html),
    `generator=${hasMojibakeMarker(generator)}, html=${hasMojibakeMarker(html)}`,
    "scripts/generate-part1-release-review.mjs; apps/part1/part1-release-review.html",
  ),
  row(
    "RELEASE-REVIEW-SURFACE-005",
    "The browser-side export uses the v2 local storage key and schema.",
    html.includes("donggrol.part1.release_review_results.v2") &&
      html.includes("donggrol-part1-release-review-v2"),
    `schemaInHtml=${html.includes("donggrol.part1.release_review_results.v2")}, storageKey=${html.includes("donggrol-part1-release-review-v2")}`,
    "apps/part1/part1-release-review.html",
  ),
];

const report = {
  schema: "donggrol.part1.release_review_surface_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  checks,
};

function markdown() {
  return [
    "# Part 1 Release Review Surface Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 감사 통과: ${report.pass}`,
    "",
    "| id | status | requirement | evidence |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
