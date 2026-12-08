import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetJsonPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.json");
const packetMdPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.md");
const packetHtmlPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.html");
const auditJsonPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.md");

async function readJson(filePath) {
  const raw = await readFile(filePath, "utf8");
  return JSON.parse(raw.replace(/^\uFEFF/u, ""));
}

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath.replaceAll("/", path.sep)));
    return true;
  } catch {
    return false;
  }
}

function count(text, pattern) {
  return (text.match(pattern) ?? []).length;
}

function hasNoMojibake(text) {
  return !/[\uFFFD\u4E00-\u9FFF\uF900-\uFAFF\u00C2\u00C3\u00EA\u00EB\u00EC\u00ED\u00F0]/u.test(text);
}

function scripts(html) {
  return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/giu)].map((match) => match[1]);
}

function scriptErrors(html) {
  const errors = [];
  for (const [index, script] of scripts(html).entries()) {
    try {
      new vm.Script(script, { filename: `PART1_TTS_20LINE_COMPARISON_PACKET.inline-${index + 1}.js` });
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return errors;
}

function ko(value) {
  return value ? "통과" : "실패";
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function markdown(report) {
  return [
    "# Part 1 TTS 20-line 비교 청취 패킷 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${ko(report.pass)}`,
    `- 라인 수: ${report.metrics.lines}`,
    `- runtime 준비: ${report.metrics.runtime_ready}/20`,
    `- Chatterbox 후보 준비: ${report.metrics.chatterbox_ready}/20`,
    `- HTML audio 태그: ${report.metrics.audio_tags}`,
    `- runtime 오디오 세트 fingerprint: \`${report.metrics.runtime_audio_set_fingerprint}\``,
    "",
    "| 검사 | 상태 | 증거 |",
    "|---|---|---|",
    ...report.checks.map((item) => `| ${item.id} | ${ko(item.pass)} | ${normalize(item.evidence)} |`),
    "",
    report.pass
      ? "비교 청취 패킷은 사람 청취와 regen/waiver 판단을 받을 준비가 되어 있다. 이 통과는 공개 테스트 GO 증명이 아니다."
      : "비교 청취 패킷에 결함이 있다. 수동 청취 전에 먼저 고쳐야 한다.",
    "",
  ].join("\n");
}

const [packet, md, html, readiness] = await Promise.all([
  readJson(packetJsonPath),
  readFile(packetMdPath, "utf8"),
  readFile(packetHtmlPath, "utf8"),
  readJson(path.join(outputDir, "PART1_TTS_20LINE_AUDIO_READINESS.json")),
]);

const runtimeExists = await Promise.all((packet.lines ?? []).map((line) => exists(line.runtime?.relative_path ?? "")));
const chatterboxExists = await Promise.all((packet.lines ?? []).map((line) => exists(line.chatterbox?.relative_path ?? "")));
const syntaxErrors = scriptErrors(html);
const decisions = ["keep_runtime", "promote_chatterbox", "regen_needed", "waive"];
const runtimeHashes = (packet.lines ?? []).map((line) => String(line.runtime?.sha256 ?? ""));
const checks = [
  {
    id: "COMPARE-001",
    pass: packet.schema === "donggrol.part1.tts_20line_comparison_packet.v1",
    evidence: `schema=${packet.schema}`,
  },
  {
    id: "COMPARE-002",
    pass: (packet.lines ?? []).length === 20,
    evidence: `lines=${packet.lines?.length ?? 0}`,
  },
  {
    id: "COMPARE-003",
    pass: runtimeExists.every(Boolean),
    evidence: `runtime=${runtimeExists.filter(Boolean).length}/20`,
  },
  {
    id: "COMPARE-004",
    pass: chatterboxExists.every(Boolean) && packet.summary?.chatterbox_ready === 20,
    evidence: `chatterboxFiles=${chatterboxExists.filter(Boolean).length}/20, summary=${packet.summary?.chatterbox_ready}`,
  },
  {
    id: "COMPARE-005",
    pass: count(html, /<audio\b/giu) === 40,
    evidence: `audioTags=${count(html, /<audio\b/giu)}`,
  },
  {
    id: "COMPARE-006",
    pass: decisions.every((decision) => html.includes(`value="${decision}"`)),
    evidence: `decisions=${decisions.filter((decision) => html.includes(`value="${decision}"`)).length}/${decisions.length}`,
  },
  {
    id: "COMPARE-007",
    pass: html.includes("public_go_allowed: false") && md.includes("공개 테스트 GO 증거가 아니다"),
    evidence: "false GO boundary text present",
  },
  {
    id: "COMPARE-008",
    pass: [JSON.stringify(packet), md, html].every(hasNoMojibake),
    evidence: "no replacement/CJK mojibake codepoints",
  },
  {
    id: "COMPARE-009",
    pass: syntaxErrors.length === 0,
    evidence: `scriptErrors=${syntaxErrors.length}${syntaxErrors[0] ? `, first=${syntaxErrors[0]}` : ""}`,
  },
  {
    id: "COMPARE-010",
    pass:
      packet.runtime_audio_set_fingerprint === readiness.audio_set_fingerprint &&
      /^[a-f0-9]{64}$/u.test(String(packet.runtime_audio_set_fingerprint ?? "")),
    evidence: `packet=${packet.runtime_audio_set_fingerprint}, readiness=${readiness.audio_set_fingerprint}`,
  },
  {
    id: "COMPARE-011",
    pass: runtimeHashes.length === 20 && runtimeHashes.every((hash) => /^[a-f0-9]{64}$/u.test(hash)),
    evidence: `runtimeHashes=${runtimeHashes.filter((hash) => /^[a-f0-9]{64}$/u.test(hash)).length}/20`,
  },
];

const report = {
  schema: "donggrol.part1.tts_20line_comparison_packet_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.pass),
  metrics: {
    packet_generated_at: packet.generated_at ?? null,
    readiness_generated_at: readiness.generated_at ?? null,
    lines: packet.lines?.length ?? 0,
    runtime_ready: runtimeExists.filter(Boolean).length,
    chatterbox_ready: chatterboxExists.filter(Boolean).length,
    audio_tags: count(html, /<audio\b/giu),
    runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint ?? "",
  },
  checks,
  artifacts: {
    packet_json: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
    packet_md: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.md",
    packet_html: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(auditMdPath, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: `${checks.filter((item) => item.pass).length}/${checks.length}`,
      packet_generated_at: report.metrics.packet_generated_at,
      readiness_generated_at: report.metrics.readiness_generated_at,
      runtime: `${report.metrics.runtime_ready}/20`,
      chatterbox: `${report.metrics.chatterbox_ready}/20`,
      audio_tags: report.metrics.audio_tags,
      runtime_audio_set_fingerprint: report.metrics.runtime_audio_set_fingerprint,
      json: path.relative(root, auditJsonPath),
      markdown: path.relative(root, auditMdPath),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
