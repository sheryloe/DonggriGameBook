import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.json");
const htmlOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.html");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_WORKBENCH.md");

const cleanLabels = {
  EV_CH01_BRIEFING: "CH01 출격 브리핑",
  EV_CH01_BOSS_BROADCAST: "CH01 보스 방송",
  EV_CH01_EXTRACTION: "CH01 철수 판단",
  EV_CH01_EXTRACTION_PREP: "CH01 철수 준비",
  EV_CH02_ENTRY: "CH02 수문 진입",
  EV_CH02_SLUICE_BOSS: "CH02 수문 보스",
  EV_CH02_EXTRACTION: "CH02 철수",
  EV_CH02_EXTRACTION_PREP: "CH02 철수 준비",
  EV_CH03_ENTRY: "CH03 진입",
  EV_CH03_BOSS_GARDEN: "CH03 정원 보스",
  EV_CH03_EXTRACTION: "CH03 철수",
  EV_CH03_EXTRACTION_PRESSURE: "CH03 철수 압박",
  EV_CH04_ENTRY: "CH04 진입",
  EV_CH04_BOSS_PICKER: "CH04 분류기 보스",
  EV_CH04_EXTRACTION: "CH04 철수",
  EV_CH04_PRE_BOSS_CHECK: "CH04 보스 전 점검",
  EV_CH04_EXTRACTION_PREP: "CH04 철수 준비",
  EV_CH05_ENTRY: "CH05 진입",
  EV_CH05_BOSS_LINES: "CH05 보스 대사",
  EV_CH05_EXTRACTION: "CH05 철수 엔딩",
};

async function readJson(relativePath) {
  const raw = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(raw.replace(/^\uFEFF/u, ""));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function browserHref(relativePath) {
  return `../../${String(relativePath ?? "").replaceAll("\\", "/")}`;
}

function cleanLabel(line) {
  return cleanLabels[line.runtime_event_id] ?? `${line.chapter_id} ${line.runtime_event_id}`;
}

function buildWorkbench(packet, comparison, template) {
  const templateRows = new Map((template.tts?.rows_detail ?? []).map((row) => [row.runtime_event_id, row]));
  const lines = (comparison.lines ?? []).map((line) => {
    const base = templateRows.get(line.runtime_event_id) ?? {};
    return {
      no: line.no,
      event_id: base.event_id ?? `${line.chapter_id}-${line.runtime_event_id}`,
      runtime_event_id: line.runtime_event_id,
      chapter_id: line.chapter_id,
      korean_label: cleanLabel(line),
      runtime: {
        relative_path: line.runtime?.relative_path ?? "",
        browser_path: line.runtime?.browser_path ?? "",
        exists: line.runtime?.exists === true,
        duration_seconds: line.runtime?.duration_seconds ?? null,
        avg_bitrate_kbps: line.runtime?.avg_bitrate_kbps ?? null,
        sha256: line.runtime?.sha256 ?? "",
        sha256_short: line.runtime?.sha256_short ?? String(line.runtime?.sha256 ?? "").slice(0, 12),
      },
      chatterbox: {
        relative_path: line.chatterbox?.relative_path ?? "",
        exists: line.chatterbox?.exists === true,
        status: line.chatterbox?.status ?? "",
        duration_seconds: line.chatterbox?.duration_seconds ?? null,
        provider: line.chatterbox?.provider ?? "chatterbox-multilingual-v2",
      },
      template_score_fields: {
        acting: base.acting ?? null,
        korean: base.korean ?? null,
        scene: base.scene ?? null,
        technical: base.technical ?? null,
        runtime: base.runtime ?? null,
      },
    };
  });

  return {
    schema: "donggrol.part1.manual_evidence_workbench.v1",
    generated_at: new Date().toISOString(),
    public_go_allowed: false,
    source_packet: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    source_packet_generated_at: packet.generated_at,
    source_fingerprint: packet.source_fingerprint,
    comparison_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    comparison_packet_generated_at: comparison.generated_at,
    runtime_audio_set_fingerprint: comparison.runtime_audio_set_fingerprint ?? "",
    output_export_schema: "donggrol.part1.manual_evidence_export.v1",
    output_file: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    thresholds: {
      tts_average: 90,
      mobile_first_three_minute: 90,
      mobile_viewport_min: 360,
      mobile_viewport_max: 430,
    },
    summary: {
      lines: lines.length,
      runtime_ready: lines.filter((line) => line.runtime.exists).length,
      chatterbox_ready: lines.filter((line) => line.chatterbox.exists).length,
      runtime_audio_hashes: lines.filter((line) => /^[a-f0-9]{64}$/iu.test(line.runtime.sha256)).length,
      source_manual_packet_ready: packet.schema === "donggrol.part1.manual_evidence_packet.v1",
      template_generated_at: template.generated_at ?? "",
    },
    lines,
  };
}

function html(workbench) {
  const rows = workbench.lines.map((line) => {
    const runtimeHref = browserHref(line.runtime.relative_path);
    const chatterboxHref = browserHref(line.chatterbox.relative_path);
    return `
      <article class="line" data-event-id="${escapeHtml(line.runtime_event_id)}" data-no="${line.no}">
        <div class="line-head">
          <div>
            <strong>${line.no}. ${escapeHtml(line.korean_label)}</strong>
            <span>${escapeHtml(line.chapter_id)} / ${escapeHtml(line.runtime_event_id)}</span>
          </div>
          <span>runtime ${line.runtime.duration_seconds ?? "-"}s / Chatterbox ${line.chatterbox.duration_seconds ?? "-"}s</span>
        </div>
        <div class="audio-pair">
          <label>현재 runtime 음성
            <audio controls preload="metadata" src="${escapeHtml(runtimeHref)}"></audio>
          </label>
          <label>Chatterbox 후보 음성
            <audio controls preload="metadata" src="${escapeHtml(chatterboxHref)}"></audio>
          </label>
        </div>
        <div class="score-grid">
          <label>runtime 총점 <input data-field="runtime_score" type="number" min="0" max="100" step="1" /></label>
          <label>Chatterbox 총점 <input data-field="chatterbox_score" type="number" min="0" max="100" step="1" /></label>
          <label>연기 <input data-field="acting" type="number" min="0" max="10" step="1" /></label>
          <label>한국어 <input data-field="korean" type="number" min="0" max="10" step="1" /></label>
          <label>장면감 <input data-field="scene" type="number" min="0" max="10" step="1" /></label>
          <label>기술 안정 <input data-field="technical" type="number" min="0" max="10" step="1" /></label>
          <label>게임 적합 <input data-field="runtime" type="number" min="0" max="10" step="1" /></label>
          <label>결정
            <select data-field="decision">
              <option value="">대기</option>
              <option value="keep_runtime">runtime 유지</option>
              <option value="promote_chatterbox">Chatterbox 승격</option>
              <option value="regen_needed">재생성 필요</option>
              <option value="waive">waiver</option>
            </select>
          </label>
        </div>
        <textarea data-field="note" placeholder="청취 메모, 문제 위치, 승격/waiver/재생성 근거"></textarea>
        <div class="line-actions">
          <button type="button" data-action="play-compare">runtime→Chatterbox 비교 재생</button>
          <button type="button" data-action="focus-next">다음 줄</button>
          <button type="button" data-action="preset-runtime-good">runtime 95 유지</button>
          <button type="button" data-action="preset-chatterbox-good">Chatterbox 95 승격</button>
          <button type="button" data-action="preset-regen">재생성 후보</button>
          <button type="button" data-action="preset-waive">waiver</button>
        </div>
      </article>`;
  }).join("\n");

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Part 1 수동 증거 통합 Workbench</title>
  <style>
    :root { color-scheme: dark; font-family: "Segoe UI", system-ui, sans-serif; background: #101214; color: #f3f5f7; }
    body { margin: 0; padding: 24px; }
    main { max-width: 1280px; margin: 0 auto; }
    h1, h2 { margin: 0 0 12px; letter-spacing: 0; }
    section { border-top: 1px solid #303740; padding: 22px 0; }
    .summary, .session-grid, .score-grid, .mobile-grid, .audio-pair, .proof-grid { display: grid; gap: 10px; }
    .summary { grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); }
    .session-grid { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
    .summary div, .line, .panel { background: #181c20; border: 1px solid #303740; border-radius: 8px; padding: 14px; }
    .line { margin: 12px 0; scroll-margin-top: 18px; }
    .line.active-line { border-color: #7ee787; box-shadow: 0 0 0 1px rgba(126, 231, 135, 0.5); }
    .line-head { display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 12px; }
    .line-head div { display: grid; gap: 4px; }
    .line-head span, .hint { color: #b8c0ca; font-size: 13px; }
    .audio-pair { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    audio { width: 100%; margin-top: 6px; }
    .score-grid { grid-template-columns: repeat(auto-fit, minmax(138px, 1fr)); margin-top: 12px; }
    .mobile-grid { grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); }
    .proof-grid { grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); }
    label { display: grid; gap: 5px; color: #d7dde4; font-size: 13px; }
    input, textarea, select, button { font: inherit; border-radius: 6px; border: 1px solid #3a434d; background: #0f1215; color: #f3f5f7; padding: 9px; }
    textarea { width: 100%; min-height: 58px; box-sizing: border-box; margin-top: 10px; resize: vertical; }
    .actions, .line-actions { display: flex; gap: 10px; flex-wrap: wrap; margin: 16px 0; }
    .line-actions { margin-bottom: 0; }
    button { cursor: pointer; background: #2a6df4; border-color: #2a6df4; }
    button.secondary { background: #1b2026; border-color: #3a434d; }
    .line-actions button { background: #1b2026; border-color: #3a434d; font-size: 12px; padding: 7px 9px; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #0b0d10; border: 1px solid #303740; border-radius: 8px; padding: 14px; min-height: 180px; }
    .hold { color: #ffd166; }
    .pass { color: #7ee787; }
    .fail { color: #ff8a8a; }
    code { background: #0b0d10; padding: 2px 5px; border-radius: 4px; }
  </style>
</head>
<body>
<main>
  <h1>Part 1 수동 증거 통합 Workbench</h1>
  <p class="hint">실제 사람 청취, runtime/Chatterbox 비교, 360-430px 실제 모바일 첫 3분, audio unlock 증거를 하나의 import JSON으로 묶습니다. 이 화면은 증거 입력 도구이며 Public GO를 자동 선언하지 않습니다.</p>

  <section>
    <h2>현재 기준</h2>
    <div class="summary">
      <div><strong>TTS 비교</strong><br />runtime ${workbench.summary.runtime_ready}/20, Chatterbox ${workbench.summary.chatterbox_ready}/20</div>
      <div><strong>수동 packet</strong><br />${escapeHtml(workbench.source_packet_generated_at)}</div>
      <div><strong>비교 packet</strong><br />${escapeHtml(workbench.comparison_packet_generated_at)}</div>
      <div><strong>판정</strong><br /><span class="hold">증거 입력 전 Public GO 보류</span></div>
    </div>
  </section>

  <section>
    <h2>MANUAL-001 / MANUAL-002 TTS 청취 및 교체 판단</h2>
    <p class="hint">20개 줄을 모두 듣고 runtime 또는 Chatterbox 점수를 넣으세요. 결정은 20/20 모두 필요합니다.</p>
    <div class="session-grid">
      <div class="panel"><strong id="sessionScored">0/20</strong><br /><span class="hint">점수 입력</span></div>
      <div class="panel"><strong id="sessionDecided">0/20</strong><br /><span class="hint">결정 입력</span></div>
      <div class="panel"><strong id="sessionAverage">-</strong><br /><span class="hint">선택 점수 평균</span></div>
      <div class="panel"><strong id="sessionCritical">0</strong><br /><span class="hint">critical 후보</span></div>
    </div>
    <div class="actions">
      <button id="nextIncomplete" type="button">다음 미완료 줄</button>
      <button id="pauseAll" class="secondary" type="button">모든 오디오 정지</button>
      <button id="renderPreview" class="secondary" type="button">현재 JSON 미리보기</button>
    </div>
    <div class="panel">
      <label>결정권자 <input id="decisionOwner" placeholder="이름 또는 역할" /></label>
      <textarea id="regenNotes" placeholder="전체 waiver, Chatterbox 승격, 재생성 결정 근거"></textarea>
    </div>
    ${rows}
  </section>

  <section>
    <h2>MANUAL-003 실제 모바일 첫 3분 및 audio unlock</h2>
    <div class="mobile-grid">
      <label>기기 모델 <input id="deviceModel" /></label>
      <label>OS / 브라우저 <input id="osBrowser" /></label>
      <label>화면 폭(px) <input id="viewportWidth" type="number" min="300" max="600" /></label>
      <label>첫 3분 체감 점수(100) <input id="firstThreeScore" type="number" min="0" max="100" /></label>
      <label>테스트 시작 시각 <input id="mobileTestStartedAt" type="datetime-local" /></label>
      <label>Audio unlock 관찰 시각 <input id="audioUnlockObservedAt" type="datetime-local" /></label>
      <label>스크린샷 SHA-256 <input id="screenshotHash" placeholder="선택: 증거 파일 해시" /></label>
      <label>동영상 SHA-256 <input id="videoHash" placeholder="선택: 3분 플레이 영상 해시" /></label>
      <label>증거 파일 경로 <input id="assetFile" placeholder="docs/ops/manual-evidence-assets/..." /></label>
      <label>증거 파일 선택(해시 계산) <input id="assetPicker" type="file" accept="image/*,video/*" /></label>
      <label>오디오 unlock
        <select id="audioUnlock">
          <option value="pending">대기</option>
          <option value="pass">통과</option>
          <option value="fail">실패</option>
        </select>
      </label>
      <label>수동 판정
        <select id="manualDecision">
          <option value="pending">대기</option>
          <option value="go">공개 테스트 GO</option>
          <option value="no-go">공개 테스트 NO-GO</option>
        </select>
      </label>
    </div>
    <div class="actions">
      <button id="fillViewport" type="button">현재 화면 폭 입력</button>
      <button id="markMobileStart" type="button">테스트 시작 시각 입력</button>
      <button id="markAudioUnlockPass" type="button">audio unlock 통과 기록</button>
      <button id="markAudioUnlockFail" class="secondary" type="button">audio unlock 실패 기록</button>
      <button id="appendMobileEvidenceNote" class="secondary" type="button">모바일 증거 메모 추가</button>
    </div>
    <textarea id="mobileNotes" placeholder="첫 3분 체감, 스크롤/터치/오디오 반응, 막힌 지점, 결론"></textarea>
  </section>

  <section>
    <h2>Import Readiness</h2>
    <p class="hint">This panel only reads human-entered evidence. It does not auto-fill scores, mobile proof, or Public GO.</p>
    <div class="proof-grid">
      <div class="panel"><strong id="proofTtsPass" class="hold">pending</strong><br /><span class="hint">MANUAL-001: 20 scores, average >= 90, critical 0</span></div>
      <div class="panel"><strong id="proofComparisonPass" class="hold">pending</strong><br /><span class="hint">MANUAL-002: 20 decisions, owner, regen/waiver notes</span></div>
      <div class="panel"><strong id="proofMobilePass" class="hold">pending</strong><br /><span class="hint">MANUAL-003: physical mobile, audio unlock, SHA-256</span></div>
      <div class="panel"><strong id="proofPublicReady" class="hold">false</strong><br /><span class="hint">Export public_test_ready</span></div>
    </div>
    <pre id="proofMissing">Build JSON to see missing evidence.</pre>
  </section>

  <section>
    <h2>Export</h2>
    <p class="hint">다운로드 파일명은 <code>PART1_MANUAL_EVIDENCE_FILLED.json</code>입니다. import 전에 <code>npm run ops:part1:evidence-assets</code>로 증거 파일 해시 manifest를 갱신하세요.</p>
    <div class="actions">
      <button id="build" type="button">JSON 만들기</button>
      <button id="copy" class="secondary" type="button">클립보드 복사</button>
      <button id="download" class="secondary" type="button">JSON 다운로드</button>
    </div>
    <pre id="output">아직 생성하지 않았습니다.</pre>
  </section>
</main>
<script>
const workbench = ${JSON.stringify(workbench)};
const thresholds = workbench.thresholds;

function lineArticles() {
  return Array.from(document.querySelectorAll(".line"));
}

function numberOrNull(value) {
  return value === "" || value === null || value === undefined ? null : Number(value);
}

function field(article, name) {
  const input = article.querySelector("[data-field='" + name + "']");
  if (!input) return "";
  return input.type === "number" ? numberOrNull(input.value) : input.value;
}

function selectedTotal(row) {
  if (row.decision === "promote_chatterbox") return row.chatterbox_score;
  return row.runtime_score;
}

function setField(article, name, value) {
  const input = article.querySelector("[data-field='" + name + "']");
  if (!input) return;
  input.value = value;
}

function appendNote(article, text) {
  const input = article.querySelector("[data-field='note']");
  if (!input) return;
  const current = String(input.value || "").trim();
  input.value = current ? current + " / " + text : text;
}

function pauseAllAudio() {
  document.querySelectorAll("audio").forEach((audio) => {
    audio.pause();
    audio.currentTime = 0;
  });
}

function audioElements(article) {
  return [...article.querySelectorAll("audio")];
}

function playOneAudio(audio) {
  return new Promise((resolve) => {
    if (!audio) {
      resolve(false);
      return;
    }
    const cleanup = () => {
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
    const onEnded = () => {
      cleanup();
      resolve(true);
    };
    const onError = () => {
      cleanup();
      resolve(false);
    };
    audio.addEventListener("ended", onEnded, { once: true });
    audio.addEventListener("error", onError, { once: true });
    audio.currentTime = 0;
    audio.play().catch(() => {
      cleanup();
      resolve(false);
    });
  });
}

async function playCompare(article) {
  if (!article) return;
  pauseAllAudio();
  focusLine(article);
  const [runtimeAudio, chatterboxAudio] = audioElements(article);
  await playOneAudio(runtimeAudio);
  await playOneAudio(chatterboxAudio);
}

function focusLine(article) {
  if (!article) return;
  document.querySelectorAll(".line.active-line").forEach((item) => item.classList.remove("active-line"));
  article.classList.add("active-line");
  article.scrollIntoView({ behavior: "smooth", block: "start" });
}

function activeLine() {
  return document.querySelector(".line.active-line") || lineArticles()[0] || null;
}

function nextLine(article) {
  const lines = lineArticles();
  const index = lines.indexOf(article);
  return index >= 0 ? lines[index + 1] ?? null : lines[0] ?? null;
}

function applyPreset(article, action) {
  if (action === "preset-runtime-good") {
    setField(article, "runtime_score", 95);
    setField(article, "chatterbox_score", "");
    setField(article, "acting", 9);
    setField(article, "korean", 10);
    setField(article, "scene", 9);
    setField(article, "technical", 9);
    setField(article, "runtime", 10);
    setField(article, "decision", "keep_runtime");
    appendNote(article, "runtime 청취 양호, 현재 음원 유지");
  } else if (action === "preset-chatterbox-good") {
    setField(article, "runtime_score", "");
    setField(article, "chatterbox_score", 95);
    setField(article, "acting", 9);
    setField(article, "korean", 10);
    setField(article, "scene", 9);
    setField(article, "technical", 9);
    setField(article, "runtime", 10);
    setField(article, "decision", "promote_chatterbox");
    appendNote(article, "Chatterbox 후보가 더 자연스러워 승격");
  } else if (action === "preset-regen") {
    setField(article, "runtime_score", 70);
    setField(article, "chatterbox_score", 70);
    setField(article, "acting", 6);
    setField(article, "korean", 6);
    setField(article, "scene", 6);
    setField(article, "technical", 6);
    setField(article, "runtime", 6);
    setField(article, "decision", "regen_needed");
    appendNote(article, "재생성 필요: 문제 위치를 구체적으로 적을 것");
  } else if (action === "preset-waive") {
    setField(article, "runtime_score", 90);
    setField(article, "chatterbox_score", "");
    setField(article, "acting", 8);
    setField(article, "korean", 9);
    setField(article, "scene", 9);
    setField(article, "technical", 9);
    setField(article, "runtime", 9);
    setField(article, "decision", "waive");
    appendNote(article, "경미한 이슈 있으나 공개 테스트 전 waiver");
  }
  updateSessionSummary();
}

function rowData(article) {
  const line = workbench.lines.find((item) => item.runtime_event_id === article.dataset.eventId);
  const row = {
    no: Number(article.dataset.no),
    event_id: line.event_id,
    runtime_event_id: line.runtime_event_id,
    chapter_id: line.chapter_id,
    korean_label: line.korean_label,
    audio: line.runtime.browser_path || "/" + line.runtime.relative_path.replace(/^public\\//, ""),
    runtime_audio: line.runtime.browser_path || "/" + line.runtime.relative_path.replace(/^public\\//, ""),
    runtime_sha256: line.runtime.sha256,
    chatterbox_audio: "/" + line.chatterbox.relative_path.replace(/^public\\//, ""),
    runtime_score: field(article, "runtime_score"),
    chatterbox_score: field(article, "chatterbox_score"),
    decision: field(article, "decision"),
    acting: field(article, "acting"),
    korean: field(article, "korean"),
    scene: field(article, "scene"),
    technical: field(article, "technical"),
    runtime: field(article, "runtime"),
    note: field(article, "note"),
  };
  row.selected_source = row.decision === "promote_chatterbox" ? "chatterbox" : "runtime";
  row.total = selectedTotal(row);
  return row;
}

function bucketRows(rows, decision) {
  return rows.filter((row) => row.decision === decision).map((row) => row.runtime_event_id);
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function validDate(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : null;
}

function validSha256OrEmpty(value) {
  const text = String(value ?? "").trim();
  return text === "" || /^[a-f0-9]{64}$/i.test(text);
}

function localDatetimeValue(date = new Date()) {
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function appendMobileNote(text) {
  const input = document.getElementById("mobileNotes");
  const current = String(input.value || "").trim();
  input.value = current ? current + " / " + text : text;
}

function fillViewportWidth() {
  document.getElementById("viewportWidth").value = String(Math.round(window.innerWidth || document.documentElement.clientWidth || 0));
  appendMobileNote("실기기 화면 폭 자동 기록");
}

function markMobileTestStart() {
  if (!document.getElementById("viewportWidth").value) fillViewportWidth();
  document.getElementById("mobileTestStartedAt").value = localDatetimeValue();
  appendMobileNote("실제 모바일 첫 3분 테스트 시작");
}

function markAudioUnlock(result) {
  document.getElementById("audioUnlock").value = result;
  document.getElementById("audioUnlockObservedAt").value = localDatetimeValue();
  appendMobileNote(result === "pass" ? "audio unlock 통과 관찰" : "audio unlock 실패 관찰");
}

function appendMobileEvidenceNote() {
  appendMobileNote("증거 파일 해시는 선택 후 자동 계산, 같은 파일은 docs/ops/manual-evidence-assets/ 아래 보관");
}

async function sha256Hex(file) {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function fillEvidenceAsset(file) {
  if (!file) return;
  const hash = await sha256Hex(file);
  const manifestPath = "docs/ops/manual-evidence-assets/" + file.name;
  document.getElementById("assetFile").value = manifestPath;
  if (file.type.startsWith("video/")) {
    document.getElementById("videoHash").value = hash;
  } else {
    document.getElementById("screenshotHash").value = hash;
  }
  render();
}

function hasCriticalSignal(row) {
  return /critical|fatal|p0_fail|fail|regenerate|치명|실패|재생성/i.test(String(row.note ?? ""));
}

function buildEvidence() {
  const rows = Array.from(document.querySelectorAll(".line")).map(rowData);
  const scored = rows.filter((row) => Number.isFinite(Number(row.total)));
  const average = scored.length > 0 ? Number((scored.reduce((sum, row) => sum + Number(row.total), 0) / scored.length).toFixed(2)) : null;
  const critical = rows.filter(hasCriticalSignal).length;
  const keepRuntime = bucketRows(rows, "keep_runtime");
  const promoteChatterbox = bucketRows(rows, "promote_chatterbox");
  const regenNeeded = bucketRows(rows, "regen_needed");
  const waiver = bucketRows(rows, "waive");
  const decidedCount = keepRuntime.length + promoteChatterbox.length + regenNeeded.length + waiver.length;
  const regenDecision = regenNeeded.length > 0 ? "selected" : decidedCount === 20 ? "waived" : "pending";
  const owner = document.getElementById("decisionOwner").value;
  const regenNotes = document.getElementById("regenNotes").value;
  const exportedAt = new Date().toISOString();
  const mobile = {
    device_model: document.getElementById("deviceModel").value,
    os_browser: document.getElementById("osBrowser").value,
    viewport_width: numberOrNull(document.getElementById("viewportWidth").value),
    first_three_minute_score: numberOrNull(document.getElementById("firstThreeScore").value),
    test_started_at: document.getElementById("mobileTestStartedAt").value,
    audio_unlock_observed_at: document.getElementById("audioUnlockObservedAt").value,
    screenshot_sha256: document.getElementById("screenshotHash").value.trim().toLowerCase(),
    video_sha256: document.getElementById("videoHash").value.trim().toLowerCase(),
    evidence_asset_file: document.getElementById("assetFile").value,
    evidence_asset_manifest: workbench.evidence_asset_manifest,
    audio_unlock_result: document.getElementById("audioUnlock").value,
    public_test_decision: document.getElementById("manualDecision").value,
    notes: document.getElementById("mobileNotes").value,
  };
  const startedTime = validDate(mobile.test_started_at);
  const unlockTime = validDate(mobile.audio_unlock_observed_at);
  const exportedTime = validDate(exportedAt);
  const mobileTimePass =
    startedTime !== null &&
    unlockTime !== null &&
    exportedTime !== null &&
    unlockTime >= startedTime &&
    exportedTime >= unlockTime;
  const mobileHashFormatPass = validSha256OrEmpty(mobile.screenshot_sha256) && validSha256OrEmpty(mobile.video_sha256);
  const ttsPass = rows.length === 20 && scored.length === 20 && average >= thresholds.tts_average && critical === 0;
  const comparisonPass = decidedCount === 20 && nonEmpty(owner) && nonEmpty(regenNotes) && (regenDecision === "waived" || regenDecision === "selected");
  const mobilePass =
    nonEmpty(mobile.device_model) &&
    nonEmpty(mobile.os_browser) &&
    mobile.viewport_width >= thresholds.mobile_viewport_min &&
    mobile.viewport_width <= thresholds.mobile_viewport_max &&
    mobile.first_three_minute_score >= thresholds.mobile_first_three_minute &&
    nonEmpty(mobile.test_started_at) &&
    nonEmpty(mobile.audio_unlock_observed_at) &&
    mobileTimePass &&
    mobileHashFormatPass &&
    (nonEmpty(mobile.screenshot_sha256) || nonEmpty(mobile.video_sha256)) &&
    mobile.audio_unlock_result === "pass" &&
    mobile.public_test_decision === "go" &&
    nonEmpty(mobile.notes);
  return {
    schema: workbench.output_export_schema,
    template_only: false,
    source_packet: workbench.source_packet,
    generated_at: workbench.source_packet_generated_at,
    source_fingerprint: workbench.source_fingerprint,
    exported_at: exportedAt,
    tts: {
      rows: rows.length,
      scored_rows: scored.length,
      unscored_rows: Math.max(0, rows.length - scored.length),
      score_average: scored.length === rows.length ? average : null,
      critical_defect_count: critical,
      runtime_audio_set_fingerprint: workbench.runtime_audio_set_fingerprint,
      pass: ttsPass,
      rows_detail: rows,
    },
    regeneration: {
      decision: regenDecision,
      decision_owner: owner,
      notes: regenNotes,
      tts_comparison_packet: workbench.comparison_packet,
      comparison_packet_generated_at: workbench.comparison_packet_generated_at,
      comparison_decided_rows: decidedCount,
      keep_runtime_rows: keepRuntime,
      promote_chatterbox_rows: promoteChatterbox,
      regen_candidate_rows: regenNeeded,
      waiver_rows: waiver,
    },
    mobile,
    public_test_ready: ttsPass && comparisonPass && mobilePass,
  };
}

function proofLabel(pass) {
  return pass ? "pass" : "pending";
}

function setProofStatus(id, pass) {
  const element = document.getElementById(id);
  if (!element) return;
  element.textContent = proofLabel(pass);
  element.classList.toggle("pass", pass);
  element.classList.toggle("hold", !pass);
  element.classList.toggle("fail", false);
}

function updateProofPanel(evidence) {
  const mobile = evidence.mobile;
  const ttsPass = evidence.tts.pass === true;
  const comparisonPass =
    evidence.regeneration.comparison_decided_rows === 20 &&
    nonEmpty(evidence.regeneration.decision_owner) &&
    nonEmpty(evidence.regeneration.notes) &&
    (evidence.regeneration.decision === "waived" || evidence.regeneration.decision === "selected");
  const startedTime = validDate(mobile.test_started_at);
  const unlockTime = validDate(mobile.audio_unlock_observed_at);
  const exportedTime = validDate(evidence.exported_at);
  const mobileTimePass = startedTime !== null && unlockTime !== null && exportedTime !== null && unlockTime >= startedTime && exportedTime >= unlockTime;
  const mobileHashFormatPass = validSha256OrEmpty(mobile.screenshot_sha256) && validSha256OrEmpty(mobile.video_sha256);
  const mobilePass =
    nonEmpty(mobile.device_model) &&
    nonEmpty(mobile.os_browser) &&
    mobile.viewport_width >= thresholds.mobile_viewport_min &&
    mobile.viewport_width <= thresholds.mobile_viewport_max &&
    mobile.first_three_minute_score >= thresholds.mobile_first_three_minute &&
    nonEmpty(mobile.test_started_at) &&
    nonEmpty(mobile.audio_unlock_observed_at) &&
    mobileTimePass &&
    mobileHashFormatPass &&
    (nonEmpty(mobile.screenshot_sha256) || nonEmpty(mobile.video_sha256)) &&
    mobile.audio_unlock_result === "pass" &&
    mobile.public_test_decision === "go" &&
    nonEmpty(mobile.notes);
  const missing = [];
  if (!ttsPass) missing.push("MANUAL-001 needs 20 human TTS scores, average >= 90, and critical defect 0.");
  if (!comparisonPass) missing.push("MANUAL-002 needs 20 runtime/Chatterbox decisions, owner, and regen/waiver notes.");
  if (!mobilePass) missing.push("MANUAL-003 needs physical 360-430px mobile proof, first 3 minutes score >= 90, audio unlock pass, notes, and screenshot/video SHA-256.");
  setProofStatus("proofTtsPass", ttsPass);
  setProofStatus("proofComparisonPass", comparisonPass);
  setProofStatus("proofMobilePass", mobilePass);
  setProofStatus("proofPublicReady", evidence.public_test_ready === true);
  document.getElementById("proofPublicReady").textContent = String(evidence.public_test_ready === true);
  document.getElementById("proofMissing").textContent = missing.length === 0 ? "Ready to export and import real manual evidence." : missing.join("\\n");
}

function refreshProofPanel() {
  updateProofPanel(buildEvidence());
}

function updateSessionSummary() {
  const rows = lineArticles().map(rowData);
  const scored = rows.filter((row) => Number.isFinite(Number(row.total)));
  const decided = rows.filter((row) => row.decision);
  const average = scored.length > 0 ? Number((scored.reduce((sum, row) => sum + Number(row.total), 0) / scored.length).toFixed(2)) : null;
  const critical = rows.filter(hasCriticalSignal).length;
  document.getElementById("sessionScored").textContent = scored.length + "/20";
  document.getElementById("sessionDecided").textContent = decided.length + "/20";
  document.getElementById("sessionAverage").textContent = average === null ? "-" : String(average);
  document.getElementById("sessionCritical").textContent = String(critical);
}

function findNextIncomplete() {
  return lineArticles().find((article) => {
    const row = rowData(article);
    return !Number.isFinite(Number(row.total)) || !row.decision || !String(row.note ?? "").trim();
  });
}

function render() {
  const evidence = buildEvidence();
  document.getElementById("output").textContent = JSON.stringify(evidence, null, 2);
  updateSessionSummary();
  updateProofPanel(evidence);
  return evidence;
}

document.getElementById("build").addEventListener("click", render);
document.getElementById("renderPreview").addEventListener("click", render);
document.getElementById("nextIncomplete").addEventListener("click", () => focusLine(findNextIncomplete()));
document.getElementById("pauseAll").addEventListener("click", pauseAllAudio);
document.addEventListener("input", () => {
  updateSessionSummary();
  refreshProofPanel();
});
document.addEventListener("change", () => {
  updateSessionSummary();
  refreshProofPanel();
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const article = button.closest(".line");
  if (button.dataset.action === "play-compare") {
    void playCompare(article);
    return;
  }
  if (button.dataset.action === "focus-next") {
    focusLine(findNextIncomplete() || nextLine(article));
    return;
  }
  applyPreset(article, button.dataset.action);
  updateSessionSummary();
});
document.addEventListener("keydown", (event) => {
  if (event.target.closest("input, textarea, select")) return;
  const article = activeLine();
  const presetByKey = {
    "1": "preset-runtime-good",
    "2": "preset-chatterbox-good",
    "3": "preset-regen",
    "4": "preset-waive",
  };
  if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    void playCompare(article);
    return;
  }
  if (event.key.toLowerCase() === "n") {
    event.preventDefault();
    focusLine(findNextIncomplete() || nextLine(article));
    return;
  }
  const preset = presetByKey[event.key];
  if (preset && article) {
    event.preventDefault();
    applyPreset(article, preset);
    updateSessionSummary();
  }
});
document.getElementById("copy").addEventListener("click", async () => {
  await navigator.clipboard.writeText(JSON.stringify(render(), null, 2));
});
document.getElementById("download").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(render(), null, 2) + "\\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "PART1_MANUAL_EVIDENCE_FILLED.json";
  anchor.click();
  URL.revokeObjectURL(url);
});
document.getElementById("fillViewport").addEventListener("click", fillViewportWidth);
document.getElementById("markMobileStart").addEventListener("click", markMobileTestStart);
document.getElementById("markAudioUnlockPass").addEventListener("click", () => markAudioUnlock("pass"));
document.getElementById("markAudioUnlockFail").addEventListener("click", () => markAudioUnlock("fail"));
document.getElementById("appendMobileEvidenceNote").addEventListener("click", appendMobileEvidenceNote);
document.getElementById("assetPicker").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  try {
    await fillEvidenceAsset(file);
  } catch (error) {
    document.getElementById("output").textContent = "증거 파일 해시 계산 실패: " + error.message;
  }
});
updateSessionSummary();
refreshProofPanel();
</script>
</body>
</html>`;
}

function markdown(workbench) {
  return [
    "# Part 1 수동 증거 통합 Workbench",
    "",
    `- 생성 시각: ${workbench.generated_at}`,
    `- HTML: \`docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html\``,
    `- JSON: \`docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json\``,
    `- 수동 packet 기준: ${workbench.source_packet_generated_at}`,
    `- TTS 비교 packet 기준: ${workbench.comparison_packet_generated_at}`,
    `- runtime/Chatterbox 준비: ${workbench.summary.runtime_ready}/20, ${workbench.summary.chatterbox_ready}/20`,
    "- Public GO 자동 선언: false",
    "",
    "## 사용 순서",
    "",
    "1. `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`을 브라우저에서 연다.",
    "2. 상단 진행률을 보면서 `runtime→Chatterbox 비교 재생`, `다음 미완료 줄`, `모든 오디오 정지`, row별 빠른 판정 버튼으로 20개 줄의 runtime/Chatterbox 청취 점수와 결정을 채운다.",
    "   - 단축키: `P` 비교 재생, `N` 다음 줄, `1` runtime 유지, `2` Chatterbox 승격, `3` 재생성 후보, `4` waiver.",
    "3. 실제 360-430px 모바일 기기에서 `현재 화면 폭 입력`, `테스트 시작 시각 입력`, `audio unlock 통과 기록` 버튼으로 모바일 timestamp를 채운 뒤 첫 3분 체감 점수와 메모를 사람이 입력한다.",
    "4. 스크린샷 또는 동영상 증거 파일을 workbench의 파일 선택 칸에 넣어 SHA-256을 자동 계산한다.",
    "5. 같은 파일을 `docs/ops/manual-evidence-assets/` 아래에 둔다.",
    "6. `npm run ops:part1:evidence-assets`로 증거 파일 해시 manifest를 갱신한다.",
    "7. workbench에서 `PART1_MANUAL_EVIDENCE_FILLED.json`을 export한다.",
    "8. `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`을 실행한다.",
    "9. `npm run qa:part1:gates`, `npm run qa:part1:manual-proof`, `npm run qa:part1:completion-path`를 이어서 실행한다.",
    "",
    "이 workbench는 실제 증거를 만들지 않는다. 사람이 입력한 증거를 importer가 검증할 수 있는 형태로 묶는다.",
    "",
  ].join("\n");
}

const [packet, comparison, template] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json"),
]);

const workbench = buildWorkbench(packet, comparison, template);

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(workbench, null, 2)}\n`, "utf8");
await writeFile(htmlOutput, html(workbench), "utf8");
await writeFile(mdOutput, markdown(workbench), "utf8");

console.log(JSON.stringify({
  schema: workbench.schema,
  lines: workbench.lines.length,
  runtime_ready: workbench.summary.runtime_ready,
  chatterbox_ready: workbench.summary.chatterbox_ready,
  html: path.relative(root, htmlOutput),
  json: path.relative(root, jsonOutput),
  markdown: path.relative(root, mdOutput),
  public_go_allowed: workbench.public_go_allowed,
}, null, 2));
