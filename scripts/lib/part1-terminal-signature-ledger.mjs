import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];

function hazardKind(effect) {
  const value = Number(effect?.value ?? 0);
  if (value <= 0) return null;
  if ((effect.op === "add_stat" && effect.target === "injury") || (effect.op === "sub_stat" && effect.target === "hp")) return "killed";
  if (effect.op === "add_stat" && (effect.target === "infection" || effect.target === "contamination")) return "turned";
  return null;
}

function effectRows(chapter, event, choiceId, sourceType, effects) {
  return (effects ?? []).flatMap((effect, effectIndex) => {
    const kind = hazardKind(effect);
    if (!kind) return [];
    const parts = [chapter.chapter_id, kind, sourceType, event.event_id, choiceId ?? "none", String(effectIndex)];
    return [{
      signature_id: `TF::${parts.join("::")}`,
      kind,
      source_type: sourceType,
      chapter_id: chapter.chapter_id,
      node_id: event.node_id ?? null,
      event_id: event.event_id,
      choice_id: choiceId,
      effect_index: effectIndex,
      axis: kind === "killed" ? "injury" : "infection",
      authored_effect: effect,
      preceding_risk_signal: sourceType === "combat_defeat_effect" ? "battle_failure_chip" : sourceType === "event_on_enter" ? "map_combat_node" : "event_choice_effect_chip",
      restart_point: { mode: "fresh_run", chapter_id: "CH01", screen_id: "BRIEFING", acknowledgement_required: true },
    }];
  });
}

export function buildPart1TerminalSignatureLedger(root) {
  const chapters = chapterIds.map((chapterId) => {
    const filename = `ch${chapterId.slice(2)}.json`;
    return JSON.parse(readFileSync(path.join(root, "private", "content", "data", "chapters", filename), "utf8"));
  });
  const rows = [];
  for (const chapter of chapters) {
    for (const node of chapter.nodes ?? []) {
      for (const connection of node.connections ?? []) {
        const contamination = Number(connection.cost?.contamination ?? 0);
        if (contamination <= 0) continue;
        rows.push({
          signature_id: `TF::${chapter.chapter_id}::turned::travel_contamination::${node.node_id}::${connection.to}`,
          kind: "turned",
          source_type: "travel_contamination",
          chapter_id: chapter.chapter_id,
          node_id: node.node_id,
          event_id: null,
          choice_id: null,
          connection_to: connection.to,
          axis: "infection",
          authored_cost: connection.cost,
          preceding_risk_signal: "map_connection_cost",
          restart_point: { mode: "fresh_run", chapter_id: "CH01", screen_id: "BRIEFING", acknowledgement_required: true },
        });
      }
    }
    for (const event of chapter.events ?? []) {
      rows.push(...effectRows(chapter, event, null, "event_on_enter", event.on_enter_effects));
      rows.push(...effectRows(chapter, event, null, "event_on_complete", event.on_complete_effects));
      rows.push(...effectRows(chapter, event, null, "combat_victory_effect", event.combat?.victory_effects));
      rows.push(...effectRows(chapter, event, null, "combat_defeat_effect", event.combat?.defeat_effects));
      for (const choice of event.choices ?? []) rows.push(...effectRows(chapter, event, choice.choice_id, "choice_effect", choice.effects));
      if (event.combat || event.event_type === "BATTLE" || event.event_type === "boss") {
        for (const kind of ["killed", "turned"]) rows.push({
          signature_id: `TF::${chapter.chapter_id}::${kind}::combat_exposure::${event.event_id}`,
          kind,
          source_type: "combat_exposure",
          chapter_id: chapter.chapter_id,
          node_id: event.node_id ?? null,
          event_id: event.event_id,
          choice_id: null,
          axis: kind === "killed" ? "injury" : "infection",
          encounter_table_id: event.combat?.encounter_table_id ?? "default_enemy",
          preceding_risk_signal: "battle_pattern_failure_chip",
          restart_point: { mode: "fresh_run", chapter_id: "CH01", screen_id: "BRIEFING", acknowledgement_required: true },
        });
      }
    }
  }
  const deadlineQuestIds = chapters.flatMap((chapter) => (chapter.quest_tracks ?? [])
    .filter((quest) => quest.player_surface?.failure_policy === "deadline")
    .map((quest) => ({ chapter_id: chapter.chapter_id, quest_id: quest.quest_track_id })));
  for (const deadline of deadlineQuestIds) for (const sourceType of ["deadline_elapsed", "deadline_chapter_exit"]) rows.push({
    signature_id: `TF::${deadline.chapter_id}::deadline::${sourceType}::${deadline.quest_id}`,
    kind: "deadline",
    source_type: sourceType,
    chapter_id: deadline.chapter_id,
    quest_id: deadline.quest_id,
    preceding_risk_signal: sourceType === "deadline_elapsed" ? "deadline_urgency_or_action_projection" : "chapter_exit_unresolved_quest",
    restart_point: { mode: "deadline_resume", screen_id: sourceType === "deadline_elapsed" ? "DEADLINE_CONSEQUENCE" : "RESULT", event_id: null, acknowledgement_required: false },
  });
  rows.sort((left, right) => left.signature_id.localeCompare(right.signature_id));
  const ids = rows.map((row) => row.signature_id);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  const counts = {
    total: rows.length,
    authored_hazard_effects: rows.filter((row) => row.authored_effect).length,
    travel_contamination: rows.filter((row) => row.source_type === "travel_contamination").length,
    combat_exposure: rows.filter((row) => row.source_type === "combat_exposure").length,
    deadline_triggers: rows.filter((row) => row.kind === "deadline").length,
    killed: rows.filter((row) => row.kind === "killed").length,
    turned: rows.filter((row) => row.kind === "turned").length,
    deadline: rows.filter((row) => row.kind === "deadline").length,
  };
  if (duplicates.length) throw new Error(`duplicate_terminal_signature:${duplicates[0]}`);
  if (JSON.stringify(counts) !== JSON.stringify({ total: 271, authored_hazard_effects: 135, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 84, turned: 175, deadline: 12 })) throw new Error(`terminal_signature_count_drift:${JSON.stringify(counts)}`);
  const sourceFiles = [
    ...chapterIds.map((chapterId) => `private/content/data/chapters/ch${chapterId.slice(2)}.json`),
    "apps/part1/src/utils/survival.ts",
  ];
  const sourceHashes = Object.fromEntries(sourceFiles.map((relative) => [relative, sha256(readFileSync(path.join(root, relative)))]));
  const rowsSha256 = sha256(Buffer.from(JSON.stringify(rows)));
  return {
    schema: "donggrol.p1_terminal_failure_signature_ledger.v1",
    status: "authority-bound",
    count_contract: counts,
    derived_main_mission_failure_rules: chapterIds.map((chapterId) => ({ chapter_id: chapterId, trigger: "terminal_death_in_current_chapter", counted_separately: false })),
    unreachable_authored_kinds: ["collapsed"],
    source_hashes: sourceHashes,
    rows_sha256: rowsSha256,
    rows,
  };
}
