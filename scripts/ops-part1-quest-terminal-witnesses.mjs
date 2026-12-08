import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const AUTHORITY_PATH = "private/content/data/part1.quest-terminal-witness-authority.json";
const PACKAGE_PATH = "package.json";
const CONFIRM = "--confirm-part1-quest-terminal-witnesses";
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-quest-terminal-witnesses";

const FROZEN = {
  "apps/part1/src/types/game.ts": "aea4f8cff7d7ac988e81f91632c8ae920b844080d6e39e11522d09338736a4c8",
  "apps/part1/src/store/gameStore.ts": "dacba6db47a9065d677555f9bff90a8532e76715f946e2b179c8d26286cca892",
  "apps/part1/src/engine/eventRunner.ts": "7b8ad3587b488cd672437b6c26ef1efb9e0d99a8d822e35258da773de122a1ed",
  "apps/part1/src/utils/lastChoiceReceipt.ts": "5b52d4f6ccce32139d265e92fbaeba22e375fc7f15072d1ebf89b794f8dfc4fc",
  "apps/part1/src/components/LastChoiceReceiptPanel.tsx": "145039cbb293a9e3646a5b5114d5c145b9b7b6116620a2bd1230bbc509d1e018",
  "private/content/data/part1.quest-resolution-authority.json": "eacc4a8d51e4cf6e72afecffa8abe65b4e210d78d4a51faff208f96b6443cef0",
  "private/content/data/part1.quest-arc-ledger.json": "1a759019894d671c94ddfc48e0edf158bfffaff2125b5fe1c9998313c452edc4",
  "public/runtime-content/game-content-pack.json": "1622ca352124b367beb4632e0e5688f15b6942eab150eb29fdfdc1b147655892",
  "package.json": "2fe4f33d36d613e87d47a6ddc647ec0378efda4bfb82f47032f611f48b4152e4",
};

const PRODUCER_CHAINS = {
  qt_ch01_main: [
    { event_id: "EV_CH01_SIGNAL_CALIBRATION", choice_id: "ch01_signal_precise", resolution: "choice", produces: ["flag:ch01_signal_calibrated"] },
    { event_id: "EV_CH01_BOSS_BROADCAST", choice_id: "ch01_boss_fight", resolution: "victory", produces: ["flag:chapter_01_escape_ready"] },
  ],
  qt_ch01_side_access: [
    { event_id: "EV_CH01_POWER_RELAY", choice_id: "ch01_relay_repair", resolution: "choice", produces: ["flag:ch01_relay_repaired"] },
  ],
  qt_ch02_main: [
    { event_id: "EV_CH02_SLUICE_DIAGNOSTIC", choice_id: "ch02_sluice_reset", resolution: "choice", produces: ["flag:ch02_sluice_diagnosed"] },
    { event_id: "EV_CH02_GATE_ASSAULT", choice_id: "ch02_gate_assault", resolution: "victory", produces: ["flag:ch02_gate_secured"] },
    { event_id: "EV_CH02_SLUICE_BOSS", choice_id: "ch02_sluice_open", resolution: "victory", produces: ["flag:chapter_02_escape_ready"] },
  ],
  qt_ch02_scan: [
    { event_id: "EV_CH02_MARKET_SWEEP", choice_id: "ch02_market_storage", resolution: "choice", produces: ["flag:ch02_route_cold"] },
  ],
  qt_ch03_main: [
    { event_id: "EV_CH03_BLACKOUT_REPAIR", choice_id: "ch03_blackout_fix", resolution: "choice", produces: ["flag:ch03_power_stable"] },
    { event_id: "EV_CH03_BOSS_GARDEN", choice_id: "ch03_boss_clear", resolution: "victory", produces: ["flag:chapter_03_escape_ready"] },
  ],
  qt_ch04_main: [
    { event_id: "EV_CH04_LINE_PREP", choice_id: "ch04_line_ready", resolution: "choice", produces: ["flag:ch04_line_ready"] },
    { event_id: "EV_CH04_BOSS_PICKER", choice_id: "ch04_boss_clear", resolution: "victory", produces: ["flag:chapter_04_escape_ready", "item:itm_route_clearance_pangyo>=1"] },
  ],
  qt_ch05_main: [
    { event_id: "EV_CH05_CORE_PREP", choice_id: "ch05_core_prep", resolution: "choice", produces: ["flag:ch05_core_prep_done"] },
    { event_id: "EV_CH05_BOSS_LINES", choice_id: "ch05_core_preserve", resolution: "victory", produces: ["flag:chapter_05_escape_ready"] },
  ],
};

const MAIN_FAILURE_EVENTS = {
  CH01: "EV_CH01_PATROL_AMBUSH",
  CH02: "EV_CH02_FLOOD_AMBUSH",
  CH03: "EV_CH03_SERVICE_AMBUSH",
  CH04: "EV_CH04_TUNNEL_AMBUSH",
  CH05: "EV_CH05_RAMP_SWARM",
};

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stableJson = (value) => JSON.stringify(value, null, 2) + "\n";
const parse = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const hashFile = (path) => sha256(readFileSync(resolve(ROOT, path)));
const findOne = (rows, key, value) => (rows ?? []).filter((row) => row?.[key] === value).at(0) ?? null;

function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !CHAPTER_IDS.includes(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

function buildAuthority() {
  const resolution = parse("private/content/data/part1.quest-resolution-authority.json");
  const ledger = parse("private/content/data/part1.quest-arc-ledger.json");
  const runtime = parse("public/runtime-content/game-content-pack.json");
  const ledgerByQuest = new Map(ledger.quests.map((row) => [row.quest_id, row]));
  const successes = [];
  const failures = [];
  const declines = [];

  for (const quest of resolution.quests) {
    const chapter = runtime.chapters[quest.chapter_id];
    const event = findOne(chapter.events, "event_id", quest.event_id);
    const candidates = quest.choices
      .filter((choice) => choice.outcome === "successful")
      .map((choice, authored_index) => {
        const live = findOne(event?.choices, "choice_id", choice.choice_id);
        return { ...choice, authored_index, condition_count: (live?.conditions ?? []).length };
      })
      .sort((left, right) => left.condition_count - right.condition_count || left.authored_index - right.authored_index);
    if (!event || candidates.length === 0) throw new Error(`canonical_success_missing:${quest.quest_id}`);
    const selected = candidates[0];
    const liveChoice = findOne(event.choices, "choice_id", selected.choice_id);
    const successPayload = {
      witness_id: `success:${quest.quest_id}`,
      quest_id: quest.quest_id,
      chapter_id: quest.chapter_id,
      terminal_kind: "successful",
      event_id: quest.event_id,
      choice_id: selected.choice_id,
      event_conditions: event.conditions ?? [],
      choice_conditions: liveChoice.conditions ?? [],
      producer_chain: PRODUCER_CHAINS[quest.quest_id] ?? [],
      execution_surface: liveChoice.resolution_mode === "bypass" ? "event_runner_choice" : event.combat ? "event_runner_victory" : "event_runner_choice",
      browser_route_claimed: false,
    };
    successes.push({ ...successPayload, witness_payload_sha256: sha256(JSON.stringify(successPayload)) });

    const policy = ledgerByQuest.get(quest.quest_id)?.failure_policy;
    const failurePayload = {
      witness_id: `failure:${quest.quest_id}`,
      quest_id: quest.quest_id,
      chapter_id: quest.chapter_id,
      terminal_kind: policy === "missed_at_chapter_exit" ? "missed" : "failed",
      failure_policy: policy,
      trigger: policy === "mission_failure"
        ? { kind: "combat_defeat", event_id: MAIN_FAILURE_EVENTS[quest.chapter_id], execution_surface: "event_runner_defeat" }
        : policy === "deadline"
          ? { kind: "deadline_clock", execution_surface: "store_advance_time" }
          : { kind: "chapter_exit", execution_surface: "event_runner_complete_chapter" },
      browser_route_claimed: false,
    };
    failures.push({ ...failurePayload, witness_payload_sha256: sha256(JSON.stringify(failurePayload)) });

    for (const choice of quest.choices.filter((entry) => entry.outcome === "declined")) {
      const payload = { quest_id: quest.quest_id, chapter_id: quest.chapter_id, event_id: quest.event_id, choice_id: choice.choice_id, outcome: "declined" };
      declines.push({ ...payload, witness_payload_sha256: sha256(JSON.stringify(payload)) });
    }
  }

  const authority = {
    schema: "donggrol.part1.quest_terminal_witness_authority.v1",
    version: "2026-08-17.1",
    claim_boundary: "P1 CH01-CH05 fixture-executable terminal witnesses. Browser-route playthrough and ending count are explicitly separate claims.",
    terminal_signature_fields: ["quest_id", "chapter_id", "terminal_kind", "event_id_or_failure_policy", "choice_id_or_reason"],
    forbidden_terminal_signature_fields: ["ending_id", "ending_count"],
    canonical_success_rule: ["successful receipts only", "fewest live choice conditions", "authored order tie-break"],
    inventory: {
      quests: 27,
      canonical_witnesses: 54,
      successful_witnesses: 27,
      policy_failure_witnesses: 27,
      declined_quests: new Set(declines.map((row) => row.quest_id)).size,
      declined_paths: declines.length,
      failure_policies: { mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 },
    },
    source_bindings: {
      quest_resolution_authority_sha256: hashFile("private/content/data/part1.quest-resolution-authority.json"),
      quest_arc_ledger_sha256: hashFile("private/content/data/part1.quest-arc-ledger.json"),
      p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime),
      persist_version: 6,
      f12_last_choice_semantic_binding_required: true,
    },
    successful_witnesses: successes,
    policy_failure_witnesses: failures,
    declined_truth_paths: declines,
  };
  return { ...authority, authority_projection_sha256: sha256(JSON.stringify(authority)) };
}

function nextPackage(raw) {
  if (raw.includes('"qa:part1:quest-terminal-witnesses"')) {
    return raw.replace("npx tsx scripts/test-part1-quest-terminal-witnesses.ts", "node scripts/run-part1-quest-terminal-witnesses.mjs");
  }
  const anchor = '    "qa:part1:quest-resolution-receipts-negative":';
  const index = raw.indexOf(anchor);
  if (index < 0) throw new Error("package_anchor_missing");
  const lineEnd = raw.indexOf("\n", index);
  const addition = '\n    "qa:part1:quest-terminal-witnesses": "node scripts/audit-part1-quest-terminal-witnesses.mjs && npm run qa:part1:quest-terminal-witnesses-negative && node scripts/run-part1-quest-terminal-witnesses.mjs",\n    "qa:part1:quest-terminal-witnesses-negative": "node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-missing-witness && node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-policy-drift && node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-unreachable-choice && node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-runtime-drift && node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-ending-coupling && node scripts/audit-part1-quest-terminal-witnesses.mjs --self-test-payload-hash",';
  let next = raw.slice(0, lineEnd) + addition + raw.slice(lineEnd);
  const before = "npm run qa:part1:quest-resolution-receipts && npm run qa:part1:quest-player-surface";
  const after = "npm run qa:part1:quest-resolution-receipts && npm run qa:part1:quest-terminal-witnesses && npm run qa:part1:quest-player-surface";
  if (!next.includes(before)) throw new Error("content_guard_anchor_missing");
  next = next.replace(before, after);
  JSON.parse(next);
  return next;
}

function assertFrozen() {
  for (const [path, expected] of Object.entries(FROZEN)) {
    const actual = hashFile(path);
    if (actual === expected) continue;
    if (path === PACKAGE_PATH) {
      const raw = readFileSync(resolve(ROOT, path), "utf8");
      const alreadyApplied = raw.includes('"qa:part1:quest-terminal-witnesses"')
        && raw.includes("npm run qa:part1:quest-resolution-receipts && npm run qa:part1:quest-terminal-witnesses && npm run qa:part1:quest-player-surface")
        && existsSync(resolve(ROOT, AUTHORITY_PATH));
      if (alreadyApplied) continue;
    }
    throw new Error(`frozen_hash_drift:${path}:${expected}:${actual}`);
  }
}

function backup() {
  const stamp = new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17);
  const attemptId = `${stamp}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  const rows = [];
  for (const path of Object.keys(FROZEN)) {
    const source = resolve(ROOT, path);
    const target = resolve(attemptDir, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target);
    const bytes = statSync(source).size;
    const sourceSha = hashFile(path);
    const copySha = sha256(readFileSync(target));
    if (sourceSha !== copySha) throw new Error(`backup_hash_mismatch:${path}`);
    rows.push({ path, bytes, sha256: sourceSha });
  }
  const manifest = { schema: "donggrol.part1.quest_terminal_witness_backup.v1", attempt_id: attemptId, files: rows, total_files: rows.length, total_bytes: rows.reduce((sum, row) => sum + row.bytes, 0) };
  const manifestText = stableJson(manifest);
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  return { attemptDir, manifest, manifestSha256: sha256(manifestText) };
}

const apply = process.argv.includes("--apply");
const plan = !apply;
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
assertFrozen();
const authority = buildAuthority();
const packageBefore = readFileSync(resolve(ROOT, PACKAGE_PATH), "utf8");
const packageAfter = nextPackage(packageBefore);
let recovery = null;
if (apply) {
  recovery = backup();
  mkdirSync(dirname(resolve(ROOT, AUTHORITY_PATH)), { recursive: true });
  writeFileSync(resolve(ROOT, AUTHORITY_PATH), stableJson(authority), "utf8");
  writeFileSync(resolve(ROOT, PACKAGE_PATH), packageAfter, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.part1.quest_terminal_witness_ops.v1",
  mode: plan ? "plan" : "apply",
  pass: true,
  authority_path: AUTHORITY_PATH,
  authority_projection_sha256: authority.authority_projection_sha256,
  inventory: authority.inventory,
  p2_p4_runtime_fingerprint_sha256: authority.source_bindings.p2_p4_runtime_fingerprint_sha256,
  package_changed: packageAfter !== packageBefore,
  recovery: recovery ? { path: recovery.attemptDir, files: recovery.manifest.total_files, bytes: recovery.manifest.total_bytes, manifest_sha256: recovery.manifestSha256 } : null,
}, null, 2));
