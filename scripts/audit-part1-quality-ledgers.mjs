import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportRoot = path.resolve(repoRoot, "../../storage/codex-control/reports/DonggrolGameBook/2026-08-15/p1-quality-ledgers");
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-quality-ledgers");
if (apply !== confirm) throw new Error("report writes require --apply --confirm-part1-quality-ledgers together");

const EXPECTED_SOURCE_FINGERPRINT = "74c218f7d2131e50347946fabea6e5497399e8ae3c29a41fac75c8f71e6d598e";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const chapters = [];
const sourceFiles = [];
for (let number = 1; number <= 5; number += 1) {
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  const sourcePath = path.join(repoRoot, "private/content/data/chapters", `ch${String(number).padStart(2, "0")}.json`);
  const raw = await readFile(sourcePath, "utf8");
  chapters.push({ chapterId, data: JSON.parse(raw) });
  sourceFiles.push({
    chapter_id: chapterId,
    path: path.relative(repoRoot, sourcePath).replaceAll("\\", "/"),
    bytes: Buffer.byteLength(raw),
    sha256: sha256(raw),
  });
}
const sourceFingerprint = sha256(sourceFiles.map((row) => `${row.path}\0${row.bytes}\0${row.sha256}`).join("\n"));
if (sourceFingerprint !== EXPECTED_SOURCE_FINGERPRINT) throw new Error(`source drift: ${sourceFingerprint}`);

const proseRows = [];
const actionableRows = [];
const excludedOutcomeRows = [];
const currentMovementRows = [];
const eventsByChapter = new Map();

function addProseRow(chapterId, event, fieldPath, text, block = null, lineIndex = null) {
  if (typeof text !== "string" || text.length === 0) return;
  const rowKey = `${chapterId}::${event.event_id}::${fieldPath}`;
  proseRows.push({
    row_id: `PROSE-${String(proseRows.length + 1).padStart(4, "0")}`,
    row_key: rowKey,
    chapter_id: chapterId,
    event_id: event.event_id,
    event_type: event.event_type,
    field_path: fieldPath,
    block_id: block?.block_id ?? null,
    block_kind: block?.kind ?? null,
    speaker_id: block?.speaker_id ?? null,
    speaker_label: block?.speaker_label ?? null,
    line_index_1based: lineIndex,
    text,
    text_sha256: sha256(text),
    review: { tense: null, viewpoint: null, knowledge: null, honorific: null, voice: null },
  });
}

const approachPatterns = {
  information: /(정찰|관찰|수색|단서|판단|증거|기록|로그|지도|확인)/u,
  social: /(교신|신뢰|협상|구조|설득|거래|지원|합류)/u,
  stealth: /(우회|거리 확보|숨기|교란|미끼|조용|은폐|잠입)/u,
  resource: /(보급|보존|물자|탄약|약품|연료|배터리|장비)/u,
  force: /(교전|강행|봉쇄|차단|버티|절단|공격|돌파|사격)/u,
};

for (const chapter of chapters) {
  const eventMap = new Map(chapter.data.events.map((event, index) => [event.event_id, { event, index }]));
  eventsByChapter.set(chapter.chapterId, eventMap);
  for (const event of chapter.data.events) {
    addProseRow(chapter.chapterId, event, "text.summary", event.text?.summary);
    (event.text?.body ?? []).forEach((text, index) => addProseRow(chapter.chapterId, event, `text.body[${index}]`, text, null, index + 1));
    addProseRow(chapter.chapterId, event, "text.carry_line", event.text?.carry_line);
    for (const block of event.text?.scene_blocks ?? []) {
      (block.lines ?? []).forEach((text, index) => addProseRow(
        chapter.chapterId,
        event,
        `text.scene_blocks[${block.block_id}].lines[${index}]`,
        text,
        block,
        index + 1,
      ));
    }
    for (const choice of event.choices ?? []) {
      const row = {
        chapter_id: chapter.chapterId,
        event_id: event.event_id,
        event_type: event.event_type,
        node_id: event.node_id ?? null,
        choice_id: choice.choice_id,
        label: choice.label,
        preview: choice.preview ?? "",
        intent_tags: choice.intent_tags ?? [],
        conditions: choice.conditions ?? [],
        effects: choice.effects ?? [],
        next_event_id: choice.next_event_id ?? event.next_event_id ?? null,
      };
      if (choice.label?.includes("확인하고 자리를 옮긴다")) {
        currentMovementRows.push({
          row_key: `${chapter.chapterId}::${event.event_id}::choices[${choice.choice_id}].label`,
          chapter_id: chapter.chapterId,
          event_id: event.event_id,
          choice_id: choice.choice_id,
          field_path: `choices[${choice.choice_id}].label`,
          current_text: choice.label,
          source_kind: "current-outcome-label-seed",
        });
      }
      if (event.event_type === "outcome") {
        excludedOutcomeRows.push(row);
        continue;
      }
      const evidenceText = JSON.stringify(row);
      const suggested = Object.entries(approachPatterns).filter(([, pattern]) => pattern.test(evidenceText)).map(([name]) => name);
      actionableRows.push({
        row_id: `ACTION-${String(actionableRows.length + 1).padStart(3, "0")}`,
        row_key: `${chapter.chapterId}::${event.event_id}::${choice.choice_id}`,
        ...row,
        suggested_approaches: suggested,
        primary_approach: null,
        secondary_approaches: [],
        reviewer_1: null,
        reviewer_2: null,
      });
    }
  }
}

for (const row of proseRows.filter((candidate) => candidate.text.includes("챙기고 자리를 떴다"))) {
  currentMovementRows.push({
    row_key: row.row_key,
    chapter_id: row.chapter_id,
    event_id: row.event_id,
    choice_id: null,
    field_path: row.field_path,
    current_text: row.text,
    source_kind: "current-prose-seed",
  });
}

const resolvedMovementRows = [
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP", "ch01_archive_skip_continue", "철수선 확인을 확인하고 자리를 옮긴다", "기록보관소 출구로 빠져나간다"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_CONTROL_BYPASS", "ch01_control_bypass_continue", "결과를 안고 움직인다", "우회로를 따라 중앙통제실을 벗어난다"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_TUNNEL_RUSH", "ch01_tunnel_rush_continue", "위협 위치 확인을 확인하고 자리를 옮긴다", "확인한 위협을 피해 터널 안쪽으로 이동한다"],
  ["CH01", "EV_CH01_DIRECTOR98_CH01_ARCHIVE_EMERGENCY", "ch01_archive_emergency_continue", "철수선 확인을 확인하고 자리를 옮긴다", "철수 표식을 따라 비상 통로로 이동한다"],
  ["CH01", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_SKIP", "ch01_writer_safe_skip_continue", "결과를 안고 움직인다", "구조 결과를 확인하고 다음 구역으로 향한다"],
  ["CH03", "EV_CH03_BLACKOUT_REPAIR_OUTCOME_CH03_BLACKOUT_BYPASS", "ch03_blackout_bypass_continue", "발전실에서 철수선 확인을 확인하고 자리를 옮긴다", "발전실의 철수선을 따라 이동한다"],
  ["CH03", "EV_CH03_GLASS_PREP_OUTCOME_CH03_PREP_RUSH", "ch03_prep_rush_continue", "옥상 송신정원에서 철수선 확인을 확인하고 자리를 옮긴다", "옥상 송신정원의 철수선을 따라 이동한다"],
  ["CH05", "EV_CH05_EXIT_PRESSURE_OUTCOME_CH05_EXIT_SMOKE", "ch05_exit_smoke_continue", "위협 위치 확인을 확인하고 자리를 옮긴다", "위협 위치를 피해 연기 밖으로 이동한다"],
].map(([chapterId, eventId, choiceId, before, after]) => {
  const choice = eventsByChapter.get(chapterId)?.get(eventId)?.event.choices?.find((candidate) => candidate.choice_id === choiceId);
  if (!choice || choice.label !== after) throw new Error(`resolved movement drift: ${choiceId}`);
  return {
    row_key: `${chapterId}::${eventId}::choices[${choiceId}].label`,
    chapter_id: chapterId,
    event_id: eventId,
    choice_id: choiceId,
    field_path: `choices[${choiceId}].label`,
    before_text: before,
    current_text: after,
    source_kind: "resolved-awaiting-signed-review",
  };
});

const movementRows = [...resolvedMovementRows, ...currentMovementRows]
  .sort((a, b) => a.row_key.localeCompare(b.row_key))
  .map((row, index) => ({
    row_id: `MOVE-${String(index + 1).padStart(3, "0")}`,
    ...row,
    current_text_sha256: sha256(row.current_text),
    scene_anchors: [],
    decision: null,
    reviewer_1: null,
    reviewer_2: null,
  }));

const strata = {
  context_arrival: (row) => ["briefing", "exploration"].includes(row.event_type),
  pressure_action: (row) => ["danger", "combat", "boss"].includes(row.event_type),
  human_voice: (row) => row.block_kind === "dialogue",
  consequence_transition: (row) => ["choice", "scene", "extraction", "outcome"].includes(row.event_type),
};
const textureRows = [];
for (const chapter of chapters) {
  const used = new Set();
  for (const [stratum, predicate] of Object.entries(strata)) {
    const selected = proseRows
      .filter((row) => row.chapter_id === chapter.chapterId && predicate(row) && !used.has(row.row_key))
      .sort((a, b) => sha256(`${sourceFingerprint}\0${a.row_key}`).localeCompare(sha256(`${sourceFingerprint}\0${b.row_key}`)))
      .slice(0, 5);
    if (selected.length !== 5) throw new Error(`texture stratum underflow: ${chapter.chapterId}/${stratum}`);
    for (const row of selected) {
      used.add(row.row_key);
      textureRows.push({
        sample_id: `TEXTURE-${String(textureRows.length + 1).padStart(3, "0")}`,
        chapter_id: row.chapter_id,
        stratum,
        row_key: row.row_key,
        event_id: row.event_id,
        text: row.text,
        text_sha256: row.text_sha256,
        chapter_specificity_score_reviewer_1: null,
        chapter_specificity_score_reviewer_2: null,
        scene_function_decision_reviewer_1: null,
        scene_function_decision_reviewer_2: null,
      });
    }
  }
  const distinctEvents = new Set(textureRows.filter((row) => row.chapter_id === chapter.chapterId).map((row) => row.event_id)).size;
  if (distinctEvents < 10) throw new Error(`texture sample has only ${distinctEvents} distinct events in ${chapter.chapterId}`);
}

const multiChoiceEvents = chapters.flatMap((chapter) => chapter.data.events.filter((event) => event.event_type !== "outcome" && (event.choices?.length ?? 0) >= 2).map((event) => `${chapter.chapterId}::${event.event_id}`));
const assertions = {
  prose_rows: proseRows.length,
  narration_rows: proseRows.filter((row) => row.field_path !== "text.carry_line" && row.block_kind !== "system" && row.block_kind !== "dialogue").length,
  carry_system_rows: proseRows.filter((row) => row.field_path === "text.carry_line" || row.block_kind === "system").length,
  dialogue_rows: proseRows.filter((row) => row.block_kind === "dialogue").length,
  movement_master_rows: movementRows.length,
  movement_current_seed_rows: currentMovementRows.length,
  movement_resolved_rows: resolvedMovementRows.length,
  texture_sample_rows: textureRows.length,
  actionable_choices: actionableRows.length,
  excluded_outcome_choices: excludedOutcomeRows.length,
  multi_choice_decision_events: multiChoiceEvents.length,
};
for (const [key, expected] of Object.entries({
  prose_rows: 1862,
  narration_rows: 1329,
  carry_system_rows: 423,
  dialogue_rows: 110,
  movement_master_rows: 89,
  movement_current_seed_rows: 81,
  movement_resolved_rows: 8,
  texture_sample_rows: 100,
  actionable_choices: 328,
  excluded_outcome_choices: 211,
  multi_choice_decision_events: 144,
})) {
  if (assertions[key] !== expected) throw new Error(`${key} drift: expected ${expected}, observed ${assertions[key]}`);
}

async function resolveGeneratedAt() {
  try {
    const existing = JSON.parse(await readFile(path.join(reportRoot, "manifest.json"), "utf8"));
    if (existing.source_fingerprint === sourceFingerprint && typeof existing.generated_at === "string") {
      return existing.generated_at;
    }
  } catch (error) {
    if (error?.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  return new Date().toISOString();
}

const generatedAt = await resolveGeneratedAt();
const reports = {
  "movement-exit-ledger.json": { schema: "donggrol.p1_movement_exit_ledger.v1", generated_at: generatedAt, source_fingerprint: sourceFingerprint, totals: assertions, rows: movementRows },
  "prose-population-ledger.json": { schema: "donggrol.p1_prose_population_ledger.v1", generated_at: generatedAt, source_fingerprint: sourceFingerprint, totals: assertions, rows: proseRows },
  "texture-sample-ledger.json": { schema: "donggrol.p1_texture_sample_ledger.v1", generated_at: generatedAt, source_fingerprint: sourceFingerprint, selection: "SHA256(source_fingerprint + NUL + row_key), ascending, five per stratum", totals: assertions, rows: textureRows },
  "approach-classification-ledger.json": { schema: "donggrol.p1_approach_classification_ledger.v1", generated_at: generatedAt, source_fingerprint: sourceFingerprint, allowed_primary: Object.keys(approachPatterns), totals: assertions, excluded_outcome_digest: sha256(excludedOutcomeRows.map((row) => `${row.chapter_id}\0${row.event_id}\0${row.choice_id}`).join("\n")), rows: actionableRows },
};
const rendered = Object.fromEntries(Object.entries(reports).map(([name, payload]) => [name, `${JSON.stringify(payload, null, 2)}\n`]));
const manifest = {
  schema: "donggrol.p1_quality_ledgers_manifest.v1",
  generated_at: generatedAt,
  mode: apply ? "apply" : "plan",
  source_fingerprint: sourceFingerprint,
  source_files: sourceFiles,
  assertions,
  outputs: Object.entries(rendered).map(([name, body]) => ({ name, bytes: Buffer.byteLength(body), sha256: sha256(body) })),
};
const manifestBody = `${JSON.stringify(manifest, null, 2)}\n`;

if (apply) {
  await mkdir(reportRoot, { recursive: true });
  for (const [name, body] of [...Object.entries(rendered), ["manifest.json", manifestBody]]) {
    const target = path.join(reportRoot, name);
    try {
      await readFile(target);
      throw new Error(`refusing to overwrite ${target}`);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    await writeFile(target, body, "utf8");
  }
}
console.log(JSON.stringify(manifest, null, 2));
