// r221 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): re-declare four protected authored previews in docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json.
// The audit (scripts/audit-part1-canon-lock.mjs) stays as strict as before: every protected choice must still hash to its accepted_preview_sha256 and the string projection must still match.
// This tool only moves the accepted hash of ch04_line_on, ch04_line_off, ch04_extract_run and ch05_ara_first to the current text and records, in `redeclarations`, the earlier accepted hash,
// the new one and the reason (a system-voice / raid / lower-floor wording that is not a recorded line). Nothing else in the manifest moves except the projection hash it must recompute.
//   node tools/p1-lanes/measure/redeclare_previews_r221.mjs [--write]
import crypto from "node:crypto";
import fs from "node:fs";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const MANIFEST = `${ROOT}/docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json`;
const APPROVAL = "USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING";
const write = process.argv.includes("--write");
const sha = (text) => crypto.createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");
const REASONS = {
  ch04_line_on: "「잠실 하층」 표기를 앱·다른 미리보기와 같은 「잠실 아래층」으로, 「긴장 1」을 「누적 부담 1」로 맞춤(효과 수치는 그대로)",
  ch04_line_off: "「잠실 하층」 표기를 앱·다른 미리보기와 같은 「잠실 아래층」으로 맞춤(효과 수치는 그대로)",
  ch04_extract_run: "게임에 없는 말 「다음 레이드」를 게임이 쓰는 「다음 교전」으로 맞춤(효과 수치는 그대로)",
  ch05_ara_first: "시스템 말투 「연민 점수 3, 생존 상태를 기록한다」를 사람 말 「연민 점수가 3 오른다. 김아라는 살아남는다」로, 「잠실 하층」을 「잠실 아래층」으로 맞춤(효과 수치는 그대로)",
};
const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const live = new Map();
for (let n = 1; n <= 5; n += 1) {
  const chapter = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch0${n}.json`, "utf8"));
  for (const event of chapter.events) for (const choice of event.choices ?? []) live.set(`${chapter.chapter_id}/${event.event_id}/${choice.choice_id}`, choice);
}
const rows = [];
for (const row of manifest.choices) {
  if (!(row.choice_id in REASONS)) continue;
  const choice = live.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`);
  if (!choice) throw new Error(`missing_choice:${row.choice_id}`);
  const now = sha(String(choice.preview ?? ""));
  rows.push({ choice_id: row.choice_id, status: row.status, previous_accepted_preview_sha256: row.accepted_preview_sha256, new_accepted_preview_sha256: now, historical_preview_sha256: row.historical_preview_sha256, reason: REASONS[row.choice_id] });
  row.accepted_preview_sha256 = now;
}
if (rows.length !== 4) throw new Error(`expected_4_rows:${rows.length}`);
manifest.accepted_string_projection_sha256 = sha(JSON.stringify(manifest.choices.map((row) => [row.chapter_id, row.event_id, row.choice_id, live.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`)?.preview])));
manifest.redeclarations = [...(manifest.redeclarations ?? []), {
  approval: APPROVAL,
  declared_on: "2026-11-27",
  decision: "user approved re-declaring the four frozen previews that carried a system-voice, raid or lower-floor wording (11-24 battle design + ending verdict, 11-27 go ahead); the audit keeps its strict hash check against the new accepted hashes",
  previous_accepted_string_projection_sha256: JSON.parse(fs.readFileSync(MANIFEST, "utf8")).accepted_string_projection_sha256,
  rows,
}];
console.log(JSON.stringify({ rows: rows.map((r) => ({ choice_id: r.choice_id, previous: r.previous_accepted_preview_sha256.slice(0, 12), next: r.new_accepted_preview_sha256.slice(0, 12) })), accepted_string_projection_sha256: manifest.accepted_string_projection_sha256 }, null, 2));
if (write) fs.writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
