import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const PART1_CONTENT_SCHEMA = "donggrol.p1_runtime_content.v1";
export const PART1_CHAPTER_IDS = Object.freeze(["CH01", "CH02", "CH03", "CH04", "CH05"]);

const isPart1ChapterId = (value) => PART1_CHAPTER_IDS.includes(String(value ?? ""));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
// r174: the browser reads bootstrap.json and the chapter chunks as data, so they are written without indentation (311KB of the 812KB bootstrap was whitespace) and without
// the source pack's events_by_id index (a second copy of every event, 148KB; no browser code reads it). content-index.json stays indented.
const compactJsonText = (value) => `${JSON.stringify(value)}\n`;
const withoutEventsById = (chapter) => { const { events_by_id: _dropped, ...rest } = chapter ?? {}; return rest; };
const filterRecord = (record, predicate) => Object.fromEntries(Object.entries(record ?? {}).filter(([, value]) => predicate(value)));

function minimalReconciliationChapter(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    objectives: (chapter.objectives ?? []).map((objective) => ({
      objective_id: objective.objective_id,
      complete_when: objective.complete_when ?? [],
    })),
    quest_tracks: (chapter.quest_tracks ?? []).map((quest) => ({
      quest_track_id: quest.quest_track_id,
      objective_ids: quest.objective_ids ?? [],
      entry_event_id: quest.entry_event_id ?? null,
      completion_event_id: quest.completion_event_id ?? null,
    })),
    events: (chapter.events ?? []).flatMap((event) => {
      const choices = (event.choices ?? [])
        .filter((choice) => (choice.quest_receipts ?? []).length > 0)
        .map((choice) => ({
          choice_id: choice.choice_id,
          quest_receipts: choice.quest_receipts,
        }));
      return choices.length > 0 ? [{ event_id: event.event_id, choices }] : [];
    }),
  };
}

function part1Shared(pack) {
  return {
    stats_registry: pack.stats_registry ?? {},
    npcs: filterRecord(pack.npcs, (entry) => isPart1ChapterId(entry.first_chapter)),
    enemies: filterRecord(pack.enemies, (entry) => isPart1ChapterId(entry.introduced_in)),
    items: filterRecord(pack.items, (entry) => isPart1ChapterId(entry.introduced_in)),
    loot_tables: filterRecord(pack.loot_tables, (_entry, key) => !key || true),
    encounter_tables: filterRecord(pack.encounter_tables, (_entry) => true),
  };
}

function descriptor(relativePath, body, chapterId = null) {
  const bytes = Buffer.byteLength(body);
  return {
    chapter_id: chapterId,
    url: `/runtime-content/part1/${relativePath}`,
    bytes,
    sha256: sha256(Buffer.from(body)),
  };
}

export function buildPart1RuntimeContentFiles(pack, fullPackBytes) {
  for (const chapterId of PART1_CHAPTER_IDS) {
    if (!pack.chapters?.[chapterId] || !pack.ui_flows?.[chapterId]) {
      throw new Error(`part1_content_source_missing:${chapterId}`);
    }
  }

  const shared = part1Shared(pack);
  shared.loot_tables = filterRecord(shared.loot_tables, (entry) => {
    const id = String(entry.loot_table_id ?? "");
    return id.startsWith("lt_global_") || /^lt_ch0[1-5]_/u.test(id);
  });
  shared.encounter_tables = filterRecord(shared.encounter_tables, (entry) => /^enc_ch0[1-5]_/u.test(String(entry.encounter_table_id ?? "")));

  const reconciliationChapters = PART1_CHAPTER_IDS.map((chapterId) => minimalReconciliationChapter(pack.chapters[chapterId]));
  const bootstrap = {
    schema: PART1_CONTENT_SCHEMA,
    chapter_order: PART1_CHAPTER_IDS,
    chapters: { CH01: withoutEventsById(pack.chapters.CH01) },
    ui_flows: { CH01: pack.ui_flows.CH01 },
    ...shared,
    legacy_reconciliation_chapters: reconciliationChapters,
  };
  const bootstrapBody = compactJsonText(bootstrap);
  const chunks = Object.fromEntries(PART1_CHAPTER_IDS.slice(1).map((chapterId) => {
    const body = compactJsonText({
      schema: PART1_CONTENT_SCHEMA,
      chapter_id: chapterId,
      chapter: withoutEventsById(pack.chapters[chapterId]),
      ui_flow: pack.ui_flows[chapterId],
    });
    return [chapterId, { body, descriptor: descriptor(`chapters/${chapterId.toLowerCase()}.json`, body, chapterId) }];
  }));
  const index = {
    schema: PART1_CONTENT_SCHEMA,
    source_full_pack: {
      path: "/runtime-content/game-content-pack.json",
      bytes: fullPackBytes.length,
      sha256: sha256(fullPackBytes),
    },
    chapter_order: PART1_CHAPTER_IDS,
    bootstrap: descriptor("bootstrap.json", bootstrapBody, "CH01"),
    chapters: Object.fromEntries(Object.entries(chunks).map(([chapterId, value]) => [chapterId, value.descriptor])),
  };
  const indexBody = jsonText(index);
  return {
    index: { relativePath: "content-index.json", body: indexBody, ...descriptor("content-index.json", indexBody) },
    bootstrap: { relativePath: "bootstrap.json", body: bootstrapBody, ...index.bootstrap },
    chapters: Object.fromEntries(Object.entries(chunks).map(([chapterId, value]) => [chapterId, {
      relativePath: `chapters/${chapterId.toLowerCase()}.json`,
      body: value.body,
      ...value.descriptor,
    }])),
  };
}

export async function writePart1RuntimeContentFiles(root, pack, fullPackBytes) {
  const outputRoot = path.join(root, "public", "runtime-content", "part1");
  const files = buildPart1RuntimeContentFiles(pack, fullPackBytes);
  const rows = [files.index, files.bootstrap, ...Object.values(files.chapters)];
  for (const row of rows) {
    const output = path.join(outputRoot, row.relativePath);
    const relative = path.relative(outputRoot, output);
    if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`part1_content_output_boundary:${output}`);
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, row.body, "utf8");
  }
  return rows.map(({ body, ...row }) => row);
}
