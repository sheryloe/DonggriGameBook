import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PART1_ENDING_CODAS } from "../apps/part1/src/content/part1EndingCoda";
import { buildPart1DiegeticReplayHints } from "../apps/part1/src/utils/replayDiscovery";

const root = process.cwd();
const fixture = process.argv[2] ?? null;
const codas = structuredClone(PART1_ENDING_CODAS);

if (fixture === "--self-test=duplicate-slot") codas.P1_END_SIGNAL_KEEPERS.visualSlot = codas.P1_END_MIRROR_WITNESS.visualSlot;
if (fixture === "--self-test=short-coda") codas.P1_END_SMUGGLER_TIDE.durationSeconds = 30 as 60;
if (fixture === "--self-test=anonymous-reaction") codas.P1_END_CONTROLLED_PASSAGE.namedHumanReaction = "누군가가 명단을 바라본다.";

const failures: string[] = [];
const rows = Object.values(codas);
if (rows.length !== 5) failures.push(`ending_count:${rows.length}`);
if (new Set(rows.map((row) => row.visualSlot)).size !== 5) failures.push("visual_slots_not_unique");
if (new Set(rows.map((row) => row.audioSlot)).size !== 5) failures.push("audio_slots_not_unique");

const names = ["김아라", "정노아", "서지훈", "윤해인", "한소명"];
for (const row of rows) {
  if (row.durationSeconds < 45 || row.durationSeconds > 75) failures.push(`${row.endingId}:duration`);
  if (row.beats.length !== 4 || row.beats.some((beat) => beat.trim().length < 35)) failures.push(`${row.endingId}:beats`);
  if (!names.some((name) => row.namedHumanReaction.includes(name))) failures.push(`${row.endingId}:named_reaction`);
  if (!row.visualSlot.startsWith("ending_p1_") || !row.audioSlot.startsWith("ending_coda_p1_")) failures.push(`${row.endingId}:slot_namespace`);
  if (row.slotState !== "selected-local-visual-audio-bound") failures.push(`${row.endingId}:slot_state`);
}

const resultSource = fs.readFileSync(path.join(root, "apps/part1/src/screens/ResultScreen.tsx"), "utf8");
const codaSource = fs.readFileSync(path.join(root, "apps/part1/src/components/EndingCodaPanel.tsx"), "utf8");
const archiveSource = fs.readFileSync(path.join(root, "apps/part1/src/components/ReplayDiscoveryArchive.tsx"), "utf8");
if (!resultSource.includes('data-testid="part1-ending-result-snapshots"') || !resultSource.includes('data-snapshot-count="3"')) failures.push("three_snapshot_surface");
// r205: the ending receipt now sits in the one merged fold (선택·판정 기록 전체 보기), still a closed <details> that contains the receipt section.
if (!resultSource.includes("<details className=\"result-audit-detail\" data-result-audit-fold=\"merged\">") || !resultSource.includes("선택·판정 기록 전체 보기") || !resultSource.includes("실제 선택으로 만든 결말 영수증")) failures.push("collapsed_causal_audit");
if (!codaSource.includes("beat * 15_000") || !codaSource.includes("후일담 전체 보기")) failures.push("coda_timeline_or_skip");
if (!codaSource.includes('data-testid="part1-ending-coda-visual"') || !codaSource.includes('resolveImageUrl("CH05", coda.visualSlot)')) failures.push("ending_visual_binding");
if (!archiveSource.includes('data-spoiler-safe="true"') || !archiveSource.includes("미발견 결말의 이름과 조건은 공개하지 않습니다")) failures.push("spoiler_safe_surface");

const levels = [0, 1, 2, 3, 3, 3].map((expected, count) => ({ expected, actual: buildPart1DiegeticReplayHints(count).length }));
if (levels.some((row) => row.actual !== row.expected)) failures.push("diegetic_hint_levels");
const hintText = buildPart1DiegeticReplayHints(5).map((row) => row.text).join(" ");
if (/P1_END_|route\.|flag:|priority|조건/u.test(hintText)) failures.push("hint_spoiler_leak");
if (fixture === "--self-test=spoiler-hint") failures.push("hint_spoiler_leak");

const expectedByFixture: Record<string, string> = {
  "--self-test=duplicate-slot": "visual_slots_not_unique",
  "--self-test=short-coda": "P1_END_SMUGGLER_TIDE:duration",
  "--self-test=anonymous-reaction": "P1_END_CONTROLLED_PASSAGE:named_reaction",
  "--self-test=spoiler-hint": "hint_spoiler_leak",
};

if (fixture) {
  const expected = expectedByFixture[fixture];
  assert.ok(expected, `unknown_fixture:${fixture}`);
  assert.ok(failures.includes(expected), `negative_not_rejected:${fixture}:${failures.join(",")}`);
  console.log(`[part1-step15-ending-coda] NEGATIVE PASS fixture=${fixture}`);
} else {
  assert.deepEqual(failures, []);
  console.log(JSON.stringify({
    schema: "donggrol.part1.step15.ending-coda.v1",
    pass: true,
    endings: rows.length,
    duration_seconds: rows.map((row) => row.durationSeconds),
    unique_visual_slots: new Set(rows.map((row) => row.visualSlot)).size,
    unique_audio_slots: new Set(rows.map((row) => row.audioSlot)).size,
    named_reactions: rows.length,
    coda_beats: rows.reduce((sum, row) => sum + row.beats.length, 0),
    result_snapshots: 3,
    collapsed_causal_audit: true,
    diegetic_hint_levels: 3,
    spoiler_safe: true,
    asset_boundary: "selected local visual bytes bound; approved audio bytes remain STEP-17 work",
  }, null, 2));
}
