import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const auditPath = path.join(root, "docs", "ops", "PART1_TTS_144_EVALUATION.json");
const outputPath = path.join(root, "apps", "part1", "part1-release-review.html");
const schemaPath = path.join(root, "docs", "ops", "PART1_RELEASE_REVIEW_RESULTS.example.json");
const audit = JSON.parse(fs.readFileSync(auditPath, "utf8"));

const lines = audit.items
  .filter((item) => item.priority === "P0")
  .slice(0, 20)
  .map((item, index) => ({
    no: index + 1,
    id: item.id,
    chapterId: item.chapter_id,
    eventId: item.event_id,
    title: `${item.chapter_id} / ${item.event_id}`,
    audio: `/${item.path.replace(/^public\//u, "").replace(/\\/gu, "/")}`,
    duration: item.duration_seconds,
  }));

const example = {
  schema: "donggrol.part1.release_review_results.v2",
  exported_at: null,
  listener: "",
  device_or_headphones: "",
  tts_candidate_decision: "waive_no_regeneration_needed",
  tts_reviews: lines.map((line) => ({
    no: line.no,
    id: line.id,
    total: null,
    acting: null,
    korean: null,
    scene: null,
    technical: null,
    runtime: null,
    note: "",
  })),
  mobile_review: {
    device_model: "",
    os_browser: "",
    viewport_width: null,
    first_three_minute_score: null,
    first_three_minute_notes: "",
    touch_response_notes: "",
    test_started_at: "",
    audio_unlock_observed_at: "",
    evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    evidence_asset_file: "",
    screenshot_sha256: "",
    video_sha256: "",
    audio_unlock_result: "",
    replay_fatigue_notes: "",
    public_test_decision: "pending",
  },
};

function esc(value) {
  return String(value ?? "")
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

const rows = lines
  .map(
    (line) => `
        <article class="review-card" data-line-id="${esc(line.id)}">
          <div class="review-meta">
            <span>${String(line.no).padStart(2, "0")}</span>
            <strong>${esc(line.title)}</strong>
            <em>${Number(line.duration ?? 0).toFixed(1)}초</em>
          </div>
          <audio controls preload="none" src="${esc(line.audio)}"></audio>
          <div class="score-grid">
            <label>총점 <input data-field="total" type="number" min="0" max="100" step="1" placeholder="/100"></label>
            <label>연기 <input data-field="acting" type="number" min="0" max="10" step="1" placeholder="/10"></label>
            <label>한국어 <input data-field="korean" type="number" min="0" max="10" step="1" placeholder="/10"></label>
            <label>장면감 <input data-field="scene" type="number" min="0" max="10" step="1" placeholder="/10"></label>
            <label>기술 <input data-field="technical" type="number" min="0" max="10" step="1" placeholder="/10"></label>
            <label>런타임 <input data-field="runtime" type="number" min="0" max="10" step="1" placeholder="/10"></label>
          </div>
          <textarea data-field="note" rows="2" placeholder="치명 결함, 재생성 후보, 통과 근거를 적습니다."></textarea>
        </article>`,
  )
  .join("\n");

const html = `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Part 1 공개 테스트 검수</title>
  <style>
    :root { color-scheme: dark; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: #050708; color: #f4efe5; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #050708; }
    main { width: min(1120px, calc(100vw - 28px)); margin: 0 auto; padding: 32px 0 72px; }
    h1 { margin: 0 0 12px; font-size: clamp(2.1rem, 8vw, 4.6rem); line-height: .95; letter-spacing: 0; }
    p { color: #b8c3c4; line-height: 1.65; }
    .panel, .review-card { border: 1px solid rgba(156,207,214,.24); background: rgba(5,7,8,.82); box-shadow: 0 20px 70px rgba(0,0,0,.38); border-radius: 8px; }
    .panel { padding: 20px; margin: 18px 0; }
    .summary, .score-grid, .mobile-grid { display: grid; gap: 10px; }
    .summary { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .score-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
    .mobile-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .summary div { padding: 14px; background: rgba(156,207,214,.08); border-radius: 6px; }
    .summary span, .review-meta span, label, .eyebrow { display: block; color: #9ccfd6; font-size: .72rem; font-weight: 800; text-transform: uppercase; }
    .summary strong { display: block; margin-top: 6px; font-size: 1.5rem; }
    .review-list { display: grid; gap: 14px; margin-top: 18px; }
    .review-card { padding: 16px; display: grid; gap: 12px; }
    .review-meta { display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; gap: 10px; align-items: center; }
    .review-meta strong { word-break: break-word; }
    .review-meta em { color: #e8c66b; font-style: normal; font-weight: 800; }
    audio, input, textarea, select { width: 100%; }
    input, textarea, select { border: 1px solid rgba(156,207,214,.25); background: rgba(255,255,255,.05); color: #f4efe5; min-height: 40px; padding: 8px; border-radius: 6px; }
    button { min-height: 48px; padding: 0 18px; border: 0; border-radius: 6px; background: #9ccfd6; color: #08262a; font-weight: 900; cursor: pointer; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 16px; }
    .full { grid-column: 1 / -1; }
    pre { overflow: auto; white-space: pre-wrap; padding: 14px; background: rgba(0,0,0,.42); border: 1px solid rgba(255,255,255,.1); border-radius: 6px; }
    @media (max-width: 720px) { .summary, .score-grid, .mobile-grid { grid-template-columns: 1fr; } main { width: min(100vw - 24px, 100%); padding-top: 24px; } }
  </style>
</head>
<body>
  <main>
    <p class="eyebrow">Part 1 공개 테스트 검수</p>
    <h1>공개 테스트 직전 검수</h1>
    <p>20개 TTS 표본을 실제로 듣고, 실제 모바일 390px 안팎에서 첫 3분 체감과 오디오 unlock을 기록하는 수동 검수 화면입니다. 자동 점수가 높아도 이 증거가 없으면 공개 테스트 GO로 선언하지 않습니다.</p>

    <section class="panel">
      <div class="summary">
        <div><span>채점</span><strong id="scored">0/20</strong></div>
        <div><span>평균</span><strong id="average">-</strong></div>
        <div><span>치명 결함</span><strong id="critical">0</strong></div>
        <div><span>게이트</span><strong id="gate">대기</strong></div>
      </div>
      <div class="actions">
        <button id="saveLocal" type="button">임시 저장</button>
        <button id="exportJson" type="button">결과 파일 저장</button>
        <button id="copyJson" type="button">결과 복사</button>
      </div>
    </section>

    <section class="panel">
      <p class="eyebrow">검수자</p>
      <div class="mobile-grid">
        <label>청취자 <input id="listener" placeholder="이름 또는 닉네임"></label>
        <label>기기 / 헤드폰 <input id="device_or_headphones" placeholder="스피커, 헤드폰, 실제 기기"></label>
        <label class="full">TTS 재생성 판단
          <select id="tts_candidate_decision">
            <option value="waive_no_regeneration_needed">재생성 불필요</option>
            <option value="select_candidates">재생성 후보 선정</option>
          </select>
        </label>
      </div>
    </section>

    <section class="review-list">${rows}
    </section>

    <section class="panel">
      <p class="eyebrow">실제 모바일 첫 3분</p>
      <div class="mobile-grid">
        <label>기기 모델 <input id="device_model" placeholder="Galaxy / iPhone / etc."></label>
        <label>OS / 브라우저 <input id="os_browser" placeholder="Android Chrome / iOS Safari"></label>
        <label>뷰포트 폭 <input id="viewport_width" type="number" min="320" max="820" placeholder="390"></label>
        <label>첫 3분 체감 점수 <input id="first_three_minute_score" type="number" min="0" max="100" placeholder="/100"></label>
        <label class="full">첫 3분 메모 <textarea id="first_three_minute_notes" rows="3"></textarea></label>
        <label class="full">터치/스크롤 반응 <textarea id="touch_response_notes" rows="2"></textarea></label>
        <label>테스트 시작 시각 <input id="test_started_at" type="datetime-local"></label>
        <label>오디오 unlock 확인 시각 <input id="audio_unlock_observed_at" type="datetime-local"></label>
        <label class="full">증거 asset manifest <input id="evidence_asset_manifest" value="docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json"></label>
        <label class="full">증거 파일 경로 <input id="evidence_asset_file" placeholder="docs/ops/manual-evidence-assets/..."></label>
        <label class="full">screenshot SHA-256 <input id="screenshot_sha256" placeholder="64-char sha256"></label>
        <label class="full">video SHA-256 <input id="video_sha256" placeholder="64-char sha256"></label>
        <label>오디오 잠금 해제 <input id="audio_unlock_result" placeholder="pass"></label>
        <label>반복 피로감 <input id="replay_fatigue_notes" placeholder="없음 / 약함 / 심함"></label>
        <label class="full">공개 테스트 판단
          <select id="public_test_decision">
            <option value="pending">보류</option>
            <option value="go">GO</option>
            <option value="no-go">NO-GO</option>
          </select>
        </label>
      </div>
    </section>

    <section class="panel">
      <p class="eyebrow">내보내기 미리보기</p>
      <pre id="preview"></pre>
    </section>
  </main>
  <script>
    const lines = ${JSON.stringify(lines)};
    const storageKey = "donggrol-part1-release-review-v2";
    const numberOrNull = (value) => String(value).trim() === "" ? null : Number(value);
    const criticalPattern = /critical|fatal|fail|regenerate|치명|실패|재생성/i;
    function value(id) {
      return document.querySelector("#" + id).value.trim();
    }
    function collect() {
      const tts_reviews = lines.map((line) => {
        const card = document.querySelector('[data-line-id="' + line.id + '"]');
        const get = (field) => card.querySelector('[data-field="' + field + '"]').value.trim();
        return { no: line.no, id: line.id, total: numberOrNull(get("total")), acting: numberOrNull(get("acting")), korean: numberOrNull(get("korean")), scene: numberOrNull(get("scene")), technical: numberOrNull(get("technical")), runtime: numberOrNull(get("runtime")), note: get("note") };
      });
      return { schema: "donggrol.part1.release_review_results.v2", exported_at: new Date().toISOString(), listener: value("listener"), device_or_headphones: value("device_or_headphones"), tts_candidate_decision: value("tts_candidate_decision"), tts_reviews, mobile_review: { device_model: value("device_model"), os_browser: value("os_browser"), viewport_width: numberOrNull(value("viewport_width")), first_three_minute_score: numberOrNull(value("first_three_minute_score")), first_three_minute_notes: value("first_three_minute_notes"), touch_response_notes: value("touch_response_notes"), test_started_at: value("test_started_at"), audio_unlock_observed_at: value("audio_unlock_observed_at"), evidence_asset_manifest: value("evidence_asset_manifest"), evidence_asset_file: value("evidence_asset_file"), screenshot_sha256: value("screenshot_sha256"), video_sha256: value("video_sha256"), audio_unlock_result: value("audio_unlock_result"), replay_fatigue_notes: value("replay_fatigue_notes"), public_test_decision: value("public_test_decision") } };
    }
    function paint() {
      const data = collect();
      const scored = data.tts_reviews.filter((row) => row.total !== null && Number.isFinite(row.total));
      const total = scored.reduce((sum, row) => sum + Number(row.total), 0);
      const average = scored.length ? total / scored.length : null;
      const critical = data.tts_reviews.filter((row) => criticalPattern.test(row.note)).length;
      document.querySelector("#scored").textContent = scored.length + "/20";
      document.querySelector("#average").textContent = average === null ? "-" : average.toFixed(1);
      document.querySelector("#critical").textContent = String(critical);
      document.querySelector("#gate").textContent = scored.length === 20 && average >= 90 && critical === 0 ? "청취 통과" : "대기";
      document.querySelector("#preview").textContent = JSON.stringify(data, null, 2);
    }
    function hydrate(data) {
      if (!data) return;
      for (const id of ["listener","device_or_headphones","tts_candidate_decision","device_model","os_browser","viewport_width","first_three_minute_score","first_three_minute_notes","touch_response_notes","test_started_at","audio_unlock_observed_at","evidence_asset_manifest","evidence_asset_file","screenshot_sha256","video_sha256","audio_unlock_result","replay_fatigue_notes","public_test_decision"]) {
        const el = document.querySelector("#" + id);
        if (!el) continue;
        if (id in data) el.value = data[id] ?? "";
        if (data.mobile_review && id in data.mobile_review) el.value = data.mobile_review[id] ?? "";
      }
      for (const row of data.tts_reviews ?? []) {
        const card = document.querySelector('[data-line-id="' + row.id + '"]');
        if (!card) continue;
        for (const field of ["total","acting","korean","scene","technical","runtime","note"]) {
          const el = card.querySelector('[data-field="' + field + '"]');
          if (el) el.value = row[field] ?? "";
        }
      }
      paint();
    }
    document.addEventListener("input", paint);
    document.querySelector("#saveLocal").addEventListener("click", () => { localStorage.setItem(storageKey, JSON.stringify(collect())); paint(); });
    document.querySelector("#exportJson").addEventListener("click", () => { const blob = new Blob([JSON.stringify(collect(), null, 2) + "\\n"], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "PART1_RELEASE_REVIEW_RESULTS.json"; a.click(); URL.revokeObjectURL(a.href); });
    document.querySelector("#copyJson").addEventListener("click", async () => { await navigator.clipboard.writeText(JSON.stringify(collect(), null, 2)); });
    hydrate(JSON.parse(localStorage.getItem(storageKey) || "null"));
    paint();
  </script>
</body>
</html>`;

fs.writeFileSync(outputPath, html, "utf8");
fs.writeFileSync(schemaPath, `${JSON.stringify(example, null, 2)}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      lines: lines.length,
      output: "apps/part1/part1-release-review.html",
      example: "docs/ops/PART1_RELEASE_REVIEW_RESULTS.example.json",
    },
    null,
    2,
  ),
);
