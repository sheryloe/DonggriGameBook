import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-quest-player-surface";
const AUTHORITY_PATH = "private/content/data/part1.quest-player-surface-authority.json";
const RUNTIME_PATH = "public/runtime-content/game-content-pack.json";
const LEDGER_PATH = "private/content/data/part1.quest-arc-ledger.json";
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const CHAPTER_PATHS = Object.fromEntries(CHAPTER_IDS.map((id) => [id, `private/content/data/chapters/${id.toLowerCase()}.json`]));
const TARGET_PATHS = [...Object.values(CHAPTER_PATHS), RUNTIME_PATH, AUTHORITY_PATH];
const CONFIRM = "--confirm-part1-quest-player-surface";

const TAG_LABELS = { survival: "생존", rescue: "구조", evidence: "증거", route: "경로", supply: "보급" };
const QUEST_TAGS = {
  qt_ch01_main: "survival",
  qt_ch01_side_access: "evidence",
  qt_ch01_side_signal: "route",
  qt_ch01_writer: "rescue",
  qt_ch01_cache: "supply",
  qt_ch02_main: "survival",
  qt_ch02_side_scout: "route",
  qt_ch02_side_diagnose: "evidence",
  qt_ch02_scan: "route",
  qt_ch02_sluice: "route",
  qt_ch02_scavenge: "supply",
  qt_ch03_main: "survival",
  qt_ch03_side_power: "route",
  qt_ch03_side_rescue: "rescue",
  qt_ch03_power: "route",
  qt_ch03_rescue: "rescue",
  qt_ch03_scavenge: "supply",
  qt_ch04_main: "survival",
  qt_ch04_side_rail: "route",
  qt_ch04_side_security: "evidence",
  qt_ch04_vendor: "supply",
  qt_ch04_cache: "supply",
  qt_ch05_main: "survival",
  qt_ch05_side_signal: "evidence",
  qt_ch05_side_containment: "evidence",
  qt_ch05_scan: "route",
  qt_ch05_relay: "rescue",
};

const parse = (relative) => JSON.parse(readFileSync(resolve(ROOT, relative), "utf8"));
const stable = (value) => `${JSON.stringify(value, null, 2)}\n`;
const sha = (value) => createHash("sha256").update(value).digest("hex");
const fileRecord = (relative) => {
  if (!existsSync(resolve(ROOT, relative))) return { path: relative, existed: false, bytes: 0, sha256: null };
  const bytes = readFileSync(resolve(ROOT, relative));
  return { path: relative, existed: true, bytes: bytes.length, sha256: sha(bytes) };
};

function build() {
  const chapters = Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(CHAPTER_PATHS[id])]));
  const runtime = parse(RUNTIME_PATH);
  const ledger = parse(LEDGER_PATH);
  const ledgerByQuest = new Map(ledger.quests.map((row) => [row.quest_id, row]));
  const rows = [];
  for (const chapterId of CHAPTER_IDS) {
    for (const quest of chapters[chapterId].quest_tracks ?? []) {
      const ledgerRow = ledgerByQuest.get(quest.quest_track_id);
      const primaryTag = QUEST_TAGS[quest.quest_track_id];
      if (!ledgerRow) throw new Error(`ledger_row_missing:${quest.quest_track_id}`);
      if (!primaryTag) throw new Error(`tag_missing:${quest.quest_track_id}`);
      if (ledgerRow.chapter_id !== chapterId) throw new Error(`ledger_chapter_drift:${quest.quest_track_id}`);
      if (JSON.stringify(ledgerRow.objective_ids) !== JSON.stringify(quest.objective_ids ?? [])) throw new Error(`objective_order_drift:${quest.quest_track_id}`);
      if (!ledgerRow.payoff?.summary || !(ledgerRow.payoff?.witness_refs?.length > 0)) throw new Error(`payoff_authority_missing:${quest.quest_track_id}`);
      const playerSurface = {
        primary_tag: primaryTag,
        failure_policy: ledgerRow.failure_policy,
        payoff_text: ledgerRow.payoff.summary,
        payoff_witness_refs: ledgerRow.payoff.witness_refs,
      };
      quest.player_surface = playerSurface;
      rows.push({
        quest_id: quest.quest_track_id,
        chapter_id: chapterId,
        role: ledgerRow.role,
        primary_tag: primaryTag,
        tag_label: TAG_LABELS[primaryTag],
        objective_ids: [...(quest.objective_ids ?? [])],
        failure_policy: ledgerRow.failure_policy,
        payoff_text: ledgerRow.payoff.summary,
        payoff_witness_refs: ledgerRow.payoff.witness_refs,
      });
    }
  }
  if (rows.length !== 27) throw new Error(`quest_count_drift:${rows.length}`);
  const counts = Object.fromEntries(Object.keys(TAG_LABELS).map((tag) => [tag, rows.filter((row) => row.primary_tag === tag).length]));
  if (JSON.stringify(counts) !== JSON.stringify({ survival: 5, rescue: 4, evidence: 5, route: 8, supply: 5 })) throw new Error(`tag_count_drift:${JSON.stringify(counts)}`);
  const failureCounts = Object.fromEntries(["mission_failure", "deadline", "missed_at_chapter_exit"].map((policy) => [policy, rows.filter((row) => row.failure_policy === policy).length]));
  if (JSON.stringify(failureCounts) !== JSON.stringify({ mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 })) throw new Error(`failure_count_drift:${JSON.stringify(failureCounts)}`);
  for (const chapterId of CHAPTER_IDS) {
    const runtimeChapter = runtime.chapters[chapterId];
    if (!runtimeChapter) throw new Error(`runtime_chapter_missing:${chapterId}`);
    const byId = new Map(chapters[chapterId].quest_tracks.map((quest) => [quest.quest_track_id, quest.player_surface]));
    const runtimeIds = runtimeChapter.quest_tracks.map((quest) => quest.quest_track_id);
    const sourceIds = chapters[chapterId].quest_tracks.map((quest) => quest.quest_track_id);
    if (JSON.stringify(runtimeIds) !== JSON.stringify(sourceIds)) throw new Error(`runtime_quest_order_drift:${chapterId}`);
    for (const quest of runtimeChapter.quest_tracks) quest.player_surface = byId.get(quest.quest_track_id);
  }
  const authority = {
    schema: "donggrol.part1.quest_player_surface.v1",
    version: "2026-08-17.1",
    approval: "APR-P1-LOCAL-CONTINUATION-002",
    claim_boundary: "P1 CH01-CH05 player-facing quest surface only. Quest IDs, order, authored objective copy, lifecycle/receipt truth, and payoff witnesses remain authoritative elsewhere.",
    tag_labels: TAG_LABELS,
    inventory: {
      quests: rows.length,
      chapter_counts: Object.fromEntries(CHAPTER_IDS.map((id) => [id, rows.filter((row) => row.chapter_id === id).length])),
      tag_counts: counts,
      objective_links: rows.reduce((sum, row) => sum + row.objective_ids.length, 0),
      failure_policy_counts: failureCounts,
    },
    mobile_contract: {
      current_main_max: 1,
      near_side_max: 2,
      compact_visible_max: 3,
      near_rule: "known side quests sorted by exact entry event, undirected map-node distance, active-before-terminal status, then frozen source order",
      full_list: "progressive_disclosure",
      locked_spoiler_guard: true,
    },
    quests: rows,
  };
  return {
    outputs: new Map([
      ...CHAPTER_IDS.map((id) => [CHAPTER_PATHS[id], stable(chapters[id])]),
      [RUNTIME_PATH, stable(runtime)],
      [AUTHORITY_PATH, stable(authority)],
    ]),
    authority,
  };
}

function writeBackup(attemptId, before) {
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  mkdirSync(attemptDir, { recursive: true });
  for (const record of before.filter((entry) => entry.existed)) {
    const destination = resolve(attemptDir, "files", record.path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(resolve(ROOT, record.path), destination);
    if (sha(readFileSync(destination)) !== record.sha256) throw new Error(`backup_hash_mismatch:${record.path}`);
  }
  return attemptDir;
}

const apply = process.argv.includes("--apply");
if (apply && !process.argv.includes(CONFIRM)) {
  console.error(`REFUSED: --apply requires ${CONFIRM}`);
  process.exit(2);
}

const before = TARGET_PATHS.map(fileRecord);
const { outputs, authority } = build();
const planned = [...outputs].map(([path, text]) => ({ path, bytes: Buffer.byteLength(text), sha256: sha(text), changed: fileRecord(path).sha256 !== sha(text) }));
if (!apply) {
  console.log(JSON.stringify({ mode: "plan", approval: "APR-P1-LOCAL-CONTINUATION-002", targets: planned, inventory: authority.inventory, mobile_contract: authority.mobile_contract }, null, 2));
  process.exit(0);
}

const attemptId = `apr-p1-local-continuation-002-f03-f03a-${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 14)}`;
const attemptDir = writeBackup(attemptId, before);
for (const [relative, text] of outputs) {
  const destination = resolve(ROOT, relative);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, text, "utf8");
}
const after = TARGET_PATHS.map(fileRecord);
for (const target of planned) if (fileRecord(target.path).sha256 !== target.sha256) throw new Error(`postwrite_hash_mismatch:${target.path}`);
const evidence = {
  schema: "donggrol.part1.quest_player_surface_apply.v1",
  attempt_id: attemptId,
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  state: "committed-precleanup",
  created_at: new Date().toISOString(),
  before,
  after,
  inventory: authority.inventory,
  mobile_contract: authority.mobile_contract,
};
const evidenceText = stable(evidence);
writeFileSync(resolve(attemptDir, "apply-evidence.json"), evidenceText, "utf8");
writeFileSync(resolve(attemptDir, "manifest.json"), stable({ ...evidence, evidence_sha256: sha(evidenceText) }), "utf8");
console.log(JSON.stringify({ mode: "apply", attempt_id: attemptId, recovery_authority: attemptDir, evidence_sha256: sha(evidenceText), inventory: authority.inventory, targets: after }, null, 2));
