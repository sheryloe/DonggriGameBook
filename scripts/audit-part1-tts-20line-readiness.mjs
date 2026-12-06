import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const templatePath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_LISTENING_TEMPLATE.md");
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_TTS_20LINE_AUDIO_READINESS.json");
const mdOutput = path.join(outputDir, "PART1_TTS_20LINE_AUDIO_READINESS.md");

const BITRATES = {
  V1L1: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  V1L2: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  V1L3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  V2L1: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  V2L2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  V2L3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

const SAMPLE_RATES = {
  MPEG1: [44100, 48000, 32000],
  MPEG2: [22050, 24000, 16000],
  MPEG25: [11025, 12000, 8000],
};

function syncSafeSize(buffer, offset) {
  return (
    ((buffer[offset] & 0x7f) << 21) |
    ((buffer[offset + 1] & 0x7f) << 14) |
    ((buffer[offset + 2] & 0x7f) << 7) |
    (buffer[offset + 3] & 0x7f)
  );
}

function parseHeader(buffer, offset) {
  if (offset + 4 > buffer.length) return null;
  const b1 = buffer[offset + 1];
  const b2 = buffer[offset + 2];
  const b3 = buffer[offset + 3];
  if (buffer[offset] !== 0xff || (b1 & 0xe0) !== 0xe0) return null;

  const versionBits = (b1 >> 3) & 0x03;
  const layerBits = (b1 >> 1) & 0x03;
  const bitrateIndex = (b2 >> 4) & 0x0f;
  const sampleRateIndex = (b2 >> 2) & 0x03;
  const padding = (b2 >> 1) & 0x01;
  const channelMode = (b3 >> 6) & 0x03;
  if (versionBits === 1 || layerBits === 0 || bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) {
    return null;
  }

  const version = versionBits === 3 ? "MPEG1" : versionBits === 2 ? "MPEG2" : "MPEG25";
  const layer = layerBits === 3 ? 1 : layerBits === 2 ? 2 : 3;
  const bitrateKey = `${version === "MPEG1" ? "V1" : "V2"}L${layer}`;
  const bitrateKbps = BITRATES[bitrateKey][bitrateIndex];
  const sampleRate = SAMPLE_RATES[version][sampleRateIndex];
  if (!bitrateKbps || !sampleRate) return null;

  const samplesPerFrame = layer === 1 ? 384 : layer === 2 ? 1152 : version === "MPEG1" ? 1152 : 576;
  const frameLength =
    layer === 1
      ? Math.floor(((12 * bitrateKbps * 1000) / sampleRate + padding) * 4)
      : Math.floor((((version === "MPEG1" || layer === 2 ? 144 : 72) * bitrateKbps * 1000) / sampleRate) + padding);
  if (frameLength <= 4) return null;
  return { bitrateKbps, sampleRate, samplesPerFrame, frameLength, channels: channelMode === 3 ? 1 : 2 };
}

function parseMp3(filePath) {
  const buffer = readFileSync(filePath);
  let offset = 0;
  if (buffer.slice(0, 3).toString("latin1") === "ID3" && buffer.length >= 10) {
    offset = 10 + syncSafeSize(buffer, 6);
  }

  let frameCount = 0;
  let durationSeconds = 0;
  let bitrateSum = 0;
  let sampleRate = 0;
  let channels = 0;
  const bitrates = new Set();

  while (offset + 4 < buffer.length) {
    const header = parseHeader(buffer, offset);
    if (!header) {
      offset += 1;
      continue;
    }
    frameCount += 1;
    durationSeconds += header.samplesPerFrame / header.sampleRate;
    bitrateSum += header.bitrateKbps;
    bitrates.add(header.bitrateKbps);
    sampleRate ||= header.sampleRate;
    channels ||= header.channels;
    offset += header.frameLength;
  }

  return {
    parse_ok: frameCount > 0,
    frame_count: frameCount,
    duration_seconds: Number(durationSeconds.toFixed(2)),
    avg_bitrate_kbps: frameCount ? Number((bitrateSum / frameCount).toFixed(1)) : 0,
    sample_rate_hz: sampleRate,
    channels,
    vbr: bitrates.size > 1,
  };
}

function sha256File(filePath) {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function parseRows(markdown) {
  return markdown
    .split(/\r?\n/u)
    .filter((line) => /^\| \d+ \| P0 \| P1-CH/u.test(line))
    .map((line) => {
      const columns = line.split("|").map((item) => item.trim());
      const eventId = columns[3];
      const chapterId = eventId.match(/P1-(CH\d\d)-/u)?.[1] ?? "UNKNOWN";
      const runtimeEventId = eventId.replace(/^P1-CH\d\d-/u, "");
      return {
        no: Number(columns[1]),
        priority: columns[2],
        event_id: eventId,
        runtime_event_id: runtimeEventId,
        chapter_id: chapterId,
        label: columns[4],
      };
    });
}

function classify(item) {
  if (!item.exists) return { status: "missing", reason: "mp3_missing" };
  if (!item.parse_ok) return { status: "fail", reason: "mp3_parse_failed" };
  if (item.duration_seconds < 2) return { status: "review", reason: "too_short_for_p0_context" };
  if (item.duration_seconds > 32) return { status: "review", reason: "too_long_for_single_p0_line" };
  if (item.avg_bitrate_kbps < 64) return { status: "review", reason: "low_bitrate" };
  if (![1, 2].includes(item.channels)) return { status: "review", reason: "unexpected_channel_count" };
  if (item.avg_bitrate_kbps < 96) return { status: "pass", reason: "ready_with_bitrate_advisory" };
  return { status: "pass", reason: "ready_for_human_listening" };
}

function audioSetFingerprint(items) {
  const fingerprintInput = items.map((item) => ({
    no: item.no,
    event_id: item.event_id,
    relative_path: item.relative_path,
    size_bytes: item.size_bytes,
    sha256: item.sha256,
  }));
  return createHash("sha256").update(JSON.stringify(fingerprintInput)).digest("hex");
}

function boolKo(value) {
  return value ? "통과" : "검토 필요";
}

function statusKo(value) {
  const labels = {
    pass: "통과",
    review: "검토 필요",
    fail: "실패",
    missing: "누락",
  };
  return labels[value] ?? String(value ?? "알 수 없음");
}

function markdown(report) {
  return [
    "# Part 1 TTS 20-line 오디오 준비도 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 대상: ${report.summary.total}개 P0 청취 라인`,
    `- 판정: ${boolKo(report.pass)}`,
    `- 파일 준비: ${report.summary.exists}/${report.summary.total}`,
    `- 기술 통과: ${report.summary.pass}/${report.summary.total}`,
    `- 사람 청취 필요: ${report.summary.human_listening_required}/${report.summary.total}`,
    `- 오디오 세트 fingerprint: \`${report.audio_set_fingerprint}\``,
    `- 청취 유의: ${report.summary.bitrate_advisory}개는 96kbps 미만이지만 기존 144개 기술 감사 기준은 통과`,
    "",
    "이 감사는 MP3 파일 존재, 파싱, 길이, 비트레이트, 채널, SHA-256만 확인한다. 한국어 억양, 연기, 호흡, 장면 적합성은 사람 청취 점수로만 통과시킬 수 있다.",
    "",
    "## 5단계 실청취 게이트",
    "",
    `- 청취 전 오디오 세트 fingerprint가 \`${report.audio_set_fingerprint}\`와 같은지 확인한다.`,
    "- 20개 라인을 아래 순서 그대로 듣고, 각 라인별 총점과 critical defect 여부를 사람이 입력한다.",
    "- 통과 기준은 20/20 채점 완료, 평균 90/100 이상, critical defect 0, 재생성 후보 또는 waiver 사유 기록이다.",
    "- `regen_needed`, `critical`, `fatal`, `p0_fail`, `치명`, `재생성` 메모가 있으면 공개 GO로 올리지 않는다.",
    "- 이 단계는 자동 점수 입력 금지다. workbench와 template은 기록 도구일 뿐 사람 청취를 대체하지 않는다.",
    "",
    "## 청취 순서",
    "",
    "| No | Chapter | Event | Label | 상태 | Duration | Bitrate | Channels | SHA-256 | File |",
    "|---:|---|---|---|---|---:|---:|---:|---|---|",
    ...report.items.map((item) =>
      `| ${item.no} | ${item.chapter_id} | ${item.runtime_event_id} | ${item.label.replaceAll("|", "/")} | ${statusKo(item.status)} | ${item.duration_seconds}s | ${item.avg_bitrate_kbps}kbps | ${item.channels} | \`${item.sha256.slice(0, 12)}\` | \`${item.relative_path}\` |`,
    ),
    "",
    "## 다음 수동 단계",
    "",
    "1. 위 순서대로 20개 MP3를 실제로 청취한다.",
    "2. `docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md` 또는 workbench에 총점, 연기, 한국어, 장면감, 기술 안전, 흐름 적합성, 메모를 채운다.",
    "3. 청취자가 들은 파일 세트가 이 fingerprint와 같은지 확인한 뒤 evidence import와 수동 증거 이후 리뷰를 진행한다.",
    "",
  ].join("\n");
}

const template = await readFile(templatePath, "utf8");
const rows = parseRows(template);
const items = [];

for (const row of rows) {
  const relativePath = `public/generated/audio/tts/P1/${row.chapter_id}/${row.runtime_event_id}.mp3`;
  const filePath = path.join(root, relativePath);
  let exists = false;
  let sizeBytes = 0;
  let sha256 = "";
  let metric = {
    parse_ok: false,
    frame_count: 0,
    duration_seconds: 0,
    avg_bitrate_kbps: 0,
    sample_rate_hz: 0,
    channels: 0,
    vbr: false,
  };
  try {
    const fileStat = await stat(filePath);
    exists = fileStat.isFile();
    sizeBytes = fileStat.size;
    sha256 = sha256File(filePath);
    metric = parseMp3(filePath);
  } catch {
    exists = false;
  }
  const item = {
    ...row,
    relative_path: relativePath,
    browser_path: `/generated/audio/tts/P1/${row.chapter_id}/${row.runtime_event_id}.mp3`,
    exists,
    size_bytes: sizeBytes,
    size_mb: Number((sizeBytes / 1024 / 1024).toFixed(3)),
    sha256,
    ...metric,
  };
  Object.assign(item, classify(item));
  items.push(item);
}

const totalDuration = items.reduce((sum, item) => sum + item.duration_seconds, 0);
const summary = {
  total: items.length,
  exists: items.filter((item) => item.exists).length,
  pass: items.filter((item) => item.status === "pass").length,
  review: items.filter((item) => item.status === "review").length,
  fail: items.filter((item) => item.status === "fail").length,
  missing: items.filter((item) => item.status === "missing").length,
  human_listening_required: items.length,
  bitrate_advisory: items.filter((item) => item.reason === "ready_with_bitrate_advisory").length,
  total_duration_seconds: Number(totalDuration.toFixed(2)),
  total_duration_minutes: Number((totalDuration / 60).toFixed(2)),
  average_duration_seconds: items.length ? Number((totalDuration / items.length).toFixed(2)) : 0,
};

const report = {
  schema: "donggrol.part1.tts_20line_audio_readiness.v1",
  generated_at: new Date().toISOString(),
  pass: summary.total === 20 && summary.pass === 20,
  audio_set_fingerprint: audioSetFingerprint(items),
  note: "기술 준비도와 파일 fingerprint만 확인한다. 공개 테스트 GO에는 사람 청취 평균 90 이상과 critical defect 0 증거가 별도로 필요하다.",
  summary,
  items,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      audio_set_fingerprint: report.audio_set_fingerprint,
      summary: report.summary,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
