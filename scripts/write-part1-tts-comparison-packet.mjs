import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.json");
const mdOutput = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.md");
const htmlOutput = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_PACKET.html");

async function readJson(relativePath) {
  const raw = await readFile(path.join(root, relativePath), "utf8");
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

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function browserRelative(relativePath) {
  return `../../${String(relativePath ?? "").replaceAll("\\", "/")}`;
}

function runtimeEventId(item) {
  return item.runtime_event_id ?? String(item.event_id ?? "").replace(/^P1-CH\d+-/u, "");
}

function comparisonRows(packet) {
  return packet.lines
    .map((line) => {
      const runtime = escapeHtml(browserRelative(line.runtime.relative_path));
      const candidate = escapeHtml(browserRelative(line.chatterbox.relative_path));
      return `
      <article class="line" data-no="${line.no}" data-event="${escapeHtml(line.runtime_event_id)}">
        <header>
          <h2>${line.no}. ${escapeHtml(line.korean_label)}</h2>
          <p>${escapeHtml(line.chapter_id)} / ${escapeHtml(line.runtime_event_id)}</p>
        </header>
        <div class="players">
          <section>
            <h3>현재 runtime</h3>
            <audio controls preload="metadata" src="${runtime}"></audio>
            <p>${line.runtime.duration_seconds}s / ${line.runtime.avg_bitrate_kbps}kbps / SHA-256 ${escapeHtml(line.runtime.sha256_short)}</p>
          </section>
          <section>
            <h3>Chatterbox 후보</h3>
            <audio controls preload="metadata" src="${candidate}"></audio>
            <p>${line.chatterbox.duration_seconds}s / ${escapeHtml(line.chatterbox.status)}</p>
          </section>
        </div>
        <div class="score-grid">
          <label>runtime 점수 <input type="number" min="0" max="100" data-field="runtime_score" /></label>
          <label>Chatterbox 점수 <input type="number" min="0" max="100" data-field="chatterbox_score" /></label>
          <label>선택
            <select data-field="decision">
              <option value="pending">대기</option>
              <option value="keep_runtime">runtime 유지</option>
              <option value="promote_chatterbox">Chatterbox 후보 채택</option>
              <option value="regen_needed">재생성 필요</option>
              <option value="waive">waiver</option>
            </select>
          </label>
        </div>
        <textarea data-field="notes" placeholder="청취 근거, 문제 지점, 재생성 또는 waiver 사유"></textarea>
      </article>`;
    })
    .join("\n");
}

function html(packet) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Part 1 TTS 20-line 비교 청취 패킷</title>
  <style>
    :root { color-scheme: dark; font-family: "Segoe UI", system-ui, sans-serif; background: #111417; color: #f4f7fa; }
    body { margin: 0; padding: 22px; }
    main { max-width: 1180px; margin: 0 auto; }
    h1, h2, h3 { letter-spacing: 0; }
    code { background: #0a0d10; border: 1px solid #303943; border-radius: 4px; padding: 2px 5px; }
    .summary, .players, .score-grid { display: grid; gap: 12px; }
    .summary { grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); margin: 18px 0; }
    .summary div, .line, .players section { background: #181d22; border: 1px solid #303943; border-radius: 8px; padding: 14px; }
    .line { margin: 14px 0; }
    .line header { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: baseline; }
    .line header h2 { margin: 0; font-size: 19px; }
    .line header p, .players p { color: #b9c3cf; margin: 4px 0 0; }
    .players { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    audio { width: 100%; }
    .score-grid { grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); margin-top: 12px; }
    label { display: grid; gap: 6px; color: #d2dae3; }
    input, select, textarea, button { font: inherit; border-radius: 6px; border: 1px solid #3a4550; background: #0d1013; color: #f4f7fa; padding: 9px; }
    textarea { width: 100%; min-height: 68px; box-sizing: border-box; margin-top: 10px; resize: vertical; }
    button { cursor: pointer; background: #2d6df6; border-color: #2d6df6; margin-right: 8px; }
    pre { background: #0a0d10; border: 1px solid #303943; border-radius: 8px; padding: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .hold { color: #ffd166; }
  </style>
</head>
<body>
<main>
  <h1>Part 1 TTS 20-line 비교 청취 패킷</h1>
  <p>현재 runtime 음성과 Chatterbox 스피드테스트 후보를 나란히 듣고, 공개 테스트 GO 전 재생성 후보 또는 waiver 판단을 기록한다. 이 파일 자체는 공개 테스트 GO 증거가 아니다.</p>
  <p class="hold">runtime 오디오 세트 fingerprint: <code>${escapeHtml(packet.runtime_audio_set_fingerprint)}</code></p>
  <div class="summary">
    <div><strong>runtime</strong><br />${packet.summary.runtime_ready}/${packet.summary.total} 준비</div>
    <div><strong>Chatterbox 후보</strong><br />${packet.summary.chatterbox_ready}/${packet.summary.total} 준비</div>
    <div><strong>판정</strong><br /><span class="hold">사람 청취 입력 전 GO 보류</span></div>
  </div>
  ${comparisonRows(packet)}
  <section>
    <h2>Export</h2>
    <button id="build">JSON 만들기</button>
    <button id="copy">클립보드 복사</button>
    <pre id="output">아직 생성하지 않았습니다.</pre>
  </section>
</main>
<script>
const packetMeta = ${JSON.stringify({
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    generated_at: packet.generated_at,
    runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint,
  })};
function lineData(article) {
  const item = { no: Number(article.dataset.no), event_id: article.dataset.event };
  article.querySelectorAll("[data-field]").forEach((field) => {
    item[field.dataset.field] = field.type === "number" ? (field.value === "" ? null : Number(field.value)) : field.value;
  });
  return item;
}
function buildEvidence() {
  const rows = Array.from(document.querySelectorAll(".line")).map(lineData);
  const decided = rows.filter((row) => row.decision && row.decision !== "pending").length;
  const regen = rows.filter((row) => row.decision === "regen_needed").map((row) => row.event_id);
  return {
    ...packetMeta,
    exported_at: new Date().toISOString(),
    rows,
    decided_rows: decided,
    regen_candidates: regen,
    waiver_rows: rows.filter((row) => row.decision === "waive").map((row) => row.event_id),
    ready_for_manual_import: rows.length === 20 && decided === 20,
    public_go_allowed: false
  };
}
function render() {
  const evidence = buildEvidence();
  document.getElementById("output").textContent = JSON.stringify(evidence, null, 2);
  return evidence;
}
document.getElementById("build").addEventListener("click", render);
document.getElementById("copy").addEventListener("click", async () => {
  const evidence = render();
  await navigator.clipboard.writeText(JSON.stringify(evidence, null, 2));
});
</script>
</body>
</html>`;
}

function markdown(packet) {
  const rows = packet.lines.map(
    (line) =>
      `| ${line.no} | ${line.chapter_id} | ${line.runtime_event_id} | ${line.korean_label} | ${line.runtime.exists ? "통과" : "누락"} | ${line.chatterbox.exists ? "통과" : "누락"} | \`${line.runtime.sha256_short}\` | \`${line.runtime.relative_path}\` | \`${line.chatterbox.relative_path}\` |`,
  );
  return [
    "# Part 1 TTS 20-line 비교 청취 패킷",
    "",
    `- 생성 시각: ${packet.generated_at}`,
    `- runtime 준비: ${packet.summary.runtime_ready}/${packet.summary.total}`,
    `- Chatterbox 후보 준비: ${packet.summary.chatterbox_ready}/${packet.summary.total}`,
    `- runtime 오디오 세트 fingerprint: \`${packet.runtime_audio_set_fingerprint}\``,
    "- 목적: 사람 청취자가 현재 runtime 음성과 Chatterbox 후보를 비교해 재생성 후보 또는 waiver를 결정한다.",
    "- 주의: 이 파일은 공개 테스트 GO 증거가 아니다. 실제 GO는 수동 evidence import, post-manual review, final chain 이후에만 가능하다.",
    "",
    "| No | Chapter | Event ID | 설명 | runtime | Chatterbox | runtime SHA-256 | runtime path | Chatterbox path |",
    "|---:|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}

const [ttsReadiness, chatterboxAudit, chatterboxQueue] = await Promise.all([
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("private/prompts/media-production/part1/tts-chatterbox/audit.json"),
  readJson("private/prompts/media-production/part1/tts-chatterbox/queue.json"),
]);

const chatterboxByEvent = new Map(
  (chatterboxAudit.items ?? [])
    .filter((item) => item.provider === "chatterbox-multilingual-v2")
    .map((item) => [item.event_id, item]),
);
const chatterboxQueueByEvent = new Map(
  (chatterboxQueue.items ?? [])
    .filter((item) => item.provider === "chatterbox-multilingual-v2")
    .map((item) => [item.event_id, item]),
);

const lines = await Promise.all(
  (ttsReadiness.items ?? []).map(async (item) => {
    const eventId = runtimeEventId(item);
    const chatterbox = chatterboxByEvent.get(eventId);
    const chatterboxQueueItem = chatterboxQueueByEvent.get(eventId);
    const chatterboxPath = chatterboxQueueItem?.audition_mp3_output ?? "";
    return {
      no: item.no,
      chapter_id: item.chapter_id,
      runtime_event_id: eventId,
      korean_label: item.label ?? item.title ?? eventId,
      runtime: {
        relative_path: item.relative_path,
        browser_path: item.browser_path,
        exists: await exists(item.relative_path),
        duration_seconds: item.duration_seconds,
        avg_bitrate_kbps: item.avg_bitrate_kbps,
        sha256: item.sha256 ?? "",
        sha256_short: String(item.sha256 ?? "").slice(0, 12),
      },
      chatterbox: {
        relative_path: chatterboxPath,
        exists: chatterboxPath ? await exists(chatterboxPath) : false,
        status: chatterbox?.status ?? "missing",
        duration_seconds: chatterbox?.audition_duration_seconds ?? chatterbox?.duration_seconds ?? null,
        provider: chatterbox?.provider ?? "chatterbox-multilingual-v2",
      },
    };
  }),
);

const packet = {
  schema: "donggrol.part1.tts_20line_comparison_packet.v1",
  generated_at: new Date().toISOString(),
  public_go_allowed: false,
  runtime_audio_set_fingerprint: ttsReadiness.audio_set_fingerprint ?? "",
  summary: {
    total: lines.length,
    runtime_ready: lines.filter((line) => line.runtime.exists).length,
    chatterbox_ready: lines.filter((line) => line.chatterbox.exists && line.chatterbox.status === "completed_audition").length,
  },
  source_artifacts: {
    runtime_readiness: "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
    runtime_audio_set_fingerprint: ttsReadiness.audio_set_fingerprint ?? "",
    chatterbox_audit: "private/prompts/media-production/part1/tts-chatterbox/audit.json",
  },
  lines,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(packet, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(packet), "utf8");
await writeFile(htmlOutput, html(packet), "utf8");

console.log(
  JSON.stringify(
    {
      schema: packet.schema,
      generated_at: packet.generated_at,
      total: packet.summary.total,
      runtime_ready: packet.summary.runtime_ready,
      chatterbox_ready: packet.summary.chatterbox_ready,
      runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint,
      public_go_allowed: packet.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
      html: path.relative(root, htmlOutput),
    },
    null,
    2,
  ),
);
