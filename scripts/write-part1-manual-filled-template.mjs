import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const packetPath = path.join(outDir, "PART1_MANUAL_EVIDENCE_PACKET.json");
const comparisonPacketPath = path.join(outDir, "PART1_TTS_20LINE_COMPARISON_PACKET.json");
const challengePath = path.join(outDir, "PART1_MANUAL_SESSION_CHALLENGE.json");
const jsonOut = path.join(outDir, "PART1_MANUAL_EVIDENCE_FILLED.template.json");
const mdOut = path.join(outDir, "PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE.md");

const packet = JSON.parse((await readFile(packetPath, "utf8")).replace(/^\uFEFF/u, ""));
const comparisonPacket = JSON.parse((await readFile(comparisonPacketPath, "utf8")).replace(/^\uFEFF/u, ""));
const challenge = JSON.parse((await readFile(challengePath, "utf8")).replace(/^\uFEFF/u, ""));

const rows = (packet.tts_lines ?? []).map((line) => ({
  no: line.no,
  event_id: line.event_id,
  runtime_event_id: line.runtime_event_id,
  chapter_id: line.chapter_id,
  korean_label: line.korean_label,
  audio: line.browser_path,
  total: null,
  acting: null,
  korean: null,
  scene: null,
  technical: null,
  runtime: null,
  note: "",
}));

const template = {
  schema: "donggrol.part1.manual_evidence_export.v1",
  template_only: true,
  source_packet: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
  generated_at: packet.generated_at,
  source_fingerprint: packet.source_fingerprint ?? null,
  exported_at: "",
  tts: {
    rows: 20,
    scored_rows: 0,
    unscored_rows: 20,
    score_average: null,
    critical_defect_count: 0,
    pass: false,
    rows_detail: rows,
  },
  regeneration: {
    decision: "pending",
    decision_owner: "",
    notes: "",
    tts_comparison_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    comparison_packet_generated_at: comparisonPacket.generated_at,
    comparison_decided_rows: 0,
    keep_runtime_rows: [],
    promote_chatterbox_rows: [],
    regen_candidate_rows: [],
    waiver_rows: [],
  },
  manual_session_challenge: {
    challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    challenge_nonce: challenge.challenge_nonce,
    challenge_phrase: challenge.challenge_phrase,
    challenge_source_hash: challenge.challenge_source_hash,
    operator_ack: false,
    visible_in_screenshot_or_video: false,
    mobile_capture_note: "",
    asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    asset_proof_sidecar_required: true,
    asset_visible_text_transcript: "",
  },
  mobile: {
    device_model: "",
    os_browser: "",
    viewport_width: null,
    first_three_minute_score: null,
    test_started_at: "",
    audio_unlock_observed_at: "",
    first_three_minute_completed_at: "",
    screenshot_sha256: "",
    video_sha256: "",
    evidence_asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    evidence_asset_file: "",
    audio_unlock_result: "pending",
    public_test_decision: "pending",
    notes: "",
  },
  public_test_ready: false,
  import_command:
    "복사본을 docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json으로 저장한 뒤 npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  safety_note:
    "이 파일은 입력 템플릿이다. 실제 인간 청취 점수, 실제 모바일 오디오 증거, 증거 파일 SHA-256, 수동 증거 후 리뷰가 채워지기 전에는 공개 테스트 GO 증거가 아니다.",
};

function markdown() {
  return [
    "# Part 1 수동 증거 입력 템플릿",
    "",
    `- generated_at: ${new Date().toISOString()}`,
    `- source_packet_generated_at: ${packet.generated_at}`,
    `- tts_comparison_packet_generated_at: ${comparisonPacket.generated_at}`,
    `- manual_session_challenge_phrase: ${challenge.challenge_phrase}`,
    "- template_json: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json`",
    "- target_json: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`",
    "",
    "## 사용 순서",
    "",
    "1. 템플릿 JSON을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`으로 복사한다.",
    "2. 실제 증거 입력을 시작할 때 `template_only=false`로 바꾼다. `source_fingerprint` 값은 그대로 둔다. packet 또는 TTS lock을 다시 만들었다면 템플릿도 다시 생성한다.",
    "3. `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`을 열어 runtime 후보와 Chatterbox 후보를 비교 청취한다.",
    "4. 20개 TTS 행의 `acting`, `korean`, `scene`, `technical`, `runtime`, `total`, `note`를 실제 청취 결과로 채운다.",
    "5. 비교 결과 HTML에서 export한 JSON이 있으면 `npm run ops:part1:apply-tts-comparison -- --owner <이름>`로 병합한다.",
    "6. 20개 행 모두를 `keep_runtime_rows`, `promote_chatterbox_rows`, `regen_candidate_rows`, `waiver_rows` 중 하나에 넣고 `comparison_decided_rows=20`을 맞춘다.",
    "7. 재생성 후보가 있으면 `regeneration.decision=selected`, 후보가 없고 승인자가 면제하면 `regeneration.decision=waived`로 기록한다. 두 경우 모두 `decision_owner`와 `notes`가 필요하다.",
    "8. 실제 360-430px 모바일 또는 Toss-like WebView에서 첫 3분을 플레이하고 `device_model`, `os_browser`, `viewport_width`, `first_three_minute_score`, `test_started_at`, `audio_unlock_observed_at`, `first_three_minute_completed_at`, `audio_unlock_result`, `public_test_decision`, `notes`를 채운다.",
    "   `first_three_minute_completed_at`은 `test_started_at`보다 최소 180초 뒤여야 하며, `notes`에는 audio unlock, back/scroll/touch, viewport, BGM/TTS, screenshot/video hash 같은 실제 관찰을 구체적으로 적는다.",
    "9. screenshot/video 파일은 `docs/ops/manual-evidence-assets/` 아래에 두고 `npm run ops:part1:evidence-assets`로 manifest를 갱신한다. manifest 안의 파일 경로와 해시를 `evidence_asset_file`, `screenshot_sha256` 또는 `video_sha256`에 넣는다.",
    "10. 모든 MANUAL gate가 통과할 때만 `public_test_ready=true`로 바꾼다. 그 전에는 false를 유지한다.",
    "",
    "## Session Challenge",
    "",
    "- challenge_packet: `docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json`",
    `- current_phrase: \`${challenge.challenge_phrase}\``,
    "- `manual_session_challenge.operator_ack=true` after the operator starts the real physical session.",
    "- `manual_session_challenge.visible_in_screenshot_or_video=true` only when the phrase is visible in a screenshot or video asset.",
    "- `manual_session_challenge.mobile_capture_note` must include the exact phrase above.",
    "- The matching screenshot/video hash in `PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json` must have a proof sidecar transcript containing the same phrase.",
    "- Proof sidecar contract: `<asset>.proof.json` with `challenge_phrase_visible=true`, `operator_visual_ack=true`, and `visible_text_transcript` containing the current phrase.",
    "- The same phrase must also appear in `mobile.notes`; otherwise importer/doctor will reject public-ready evidence.",
    "",
    "## Import",
    "",
    "```powershell",
    "npm run ops:part1:manual-evidence-doctor",
    "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    "```",
    "",
    "이 템플릿 자체는 Public GO 증거가 아니다. 실제 증거가 채워지고 doctor가 `import_ready=true`를 보고한 뒤에만 import한다.",
    "",
  ].join("\n");
}

await mkdir(outDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(template, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      schema: template.schema,
      template_only: template.template_only,
      generated_at: template.generated_at,
      rows: template.tts.rows_detail.length,
      public_test_ready: template.public_test_ready,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);
