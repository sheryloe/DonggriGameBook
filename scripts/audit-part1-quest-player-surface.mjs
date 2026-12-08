import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const read = (relative) => readFileSync(resolve(ROOT, relative), "utf8");
const parse = (relative) => JSON.parse(read(relative));
const sha = (value) => createHash("sha256").update(value).digest("hex");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const EXPECTED_TAGS = { survival: 5, rescue: 4, evidence: 5, route: 8, supply: 5 };
const EXPECTED_FAILURE = { mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 };
// 2026-10-03: CH06-CH20 restored after the AGY overwrite (CH20 content-equal, not byte-equal); same value as
// docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json re-derived that day.
const EXPECTED_P2_P4 = "bf1fc97eb01adaa7c76a83c068c4f3289c985416ef1ff1f797bd3cb39613b264";

const base = {
  authority: parse("private/content/data/part1.quest-player-surface-authority.json"),
  ledger: parse("private/content/data/part1.quest-arc-ledger.json"),
  source: Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)])),
  runtime: parse("public/runtime-content/game-content-pack.json"),
  journal: read("apps/part1/src/components/QuestJournal.tsx"),
  model: read("apps/part1/src/utils/questJournalModel.ts"),
};

function audit(input) {
  const failures = [];
  const rows = input.authority.quests ?? [];
  const ledgerById = new Map(input.ledger.quests.map((row) => [row.quest_id, row]));
  const authorityById = new Map(rows.map((row) => [row.quest_id, row]));
  if (rows.length !== 27 || authorityById.size !== 27) failures.push(`authority_inventory:${rows.length}:${authorityById.size}`);
  let objectiveLinks = 0;
  for (const chapterId of CHAPTER_IDS) {
    const source = input.source[chapterId];
    const runtime = input.runtime.chapters[chapterId];
    const sourceIds = source.quest_tracks.map((quest) => quest.quest_track_id);
    const runtimeIds = runtime.quest_tracks.map((quest) => quest.quest_track_id);
    if (JSON.stringify(sourceIds) !== JSON.stringify(runtimeIds)) failures.push(`${chapterId}:source_runtime_order`);
    const objectives = new Map(source.objectives.map((objective) => [objective.objective_id, objective]));
    for (const [index, quest] of source.quest_tracks.entries()) {
      const row = authorityById.get(quest.quest_track_id);
      const ledger = ledgerById.get(quest.quest_track_id);
      const runtimeQuest = runtime.quest_tracks[index];
      if (!row || !ledger) { failures.push(`${quest.quest_track_id}:authority_or_ledger_missing`); continue; }
      objectiveLinks += row.objective_ids.length;
      if (!Object.hasOwn(EXPECTED_TAGS, row.primary_tag)) failures.push(`${quest.quest_track_id}:invalid_tag:${row.primary_tag}`);
      if (row.tag_label !== input.authority.tag_labels[row.primary_tag]) failures.push(`${quest.quest_track_id}:tag_label_drift`);
      if (JSON.stringify(row.objective_ids) !== JSON.stringify(quest.objective_ids ?? [])) failures.push(`${quest.quest_track_id}:objective_order_drift`);
      for (const objectiveId of row.objective_ids) {
        const objective = objectives.get(objectiveId);
        if (!objective || !String(objective.text ?? "").trim()) failures.push(`${quest.quest_track_id}:objective_copy_missing:${objectiveId}`);
      }
      if (row.failure_policy !== ledger.failure_policy) failures.push(`${quest.quest_track_id}:failure_policy_drift`);
      if (!String(row.payoff_text ?? "").trim() || row.payoff_text !== ledger.payoff?.summary) failures.push(`${quest.quest_track_id}:payoff_drift`);
      if (JSON.stringify(row.payoff_witness_refs) !== JSON.stringify(ledger.payoff?.witness_refs)) failures.push(`${quest.quest_track_id}:payoff_witness_drift`);
      const expectedSurface = { primary_tag: row.primary_tag, failure_policy: row.failure_policy, payoff_text: row.payoff_text, payoff_witness_refs: row.payoff_witness_refs };
      if (JSON.stringify(quest.player_surface) !== JSON.stringify(expectedSurface)) failures.push(`${quest.quest_track_id}:source_surface_drift`);
      if (JSON.stringify(runtimeQuest.player_surface) !== JSON.stringify(expectedSurface)) failures.push(`${quest.quest_track_id}:runtime_surface_drift`);
    }
  }
  const tagCounts = Object.fromEntries(Object.keys(EXPECTED_TAGS).map((tag) => [tag, rows.filter((row) => row.primary_tag === tag).length]));
  const failureCounts = Object.fromEntries(Object.keys(EXPECTED_FAILURE).map((policy) => [policy, rows.filter((row) => row.failure_policy === policy).length]));
  if (JSON.stringify(tagCounts) !== JSON.stringify(EXPECTED_TAGS)) failures.push(`tag_counts:${JSON.stringify(tagCounts)}`);
  if (JSON.stringify(failureCounts) !== JSON.stringify(EXPECTED_FAILURE)) failures.push(`failure_counts:${JSON.stringify(failureCounts)}`);
  if (objectiveLinks !== 39) failures.push(`objective_links:${objectiveLinks}`);
  for (const marker of ["QUEST_TAG_LABELS", "getCompactQuestJournalEntries", "objectives.map", "failureText", "payoffText", "미확인 의뢰", "전체 의뢰", "aria-expanded"]) if (!input.journal.includes(marker)) failures.push(`journal_marker_missing:${marker}`);
  for (const marker of ["maxSideQuests = 2", "entry.status !== \"locked\"", "shortestNodeDistance", "sourceIndex"]) if (!input.model.includes(marker)) failures.push(`model_marker_missing:${marker}`);
  const p24 = [];
  for (let number = 6; number <= 20; number += 1) {
    const relative = `private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`;
    const bytes = read(relative);
    p24.push(`${relative}:${sha(bytes)}`);
  }
  if (sha(p24.join("\n")) !== EXPECTED_P2_P4) failures.push(`p2_p4_fingerprint_drift:${sha(p24.join("\n"))}`);
  return { failures, quests: rows.length, objectiveLinks, tagCounts, failureCounts, p2p4: sha(p24.join("\n")) };
}

const input = structuredClone(base);
if (process.argv.includes("--self-test-missing-row")) input.authority.quests.pop();
if (process.argv.includes("--self-test-invalid-tag")) input.authority.quests[0].primary_tag = "combat";
if (process.argv.includes("--self-test-missing-payoff")) input.authority.quests[0].payoff_text = "";
if (process.argv.includes("--self-test-objective-copy")) input.source.CH01.objectives.find((objective) => objective.objective_id === input.authority.quests[0].objective_ids[0]).text = "";
if (process.argv.includes("--self-test-runtime-drift")) input.runtime.chapters.CH01.quest_tracks[0].player_surface.primary_tag = "route";
if (process.argv.includes("--self-test-locked-spoiler")) input.journal = input.journal.replace('locked ? "미확인 의뢰"', 'locked ? quest.title');
const report = audit(input);
const negative = process.argv.find((arg) => arg.startsWith("--self-test-"));
if (negative) {
  if (report.failures.length === 0) throw new Error(`negative_not_rejected:${negative}`);
  console.log(`[P1 quest player surface] PASS negative=${negative} failures=${report.failures.join("|")}`);
} else {
  console.log(JSON.stringify({ pass: report.failures.length === 0, ...report }, null, 2));
  if (report.failures.length > 0) process.exitCode = 1;
}
