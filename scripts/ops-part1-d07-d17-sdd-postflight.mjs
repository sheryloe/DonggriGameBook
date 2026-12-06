import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const spec = resolve(root, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-d07-d17-sdd-postflight`;
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-d07-d17-sdd-postflight");
if (apply !== confirm) throw new Error("double_confirmation_required");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const expected = {
  "checklist.md": "8d3712720ea1046b930b4ae4e549e5196ca1f40dad7603788db51126fa70b8a4",
  "evidence.md": "9da62916630a082ae24b2c9aa934895fbebe689df79aa82e649b40d13c159076",
  "handoff.md": "6641fcf5a158bbb8a27c001f7b1a32e56fa754b3157761310b8f6f5ec19146d2",
  "tasks.md": "e67906b9597f77125753e609c970b22084be7240d6ecec0b6ab88cc2cafb8718"
};
const read = (name) => readFileSync(resolve(spec, name), "utf8");
for (const [name, digest] of Object.entries(expected)) {
  const actual = sha(readFileSync(resolve(spec, name)));
  if (actual !== digest) throw new Error(`preimage:${name}:${actual}`);
}
const keepEol = (name, body) => read(name).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;
const replaceOnce = (body, before, after, label) => {
  const occurrences = body.split(before).length - 1;
  if (occurrences !== 1) throw new Error(`anchor:${label}:${occurrences}`);
  return body.replace(before, after);
};
const readJson = (relative) => JSON.parse(readFileSync(resolve(root, relative), "utf8"));
const runJson = (command, args, label) => {
  const result = spawnSync(command, args, { cwd: root, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`evidence:${label}:exit:${result.status}:${String(result.stderr ?? result.error ?? "").trim()}`);
  try {
    return JSON.parse(result.stdout);
  } catch {
    throw new Error(`evidence:${label}:json:${result.stdout.slice(0, 200)}`);
  }
};

const d07 = readJson("docs/ops/PART1_BOUNDED_STATE_REACHABILITY.json");
if (
  d07.pass !== true ||
  d07.source_fingerprint_sha256 !== "a1b046cf72b3d4649b89a3002d329d3905707ca17f4da7c377bf11e64a2dc465" ||
  d07.observed?.nodes !== 37 || d07.observed?.events !== 370 || d07.observed?.choices !== 540 ||
  d07.observed?.representative_assignments !== 751 ||
  d07.condition_surfaces?.oracle?.requests !== 2938 ||
  d07.condition_surfaces?.unconstrained_local_cube_count !== 0 ||
  (d07.predecessor_partition_unproven ?? []).length !== 0
) throw new Error("evidence:d07");
for (const entry of d07.source_files ?? []) {
  const actual = sha(readFileSync(resolve(root, entry.relative)));
  if (actual !== entry.sha256) throw new Error(`evidence:d07_source_drift:${entry.relative}:${actual}`);
}

const d08 = runJson(process.execPath, ["scripts/test-part1-deadlines.mjs"], "d08");
if (d08.pass !== true || d08.passed !== 45 || d08.failed !== 0 || d08.deadlines?.length !== 6) throw new Error("evidence:d08_counts");
const d09 = runJson(process.execPath, ["scripts/audit-part1-repeat-budget.mjs"], "d09");
if (
  d09.pass !== true || d09.failures?.length !== 0 || d09.chapters !== 5 || d09.repeat_events !== 8 ||
  d09.repeat_actions_per_chapter !== 2 || d09.first_completion_free !== true
) throw new Error("evidence:d09_counts");

const endingOrder = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE"
];
const expectedEndingHashes = {
  P1_END_MIRROR_WITNESS: "dc21696cba9c39489bf37b935e3b7e53b608209bb48ebdc7d55c02aeba0b5934",
  P1_END_SIGNAL_KEEPERS: "3c9eddbc3fde6c62a525be8b67df80e9b78791bf2cc20121fdfcdcf7be0efcc1",
  P1_END_SMUGGLER_TIDE: "85efd8a75e6bf156a587d3836ab124a087bfe1b12c6d4998cd2deaec75ce5d2a",
  P1_END_CONTROLLED_PASSAGE: "b901bea1b29a764aec7995171895d34f421e4dcd2601415a9d5586d47a8d07ea",
  P1_END_ASHEN_ESCAPE: "b30a4731b3dad52ca8ca69ae54631aab65826fbfc86e80b4c164b9ca38b1a967"
};
const endingResults = [];
for (const [index, endingId] of endingOrder.entries()) {
  const path = resolve(root, "output", "part1-five-ending-dispatch", endingId, "result.json");
  const bytes = readFileSync(path);
  const digest = sha(bytes);
  const result = JSON.parse(bytes);
  if (digest !== expectedEndingHashes[endingId]) throw new Error(`evidence:d10_hash:${endingId}:${digest}`);
  if (
    result.pass !== true || result.expected_ending_id !== endingId || result.actual_ending_id !== endingId ||
    result.no_direct_trigger_event !== true || result.no_direct_complete_chapter !== true ||
    result.hydrate_equal !== true || result.ending_receipt_hydrate_exact !== true ||
    result.ending_receipt_all_rows_referenced !== true || result.ending_receipt_decisive_count < 1 ||
    result.planned_choice_witnesses !== 14 ||
    result.replay_archive_expected_count !== index + 1 ||
    JSON.stringify(result.replay_archive_discovered_ids) !== JSON.stringify(endingOrder.slice(0, index + 1)) ||
    !Array.isArray(result.replay_archive_spoiler_keys) || result.replay_archive_spoiler_keys.length !== 0
  ) throw new Error(`evidence:d10_d11:${endingId}`);
  endingResults.push({ ending_id: endingId, sha256: digest, trace_steps: result.trace_steps });
}
if (JSON.parse(readFileSync(resolve(root, "output", "part1-five-ending-dispatch", "P1_END_MIRROR_WITNESS", "result.json"), "utf8")).new_game_reset_pass !== true) {
  throw new Error("evidence:d11a_browser_reset");
}

const replayHarness = readFileSync(resolve(root, "scripts", "qa-part1-five-ending-dispatch.mjs"), "utf8");
const packageJson = readJson("package.json");
if (
  packageJson.scripts?.["qa:part1:replay-discovery-browser"] !== "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/ --replay-pair" ||
  !replayHarness.includes("result.new_game_reset_pass =") ||
  !replayHarness.includes("reset.chapter === \"CH01\"") ||
  !replayHarness.includes("reset.screen === \"PROLOGUE\"") ||
  !replayHarness.includes("reset.audio_preserved") ||
  !replayHarness.includes("result.pass = result.pass && result.new_game_reset_pass")
) throw new Error("evidence:d11a_contract");
const d11aUnit = runJson(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/test-part1-replay-discovery.ts"], "d11a_unit");
if (
  d11aUnit.pass !== true || d11aUnit.discovered !== 2 || d11aUnit.duplicate_idempotent !== true ||
  d11aUnit.undiscovered_conditions_exposed !== 0 || d11aUnit.malformed_fail_closed !== true
) throw new Error("evidence:d11a_unit_counts");

const part1Handoff = readFileSync(resolve(root, "apps", "part1", "src", "utils", "campaignHandoff.ts"), "utf8");
const resultScreen = readFileSync(resolve(root, "apps", "part1", "src", "screens", "ResultScreen.tsx"), "utf8");
const handoffService = readFileSync(resolve(root, "packages", "app-runtime", "src", "services", "campaignHandoff.ts"), "utf8");
if (
  !handoffService.includes("export function persistCampaignHandoffRecord") ||
  !part1Handoff.includes('source_part_id: "P1"') ||
  !part1Handoff.includes('target_part_id: "P2"') ||
  !part1Handoff.includes("persistCampaignHandoffRecord(record)") ||
  !resultScreen.includes("persistPart1CampaignHandoff(store, ending!)")
) throw new Error("evidence:d12_local_producer");
const campaignAudit = readJson("docs/ops/PART1_4_CAMPAIGN_HANDOFF_AUDIT.json");
const p1Boundary = campaignAudit.boundaries?.find((row) => row.source === "CH05" && row.target === "CH06");
if (!p1Boundary || p1Boundary.pass !== false || p1Boundary.missing_consumers?.length !== 4) throw new Error("evidence:d12_external_boundary");

const d17Doc = readFileSync(resolve(root, "docs", "ops", "PART1_TERMINAL_FAILURE_LEDGER.json"));
if (sha(d17Doc) !== "eb82375feb0707801a5778ad8f4cd226383bfd9582d9bfcaabfd6f0199a5198c") throw new Error("evidence:d17_doc_hash");
const d17 = JSON.parse(d17Doc);
const d17Observed = d17.count_contract ?? {};
if (
  d17.status !== "authority-bound" || d17.rows?.length !== 268 || d17Observed.total !== 268 ||
  d17Observed.authored_hazard_effects !== 132 || d17Observed.travel_contamination !== 62 ||
  d17Observed.combat_exposure !== 62 || d17Observed.deadline_triggers !== 12 ||
  d17Observed.killed !== 83 || d17Observed.turned !== 173 || d17Observed.deadline !== 12 ||
  d17.rows_sha256 !== "9dadedcc01c3a27ff3af813a709c44b0fbc948036d5035fd2191dbd7c7509ee0"
) throw new Error("evidence:d17_counts");

const checklist = read("checklist.md").replaceAll("\r\n", "\n");
for (const anchor of [
  "- [x] D-07 `PASS`", "- [x] D-08 `PASS`", "- [x] D-09 `PASS`", "- [x] D-10 `PASS`",
  "- [x] D-11 `PASS`", "- [x] D-11A `PASS`", "- [ ] D-12 `VERIFY`", "- [x] D-17 `PASS`",
  "- [ ] D-13 `TODO`", "- [ ] D-14 `TODO`"
]) if (!checklist.includes(anchor)) throw new Error(`checklist_status:${anchor}`);

let evidence = read("evidence.md").replaceAll("\r\n", "\n");
evidence = replaceOnce(
  evidence,
  "| D-07 | PASS | `docs/ops/PART1_BOUNDED_STATE_REACHABILITY.json` | Source fingerprint `c44fb93b...c8dc04`; 37/37 nodes, 370/370 events, 540 choices, 751 representative assignments, 2,938 production-oracle calls, zero unconstrained local cubes, and zero unproven predecessor partitions. | REVIEW/CONTROL |",
  "| D-07 | PASS | `docs/ops/PART1_BOUNDED_STATE_REACHABILITY.json` SHA-256 `4e4fd07a...ab34` | Source fingerprint `a1b046cf...c465`; 37/37 nodes, 370/370 events, 540 choices, 751 representative assignments, 2,938 production-oracle calls, zero unconstrained local cubes, and zero unproven predecessor partitions. | REVIEW/CONTROL |",
  "evidence_d07_current"
);
evidence = replaceOnce(
  evidence,
  "- D-07 PASS: bounded-state report is source-fresh at `c44fb93b2af3e388f311629447d7a3e7ff2e5ae0b623846f7dbd79e1e3c8dc04`; 37 nodes, 370 events, 540 choices, 751 representative assignments, and 2,938 actual condition-oracle calls close with zero local soft-lock cubes or predecessor gaps.",
  "- D-07 PASS: bounded-state report is source-fresh at `a1b046cf72b3d4649b89a3002d329d3905707ca17f4da7c377bf11e64a2dc465`; 37 nodes, 370 events, 540 choices, 751 representative assignments, and 2,938 actual condition-oracle calls close with zero local soft-lock cubes or predecessor gaps.",
  "evidence_d07_section"
);
if (evidence.includes("## 2026-08-17 D-07 current-source SDD postflight refresh")) throw new Error("evidence_refresh_exists");
evidence += `

## 2026-08-17 D-07 current-source SDD postflight refresh

- D-07 authority is rebound after the CH05 consequence-text change: source fingerprint \`a1b046cf72b3d4649b89a3002d329d3905707ca17f4da7c377bf11e64a2dc465\`, authority SHA-256 \`4e4fd07aa69ce73e2734192226990d1bb7b962550b70acbcde20947ea361ab34\`.
- D-08/D-09/D-10/D-11/D-11A/D-17 were re-read and remain PASS on current automatic evidence. D-12 remains VERIFY; D-13/D-14 human review and all external gates remain open and unchanged.
- D-07 recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d07-bounded-reachability\\20260817T124115003Z-fb81ed58\`; manifest \`9ccfed3ab5a06cb55e9b314ed905e58434b5a666670c4650315ec5a722a6dcd1\`.
- This postflight does not claim a final full \`qa:part1:content-guard\` PASS. The current choice-resource direct gate remains a known failing boundary and root will rerun it after the D17 follow-up closes.
`;

let handoff = read("handoff.md").replaceAll("\r\n", "\n");
if (!handoff.includes("## D-07 through D-17 local story-system postflight — 2026-08-17")) throw new Error("handoff_postflight_missing");
if (handoff.includes("## D-07 current-source postflight refresh — 2026-08-17")) throw new Error("handoff_refresh_exists");
handoff += `

## D-07 current-source postflight refresh — 2026-08-17

- D-07 current source fingerprint is \`a1b046cf72b3d4649b89a3002d329d3905707ca17f4da7c377bf11e64a2dc465\`; authority SHA-256 is \`4e4fd07aa69ce73e2734192226990d1bb7b962550b70acbcde20947ea361ab34\`.
- D-08/D-09/D-10/D-11/D-11A/D-17 remain locally PASS. D-12 remains VERIFY. D-13/D-14 and Cloudflare/Toss/TTS/release remain open.
- Do not use this refresh as a final content-guard success claim. The choice-resource direct gate is currently failing and must be rerun by root after the D17 follow-up.
`;

const tasks = read("tasks.md").replaceAll("\r\n", "\n");
if (!tasks.includes("- [x] T-015A Close D-07 through D-11A and D-17 on local automatic evidence; retain D-12 at cross-part VERIFY and D-13/D-14 at human-review boundaries.")) throw new Error("tasks_t015a_missing");

const outputs = new Map([
  ["evidence.md", keepEol("evidence.md", evidence)],
  ["handoff.md", keepEol("handoff.md", handoff)]
]);
const report = {
  schema: "donggrol.p1_d07_d17_sdd_postflight.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  approval: "APR-P1-D07-D17-SDD-POSTFLIGHT-001",
  evidence: {
    d07: { source_fingerprint_sha256: d07.source_fingerprint_sha256, ...d07.observed, oracle_calls: d07.condition_surfaces.oracle.requests },
    d08: { passed: d08.passed, failed: d08.failed, deadlines: d08.deadlines.length },
    d09: { chapters: d09.chapters, repeat_events: d09.repeat_events, repeat_actions_per_chapter: d09.repeat_actions_per_chapter, first_completion_free: d09.first_completion_free },
    d10_d11: endingResults,
    d11a: { browser_replay_pair: "current_result_pass", replay_unit: d11aUnit },
    d12: { status: "VERIFY", local_p1_producer: true, missing_ch06_campaign_axis_consumers: 4, physical_cross_container: "external" },
    d17: { total: 268, rows_sha256: "9dadedcc01c3a27ff3af813a709c44b0fbc948036d5035fd2191dbd7c7509ee0" }
  },
  boundaries_unchanged: ["D-13", "D-14", "Cloudflare", "Toss", "TTS", "commit", "push", "delete", "deploy", "release"],
  outputs: [],
  recovery: null
};
for (const [name, body] of outputs) report.outputs.push({ path: name, before_sha256: expected[name], after_sha256: sha(Buffer.from(body)) });

if (apply) {
  mkdirSync(backupRoot, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(backupRoot, attemptId);
  const files = [];
  for (const [name] of outputs) {
    const source = resolve(spec, name);
    const backup = join(attemptDir, "files", name);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    if (sha(readFileSync(backup)) !== expected[name]) throw new Error(`backup_hash:${name}`);
    files.push({ path: name, bytes: statSync(source).size, sha256: expected[name] });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d07_d17_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  mkdirSync(attemptDir, { recursive: true });
  writeFileSync(join(attemptDir, "manifest.json"), manifest);
  for (const [name, body] of outputs) writeFileSync(resolve(spec, name), body, "utf8");
  for (const [name, body] of outputs) {
    const actual = sha(readFileSync(resolve(spec, name)));
    const wanted = sha(Buffer.from(body));
    if (actual !== wanted) throw new Error(`readback:${name}:${actual}`);
  }
  report.recovery = { path: attemptDir, manifest_sha256: sha(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
