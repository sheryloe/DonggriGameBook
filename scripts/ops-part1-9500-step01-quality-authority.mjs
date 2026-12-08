#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260824-donggrolgamebook-p1-9500-quality-remediation-v1";
const EVIDENCE_ROOT = path.join(SPEC, "evidence", "DonggrolGameBook", "2026-08-24", "step-01-quality-authority");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority";
const STEP00_REPORT = path.join(SPEC, "evidence", "DonggrolGameBook", "2026-08-24", "step-00-authority-freeze", "20260824T093623123Z-4b8d26ae", "authority-freeze.json");
const STEP00_REPORT_SHA256 = "66146a3ba287f531d0d1ff8b6d28c2e8699c2a38ff99bf609463aa69df1413e5";
const STEP00_ATTEMPT = "20260824T093623123Z-4b8d26ae";
const STEP00_MANIFEST_SHA256 = "0d69937f367d8173283261eeaeb2286dc53ac928622dcbb1b85c0bb70e1b2e09";
const EXPECTED_HEAD = "20fc51fd680a0346a6c5cc40b71bf12a83f2ce3b";
const APPROVAL = "APR-P1-9500-QUALITY-STEP01-001";
const CONFIRM = "--confirm-p1-9500-step01-quality-authority";
const EXPECT_STATUS_PREFIX = "--expect-status-sha256=";
const EXPECT_AUTHORITY_PREFIX = "--expect-authority-sha256=";
const EXPECT_PLAN_PREFIX = "--expect-plan-sha256=";
const LAUNCHER_SOURCE_PREFIX = "--launcher-source-sha256=";
const FINAL_PRESEAL_SELF_TEST = "--self-test-final-preseal-failure";
const HASH_RE = /^[a-f0-9]{64}$/u;
const MIN_FREE_BUFFER_BYTES = 512 * 1024 * 1024;
const CONTRACT_PATH = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
const AUDITOR_PATH = "scripts/audit-part1-9500-quality-contract.mjs";
const LONG_ROUTE_PRODUCER_PATH = "scripts/qa-part1-long-route.mjs";
const OPS_MJS_PATH = "scripts/ops-part1-9500-step01-quality-authority.mjs";
const OPS_BAT_PATH = "scripts/ops-part1-9500-step01-quality-authority.bat";
const OPS_SOURCE_NORMALIZED_SHA256 = "b940edbedaee81511c4e36abdf72fa69e4ed98b958efc1fa02bbb70baf000527";
const CANDIDATE_ID = "STEP01-CANDIDATE-016-MUTATION-LIFECYCLE-LATCH-CLOSURE";
const SUPERSEDED_CANDIDATE_HISTORY = Object.freeze([
  Object.freeze({
    id: "STEP01-CANDIDATE-001",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: null,
    mjs_sha256: "3c4347130a3f45c9419773e108f3c2a41bc29f33cb55cc77dbc125dbb1ef48aa",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "bf7b85bcf9d7126aebb2528c74239120bfc9e3a422eb41113fc24c0c7ce4cb4d",
    plan_sha256: "38136ff511a2eb1ec53205d4b7d7c8e821ea7f66ecae673a601a2475553e047d",
    reason: "SEVEN_P1_PREFLIGHT_FINDINGS",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-002",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 170795,
    mjs_sha256: "9799f99c30ef47aaf72ce70fae775049be90e3dc6050589bdc73762efd9c6175",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "8c6d866367232ee48278e4d259389f982b0a60988da920656aa15f50947b0eb7",
    plan_sha256: "af898bf77251d0b31f8df55072863e89705cb989e637a6fa5b31bd3f585cca0e",
    reason: "SELF_ASSERTED_EVIDENCE_COULD_REACH_A_QUALITY_CLAIM",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-003-TRUST-DISABLED-CLAIM",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 204648,
    mjs_sha256: "04dce62e9eed012ea1b20a6311b87c95d7b28d454f77029b837ff3f2a68baa21",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "9d23f1b3d12164dfa981e551bad177e743e2a6215dafd96663fe6dd708ebe79f",
    plan_sha256: "00b7cbea5f5c00350db604cf861420cb59e607fe21878764c315b4055e623bae",
    reason: "FUTURE_ACTIVATION_AND_CLAIM_CLI_ENVELOPE_INCOMPLETE",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-004-FUTURE-ACTIVATION-CLOSURE",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 238009,
    mjs_sha256: "676bb5a521efb23dda149b17ddb82079d5e21289b736003069e9425988ed8eb7",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "993e8ca5faf2903af5bb33e63c81edc595b59090a8107e017dfcb7d4cccc4e92",
    plan_sha256: "708d8dc9d900ed2edb9d0b16e34561c6f8c36b7896ac99ea92b3806e211befa3",
    reason: "E_RECOVERY_INDEPENDENT_FILE_IDENTITY_NOT_PROVEN",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-005-RECOVERY-PATH-CLOSURE",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 248344,
    mjs_sha256: "d803da35562823aac4a14efe0598721f19d78a331f8a7afb84e763c4e0334304",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "6d611430a5567d98142cb74a2fb42d4932702578dfba6ce833298cece78112e3",
    plan_sha256: "7d776c6403bcc1985515d09ddc794dfda9cdb213d3278ba91649cc3393332a53",
    reason: "WINDOWS_REPARSE_PROBE_LOCALE_DEPENDENT",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-006-LOCALE-INDEPENDENT-REPARSE-PROBE",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 259073,
    mjs_sha256: "65104ba3af68a1c900234236ebd5b2b2f9f9086ba1c86fcad890e9e1a0904fa7",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "fc59b2ab4bafb8e2d3f34e0b724d3c5bffc1bf272f0ff83c1c9d7277e2cb820d",
    plan_sha256: "02fae4164f659f69d1045c62dfa08eb9ee8724ecc9ca41109244910d9892ec5b",
    reason: "STALE_RECOVERY_LATCH_AND_G_FAILURE_EVIDENCE_ORDERING",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-007-FAILURE-EVIDENCE-ORDERING",
    disposition: "DETERMINISTIC_FAIL",
    mjs_bytes: 271195,
    mjs_sha256: "d0c3b4d7287e55089ff8b5a29a3b6d9db36686c6721869305e8d66fc6ee51834",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: null,
    authority_sha256: null,
    plan_sha256: null,
    failure_phase: "module-initialization",
    failure_exit_code: 1,
    failure_error: "ReferenceError: Cannot access 'shaStable' before initialization",
    writes_performed: false,
    reason: "HISTORY_VALIDATOR_CALLED_BEFORE_SHA_STABLE_INITIALIZATION",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-008-HISTORY-INIT-ORDER",
    disposition: "DETERMINISTIC_POSTWRITE_FAIL",
    mjs_bytes: 272667,
    mjs_sha256: "6b55d3b6e0762894c4f7f498b7ed1cd6e9dc1db70b1fcaa761204e5e38c48bc5",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: "9a25a4ecf38688b6089563584ba6a5bb43e28d0f83579c39fa00e1ebb2fdab88",
    authority_sha256: "3a9bafac2076d40cddadbeb04610aac9f9cf85f8226d6a432b54b9826c9ecace",
    plan_sha256: "c348d8a8d6dbc4ca124d03753eee53df787d3c8f50243defc019172568cabcc1",
    plan_stdout_bytes: 17338,
    plan_stdout_sha256: "37c815220cc79d0fd6087a01df85c82506ec69c113865d163cceab91f905397e",
    attempt_id: "20260824T124137740Z-52277ae5",
    recovery_authority: "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T124137740Z-52277ae5",
    failure_status: "failed-closed-committed",
    failure_error: "content_guard_unexpected_write:5060711c7cc372ea338dee70a217e6aa05c26b931253f2330dc57918b00bf2a0:4f6b1b0988317191e5902192953d5c8469d1e55ed8a139d3152cbc5ba2fd094b:docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json,docs/ops/PART1_AGENCY_OUTCOME_AUDIT.md,docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json,docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.md,docs/ops/PART1_CH01_FIRST10_AUDIT.json,docs/ops/PART1_CH01_FIRST10_AUDIT.md,docs/ops/PART1_CONDITION_SAFETY_AUDIT.json,docs/ops/PART1_CONDITION_SAFETY_AUDIT.md",
    failure_json_bytes: 4164,
    failure_json_sha256: "508dafa532ac6babb1755987990d9196e0296ea538f1503299cff8bc1138bd3b",
    failure_core_sha256: "4dae8de44d4c133c5878708e61018704c7938e3109857cd9d5eb56e2afee7121",
    failure_raw_sha256: "dadcf4bc9aff1651e87f24f70714c6c3bdfac4f78050d887aea80ecced5bf600",
    partial_manifest_sha256: "83f4c5afea8f7a76d9c61ae42134b6debfd97dab4b244b2ef9ab25a37fbde3a6",
    guard_exit_code: 0,
    backup_started: true,
    mutation_started: true,
    writes_performed: true,
    terminal_artifacts: 0,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
    recovery_mirror_status: "succeeded",
    recovery_copy_files: 228,
    recovery_copy_bytes: 90443456,
    recovery_copy_projection_sha256: "c73f67e5c19b9819ad41b0cdfe7d7b1c3e9ff9e7fbb865555de7de6ba59e044d",
    reason: "CONTENT_GUARD_DERIVED_OUTPUTS_NOT_ALLOWLISTED",
    automatic_reuse_forbidden: true,
    apply_count: 1,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-009-CONTENT-GUARD-DERIVED-OUTPUT-CLOSURE",
    disposition: "DETERMINISTIC_PREFLIGHT_FAIL",
    mjs_bytes: 303845,
    mjs_sha256: "304c52c14c26ee970f15718cfa56bae1927e12b98063894cef84a6b5db324a8f",
    bat_bytes: 777,
    bat_sha256: "bbe43a40890218ef840d0f767c1d4402ea03cf0a0a19a86f508fe3252277be28",
    status_sha256: null,
    authority_sha256: null,
    plan_sha256: null,
    failure_phase: "plan-preflight",
    failure_exit_code: 1,
    failure_error: "guard_producer_not_exactly_once_in_spine:agency-outcomes",
    writes_performed: false,
    reason: "PRODUCER_TOKEN_MATCH_COLLIDED_WITH_NEGATIVE_SCRIPT_NAME",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-010-DERIVED-OUTPUT-SEMANTIC-CLOSURE",
    disposition: "DETERMINISTIC_POSTWRITE_FAIL",
    mjs_bytes: 388951,
    mjs_sha256: "eef0edd29a756082884de77156fab8a890ac42ee506ead4686a6baea8844c952",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: "4c94c1ddb453b4c01791f2b736e542c497673474754074121eeef63c18441d1d",
    authority_sha256: "4466a01d62ef28244692d06e1bb32800e483cfd9ecf7ad696070048f525fc9c4",
    plan_sha256: "84c321acbee350ae3e09aa34f0b4d50a75635c963309da693f15946c8cf77d46",
    attempt_id: "20260824T145804951Z-6104fe6b",
    recovery_authority: "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T145804951Z-6104fe6b",
    failure_status: "failed-closed-committed",
    failure_error: "content_guard_unexpected_write:736c3a7ef10b87840883370077268d8340fdc6e33595077913d4d3ced4c8412e:369d4677d07e3c45553a95a1e77e324420b956d8380504ae00a2480c92d1bfd7:apps/part1,node_modules/.vite-temp",
    failure_json_bytes: 3884,
    failure_json_sha256: "30ce34da32e1fefbed6fe05fdd6697858a83e2b9faa864987d0912b15f289233",
    failure_core_sha256: "34d713edfe2952f3bc50678b19f50b58c920b07c26bada713d09c6807cdeb145",
    failure_raw_sha256: "9006a29c8f47d1fb18f60f6b6f66fbb84231bf34d56efa2784de19a5180b0b9e",
    partial_manifest_sha256: "aaa34883c2b58556f4b70b85fc88f36cee634193b71982e63d944effbc0238f9",
    guard_exit_code: 0,
    backup_started: true,
    mutation_started: true,
    writes_performed: true,
    terminal_artifacts: 0,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
    recovery_mirror_status: "succeeded",
    recovery_copy_files: 238,
    recovery_copy_bytes: 91037506,
    recovery_copy_projection_sha256: "41758f861f1967be0cb74b89755d82b039efee0e7f6ab22434137a41acbc0a70",
    product_writes: 0,
    p2_p4_writes: 0,
    tts_generation: 0,
    external_mutations: 0,
    reason: "CONTENT_GUARD_TRANSIENT_DIRECTORY_MTIME_NOT_NORMALIZED",
    automatic_reuse_forbidden: true,
    apply_count: 1,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-011-VITE-TRANSIENT-DIRECTORY-MTIME-CLOSURE",
    disposition: "DETERMINISTIC_PREFLIGHT_FAIL",
    mjs_bytes: 402274,
    mjs_sha256: "7938a2edb090818e7034b4b5fa79c22dcb7b09a407f33b40d0ad23d8f406f4f8",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: null,
    authority_sha256: null,
    plan_sha256: null,
    failure_phase: "plan-preflight",
    failure_exit_code: 1,
    failure_error: "install_closure_snapshot_mismatch:projection_sha256:f9c4b3abb7590dc128320fbc7c02e8bd81f18b36da0d0538fd422914358278d2:53ab7520f00cafe3da7f72ae7ca7bc38f69c17e9934b11e56100dabd40163302",
    writes_performed: false,
    reason: "CURRENT_POSTWRITE_CLOSURE_SNAPSHOT_NOT_UPDATED",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-012-POSTWRITE-CLOSURE-AND-VITE-MTIME-CLOSURE",
    disposition: "DETERMINISTIC_PREFLIGHT_FAIL",
    mjs_bytes: 404454,
    mjs_sha256: "e64dc8060edf28590f9985e2770aa949aa112fe5d15635997ad2d0653773413b",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: null,
    authority_sha256: null,
    plan_sha256: null,
    failure_phase: "plan-toctou-preflight",
    failure_exit_code: 1,
    failure_error: "guard_producer_spine_command_drift",
    writes_performed: false,
    reason: "PLAN_END_TOCTOU_STILL_EXPECTED_CANDIDATE008_SPINE",
    automatic_reuse_forbidden: true,
    apply_count: 0,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-013-TOCTOU-SPINE-AND-VITE-MTIME-CLOSURE",
    disposition: "DETERMINISTIC_POSTWRITE_FAIL",
    mjs_bytes: 406091,
    mjs_sha256: "4c810b770d20ec191cc71dc1dcdeecdc97e8977108d2369ea20af4dbf45b7967",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: "4c94c1ddb453b4c01791f2b736e542c497673474754074121eeef63c18441d1d",
    authority_sha256: "782d341e592087ebf10a39aef221aa46b150152e15b5171e5b2faefec2325289",
    plan_sha256: "519036dcd5fa7aac4d5aacf9f81d945f383d9ccf095ac67b524569188d55ebd7",
    attempt_id: "20260824T162438647Z-20292b79",
    recovery_authority: "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T162438647Z-20292b79",
    failure_status: "failed-closed-committed",
    failure_error: "long_route_png_not_fresh_for_guard:output/part1-long-route/balanced/CH01-EV_CH01_BOSS_BROADCAST-battle-0.png:1786588365265",
    failure_json_bytes: 3815,
    failure_json_sha256: "243ef172c0b5444c6bad0ebd3c539da5f85a283d40e7438f44499dc3e587a398",
    failure_core_sha256: "8826bc5e22a94749aa530c7f8647e6ea2f3577c7e2ef89c8e7a00a89f8863096",
    failure_raw_sha256: "2cf5cc1ed7ac875234e43d54ffa2b2a79661277721de1d85332b602243a45cad",
    partial_manifest_sha256: "9f4c020de44d329a16108b587b54888a7bb841163266f6f9b6321d155970de6c",
    guard_exit_code: 0,
    backup_started: true,
    mutation_started: true,
    writes_performed: true,
    terminal_artifacts: 0,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
    recovery_mirror_status: "succeeded",
    recovery_copy_files: 238,
    recovery_copy_bytes: 91278088,
    recovery_copy_projection_sha256: "feaee78a92174ba792e7781a7c5e774d527a22d797ce5f3f606c18246bed6d2f",
    observed_long_route_png_files: 214,
    current_run_long_route_png_files: 40,
    stale_historical_long_route_png_files: 174,
    product_writes: 0,
    p2_p4_writes: 0,
    tts_generation: 0,
    external_mutations: 0,
    reason: "LONG_ROUTE_OUTPUT_SURFACE_MIXED_HISTORICAL_AND_CURRENT_PNG",
    automatic_reuse_forbidden: true,
    apply_count: 1,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-014-RUN-SCOPED-LONG-ROUTE-EVIDENCE-CLOSURE",
    disposition: "DETERMINISTIC_POSTWRITE_FAIL",
    mjs_bytes: 450744,
    mjs_sha256: "198672ed85636477895d527ea90ce1e48816dfb8f1b502d566ef1dc63903e6b9",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: "4c94c1ddb453b4c01791f2b736e542c497673474754074121eeef63c18441d1d",
    authority_sha256: "6535c87ee970b996a8cba3669ee691508e158e8ed6b433883b8c57ad16bdfeaa",
    plan_sha256: "4539362a1387833858255492c8816ec1e769a4048fe8ebec2d0d7d25e521664a",
    attempt_id: "20260824T175634997Z-6f7ae2a5",
    recovery_authority: "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T175634997Z-6f7ae2a5",
    failure_status: "failed-closed-committed",
    failure_error: "preseal_artifact_invalid_json:G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260824-donggrolgamebook-p1-9500-quality-remediation-v1\\evidence\\DonggrolGameBook\\2026-08-24\\step-01-quality-authority\\20260824T175634997Z-6f7ae2a5\\long-route-output\\balanced\\CH01-EV_CH01_APPROACH-start.png",
    failure_json_bytes: 14292,
    failure_json_sha256: "441ea47b0e27bccb5a1d0ad3c1eeba233687475b15e322c8517ecdcb3360f981",
    failure_core_sha256: "355fc62f5bfdebf2ba87381b2abeb03f2138bade3ba5da3b1d55b060aef32625",
    failure_raw_sha256: "81bf31db8d097d1bcb913836af401bce1f8b9020ebf85be60609a7f772099df8",
    partial_manifest_sha256: "9e2d42447f3cfda1cdd2ac393d9f9101bc9375c1b8608aec68a0fba682c163aa",
    content_guard_sha256: "1fe8bf2eeaba1bae0b31641a46ece596666c05342677d3e13537c0a9b8592df1",
    content_guard_raw_sha256: "6fe944cf77588b779bbf37245df24cf7fada16225c5db0ff7a687aaee797d5a0",
    preterminal_result_sha256: "0894cf6649d019c60aa161a2244493b2ae77f95dae067e31944b33d36ed70cc9",
    artifact_index_sha256: "6b3b2e4045f8030c2f53c934e22922d35c94dd2bc97fc3107b57b5c70d069658",
    run_scoped_evidence_sha256: "e7ab6a56ee7973a9b24d40f12a7f31c2875dd604b568c9118508f7a8ebb1dbb5",
    guard_exit_code: 0,
    backup_started: true,
    mutation_started: true,
    writes_performed: true,
    terminal_artifacts: 0,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
    recovery_mirror_status: "succeeded",
    recovery_copy_files: 239,
    recovery_copy_bytes: 91384859,
    recovery_copy_projection_sha256: "0a5e55645eb4654d14ebc0e887957c2c78ca86b7d52a587ec6deef78b95dd1d1",
    run_scoped_long_route_files: 44,
    run_scoped_long_route_bytes: 10660057,
    run_scoped_long_route_projection_sha256: "19570469f504e1e0ff852e82e21bfb254c05580d95636db733df1ae8481fecf6",
    product_writes: 0,
    p2_p4_writes: 0,
    tts_generation: 0,
    external_mutations: 0,
    reason: "PRESEAL_BINARY_ARTIFACT_MISCLASSIFIED_AS_JSON",
    automatic_reuse_forbidden: true,
    apply_count: 1,
  }),
  Object.freeze({
    id: "STEP01-CANDIDATE-015-BINARY-PRESEAL-ARTIFACT-CLOSURE",
    disposition: "DETERMINISTIC_POSTWRITE_FAIL",
    mjs_bytes: 461305,
    mjs_sha256: "e86affe46b79f4b5bb5a8e45de658c03dcb8f4239e805e37f28a798a0ad3a53a",
    bat_bytes: 1245,
    bat_sha256: "20dfdf29df74caf4cdb5c67e460fc4bffe7de3b15760a593e55580ada9d35bf3",
    status_sha256: "4c94c1ddb453b4c01791f2b736e542c497673474754074121eeef63c18441d1d",
    authority_sha256: "209bfe3ff2d6b8da1eb6531270c45a17bad773c245011e13393c722b00abf978",
    plan_sha256: "eb82feebc1b5f5787292fdf593a882f76ec16ff5c8c1de79df8ee1f00a9f5f98",
    attempt_id: "20260824T191047195Z-ca670815",
    recovery_authority: "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T191047195Z-ca670815",
    failure_status: "failed-closed-committed",
    failure_error: "canonical_terminal_seal_structure_invalid:TOP_LEVEL_CONTRACT_INVALID",
    failure_json_bytes: 14055,
    failure_json_sha256: "8f4a717d732754b6abf54c432030ae20d2b165f1d87389c261a4f1e2569a8e93",
    failure_core_sha256: "e4bec89e38f2d47f5440208b08f62570db76d19a380d0c6dfdacc835e0dce01f",
    failure_raw_sha256: "58353bde550d79c77354b04a00aa46a11cb3c51b92e4caedb6eaf54260b39bc2",
    partial_manifest_sha256: "b31aa99e9f8a399b8d8c40b899e2206031b982257ad03c5b7a8de76f5813bb05",
    content_guard_sha256: "639fec052bbb5218f08dbc070eb140ffc0f71f77e1a2300ffa942213e12e0f72",
    content_guard_raw_sha256: "6bba9ebac5530574fe84130b89c9d114897c70d85a4be016b6dec15c347effcf",
    preterminal_result_sha256: "cdf94ad91495679832f56797439b1704d54a43534ac04475a505885662704d15",
    artifact_index_sha256: "56042d3bb9a0e17977bfbed6c9f23a67e6c5dd896df2d8d3108112d494bc7aef",
    run_scoped_evidence_sha256: "fe780eede801c9a6631804449878069bcce28174e7a1788318107c7c195591d4",
    guard_exit_code: 0,
    backup_started: true,
    preterminal_mutation_started: false,
    failure_handler_mutation_started: true,
    writes_performed: true,
    terminal_artifacts: 0,
    terminal_seal_write_started: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
    recovery_mirror_status: "succeeded",
    recovery_copy_files: 239,
    recovery_copy_bytes: 91404854,
    recovery_copy_projection_sha256: "80d1a1284bc335165b454475a2fbff89d0671e2bcc4315d27c6cbf6c572f1ea9",
    run_scoped_long_route_files: 44,
    run_scoped_long_route_bytes: 10669725,
    run_scoped_long_route_projection_sha256: "34612e26d190b51e1de0f12e485ba4504253aa515b4efa1ea10b0db78ab9e774",
    product_writes: 0,
    p2_p4_writes: 0,
    tts_generation: 0,
    external_mutations: 0,
    reason: "MUTATION_LIFECYCLE_LATCH_NOT_SET_FOR_CONTRACT_AUDITOR_PACKAGE_WRITES",
    automatic_reuse_forbidden: true,
    apply_count: 1,
  }),
]);
const SUPERSEDED_CANDIDATE_HISTORY_SHA256 = "712d300901952a674ff449aad28e932c99f71271e38e56b6289b7b8613677f77";

const CANDIDATE_008_EVIDENCE_DIR = path.join(EVIDENCE_ROOT, "20260824T124137740Z-52277ae5");
const CANDIDATE_008_FAILURE_PATH = path.join(CANDIDATE_008_EVIDENCE_DIR, "failure.json");
const CANDIDATE_008_RECOVERY_DIR = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T124137740Z-52277ae5";
const CANDIDATE_010_EVIDENCE_DIR = path.join(EVIDENCE_ROOT, "20260824T145804951Z-6104fe6b");
const CANDIDATE_010_FAILURE_PATH = path.join(CANDIDATE_010_EVIDENCE_DIR, "failure.json");
const CANDIDATE_010_RECOVERY_DIR = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T145804951Z-6104fe6b";
const CANDIDATE_013_EVIDENCE_DIR = path.join(EVIDENCE_ROOT, "20260824T162438647Z-20292b79");
const CANDIDATE_013_FAILURE_PATH = path.join(CANDIDATE_013_EVIDENCE_DIR, "failure.json");
const CANDIDATE_013_RECOVERY_DIR = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T162438647Z-20292b79";
const CANDIDATE_014_EVIDENCE_DIR = path.join(EVIDENCE_ROOT, "20260824T175634997Z-6f7ae2a5");
const CANDIDATE_014_FAILURE_PATH = path.join(CANDIDATE_014_EVIDENCE_DIR, "failure.json");
const CANDIDATE_014_RECOVERY_DIR = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T175634997Z-6f7ae2a5";
const CANDIDATE_015_EVIDENCE_DIR = path.join(EVIDENCE_ROOT, "20260824T191047195Z-ca670815");
const CANDIDATE_015_FAILURE_PATH = path.join(CANDIDATE_015_EVIDENCE_DIR, "failure.json");
const CANDIDATE_015_RECOVERY_DIR = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-24\\p1-9500-step01-quality-authority\\20260824T191047195Z-ca670815";
const CANDIDATE_010_COMMITTED_INSTALLATION = Object.freeze({
  contract: Object.freeze({ bytes: 423136, sha256: "7f3aa15ce21c6d0bdbff89dce508f5cc156eab47b3d1ed51eb90060f09b2a46d" }),
  auditor: Object.freeze({ bytes: 216941, sha256: "ba59680c1ff6a3d7571942023c2edcbeceac7f769148c2292ec54b9c69589804" }),
  package: Object.freeze({ bytes: 158758, sha256: "5bd51e581635c06fa55b14d50848714df7a3c181ed2490ab396769d1c23b6d2e" }),
});
const CANDIDATE_010_INSTALL_SNAPSHOT = Object.freeze({
  physical_files: 180,
  physical_bytes: 7770309,
  projected_files: 180,
  projected_payload_bytes: 7475929,
  projection_manifest_bytes: 29797,
  projection_sha256: "53ab7520f00cafe3da7f72ae7ca7bc38f69c17e9934b11e56100dabd40163302",
});
const CANDIDATE_013_COMMITTED_INSTALLATION = Object.freeze({
  contract: Object.freeze({ bytes: 427581, sha256: "313db53c80223ea587233c5ba903b9423eaba1701a2234631bf73cecca81cbdd" }),
  auditor: Object.freeze({ bytes: 220913, sha256: "0e1a0739b06eb96facad3fda1958fd13b4ab3a27a901476bfbad3978ec8271e6" }),
  package: Object.freeze({ bytes: 158758, sha256: "5bd51e581635c06fa55b14d50848714df7a3c181ed2490ab396769d1c23b6d2e" }),
});
const CANDIDATE_013_INSTALL_SNAPSHOT = Object.freeze({
  physical_files: 180,
  physical_bytes: 7770309,
  projected_files: 180,
  projected_payload_bytes: 7475929,
  projection_manifest_bytes: 29797,
  projection_sha256: "f9c4b3abb7590dc128320fbc7c02e8bd81f18b36da0d0538fd422914358278d2",
});
const CANDIDATE_014_COMMITTED_INSTALLATION = Object.freeze({
  contract: Object.freeze({ bytes: 432042, sha256: "fac63c1e6aa2bbf80d3f3af93d3b18a0fb40c70589b3186c83f83c6f6b9f6564" }),
  auditor: Object.freeze({ bytes: 225250, sha256: "875aef5327a5d11a44e16ad8179bd297c97b0bf8bc8f4e333f5c3fc41ad13e8c" }),
  package: Object.freeze({ bytes: 158758, sha256: "5bd51e581635c06fa55b14d50848714df7a3c181ed2490ab396769d1c23b6d2e" }),
  long_route_producer: Object.freeze({ bytes: 14456, sha256: "7d4c775d2e675e1aaed750a98e77a1227220559944894b13e4b22bdf1747915b" }),
});
const CANDIDATE_014_INSTALL_SNAPSHOT = CANDIDATE_013_INSTALL_SNAPSHOT;
const CANDIDATE_015_COMMITTED_INSTALLATION = Object.freeze({
  contract: Object.freeze({ bytes: 435238, sha256: "502e336f02f0da6096b12bd35a843d04db8d19bb208661491511d680332dd5fa" }),
  auditor: Object.freeze({ bytes: 228057, sha256: "edef4d85bcc1303256c5fec6a3b59406b097ec10db306e5a0911e62a7ce49568" }),
  package: Object.freeze({ bytes: 158758, sha256: "5bd51e581635c06fa55b14d50848714df7a3c181ed2490ab396769d1c23b6d2e" }),
  long_route_producer: Object.freeze({ bytes: 14456, sha256: "7d4c775d2e675e1aaed750a98e77a1227220559944894b13e4b22bdf1747915b" }),
});
const CANDIDATE_015_INSTALL_SNAPSHOT = CANDIDATE_014_INSTALL_SNAPSHOT;
const CANDIDATE_008_COMMITTED_INSTALLATION = Object.freeze({
  contract: Object.freeze({ bytes: 184083, sha256: "57b8459871a37ae5363d4badce16a65adce93f9f75e9467564a8bfe62d05f2b0" }),
  auditor: Object.freeze({ bytes: 174240, sha256: "d422b14224566ae354736952468ec50dd15eecf8378eed6565d66f86098e2074" }),
  package: Object.freeze({ bytes: 158758, sha256: "1416a2a2346cabc4871679a7f1f0472e0c6b746eeca908cf8b226a2e0a928d68" }),
  current_closure: Object.freeze({ physical_files: 180, physical_bytes: 7770309, projected_files: 180, projected_payload_bytes: 7475929, projection_manifest_bytes: 29797, projection_sha256: "53ab7520f00cafe3da7f72ae7ca7bc38f69c17e9934b11e56100dabd40163302" }),
});
const CANDIDATE_008_INSTALL_SNAPSHOT = Object.freeze({ physical_files: 180, physical_bytes: 7769899, projected_files: 180, projected_payload_bytes: 7475519, projection_manifest_bytes: 29797, projection_sha256: "8b6889bb43c15bdd825c91cd97c8bdbf7b55fa44271e04ff5d1ecedb792bdf5c" });

const GUARD_DERIVED_OUTPUT_PRODUCERS = Object.freeze([
  Object.freeze({ id: "agency-outcomes", package_script: "qa:part1:agency-outcomes", package_command: "node scripts/audit-part1-agency-outcomes.mjs", producer_path: "scripts/audit-part1-agency-outcomes.mjs", producer_bytes: 15051, producer_sha256: "71b640858d49096774ad5f8431d22b0628e2139727bf584e1b0888eef2fbc0a3", json_path: "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json", markdown_path: "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.md", schema: "donggrol.part1.agency_outcome_audit.v1", check_ids: ["AGENCY-OUTCOME-001", "AGENCY-OUTCOME-002", "AGENCY-OUTCOME-003", "AGENCY-OUTCOME-004", "AGENCY-OUTCOME-005", "AGENCY-OUTCOME-006"] }),
  Object.freeze({ id: "boss-lock-teaching", package_script: "qa:part1:boss-lock-teaching", package_command: "node scripts/audit-part1-boss-lock-teaching.mjs", producer_path: "scripts/audit-part1-boss-lock-teaching.mjs", producer_bytes: 16833, producer_sha256: "cc838e4c4da9cbfc5d7f6de806d1fa7d5ca2f459af4208e2e09332c39b25b670", json_path: "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json", markdown_path: "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.md", schema: "donggrol.part1.boss_lock_teaching_audit.v1", check_ids: ["BOSS-LOCK-001", "BOSS-LOCK-002", "BOSS-LOCK-003", "BOSS-LOCK-004", "BOSS-LOCK-005", "BOSS-LOCK-006", "BOSS-LOCK-007", "BOSS-LOCK-008"] }),
  Object.freeze({ id: "ch01-first10", package_script: "qa:part1:ch01-first10", package_command: "node scripts/audit-part1-ch01-first10.mjs", producer_path: "scripts/audit-part1-ch01-first10.mjs", producer_bytes: 13134, producer_sha256: "7abadad7432a017adddf05fdc90db10cc502a5f77c0a7ea1f1126f2978561ed3", json_path: "docs/ops/PART1_CH01_FIRST10_AUDIT.json", markdown_path: "docs/ops/PART1_CH01_FIRST10_AUDIT.md", schema: "donggrol.part1.ch01_first10_audit.v1", check_ids: ["CH01-FIRST10-001", "CH01-FIRST10-002", "CH01-FIRST10-003", "CH01-FIRST10-004", "CH01-FIRST10-005", "CH01-FIRST10-006"] }),
  Object.freeze({ id: "condition-safety", package_script: "qa:part1:condition-safety", package_command: "node scripts/audit-part1-condition-safety.mjs", producer_path: "scripts/audit-part1-condition-safety.mjs", producer_bytes: 12974, producer_sha256: "98bd965a96347cc8981b8bf063d0d341220aaaf385fec96252d6c6ec6c8fee08", json_path: "docs/ops/PART1_CONDITION_SAFETY_AUDIT.json", markdown_path: "docs/ops/PART1_CONDITION_SAFETY_AUDIT.md", schema: "donggrol.part1.condition_safety_audit.v1", check_ids: ["CONDITION-001", "CONDITION-002", "CONDITION-003", "CONDITION-004"] }),
]);
const GUARD_EXISTING_OUTPUT_PRODUCERS = Object.freeze([
  Object.freeze({ id: "chapter-quality", package_script: "qa:part1:chapter-quality", package_command: "node scripts/audit-part1-chapter-quality.mjs", producer_path: "scripts/audit-part1-chapter-quality.mjs", producer_bytes: 7204, producer_sha256: "be3e3da6b75e759d4dfd45f257aabb56dd738ad08123a60a6e64a920412412c0", source_rows: Object.freeze([{ path: "scripts/audit-part1-chapter-quality.mjs", bytes: 7204, sha256: "be3e3da6b75e759d4dfd45f257aabb56dd738ad08123a60a6e64a920412412c0" }]), source_projection_sha256: "26a88a701c04e500d190b69a9f7b30e21c889c0c70dcc530a17a921ff69dbed7", output_surface: "docs/ops/PART1_CHAPTER_QUALITY.json" }),
  Object.freeze({ id: "flow", package_script: "qa:part1:flow", package_command: "node scripts/audit-part1-flow.mjs", producer_path: "scripts/audit-part1-flow.mjs", producer_bytes: 15388, producer_sha256: "32e309f3206b0231703238f8544f531e250948dfa68db9d5507b13ac2fd813c3", source_rows: Object.freeze([{ path: "scripts/audit-part1-flow.mjs", bytes: 15388, sha256: "32e309f3206b0231703238f8544f531e250948dfa68db9d5507b13ac2fd813c3" }]), source_projection_sha256: "e105b93bdaff633655c0d6378d28378d9ee3226ac5545297ee368f5bdf282770", output_surface: "output/part1-flow-audit" }),
  Object.freeze({ id: "long-route", package_script: "qa:part1:long", package_command: "node scripts/qa-part1-long-route.mjs", producer_path: "scripts/qa-part1-long-route.mjs", producer_bytes: 14456, producer_sha256: "7d4c775d2e675e1aaed750a98e77a1227220559944894b13e4b22bdf1747915b", source_rows: Object.freeze([{ path: "scripts/qa-part1-long-route.mjs", bytes: 14456, sha256: "7d4c775d2e675e1aaed750a98e77a1227220559944894b13e4b22bdf1747915b" }, { path: "scripts/part1-no-playwright-qa.mjs", bytes: 9947, sha256: "cd367a90657327a20eccfeff489b79d3f439cfec85625b703f9dd50aaac6d286" }]), source_projection_sha256: "b2c01c65fb7258accff21aa77d7b229ad36d7b3a872b37ad7750fea271478fe6", static_imports: Object.freeze([{ specifier: "./part1-no-playwright-qa.mjs", resolved_path: "scripts/part1-no-playwright-qa.mjs" }]), output_surface: "output/part1-long-route" }),
]);
const CANDIDATE_008_ENCOUNTER_AGENCY_SPINE_SCRIPT = "npm run qa:part1:encounter-patterns && npm run qa:part1:combat-choice-contract && npm run qa:part1:choice-truth:encounter && npm run qa:part1:agency-outcomes && npm run qa:part1:agency-outcomes-negative && npm run qa:part1:outcome-dom-contract && npm run qa:part1:ch01-first10 && npm run qa:part1:ch01-first10-negative && npm run qa:part1:boss-lock-teaching && npm run qa:part1:boss-lock-teaching-negative && npm run qa:part1:condition-safety && npm run qa:part1:condition-safety-negative";
const ENCOUNTER_AGENCY_SPINE_SCRIPT = "npm run qa:part1:encounter-patterns && npm run qa:part1:combat-choice-contract && npm run qa:part1:choice-truth:encounter && npm run qa:part1:agency-outcomes && npm run qa:part1:agency-outcomes-negative && npm run qa:part1:outcome-dom-contract && npm run qa:part1:ch01-first10 && npm run qa:part1:ch01-first10-negative && npm run qa:part1:condition-safety && npm run qa:part1:condition-safety-negative && npm run qa:part1:boss-lock-teaching && npm run qa:part1:boss-lock-teaching-negative";
const CONTENT_GUARD_ENV_REMOVED = Object.freeze(["P1_QA_OUT_DIR", "P1_QA_REQUIRE_PLAYWRIGHT"]);

const EXISTING_TARGETS = [
  { path: "package.json", kind: "file" },
  { path: CONTRACT_PATH, kind: "file" },
  { path: AUDITOR_PATH, kind: "file" },
  { path: LONG_ROUTE_PRODUCER_PATH, kind: "file" },
  { path: "docs/ops/PART1_CHAPTER_QUALITY.json", kind: "file" },
  ...GUARD_DERIVED_OUTPUT_PRODUCERS.flatMap((producer) => [
    { path: producer.json_path, kind: "file" },
    { path: producer.markdown_path, kind: "file" },
  ]),
  { path: OPS_MJS_PATH, kind: "file" },
  { path: OPS_BAT_PATH, kind: "file" },
  { path: "output/part1-flow-audit", kind: "directory" },
  { path: "output/part1-long-route", kind: "directory" },
];
const NEW_TARGETS = [];
const QUALITY_CLOSURE_SELECTOR = {
  version: 1,
  whole_roots: [
    "apps/part1/src",
    "public/runtime-content/part1",
    "private/story/concept_arc_01_05",
  ],
  pattern_sets: [
    "private/content/data/chapters/ch0[1-5].json",
    "private/content/ui/ch0[1-5].ui_flow.json",
    "private/content/data/part1.*.json",
    "private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH0[1-5].md",
  ],
  explicit_files: [
    "schemas/chapter_event.schema.json",
    "schemas/inventory_item.schema.json",
    "schemas/ui_flow.schema.json",
    "packages/app-runtime/src/assets/part1AssetBaseUrl.ts",
    "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
    "packages/app-runtime/src/assets/part1ImmutableMediaIndex.ts",
    "packages/app-runtime/src/assets/part1RuntimeArtOverrides.json",
    "packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts",
    "packages/app-runtime/src/assets/runtimeAssetUrls.ts",
    "packages/app-runtime/src/content/part1EndingResolver.ts",
    "packages/app-runtime/src/services/campaignHandoff.ts",
    "packages/app-runtime/src/types/game.ts",
    "packages/app-runtime/package.json",
    "packages/app-runtime/src/vite-env.d.ts",
    "packages/app-runtime/src/assets/part1ResponsiveImageManifest.json",
    "apps/part1/granite.config.ts",
    "apps/part1/index.html",
    "apps/part1/package.json",
    "apps/part1/tsconfig.json",
    "apps/part1/vite.config.ts",
    "apps/shared/createGameViteConfig.ts",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "private/content/package_manifest.json",
    "private/story/world/story-bible/FULL_NOVEL_PART1_50P_SEOUL_RECORD_LINE.md",
    "private/story/world/story-bible/NOVEL_PART1_50P_SEOUL_RECORD_LINE.md",
    "private/story/world/story-bible/PART_BIBLE_P1.md",
    "private/story/world/arc-01-20-master-outline.md",
    "private/story/world/common-npc-reappearance-matrix.md",
    "private/story/world/infected-lineage-matrix.md",
    "private/story/world/region-map-reuse-rules.md",
    "private/story/world/story-bible/ARC_MASTER_01_20.md",
    "private/story/world/story-bible/ASSET_CONTRACT_01_20.md",
    "private/story/world/story-bible/CANON_APPENDIX_01_20.md",
    "private/story/world/story-bible/CHAPTER_IMPLEMENTATION_CONTRACT.md",
    "private/story/world/story-bible/CHARACTER_NETWORK_01_20.md",
    "private/story/world/story-bible/HUB_AND_SETTLEMENT_BIBLE.md",
    "private/story/world/story-bible/INFECTED_BIBLE_01_20.md",
    "private/story/world/story-bible/NOVEL_WORLD_CANON_FOR_200P.md",
    "private/story/world/story-bible/REGISTRY_APPENDIX_01_20.md",
    "private/story/world/story-bible/STORYBOOK_200P_NOVEL_STORY_P1_P4.md",
    "private/story/world/story-bible/STORYBOOK_200P_SYNOPSIS_P1_P4.md",
    "private/story/world/story-bible/WRITERS_ROOM_20_STEP_LOCK.json",
    "private/story/world/story-bible/WRITERS_ROOM_20_STEP_LOCK.md",
    "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json",
    "docs/ops/PART1_TTS_TEXT_LOCK.json",
    "public/_headers",
    "public/_redirects",
    "public/manifest.json",
    "public/media-rights.json",
    "public/robots.txt",
    "public/service-info.html",
    "public/third-party-notices.json",
  ],
  semantic_projection_files: [
    "private/content/data/chapters.index.json",
    "private/content/data/stats.registry.json",
    "private/content/data/npc.registry.json",
    "private/content/data/enemy.registry.json",
    "private/content/data/inventory.items.json",
    "private/content/data/loot_tables.json",
    "private/content/data/encounter_tables.json",
    "packages/app-runtime/src/assets/runtimeArtOverrides.json",
    "public/runtime-content/runtime-asset-manifest.json",
  ],
  bootstrap_path: "public/runtime-content/part1/bootstrap.json",
  row_schema: { fields: ["path", "mode", "bytes", "sha256"], modes: ["whole-file", "p1-json-projection"] },
  canonicalization: "recursive-key-sorted compact JSON UTF-8 without LF; arrays preserve order",
  membership_assertions: ["chapter_order", "stats_registry", "npcs", "enemies", "items", "loot_tables", "encounter_tables"],
  excluded_surfaces: ["QA/ops/evidence except two immutable metadata files", "docs not explicitly listed", "scripts", "output", "media binaries", "E backup", "P2-P4 whole mixed packs"],
  install_snapshot_expected: {
    physical_files: 180,
    physical_bytes: 7770309,
    projected_files: 180,
    projected_payload_bytes: 7475929,
    projection_manifest_bytes: 29797,
    projection_sha256: "f9c4b3abb7590dc128320fbc7c02e8bd81f18b36da0d0538fd422914358278d2",
  },
};
const GUARD_ALLOWED_WRITES = [
  "docs/ops/PART1_CHAPTER_QUALITY.json",
  ...GUARD_DERIVED_OUTPUT_PRODUCERS.flatMap((producer) => [producer.json_path, producer.markdown_path]),
  "output/part1-flow-audit",
];
const GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS = Object.freeze([
  "apps/part1",
  "node_modules/.vite-temp",
]);
const FLOW_AUDIT_EXACT_PATHS = Object.freeze([
  "output/part1-flow-audit/browser-01-briefing.png",
  "output/part1-flow-audit/browser-02-event-ch01.png",
  "output/part1-flow-audit/browser-03-event-choice.png",
  "output/part1-flow-audit/browser-04-final-briefing.png",
  "output/part1-flow-audit/result.json",
  "output/part1-flow-audit/result.md",
]);
const LONG_ROUTE_IDS = Object.freeze(["safe", "balanced", "risky"]);
const REQUIRED_PACKAGE_SCRIPTS = {
  "ops:part1:9500-step01-quality-authority": "scripts\\ops-part1-9500-step01-quality-authority.bat",
  "qa:part1:9500-quality-contract": "node scripts/audit-part1-9500-quality-contract.mjs",
  "qa:part1:9500-quality-contract-negative": "node scripts/audit-part1-9500-quality-contract.mjs --self-test-negative",
};
const CONTENT_GUARD_SUFFIX = "npm run qa:part1:9500-quality-contract && npm run qa:part1:9500-quality-contract-negative";

const DOMAIN_DEFINITIONS = [
  ["narrative_world_foreshadowing", "Narrative, world, foreshadowing", 7480, 7300],
  ["korean_prose_context_outcomes", "Korean prose, context, outcomes", 6120, 6750],
  ["immersion_pacing_direction", "Immersion, pacing, direction", 7320, 7500],
  ["characters_npcs_relations_villains", "Characters, NPCs, relations, villains", 5480, 4300],
  ["choice_freedom_battle_fun", "Choice freedom, battle, fun", 7280, 5700],
  ["quests_items_relations_endings", "Quests, items, relations, endings", 7640, 5700],
  ["visuals_portraits_cutouts_scene_fit", "Visuals, portraits, cutouts, scene fit", 7230, 6600],
  ["mobile_ux_accessibility_audio", "Mobile UX, accessibility, audio", 8120, 7600],
  ["type_runtime_save_package", "Type, runtime, save, package", 7270, 8150],
  ["interest_completion_replay", "Interest, completion, replay", 7180, 6500],
];
const ANTI_GAMING_REASON_CODES = [
  "LEGACY_SCORE_950_REJECTED",
  "LEGACY_SCORE_954_REJECTED",
  "LEGACY_SCORE_972_REJECTED",
  "LEGACY_CURRENT_AUTHORITY_REJECTED",
  "REVIEWER_FLOOR_BELOW_9500",
  "MISSING_EVIDENCE_UNPROVEN",
  "STALE_SOURCE_FINGERPRINT",
  "DEBUG_INJECTION_NOT_NATURAL_PLAY",
  "CALIBRATION_STATE_COUNT_NOT_10000",
  "CALIBRATION_DUPLICATE_STATE",
  "CALIBRATION_NONDETERMINISTIC",
  "HUMAN_STAGE_DENOMINATOR_INVALID",
  "HUMAN_DROPOUT_EXCLUDED",
  "WILSON_INTERVAL_MISMATCH",
  "PRIVACY_RAW_PROSE_FORBIDDEN",
  "PRIVACY_IDENTIFIER_FORBIDDEN",
  "THIRD_REVIEW_CANNOT_RAISE_FLOOR",
  "P0_P1_DEFECTS_NONZERO",
  "DOMAIN_SET_INVALID",
  "SCORE_VALUE_INVALID",
  "CLAIMED_SCORE_NOT_REVIEWER_FLOOR",
  "THIRD_REVIEW_INVALID",
  "EVIDENCE_PATH_OR_HASH_INVALID",
  "HUMAN_COUNT_INVALID",
  "WILSON_SELF_ASSERTED_OR_MISMATCH",
  "PACKAGE_SOURCE_FINGERPRINT_MISMATCH",
  "CALIBRATION_GAMEPLAY_TUPLE_DUPLICATE",
  "CLAIM_PATH_INVALID",
  "EVIDENCE_SCHEMA_INVALID",
  "EVIDENCE_REFERENCE_INVALID",
  "EVIDENCE_DUPLICATE_OR_UNUSED",
  "EVIDENCE_SUBJECT_FINGERPRINT_MISMATCH",
  "REVIEWER_RECEIPT_INVALID",
  "DEFECT_LEDGER_INVALID",
  "HUMAN_RECEIPT_INVALID",
  "PRIVACY_RECEIPT_INVALID",
  "REVIEWER_RECEIPT_MISSING",
  "HUMAN_QUALITY_THRESHOLD_NOT_MET",
  "CHARACTER_DISTINCTION_THRESHOLD_NOT_MET",
  "DEVICE_EVIDENCE_INVALID",
  "ROUTE_PROTOCOL_EVIDENCE_INVALID",
  "EXTERNAL_ATTESTATION_UNVERIFIED",
];
const NEGATIVE_FIXTURE_COUNT = 68;
const CALIBRATION_SEEDS = [
  0x13579bdf, 0x2468ace0, 0x9e3779b9, 0x7f4a7c15, 0x6a09e667,
  0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x1f83d9ab,
];
const CALIBRATION_GAMEPLAY_KEYS = ["hp", "stamina", "armor", "medical", "pressure", "encounter_class", "route_strategy", "recovery_available", "retreat_available", "action_cost"];
const WILSON_Z = 1.959963984540054;
const QUALITY_HUMAN_METRICS = [
  { id: "first_meaningful_choice_180s", kind: "duration_at_most", stage_total: 24, field: "first_meaningful_choice_seconds", maximum: 180, minimum_rate: 0.95, minimum_numerator: 23 },
  { id: "uncoached_core_loop_explanation", kind: "boolean_rate", stage_total: 24, field: "uncoached_core_loop_explained", minimum_rate: 0.90, minimum_numerator: 22 },
  { id: "ch05_completion", kind: "boolean_rate", stage_total: 40, field: "ch05_completed", minimum_rate: 0.75, minimum_numerator: 30 },
  { id: "ch02_entrant_to_ch03_end", kind: "conditional_boolean_rate", stage_total: 40, eligibility_field: "ch02_entered", field: "ch03_end_reached", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "choice_consequence_comprehension", kind: "boolean_rate", stage_total: 40, field: "choice_consequence_understood", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "scroll_repetition_fatigue_complaint", kind: "boolean_rate_max", stage_total: 40, field: "scroll_repetition_fatigue_complaint", maximum_rate: 0.10, maximum_numerator: 4 },
  { id: "ending_causal_understanding", kind: "boolean_rate", stage_total: 40, field: "ending_cause_understood", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "ending_reward", kind: "mean_rating", stage_total: 40, field: "ending_reward_rating", minimum_mean: 4.2, minimum: 1, maximum: 5 },
  { id: "immediate_replay_cta", kind: "boolean_rate", stage_total: 60, field: "immediate_replay_cta", minimum_rate: 0.40, minimum_numerator: 24 },
  { id: "second_run_three_changed_choices", kind: "count_at_least_rate", stage_total: 60, field: "second_run_changed_choices", minimum_value: 3, maximum_value: 329, minimum_rate: 0.30, minimum_numerator: 18 },
  { id: "second_ending", kind: "boolean_rate", stage_total: 60, field: "second_ending_reached", minimum_rate: 0.20, minimum_numerator: 12 },
  { id: "seven_day_unprompted_return", kind: "boolean_rate", stage_total: 60, field: "seven_day_unprompted_return", minimum_rate: 0.25, minimum_numerator: 15 },
  { id: "recommendation_intent", kind: "boolean_rate", stage_total: 60, field: "recommendation_intent", minimum_rate: 0.70, minimum_numerator: 42 },
  { id: "nps", kind: "nps", stage_total: 60, field: "nps_score", minimum_score: 30, minimum: 0, maximum: 10 },
  { id: "korean_naturalness", kind: "mean_rating", stage_total: 60, field: "korean_naturalness_rating", minimum_mean: 4.7, minimum: 1, maximum: 5 },
];
const QUALITY_DEVICE_GATES = [
  { id: "physical-ios", evidence_id: "DEVICE-PHYSICAL-IOS", checks: ["launch", "touch", "layout"] },
  { id: "physical-android", evidence_id: "DEVICE-PHYSICAL-ANDROID", checks: ["launch", "touch", "layout"] },
  { id: "voiceover", evidence_id: "DEVICE-VOICEOVER", checks: ["order", "labels", "actions"] },
  { id: "talkback", evidence_id: "DEVICE-TALKBACK", checks: ["order", "labels", "actions"] },
  { id: "reduced-motion", evidence_id: "DEVICE-REDUCED-MOTION", checks: ["event-ready-100ms", "result-ready-100ms", "no-delayed-motion"] },
  { id: "zoom-200", evidence_id: "DEVICE-ZOOM-200", checks: ["reflow", "no-clipping", "controls-reachable"] },
  { id: "audio-routes", evidence_id: "DEVICE-AUDIO-ROUTES", checks: ["speaker", "headphone", "bluetooth", "silent-parity"] },
];
const QUALITY_REQUIRED_VIEWPORTS = ["360x800", "390x844", "430x932", "1440x900"];
const QUALITY_REQUIRED_ROUTE_IDS = ["strategy-rescue", "strategy-evidence", "strategy-escape", "ending-1", "ending-2", "ending-3", "ending-4", "ending-5"];
const FUTURE_REQUIRED_RAW_ARTIFACT_IDS = [
  "RAW-STEP18-TERMINAL-SEAL",
  "RAW-STEP19-TERMINAL-SEAL",
  "RAW-EXECUTABLE-BUILD-TREE-MANIFEST",
  "RAW-EXTERNAL-TRUST-REGISTRY-SEAL",
  "RAW-CODEX-EXECUTION-RECEIPTS-10",
  "RAW-AGY-PRO-EXECUTION-RECEIPTS-10",
  "RAW-REVIEWER-FINDINGS-ALL-DOMAINS",
  "RAW-DEFECT-LEDGER-DERIVED-FROM-REVIEWS",
  "RAW-BROWSER-TRANSITION-TRACES-8",
  "RAW-BROWSER-CLICK-TRACES-8",
  "RAW-BROWSER-GEOMETRY-TRACES-8",
  "RAW-PHYSICAL-DEVICE-OBSERVATIONS-7",
  "RAW-HUMAN-STUDY-ROWS-60",
  "RAW-PRODUCT-GATE-STDOUT-STDERR-EXIT",
  "RAW-PRODUCT-GATE-RECEIPTS",
];
const REVIEWER_RAW_CODEX_EVIDENCE_IDS = DOMAIN_DEFINITIONS.map((_, index) => `REVIEW-RAW-CODEX-D${String(index + 1).padStart(2, "0")}`);
const REVIEWER_RAW_AGY_EVIDENCE_IDS = DOMAIN_DEFINITIONS.map((_, index) => `REVIEW-RAW-AGY-PRO-D${String(index + 1).padStart(2, "0")}`);
const FUTURE_REVIEW_DOMAIN_BINDINGS = DOMAIN_DEFINITIONS.flatMap(([domainId], index) => {
  const ordinal = index + 1;
  const suffix = `D${String(ordinal).padStart(2, "0")}`;
  return [
    {
      linkage_id: `REVIEW-LINKAGE-CODEX-${suffix}`,
      domain_ordinal: ordinal,
      domain_id: domainId,
      reviewer_family: "codex",
      execution_bundle_id: REVIEWER_RAW_CODEX_EVIDENCE_IDS[index],
      execution_bundle_raw_artifact_id: "RAW-CODEX-EXECUTION-RECEIPTS-10",
      raw_transcript_member_id: `REVIEW-RAW-CODEX-${suffix}-TRANSCRIPT`,
      cli_receipt_member_id: `REVIEW-RAW-CODEX-${suffix}-CLI-RECEIPT`,
      score_receipt_id: `REVIEW-SCORE-CODEX-${suffix}`,
      finding_set_id: `REVIEW-FINDINGS-CODEX-${suffix}`,
      finding_set_raw_artifact_id: "RAW-REVIEWER-FINDINGS-ALL-DOMAINS",
      defect_ledger_id: "REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER",
      defect_ledger_raw_artifact_id: "RAW-DEFECT-LEDGER-DERIVED-FROM-REVIEWS",
      domain_score_gate_id: `DOMAIN:${domainId}:CODEX-AGY-FLOOR-9500`,
      executable_subject_artifact_id: "RAW-EXECUTABLE-BUILD-TREE-MANIFEST",
    },
    {
      linkage_id: `REVIEW-LINKAGE-AGY-PRO-${suffix}`,
      domain_ordinal: ordinal,
      domain_id: domainId,
      reviewer_family: "agy_pro",
      execution_bundle_id: REVIEWER_RAW_AGY_EVIDENCE_IDS[index],
      execution_bundle_raw_artifact_id: "RAW-AGY-PRO-EXECUTION-RECEIPTS-10",
      raw_transcript_member_id: `REVIEW-RAW-AGY-PRO-${suffix}-TRANSCRIPT`,
      cli_receipt_member_id: `REVIEW-RAW-AGY-PRO-${suffix}-CLI-RECEIPT`,
      score_receipt_id: `REVIEW-SCORE-AGY-PRO-${suffix}`,
      finding_set_id: `REVIEW-FINDINGS-AGY-PRO-${suffix}`,
      finding_set_raw_artifact_id: "RAW-REVIEWER-FINDINGS-ALL-DOMAINS",
      defect_ledger_id: "REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER",
      defect_ledger_raw_artifact_id: "RAW-DEFECT-LEDGER-DERIVED-FROM-REVIEWS",
      domain_score_gate_id: `DOMAIN:${domainId}:CODEX-AGY-FLOOR-9500`,
      executable_subject_artifact_id: "RAW-EXECUTABLE-BUILD-TREE-MANIFEST",
    },
  ];
});
const ALL_DOMAIN_ORDINALS = DOMAIN_DEFINITIONS.map((_, index) => index + 1);
const reviewerLinkageIdsForDomains = (domainOrdinals) => FUTURE_REVIEW_DOMAIN_BINDINGS
  .filter((row) => domainOrdinals.includes(row.domain_ordinal))
  .map((row) => row.linkage_id);
const matrixGate = (id, matrixRef, rawArtifactIds, domainOrdinals) => Object.freeze({
  id,
  matrix_ref: matrixRef,
  raw_artifact_ids: rawArtifactIds,
  reviewer_linkage_ids: reviewerLinkageIdsForDomains(domainOrdinals),
});
const PRODUCT_RAW = ["RAW-PRODUCT-GATE-STDOUT-STDERR-EXIT", "RAW-PRODUCT-GATE-RECEIPTS"];
const BROWSER_RAW = ["RAW-BROWSER-TRANSITION-TRACES-8", "RAW-BROWSER-CLICK-TRACES-8", "RAW-BROWSER-GEOMETRY-TRACES-8"];
const HUMAN_RAW = ["RAW-HUMAN-STUDY-ROWS-60"];
const DEVICE_RAW = ["RAW-PHYSICAL-DEVICE-OBSERVATIONS-7"];
const FUTURE_MATRIX_GATES = [
  matrixGate("GATE:EVENT-COUNT-370", "shared-content:event-370", PRODUCT_RAW, ALL_DOMAIN_ORDINALS),
  matrixGate("GATE:ACTIONABLE-CHOICE-329", "shared-content:actionable-choice-329", PRODUCT_RAW, [2, 5, 10]),
  matrixGate("GATE:OUTCOME-COUNT-211", "shared-content:outcome-211", PRODUCT_RAW, [2, 3, 5]),
  matrixGate("GATE:ENDING-COUNT-5", "shared-content:ending-5", PRODUCT_RAW, [1, 6, 10]),
  matrixGate("GATE:ID-ORDER-PRIORITY-DRIFT-ZERO", "shared-content:id-order-priority-drift-zero", PRODUCT_RAW, [1, 2, 5, 9]),
  matrixGate("GATE:PROTECTED-PREVIEW-48-EXACT", "shared-content:protected-preview-48-of-48", PRODUCT_RAW, [1, 2, 3]),
  matrixGate("GATE:OUTCOME-PREVIEW-EMPTY-EFFECTS-ZERO-211", "shared-content:outcome-preview-empty-effects-zero-211-of-211", PRODUCT_RAW, [2, 5, 9]),
  matrixGate("GATE:EFFECTLESS-OUTCOME-RECEIPT-POLLUTION-ZERO-211", "shared-content:effectless-outcome-receipt-pollution-zero-211", PRODUCT_RAW, [2, 5, 9]),
  matrixGate("GATE:RAW-FORMULA-UNION-OVERALL-MAX-10PCT", "shared-editorial:raw-formula-union-overall-max-10-percent", PRODUCT_RAW, [2]),
  matrixGate("GATE:RAW-FORMULA-UNION-PER-CHAPTER-MAX-12PCT", "shared-editorial:raw-formula-union-per-chapter-max-12-percent", PRODUCT_RAW, [2]),
  matrixGate("GATE:HUMAN-UNINTENDED-FORMULA-MAX-2PCT", "shared-editorial:human-confirmed-unintended-formula-max-2-percent", HUMAN_RAW, [2]),
  matrixGate("GATE:EDITABLE-PREVIEW-PATTERN-MAX-10PCT", "shared-editorial:editable-preview-pattern-max-10-percent", PRODUCT_RAW, [2]),
  matrixGate("GATE:FRAGMENT-PREVIEW-CANDIDATES-ZERO", "shared-editorial:fragment-preview-candidates-zero", PRODUCT_RAW, [2]),
  matrixGate("GATE:NARRATIVE-BLOCK-OVER-120-ZERO", "shared-editorial:narrative-block-over-120-zero", PRODUCT_RAW, [2, 3, 8]),
  matrixGate("GATE:NARRATIVE-BLOCK-OVER-100-MAX-5-DOCUMENTED", "shared-editorial:narrative-block-over-100-max-5-documented", PRODUCT_RAW, [2, 3, 8]),
  matrixGate("GATE:P1-LOCAL-ARC-RESOLVES", "domain-1:p1-local-arc-resolves", PRODUCT_RAW, [1]),
  matrixGate("GATE:FIVE-ENDINGS-CAUSAL", "domain-1:five-endings-causal", PRODUCT_RAW, [1, 6, 10]),
  matrixGate("GATE:BAEK-CLOSURE-VISIBLE", "domain-1:baek-closure-visible", PRODUCT_RAW, [1, 4]),
  matrixGate("GATE:MAJOR-CLUES-TWO-INDEPENDENT-ROUTES", "domain-1:each-major-clue-two-routes", BROWSER_RAW, [1, 5]),
  matrixGate("GATE:LONG-ARC-ANTAGONIST-NAME-FACE-LEAK-ZERO", "domain-1:name-face-leak-zero", PRODUCT_RAW, [1, 4, 7]),
  matrixGate("GATE:NEXT-ACTION-DISCOVERY-P95-5S", "domain-3:next-action-p95-at-most-5s", BROWSER_RAW, [3, 8, 10]),
  matrixGate("GATE:ROUTINE-OUTCOME-CLICKS-ZERO", "domain-3:routine-outcome-clicks-zero", BROWSER_RAW, [3, 8, 10]),
  matrixGate("GATE:PRIMARY-ROUTE-DURATION-34-42M", "domain-3:primary-route-34-to-42-minutes", BROWSER_RAW, [3, 10]),
  matrixGate("GATE:CH03-MIDPOINT-CALLBACK", "domain-3:ch03-midpoint-callback", PRODUCT_RAW, [1, 3, 4]),
  matrixGate("GATE:REDUCED-MOTION-WAIT-ZERO", "domain-3:reduced-motion-wait-zero", DEVICE_RAW, [3, 8]),
  matrixGate("GATE:SPEAKER-BLOCKS-57-RESOLVED", "character-system:speaker-blocks-57-of-57", PRODUCT_RAW, [4, 7]),
  matrixGate("GATE:WRONG-PERSON-ZERO", "character-system:wrong-person-zero", PRODUCT_RAW, [4, 7]),
  matrixGate("GATE:SPEAKER-FALLBACK-CLASSIFICATION-100PCT", "character-system:fallback-classification-100-percent", PRODUCT_RAW, [4, 7]),
  matrixGate("GATE:RUNTIME-PORTRAIT-VARIANT-BUST-INVENTORY-EXACT", "character-system:portrait-variant-bust-inventory-exact", PRODUCT_RAW, [4, 7, 9]),
  matrixGate("GATE:RELATION-AXES-13-UNIQUE-REACTIONS", "character-system:relation-axes-13-of-13-unique-reactions", PRODUCT_RAW, [4, 6]),
  matrixGate("GATE:RELATION-POSITIVE-CONTROL-TRACES-26", "character-system:relation-positive-control-traces-26-of-26", PRODUCT_RAW, [4, 6]),
  matrixGate("GATE:CHARACTER-FOUR-BEAT-ARCS-10", "domain-4:ten-four-beat-arcs", PRODUCT_RAW, [1, 4]),
  matrixGate("GATE:CHARACTER-EXCHANGES-7", "domain-4:seven-exchanges", PRODUCT_RAW, [2, 4]),
  matrixGate("GATE:VILLAIN-GATES", "domain-4:villain-gates", PRODUCT_RAW, [1, 4, 5]),
  matrixGate("GATE:CHOICE-PAIR-TRUTH-214", "gameplay:choice-pair-truth-214-of-214", PRODUCT_RAW, [5]),
  matrixGate("GATE:COPY-ONLY-CHOICES-ZERO", "gameplay:copy-only-zero", PRODUCT_RAW, [2, 5]),
  matrixGate("GATE:UNUSED-FLAG-ONLY-CHOICES-ZERO", "gameplay:unused-flag-only-zero", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:BATTLE-NO-DOMINANT-ACTION", "domain-5:no-dominant-action", PRODUCT_RAW, [5]),
  matrixGate("GATE:CROSS-NODE-DIRECT-TELEPORT-ZERO", "gameplay:cross-node-direct-teleport-zero", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:MAP-MOVES-EQUAL-VALID-EDGES", "gameplay:observed-map-moves-equal-valid-edges", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:MAP-COSTS-REAL", "domain-5:map-costs-real", PRODUCT_RAW, [5]),
  matrixGate("GATE:BATTLE-PREVIEW-EXECUTION-MISMATCH-ZERO", "gameplay:battle-preview-execution-mismatch-zero", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:BATTLE-PROBABILITY-SUM-100PCT", "gameplay:battle-probability-sum-100-percent", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:BATTLE-SOFTLOCK-ZERO-10000", "gameplay:softlock-zero-of-10000", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:RESOLVER-CALIBRATION-10000", "anti-gaming:deterministic-10000-state-manifest", PRODUCT_RAW, [5, 9]),
  matrixGate("GATE:QUESTS-27-TITLE-GOAL-ACTION-RESULT", "character-system:quests-27-of-27-aligned", PRODUCT_RAW, [1, 6]),
  matrixGate("GATE:ACTIVE-ITEMS-42-REAL-ROLE", "character-system:active-items-42-of-42-real-role", PRODUCT_RAW, [5, 6]),
  matrixGate("GATE:DORMANT-ITEMS-44-PRODUCER-LEAK-ZERO", "character-system:dormant-items-44-of-44-leak-zero", PRODUCT_RAW, [6, 9]),
  matrixGate("GATE:ENDING-DISCOVERY-LADDER-5", "domain-6:ending-5-of-5-discovery-ladder", PRODUCT_RAW, [1, 6, 10]),
  matrixGate("GATE:ENDING-RAW-FLAG-LEAK-ZERO", "character-system:ending-raw-flag-leak-zero", BROWSER_RAW, [1, 6, 8]),
  matrixGate("GATE:VISUAL-CHARACTER-DISTINCTION-27-OF-30", "domain-7:ten-character-distinction-at-least-27-of-30", HUMAN_RAW, [4, 7]),
  matrixGate("GATE:VISUAL-PAINTERLY-IDENTITY-90PCT", "domain-7:painterly-identity-at-least-90-percent", HUMAN_RAW, [7]),
  matrixGate("GATE:VISUAL-SCENE-MATCH-90PCT", "domain-7:scene-match-at-least-90-percent", HUMAN_RAW, [7]),
  matrixGate("GATE:VISUAL-REUSE-CONTRACT", "domain-7:reuse-contract-pass", PRODUCT_RAW, [7, 9]),
  matrixGate("GATE:VISUAL-MOBILE-CROP", "domain-7:mobile-crop-pass", BROWSER_RAW, [7, 8]),
  matrixGate("GATE:VIEWPORTS-4-OVERFLOW-FIXED-OVERLAP-ZERO", "mobile:four-viewports-overflow-fixed-overlap-zero", BROWSER_RAW, [7, 8, 9]),
  matrixGate("GATE:FIRST-CHOICE-ONE-SWIPE", "domain-8:first-choice-one-swipe", BROWSER_RAW, [3, 8, 10]),
  matrixGate("GATE:FIRST-CHOICE-TOP-1P25-VIEWPORT", "mobile:first-choice-top-at-most-1.25-viewport", BROWSER_RAW, [3, 8]),
  matrixGate("GATE:TOUCH-TARGET-44PX", "mobile:touch-target-below-44x44-zero", BROWSER_RAW, [8]),
  matrixGate("GATE:PRIMARY-CTA-48PX", "mobile:primary-cta-below-48px-zero", BROWSER_RAW, [8]),
  matrixGate("GATE:REDUCED-MOTION-EVENT-RESULT-100MS", "mobile:reduced-motion-event-result-readiness-100ms", DEVICE_RAW, [3, 8]),
  matrixGate("GATE:VOICEOVER", "domain-8:voiceover-pass", DEVICE_RAW, [8]),
  matrixGate("GATE:TALKBACK", "domain-8:talkback-pass", DEVICE_RAW, [8]),
  matrixGate("GATE:ZOOM-200", "domain-8:zoom-200-pass", DEVICE_RAW, [8]),
  matrixGate("GATE:APPROVED-AUDIO-ONLY", "domain-8:approved-audio-only", DEVICE_RAW, [8]),
  matrixGate("GATE:SILENT-PARITY", "domain-8:silent-parity", DEVICE_RAW, [8]),
  matrixGate("GATE:TYPECHECK-P1", "technical:typecheck-p1", PRODUCT_RAW, [9]),
  matrixGate("GATE:TYPECHECK-P2", "technical:typecheck-p2", PRODUCT_RAW, [9]),
  matrixGate("GATE:TYPECHECK-P3", "technical:typecheck-p3", PRODUCT_RAW, [9]),
  matrixGate("GATE:TYPECHECK-P4", "technical:typecheck-p4", PRODUCT_RAW, [9]),
  matrixGate("GATE:IMMUTABLE-OBJECTKEY-ROW-PATH-HASH-HEADER", "technical:immutable-objectkey-row-path-hash-header-zero-mismatch", PRODUCT_RAW, [7, 9]),
  matrixGate("GATE:PRODUCTION-DEBUG-GLOBALS-ZERO", "technical:production-window-part1-globals-zero", PRODUCT_RAW, [9]),
  matrixGate("GATE:PRIVATE-LOCALHOST-TOSS-AD-TOKENS-ZERO", "technical:private-path-localhost-toss-ad-tokens-zero", PRODUCT_RAW, [9]),
  matrixGate("GATE:CSP-EXACT-ALLOWLIST", "requirements:csp-exact-allowlist", PRODUCT_RAW, [9]),
  matrixGate("GATE:HARD-RESET-NO-RESURRECTION", "requirements:hard-reset-no-resurrection", PRODUCT_RAW, [9]),
  matrixGate("GATE:CORRUPTION-RECOVERY", "requirements:ordinary-corruption-recovery", PRODUCT_RAW, [9]),
  matrixGate("GATE:OFFLINE-CONTRACT-TRUTH", "requirements:offline-contract-truth", PRODUCT_RAW, [9]),
  matrixGate("GATE:PACKAGE-MAX-60-MIB", "technical:package-max-60-mib", PRODUCT_RAW, [7, 9]),
  matrixGate("GATE:IMAGE-PAYLOAD-INTERNAL-TARGET-55-MIB", "technical:image-payload-internal-target-55-mib", PRODUCT_RAW, [7, 9]),
  matrixGate("GATE:WEB-VITALS-LCP-2P5S-THREE-RUNS", "technical:normal-lcp-at-most-2.5s-each-three-runs", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:WEB-VITALS-CLS-0P1-THREE-RUNS", "technical:normal-cls-at-most-0.1-each-three-runs", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:WEB-VITALS-INP-200MS-THREE-RUNS", "technical:normal-inp-at-most-200ms-each-three-runs", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:SLOW3G-CPU4X-CTA-MEDIAN-8S", "technical:slow3g-cpu4x-cta-median-at-most-8s", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:SLOW3G-CPU4X-CTA-WORST-10S", "technical:slow3g-cpu4x-cta-worst-at-most-10s", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:SLOW3G-CPU4X-CRITICAL-TRANSFER-350KB", "technical:slow3g-cpu4x-critical-transfer-at-most-350kb", BROWSER_RAW, [8, 9]),
  matrixGate("GATE:PRIMARY-DECISIONS-36-50", "gameplay:primary-decisions-36-to-50", BROWSER_RAW, [3, 5, 10]),
  matrixGate("GATE:COMBAT-ACTIONS-MAX-45", "gameplay:combat-actions-at-most-45", BROWSER_RAW, [3, 5, 10]),
  matrixGate("GATE:MAP-ACTIONS-20-30-OR-PROVEN-MINIMUM", "gameplay:map-actions-20-to-30-or-proven-minimum", BROWSER_RAW, [3, 5, 10]),
  matrixGate("GATE:PRIMARY-TAPS-MEDIAN-125", "gameplay:primary-taps-median-at-most-125", BROWSER_RAW, [3, 8, 10]),
  matrixGate("GATE:PRIMARY-TAPS-P95-145", "gameplay:primary-taps-p95-at-most-145", BROWSER_RAW, [3, 8, 10]),
  matrixGate("GATE:REQUIRED-CLUE-LOSS-ZERO", "gameplay:required-clue-loss-zero", BROWSER_RAW, [1, 5, 10]),
  matrixGate("GATE:HUMAN-CUMULATIVE-UNIQUE-60", "human:cumulative-unique-12-plus-12-plus-16-plus-20", HUMAN_RAW, [10]),
  matrixGate("GATE:HUMAN-STARTED-DROPOUT-DENOMINATOR", "human:started-dropouts-remain-in-denominators", HUMAN_RAW, [10]),
  matrixGate("GATE:HUMAN-N-N-WILSON-EXACT", "human:exact-n-over-N-and-95-percent-wilson", HUMAN_RAW, [10]),
  matrixGate("GATE:HUMAN-PRIVACY-BOUNDARIES", "human:privacy-boundaries", HUMAN_RAW, [8, 9, 10]),
  ...QUALITY_HUMAN_METRICS.map((metric) => matrixGate(
    `HUMAN:${metric.id}`,
    `human-metric:${metric.id}`,
    HUMAN_RAW,
    metric.id === "korean_naturalness" ? [2] : metric.id.includes("ending") ? [1, 6, 10] : [3, 8, 10],
  )),
  ...QUALITY_DEVICE_GATES.map((gate) => matrixGate(`DEVICE:${gate.id}`, `device-surface:${gate.id}`, DEVICE_RAW, [7, 8, 9])),
  ...QUALITY_REQUIRED_ROUTE_IDS.map((id) => matrixGate(`ROUTE:${id}`, `natural-visible-dom-route:${id}`, BROWSER_RAW, [1, 3, 5, 6, 10])),
];
const FUTURE_DOMAIN_SCORE_GATE_IDS = DOMAIN_DEFINITIONS.map(([id]) => `DOMAIN:${id}:CODEX-AGY-FLOOR-9500`);
const FUTURE_GATE_REGISTRY_IDS = [
  ...FUTURE_MATRIX_GATES.map((gate) => gate.id),
  ...FUTURE_DOMAIN_SCORE_GATE_IDS,
];
const FUTURE_ACTIVATION_PREREQUISITES = [
  { id: "FAP-001-STEP18-TERMINAL-SEAL", evidence_ids: ["RAW-STEP18-TERMINAL-SEAL"], exact_count: 1 },
  { id: "FAP-002-STEP19-TERMINAL-SEAL", evidence_ids: ["RAW-STEP19-TERMINAL-SEAL"], exact_count: 1 },
  { id: "FAP-003-STEP18-EXECUTABLE-BUILD-TREE-MANIFEST", evidence_ids: ["STEP18-EXECUTABLE-BUILD-MANIFEST", "STEP18-EXECUTABLE-TREE-MANIFEST"], exact_count: 2 },
  { id: "FAP-004-EXTERNAL-TRUST-REGISTRY-SEAL", evidence_ids: ["RAW-EXTERNAL-TRUST-REGISTRY-SEAL"], exact_count: 1 },
  { id: "FAP-005-CODEX-RAW-TRANSCRIPT-CLI-RECEIPTS-10", evidence_ids: REVIEWER_RAW_CODEX_EVIDENCE_IDS, exact_count: 10 },
  { id: "FAP-006-AGY-PRO-RAW-TRANSCRIPT-CLI-RECEIPTS-10", evidence_ids: REVIEWER_RAW_AGY_EVIDENCE_IDS, exact_count: 10 },
  { id: "FAP-007-REVIEWER-FINDING-SETS-20", evidence_ids: FUTURE_REVIEW_DOMAIN_BINDINGS.map((row) => row.finding_set_id), exact_count: 20 },
  { id: "FAP-008-DEFECT-FINDINGS-LEDGER-DERIVED-FROM-REVIEWS", evidence_ids: ["REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER"], exact_count: 1 },
  { id: "FAP-009-SPEAKER-BLOCKS-57", evidence_ids: ["GATE-SPEAKER-BLOCKS-57"], exact_count: 1 },
  { id: "FAP-010-EFFECTLESS-OUTCOME-RECEIPTS-211", evidence_ids: ["GATE-EFFECTLESS-OUTCOME-RECEIPTS-211"], exact_count: 1 },
  { id: "FAP-011-ACTIONABLE-CHOICES-329", evidence_ids: ["GATE-ACTIONABLE-CHOICES-329"], exact_count: 1 },
  { id: "FAP-012-MULTI-CHOICE-PAIRS-214", evidence_ids: ["GATE-MULTI-CHOICE-PAIRS-214"], exact_count: 1 },
  { id: "FAP-013-QUESTS-27", evidence_ids: ["GATE-QUESTS-27"], exact_count: 1 },
  { id: "FAP-014-ACTIVE-DORMANT-ITEMS-42-44", evidence_ids: ["GATE-ACTIVE-ITEMS-42", "GATE-DORMANT-ITEMS-44"], exact_count: 2 },
  { id: "FAP-015-RELATIONS-13-TRACES-26", evidence_ids: ["GATE-RELATIONS-13", "GATE-RELATION-TRACES-26"], exact_count: 2 },
  { id: "FAP-016-ENDINGS-5", evidence_ids: ["GATE-ENDINGS-5"], exact_count: 1 },
  { id: "FAP-017-TYPECHECK-4-OF-4", evidence_ids: ["TYPECHECK-P1", "TYPECHECK-P2", "TYPECHECK-P3", "TYPECHECK-P4"], exact_count: 4 },
  { id: "FAP-018-IMMUTABLE-OBJECTKEY-END-TO-END", evidence_ids: ["GATE-IMMUTABLE-OBJECTKEY-END-TO-END"], exact_count: 1 },
  { id: "FAP-019-PRODUCTION-DEBUG-GLOBALS-ZERO", evidence_ids: ["GATE-PRODUCTION-DEBUG-GLOBALS-ZERO"], exact_count: 1 },
  { id: "FAP-020-CSP-EXACT-ALLOWLIST", evidence_ids: ["GATE-CSP-EXACT-ALLOWLIST"], exact_count: 1 },
  { id: "FAP-021-RESET-RECOVERY-OFFLINE-TRUTH", evidence_ids: ["GATE-RESET-RECOVERY-OFFLINE-TRUTH"], exact_count: 1 },
  { id: "FAP-022-BATTLE-MAP-RESOLVERS", evidence_ids: ["GATE-BATTLE-RESOLVER", "GATE-MAP-TRAVEL"], exact_count: 2 },
  { id: "FAP-023-RESOLVER-CALIBRATION-10000", evidence_ids: ["GATE-RESOLVER-CALIBRATION-10000"], exact_count: 1 },
  { id: "FAP-024-MOBILE-TOUCH-ARIA", evidence_ids: ["GATE-MOBILE-GEOMETRY", "GATE-TOUCH-TARGETS", "GATE-ARIA-KEYBOARD-SCREENREADER"], exact_count: 3 },
  { id: "FAP-025-WEB-VITALS-SLOW3G", evidence_ids: ["GATE-WEB-VITALS-NORMAL-THREE-RUNS", "GATE-SLOW3G-CPU4X"], exact_count: 2 },
  { id: "FAP-026-DEVICE-EVIDENCE-7", evidence_ids: QUALITY_DEVICE_GATES.map((row) => row.evidence_id), exact_count: 7 },
  { id: "FAP-027-NATURAL-VISIBLE-DOM-ROUTES-8", evidence_ids: QUALITY_REQUIRED_ROUTE_IDS.map((id) => `ROUTE-RAW-${id.toUpperCase()}`), exact_count: 8 },
  { id: "FAP-028-CUMULATIVE-HUMAN-RAW-EVIDENCE-60", evidence_ids: ["HUMAN-RAW-CUMULATIVE-60"], exact_count: 1 },
  { id: "FAP-029-PRODUCT-GATE-RAW-CAPTURES", evidence_ids: ["RAW-PRODUCT-GATE-STDOUT-STDERR-EXIT", "RAW-PRODUCT-GATE-RECEIPTS"], exact_count: 2 },
];
const futureJsonSha256 = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
const FUTURE_TRUST_ACTIVATION = Object.freeze({
  registry_state: "EMPTY",
  trust_anchors: [],
  activation_enabled: false,
  current_claim_terminal_reason: "EXTERNAL_ATTESTATION_UNVERIFIED",
  current_claim_exit_nonzero: true,
  current_claim_quality_state: "QUALITY_HOLD",
  current_claim_description_forbidden: "structure-valid",
  future_contract_version_required: true,
  separate_activation_approval_required: true,
  future_authority_steps: ["STEP-18", "STEP-19"],
  required_terminal_seal_ids: ["RAW-STEP18-TERMINAL-SEAL", "RAW-STEP19-TERMINAL-SEAL"],
  all_evidence_one_exact_executable_package_sha256: true,
  executable_subject: { authority_step: "STEP-18", activation_step: "STEP-19", artifact_id: "RAW-EXECUTABLE-BUILD-TREE-MANIFEST", hash_field: "executable_build_tree_manifest_sha256", package_json_hash_is_not_executable_subject: true },
  prerequisites: FUTURE_ACTIVATION_PREREQUISITES,
  prerequisite_count: FUTURE_ACTIVATION_PREREQUISITES.length,
  prerequisite_ids: FUTURE_ACTIVATION_PREREQUISITES.map((row) => row.id),
  prerequisite_projection_sha256: futureJsonSha256(FUTURE_ACTIVATION_PREREQUISITES),
  required_raw_artifact_ids: FUTURE_REQUIRED_RAW_ARTIFACT_IDS,
  required_raw_artifact_count: FUTURE_REQUIRED_RAW_ARTIFACT_IDS.length,
  required_raw_artifact_projection_sha256: futureJsonSha256(FUTURE_REQUIRED_RAW_ARTIFACT_IDS),
  review_domain_bindings: FUTURE_REVIEW_DOMAIN_BINDINGS,
  review_domain_binding_count: FUTURE_REVIEW_DOMAIN_BINDINGS.length,
  review_domain_binding_projection_sha256: futureJsonSha256(FUTURE_REVIEW_DOMAIN_BINDINGS),
  matrix_gates: FUTURE_MATRIX_GATES,
  matrix_gate_count: FUTURE_MATRIX_GATES.length,
  matrix_gate_projection_sha256: futureJsonSha256(FUTURE_MATRIX_GATES),
  required_gate_registry_ids: FUTURE_GATE_REGISTRY_IDS,
  required_gate_registry_count: FUTURE_GATE_REGISTRY_IDS.length,
  required_gate_registry_projection_sha256: futureJsonSha256(FUTURE_GATE_REGISTRY_IDS),
  exact_sets_complete_and_duplicate_free: true,
  reviewer_raw_linkage: {
    required_fields: ["raw_transcript_bytes_sha256", "cli_argv", "cli_executable_sha256", "cli_version", "review_packet_sha256", "stdout_sha256", "stderr_sha256", "exit_code", "signal", "started_at_utc", "completed_at_utc"],
    exact_domain_binding_ids: FUTURE_REVIEW_DOMAIN_BINDINGS.map((row) => row.linkage_id),
    exact_domain_binding_count: FUTURE_REVIEW_DOMAIN_BINDINGS.length,
    receipt_scores_derived_from_raw_transcript: true,
    closed_schema: true,
    self_declared_independence_boolean_is_not_a_trust_anchor: true,
  },
  defect_ledger_linkage: { ledger_id: "REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER", exact_finding_set_ids: FUTURE_REVIEW_DOMAIN_BINDINGS.map((row) => row.finding_set_id), exact_finding_set_count: FUTURE_REVIEW_DOMAIN_BINDINGS.length, derived_from_all_reviewer_findings: true, reviewer_finding_ids_exact_and_exhaustive: true, orphan_or_unreferenced_finding_rejected: true },
  raw_route_linkage: { dom_queries_geometry_input_and_monotonic_time_are_raw_artifacts: true, aggregate_only_receipts_rejected: true, route_ids_exact: QUALITY_REQUIRED_ROUTE_IDS },
  raw_human_linkage: { cumulative_unique_participants: 60, closed_schema: true, raw_prose_forbidden: true, identifiers_forbidden: true, network_analytics_forbidden: true },
  raw_device_linkage: { gate_ids_exact: QUALITY_DEVICE_GATES.map((row) => row.id), observation_artifacts_required: true, self_declared_physical_boolean_is_not_a_trust_anchor: true },
});

function assertExactUniqueStrings(values, label) {
  if (!Array.isArray(values) || values.some((value) => typeof value !== "string" || value.length === 0) || new Set(values).size !== values.length) {
    throw new Error(`future_activation_invalid_unique_set:${label}`);
  }
}

function validateCandidateIdentityAndHistory() {
  const expectedIds = ["STEP01-CANDIDATE-001", "STEP01-CANDIDATE-002", "STEP01-CANDIDATE-003-TRUST-DISABLED-CLAIM", "STEP01-CANDIDATE-004-FUTURE-ACTIVATION-CLOSURE", "STEP01-CANDIDATE-005-RECOVERY-PATH-CLOSURE", "STEP01-CANDIDATE-006-LOCALE-INDEPENDENT-REPARSE-PROBE", "STEP01-CANDIDATE-007-FAILURE-EVIDENCE-ORDERING", "STEP01-CANDIDATE-008-HISTORY-INIT-ORDER", "STEP01-CANDIDATE-009-CONTENT-GUARD-DERIVED-OUTPUT-CLOSURE", "STEP01-CANDIDATE-010-DERIVED-OUTPUT-SEMANTIC-CLOSURE", "STEP01-CANDIDATE-011-VITE-TRANSIENT-DIRECTORY-MTIME-CLOSURE", "STEP01-CANDIDATE-012-POSTWRITE-CLOSURE-AND-VITE-MTIME-CLOSURE", "STEP01-CANDIDATE-013-TOCTOU-SPINE-AND-VITE-MTIME-CLOSURE", "STEP01-CANDIDATE-014-RUN-SCOPED-LONG-ROUTE-EVIDENCE-CLOSURE", "STEP01-CANDIDATE-015-BINARY-PRESEAL-ARTIFACT-CLOSURE"];
  const preflightFailure = SUPERSEDED_CANDIDATE_HISTORY[6];
  const committedFailure = SUPERSEDED_CANDIDATE_HISTORY[7];
  const candidate009Failure = SUPERSEDED_CANDIDATE_HISTORY[8];
  const candidate010Failure = SUPERSEDED_CANDIDATE_HISTORY[9];
  const candidate011Failure = SUPERSEDED_CANDIDATE_HISTORY[10];
  const candidate012Failure = SUPERSEDED_CANDIDATE_HISTORY[11];
  const candidate013Failure = SUPERSEDED_CANDIDATE_HISTORY[12];
  const candidate014Failure = SUPERSEDED_CANDIDATE_HISTORY[13];
  const candidate015Failure = SUPERSEDED_CANDIDATE_HISTORY[14];
  if (CANDIDATE_ID !== "STEP01-CANDIDATE-016-MUTATION-LIFECYCLE-LATCH-CLOSURE"
    || JSON.stringify(SUPERSEDED_CANDIDATE_HISTORY.map((row) => row.id)) !== JSON.stringify(expectedIds)
    || SUPERSEDED_CANDIDATE_HISTORY.length !== 15
    || SUPERSEDED_CANDIDATE_HISTORY.slice(0, 6).some((row) => row.disposition !== "DETERMINISTIC_FAIL" || row.apply_count !== 0 || row.automatic_reuse_forbidden !== true || !HASH_RE.test(row.mjs_sha256) || !HASH_RE.test(row.bat_sha256) || !HASH_RE.test(row.status_sha256) || !HASH_RE.test(row.authority_sha256) || !HASH_RE.test(row.plan_sha256))
    || preflightFailure.disposition !== "DETERMINISTIC_FAIL" || preflightFailure.apply_count !== 0 || preflightFailure.automatic_reuse_forbidden !== true
    || !HASH_RE.test(preflightFailure.mjs_sha256) || !HASH_RE.test(preflightFailure.bat_sha256)
    || preflightFailure.status_sha256 !== null || preflightFailure.authority_sha256 !== null || preflightFailure.plan_sha256 !== null
    || preflightFailure.failure_phase !== "module-initialization" || preflightFailure.failure_exit_code !== 1
    || preflightFailure.failure_error !== "ReferenceError: Cannot access 'shaStable' before initialization" || preflightFailure.writes_performed !== false
    || committedFailure.disposition !== "DETERMINISTIC_POSTWRITE_FAIL" || committedFailure.apply_count !== 1 || committedFailure.automatic_reuse_forbidden !== true
    || committedFailure.attempt_id !== "20260824T124137740Z-52277ae5" || committedFailure.failure_status !== "failed-closed-committed"
    || committedFailure.guard_exit_code !== 0 || committedFailure.backup_started !== true || committedFailure.mutation_started !== true || committedFailure.writes_performed !== true
    || committedFailure.terminal_artifacts !== 0 || committedFailure.terminal_seal_write_started !== false || committedFailure.terminal_seal_readback_verified !== false
    || committedFailure.terminal_state_transitions !== 0 || committedFailure.terminal_outcome !== "NOT_STARTED" || committedFailure.terminal_authority_valid !== false
    || committedFailure.recovery_authority !== CANDIDATE_008_RECOVERY_DIR
    || shaStable(committedFailure) !== "9752d7ced51c4e4e34edb543d36bd60d8e4a8e626bd026872f9451e352712153"
    || candidate009Failure.disposition !== "DETERMINISTIC_PREFLIGHT_FAIL" || candidate009Failure.apply_count !== 0 || candidate009Failure.automatic_reuse_forbidden !== true
    || candidate009Failure.status_sha256 !== null || candidate009Failure.authority_sha256 !== null || candidate009Failure.plan_sha256 !== null
    || candidate009Failure.mjs_bytes !== 303845 || candidate009Failure.mjs_sha256 !== "304c52c14c26ee970f15718cfa56bae1927e12b98063894cef84a6b5db324a8f"
    || candidate009Failure.failure_phase !== "plan-preflight" || candidate009Failure.failure_exit_code !== 1
    || candidate009Failure.failure_error !== "guard_producer_not_exactly_once_in_spine:agency-outcomes" || candidate009Failure.writes_performed !== false
    || shaStable(candidate009Failure) !== "0c74cf3088f3f9626da35be639847e16efcbd886cf709af3b30a924f1a8f595a"
    || candidate010Failure.disposition !== "DETERMINISTIC_POSTWRITE_FAIL" || candidate010Failure.apply_count !== 1 || candidate010Failure.automatic_reuse_forbidden !== true
    || candidate010Failure.attempt_id !== "20260824T145804951Z-6104fe6b" || candidate010Failure.failure_status !== "failed-closed-committed"
    || candidate010Failure.guard_exit_code !== 0 || candidate010Failure.backup_started !== true || candidate010Failure.mutation_started !== true || candidate010Failure.writes_performed !== true
    || candidate010Failure.terminal_artifacts !== 0 || candidate010Failure.terminal_seal_write_started !== false || candidate010Failure.terminal_seal_readback_verified !== false
    || candidate010Failure.terminal_state_transitions !== 0 || candidate010Failure.terminal_outcome !== "NOT_STARTED" || candidate010Failure.terminal_authority_valid !== false
    || candidate010Failure.recovery_authority !== CANDIDATE_010_RECOVERY_DIR || candidate010Failure.product_writes !== 0 || candidate010Failure.p2_p4_writes !== 0
    || candidate010Failure.tts_generation !== 0 || candidate010Failure.external_mutations !== 0
    || shaStable(candidate010Failure) !== "486a60f2bfd6300b53a2725160c77c8a2d86c544acd8286b8c5065c747f8cb87"
    || candidate011Failure.disposition !== "DETERMINISTIC_PREFLIGHT_FAIL" || candidate011Failure.apply_count !== 0 || candidate011Failure.automatic_reuse_forbidden !== true
    || candidate011Failure.status_sha256 !== null || candidate011Failure.authority_sha256 !== null || candidate011Failure.plan_sha256 !== null
    || candidate011Failure.mjs_bytes !== 402274 || candidate011Failure.mjs_sha256 !== "7938a2edb090818e7034b4b5fa79c22dcb7b09a407f33b40d0ad23d8f406f4f8"
    || candidate011Failure.failure_phase !== "plan-preflight" || candidate011Failure.failure_exit_code !== 1
    || candidate011Failure.failure_error !== "install_closure_snapshot_mismatch:projection_sha256:f9c4b3abb7590dc128320fbc7c02e8bd81f18b36da0d0538fd422914358278d2:53ab7520f00cafe3da7f72ae7ca7bc38f69c17e9934b11e56100dabd40163302" || candidate011Failure.writes_performed !== false
    || shaStable(candidate011Failure) !== "ce7bdea1ce807a612b6761512f679ad38e51ad007087f2ffdd9cd3781d5b2f03"
    || candidate012Failure.disposition !== "DETERMINISTIC_PREFLIGHT_FAIL" || candidate012Failure.apply_count !== 0 || candidate012Failure.automatic_reuse_forbidden !== true
    || candidate012Failure.status_sha256 !== null || candidate012Failure.authority_sha256 !== null || candidate012Failure.plan_sha256 !== null
    || candidate012Failure.mjs_bytes !== 404454 || candidate012Failure.mjs_sha256 !== "e64dc8060edf28590f9985e2770aa949aa112fe5d15635997ad2d0653773413b"
    || candidate012Failure.failure_phase !== "plan-toctou-preflight" || candidate012Failure.failure_exit_code !== 1
    || candidate012Failure.failure_error !== "guard_producer_spine_command_drift" || candidate012Failure.writes_performed !== false
    || shaStable(candidate012Failure) !== "f3f1ba11712305301bf394ca68451290b24ca8f3b6f04e9129d0c61318c27de9"
    || candidate013Failure.disposition !== "DETERMINISTIC_POSTWRITE_FAIL" || candidate013Failure.apply_count !== 1 || candidate013Failure.automatic_reuse_forbidden !== true
    || candidate013Failure.attempt_id !== "20260824T162438647Z-20292b79" || candidate013Failure.failure_status !== "failed-closed-committed"
    || candidate013Failure.guard_exit_code !== 0 || candidate013Failure.backup_started !== true || candidate013Failure.mutation_started !== true || candidate013Failure.writes_performed !== true
    || candidate013Failure.terminal_artifacts !== 0 || candidate013Failure.terminal_seal_write_started !== false || candidate013Failure.terminal_seal_readback_verified !== false
    || candidate013Failure.terminal_state_transitions !== 0 || candidate013Failure.terminal_outcome !== "NOT_STARTED" || candidate013Failure.terminal_authority_valid !== false
    || candidate013Failure.recovery_authority !== CANDIDATE_013_RECOVERY_DIR || candidate013Failure.recovery_copy_files !== 238 || candidate013Failure.recovery_copy_bytes !== 91278088
    || candidate013Failure.observed_long_route_png_files !== 214 || candidate013Failure.current_run_long_route_png_files !== 40 || candidate013Failure.stale_historical_long_route_png_files !== 174
    || candidate013Failure.product_writes !== 0 || candidate013Failure.p2_p4_writes !== 0 || candidate013Failure.tts_generation !== 0 || candidate013Failure.external_mutations !== 0
    || shaStable(candidate013Failure) !== "9bfed5d80b37d36139ae972be0bc79809a7193814d080d6c43c480878fabfe40"
    || candidate014Failure.disposition !== "DETERMINISTIC_POSTWRITE_FAIL" || candidate014Failure.apply_count !== 1 || candidate014Failure.automatic_reuse_forbidden !== true
    || candidate014Failure.attempt_id !== "20260824T175634997Z-6f7ae2a5" || candidate014Failure.failure_status !== "failed-closed-committed"
    || candidate014Failure.guard_exit_code !== 0 || candidate014Failure.backup_started !== true || candidate014Failure.mutation_started !== true || candidate014Failure.writes_performed !== true
    || candidate014Failure.terminal_artifacts !== 0 || candidate014Failure.terminal_seal_write_started !== false || candidate014Failure.terminal_seal_readback_verified !== false
    || candidate014Failure.terminal_state_transitions !== 0 || candidate014Failure.terminal_outcome !== "NOT_STARTED" || candidate014Failure.terminal_authority_valid !== false
    || candidate014Failure.recovery_authority !== CANDIDATE_014_RECOVERY_DIR || candidate014Failure.recovery_copy_files !== 239 || candidate014Failure.recovery_copy_bytes !== 91384859
    || candidate014Failure.run_scoped_long_route_files !== 44 || candidate014Failure.run_scoped_long_route_bytes !== 10660057
    || candidate014Failure.product_writes !== 0 || candidate014Failure.p2_p4_writes !== 0 || candidate014Failure.tts_generation !== 0 || candidate014Failure.external_mutations !== 0
    || shaStable(candidate014Failure) !== "4e01ea20c6664351f2979415b616e0d685bbaf88d4c65a91f57c9f05590bcc3b"
    || candidate015Failure.disposition !== "DETERMINISTIC_POSTWRITE_FAIL" || candidate015Failure.apply_count !== 1 || candidate015Failure.automatic_reuse_forbidden !== true
    || candidate015Failure.attempt_id !== "20260824T191047195Z-ca670815" || candidate015Failure.failure_status !== "failed-closed-committed"
    || candidate015Failure.guard_exit_code !== 0 || candidate015Failure.backup_started !== true || candidate015Failure.preterminal_mutation_started !== false || candidate015Failure.failure_handler_mutation_started !== true || candidate015Failure.writes_performed !== true
    || candidate015Failure.terminal_artifacts !== 0 || candidate015Failure.terminal_seal_write_started !== false || candidate015Failure.terminal_seal_readback_verified !== false
    || candidate015Failure.terminal_state_transitions !== 0 || candidate015Failure.terminal_outcome !== "NOT_STARTED" || candidate015Failure.terminal_authority_valid !== false
    || candidate015Failure.recovery_authority !== CANDIDATE_015_RECOVERY_DIR || candidate015Failure.recovery_copy_files !== 239 || candidate015Failure.recovery_copy_bytes !== 91404854
    || candidate015Failure.run_scoped_long_route_files !== 44 || candidate015Failure.run_scoped_long_route_bytes !== 10669725
    || candidate015Failure.product_writes !== 0 || candidate015Failure.p2_p4_writes !== 0 || candidate015Failure.tts_generation !== 0 || candidate015Failure.external_mutations !== 0
    || shaStable(candidate015Failure) !== "904cc6e64adffc4f16e214dd31fb4aab10964db4669421acd289064f732554b6"
    || shaStable(SUPERSEDED_CANDIDATE_HISTORY) !== SUPERSEDED_CANDIDATE_HISTORY_SHA256) {
    throw new Error("candidate_identity_or_history_invalid");
  }
}

function validateFutureActivationContract(value) {
  if (value.registry_state !== "EMPTY" || value.activation_enabled !== false || value.trust_anchors.length !== 0
    || JSON.stringify(value.future_authority_steps) !== JSON.stringify(["STEP-18", "STEP-19"])
    || JSON.stringify(value.required_terminal_seal_ids) !== JSON.stringify(["RAW-STEP18-TERMINAL-SEAL", "RAW-STEP19-TERMINAL-SEAL"])
    || value.executable_subject?.authority_step !== "STEP-18" || value.executable_subject?.activation_step !== "STEP-19"
    || value.executable_subject?.artifact_id !== "RAW-EXECUTABLE-BUILD-TREE-MANIFEST"
    || value.executable_subject?.package_json_hash_is_not_executable_subject !== true) throw new Error("future_activation_authority_steps_invalid");
  assertExactUniqueStrings(value.prerequisite_ids, "prerequisite_ids");
  assertExactUniqueStrings(value.required_raw_artifact_ids, "required_raw_artifact_ids");
  assertExactUniqueStrings(value.required_gate_registry_ids, "required_gate_registry_ids");
  if (value.prerequisite_count !== value.prerequisites.length || value.prerequisite_ids.length !== value.prerequisite_count
    || value.required_raw_artifact_count !== value.required_raw_artifact_ids.length
    || value.required_gate_registry_count !== value.required_gate_registry_ids.length
    || value.review_domain_binding_count !== value.review_domain_bindings.length
    || value.matrix_gate_count !== value.matrix_gates.length
    || value.prerequisite_projection_sha256 !== futureJsonSha256(value.prerequisites)
    || value.required_raw_artifact_projection_sha256 !== futureJsonSha256(value.required_raw_artifact_ids)
    || value.review_domain_binding_projection_sha256 !== futureJsonSha256(value.review_domain_bindings)
    || value.matrix_gate_projection_sha256 !== futureJsonSha256(value.matrix_gates)
    || value.required_gate_registry_projection_sha256 !== futureJsonSha256(value.required_gate_registry_ids)) throw new Error("future_activation_count_or_hash_invalid");
  for (const row of value.prerequisites) {
    assertExactUniqueStrings(row.evidence_ids, `prerequisite:${row.id}`);
    if (row.exact_count !== row.evidence_ids.length) throw new Error(`future_activation_prerequisite_count_invalid:${row.id}`);
  }
  const bindingIds = value.review_domain_bindings.map((row) => row.linkage_id);
  const findingIds = value.review_domain_bindings.map((row) => row.finding_set_id);
  const transcriptIds = value.review_domain_bindings.map((row) => row.raw_transcript_member_id);
  const cliReceiptIds = value.review_domain_bindings.map((row) => row.cli_receipt_member_id);
  const scoreReceiptIds = value.review_domain_bindings.map((row) => row.score_receipt_id);
  for (const [label, values] of Object.entries({ bindingIds, findingIds, transcriptIds, cliReceiptIds, scoreReceiptIds })) assertExactUniqueStrings(values, label);
  if (value.review_domain_bindings.length !== 20
    || value.reviewer_raw_linkage.exact_domain_binding_count !== 20
    || JSON.stringify(value.reviewer_raw_linkage.exact_domain_binding_ids) !== JSON.stringify(bindingIds)
    || value.defect_ledger_linkage.ledger_id !== "REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER"
    || value.defect_ledger_linkage.exact_finding_set_count !== 20
    || JSON.stringify(value.defect_ledger_linkage.exact_finding_set_ids) !== JSON.stringify(findingIds)) throw new Error("future_activation_review_projection_invalid");
  for (let index = 0; index < DOMAIN_DEFINITIONS.length; index += 1) {
    const domainId = DOMAIN_DEFINITIONS[index][0];
    const rows = value.review_domain_bindings.filter((row) => row.domain_id === domainId);
    if (rows.length !== 2 || rows.some((row) => row.domain_ordinal !== index + 1 || row.finding_set_raw_artifact_id !== "RAW-REVIEWER-FINDINGS-ALL-DOMAINS" || row.defect_ledger_id !== "REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER" || row.defect_ledger_raw_artifact_id !== "RAW-DEFECT-LEDGER-DERIVED-FROM-REVIEWS" || row.domain_score_gate_id !== `DOMAIN:${domainId}:CODEX-AGY-FLOOR-9500` || row.executable_subject_artifact_id !== "RAW-EXECUTABLE-BUILD-TREE-MANIFEST")
      || JSON.stringify(rows.map((row) => row.reviewer_family).sort()) !== JSON.stringify(["agy_pro", "codex"])) throw new Error(`future_activation_domain_review_binding_invalid:${domainId}`);
  }
  const rawSet = new Set(value.required_raw_artifact_ids);
  const bindingSet = new Set(bindingIds);
  assertExactUniqueStrings(value.matrix_gates.map((row) => row.id), "matrix_gate_ids");
  for (const gate of value.matrix_gates) {
    assertExactUniqueStrings(gate.raw_artifact_ids, `matrix_raw:${gate.id}`);
    assertExactUniqueStrings(gate.reviewer_linkage_ids, `matrix_reviewers:${gate.id}`);
    if (typeof gate.matrix_ref !== "string" || gate.matrix_ref.length === 0 || gate.raw_artifact_ids.some((id) => !rawSet.has(id)) || gate.reviewer_linkage_ids.some((id) => !bindingSet.has(id))) throw new Error(`future_activation_matrix_gate_invalid:${gate.id}`);
  }
  const referencedRaw = new Set([
    ...value.required_terminal_seal_ids,
    value.executable_subject.artifact_id,
    "RAW-EXTERNAL-TRUST-REGISTRY-SEAL",
    ...value.review_domain_bindings.flatMap((row) => [row.execution_bundle_raw_artifact_id, row.finding_set_raw_artifact_id, row.defect_ledger_raw_artifact_id]),
    ...value.matrix_gates.flatMap((row) => row.raw_artifact_ids),
  ]);
  const expectedRegistry = [...value.matrix_gates.map((row) => row.id), ...FUTURE_DOMAIN_SCORE_GATE_IDS];
  if (JSON.stringify(value.required_gate_registry_ids) !== JSON.stringify(expectedRegistry)
    || !FUTURE_REQUIRED_RAW_ARTIFACT_IDS.every((id) => rawSet.has(id))
    || value.required_raw_artifact_ids.some((id) => !referencedRaw.has(id))
    || value.exact_sets_complete_and_duplicate_free !== true) throw new Error("future_activation_registry_projection_invalid");
}

const rawArgs = process.argv.slice(2);
const valuePrefixes = [EXPECT_STATUS_PREFIX, EXPECT_AUTHORITY_PREFIX, EXPECT_PLAN_PREFIX, LAUNCHER_SOURCE_PREFIX];
const flagArgs = rawArgs.filter((arg) => !valuePrefixes.some((prefix) => arg.startsWith(prefix)));
const flags = new Set(flagArgs);
if (flags.size !== flagArgs.length) throw new Error("duplicate_flag_argument");
for (const flag of flags) {
  if (!["--apply", CONFIRM, "--self-test", FINAL_PRESEAL_SELF_TEST].includes(flag)) throw new Error(`unknown_argument:${flag}`);
}
const valueArg = (prefix) => {
  const matches = rawArgs.filter((arg) => arg.startsWith(prefix));
  if (matches.length > 1) throw new Error(`duplicate_argument:${prefix}`);
  return matches.length === 1 ? matches[0].slice(prefix.length) : null;
};
const apply = flags.has("--apply");
const confirmed = flags.has(CONFIRM);
const selfTest = flags.has("--self-test");
const finalPresealSelfTest = flags.has(FINAL_PRESEAL_SELF_TEST);
const expectedStatusSha256 = valueArg(EXPECT_STATUS_PREFIX);
const expectedAuthoritySha256 = valueArg(EXPECT_AUTHORITY_PREFIX);
const expectedPlanSha256 = valueArg(EXPECT_PLAN_PREFIX);
const launcherSourceSha256 = valueArg(LAUNCHER_SOURCE_PREFIX);
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && finalPresealSelfTest) throw new Error("self_test_modes_are_mutually_exclusive");
if ((selfTest || finalPresealSelfTest) && (apply || confirmed || expectedStatusSha256 || expectedAuthoritySha256 || expectedPlanSha256)) {
  throw new Error("self_test_must_be_read_only");
}
if (apply && !confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
if (apply && !HASH_RE.test(expectedStatusSha256 ?? "")) throw new Error("missing_or_invalid_expected_status_sha256");
if (apply && !HASH_RE.test(expectedAuthoritySha256 ?? "")) throw new Error("missing_or_invalid_expected_authority_sha256");
if (apply && !HASH_RE.test(expectedPlanSha256 ?? "")) throw new Error("missing_or_invalid_expected_plan_sha256");

const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const normalizeRel = (value) => value.replaceAll("\\", "/");
const stableValue = (value) => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object" && !Buffer.isBuffer(value)) {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
};
const stableStringify = (value) => JSON.stringify(stableValue(value));
const shaStable = (value) => sha(stableStringify(value));
const jsonBuffer = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
if (!HASH_RE.test(launcherSourceSha256 ?? "")) throw new Error("missing_or_invalid_launcher_source_sha256");
const launcherSourcePath = path.resolve(import.meta.filename);
const launcherSourceStat = fs.lstatSync(launcherSourcePath);
if (!launcherSourceStat.isFile() || launcherSourceStat.isSymbolicLink()) throw new Error("launcher_source_not_regular_file");
const launcherSourceBytes = fs.readFileSync(launcherSourcePath);
const launcherObservedSourceSha256 = sha(launcherSourceBytes);
if (launcherObservedSourceSha256 !== launcherSourceSha256) throw new Error(`launcher_source_sha256_mismatch:${launcherSourceSha256}:${launcherObservedSourceSha256}`);
const launcherSourceRow = Object.freeze({ path: OPS_MJS_PATH, bytes: launcherSourceBytes.length, sha256: launcherObservedSourceSha256 });
validateCandidateIdentityAndHistory();
validateFutureActivationContract(FUTURE_TRUST_ACTIVATION);
const rootResolved = path.resolve(ROOT);
const rootBoundary = `${rootResolved.toLowerCase()}${path.sep}`;
const resolveRepoPath = (relative) => {
  const absolute = path.resolve(ROOT, ...normalizeRel(relative).split("/"));
  const lower = absolute.toLowerCase();
  if (lower !== rootResolved.toLowerCase() && !lower.startsWith(rootBoundary)) throw new Error(`repo_path_escape:${relative}`);
  return absolute;
};
const rel = (absolute) => normalizeRel(path.relative(ROOT, absolute));

function normalizedOpsSourceSha256(bytes) {
  if (!Buffer.isBuffer(bytes)) throw new Error("ops_source_identity_bytes_required");
  const source = bytes.toString("utf8");
  const matches = source.match(/const OPS_SOURCE_NORMALIZED_SHA256 = "[a-f0-9]{64}";/gu) ?? [];
  if (matches.length !== 1) throw new Error(`ops_source_identity_marker_cardinality:${matches.length}`);
  const normalized = source.replace(matches[0], `const OPS_SOURCE_NORMALIZED_SHA256 = "${"0".repeat(64)}";`);
  return sha(Buffer.from(normalized, "utf8"));
}

function assertLoadedOpsSourceIdentity() {
  const bytes = fs.readFileSync(resolveRepoPath(OPS_MJS_PATH));
  const actual = normalizedOpsSourceSha256(bytes);
  if (actual !== OPS_SOURCE_NORMALIZED_SHA256) throw new Error(`loaded_ops_source_identity_drift:${OPS_SOURCE_NORMALIZED_SHA256}:${actual}`);
  const fixtureDrift = normalizedOpsSourceSha256(Buffer.concat([bytes, Buffer.from("\n// loaded-source-identity-drift-fixture\n", "utf8")]));
  if (fixtureDrift === OPS_SOURCE_NORMALIZED_SHA256) throw new Error("loaded_ops_source_identity_negative_fixture_failed");
  return {
    algorithm: "sha256-of-exact-source-after-single-marker-normalization",
    expected_sha256: OPS_SOURCE_NORMALIZED_SHA256,
    actual_sha256: actual,
    marker_cardinality: 1,
    injected_drift_rejected: true,
    writes_performed: false,
  };
}
const readBuffer = (relative) => fs.readFileSync(resolveRepoPath(relative));
const readJson = (relative) => JSON.parse(readBuffer(relative).toString("utf8"));
const fileRow = (relative) => {
  const absolute = resolveRepoPath(relative);
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`non_regular_file:${relative}`);
  const bytes = fs.readFileSync(absolute);
  return { path: normalizeRel(relative), bytes: bytes.length, sha256: sha(bytes) };
};

function guardStatusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

const cleanGuardTable = (value) => String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ").replace(/\s+/gu, " ").trim();
const cleanGuardConditionTable = (value) => String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");

function renderGuardDerivedMarkdown(producerId, report) {
  if (producerId === "agency-outcomes") {
    return [
      "# Part 1 Agency Outcome Audit", "", `- 생성 시각: ${report.generated_at}`, `- 통과: ${report.pass}`,
      `- 공개 테스트 GO 허용: ${report.public_go_allowed}`, `- split choices: ${report.totals.splitChoices}`,
      `- split source events: ${report.totals.splitSourceEvents}`, `- outcome events: ${report.totals.outcomeEvents}`,
      `- same-next readback: ${report.totals.resolvedSameNextGroups}/${report.totals.sameNextGroups} resolved`, "", "## Checks", "",
      "| ID | 상태 | 요구사항 | 증거 |", "|---|---|---|---|",
      ...report.checks.map((check) => `| ${check.id} | ${guardStatusKo(check.status)} | ${cleanGuardTable(check.requirement)} | ${cleanGuardTable(check.evidence)} |`),
      "", "## Chapters", "", "| Chapter | choices | outcome events | split choices | split source events | same-next groups | thin outcomes |",
      "|---|---:|---:|---:|---:|---:|---:|",
      ...report.chapters.map((chapter) => `| ${chapter.chapterId} | ${chapter.choices} | ${chapter.outcomeEvents} | ${chapter.splitChoices} | ${chapter.splitSourceEvents} | ${chapter.sameNextGroups.length} | ${chapter.thinOutcomes.length} |`),
      "", "## Findings", "", ...(report.findings.length ? report.findings.map((finding) => `- [${finding.severity}] ${finding.chapterId ?? "GLOBAL"} ${finding.rule}`) : ["- none"]), "",
    ].join("\n");
  }
  if (producerId === "boss-lock-teaching") {
    return [
      "# Part 1 Boss Aftermath / Locked Route Teaching Audit", "", `- 생성 시각: ${report.generated_at}`, `- 통과: ${report.pass}`,
      `- 공개 테스트 GO 허용: ${report.public_go_allowed}`, `- 주요 보스 이벤트: ${report.totals.mainBossEvents}`,
      `- 보스 선택지: ${report.totals.bossChoices}`, `- aftermath 대상: ${report.totals.aftermathTargets}`,
      `- 조건부 선택지: ${report.totals.conditionalChoices}`, `- requires connection: ${report.totals.requiredConnections}`,
      `- mobile locked hint: ${report.totals.lockedHintCount}`, "", "## Checks", "", "| ID | 상태 | 요구사항 | 증거 |", "|---|---|---|---|",
      ...report.checks.map((check) => `| ${check.id} | ${guardStatusKo(check.status)} | ${cleanGuardTable(check.requirement)} | ${cleanGuardTable(check.evidence)} |`),
      "", "## Chapters", "", "| Chapter | Boss | Choices | Consequence Choices | Aftermath | Conditional Choices | Requires Connections |",
      "|---|---:|---:|---:|---:|---:|---:|",
      ...report.chapters.map((chapter) => `| ${chapter.chapterId} | ${chapter.mainBossEvents.length} | ${chapter.bossChoices} | ${chapter.bossChoicesWithConsequences} | ${chapter.aftermathTargetsWithText}/${chapter.aftermathTargets.length} | ${chapter.conditionalChoices} | ${chapter.requiredConnections} |`), "",
    ].join("\n");
  }
  if (producerId === "ch01-first10") {
    return [
      "# Part 1 CH01 First 10 Audit", "", `- 생성 시각: ${report.generated_at}`, `- 범위: ${report.scope}`, `- 통과: ${report.pass}`,
      `- 공개 테스트 GO 허용: ${report.public_go_allowed}`, `- 집중 이벤트: ${report.focused_events_found}/${report.focused_event_ids.length}`,
      `- 선택지 수: ${report.choice_count}`, `- 신호 그룹: ${report.distinct_signal_groups.join(", ")}`, "", "## Checks", "",
      "| ID | 상태 | 요구사항 | 증거 |", "|---|---|---|---|",
      ...report.checks.map((check) => `| ${check.id} | ${guardStatusKo(check.status)} | ${cleanGuardTable(check.requirement)} | ${cleanGuardTable(check.evidence)} |`),
      "", "## 판정", "", report.pass
        ? "- CH01 첫 10분 선택지의 반복 preview, 조각난 라벨, 낮은 consequence 신호, same-next 합류 문제가 자동 기준에서 감지되지 않았다."
        : "- CH01 첫 10분 자동 기준에서 실패 항목이 남아 있다. 실패 checks를 먼저 보강해야 한다.", "",
    ].join("\n");
  }
  if (producerId === "condition-safety") {
    return [
      "# Part 1 조건 안전성 감사", "", `- 생성 시각: ${report.generated_at}`, `- 통과: ${report.pass}`,
      `- 조건 엔트리: ${report.condition_entry_count}`, `- 조건 토큰: ${report.condition_token_count}`,
      `- 미등록 조건: ${report.unknown_condition_count}`, "", "## 체크", "", "| ID | 상태 | 요구사항 | 증거 |", "|---|---|---|---|",
      ...report.checks.map((check) => `| ${check.id} | ${guardStatusKo(check.status)} | ${cleanGuardConditionTable(check.requirement)} | ${cleanGuardConditionTable(check.evidence)} |`),
      "", "## 미등록 조건", "", ...(report.unknown_conditions.length > 0
        ? report.unknown_conditions.map((item) => `- ${item.source} ${item.location}: ${item.token}`)
        : ["- 없음"]), "",
    ].join("\n");
  }
  throw new Error(`guard_derived_renderer_missing:${producerId}`);
}

function validateGuardProducerAuthority(options = {}) {
  const packageJson = readJson("package.json");
  const scripts = packageJson.scripts;
  const expectedSpineCommand = options.expected_spine_command ?? ENCOUNTER_AGENCY_SPINE_SCRIPT;
  const existingSurfaceProducers = options.existing_surface_producers ?? GUARD_EXISTING_OUTPUT_PRODUCERS;
  if (!scripts || typeof scripts !== "object") throw new Error("guard_producer_package_scripts_missing");
  if (scripts["qa:part1:encounter-agency-spine"] !== expectedSpineCommand) throw new Error("guard_producer_spine_command_drift");
  const guard = scripts["qa:part1:content-guard"];
  if (typeof guard !== "string" || guard.split("npm run qa:part1:encounter-agency-spine").length - 1 !== 1) throw new Error("guard_producer_spine_not_exactly_once");
  const spineTokens = expectedSpineCommand.split(" && ");
  const guardTokens = guard.split(" && ");
  const rows = [];
  for (const producer of GUARD_DERIVED_OUTPUT_PRODUCERS) {
    if (scripts[producer.package_script] !== producer.package_command) throw new Error(`guard_producer_command_drift:${producer.id}`);
    if (spineTokens.filter((token) => token === `npm run ${producer.package_script}`).length !== 1) throw new Error(`guard_producer_not_exactly_once_in_spine:${producer.id}`);
    const row = fileRow(producer.producer_path);
    if (row.bytes !== producer.producer_bytes || row.sha256 !== producer.producer_sha256) throw new Error(`guard_producer_source_drift:${producer.id}:${row.sha256}`);
    rows.push({ id: producer.id, package_script: producer.package_script, package_command: producer.package_command, ...row });
  }
  const existingSurfaceRows = [];
  for (const producer of existingSurfaceProducers) {
    if (scripts[producer.package_script] !== producer.package_command) throw new Error(`guard_existing_surface_producer_command_drift:${producer.id}`);
    if (guardTokens.filter((token) => token === `npm run ${producer.package_script}`).length !== 1) throw new Error(`guard_existing_surface_producer_not_exactly_once:${producer.id}`);
    const sourceRows = producer.source_rows.map((expected) => fileRow(expected.path));
    if (stableStringify(sourceRows) !== stableStringify(producer.source_rows) || shaStable(sourceRows) !== producer.source_projection_sha256) throw new Error(`guard_existing_surface_producer_source_drift:${producer.id}:${shaStable(sourceRows)}`);
    const mainRow = sourceRows.find((row) => row.path === producer.producer_path);
    if (!mainRow || mainRow.bytes !== producer.producer_bytes || mainRow.sha256 !== producer.producer_sha256) throw new Error(`guard_existing_surface_producer_main_source_drift:${producer.id}`);
    const mainSource = readBuffer(producer.producer_path).toString("utf8");
    for (const staticImport of producer.static_imports ?? []) {
      if (!mainSource.includes(`from "${staticImport.specifier}"`) || !sourceRows.some((row) => row.path === staticImport.resolved_path)) throw new Error(`guard_existing_surface_producer_static_import_drift:${producer.id}:${staticImport.specifier}`);
    }
    existingSurfaceRows.push({ id: producer.id, package_script: producer.package_script, package_command: producer.package_command, output_surface: producer.output_surface, source_rows: sourceRows, source_projection_sha256: shaStable(sourceRows), static_imports: producer.static_imports ?? [] });
  }
  const conditionIndex = expectedSpineCommand.indexOf("npm run qa:part1:condition-safety");
  const bossIndex = expectedSpineCommand.indexOf("npm run qa:part1:boss-lock-teaching");
  if (options.require_condition_before_boss === true && !(conditionIndex >= 0 && bossIndex > conditionIndex)) throw new Error("guard_producer_condition_must_precede_boss");
  return {
    spine_script: "qa:part1:encounter-agency-spine",
    spine_command: expectedSpineCommand,
    condition_before_boss: bossIndex > conditionIndex,
    producer_rows: rows,
    projection_sha256: shaStable(rows),
    existing_surface_producer_rows: existingSurfaceRows,
    existing_surface_producer_projection_sha256: shaStable(existingSurfaceRows),
  };
}

function guardProducerDependencySelfTest() {
  const producer = GUARD_EXISTING_OUTPUT_PRODUCERS.find((row) => row.id === "long-route");
  const currentRows = producer.source_rows.map((row) => fileRow(row.path));
  const currentMain = readBuffer(producer.producer_path).toString("utf8");
  const dependency = producer.static_imports?.[0];
  const mutatedRows = structuredClone(currentRows);
  mutatedRows[1].sha256 = "0".repeat(64);
  const dependencyDriftRejected = stableStringify(mutatedRows) !== stableStringify(producer.source_rows) && shaStable(mutatedRows) !== producer.source_projection_sha256;
  const importDriftRejected = Boolean(dependency) && currentMain.includes(`from "${dependency.specifier}"`) && !currentMain.replace(`from "${dependency.specifier}"`, "from \"./drifted-helper.mjs\"").includes(`from "${dependency.specifier}"`);
  if (currentRows.length !== 2 || stableStringify(currentRows) !== stableStringify(producer.source_rows) || shaStable(currentRows) !== producer.source_projection_sha256 || !dependencyDriftRejected || !importDriftRejected) throw new Error("guard_producer_dependency_self_test_failed");
  return { fixture: "long-route-static-import-source-closure", status: "self-test-passed", writes_performed: false, source_rows: currentRows, source_projection_sha256: shaStable(currentRows), dependency_drift_rejected: true, import_drift_rejected: true };
}

function validateGuardDerivedOutputs(options = {}) {
  const producerAuthority = validateGuardProducerAuthority(options);
  const generatedAfterMs = options.generated_after_ms ?? null;
  const generatedBeforeMs = options.generated_before_ms ?? null;
  const pairs = [];
  for (const producer of GUARD_DERIVED_OUTPUT_PRODUCERS) {
    const jsonBytes = readBuffer(producer.json_path);
    const markdownBytes = readBuffer(producer.markdown_path);
    const report = JSON.parse(jsonBytes.toString("utf8"));
    if (!jsonBytes.equals(jsonBuffer(report))) throw new Error(`guard_derived_json_encoding_or_format_invalid:${producer.id}`);
    if (report.schema !== producer.schema || report.pass !== true) throw new Error(`guard_derived_status_not_pass:${producer.id}`);
    if (!Array.isArray(report.checks) || stableStringify(report.checks.map((check) => check.id)) !== stableStringify(producer.check_ids)
      || report.checks.some((check) => check.status !== "pass")) throw new Error(`guard_derived_check_set_or_status_invalid:${producer.id}`);
    if (!Number.isFinite(Date.parse(report.generated_at ?? ""))) throw new Error(`guard_derived_generated_at_invalid:${producer.id}`);
    const generatedMs = Date.parse(report.generated_at);
    if (generatedAfterMs !== null && generatedMs < generatedAfterMs) throw new Error(`guard_derived_generated_before_gate:${producer.id}`);
    if (generatedBeforeMs !== null && generatedMs > generatedBeforeMs) throw new Error(`guard_derived_generated_after_gate:${producer.id}`);
    if (["agency-outcomes", "boss-lock-teaching", "ch01-first10"].includes(producer.id) && report.public_go_allowed !== false) throw new Error(`guard_derived_public_go_boundary_invalid:${producer.id}`);
    if (producer.id === "agency-outcomes" && (!Array.isArray(report.findings) || report.findings.length !== 0)) throw new Error("guard_derived_agency_findings_nonzero");
    if (producer.id === "boss-lock-teaching" && [report.repeatedCarryGroups, report.conditionalMissingHints, report.conditionalMissingCurrentLabels, report.brokenTexts].some((rows) => !Array.isArray(rows) || rows.length !== 0)) throw new Error("guard_derived_boss_findings_nonzero");
    if (producer.id === "ch01-first10" && [report.duplicate_labels, report.duplicate_previews, report.low_signal_choices, report.truncated_labels, report.broken_text_choices, report.same_next_within_event].some((rows) => !Array.isArray(rows) || rows.length !== 0)) throw new Error("guard_derived_ch01_findings_nonzero");
    if (producer.id === "condition-safety" && (report.unknown_condition_count !== 0 || !Array.isArray(report.unknown_conditions) || report.unknown_conditions.length !== 0
      || stableStringify(report.artifacts) !== stableStringify({ json: producer.json_path, markdown: producer.markdown_path }))) throw new Error("guard_derived_condition_findings_or_artifacts_invalid");
    const expectedMarkdown = Buffer.from(renderGuardDerivedMarkdown(producer.id, report), "utf8");
    if (!markdownBytes.equals(expectedMarkdown)) throw new Error(`guard_derived_json_markdown_pair_mismatch:${producer.id}`);
    const semanticReport = structuredClone(report);
    semanticReport.generated_at = "<volatile-generated-at>";
    const semanticMarkdown = renderGuardDerivedMarkdown(producer.id, semanticReport);
    const semanticProjection = {
      id: producer.id,
      schema: producer.schema,
      json_without_generated_at_sha256: shaStable(semanticReport),
      markdown_without_generated_at_sha256: sha(Buffer.from(semanticMarkdown, "utf8")),
      source_fingerprint_field: null,
      source_fingerprint_state: "SCHEMA_DOES_NOT_PROVIDE_SOURCE_FINGERPRINT",
    };
    pairs.push({
      ...semanticProjection,
      generated_at: report.generated_at,
      json: fileRow(producer.json_path),
      markdown: fileRow(producer.markdown_path),
      pair_semantic_projection_sha256: shaStable(semanticProjection),
      pair_byte_coherent: true,
      status: "PASS",
    });
  }
  const semanticRows = pairs.map(({ generated_at, json, markdown, ...row }) => row);
  const semanticProjectionSha256 = shaStable(semanticRows);
  if (options.expected_semantic_projection_sha256 && semanticProjectionSha256 !== options.expected_semantic_projection_sha256) {
    throw new Error(`guard_derived_semantic_projection_drift:${semanticProjectionSha256}:${options.expected_semantic_projection_sha256}`);
  }
  return {
    exact_pair_count: pairs.length,
    exact_output_file_count: pairs.length * 2,
    producer_authority: producerAuthority,
    pairs,
    semantic_rows: semanticRows,
    semantic_projection_sha256: semanticProjectionSha256,
  };
}

function renderFlowAuditMarkdown(report) {
  return [
    "# Part 1 Flow Audit", "", `- pass: ${report.pass}`, `- issueCount: ${report.issueCount}`,
    `- errors: ${report.errors.length}`, `- warnings: ${report.warnings.length}`, `- choices: ${report.summary.choices}`,
    `- conditionalChoices: ${report.summary.conditionalChoices}`, `- selfLoopChoices: ${report.summary.selfLoopChoices}`,
    `- intentCoverage: ${report.summary.intentCoverage.join(", ")}`, "", "## Chapter Summary", "",
    "| chapter | events | choices | dispatch reachable | linked from entry | nodes | endings |",
    "|---|---:|---:|---:|---:|---:|---|",
    ...report.chapters.map((chapter) => `| ${chapter.chapterId} | ${chapter.events} | ${chapter.choices} | ${chapter.reachableEvents} | ${chapter.linkedReachableEvents} | ${chapter.reachableNodes} | ${chapter.endingEvents.join(", ")} |`),
    "", "## Issues", "", ...(report.errors.length || report.warnings.length
      ? [...report.errors, ...report.warnings].map((issue) => `- [${issue.severity}] ${issue.chapterId} ${issue.eventId ?? "-"}: ${issue.message}`)
      : ["- none"]), "",
  ].join("\n");
}

function inspectPngStructure(bytes, label, options = {}) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!Buffer.isBuffer(bytes) || bytes.length < 33 || !bytes.subarray(0, 8).equals(signature)) throw new Error(`png_signature_or_minimum_structure_invalid:${label}`);
  let offset = 8;
  let chunkIndex = 0;
  let width = null;
  let height = null;
  let idatCount = 0;
  let iendCount = 0;
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw new Error(`png_chunk_header_truncated:${label}`);
    const dataLength = bytes.readUInt32BE(offset);
    const type = bytes.subarray(offset + 4, offset + 8).toString("ascii");
    if (!/^[A-Za-z]{4}$/u.test(type) || dataLength > 0x7fffffff || offset + 12 + dataLength > bytes.length) throw new Error(`png_chunk_bounds_invalid:${label}:${type}`);
    if (chunkIndex === 0) {
      if (type !== "IHDR" || dataLength !== 13) throw new Error(`png_ihdr_first_invalid:${label}`);
      width = bytes.readUInt32BE(offset + 8);
      height = bytes.readUInt32BE(offset + 12);
    } else if (type === "IHDR") {
      throw new Error(`png_duplicate_ihdr:${label}`);
    }
    if (type === "IDAT") idatCount += 1;
    if (type === "IEND") {
      iendCount += 1;
      if (dataLength !== 0 || offset + 12 !== bytes.length) throw new Error(`png_iend_not_canonical_last_chunk:${label}`);
    }
    offset += 12 + dataLength;
    chunkIndex += 1;
  }
  if (offset !== bytes.length || idatCount < 1 || iendCount !== 1 || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16384 || height > 16384) throw new Error(`png_required_chunks_or_dimensions_invalid:${label}`);
  if (options.expected_width !== undefined && width !== options.expected_width) throw new Error(`png_width_invalid:${label}:${width}:${options.expected_width}`);
  if (options.minimum_height !== undefined && height < options.minimum_height) throw new Error(`png_height_below_minimum:${label}:${height}:${options.minimum_height}`);
  return { width, height, chunks: chunkIndex, idat_chunks: idatCount, iend_chunks: iendCount, complete: true };
}

function pngStructureSelfTest() {
  const flowPath = FLOW_AUDIT_EXACT_PATHS.find((row) => row.endsWith(".png"));
  const longPath = walkFiles("output/part1-long-route").find((row) => row.path.endsWith(".png"))?.path;
  if (!flowPath || !longPath) throw new Error("png_structure_self_test_fixture_missing");
  const flowBytes = readBuffer(flowPath);
  const longBytes = readBuffer(longPath);
  const validFlow = inspectPngStructure(flowBytes, "valid-flow-fixture");
  const validLong = inspectPngStructure(longBytes, "valid-long-fixture", { expected_width: 390, minimum_height: 844 });
  const cases = [];
  const expectRejected = (id, bytes, options, expectedPrefix) => {
    let reason = null;
    try { inspectPngStructure(bytes, id, options); } catch (error) { reason = error instanceof Error ? error.message : String(error); }
    if (!reason?.startsWith(expectedPrefix)) throw new Error(`png_structure_negative_fixture_failed:${id}:${reason}`);
    cases.push({ id, reason, pass: true });
  };
  expectRejected("truncated-header-only", longBytes.subarray(0, 24), { expected_width: 390, minimum_height: 844 }, "png_signature_or_minimum_structure_invalid:");
  expectRejected("missing-iend", longBytes.subarray(0, longBytes.length - 12), { expected_width: 390, minimum_height: 844 }, "png_required_chunks_or_dimensions_invalid:");
  const onePixel = Buffer.from(longBytes); onePixel.writeUInt32BE(1, 16); onePixel.writeUInt32BE(1, 20);
  expectRejected("one-pixel-dummy", onePixel, { expected_width: 390, minimum_height: 844 }, "png_width_invalid:");
  return { fixture: "png-complete-chunks-and-production-dimensions", status: "self-test-passed", writes_performed: false, valid_flow: validFlow, valid_long: validLong, negative_fixtures: cases, negative_fixture_count: cases.length };
}

function validateFlowAuditSurface(options = {}) {
  const rows = walkFiles("output/part1-flow-audit");
  if (stableStringify(rows.map((row) => row.path)) !== stableStringify(FLOW_AUDIT_EXACT_PATHS)) throw new Error("flow_audit_exact_path_set_drift");
  const pngRows = rows.filter((row) => row.path.endsWith(".png"));
  if (pngRows.length !== 4) throw new Error("flow_audit_png_count_invalid");
  const pngDimensionRows = [];
  for (const row of pngRows) {
    const bytes = readBuffer(row.path);
    const { width, height } = inspectPngStructure(bytes, row.path);
    pngDimensionRows.push({ path: row.path, width, height });
  }
  const pngMetadataRows = pngRows.map((row) => {
    const stat = fs.lstatSync(resolveRepoPath(row.path), { bigint: true });
    return { ...row, mtime_ns: stat.mtimeNs.toString() };
  });
  const pngProjectionSha256 = shaStable(pngRows);
  if (options.expected_png_projection_sha256 && pngProjectionSha256 !== options.expected_png_projection_sha256) throw new Error(`flow_audit_png_invariant_drift:${pngProjectionSha256}`);
  if (options.expected_png_metadata_rows && stableStringify(pngMetadataRows) !== stableStringify(options.expected_png_metadata_rows)) throw new Error("flow_audit_png_write_invariant_drift");
  if (options.expected_png_dimension_rows && stableStringify(pngDimensionRows) !== stableStringify(options.expected_png_dimension_rows)) throw new Error("flow_audit_png_dimension_drift");
  const jsonBytes = readBuffer("output/part1-flow-audit/result.json");
  const markdownBytes = readBuffer("output/part1-flow-audit/result.md");
  const report = JSON.parse(jsonBytes.toString("utf8"));
  if (!jsonBytes.equals(jsonBuffer(report)) || !markdownBytes.equals(Buffer.from(renderFlowAuditMarkdown(report), "utf8"))) throw new Error("flow_audit_json_markdown_pair_mismatch");
  if (report.pass !== true || report.issueCount !== 0 || !Array.isArray(report.errors) || report.errors.length !== 0 || !Array.isArray(report.warnings) || report.warnings.length !== 0
    || report.summary?.chapters !== 5 || stableStringify(report.chapters?.map((row) => row.chapterId)) !== stableStringify(["CH01", "CH02", "CH03", "CH04", "CH05"])) throw new Error("flow_audit_pass_or_scope_invalid");
  const generatedMs = Date.parse(report.generatedAt ?? "");
  if (!Number.isFinite(generatedMs)) throw new Error("flow_audit_generated_at_invalid");
  if (options.generated_after_ms !== undefined && generatedMs < options.generated_after_ms) throw new Error("flow_audit_generated_before_guard");
  if (options.generated_before_ms !== undefined && generatedMs > options.generated_before_ms) throw new Error("flow_audit_generated_after_guard");
  const semantic = structuredClone(report);
  semantic.generatedAt = "<volatile-generated-at>";
  const semanticProjectionSha256 = shaStable({ json: semantic, markdown_sha256: sha(markdownBytes) });
  if (options.expected_semantic_projection_sha256 && semanticProjectionSha256 !== options.expected_semantic_projection_sha256) throw new Error(`flow_audit_semantic_projection_drift:${semanticProjectionSha256}`);
  return { files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), rows, png_rows: pngRows, png_metadata_rows: pngMetadataRows, png_dimension_rows: pngDimensionRows, png_dimension_projection_sha256: shaStable(pngDimensionRows), png_projection_sha256: pngProjectionSha256, report: fileRow("output/part1-flow-audit/result.json"), markdown: fileRow("output/part1-flow-audit/result.md"), semantic_projection_sha256: semanticProjectionSha256, status: "PASS" };
}

function normalizeLongRouteResult(value) {
  const result = structuredClone(value);
  result.startedAt = "<volatile-started-at>";
  result.finishedAt = "<volatile-finished-at>";
  delete result.screenshotReceipts;
  return result;
}

function validateLongRouteSurface(options = {}) {
  const rows = walkFiles("output/part1-long-route");
  const pathRows = rows.map(({ path: rowPath }) => ({ path: rowPath }));
  const pathBytesRows = rows.map(({ path: rowPath, bytes }) => ({ path: rowPath, bytes }));
  if (rows.length !== 218 || rows.filter((row) => row.path.endsWith(".png")).length !== 214 || rows.filter((row) => row.path.endsWith(".json")).length !== 4) throw new Error(`long_route_exact_file_count_invalid:${rows.length}`);
  if (options.expected_path_rows && stableStringify(pathRows) !== stableStringify(options.expected_path_rows)) throw new Error("long_route_exact_path_set_drift");
  const pngEvidenceRows = [];
  for (const row of rows.filter((item) => item.path.endsWith(".png"))) {
    const bytes = readBuffer(row.path);
    const { width, height } = inspectPngStructure(bytes, row.path, { expected_width: 390, minimum_height: 844 });
    const stat = fs.lstatSync(resolveRepoPath(row.path), { bigint: true });
    const mtimeMs = Number(stat.mtimeNs / 1000000n);
    if (options.require_png_fresh_within_bounds === true && (mtimeMs < options.generated_after_ms || mtimeMs > options.generated_before_ms)) throw new Error(`long_route_png_not_fresh_for_guard:${row.path}:${mtimeMs}`);
    pngEvidenceRows.push({ ...row, width, height, mtime_ns: stat.mtimeNs.toString() });
  }
  const pngDimensionRows = pngEvidenceRows.map(({ path: rowPath, width, height }) => ({ path: rowPath, width, height }));
  if (options.expected_png_dimension_rows && stableStringify(pngDimensionRows) !== stableStringify(options.expected_png_dimension_rows)) throw new Error("long_route_png_dimension_drift");
  const summaryBytes = readBuffer("output/part1-long-route/summary.json");
  const summary = JSON.parse(summaryBytes.toString("utf8"));
  if (!summaryBytes.equals(jsonBuffer(summary)) || summary.pass !== true || stableStringify(summary.routes?.map((row) => row.route)) !== stableStringify(LONG_ROUTE_IDS)) throw new Error("long_route_summary_contract_invalid");
  if (options.expected_output_path !== undefined && path.resolve(summary.output) !== path.resolve(options.expected_output_path)) throw new Error(`long_route_output_path_drift:${summary.output}`);
  for (const route of summary.routes) {
    if (route.reachedCh05Ending !== true || route.finalScreen !== "RESULT" || route.finalChapter !== "CH05" || route.softLocks !== 0
      || route.consoleErrors !== 0 || route.pageErrors !== 0 || route.badResponses !== 0 || route.failedRequests !== 0) throw new Error(`long_route_summary_route_failed:${route.route}`);
  }
  const resultRows = [];
  for (const routeId of LONG_ROUTE_IDS) {
    const relative = `output/part1-long-route/${routeId}/result.json`;
    const bytes = readBuffer(relative);
    const result = JSON.parse(bytes.toString("utf8"));
    if (!bytes.equals(jsonBuffer(result)) || result.route !== routeId || result.reachedCh05Ending !== true || result.finalState?.screen !== "RESULT" || result.finalState?.chapterId !== "CH05"
      || !Array.isArray(result.softLocks) || result.softLocks.length !== 0 || !result.issues || [result.issues.consoleErrors, result.issues.pageErrors, result.issues.badResponses, result.issues.failedRequests].some((items) => !Array.isArray(items) || items.length !== 0)) throw new Error(`long_route_result_invalid:${routeId}`);
    const startedMs = Date.parse(result.startedAt ?? "");
    const finishedMs = Date.parse(result.finishedAt ?? "");
    if (!Number.isFinite(startedMs) || !Number.isFinite(finishedMs) || finishedMs < startedMs) throw new Error(`long_route_result_time_invalid:${routeId}`);
    if (options.generated_after_ms !== undefined && startedMs < options.generated_after_ms) throw new Error(`long_route_started_before_guard:${routeId}`);
    if (options.generated_before_ms !== undefined && finishedMs > options.generated_before_ms) throw new Error(`long_route_finished_after_guard:${routeId}`);
    resultRows.push({ route: routeId, semantic_sha256: shaStable(normalizeLongRouteResult(result)) });
  }
  const normalizedSummary = structuredClone(summary);
  normalizedSummary.output = "<repo-local-part1-long-route>";
  const semanticProjectionSha256 = shaStable({ summary: normalizedSummary, route_results: resultRows });
  if (options.expected_semantic_projection_sha256 && semanticProjectionSha256 !== options.expected_semantic_projection_sha256) throw new Error(`long_route_semantic_projection_drift:${semanticProjectionSha256}`);
  return {
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows,
    path_rows: pathRows,
    path_projection_sha256: shaStable(pathRows),
    observed_path_bytes_rows: pathBytesRows,
    observed_path_bytes_projection_sha256: shaStable(pathBytesRows),
    png_evidence_rows: pngEvidenceRows,
    png_dimension_rows: pngDimensionRows,
    png_dimension_projection_sha256: shaStable(pngDimensionRows),
    png_freshness_required: options.require_png_fresh_within_bounds === true,
    summary: fileRow("output/part1-long-route/summary.json"),
    semantic_projection_sha256: semanticProjectionSha256,
    playwright_required: options.playwright_required === true,
    routes: LONG_ROUTE_IDS,
    status: "PASS",
  };
}

const LONG_ROUTE_EVENT_SCREEN_NAMES = Object.freeze([
  "CH01-EV_CH01_APPROACH-start.png",
  "CH01-EV_CH01_BOSS_BROADCAST-start.png",
  "CH02-EV_CH02_BLACKMARKET-start.png",
  "CH02-EV_CH02_SLUICE_BOSS-start.png",
  "CH03-EV_CH03_SKYBRIDGE-start.png",
  "CH03-EV_CH03_BOSS_GARDEN-start.png",
  "CH04-EV_CH04_BOSS_PICKER-start.png",
  "CH05-EV_CH05_BOSS_LINES-start.png",
  "CH05-EV_CH05_EXTRACTION-start.png",
]);
const LONG_ROUTE_REST_SCREEN_NAMES = Object.freeze({
  safe: Object.freeze(["CH01-rest-short.png", "CH02-rest-medical.png", "CH03-rest-short.png"]),
  balanced: Object.freeze(["CH01-rest-short.png"]),
  risky: Object.freeze(["CH01-rest-overnight.png"]),
});

function expectedRunScopedLongRoutePngNames(result) {
  const route = result?.route;
  if (!LONG_ROUTE_IDS.includes(route)) throw new Error(`run_scoped_long_route_unknown_route:${route}`);
  if (!Array.isArray(result.encounters) || !Array.isArray(result.deadlineConsequences) || !Array.isArray(result.screenshotReceipts)) throw new Error(`run_scoped_long_route_receipt_arrays_invalid:${route}`);
  const required = [...LONG_ROUTE_EVENT_SCREEN_NAMES, ...LONG_ROUTE_REST_SCREEN_NAMES[route], "final.png"];
  if (result.recoveryOptions !== LONG_ROUTE_REST_SCREEN_NAMES[route].length) throw new Error(`run_scoped_long_route_recovery_count_invalid:${route}`);
  if (route === "risky") required.push("CH02-forced-deadline.png");
  for (const encounter of result.encounters) {
    if (typeof encounter?.label !== "string" || !/^[A-Za-z0-9_-]+$/u.test(encounter.label) || !Number.isInteger(encounter.attempt) || encounter.attempt < 0 || encounter.attempt > 11) {
      throw new Error(`run_scoped_long_route_encounter_receipt_invalid:${route}`);
    }
    required.push(`${encounter.label}-battle-${encounter.attempt}.png`);
  }
  const deadlineOrdinals = new Map();
  for (const deadline of result.deadlineConsequences) {
    if (typeof deadline?.label !== "string" || !/^[A-Za-z0-9_-]+$/u.test(deadline.label)) throw new Error(`run_scoped_long_route_deadline_receipt_invalid:${route}`);
    const ordinal = deadlineOrdinals.get(deadline.label) ?? 0;
    if (ordinal > 3) throw new Error(`run_scoped_long_route_deadline_ordinal_invalid:${route}:${deadline.label}`);
    required.push(`${deadline.label}-deadline-${ordinal}.png`);
    deadlineOrdinals.set(deadline.label, ordinal + 1);
  }
  const receiptNames = result.screenshotReceipts.map((row) => {
    if (typeof row?.name !== "string" || !/^[A-Za-z0-9_-]+\.png$/u.test(row.name) || !Number.isInteger(row.bytes) || row.bytes < 33) throw new Error(`run_scoped_long_route_screenshot_receipt_invalid:${route}`);
    return row.name;
  }).sort((a, b) => a.localeCompare(b));
  if (receiptNames.length === 0 || new Set(receiptNames).size !== receiptNames.length) throw new Error(`run_scoped_long_route_duplicate_or_empty_receipt:${route}`);
  for (const name of required) if (!receiptNames.includes(name)) throw new Error(`run_scoped_long_route_required_receipt_missing:${route}:${name}`);
  return receiptNames;
}

function walkAbsoluteEvidenceFiles(absoluteRoot, evidenceBoundary) {
  const root = path.resolve(absoluteRoot);
  const boundary = `${path.resolve(evidenceBoundary).toLowerCase()}${path.sep}`;
  if (!root.toLowerCase().startsWith(boundary)) throw new Error(`run_scoped_long_route_boundary_escape:${root}`);
  const rootStat = fs.lstatSync(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error(`run_scoped_long_route_root_invalid:${root}`);
  const rootReal = fs.realpathSync.native(root).toLowerCase();
  if (!rootReal.startsWith(boundary)) throw new Error(`run_scoped_long_route_realpath_escape:${root}`);
  const rows = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const absolute = path.join(directory, entry.name);
      const stat = fs.lstatSync(absolute, { bigint: true });
      if (stat.isSymbolicLink()) throw new Error(`run_scoped_long_route_reparse_rejected:${absolute}`);
      if (stat.isDirectory()) visit(absolute);
      else if (stat.isFile()) {
        const real = fs.realpathSync.native(absolute).toLowerCase();
        if (!real.startsWith(boundary)) throw new Error(`run_scoped_long_route_file_realpath_escape:${absolute}`);
        const bytes = fs.readFileSync(absolute);
        rows.push({
          path: normalizeRel(path.relative(root, absolute)),
          absolute_path: absolute,
          bytes: bytes.length,
          sha256: sha(bytes),
          mtime_ns: stat.mtimeNs.toString(),
        });
      } else throw new Error(`run_scoped_long_route_unsupported_entry:${absolute}`);
    }
  };
  visit(root);
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}

function validateRunScopedLongRouteEvidence(absoluteRoot, evidenceBoundary, contentGuardGate, expectedSemanticProjectionSha256) {
  const generatedAfterMs = Date.parse(contentGuardGate.started_at_utc);
  const generatedBeforeMs = Date.parse(contentGuardGate.completed_at_utc);
  if (!Number.isFinite(generatedAfterMs) || !Number.isFinite(generatedBeforeMs) || generatedBeforeMs < generatedAfterMs) throw new Error("run_scoped_long_route_gate_time_bounds_invalid");
  const topEntries = fs.readdirSync(absoluteRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const topDirectories = topEntries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  const topFiles = topEntries.filter((entry) => entry.isFile()).map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  if (stableStringify(topDirectories) !== stableStringify([...LONG_ROUTE_IDS].sort((a, b) => a.localeCompare(b))) || stableStringify(topFiles) !== stableStringify(["summary.json"]) || topEntries.some((entry) => !entry.isDirectory() && !entry.isFile())) throw new Error("run_scoped_long_route_topology_invalid");
  for (const route of LONG_ROUTE_IDS) {
    const entries = fs.readdirSync(path.join(absoluteRoot, route), { withFileTypes: true });
    if (entries.some((entry) => !entry.isFile())) throw new Error(`run_scoped_long_route_nested_directory_or_special_entry:${route}`);
  }
  const rows = walkAbsoluteEvidenceFiles(absoluteRoot, evidenceBoundary);
  const jsonRows = rows.filter((row) => row.path.endsWith(".json"));
  const pngRows = rows.filter((row) => row.path.endsWith(".png"));
  if (rows.length !== jsonRows.length + pngRows.length || jsonRows.length !== 4) throw new Error(`run_scoped_long_route_file_type_or_json_count_invalid:${rows.length}:${jsonRows.length}:${pngRows.length}`);
  if (rows.reduce((sum, row) => sum + row.bytes, 0) > 256 * 1024 * 1024 || pngRows.some((row) => row.bytes > 4 * 1024 * 1024) || jsonRows.some((row) => row.bytes > 2 * 1024 * 1024)) throw new Error("run_scoped_long_route_size_cap_exceeded");
  const expectedJsonPaths = ["balanced/result.json", "risky/result.json", "safe/result.json", "summary.json"].sort((a, b) => a.localeCompare(b));
  if (stableStringify(jsonRows.map((row) => row.path)) !== stableStringify(expectedJsonPaths)) throw new Error("run_scoped_long_route_json_path_set_invalid");
  for (const row of rows) {
    const mtimeMs = Number(BigInt(row.mtime_ns) / 1000000n);
    if (mtimeMs < generatedAfterMs || mtimeMs > generatedBeforeMs) throw new Error(`run_scoped_long_route_file_not_fresh:${row.path}:${mtimeMs}`);
  }
  const summaryBytes = fs.readFileSync(path.join(absoluteRoot, "summary.json"));
  const summary = JSON.parse(summaryBytes.toString("utf8"));
  if (!summaryBytes.equals(jsonBuffer(summary)) || summary.pass !== true || path.resolve(summary.output || "") !== path.resolve(absoluteRoot)
    || stableStringify(summary.routes?.map((row) => row.route)) !== stableStringify(LONG_ROUTE_IDS)) throw new Error("run_scoped_long_route_summary_invalid");
  const resultRows = [];
  const expectedPngRows = [];
  for (const route of LONG_ROUTE_IDS) {
    const relative = `${route}/result.json`;
    const bytes = fs.readFileSync(path.join(absoluteRoot, ...relative.split("/")));
    const result = JSON.parse(bytes.toString("utf8"));
    if (!bytes.equals(jsonBuffer(result)) || result.route !== route || result.reachedCh05Ending !== true || result.finalState?.screen !== "RESULT" || result.finalState?.chapterId !== "CH05"
      || !Array.isArray(result.softLocks) || result.softLocks.length !== 0 || !result.issues || [result.issues.consoleErrors, result.issues.pageErrors, result.issues.badResponses, result.issues.failedRequests].some((items) => !Array.isArray(items) || items.length !== 0)) throw new Error(`run_scoped_long_route_result_invalid:${route}`);
    const startedMs = Date.parse(result.startedAt ?? "");
    const finishedMs = Date.parse(result.finishedAt ?? "");
    if (!Number.isFinite(startedMs) || !Number.isFinite(finishedMs) || startedMs < generatedAfterMs || finishedMs > generatedBeforeMs || finishedMs < startedMs) throw new Error(`run_scoped_long_route_result_time_invalid:${route}`);
    for (const name of expectedRunScopedLongRoutePngNames(result)) expectedPngRows.push(`${route}/${name}`);
    resultRows.push({ route, semantic_sha256: shaStable(normalizeLongRouteResult(result)) });
  }
  expectedPngRows.sort((a, b) => a.localeCompare(b));
  if (stableStringify(pngRows.map((row) => row.path)) !== stableStringify(expectedPngRows)) throw new Error(`run_scoped_long_route_png_receipt_mismatch:${shaStable(expectedPngRows)}:${shaStable(pngRows.map((row) => row.path))}`);
  for (const route of LONG_ROUTE_IDS) {
    const result = JSON.parse(fs.readFileSync(path.join(absoluteRoot, route, "result.json"), "utf8"));
    for (const receipt of result.screenshotReceipts) {
      const row = pngRows.find((item) => item.path === `${route}/${receipt.name}`);
      if (!row || row.bytes !== receipt.bytes) throw new Error(`run_scoped_long_route_receipt_byte_mismatch:${route}:${receipt.name}`);
    }
  }
  const pngEvidenceRows = pngRows.map((row) => {
    const bytes = fs.readFileSync(row.absolute_path);
    const dimensions = inspectPngStructure(bytes, row.path, { expected_width: 390, minimum_height: 844 });
    return { path: row.path, bytes: row.bytes, sha256: row.sha256, mtime_ns: row.mtime_ns, width: dimensions.width, height: dimensions.height };
  });
  const normalizedSummary = structuredClone(summary);
  normalizedSummary.output = "<repo-local-part1-long-route>";
  const semanticProjectionSha256 = shaStable({ summary: normalizedSummary, route_results: resultRows });
  if (expectedSemanticProjectionSha256 && semanticProjectionSha256 !== expectedSemanticProjectionSha256) throw new Error(`run_scoped_long_route_semantic_projection_drift:${semanticProjectionSha256}`);
  return {
    schema: "donggrol.p1_9500_step01_run_scoped_long_route_evidence.v1",
    status: "PASS",
    output_root: path.resolve(absoluteRoot),
    files: rows.length,
    json_files: jsonRows.length,
    png_files: pngRows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    path_projection_sha256: shaStable(rows.map((row) => ({ path: row.path }))),
    content_projection_sha256: shaStable(rows.map(({ path: rowPath, bytes, sha256 }) => ({ path: rowPath, bytes, sha256 }))),
    semantic_projection_sha256: semanticProjectionSha256,
    png_rows: pngEvidenceRows,
    rows: rows.map(({ absolute_path: _absolutePath, ...row }) => row),
    artifact_rows: rows.map((row) => ({ path: row.absolute_path, bytes: row.bytes, sha256: row.sha256 })),
    historical_repo_output_claimed_as_current: false,
  };
}

function runScopedLongRouteEvidenceSelfTest() {
  const fixture = {
    route: "balanced",
    recoveryOptions: 1,
    encounters: [{ label: "CH01-EV_CH01_BOSS_BROADCAST", attempt: 0 }],
    deadlineConsequences: [{ label: "CH02-EV_CH02_BLACKMARKET-choice" }],
    screenshotReceipts: [],
  };
  const fixtureNames = [...LONG_ROUTE_EVENT_SCREEN_NAMES, ...LONG_ROUTE_REST_SCREEN_NAMES.balanced, "final.png", "CH01-EV_CH01_BOSS_BROADCAST-battle-0.png", "CH02-EV_CH02_BLACKMARKET-choice-deadline-0.png"];
  fixture.screenshotReceipts = fixtureNames.map((name) => ({ name, bytes: 100 }));
  const expected = expectedRunScopedLongRoutePngNames(fixture);
  const missing = expected.slice(1);
  const extra = [...expected, "historical-stale.png"].sort((a, b) => a.localeCompare(b));
  if (expected.length !== 13 || stableStringify(expected) === stableStringify(missing) || stableStringify(expected) === stableStringify(extra)) throw new Error("run_scoped_long_route_evidence_self_test_failed");
  return { fixture: "run-scoped-long-route-exact-current-output", status: "self-test-passed", writes_performed: false, expected_png_files: expected.length, missing_current_png_rejected: true, historical_extra_png_rejected: true };
}

function mirrorRunScopedLongRouteEvidenceToRecovery(attestation, sourceRoot, backupDir, artifacts) {
  const mirrorRoot = path.join(backupDir, "run-scoped-long-route-evidence");
  ensureDirectChild(backupDir, mirrorRoot);
  if (fs.existsSync(mirrorRoot)) throw new Error("run_scoped_long_route_recovery_mirror_preexists");
  fs.mkdirSync(mirrorRoot);
  const rows = [];
  for (const expected of attestation.rows) {
    const source = path.join(sourceRoot, ...expected.path.split("/"));
    const target = path.join(mirrorRoot, ...expected.path.split("/"));
    const targetParent = path.dirname(target);
    if (path.resolve(target).toLowerCase() !== path.resolve(mirrorRoot, ...expected.path.split("/")).toLowerCase() || !path.resolve(target).toLowerCase().startsWith(`${path.resolve(mirrorRoot).toLowerCase()}${path.sep}`)) throw new Error(`run_scoped_long_route_recovery_target_escape:${expected.path}`);
    fs.mkdirSync(targetParent, { recursive: true });
    fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
    const observed = absoluteFileRow(target);
    if (observed.bytes !== expected.bytes || observed.sha256 !== expected.sha256) throw new Error(`run_scoped_long_route_recovery_copy_drift:${expected.path}`);
    rows.push({ path: target, relative_path: expected.path, bytes: observed.bytes, sha256: observed.sha256 });
    artifacts.push({ path: target, bytes: observed.bytes, sha256: observed.sha256 });
  }
  return {
    root: mirrorRoot,
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows,
    projection_sha256: shaStable(rows.map(({ relative_path, bytes, sha256 }) => ({ path: relative_path, bytes, sha256 }))),
  };
}

function verifyRunScopedLongRouteRecoveryMirror(mirror) {
  if (!mirror || !fs.existsSync(mirror.root)) throw new Error("run_scoped_long_route_recovery_mirror_missing");
  const topEntries = fs.readdirSync(mirror.root, { withFileTypes: true });
  const topDirectories = topEntries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  const topFiles = topEntries.filter((entry) => entry.isFile()).map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
  if (stableStringify(topDirectories) !== stableStringify([...LONG_ROUTE_IDS].sort((a, b) => a.localeCompare(b))) || stableStringify(topFiles) !== stableStringify(["summary.json"]) || topEntries.some((entry) => !entry.isDirectory() && !entry.isFile())) throw new Error("run_scoped_long_route_recovery_topology_drift");
  for (const route of LONG_ROUTE_IDS) if (fs.readdirSync(path.join(mirror.root, route), { withFileTypes: true }).some((entry) => !entry.isFile())) throw new Error(`run_scoped_long_route_recovery_nested_entry:${route}`);
  const rows = walkAbsoluteEvidenceFiles(mirror.root, path.dirname(mirror.root));
  const projection = rows.map(({ path: rowPath, bytes, sha256 }) => ({ path: rowPath, bytes, sha256 }));
  if (rows.length !== mirror.files || rows.reduce((sum, row) => sum + row.bytes, 0) !== mirror.bytes || shaStable(projection) !== mirror.projection_sha256) throw new Error("run_scoped_long_route_recovery_mirror_verification_drift");
  return { files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), projection_sha256: shaStable(projection) };
}

function validateChapterQualityReport(report) {
  const topKeys = ["schema", "generated_at", "method", "lenses", "chapters", "part_average"];
  const lensKeys = ["prose", "voice", "agency", "art", "density"];
  const chapterKeys = ["chapter", "title", "events", "outcomes", "choices", "art_keys", "speakers", "defects", "score"];
  const defectKeys = ["title_echo", "third_person_in_dialogue", "foreign_speaker", "outcome_repeats_action", "duplicate_line_types", "worst_line_repeat", "excess_repeats_over_3", "choiceless_events"];
  const scoreKeys = [...lensKeys, "total"];
  if (!report || stableStringify(Object.keys(report).sort()) !== stableStringify([...topKeys].sort()) || report.schema !== "donggrol.part1_chapter_quality.v1"
    || report.method !== "agent playthrough on 2026-08-08 plus static measurement; each lens is 10 points, 50 per chapter"
    || stableStringify(Object.keys(report.lenses ?? {}).sort()) !== stableStringify([...lensKeys].sort())
    || lensKeys.some((key) => typeof report.lenses[key] !== "string" || report.lenses[key].trim().length === 0)
    || !Array.isArray(report.chapters) || report.chapters.length !== 5
    || stableStringify(report.chapters.map((row) => row.chapter)) !== stableStringify(["CH01", "CH02", "CH03", "CH04", "CH05"])) throw new Error("chapter_quality_closed_schema_invalid");
  const totals = [];
  for (const row of report.chapters) {
    if (stableStringify(Object.keys(row).sort()) !== stableStringify([...chapterKeys].sort()) || typeof row.title !== "string" || row.title.trim().length === 0
      || ![row.events, row.outcomes, row.choices, row.art_keys, row.speakers].every((value) => Number.isInteger(value) && value >= 0)
      || row.outcomes > row.events || row.art_keys < 1 || row.speakers < 1
      || stableStringify(Object.keys(row.defects ?? {}).sort()) !== stableStringify([...defectKeys].sort())
      || defectKeys.some((key) => !Number.isInteger(row.defects[key]) || row.defects[key] < 0)
      || stableStringify(Object.keys(row.score ?? {}).sort()) !== stableStringify([...scoreKeys].sort())
      || scoreKeys.some((key) => !Number.isFinite(row.score[key])) || lensKeys.some((key) => row.score[key] < 0 || row.score[key] > 10)) throw new Error(`chapter_quality_row_invalid:${row.chapter}`);
    const recalculatedTotal = Number(lensKeys.reduce((sum, key) => sum + row.score[key], 0).toFixed(1));
    if (row.score.total !== recalculatedTotal || row.score.total < 0 || row.score.total > 50) throw new Error(`chapter_quality_total_mismatch:${row.chapter}:${row.score.total}:${recalculatedTotal}`);
    totals.push(recalculatedTotal);
  }
  const recalculatedPartAverage = Number((totals.reduce((sum, value) => sum + value, 0) / totals.length).toFixed(1));
  if (!Number.isFinite(report.part_average) || report.part_average !== recalculatedPartAverage) throw new Error(`chapter_quality_part_average_mismatch:${report.part_average}:${recalculatedPartAverage}`);
  return { chapter_count: report.chapters.length, lens_count: lensKeys.length, recalculated_totals: totals, recalculated_part_average: recalculatedPartAverage, closed_schema: true };
}

function validateChapterQualitySurface(options = {}) {
  const bytes = readBuffer("docs/ops/PART1_CHAPTER_QUALITY.json");
  const report = JSON.parse(bytes.toString("utf8"));
  if (!bytes.equals(jsonBuffer(report))) throw new Error("chapter_quality_surface_not_canonical_json");
  const recalculation = validateChapterQualityReport(report);
  const generatedMs = Date.parse(report.generated_at ?? "");
  if (!Number.isFinite(generatedMs)) throw new Error("chapter_quality_generated_at_invalid");
  if (options.generated_after_ms !== undefined && generatedMs < options.generated_after_ms) throw new Error("chapter_quality_generated_before_guard");
  if (options.generated_before_ms !== undefined && generatedMs > options.generated_before_ms) throw new Error("chapter_quality_generated_after_guard");
  const semantic = structuredClone(report);
  semantic.generated_at = "<volatile-generated-at>";
  const semanticProjectionSha256 = shaStable(semantic);
  if (options.expected_semantic_projection_sha256 && semanticProjectionSha256 !== options.expected_semantic_projection_sha256) throw new Error(`chapter_quality_semantic_projection_drift:${semanticProjectionSha256}`);
  return { row: fileRow("docs/ops/PART1_CHAPTER_QUALITY.json"), semantic_projection_sha256: semanticProjectionSha256, recalculation, status: "CURRENT" };
}

function validateGuardOutputClosure(options = {}) {
  if (GUARD_ALLOWED_WRITES.length !== 10 || new Set(GUARD_ALLOWED_WRITES).size !== 10) throw new Error("guard_allowed_surface_count_or_uniqueness_invalid");
  const derived = validateGuardDerivedOutputs(options.derived ?? {});
  const chapter = validateChapterQualitySurface(options.chapter ?? {});
  const flow = validateFlowAuditSurface(options.flow ?? {});
  const longRoute = validateLongRouteSurface(options.long_route ?? {});
  const projection = {
    derived_semantic_projection_sha256: derived.semantic_projection_sha256,
    chapter_semantic_projection_sha256: chapter.semantic_projection_sha256,
    flow_semantic_projection_sha256: flow.semantic_projection_sha256,
    flow_png_projection_sha256: flow.png_projection_sha256,
    long_route_semantic_projection_sha256: longRoute.semantic_projection_sha256,
    long_route_path_projection_sha256: longRoute.path_projection_sha256,
  };
  return { exact_allowed_surface_count: GUARD_ALLOWED_WRITES.length, derived, chapter, flow, long_route: longRoute, projection, projection_sha256: shaStable(projection) };
}
const absoluteFileRow = (absolute) => {
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`non_regular_file:${absolute}`);
  const bytes = fs.readFileSync(absolute);
  return { path: absolute, bytes: bytes.length, sha256: sha(bytes) };
};

function git(argv, encoding = "utf8") {
  const result = spawnSync("git", argv, { cwd: ROOT, encoding, maxBuffer: 256 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git_failed:${argv.join(" ")}:${String(result.stderr)}`);
  return result.stdout;
}

function xorshift32(input) {
  let value = input >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}

function calibrationStates(count = 10000) {
  const states = [];
  for (let index = 0; index < count; index += 1) {
    const seed = CALIBRATION_SEEDS[index % CALIBRATION_SEEDS.length] >>> 0;
    let value = xorshift32((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
    const take = (modulus) => {
      value = xorshift32(value);
      return value % modulus;
    };
    states.push({
      state_id: `P1-CAL-${String(index).padStart(5, "0")}`,
      ordinal: index,
      seed_index: index % CALIBRATION_SEEDS.length,
      seed_u32: seed,
      hp: 1 + (index % 100),
      stamina: Math.floor(index / 100) % 100,
      armor: take(6),
      medical: take(5),
      pressure: take(101),
      encounter_class: ["normal", "elite", "boss"][take(3)],
      route_strategy: ["rescue", "evidence", "escape"][take(3)],
      recovery_available: take(2) === 1,
      retreat_available: take(2) === 1,
      action_cost: take(46),
    });
  }
  return states;
}

function gameplayTuple(state) {
  return Object.fromEntries(CALIBRATION_GAMEPLAY_KEYS.map((key) => [key, state[key]]));
}

function calibrationProjection(states) {
  const canonicalLines = states.map((state) => stableStringify(state)).join("\n") + "\n";
  const gameplayLines = states.map((state) => stableStringify(gameplayTuple(state))).join("\n") + "\n";
  return {
    count: states.length,
    unique_state_ids: new Set(states.map((state) => state.state_id)).size,
    unique_canonical_states: new Set(states.map((state) => stableStringify(state))).size,
    unique_gameplay_tuples: new Set(states.map((state) => stableStringify(gameplayTuple(state)))).size,
    canonical_sha256: sha(canonicalLines),
    gameplay_tuple_sha256: sha(gameplayLines),
  };
}

function wilson(successes, total) {
  if (!Number.isInteger(successes) || !Number.isInteger(total) || successes < 0 || total <= 0 || successes > total) {
    throw new Error(`invalid_wilson_vector:${successes}:${total}`);
  }
  const z2 = WILSON_Z * WILSON_Z;
  const proportion = successes / total;
  const denominator = 1 + z2 / total;
  const center = (proportion + z2 / (2 * total)) / denominator;
  const half = WILSON_Z * Math.sqrt((proportion * (1 - proportion) / total) + (z2 / (4 * total * total))) / denominator;
  return { successes, total, lower: Math.max(0, center - half), upper: Math.min(1, center + half) };
}

function walkFiles(relativeRoot) {
  const absoluteRoot = resolveRepoPath(relativeRoot);
  if (!fs.existsSync(absoluteRoot)) throw new Error(`required_preimage_missing:${relativeRoot}`);
  const stat = fs.lstatSync(absoluteRoot);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`unsafe_inventory_root:${relativeRoot}`);
  const rows = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const absolute = path.join(directory, entry.name);
      const entryStat = fs.lstatSync(absolute);
      if (entryStat.isSymbolicLink()) throw new Error(`reparse_or_symlink_rejected:${rel(absolute)}`);
      if (entryStat.isDirectory()) visit(absolute);
      else if (entryStat.isFile()) rows.push(fileRow(rel(absolute)));
      else throw new Error(`unsupported_inventory_entry:${rel(absolute)}`);
    }
  };
  visit(absoluteRoot);
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}

function readRegularRepoFile(relative) {
  const absolute = resolveRepoPath(relative);
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("quality_closure_non_regular_file:" + relative);
  const real = fs.realpathSync.native(absolute).toLowerCase();
  if (real !== rootResolved.toLowerCase() && !real.startsWith(rootBoundary)) throw new Error("quality_closure_realpath_escape:" + relative);
  return fs.readFileSync(absolute);
}

function assertExactIdSet(label, sourceIds, bootstrapIds) {
  if (sourceIds.some((value) => typeof value !== "string" || value.length === 0)) throw new Error("quality_closure_invalid_id:" + label);
  if (new Set(sourceIds).size !== sourceIds.length) throw new Error("quality_closure_duplicate_id:" + label);
  const source = [...sourceIds].sort((a, b) => a.localeCompare(b));
  const expected = [...bootstrapIds].sort((a, b) => a.localeCompare(b));
  if (stableStringify(source) !== stableStringify(expected)) throw new Error("quality_closure_membership_mismatch:" + label + ":" + shaStable(source) + ":" + shaStable(expected));
}

function projectedP1Json(relative, bootstrap) {
  const value = JSON.parse(readRegularRepoFile(relative).toString("utf8"));
  const chapterId = (row) => /^CH0[1-5]$/u.test(row?.chapter_id ?? "");
  if (relative === "private/content/data/chapters.index.json") {
    const rows = value.chapters.filter(chapterId);
    assertExactIdSet("chapters", rows.map((row) => row.chapter_id), bootstrap.chapter_order);
    return { ...value, chapters: rows };
  }
  if (relative === "private/content/data/stats.registry.json") {
    const ids = Object.keys(bootstrap.stats_registry);
    assertExactIdSet("stats_registry", value.stats.map((row) => row.key), ids);
    return { ...value, stats: value.stats.filter((row) => Object.hasOwn(bootstrap.stats_registry, row.key)) };
  }
  if (relative === "private/content/data/npc.registry.json") {
    const rows = value.npcs.filter((row) => /^CH0[1-5]$/u.test(row.first_chapter ?? ""));
    assertExactIdSet("npcs", rows.map((row) => row.npc_id), Object.keys(bootstrap.npcs));
    return { ...value, npcs: rows };
  }
  if (relative === "private/content/data/enemy.registry.json") {
    const rows = value.enemies.filter((row) => /^CH0[1-5]$/u.test(row.introduced_in ?? ""));
    assertExactIdSet("enemies", rows.map((row) => row.enemy_id), Object.keys(bootstrap.enemies));
    return { ...value, enemies: rows };
  }
  if (relative === "private/content/data/inventory.items.json") {
    const rows = value.items.filter((row) => /^CH0[1-5]$/u.test(row.introduced_in ?? ""));
    assertExactIdSet("items", rows.map((row) => row.item_id), Object.keys(bootstrap.items));
    return { ...value, items: rows };
  }
  if (relative === "private/content/data/loot_tables.json") {
    assertExactIdSet("loot_tables", value.loot_tables.map((row) => row.loot_table_id), Object.keys(bootstrap.loot_tables));
    return { ...value, loot_tables: value.loot_tables.filter((row) => Object.hasOwn(bootstrap.loot_tables, row.loot_table_id)) };
  }
  if (relative === "private/content/data/encounter_tables.json") {
    const rows = value.encounter_tables.filter((row) => /^enc_ch0[1-5]_/u.test(row.encounter_table_id ?? ""));
    assertExactIdSet("encounter_tables", rows.map((row) => row.encounter_table_id), Object.keys(bootstrap.encounter_tables));
    return { ...value, encounter_tables: rows };
  }
  if (relative === "packages/app-runtime/src/assets/runtimeArtOverrides.json") {
    return { schema: value.schema, mappings: value.mappings.filter(chapterId) };
  }
  if (relative === "public/runtime-content/runtime-asset-manifest.json") {
    const mappings = value.mappings.filter(chapterId);
    const tasks = value.tasks.filter((row) => row.part_id === "P1" || chapterId(row));
    const assetGenerationQueue = value.asset_generation_queue.filter((row) => /\/CH0[1-5]_/iu.test(row.prompt_hint ?? ""));
    const keySet = new Set(assetGenerationQueue.map((row) => row.key));
    for (const row of mappings) {
      for (const key of ["runtime_art_key", "asset_id", "art_key_final"]) if (typeof row[key] === "string") keySet.add(row[key]);
      if (typeof row.filename_target === "string") {
        keySet.add(path.posix.basename(normalizeRel(row.filename_target)).replace(/\.[^.]+$/u, "").replace(/_v01$/iu, ""));
      }
    }
    const contentAliases = value.content_aliases.filter((row) => keySet.has(row.from) || keySet.has(row.to));
    return {
      version: value.version,
      known_art_keys: value.known_art_keys.filter((key) => keySet.has(key)),
      mappings,
      tasks,
      content_aliases: contentAliases,
      asset_generation_queue: assetGenerationQueue,
    };
  }
  throw new Error("quality_closure_unknown_projection:" + relative);
}

function collectP1QualityClosure() {
  const physicalPaths = new Set();
  const addFile = (relative) => {
    readRegularRepoFile(relative);
    physicalPaths.add(normalizeRel(relative));
  };
  const walk = (relativeRoot) => {
    const absoluteRoot = resolveRepoPath(relativeRoot);
    const rootStat = fs.lstatSync(absoluteRoot);
    if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("quality_closure_root_invalid:" + relativeRoot);
    const visit = (directory) => {
      for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        const absolute = path.join(directory, entry.name);
        const relative = rel(absolute);
        const stat = fs.lstatSync(absolute);
        if (stat.isSymbolicLink()) throw new Error("quality_closure_symlink_rejected:" + relative);
        if (stat.isDirectory()) visit(absolute);
        else if (stat.isFile()) addFile(relative);
        else throw new Error("quality_closure_unsupported_entry:" + relative);
      }
    };
    visit(absoluteRoot);
  };
  for (const root of QUALITY_CLOSURE_SELECTOR.whole_roots) walk(root);
  for (let chapter = 1; chapter <= 5; chapter += 1) {
    const id = String(chapter).padStart(2, "0");
    addFile("private/content/data/chapters/ch" + id + ".json");
    addFile("private/content/ui/ch" + id + ".ui_flow.json");
    addFile("private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH" + id + ".md");
  }
  const part1DataRoot = resolveRepoPath("private/content/data");
  for (const entry of fs.readdirSync(part1DataRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && /^part1\..*\.json$/u.test(entry.name)) addFile("private/content/data/" + entry.name);
  }
  for (const relative of QUALITY_CLOSURE_SELECTOR.explicit_files) addFile(relative);
  for (const relative of QUALITY_CLOSURE_SELECTOR.semantic_projection_files) addFile(relative);
  const bootstrap = JSON.parse(readRegularRepoFile(QUALITY_CLOSURE_SELECTOR.bootstrap_path).toString("utf8"));
  const semantic = new Set(QUALITY_CLOSURE_SELECTOR.semantic_projection_files);
  const rows = [...physicalPaths].sort((a, b) => a.localeCompare(b)).map((relative) => {
    const projected = semantic.has(relative) ? Buffer.from(stableStringify(projectedP1Json(relative, bootstrap)), "utf8") : readRegularRepoFile(relative);
    return { path: relative, mode: semantic.has(relative) ? "p1-json-projection" : "whole-file", bytes: projected.length, sha256: sha(projected) };
  });
  const physicalBytes = [...physicalPaths].reduce((sum, relative) => sum + readRegularRepoFile(relative).length, 0);
  const manifestBytes = Buffer.from(stableStringify(rows), "utf8");
  return {
    rows,
    physical_files: physicalPaths.size,
    physical_bytes: physicalBytes,
    projected_files: rows.length,
    projected_payload_bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    projection_manifest_bytes: manifestBytes.length,
    projection_sha256: sha(manifestBytes),
  };
}

function collectP1QualityClosureRows() {
  return collectP1QualityClosure().rows;
}

function closureWithWholeFileReplacement(closure, relative, replacementBytes) {
  if (!Buffer.isBuffer(replacementBytes)) throw new Error("closure_replacement_bytes_invalid");
  const normalized = normalizeRel(relative);
  const previous = closure.rows.find((row) => row.path === normalized);
  if (!previous || previous.mode !== "whole-file") throw new Error(`closure_replacement_target_invalid:${normalized}`);
  const rows = closure.rows.map((row) => row.path === normalized
    ? { path: normalized, mode: "whole-file", bytes: replacementBytes.length, sha256: sha(replacementBytes) }
    : { ...row });
  const manifestBytes = Buffer.from(stableStringify(rows), "utf8");
  return {
    rows,
    physical_files: closure.physical_files,
    physical_bytes: closure.physical_bytes - previous.bytes + replacementBytes.length,
    projected_files: rows.length,
    projected_payload_bytes: closure.projected_payload_bytes - previous.bytes + replacementBytes.length,
    projection_manifest_bytes: manifestBytes.length,
    projection_sha256: sha(manifestBytes),
  };
}

function targetPreimages() {
  const targets = [];
  for (const target of EXISTING_TARGETS) {
    const absolute = resolveRepoPath(target.path);
    if (!fs.existsSync(absolute)) throw new Error(`required_preimage_missing:${target.path}`);
    const stat = fs.lstatSync(absolute);
    if (stat.isSymbolicLink()) throw new Error(`preimage_reparse_rejected:${target.path}`);
    const rows = target.kind === "file" ? [fileRow(target.path)] : walkFiles(target.path);
    if ((target.kind === "file") !== stat.isFile() || (target.kind === "directory") !== stat.isDirectory()) {
      throw new Error(`preimage_kind_drift:${target.path}:${target.kind}`);
    }
    targets.push({
      path: target.path,
      kind: target.kind,
      absent_before: false,
      files: rows.length,
      bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
      projection_sha256: shaStable(rows),
      rows,
    });
  }
  for (const target of NEW_TARGETS) {
    if (fs.existsSync(resolveRepoPath(target.path))) throw new Error(`new_target_not_absent:${target.path}`);
    targets.push({ path: target.path, kind: target.kind, absent_before: true, files: 0, bytes: 0, projection_sha256: shaStable([]), rows: [] });
  }
  return targets;
}

function loadStep00() {
  const row = absoluteFileRow(STEP00_REPORT);
  if (row.sha256 !== STEP00_REPORT_SHA256) throw new Error(`step00_report_hash_drift:${row.sha256}`);
  const report = JSON.parse(fs.readFileSync(STEP00_REPORT, "utf8"));
  if (report.schema !== "donggrol.p1_9500_step00_authority_freeze.v1"
    || report.status !== "terminal-verified"
    || report.recovery?.attempt_id !== STEP00_ATTEMPT
    || report.recovery?.manifest_sha256 !== STEP00_MANIFEST_SHA256) {
    throw new Error("step00_not_terminal_authority");
  }
  return { report, row };
}

function loadCandidate008CommittedState() {
  const contractRow = fileRow(CONTRACT_PATH);
  const auditorRow = fileRow(AUDITOR_PATH);
  const packageRow = fileRow("package.json");
  for (const [label, row, expected] of [
    ["contract", contractRow, CANDIDATE_008_COMMITTED_INSTALLATION.contract],
    ["auditor", auditorRow, CANDIDATE_008_COMMITTED_INSTALLATION.auditor],
    ["package", packageRow, CANDIDATE_008_COMMITTED_INSTALLATION.package],
  ]) {
    if (row.bytes !== expected.bytes || row.sha256 !== expected.sha256) throw new Error(`candidate008_committed_${label}_preimage_drift:${row.sha256}`);
  }
  const contract = readJson(CONTRACT_PATH);
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (contract.candidate_id !== "STEP01-CANDIDATE-008-HISTORY-INIT-ORDER"
    || contract.schema !== "donggrol.part1.quality_contract.9500.v1"
    || shaStable(contract.superseded_candidate_history) !== "fcb3a4224d89b73f3d4f4553727846fa2d21c245c7d08677540956875e283d3e"
    || shaStable(payload) !== contract.integrity.contract_payload_sha256
    || contract.integrity.auditor_source_sha256 !== auditorRow.sha256
    || contract.installation.package_sha256_at_install !== packageRow.sha256
    || contract.baseline.install_source_fingerprint_sha256 !== CANDIDATE_008_INSTALL_SNAPSHOT.projection_sha256
    || stableStringify(contract.baseline.install_closure_summary) !== stableStringify(CANDIDATE_008_INSTALL_SNAPSHOT)
    || !Array.isArray(contract.baseline.install_source_rows) || contract.baseline.install_source_rows.length !== 180
    || shaStable(contract.baseline.install_source_rows) !== CANDIDATE_008_INSTALL_SNAPSHOT.projection_sha256) {
    throw new Error("candidate008_committed_contract_semantic_drift");
  }
  const failureRow = absoluteFileRow(CANDIDATE_008_FAILURE_PATH);
  const failureCoreRow = absoluteFileRow(path.join(CANDIDATE_008_EVIDENCE_DIR, "failure-core.json"));
  const failureRawRow = absoluteFileRow(path.join(CANDIDATE_008_EVIDENCE_DIR, "failure-raw.json"));
  const partialRow = absoluteFileRow(path.join(CANDIDATE_008_EVIDENCE_DIR, "partial-backup-manifest.json"));
  if (failureRow.bytes !== 4164 || failureRow.sha256 !== "508dafa532ac6babb1755987990d9196e0296ea538f1503299cff8bc1138bd3b"
    || failureCoreRow.sha256 !== "4dae8de44d4c133c5878708e61018704c7938e3109857cd9d5eb56e2afee7121"
    || failureRawRow.sha256 !== "dadcf4bc9aff1651e87f24f70714c6c3bdfac4f78050d887aea80ecced5bf600"
    || partialRow.sha256 !== "83f4c5afea8f7a76d9c61ae42134b6debfd97dab4b244b2ef9ab25a37fbde3a6") throw new Error("candidate008_failure_evidence_hash_drift");
  const failure = JSON.parse(fs.readFileSync(CANDIDATE_008_FAILURE_PATH, "utf8"));
  if (failure.candidate_id !== "STEP01-CANDIDATE-008-HISTORY-INIT-ORDER" || failure.attempt_id !== "20260824T124137740Z-52277ae5"
    || failure.status !== "failed-closed-committed" || failure.recovery !== CANDIDATE_008_RECOVERY_DIR
    || failure.backup_started !== true || failure.mutation_started !== true || failure.writes_performed !== true
    || failure.terminal_artifacts !== 0 || failure.terminal_seal_write_started !== false || failure.terminal_seal_readback_verified !== false
    || failure.terminal_state_transitions !== 0 || failure.terminal_outcome !== "NOT_STARTED" || failure.terminal_authority_valid !== false
    || failure.recovery_mirror?.status !== "succeeded" || failure.recovery_mirror?.original_attempt_id_preserved !== true
    || failure.recovery_mirror?.secondary_attempt_created !== false || failure.product_writes !== 0 || failure.p2_p4_writes !== 0
    || failure.tts_generation !== 0 || failure.external_mutations !== 0) throw new Error("candidate008_failure_evidence_semantic_drift");
  for (const terminalPath of [path.join(CANDIDATE_008_EVIDENCE_DIR, "terminal-seal.json"), path.join(CANDIDATE_008_RECOVERY_DIR, "terminal-seal.json")]) {
    if (fs.existsSync(terminalPath)) throw new Error(`candidate008_terminal_artifact_unexpected:${terminalPath}`);
  }
  return {
    contract,
    historical_source_rows: contract.baseline.install_source_rows,
    historical_closure: contract.baseline.install_closure_summary,
    installed_rows: { contract: contractRow, auditor: auditorRow, package: packageRow },
    failed_attempt: { attempt_id: failure.attempt_id, status: failure.status, recovery: failure.recovery, failure: failureRow, failure_core: failureCoreRow, failure_raw: failureRawRow, partial_manifest: partialRow, terminal_authority_valid: false, apply_count: 1 },
  };
}

function loadCandidate010CommittedState() {
  const contractRow = fileRow(CONTRACT_PATH);
  const auditorRow = fileRow(AUDITOR_PATH);
  const packageRow = fileRow("package.json");
  for (const [label, row, expected] of [
    ["contract", contractRow, CANDIDATE_010_COMMITTED_INSTALLATION.contract],
    ["auditor", auditorRow, CANDIDATE_010_COMMITTED_INSTALLATION.auditor],
    ["package", packageRow, CANDIDATE_010_COMMITTED_INSTALLATION.package],
  ]) {
    if (row.bytes !== expected.bytes || row.sha256 !== expected.sha256) throw new Error(`candidate010_committed_${label}_preimage_drift:${row.sha256}`);
  }
  const contract = readJson(CONTRACT_PATH);
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (contract.candidate_id !== "STEP01-CANDIDATE-010-DERIVED-OUTPUT-SEMANTIC-CLOSURE"
    || contract.schema !== "donggrol.part1.quality_contract.9500.v1"
    || shaStable(contract.superseded_candidate_history) !== "498a39992f9a0d763ff5ad2c530eea37dea8720e7a0357c41cd3bc33030a3b56"
    || shaStable(payload) !== contract.integrity.contract_payload_sha256
    || contract.integrity.auditor_source_sha256 !== auditorRow.sha256
    || contract.installation.package_sha256_at_install !== packageRow.sha256
    || contract.baseline.install_source_fingerprint_sha256 !== CANDIDATE_010_INSTALL_SNAPSHOT.projection_sha256
    || stableStringify(contract.baseline.install_closure_summary) !== stableStringify(CANDIDATE_010_INSTALL_SNAPSHOT)
    || !Array.isArray(contract.baseline.install_source_rows) || contract.baseline.install_source_rows.length !== 180
    || shaStable(contract.baseline.install_source_rows) !== CANDIDATE_010_INSTALL_SNAPSHOT.projection_sha256) {
    throw new Error("candidate010_committed_contract_semantic_drift");
  }
  const failureRow = absoluteFileRow(CANDIDATE_010_FAILURE_PATH);
  const failureCoreRow = absoluteFileRow(path.join(CANDIDATE_010_EVIDENCE_DIR, "failure-core.json"));
  const failureRawRow = absoluteFileRow(path.join(CANDIDATE_010_EVIDENCE_DIR, "failure-raw.json"));
  const partialRow = absoluteFileRow(path.join(CANDIDATE_010_EVIDENCE_DIR, "partial-backup-manifest.json"));
  if (failureRow.bytes !== 3884 || failureRow.sha256 !== "30ce34da32e1fefbed6fe05fdd6697858a83e2b9faa864987d0912b15f289233"
    || failureCoreRow.sha256 !== "34d713edfe2952f3bc50678b19f50b58c920b07c26bada713d09c6807cdeb145"
    || failureRawRow.sha256 !== "9006a29c8f47d1fb18f60f6b6f66fbb84231bf34d56efa2784de19a5180b0b9e"
    || partialRow.sha256 !== "aaa34883c2b58556f4b70b85fc88f36cee634193b71982e63d944effbc0238f9") throw new Error("candidate010_failure_evidence_hash_drift");
  const failure = JSON.parse(fs.readFileSync(CANDIDATE_010_FAILURE_PATH, "utf8"));
  if (failure.candidate_id !== "STEP01-CANDIDATE-010-DERIVED-OUTPUT-SEMANTIC-CLOSURE" || failure.attempt_id !== "20260824T145804951Z-6104fe6b"
    || failure.status !== "failed-closed-committed" || failure.recovery !== CANDIDATE_010_RECOVERY_DIR
    || failure.backup_started !== true || failure.mutation_started !== true || failure.writes_performed !== true
    || failure.terminal_artifacts !== 0 || failure.terminal_seal_write_started !== false || failure.terminal_seal_readback_verified !== false
    || failure.terminal_state_transitions !== 0 || failure.terminal_outcome !== "NOT_STARTED" || failure.terminal_authority_valid !== false
    || failure.recovery_mirror?.status !== "succeeded" || failure.recovery_mirror?.original_attempt_id_preserved !== true
    || failure.recovery_mirror?.secondary_attempt_created !== false || failure.product_writes !== 0 || failure.p2_p4_writes !== 0
    || failure.tts_generation !== 0 || failure.external_mutations !== 0
    || failure.error !== SUPERSEDED_CANDIDATE_HISTORY[9].failure_error) throw new Error("candidate010_failure_evidence_semantic_drift");
  for (const terminalPath of [path.join(CANDIDATE_010_EVIDENCE_DIR, "terminal-seal.json"), path.join(CANDIDATE_010_RECOVERY_DIR, "terminal-seal.json")]) {
    if (fs.existsSync(terminalPath)) throw new Error(`candidate010_terminal_artifact_unexpected:${terminalPath}`);
  }
  return {
    contract,
    historical_source_rows: contract.baseline.install_source_rows,
    historical_closure: contract.baseline.install_closure_summary,
    installed_rows: { contract: contractRow, auditor: auditorRow, package: packageRow },
    failed_attempt: { attempt_id: failure.attempt_id, status: failure.status, recovery: failure.recovery, failure: failureRow, failure_core: failureCoreRow, failure_raw: failureRawRow, partial_manifest: partialRow, terminal_authority_valid: false, apply_count: 1 },
  };
}

function loadCandidate014CommittedState() {
  const contractRow = fileRow(CONTRACT_PATH);
  const auditorRow = fileRow(AUDITOR_PATH);
  const packageRow = fileRow("package.json");
  const longRouteProducerRow = fileRow(LONG_ROUTE_PRODUCER_PATH);
  for (const [label, row, expected] of [
    ["contract", contractRow, CANDIDATE_014_COMMITTED_INSTALLATION.contract],
    ["auditor", auditorRow, CANDIDATE_014_COMMITTED_INSTALLATION.auditor],
    ["package", packageRow, CANDIDATE_014_COMMITTED_INSTALLATION.package],
    ["long-route-producer", longRouteProducerRow, CANDIDATE_014_COMMITTED_INSTALLATION.long_route_producer],
  ]) {
    if (row.bytes !== expected.bytes || row.sha256 !== expected.sha256) throw new Error(`candidate014_committed_${label}_preimage_drift:${row.sha256}`);
  }
  const contract = readJson(CONTRACT_PATH);
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (contract.candidate_id !== "STEP01-CANDIDATE-014-RUN-SCOPED-LONG-ROUTE-EVIDENCE-CLOSURE"
    || contract.schema !== "donggrol.part1.quality_contract.9500.v1"
    || shaStable(contract.superseded_candidate_history) !== "54c0e1e2eb612df6246279d537904b98e4b9a87846bdfab75d4b56c10f1ba27f"
    || shaStable(payload) !== contract.integrity.contract_payload_sha256
    || contract.integrity.auditor_source_sha256 !== auditorRow.sha256
    || contract.installation.package_sha256_at_install !== packageRow.sha256
    || contract.installation.long_route_producer_sha256_at_install !== longRouteProducerRow.sha256
    || contract.baseline.install_source_fingerprint_sha256 !== CANDIDATE_014_INSTALL_SNAPSHOT.projection_sha256
    || stableStringify(contract.baseline.install_closure_summary) !== stableStringify(CANDIDATE_014_INSTALL_SNAPSHOT)
    || !Array.isArray(contract.baseline.install_source_rows) || contract.baseline.install_source_rows.length !== 180
    || shaStable(contract.baseline.install_source_rows) !== CANDIDATE_014_INSTALL_SNAPSHOT.projection_sha256) {
    throw new Error("candidate014_committed_contract_semantic_drift");
  }
  const failureRow = absoluteFileRow(CANDIDATE_014_FAILURE_PATH);
  const failureCoreRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "failure-core.json"));
  const failureRawRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "failure-raw.json"));
  const partialRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "partial-backup-manifest.json"));
  const guardRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "gate-03-content-guard.json"));
  const guardRawRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "gate-03-content-guard-raw.json"));
  const preterminalRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "preterminal-result.json"));
  const artifactIndexRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "artifact-index.json"));
  const runScopedRow = absoluteFileRow(path.join(CANDIDATE_014_EVIDENCE_DIR, "run-scoped-long-route-evidence.json"));
  if (failureRow.bytes !== 14292 || failureRow.sha256 !== "441ea47b0e27bccb5a1d0ad3c1eeba233687475b15e322c8517ecdcb3360f981"
    || failureCoreRow.sha256 !== "355fc62f5bfdebf2ba87381b2abeb03f2138bade3ba5da3b1d55b060aef32625"
    || failureRawRow.sha256 !== "81bf31db8d097d1bcb913836af401bce1f8b9020ebf85be60609a7f772099df8"
    || partialRow.sha256 !== "9e2d42447f3cfda1cdd2ac393d9f9101bc9375c1b8608aec68a0fba682c163aa"
    || guardRow.sha256 !== "1fe8bf2eeaba1bae0b31641a46ece596666c05342677d3e13537c0a9b8592df1"
    || guardRawRow.sha256 !== "6fe944cf77588b779bbf37245df24cf7fada16225c5db0ff7a687aaee797d5a0"
    || preterminalRow.sha256 !== "0894cf6649d019c60aa161a2244493b2ae77f95dae067e31944b33d36ed70cc9"
    || artifactIndexRow.sha256 !== "6b3b2e4045f8030c2f53c934e22922d35c94dd2bc97fc3107b57b5c70d069658"
    || runScopedRow.sha256 !== "e7ab6a56ee7973a9b24d40f12a7f31c2875dd604b568c9118508f7a8ebb1dbb5") throw new Error("candidate014_failure_evidence_hash_drift");
  const guard = JSON.parse(fs.readFileSync(path.join(CANDIDATE_014_EVIDENCE_DIR, "gate-03-content-guard.json"), "utf8"));
  if (guard.exit_code !== 0 || guard.passed !== true || guard.started_at_utc !== "2026-08-24T18:37:23.451Z" || guard.completed_at_utc !== "2026-08-24T18:40:57.033Z") throw new Error("candidate014_guard_evidence_semantic_drift");
  const runScoped = JSON.parse(fs.readFileSync(path.join(CANDIDATE_014_EVIDENCE_DIR, "run-scoped-long-route-evidence.json"), "utf8"));
  if (runScoped.files !== 44 || runScoped.png_files !== 40 || runScoped.json_files !== 4 || runScoped.bytes !== 10660057 || runScoped.content_projection_sha256 !== "19570469f504e1e0ff852e82e21bfb254c05580d95636db733df1ae8481fecf6") throw new Error("candidate014_run_scoped_evidence_semantic_drift");
  const failure = JSON.parse(fs.readFileSync(CANDIDATE_014_FAILURE_PATH, "utf8"));
  if (failure.candidate_id !== "STEP01-CANDIDATE-014-RUN-SCOPED-LONG-ROUTE-EVIDENCE-CLOSURE" || failure.attempt_id !== "20260824T175634997Z-6f7ae2a5"
    || failure.status !== "failed-closed-committed" || failure.recovery !== CANDIDATE_014_RECOVERY_DIR
    || failure.backup_started !== true || failure.mutation_started !== true || failure.writes_performed !== true
    || failure.terminal_artifacts !== 0 || failure.terminal_seal_write_started !== false || failure.terminal_seal_readback_verified !== false
    || failure.terminal_state_transitions !== 0 || failure.terminal_outcome !== "NOT_STARTED" || failure.terminal_authority_valid !== false
    || failure.recovery_mirror?.status !== "succeeded" || failure.recovery_mirror?.original_attempt_id_preserved !== true
    || failure.recovery_mirror?.secondary_attempt_created !== false || failure.product_writes !== 0 || failure.p2_p4_writes !== 0
    || failure.tts_generation !== 0 || failure.external_mutations !== 0
    || !Array.isArray(failure.recovery_mirror?.verification_stages) || failure.recovery_mirror.verification_stages.length !== 2
    || failure.recovery_mirror.verification_stages.some((stage) => stage.files !== 239 || stage.bytes !== 91384859 || stage.row_projection_sha256 !== "0a5e55645eb4654d14ebc0e887957c2c78ca86b7d52a587ec6deef78b95dd1d1")
    || failure.partial_run_scoped_long_route?.files !== 44 || failure.partial_run_scoped_long_route?.bytes !== 10660057
    || failure.partial_run_scoped_long_route?.projection_sha256 !== "19570469f504e1e0ff852e82e21bfb254c05580d95636db733df1ae8481fecf6"
    || failure.error !== SUPERSEDED_CANDIDATE_HISTORY[13].failure_error) throw new Error("candidate014_failure_evidence_semantic_drift");
  for (const terminalPath of [path.join(CANDIDATE_014_EVIDENCE_DIR, "terminal-seal.json"), path.join(CANDIDATE_014_RECOVERY_DIR, "terminal-seal.json")]) {
    if (fs.existsSync(terminalPath)) throw new Error(`candidate014_terminal_artifact_unexpected:${terminalPath}`);
  }
  return {
    contract,
    historical_source_rows: contract.baseline.install_source_rows,
    historical_closure: contract.baseline.install_closure_summary,
    installed_rows: { contract: contractRow, auditor: auditorRow, package: packageRow, long_route_producer: longRouteProducerRow },
    failed_attempt: { attempt_id: failure.attempt_id, status: failure.status, recovery: failure.recovery, failure: failureRow, failure_core: failureCoreRow, failure_raw: failureRawRow, partial_manifest: partialRow, content_guard: guardRow, content_guard_raw: guardRawRow, preterminal_result: preterminalRow, artifact_index: artifactIndexRow, run_scoped_evidence: runScopedRow, run_scoped_long_route_files: 44, run_scoped_long_route_bytes: 10660057, terminal_authority_valid: false, apply_count: 1 },
  };
}

function loadCandidate015CommittedState() {
  const contractRow = fileRow(CONTRACT_PATH);
  const auditorRow = fileRow(AUDITOR_PATH);
  const packageRow = fileRow("package.json");
  const longRouteProducerRow = fileRow(LONG_ROUTE_PRODUCER_PATH);
  for (const [label, row, expected] of [
    ["contract", contractRow, CANDIDATE_015_COMMITTED_INSTALLATION.contract],
    ["auditor", auditorRow, CANDIDATE_015_COMMITTED_INSTALLATION.auditor],
    ["package", packageRow, CANDIDATE_015_COMMITTED_INSTALLATION.package],
    ["long-route-producer", longRouteProducerRow, CANDIDATE_015_COMMITTED_INSTALLATION.long_route_producer],
  ]) {
    if (row.bytes !== expected.bytes || row.sha256 !== expected.sha256) throw new Error(`candidate015_committed_${label}_preimage_drift:${row.sha256}`);
  }
  const contract = readJson(CONTRACT_PATH);
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (contract.candidate_id !== "STEP01-CANDIDATE-015-BINARY-PRESEAL-ARTIFACT-CLOSURE"
    || contract.schema !== "donggrol.part1.quality_contract.9500.v1"
    || shaStable(contract.superseded_candidate_history) !== "4bb89fd8f6b2ebdf3cb591ab1b7260103a8dbc4aef75be0fc144fa5ffba7b312"
    || shaStable(payload) !== contract.integrity.contract_payload_sha256
    || contract.integrity.auditor_source_sha256 !== auditorRow.sha256
    || contract.installation.package_sha256_at_install !== packageRow.sha256
    || contract.installation.long_route_producer_sha256_at_install !== longRouteProducerRow.sha256
    || contract.baseline.install_source_fingerprint_sha256 !== CANDIDATE_015_INSTALL_SNAPSHOT.projection_sha256
    || stableStringify(contract.baseline.install_closure_summary) !== stableStringify(CANDIDATE_015_INSTALL_SNAPSHOT)
    || !Array.isArray(contract.baseline.install_source_rows) || contract.baseline.install_source_rows.length !== 180
    || shaStable(contract.baseline.install_source_rows) !== CANDIDATE_015_INSTALL_SNAPSHOT.projection_sha256) {
    throw new Error("candidate015_committed_contract_semantic_drift");
  }
  const failureRow = absoluteFileRow(CANDIDATE_015_FAILURE_PATH);
  const failureCoreRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "failure-core.json"));
  const failureRawRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "failure-raw.json"));
  const partialRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "partial-backup-manifest.json"));
  const guardRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "gate-03-content-guard.json"));
  const guardRawRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "gate-03-content-guard-raw.json"));
  const preterminalRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "preterminal-result.json"));
  const artifactIndexRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "artifact-index.json"));
  const runScopedRow = absoluteFileRow(path.join(CANDIDATE_015_EVIDENCE_DIR, "run-scoped-long-route-evidence.json"));
  if (failureRow.bytes !== 14055 || failureRow.sha256 !== "8f4a717d732754b6abf54c432030ae20d2b165f1d87389c261a4f1e2569a8e93"
    || failureCoreRow.sha256 !== "e4bec89e38f2d47f5440208b08f62570db76d19a380d0c6dfdacc835e0dce01f"
    || failureRawRow.sha256 !== "58353bde550d79c77354b04a00aa46a11cb3c51b92e4caedb6eaf54260b39bc2"
    || partialRow.sha256 !== "b31aa99e9f8a399b8d8c40b899e2206031b982257ad03c5b7a8de76f5813bb05"
    || guardRow.sha256 !== "639fec052bbb5218f08dbc070eb140ffc0f71f77e1a2300ffa942213e12e0f72"
    || guardRawRow.sha256 !== "6bba9ebac5530574fe84130b89c9d114897c70d85a4be016b6dec15c347effcf"
    || preterminalRow.sha256 !== "cdf94ad91495679832f56797439b1704d54a43534ac04475a505885662704d15"
    || artifactIndexRow.sha256 !== "56042d3bb9a0e17977bfbed6c9f23a67e6c5dd896df2d8d3108112d494bc7aef"
    || runScopedRow.sha256 !== "fe780eede801c9a6631804449878069bcce28174e7a1788318107c7c195591d4") throw new Error("candidate015_failure_evidence_hash_drift");
  const guard = JSON.parse(fs.readFileSync(path.join(CANDIDATE_015_EVIDENCE_DIR, "gate-03-content-guard.json"), "utf8"));
  if (guard.exit_code !== 0 || guard.passed !== true || guard.started_at_utc !== "2026-08-24T19:48:30.650Z" || guard.completed_at_utc !== "2026-08-24T19:52:08.369Z") throw new Error("candidate015_guard_evidence_semantic_drift");
  const preterminal = JSON.parse(fs.readFileSync(path.join(CANDIDATE_015_EVIDENCE_DIR, "preterminal-result.json"), "utf8"));
  if (preterminal.backup_started !== true || preterminal.mutation_started !== false || preterminal.source?.launcher_source_sha256 !== "e86affe46b79f4b5bb5a8e45de658c03dcb8f4239e805e37f28a798a0ad3a53a") throw new Error("candidate015_preterminal_lifecycle_evidence_drift");
  const runScoped = JSON.parse(fs.readFileSync(path.join(CANDIDATE_015_EVIDENCE_DIR, "run-scoped-long-route-evidence.json"), "utf8"));
  if (runScoped.files !== 44 || runScoped.png_files !== 40 || runScoped.json_files !== 4 || runScoped.bytes !== 10669725 || runScoped.content_projection_sha256 !== "34612e26d190b51e1de0f12e485ba4504253aa515b4efa1ea10b0db78ab9e774") throw new Error("candidate015_run_scoped_evidence_semantic_drift");
  const failure = JSON.parse(fs.readFileSync(CANDIDATE_015_FAILURE_PATH, "utf8"));
  if (failure.candidate_id !== "STEP01-CANDIDATE-015-BINARY-PRESEAL-ARTIFACT-CLOSURE" || failure.attempt_id !== "20260824T191047195Z-ca670815"
    || failure.status !== "failed-closed-committed" || failure.recovery !== CANDIDATE_015_RECOVERY_DIR
    || failure.backup_started !== true || failure.mutation_started !== true || failure.writes_performed !== true
    || failure.terminal_artifacts !== 0 || failure.terminal_seal_write_started !== false || failure.terminal_seal_readback_verified !== false
    || failure.terminal_state_transitions !== 0 || failure.terminal_outcome !== "NOT_STARTED" || failure.terminal_authority_valid !== false
    || failure.recovery_mirror?.status !== "succeeded" || failure.recovery_mirror?.original_attempt_id_preserved !== true
    || failure.recovery_mirror?.secondary_attempt_created !== false || failure.product_writes !== 0 || failure.p2_p4_writes !== 0
    || failure.tts_generation !== 0 || failure.external_mutations !== 0
    || !Array.isArray(failure.recovery_mirror?.verification_stages) || failure.recovery_mirror.verification_stages.length !== 2
    || failure.recovery_mirror.verification_stages.some((stage) => stage.files !== 239 || stage.bytes !== 91404854 || stage.row_projection_sha256 !== "80d1a1284bc335165b454475a2fbff89d0671e2bcc4315d27c6cbf6c572f1ea9")
    || failure.partial_run_scoped_long_route?.files !== 44 || failure.partial_run_scoped_long_route?.bytes !== 10669725
    || failure.partial_run_scoped_long_route?.projection_sha256 !== "34612e26d190b51e1de0f12e485ba4504253aa515b4efa1ea10b0db78ab9e774"
    || failure.error !== SUPERSEDED_CANDIDATE_HISTORY[14].failure_error) throw new Error("candidate015_failure_evidence_semantic_drift");
  for (const terminalPath of [path.join(CANDIDATE_015_EVIDENCE_DIR, "terminal-seal.json"), path.join(CANDIDATE_015_RECOVERY_DIR, "terminal-seal.json")]) {
    if (fs.existsSync(terminalPath)) throw new Error(`candidate015_terminal_artifact_unexpected:${terminalPath}`);
  }
  return {
    contract,
    historical_source_rows: contract.baseline.install_source_rows,
    historical_closure: contract.baseline.install_closure_summary,
    installed_rows: { contract: contractRow, auditor: auditorRow, package: packageRow, long_route_producer: longRouteProducerRow },
    failed_attempt: { attempt_id: failure.attempt_id, status: failure.status, recovery: failure.recovery, failure: failureRow, failure_core: failureCoreRow, failure_raw: failureRawRow, partial_manifest: partialRow, content_guard: guardRow, content_guard_raw: guardRawRow, preterminal_result: preterminalRow, artifact_index: artifactIndexRow, run_scoped_evidence: runScopedRow, run_scoped_long_route_files: 44, run_scoped_long_route_bytes: 10669725, preterminal_mutation_started: false, failure_handler_mutation_started: true, terminal_authority_valid: false, apply_count: 1 },
  };
}

function verifyFrozenRows(rows, reasonPrefix) {
  const current = [];
  for (const expected of rows) {
    if (!fs.existsSync(resolveRepoPath(expected.path))) throw new Error(`${reasonPrefix}_missing:${expected.path}`);
    const observed = fileRow(expected.path);
    if (observed.bytes !== expected.bytes || observed.sha256 !== expected.sha256) {
      throw new Error(`${reasonPrefix}_drift:${expected.path}:${expected.sha256}:${observed.sha256}`);
    }
    current.push(observed);
  }
  return { files: current.length, bytes: current.reduce((sum, row) => sum + row.bytes, 0), projection_sha256: shaStable(current) };
}

function collectFrozenGuards(step00) {
  const p2p4Rows = step00.authority?.p2_p4?.protected_scope?.rows ?? [];
  if (p2p4Rows.length !== 171 || step00.authority?.p2_p4?.protected_scope?.projection_sha256 !== "3e98d013e2723349e4c8bc4baed281e1f11ec34b292ba77e9b6e863a615aabae") {
    throw new Error("step00_p2p4_authority_drift");
  }
  const p2p4 = verifyFrozenRows(p2p4Rows, "p2p4_guard");
  const approved = step00.authority?.tts?.approved_runtime_verification;
  if (approved?.all_match !== true) throw new Error("step00_tts_not_approved");
  const ttsPaths = new Set((approved.consumer_files ?? []).map((row) => row.path));
  ttsPaths.add("apps/part1/src/content/approvedVoiceManifest.json");
  ttsPaths.add("docs/ops/PART1_TTS_TEXT_LOCK.json");
  ttsPaths.add(`public${approved.cue.runtime_path}`);
  const ttsRows = [...ttsPaths].sort().map(fileRow);
  const expectedByPath = new Map((step00.authority?.critical_files ?? []).map((row) => [row.path, row]));
  for (const row of approved.consumer_files ?? []) expectedByPath.set(row.path, row);
  expectedByPath.set(`public${approved.cue.runtime_path}`, { bytes: approved.cue.bytes, sha256: approved.cue.sha256 });
  for (const row of ttsRows) {
    const expected = expectedByPath.get(row.path);
    if (!expected) throw new Error(`tts_step00_preimage_missing:${row.path}`);
    if (expected.bytes !== row.bytes || expected.sha256 !== row.sha256) throw new Error(`tts_guard_drift:${row.path}`);
  }
  const approvedVoice = readJson("apps/part1/src/content/approvedVoiceManifest.json");
  if (sha(jsonBuffer(approvedVoice.cues ?? [])) !== step00.authority.tts.approved_voice_projection_sha256) throw new Error("tts_approved_voice_projection_drift");
  const textLock = readJson("docs/ops/PART1_TTS_TEXT_LOCK.json");
  if (textLock.entries?.length !== 355 || textLock.content_sha256 !== step00.authority.tts.text_lock_content_sha256) throw new Error("tts_text_lock_semantic_drift");
  return {
    p2_p4: {
      files: p2p4.files,
      bytes: p2p4.bytes,
      projection_sha256: p2p4.projection_sha256,
      step00_projection_sha256: step00.authority.p2_p4.protected_scope.projection_sha256,
      runtime_fingerprint_sha256: step00.authority.p2_p4.runtime_fingerprint_sha256,
    },
    tts: {
      files: ttsRows.length,
      projection_sha256: shaStable(ttsRows),
      approved_voice_projection_sha256: step00.authority.tts.approved_voice_projection_sha256,
      text_lock_content_sha256: step00.authority.tts.text_lock_content_sha256,
      audio_set_fingerprint: step00.authority.tts.audio_set_fingerprint,
      all_match: true,
      rows: ttsRows,
    },
  };
}

function updatedPackageBytesFromObject(packageJson) {
  if (!packageJson.scripts || typeof packageJson.scripts !== "object") throw new Error("package_scripts_missing");
  for (const [name, command] of Object.entries(REQUIRED_PACKAGE_SCRIPTS)) {
    if (!Object.hasOwn(packageJson.scripts, name)) throw new Error(`installed_successor_required_script_missing:${name}`);
    if (packageJson.scripts[name] !== command) throw new Error(`installed_successor_required_script_drift:${name}`);
  }
  const currentGuard = packageJson.scripts["qa:part1:content-guard"];
  if (typeof currentGuard !== "string" || currentGuard.trim() === "") throw new Error("content_guard_missing");
  const suffixCount = currentGuard.split(CONTENT_GUARD_SUFFIX).length - 1;
  if (suffixCount !== 1 || !currentGuard.endsWith(` && ${CONTENT_GUARD_SUFFIX}`)) throw new Error(`installed_successor_content_guard_suffix_invalid:${suffixCount}`);
  const currentSpine = packageJson.scripts["qa:part1:encounter-agency-spine"];
  if (![CANDIDATE_008_ENCOUNTER_AGENCY_SPINE_SCRIPT, ENCOUNTER_AGENCY_SPINE_SCRIPT].includes(currentSpine)) throw new Error("installed_successor_encounter_agency_spine_preimage_drift");
  packageJson.scripts["qa:part1:encounter-agency-spine"] = ENCOUNTER_AGENCY_SPINE_SCRIPT;
  return jsonBuffer(packageJson);
}

function updatedLongRouteProducerBytes() {
  const current = readBuffer(LONG_ROUTE_PRODUCER_PATH).toString("utf8");
  const oldFunction = `async function screenshot(page, outDir, name) {
  await page.screenshot({ path: path.join(outDir, \`${"${name}"}.png\`), fullPage: true }).catch(() => undefined);
}`;
  const newFunction = `async function screenshot(page, outDir, name, routeResult) {
  const fileName = \`${"${name}"}.png\`;
  const outputPath = path.join(outDir, fileName);
  await page.screenshot({ path: outputPath, fullPage: true });
  const stat = await fs.stat(outputPath);
  if (!stat.isFile() || stat.size < 33) throw new Error(\`long_route_screenshot_receipt_invalid:${"${fileName}"}\`);
  routeResult.screenshotReceipts.push({ name: fileName, bytes: stat.size });
}`;
  const oldFunctionCount = current.split(oldFunction).length - 1;
  const newFunctionCount = current.split(newFunction).length - 1;
  if (!((oldFunctionCount === 1 && newFunctionCount === 0) || (oldFunctionCount === 0 && newFunctionCount === 1))) throw new Error(`long_route_screenshot_function_preimage_drift:${oldFunctionCount}:${newFunctionCount}`);
  let next = oldFunctionCount === 1 ? current.replace(oldFunction, newFunction) : current;
  const callPattern = /await screenshot\(page, outDir, ([^;\r\n]+)\);/gu;
  const calls = [...next.matchAll(callPattern)];
  if (calls.length !== 6) throw new Error(`long_route_screenshot_callsite_preimage_drift:${calls.length}`);
  const oldCalls = calls.filter((match) => !match[1].endsWith(", routeResult"));
  const installedCalls = calls.filter((match) => match[1].endsWith(", routeResult"));
  if (!((oldCalls.length === 6 && installedCalls.length === 0) || (oldCalls.length === 0 && installedCalls.length === 6))) throw new Error(`long_route_screenshot_callsite_state_mixed:${oldCalls.length}:${installedCalls.length}`);
  if (oldCalls.length === 6) next = next.replace(callPattern, "await screenshot(page, outDir, $1, routeResult);");
  const receiptPattern = /    nonInteractiveEvents: \[\],(\r?\n)    finalState: null,/gu;
  const receiptMatches = [...next.matchAll(receiptPattern)];
  const installedReceiptCount = (next.match(/    screenshotReceipts: \[\],/gu) ?? []).length;
  if (receiptMatches.length === 1 && installedReceiptCount === 0) {
    const receiptNewline = receiptMatches[0][1];
    next = next.replace(receiptPattern, `    nonInteractiveEvents: [],${receiptNewline}    screenshotReceipts: [],${receiptNewline}    finalState: null,`);
  } else if (!(receiptMatches.length === 0 && installedReceiptCount === 1)) {
    throw new Error(`long_route_receipt_state_anchor_drift:${receiptMatches.length}:${installedReceiptCount}`);
  }
  const finalAnchor = "  routeResult.finishedAt = new Date().toISOString();\n  await writeJson(path.join(outDir, \"result.json\"), routeResult);";
  const installedFinalReceipt = `  routeResult.finishedAt = new Date().toISOString();
  if (routeResult.screenshotReceipts.length === 0 || new Set(routeResult.screenshotReceipts.map((row) => row.name)).size !== routeResult.screenshotReceipts.length) {
    throw new Error(\`long_route_screenshot_receipt_set_invalid:${"${route.id}"}\`);
  }
  await writeJson(path.join(outDir, "result.json"), routeResult);`;
  const oldFinalCount = next.split(finalAnchor).length - 1;
  const installedFinalCount = next.split(installedFinalReceipt).length - 1;
  if (oldFinalCount === 1 && installedFinalCount === 0) next = next.replace(finalAnchor, installedFinalReceipt);
  else if (!(oldFinalCount === 0 && installedFinalCount === 1)) throw new Error(`long_route_receipt_final_anchor_drift:${oldFinalCount}:${installedFinalCount}`);
  const finalCalls = [...next.matchAll(callPattern)];
  if (finalCalls.length !== 6 || finalCalls.some((match) => !match[1].endsWith(", routeResult")) || next.includes("page.screenshot({ path: path.join(outDir") || /page\.screenshot\([^;]+\.catch\(/su.test(next)) throw new Error("long_route_screenshot_failure_swallow_not_removed");
  return Buffer.from(next, "utf8");
}

const LONG_ROUTE_PRODUCER_AFTER_BYTES = updatedLongRouteProducerBytes();
const LONG_ROUTE_PRODUCER_AFTER_ROW = Object.freeze({ path: LONG_ROUTE_PRODUCER_PATH, bytes: LONG_ROUTE_PRODUCER_AFTER_BYTES.length, sha256: sha(LONG_ROUTE_PRODUCER_AFTER_BYTES) });
const GUARD_EXISTING_OUTPUT_PRODUCERS_AFTER = Object.freeze(GUARD_EXISTING_OUTPUT_PRODUCERS.map((producer) => {
  if (producer.id !== "long-route") return producer;
  const sourceRows = producer.source_rows.map((row) => row.path === LONG_ROUTE_PRODUCER_PATH ? LONG_ROUTE_PRODUCER_AFTER_ROW : row);
  return Object.freeze({
    ...producer,
    producer_bytes: LONG_ROUTE_PRODUCER_AFTER_ROW.bytes,
    producer_sha256: LONG_ROUTE_PRODUCER_AFTER_ROW.sha256,
    source_rows: Object.freeze(sourceRows),
    source_projection_sha256: shaStable(sourceRows),
  });
}));

function generatedLongRouteProducerSelfTest() {
  const result = spawnSync(process.execPath, ["--input-type=module", "--check"], { cwd: ROOT, input: LONG_ROUTE_PRODUCER_AFTER_BYTES, encoding: "utf8", maxBuffer: 4 * 1024 * 1024, env: cleanChildEnv() });
  const source = LONG_ROUTE_PRODUCER_AFTER_BYTES.toString("utf8");
  const receiptCallCount = (source.match(/await screenshot\(page, outDir, [^;\r\n]+, routeResult\);/gu) ?? []).length;
  if (result.error || result.status !== 0 || receiptCallCount !== 6 || /page\.screenshot\([^;]+\.catch\(/su.test(source) || !source.includes("screenshotReceipts: []") || !source.includes("routeResult.screenshotReceipts.push")) throw new Error(`generated_long_route_producer_self_test_failed:${result.status}:${receiptCallCount}:${String(result.stderr)}`);
  return { fixture: "long-route-screenshot-fail-loud-receipts", status: "self-test-passed", writes_performed: false, generated: LONG_ROUTE_PRODUCER_AFTER_ROW, screenshot_calls_receipted: receiptCallCount, swallowed_screenshot_errors: 0 };
}

function npmRunReferences(command) {
  if (typeof command !== "string") return [];
  return [...command.matchAll(/\bnpm run ([A-Za-z0-9:_-]+)/gu)].map((match) => match[1]);
}

function fullContentGuardComposition(packageJson) {
  const scripts = packageJson?.scripts;
  if (!scripts || typeof scripts !== "object" || Array.isArray(scripts)) throw new Error("content_guard_composition_scripts_missing");
  const guard = scripts["qa:part1:content-guard"];
  if (typeof guard !== "string" || guard.trim() !== guard || guard.length === 0) throw new Error("content_guard_composition_command_invalid");
  const orderedTokens = guard.split(" && ");
  if (orderedTokens.length === 0 || orderedTokens.some((token) => !/^npm run [A-Za-z0-9:_-]+$/u.test(token))) throw new Error("content_guard_composition_token_invalid");
  const directNames = orderedTokens.map((token) => token.slice("npm run ".length));
  if (new Set(directNames).size !== directNames.length) throw new Error("content_guard_composition_duplicate_direct_script");
  const directCommandRows = directNames.map((name) => {
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error(`content_guard_direct_script_missing:${name}`);
    return { package_script: name, command };
  });
  const visited = new Set();
  const queue = ["qa:part1:content-guard"];
  while (queue.length) {
    const name = queue.shift();
    if (visited.has(name)) continue;
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error(`content_guard_transitive_script_missing:${name}`);
    visited.add(name);
    for (const referenced of npmRunReferences(command)) if (!visited.has(referenced)) queue.push(referenced);
  }
  const transitiveCommandRows = [...visited].sort((a, b) => a.localeCompare(b)).map((name) => ({ package_script: name, command: scripts[name], npm_run_references: npmRunReferences(scripts[name]) }));
  const projection = { guard_command: guard, ordered_tokens: orderedTokens, direct_command_rows: directCommandRows, transitive_command_rows: transitiveCommandRows };
  return { ...projection, projection_sha256: shaStable(projection) };
}

function assertFullContentGuardComposition(packageJson, expected, reason = "content_guard_full_composition_drift") {
  const current = fullContentGuardComposition(packageJson);
  if (stableStringify(current) !== stableStringify(expected)) throw new Error(`${reason}:${expected.projection_sha256}:${current.projection_sha256}`);
  return current;
}

function updatedPackageBytes() {
  return updatedPackageBytesFromObject(readJson("package.json"));
}

function installedSuccessorSelfTest() {
  const installed = readJson("package.json");
  const installedBytes = readBuffer("package.json");
  if (installed.scripts?.["qa:part1:encounter-agency-spine"] !== ENCOUNTER_AGENCY_SPINE_SCRIPT) throw new Error("installed_successor_condition_before_boss_spine_missing");
  const successorBytes = updatedPackageBytesFromObject(structuredClone(installed));
  const successor = JSON.parse(successorBytes.toString("utf8"));
  const successorGuardComposition = fullContentGuardComposition(successor);
  if (!successorBytes.equals(installedBytes)) throw new Error("installed_successor_idempotent_current_package_mismatch");
  const idempotentBytes = updatedPackageBytesFromObject(structuredClone(successor));
  if (!idempotentBytes.equals(successorBytes)) throw new Error("installed_successor_idempotent_package_mismatch");
  const cases = [];
  const expectRejected = (id, mutate, expectedPrefix) => {
    const fixture = structuredClone(installed);
    mutate(fixture);
    let reason = null;
    try { updatedPackageBytesFromObject(fixture); } catch (error) { reason = error instanceof Error ? error.message : String(error); }
    if (!reason?.startsWith(expectedPrefix)) throw new Error(`installed_successor_negative_fixture_failed:${id}:${reason}`);
    cases.push({ id, expected_rejected: true, reason });
  };
  expectRejected("missing-required-script", (value) => { delete value.scripts["qa:part1:9500-quality-contract"]; }, "installed_successor_required_script_missing:");
  expectRejected("drifted-required-script", (value) => { value.scripts["qa:part1:9500-quality-contract"] += " --drift"; }, "installed_successor_required_script_drift:");
  expectRejected("duplicate-guard-suffix", (value) => { value.scripts["qa:part1:content-guard"] += ` && ${CONTENT_GUARD_SUFFIX}`; }, "installed_successor_content_guard_suffix_invalid:");
  expectRejected("missing-guard", (value) => { delete value.scripts["qa:part1:content-guard"]; }, "content_guard_missing");
  expectRejected("unknown-spine-preimage", (value) => { value.scripts["qa:part1:encounter-agency-spine"] = "npm run unknown"; }, "installed_successor_encounter_agency_spine_preimage_drift");
  const fullCompositionCases = [];
  const expectCompositionRejected = (id, mutate, expectedPrefix = "fixture_full_guard_composition_drift:") => {
    const fixture = structuredClone(successor); mutate(fixture);
    let reason = null;
    try { assertFullContentGuardComposition(fixture, successorGuardComposition, "fixture_full_guard_composition_drift"); } catch (error) { reason = error instanceof Error ? error.message : String(error); }
    if (!reason?.startsWith(expectedPrefix)) throw new Error(`installed_successor_full_composition_fixture_failed:${id}:${reason}`);
    fullCompositionCases.push({ id, expected_rejected: true, reason });
  };
  expectCompositionRejected("delete-direct-guard-token", (value) => { value.scripts["qa:part1:content-guard"] = value.scripts["qa:part1:content-guard"].split(" && ").filter((token) => token !== "npm run qa:part1:flow").join(" && "); });
  expectCompositionRejected("direct-script-noop", (value) => { value.scripts["qa:part1:flow"] = "node -e \"process.exit(0)\""; });
  expectCompositionRejected("delete-transitive-script", (value) => { delete value.scripts["qa:part1:agency-outcomes"]; }, "content_guard_transitive_script_missing:qa:part1:agency-outcomes");
  expectCompositionRejected("transitive-script-noop", (value) => { value.scripts["qa:part1:agency-outcomes"] = "node -e \"process.exit(0)\""; });
  expectCompositionRejected("extra-direct-token", (value) => { value.scripts["qa:part1:content-guard"] += " && npm run qa:part1:agency-outcomes"; });
  return { fixture: "installed-successor-idempotence-and-drift", status: "self-test-passed", writes_performed: false, installed_package_sha256: sha(installedBytes), successor_package_sha256: sha(successorBytes), idempotent_successor_sha256: sha(idempotentBytes), exact_change: "none; installed condition-before-boss package authority preserved", full_content_guard_composition: successorGuardComposition, negative_cases: cases, negative_case_count: cases.length, full_composition_negative_cases: fullCompositionCases, full_composition_negative_case_count: fullCompositionCases.length };
}

function assertGeneratedAuditorSyntax() {
  for (const forbidden of ["QUALITY_CLAIM_" + "VALIDATED", "QUALITY_" + "PASS", "CLAIM_RECEIPTS_" + "VALIDATED"]) {
    if (AUDITOR_SOURCE.includes(forbidden)) throw new Error(`generated_auditor_forbidden_success_path:${forbidden}`);
  }
  const result = spawnSync(process.execPath, ["--input-type=module", "--check"], {
    cwd: ROOT,
    input: AUDITOR_SOURCE,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(`generated_auditor_syntax_invalid:${String(result.stderr)}`);
}

const AUDITOR_SOURCE = String.raw`#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PREVIEW_BUILD = false;
const PREVIEW_NONCE = "p1-9500-step01-auditor-preview-4f27c9d1";
const forbiddenEmbedded = Object.keys(process.env).filter((name) => name.toUpperCase().startsWith("P1_9500_EMBEDDED_"));
const previewNames = Object.keys(process.env).filter((name) => name.toUpperCase().startsWith("DONGGROL_STEP01_PREVIEW_"));
let startupRejection = null;
if (forbiddenEmbedded.length > 0) startupRejection = new Error("legacy_embedded_environment_rejected:" + forbiddenEmbedded.sort().join(","));
else if (!PREVIEW_BUILD && previewNames.length > 0) startupRejection = new Error("installed_preview_environment_rejected:" + previewNames.sort().join(","));
else if (PREVIEW_BUILD && process.env.DONGGROL_STEP01_PREVIEW_NONCE !== PREVIEW_NONCE) startupRejection = new Error("preview_nonce_invalid");
const PREVIEW = PREVIEW_BUILD;
const ROOT = PREVIEW ? path.resolve(process.env.DONGGROL_STEP01_PREVIEW_ROOT || "") : path.resolve(import.meta.dirname, "..");
const CONTRACT_PATH = path.join(ROOT, "docs", "ops", "PART1_9500_QUALITY_CONTRACT.json");
const STEP00_REPORT = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260824-donggrolgamebook-p1-9500-quality-remediation-v1\\evidence\\DonggrolGameBook\\2026-08-24\\step-00-authority-freeze\\20260824T093623123Z-4b8d26ae\\authority-freeze.json";
const HASH_RE = /^[a-f0-9]{64}$/u;
const WILSON_Z = 1.959963984540054;
const CANDIDATE_ID = "STEP01-CANDIDATE-016-MUTATION-LIFECYCLE-LATCH-CLOSURE";
const SUPERSEDED_CANDIDATE_HISTORY = ${JSON.stringify(SUPERSEDED_CANDIDATE_HISTORY)};
const REASONS = ["LEGACY_SCORE_950_REJECTED","LEGACY_SCORE_954_REJECTED","LEGACY_SCORE_972_REJECTED","LEGACY_CURRENT_AUTHORITY_REJECTED","REVIEWER_FLOOR_BELOW_9500","MISSING_EVIDENCE_UNPROVEN","STALE_SOURCE_FINGERPRINT","DEBUG_INJECTION_NOT_NATURAL_PLAY","CALIBRATION_STATE_COUNT_NOT_10000","CALIBRATION_DUPLICATE_STATE","CALIBRATION_NONDETERMINISTIC","HUMAN_STAGE_DENOMINATOR_INVALID","HUMAN_DROPOUT_EXCLUDED","WILSON_INTERVAL_MISMATCH","PRIVACY_RAW_PROSE_FORBIDDEN","PRIVACY_IDENTIFIER_FORBIDDEN","THIRD_REVIEW_CANNOT_RAISE_FLOOR","P0_P1_DEFECTS_NONZERO","DOMAIN_SET_INVALID","SCORE_VALUE_INVALID","CLAIMED_SCORE_NOT_REVIEWER_FLOOR","THIRD_REVIEW_INVALID","EVIDENCE_PATH_OR_HASH_INVALID","HUMAN_COUNT_INVALID","WILSON_SELF_ASSERTED_OR_MISMATCH","PACKAGE_SOURCE_FINGERPRINT_MISMATCH","CALIBRATION_GAMEPLAY_TUPLE_DUPLICATE","CLAIM_PATH_INVALID","EVIDENCE_SCHEMA_INVALID","EVIDENCE_REFERENCE_INVALID","EVIDENCE_DUPLICATE_OR_UNUSED","EVIDENCE_SUBJECT_FINGERPRINT_MISMATCH","REVIEWER_RECEIPT_INVALID","DEFECT_LEDGER_INVALID","HUMAN_RECEIPT_INVALID","PRIVACY_RECEIPT_INVALID","REVIEWER_RECEIPT_MISSING","HUMAN_QUALITY_THRESHOLD_NOT_MET","CHARACTER_DISTINCTION_THRESHOLD_NOT_MET","DEVICE_EVIDENCE_INVALID","ROUTE_PROTOCOL_EVIDENCE_INVALID","EXTERNAL_ATTESTATION_UNVERIFIED"];
const NEGATIVE_FIXTURE_COUNT = 68;
const DOMAIN_IDS = ["narrative_world_foreshadowing","korean_prose_context_outcomes","immersion_pacing_direction","characters_npcs_relations_villains","choice_freedom_battle_fun","quests_items_relations_endings","visuals_portraits_cutouts_scene_fit","mobile_ux_accessibility_audio","type_runtime_save_package","interest_completion_replay"];
const SEEDS = [0x13579bdf,0x2468ace0,0x9e3779b9,0x7f4a7c15,0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x1f83d9ab];
const GAMEPLAY_KEYS = ["hp","stamina","armor","medical","pressure","encounter_class","route_strategy","recovery_available","retreat_available","action_cost"];
const SELECTOR = ${JSON.stringify(QUALITY_CLOSURE_SELECTOR)};
const GUARD_PRODUCERS = ${JSON.stringify(GUARD_DERIVED_OUTPUT_PRODUCERS)};
const GUARD_EXISTING_PRODUCERS = ${JSON.stringify(GUARD_EXISTING_OUTPUT_PRODUCERS_AFTER)};
const GUARD_ALLOWED_SURFACES = ${JSON.stringify(GUARD_ALLOWED_WRITES)};
const GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS = ${JSON.stringify(GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS)};
const FLOW_EXACT_PATHS = ${JSON.stringify(FLOW_AUDIT_EXACT_PATHS)};
const LONG_ROUTE_IDS = ${JSON.stringify(LONG_ROUTE_IDS)};
const EXPECTED_ENCOUNTER_AGENCY_SPINE = ${JSON.stringify(ENCOUNTER_AGENCY_SPINE_SCRIPT)};
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
const stableStringify = (value) => JSON.stringify(stableValue(value));
const shaStable = (value) => sha(stableStringify(value));
const npmRunReferences = (command) => typeof command === "string" ? [...command.matchAll(/\bnpm run ([A-Za-z0-9:_-]+)/gu)].map((match) => match[1]) : [];
function fullContentGuardComposition(packageJson) {
  const scripts = packageJson?.scripts;
  if (!scripts || typeof scripts !== "object" || Array.isArray(scripts)) throw new Error("content_guard_composition_scripts_missing");
  const guard = scripts["qa:part1:content-guard"];
  if (typeof guard !== "string" || guard.trim() !== guard || guard.length === 0) throw new Error("content_guard_composition_command_invalid");
  const orderedTokens = guard.split(" && ");
  if (orderedTokens.length === 0 || orderedTokens.some((token) => !/^npm run [A-Za-z0-9:_-]+$/u.test(token))) throw new Error("content_guard_composition_token_invalid");
  const directNames = orderedTokens.map((token) => token.slice("npm run ".length));
  if (new Set(directNames).size !== directNames.length) throw new Error("content_guard_composition_duplicate_direct_script");
  const directCommandRows = directNames.map((name) => {
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error("content_guard_direct_script_missing:" + name);
    return { package_script: name, command };
  });
  const visited = new Set(); const queue = ["qa:part1:content-guard"];
  while (queue.length) {
    const name = queue.shift(); if (visited.has(name)) continue;
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error("content_guard_transitive_script_missing:" + name);
    visited.add(name); for (const referenced of npmRunReferences(command)) if (!visited.has(referenced)) queue.push(referenced);
  }
  const transitiveCommandRows = [...visited].sort((a,b)=>a.localeCompare(b)).map((name)=>({ package_script:name, command:scripts[name], npm_run_references:npmRunReferences(scripts[name]) }));
  const projection = { guard_command: guard, ordered_tokens: orderedTokens, direct_command_rows: directCommandRows, transitive_command_rows: transitiveCommandRows };
  return { ...projection, projection_sha256: shaStable(projection) };
}
const resolveRepo = (relative) => {
  const absolute = path.resolve(ROOT, ...String(relative).replaceAll("\\", "/").split("/"));
  const boundary = path.resolve(ROOT).toLowerCase() + path.sep;
  if (absolute.toLowerCase() !== path.resolve(ROOT).toLowerCase() && !absolute.toLowerCase().startsWith(boundary)) throw new Error("repo_path_escape:" + relative);
  return absolute;
};
const fileRow = (relative) => {
  const absolute = resolveRepo(relative); const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("non_regular_file:" + relative);
  const normalized = String(relative).replaceAll("\\", "/");
  const bytes = PREVIEW && normalized === "scripts/qa-part1-long-route.mjs"
    ? Buffer.from(process.env.DONGGROL_STEP01_PREVIEW_LONG_ROUTE_PRODUCER_BASE64 || "", "base64")
    : fs.readFileSync(absolute);
  if (bytes.length === 0) throw new Error("preview_or_file_bytes_empty:" + relative);
  return { path: String(relative).replaceAll("\\", "/"), bytes: bytes.length, sha256: sha(bytes) };
};
const prettyJsonBytes = (value) => Buffer.from(JSON.stringify(value, null, 2) + "\n", "utf8");
${guardStatusKo.toString()}
const cleanGuardTable = ${cleanGuardTable.toString()};
const cleanGuardConditionTable = ${cleanGuardConditionTable.toString()};
${renderGuardDerivedMarkdown.toString()}
${renderFlowAuditMarkdown.toString()}
${inspectPngStructure.toString()}
${validateChapterQualityReport.toString()}

function walkAuditFiles(relativeRoot) {
  const root = resolveRepo(relativeRoot);
  const rootStat = fs.lstatSync(root);
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error("guard_output_root_invalid:" + relativeRoot);
  const rows = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const absolute = path.join(directory, entry.name);
      const relative = path.relative(ROOT, absolute).replaceAll("\\", "/");
      const stat = fs.lstatSync(absolute);
      if (stat.isSymbolicLink()) throw new Error("guard_output_symlink_rejected:" + relative);
      if (stat.isDirectory()) visit(absolute);
      else if (stat.isFile()) rows.push(fileRow(relative));
      else throw new Error("guard_output_unsupported_entry:" + relative);
    }
  };
  visit(root);
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}

function auditGuardOutputClosure(contract, packageJson) {
  const authority = contract.content_guard_output_closure;
  if (!authority || authority.exact_allowed_surface_count !== 10
    || stableStringify(authority.allowed_write_surfaces_exact) !== stableStringify(GUARD_ALLOWED_SURFACES)
    || stableStringify(authority.producer_declarations) !== stableStringify(GUARD_PRODUCERS)
    || stableStringify(authority.existing_surface_producer_declarations) !== stableStringify(GUARD_EXISTING_PRODUCERS)
    || authority.encounter_agency_spine_after !== EXPECTED_ENCOUNTER_AGENCY_SPINE
    || authority.condition_audit_must_run_before_boss_audit !== true
    || authority.raw_preimages_backed_up_before_mutation !== true
    || authority.semantic_projection_required_postguard_and_final_preseal !== true
    || authority.json_markdown_byte_renderer_parity_required !== true
    || authority.installation_output_snapshots_are_historical_evidence_only !== true
    || authority.full_guard_composition_required_for_preview_and_installed_execution !== true
    || stableStringify(authority.transient_directory_mtime_normalization?.exact_paths) !== stableStringify(GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS)
    || authority.transient_directory_mtime_normalization?.directory_rows_only !== true
    || authority.transient_directory_mtime_normalization?.descendant_files_remain_strict !== true
    || authority.transient_directory_mtime_normalization?.child_additions_remain_strict !== true
    || authority.status_required !== "PASS") throw new Error("content_guard_output_contract_invalid");
  const declaredFullGuardComposition = authority.full_guard_composition;
  if (!declaredFullGuardComposition || declaredFullGuardComposition.projection_sha256 !== shaStable({ guard_command: declaredFullGuardComposition.guard_command, ordered_tokens: declaredFullGuardComposition.ordered_tokens, direct_command_rows: declaredFullGuardComposition.direct_command_rows, transitive_command_rows: declaredFullGuardComposition.transitive_command_rows })) throw new Error("content_guard_full_composition_contract_invalid");
  const currentFullGuardComposition = fullContentGuardComposition(packageJson);
  if (stableStringify(currentFullGuardComposition) !== stableStringify(declaredFullGuardComposition)) throw new Error("content_guard_full_composition_drift");
  const install = authority.installation_preimage;
  const expectedPostguard = authority.expected_postguard;
  if (!install || !expectedPostguard || install.derived_pair_rows?.length !== 4 || install.derived_semantic_rows?.length !== 4
    || install.derived_semantic_projection_sha256 !== shaStable(install.derived_semantic_rows)
    || install.flow?.files !== 6 || install.flow?.png_rows?.length !== 4 || install.flow?.png_metadata_rows?.length !== 4 || install.flow?.png_dimension_rows?.length !== 4
    || stableStringify(install.flow.exact_paths) !== stableStringify(FLOW_EXACT_PATHS)
    || install.flow.png_projection_sha256 !== shaStable(install.flow.png_rows)
    || stableStringify(install.flow.png_metadata_rows.map(({ mtime_ns, ...row }) => row)) !== stableStringify(install.flow.png_rows)
    || install.flow.png_dimension_projection_sha256 !== shaStable(install.flow.png_dimension_rows)
    || install.long_route?.exact_files !== 218 || install.long_route?.exact_png_files !== 214 || install.long_route?.exact_json_files !== 4
    || install.long_route?.path_rows?.length !== 218
    || install.long_route.path_projection_sha256 !== shaStable(install.long_route.path_rows)
    || install.long_route?.historical_observed_path_bytes_rows?.length !== 218
    || install.long_route.historical_observed_path_bytes_projection_sha256 !== shaStable(install.long_route.historical_observed_path_bytes_rows)
    || install.long_route?.png_dimension_rows?.length !== 214
    || install.long_route.png_dimension_projection_sha256 !== shaStable(install.long_route.png_dimension_rows)
    || expectedPostguard.flow_png_dimension_rows?.length !== 4
    || expectedPostguard.flow_png_dimension_projection_sha256 !== shaStable(expectedPostguard.flow_png_dimension_rows)
    || stableStringify(expectedPostguard.flow_png_dimension_rows) !== stableStringify(install.flow.png_dimension_rows)
    || expectedPostguard.long_route_exact_path_rows?.length !== 218
    || expectedPostguard.long_route_exact_path_projection_sha256 !== shaStable(expectedPostguard.long_route_exact_path_rows)
    || expectedPostguard.long_route_png_dimension_rows?.length !== 214
    || expectedPostguard.long_route_png_dimension_projection_sha256 !== shaStable(expectedPostguard.long_route_png_dimension_rows)
    || expectedPostguard.long_route_png_bytes_are_observational_not_deterministic !== true
    || expectedPostguard.historical_long_route_preserved_unclaimed !== true
    || expectedPostguard.historical_long_route_exact_bytes_paths_and_mtime_must_remain_unchanged !== true
    || expectedPostguard.long_route_png_fresh_mtime_within_gate_required !== false
    || expectedPostguard.run_scoped_long_route?.schema !== "donggrol.p1_9500_step01_run_scoped_long_route_evidence.v1"
    || expectedPostguard.run_scoped_long_route?.screenshot_failures_must_propagate !== true
    || expectedPostguard.run_scoped_long_route?.screenshot_receipts_required !== true
    || expectedPostguard.run_scoped_long_route?.exact_json_files !== 4
    || stableStringify(expectedPostguard.run_scoped_long_route?.exact_route_ids) !== stableStringify(LONG_ROUTE_IDS)
    || expectedPostguard.run_scoped_long_route?.all_files_fresh_within_gate_bounds !== true
    || expectedPostguard.run_scoped_long_route?.terminal_consumer_dereferences_raw_files !== true
    || expectedPostguard.run_scoped_long_route?.evidence_class !== "debug-assisted-structural-route-only"
    || expectedPostguard.run_scoped_long_route?.natural_ui_play_evidence !== false
    || expectedPostguard.run_scoped_long_route?.quality_9500_claim_evidence !== false
    || expectedPostguard.projection_sha256 !== shaStable(expectedPostguard.projection)
    || stableStringify(expectedPostguard.projection) !== stableStringify(install.projection)) throw new Error("content_guard_output_install_or_postguard_authority_invalid");
  const env = authority.child_environment;
  const exactLongOutput = path.join(ROOT, "output", "part1-long-route");
  if (stableStringify(env?.inherited_removed) !== stableStringify(["P1_QA_OUT_DIR", "P1_QA_REQUIRE_PLAYWRIGHT"])
    || env?.explicit?.P1_QA_OUT_DIR !== "<attempt-evidence-dir>/long-route-output" || env?.explicit?.P1_QA_REQUIRE_PLAYWRIGHT !== "1"
    || env?.flow_output !== path.join(ROOT, "output", "part1-flow-audit") || env?.long_route_output !== "<attempt-evidence-dir>/long-route-output"
    || env?.long_route_output_mode !== "attempt-scoped-empty-control-plane-evidence" || env?.long_route_output_absent_before_gate !== true
    || env?.external_output_paths_allowed !== "exact-attempt-evidence-only" || env?.historical_repo_long_route_output_claimed_as_current !== false
    || stableStringify(expectedPostguard.run_scoped_long_route?.output_policy) !== stableStringify(env)
    || expectedPostguard.long_route_output !== exactLongOutput) throw new Error("content_guard_child_environment_contract_invalid");
  const scripts = packageJson.scripts;
  if (!scripts || scripts["qa:part1:encounter-agency-spine"] !== EXPECTED_ENCOUNTER_AGENCY_SPINE) throw new Error("content_guard_spine_drift");
  const guard = scripts["qa:part1:content-guard"] || "";
  if (guard.split("npm run qa:part1:encounter-agency-spine").length - 1 !== 1) throw new Error("content_guard_spine_cardinality_invalid");
  const spineTokens = EXPECTED_ENCOUNTER_AGENCY_SPINE.split(" && ");
  const guardTokens = guard.split(" && ");
  const observedProducerRows = [];
  const observedExistingProducerRows = [];
  const derivedSemanticRows = [];
  for (const producer of GUARD_PRODUCERS) {
    if (scripts[producer.package_script] !== producer.package_command
      || spineTokens.filter((token) => token === "npm run " + producer.package_script).length !== 1) throw new Error("content_guard_producer_package_drift:" + producer.id);
    const producerRow = fileRow(producer.producer_path);
    if (producerRow.bytes !== producer.producer_bytes || producerRow.sha256 !== producer.producer_sha256) throw new Error("content_guard_producer_source_drift:" + producer.id);
    observedProducerRows.push({ id: producer.id, package_script: producer.package_script, package_command: producer.package_command, ...producerRow });
    const jsonBytes = readRegular(producer.json_path);
    const markdownBytes = readRegular(producer.markdown_path);
    const report = JSON.parse(jsonBytes.toString("utf8"));
    if (!jsonBytes.equals(prettyJsonBytes(report)) || report.schema !== producer.schema || report.pass !== true
      || !Array.isArray(report.checks) || stableStringify(report.checks.map((check) => check.id)) !== stableStringify(producer.check_ids)
      || report.checks.some((check) => check.status !== "pass") || !Number.isFinite(Date.parse(report.generated_at || ""))) throw new Error("content_guard_derived_report_invalid:" + producer.id);
    if (["agency-outcomes", "boss-lock-teaching", "ch01-first10"].includes(producer.id) && report.public_go_allowed !== false) throw new Error("content_guard_derived_public_go_boundary_invalid:" + producer.id);
    if (producer.id === "agency-outcomes" && (!Array.isArray(report.findings) || report.findings.length !== 0)) throw new Error("content_guard_derived_agency_findings_nonzero");
    if (producer.id === "boss-lock-teaching" && [report.repeatedCarryGroups, report.conditionalMissingHints, report.conditionalMissingCurrentLabels, report.brokenTexts].some((rows) => !Array.isArray(rows) || rows.length !== 0)) throw new Error("content_guard_derived_boss_findings_nonzero");
    if (producer.id === "ch01-first10" && [report.duplicate_labels, report.duplicate_previews, report.low_signal_choices, report.truncated_labels, report.broken_text_choices, report.same_next_within_event].some((rows) => !Array.isArray(rows) || rows.length !== 0)) throw new Error("content_guard_derived_ch01_findings_nonzero");
    if (producer.id === "condition-safety" && (report.unknown_condition_count !== 0 || !Array.isArray(report.unknown_conditions) || report.unknown_conditions.length !== 0
      || stableStringify(report.artifacts) !== stableStringify({ json: producer.json_path, markdown: producer.markdown_path }))) throw new Error("content_guard_derived_condition_findings_nonzero");
    if (!markdownBytes.equals(Buffer.from(renderGuardDerivedMarkdown(producer.id, report), "utf8"))) throw new Error("content_guard_derived_pair_mismatch:" + producer.id);
    const semantic = structuredClone(report); semantic.generated_at = "<volatile-generated-at>";
    const row = {
      id: producer.id,
      schema: producer.schema,
      json_without_generated_at_sha256: shaStable(semantic),
      markdown_without_generated_at_sha256: sha(Buffer.from(renderGuardDerivedMarkdown(producer.id, semantic), "utf8")),
      source_fingerprint_field: null,
      source_fingerprint_state: "SCHEMA_DOES_NOT_PROVIDE_SOURCE_FINGERPRINT",
    };
    derivedSemanticRows.push({ ...row, pair_semantic_projection_sha256: shaStable(row), pair_byte_coherent: true, status: "PASS" });
  }
  for (const producer of GUARD_EXISTING_PRODUCERS) {
    if (scripts[producer.package_script] !== producer.package_command
      || guardTokens.filter((token) => token === "npm run " + producer.package_script).length !== 1) throw new Error("content_guard_existing_producer_package_drift:" + producer.id);
    const sourceRows = producer.source_rows.map((expected) => fileRow(expected.path));
    if (stableStringify(sourceRows) !== stableStringify(producer.source_rows) || shaStable(sourceRows) !== producer.source_projection_sha256) throw new Error("content_guard_existing_producer_source_drift:" + producer.id);
    const mainRow = sourceRows.find((row) => row.path === producer.producer_path);
    if (!mainRow || mainRow.bytes !== producer.producer_bytes || mainRow.sha256 !== producer.producer_sha256) throw new Error("content_guard_existing_producer_main_source_drift:" + producer.id);
    const mainSource = readRegular(producer.producer_path).toString("utf8");
    for (const staticImport of producer.static_imports || []) if (!mainSource.includes('from "' + staticImport.specifier + '"') || !sourceRows.some((row) => row.path === staticImport.resolved_path)) throw new Error("content_guard_existing_producer_static_import_drift:" + producer.id);
    observedExistingProducerRows.push({ id: producer.id, package_script: producer.package_script, package_command: producer.package_command, output_surface: producer.output_surface, source_rows: sourceRows, source_projection_sha256: shaStable(sourceRows), static_imports: producer.static_imports || [] });
  }
  if (authority.producer_authority?.spine_script !== "qa:part1:encounter-agency-spine"
    || authority.producer_authority?.spine_command !== EXPECTED_ENCOUNTER_AGENCY_SPINE
    || authority.producer_authority?.condition_before_boss !== true
    || stableStringify(authority.producer_authority?.producer_rows) !== stableStringify(observedProducerRows)
    || authority.producer_authority?.projection_sha256 !== shaStable(observedProducerRows)
    || stableStringify(authority.producer_authority?.existing_surface_producer_rows) !== stableStringify(observedExistingProducerRows)
    || authority.producer_authority?.existing_surface_producer_projection_sha256 !== shaStable(observedExistingProducerRows)) throw new Error("content_guard_producer_authority_invalid");
  const derivedSemanticSha = shaStable(derivedSemanticRows);

  const chapterBytes = readRegular("docs/ops/PART1_CHAPTER_QUALITY.json");
  const chapter = JSON.parse(chapterBytes.toString("utf8"));
  if (!chapterBytes.equals(prettyJsonBytes(chapter)) || chapter.schema !== "donggrol.part1_chapter_quality.v1" || !Number.isFinite(Date.parse(chapter.generated_at || ""))
    || stableStringify(chapter.chapters?.map((row) => row.chapter)) !== stableStringify(["CH01", "CH02", "CH03", "CH04", "CH05"])) throw new Error("content_guard_chapter_quality_invalid");
  const chapterSemantic = structuredClone(chapter); chapterSemantic.generated_at = "<volatile-generated-at>";

  const flowRows = walkAuditFiles("output/part1-flow-audit");
  if (stableStringify(flowRows.map((row) => row.path)) !== stableStringify(FLOW_EXACT_PATHS)) throw new Error("content_guard_flow_path_set_invalid");
  const flowPngRows = flowRows.filter((row) => row.path.endsWith(".png"));
  if (flowPngRows.length !== 4) throw new Error("content_guard_flow_png_count_invalid");
  const flowPngDimensionRows = [];
  for (const row of flowPngRows) {
    const bytes = readRegular(row.path);
    const { width, height } = inspectPngStructure(bytes, row.path);
    flowPngDimensionRows.push({ path: row.path, width, height });
  }
  if (stableStringify(flowPngDimensionRows) !== stableStringify(install.flow.png_dimension_rows)) throw new Error("content_guard_flow_png_dimension_invariant_invalid");
  const flowJsonBytes = readRegular("output/part1-flow-audit/result.json");
  const flowMarkdownBytes = readRegular("output/part1-flow-audit/result.md");
  const flow = JSON.parse(flowJsonBytes.toString("utf8"));
  if (!flowJsonBytes.equals(prettyJsonBytes(flow)) || !flowMarkdownBytes.equals(Buffer.from(renderFlowAuditMarkdown(flow), "utf8"))
    || flow.pass !== true || flow.issueCount !== 0 || flow.errors?.length !== 0 || flow.warnings?.length !== 0 || flow.summary?.chapters !== 5
    || stableStringify(flow.chapters?.map((row) => row.chapterId)) !== stableStringify(["CH01", "CH02", "CH03", "CH04", "CH05"])
    || !Number.isFinite(Date.parse(flow.generatedAt || ""))) throw new Error("content_guard_flow_report_invalid");
  const flowSemantic = structuredClone(flow); flowSemantic.generatedAt = "<volatile-generated-at>";

  const longRows = walkAuditFiles("output/part1-long-route");
  if (longRows.length !== 218 || longRows.filter((row) => row.path.endsWith(".png")).length !== 214 || longRows.filter((row) => row.path.endsWith(".json")).length !== 4
    || stableStringify(longRows.map((row) => ({ path: row.path }))) !== stableStringify(install.long_route.path_rows)) throw new Error("content_guard_long_route_path_set_invalid");
  const longPngDimensionRows = [];
  for (const row of longRows.filter((item) => item.path.endsWith(".png"))) {
    const bytes = readRegular(row.path);
    const { width, height } = inspectPngStructure(bytes, row.path, { expected_width: 390, minimum_height: 844 });
    longPngDimensionRows.push({ path: row.path, width, height });
  }
  if (stableStringify(longPngDimensionRows) !== stableStringify(expectedPostguard.long_route_png_dimension_rows)) throw new Error("content_guard_long_route_png_dimension_invariant_invalid");
  const summaryBytes = readRegular("output/part1-long-route/summary.json");
  const summary = JSON.parse(summaryBytes.toString("utf8"));
  if (!summaryBytes.equals(prettyJsonBytes(summary)) || summary.pass !== true || stableStringify(summary.routes?.map((row) => row.route)) !== stableStringify(LONG_ROUTE_IDS)
    || path.resolve(ROOT, summary.output || "") !== exactLongOutput) throw new Error("content_guard_long_route_summary_invalid");
  for (const row of summary.routes) if (row.reachedCh05Ending !== true || row.finalScreen !== "RESULT" || row.finalChapter !== "CH05" || row.softLocks !== 0 || row.consoleErrors !== 0 || row.pageErrors !== 0 || row.badResponses !== 0 || row.failedRequests !== 0) throw new Error("content_guard_long_route_summary_route_failed:" + row.route);
  const resultRows = [];
  for (const route of LONG_ROUTE_IDS) {
    const relative = "output/part1-long-route/" + route + "/result.json";
    const bytes = readRegular(relative);
    const result = JSON.parse(bytes.toString("utf8"));
    if (!bytes.equals(prettyJsonBytes(result)) || result.route !== route || result.reachedCh05Ending !== true || result.finalState?.screen !== "RESULT" || result.finalState?.chapterId !== "CH05"
      || result.softLocks?.length !== 0 || !result.issues || [result.issues.consoleErrors, result.issues.pageErrors, result.issues.badResponses, result.issues.failedRequests].some((items) => !Array.isArray(items) || items.length !== 0)
      || !Number.isFinite(Date.parse(result.startedAt || "")) || !Number.isFinite(Date.parse(result.finishedAt || "")) || Date.parse(result.finishedAt) < Date.parse(result.startedAt)) throw new Error("content_guard_long_route_result_invalid:" + route);
    const semantic = structuredClone(result); semantic.startedAt = "<volatile-started-at>"; semantic.finishedAt = "<volatile-finished-at>";
    resultRows.push({ route, semantic_sha256: shaStable(semantic) });
  }
  const normalizedSummary = structuredClone(summary); normalizedSummary.output = "<repo-local-part1-long-route>";
  const runtimeProjection = {
    derived_semantic_projection_sha256: derivedSemanticSha,
    chapter_semantic_projection_sha256: shaStable(chapterSemantic),
    flow_semantic_projection_sha256: shaStable({ json: flowSemantic, markdown_sha256: sha(flowMarkdownBytes) }),
    flow_png_projection_sha256: shaStable(flowPngRows),
    long_route_semantic_projection_sha256: shaStable({ summary: normalizedSummary, route_results: resultRows }),
    long_route_path_projection_sha256: shaStable(longRows.map((row) => ({ path: row.path }))),
  };
  const projectionAuthorityState = stableStringify(runtimeProjection) === stableStringify(expectedPostguard.projection)
    ? "MATCHES_HISTORICAL_SEMANTIC_AUTHORITY"
    : "CURRENT_RECOMPUTED_NOT_HISTORICAL";
  return { status: "STRUCTURALLY_CURRENT", exact_allowed_surface_count: 10, derived_pairs: 4, flow_files: 6, flow_png_files: 4, flow_png_dimension_projection_sha256: shaStable(flowPngDimensionRows), long_route_files: 218, long_route_png_files: 214, long_route_json_files: 4, long_route_png_dimension_projection_sha256: shaStable(longPngDimensionRows), projection_authority_state: projectionAuthorityState, runtime_projection: runtimeProjection };
}
const xorshift32 = (input) => { let value = input >>> 0; value ^= value << 13; value ^= value >>> 17; value ^= value << 5; return value >>> 0; };
function states(count = 10000) {
  const rows = [];
  for (let index = 0; index < count; index += 1) {
    const seed = SEEDS[index % SEEDS.length] >>> 0;
    let value = xorshift32((seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
    const take = (modulus) => { value = xorshift32(value); return value % modulus; };
    rows.push({ state_id: "P1-CAL-" + String(index).padStart(5, "0"), ordinal: index, seed_index: index % SEEDS.length, seed_u32: seed, hp: 1 + (index % 100), stamina: Math.floor(index / 100) % 100, armor: take(6), medical: take(5), pressure: take(101), encounter_class: ["normal","elite","boss"][take(3)], route_strategy: ["rescue","evidence","escape"][take(3)], recovery_available: take(2) === 1, retreat_available: take(2) === 1, action_cost: take(46) });
  }
  return rows;
}
const gameplayTuple = (row) => Object.fromEntries(GAMEPLAY_KEYS.map((key) => [key, row[key]]));
const projection = (rows) => ({ count: rows.length, unique_state_ids: new Set(rows.map((row) => row.state_id)).size, unique_canonical_states: new Set(rows.map((row) => stableStringify(row))).size, unique_gameplay_tuples: new Set(rows.map((row) => stableStringify(gameplayTuple(row)))).size, canonical_sha256: sha(rows.map((row) => stableStringify(row)).join("\n") + "\n"), gameplay_tuple_sha256: sha(rows.map((row) => stableStringify(gameplayTuple(row))).join("\n") + "\n") });
const readRegular = (relative) => {
  const absolute = resolveRepo(relative); const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("quality_closure_non_regular_file:" + relative);
  const rootReal = fs.realpathSync.native(ROOT).toLowerCase(); const real = fs.realpathSync.native(absolute).toLowerCase();
  if (real !== rootReal && !real.startsWith(rootReal + path.sep)) throw new Error("quality_closure_realpath_escape:" + relative);
  if (PREVIEW && String(relative).replaceAll("\\", "/") === "scripts/qa-part1-long-route.mjs") {
    const bytes = Buffer.from(process.env.DONGGROL_STEP01_PREVIEW_LONG_ROUTE_PRODUCER_BASE64 || "", "base64");
    if (bytes.length === 0) throw new Error("preview_long_route_producer_overlay_missing");
    return bytes;
  }
  return fs.readFileSync(absolute);
};
function assertIds(label, sourceIds, bootstrapIds) {
  if (sourceIds.some((value) => typeof value !== "string" || value.length === 0) || new Set(sourceIds).size !== sourceIds.length) throw new Error("quality_closure_invalid_or_duplicate_id:" + label);
  const source = [...sourceIds].sort((a,b) => a.localeCompare(b)); const expected = [...bootstrapIds].sort((a,b) => a.localeCompare(b));
  if (stableStringify(source) !== stableStringify(expected)) throw new Error("quality_closure_membership_mismatch:" + label);
}
function projectedJson(relative, bootstrap) {
  const value = JSON.parse(readRegular(relative).toString("utf8")); const chapterId = (row) => /^CH0[1-5]$/u.test(row?.chapter_id ?? "");
  if (relative === "private/content/data/chapters.index.json") { const rows=value.chapters.filter(chapterId); assertIds("chapters",rows.map((row)=>row.chapter_id),bootstrap.chapter_order); return {...value,chapters:rows}; }
  if (relative === "private/content/data/stats.registry.json") { const ids=Object.keys(bootstrap.stats_registry); assertIds("stats_registry",value.stats.map((row)=>row.key),ids); return {...value,stats:value.stats.filter((row)=>Object.hasOwn(bootstrap.stats_registry,row.key))}; }
  if (relative === "private/content/data/npc.registry.json") { const rows=value.npcs.filter((row)=>/^CH0[1-5]$/u.test(row.first_chapter??"")); assertIds("npcs",rows.map((row)=>row.npc_id),Object.keys(bootstrap.npcs)); return {...value,npcs:rows}; }
  if (relative === "private/content/data/enemy.registry.json") { const rows=value.enemies.filter((row)=>/^CH0[1-5]$/u.test(row.introduced_in??"")); assertIds("enemies",rows.map((row)=>row.enemy_id),Object.keys(bootstrap.enemies)); return {...value,enemies:rows}; }
  if (relative === "private/content/data/inventory.items.json") { const rows=value.items.filter((row)=>/^CH0[1-5]$/u.test(row.introduced_in??"")); assertIds("items",rows.map((row)=>row.item_id),Object.keys(bootstrap.items)); return {...value,items:rows}; }
  if (relative === "private/content/data/loot_tables.json") { assertIds("loot_tables",value.loot_tables.map((row)=>row.loot_table_id),Object.keys(bootstrap.loot_tables)); return {...value,loot_tables:value.loot_tables.filter((row)=>Object.hasOwn(bootstrap.loot_tables,row.loot_table_id))}; }
  if (relative === "private/content/data/encounter_tables.json") { const rows=value.encounter_tables.filter((row)=>/^enc_ch0[1-5]_/u.test(row.encounter_table_id??"")); assertIds("encounter_tables",rows.map((row)=>row.encounter_table_id),Object.keys(bootstrap.encounter_tables)); return {...value,encounter_tables:rows}; }
  if (relative === "packages/app-runtime/src/assets/runtimeArtOverrides.json") return {schema:value.schema,mappings:value.mappings.filter(chapterId)};
  if (relative === "public/runtime-content/runtime-asset-manifest.json") {
    const mappings=value.mappings.filter(chapterId); const tasks=value.tasks.filter((row)=>row.part_id==="P1"||chapterId(row)); const queue=value.asset_generation_queue.filter((row)=>/\/CH0[1-5]_/iu.test(row.prompt_hint??"")); const keys=new Set(queue.map((row)=>row.key));
    for (const row of mappings) { for (const key of ["runtime_art_key","asset_id","art_key_final"]) if (typeof row[key]==="string") keys.add(row[key]); if (typeof row.filename_target==="string") keys.add(path.posix.basename(String(row.filename_target).replaceAll("\\","/")).replace(/\.[^.]+$/u,"").replace(/_v01$/iu,"")); }
    return {version:value.version,known_art_keys:value.known_art_keys.filter((key)=>keys.has(key)),mappings,tasks,content_aliases:value.content_aliases.filter((row)=>keys.has(row.from)||keys.has(row.to)),asset_generation_queue:queue};
  }
  throw new Error("quality_closure_unknown_projection:" + relative);
}
function closureProjection() {
  const paths=new Set(); const add=(relative)=>{readRegular(relative);paths.add(String(relative).replaceAll("\\","/"));};
  const walk=(relativeRoot)=>{const root=resolveRepo(relativeRoot);const stat=fs.lstatSync(root);if(!stat.isDirectory()||stat.isSymbolicLink())throw new Error("quality_closure_root_invalid:"+relativeRoot);const visit=(directory)=>{for(const entry of fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const absolute=path.join(directory,entry.name);const relative=path.relative(ROOT,absolute).replaceAll("\\","/");const item=fs.lstatSync(absolute);if(item.isSymbolicLink())throw new Error("quality_closure_symlink_rejected:"+relative);if(item.isDirectory())visit(absolute);else if(item.isFile())add(relative);else throw new Error("quality_closure_unsupported_entry:"+relative);}};visit(root);};
  for(const root of SELECTOR.whole_roots)walk(root);
  for(let chapter=1;chapter<=5;chapter+=1){const id=String(chapter).padStart(2,"0");add("private/content/data/chapters/ch"+id+".json");add("private/content/ui/ch"+id+".ui_flow.json");add("private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH"+id+".md");}
  for(const entry of fs.readdirSync(resolveRepo("private/content/data"),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)))if(entry.isFile()&&/^part1\..*\.json$/u.test(entry.name))add("private/content/data/"+entry.name);
  for(const relative of SELECTOR.explicit_files)add(relative);for(const relative of SELECTOR.semantic_projection_files)add(relative);
  const bootstrap=JSON.parse(readRegular(SELECTOR.bootstrap_path).toString("utf8"));const semantic=new Set(SELECTOR.semantic_projection_files);
  const rows=[...paths].sort((a,b)=>a.localeCompare(b)).map((relative)=>{const bytes=semantic.has(relative)?Buffer.from(stableStringify(projectedJson(relative,bootstrap)),"utf8"):readRegular(relative);return {path:relative,mode:semantic.has(relative)?"p1-json-projection":"whole-file",bytes:bytes.length,sha256:sha(bytes)};});
  const manifest=Buffer.from(stableStringify(rows),"utf8");
  return {rows,physical_files:paths.size,physical_bytes:[...paths].reduce((sum,relative)=>sum+readRegular(relative).length,0),projected_files:rows.length,projected_payload_bytes:rows.reduce((sum,row)=>sum+row.bytes,0),projection_manifest_bytes:manifest.length,projection_sha256:sha(manifest)};
}
const closureRows = () => closureProjection().rows;
function wilson(successes, total) {
  const z2 = WILSON_Z * WILSON_Z; const p = successes / total; const denominator = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denominator;
  const half = WILSON_Z * Math.sqrt((p * (1 - p) / total) + (z2 / (4 * total * total))) / denominator;
  return { successes, total, lower: Math.max(0, center - half), upper: Math.min(1, center + half) };
}
const metricUnavailable = (participant, stageTotal) => [participant.dropout_stage_total, participant.verified_outage_stage_total].some((value) => value != null && value <= stageTotal);
function humanObservation(participants, metric) {
  const population = participants.filter((row) => row.ordinal <= metric.stage_total);
  const dropouts = population.filter((row) => row.dropout_stage_total != null && row.dropout_stage_total <= metric.stage_total).length;
  const verifiedOutages = population.filter((row) => row.verified_outage_stage_total != null && row.verified_outage_stage_total <= metric.stage_total).length;
  if (["duration_at_most","boolean_rate","conditional_boolean_rate","boolean_rate_max","count_at_least_rate"].includes(metric.kind)) {
    const numerator = population.filter((row) => {
      if (metricUnavailable(row, metric.stage_total)) return metric.kind === "boolean_rate_max";
      if (metric.kind === "duration_at_most") return row[metric.field] <= metric.maximum;
      if (metric.kind === "conditional_boolean_rate") return row[metric.eligibility_field] === true && row[metric.field] === true;
      if (metric.kind === "count_at_least_rate") return row[metric.field] >= metric.minimum_value;
      return row[metric.field] === true;
    }).length;
    return { metric_id: metric.id, kind: metric.kind, numerator, denominator: population.length, dropouts, verified_outages: verifiedOutages, wilson: wilson(numerator, population.length) };
  }
  if (metric.kind === "mean_rating") {
    const values = population.map((row) => metricUnavailable(row, metric.stage_total) ? 0 : row[metric.field]);
    const sum = values.reduce((total, value) => total + value, 0);
    return { metric_id: metric.id, kind: metric.kind, sum, denominator: population.length, mean: sum / population.length, dropouts, verified_outages: verifiedOutages };
  }
  if (metric.kind === "nps") {
    const values = population.map((row) => metricUnavailable(row, metric.stage_total) ? 0 : row[metric.field]);
    const promoters = values.filter((value) => value >= 9).length;
    const detractors = values.filter((value) => value <= 6).length;
    const passives = values.length - promoters - detractors;
    return { metric_id: metric.id, kind: metric.kind, promoters, detractors, passives, denominator: values.length, score: ((promoters - detractors) / values.length) * 100, dropouts, verified_outages: verifiedOutages };
  }
  throw new Error("unknown_human_metric_kind:" + metric.kind);
}
const humanObservations = (participants) => HUMAN_METRICS.map((metric) => humanObservation(participants, metric));
const humanMetricPassed = (observation, metric) => {
  if (["duration_at_most","boolean_rate","conditional_boolean_rate","count_at_least_rate"].includes(metric.kind)) return observation.numerator >= metric.minimum_numerator && observation.numerator / observation.denominator >= metric.minimum_rate;
  if (metric.kind === "boolean_rate_max") return observation.numerator <= metric.maximum_numerator && observation.numerator / observation.denominator <= metric.maximum_rate;
  if (metric.kind === "mean_rating") return observation.mean >= metric.minimum_mean;
  if (metric.kind === "nps") return observation.score >= metric.minimum_score;
  return false;
};
const median = (values) => { const rows=[...values].sort((a,b)=>a-b); const middle=Math.floor(rows.length/2); return rows.length%2===0?(rows[middle-1]+rows[middle])/2:rows[middle]; };
const percentile = (values, fraction) => { const rows=[...values].sort((a,b)=>a-b); return rows[Math.max(0,Math.ceil(rows.length*fraction)-1)]; };
function runtimeReason(receipt, subject) {
  if (receipt.input_protocol !== "natural-visible-dom" || receipt.surface !== "production-equivalent P1 Web build" || !Array.isArray(receipt.runs) || receipt.runs.length !== REQUIRED_ROUTE_IDS.length || !HASH_RE.test(receipt.route_provenance_sha256 || "") || receipt.route_provenance_sha256!==sha(stableStringify(receipt.runs))) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
  const profiles=new Set(); const viewports=new Set(); const inputModes=new Set(); const inputs=[]; const discovery=[];
  const runKeys=["ordinal","route_id","route_kind","viewport","profile_id","package_sha256","input_modes","transition_count","visible_dom_queries","geometry_snapshots","hidden_zero_area_occluded_offscreen_actions","forbidden_input_events","debug_injection_events","production_debug_globals","network_media_mode","start_monotonic_ms","end_monotonic_ms","primary_input_count","next_action_discovery_seconds_p95","artificial_fast_forward","pauses","retries"];
  for (let index=0; index<receipt.runs.length; index+=1) {
    const run=receipt.runs[index]; const expectedId=REQUIRED_ROUTE_IDS[index];
    if (stableStringify(Object.keys(run).sort()) !== stableStringify([...runKeys].sort()) || run.ordinal !== index+1 || run.route_id !== expectedId || run.route_kind !== (index<3?"strategy":"ending") || !REQUIRED_VIEWPORTS.includes(run.viewport) || typeof run.profile_id !== "string" || run.profile_id.length < 3 || profiles.has(run.profile_id) || run.package_sha256 !== subject.package_sha256) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
    profiles.add(run.profile_id); viewports.add(run.viewport);
    if (!Array.isArray(run.input_modes) || run.input_modes.length===0 || run.input_modes.some((value)=>!["pointer","touch","keyboard"].includes(value))) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
    run.input_modes.forEach((value)=>inputModes.add(value));
    if (!Number.isInteger(run.transition_count)||run.transition_count<1||![run.visible_dom_queries,run.geometry_snapshots].every((value)=>Number.isInteger(value)&&value>=run.transition_count+1) || run.hidden_zero_area_occluded_offscreen_actions!==0 || run.forbidden_input_events!==0 || run.production_debug_globals!==0) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
    if (run.debug_injection_events!==0) return { reason: "DEBUG_INJECTION_NOT_NATURAL_PLAY" };
    if (typeof run.network_media_mode!=="string" || run.network_media_mode.length===0 || !Number.isFinite(run.start_monotonic_ms) || !Number.isFinite(run.end_monotonic_ms) || run.end_monotonic_ms<=run.start_monotonic_ms || run.artificial_fast_forward!==false || !Array.isArray(run.pauses) || !Array.isArray(run.retries)) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
    const minutes=(run.end_monotonic_ms-run.start_monotonic_ms)/60000;
    if (minutes<34 || minutes>42 || !Number.isInteger(run.primary_input_count) || run.primary_input_count<0 || !Number.isFinite(run.next_action_discovery_seconds_p95) || run.next_action_discovery_seconds_p95<0) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
    inputs.push(run.primary_input_count); discovery.push(run.next_action_discovery_seconds_p95);
  }
  if (stableStringify([...viewports].sort()) !== stableStringify([...REQUIRED_VIEWPORTS].sort()) || stableStringify([...inputModes].sort()) !== stableStringify(["keyboard","pointer","touch"]) || median(inputs)>125 || percentile(inputs,0.95)>145 || percentile(discovery,0.95)>5) return { reason: "ROUTE_PROTOCOL_EVIDENCE_INVALID" };
  return { reason: null, metrics: { runs: receipt.runs.length, primary_input_median: median(inputs), primary_input_p95: percentile(inputs,0.95), next_action_discovery_seconds_p95: percentile(discovery,0.95) } };
}
const CLAIM_PREFIX = "docs/ops/quality-claims/";
const EVIDENCE_PREFIXES = ["docs/ops/quality-evidence/", "output/part1-quality-evidence/"];
const RECEIPT_SCHEMAS = {
  reviewer: "donggrol.part1.quality_reviewer_receipt.v1",
  review_artifact: "donggrol.part1.quality_review_artifact.v1",
  defects: "donggrol.part1.quality_defect_ledger.v1",
  human: "donggrol.part1.quality_human_ledger.v1",
  runtime: "donggrol.part1.quality_runtime_receipt.v1",
  calibration: "donggrol.part1.quality_calibration_receipt.v1",
  device: "donggrol.part1.quality_device_receipt.v1",
};
const HUMAN_STAGES = [
  { total: 12, increment: 12, cohort: "prototype" },
  { total: 24, increment: 12, cohort: "first_three_minute" },
  { total: 40, increment: 16, cohort: "full_run" },
  { total: 60, increment: 20, cohort: "replay_return" },
];
const HUMAN_METRICS = [
  { id: "first_meaningful_choice_180s", kind: "duration_at_most", stage_total: 24, field: "first_meaningful_choice_seconds", maximum: 180, minimum_rate: 0.95, minimum_numerator: 23 },
  { id: "uncoached_core_loop_explanation", kind: "boolean_rate", stage_total: 24, field: "uncoached_core_loop_explained", minimum_rate: 0.90, minimum_numerator: 22 },
  { id: "ch05_completion", kind: "boolean_rate", stage_total: 40, field: "ch05_completed", minimum_rate: 0.75, minimum_numerator: 30 },
  { id: "ch02_entrant_to_ch03_end", kind: "conditional_boolean_rate", stage_total: 40, eligibility_field: "ch02_entered", field: "ch03_end_reached", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "choice_consequence_comprehension", kind: "boolean_rate", stage_total: 40, field: "choice_consequence_understood", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "scroll_repetition_fatigue_complaint", kind: "boolean_rate_max", stage_total: 40, field: "scroll_repetition_fatigue_complaint", maximum_rate: 0.10, maximum_numerator: 4 },
  { id: "ending_causal_understanding", kind: "boolean_rate", stage_total: 40, field: "ending_cause_understood", minimum_rate: 0.90, minimum_numerator: 36 },
  { id: "ending_reward", kind: "mean_rating", stage_total: 40, field: "ending_reward_rating", minimum_mean: 4.2, minimum: 1, maximum: 5 },
  { id: "immediate_replay_cta", kind: "boolean_rate", stage_total: 60, field: "immediate_replay_cta", minimum_rate: 0.40, minimum_numerator: 24 },
  { id: "second_run_three_changed_choices", kind: "count_at_least_rate", stage_total: 60, field: "second_run_changed_choices", minimum_value: 3, maximum_value: 329, minimum_rate: 0.30, minimum_numerator: 18 },
  { id: "second_ending", kind: "boolean_rate", stage_total: 60, field: "second_ending_reached", minimum_rate: 0.20, minimum_numerator: 12 },
  { id: "seven_day_unprompted_return", kind: "boolean_rate", stage_total: 60, field: "seven_day_unprompted_return", minimum_rate: 0.25, minimum_numerator: 15 },
  { id: "recommendation_intent", kind: "boolean_rate", stage_total: 60, field: "recommendation_intent", minimum_rate: 0.70, minimum_numerator: 42 },
  { id: "nps", kind: "nps", stage_total: 60, field: "nps_score", minimum_score: 30, minimum: 0, maximum: 10 },
  { id: "korean_naturalness", kind: "mean_rating", stage_total: 60, field: "korean_naturalness_rating", minimum_mean: 4.7, minimum: 1, maximum: 5 },
];
const DEVICE_GATES = [
  { id: "physical-ios", evidence_id: "DEVICE-PHYSICAL-IOS", checks: ["launch","touch","layout"] },
  { id: "physical-android", evidence_id: "DEVICE-PHYSICAL-ANDROID", checks: ["launch","touch","layout"] },
  { id: "voiceover", evidence_id: "DEVICE-VOICEOVER", checks: ["order","labels","actions"] },
  { id: "talkback", evidence_id: "DEVICE-TALKBACK", checks: ["order","labels","actions"] },
  { id: "reduced-motion", evidence_id: "DEVICE-REDUCED-MOTION", checks: ["event-ready-100ms","result-ready-100ms","no-delayed-motion"] },
  { id: "zoom-200", evidence_id: "DEVICE-ZOOM-200", checks: ["reflow","no-clipping","controls-reachable"] },
  { id: "audio-routes", evidence_id: "DEVICE-AUDIO-ROUTES", checks: ["speaker","headphone","bluetooth","silent-parity"] },
];
const REQUIRED_VIEWPORTS = ["360x800","390x844","430x932","1440x900"];
const REQUIRED_ROUTE_IDS = ["strategy-rescue","strategy-evidence","strategy-escape","ending-1","ending-2","ending-3","ending-4","ending-5"];
const FUTURE_TRUST_ACTIVATION = ${JSON.stringify(FUTURE_TRUST_ACTIVATION)};
const futureProjectionSha = (value) => sha(JSON.stringify(value));
const exactUniqueStrings = (values) => Array.isArray(values) && values.every((value) => typeof value === "string" && value.length > 0) && new Set(values).size === values.length;
function validateFutureTrustActivation(value) {
  if (value.registry_state !== "EMPTY" || value.activation_enabled !== false || value.trust_anchors.length !== 0 || stableStringify(value.future_authority_steps) !== stableStringify(["STEP-18","STEP-19"]) || stableStringify(value.required_terminal_seal_ids) !== stableStringify(["RAW-STEP18-TERMINAL-SEAL","RAW-STEP19-TERMINAL-SEAL"]) || value.executable_subject?.authority_step !== "STEP-18" || value.executable_subject?.activation_step !== "STEP-19" || value.executable_subject?.artifact_id !== "RAW-EXECUTABLE-BUILD-TREE-MANIFEST" || value.executable_subject?.package_json_hash_is_not_executable_subject !== true) throw new Error("future_activation_authority_invalid");
  if (!exactUniqueStrings(value.prerequisite_ids) || !exactUniqueStrings(value.required_raw_artifact_ids) || !exactUniqueStrings(value.required_gate_registry_ids) || value.prerequisite_count !== value.prerequisites.length || value.prerequisite_ids.length !== value.prerequisite_count || value.required_raw_artifact_count !== value.required_raw_artifact_ids.length || value.required_gate_registry_count !== value.required_gate_registry_ids.length || value.review_domain_binding_count !== value.review_domain_bindings.length || value.matrix_gate_count !== value.matrix_gates.length || value.prerequisite_projection_sha256 !== futureProjectionSha(value.prerequisites) || value.required_raw_artifact_projection_sha256 !== futureProjectionSha(value.required_raw_artifact_ids) || value.review_domain_binding_projection_sha256 !== futureProjectionSha(value.review_domain_bindings) || value.matrix_gate_projection_sha256 !== futureProjectionSha(value.matrix_gates) || value.required_gate_registry_projection_sha256 !== futureProjectionSha(value.required_gate_registry_ids)) throw new Error("future_activation_count_hash_or_set_invalid");
  for (const prerequisite of value.prerequisites) if (!exactUniqueStrings(prerequisite.evidence_ids) || prerequisite.exact_count !== prerequisite.evidence_ids.length) throw new Error("future_activation_prerequisite_invalid:"+prerequisite.id);
  const bindings=value.review_domain_bindings; const bindingIds=bindings.map((row)=>row.linkage_id); const findingIds=bindings.map((row)=>row.finding_set_id); const transcriptIds=bindings.map((row)=>row.raw_transcript_member_id); const cliReceiptIds=bindings.map((row)=>row.cli_receipt_member_id); const scoreReceiptIds=bindings.map((row)=>row.score_receipt_id);
  if (bindings.length!==20 || ![bindingIds,findingIds,transcriptIds,cliReceiptIds,scoreReceiptIds].every(exactUniqueStrings) || value.reviewer_raw_linkage.exact_domain_binding_count!==20 || stableStringify(value.reviewer_raw_linkage.exact_domain_binding_ids)!==stableStringify(bindingIds) || value.defect_ledger_linkage.ledger_id!=="REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER" || value.defect_ledger_linkage.exact_finding_set_count!==20 || stableStringify(value.defect_ledger_linkage.exact_finding_set_ids)!==stableStringify(findingIds)) throw new Error("future_activation_review_mapping_invalid");
  for(let index=0;index<DOMAIN_IDS.length;index+=1){const domainId=DOMAIN_IDS[index];const rows=bindings.filter((row)=>row.domain_id===domainId);if(rows.length!==2||rows.some((row)=>row.domain_ordinal!==index+1||row.finding_set_raw_artifact_id!=="RAW-REVIEWER-FINDINGS-ALL-DOMAINS"||row.defect_ledger_id!=="REVIEW-DERIVED-DEFECT-FINDINGS-LEDGER"||row.defect_ledger_raw_artifact_id!=="RAW-DEFECT-LEDGER-DERIVED-FROM-REVIEWS"||row.domain_score_gate_id!=="DOMAIN:"+domainId+":CODEX-AGY-FLOOR-9500"||row.executable_subject_artifact_id!=="RAW-EXECUTABLE-BUILD-TREE-MANIFEST")||stableStringify(rows.map((row)=>row.reviewer_family).sort())!==stableStringify(["agy_pro","codex"]))throw new Error("future_activation_domain_mapping_invalid:"+domainId);}
  const rawSet=new Set(value.required_raw_artifact_ids);const bindingSet=new Set(bindingIds);const matrixIds=value.matrix_gates.map((row)=>row.id);if(!exactUniqueStrings(matrixIds))throw new Error("future_activation_matrix_ids_invalid");
  for(const gate of value.matrix_gates)if(typeof gate.matrix_ref!=="string"||gate.matrix_ref.length===0||!exactUniqueStrings(gate.raw_artifact_ids)||!exactUniqueStrings(gate.reviewer_linkage_ids)||gate.raw_artifact_ids.some((id)=>!rawSet.has(id))||gate.reviewer_linkage_ids.some((id)=>!bindingSet.has(id)))throw new Error("future_activation_matrix_gate_invalid:"+gate.id);
  const referencedRaw=new Set([...value.required_terminal_seal_ids,value.executable_subject.artifact_id,"RAW-EXTERNAL-TRUST-REGISTRY-SEAL",...bindings.flatMap((row)=>[row.execution_bundle_raw_artifact_id,row.finding_set_raw_artifact_id,row.defect_ledger_raw_artifact_id]),...value.matrix_gates.flatMap((row)=>row.raw_artifact_ids)]);const domainGateIds=DOMAIN_IDS.map((id)=>"DOMAIN:"+id+":CODEX-AGY-FLOOR-9500");if(stableStringify(value.required_gate_registry_ids)!==stableStringify([...matrixIds,...domainGateIds])||value.required_raw_artifact_ids.some((id)=>!referencedRaw.has(id))||value.exact_sets_complete_and_duplicate_free!==true)throw new Error("future_activation_gate_registry_invalid");
}
const PRIVACY_FIELDS = ["ordinal","cohort","started","consented","dropout_stage_total","verified_outage_stage_total","first_meaningful_choice_seconds","uncoached_core_loop_explained","ch02_entered","ch03_end_reached","ch05_completed","choice_consequence_understood","scroll_repetition_fatigue_complaint","ending_cause_understood","ending_reward_rating","immediate_replay_cta","second_run_changed_choices","second_ending_reached","seven_day_unprompted_return","recommendation_intent","nps_score","korean_naturalness_rating"];
const EVIDENCE_ID_RE = /^[A-Z0-9][A-Z0-9._-]{2,127}$/u;
const normalizedRel = (value) => String(value).replaceAll("\\", "/");
const hasOwn = (value, key) => value != null && typeof value === "object" && Object.prototype.hasOwnProperty.call(value, key);
const containsKey = (value, target) => {
  if (Array.isArray(value)) return value.some((item) => containsKey(item, target));
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([key, child]) => key.toLowerCase() === target || containsKey(child, target));
};
const exactSubject = (receipt, subject) => stableStringify(receipt?.subject) === stableStringify(subject);
const claimPathReason = (claimPath) => {
  if (typeof claimPath !== "string" || path.isAbsolute(claimPath)) return "CLAIM_PATH_INVALID";
  const normalized = normalizedRel(claimPath);
  if (!normalized.startsWith(CLAIM_PREFIX) || normalized.slice(CLAIM_PREFIX.length).includes("/") || !/^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/u.test(path.posix.basename(normalized))) return "CLAIM_PATH_INVALID";
  return null;
};
const evidenceRefShapeReason = (ref, claimPath) => {
  if (!ref || stableStringify(Object.keys(ref).sort())!==stableStringify(["id","path","sha256"]) || !EVIDENCE_ID_RE.test(ref.id || "") || typeof ref.path !== "string" || !HASH_RE.test(ref.sha256 || "") || path.isAbsolute(ref.path)) return "EVIDENCE_REFERENCE_INVALID";
  const normalized = normalizedRel(ref.path);
  if (normalized.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) return "EVIDENCE_REFERENCE_INVALID";
  if (!EVIDENCE_PREFIXES.some((prefix) => normalized.startsWith(prefix)) || normalized.toLowerCase() === normalizedRel(claimPath).toLowerCase()) return "EVIDENCE_REFERENCE_INVALID";
  return null;
};
function actualClaimBytes(claimPath) {
  const absolute = resolveRepo(claimPath); const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error("claim_rejected:CLAIM_PATH_INVALID");
  const realRoot = fs.realpathSync.native(ROOT); const real = fs.realpathSync.native(absolute); const allowedRoot = fs.realpathSync.native(resolveRepo(CLAIM_PREFIX.slice(0, -1)));
  if (!real.toLowerCase().startsWith(realRoot.toLowerCase() + path.sep) || !real.toLowerCase().startsWith(allowedRoot.toLowerCase() + path.sep)) throw new Error("claim_rejected:CLAIM_PATH_INVALID");
  return fs.readFileSync(real);
}
function actualEvidenceLoad(ref, claimPath) {
  const shape = evidenceRefShapeReason(ref, claimPath); if (shape) return { reason: shape };
  const absolute = resolveRepo(ref.path); let stat; try { stat = fs.lstatSync(absolute); } catch { return { reason: "MISSING_EVIDENCE_UNPROVEN" }; }
  if (!stat.isFile() || stat.isSymbolicLink()) return { reason: "EVIDENCE_REFERENCE_INVALID" };
  let real; let allowedReal;
  try {
    real = fs.realpathSync.native(absolute);
    const matched = EVIDENCE_PREFIXES.find((prefix) => normalizedRel(ref.path).startsWith(prefix));
    allowedReal = fs.realpathSync.native(resolveRepo(matched.slice(0, -1)));
  } catch {
    return { reason: "EVIDENCE_REFERENCE_INVALID" };
  }
  const realRoot = fs.realpathSync.native(ROOT);
  if (!real.toLowerCase().startsWith(realRoot.toLowerCase() + path.sep) || !real.toLowerCase().startsWith(allowedReal.toLowerCase() + path.sep)) return { reason: "EVIDENCE_REFERENCE_INVALID" };
  try {
    const claimReal = fs.realpathSync.native(resolveRepo(claimPath));
    if (claimReal.toLowerCase() === real.toLowerCase()) return { reason: "EVIDENCE_REFERENCE_INVALID" };
  } catch {
    return { reason: "CLAIM_PATH_INVALID" };
  }
  const bytes = fs.readFileSync(real);
  return { bytes, physical: real.toLowerCase() };
}
function loadEvidence(claim, claimPath, loader) {
  if (!Array.isArray(claim.evidence_refs) || claim.evidence_refs.length === 0) return { reason: "MISSING_EVIDENCE_UNPROVEN" };
  const byId = new Map(); const physical = new Set();
  for (const ref of claim.evidence_refs) {
    const shape = evidenceRefShapeReason(ref, claimPath); if (shape) return { reason: shape };
    if (byId.has(ref.id)) return { reason: "EVIDENCE_DUPLICATE_OR_UNUSED" };
    const loaded = loader(ref, claimPath);
    if (loaded.reason) return { reason: loaded.reason };
    if (!Buffer.isBuffer(loaded.bytes) || sha(loaded.bytes) !== ref.sha256) return { reason: "EVIDENCE_PATH_OR_HASH_INVALID" };
    if (physical.has(loaded.physical)) return { reason: "EVIDENCE_DUPLICATE_OR_UNUSED" };
    physical.add(loaded.physical);
    let value; try { value = JSON.parse(loaded.bytes.toString("utf8")); } catch { return { reason: "EVIDENCE_SCHEMA_INVALID" }; }
    if (value?.evidence_id !== ref.id) return { reason: "EVIDENCE_SCHEMA_INVALID" };
    if (containsKey(value, "self_asserted")) return { reason: value.schema === RECEIPT_SCHEMAS.human ? "WILSON_SELF_ASSERTED_OR_MISMATCH" : "EVIDENCE_SCHEMA_INVALID" };
    byId.set(ref.id, { ref, value });
  }
  return { byId, used: new Set() };
}
function validateClaim(claim, contract, claimPath, evidenceLoader) {
  if (claimPathReason(claimPath)) return { reason: "CLAIM_PATH_INVALID" };
  if (claim?.legacy === 950) return { reason: "LEGACY_SCORE_950_REJECTED" };
  if (claim?.legacy === 954) return { reason: "LEGACY_SCORE_954_REJECTED" };
  if (claim?.legacy === 972) return { reason: "LEGACY_SCORE_972_REJECTED" };
  if (claim?.legacy === "current_authority") return { reason: "LEGACY_CURRENT_AUTHORITY_REJECTED" };
  if (claim?.schema !== "donggrol.part1.quality_claim.9500.v1") return { reason: "EVIDENCE_SCHEMA_INVALID" };
  if (containsKey(claim, "self_asserted")) return { reason: "EVIDENCE_SCHEMA_INVALID" };
  const claimKeys=["schema","fingerprint","domains","defect_ledger_id","runtime_receipt_id","calibration_receipt_id","human_ledger_id","device_receipt_ids","evidence_refs"];
  if(stableStringify(Object.keys(claim).sort())!==stableStringify(claimKeys.sort()))return{reason:"EVIDENCE_SCHEMA_INVALID"};
  if(!claim.fingerprint||stableStringify(Object.keys(claim.fingerprint).sort())!==stableStringify(["combined_sha256","package","source_projection_sha256","source_rows"].sort()))return{reason:"EVIDENCE_SCHEMA_INVALID"};
  if (!Array.isArray(claim.domains) || claim.domains.length !== DOMAIN_IDS.length || claim.domains.some((row,index) => row == null || row.id !== DOMAIN_IDS[index]) || new Set(claim.domains.map((row) => row.id)).size !== DOMAIN_IDS.length) return { reason: "DOMAIN_SET_INVALID" };
  const currentRows = closureRows(); const currentPackage = fileRow("package.json"); const sourceProjection = shaStable(currentRows);
  const subject = { package_sha256: currentPackage.sha256, source_projection_sha256: sourceProjection, combined_sha256: shaStable({ package: currentPackage, source_projection_sha256: sourceProjection }) };
  if (!Array.isArray(claim.fingerprint?.source_rows) || stableStringify(claim.fingerprint.source_rows) !== stableStringify(currentRows) || claim.fingerprint.source_projection_sha256 !== sourceProjection) return { reason: "STALE_SOURCE_FINGERPRINT" };
  if (stableStringify(claim.fingerprint.package) !== stableStringify(currentPackage) || claim.fingerprint.combined_sha256 !== subject.combined_sha256) return { reason: "PACKAGE_SOURCE_FINGERPRINT_MISMATCH" };
  const loaded = loadEvidence(claim, claimPath, evidenceLoader); if (loaded.reason) return loaded;
  const take = (id, expectedSchema, missingReason = "MISSING_EVIDENCE_UNPROVEN") => {
    if (typeof id !== "string" || !loaded.byId.has(id)) return { reason: missingReason };
    if (loaded.used.has(id)) return { reason: "EVIDENCE_DUPLICATE_OR_UNUSED" };
    loaded.used.add(id); const receipt = loaded.byId.get(id).value;
    if (receipt.schema !== expectedSchema) return { reason: "EVIDENCE_SCHEMA_INVALID" };
    if (!exactSubject(receipt, subject)) return { reason: "EVIDENCE_SUBJECT_FINGERPRINT_MISMATCH" };
    return { receipt };
  };
  const floors = []; const reviewSessions = new Set();
  for (const domain of claim.domains) {
    if (hasOwn(domain, "claimed_score") || hasOwn(domain, "score") || hasOwn(domain, "codex") || hasOwn(domain, "agy_pro")) {
      return { reason: hasOwn(domain, "claimed_score") && domain.third_blind_receipt_id ? "THIRD_REVIEW_CANNOT_RAISE_FLOOR" : "CLAIMED_SCORE_NOT_REVIEWER_FLOOR" };
    }
    const domainKeys=["id","codex_receipt_id","agy_pro_receipt_id",...(domain.third_blind_receipt_id!=null?["third_blind_receipt_id"]:[])];
    if(stableStringify(Object.keys(domain).sort())!==stableStringify(domainKeys.sort()))return{reason:"EVIDENCE_SCHEMA_INVALID"};
    const codex = take(domain.codex_receipt_id, RECEIPT_SCHEMAS.reviewer, "REVIEWER_RECEIPT_MISSING"); if (codex.reason) return codex;
    const agy = take(domain.agy_pro_receipt_id, RECEIPT_SCHEMAS.reviewer, "REVIEWER_RECEIPT_MISSING"); if (agy.reason) return agy;
    const checkReviewer = (receipt, role) => receipt.domain_id === domain.id
      && receipt.reviewer_role === role
      && receipt.reviewer_tool === (role === "agy_pro" ? "agy-pro" : role === "third_blind" ? "independent-third" : "codex")
      && receipt.blind_to_prior_scores === true
      && receipt.blind_to_author_identity === true
      && EVIDENCE_ID_RE.test(receipt.review_session_id || "")
      && EVIDENCE_ID_RE.test(receipt.review_artifact_id || "")
      && receipt.review_packet_sha256 === subject.combined_sha256
      && Number.isFinite(Date.parse(receipt.completed_at_utc || ""));
    const checkReviewArtifact = (reviewReceipt, role) => {
      const taken=take(reviewReceipt.review_artifact_id,RECEIPT_SCHEMAS.review_artifact,"REVIEWER_RECEIPT_MISSING"); if(taken.reason)return taken;
      const artifact=taken.receipt;
      if(artifact.review_session_id!==reviewReceipt.review_session_id||artifact.reviewer_tool!==(role==="agy_pro"?"agy-pro":role==="third_blind"?"independent-third":"codex")||artifact.domain_id!==domain.id||artifact.review_packet_sha256!==subject.combined_sha256||!HASH_RE.test(artifact.transcript_sha256||"")||artifact.independent_process!==true||!Number.isFinite(Date.parse(artifact.completed_at_utc||"")))return{reason:"REVIEWER_RECEIPT_INVALID"};
      return {reason:null};
    };
    if (!checkReviewer(codex.receipt, "codex") || !checkReviewer(agy.receipt, "agy_pro")) return { reason: "REVIEWER_RECEIPT_INVALID" };
    const codexArtifact=checkReviewArtifact(codex.receipt,"codex"); if(codexArtifact.reason)return codexArtifact;
    const agyArtifact=checkReviewArtifact(agy.receipt,"agy_pro"); if(agyArtifact.reason)return agyArtifact;
    if (reviewSessions.has(codex.receipt.review_session_id) || reviewSessions.has(agy.receipt.review_session_id) || codex.receipt.review_session_id === agy.receipt.review_session_id) return { reason: "REVIEWER_RECEIPT_INVALID" };
    reviewSessions.add(codex.receipt.review_session_id); reviewSessions.add(agy.receipt.review_session_id);
    if (![codex.receipt.score, agy.receipt.score].every((score) => Number.isFinite(score) && Number.isInteger(score) && score >= 0 && score <= 10000)) return { reason: "SCORE_VALUE_INVALID" };
    const disagreement = Math.abs(codex.receipt.score - agy.receipt.score);
    if (disagreement > 300) {
      if (!domain.third_blind_receipt_id) return { reason: "THIRD_REVIEW_INVALID" };
      const third = take(domain.third_blind_receipt_id, RECEIPT_SCHEMAS.reviewer, "THIRD_REVIEW_INVALID"); if (third.reason) return third;
      if (!checkReviewer(third.receipt, "third_blind") || !Number.isFinite(third.receipt.score) || !Number.isInteger(third.receipt.score) || third.receipt.score < 0 || third.receipt.score > 10000) return { reason: "THIRD_REVIEW_INVALID" };
      const thirdArtifact=checkReviewArtifact(third.receipt,"third_blind"); if(thirdArtifact.reason)return{reason:"THIRD_REVIEW_INVALID"};
      if (reviewSessions.has(third.receipt.review_session_id)) return { reason: "THIRD_REVIEW_INVALID" };
      reviewSessions.add(third.receipt.review_session_id);
    } else if (domain.third_blind_receipt_id != null) {
      return { reason: "THIRD_REVIEW_INVALID" };
    }
    const floor = Math.min(codex.receipt.score, agy.receipt.score); if (floor < 9500) return { reason: "REVIEWER_FLOOR_BELOW_9500" };
    floors.push({ id: domain.id, codex: codex.receipt.score, agy_pro: agy.receipt.score, floor });
  }
  const defect = take(claim.defect_ledger_id, RECEIPT_SCHEMAS.defects); if (defect.reason) return defect;
  if (!Array.isArray(defect.receipt.defects) || defect.receipt.defects.some((row) => !["P0","P1"].includes(row?.severity) || !["open","closed"].includes(row?.status))) return { reason: "DEFECT_LEDGER_INVALID" };
  const p0 = defect.receipt.defects.filter((row) => row.severity === "P0" && row.status === "open").length;
  const p1 = defect.receipt.defects.filter((row) => row.severity === "P1" && row.status === "open").length;
  if (p0 !== 0 || p1 !== 0) return { reason: "P0_P1_DEFECTS_NONZERO" };
  const runtime = take(claim.runtime_receipt_id, RECEIPT_SCHEMAS.runtime); if (runtime.reason) return runtime;
  const runtimeValidation = runtimeReason(runtime.receipt, subject); if (runtimeValidation.reason) return runtimeValidation;
  const calibration = take(claim.calibration_receipt_id, RECEIPT_SCHEMAS.calibration); if (calibration.reason) return calibration;
  const observedCalibration = projection(states());
  if (calibration.receipt.count !== 10000) return { reason: "CALIBRATION_STATE_COUNT_NOT_10000" };
  if (calibration.receipt.unique_state_ids !== 10000 || calibration.receipt.unique_canonical_states !== 10000) return { reason: "CALIBRATION_DUPLICATE_STATE" };
  if (calibration.receipt.unique_gameplay_tuples !== 10000) return { reason: "CALIBRATION_GAMEPLAY_TUPLE_DUPLICATE" };
  if (calibration.receipt.canonical_sha256 !== observedCalibration.canonical_sha256 || calibration.receipt.repeat_canonical_sha256 !== observedCalibration.canonical_sha256 || calibration.receipt.gameplay_tuple_sha256 !== observedCalibration.gameplay_tuple_sha256 || calibration.receipt.repeat_gameplay_tuple_sha256 !== observedCalibration.gameplay_tuple_sha256) return { reason: "CALIBRATION_NONDETERMINISTIC" };
  const human = take(claim.human_ledger_id, RECEIPT_SCHEMAS.human); if (human.reason) return human;
  if (!Array.isArray(human.receipt.participants) || human.receipt.participants.length !== 60 || !Array.isArray(human.receipt.observations) || human.receipt.observations.length !== HUMAN_METRICS.length) return { reason: "HUMAN_RECEIPT_INVALID" };
  const participants = [...human.receipt.participants].sort((a,b) => a.ordinal - b.ordinal);
  if (new Set(participants.map((row) => row.ordinal)).size !== 60 || participants.some((row,index) => row.ordinal !== index + 1)) return { reason: "HUMAN_RECEIPT_INVALID" };
  const stageTotals = HUMAN_STAGES.map((row) => row.total);
  for (let index = 0; index < participants.length; index += 1) {
    const expectedCohort = index < 12 ? "prototype" : index < 24 ? "first_three_minute" : index < 40 ? "full_run" : "replay_return";
    const participant = participants[index]; const entryStage = index < 12 ? 12 : index < 24 ? 24 : index < 40 ? 40 : 60;
    const validEventStage = (value) => value == null || (stageTotals.includes(value) && value >= entryStage);
    if (stableStringify(Object.keys(participant).sort()) !== stableStringify([...PRIVACY_FIELDS].sort()) || participant.cohort !== expectedCohort || participant.started !== true || participant.consented !== true || !validEventStage(participant.dropout_stage_total) || !validEventStage(participant.verified_outage_stage_total) || (participant.dropout_stage_total != null && participant.verified_outage_stage_total != null)) return { reason: "HUMAN_RECEIPT_INVALID" };
    for (const metric of HUMAN_METRICS) {
      const keys=[metric.field,...(metric.eligibility_field?[metric.eligibility_field]:[])]; const outside=participant.ordinal>metric.stage_total; const unavailable=metricUnavailable(participant,metric.stage_total);
      if (outside && keys.some((key)=>participant[key]!==null)) return { reason: "HUMAN_RECEIPT_INVALID" };
      if (outside) continue;
      if (unavailable) {
        if (keys.some((key)=>participant[key]!==null)) return { reason: participant.dropout_stage_total!=null&&participant.dropout_stage_total<=metric.stage_total ? "HUMAN_DROPOUT_EXCLUDED" : "HUMAN_RECEIPT_INVALID" };
        continue;
      }
      const value=participant[metric.field];
      if (metric.kind==="duration_at_most" && (!Number.isFinite(value)||value<0||value>3600)) return { reason: "HUMAN_RECEIPT_INVALID" };
      if (["boolean_rate","conditional_boolean_rate","boolean_rate_max"].includes(metric.kind) && typeof value!=="boolean") return { reason: "HUMAN_RECEIPT_INVALID" };
      if (metric.kind==="conditional_boolean_rate" && participant[metric.eligibility_field]!==true) return { reason: "HUMAN_RECEIPT_INVALID" };
      if (metric.kind==="count_at_least_rate" && (!Number.isInteger(value)||value<0||value>metric.maximum_value)) return { reason: "HUMAN_RECEIPT_INVALID" };
      if (metric.kind==="mean_rating" && (!Number.isInteger(value)||value<metric.minimum||value>metric.maximum)) return { reason: "HUMAN_RECEIPT_INVALID" };
      if (metric.kind==="nps" && (!Number.isInteger(value)||value<metric.minimum||value>metric.maximum)) return { reason: "HUMAN_RECEIPT_INVALID" };
    }
  }
  const expectedObservations=humanObservations(participants);
  for (let index=0; index<HUMAN_METRICS.length; index+=1) {
    const metric=HUMAN_METRICS[index]; const observation=human.receipt.observations[index]; const expected=expectedObservations[index];
    if (!observation || observation.metric_id!==metric.id || observation.kind!==metric.kind || observation.denominator!==metric.stage_total) return { reason: "HUMAN_STAGE_DENOMINATOR_INVALID" };
    if (containsKey(observation, "self_asserted")) return { reason: "WILSON_SELF_ASSERTED_OR_MISMATCH" };
    if (stableStringify(Object.keys(observation).sort())!==stableStringify(Object.keys(expected).sort()) || observation.dropouts!==expected.dropouts || observation.verified_outages!==expected.verified_outages) return { reason: "HUMAN_COUNT_INVALID" };
    if (hasOwn(expected,"numerator")) {
      if (observation.numerator!==expected.numerator) return { reason: "HUMAN_COUNT_INVALID" };
      if (stableStringify(Object.keys(observation.wilson||{}).sort())!==stableStringify(["lower","successes","total","upper"])||observation.wilson.successes!==expected.wilson.successes||observation.wilson.total!==expected.wilson.total||!Number.isFinite(observation.wilson.lower)||!Number.isFinite(observation.wilson.upper)||Math.abs(observation.wilson.lower-expected.wilson.lower)>1e-15||Math.abs(observation.wilson.upper-expected.wilson.upper)>1e-15) return { reason: "WILSON_INTERVAL_MISMATCH" };
    } else if (metric.kind==="mean_rating") {
      if (observation.sum!==expected.sum||Math.abs(observation.mean-expected.mean)>1e-15) return { reason: "HUMAN_COUNT_INVALID" };
    } else if (metric.kind==="nps") {
      if (observation.promoters!==expected.promoters||observation.detractors!==expected.detractors||observation.passives!==expected.passives||Math.abs(observation.score-expected.score)>1e-15) return { reason: "HUMAN_COUNT_INVALID" };
    }
    if (!humanMetricPassed(expected,metric)) return { reason: "HUMAN_QUALITY_THRESHOLD_NOT_MET" };
  }
  if (!Array.isArray(human.receipt.character_trials)||human.receipt.character_trials.length!==30) return { reason: "HUMAN_RECEIPT_INVALID" };
  let characterCorrect=0;
  for (let index=0; index<30; index+=1) {
    const trial=human.receipt.character_trials[index]; const reviewerOrdinal=Math.floor(index/10)+1; const characterSlot=(index%10)+1;
    if (stableStringify(Object.keys(trial).sort())!==stableStringify(["character_slot","response_slot","reviewer_ordinal","trial_ordinal"].sort())||trial.trial_ordinal!==index+1||trial.reviewer_ordinal!==reviewerOrdinal||trial.character_slot!==characterSlot||!(trial.response_slot===null||(Number.isInteger(trial.response_slot)&&trial.response_slot>=1&&trial.response_slot<=10))) return { reason: "HUMAN_RECEIPT_INVALID" };
    if (trial.response_slot===trial.character_slot) characterCorrect+=1;
  }
  if (characterCorrect<27) return { reason: "CHARACTER_DISTINCTION_THRESHOLD_NOT_MET" };
  const study=human.receipt.study_protocol;
  if(!study||stableStringify(Object.keys(study).sort())!==stableStringify(["exact_package_sha256","reminder_sent","seven_day_surface","study_code_location"].sort())||study.exact_package_sha256!==subject.package_sha256||study.seven_day_surface!=="stable-local-device-or-lan"||study.reminder_sent!==false||study.study_code_location!=="facilitator-held-outside-app")return{reason:"HUMAN_RECEIPT_INVALID"};
  const privacy = human.receipt.privacy;
  if (privacy?.collection_mode !== "local-in-memory-manual-consented-json" || stableStringify(privacy.collected_fields) !== stableStringify(PRIVACY_FIELDS)) return { reason: "PRIVACY_RECEIPT_INVALID" };
  if (privacy.network_requests !== 0) return { reason: "PRIVACY_IDENTIFIER_FORBIDDEN" };
  const forbidden = ["raw_prose","ip_address","account_identifier","device_identifier","permanent_session_identifier"];
  if (containsKey(human.receipt, "raw_prose") || privacy.collected_fields.includes("raw_prose")) return { reason: "PRIVACY_RAW_PROSE_FORBIDDEN" };
  if (forbidden.slice(1).some((key) => containsKey(human.receipt, key) || privacy.collected_fields.includes(key))) return { reason: "PRIVACY_IDENTIFIER_FORBIDDEN" };
  if (stableStringify(claim.device_receipt_ids)!==stableStringify(DEVICE_GATES.map((row)=>row.evidence_id))) return { reason: "DEVICE_EVIDENCE_INVALID" };
  for (const gate of DEVICE_GATES) {
    const device=take(gate.evidence_id,RECEIPT_SCHEMAS.device,"MISSING_EVIDENCE_UNPROVEN"); if (device.reason) return device;
    const receipt=device.receipt;
    if (receipt.gate_id!==gate.id||receipt.physical_hardware!==true||receipt.blind_to_prior_scores!==true||!HASH_RE.test(receipt.artifact_sha256||"")||!Number.isFinite(Date.parse(receipt.observed_at_utc||""))||!Array.isArray(receipt.checks)||receipt.checks.length!==gate.checks.length) return { reason: "DEVICE_EVIDENCE_INVALID" };
    for (let index=0; index<gate.checks.length; index+=1) {
      const check=receipt.checks[index];
      if (stableStringify(Object.keys(check).sort())!==stableStringify(["id","observation_sha256","result"].sort())||check.id!==gate.checks[index]||check.result!=="pass"||!HASH_RE.test(check.observation_sha256||"")) return { reason: "DEVICE_EVIDENCE_INVALID" };
    }
  }
  if (loaded.used.size !== loaded.byId.size) return { reason: "EVIDENCE_DUPLICATE_OR_UNUSED" };
  return { reason: null, floors, p0, p1, subject, human_metrics: expectedObservations, character_distinction: { correct: characterCorrect, total: 30 }, runtime_metrics: runtimeValidation.metrics };
}
function executeClaimMode(contract, claimPath, options = {}) {
  const pathReason = claimPathReason(claimPath); if (pathReason) throw new Error("claim_rejected:" + pathReason);
  let bytes; try { bytes = options.claimBytes ? options.claimBytes(claimPath) : actualClaimBytes(claimPath); } catch (error) { if (String(error instanceof Error ? error.message : error).startsWith("claim_rejected:")) throw error; throw new Error("claim_rejected:CLAIM_PATH_INVALID"); }
  let claim; try { claim = JSON.parse(bytes.toString("utf8")); } catch { throw new Error("claim_rejected:EVIDENCE_SCHEMA_INVALID"); }
  const result = validateClaim(claim, contract, normalizedRel(claimPath), options.evidenceLoad || actualEvidenceLoad);
  if (result.reason) throw new Error("claim_rejected:" + result.reason);
  if (contract.claim_validation?.trust_activation?.registry_state !== "EMPTY"
    || contract.claim_validation?.trust_activation?.activation_enabled !== false
    || !Array.isArray(contract.claim_validation?.trust_activation?.trust_anchors)
    || contract.claim_validation.trust_activation.trust_anchors.length !== 0) {
    throw new Error("claim_rejected:EXTERNAL_ATTESTATION_UNVERIFIED");
  }
  throw new Error("claim_rejected:EXTERNAL_ATTESTATION_UNVERIFIED");
}
function makeValidBundle(contract, claimPath) {
  const sourceRows = closureRows(); const packageRow = fileRow("package.json"); const sourceProjection = shaStable(sourceRows);
  const subject = { package_sha256: packageRow.sha256, source_projection_sha256: sourceProjection, combined_sha256: shaStable({ package: packageRow, source_projection_sha256: sourceProjection }) };
  const claim = { schema: "donggrol.part1.quality_claim.9500.v1", fingerprint: { package: packageRow, source_rows: sourceRows, source_projection_sha256: sourceProjection, combined_sha256: subject.combined_sha256 }, domains: [], defect_ledger_id: "DEFECT-LEDGER", runtime_receipt_id: "RUNTIME-NATURAL", calibration_receipt_id: "CALIBRATION-10000", human_ledger_id: "HUMAN-60", device_receipt_ids: DEVICE_GATES.map((row)=>row.evidence_id), evidence_refs: [] };
  const receipts = new Map(); const physical = new Map();
  const add = (id, name, value) => { const receiptPath = "docs/ops/quality-evidence/" + name + ".json"; receipts.set(receiptPath, value); physical.set(receiptPath, "virtual:" + receiptPath); claim.evidence_refs.push({ id, path: receiptPath, sha256: "" }); };
  for (const domain of contract.domains) {
    const codexId = "REVIEW-" + domain.ordinal + "-CODEX"; const agyId = "REVIEW-" + domain.ordinal + "-AGY"; const codexArtifactId="ARTIFACT-"+codexId; const agyArtifactId="ARTIFACT-"+agyId;
    add(codexArtifactId,"review-artifact-"+domain.ordinal+"-codex",{schema:RECEIPT_SCHEMAS.review_artifact,evidence_id:codexArtifactId,subject,review_session_id:"SESSION-"+domain.ordinal+"-CODEX",reviewer_tool:"codex",domain_id:domain.id,review_packet_sha256:subject.combined_sha256,transcript_sha256:sha("transcript:"+codexId),independent_process:true,completed_at_utc:"2026-08-24T00:00:00.000Z"});
    add(agyArtifactId,"review-artifact-"+domain.ordinal+"-agy",{schema:RECEIPT_SCHEMAS.review_artifact,evidence_id:agyArtifactId,subject,review_session_id:"SESSION-"+domain.ordinal+"-AGY",reviewer_tool:"agy-pro",domain_id:domain.id,review_packet_sha256:subject.combined_sha256,transcript_sha256:sha("transcript:"+agyId),independent_process:true,completed_at_utc:"2026-08-24T00:00:00.000Z"});
    add(codexId, "review-" + domain.ordinal + "-codex", { schema: RECEIPT_SCHEMAS.reviewer, evidence_id: codexId, subject, domain_id: domain.id, reviewer_role: "codex", reviewer_tool: "codex", review_session_id: "SESSION-" + domain.ordinal + "-CODEX", review_artifact_id:codexArtifactId, review_packet_sha256: subject.combined_sha256, completed_at_utc: "2026-08-24T00:00:00.000Z", score: 9700, blind_to_prior_scores: true, blind_to_author_identity: true });
    add(agyId, "review-" + domain.ordinal + "-agy", { schema: RECEIPT_SCHEMAS.reviewer, evidence_id: agyId, subject, domain_id: domain.id, reviewer_role: "agy_pro", reviewer_tool: "agy-pro", review_session_id: "SESSION-" + domain.ordinal + "-AGY", review_artifact_id:agyArtifactId, review_packet_sha256: subject.combined_sha256, completed_at_utc: "2026-08-24T00:00:00.000Z", score: 9700, blind_to_prior_scores: true, blind_to_author_identity: true });
    claim.domains.push({ id: domain.id, codex_receipt_id: codexId, agy_pro_receipt_id: agyId });
  }
  add("DEFECT-LEDGER", "defect-ledger", { schema: RECEIPT_SCHEMAS.defects, evidence_id: "DEFECT-LEDGER", subject, defects: [] });
  const routeRuns=REQUIRED_ROUTE_IDS.map((routeId,index)=>({ ordinal:index+1, route_id:routeId, route_kind:index<3?"strategy":"ending", viewport:REQUIRED_VIEWPORTS[index%REQUIRED_VIEWPORTS.length], profile_id:"PROFILE-"+String(index+1).padStart(2,"0"), package_sha256:subject.package_sha256, input_modes:index%3===0?["pointer"]:index%3===1?["touch"]:["keyboard"], transition_count:99, visible_dom_queries:100, geometry_snapshots:100, hidden_zero_area_occluded_offscreen_actions:0, forbidden_input_events:0, debug_injection_events:0, production_debug_globals:0, network_media_mode:"online-media-normal", start_monotonic_ms:10000000+index*3000000, end_monotonic_ms:10000000+index*3000000+36*60000, primary_input_count:120, next_action_discovery_seconds_p95:4, artificial_fast_forward:false, pauses:[], retries:[] }));
  add("RUNTIME-NATURAL", "runtime-natural", { schema: RECEIPT_SCHEMAS.runtime, evidence_id: "RUNTIME-NATURAL", subject, input_protocol: "natural-visible-dom", surface: "production-equivalent P1 Web build", route_provenance_sha256: sha(stableStringify(routeRuns)), runs: routeRuns });
  const generated = projection(states());
  add("CALIBRATION-10000", "calibration-10000", { schema: RECEIPT_SCHEMAS.calibration, evidence_id: "CALIBRATION-10000", subject, count: generated.count, unique_state_ids: generated.unique_state_ids, unique_canonical_states: generated.unique_canonical_states, unique_gameplay_tuples: generated.unique_gameplay_tuples, canonical_sha256: generated.canonical_sha256, repeat_canonical_sha256: generated.canonical_sha256, gameplay_tuple_sha256: generated.gameplay_tuple_sha256, repeat_gameplay_tuple_sha256: generated.gameplay_tuple_sha256 });
  const participants = Array.from({ length: 60 }, (_, index) => {
    const ordinal=index+1; const value={ ordinal, cohort:index<12?"prototype":index<24?"first_three_minute":index<40?"full_run":"replay_return", started:true, consented:true, dropout_stage_total:null, verified_outage_stage_total:null };
    for (const metric of HUMAN_METRICS) {
      const included=ordinal<=metric.stage_total;
      value[metric.field]=!included?null:metric.kind==="duration_at_most"?120:metric.kind==="mean_rating"?5:metric.kind==="nps"?10:metric.kind==="boolean_rate_max"?false:metric.kind==="count_at_least_rate"?3:true;
      if (metric.eligibility_field) value[metric.eligibility_field]=included?true:null;
    }
    return value;
  });
  const observations = humanObservations(participants);
  const characterTrials=Array.from({length:30},(_,index)=>({trial_ordinal:index+1,reviewer_ordinal:Math.floor(index/10)+1,character_slot:(index%10)+1,response_slot:(index%10)+1}));
  add("HUMAN-60", "human-60", { schema: RECEIPT_SCHEMAS.human, evidence_id: "HUMAN-60", subject, participants, observations, character_trials:characterTrials, study_protocol:{exact_package_sha256:subject.package_sha256,seven_day_surface:"stable-local-device-or-lan",reminder_sent:false,study_code_location:"facilitator-held-outside-app"}, privacy: { collection_mode: "local-in-memory-manual-consented-json", collected_fields: PRIVACY_FIELDS, network_requests: 0 } });
  for (const gate of DEVICE_GATES) add(gate.evidence_id,"device-"+gate.id,{ schema:RECEIPT_SCHEMAS.device,evidence_id:gate.evidence_id,subject,gate_id:gate.id,physical_hardware:true,blind_to_prior_scores:true,artifact_sha256:sha("device-artifact:"+gate.id),observed_at_utc:"2026-08-24T00:00:00.000Z",checks:gate.checks.map((id)=>({id,result:"pass",observation_sha256:sha("device-observation:"+gate.id+":"+id)})) });
  const refresh = () => { for (const ref of claim.evidence_refs) ref.sha256 = sha(Buffer.from(JSON.stringify(receipts.get(ref.path)) + "\n", "utf8")); };
  refresh();
  return { claimPath, claim, receipts, physical, refresh };
}
function claimHoldReport(underlyingReason) {
  return {schema:"donggrol.part1.quality_contract_audit.v1",mode:"claim",preview:PREVIEW,status:"hold",exit_code:1,writes_performed:false,claim_evaluated:true,claim_state:"rejected",quality_state:"QUALITY_HOLD",proof_state:"UNPROVEN",reason_code:"EXTERNAL_ATTESTATION_UNVERIFIED",underlying_rejection_reason_code:underlyingReason||"EXTERNAL_ATTESTATION_UNVERIFIED",trust_registry_state:"EMPTY"};
}
function negativeFixtures(contract) {
  const defaultPath = "docs/ops/quality-claims/negative-fixture.json"; const rows = []; let invocations = 0;
  const fixture = (name, expected, mutate, refresh = true) => {
    const bundle = makeValidBundle(contract, defaultPath); mutate(bundle);
    if (refresh) bundle.refresh();
    let actual = null; invocations += 1;
    const claimBytes = () => Buffer.from(JSON.stringify(bundle.claim) + "\n", "utf8");
    const evidenceLoad = (ref, claimPath) => {
      const shape = evidenceRefShapeReason(ref, claimPath); if (shape) return { reason: shape };
      if (!bundle.receipts.has(ref.path)) return { reason: "MISSING_EVIDENCE_UNPROVEN" };
      return { bytes: Buffer.from(JSON.stringify(bundle.receipts.get(ref.path)) + "\n", "utf8"), physical: bundle.physical.get(ref.path) || "virtual:" + ref.path };
    };
    try { executeClaimMode(contract, bundle.claimPath, { claimBytes, evidenceLoad }); } catch (error) { const message = error instanceof Error ? error.message : String(error); actual = message.startsWith("claim_rejected:") ? message.slice("claim_rejected:".length) : message; }
    if (actual !== expected) throw new Error("negative_reason_mismatch:" + name + ":" + expected + ":" + actual);
    const row={ name, expected_reason_code: expected, actual_reason_code: actual, claim_mode_invoked: true, pass: true };
    if(expected==="EXTERNAL_ATTESTATION_UNVERIFIED"){
      const hold=claimHoldReport(actual);
      if(hold.exit_code!==1||hold.status!=="hold"||hold.reason_code!=="EXTERNAL_ATTESTATION_UNVERIFIED"||hold.quality_state!=="QUALITY_HOLD"||hold.proof_state!=="UNPROVEN"||hold.claim_state!=="rejected")throw new Error("trust_disabled_claim_report_invalid");
      Object.assign(row,{claim_cli_exit_code:hold.exit_code,quality_state:hold.quality_state,proof_state:hold.proof_state,claim_state:hold.claim_state});
    }
    rows.push(row);
  };
  const receipt = (bundle, id) => { const ref = bundle.claim.evidence_refs.find((row) => row.id === id); return bundle.receipts.get(ref.path); };
  const syncHuman = (bundle) => { const human=receipt(bundle,"HUMAN-60"); human.observations=humanObservations([...human.participants].sort((a,b)=>a.ordinal-b.ordinal)); };
  fixture("legacy-950", "LEGACY_SCORE_950_REJECTED", (b) => { b.claim.legacy = 950; });
  fixture("legacy-954", "LEGACY_SCORE_954_REJECTED", (b) => { b.claim.legacy = 954; });
  fixture("legacy-972", "LEGACY_SCORE_972_REJECTED", (b) => { b.claim.legacy = 972; });
  fixture("legacy-current-authority", "LEGACY_CURRENT_AUTHORITY_REJECTED", (b) => { b.claim.legacy = "current_authority"; });
  fixture("claim-path-source-hide", "CLAIM_PATH_INVALID", (b) => { b.claimPath = "apps/part1/src/App.tsx"; });
  fixture("claim-derived-pass-boolean", "EVIDENCE_SCHEMA_INVALID", (b) => { b.claim.pass = true; });
  fixture("fingerprint-derived-boolean", "EVIDENCE_SCHEMA_INVALID", (b) => { b.claim.fingerprint.one_package_source_fingerprint = true; });
  fixture("domain-empty", "DOMAIN_SET_INVALID", (b) => { b.claim.domains = []; });
  fixture("domain-extra", "DOMAIN_SET_INVALID", (b) => { b.claim.domains.push(structuredClone(b.claim.domains[0])); });
  fixture("domain-duplicate", "DOMAIN_SET_INVALID", (b) => { b.claim.domains[1].id = b.claim.domains[0].id; });
  fixture("domain-order", "DOMAIN_SET_INVALID", (b) => { [b.claim.domains[0], b.claim.domains[1]] = [b.claim.domains[1], b.claim.domains[0]]; });
  fixture("inline-claimed-score", "CLAIMED_SCORE_NOT_REVIEWER_FLOOR", (b) => { b.claim.domains[0].claimed_score = 9999; });
  fixture("reviewer-floor", "REVIEWER_FLOOR_BELOW_9500", (b) => { receipt(b, "REVIEW-1-CODEX").score = 9499; });
  fixture("score-out-of-range", "SCORE_VALUE_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").score = 10001; });
  fixture("score-nan", "SCORE_VALUE_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").score = "NaN"; });
  fixture("reviewer-missing", "REVIEWER_RECEIPT_MISSING", (b) => { b.claim.domains[0].codex_receipt_id = "MISSING-REVIEW"; });
  fixture("reviewer-role-mismatch", "REVIEWER_RECEIPT_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").reviewer_role = "agy_pro"; });
  fixture("reviewer-domain-mismatch", "REVIEWER_RECEIPT_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").domain_id = DOMAIN_IDS[1]; });
  fixture("reviewer-provenance-missing", "REVIEWER_RECEIPT_INVALID", (b) => { delete receipt(b, "REVIEW-1-CODEX").completed_at_utc; });
  fixture("review-artifact-missing", "REVIEWER_RECEIPT_MISSING", (b) => { receipt(b, "REVIEW-1-CODEX").review_artifact_id="MISSING-REVIEW-ARTIFACT"; });
  fixture("reviewer-schema", "EVIDENCE_SCHEMA_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").schema = "unrelated.v1"; });
  fixture("third-missing", "THIRD_REVIEW_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").score = 9500; receipt(b, "REVIEW-1-AGY").score = 9900; });
  fixture("third-nonnumeric", "THIRD_REVIEW_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").score = 9500; receipt(b, "REVIEW-1-AGY").score = 9900; const id = "REVIEW-1-THIRD"; const value = { schema: RECEIPT_SCHEMAS.reviewer, evidence_id: id, subject: receipt(b, "REVIEW-1-CODEX").subject, domain_id: DOMAIN_IDS[0], reviewer_role: "third_blind", score: "9700", blind_to_prior_scores: true, blind_to_author_identity: true }; const p = "docs/ops/quality-evidence/review-1-third.json"; b.receipts.set(p,value); b.physical.set(p,"virtual:"+p); b.claim.evidence_refs.push({ id, path:p, sha256:"" }); b.claim.domains[0].third_blind_receipt_id=id; });
  fixture("third-forbidden-within-300", "THIRD_REVIEW_INVALID", (b) => { const id = "REVIEW-1-THIRD"; const value = { schema: RECEIPT_SCHEMAS.reviewer, evidence_id: id, subject: receipt(b, "REVIEW-1-CODEX").subject, domain_id: DOMAIN_IDS[0], reviewer_role: "third_blind", score: 9700, blind_to_prior_scores: true, blind_to_author_identity: true }; const p = "docs/ops/quality-evidence/review-1-third.json"; b.receipts.set(p,value); b.physical.set(p,"virtual:"+p); b.claim.evidence_refs.push({ id, path:p, sha256:"" }); b.claim.domains[0].third_blind_receipt_id=id; });
  fixture("third-cannot-raise-floor", "THIRD_REVIEW_CANNOT_RAISE_FLOOR", (b) => { receipt(b, "REVIEW-1-CODEX").score = 9500; receipt(b, "REVIEW-1-AGY").score = 9900; b.claim.domains[0].third_blind_receipt_id = "REVIEW-1-CODEX"; b.claim.domains[0].claimed_score = 9999; });
  fixture("p0-p1-open", "P0_P1_DEFECTS_NONZERO", (b) => { receipt(b, "DEFECT-LEDGER").defects.push({ severity:"P1", status:"open", defect_id:"P1-001" }); });
  fixture("defect-ledger-schema", "DEFECT_LEDGER_INVALID", (b) => { receipt(b, "DEFECT-LEDGER").defects.push({ severity:"P2", status:"unknown" }); });
  fixture("missing-evidence", "MISSING_EVIDENCE_UNPROVEN", (b) => { const ref=b.claim.evidence_refs.find((row)=>row.id==="REVIEW-1-CODEX"); b.receipts.delete(ref.path); });
  fixture("evidence-hash-readback", "EVIDENCE_PATH_OR_HASH_INVALID", (b) => { b.claim.evidence_refs[0].sha256 = "d".repeat(64); }, false);
  fixture("unrelated-evidence-schema", "EVIDENCE_SCHEMA_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").schema = "unrelated.file.v1"; });
  fixture("self-asserted-evidence", "EVIDENCE_SCHEMA_INVALID", (b) => { receipt(b, "REVIEW-1-CODEX").self_asserted = false; });
  fixture("self-reference-evidence", "EVIDENCE_REFERENCE_INVALID", (b) => { const ref=b.claim.evidence_refs[0]; ref.path=b.claimPath; });
  fixture("traversal-evidence", "EVIDENCE_REFERENCE_INVALID", (b) => { b.claim.evidence_refs[0].path="docs/ops/quality-evidence/../quality-claims/negative-fixture.json"; });
  fixture("duplicate-physical-evidence", "EVIDENCE_DUPLICATE_OR_UNUSED", (b) => { const a=b.claim.evidence_refs[0]; const z=b.claim.evidence_refs[1]; b.physical.set(z.path,b.physical.get(a.path)); });
  fixture("unused-evidence", "EVIDENCE_DUPLICATE_OR_UNUSED", (b) => { const id="UNUSED-EVIDENCE"; const p="docs/ops/quality-evidence/unused.json"; b.receipts.set(p,{schema:RECEIPT_SCHEMAS.runtime,evidence_id:id,subject:receipt(b,"RUNTIME-NATURAL").subject,input_protocol:"natural-visible-dom",debug_injection_events:0,production_debug_globals:0}); b.physical.set(p,"virtual:"+p); b.claim.evidence_refs.push({id,path:p,sha256:""}); });
  fixture("evidence-subject-binding", "EVIDENCE_SUBJECT_FINGERPRINT_MISMATCH", (b) => { receipt(b, "REVIEW-1-CODEX").subject.combined_sha256 = "f".repeat(64); });
  fixture("stale-source-fingerprint", "STALE_SOURCE_FINGERPRINT", (b) => { b.claim.fingerprint.source_rows[0].sha256 = "b".repeat(64); });
  fixture("package-source-binding", "PACKAGE_SOURCE_FINGERPRINT_MISMATCH", (b) => { b.claim.fingerprint.combined_sha256 = "e".repeat(64); });
  fixture("debug-injection", "DEBUG_INJECTION_NOT_NATURAL_PLAY", (b) => { const runtime=receipt(b, "RUNTIME-NATURAL"); runtime.runs[0].debug_injection_events = 1; runtime.route_provenance_sha256=sha(stableStringify(runtime.runs)); });
  fixture("route-protocol-invalid", "ROUTE_PROTOCOL_EVIDENCE_INVALID", (b) => { receipt(b, "RUNTIME-NATURAL").runs[0].visible_dom_queries = 0; });
  fixture("calibration-9999", "CALIBRATION_STATE_COUNT_NOT_10000", (b) => { receipt(b, "CALIBRATION-10000").count = 9999; });
  fixture("calibration-duplicate-state", "CALIBRATION_DUPLICATE_STATE", (b) => { receipt(b, "CALIBRATION-10000").unique_state_ids = 9999; });
  fixture("calibration-nondeterminism", "CALIBRATION_NONDETERMINISTIC", (b) => { receipt(b, "CALIBRATION-10000").repeat_canonical_sha256 = "c".repeat(64); });
  fixture("forced-gameplay-duplicate", "CALIBRATION_GAMEPLAY_TUPLE_DUPLICATE", (b) => { const generated=states(); generated[1]={...generated[0],state_id:generated[1].state_id,ordinal:generated[1].ordinal,seed_index:generated[1].seed_index,seed_u32:generated[1].seed_u32}; const p=projection(generated); const r=receipt(b,"CALIBRATION-10000"); r.unique_state_ids=p.unique_state_ids; r.unique_canonical_states=p.unique_canonical_states; r.unique_gameplay_tuples=p.unique_gameplay_tuples; r.canonical_sha256=p.canonical_sha256; r.repeat_canonical_sha256=p.canonical_sha256; r.gameplay_tuple_sha256=p.gameplay_tuple_sha256; r.repeat_gameplay_tuple_sha256=p.gameplay_tuple_sha256; });
  fixture("human-denominator", "HUMAN_STAGE_DENOMINATOR_INVALID", (b) => { receipt(b, "HUMAN-60").observations[0].denominator = 11; });
  fixture("human-actual-count", "HUMAN_COUNT_INVALID", (b) => { receipt(b, "HUMAN-60").observations[0].numerator = 11; });
  fixture("human-dropout-excluded", "HUMAN_DROPOUT_EXCLUDED", (b) => { receipt(b, "HUMAN-60").participants[0].dropout_stage_total = 60; });
  fixture("human-outage-hidden", "HUMAN_RECEIPT_INVALID", (b) => { receipt(b, "HUMAN-60").participants[0].verified_outage_stage_total = 60; });
  fixture("wilson-mismatch", "WILSON_INTERVAL_MISMATCH", (b) => { receipt(b, "HUMAN-60").observations[0].wilson.lower = 0; });
  fixture("wilson-nested-count", "WILSON_INTERVAL_MISMATCH", (b) => { receipt(b, "HUMAN-60").observations[0].wilson.successes = 0; });
  fixture("wilson-self-asserted", "WILSON_SELF_ASSERTED_OR_MISMATCH", (b) => { receipt(b, "HUMAN-60").observations[0].self_asserted = false; });
  fixture("human-cohort", "HUMAN_RECEIPT_INVALID", (b) => { receipt(b, "HUMAN-60").participants[12].cohort = "prototype"; });
  fixture("human-ordinal-duplicate", "HUMAN_RECEIPT_INVALID", (b) => { receipt(b, "HUMAN-60").participants[1].ordinal = 1; });
  fixture("seven-day-protocol", "HUMAN_RECEIPT_INVALID", (b) => { receipt(b,"HUMAN-60").study_protocol.reminder_sent=true; });
  fixture("human-zero-success", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) for(const metric of HUMAN_METRICS) if(participant.ordinal<=metric.stage_total) participant[metric.field]=metric.kind==="duration_at_most"?181:metric.kind==="mean_rating"?1:metric.kind==="nps"?0:metric.kind==="boolean_rate_max"?true:metric.kind==="count_at_least_rate"?0:false; syncHuman(b); });
  fixture("ending-rating-low", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) if(participant.ordinal<=40) participant.ending_reward_rating=1; syncHuman(b); });
  fixture("fatigue-complaint-high", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) if(participant.ordinal<=40) participant.scroll_repetition_fatigue_complaint=true; syncHuman(b); });
  fixture("second-run-changes-low", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) participant.second_run_changed_choices=0; syncHuman(b); });
  fixture("second-ending-low", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) participant.second_ending_reached=false; syncHuman(b); });
  fixture("nps-low", "HUMAN_QUALITY_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(const participant of human.participants) participant.nps_score=0; syncHuman(b); });
  fixture("character-distinction-low", "CHARACTER_DISTINCTION_THRESHOLD_NOT_MET", (b) => { const human=receipt(b,"HUMAN-60"); for(let index=0;index<4;index+=1) human.character_trials[index].response_slot=null; });
  fixture("missing-device-proof", "MISSING_EVIDENCE_UNPROVEN", (b) => { const ref=b.claim.evidence_refs.find((row)=>row.id===DEVICE_GATES[0].evidence_id); b.receipts.delete(ref.path); });
  fixture("device-check-failed", "DEVICE_EVIDENCE_INVALID", (b) => { receipt(b,DEVICE_GATES[0].evidence_id).checks[0].result="fail"; });
  fixture("privacy-raw-prose", "PRIVACY_RAW_PROSE_FORBIDDEN", (b) => { receipt(b, "HUMAN-60").raw_prose = "forbidden"; });
  fixture("privacy-identifier", "PRIVACY_IDENTIFIER_FORBIDDEN", (b) => { receipt(b, "HUMAN-60").device_identifier = "forbidden"; });
  fixture("privacy-network", "PRIVACY_IDENTIFIER_FORBIDDEN", (b) => { receipt(b, "HUMAN-60").privacy.network_requests = 1; });
  fixture("privacy-field-set", "PRIVACY_RECEIPT_INVALID", (b) => { receipt(b, "HUMAN-60").privacy.collected_fields = ["participant_ordinal"]; });
  fixture("trust-registry-empty-honest-late-dropout", "EXTERNAL_ATTESTATION_UNVERIFIED", (b) => {
    const human=receipt(b,"HUMAN-60"); human.participants[0].dropout_stage_total=60;
    for(const metric of HUMAN_METRICS) if(metric.stage_total>=60) human.participants[0][metric.field]=null;
    syncHuman(b);
  });
  if (rows.length !== NEGATIVE_FIXTURE_COUNT || invocations !== NEGATIVE_FIXTURE_COUNT) throw new Error("negative_fixture_count_invalid:" + rows.length + ":" + invocations);
  return rows;
}
function audit() {
  const args = process.argv.slice(2);
  const negativeMode = args.length === 1 && args[0] === "--self-test-negative";
  const isClaimLikeArg = (arg) => arg === "--claim" || arg.startsWith("--claim=");
  const claimLikeArgs = args.filter(isClaimLikeArg);
  const claimArgs = args.filter((arg) => arg.startsWith("--claim="));
  const claimMode = args.length === 1 && claimArgs.length === 1 && claimArgs[0].slice("--claim=".length).length > 0;
  if (args.length > 0 && !negativeMode && !claimMode) throw new Error((claimLikeArgs.length > 0 ? "claim_rejected:" : "") + "unknown_or_duplicate_argument");
  if (startupRejection) throw startupRejection;
  const contractBytes = PREVIEW ? Buffer.from(process.env.DONGGROL_STEP01_PREVIEW_CONTRACT_BASE64 || "", "base64") : fs.readFileSync(CONTRACT_PATH);
  const contract = JSON.parse(contractBytes.toString("utf8"));
  if (contract.schema !== "donggrol.part1.quality_contract.9500.v1") throw new Error("contract_schema_invalid");
  if (contract.candidate_id !== CANDIDATE_ID || stableStringify(contract.superseded_candidate_history)!==stableStringify(SUPERSEDED_CANDIDATE_HISTORY)) throw new Error("candidate_id_or_history_invalid");
  if (!Array.isArray(contract.domains) || contract.domains.length !== 10 || contract.domains.some((domain,index) => domain.id !== DOMAIN_IDS[index] || domain.ordinal !== index + 1 || domain.weight_basis_points !== 1000 || domain.score_formula !== "min(codex, agy_pro)" || domain.pass_floor !== 9500 || domain.internal_target !== 9700 || domain.current_baseline.floor !== Math.min(domain.current_baseline.codex, domain.current_baseline.agy_pro) || domain.current_baseline.pass !== false) || contract.domains.reduce((sum, domain) => sum + domain.weight_basis_points, 0) !== 10000) throw new Error("domain_weight_order_or_floor_contract_invalid");
  if (contract.state_semantics.internal_target !== 9700 || contract.state_semantics.missing_evidence !== "UNPROVEN" || contract.state_semantics.any_failure !== "QUALITY_HOLD" || contract.state_semantics.average_only_pass_forbidden !== true || contract.state_semantics.current_claim_terminal_reason!=="EXTERNAL_ATTESTATION_UNVERIFIED" || contract.state_semantics.current_claim_exit_nonzero!==true) throw new Error("state_semantics_invalid");
  if (contract.reviewer_protocol.domain_score !== "min(codex, agy_pro)" || contract.reviewer_protocol.disagreement_trigger_points !== 300 || contract.reviewer_protocol.disagreement_operator !== ">" || contract.reviewer_protocol.third_blind_required_when_triggered !== true || contract.reviewer_protocol.third_review_may_raise_original_floor !== false || contract.reviewer_protocol.p0_required !== 0 || contract.reviewer_protocol.p1_required !== 0 || contract.reviewer_protocol.claim_may_embed_scores !== false || contract.reviewer_protocol.scores_derived_from_hashed_receipts !== true) throw new Error("reviewer_protocol_invalid");
  if (contract.natural_visible_dom_route_protocol.baseline.status !== "UNPROVEN" || contract.natural_visible_dom_route_protocol.baseline.primary_input_median !== null || contract.natural_visible_dom_route_protocol.environment.production_debug_globals_required !== 0 || contract.natural_visible_dom_route_protocol.input.forbidden.length !== 7 || contract.natural_visible_dom_route_protocol.time.monotonic_wall_clock !== true || stableStringify(contract.natural_visible_dom_route_protocol.receipt_contract?.exact_route_ids)!==stableStringify(REQUIRED_ROUTE_IDS) || stableStringify(contract.natural_visible_dom_route_protocol.receipt_contract?.exact_viewports)!==stableStringify(REQUIRED_VIEWPORTS) || contract.natural_visible_dom_route_protocol.receipt_contract?.raw_run_rows_required!==true) throw new Error("visible_dom_route_protocol_invalid");
  if (stableStringify(contract.anti_score_gaming.reason_codes) !== stableStringify(REASONS) || contract.anti_score_gaming.reason_code_count !== REASONS.length || contract.anti_score_gaming.negative_fixture_count !== NEGATIVE_FIXTURE_COUNT) throw new Error("anti_gaming_reason_or_fixture_contract_invalid");
  if (stableStringify(contract.anti_score_gaming.legacy_rejected) !== stableStringify([950,954,972,"current_authority"])) throw new Error("legacy_rejection_contract_invalid");
  if (stableStringify(contract.claim_validation?.evidence_roots) !== stableStringify(EVIDENCE_PREFIXES) || contract.claim_validation?.claim_prefix !== CLAIM_PREFIX || stableStringify(contract.claim_validation?.receipt_schemas) !== stableStringify(RECEIPT_SCHEMAS) || contract.claim_validation?.scores_in_claim_forbidden !== true || contract.claim_validation?.all_evidence_one_subject_fingerprint !== true || stableStringify(contract.claim_validation?.trust_activation) !== stableStringify(FUTURE_TRUST_ACTIVATION)) throw new Error("claim_validation_contract_invalid");
  validateFutureTrustActivation(contract.claim_validation.trust_activation);
  if (contract.terminal_authority_consumption?.consumer_validator!=="terminalAuthorityConsumerReason" || contract.terminal_authority_consumption?.post_point_of_no_return_failure_outcome!=="UNKNOWN_OR_INVALID" || contract.terminal_authority_consumption?.incomplete_or_partial_seal_rejected!==true || contract.terminal_authority_consumption?.seal_file_presence_alone_is_not_terminal_authority!==true || contract.terminal_authority_consumption?.terminal_path_must_be_nonlink_regular_file!==true || contract.terminal_authority_consumption?.terminal_file_exact_canonical_bytes_required!==true || contract.terminal_authority_consumption?.central_post_ponr_write_barrier!==true || contract.terminal_authority_consumption?.writes_after_point_of_no_return!==0 || stableStringify(contract.terminal_authority_consumption?.injected_failure_fixtures)!==stableStringify(["canonical-write-failure","canonical-readback-failure","terminal-consumer-failure"]) || !Array.isArray(contract.terminal_authority_consumption?.authority_valid_only_when) || contract.terminal_authority_consumption.authority_valid_only_when.length!==4) throw new Error("terminal_authority_consumption_contract_invalid");
  if (stableStringify(contract.failure_evidence_recovery?.canonical_g_origin_artifacts)!==stableStringify(["failure-core.json","failure-raw.json"]) || contract.failure_evidence_recovery?.g_origin_written_before_any_e_mirror!==true || contract.failure_evidence_recovery?.canonical_g_failure_result!=="failure.json" || contract.failure_evidence_recovery?.canonical_g_failure_records_e_mirror_outcome!==true || contract.failure_evidence_recovery?.historical_recovery_root_verified_latch_is_write_authority!==false || contract.failure_evidence_recovery?.fresh_recovery_root_and_copy_verification_before_each_e_write!==true || contract.failure_evidence_recovery?.e_mirror_is_secondary!==true || contract.failure_evidence_recovery?.e_mirror_failure_preserves_original_attempt_id!==true || contract.failure_evidence_recovery?.e_mirror_failure_creates_secondary_attempt!==false || contract.failure_evidence_recovery?.outer_random_attempt_fallback!==false) throw new Error("failure_evidence_recovery_contract_invalid");
  if (stableStringify(contract.baseline.closure_selector) !== stableStringify(SELECTOR)
    || contract.baseline.closure_selector_sha256 !== shaStable(SELECTOR)
    || shaStable(contract.baseline.install_source_rows) !== contract.baseline.install_source_fingerprint_sha256
    || stableStringify(contract.baseline.install_closure_summary) !== stableStringify(SELECTOR.install_snapshot_expected)
    || contract.baseline.install_source_fingerprint_sha256 !== SELECTOR.install_snapshot_expected.projection_sha256) throw new Error("closure_selector_or_install_evidence_invalid");
  const payload = structuredClone(contract); payload.integrity.contract_payload_sha256 = null;
  if (shaStable(payload) !== contract.integrity.contract_payload_sha256) throw new Error("contract_payload_hash_mismatch");
  const ownSha256 = PREVIEW ? process.env.DONGGROL_STEP01_PREVIEW_AUDITOR_SHA256 : sha(fs.readFileSync(import.meta.filename));
  if (ownSha256 !== contract.integrity.auditor_source_sha256) throw new Error("auditor_source_hash_mismatch");
  const previewExactScripts = Object.fromEntries(contract.content_guard_output_closure.full_guard_composition.transitive_command_rows.map((row) => [row.package_script, row.command]));
  const packageJson = PREVIEW ? { scripts: { ...previewExactScripts, ...contract.installation.required_package_scripts } } : JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  if (!HASH_RE.test(contract.installation.package_sha256_at_install || "") || contract.installation.long_route_producer_sha256_at_install !== GUARD_EXISTING_PRODUCERS.find((row) => row.id === "long-route")?.producer_sha256) throw new Error("package_or_long_route_producer_install_evidence_invalid");
  if (fileRow("scripts/ops-part1-9500-step01-quality-authority.mjs").sha256 !== contract.installation.ops_tool_sha256_at_install || fileRow("scripts/ops-part1-9500-step01-quality-authority.bat").sha256 !== contract.installation.ops_bat_sha256_at_install) throw new Error("ops_source_hash_mismatch");
  const required = contract.installation.required_package_scripts;
  for (const [name, command] of Object.entries(required)) if (packageJson.scripts[name] !== command) throw new Error("package_script_drift:" + name);
  const guard = packageJson.scripts["qa:part1:content-guard"] || ""; const suffix = contract.installation.content_guard_suffix;
  let suffixCount = 0; let cursor = 0; while ((cursor = guard.indexOf(suffix, cursor)) !== -1) { suffixCount += 1; cursor += suffix.length; }
  if (guard !== contract.installation.content_guard_after || !guard.endsWith(" && " + suffix) || suffixCount !== 1) throw new Error("content_guard_composition_drift");
  const currentGuardOutputClosure = auditGuardOutputClosure(contract, packageJson);
  const step00Bytes = fs.readFileSync(STEP00_REPORT); if (sha(step00Bytes) !== contract.authority.step00.report_sha256) throw new Error("step00_report_hash_mismatch");
  const step00 = JSON.parse(step00Bytes.toString("utf8")); if (step00.status !== "terminal-verified" || step00.recovery.attempt_id !== contract.authority.step00.attempt_id || step00.recovery.manifest_sha256 !== contract.authority.step00.manifest_sha256) throw new Error("step00_terminal_guard_failed");
  const p2Rows = step00.authority.p2_p4.protected_scope.rows; const currentP2 = p2Rows.map((row) => fileRow(row.path)); if (shaStable(currentP2) !== contract.authority.p2_p4.projection_sha256) throw new Error("p2p4_fingerprint_drift");
  const currentTts = contract.authority.tts.rows.map((row) => fileRow(row.path)); if (shaStable(currentTts) !== contract.authority.tts.projection_sha256) throw new Error("tts_fingerprint_drift");
  const first = projection(states()); const second = projection(states());
  if (stableStringify(contract.calibration.seed_set_u32) !== stableStringify(SEEDS) || stableStringify(contract.calibration.gameplay_tuple_keys) !== stableStringify(GAMEPLAY_KEYS) || first.count !== 10000 || first.unique_state_ids !== 10000 || first.unique_canonical_states !== 10000 || first.unique_gameplay_tuples !== 10000 || first.canonical_sha256 !== second.canonical_sha256 || first.gameplay_tuple_sha256 !== second.gameplay_tuple_sha256 || first.canonical_sha256 !== contract.calibration.canonical_repeat_sha256 || first.gameplay_tuple_sha256 !== contract.calibration.gameplay_tuple_repeat_sha256 || contract.calibration.repeat_run_sha256 !== first.canonical_sha256 || contract.calibration.repeat_gameplay_tuple_sha256 !== first.gameplay_tuple_sha256 || contract.calibration.unique_canonical_states !== 10000 || contract.calibration.unique_gameplay_tuples !== 10000) throw new Error("calibration_contract_invalid");
  const fixedWilsonVectors=[[0,1],[1,1],[9,10],[45,60],[15,60]].map(([successes,total])=>wilson(successes,total));
  if(stableStringify(contract.human_validation.wilson_fixed_vectors)!==stableStringify(fixedWilsonVectors))throw new Error("wilson_vector_drift");
  if (contract.human_validation.cumulative_unique_participants !== 60 || contract.human_validation.stage_totals.join(",") !== "12,24,40,60" || contract.human_validation.stage_increments.join(",") !== "12,12,16,20" || contract.human_validation.all_started_sessions_in_denominator !== true || contract.human_validation.voluntary_dropout_result !== "failure" || stableStringify(contract.human_validation.metric_contracts)!==stableStringify(HUMAN_METRICS) || stableStringify(contract.human_validation.physical_and_accessibility_gate_contracts)!==stableStringify(DEVICE_GATES) || contract.human_validation.character_distinction?.minimum_correct!==27 || contract.human_validation.character_distinction?.trials!==30 || contract.human_validation.wilson.z !== WILSON_Z || contract.human_validation.wilson.continuity_correction !== false || contract.human_validation.privacy.network_analytics !== false || contract.human_validation.privacy.forbidden_fields.length !== 5 || contract.human_validation.seven_day_return_surface.exact_same_package_hash_required !== true || contract.human_validation.seven_day_return_surface.unavailable_result !== "UNPROVEN" || contract.human_validation.physical_and_accessibility_evidence.length !== 7) throw new Error("human_or_privacy_contract_invalid");
  if (contract.baseline.quality_state !== "QUALITY_HOLD" || contract.baseline.proof_state !== "UNPROVEN" || contract.baseline.claim_9500 !== false) throw new Error("baseline_false_claim");
  const currentClosure = closureProjection(); const currentClosureSha = currentClosure.projection_sha256;
  const negatives = negativeMode ? negativeFixtures(contract) : [];
  if (negativeMode && (negatives.length !== NEGATIVE_FIXTURE_COUNT || negatives.some((row) => row.pass !== true || row.claim_mode_invoked !== true))) throw new Error("negative_fixture_execution_invalid");
  if (negativeMode && !negatives.some((row) => row.name === "trust-registry-empty-honest-late-dropout" && row.actual_reason_code === "EXTERNAL_ATTESTATION_UNVERIFIED" && row.pass === true && row.claim_cli_exit_code===1 && row.quality_state==="QUALITY_HOLD" && row.proof_state==="UNPROVEN" && row.claim_state==="rejected")) throw new Error("trust_disabled_fixture_missing");
  if (claimMode) {
    const claimPath = claimArgs[0].slice("--claim=".length);
    if (PREVIEW && process.env.DONGGROL_STEP01_PREVIEW_CLAIM_FIXTURE === "HONEST_VALID_BUNDLE") {
      const bundle = makeValidBundle(contract, claimPath);
      executeClaimMode(contract, claimPath, {
        claimBytes: () => Buffer.from(JSON.stringify(bundle.claim) + "\n", "utf8"),
        evidenceLoad: (ref, activeClaimPath) => {
          const shape = evidenceRefShapeReason(ref, activeClaimPath);
          if (shape) return { reason: shape };
          if (!bundle.receipts.has(ref.path)) return { reason: "MISSING_EVIDENCE_UNPROVEN" };
          return { bytes: Buffer.from(JSON.stringify(bundle.receipts.get(ref.path)) + "\n", "utf8"), physical: bundle.physical.get(ref.path) || "virtual:" + ref.path };
        },
      });
    } else {
      executeClaimMode(contract, claimPath);
    }
  }
  const report = {
    schema: "donggrol.part1.quality_contract_audit.v1",
    mode: negativeMode ? "negative-self-test" : claimMode ? "claim" : "positive",
    preview: PREVIEW,
    status: "pass",
    writes_performed: false,
    contract_payload_sha256: contract.integrity.contract_payload_sha256,
    auditor_source_sha256: contract.integrity.auditor_source_sha256,
    calibration_sha256: first.canonical_sha256,
    calibration_gameplay_tuple_sha256: first.gameplay_tuple_sha256,
    current_closure_reference_sha256: currentClosureSha,
    current_closure_files: currentClosure.projected_files,
    current_closure_projected_payload_bytes: currentClosure.projected_payload_bytes,
    current_guard_output_closure: currentGuardOutputClosure,
    baseline_install_fingerprint_state: "HISTORICAL_EVIDENCE_ONLY",
    claim_evaluated: false,
    claim_state: "claim_not_evaluated",
    quality_state: "QUALITY_HOLD",
    proof_state: "UNPROVEN",
    trust_registry_state: "EMPTY",
    current_claim_terminal_reason: "EXTERNAL_ATTESTATION_UNVERIFIED",
    negative_fixtures: negatives,
  };
  process.stdout.write(JSON.stringify(report) + "\n");
}
try { audit(); } catch (error) {
  const message=String(error instanceof Error?error.message:error);
  const claimInvocation=process.argv.slice(2).some((arg)=>arg==="--claim"||arg.startsWith("--claim="));
  if(claimInvocation){
    const validationReason=message.startsWith("claim_rejected:")?message.slice("claim_rejected:".length):"EXTERNAL_ATTESTATION_UNVERIFIED";
    process.stdout.write(JSON.stringify(claimHoldReport(validationReason))+"\n");
  } else {
    process.stderr.write(String(error instanceof Error?error.stack:error)+"\n");
  }
  process.exitCode=1;
}
`;

function buildContract({ sourceRows, closure, frozen, step00, packageAfterBytes, guardOutputClosure, expectedFinalLongRoutePathRows, successorProducerAuthority, opsToolRow, opsBatRow }) {
  const guardDerivedOutputs = guardOutputClosure.derived;
  const expectedFinalGuardProjection = { ...guardOutputClosure.projection };
  const successorPackage = JSON.parse(packageAfterBytes.toString("utf8"));
  const fullGuardComposition = fullContentGuardComposition(successorPackage);
  if (step00?.status !== "terminal-verified" || step00?.recovery?.attempt_id !== STEP00_ATTEMPT || step00?.recovery?.manifest_sha256 !== STEP00_MANIFEST_SHA256) throw new Error("build_contract_step00_authority_invalid");
  const firstStates = calibrationStates();
  const firstProjection = calibrationProjection(firstStates);
  const repeatProjection = calibrationProjection(calibrationStates());
  if (firstProjection.count !== 10000
    || firstProjection.unique_state_ids !== 10000
    || firstProjection.unique_canonical_states !== 10000
    || firstProjection.unique_gameplay_tuples !== 10000
    || firstProjection.canonical_sha256 !== repeatProjection.canonical_sha256
    || firstProjection.gameplay_tuple_sha256 !== repeatProjection.gameplay_tuple_sha256) {
    throw new Error("calibration_generator_contract_failed");
  }
  const domains = DOMAIN_DEFINITIONS.map(([id, name, codex, agy], index) => ({
    ordinal: index + 1,
    id,
    name,
    weight_basis_points: 1000,
    score_formula: "min(codex, agy_pro)",
    pass_floor: 9500,
    internal_target: 9700,
    current_baseline: { codex, agy_pro: agy, floor: Math.min(codex, agy), pass: false },
  }));
  const contract = {
    schema: "donggrol.part1.quality_contract.9500.v1",
    version: 1,
    candidate_id: CANDIDATE_ID,
    superseded_candidate_history: SUPERSEDED_CANDIDATE_HISTORY,
    scope: "P1 mobile-first Web quality authority",
    state_semantics: {
      pass: "Every domain has complete proof, min(Codex, AGY Pro) >= 9500, P0/P1 = 0, and all product/human/device gates pass on one fingerprint.",
      internal_target: 9700,
      missing_evidence: "UNPROVEN",
      any_failure: "QUALITY_HOLD",
      average_only_pass_forbidden: true,
      current_claim_terminal_reason: "EXTERNAL_ATTESTATION_UNVERIFIED",
      current_claim_exit_nonzero: true,
    },
    domains,
    reviewer_protocol: {
      blind_to_prior_scores: true,
      blind_to_author_identity: true,
      domain_score: "min(codex, agy_pro)",
      disagreement_trigger_points: 300,
      disagreement_operator: ">",
      third_blind_required_when_triggered: true,
      third_review_may_raise_original_floor: false,
      p0_required: 0,
      p1_required: 0,
      claim_may_embed_scores: false,
      scores_derived_from_hashed_receipts: true,
    },
    anti_score_gaming: {
      reason_codes: ANTI_GAMING_REASON_CODES,
      reason_code_count: ANTI_GAMING_REASON_CODES.length,
      negative_fixture_count: NEGATIVE_FIXTURE_COUNT,
      legacy_rejected: [950, 954, 972, "current_authority"],
      rules: [
        "Player-visible consumption proof cannot be replaced by audit rows.",
        "Deletion cannot improve repetition ratios unless scene, line, choice, and route counts stay fixed.",
        "Calibration states are not player probability, human route, completion, or retention evidence.",
        "Store, event-runner, URL, persistence, or debug injection is not natural-play evidence.",
        "Generated audio or art is not accepted human listening or visual proof.",
        "A third blind review cannot average away or raise the lower original reviewer score.",
      ],
    },
    natural_visible_dom_route_protocol: {
      environment: {
        surface: "production-equivalent P1 Web build",
        fresh_profile_per_route: true,
        production_debug_globals_required: 0,
        network_and_media_mode_recorded: true,
        package_hash_required: true,
        required_viewports: ["360x800", "390x844", "430x932", "1440x900"],
      },
      geometry: {
        query_visible_dom_after_every_transition: true,
        require_current_bounding_client_rect: true,
        reject_hidden_zero_area_occluded_or_offscreen_target: true,
        scroll_only_by_natural_pointer_touch_or_keyboard_input: true,
        record_viewport_scroll_target_rect_and_overlay_state: true,
      },
      input: {
        allowed: ["pointer", "touch", "keyboard"],
        forbidden: ["store injection", "event-runner injection", "debug globals", "URL branch injection", "localStorage mutation", "IndexedDB mutation", "direct outcome dispatch"],
        routes: { strategies: 3, natural_endings: 5 },
      },
      time: {
        monotonic_wall_clock: true,
        start_end_milestones_required: true,
        pauses_and_retries_recorded: true,
        artificial_fast_forward_forbidden: true,
        primary_route_minutes: { minimum: 34, maximum: 42 },
        primary_input: { median_max: 125, p95_max: 145 },
        next_action_discovery_seconds_p95_max: 5,
      },
      receipt_contract: {
        exact_route_ids: QUALITY_REQUIRED_ROUTE_IDS,
        exact_viewports: QUALITY_REQUIRED_VIEWPORTS,
        fresh_profile_per_route: true,
        raw_run_rows_required: true,
        aggregate_fields_recomputed_by_auditor: ["primary_input_median", "primary_input_p95", "next_action_discovery_seconds_p95"],
        hash_verified_subject_bound_receipt: true,
      },
      baseline: {
        status: "UNPROVEN",
        source_fingerprint_required: true,
        environment_evidence: null,
        geometry_evidence: null,
        primary_input_median: null,
        primary_input_p95: null,
        primary_route_minutes: null,
        next_action_discovery_seconds_p95: null,
        note: "No legacy or debug-assisted route is promoted as a natural visible-DOM baseline. Missing measurements remain UNPROVEN.",
      },
    },
    calibration: {
      generator_id: "donggrol-p1-boundary-xorshift32-v1",
      generator_contract: "For ordinal i=0..9999, hp=1+(i mod 100), stamina=floor(i/100) mod 100, seed=seed_set[i mod 10], initialize xorshift32(seed XOR imul(i+1,0x9e3779b1)), consume the remaining gameplay fields in declared order, and canonicalize with recursively sorted JSON keys plus LF.",
      seed_set_u32: CALIBRATION_SEEDS,
      state_count: 10000,
      unique_state_ids: 10000,
      unique_canonical_states: 10000,
      unique_gameplay_tuples: 10000,
      canonical_repeat_sha256: firstProjection.canonical_sha256,
      repeat_run_sha256: repeatProjection.canonical_sha256,
      gameplay_tuple_repeat_sha256: firstProjection.gameplay_tuple_sha256,
      repeat_gameplay_tuple_sha256: repeatProjection.gameplay_tuple_sha256,
      gameplay_tuple_excluded_metadata: ["state_id", "ordinal", "seed_index", "seed_u32"],
      gameplay_tuple_keys: CALIBRATION_GAMEPLAY_KEYS,
      state_id_format: "P1-CAL-00000..P1-CAL-09999",
      claim_boundary: "Calibration proves deterministic boundary coverage only; it is never probability, route, completion, or human evidence.",
    },
    human_validation: {
      cumulative_unique_participants: 60,
      participant_counting: "Each consenting participant is counted once across the cumulative stages.",
      stage_totals: [12, 24, 40, 60],
      stage_increments: [12, 12, 16, 20],
      all_started_sessions_in_denominator: true,
      voluntary_dropout_result: "failure",
      verified_product_or_lab_outage: "reported separately and never silently removed",
      stage_event_fields: { dropout: "dropout_stage_total", verified_outage: "verified_outage_stage_total", later_metrics_after_event: "null and counted as failure" },
      metric_contracts: QUALITY_HUMAN_METRICS,
      character_distinction: { reviewers: 3, characters_per_reviewer: 10, trials: 30, minimum_correct: 27, abstention_result: "incorrect", derived_boolean_in_receipt_forbidden: true },
      wilson: { z: WILSON_Z, confidence: 0.95, continuity_correction: false },
      wilson_fixed_vectors: [[0, 1], [1, 1], [9, 10], [45, 60], [15, 60]].map(([successes, total]) => wilson(successes, total)),
      privacy: {
        consent_required: true,
        runtime_events: "local in-memory only",
        export: "manual consented JSON receipt",
        forbidden_fields: ["raw prose", "IP address", "account identifier", "device identifier", "permanent session identifier"],
        network_analytics: false,
        reminder_for_seven_day_return: false,
        study_code_location: "paper or facilitator-held outside the app",
      },
      seven_day_return_surface: {
        exact_same_package_hash_required: true,
        allowed_surface: "stable local-device or LAN test surface",
        fallback: "separately approved Preview task",
        unavailable_result: "UNPROVEN",
      },
      physical_and_accessibility_evidence: ["physical iOS", "physical Android", "VoiceOver", "TalkBack", "reduced motion", "200% zoom", "available speaker/headphone/Bluetooth routes"],
      physical_and_accessibility_gate_contracts: QUALITY_DEVICE_GATES,
    },
    authority: {
      approval: APPROVAL,
      head: EXPECTED_HEAD,
      step00: { attempt_id: step00.recovery.attempt_id, status: step00.status, report_sha256: STEP00_REPORT_SHA256, manifest_sha256: step00.recovery.manifest_sha256 },
      p2_p4: frozen.p2_p4,
      tts: frozen.tts,
      product_writes: 0,
      p2_p4_writes: 0,
      tts_generation: 0,
      external_mutations: 0,
    },
    claim_validation: {
      invocation: "--claim=<repo-relative-json>",
      claim_prefix: "docs/ops/quality-claims/",
      evidence_roots: ["docs/ops/quality-evidence/", "output/part1-quality-evidence/"],
      receipt_schemas: {
        reviewer: "donggrol.part1.quality_reviewer_receipt.v1",
        review_artifact: "donggrol.part1.quality_review_artifact.v1",
        defects: "donggrol.part1.quality_defect_ledger.v1",
        human: "donggrol.part1.quality_human_ledger.v1",
        runtime: "donggrol.part1.quality_runtime_receipt.v1",
        calibration: "donggrol.part1.quality_calibration_receipt.v1",
        device: "donggrol.part1.quality_device_receipt.v1",
      },
      scores_in_claim_forbidden: true,
      reviewer_scores_derived_from_receipts: true,
      defects_derived_from_ledger: true,
      human_counts_and_wilson_recomputed_from_60_participant_rows: true,
      all_evidence_one_subject_fingerprint: true,
      duplicate_physical_reference_and_unused_evidence_rejected: true,
      evidence_realpath_containment_required: true,
      trust_activation: FUTURE_TRUST_ACTIVATION,
    },
    terminal_authority_consumption: {
      consumer_validator: "terminalAuthorityConsumerReason",
      authority_valid_only_when: ["exactly one canonical terminal seal exists", "all referenced preseal artifacts read back by exact bytes and SHA-256", "supervisor process exits zero", "no post-point-of-no-return failure channel is emitted"],
      post_point_of_no_return_failure_outcome: "UNKNOWN_OR_INVALID",
      incomplete_or_partial_seal_rejected: true,
      seal_file_presence_alone_is_not_terminal_authority: true,
      terminal_path_must_be_nonlink_regular_file: true,
      terminal_file_exact_canonical_bytes_required: true,
      central_post_ponr_write_barrier: true,
      injected_failure_fixtures: ["canonical-write-failure", "canonical-readback-failure", "terminal-consumer-failure"],
      writes_after_point_of_no_return: 0,
    },
    failure_evidence_recovery: {
      canonical_g_origin_artifacts: ["failure-core.json", "failure-raw.json"],
      g_origin_written_before_any_e_mirror: true,
      canonical_g_failure_result: "failure.json",
      canonical_g_failure_records_e_mirror_outcome: true,
      historical_recovery_root_verified_latch_is_write_authority: false,
      fresh_recovery_root_and_copy_verification_before_each_e_write: true,
      e_mirror_is_secondary: true,
      e_mirror_failure_preserves_original_attempt_id: true,
      e_mirror_failure_creates_secondary_attempt: false,
      outer_random_attempt_fallback: false,
    },
    content_guard_output_closure: {
      allowed_write_surfaces_exact: GUARD_ALLOWED_WRITES,
      exact_allowed_surface_count: 10,
      existing_guard_surfaces: ["docs/ops/PART1_CHAPTER_QUALITY.json", "output/part1-flow-audit", "output/part1-long-route"],
      exact_pair_count: GUARD_DERIVED_OUTPUT_PRODUCERS.length,
      exact_output_file_count: GUARD_DERIVED_OUTPUT_PRODUCERS.length * 2,
      volatile_json_fields: ["generated_at"],
      volatile_markdown_fields: ["생성 시각"],
      raw_preimages_backed_up_before_mutation: true,
      semantic_projection_required_postguard_and_final_preseal: true,
      json_markdown_byte_renderer_parity_required: true,
      status_required: "PASS",
      source_fingerprint_rule: "Validate exact current source fingerprint when the producer schema provides one; current four schemas provide none, so no fingerprint is self-asserted.",
      producer_sources_immutable_for_this_step: true,
      installation_output_snapshots_are_historical_evidence_only: true,
      recurrent_runtime_validation: "Recompute exact path/schema/status/check/pair/source/package invariants; do not require historical content bytes after an approved later P1 change.",
      producer_authority: successorProducerAuthority,
      producer_declarations: GUARD_DERIVED_OUTPUT_PRODUCERS,
      existing_surface_producer_declarations: GUARD_EXISTING_OUTPUT_PRODUCERS_AFTER,
      condition_audit_must_run_before_boss_audit: true,
      encounter_agency_spine_after: ENCOUNTER_AGENCY_SPINE_SCRIPT,
      child_environment: contentGuardEnvironmentPolicy(),
      transient_directory_mtime_normalization: {
        exact_paths: GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS,
        directory_rows_only: true,
        descendant_files_remain_strict: true,
        child_additions_remain_strict: true,
        reason: "Vite creates and removes transient config files while preserving all descendant file/path/hash checks.",
      },
      full_guard_composition: fullGuardComposition,
      full_guard_composition_required_for_preview_and_installed_execution: true,
      installation_preimage: {
        projection: guardOutputClosure.projection,
        projection_sha256: guardOutputClosure.projection_sha256,
        derived_pair_rows: guardDerivedOutputs.pairs,
        derived_semantic_rows: guardDerivedOutputs.semantic_rows,
        derived_semantic_projection_sha256: guardDerivedOutputs.semantic_projection_sha256,
        chapter_quality: guardOutputClosure.chapter,
        flow: {
          exact_paths: FLOW_AUDIT_EXACT_PATHS,
          files: guardOutputClosure.flow.files,
          bytes: guardOutputClosure.flow.bytes,
          png_rows: guardOutputClosure.flow.png_rows,
          png_metadata_rows: guardOutputClosure.flow.png_metadata_rows,
          png_dimension_rows: guardOutputClosure.flow.png_dimension_rows,
          png_dimension_projection_sha256: guardOutputClosure.flow.png_dimension_projection_sha256,
          png_projection_sha256: guardOutputClosure.flow.png_projection_sha256,
          semantic_projection_sha256: guardOutputClosure.flow.semantic_projection_sha256,
        },
        long_route: {
          exact_files: guardOutputClosure.long_route.files,
          exact_png_files: 214,
          exact_json_files: 4,
          bytes: guardOutputClosure.long_route.bytes,
          path_rows: guardOutputClosure.long_route.path_rows,
          path_projection_sha256: guardOutputClosure.long_route.path_projection_sha256,
          historical_observed_path_bytes_rows: guardOutputClosure.long_route.observed_path_bytes_rows,
          historical_observed_path_bytes_projection_sha256: guardOutputClosure.long_route.observed_path_bytes_projection_sha256,
          png_dimension_rows: guardOutputClosure.long_route.png_dimension_rows,
          png_dimension_projection_sha256: guardOutputClosure.long_route.png_dimension_projection_sha256,
          semantic_projection_sha256: guardOutputClosure.long_route.semantic_projection_sha256,
          routes: guardOutputClosure.long_route.routes,
        },
      },
      expected_postguard: {
        projection: expectedFinalGuardProjection,
        projection_sha256: shaStable(expectedFinalGuardProjection),
        derived_semantic_projection_sha256: guardDerivedOutputs.semantic_projection_sha256,
        chapter_semantic_projection_sha256: guardOutputClosure.chapter.semantic_projection_sha256,
        flow_semantic_projection_sha256: guardOutputClosure.flow.semantic_projection_sha256,
        flow_png_projection_sha256: guardOutputClosure.flow.png_projection_sha256,
        flow_png_dimension_rows: guardOutputClosure.flow.png_dimension_rows,
        flow_png_dimension_projection_sha256: guardOutputClosure.flow.png_dimension_projection_sha256,
        flow_png_write_invariant: "Exact bytes, SHA-256, and mtime_ns of all four PNG files must remain unchanged across the guard.",
        long_route_semantic_projection_sha256: guardOutputClosure.long_route.semantic_projection_sha256,
        long_route_exact_path_rows: expectedFinalLongRoutePathRows,
        long_route_exact_path_projection_sha256: shaStable(expectedFinalLongRoutePathRows),
        long_route_png_dimension_rows: guardOutputClosure.long_route.png_dimension_rows,
        long_route_png_dimension_projection_sha256: guardOutputClosure.long_route.png_dimension_projection_sha256,
        historical_long_route_preserved_unclaimed: true,
        historical_long_route_exact_bytes_paths_and_mtime_must_remain_unchanged: true,
        long_route_png_bytes_are_observational_not_deterministic: true,
        long_route_png_fresh_mtime_within_gate_required: false,
        long_route_output: resolveRepoPath("output/part1-long-route"),
        run_scoped_long_route: {
          schema: "donggrol.p1_9500_step01_run_scoped_long_route_evidence.v1",
          output_policy: contentGuardEnvironmentPolicy(),
          playwright_required: true,
          screenshot_failures_must_propagate: true,
          screenshot_receipts_required: true,
          exact_json_files: 4,
          exact_route_ids: LONG_ROUTE_IDS,
          all_files_fresh_within_gate_bounds: true,
          exact_paths_bytes_sha256_mtime_dimensions_sealed: true,
          terminal_consumer_dereferences_raw_files: true,
          evidence_class: "debug-assisted-structural-route-only",
          natural_ui_play_evidence: false,
          quality_9500_claim_evidence: false,
        },
      },
    },
    baseline: {
      quality_state: "QUALITY_HOLD",
      proof_state: "UNPROVEN",
      claim_9500: false,
      historical_paired_average: 6861,
      closure_selector: QUALITY_CLOSURE_SELECTOR,
      closure_selector_sha256: shaStable(QUALITY_CLOSURE_SELECTOR),
      install_source_fingerprint_sha256: shaStable(sourceRows),
      install_source_rows: sourceRows,
      install_closure_summary: {
        physical_files: closure.physical_files,
        physical_bytes: closure.physical_bytes,
        projected_files: closure.projected_files,
        projected_payload_bytes: closure.projected_payload_bytes,
        projection_manifest_bytes: closure.projection_manifest_bytes,
        projection_sha256: closure.projection_sha256,
      },
      installation_fingerprint_is_historical_evidence_only: true,
      recurrent_integrity_claim_evaluated: false,
      note: "The current baseline is not a 9500 claim. Missing human, physical-device, and complete route evidence remains UNPROVEN.",
    },
    installation: {
      required_package_scripts: REQUIRED_PACKAGE_SCRIPTS,
      content_guard_suffix: CONTENT_GUARD_SUFFIX,
      content_guard_after: JSON.parse(packageAfterBytes.toString("utf8")).scripts["qa:part1:content-guard"],
      package_sha256_at_install: sha(packageAfterBytes),
      long_route_producer_sha256_at_install: LONG_ROUTE_PRODUCER_AFTER_ROW.sha256,
      ops_tool_sha256_at_install: opsToolRow.sha256,
      ops_bat_sha256_at_install: opsBatRow.sha256,
      existing_target_replacement: {
        fresh_backup_required: true,
        preimage_candidate_id: "STEP01-CANDIDATE-014-RUN-SCOPED-LONG-ROUTE-EVIDENCE-CLOSURE",
        targets: [
          { path: CONTRACT_PATH, ...CANDIDATE_014_COMMITTED_INSTALLATION.contract },
          { path: AUDITOR_PATH, ...CANDIDATE_014_COMMITTED_INSTALLATION.auditor },
          { path: "package.json", ...CANDIDATE_014_COMMITTED_INSTALLATION.package },
          { ...fileRow(LONG_ROUTE_PRODUCER_PATH) },
        ],
        unrelated_drift_must_fail_closed: true,
      },
    },
    integrity: {
      canonicalization: "recursive-key-sorted compact JSON UTF-8",
      auditor_source_sha256: sha(Buffer.from(AUDITOR_SOURCE, "utf8")),
      contract_payload_sha256: null,
    },
  };
  contract.integrity.contract_payload_sha256 = shaStable(contract);
  return contract;
}

function cleanChildEnv(extra = {}) {
  const clean = {};
  for (const [name, value] of Object.entries(process.env)) {
    const upper = name.toUpperCase();
    if (upper.startsWith("P1_9500_EMBEDDED_") || upper.startsWith("DONGGROL_STEP01_PREVIEW_") || CONTENT_GUARD_ENV_REMOVED.includes(upper)) continue;
    clean[name] = value;
  }
  return { ...clean, ...extra };
}

function contentGuardEnvironmentPolicy() {
  return {
    inherited_removed: CONTENT_GUARD_ENV_REMOVED,
    explicit: { P1_QA_OUT_DIR: "<attempt-evidence-dir>/long-route-output", P1_QA_REQUIRE_PLAYWRIGHT: "1" },
    flow_output: path.join(ROOT, "output", "part1-flow-audit"),
    long_route_output: "<attempt-evidence-dir>/long-route-output",
    long_route_output_mode: "attempt-scoped-empty-control-plane-evidence",
    long_route_output_absent_before_gate: true,
    external_output_paths_allowed: "exact-attempt-evidence-only",
    historical_repo_long_route_output_claimed_as_current: false,
  };
}

function contentGuardExecutionOptions(evidenceDir) {
  const flowOutput = resolveRepoPath("output/part1-flow-audit");
  const evidenceRoot = path.resolve(evidenceDir);
  const expectedEvidenceParent = path.resolve(EVIDENCE_ROOT);
  const evidenceBoundary = `${expectedEvidenceParent.toLowerCase()}${path.sep}`;
  if (!evidenceRoot.toLowerCase().startsWith(evidenceBoundary)) throw new Error("content_guard_attempt_evidence_boundary_invalid");
  const evidenceStat = fs.lstatSync(evidenceRoot);
  if (!evidenceStat.isDirectory() || evidenceStat.isSymbolicLink() || fs.realpathSync.native(evidenceRoot).toLowerCase() !== evidenceRoot.toLowerCase()) throw new Error("content_guard_attempt_evidence_root_invalid");
  const longRouteOutput = path.join(evidenceRoot, "long-route-output");
  if (fs.existsSync(longRouteOutput)) throw new Error("content_guard_run_scoped_long_route_output_not_absent");
  if (flowOutput !== path.join(ROOT, "output", "part1-flow-audit") || path.dirname(longRouteOutput) !== evidenceRoot) throw new Error("content_guard_output_path_invalid");
  return {
    child_env: { P1_QA_OUT_DIR: longRouteOutput, P1_QA_REQUIRE_PLAYWRIGHT: "1" },
    environment_contract: {
      inherited_removed: CONTENT_GUARD_ENV_REMOVED,
      explicit: { P1_QA_OUT_DIR: longRouteOutput, P1_QA_REQUIRE_PLAYWRIGHT: "1" },
      flow_output: flowOutput,
      long_route_output: longRouteOutput,
      long_route_output_mode: "attempt-scoped-empty-control-plane-evidence",
      long_route_output_absent_before_gate: true,
      external_output_paths_allowed: "exact-attempt-evidence-only",
      historical_repo_long_route_output_claimed_as_current: false,
    },
  };
}

function runGeneratedAuditorPreview(contractBytes, auditorBytes, negative) {
  const args = ["--input-type=module", "-"];
  if (negative) args.push("--self-test-negative");
  const previewMarker = "const PREVIEW_BUILD = false;";
  if (AUDITOR_SOURCE.split(previewMarker).length !== 2) throw new Error("generated_auditor_preview_marker_invalid");
  const previewBytes = Buffer.from(AUDITOR_SOURCE.replace(previewMarker, "const PREVIEW_BUILD = true;"), "utf8");
  const result = spawnSync(process.execPath, args, {
    cwd: ROOT,
    input: previewBytes,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: cleanChildEnv({
      DONGGROL_STEP01_PREVIEW_NONCE: "p1-9500-step01-auditor-preview-4f27c9d1",
      DONGGROL_STEP01_PREVIEW_CONTRACT_BASE64: contractBytes.toString("base64"),
      DONGGROL_STEP01_PREVIEW_ROOT: ROOT,
      DONGGROL_STEP01_PREVIEW_AUDITOR_SHA256: sha(auditorBytes),
      DONGGROL_STEP01_PREVIEW_LONG_ROUTE_PRODUCER_BASE64: LONG_ROUTE_PRODUCER_AFTER_BYTES.toString("base64"),
    }),
  });
  if (result.error) throw new Error(`generated_auditor_preview_spawn_failed:${result.error.message}`);
  if (result.status !== 0) throw new Error(`generated_auditor_preview_failed:${negative ? "negative" : "positive"}:${result.status}:${String(result.stderr)}`);
  let report;
  try {
    report = JSON.parse(String(result.stdout).trim());
  } catch (error) {
    throw new Error(`generated_auditor_preview_json_invalid:${negative ? "negative" : "positive"}:${error instanceof Error ? error.message : String(error)}`);
  }
  const expectedMode = negative ? "negative-self-test" : "positive";
  if (report.status !== "pass" || report.mode !== expectedMode || report.preview !== true || report.writes_performed !== false || report.claim_evaluated !== false || report.claim_state !== "claim_not_evaluated" || report.quality_state !== "QUALITY_HOLD" || report.proof_state !== "UNPROVEN" || report.trust_registry_state !== "EMPTY" || report.current_claim_terminal_reason !== "EXTERNAL_ATTESTATION_UNVERIFIED") {
    throw new Error(`generated_auditor_preview_contract_invalid:${expectedMode}`);
  }
  if (negative && (report.negative_fixtures?.length !== NEGATIVE_FIXTURE_COUNT || report.negative_fixtures.some((fixture) => fixture.pass !== true || fixture.claim_mode_invoked !== true))) {
    throw new Error("generated_auditor_negative_fixture_count_or_result_invalid");
  }
  if (negative && !report.negative_fixtures.some((fixture) => fixture.name === "trust-registry-empty-honest-late-dropout" && fixture.actual_reason_code === "EXTERNAL_ATTESTATION_UNVERIFIED" && fixture.pass === true && fixture.claim_cli_exit_code===1 && fixture.quality_state==="QUALITY_HOLD" && fixture.proof_state==="UNPROVEN" && fixture.claim_state==="rejected")) throw new Error("generated_auditor_trust_disabled_fixture_missing");
  return {
    mode: report.mode,
    status: report.status,
    writes_performed: report.writes_performed,
    negative_fixture_count: report.negative_fixtures?.length ?? 0,
    negative_reason_projection_sha256: shaStable((report.negative_fixtures ?? []).map((fixture) => fixture.actual_reason_code)),
    calibration_sha256: report.calibration_sha256,
    quality_state: report.quality_state,
    proof_state: report.proof_state,
    claim_evaluated: report.claim_evaluated,
    claim_state: report.claim_state,
  };
}

function parseTrustDisabledClaimResult(result, label, expectedPreview, expectedUnderlying = "EXTERNAL_ATTESTATION_UNVERIFIED") {
  if (result.error) throw new Error(`generated_auditor_claim_spawn_failed:${label}:${result.error.message}`);
  let report;
  try {
    report = JSON.parse(String(result.stdout).trim());
  } catch (error) {
    throw new Error(`generated_auditor_claim_json_invalid:${label}:${error instanceof Error ? error.message : String(error)}`);
  }
  if (result.status !== 1 || String(result.stderr).length !== 0 || report.mode !== "claim" || report.preview !== expectedPreview || report.status !== "hold" || report.exit_code !== 1 || report.writes_performed !== false || report.claim_evaluated !== true || report.claim_state !== "rejected" || report.quality_state !== "QUALITY_HOLD" || report.proof_state !== "UNPROVEN" || report.reason_code !== "EXTERNAL_ATTESTATION_UNVERIFIED" || report.underlying_rejection_reason_code !== expectedUnderlying || report.trust_registry_state !== "EMPTY") {
    throw new Error(`generated_auditor_claim_contract_invalid:${label}:${result.status}:${String(result.stderr)}`);
  }
  return { label, actual_cli_invoked: true, exit_code: result.status, preview: report.preview, status: report.status, reason_code: report.reason_code, underlying_rejection_reason_code: report.underlying_rejection_reason_code, quality_state: report.quality_state, proof_state: report.proof_state, claim_state: report.claim_state, writes_performed: report.writes_performed };
}

function runGeneratedAuditorTrustDisabledClaimPreview(contractBytes, auditorBytes) {
  const previewMarker = "const PREVIEW_BUILD = false;";
  if (AUDITOR_SOURCE.split(previewMarker).length !== 2) throw new Error("generated_auditor_claim_preview_marker_invalid");
  const previewBytes = Buffer.from(AUDITOR_SOURCE.replace(previewMarker, "const PREVIEW_BUILD = true;"), "utf8");
  const result = spawnSync(process.execPath, ["--input-type=module", "-", "--claim=docs/ops/quality-claims/preview-honest-valid.json"], {
    cwd: ROOT,
    input: previewBytes,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: cleanChildEnv({
      DONGGROL_STEP01_PREVIEW_NONCE: "p1-9500-step01-auditor-preview-4f27c9d1",
      DONGGROL_STEP01_PREVIEW_CONTRACT_BASE64: contractBytes.toString("base64"),
      DONGGROL_STEP01_PREVIEW_ROOT: ROOT,
      DONGGROL_STEP01_PREVIEW_AUDITOR_SHA256: sha(auditorBytes),
      DONGGROL_STEP01_PREVIEW_CLAIM_FIXTURE: "HONEST_VALID_BUNDLE",
      DONGGROL_STEP01_PREVIEW_LONG_ROUTE_PRODUCER_BASE64: LONG_ROUTE_PRODUCER_AFTER_BYTES.toString("base64"),
    }),
  });
  return parseTrustDisabledClaimResult(result, "honest-valid-bundle", true);
}

function runGeneratedAuditorInstalledEnvironmentClaimSelfTests() {
  const cases = [
    ["legacy-embedded-env", { P1_9500_EMBEDDED_FORBIDDEN_SELF_TEST: "1" }],
    ["legacy-embedded-env-mixed-case", { p1_9500_embedded_mixed_case_self_test: "1" }],
    ["installed-preview-env", { DONGGROL_STEP01_PREVIEW_FORBIDDEN_SELF_TEST: "1" }],
    ["installed-preview-env-mixed-case", { donggrol_step01_preview_mixed_case_self_test: "1" }],
  ];
  return cases.map(([label, injected]) => {
    const result = spawnSync(process.execPath, ["--input-type=module", "-", "--claim=docs/ops/quality-claims/installed-env-self-test.json"], {
      cwd: ROOT,
      input: Buffer.from(AUDITOR_SOURCE, "utf8"),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      env: cleanChildEnv(injected),
    });
    return parseTrustDisabledClaimResult(result, label, false);
  });
}

function runGeneratedAuditorClaimArgvSelfTests() {
  const cases = [
    ["bare-claim", ["--claim"]],
    ["empty-claim", ["--claim="]],
    ["duplicate-claim", ["--claim=docs/ops/quality-claims/a.json", "--claim=docs/ops/quality-claims/b.json"]],
    ["claim-plus-self-test", ["--claim=docs/ops/quality-claims/a.json", "--self-test-negative"]],
    ["claim-plus-unknown", ["--claim=docs/ops/quality-claims/a.json", "--unknown-claim-control"]],
    ["unknown-plus-claim", ["--unknown-claim-control", "--claim=docs/ops/quality-claims/a.json"]],
  ];
  const claimLike = cases.map(([label, argv]) => {
    const result = spawnSync(process.execPath, ["--input-type=module", "-", ...argv], {
      cwd: ROOT,
      input: Buffer.from(AUDITOR_SOURCE, "utf8"),
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      env: cleanChildEnv(),
    });
    return parseTrustDisabledClaimResult(result, label, false, "unknown_or_duplicate_argument");
  });
  const control = spawnSync(process.execPath, ["--input-type=module", "-", "--unknown-non-claim-control"], {
    cwd: ROOT,
    input: Buffer.from(AUDITOR_SOURCE, "utf8"),
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: cleanChildEnv(),
  });
  if (control.error || control.status !== 1 || String(control.stdout).length !== 0 || !String(control.stderr).includes("unknown_or_duplicate_argument")) {
    throw new Error(`generated_auditor_non_claim_unknown_control_invalid:${control.status}:${String(control.stdout)}:${String(control.stderr)}`);
  }
  return {
    fixture: "claim-like-argv-structured-hold",
    status: "self-test-passed",
    writes_performed: false,
    claim_like_cases: claimLike,
    claim_like_case_count: claimLike.length,
    non_claim_unknown_control: { exit_code: control.status, stdout_bytes: Buffer.byteLength(String(control.stdout)), stderr_contains_underlying_reason: true },
  };
}

function collectPlan() {
  const loadedOpsSourceIdentity = assertLoadedOpsSourceIdentity();
  const currentOpsTool = fileRow(OPS_MJS_PATH);
  const currentOpsBat = fileRow(OPS_BAT_PATH);
  if (stableStringify(currentOpsTool) !== stableStringify(launcherSourceRow)) throw new Error("launcher_to_plan_source_drift");
  if (SUPERSEDED_CANDIDATE_HISTORY.some((candidate) => currentOpsTool.sha256 === candidate.mjs_sha256)) {
    throw new Error("superseded_candidate_automatic_reuse_forbidden");
  }
  const gateRawCaptureFixture = gateRawCaptureSelfTest();
  const windowsReparseProbeFixture = windowsReparseProbeSelfTest();
  const recoveryCopyFixture = recoveryCopyVerifierSelfTest();
  const recoveryMaterializationFixture = recoveryMaterializationSelfTest();
  const failureEvidenceOrderingFixture = failureEvidenceOrderingSelfTest();
  const installedSuccessorFixture = installedSuccessorSelfTest();
  const guardProducerDependencyFixture = guardProducerDependencySelfTest();
  const pngStructureFixture = pngStructureSelfTest();
  const transientDirectoryMtimeFixture = contentGuardTransientDirectoryMtimeSelfTest();
  const runScopedLongRouteEvidenceFixture = runScopedLongRouteEvidenceSelfTest();
  const generatedLongRouteProducerFixture = generatedLongRouteProducerSelfTest();
  const presealArtifactPayloadFixture = presealArtifactPayloadSelfTest();
  const head = git(["rev-parse", "HEAD"]).trim();
  const branch = git(["branch", "--show-current"]).trim();
  if (head !== EXPECTED_HEAD) throw new Error(`head_drift:${head}`);
  if (branch !== "main") throw new Error(`branch_drift:${branch}`);
  const statusRaw = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
  const candidate015Committed = loadCandidate015CommittedState();
  const step00 = loadStep00();
  const frozen = collectFrozenGuards(step00.report);
  const preimages = targetPreimages();
  const opsToolPreimage = preimages.find((target) => target.path === OPS_MJS_PATH)?.rows?.[0];
  const opsBatPreimage = preimages.find((target) => target.path === OPS_BAT_PATH)?.rows?.[0];
  if (stableStringify(opsToolPreimage) !== stableStringify(currentOpsTool) || stableStringify(opsBatPreimage) !== stableStringify(currentOpsBat)) throw new Error("plan_self_source_changed_before_preimage_capture");
  const baselineGuardOutputClosure = validateGuardOutputClosure({
    derived: { expected_spine_command: ENCOUNTER_AGENCY_SPINE_SCRIPT, require_condition_before_boss: true },
  });
  const guardDerivedOutputs = baselineGuardOutputClosure.derived;
  const successorExistingSurfaceRows = guardDerivedOutputs.producer_authority.existing_surface_producer_rows.map((row) => {
    if (row.id !== "long-route") return row;
    const declaration = GUARD_EXISTING_OUTPUT_PRODUCERS_AFTER.find((producer) => producer.id === "long-route");
    return { id: declaration.id, package_script: declaration.package_script, package_command: declaration.package_command, output_surface: declaration.output_surface, source_rows: declaration.source_rows, source_projection_sha256: declaration.source_projection_sha256, static_imports: declaration.static_imports ?? [] };
  });
  const successorProducerAuthority = {
    ...guardDerivedOutputs.producer_authority,
    spine_command: ENCOUNTER_AGENCY_SPINE_SCRIPT,
    condition_before_boss: true,
    existing_surface_producer_rows: successorExistingSurfaceRows,
    existing_surface_producer_projection_sha256: shaStable(successorExistingSurfaceRows),
  };
  const expectedFinalLongRoutePathRows = baselineGuardOutputClosure.long_route.path_rows;
  const expectedFinalGuardProjection = { ...baselineGuardOutputClosure.projection };
  const closure = collectP1QualityClosure();
  const expectedClosure = QUALITY_CLOSURE_SELECTOR.install_snapshot_expected;
  for (const field of ["physical_files", "physical_bytes", "projected_files", "projected_payload_bytes", "projection_manifest_bytes", "projection_sha256"]) {
    if (closure[field] !== expectedClosure[field]) throw new Error(`install_closure_snapshot_mismatch:${field}:${closure[field]}:${expectedClosure[field]}`);
  }
  const sourceRows = closure.rows;
  const packageAfterBytes = updatedPackageBytes();
  const expectedFinalClosure = closureWithWholeFileReplacement(closure, "package.json", packageAfterBytes);
  if (expectedFinalClosure.physical_files !== 180 || expectedFinalClosure.projected_files !== 180) throw new Error("expected_final_closure_row_count_invalid");
  assertGeneratedAuditorSyntax();
  const contract = buildContract({
    sourceRows,
    closure,
    frozen,
    step00: step00.report,
    packageAfterBytes,
    guardOutputClosure: baselineGuardOutputClosure,
    expectedFinalLongRoutePathRows,
    successorProducerAuthority,
    opsToolRow: currentOpsTool,
    opsBatRow: currentOpsBat,
  });
  const contractBytes = jsonBuffer(contract);
  const auditorBytes = Buffer.from(AUDITOR_SOURCE, "utf8");
  const auditorPreview = {
    positive: runGeneratedAuditorPreview(contractBytes, auditorBytes, false),
    negative: runGeneratedAuditorPreview(contractBytes, auditorBytes, true),
    honest_valid_claim_cli: runGeneratedAuditorTrustDisabledClaimPreview(contractBytes, auditorBytes),
    installed_environment_claim_cli: runGeneratedAuditorInstalledEnvironmentClaimSelfTests(),
    claim_like_argv_cli: runGeneratedAuditorClaimArgvSelfTests(),
  };
  const backupRows = preimages.flatMap((target) => target.rows).sort((a, b) => a.path.localeCompare(b.path));
  if (backupRows.length !== 239) throw new Error(`candidate016_backup_file_count_not_239:${backupRows.length}`);
  const authority = {
    candidate_id: CANDIDATE_ID,
    launcher_source: launcherSourceRow,
    loaded_ops_source_identity: loadedOpsSourceIdentity,
    superseded_candidate_history: SUPERSEDED_CANDIDATE_HISTORY,
    repo: { root: ROOT, branch, head, status_sha256: sha(statusRaw), status_bytes: statusRaw.length },
    approval: APPROVAL,
    step00: { report: step00.row, status: step00.report.status, attempt_id: step00.report.recovery.attempt_id, manifest_sha256: step00.report.recovery.manifest_sha256 },
    candidate015_committed_preimage: candidate015Committed.failed_attempt,
    candidate015_installed_rows: candidate015Committed.installed_rows,
    frozen,
    target_preimages: preimages,
    baseline_source_rows: sourceRows,
    baseline_source_closure: {
      physical_files: closure.physical_files,
      physical_bytes: closure.physical_bytes,
      projected_files: closure.projected_files,
      projected_payload_bytes: closure.projected_payload_bytes,
      projection_manifest_bytes: closure.projection_manifest_bytes,
      projection_sha256: closure.projection_sha256,
    },
    expected_final_source_closure: expectedFinalClosure,
    expected_long_route_producer: LONG_ROUTE_PRODUCER_AFTER_ROW,
    baseline_guard_output_closure: baselineGuardOutputClosure,
    baseline_guard_derived_outputs: guardDerivedOutputs,
    expected_final_guard_semantic_projection_sha256: guardDerivedOutputs.semantic_projection_sha256,
    expected_final_guard_projection: expectedFinalGuardProjection,
    expected_final_guard_projection_sha256: shaStable(expectedFinalGuardProjection),
    expected_final_long_route_path_rows: expectedFinalLongRoutePathRows,
    expected_final_long_route_png_dimension_rows: baselineGuardOutputClosure.long_route.png_dimension_rows,
    expected_successor_producer_authority: successorProducerAuthority,
    boundaries: { product_writes: 0, p2_p4_writes: 0, tts_generation: 0, external_mutations: 0 },
  };
  const authoritySha256 = shaStable(authority);
  const generated = {
    contract: { path: CONTRACT_PATH, bytes: contractBytes.length, sha256: sha(contractBytes) },
    auditor: { path: AUDITOR_PATH, bytes: auditorBytes.length, sha256: sha(auditorBytes) },
    package: { path: "package.json", bytes: packageAfterBytes.length, sha256: sha(packageAfterBytes) },
    long_route_producer: LONG_ROUTE_PRODUCER_AFTER_ROW,
  };
  const planCore = {
    schema: "donggrol.p1_9500_step01_plan.v1",
    candidate_id: CANDIDATE_ID,
    launcher_source: launcherSourceRow,
    loaded_ops_source_identity: loadedOpsSourceIdentity,
    superseded_candidate_history: SUPERSEDED_CANDIDATE_HISTORY,
    approval: APPROVAL,
    repo: ROOT,
    branch,
    head,
    status_sha256: authority.repo.status_sha256,
    authority_sha256: authoritySha256,
    backup_selection: {
      files: backupRows.length,
      bytes: backupRows.reduce((sum, row) => sum + row.bytes, 0),
      projection_sha256: shaStable(backupRows),
      file_count_formula: {
        candidate014_base_surface_files: 228,
        candidate014_base_includes_package_contract_and_auditor: true,
        candidate014_supervisor_source_preimages: 2,
        candidate014_postguard_derived_json_markdown_outputs: 8,
        candidate015_long_route_producer_preserved_preimage: 1,
        total: 239,
      },
      fresh_backup_required: true,
      existing_replacement_targets: [CONTRACT_PATH, AUDITOR_PATH, "package.json", LONG_ROUTE_PRODUCER_PATH],
    },
    target_projection_sha256: shaStable(preimages),
    generated,
    auditor_preview: auditorPreview,
    gate_raw_capture_non_json_fixture: gateRawCaptureFixture,
    windows_reparse_probe_fixture: windowsReparseProbeFixture,
    recovery_copy_independence_fixture: recoveryCopyFixture,
    recovery_materialization_fixture: recoveryMaterializationFixture,
    failure_evidence_ordering_fixture: failureEvidenceOrderingFixture,
    installed_successor_fixture: installedSuccessorFixture,
    guard_producer_dependency_fixture: guardProducerDependencyFixture,
    png_structure_fixture: pngStructureFixture,
    transient_directory_mtime_fixture: transientDirectoryMtimeFixture,
    run_scoped_long_route_evidence_fixture: runScopedLongRouteEvidenceFixture,
    generated_long_route_producer_fixture: generatedLongRouteProducerFixture,
    preseal_artifact_payload_fixture: presealArtifactPayloadFixture,
    content_guard_execution_contract: contentGuardEnvironmentPolicy(),
    required_apply_flags: [`${LAUNCHER_SOURCE_PREFIX}<BAT pre-launch exact MJS SHA-256>`, "--apply", CONFIRM, `${EXPECT_STATUS_PREFIX}<plan status_sha256>`, `${EXPECT_AUTHORITY_PREFIX}<plan authority_sha256>`, `${EXPECT_PLAN_PREFIX}<plan plan_sha256>`],
    expected_guard_writes_only: GUARD_ALLOWED_WRITES,
    terminal_seal_contract: {
      canonical_name: "terminal-seal.json",
      exact_count: 1,
      written_last: true,
      write_mode: "single-wx-write-plus-single-readback",
      after_point_of_no_return_filesystem_writes: 0,
      central_post_ponr_write_barrier: true,
      injected_post_ponr_failure_fixtures: ["canonical-write-failure", "canonical-readback-failure", "terminal-consumer-failure"],
      failure_count: 0,
      final_preseal_negative_fixture: FINAL_PRESEAL_SELF_TEST,
      final_preseal_expected: { filesystem_write_calls: 0, terminal_builder_calls: 0, terminal_artifacts: 0, terminal_state_transitions: 0, terminal_outcome: "NOT_STARTED", terminal_authority_valid: false },
      post_point_of_no_return_failure_outcome: "UNKNOWN_OR_INVALID",
      seal_presence_alone_is_authority: false,
      consumers_reject_incomplete_or_partial_seal: true,
      consumer_requires_supervisor_exit_zero: true,
      consumer_validator: "terminalAuthorityConsumerReason",
    },
    exclusions: ["product content/runtime/media", "P2-P4 writes", "TTS generation", "external mutations", "delete", "rollback", "Git history", "deploy", "secrets"],
  };
  const endPreimages = targetPreimages();
  const endStatusRaw = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
  const endClosure = collectP1QualityClosure();
  const endFrozen = collectFrozenGuards(loadStep00().report);
  const endProducerAuthority = validateGuardProducerAuthority({ expected_spine_command: ENCOUNTER_AGENCY_SPINE_SCRIPT, require_condition_before_boss: true });
  const endLoadedOpsSourceIdentity = assertLoadedOpsSourceIdentity();
  if (stableStringify(endPreimages) !== stableStringify(preimages)
    || !Buffer.isBuffer(endStatusRaw) || !endStatusRaw.equals(statusRaw)
    || stableStringify(endClosure) !== stableStringify(closure)
    || stableStringify(endProducerAuthority) !== stableStringify(guardDerivedOutputs.producer_authority)
    || stableStringify(endLoadedOpsSourceIdentity) !== stableStringify(loadedOpsSourceIdentity)
    || shaStable(endFrozen.p2_p4) !== shaStable(frozen.p2_p4)
    || shaStable(endFrozen.tts) !== shaStable(frozen.tts)
    || git(["rev-parse", "HEAD"]).trim() !== head
    || git(["branch", "--show-current"]).trim() !== branch) throw new Error("plan_snapshot_toctou_drift");
  return {
    plan_core: planCore,
    plan_sha256: shaStable(planCore),
    authority,
    authority_sha256: authoritySha256,
    status_sha256: authority.repo.status_sha256,
    preimages,
    backupRows,
    generated,
    generatedBytes: { contract: contractBytes, auditor: auditorBytes, package: packageAfterBytes, long_route_producer: LONG_ROUTE_PRODUCER_AFTER_BYTES },
  };
}

function driveCapacity(target) {
  const stats = fs.statfsSync(target);
  return { block_size: stats.bsize, total_bytes: stats.blocks * stats.bsize, free_bytes: stats.bavail * stats.bsize };
}

function ensureDirectChild(parent, child) {
  if (path.dirname(path.resolve(child)).toLowerCase() !== path.resolve(parent).toLowerCase()) throw new Error(`not_direct_child:${child}`);
}

function assertCanonicalDirectory(target) {
  const resolved = path.resolve(target);
  const real = fs.realpathSync.native(target);
  if (resolved.toLowerCase() !== real.toLowerCase()) throw new Error(`reparse_or_alias_directory_rejected:${target}:${real}`);
}

let activeFilesystemWriteLifecycle = null;

function assertFilesystemWriteBarrier(operation, lifecycle = activeFilesystemWriteLifecycle, canonicalTerminalWrite = false) {
  if (!lifecycle?.point_of_no_return) return;
  if (canonicalTerminalWrite && lifecycle.terminal_seal_write_started === true && lifecycle.terminal_seal_write_completed === false) return;
  lifecycle.blocked_write_attempts_after_point_of_no_return += 1;
  throw new Error(`post_point_of_no_return_write_blocked:${operation}`);
}

function writeNewVerified(target, bytes, artifacts = null, onMaterialized = null) {
  assertFilesystemWriteBarrier(`mkdir:${target}`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (fs.existsSync(target)) throw new Error(`refuse_overwrite:${target}`);
  assertFilesystemWriteBarrier(`write-new:${target}`);
  fs.writeFileSync(target, bytes, { flag: "wx" });
  if (onMaterialized) onMaterialized();
  const readback = fs.readFileSync(target);
  if (!readback.equals(bytes)) throw new Error(`write_readback_mismatch:${target}`);
  if (artifacts) artifacts.push({ path: target, bytes: bytes.length, sha256: sha(bytes) });
}

function writeExistingVerified(relative, bytes, onMaterialized = null) {
  const target = resolveRepoPath(relative);
  if (!fs.existsSync(target) || !fs.lstatSync(target).isFile() || fs.lstatSync(target).isSymbolicLink()) throw new Error(`existing_write_target_invalid:${relative}`);
  assertFilesystemWriteBarrier(`write-existing:${relative}`);
  fs.writeFileSync(target, bytes);
  if (onMaterialized) onMaterialized();
  const readback = fs.readFileSync(target);
  if (!readback.equals(bytes)) throw new Error(`write_readback_mismatch:${target}`);
}

function exactPlannedFilePreimage(plan, relative) {
  const target = plan?.preimages?.find((row) => row.path === relative);
  if (!target || target.kind !== "file" || target.absent_before !== false || target.rows?.length !== 1 || target.rows[0].path !== relative) {
    throw new Error(`planned_existing_preimage_invalid:${relative}`);
  }
  return target.rows[0];
}

function writeExistingCasVerified(plan, relative, bytes, onMaterialized = null) {
  const expected = exactPlannedFilePreimage(plan, relative);
  const current = fileRow(relative);
  if (stableStringify(current) !== stableStringify(expected)) {
    throw new Error(`existing_write_preimage_cas_drift:${relative}:${expected.sha256}:${current.sha256}`);
  }
  writeExistingVerified(relative, bytes, onMaterialized);
}

function containsTerminalStatus(value) {
  if (value === "terminal-verified") return true;
  if (Array.isArray(value)) return value.some(containsTerminalStatus);
  if (value && typeof value === "object") return Object.values(value).some(containsTerminalStatus);
  return false;
}

const PRESEAL_PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function validatePresealArtifactPayload(target, bytes) {
  if (!Buffer.isBuffer(bytes)) throw new Error(`preseal_artifact_bytes_invalid:${target}`);
  const extension = path.extname(target).toLowerCase();
  if (extension === ".json") {
    let value;
    try { value = JSON.parse(bytes.toString("utf8")); } catch { throw new Error(`preseal_artifact_invalid_json:${target}`); }
    if (containsTerminalStatus(value)) throw new Error(`preseal_terminal_status_forbidden:${target}`);
    return { kind: "json", value };
  }
  if (extension === ".png") {
    if (bytes.length < PRESEAL_PNG_SIGNATURE.length || !bytes.subarray(0, PRESEAL_PNG_SIGNATURE.length).equals(PRESEAL_PNG_SIGNATURE)) throw new Error(`preseal_artifact_invalid_png:${target}`);
    return { kind: "png", value: null };
  }
  throw new Error(`preseal_artifact_unsupported_extension:${target}`);
}

function presealArtifactPayloadSelfTest() {
  const jsonBytes = jsonBuffer({ schema: "preseal.fixture.v1", status: "committed-preterminal" });
  const pngBytes = Buffer.concat([PRESEAL_PNG_SIGNATURE, Buffer.from([0x01, 0x02, 0x03, 0x04])]);
  const validJson = validatePresealArtifactPayload("Z:\\fixture\\receipt.json", jsonBytes);
  const validPng = validatePresealArtifactPayload("Z:\\fixture\\frame.png", pngBytes);
  const rejected = [];
  const expectRejected = (id, target, payload, expectedPrefix) => {
    let reason = null;
    try { validatePresealArtifactPayload(target, payload); } catch (error) { reason = error instanceof Error ? error.message : String(error); }
    if (!reason?.startsWith(expectedPrefix)) throw new Error(`preseal_artifact_payload_fixture_failed:${id}:${reason}`);
    rejected.push({ id, reason, pass: true });
  };
  expectRejected("invalid-json", "Z:\\fixture\\receipt.json", Buffer.from("{", "utf8"), "preseal_artifact_invalid_json:");
  expectRejected("terminal-status-json", "Z:\\fixture\\receipt.json", jsonBuffer({ status: "terminal-verified" }), "preseal_terminal_status_forbidden:");
  expectRejected("invalid-png-signature", "Z:\\fixture\\frame.png", Buffer.from("not-png", "utf8"), "preseal_artifact_invalid_png:");
  expectRejected("unsupported-extension", "Z:\\fixture\\frame.bin", pngBytes, "preseal_artifact_unsupported_extension:");
  return { fixture: "preseal-json-and-png-payload-closure", status: "self-test-passed", writes_performed: false, valid_json_kind: validJson.kind, valid_png_kind: validPng.kind, rejected, rejection_count: rejected.length };
}

function terminalLifecycle() {
  return {
    phase: "preflight",
    status: "preflight",
    backup_started: false,
    mutation_started: false,
    point_of_no_return: false,
    terminal_builder_calls: 0,
    terminal_seal_write_started: false,
    terminal_seal_write_completed: false,
    terminal_seal_readback_verified: false,
    terminal_state_transitions: 0,
    writes_after_point_of_no_return: 0,
    blocked_write_attempts_after_point_of_no_return: 0,
    terminal_outcome: "NOT_STARTED",
    terminal_authority_valid: false,
  };
}

function finalizeTerminalSeal({
  presealArtifacts,
  terminalPath,
  lifecycle,
  finalPresealGate,
  buildTerminalSeal,
  readArtifact = (target) => fs.readFileSync(target),
  lstatArtifact = (target) => fs.lstatSync(target),
  terminalExists = (target) => fs.existsSync(target),
  writeCanonical = (target, bytes) => {
    assertFilesystemWriteBarrier(`canonical-terminal-seal:${target}`, lifecycle, true);
    fs.writeFileSync(target, bytes, { flag: "wx" });
    lifecycle.terminal_seal_write_completed = true;
    return fs.readFileSync(target);
  },
}) {
  if (!Array.isArray(presealArtifacts) || presealArtifacts.length === 0) throw new Error("preseal_artifacts_missing");
  if (lifecycle.point_of_no_return) throw new Error("terminal_point_of_no_return_already_crossed");
  const terminalResolved = path.resolve(terminalPath).toLowerCase();
  const seen = new Set();
  for (const [index, artifact] of presealArtifacts.entries()) {
    const resolved = path.resolve(artifact.path).toLowerCase();
    if (resolved === terminalResolved) throw new Error(`terminal_path_used_before_seal:${artifact.path}`);
    if (seen.has(resolved)) throw new Error(`duplicate_preseal_path:${artifact.path}`);
    seen.add(resolved);
    const bytes = readArtifact(artifact.path);
    if (!Buffer.isBuffer(bytes) || bytes.length !== artifact.bytes || sha(bytes) !== artifact.sha256) throw new Error(`preseal_artifact_readback_drift:${artifact.path}`);
    validatePresealArtifactPayload(artifact.path, bytes);
    if (artifact.order !== index + 1) throw new Error(`preseal_artifact_order_invalid:${artifact.path}`);
  }
  if (terminalExists(terminalPath)) throw new Error("terminal_seal_collision");
  finalPresealGate();
  lifecycle.terminal_builder_calls += 1;
  const seal = buildTerminalSeal();
  const structureReason = canonicalTerminalSealStructureReason(seal, { presealArtifacts, terminalPath });
  if (structureReason) throw new Error(`canonical_terminal_seal_structure_invalid:${structureReason}`);
  const bytes = jsonBuffer(seal);
  lifecycle.point_of_no_return = true;
  lifecycle.phase = "terminal-seal";
  lifecycle.terminal_seal_write_started = true;
  lifecycle.terminal_outcome = "UNKNOWN_OR_INVALID";
  lifecycle.terminal_authority_valid = false;
  assertFilesystemWriteBarrier(`canonical-terminal-seal:${terminalPath}`, lifecycle, true);
  const readback = writeCanonical(terminalPath, bytes);
  if (!Buffer.isBuffer(readback) || !readback.equals(bytes)) throw new Error("canonical_terminal_seal_readback_mismatch");
  let readbackSeal;
  try { readbackSeal = JSON.parse(readback.toString("utf8")); } catch { throw new Error("canonical_terminal_seal_readback_invalid_json"); }
  if (stableStringify(readbackSeal) !== stableStringify(seal)) throw new Error("canonical_terminal_seal_readback_semantic_mismatch");
  const consumerReason = terminalAuthorityConsumerReason(readbackSeal, { exit_code: 0, post_point_of_no_return_failure_observed: false, attempt_id: seal.attempt_id, terminal_path: terminalPath }, readArtifact, lstatArtifact);
  if (consumerReason) throw new Error(`canonical_terminal_seal_consumer_rejected:${consumerReason}`);
  lifecycle.terminal_seal_readback_verified = true;
  lifecycle.status = "terminal-verified";
  lifecycle.terminal_state_transitions += 1;
  lifecycle.terminal_outcome = "VERIFIED";
  lifecycle.terminal_authority_valid = true;
  return seal;
}

function canonicalTerminalSealStructureReason(seal, expected = {}) {
  const topKeys = ["schema","candidate_id","approval","status","attempt_id","sealed_at_utc","launcher_source_sha256","preterminal_result_sha256","artifact_index_sha256","recovery_authority","e_drive_free_before_bytes","e_drive_free_after_bytes","observed_consumed_bytes","canonical_terminal_artifact_count","quality_state","proof_state","claim_9500","backup_started","mutation_started","product_writes","p2_p4_writes","tts_generation","external_mutations","terminal_seal"];
  const terminalKeys = ["canonical","written_last","path","write_order","preseal_artifacts","consumer_acceptance_requires_supervisor_exit_zero","incomplete_or_partial_seal_rejected","seal_file_presence_alone_is_authority","post_point_of_no_return_failure_outcome"];
  if (seal?.mutation_started !== true) return "MUTATION_LIFECYCLE_NOT_STARTED";
  if (!seal || stableStringify(Object.keys(seal).sort()) !== stableStringify([...topKeys].sort()) || seal.schema !== "donggrol.p1_9500_step01_terminal_seal.v1" || seal.candidate_id !== CANDIDATE_ID || seal.approval !== APPROVAL || seal.status !== "terminal-verified" || typeof seal.attempt_id !== "string" || seal.attempt_id.length < 8 || !Number.isFinite(Date.parse(seal.sealed_at_utc || "")) || !HASH_RE.test(seal.launcher_source_sha256 || "") || !HASH_RE.test(seal.preterminal_result_sha256 || "") || !HASH_RE.test(seal.artifact_index_sha256 || "") || typeof seal.recovery_authority !== "string" || seal.recovery_authority.length === 0 || ![seal.e_drive_free_before_bytes,seal.e_drive_free_after_bytes,seal.observed_consumed_bytes].every(Number.isFinite) || seal.canonical_terminal_artifact_count !== 1 || seal.quality_state !== "QUALITY_HOLD" || seal.proof_state !== "UNPROVEN" || seal.claim_9500 !== false || seal.backup_started !== true || seal.product_writes !== 0 || seal.p2_p4_writes !== 0 || seal.tts_generation !== 0 || seal.external_mutations !== 0) return "TOP_LEVEL_CONTRACT_INVALID";
  const terminal = seal.terminal_seal;
  if (!terminal || stableStringify(Object.keys(terminal).sort()) !== stableStringify([...terminalKeys].sort()) || terminal.canonical !== true || terminal.written_last !== true || terminal.consumer_acceptance_requires_supervisor_exit_zero !== true || terminal.incomplete_or_partial_seal_rejected !== true || terminal.seal_file_presence_alone_is_authority !== false || terminal.post_point_of_no_return_failure_outcome !== "UNKNOWN_OR_INVALID" || !Array.isArray(terminal.preseal_artifacts) || terminal.preseal_artifacts.length === 0 || terminal.write_order !== terminal.preseal_artifacts.length + 1) return "TERMINAL_CONTRACT_INVALID";
  const terminalResolved = path.resolve(terminal.path || "").toLowerCase();
  if (path.basename(terminalResolved).toLowerCase() !== "terminal-seal.json") return "TERMINAL_PATH_INVALID";
  if (expected.terminalPath && terminalResolved !== path.resolve(expected.terminalPath).toLowerCase()) return "TERMINAL_PATH_INVALID";
  if (expected.presealArtifacts && stableStringify(terminal.preseal_artifacts) !== stableStringify(expected.presealArtifacts)) return "PRESEAL_PROJECTION_INVALID";
  const paths = new Set(); let artifactIndexRows = 0; let preterminalHashMatches = 0;
  for (const [index, artifact] of terminal.preseal_artifacts.entries()) {
    if (!artifact || stableStringify(Object.keys(artifact).sort()) !== stableStringify(["order","label","path","bytes","sha256"].sort()) || artifact.order !== index + 1 || typeof artifact.label !== "string" || artifact.label.length === 0 || typeof artifact.path !== "string" || artifact.path.length === 0 || !Number.isInteger(artifact.bytes) || artifact.bytes < 0 || !HASH_RE.test(artifact.sha256 || "")) return "PRESEAL_ROW_INVALID";
    const resolved = path.resolve(artifact.path).toLowerCase();
    if (resolved === terminalResolved || paths.has(resolved)) return "PRESEAL_PATH_INVALID";
    paths.add(resolved);
    if (artifact.label === "artifact-index") { artifactIndexRows += 1; if (artifact.sha256 !== seal.artifact_index_sha256 || index !== terminal.preseal_artifacts.length - 1) return "ARTIFACT_INDEX_BINDING_INVALID"; }
    if (path.basename(resolved).toLowerCase() === "preterminal-result.json" && artifact.sha256 === seal.preterminal_result_sha256) preterminalHashMatches += 1;
  }
  if (artifactIndexRows !== 1 || preterminalHashMatches < 1) return "TOP_LEVEL_HASH_BINDING_INVALID";
  return null;
}

function terminalAuthorityConsumerReason(seal, supervisor, readArtifact = (target) => fs.readFileSync(target), lstatArtifact = (target) => fs.lstatSync(target)) {
  if (supervisor?.exit_code !== 0 || supervisor?.post_point_of_no_return_failure_observed !== false || typeof supervisor?.terminal_path !== "string" || supervisor.terminal_path.length === 0) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  let terminalStat;
  let terminalBytes;
  try {
    terminalStat = lstatArtifact(supervisor.terminal_path);
    terminalBytes = readArtifact(supervisor.terminal_path);
  } catch {
    return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  }
  if (!terminalStat?.isFile?.() || terminalStat?.isSymbolicLink?.() || !Buffer.isBuffer(terminalBytes)) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  let diskSeal;
  try { diskSeal = JSON.parse(terminalBytes.toString("utf8")); } catch { return "INCOMPLETE_TERMINAL_SEAL_REJECTED"; }
  if (!terminalBytes.equals(jsonBuffer(diskSeal)) || stableStringify(diskSeal) !== stableStringify(seal)) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  seal = diskSeal;
  if (supervisor.attempt_id !== seal.attempt_id || path.resolve(supervisor.terminal_path).toLowerCase() !== path.resolve(seal?.terminal_seal?.path || "").toLowerCase()) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  if (canonicalTerminalSealStructureReason(seal, { terminalPath: supervisor.terminal_path })) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  const parsed = new Map();
  for (const artifact of seal.terminal_seal.preseal_artifacts) {
    let artifactStat;
    let bytes;
    try { artifactStat = lstatArtifact(artifact.path); bytes = readArtifact(artifact.path); } catch { return "INCOMPLETE_TERMINAL_SEAL_REJECTED"; }
    if (!artifactStat?.isFile?.() || artifactStat?.isSymbolicLink?.() || !Buffer.isBuffer(bytes) || bytes.length !== artifact.bytes || sha(bytes) !== artifact.sha256) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
    let payload;
    try { payload = validatePresealArtifactPayload(artifact.path, bytes); } catch { return "INCOMPLETE_TERMINAL_SEAL_REJECTED"; }
    parsed.set(artifact.path, payload.value);
  }
  const indexArtifact = seal.terminal_seal.preseal_artifacts.at(-1);
  const indexValue = parsed.get(indexArtifact.path);
  const indexedArtifacts = seal.terminal_seal.preseal_artifacts.slice(0, -1).map(({ order, label, ...row }) => row);
  if (indexValue?.schema !== "donggrol.p1_9500_step01_artifact_index.v1" || indexValue?.candidate_id !== CANDIDATE_ID || indexValue?.attempt_id !== seal.attempt_id || stableStringify(indexValue?.artifacts) !== stableStringify(indexedArtifacts) || indexValue?.artifact_projection_sha256 !== shaStable(indexedArtifacts)) return "INCOMPLETE_TERMINAL_SEAL_REJECTED";
  return null;
}

function terminalConsumerContractSelfTest() {
  const virtualRoot = path.resolve("Z:\\p1-9500-step01-terminal-consumer-self-test");
  const terminalPath = path.join(virtualRoot, "terminal-seal.json");
  const attemptId = "consumer-self-test-attempt";
  const preterminalPath = path.join(virtualRoot, "preterminal-result.json");
  const preterminalBytes = jsonBuffer({ schema: "consumer.preterminal.v1", status: "committed-preterminal", attempt_id: attemptId });
  const rawPngPath = path.join(virtualRoot, "long-route-output", "safe", "final.png");
  const rawPngBytes = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0x01,0x02,0x03,0x04]);
  const indexedArtifacts = [
    { path: preterminalPath, bytes: preterminalBytes.length, sha256: sha(preterminalBytes) },
    { path: rawPngPath, bytes: rawPngBytes.length, sha256: sha(rawPngBytes) },
  ];
  const artifactIndexPath = path.join(virtualRoot, "artifact-index.json");
  const artifactIndexBytes = jsonBuffer({ schema: "donggrol.p1_9500_step01_artifact_index.v1", candidate_id: CANDIDATE_ID, attempt_id: attemptId, artifacts: indexedArtifacts, artifact_projection_sha256: shaStable(indexedArtifacts) });
  const presealArtifacts = [
    { order: 1, label: "preseal-artifact-001", ...indexedArtifacts[0] },
    { order: 2, label: "preseal-artifact-002", ...indexedArtifacts[1] },
    { order: 3, label: "artifact-index", path: artifactIndexPath, bytes: artifactIndexBytes.length, sha256: sha(artifactIndexBytes) },
  ];
  const seal = {
    schema: "donggrol.p1_9500_step01_terminal_seal.v1", candidate_id: CANDIDATE_ID, approval: APPROVAL, status: "terminal-verified", attempt_id: attemptId,
    sealed_at_utc: "2026-08-24T00:00:00.000Z", launcher_source_sha256: "1".repeat(64), preterminal_result_sha256: sha(preterminalBytes), artifact_index_sha256: sha(artifactIndexBytes), recovery_authority: virtualRoot,
    e_drive_free_before_bytes: 1000, e_drive_free_after_bytes: 900, observed_consumed_bytes: 100, canonical_terminal_artifact_count: 1,
    quality_state: "QUALITY_HOLD", proof_state: "UNPROVEN", claim_9500: false, backup_started: true, mutation_started: true,
    product_writes: 0, p2_p4_writes: 0, tts_generation: 0, external_mutations: 0,
    terminal_seal: { canonical: true, written_last: true, path: terminalPath, write_order: 4, preseal_artifacts: presealArtifacts, consumer_acceptance_requires_supervisor_exit_zero: true, incomplete_or_partial_seal_rejected: true, seal_file_presence_alone_is_authority: false, post_point_of_no_return_failure_outcome: "UNKNOWN_OR_INVALID" },
  };
  const files = new Map([[preterminalPath, preterminalBytes], [rawPngPath, rawPngBytes], [artifactIndexPath, artifactIndexBytes], [terminalPath, jsonBuffer(seal)]]);
  const supervisor = { exit_code: 0, post_point_of_no_return_failure_observed: false, attempt_id: attemptId, terminal_path: terminalPath };
  const readArtifact = (target) => { if (!files.has(target)) throw new Error("fixture_missing"); return Buffer.from(files.get(target)); };
  const regularLstat = (target) => { if (!files.has(target)) throw new Error("fixture_missing"); return { isFile: () => true, isSymbolicLink: () => false }; };
  if (terminalAuthorityConsumerReason(seal, supervisor, readArtifact, regularLstat) !== null) throw new Error("terminal_consumer_valid_fixture_rejected");
  const tamperedRawFiles = new Map(files); tamperedRawFiles.set(rawPngPath, Buffer.concat([rawPngBytes, Buffer.from([0x00])]));
  const tamperedRawRead = (target) => { if (!tamperedRawFiles.has(target)) throw new Error("fixture_missing"); return Buffer.from(tamperedRawFiles.get(target)); };
  if (terminalAuthorityConsumerReason(seal, supervisor, tamperedRawRead, regularLstat) !== "INCOMPLETE_TERMINAL_SEAL_REJECTED") throw new Error("terminal_consumer_raw_artifact_drift_accepted");
  if (terminalAuthorityConsumerReason(seal, supervisor, readArtifact, (target) => target === rawPngPath ? { isFile: () => true, isSymbolicLink: () => true } : regularLstat(target)) !== "INCOMPLETE_TERMINAL_SEAL_REJECTED") throw new Error("terminal_consumer_raw_artifact_symlink_accepted");
  const unlatchedMutationSeal = structuredClone(seal);
  unlatchedMutationSeal.mutation_started = false;
  if (canonicalTerminalSealStructureReason(unlatchedMutationSeal, { terminalPath }) !== "MUTATION_LIFECYCLE_NOT_STARTED") throw new Error("terminal_consumer_unlatched_mutation_fixture_not_diagnosed");
  const negatives = [
    (value) => { value.mutation_started = false; },
    (value) => { delete value.canonical_terminal_artifact_count; },
    (value) => { value.terminal_seal.write_order = 3; },
    (value) => { value.preterminal_result_sha256 = "0".repeat(64); },
    (value) => { value.terminal_seal.preseal_artifacts[1].path = value.terminal_seal.preseal_artifacts[0].path; },
  ];
  for (const mutate of negatives) {
    const value = structuredClone(seal); mutate(value);
    const negativeFiles = new Map(files); negativeFiles.set(terminalPath, jsonBuffer(value));
    const negativeRead = (target) => { if (!negativeFiles.has(target)) throw new Error("fixture_missing"); return Buffer.from(negativeFiles.get(target)); };
    const negativeLstat = (target) => { if (!negativeFiles.has(target)) throw new Error("fixture_missing"); return { isFile: () => true, isSymbolicLink: () => false }; };
    if (terminalAuthorityConsumerReason(value, supervisor, negativeRead, negativeLstat) !== "INCOMPLETE_TERMINAL_SEAL_REJECTED") throw new Error("terminal_consumer_incomplete_fixture_accepted");
  }
  const missingFiles = new Map(files); missingFiles.delete(terminalPath);
  const missingRead = (target) => { if (!missingFiles.has(target)) throw new Error("fixture_missing"); return Buffer.from(missingFiles.get(target)); };
  const missingLstat = (target) => { if (!missingFiles.has(target)) throw new Error("fixture_missing"); return { isFile: () => true, isSymbolicLink: () => false }; };
  const partialFiles = new Map(files); partialFiles.set(terminalPath, Buffer.from("{", "utf8"));
  const partialRead = (target) => { if (!partialFiles.has(target)) throw new Error("fixture_missing"); return Buffer.from(partialFiles.get(target)); };
  const partialLstat = (target) => { if (!partialFiles.has(target)) throw new Error("fixture_missing"); return { isFile: () => true, isSymbolicLink: () => false }; };
  const mismatchedSeal = structuredClone(seal); mismatchedSeal.sealed_at_utc = "2026-08-24T00:00:01.000Z";
  const additionalReasons = [
    terminalAuthorityConsumerReason(seal, supervisor, missingRead, missingLstat),
    terminalAuthorityConsumerReason(seal, supervisor, partialRead, partialLstat),
    terminalAuthorityConsumerReason(mismatchedSeal, supervisor, readArtifact, regularLstat),
    terminalAuthorityConsumerReason(seal, supervisor, readArtifact, (target) => target === terminalPath ? { isFile: () => true, isSymbolicLink: () => true } : regularLstat(target)),
  ];
  if (additionalReasons.some((reason) => reason !== "INCOMPLETE_TERMINAL_SEAL_REJECTED")) throw new Error("terminal_consumer_terminal_artifact_fixture_accepted");
  const rejectionCount = negatives.length + additionalReasons.length + 2;
  return { status: "self-test-passed", writes_performed: false, valid_fixture_accepted: true, incomplete_fixture_count: rejectionCount, incomplete_fixture_rejections: rejectionCount, missing_terminal_rejected: true, partial_terminal_rejected: true, mismatched_terminal_rejected: true, symlink_terminal_rejected: true, duplicate_preseal_path_rejected: true, raw_artifact_drift_rejected: true, raw_artifact_symlink_rejected: true, unlatched_mutation_rejected: true };
}

function postPointOfNoReturnFailureSelfTests() {
  const modes = [
    ["canonical-write-failure", "injected_canonical_write_failure"],
    ["canonical-readback-failure", "canonical_terminal_seal_readback_mismatch"],
    ["terminal-consumer-failure", "canonical_terminal_seal_consumer_rejected:INCOMPLETE_TERMINAL_SEAL_REJECTED"],
  ];
  return modes.map(([mode, expectedError]) => {
    const virtualRoot = path.resolve(`Z:\\p1-9500-step01-${mode}`);
    const attemptId = `ponr-${mode}`;
    const terminalPath = path.join(virtualRoot, "terminal-seal.json");
    const preterminalPath = path.join(virtualRoot, "preterminal-result.json");
    const preterminalBytes = jsonBuffer({ schema: "ponr.preterminal.v1", status: "committed-preterminal", attempt_id: attemptId });
    const indexedArtifacts = [{ path: preterminalPath, bytes: preterminalBytes.length, sha256: sha(preterminalBytes) }];
    const artifactIndexPath = path.join(virtualRoot, "artifact-index.json");
    const artifactIndexBytes = jsonBuffer({ schema: "donggrol.p1_9500_step01_artifact_index.v1", candidate_id: CANDIDATE_ID, attempt_id: attemptId, artifacts: indexedArtifacts, artifact_projection_sha256: shaStable(indexedArtifacts) });
    const presealArtifacts = [
      { order: 1, label: "preseal-artifact-001", ...indexedArtifacts[0] },
      { order: 2, label: "artifact-index", path: artifactIndexPath, bytes: artifactIndexBytes.length, sha256: sha(artifactIndexBytes) },
    ];
    const seal = {
      schema: "donggrol.p1_9500_step01_terminal_seal.v1", candidate_id: CANDIDATE_ID, approval: APPROVAL, status: "terminal-verified", attempt_id: attemptId,
      sealed_at_utc: "2026-08-24T00:00:00.000Z", launcher_source_sha256: launcherSourceSha256, preterminal_result_sha256: sha(preterminalBytes), artifact_index_sha256: sha(artifactIndexBytes), recovery_authority: virtualRoot,
      e_drive_free_before_bytes: 1000, e_drive_free_after_bytes: 900, observed_consumed_bytes: 100, canonical_terminal_artifact_count: 1,
      quality_state: "QUALITY_HOLD", proof_state: "UNPROVEN", claim_9500: false, backup_started: true, mutation_started: true,
      product_writes: 0, p2_p4_writes: 0, tts_generation: 0, external_mutations: 0,
      terminal_seal: { canonical: true, written_last: true, path: terminalPath, write_order: 3, preseal_artifacts: presealArtifacts, consumer_acceptance_requires_supervisor_exit_zero: true, incomplete_or_partial_seal_rejected: true, seal_file_presence_alone_is_authority: false, post_point_of_no_return_failure_outcome: "UNKNOWN_OR_INVALID" },
    };
    const files = new Map([[preterminalPath, preterminalBytes], [artifactIndexPath, artifactIndexBytes]]);
    const lifecycle = terminalLifecycle();
    lifecycle.backup_started = true;
    lifecycle.mutation_started = true;
    let canonicalWriteCalls = 0;
    let actualError = null;
    try {
      finalizeTerminalSeal({
        presealArtifacts,
        terminalPath,
        lifecycle,
        terminalExists: () => false,
        readArtifact: (target) => { if (!files.has(target)) throw new Error("virtual_artifact_missing"); return Buffer.from(files.get(target)); },
        lstatArtifact: (target) => {
          if (!files.has(target)) throw new Error("virtual_artifact_missing");
          return { isFile: () => true, isSymbolicLink: () => mode === "terminal-consumer-failure" && target === terminalPath };
        },
        finalPresealGate: () => {},
        buildTerminalSeal: () => structuredClone(seal),
        writeCanonical: (target, bytes) => {
          canonicalWriteCalls += 1;
          if (mode === "canonical-write-failure") throw new Error("injected_canonical_write_failure");
          files.set(target, Buffer.from(bytes));
          lifecycle.terminal_seal_write_completed = true;
          return mode === "canonical-readback-failure" ? Buffer.from("{}\n", "utf8") : Buffer.from(bytes);
        },
      });
    } catch (error) {
      actualError = error instanceof Error ? error.message : String(error);
    }
    let barrierError = null;
    try { assertFilesystemWriteBarrier(`injected-after-${mode}`, lifecycle); } catch (error) { barrierError = error instanceof Error ? error.message : String(error); }
    if (actualError !== expectedError || canonicalWriteCalls !== 1 || lifecycle.point_of_no_return !== true || lifecycle.terminal_outcome !== "UNKNOWN_OR_INVALID"
      || lifecycle.terminal_authority_valid !== false || lifecycle.terminal_state_transitions !== 0 || lifecycle.writes_after_point_of_no_return !== 0
      || lifecycle.blocked_write_attempts_after_point_of_no_return !== 1 || barrierError !== `post_point_of_no_return_write_blocked:injected-after-${mode}`) {
      throw new Error(`post_ponr_failure_fixture_invalid:${mode}:${actualError}:${barrierError}`);
    }
    return { mode, status: "self-test-passed", injected_error: actualError, canonical_write_calls: canonicalWriteCalls, actual_filesystem_writes: 0, writes_after_point_of_no_return: 0, blocked_write_attempts_after_point_of_no_return: 1, terminal_outcome: lifecycle.terminal_outcome, terminal_authority_valid: false };
  });
}

function runFinalPresealFailureSelfTest() {
  const virtualRoot = path.resolve("Z:\\p1-9500-step01-final-preseal-self-test");
  const terminalPath = path.join(virtualRoot, "terminal-seal.json");
  const values = [
    { schema: "self-test.preseal.v1", status: "committed-preterminal", attempt_id: "self-test" },
    { schema: "self-test.index.v1", status: "committed-preterminal", attempt_id: "self-test" },
  ];
  const artifacts = values.map((value, index) => {
    const bytes = jsonBuffer(value);
    return { order: index + 1, label: `preseal-${index + 1}`, path: path.join(virtualRoot, `preseal-${index + 1}.json`), bytes: bytes.length, sha256: sha(bytes), value: bytes };
  });
  const lifecycle = terminalLifecycle();
  let filesystemWriteCalls = 0;
  let injectedError = null;
  try {
    finalizeTerminalSeal({
      presealArtifacts: artifacts.map(({ value, ...row }) => row),
      terminalPath,
      lifecycle,
      readArtifact: (target) => Buffer.from(artifacts.find((row) => row.path === target).value),
      terminalExists: () => false,
      finalPresealGate: () => { throw new Error("injected_final_preseal_failure"); },
      buildTerminalSeal: () => ({ schema: "must-not-build", status: "terminal-verified" }),
      writeCanonical: () => { filesystemWriteCalls += 1; throw new Error("must_not_write"); },
    });
  } catch (error) {
    injectedError = error instanceof Error ? error.message : String(error);
  }
  const terminalArtifacts = lifecycle.terminal_seal_write_started ? 1 : 0;
  const terminalConsumerFixture = terminalConsumerContractSelfTest();
  const postPonrFailureFixtures = postPointOfNoReturnFailureSelfTests();
  const incompleteSealConsumerReason = terminalAuthorityConsumerReason({ status: "terminal-verified", terminal_seal: { canonical: true, written_last: true, preseal_artifacts: [] } }, { exit_code: 1, post_point_of_no_return_failure_observed: true }, () => { throw new Error("must_not_read"); });
  if (injectedError !== "injected_final_preseal_failure"
    || lifecycle.terminal_builder_calls !== 0
    || terminalArtifacts !== 0
    || lifecycle.terminal_state_transitions !== 0
    || filesystemWriteCalls !== 0
    || lifecycle.point_of_no_return
    || lifecycle.terminal_outcome !== "NOT_STARTED"
    || lifecycle.terminal_authority_valid !== false
    || incompleteSealConsumerReason !== "INCOMPLETE_TERMINAL_SEAL_REJECTED"
    || terminalConsumerFixture.status !== "self-test-passed"
    || terminalConsumerFixture.valid_fixture_accepted !== true
    || terminalConsumerFixture.incomplete_fixture_rejections !== 10
    || postPonrFailureFixtures.length !== 3
    || postPonrFailureFixtures.some((row) => row.status !== "self-test-passed" || row.actual_filesystem_writes !== 0 || row.writes_after_point_of_no_return !== 0 || row.terminal_authority_valid !== false)) {
    throw new Error(`final_preseal_negative_self_test_failed:${injectedError}`);
  }
  return {
    schema: "donggrol.p1_9500_step01_terminal_seal_negative_self_test.v1",
    mode: "self-test-final-preseal-failure",
    status: "self-test-passed",
    scenario: "injected-final-preseal-failure",
    writes_performed: false,
    filesystem_write_calls: filesystemWriteCalls,
    terminal_builder_calls: lifecycle.terminal_builder_calls,
    terminal_artifacts: terminalArtifacts,
    terminal_state_transitions: lifecycle.terminal_state_transitions,
    point_of_no_return: lifecycle.point_of_no_return,
    terminal_outcome: lifecycle.terminal_outcome,
    terminal_authority_valid: lifecycle.terminal_authority_valid,
    incomplete_seal_consumer_reason: incompleteSealConsumerReason,
    terminal_consumer_fixture: terminalConsumerFixture,
    post_point_of_no_return_failure_fixtures: postPonrFailureFixtures,
  };
}

function backupTargetPath(backupDir, relative) {
  const root = path.resolve(backupDir, "preimages");
  const target = path.resolve(root, ...normalizeRel(relative).split("/"));
  if (!target.toLowerCase().startsWith(`${root.toLowerCase()}${path.sep}`)) throw new Error(`backup_path_escape:${relative}`);
  return target;
}

function canonicalNativePath(value) {
  return path.resolve(value).replace(/^\\\\\?\\/u, "").replaceAll("/", "\\").toLowerCase();
}

function windowsReparsePoint(absolute, run = spawnSync) {
  if (process.platform !== "win32") return false;
  const resolved = path.resolve(absolute);
  if (/["%\r\n]/u.test(resolved)) throw new Error(`recovery_reparse_probe_path_not_cmd_safe:${resolved}`);
  const command = `for %I in ("${resolved}") do @echo %~aI`;
  const result = run("cmd.exe", ["/d", "/s", "/c", command], {
    encoding: "utf8",
    windowsHide: true,
    windowsVerbatimArguments: true,
    maxBuffer: 1024 * 1024,
  });
  if (result.error) throw new Error(`recovery_reparse_probe_spawn_failed:${absolute}:${result.error.message}`);
  if (result.signal !== null || result.status !== 0 || String(result.stderr ?? "").length !== 0) {
    throw new Error(`recovery_reparse_probe_failed:${absolute}:${result.status}:${result.signal ?? "no-signal"}`);
  }
  const lines = String(result.stdout ?? "").split(/\r?\n/u).map((line) => line.trim().toLowerCase()).filter(Boolean);
  const attributeOrder = "drahscoilte";
  if (lines.length !== 1 || lines[0].length !== attributeOrder.length || [...lines[0]].some((value, index) => value !== "-" && value !== attributeOrder[index])) {
    throw new Error(`recovery_reparse_probe_output_invalid:${absolute}:${sha(Buffer.from(String(result.stdout ?? ""), "utf8"))}`);
  }
  return lines[0][attributeOrder.indexOf("l")] === "l";
}

function windowsReparseProbeSelfTest() {
  if (process.platform !== "win32") throw new Error(`windows_reparse_probe_requires_win32:${process.platform}`);
  const regularFile = resolveRepoPath(OPS_MJS_PATH);
  const regularDirectory = resolveRepoPath("scripts");
  const fileStat = fs.lstatSync(regularFile);
  const directoryStat = fs.lstatSync(regularDirectory);
  const nativeRealpath = fs.realpathSync.native ?? fs.realpathSync;
  if (!fileStat.isFile() || fileStat.isSymbolicLink() || !directoryStat.isDirectory() || directoryStat.isSymbolicLink()
    || canonicalNativePath(nativeRealpath(regularFile)) !== canonicalNativePath(regularFile)
    || canonicalNativePath(nativeRealpath(regularDirectory)) !== canonicalNativePath(regularDirectory)) {
    throw new Error("windows_reparse_probe_actual_fixture_precondition_invalid");
  }
  const actualFileReparse = windowsReparsePoint(regularFile);
  const actualDirectoryReparse = windowsReparsePoint(regularDirectory);
  const injectedReparse = windowsReparsePoint(regularFile, () => ({ error: undefined, signal: null, status: 0, stdout: "--a-----l--\r\n", stderr: "" }));
  let unexpectedFailure = null;
  try {
    windowsReparsePoint(regularFile, () => ({ error: undefined, signal: null, status: 5, stdout: "", stderr: "" }));
  } catch (error) {
    unexpectedFailure = error instanceof Error ? error.message : String(error);
  }
  if (actualFileReparse !== false || actualDirectoryReparse !== false || injectedReparse !== true || !String(unexpectedFailure).startsWith("recovery_reparse_probe_failed:")) {
    throw new Error(`windows_reparse_probe_self_test_failed:${actualFileReparse}:${actualDirectoryReparse}:${injectedReparse}:${unexpectedFailure}`);
  }
  return {
    fixture: "locale-independent-windows-reparse-subprocess",
    status: "self-test-passed",
    writes_performed: false,
    subprocess: "cmd.exe /d /s /c for %I in (quoted-exact-path) do @echo %~aI",
    human_readable_fsutil_output_parsed: false,
    actual_regular_file: { lstat_regular: true, symlink: false, realpath_identity: true, reparse_point: actualFileReparse },
    actual_regular_directory: { lstat_directory: true, symlink: false, realpath_identity: true, reparse_point: actualDirectoryReparse },
    injected_reparse_detected: injectedReparse,
    unexpected_subprocess_failure_rejected: true,
  };
}

function recoveryIo(overrides = {}) {
  return {
    lstat: (absolute) => fs.lstatSync(absolute),
    realpath: (absolute) => (fs.realpathSync.native ?? fs.realpathSync)(absolute),
    read: (absolute) => fs.readFileSync(absolute),
    reparse: windowsReparsePoint,
    ...overrides,
  };
}

function verifyRecoveryRoot(backupDir, overrides = {}) {
  const io = recoveryIo(overrides);
  const authorityPath = path.resolve(io.backupAuthorityRoot ?? BACKUP_ROOT);
  const attemptPath = path.resolve(backupDir);
  const preimagesPath = path.resolve(attemptPath, "preimages");
  for (const [label, absolute] of [["authority", authorityPath], ["attempt", attemptPath], ["preimages", preimagesPath]]) {
    const stat = io.lstat(absolute);
    if (!stat.isDirectory() || stat.isSymbolicLink() || io.reparse(absolute)) throw new Error(`recovery_${label}_not_independent_directory:${absolute}`);
    const nativeRealpath = io.realpath(absolute);
    if (canonicalNativePath(nativeRealpath) !== canonicalNativePath(absolute)) throw new Error(`recovery_${label}_realpath_identity_mismatch:${absolute}:${nativeRealpath}`);
  }
  const authorityRealpath = io.realpath(authorityPath);
  const attemptRealpath = io.realpath(attemptPath);
  const preimagesRealpath = io.realpath(preimagesPath);
  if (canonicalNativePath(path.dirname(attemptRealpath)) !== canonicalNativePath(authorityRealpath)) throw new Error(`recovery_attempt_not_direct_child:${attemptRealpath}`);
  if (canonicalNativePath(path.dirname(preimagesRealpath)) !== canonicalNativePath(attemptRealpath)) throw new Error(`recovery_preimages_not_direct_child:${preimagesRealpath}`);
  return { io, authority_path: authorityPath, authority_realpath: authorityRealpath, attempt_path: attemptPath, attempt_realpath: attemptRealpath, preimages_path: preimagesPath, preimages_realpath: preimagesRealpath };
}

function verifyRecoveryCopy(row, backupDir, rootContext = null, overrides = {}) {
  const context = rootContext ?? verifyRecoveryRoot(backupDir, overrides);
  const expectedBackupPath = backupTargetPath(backupDir, row.path);
  if (typeof row.backup_path !== "string" || row.backup_path !== expectedBackupPath) throw new Error(`recovery_backup_target_path_mismatch:${row.path}`);
  const stat = context.io.lstat(expectedBackupPath);
  if (!stat.isFile() || stat.isSymbolicLink() || context.io.reparse(expectedBackupPath)) throw new Error(`recovery_copy_not_independent_regular_file:${row.path}`);
  const nativeRealpath = context.io.realpath(expectedBackupPath);
  const canonicalExpected = canonicalNativePath(expectedBackupPath);
  const canonicalReal = canonicalNativePath(nativeRealpath);
  const canonicalPreimages = canonicalNativePath(context.preimages_realpath);
  if (canonicalReal !== canonicalExpected || !canonicalReal.startsWith(`${canonicalPreimages}${path.sep.toLowerCase()}`)) throw new Error(`recovery_copy_realpath_or_containment_mismatch:${row.path}:${nativeRealpath}`);
  const bytes = context.io.read(expectedBackupPath);
  if (!Buffer.isBuffer(bytes) || bytes.length !== row.bytes || sha(bytes) !== row.sha256) throw new Error(`recovery_copy_readback_mismatch:${row.path}`);
  return { path: row.path, backup_path: expectedBackupPath, realpath: nativeRealpath, bytes: row.bytes, sha256: row.sha256, regular_file: true, symlink: false, reparse_point: false, contained_in_attempt_preimages: true };
}

function recoveryVerification(stage, rows) {
  return { stage, files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), row_projection_sha256: shaStable(rows), rows };
}

function verifyRecoveryCopies(copied, backupDir, stage, overrides = {}) {
  if (copied.some((row) => row.verification_state !== "verified")) throw new Error(`recovery_copy_pending_at_${stage}`);
  const context = verifyRecoveryRoot(backupDir, overrides);
  return recoveryVerification(stage, copied.map((row) => verifyRecoveryCopy(row, backupDir, context, overrides)));
}

function backupSourceProjectionRows(copied) {
  return copied.map(({ backup_path, verification_state, ...row }) => row);
}

function pendingRecoveryCopyRow(row, target) {
  return { ...row, backup_path: target, verification_state: "pending" };
}

function markRecoveryCopyVerified(row) {
  if (row.verification_state !== "pending") throw new Error(`recovery_copy_state_transition_invalid:${row.path}:${row.verification_state}`);
  row.verification_state = "verified";
  return row;
}

function recoveryMaterializationSummary(copied) {
  const invalid = copied.find((row) => !["pending", "verified"].includes(row.verification_state) || typeof row.backup_path !== "string");
  if (invalid) throw new Error(`recovery_materialization_state_invalid:${invalid.path}:${invalid.verification_state}`);
  return {
    materialized_files: copied.length,
    materialized_bytes: copied.reduce((sum, row) => sum + row.bytes, 0),
    pending_verification_files: copied.filter((row) => row.verification_state === "pending").length,
    verified_files: copied.filter((row) => row.verification_state === "verified").length,
    materialized_rows: copied.map((row) => ({ ...row })),
  };
}

function recoveryMaterializationSelfTest() {
  const row = pendingRecoveryCopyRow({ path: "package.json", bytes: 7, sha256: sha(Buffer.from("fixture", "utf8")) }, "E:\\fixed-attempt\\preimages\\package.json");
  const pending = recoveryMaterializationSummary([row]);
  markRecoveryCopyVerified(row);
  const verified = recoveryMaterializationSummary([row]);
  if (pending.materialized_files !== 1 || pending.pending_verification_files !== 1 || pending.verified_files !== 0
    || pending.materialized_rows[0].verification_state !== "pending" || pending.materialized_rows[0].backup_path !== row.backup_path
    || verified.materialized_files !== 1 || verified.pending_verification_files !== 0 || verified.verified_files !== 1
    || verified.materialized_rows[0].verification_state !== "verified") {
    throw new Error("recovery_materialization_self_test_failed");
  }
  return {
    fixture: "recovery-copy-materialized-before-verification",
    status: "self-test-passed",
    writes_performed: false,
    pending_failure_manifest_includes_materialized_path: true,
    pending_before_verified_transition: true,
    pending_snapshot: pending,
    verified_snapshot: verified,
  };
}

function recoveryCopyVerifierSelfTest() {
  const backupDir = path.resolve("Z:\\p1-9500-step01-recovery-copy-self-test", "attempt-0001");
  const preimages = path.join(backupDir, "preimages");
  const sourcePath = "package.json";
  const target = backupTargetPath(backupDir, sourcePath);
  const payload = Buffer.from("same-byte-recovery-copy-fixture", "utf8");
  const baseRow = { path: sourcePath, bytes: payload.length, sha256: sha(payload), backup_path: target };
  const directoryStat = { isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false };
  const fileStat = { isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false };
  const symlinkStat = { isDirectory: () => false, isFile: () => false, isSymbolicLink: () => true };
  const makeIo = ({ symlink = false, reparse = false, redirected = false, preimagesReparse = false } = {}) => ({
    backupAuthorityRoot: path.dirname(backupDir),
    lstat: (absolute) => canonicalNativePath(absolute) === canonicalNativePath(target) ? (symlink ? symlinkStat : fileStat) : directoryStat,
    realpath: (absolute) => redirected && canonicalNativePath(absolute) === canonicalNativePath(target) ? "G:\\Donggri_DevDrive\\repos\\DonggrolGameBook\\package.json" : absolute,
    read: () => payload,
    reparse: (absolute) => (reparse && canonicalNativePath(absolute) === canonicalNativePath(target)) || (preimagesReparse && canonicalNativePath(absolute) === canonicalNativePath(preimages)),
  });
  const accepted = verifyRecoveryCopy(baseRow, backupDir, null, makeIo());
  const rejected = [];
  const expectReject = (label, expectedPrefix, row, io) => {
    let actual = null;
    try { verifyRecoveryCopy(row, backupDir, null, io); } catch (error) { actual = error instanceof Error ? error.message : String(error); }
    if (typeof actual !== "string" || !actual.startsWith(expectedPrefix)) throw new Error(`recovery_copy_negative_fixture_failed:${label}:${actual}`);
    rejected.push({ label, expected_prefix: expectedPrefix, actual, pass: true });
  };
  expectReject("backup-path-mismatch", "recovery_backup_target_path_mismatch:", { ...baseRow, backup_path: `${target}.wrong` }, makeIo());
  expectReject("same-byte-symlink", "recovery_copy_not_independent_regular_file:", baseRow, makeIo({ symlink: true }));
  expectReject("same-byte-reparse", "recovery_copy_not_independent_regular_file:", baseRow, makeIo({ reparse: true }));
  expectReject("same-byte-realpath-redirect", "recovery_copy_realpath_or_containment_mismatch:", baseRow, makeIo({ redirected: true }));
  expectReject("preimages-reparse", "recovery_preimages_not_independent_directory:", baseRow, makeIo({ preimagesReparse: true }));
  if (accepted.regular_file !== true || accepted.symlink !== false || accepted.reparse_point !== false || accepted.contained_in_attempt_preimages !== true || rejected.length !== 5) throw new Error("recovery_copy_self_test_contract_invalid");
  return { fixture: "recovery-copy-independent-path", status: "self-test-passed", writes_performed: false, accepted_regular_file: true, negative_fixtures: rejected, negative_fixture_count: rejected.length };
}

function copyPreimages(plan, backupDir, copied = [], backupState = { recovery_root_verified: false }) {
  let rootContext = null;
  const verified = [];
  for (const row of plan.backupRows) {
    const current = fileRow(row.path);
    if (current.bytes !== row.bytes || current.sha256 !== row.sha256) throw new Error(`source_drift_before_backup:${row.path}`);
    const target = backupTargetPath(backupDir, row.path);
    assertFilesystemWriteBarrier(`backup-mkdir:${target}`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (fs.existsSync(target)) throw new Error(`backup_collision:${target}`);
    assertFilesystemWriteBarrier(`backup-copy:${target}`);
    fs.copyFileSync(resolveRepoPath(row.path), target, fs.constants.COPYFILE_EXCL);
    const copiedRow = pendingRecoveryCopyRow(row, target);
    copied.push(copiedRow);
    if (rootContext === null) {
      rootContext = verifyRecoveryRoot(backupDir);
      backupState.recovery_root_verified = true;
    }
    verified.push(verifyRecoveryCopy(copiedRow, backupDir, rootContext));
    markRecoveryCopyVerified(copiedRow);
  }
  return recoveryVerification("install", verified);
}

function isAllowedPath(relative, allowed) {
  const normalized = normalizeRel(relative).toLowerCase();
  return allowed.some((candidate) => {
    const base = normalizeRel(candidate).toLowerCase();
    return normalized === base || normalized.startsWith(`${base}/`);
  });
}

function normalizedSurfaceRow(row, normalizedDirectoryMtimePaths) {
  if (row.kind !== "directory" || !normalizedDirectoryMtimePaths.has(row.path)) return row;
  return { ...row, mtime_ns: "CONTENT_GUARD_TRANSIENT_DIRECTORY_MTIME_NORMALIZED" };
}

function surfaceFromRows(rows, normalizedDirectoryMtimePaths = []) {
  const normalizedPaths = new Set(normalizedDirectoryMtimePaths.map(normalizeRel));
  const normalizedRows = rows.map((row) => normalizedSurfaceRow(row, normalizedPaths));
  return {
    files: normalizedRows.length,
    projection_sha256: shaStable(normalizedRows),
    rows: new Map(normalizedRows.map((row) => [row.path, row])),
  };
}

function repoSurface(excluded = [], options = {}) {
  const rows = [];
  const normalizedDirectoryMtimePaths = new Set((options.normalized_directory_mtime_paths ?? []).map(normalizeRel));
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (directory === ROOT && entry.name === ".git") continue;
      const absolute = path.join(directory, entry.name);
      const relative = rel(absolute);
      if (isAllowedPath(relative, excluded)) continue;
      const stat = fs.lstatSync(absolute, { bigint: true });
      if (entry.isDirectory()) {
        rows.push(normalizedSurfaceRow({ path: relative, kind: "directory", mtime_ns: stat.mtimeNs.toString() }, normalizedDirectoryMtimePaths));
        visit(absolute);
      } else if (entry.isSymbolicLink()) {
        const linkTarget = fs.readlinkSync(absolute);
        rows.push({ path: relative, kind: "symlink", bytes: Number(stat.size), mtime_ns: stat.mtimeNs.toString(), link_target: linkTarget, link_target_sha256: sha(Buffer.from(linkTarget, "utf8")) });
      } else if (entry.isFile()) {
        const bytes = fs.readFileSync(absolute);
        rows.push({ path: relative, kind: "file", bytes: bytes.length, mtime_ns: stat.mtimeNs.toString(), sha256: sha(bytes) });
      } else {
        throw new Error(`repo_surface_unsupported_entry:${relative}`);
      }
    }
  };
  visit(ROOT);
  return { files: rows.length, projection_sha256: shaStable(rows), rows: new Map(rows.map((row) => [row.path, row])) };
}

function contentGuardRepoSurface() {
  return repoSurface(GUARD_ALLOWED_WRITES, { normalized_directory_mtime_paths: GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS });
}

function contentGuardTransientDirectoryMtimeSelfTest() {
  const baseRows = [
    { path: "apps/part1", kind: "directory", mtime_ns: "1" },
    { path: "apps/part1/src/App.tsx", kind: "file", bytes: 3, mtime_ns: "1", sha256: "a".repeat(64) },
    { path: "node_modules/.vite-temp", kind: "directory", mtime_ns: "1" },
    { path: "output/part1-long-route/safe/final.png", kind: "file", bytes: 100, mtime_ns: "1", sha256: "d".repeat(64) },
  ];
  const mtimeOnlyRows = structuredClone(baseRows);
  mtimeOnlyRows[0].mtime_ns = "2";
  mtimeOnlyRows[2].mtime_ns = "3";
  const before = surfaceFromRows(baseRows, GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS);
  const afterMtimeOnly = surfaceFromRows(mtimeOnlyRows, GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS);
  assertSameSurface(before, afterMtimeOnly, "transient_directory_mtime_fixture_rejected");
  const rejected = [];
  const expectRejected = (id, mutate) => {
    const rows = structuredClone(mtimeOnlyRows);
    mutate(rows);
    let reason = null;
    try { assertSameSurface(before, surfaceFromRows(rows, GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS), `transient_directory_mtime_negative_${id}`); } catch (error) { reason = error instanceof Error ? error.message : String(error); }
    if (!reason?.startsWith(`transient_directory_mtime_negative_${id}:`)) throw new Error(`transient_directory_mtime_negative_fixture_failed:${id}:${reason}`);
    rejected.push({ id, reason, pass: true });
  };
  expectRejected("descendant-byte-change", (rows) => { rows[1].sha256 = "b".repeat(64); });
  expectRejected("descendant-mtime-change", (rows) => { rows[1].mtime_ns = "2"; });
  expectRejected("child-addition", (rows) => { rows.push({ path: "node_modules/.vite-temp/evil.mjs", kind: "file", bytes: 1, mtime_ns: "4", sha256: "c".repeat(64) }); });
  expectRejected("unlisted-directory-mtime", (rows) => { rows.push({ path: "apps", kind: "directory", mtime_ns: "2" }); });
  expectRejected("historical-long-route-byte-change", (rows) => { rows[3].sha256 = "e".repeat(64); });
  expectRejected("historical-long-route-mtime-change", (rows) => { rows[3].mtime_ns = "2"; });
  return {
    fixture: "content-guard-transient-directory-mtime-only",
    status: "self-test-passed",
    writes_performed: false,
    exact_normalized_paths: GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS,
    directory_mtime_only_accepted: true,
    negative_fixtures: rejected,
    negative_fixture_count: rejected.length,
  };
}

function gitCriticalSurface() {
  const dotGit = path.join(ROOT, ".git");
  const rows = [];
  const addFile = (absolute, relative) => {
    if (!fs.existsSync(absolute)) return;
    const stat = fs.lstatSync(absolute, { bigint: true });
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`git_critical_non_regular_file:${relative}`);
    const bytes = fs.readFileSync(absolute);
    rows.push({ path: normalizeRel(relative), kind: "file", bytes: bytes.length, mtime_ns: stat.mtimeNs.toString(), sha256: sha(bytes) });
  };
  const addTree = (absolute, relative) => {
    if (!fs.existsSync(absolute)) return;
    const stat = fs.lstatSync(absolute, { bigint: true });
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`git_critical_tree_invalid:${relative}`);
    rows.push({ path: normalizeRel(relative), kind: "directory", mtime_ns: stat.mtimeNs.toString() });
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const childAbsolute = path.join(absolute, entry.name);
      const childRelative = path.join(relative, entry.name);
      if (entry.isDirectory()) addTree(childAbsolute, childRelative);
      else if (entry.isFile() && !entry.isSymbolicLink()) addFile(childAbsolute, childRelative);
      else throw new Error(`git_critical_unsupported_entry:${normalizeRel(childRelative)}`);
    }
  };
  const dotGitStat = fs.lstatSync(dotGit);
  if (dotGitStat.isFile() && !dotGitStat.isSymbolicLink()) {
    addFile(dotGit, ".git");
  } else {
    if (!dotGitStat.isDirectory() || dotGitStat.isSymbolicLink()) throw new Error("git_metadata_root_invalid");
    for (const name of ["HEAD", "index", "packed-refs", "config", "commondir", "gitdir", "shallow", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "BISECT_LOG"]) addFile(path.join(dotGit, name), path.join(".git", name));
    addTree(path.join(dotGit, "refs"), path.join(".git", "refs"));
  }
  rows.sort((a, b) => a.path.localeCompare(b.path));
  return { entries: rows.length, projection_sha256: shaStable(rows), rows: new Map(rows.map((row) => [row.path, row])) };
}

function assertSameSurface(before, after, reason) {
  if (before.projection_sha256 === after.projection_sha256) return;
  const paths = new Set([...before.rows.keys(), ...after.rows.keys()]);
  const changed = [];
  for (const item of [...paths].sort()) {
    if (stableStringify(before.rows.get(item) ?? null) !== stableStringify(after.rows.get(item) ?? null)) changed.push(item);
    if (changed.length >= 100) break;
  }
  throw new Error(`${reason}:${before.projection_sha256}:${after.projection_sha256}:${changed.join(",")}`);
}

function gateRawCapture(name, args, result, execution = {}) {
  const stdoutBytes = Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout ?? "", "utf8");
  const stderrBytes = Buffer.isBuffer(result.stderr) ? result.stderr : Buffer.from(result.stderr ?? "", "utf8");
  return {
    schema: "donggrol.p1_9500_step01_gate_raw_capture.v1",
    name,
    command: args,
    started_at_utc: execution.started_at_utc ?? null,
    completed_at_utc: execution.completed_at_utc ?? null,
    environment_contract: execution.environment_contract ?? null,
    exit_code: result.status,
    signal: result.signal,
    spawn_error: result.error ? { name: result.error.name, message: result.error.message, code: result.error.code ?? null } : null,
    stdout: { encoding: "base64", bytes: stdoutBytes.length, sha256: sha(stdoutBytes), data: stdoutBytes.toString("base64") },
    stderr: { encoding: "base64", bytes: stderrBytes.length, sha256: sha(stderrBytes), data: stderrBytes.toString("base64") },
  };
}

function gateRawCaptureSelfTest() {
  const stdout = Buffer.from([0xff, 0x00, 0x7b, 0x6e, 0x6f, 0x74, 0x2d, 0x6a, 0x73, 0x6f, 0x6e, 0x7d]);
  const stderr = Buffer.from("deterministic-non-json-failure\r\n", "utf8");
  const raw = gateRawCapture("non-json-fixture", ["fixture.exe", "--fail"], { status: 19, signal: null, error: null, stdout, stderr });
  let jsonRejected = false;
  try { JSON.parse(stdout.toString("utf8").trim()); } catch { jsonRejected = true; }
  if (!jsonRejected || raw.exit_code !== 19 || raw.stdout.bytes !== stdout.length || raw.stdout.sha256 !== sha(stdout) || !Buffer.from(raw.stdout.data, "base64").equals(stdout) || raw.stderr.sha256 !== sha(stderr) || !Buffer.from(raw.stderr.data, "base64").equals(stderr)) {
    throw new Error("gate_raw_capture_non_json_self_test_failed");
  }
  return { fixture: "non-json-stdout-stderr-exit", status: "self-test-passed", writes_performed: false, exit_code: 19, stdout_sha256: raw.stdout.sha256, stderr_sha256: raw.stderr.sha256, raw_capture_sha256: shaStable(raw) };
}

function runGate(name, args, evidenceDir, artifacts, options = {}) {
  const startedAtUtc = new Date().toISOString();
  const result = spawnSync(args[0], args.slice(1), { cwd: ROOT, encoding: null, maxBuffer: 256 * 1024 * 1024, windowsHide: false, env: cleanChildEnv(options.child_env ?? {}) });
  const completedAtUtc = new Date().toISOString();
  const stdoutBytes = Buffer.isBuffer(result.stdout) ? result.stdout : Buffer.from(result.stdout ?? "", "utf8");
  const stderrBytes = Buffer.isBuffer(result.stderr) ? result.stderr : Buffer.from(result.stderr ?? "", "utf8");
  const raw = gateRawCapture(name, args, result, { started_at_utc: startedAtUtc, completed_at_utc: completedAtUtc, environment_contract: options.environment_contract ?? null });
  const rawPath = path.join(evidenceDir, `gate-${name}-raw.json`);
  writeNewVerified(rawPath, jsonBuffer(raw), artifacts);
  if (result.error) throw new Error(`gate_spawn_failed:${name}:${result.error.message}`);
  let auditorReport = null;
  if (name === "01-positive" || name === "02-negative") {
    try { auditorReport = JSON.parse(stdoutBytes.toString("utf8").trim()); } catch { throw new Error(`gate_auditor_report_invalid_json:${name}`); }
    if (auditorReport.preview !== false || auditorReport.status !== "pass" || auditorReport.writes_performed !== false || auditorReport.claim_evaluated !== false || auditorReport.claim_state !== "claim_not_evaluated" || auditorReport.quality_state !== "QUALITY_HOLD" || auditorReport.proof_state !== "UNPROVEN" || auditorReport.trust_registry_state !== "EMPTY" || auditorReport.current_claim_terminal_reason !== "EXTERNAL_ATTESTATION_UNVERIFIED") {
      throw new Error(`gate_auditor_report_contract_invalid:${name}`);
    }
  }
  const gate = {
    schema: "donggrol.p1_9500_step01_gate.v1",
    name,
    command: args,
    started_at_utc: startedAtUtc,
    completed_at_utc: completedAtUtc,
    environment_contract: options.environment_contract ?? null,
    exit_code: result.status,
    signal: result.signal,
    raw_capture: { path: rawPath, bytes: jsonBuffer(raw).length, sha256: sha(jsonBuffer(raw)) },
    stdout: stdoutBytes.toString("utf8"),
    stderr: stderrBytes.toString("utf8"),
    passed: result.status === 0,
    preview: false,
    auditor_report: auditorReport,
  };
  writeNewVerified(path.join(evidenceDir, `gate-${name}.json`), jsonBuffer(gate), artifacts);
  if (result.status !== 0) throw new Error(`gate_failed:${name}:${result.status}`);
  return { name, exit_code: result.status, stdout_sha256: sha(gate.stdout), stderr_sha256: sha(gate.stderr), passed: true, started_at_utc: startedAtUtc, completed_at_utc: completedAtUtc, environment_contract: options.environment_contract ?? null };
}

function postguardOutputValidationOptions(plan, contentGuardGate) {
  const generatedAfterMs = Date.parse(contentGuardGate.started_at_utc);
  const generatedBeforeMs = Date.parse(contentGuardGate.completed_at_utc);
  if (!Number.isFinite(generatedAfterMs) || !Number.isFinite(generatedBeforeMs) || generatedBeforeMs < generatedAfterMs) throw new Error("content_guard_gate_time_bounds_invalid");
  return {
    derived: {
      expected_spine_command: ENCOUNTER_AGENCY_SPINE_SCRIPT,
      require_condition_before_boss: true,
      existing_surface_producers: GUARD_EXISTING_OUTPUT_PRODUCERS_AFTER,
      generated_after_ms: generatedAfterMs,
      generated_before_ms: generatedBeforeMs,
      expected_semantic_projection_sha256: plan.authority.expected_final_guard_projection.derived_semantic_projection_sha256,
    },
    chapter: {
      generated_after_ms: generatedAfterMs,
      generated_before_ms: generatedBeforeMs,
      expected_semantic_projection_sha256: plan.authority.expected_final_guard_projection.chapter_semantic_projection_sha256,
    },
    flow: {
      generated_after_ms: generatedAfterMs,
      generated_before_ms: generatedBeforeMs,
      expected_semantic_projection_sha256: plan.authority.expected_final_guard_projection.flow_semantic_projection_sha256,
      expected_png_projection_sha256: plan.authority.expected_final_guard_projection.flow_png_projection_sha256,
      expected_png_metadata_rows: plan.authority.baseline_guard_output_closure.flow.png_metadata_rows,
      expected_png_dimension_rows: plan.authority.baseline_guard_output_closure.flow.png_dimension_rows,
    },
    long_route: {
      expected_path_rows: plan.authority.expected_final_long_route_path_rows,
      expected_png_dimension_rows: plan.authority.expected_final_long_route_png_dimension_rows,
      require_png_fresh_within_bounds: false,
      expected_semantic_projection_sha256: plan.authority.expected_final_guard_projection.long_route_semantic_projection_sha256,
      expected_output_path: resolveRepoPath("output/part1-long-route"),
      playwright_required: true,
    },
  };
}

function finalTargetState(guardOutputOptions = {}) {
  const guardOutputClosure = validateGuardOutputClosure(guardOutputOptions);
  return {
    contract: fileRow(CONTRACT_PATH),
    auditor: fileRow(AUDITOR_PATH),
    package: fileRow("package.json"),
    long_route_producer: fileRow(LONG_ROUTE_PRODUCER_PATH),
    ops_mjs: fileRow(OPS_MJS_PATH),
    ops_bat: fileRow(OPS_BAT_PATH),
    chapter_quality: guardOutputClosure.chapter,
    guard_derived_outputs: guardOutputClosure.derived,
    flow_audit: guardOutputClosure.flow,
    long_route: guardOutputClosure.long_route,
    guard_output_closure: guardOutputClosure,
  };
}

function verifyRecoveryMirrorAuthority(copied, backupDir, stage, overrides = {}) {
  const context = verifyRecoveryRoot(backupDir, overrides);
  const rows = copied.map((row) => verifyRecoveryCopy(row, backupDir, context, overrides));
  return recoveryVerification(stage, rows);
}

function failureEvidenceIo(overrides = {}) {
  return {
    exists: (target) => fs.existsSync(target),
    read: (target) => fs.readFileSync(target),
    write: (target, bytes) => writeNewVerified(target, bytes),
    verifyMirror: (copied, backupDir, stage) => verifyRecoveryMirrorAuthority(copied, backupDir, stage),
    ...overrides,
  };
}

function writeImmutableFailureEvidence(io, target, bytes) {
  if (io.exists(target)) {
    const existing = io.read(target);
    if (!Buffer.isBuffer(existing) || !existing.equals(bytes)) throw new Error(`immutable_failure_evidence_collision:${target}`);
    return "existing-identical";
  }
  io.write(target, bytes);
  return "created";
}

function persistFailureEvidence({ failureCore, rawFailure, partial, evidenceDir, backupDir, copied, backupExists }, overrides = {}) {
  const io = failureEvidenceIo(overrides);
  const corePath = path.join(evidenceDir, "failure-core.json");
  const rawPath = path.join(evidenceDir, "failure-raw.json");
  const partialPath = path.join(evidenceDir, "partial-backup-manifest.json");
  const failurePath = path.join(evidenceDir, "failure.json");
  const coreBytes = jsonBuffer(failureCore);
  const rawBytes = jsonBuffer(rawFailure);
  const partialBytes = partial === null ? null : jsonBuffer(partial);
  const gOrigin = {
    attempt_id: failureCore.attempt_id,
    failure_core: { path: corePath, bytes: coreBytes.length, sha256: sha(coreBytes), write_state: writeImmutableFailureEvidence(io, corePath, coreBytes) },
    failure_raw: { path: rawPath, bytes: rawBytes.length, sha256: sha(rawBytes), write_state: writeImmutableFailureEvidence(io, rawPath, rawBytes) },
    partial_manifest: null,
    persisted_before_e_mirror: true,
    immutable_wx_readback: true,
  };
  if (partialBytes !== null) {
    gOrigin.partial_manifest = { path: partialPath, bytes: partialBytes.length, sha256: sha(partialBytes), write_state: writeImmutableFailureEvidence(io, partialPath, partialBytes) };
  }

  let mirror = {
    attempted: false,
    status: backupExists ? "pending" : "not-applicable",
    authority: "fresh-recovery-root-and-copy-verification-before-each-write",
    historical_latch_trusted: false,
    original_attempt_id_preserved: true,
    secondary_attempt_created: false,
    partial_manifest_written: false,
    failure_json_written: false,
    verification_stages: [],
    error: null,
  };
  if (backupExists) {
    mirror.attempted = true;
    const backupPartial = path.join(backupDir, "partial-backup-manifest.json");
    const backupFailure = path.join(backupDir, "failure.json");
    try {
      if (partialBytes !== null) {
        const verification = io.verifyMirror(copied, backupDir, "failure-mirror-partial");
        io.write(backupPartial, partialBytes);
        mirror.verification_stages.push({ stage: verification.stage, files: verification.files, bytes: verification.bytes, row_projection_sha256: verification.row_projection_sha256 });
        mirror.partial_manifest_written = true;
      }
      const mirroredFailure = {
        ...failureCore,
        schema: "donggrol.p1_9500_step01_failure.v2",
        recovery_mirror: {
          status: "succeeded",
          authority: mirror.authority,
          historical_latch_trusted: false,
          original_attempt_id_preserved: true,
          secondary_attempt_created: false,
          partial_manifest_written: mirror.partial_manifest_written,
          failure_json_written: true,
        },
      };
      const mirroredFailureBytes = jsonBuffer(mirroredFailure);
      const verification = io.verifyMirror(copied, backupDir, "failure-mirror-canonical");
      io.write(backupFailure, mirroredFailureBytes);
      mirror.verification_stages.push({ stage: verification.stage, files: verification.files, bytes: verification.bytes, row_projection_sha256: verification.row_projection_sha256 });
      mirror.failure_json_written = true;
      mirror.status = "succeeded";
    } catch (error) {
      mirror.status = "failed";
      mirror.error = error instanceof Error ? error.message : String(error);
    }
  }
  const failure = {
    ...failureCore,
    schema: "donggrol.p1_9500_step01_failure.v2",
    recovery_write_boundary: {
      historical_recovery_root_verified_latch_ignored: true,
      fresh_recovery_root_and_copies_required_before_each_e_write: true,
      g_evidence_authoritative: true,
      g_origin_evidence_persisted_before_e_mirror: true,
    },
    g_origin_evidence: gOrigin,
    recovery_mirror: mirror,
    failure_handler: { original_attempt_id_preserved: true, secondary_attempt_created: false, outer_random_attempt_fallback: false },
  };
  const failureBytes = jsonBuffer(failure);
  writeImmutableFailureEvidence(io, failurePath, failureBytes);
  return { failure, failure_path: failurePath, g_origin: gOrigin, recovery_mirror: mirror };
}

function failureEvidenceOrderingSelfTest() {
  const attemptId = "fixture-original-attempt-0001";
  const evidenceDir = "G:\\fixed-evidence\\fixture-original-attempt-0001";
  const backupDir = "E:\\fixed-backup\\fixture-original-attempt-0001";
  const copied = [{ path: "package.json", bytes: 7, sha256: sha(Buffer.from("fixture", "utf8")), backup_path: path.join(backupDir, "preimages", "package.json"), verification_state: "verified" }];
  const failureCore = {
    schema: "donggrol.p1_9500_step01_failure_core.v1",
    candidate_id: CANDIDATE_ID,
    approval: APPROVAL,
    status: "failed-closed-committed",
    attempt_id: attemptId,
    error: "fixture-postgate-failure",
    backup_started: true,
    mutation_started: true,
  };
  const rawFailure = { schema: "donggrol.p1_9500_step01_failure_raw.v1", candidate_id: CANDIDATE_ID, attempt_id: attemptId, error_message: failureCore.error };
  const partial = { schema: "donggrol.p1_9500_step01_partial_backup_manifest.v3", candidate_id: CANDIDATE_ID, attempt_id: attemptId, copied, materialized_rows: copied };
  const runCase = ({ drift = false, failEFailure = false } = {}) => {
    const files = new Map();
    const writeAttempts = [];
    const verifyStages = [];
    const backupFailurePath = path.join(backupDir, "failure.json");
    const io = {
      exists: (target) => files.has(target),
      read: (target) => Buffer.from(files.get(target)),
      write: (target, bytes) => {
        writeAttempts.push(target);
        if (failEFailure && target === backupFailurePath) throw new Error("injected_e_failure_mirror_write_failure");
        if (files.has(target)) throw new Error(`fixture_refuse_overwrite:${target}`);
        files.set(target, Buffer.from(bytes));
      },
      verifyMirror: (_rows, _backupDir, stage) => {
        verifyStages.push(stage);
        if (drift) throw new Error("recovery_attempt_not_independent_directory:injected-postgate-reparse-drift");
        return { stage, files: copied.length, bytes: copied.reduce((sum, row) => sum + row.bytes, 0), row_projection_sha256: shaStable(copied) };
      },
    };
    const result = persistFailureEvidence({ failureCore, rawFailure, partial, evidenceDir, backupDir, copied, backupExists: true }, io);
    return { result, files, writeAttempts, verifyStages };
  };

  const drift = runCase({ drift: true });
  const eFailure = runCase({ failEFailure: true });
  const gCore = path.join(evidenceDir, "failure-core.json");
  const gRaw = path.join(evidenceDir, "failure-raw.json");
  const gPartial = path.join(evidenceDir, "partial-backup-manifest.json");
  const gFailure = path.join(evidenceDir, "failure.json");
  const ePartial = path.join(backupDir, "partial-backup-manifest.json");
  const eFailurePath = path.join(backupDir, "failure.json");
  if (![gCore, gRaw, gPartial, gFailure].every((target) => drift.files.has(target))
    || drift.files.has(ePartial) || drift.files.has(eFailurePath)
    || drift.writeAttempts.some((target) => target.startsWith(`${backupDir}${path.sep}`))
    || drift.result.failure.attempt_id !== attemptId
    || drift.result.recovery_mirror.status !== "failed"
    || !drift.result.recovery_mirror.error.startsWith("recovery_attempt_not_independent_directory:")
    || drift.result.failure.failure_handler.secondary_attempt_created !== false
    || JSON.parse(drift.files.get(gFailure)).attempt_id !== attemptId) {
    throw new Error("failure_evidence_postgate_reparse_drift_fixture_failed");
  }
  const firstEAttempt = eFailure.writeAttempts.findIndex((target) => target.startsWith(`${backupDir}${path.sep}`));
  if (![gCore, gRaw, gPartial, gFailure].every((target) => eFailure.files.has(target))
    || !eFailure.files.has(ePartial) || eFailure.files.has(eFailurePath)
    || firstEAttempt < 3
    || eFailure.writeAttempts[0] !== gCore || eFailure.writeAttempts[1] !== gRaw || eFailure.writeAttempts[2] !== gPartial
    || eFailure.writeAttempts.at(-1) !== gFailure
    || eFailure.result.failure.attempt_id !== attemptId
    || eFailure.result.recovery_mirror.status !== "failed"
    || eFailure.result.recovery_mirror.partial_manifest_written !== true
    || eFailure.result.recovery_mirror.failure_json_written !== false
    || eFailure.result.recovery_mirror.error !== "injected_e_failure_mirror_write_failure"
    || eFailure.result.failure.failure_handler.secondary_attempt_created !== false
    || eFailure.verifyStages.length !== 2
    || JSON.parse(eFailure.files.get(gFailure)).recovery_mirror.status !== "failed") {
    throw new Error("failure_evidence_e_mirror_failure_fixture_failed");
  }
  return {
    fixture: "failure-evidence-g-origin-before-fresh-e-mirror",
    status: "self-test-passed",
    writes_performed: false,
    postgate_reparse_drift: { original_attempt_id_preserved: true, g_origin_core_raw_and_canonical_present: true, unverified_e_write_attempts: 0, secondary_attempts: 0, mirror_status: drift.result.recovery_mirror.status },
    injected_e_mirror_write_failure: { original_attempt_id_preserved: true, g_origin_written_before_e: true, canonical_g_failure_present: true, canonical_g_mirror_status: eFailure.result.recovery_mirror.status, e_partial_written: true, e_failure_written: false, secondary_attempts: 0 },
  };
}

function failureAttempt(error, context = {}) {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const lifecycle = context.lifecycle ?? terminalLifecycle();
  if (lifecycle.point_of_no_return) {
    process.stderr.write(`post_point_of_no_return_failure_without_filesystem_write:${errorMessage}\n`);
    process.stdout.write(`${JSON.stringify({
      schema: "donggrol.p1_9500_step01_post_ponr_failure.v1",
      candidate_id: CANDIDATE_ID,
      status: "failed-closed-committed",
      error: errorMessage,
      backup_started: lifecycle.backup_started,
      mutation_started: lifecycle.mutation_started,
      point_of_no_return: true,
      terminal_seal_write_started: lifecycle.terminal_seal_write_started,
      terminal_seal_write_completed: lifecycle.terminal_seal_write_completed,
      terminal_seal_readback_verified: lifecycle.terminal_seal_readback_verified,
      terminal_state_transitions: lifecycle.terminal_state_transitions,
      filesystem_writes_after_point_of_no_return: 0,
      terminal_outcome: "UNKNOWN_OR_INVALID",
      terminal_authority_valid: false,
      consumer_action: "REJECT_INCOMPLETE_OR_PARTIAL_SEAL",
      seal_file_presence_alone_is_authority: false,
    })}\n`);
    process.exitCode = 1;
    return;
  }
  const attemptId = context.attemptId ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const evidenceDir = context.evidenceDir ?? path.join(EVIDENCE_ROOT, attemptId);
  const backupDir = context.backupDir ?? path.join(BACKUP_ROOT, attemptId);
  try {
    assertFilesystemWriteBarrier(`failure-evidence-root:${EVIDENCE_ROOT}`, lifecycle);
    fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
    assertCanonicalDirectory(EVIDENCE_ROOT);
    ensureDirectChild(EVIDENCE_ROOT, evidenceDir);
    if (!fs.existsSync(evidenceDir)) {
      assertFilesystemWriteBarrier(`failure-evidence-attempt:${evidenceDir}`, lifecycle);
      fs.mkdirSync(evidenceDir, { recursive: false });
    }
    const conservativeMutationStarted = lifecycle.mutation_started
      || (lifecycle.phase === "mutation" && Boolean(context.attemptId) && (
        fs.existsSync(resolveRepoPath(AUDITOR_PATH))
        || fs.existsSync(resolveRepoPath(CONTRACT_PATH))
        || (context.plan && fs.existsSync(resolveRepoPath("package.json")) && fileRow("package.json").sha256 !== context.plan.preimages.find((row) => row.path === "package.json")?.rows[0]?.sha256)
      ));
    lifecycle.mutation_started = Boolean(conservativeMutationStarted);
    const failureStatus = lifecycle.mutation_started ? "failed-closed-committed" : "failed-closed";
    const backupExists = fs.existsSync(backupDir);
    let partialRunScopedLongRoute = null;
    if (typeof context.contentGuardOutputRoot === "string" && context.contentGuardOutputRoot.length > 0 && fs.existsSync(context.contentGuardOutputRoot)) {
      try {
        const rows = walkAbsoluteEvidenceFiles(context.contentGuardOutputRoot, evidenceDir);
        partialRunScopedLongRoute = { status: "partial-inventory-captured", root: context.contentGuardOutputRoot, files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), rows: rows.map(({ absolute_path: _absolutePath, ...row }) => row), projection_sha256: shaStable(rows.map(({ path: rowPath, bytes, sha256 }) => ({ path: rowPath, bytes, sha256 }))) };
      } catch (inventoryError) {
        partialRunScopedLongRoute = { status: "partial-inventory-failed", root: context.contentGuardOutputRoot, error: inventoryError instanceof Error ? inventoryError.message : String(inventoryError) };
      }
    }
    const failureCore = {
      schema: "donggrol.p1_9500_step01_failure_core.v1",
      candidate_id: CANDIDATE_ID,
      approval: APPROVAL,
      status: failureStatus,
      attempt_id: attemptId,
      completed_at_utc: new Date().toISOString(),
      error: errorMessage,
      recovery: backupExists ? backupDir : null,
      backup_started: lifecycle.backup_started,
      mutation_started: lifecycle.mutation_started,
      writes_performed: lifecycle.mutation_started,
      terminal_artifacts: fs.existsSync(path.join(evidenceDir, "terminal-seal.json")) ? 1 : 0,
      terminal_seal_write_started: lifecycle.terminal_seal_write_started,
      terminal_seal_readback_verified: lifecycle.terminal_seal_readback_verified,
      terminal_state_transitions: lifecycle.terminal_state_transitions,
      terminal_outcome: lifecycle.terminal_outcome,
      terminal_authority_valid: lifecycle.terminal_authority_valid,
      historical_recovery_root_verified_observation: context.backupState?.recovery_root_verified === true,
      historical_recovery_root_verified_is_not_write_authority: true,
      rollback_performed: false,
      delete_performed: false,
      product_writes: 0,
      p2_p4_writes: 0,
      tts_generation: 0,
      external_mutations: 0,
      partial_run_scoped_long_route: partialRunScopedLongRoute,
    };
    const rawFailure = {
      schema: "donggrol.p1_9500_step01_failure_raw.v1",
      candidate_id: CANDIDATE_ID,
      attempt_id: attemptId,
      captured_before_e_mirror: true,
      error_name: error instanceof Error ? error.name : typeof error,
      error_message: errorMessage,
      error_stack: error instanceof Error && typeof error.stack === "string" ? error.stack : null,
    };
    const copied = context.copied ?? [];
    let partial = null;
    if (backupExists) {
      const materialization = recoveryMaterializationSummary(copied);
      const verifiedCopied = copied.filter((row) => row.verification_state === "verified");
      partial = {
        schema: "donggrol.p1_9500_step01_partial_backup_manifest.v3",
        candidate_id: CANDIDATE_ID,
        approval: APPROVAL,
        status: failureStatus,
        attempt_id: attemptId,
        source_status_sha256: context.plan?.status_sha256 ?? expectedStatusSha256,
        source_authority_sha256: context.plan?.authority_sha256 ?? expectedAuthoritySha256,
        source_plan_sha256: context.plan?.plan_sha256 ?? expectedPlanSha256,
        copied_files: verifiedCopied.length,
        copied_bytes: verifiedCopied.reduce((sum, row) => sum + row.bytes, 0),
        copied_projection_sha256: shaStable(backupSourceProjectionRows(verifiedCopied)),
        copied: verifiedCopied,
        ...materialization,
        absent_before: NEW_TARGETS.map((target) => target.path),
        backup_started: lifecycle.backup_started,
        mutation_started: lifecycle.mutation_started,
        error: errorMessage,
      };
    }
    const persisted = persistFailureEvidence({ failureCore, rawFailure, partial, evidenceDir, backupDir, copied, backupExists });
    process.stdout.write(`${JSON.stringify(persisted.failure)}\n`);
  } catch (failureEvidenceError) {
    const evidenceErrorMessage = failureEvidenceError instanceof Error ? failureEvidenceError.message : String(failureEvidenceError);
    const fallback = {
      schema: "donggrol.p1_9500_step01_failure_handler_fatal.v1",
      candidate_id: CANDIDATE_ID,
      status: lifecycle.mutation_started ? "failed-closed-committed" : "failed-closed",
      attempt_id: attemptId,
      original_error: errorMessage,
      failure_evidence_error: evidenceErrorMessage,
      original_attempt_id_preserved: true,
      secondary_attempt_created: false,
      outer_random_attempt_fallback: false,
      terminal_authority_valid: false,
    };
    process.stderr.write(`failure_evidence_persistence_failed_same_attempt:${attemptId}:${evidenceErrorMessage}\n`);
    process.stdout.write(`${JSON.stringify(fallback)}\n`);
  }
  process.exitCode = 1;
}

function emitPlan(plan, mode) {
  if (!fs.existsSync("E:\\")) throw new Error("e_drive_unavailable");
  const capacity = driveCapacity("E:\\");
  const requiredFreeBytes = plan.plan_core.backup_selection.bytes + MIN_FREE_BUFFER_BYTES;
  const report = {
    schema: "donggrol.p1_9500_step01_quality_authority.v1",
    candidate_id: CANDIDATE_ID,
    superseded_candidate_history: SUPERSEDED_CANDIDATE_HISTORY,
    approval: APPROVAL,
    mode,
    status: mode === "self-test" ? "self-test-passed" : "planned",
    writes_performed: false,
    status_sha256: plan.status_sha256,
    authority_sha256: plan.authority_sha256,
    plan_sha256: plan.plan_sha256,
    required_apply_flags: plan.plan_core.required_apply_flags,
    terminal_seal_contract: plan.plan_core.terminal_seal_contract,
    backup_selection: plan.plan_core.backup_selection,
    target_preimages: plan.preimages.map(({ rows, ...target }) => target),
    generated: plan.generated,
    auditor_preview: plan.plan_core.auditor_preview,
    gate_raw_capture_non_json_fixture: plan.plan_core.gate_raw_capture_non_json_fixture,
    windows_reparse_probe_fixture: plan.plan_core.windows_reparse_probe_fixture,
    recovery_copy_independence_fixture: plan.plan_core.recovery_copy_independence_fixture,
    recovery_materialization_fixture: plan.plan_core.recovery_materialization_fixture,
    failure_evidence_ordering_fixture: plan.plan_core.failure_evidence_ordering_fixture,
    installed_successor_fixture: plan.plan_core.installed_successor_fixture,
    content_guard_execution_contract: plan.plan_core.content_guard_execution_contract,
    guard_output_closure: {
      exact_allowed_surface_count: plan.authority.baseline_guard_output_closure.exact_allowed_surface_count,
      exact_pair_count: plan.authority.baseline_guard_derived_outputs.exact_pair_count,
      exact_output_file_count: plan.authority.baseline_guard_derived_outputs.exact_output_file_count,
      derived_semantic_projection_sha256: plan.authority.baseline_guard_derived_outputs.semantic_projection_sha256,
      producer_projection_sha256: plan.authority.baseline_guard_derived_outputs.producer_authority.projection_sha256,
      chapter_semantic_projection_sha256: plan.authority.baseline_guard_output_closure.chapter.semantic_projection_sha256,
      flow_files: plan.authority.baseline_guard_output_closure.flow.files,
      flow_png_files: plan.authority.baseline_guard_output_closure.flow.png_rows.length,
      flow_png_projection_sha256: plan.authority.baseline_guard_output_closure.flow.png_projection_sha256,
      flow_semantic_projection_sha256: plan.authority.baseline_guard_output_closure.flow.semantic_projection_sha256,
      long_route_files: plan.authority.baseline_guard_output_closure.long_route.files,
      long_route_png_files: plan.authority.baseline_guard_output_closure.long_route.rows.filter((row) => row.path.endsWith(".png")).length,
      long_route_json_files: plan.authority.baseline_guard_output_closure.long_route.rows.filter((row) => row.path.endsWith(".json")).length,
      baseline_projection_sha256: plan.authority.baseline_guard_output_closure.projection_sha256,
      final_expected_projection_sha256: plan.authority.expected_final_guard_projection_sha256,
      final_expected_long_route_path_projection_sha256: plan.authority.expected_final_guard_projection.long_route_path_projection_sha256,
      final_expected_long_route_png_dimension_projection_sha256: shaStable(plan.authority.expected_final_long_route_png_dimension_rows),
      long_route_postguard_raw_bytes_are_dynamically_sealed: true,
    },
    contract_summary: {
      candidate_history_exact: true,
      superseded_candidate_count: SUPERSEDED_CANDIDATE_HISTORY.length,
      domains: 10,
      equal_weight_basis_points_each: 1000,
      anti_gaming_reason_codes: ANTI_GAMING_REASON_CODES.length,
      negative_fixtures: NEGATIVE_FIXTURE_COUNT,
      calibration_states: 10000,
      human_stage_totals: [12, 24, 40, 60],
      wilson_z: WILSON_Z,
      continuity_correction: false,
      future_activation_prerequisites: FUTURE_TRUST_ACTIVATION.prerequisite_count,
      future_activation_raw_artifacts: FUTURE_TRUST_ACTIVATION.required_raw_artifact_count,
      future_activation_review_bindings: FUTURE_TRUST_ACTIVATION.review_domain_binding_count,
      future_activation_matrix_gates: FUTURE_TRUST_ACTIVATION.matrix_gate_count,
      future_activation_gate_registry: FUTURE_TRUST_ACTIVATION.required_gate_registry_count,
    },
    calibration: {
      count: 10000,
      unique_state_ids: 10000,
      unique_canonical_states: 10000,
      unique_gameplay_tuples: 10000,
      canonical_repeat_sha256: JSON.parse(plan.generatedBytes.contract).calibration.canonical_repeat_sha256,
      gameplay_tuple_repeat_sha256: JSON.parse(plan.generatedBytes.contract).calibration.gameplay_tuple_repeat_sha256,
    },
    baseline_install_closure: plan.authority.baseline_source_closure,
    backup_capacity: { e_drive_free_bytes: capacity.free_bytes, minimum_buffer_bytes: MIN_FREE_BUFFER_BYTES, required_free_bytes: requiredFreeBytes, sufficient: capacity.free_bytes >= requiredFreeBytes },
    boundaries: plan.authority.boundaries,
    quality_state: "QUALITY_HOLD",
    proof_state: "UNPROVEN",
    claim_9500: false,
    claim_state: "claim_not_evaluated",
    trust_registry_state: "EMPTY",
    current_claim_terminal_reason: "EXTERNAL_ATTESTATION_UNVERIFIED",
  };
  process.stdout.write(`${JSON.stringify(report)}\n`);
}

function runApply(plan) {
  if (expectedStatusSha256 !== plan.status_sha256) throw new Error(`status_plan_drift:${expectedStatusSha256}:${plan.status_sha256}`);
  if (expectedAuthoritySha256 !== plan.authority_sha256) throw new Error(`authority_plan_drift:${expectedAuthoritySha256}:${plan.authority_sha256}`);
  if (expectedPlanSha256 !== plan.plan_sha256) throw new Error(`plan_drift:${expectedPlanSha256}:${plan.plan_sha256}`);
  if (!fs.existsSync("E:\\")) throw new Error("e_drive_unavailable");
  const capacityBefore = driveCapacity("E:\\");
  const requiredFreeBytes = plan.plan_core.backup_selection.bytes + MIN_FREE_BUFFER_BYTES;
  if (capacityBefore.free_bytes < requiredFreeBytes) throw new Error(`insufficient_e_drive_capacity:${capacityBefore.free_bytes}:${requiredFreeBytes}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  const evidenceDir = path.join(EVIDENCE_ROOT, attemptId);
  ensureDirectChild(BACKUP_ROOT, backupDir);
  ensureDirectChild(EVIDENCE_ROOT, evidenceDir);
  if (fs.existsSync(backupDir) || fs.existsSync(evidenceDir)) throw new Error(`attempt_collision:${attemptId}`);
  const artifacts = [];
  const copied = [];
  const backupState = { recovery_root_verified: false };
  const lifecycle = terminalLifecycle();
  let contentGuardOptions = null;
  activeFilesystemWriteLifecycle = lifecycle;
  try {
    assertFilesystemWriteBarrier(`backup-root:${BACKUP_ROOT}`, lifecycle);
    fs.mkdirSync(BACKUP_ROOT, { recursive: true });
    assertFilesystemWriteBarrier(`evidence-root:${EVIDENCE_ROOT}`, lifecycle);
    fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
    assertCanonicalDirectory(BACKUP_ROOT);
    assertCanonicalDirectory(EVIDENCE_ROOT);
    assertFilesystemWriteBarrier(`backup-attempt:${backupDir}`, lifecycle);
    fs.mkdirSync(backupDir, { recursive: false });
    lifecycle.backup_started = true;
    lifecycle.phase = "backup";
    lifecycle.status = "applying";
    assertFilesystemWriteBarrier(`evidence-attempt:${evidenceDir}`, lifecycle);
    fs.mkdirSync(evidenceDir, { recursive: false });
    process.stderr.write(`[p1-9500-step01] phase=backup attempt=${attemptId} files=${plan.backupRows.length}\n`);
    const recoveryInstallVerification = copyPreimages(plan, backupDir, copied, backupState);
    const manifest = {
      schema: "donggrol.p1_9500_step01_prechange_manifest.v1",
      candidate_id: CANDIDATE_ID,
      approval: APPROVAL,
      attempt_id: attemptId,
      created_at_utc: new Date().toISOString(),
      source_root: ROOT,
      backup_root: backupDir,
      source_status_sha256: plan.status_sha256,
      source_authority_sha256: plan.authority_sha256,
      source_plan_sha256: plan.plan_sha256,
      targets: plan.preimages,
      copied_files: copied.length,
      copied_bytes: copied.reduce((sum, row) => sum + row.bytes, 0),
      copied_projection_sha256: shaStable(backupSourceProjectionRows(copied)),
      ...recoveryMaterializationSummary(copied),
      recovery_copy_verification: recoveryInstallVerification,
      absent_before: NEW_TARGETS.map((target) => target.path),
    };
    const manifestBytes = jsonBuffer(manifest);
    writeNewVerified(path.join(backupDir, "prechange-manifest.json"), manifestBytes, artifacts);
    writeNewVerified(path.join(evidenceDir, "prechange-manifest.json"), manifestBytes, artifacts);
    const preMutation = collectPlan();
    if (preMutation.status_sha256 !== plan.status_sha256 || preMutation.authority_sha256 !== plan.authority_sha256 || preMutation.plan_sha256 !== plan.plan_sha256) {
      throw new Error("postbackup_prewrite_cas_drift");
    }
    process.stderr.write(`[p1-9500-step01] phase=mutation attempt=${attemptId}\n`);
    lifecycle.phase = "mutation";
    const markMutationStarted = () => { lifecycle.mutation_started = true; lifecycle.status = "committed-preterminal"; };
    if (!readBuffer(LONG_ROUTE_PRODUCER_PATH).equals(plan.generatedBytes.long_route_producer)) writeExistingCasVerified(plan, LONG_ROUTE_PRODUCER_PATH, plan.generatedBytes.long_route_producer, markMutationStarted);
    writeExistingCasVerified(plan, AUDITOR_PATH, plan.generatedBytes.auditor, markMutationStarted);
    writeExistingCasVerified(plan, CONTRACT_PATH, plan.generatedBytes.contract, markMutationStarted);
    writeExistingCasVerified(plan, "package.json", plan.generatedBytes.package, markMutationStarted);
    if (fileRow(LONG_ROUTE_PRODUCER_PATH).sha256 !== plan.generated.long_route_producer.sha256 || fileRow(AUDITOR_PATH).sha256 !== plan.generated.auditor.sha256 || fileRow(CONTRACT_PATH).sha256 !== plan.generated.contract.sha256 || fileRow("package.json").sha256 !== plan.generated.package.sha256) {
      throw new Error("generated_target_readback_drift");
    }
    if (lifecycle.mutation_started !== true || lifecycle.status !== "committed-preterminal") throw new Error("mutation_lifecycle_latch_not_set_after_generated_target_install");
    const mutationReceipt = {
      schema: "donggrol.p1_9500_step01_mutation_receipt.v1",
      candidate_id: CANDIDATE_ID,
      attempt_id: attemptId,
      status: "committed-preterminal",
      generated: plan.generated,
      product_writes: 0,
      p2_p4_writes: 0,
      tts_generation: 0,
      external_mutations: 0,
      backup_started: lifecycle.backup_started,
      mutation_started: lifecycle.mutation_started,
    };
    writeNewVerified(path.join(evidenceDir, "mutation-receipt.json"), jsonBuffer(mutationReceipt), artifacts);
    writeNewVerified(path.join(backupDir, "mutation-receipt.json"), jsonBuffer(mutationReceipt), artifacts);
    process.stderr.write(`[p1-9500-step01] phase=positive-negative-gates attempt=${attemptId}\n`);
    const pureBefore = repoSurface([]);
    const pureGitBefore = gitCriticalSurface();
    const gates = [];
    gates.push(runGate("01-positive", [process.execPath, resolveRepoPath(AUDITOR_PATH)], evidenceDir, artifacts));
    assertSameSurface(pureBefore, repoSurface([]), "positive_gate_wrote_repo");
    assertSameSurface(pureGitBefore, gitCriticalSurface(), "positive_gate_wrote_git_metadata");
    gates.push(runGate("02-negative", [process.execPath, resolveRepoPath(AUDITOR_PATH), "--self-test-negative"], evidenceDir, artifacts));
    assertSameSurface(pureBefore, repoSurface([]), "negative_gate_wrote_repo");
    assertSameSurface(pureGitBefore, gitCriticalSurface(), "negative_gate_wrote_git_metadata");
    process.stderr.write(`[p1-9500-step01] phase=full-content-guard attempt=${attemptId}\n`);
    const guardBefore = contentGuardRepoSurface();
    const guardGitBefore = gitCriticalSurface();
    contentGuardOptions = contentGuardExecutionOptions(evidenceDir);
    const contentGuardGate = runGate("03-content-guard", ["cmd.exe", "/d", "/s", "/c", "npm run qa:part1:content-guard"], evidenceDir, artifacts, contentGuardOptions);
    gates.push(contentGuardGate);
    const guardAfter = contentGuardRepoSurface();
    const guardGitAfter = gitCriticalSurface();
    assertSameSurface(guardBefore, guardAfter, "content_guard_unexpected_write");
    assertSameSurface(guardGitBefore, guardGitAfter, "content_guard_wrote_git_metadata");
    const postguardValidationOptions = postguardOutputValidationOptions(plan, contentGuardGate);
    const postguardOutputClosure = validateGuardOutputClosure(postguardValidationOptions);
    const runScopedLongRouteWithArtifacts = validateRunScopedLongRouteEvidence(contentGuardOptions.environment_contract.long_route_output, evidenceDir, contentGuardGate, plan.authority.expected_final_guard_projection.long_route_semantic_projection_sha256);
    const runScopedArtifactRows = runScopedLongRouteWithArtifacts.artifact_rows;
    const runScopedLongRouteEvidence = { ...runScopedLongRouteWithArtifacts };
    delete runScopedLongRouteEvidence.artifact_rows;
    for (const row of runScopedArtifactRows) {
      if (artifacts.some((artifact) => path.resolve(artifact.path).toLowerCase() === path.resolve(row.path).toLowerCase())) throw new Error(`run_scoped_long_route_artifact_duplicate:${row.path}`);
      artifacts.push(row);
    }
    const runScopedRecoveryMirror = mirrorRunScopedLongRouteEvidenceToRecovery(runScopedLongRouteEvidence, contentGuardOptions.environment_contract.long_route_output, backupDir, artifacts);
    const runScopedEvidenceManifest = {
      ...runScopedLongRouteEvidence,
      recovery_mirror: runScopedRecoveryMirror,
      evidence_class: "debug-assisted-structural-route-only",
      natural_ui_play_evidence: false,
      quality_9500_claim_evidence: false,
    };
    writeNewVerified(path.join(evidenceDir, "run-scoped-long-route-evidence.json"), jsonBuffer(runScopedEvidenceManifest), artifacts);
    writeNewVerified(path.join(backupDir, "run-scoped-long-route-evidence.json"), jsonBuffer(runScopedEvidenceManifest), artifacts);
    if (stableStringify(postguardOutputClosure.projection) !== stableStringify(plan.authority.expected_final_guard_projection)
      || postguardOutputClosure.projection_sha256 !== plan.authority.expected_final_guard_projection_sha256) throw new Error("postgate_guard_output_closure_projection_drift");
    const frozenPost = collectFrozenGuards(loadStep00().report);
    if (shaStable(frozenPost.p2_p4) !== shaStable(plan.authority.frozen.p2_p4) || shaStable(frozenPost.tts) !== shaStable(plan.authority.frozen.tts)) {
      throw new Error("postgate_p2p4_or_tts_drift");
    }
    const recoveryPostgateVerification = verifyRecoveryCopies(copied, backupDir, "postgate");
    if (recoveryPostgateVerification.row_projection_sha256 !== recoveryInstallVerification.row_projection_sha256 || recoveryPostgateVerification.files !== recoveryInstallVerification.files || recoveryPostgateVerification.bytes !== recoveryInstallVerification.bytes) throw new Error("postgate_recovery_copy_identity_drift");
    const targets = finalTargetState(postguardValidationOptions);
    if (targets.contract.sha256 !== plan.generated.contract.sha256 || targets.auditor.sha256 !== plan.generated.auditor.sha256 || targets.package.sha256 !== plan.generated.package.sha256 || targets.long_route_producer.sha256 !== plan.generated.long_route_producer.sha256) {
      throw new Error("postgate_generated_target_drift");
    }
    if (stableStringify(targets.guard_output_closure) !== stableStringify(postguardOutputClosure)) throw new Error("postgate_guard_output_closure_state_drift");
    const opsMjsPreimage = plan.preimages.find((row) => row.path === OPS_MJS_PATH)?.rows?.[0];
    const opsBatPreimage = plan.preimages.find((row) => row.path === OPS_BAT_PATH)?.rows?.[0];
    if (stableStringify(opsMjsPreimage) !== stableStringify(launcherSourceRow) || plan.authority.launcher_source.sha256 !== launcherSourceSha256) throw new Error("postgate_launcher_source_binding_drift");
    if (stableStringify(targets.ops_mjs) !== stableStringify(opsMjsPreimage) || stableStringify(targets.ops_bat) !== stableStringify(opsBatPreimage)) throw new Error("postgate_ops_tool_preimage_drift");
    const postStatusRaw = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
    if (!Buffer.isBuffer(postStatusRaw) || sha(postStatusRaw) !== plan.status_sha256) throw new Error("postgate_git_status_not_initial_plan_state");
    const finalClosure = collectP1QualityClosure();
    if (stableStringify(finalClosure) !== stableStringify(plan.authority.expected_final_source_closure)) throw new Error("postgate_final_closure_drift");
    assertSameSurface(guardAfter, contentGuardRepoSurface(), "postguard_external_surface_drift_before_preterminal");
    assertSameSurface(guardGitAfter, gitCriticalSurface(), "postguard_git_metadata_drift_before_preterminal");
    const preterminal = {
      schema: "donggrol.p1_9500_step01_preterminal_result.v1",
      candidate_id: CANDIDATE_ID,
      approval: APPROVAL,
      attempt_id: attemptId,
      status: "committed-preterminal",
      completed_at_utc: new Date().toISOString(),
      source: { launcher_source_sha256: launcherSourceSha256, status_sha256: plan.status_sha256, authority_sha256: plan.authority_sha256, plan_sha256: plan.plan_sha256 },
      recovery: { backup_dir: backupDir, evidence_dir: evidenceDir, manifest_sha256: sha(manifestBytes), files: manifest.copied_files, logical_bytes: manifest.copied_bytes, install_copy_identity_sha256: recoveryInstallVerification.row_projection_sha256, postgate_copy_identity_sha256: recoveryPostgateVerification.row_projection_sha256 },
      gates,
      final_targets: targets,
      final_source_closure: finalClosure,
      final_status_sha256: sha(postStatusRaw),
      target_preimage_projection_sha256: plan.plan_core.target_projection_sha256,
      quality_state: "QUALITY_HOLD",
      proof_state: "UNPROVEN",
      claim_9500: false,
      guard_expected_writes_only: GUARD_ALLOWED_WRITES,
      guard_transient_directory_mtime_paths: GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS,
      guard_derived_outputs: postguardOutputClosure.derived,
      guard_output_closure: postguardOutputClosure,
      historical_long_route: { status: "preserved-unclaimed", output: resolveRepoPath("output/part1-long-route"), files: postguardOutputClosure.long_route.files, png_files: postguardOutputClosure.long_route.png_evidence_rows.length, semantic_projection_sha256: postguardOutputClosure.long_route.semantic_projection_sha256, natural_ui_play_evidence: false, quality_9500_claim_evidence: false },
      run_scoped_long_route_evidence: runScopedEvidenceManifest,
      product_writes: 0,
      p2_p4_writes: 0,
      tts_generation: 0,
      external_mutations: 0,
      rollback_performed: false,
      delete_performed: false,
      terminal_artifacts_before_seal: 0,
      backup_started: lifecycle.backup_started,
      mutation_started: lifecycle.mutation_started,
    };
    const preterminalBytes = jsonBuffer(preterminal);
    writeNewVerified(path.join(evidenceDir, "preterminal-result.json"), preterminalBytes, artifacts);
    writeNewVerified(path.join(backupDir, "preterminal-result.json"), preterminalBytes, artifacts);
    const artifactIndex = {
      schema: "donggrol.p1_9500_step01_artifact_index.v1",
      candidate_id: CANDIDATE_ID,
      attempt_id: attemptId,
      artifacts: artifacts.map((row) => ({ ...row })),
      artifact_projection_sha256: shaStable(artifacts),
    };
    const artifactIndexBytes = jsonBuffer(artifactIndex);
    const artifactIndexPath = path.join(evidenceDir, "artifact-index.json");
    writeNewVerified(artifactIndexPath, artifactIndexBytes);
    const presealArtifacts = [
      ...artifacts.map((row, index) => ({ order: index + 1, label: `preseal-artifact-${String(index + 1).padStart(3, "0")}`, ...row })),
      { order: artifacts.length + 1, label: "artifact-index", path: artifactIndexPath, bytes: artifactIndexBytes.length, sha256: sha(artifactIndexBytes) },
    ];
    const capacityAfter = driveCapacity("E:\\");
    const terminalPath = path.join(evidenceDir, "terminal-seal.json");
    const seal = finalizeTerminalSeal({
      presealArtifacts,
      terminalPath,
      lifecycle,
      finalPresealGate: () => {
        const recoveryFinalPresealVerification = verifyRecoveryCopies(copied, backupDir, "final-preseal");
        if (recoveryFinalPresealVerification.row_projection_sha256 !== recoveryInstallVerification.row_projection_sha256 || recoveryFinalPresealVerification.row_projection_sha256 !== recoveryPostgateVerification.row_projection_sha256 || manifest.recovery_copy_verification.row_projection_sha256 !== recoveryFinalPresealVerification.row_projection_sha256 || recoveryFinalPresealVerification.files !== plan.plan_core.backup_selection.files || recoveryFinalPresealVerification.bytes !== plan.plan_core.backup_selection.bytes) throw new Error("final_preseal_recovery_copy_identity_drift");
        const currentFrozen = collectFrozenGuards(loadStep00().report);
        if (shaStable(currentFrozen.p2_p4) !== shaStable(plan.authority.frozen.p2_p4) || shaStable(currentFrozen.tts) !== shaStable(plan.authority.frozen.tts)) throw new Error("final_preseal_frozen_guard_drift");
        const currentTargets = finalTargetState(postguardValidationOptions);
        if (stableStringify(currentTargets) !== stableStringify(targets)) throw new Error("final_preseal_allowed_guard_output_or_target_drift");
        if (currentTargets.contract.sha256 !== plan.generated.contract.sha256 || currentTargets.auditor.sha256 !== plan.generated.auditor.sha256 || currentTargets.package.sha256 !== plan.generated.package.sha256 || currentTargets.long_route_producer.sha256 !== plan.generated.long_route_producer.sha256) throw new Error("final_preseal_generated_target_hash_drift");
        const finalPresealOutputClosure = validateGuardOutputClosure(postguardValidationOptions);
        const finalRunScopedWithArtifacts = validateRunScopedLongRouteEvidence(contentGuardOptions.environment_contract.long_route_output, evidenceDir, contentGuardGate, plan.authority.expected_final_guard_projection.long_route_semantic_projection_sha256);
        delete finalRunScopedWithArtifacts.artifact_rows;
        if (stableStringify(finalRunScopedWithArtifacts) !== stableStringify(runScopedLongRouteEvidence)) throw new Error("final_preseal_run_scoped_long_route_drift");
        const finalRunScopedMirror = verifyRunScopedLongRouteRecoveryMirror(runScopedRecoveryMirror);
        if (finalRunScopedMirror.projection_sha256 !== runScopedRecoveryMirror.projection_sha256 || finalRunScopedMirror.files !== runScopedRecoveryMirror.files || finalRunScopedMirror.bytes !== runScopedRecoveryMirror.bytes) throw new Error("final_preseal_run_scoped_long_route_recovery_drift");
        if (stableStringify(finalPresealOutputClosure) !== stableStringify(postguardOutputClosure)
          || stableStringify(currentTargets.guard_output_closure) !== stableStringify(postguardOutputClosure)
          || finalPresealOutputClosure.projection_sha256 !== plan.authority.expected_final_guard_projection_sha256) throw new Error("final_preseal_guard_output_closure_projection_drift");
        const currentClosure = collectP1QualityClosure();
        if (currentClosure.physical_files !== 180 || currentClosure.projected_files !== 180 || stableStringify(currentClosure) !== stableStringify(plan.authority.expected_final_source_closure)) throw new Error("final_preseal_current_180_row_closure_drift");
        const currentStatusRaw = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
        if (!Buffer.isBuffer(currentStatusRaw) || !currentStatusRaw.equals(postStatusRaw)) throw new Error("final_preseal_git_status_drift");
        const currentHead = git(["rev-parse", "HEAD"]).trim();
        const currentBranch = git(["branch", "--show-current"]).trim();
        if (currentHead !== plan.plan_core.head || currentBranch !== plan.plan_core.branch) throw new Error("final_preseal_head_or_branch_drift");
        if (stableStringify(currentTargets.ops_mjs) !== stableStringify(launcherSourceRow) || preterminal.source.launcher_source_sha256 !== launcherSourceSha256) throw new Error("final_preseal_launcher_source_binding_drift");
        if (stableStringify(currentTargets.ops_mjs) !== stableStringify(opsMjsPreimage) || stableStringify(currentTargets.ops_bat) !== stableStringify(opsBatPreimage)) throw new Error("final_preseal_ops_tool_preimage_drift");
        if (shaStable(plan.preimages) !== plan.plan_core.target_projection_sha256 || stableStringify(manifest.targets) !== stableStringify(plan.preimages)) throw new Error("final_preseal_target_preimage_projection_drift");
        const copiedProjection = backupSourceProjectionRows(copied);
        if (shaStable(copiedProjection) !== plan.plan_core.backup_selection.projection_sha256 || copiedProjection.length !== plan.plan_core.backup_selection.files || copiedProjection.reduce((sum, row) => sum + row.bytes, 0) !== plan.plan_core.backup_selection.bytes) throw new Error("final_preseal_backup_projection_drift");
        if (stableStringify(preterminal.guard_expected_writes_only) !== stableStringify(GUARD_ALLOWED_WRITES)
          || stableStringify(preterminal.guard_transient_directory_mtime_paths) !== stableStringify(GUARD_TRANSIENT_DIRECTORY_MTIME_PATHS)
          || preterminal.guard_output_closure.projection_sha256 !== plan.authority.expected_final_guard_projection_sha256
          || preterminal.target_preimage_projection_sha256 !== plan.plan_core.target_projection_sha256) throw new Error("final_preseal_preterminal_projection_contract_drift");
        assertSameSurface(guardAfter, contentGuardRepoSurface(), "final_preseal_postguard_external_surface_drift");
        assertSameSurface(guardGitAfter, gitCriticalSurface(), "final_preseal_postguard_git_metadata_drift");
      },
      buildTerminalSeal: () => ({
        schema: "donggrol.p1_9500_step01_terminal_seal.v1",
        candidate_id: CANDIDATE_ID,
        approval: APPROVAL,
        status: "terminal-verified",
        attempt_id: attemptId,
        sealed_at_utc: new Date().toISOString(),
        launcher_source_sha256: launcherSourceSha256,
        preterminal_result_sha256: sha(preterminalBytes),
        artifact_index_sha256: sha(artifactIndexBytes),
        recovery_authority: backupDir,
        e_drive_free_before_bytes: capacityBefore.free_bytes,
        e_drive_free_after_bytes: capacityAfter.free_bytes,
        observed_consumed_bytes: capacityBefore.free_bytes - capacityAfter.free_bytes,
        canonical_terminal_artifact_count: 1,
        quality_state: "QUALITY_HOLD",
        proof_state: "UNPROVEN",
        claim_9500: false,
        backup_started: lifecycle.backup_started,
        mutation_started: lifecycle.mutation_started,
        product_writes: 0,
        p2_p4_writes: 0,
        tts_generation: 0,
        external_mutations: 0,
        terminal_seal: {
          canonical: true,
          written_last: true,
          path: terminalPath,
          write_order: presealArtifacts.length + 1,
          preseal_artifacts: presealArtifacts,
          consumer_acceptance_requires_supervisor_exit_zero: true,
          incomplete_or_partial_seal_rejected: true,
          seal_file_presence_alone_is_authority: false,
          post_point_of_no_return_failure_outcome: "UNKNOWN_OR_INVALID",
        },
      }),
    });
    process.stdout.write(`${JSON.stringify(seal)}\n`);
  } catch (error) {
    failureAttempt(error, { attemptId, evidenceDir, backupDir, copied, backupState, plan, lifecycle, contentGuardOutputRoot: contentGuardOptions?.environment_contract?.long_route_output ?? null });
  }
}

try {
  if (finalPresealSelfTest) {
    process.stdout.write(`${JSON.stringify(runFinalPresealFailureSelfTest())}\n`);
  } else {
    const plan = collectPlan();
    if (!apply) emitPlan(plan, selfTest ? "self-test" : "plan");
    else runApply(plan);
  }
} catch (error) {
  if (apply) failureAttempt(error);
  else throw error;
}
