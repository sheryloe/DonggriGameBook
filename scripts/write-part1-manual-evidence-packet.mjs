import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const htmlOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.html");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_PACKET.md");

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

function koreanLabel(item) {
  const labels = {
    EV_CH01_BRIEFING: "CH01 브리핑",
    EV_CH01_BOSS_BROADCAST: "CH01 보스 방송",
    EV_CH01_EXTRACTION: "CH01 철수 소개",
    EV_CH01_EXTRACTION_PREP: "CH01 철수 준비",
    EV_CH02_ENTRY: "CH02 진입",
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
  return labels[item.runtime_event_id] ?? item.label ?? item.runtime_event_id;
}

function html(packet) {
  const rows = packet.tts_lines.map((item) => {
    const fileHref = `../../${item.relative_path.replaceAll("\\", "/")}`;
    return `
      <article class="line" data-line="${item.no}">
        <div class="line-head">
          <strong>${item.no}. ${escapeHtml(item.korean_label)}</strong>
          <span>${escapeHtml(item.chapter_id)} · ${escapeHtml(item.runtime_event_id)} · ${item.duration_seconds}s · ${item.avg_bitrate_kbps}kbps</span>
        </div>
        <audio controls preload="metadata" src="${escapeHtml(fileHref)}"></audio>
        <div class="score-grid">
          <label>총점 <input type="number" min="0" max="100" step="1" data-field="total" /></label>
          <label>연기 <input type="number" min="0" max="10" step="1" data-field="acting" /></label>
          <label>한국어 <input type="number" min="0" max="10" step="1" data-field="korean" /></label>
          <label>장면감 <input type="number" min="0" max="10" step="1" data-field="scene" /></label>
          <label>기술 품질 <input type="number" min="0" max="10" step="1" data-field="technical" /></label>
          <label>런타임 적합 <input type="number" min="0" max="10" step="1" data-field="runtime" /></label>
        </div>
        <textarea data-field="note" placeholder="문제, 재생성 후보, waiver 근거"></textarea>
        ${item.reason === "ready_with_bitrate_advisory" ? '<p class="advisory">청취 유의: 96kbps 미만 advisory. 기존 기술 floor는 통과.</p>' : ""}
      </article>`;
  }).join("\n");

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Part 1 수동 증거 패킷</title>
  <style>
    :root { color-scheme: dark; font-family: "Segoe UI", system-ui, sans-serif; background: #101214; color: #f3f5f7; }
    body { margin: 0; padding: 24px; }
    main { max-width: 1180px; margin: 0 auto; }
    h1, h2 { margin: 0 0 12px; letter-spacing: 0; }
    section { border-top: 1px solid #333941; padding: 22px 0; }
    .summary, .mobile-grid, .score-grid { display: grid; gap: 10px; }
    .summary { grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
    .summary div, .line, .mobile-card, .export-box { background: #181c20; border: 1px solid #303740; border-radius: 8px; padding: 14px; }
    .line { margin: 12px 0; }
    .line-head { display: flex; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 10px; }
    .line-head span { color: #b8c0ca; font-size: 13px; }
    audio { width: 100%; margin: 6px 0 12px; }
    .score-grid { grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); }
    label { display: grid; gap: 5px; color: #cdd4dc; font-size: 13px; }
    input, textarea, select, button { font: inherit; border-radius: 6px; border: 1px solid #3a434d; background: #0f1215; color: #f3f5f7; padding: 9px; }
    textarea { width: 100%; min-height: 58px; box-sizing: border-box; margin-top: 10px; resize: vertical; }
    .mobile-grid { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
    .mobile-card { display: grid; gap: 10px; }
    .advisory { color: #ffd166; margin: 8px 0 0; font-size: 13px; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; margin: 16px 0; }
    button { cursor: pointer; background: #2a6df4; border-color: #2a6df4; }
    button.secondary { background: #1b2026; border-color: #3a434d; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #0b0d10; border: 1px solid #303740; border-radius: 8px; padding: 14px; }
    .pass { color: #7ee787; }
    .hold { color: #ffd166; }
  </style>
</head>
<body>
<main>
  <h1>Part 1 수동 증거 패킷</h1>
  <p>이 파일은 실제 사람 청취와 실기기 모바일 확인을 구조화 JSON으로 남기기 위한 도구입니다. 자동 증거를 공개 테스트 GO 증거로 바꾸지 않으며, 입력 전에는 공개 테스트 GO를 선언하지 않습니다.</p>

  <section>
    <h2>현재 자동 증거</h2>
    <div class="summary">
      <div><strong>TTS 20-line</strong><br />${packet.tts_summary.pass}/${packet.tts_summary.total} 준비 통과 · ${packet.tts_summary.total_duration_minutes}분</div>
      <div><strong>CDP 모바일</strong><br />390px 통과 · unlock ${packet.mobile_cdp.audio.unlockSuccesses}/${packet.mobile_cdp.audio.unlockAttempts}</div>
      <div><strong>게이트</strong><br />자동 ${packet.gate_summary.auto_pass}/${packet.gate_summary.auto_total} 통과 · 수동 ${packet.gate_summary.manual_pass}/${packet.gate_summary.manual_total} 통과</div>
      <div><strong>판정</strong><br /><span class="hold">공개 테스트 GO 보류</span></div>
    </div>
  </section>

  <section>
    <h2>MANUAL-001 TTS 20-line 사람 청취</h2>
    <p>통과 기준: 20/20 입력, Total 평균 90 이상, critical/fatal/p0_fail/fail 메모 0건.</p>
    ${rows}
  </section>

  <section>
    <h2>MANUAL-002 재생성 후보 또는 waiver</h2>
    <div class="mobile-grid">
      <label>결정
        <select id="regenDecision">
          <option value="pending">pending</option>
          <option value="selected">재생성 후보 선정</option>
          <option value="waived">waiver</option>
        </select>
      </label>
      <label>결정권자 <input id="decisionOwner" placeholder="이름 또는 역할" /></label>
    </div>
    <textarea id="regenNotes" placeholder="재생성 후보 ID 목록 또는 waiver 근거"></textarea>
  </section>

  <section>
    <h2>MANUAL-003 실제 모바일 390px 첫 3분</h2>
    <div class="mobile-grid">
      <label>기기 모델 <input id="deviceModel" /></label>
      <label>OS / 브라우저 <input id="osBrowser" /></label>
      <label>화면 폭(px) <input id="viewportWidth" type="number" min="300" max="600" /></label>
      <label>첫 3분 점수(100) <input id="firstThreeScore" type="number" min="0" max="100" /></label>
      <label>실기기 테스트 시작 시각 <input id="mobileTestStartedAt" type="datetime-local" /></label>
      <label>Audio unlock 관찰 시각 <input id="audioUnlockObservedAt" type="datetime-local" /></label>
      <label>스크린샷 SHA-256 <input id="screenshotHash" placeholder="선택: 스크린샷 파일 해시" /></label>
      <label>영상 SHA-256 <input id="videoHash" placeholder="선택: 3분 플레이 영상 해시" /></label>
      <label>오디오 unlock
        <select id="audioUnlock">
          <option value="pending">대기</option>
          <option value="pass">통과</option>
          <option value="fail">실패</option>
        </select>
      </label>
      <label>최종 수동 판정
        <select id="manualDecision">
          <option value="pending">대기</option>
          <option value="go">공개 테스트 GO</option>
          <option value="no-go">공개 테스트 NO-GO</option>
        </select>
      </label>
    </div>
    <textarea id="mobileNotes" placeholder="터치 반응, 스크롤, 하단 UI 간섭, 반복 피로, 오디오 밸런스"></textarea>
  </section>

  <section>
    <h2>Export</h2>
    <div class="actions">
      <button id="build">JSON 만들기</button>
      <button id="copy" class="secondary">클립보드 복사</button>
      <button id="download" class="secondary">JSON 다운로드</button>
    </div>
    <div class="export-box">
      <pre id="output">아직 생성되지 않았습니다.</pre>
    </div>
  </section>
</main>
<script>
const packetMeta = ${JSON.stringify({
    schema: "donggrol.part1.manual_evidence_export.v1",
    source_packet: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    generated_at: packet.generated_at,
    source_fingerprint: packet.source_fingerprint,
    tts_threshold_average: 90,
    mobile_threshold_score: 90,
  })};

function lineData(article) {
  const entry = { no: Number(article.dataset.line) };
  article.querySelectorAll("[data-field]").forEach((input) => {
    const key = input.dataset.field;
    entry[key] = input.type === "number" ? (input.value === "" ? null : Number(input.value)) : input.value;
  });
  return entry;
}

function buildEvidence() {
  const ttsRows = Array.from(document.querySelectorAll(".line")).map(lineData);
  const scored = ttsRows.filter((row) => row.total !== null);
  const average = scored.length ? Number((scored.reduce((sum, row) => sum + row.total, 0) / scored.length).toFixed(2)) : null;
  const critical = ttsRows.filter((row) => /critical|fatal|p0_fail|fail|치명|실패/i.test(row.note || "")).length;
  const evidence = {
    ...packetMeta,
    exported_at: new Date().toISOString(),
    tts: {
      rows: ttsRows.length,
      scored_rows: scored.length,
      unscored_rows: ttsRows.length - scored.length,
      score_average: scored.length === ttsRows.length ? average : null,
      critical_defect_count: critical,
      pass: ttsRows.length === 20 && scored.length === 20 && average >= 90 && critical === 0,
      rows_detail: ttsRows,
    },
    regeneration: {
      decision: document.getElementById("regenDecision").value,
      decision_owner: document.getElementById("decisionOwner").value,
      notes: document.getElementById("regenNotes").value,
    },
    mobile: {
      device_model: document.getElementById("deviceModel").value,
      os_browser: document.getElementById("osBrowser").value,
      viewport_width: document.getElementById("viewportWidth").value === "" ? null : Number(document.getElementById("viewportWidth").value),
      first_three_minute_score: document.getElementById("firstThreeScore").value === "" ? null : Number(document.getElementById("firstThreeScore").value),
      test_started_at: document.getElementById("mobileTestStartedAt").value,
      audio_unlock_observed_at: document.getElementById("audioUnlockObservedAt").value,
      screenshot_sha256: document.getElementById("screenshotHash").value,
      video_sha256: document.getElementById("videoHash").value,
      audio_unlock_result: document.getElementById("audioUnlock").value,
      public_test_decision: document.getElementById("manualDecision").value,
      notes: document.getElementById("mobileNotes").value,
    },
  };
  evidence.public_test_ready =
    evidence.tts.pass &&
    (evidence.regeneration.decision === "selected" || evidence.regeneration.decision === "waived") &&
    evidence.mobile.viewport_width !== null &&
    evidence.mobile.viewport_width >= 360 &&
    evidence.mobile.viewport_width <= 430 &&
    evidence.mobile.first_three_minute_score >= 90 &&
    evidence.mobile.test_started_at !== "" &&
    evidence.mobile.audio_unlock_observed_at !== "" &&
    (evidence.mobile.screenshot_sha256 !== "" || evidence.mobile.video_sha256 !== "") &&
    evidence.mobile.audio_unlock_result === "pass" &&
    evidence.mobile.public_test_decision === "go";
  return evidence;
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
document.getElementById("download").addEventListener("click", () => {
  const evidence = render();
  const blob = new Blob([JSON.stringify(evidence, null, 2) + "\\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PART1_MANUAL_EVIDENCE_FILLED.json";
  a.click();
  URL.revokeObjectURL(url);
});
</script>
</body>
</html>`;
}

function markdown(packet) {
  const lockHash = packet.source_fingerprint?.tts_text_lock_sha256 ?? "unknown";
  const shortLockHash = lockHash === "unknown" ? lockHash : lockHash.slice(0, 12);
  return [
    "# Part 1 수동 증거 패킷",
    "",
    `- 생성 시각: ${packet.generated_at}`,
    `- HTML: \`docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html\``,
    `- TTS 준비도: ${packet.tts_summary.pass}/${packet.tts_summary.total} 통과, ${packet.tts_summary.total_duration_minutes}분`,
    `- CDP 모바일/audio: width ${packet.mobile_cdp.viewportWidth}, unlock ${packet.mobile_cdp.audio.unlockSuccesses}/${packet.mobile_cdp.audio.unlockAttempts}`,
    `- TTS 텍스트 잠금: ${shortLockHash}...`,
    `- Fingerprint: TTS lock ${packet.source_fingerprint?.tts_text_lock_generated_at ?? "unknown"}, TTS 20-line ${packet.source_fingerprint?.tts_20line_generated_at ?? "unknown"}, mobile CDP ${packet.source_fingerprint?.mobile_cdp_generated_at ?? "unknown"}`,
    "",
    "## 사용법",
    "",
    "1. `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html`을 브라우저에서 연다.",
    "2. `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`에서 runtime 음성과 Chatterbox 후보를 비교 청취한다.",
    "3. 20개 TTS를 실제로 듣고 점수를 입력한다.",
    "4. 실제 모바일 390px 근처 기기로 첫 3분을 플레이하고 모바일 섹션을 입력한다.",
    "5. JSON을 export한다.",
    "6. export JSON을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`로 둔다.",
    "7. `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`로 검증/반영한다.",
    "8. `npm run qa:part1:gates`와 `npm run qa:part1:goal`로 GO 여부를 다시 감사한다.",
    "",
    "이 패킷은 입력 도구다. 사람 청취와 실기기 확인 전에는 공개 테스트 GO 증거가 아니다.",
    "export JSON은 위 fingerprint와 현재 패킷이 일치해야 import된다. 패킷이나 TTS lock이 갱신되면 다시 export해야 한다.",
    "",
  ].join("\n");
}

const [ttsReadiness, mobileCdp, gateAudit, goalAudit, ttsTextLock] = await Promise.all([
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("docs/ops/PART1_TTS_TEXT_LOCK.json"),
]);

const gateSummary = {
  auto_total: gateAudit.gates.filter((item) => item.id.startsWith("AUTO-")).length,
  auto_pass: gateAudit.gates.filter((item) => item.id.startsWith("AUTO-") && item.status === "pass").length,
  manual_total: gateAudit.gates.filter((item) => item.id.startsWith("MANUAL-")).length,
  manual_pass: gateAudit.gates.filter((item) => item.id.startsWith("MANUAL-") && item.status === "pass").length,
};

const sourceFingerprint = {
  tts_text_lock_sha256: ttsTextLock.content_sha256 ?? null,
  tts_text_lock_generated_at: ttsTextLock.generated_at ?? null,
  tts_20line_generated_at: ttsReadiness.generated_at ?? null,
  mobile_cdp_generated_at: mobileCdp.generated_at ?? mobileCdp.generatedAt ?? null,
  public_gate_generated_at: gateAudit.generated_at ?? null,
  goal_audit_generated_at: goalAudit.generated_at ?? null,
};

const packet = {
  schema: "donggrol.part1.manual_evidence_packet.v1",
  generated_at: new Date().toISOString(),
  public_test_ready: false,
  goal_achieved: goalAudit.goal_achieved === true,
  preflight_sources: {
    tts_text_lock_generated_at: sourceFingerprint.tts_text_lock_generated_at,
    tts_text_lock_sha256: sourceFingerprint.tts_text_lock_sha256,
    tts_20line_generated_at: ttsReadiness.generated_at ?? null,
    mobile_cdp_generated_at: mobileCdp.generated_at ?? mobileCdp.generatedAt ?? null,
    public_gate_generated_at: gateAudit.generated_at ?? null,
    goal_audit_generated_at: goalAudit.generated_at ?? null,
  },
  source_fingerprint: sourceFingerprint,
  tts_summary: ttsReadiness.summary,
  mobile_cdp: {
    generated_at: mobileCdp.generated_at ?? mobileCdp.generatedAt ?? null,
    pass: mobileCdp.pass,
    viewportWidth: mobileCdp.viewportWidth,
    horizontalOverflow: mobileCdp.horizontalOverflow,
    textOverflowCount: mobileCdp.textOverflowCount,
    outOfBoundsCount: mobileCdp.outOfBoundsCount,
    lockedHintCount: mobileCdp.lockedHintCount,
    audio: mobileCdp.audio,
    finalScreen: mobileCdp.finalScreen,
  },
  gate_summary: gateSummary,
  tts_lines: ttsReadiness.items.map((item) => ({
    no: item.no,
    event_id: item.event_id,
    runtime_event_id: item.runtime_event_id,
    chapter_id: item.chapter_id,
    korean_label: koreanLabel(item),
    relative_path: item.relative_path,
    browser_path: item.browser_path,
    duration_seconds: item.duration_seconds,
    avg_bitrate_kbps: item.avg_bitrate_kbps,
    reason: item.reason,
  })),
  outputs: {
    html: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    json: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
    markdown: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md",
    tts_comparison: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(packet, null, 2)}\n`, "utf8");
await writeFile(htmlOutput, html(packet), "utf8");
await writeFile(mdOutput, markdown(packet), "utf8");

console.log(JSON.stringify({
  schema: packet.schema,
  generated_at: packet.generated_at,
  tts_lines: packet.tts_lines.length,
  auto_gates: `${gateSummary.auto_pass}/${gateSummary.auto_total}`,
  manual_gates: `${gateSummary.manual_pass}/${gateSummary.manual_total}`,
  html: path.relative(root, htmlOutput),
  json: path.relative(root, jsonOutput),
  markdown: path.relative(root, mdOutput),
}, null, 2));
