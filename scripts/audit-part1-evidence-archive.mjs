import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const authority = JSON.parse(fs.readFileSync(path.join(ROOT, "private/content/data/part1.evidence-archive-authority.json"), "utf8"));
const runtime = JSON.parse(fs.readFileSync(path.join(ROOT, "public/runtime-content/game-content-pack.json"), "utf8"));
const utilityText = fs.readFileSync(path.join(ROOT, "apps/part1/src/utils/evidenceArchive.ts"), "utf8");
const storeText = fs.readFileSync(path.join(ROOT, "apps/part1/src/store/gameStore.ts"), "utf8");
const runnerText = fs.readFileSync(path.join(ROOT, "apps/part1/src/engine/eventRunner.ts"), "utf8");
const modalText = fs.readFileSync(path.join(ROOT, "apps/part1/src/components/InventoryModal.tsx"), "utf8");

const clone = (value) => JSON.parse(JSON.stringify(value));

function inspect(candidate) {
  const issues = [];
  const entries = candidate.entries ?? [];
  const ids = entries.map((entry) => entry.item_id);
  if (entries.length !== 12 || new Set(ids).size !== 12) issues.push("archive_exact_12");
  const archiveOnly = entries.filter((entry) => (entry.objective_ids ?? []).length === 0).map((entry) => entry.item_id).sort();
  if (entries.reduce((sum, entry) => sum + (entry.objective_ids?.length ?? 0), 0) !== 9) issues.push("objective_exact_9");
  if (JSON.stringify(archiveOnly) !== JSON.stringify(["itm_counterfeit_quarantine_pass", "itm_data_key_fragment", "itm_news_opening_tape"])) issues.push("archive_only_exact_3");
  for (const entry of entries) {
    if (!runtime.items?.[entry.item_id]) issues.push(`missing_item:${entry.item_id}`);
    if (!utilityText.includes(`"${entry.item_id}"`)) issues.push(`utility_sync:${entry.item_id}`);
    for (const source of entry.sources ?? []) {
      const chapter = runtime.chapters?.[source.chapter_id];
      const event = chapter?.events?.find((row) => row.event_id === source.event_id);
      if (!event) { issues.push(`missing_event:${entry.item_id}`); continue; }
      if (source.effect_path === "choice.effects") {
        const choice = event.choices?.find((row) => row.choice_id === source.choice_id);
        if (!choice?.effects?.some((effect) => effect.op === "grant_item" && effect.target.replace(/^item:/u, "") === entry.item_id)) issues.push(`choice_source_drift:${entry.item_id}:${source.choice_id}`);
      } else if (source.effect_path === "combat.victory_effects") {
        if (source.choice_id !== null || !event.combat?.victory_effects?.some((effect) => effect.op === "grant_item" && effect.target.replace(/^item:/u, "") === entry.item_id)) issues.push(`victory_source_drift:${entry.item_id}`);
      } else issues.push(`invalid_effect_path:${entry.item_id}`);
    }
    for (const objectiveId of entry.objective_ids ?? []) {
      const chapterId = entry.sources?.[0]?.chapter_id;
      const objective = runtime.chapters?.[chapterId]?.objectives?.find((row) => row.objective_id === objectiveId);
      if (!objective?.complete_when?.some((condition) => condition.includes(`item:${entry.item_id}>=1`))) issues.push(`objective_drift:${entry.item_id}:${objectiveId}`);
    }
    for (const questId of entry.quest_track_ids ?? []) {
      const chapterId = entry.sources?.[0]?.chapter_id;
      if (!runtime.chapters?.[chapterId]?.quest_tracks?.some((row) => row.quest_track_id === questId)) issues.push(`quest_drift:${entry.item_id}:${questId}`);
    }
  }
  for (const token of ["evidenceArchive: {}", "migrateHeldEvidenceArchive(saved.inventory", "normalizeEvidenceArchive(saved.evidenceArchive)", "evidenceArchive: state.evidenceArchive"]) if (!storeText.includes(token)) issues.push(`store_contract:${token}`);
  if (!/version:\s*8/u.test(storeText)) issues.push("store_contract:persist_v8");
  if (!storeText.includes("version >= 4 ? receiptMigrated") || !storeText.includes("version >= 5 ? archiveMigrated") || !storeText.includes("version >= 6 ? safehouseMigrated") || !storeText.includes("version >= 7 ? choiceMigrated") || !storeText.includes("if (version >= 8) return equipmentMigrated")) issues.push("store_contract:layered_v4_archive_v5_rest_v6_receipt_v7_equipment_v8_travel_migration");
  for (const token of ["recordEvidenceAcquisition", "choice.effects", "combat.victory_effects"]) if (!runnerText.includes(token)) issues.push(`runner_contract:${token}`);
  if (!modalText.includes("회수 기록") || modalText.includes("/12")) issues.push("undiscovered_ui_spoiler");
  if (JSON.stringify(runtime.chapters).includes("evidenceArchive")) issues.push("archive_satisfies_content_condition");
  return issues;
}

const modes = process.argv.slice(2);
if (modes.length > 1 || (modes[0] && !["--self-test-missing", "--self-test-source", "--self-test-objective", "--self-test-spoiler"].includes(modes[0]))) throw new Error(`unknown_argument:${modes.join(",")}`);
const candidate = clone(authority);
if (modes[0] === "--self-test-missing") candidate.entries.pop();
if (modes[0] === "--self-test-source") candidate.entries[0].sources[0].choice_id = "not_a_choice";
if (modes[0] === "--self-test-objective") candidate.entries[0].objective_ids = [];
if (modes[0] === "--self-test-spoiler") candidate.entries.push(clone(candidate.entries[0]));
const issues = inspect(candidate);
const negative = Boolean(modes[0]);
const pass = negative ? issues.length > 0 : issues.length === 0;
console.log(JSON.stringify({ schema: "donggrol.p1_evidence_archive_audit.v1", mode: modes[0] ?? "positive", pass, archive_count: candidate.entries.length, objective_links: candidate.entries.reduce((sum, entry) => sum + (entry.objective_ids?.length ?? 0), 0), issues }, null, 2));
if (!pass) process.exit(1);
