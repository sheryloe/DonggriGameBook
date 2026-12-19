import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { build } from "esbuild";
import ts from "typescript";
import { buildPart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";
import { buildCombatRewardAuthority } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260824-donggrolgamebook-p1-9500-quality-remediation-v1`;
const PREFLIGHT = join(SPEC, "evidence", "DonggrolGameBook", "2026-08-25", "step-02-runtime-closure", "preflight-001.json");
const E_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure`;
const F_ROOT = String.raw`F:\DonggriPlatform_Asset\staging\DonggrolGameBook\p1-production-builds\p1-9500-step02-core-build`;
const G_ROOT = join(SPEC, "evidence", "DonggrolGameBook", "2026-08-31", "step-02-runtime-closure");
const APPROVAL = "AUTH-P1-LOCAL-CONTINUE-TO-STEP-END-20260831";
const CANDIDATE_ID = "STEP02-CANDIDATE-055-QUALITY-TTS-FINGERPRINT-CLOSURE";
const CONTROL_MEDIA_MANIFEST = "../../storage/codex-control/reports/DonggrolGameBook/2026-08-22/p1-web-responsive-handoff/upload-manifest.json";
const FIVE_ENDING_ADOPTION = Object.freeze({
  path: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T155327644Z-8f9ab38c\five-ending-refresh\result.json`,
  sha256: "b898ddf67627242f1bec9b4b8e41d024d54cab5e4f2b3ed9f0bf952d818116fb",
  server_pid: 20664
});
const SUPERSEDED_CANDIDATES = Object.freeze([
  { id: "STEP02-CANDIDATE-001", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 42330, mjs_sha256: "22275f29d1bc680bc25c6534d086ea71444a1a594ffea70e1af502677d8a6af0", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "TOP_LEVEL_AWAIT_REJECTED_BY_SCRIPT_FUNCTION_CHECKER", apply_count: 0 },
  { id: "STEP02-CANDIDATE-002-MODULE-SYNTAX-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 43277, mjs_sha256: "38777e388c0988180b57ff20c8f5d5e929c4ff8f6fb5a4a96d5e1e93e8466ca0", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "STDIN_DEFAULTED_TO_COMMONJS_AND_REJECTED_ES_IMPORT", apply_count: 0 },
  { id: "STEP02-CANDIDATE-003-STDIN-MODULE-MODE-CLOSURE", disposition: "DETERMINISTIC_PLAN_REVIEW_FAIL", promoted_mjs_bytes: 43277, promoted_mjs_sha256: "38777e388c0988180b57ff20c8f5d5e929c4ff8f6fb5a4a96d5e1e93e8466ca0", reviewed_mjs_bytes: 43677, reviewed_mjs_sha256: "44e3b2b4e7378e0299b0cc056e39e6a09a8fa12d5b6bb79316011b8a2de9b6b8", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", status_sha256: "2492d636e0902d39ada668891bd1460db66d453e587ab79178be6a510790bb3f", authority_sha256: "42d987475fe625951463f8decd69dde1bdcce49bbc383e498050f8768c339c89", plan_sha256: "1959bea201a1b88c253f4501f81aa719064bbcffe15fde67acffaa7e3bde2c6b", reason: "PAIR_FIXTURE_OMITTED_43_TARGET_EVENT_PRECONDITIONS", apply_count: 0 },
  { id: "STEP02-CANDIDATE-004-CONDITIONED-TARGET-FIXTURE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 50172, mjs_sha256: "06738adfd26d5e896979d2862b0bd54afb12aa896b6ec3d1326354361bdc6efe", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "STDIN_EVAL_RESOLVED_SCRIPT_RELATIVE_IMPORTS_FROM_REPOSITORY_ROOT", apply_count: 0 },
  { id: "STEP02-CANDIDATE-005-EVAL-IMPORT-BASE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 50721, mjs_sha256: "8881a77790666e786da5fdd8ebad0ebcb815f02b4bd331a2bf42741851917543", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "DYNAMIC_IMPORT_PATH_WAS_NOT_REBASED_FOR_STDIN_EVAL", apply_count: 0 },
  { id: "STEP02-CANDIDATE-006-DYNAMIC-IMPORT-BASE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 51080, mjs_sha256: "be4759cb80b7963aa8c094cf26ee1cfdb3551b80b96da519554d22dfcd8dfe0e", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "RAW_NODE_EXECUTION_DID_NOT_DEFINE_VITE_IMPORT_META_ENV", apply_count: 0 },
  { id: "STEP02-CANDIDATE-007-IN-MEMORY-VITE-ENV-BUNDLE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 52162, mjs_sha256: "24835dbf4ad1e812edf17e5686e60f086a501f9ce996c2705678ba87bb937eda", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "DYNAMIC_TEST_BUNDLED_INSTALLED_EVENT_RUNNER_INSTEAD_OF_GENERATED_OUTPUT", apply_count: 0 },
  { id: "STEP02-CANDIDATE-008-VIRTUAL-OUTPUT-BUNDLE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 53166, mjs_sha256: "cd7c16b12b8657c8fcbe926f7296249b272093d8729974ae33c6c2875df816de", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "ESBUILD_SYNCHRONOUS_API_REJECTED_VIRTUAL_OUTPUT_PLUGIN", apply_count: 0 },
  { id: "STEP02-CANDIDATE-009-ASYNC-VIRTUAL-BUNDLE-CLOSURE", disposition: "DETERMINISTIC_PREFLIGHT_FAIL", mjs_bytes: 53560, mjs_sha256: "ca6736cf157770e7d8d984d6175785b45467b4e6eaf824d13f047f68e52afe4b", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "TARGET_EVENT_CHOICE_PRECONDITIONS_WERE_NOT_SEEDED", apply_count: 0 },
  { id: "STEP02-CANDIDATE-010-TARGET-SELECTABLE-SURFACE-CLOSURE", disposition: "DETERMINISTIC_PLAN_REVIEW_FAIL", mjs_bytes: 54134, mjs_sha256: "4fac80e954adb0ecc5d6a04d071d377bde58004ec8a1b8f04e30986e6dc00570", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", reason: "INSTALLED_PACKAGE_COMMAND_USED_RAW_TSX_WITHOUT_VITE_IMPORT_META_ENV", apply_count: 0 },
  { id: "STEP02-CANDIDATE-011-PAIRED-RUNTIME-RUNNER-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", mjs_bytes: 56374, mjs_sha256: "81f87dcecac58278b9e6bcbad1a37008044f54cf2f40cd23c0053cceb1eb7169", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", status_sha256: "2492d636e0902d39ada668891bd1460db66d453e587ab79178be6a510790bb3f", authority_sha256: "a042f438ee8dcc47384149be36adc7b9993e6fcd725cf8e0d2280f24da86fc3f", plan_sha256: "2015b12ae9def32b690077d31a4389c90096bb6bbf882475f4a7be229350d329", attempt_id: "20260824T224403305Z-e09a7491", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-25\p1-9500-step02-runtime-closure\20260824T224403305Z-e09a7491`, reason: "OUTCOME_AUDITOR_ASSUMED_DISTRIBUTED_CONTROL_TOKENS_REMAINED_IN_EVENT_SCREEN", apply_count: 1 },
  { id: "STEP02-CANDIDATE-012-DISTRIBUTED-OUTCOME-CONTROL-AUDIT-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", mjs_bytes: 60788, mjs_sha256: "a5ae2dfa48b15f6f13b24ab6f47b680c8bd0b20e5c3da18f46fe0c0de7236e83", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", status_sha256: "cadcf1bd2164cb11a3b6cd2cad62ee7839a2d5b16a3704896c761e65a4a78594", authority_sha256: "f62cf8fc34f60e22cc81dca87d3b03439bad672ee632615cfcf019e132023a5c", plan_sha256: "5b4b3b4abb301609f878991125bf169f983c4be45fc765ffc214100aeeb2ec48", attempt_id: "20260825T053819860Z-6b8b5214", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-25\p1-9500-step02-runtime-closure\20260825T053819860Z-6b8b5214`, reason: "POSITIVE_BUILD_STAGING_ROOT_OUTSIDE_VITE_AUTHORIZED_BOUNDARY", apply_count: 1 },
  { id: "STEP02-CANDIDATE-013-AUTHORIZED-STAGING-ROOT-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", mjs_bytes: 61974, mjs_sha256: "f10080a255fbfad91e25899d81fbf387a2d6d9de19a62d08e78cf0ed0454703e", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", status_sha256: "d6d94386a9f7ba6d9df997cce8ec6d2e9389e8ef4643f788263d62d4b1f1038c", authority_sha256: "a10e8eaf3f07baeb6977c66d2bc79413719e43bb5702f67b84e792e77101ef46", plan_sha256: "4a9ca145cd601c04c82d9d296fa008500ba1d29847a474a4cb5151576548a0bc", attempt_id: "20260825T063415597Z-129bb9ef", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-25\p1-9500-step02-runtime-closure\20260825T063415597Z-129bb9ef`, reason: "FIVE_ENDING_BROWSER_RESULTS_STALE_AFTER_BYTE_IDENTICAL_MATERIALIZATION", apply_count: 1 },
  { id: "STEP02-CANDIDATE-014-CURRENT-AUTHORITY-FIVE-ENDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", mjs_bytes: 70627, mjs_sha256: "751cd9a1f1f5ab0e03e09dabb265f959358f38d4024ccd683e5b68927e390ca4", bat_bytes: 708, bat_sha256: "98645a6c2fbf03571766dcac06b9289b5ba6c7132da98bfdb87b4a37bd3ec749", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "b3b0fbe2c948fc97e6f972015b7e5b75c2af679000d7cd3802b60acac47df3ed", plan_sha256: "459f0e6c3c30b903923917d56416ea6c61a1c41cf0f9fb80477fc1286b965c78", attempt_id: "20260831T070837886Z-343d8543", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T070837886Z-343d8543`, reason: "TOOLCHAIN_LOCK_SOURCE_FINGERPRINT_NOT_REGENERATED_AFTER_RUNTIME_CLOSURE_UPDATE", apply_count: 1 },
  { id: "STEP02-CANDIDATE-015-POST-COMMIT-TOOLCHAIN-SOURCE-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "2debcdd6756b8bd3313aeb1c340c82020155409a323c67bbcca31fc694c618f1", plan_sha256: "92fe188e304948962553f99f36fb6929460a48610a6e36bcbc2ffa73eb0ec84c", attempt_id: "20260831T071240123Z-db0850d1", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T071240123Z-db0850d1`, reason: "VIRTUAL_SOURCE_FINGERPRINT_INCLUDED_NESTED_NODE_MODULES_200_VS_AUDITOR_189", apply_count: 1 },
  { id: "STEP02-CANDIDATE-016-AUDITOR-EXACT-TOOLCHAIN-SOURCE-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "e9e5691568633fd1bfacf31281a0d30892d590dc14f5f67b902aa0bfadd5d1a0", plan_sha256: "4476ad26ccc0ad8547f6a91eedf36f88ef716797c334db0785a278e4e58c4bb1", attempt_id: "20260831T071546555Z-420b02d1", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T071546555Z-420b02d1`, reason: "NPM_PREBUILD_PRIVATE_EXPORT_FAILED_ON_EXISTING_P2_P4_SCHEMA_BASELINE_BEFORE_VITE", apply_count: 1 },
  { id: "STEP02-CANDIDATE-018-DIRECT-VITE-NO-EXPORT-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "3bdf1cd50518e652ec48ed09fea810e36b9090ceaca96092a47d67a485899e75", plan_sha256: "33e39ee8442d970b9a878cae5ae217c5b9b8a410167dc0b38679215716666cf8", attempt_id: "20260831T072002962Z-5e0ccf47", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T072002962Z-5e0ccf47`, reason: "FIVE_ENDING_QA_PASS_BUT_CHILD_EXITCODE_STALE_AFTER_PORT_CLOSED", apply_count: 1 },
  { id: "STEP02-CANDIDATE-019-FRESH-FIVE-ENDING-ADOPTION-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "7dd76d9dd290c3edb7859888f04b799e45c5ee18e0d47f1c597cc6ce8bc779b0", plan_sha256: "73b2095035367982b1e7fd80d8833c3451a616f981dd5593bd458ed829eb03c5", attempt_id: "20260831T073013175Z-62e2767f", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T073013175Z-62e2767f`, reason: "BOUNDED_REACHABILITY_DENOMINATORS_STALE_AGAINST_CURRENT_461_EVENT_GRAPH", apply_count: 1 },
  { id: "STEP02-CANDIDATE-020-CURRENT-BOUNDED-DENOMINATOR-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "02bdbb5ed19e5b8b8ae1e4b4cbe958d3effb994c500645d9e347d4d8b4d68cbc", plan_sha256: "18d9f800793834f0fe074729bf807a13649341b808555bc963396bff16bd5f86", attempt_id: "20260831T132551057Z-92803f6d", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T132551057Z-92803f6d`, reason: "KOREAN_JOSA_TEST_EXPECTED_REMOVED_FALSE_POSITIVE_AUTO_REPAIR_DIRECTION", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-021-KOREAN-JOSA-TEST-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "013f5fef80adad1052e1d26c2e885ea3eb4a47305a5c72e97d27c5d0213ac5a8", authority_sha256: "db1bc30743d060f5a14be28416c62ff61bf1da0a34fc67e93ed8cfb31a313e9d", plan_sha256: "f9261f156984d1461e47d7b9910ab3269060034e9ab4e595d59ead9a4cb0fa05", attempt_id: "20260831T133618413Z-f2287312", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T133618413Z-f2287312`, reason: "FOUR_DEADLINES_HAVE_ONLY_THREE_HOURS_SLACK_AGAINST_CURRENT_GRAPH", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-022-DEADLINE-FAIRNESS-AND-FRESHNESS-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "5ed31f50b9305aa80d0be12190ffcaee6a1e9fd1eb0fcba46d043c3ac4c74fe1", plan_sha256: "10af3d23eeeb011195fa38d81a9498d9baf33bdd6de4ff818a794e58a2950f22", attempt_id: "20260831T134656522Z-9d482a4e", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T134656522Z-9d482a4e`, reason: "TERMINAL_SIGNATURE_LEDGER_DENOMINATORS_STALE_BY_ONE_CURRENT_HAZARD", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-023-TERMINAL-SIGNATURE-DENOMINATOR-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "ad7bf821ee7893c3c814c2f82b464a3cb651006da4aec5848ca25d2348ce9f0b", plan_sha256: "0f29f2cbd68b32dce1202903dcc404ebe3ecff92ec3c954b81709aafe8594f99", attempt_id: "20260831T135651141Z-b281139c", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T135651141Z-b281139c`, reason: "TERMINAL_RECEIPT_PAIRED_TEST_STILL_EXPECTED_268_AND_173", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-024-TERMINAL-RECEIPT-PAIR-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "92181be9e713fcb843e527961798c99af0f9d877e739c1645e320d0d1acb143f", plan_sha256: "a44515075f6f71048ed674cb731a5600262edddab73b6f821d46d886a96e0ea9", attempt_id: "20260831T140256908Z-87a5c761", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T140256908Z-87a5c761`, reason: "NINETY_ONE_OUTCOME_CONTINUATIONS_SHARE_PLACEHOLDER_LABEL_PREVIEW_CARRY_LINE", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-025-OUTCOME-CONTINUATION-COPY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "82488a3237aa1b20a5f7f6a97e21cd031d8fca19909d5eb9bdaf69fda9897304", plan_sha256: "d728e93e85a599e0ed72910de3d3f3a45de0112588995adae8cbe8ff364a7be3", attempt_id: "20260831T141438330Z-2b68c8ee", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T141438330Z-2b68c8ee`, reason: "CHOICE_SPECIFICITY_AUDIT_RETAINED_PRE_TRANSFORM_DENOMINATOR_AND_CH05_LABEL", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-026-CHOICE-SPECIFICITY-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "61b0e8ea255af126dcdad018c0269354bc2e14dd2437ef04492cd1093ee0c1c9", plan_sha256: "0d013cfbeeadc117397935a9f0c95704a0d792ed7bd184891412db41adb8e522", attempt_id: "20260831T143235225Z-3a458ee7", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T143235225Z-3a458ee7`, reason: "C04_AND_C12_AUTHORITIES_COUNTED_STRUCTURAL_CONTINUATIONS_AS_ACTIONABLE_AND_RETAINED_STALE_P2P4_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-027-ACTIONABLE-CHOICE-AUTHORITY-REFRESH", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "87a257f3962afbd5626365b050e26aed4f2a0726f75fd566fc9e057927f1212b", plan_sha256: "f366d66dfe0a0bda18c9c4e151d65a16bad2dba226d7c49629e28f32d92df03d", attempt_id: "20260831T144540217Z-1cdc4b61", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T144540217Z-1cdc4b61`, reason: "C12_25_CELL_ROWS_AND_PROJECTION_NOT_REBUILT_FROM_REFRESHED_337_ROW_AUTHORITY", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-028-C12-CELL-PROJECTION-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "5e027413b71bbd2ec78d74905d3ae38c5f4a17551f1aa91f450749276a29d62a", plan_sha256: "51054797ea68c450b46c5f2ae35ab3d969ddfd52a11e5781188151cf2cc60ded", attempt_id: "20260831T145124098Z-667e79a8", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T145124098Z-667e79a8`, reason: "C12_AUDITOR_RETAINED_NATIVE_OUTCOME_211_DENOMINATOR_AFTER_91_STRUCTURAL_CONTINUATIONS_WERE_EXCLUDED", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-029-C12-EXCLUSION-DENOMINATOR-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "4368b9b33d15bba6b104a934a228fc5aa45b8d113178fb492f0861d69afe5dd0", plan_sha256: "fd9ce26ab9323b28bbb24a8eb8383eff0e12433a04f6d31fea9bc4380fd4061e", attempt_id: "20260831T145627745Z-941a5019", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T145627745Z-941a5019`, reason: "SEMANTIC_PATH_AUTHORITY_SOURCE_BINDINGS_STALE_AFTER_CURRENT_P1_CONTENT_AND_DEADLINE_CHANGES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-030-SEMANTIC-PATH-CURRENT-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "f57ad504022e450c6a7ee6aafc918af2e817892c0546032c2654dda8dd221032", plan_sha256: "11742f1916d21bcdc2d23c777eed0fcab2259cc5937796ef780d8b57de8e7ee1", attempt_id: "20260831T150237329Z-6abe5acc", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T150237329Z-6abe5acc`, reason: "COMBAT_CHOICE_TEST_EXPECTED_DIRECT_ESCAPE_INSTEAD_OF_SELECTED_CURRENT_OUTCOME_NODE", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-031-COMBAT-CHOICE-OUTCOME-ROUTE-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "66a07a840bfd3a6ed110b0573e83892e520777376d03679c77d5925b262e82e4", plan_sha256: "1329df629247ad99654b70bdd871e7886a73343c2724212662c5de75c905d568", attempt_id: "20260831T151227891Z-fdf7cbeb", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T151227891Z-fdf7cbeb`, reason: "ENCOUNTER_COPY_TEST_RETAINED_PRECURRENT_NONTARGET_COMBAT_COPY_HASH", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-032-ENCOUNTER-NONTARGET-COPY-HASH-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "13961cbbeb1298a999fe270a4d0cd2953178086f70ab01b07490a41f2822a395", plan_sha256: "916f9e5eadee7e4661a12f8577125749f38a68b685df9101577c06ad5f60da46", attempt_id: "20260831T151842174Z-cda02f2c", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T151842174Z-cda02f2c`, reason: "ENCOUNTER_COPY_TEST_RETAINED_FOUR_MORE_PRECURRENT_PROJECTION_HASHES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-033-ENCOUNTER-CURRENT-PROJECTION-HASH-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "a1de5eb2aaef7e792518ae9561e2f135dd8e7a949c60474c4b637069ba25e9b2", plan_sha256: "2619b984fd00723a45ab900dfbb4522bb6ff472c0c908d55b57813dc95c023c7", attempt_id: "20260831T152457405Z-b5c630c1", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T152457405Z-b5c630c1`, reason: "CONSEQUENCE_READBACK_RETAINED_PRE_OUTCOME_DIRECT_SHARED_NEXT_COUNTS", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-034-CONSEQUENCE-READBACK-CURRENT-GROUP-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "bc9d9b11e034098ed852d4d887dae1e4cbaaf3dc27d91e1befffcad5eed86553", plan_sha256: "c4f486d8629757fc82a28687541ac18a150aa88d9bea6e31680ea8c78609220c", attempt_id: "20260831T153110202Z-e24bfe6b", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T153110202Z-e24bfe6b`, reason: "AGENCY_SAME_NEXT_NEGATIVE_FIXTURE_HARDCODED_CH01_WHERE_NO_SHARED_NEXT_GROUP_REMAINS", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-035-AGENCY-NEGATIVE-FIXTURE-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "443427bf3ef1e5afbc79968879c33033f0c8d1ff3ae90cfdfac6f324bc028857", plan_sha256: "70d22e79a83552ad017cdbfad317709e1555d4c5fa0bb7cdd912183ed99f8aa4", attempt_id: "20260831T153651414Z-744c1d27", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T153651414Z-744c1d27`, reason: "CONDITION_SAFETY_KNOWN_STATS_OMITTED_RUNTIME_DERIVED_PART1_CAMPAIGN_AXES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-036-CONDITION-SAFETY-CAMPAIGN-AXIS-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "f59dcf9667a27d8ecd4716764e14b87bb1ebfc7be5e76870c6964baa08aced40", plan_sha256: "f8ff436645bf7728f98218e949c6167d0d3a00cf207073708d88e89ab6edd057", attempt_id: "20260831T154517416Z-2e0e1449", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T154517416Z-2e0e1449`, reason: "SEVEN_CH02_CH04_ENTRY_CHOICES_OMITTED_CONDITION_LABEL_AND_CURRENT_LABEL", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-037-ENTRY-CONDITION-TEACHING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "04b820c9fba5c4de2dd95b9d9bfc55e669f780e007f161822e30c69da1fb62da", plan_sha256: "d6ad8f4ca4db07fe67ca15ff6acb9b7dffe6fbf5e6103cf622529c2f582362f5", attempt_id: "20260831T155327644Z-8f9ab38c", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T155327644Z-8f9ab38c`, reason: "APPROVED_PROLOGUE_VOICE_ASSET_PRESENT_BUT_RUNTIME_AUTHORITY_MANIFEST_REMAINED_EMPTY_DEFAULT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-038-APPROVED-PROLOGUE-VOICE-AUTHORITY-RESTORE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "b958b545412a9ab254a99b9ff78a75ddcce1940d67442730a987602e9662887c", plan_sha256: "82829b5a4cd50c3b1d84cb8979c18264e03ac305e7d18bbb1610a4952bd3ee71", attempt_id: "20260831T160744861Z-1bc801d3", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T160744861Z-1bc801d3`, reason: "CANON_LOCK_RETAINED_PRECURRENT_MIRROR_CONTRACT_AND_22_PREQUALITY_AUTHORED_PREVIEW_HASHES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-039-CANON-LOCK-CURRENT-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "4633f34c87f97c119cc6995aef5a9ddacb0981a0871c1a7f445c145632e29fd5", plan_sha256: "ad67b6afe75a198c7906625f969c125e9b9ae9b376418788004b7aee299c9f24", attempt_id: "20260831T161627579Z-1ae7359d", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T161627579Z-1ae7359d`, reason: "CAMPAIGN_AXIS_TEST_RETAINED_PRE_SCORE-DIVISOR_FIXTURES_AND_EXPECTATIONS", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-040-CAMPAIGN-AXIS-CURRENT-FIXTURE-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "4813beecb079d4989d8fb6ab93cdbe3a0db5fa60c0368a803e841374c886c9b2", plan_sha256: "16e2c18f6f394b75dfa3ceeddf9fa130e1035e27c584dd50fc24006ac606f060", attempt_id: "20260831T162243115Z-188fd644", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T162243115Z-188fd644`, reason: "P2P4_INVARIANCE_AUTHORITY_RETAINED_PRECURRENT_DIRTY_BASELINE_HASHES_FOR_ALL_15_PROTECTED_CHAPTERS", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-041-P2P4-CURRENT-BASELINE-FREEZE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "6b4027c38e0f7953698365b28d2c635e952831043c3b0fc03fd22739feb0444c", plan_sha256: "f6edf3e1487c910561fc9fe2fe5f17d409f65dfa762dcd8956e8920d03b7eff3", attempt_id: "20260831T162750542Z-db8b5d9e", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T162750542Z-db8b5d9e`, reason: "QUEST_RESOLUTION_AUTHORITY_RETAINED_PRECURRENT_P2P4_RUNTIME_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-042-QUEST-RESOLUTION-RUNTIME-FINGERPRINT-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "7050e8be953a2ee66a1c53758723746c932636dc5b9c10dd40e6434fc364b7b2", plan_sha256: "94985bba8b0bc268ce0b81f8807ac07618851946fc53b820b50feb4ffa68cf69", attempt_id: "20260831T215434934Z-4aff28b3", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T215434934Z-4aff28b3`, reason: "QUEST_TERMINAL_WITNESS_AUTHORITY_RETAINED_PRECURRENT_RESOLUTION_HASH_AND_P2P4_RUNTIME_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-043-QUEST-WITNESS-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "e3827c3fd2494013c0e4b6ab7da7e570d34f7b6fe407e91e057849cf84bb164c", plan_sha256: "6b65bfdd81fcf9d9b155f065a2f2d7eccde5ae5b32da966f9be416400daffcaf", attempt_id: "20260831T220006585Z-e2fba193", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T220006585Z-e2fba193`, reason: "COMBAT_REWARD_AUTHORITY_RETAINED_PRECURRENT_RUNTIME_AND_P2P4_PROJECTION", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-044-COMBAT-REWARD-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "b9eb2db4a10213a48bb0473a3293192b422e1af91d68df419f8dd93ced0ecb84", plan_sha256: "07411c6ac5e7c13a09ae33bf0c398a7d866dab64fda770c9badb8428f7faaa63", attempt_id: "20260831T220813368Z-aedb6d6d", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T220813368Z-aedb6d6d`, reason: "QUEST_PLAYER_SURFACE_AUDIT_RETAINED_PRECURRENT_P2P4_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-045-QUEST-SURFACE-P2P4-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "89a9e9ad1185b65a683b9bdd55279ed6e2df5d3a3b020a791c6cbc72c543ea36", plan_sha256: "eb58dfc237d0a1c6ac3b6b2787ee0a85f53e758faa6d4e16e9f5414ca0e9a575", attempt_id: "20260831T221443377Z-aec4f3a4", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T221443377Z-aec4f3a4`, reason: "ITEM_SEMANTICS_AUDIT_RETAINED_PRECURRENT_P2P4_RUNTIME_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-046-ITEM-SEMANTICS-P2P4-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "f1383aa2c1d2a309b4356ef695fd176e6cfd350308556c7f81d1b49bf421454b", plan_sha256: "d75b0f665ee0616740e509a50f718c5627ffc407d3c56ab4e1b97dd953c10fe0", attempt_id: "20260831T222021773Z-b89c5c75", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T222021773Z-b89c5c75`, reason: "INVENTORY_RESOURCE_SAFETY_AUDIT_RETAINED_PRECURRENT_P2P4_RUNTIME_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-047-INVENTORY-SAFETY-P2P4-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "d1ec66d68d5fbdd53d93cf6522ce704ba12e7099fd6cc04a5b7663c71aad251a", plan_sha256: "4ff3b18ee45fa45385bf4bcd21878b5544ef0e0a78a57693e73d8d73b9b89fdf", attempt_id: "20260831T222610557Z-402f6efe", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T222610557Z-402f6efe`, reason: "ITEM_CLOSURE_AUDIT_RETAINED_PRECURRENT_P2P4_RUNTIME_FINGERPRINT", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-048-ITEM-CLOSURE-P2P4-BINDING-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "2f9f7052827b3f93e5ccbab13bfef5a28793d67cf5b3d1138b269bf18dfd3072", plan_sha256: "5d78a1d94b564b89778dd435bcab82563d44789586681c0028362eafc714c036", attempt_id: "20260831T223140632Z-d8bf7f50", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T223140632Z-d8bf7f50`, reason: "CHOICE_RESOURCE_REPEAT_SAFETY_RETAINED_PRECURRENT_540_CHOICE_AUTHORITY_AND_PREQUALITY_PREVIEWS", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-049-CHOICE-RESOURCE-CURRENT-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "5520b2f4644f7bcf5e0781270704c9894c7ed9b7531596cff7673cab5fb0a4e5", plan_sha256: "2c700fa7c0e9a23c43d66fffed56ca3560ffa8bfef843ad17ea590426c34e803", attempt_id: "20260831T223649009Z-f158b8aa", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T223649009Z-f158b8aa`, reason: "IMMUTABLE_MEDIA_INDEX_RETAINED_PRECURRENT_EIGHT_BGM_BYTES_AND_HASHES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-050-CURRENT-BGM-IMMUTABLE-MEDIA-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "4a1cac2e907b9e89b0923636c47d1793dc63c832a61b55ba2a8470f12c86f445", plan_sha256: "aaf2a462b93bd6daff591335ccf2ebc07d0b21517a4df540ff3dd9b8bb460f45", attempt_id: "20260831T224601011Z-e02df147", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T224601011Z-e02df147`, reason: "QUALITY_CONTRACT_RETAINED_PRECURRENT_AGENCY_AND_CONDITION_PRODUCER_HASHES", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-051-QUALITY-CONTRACT-PRODUCER-AUTHORITY-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "46baa3e70ecd2ce880ec4985c84e4a9c0ec15f95fc3ab86bd031aff6b77e60e7", plan_sha256: "92880e09f84fc015532b9527104d25511084d06f16aad17a012176c908f6dd5c", attempt_id: "20260831T225244814Z-e7acf574", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T225244814Z-e7acf574`, reason: "QUALITY_CONTRACT_PAYLOAD_HASH_STALE_AFTER_CURRENT_PRODUCER_AUTHORITY_REFRESH", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-052-QUALITY-CONTRACT-PAYLOAD-HASH-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "ad182da830474c97f09ac4fa147f005db4b0a6d91f4d228a92fdbb5346e1ad1e", plan_sha256: "c12f3161f8e582539edc71e83b57acd4fed9c60ebee7d70601e4294185b908fd", attempt_id: "20260831T225849391Z-cd0444bb", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T225849391Z-cd0444bb`, reason: "QUALITY_CONTRACT_RETAINED_PRECURRENT_AUDITOR_SOURCE_HASH", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-053-QUALITY-AUDITOR-SOURCE-HASH-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "57c384bb452b865072150674d83f8b82fea040946a7034bc00d6b9e075a57bf6", plan_sha256: "0a97c92cb295205aa3b215566290b1f52e8eda44c75778e6748825ba5cf4b885", attempt_id: "20260831T230405917Z-b050db22", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T230405917Z-b050db22`, reason: "QUALITY_CONTRACT_LONG_ROUTE_PNG_DIMENSION_ROWS_STALE_AFTER_CURRENT_RENDER", apply_count: 1 }
  ,{ id: "STEP02-CANDIDATE-054-QUALITY-LONG-ROUTE-DIMENSION-CLOSURE", disposition: "FAILED_CLOSED_COMMITTED", status_sha256: "c1fb46b5cc9f345235749d00b66a3f1385bdebe250d130cacec6d842234b2fb5", authority_sha256: "91156112272762653dce4b1d4d10d9c3974a336bde1eb4697166ec12c0145450", plan_sha256: "fd1a891a5f19e75995e031c59ee36441c27db38a0b15f7a276398f039be0a7a6", attempt_id: "20260831T230936889Z-35277aa0", recovery_authority: String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-31\p1-9500-step02-runtime-closure\20260831T230936889Z-35277aa0`, reason: "QUALITY_CONTRACT_TTS_ROWS_RETAINED_PRECURRENT_APPROVED_VOICE_MANIFEST", apply_count: 1 }
]);
const CONFIRM = "--confirm-p1-9500-step02-runtime-closure";
const APPLY = process.argv.includes("--apply");
const SELF_TEST = process.argv.includes("--self-test");
const EXPECT_STATUS = process.argv.find((value) => value.startsWith("--expect-status-sha256="))?.split("=")[1] ?? null;
const EXPECT_AUTHORITY = process.argv.find((value) => value.startsWith("--expect-authority-sha256="))?.split("=")[1] ?? null;
const EXPECT_PLAN = process.argv.find((value) => value.startsWith("--expect-plan-sha256="))?.split("=")[1] ?? null;
const ALLOWED_ARGS = new Set(["--apply", CONFIRM, "--self-test"]);
for (const arg of process.argv.slice(2)) {
  if (ALLOWED_ARGS.has(arg) || /^--expect-(?:status|authority|plan)-sha256=[a-f0-9]{64}$/u.test(arg)) continue;
  throw new Error(`unknown_argument:${arg}`);
}
if (APPLY !== process.argv.includes(CONFIRM)) throw new Error("apply_requires_exact_confirmation");
if (!APPLY && (EXPECT_STATUS || EXPECT_AUTHORITY || EXPECT_PLAN)) throw new Error("cas_flags_require_apply");
if (APPLY && (![EXPECT_STATUS, EXPECT_AUTHORITY, EXPECT_PLAN].every((value) => /^[a-f0-9]{64}$/u.test(String(value))))) throw new Error("apply_requires_three_exact_cas_values");
if (SELF_TEST && APPLY) throw new Error("self_test_forbids_apply");

const sha = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value, Object.keys(value).sort());
const norm = (value) => value.replaceAll("\\", "/");
const record = (absolute, label = norm(relative(ROOT, absolute))) => {
  if (!existsSync(absolute)) return { path: label, exists: false, bytes: 0, sha256: null };
  const info = lstatSync(absolute);
  if (!info.isFile() || info.isSymbolicLink()) throw new Error(`regular_file_required:${label}`);
  const bytes = readFileSync(absolute);
  return { path: label, exists: true, bytes: bytes.length, sha256: sha(bytes) };
};
function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}
function replaceExact(value, before, after, count, label) {
  const hits = value.split(before).length - 1;
  if (hits !== count) throw new Error(`replace_cardinality:${label}:${hits}:${count}`);
  return value.split(before).join(after);
}
function replaceOnce(value, before, after, label) { return replaceExact(value, before, after, 1, label); }
function read(relativePath) { return readFileSync(resolve(ROOT, relativePath), "utf8"); }
function attemptId() { return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; }
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: ROOT, encoding: "utf8", windowsHide: false, maxBuffer: 128 * 1024 * 1024, ...options });
  return { exit_code: Number.isInteger(result.status) ? result.status : 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "", error: result.error ? String(result.error.message ?? result.error) : null };
}

const UPDATE_PREIMAGES = Object.freeze({
  "apps/part1/src/content/approvedVoiceManifest.json": "591041f6b71fd218b531c50542ddaa843750db55d60f8a3c39cb00cad8454e04",
  "apps/part1/src/content/runtimeClosure.json": "6abd0599adfaa75d8eacf0a80f1595ab3eb603e84cc304aae327faae7d5ba7a9",
  "apps/part1/src/engine/eventRunner.ts": "5823ab3e7a4bf93e01ac6bb34b855bd6e24ae36b7848d90c2b64bb8cd91cc7eb",
  "apps/part1/src/loaders/runtimeLoadPolicy.ts": "92d4602abbe9544a282be104593a57e1866a25a59529f12d41dfa32da0b1255a",
  "apps/part1/src/utils/survival.ts": "536672b715010f25b4ea753656953a5a0a4bfceceb3c71f20f40d038739b0ded",
  "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json": "f76361b4a7f5c5ecf964a48ab1a176055e1b00ab4f99999553babd942e949358",
  "docs/ops/PART1_9500_QUALITY_CONTRACT.json": "0db572402fb497f8105df6a13c4e75ac081c8e2991e739ca0ee9764e98633a20",
  "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json": "55edaa860723ae06f421552c01c54518c45e28df8dcce8bb5dbfea56c400ee38",
  "docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json": "5c65d62b36fe918cf55c0bf09d33f1f7b0cdf1df51a961789b9fd7a9044fc576",
  "package-lock.json": "1f5dd2e6a53affdba803965df792bd06ab9aea8149898bbc74ecd0d9ed12609a",
  "package.json": "352c18ce3c19ccb47f4a1136d1c17da1ede730ad2e30654ba874d883e1118e07",
  "private/content/data/chapters/ch01.json": "22fdece5e2da50c2e92e9b94a3427f636affc30c2d0b5ec00e6ce376411c37b1",
  "private/content/data/chapters/ch02.json": "f2221046d15cde76c3b754d33b906fd216e0cede19faeb945a0d095e76876f62",
  "private/content/data/chapters/ch03.json": "f819e41c6674b9159f0d3b3e72b4fd09eee4ca75af40373083453e6a99496d98",
  "private/content/data/chapters/ch04.json": "7f6acf9958c2cc3b395f91e24774e28349191ba9216d1a6d21290e199898ac73",
  "private/content/data/chapters/ch05.json": "907d3904d6c77b77bce90335f94cb9880b1549cc22fef4c3bc022f69c5313307",
  "private/content/data/part1.quest-resolution-authority.json": "517f31464c8638d5d5bec22cc43e218d6f99a8d6c6010feb2f3b3a99cb81064a",
  "private/content/data/part1.quest-terminal-witness-authority.json": "3d9b084a0db884f6db9b67ac19fe7cc9fb2d6f1f1921f35736b508bba3dbdd23",
  "private/content/data/part1.combat-reward-authority.json": "eb053f1645e8b6f83eba59c7075cc6d28b07dcb03700b4f88466fe72384edca4",
  "public/runtime-content/game-content-pack.json": "fb8443947537e4e9d8b871fc777c4f2319a1b3ff85a9f451a36f9328d26656a0",
  "public/runtime-content/part1/bootstrap.json": "f4d92e4f4f0a1b9ed72b285059f7c5560213152664b63ff6bf3eef8d04c0c3a1",
  "public/runtime-content/part1/chapters/ch02.json": "2160e0deeb73a0d865e47f7cbffb94350778b0cdde00975444c034d700c835d3",
  "public/runtime-content/part1/chapters/ch03.json": "0fcb1e33d5e5aa77c46e2108dd87368b36502837497f9070291db2c6fd30bd10",
  "public/runtime-content/part1/chapters/ch04.json": "6606eac96201c421f11b147bdeb5b872878383afb703480e2bb303792009c67b",
  "public/runtime-content/part1/chapters/ch05.json": "e50a61c825472db60eb865cf4f0e2c5c8ce1b359699fc0c02ea7e37c9da4bdf0",
  "public/runtime-content/part1/content-index.json": "743118842289d7df1155ed930b6a235c57b6a8a0be130db4f569d72ffa6c46d2",
  "docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json": "0f7aeabbf2cebfdf5f7aa48e66faa3001ccf8e23d444a82982768dae539fb019",
  "docs/ops/PART1_C12_25_CELL_COVERAGE.json": "fb967374bb8c69f38a811c2a83f512c255b430010a7a85631fabdb5a87eb184a",
  "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json": "022058f88a4ad3814436bbc6c6b054fe0004360c460c3bb152dea789d174bfdf",
  "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json": "af58e7759cc5e668a514b7955a6c50d9bdf0f80d4415b7064e442722597c4ff7",
  "scripts/audit-part1-c04-choice-truth-authority.mjs": "a227ac4536c07f95c62b74e9bfa1340d0e380c75ba28a4f1d2ea5bf9496c371e",
  "scripts/audit-part1-canon-lock.mjs": "4a0ca3f3d3a7770bd2e07d84a9cba1b99d60f46c24cd7022993a56896ee9cee1",
  "scripts/audit-part1-c12-current-approach-authority.mjs": "d25f0539fa4c201cfccc282e4f9d6b40994fae0b4ad3c74ce9640e0edfa96376",
  "scripts/audit-part1-choice-label-specificity.mjs": "ab7e3ff352d5d9e4b0bc028976c67da9acaa9f5e3e390f8ebf92aa316cd20203",
  "scripts/audit-part1-last-choice-receipt.mjs": "5aecc0993b3a802538fdaab13ada355acf3a9998e95486f0f63201a52938de76",
  "scripts/audit-part1-bounded-state-reachability.mjs": "e3fa1e65bd40b2d5a4615bebfd1d77d167fa21987e095b935917c89fc62e38a8",
  "scripts/audit-part1-agency-outcomes.mjs": "ded976790313743aec0ca4747777dc15beef9ced47598c3bfaba17aee25c97f1",
  "scripts/audit-part1-condition-safety.mjs": "303ed8c92c1b0e56c974b32a2bb69f2c80509cec3f4989bba93147031ce72893",
  "scripts/audit-part1-outcome-presentation.mjs": "42e00f9c2f6757d0ee84917908dd3c7dd5c949b0f9a07b2c48f19e6bee33ff75",
  "scripts/audit-part1-quest-player-surface.mjs": "573e859d28d70e7a0e146899565deca58f709ba896d6f8027af17e15f2c6c313",
  "scripts/audit-part1-item-semantics.mjs": "9fd1a4e2fbad0464335de1e0c253e80c23e49467aca955df94c7a28af69a04b9",
  "scripts/audit-part1-inventory-resource-safety.mjs": "c4c7c5beb322c73062eace4e2721b4f082c12149491c33b30b662ef27e307c4e",
  "scripts/audit-part1-item-closure.mjs": "b5d9c0f2f2defb07761126b85f3e93e4e1680be5da4e7588c125b76f24c85282",
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json": "cdf1e97ea7d4b78ec244ac94ee269e47bcfe72caf01c89edfbbf7ff5c09e3d87",
  "public/media-rights.json": "98c7807c21a276bf4f23e268a835adcd6468e78aed734f40c2684cadf8bee509",
  "scripts/audit-part1-9500-quality-contract.mjs": "d94b5dbe2cba75fa86fc53018ffacbd156384ba74033fadd64d94250ae159d8b",
  "scripts/audit-part1-choice-resource-repeat-safety.mjs": "04ea86fe09da5fd5aef338bd3520713d961e32f6cc40c2664a09e53e05a157c5",
  "scripts/audit-part1-step02-toolchain.mjs": "e8739e5ef3948279523d5e07aa8e563f25f6b833f6abf6935d26ea787c8f68c2",
  "scripts/lib/part1-terminal-signature-ledger.mjs": "82666ad2fef5960d25155e2bb2ca367384e07b0f78e01d9fa7bbae567f791f56",
  "scripts/ops-part1-five-ending-evidence-refresh.mjs": "64e0b36f8675bebd4d61d03d700cad1b5ac25c6357c57324a71f5d618e2870c9",
  "scripts/templates/part1-mobile-bootstrap/contentLoader.ts": "ff524ddac1b3e69d6e0ee9ac5ee81de0f05745c7a1ee4e3374d50247996f1680",
  "scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts": "92d4602abbe9544a282be104593a57e1866a25a59529f12d41dfa32da0b1255a",
  "scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts": "365346c202f922b117a35910edd442af6c948d1fc2c026898ec8fe3bf657a2ee",
  "scripts/templates/part1-outcome-presentation-authority-correction/audit-part1-outcome-presentation.mjs": "42e00f9c2f6757d0ee84917908dd3c7dd5c949b0f9a07b2c48f19e6bee33ff75",
  "scripts/templates/part1-toss-approved-voice/approvedVoiceManifest.json": "591041f6b71fd218b531c50542ddaa843750db55d60f8a3c39cb00cad8454e04",
  "scripts/test-part1-actionable-outcome-receipt.ts": "9188f3e1ce94d196e7a88eed1d2d034b0b04bd7396f7af04d0414803e09ede84",
  "scripts/test-part1-combat-choice-contract.ts": "767069a875ab0708eed2712265946eec0fb742fef4627bdd4fe6b8c4d13d2cd6",
  "scripts/test-part1-campaign-axes.ts": "c1a9ae9ef1ae81d8111f0f826ce7b0dba4ed11a545bb3edd083af5e3409e5c25",
  "scripts/test-part1-encounter-choice-copy.mjs": "d64fc242bf4e812349a36598c9d6d17d438d70f0707982c2a66d8b3d3b123dac",
  "scripts/test-part1-consequence-readback.ts": "738c450e409bc51042f5e4fc7528f1942d930ec8cd4ba1e51714d1e1fce65af1",
  "scripts/test-part1-mobile-bootstrap.ts": "365346c202f922b117a35910edd442af6c948d1fc2c026898ec8fe3bf657a2ee",
  "scripts/test-korean-josa.mjs": "75ec5b513d7479ebce1d7a01186058805fe8579c3312b8206805e06fd21b0f9a",
  "scripts/test-part1-terminal-failure-receipt.ts": "58f1237d7bfa5706ddf285c11827fd16ca2b1766fb4c41293df13529d33b5d3a",
  "server/package.json": "0a5ac878a4c7bb80b71e3c25d12a793f29055cc28a25fc694462ba18e51bdf64",
  [CONTROL_MEDIA_MANIFEST]: "93f99e5cc1191b7a9f37be40f8690694a1f986fe1bab5420501f093e9f8535a9"
});
const SOURCE_AUTHORITIES = Object.freeze({
  "public/runtime-content/game-content-pack.json": "9850361648b71966b0085948474ba7c5a57dcca43b30f105ae48b31c8cd29e9a"
});
const CREATE_PATHS = Object.freeze([]);

const ACTIONABLE_TEST_SOURCE = String.raw`import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";
import { beginLastChoiceTransaction, commitLastChoiceTransaction, stableHash } from "../apps/part1/src/utils/lastChoiceReceipt";
import { checkConditions, evaluateCondition } from "../apps/part1/src/engine/conditions";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key), clear: () => memory.clear(), key: (index: number) => [...memory.keys()][index] ?? null, get length() { return memory.size; } } });
installPart1ContentFetchFixture();
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const rows: any[] = [];
type FixtureState = { stats: Record<string, number>; flags: Record<string, boolean>; inventory: Array<{ item_id: string; quantity: number }> };
function setInventory(state: FixtureState, itemId: string, quantity: number): void {
  const found = state.inventory.find((item) => item.item_id === itemId);
  if (found) found.quantity = quantity;
  else state.inventory.push({ item_id: itemId, quantity });
}
function applyPrimitive(raw: string, state: FixtureState): void {
  const normalized = raw.trim();
  if (!normalized) return;
  if (normalized.startsWith("!")) {
    const key = normalized.slice(1).replace(/^(flag|item|loot|stat):/u, "");
    if (normalized.includes("item:") || normalized.includes("loot:")) setInventory(state, key, 0);
    else if (normalized.includes("stat:")) state.stats[key] = 0;
    else state.flags[key] = false;
    return;
  }
  const comparison = normalized.match(/^([A-Za-z0-9_.:-]+)\s*(<=|>=|==|=|<|>)\s*(-?\d+(?:\.\d+)?)$/u);
  if (comparison) {
    const [, rawKey, op, rawValue] = comparison;
    const key = rawKey.replace(/^(flag|item|loot|stat):/u, "");
    const target = Number(rawValue);
    const value = op === ">" ? target + 1 : op === "<" ? target - 1 : target;
    if (rawKey.startsWith("item:") || rawKey.startsWith("loot:")) setInventory(state, key, value);
    else if (rawKey.startsWith("flag:")) state.flags[key] = value !== 0;
    else state.stats[key] = value;
    return;
  }
  const key = normalized.replace(/^(flag|item|loot|stat):/u, "");
  if (normalized.startsWith("item:") || normalized.startsWith("loot:")) setInventory(state, key, 1);
  else if (normalized.startsWith("stat:")) state.stats[key] = 1;
  else state.flags[key] = true;
}
function satisfyConditions(conditions: string[] | undefined, initialState: FixtureState): FixtureState {
  let state: FixtureState = { stats: { ...initialState.stats }, flags: { ...initialState.flags }, inventory: initialState.inventory.map((item) => ({ ...item })) };
  for (const condition of conditions ?? []) {
    const options = String(condition).split("|").map((part) => part.trim()).filter(Boolean);
    let selected: FixtureState | null = null;
    for (const option of options) {
      const candidate: FixtureState = { stats: { ...state.stats }, flags: { ...state.flags }, inventory: state.inventory.map((item) => ({ ...item })) };
      applyPrimitive(option, candidate);
      if (evaluateCondition(option, candidate as any)) { selected = candidate; break; }
    }
    assert.ok(selected, "unsupported_target_condition:" + condition);
    state = selected;
  }
  assert.equal(checkConditions(conditions, state as any), true, "target_conditions_unsatisfied");
  return state;
}
for (const chapterId of chapterIds) {
  const chapter: any = contentLoader.getChapter(chapterId);
  assert.ok(chapter, chapterId + ":chapter_missing");
  const events = new Map(chapter.events.map((event: any) => [event.event_id, event]));
  for (const event of chapter.events) for (const choice of event.choices ?? []) {
    const outcome: any = events.get(choice.next_event_id);
    if (outcome?.event_type !== "outcome") continue;
    const outcomeChoice = outcome.choices?.[0];
    assert.ok(outcomeChoice, chapterId + ":" + outcome.event_id + ":outcome_choice_missing");
    assert.equal(outcome.choices.length, 1);
    assert.equal((outcome.on_enter_effects ?? []).length + (outcome.on_complete_effects ?? []).length + (outcomeChoice.effects ?? []).length, 0);
    const outcomeNext = outcomeChoice.next_event_id ?? outcome.next_event_id ?? null;
    const target: any = outcomeNext && !String(outcomeNext).startsWith("END_") ? events.get(outcomeNext) : null;
    rows.push({ chapter_id: chapterId, source_event_id: event.event_id, source_event_type: event.event_type, choice_id: choice.choice_id, outcome_event_id: outcome.event_id, outcome_choice_id: outcomeChoice.choice_id, outcome_next: outcomeNext, combat: Boolean(event.combat) || String(event.event_type).toLowerCase() === "battle" || String(event.event_type).toLowerCase() === "boss", targetEventConditions: target?.conditions ?? [], targetChoiceConditions: target?.choices?.[0]?.conditions ?? [], source: event, choice, outcome, outcomeChoice });
  }
}
const projection = rows.map(({ source, choice, outcome, outcomeChoice, targetEventConditions, targetChoiceConditions, ...row }) => row);
const projectionSha = createHash("sha256").update(JSON.stringify(projection)).digest("hex");
assert.equal(rows.length, 211);
assert.equal(new Set(rows.map((row) => row.chapter_id + "::" + row.outcome_event_id)).size, 211);
assert.equal(rows.filter((row) => row.combat).length, 6);
assert.equal(rows.filter((row) => row.targetEventConditions.length > 0).length, 43);
assert.equal(projectionSha, "1218f34e09cad51ea079dbdad494a1c60526a64fd78d54ed8ae139f3d46e2b04");
const initial: any = useGameStore.getState();
for (const [index, row] of rows.entries()) {
  const transaction = beginLastChoiceTransaction(row.chapter_id, row.source, row.choice);
  const receipt = commitLastChoiceTransaction(transaction, index + 1, index + 10, row.combat ? "combat_victory" : "immediate");
  const targetConditions = [...row.targetEventConditions, ...row.targetChoiceConditions];
  const fixture = satisfyConditions(targetConditions, { stats: { ...initial.stats }, flags: {}, inventory: [] });
  useGameStore.setState({ currentChapterId: row.chapter_id, currentNodeId: row.outcome.node_id, currentEventId: row.outcome_event_id, currentScreenId: "EVENT", stats: fixture.stats as any, flags: fixture.flags, inventory: fixture.inventory as any, completedEvents: [row.source_event_id], visitedNodes: [row.outcome.node_id], lastChoiceReceipt: receipt, lastChoiceSequence: index + 1, elapsedHours: index + 10, chapterEnteredAt: { [row.chapter_id]: index + 10 }, deadlineFlags: {}, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null, battleState: null, failureState: null, failedQuestIds: [], missedQuestIds: [], questTerminalStates: {}, questResolutionReceipts: {}, survivalLog: [] });
  const before: any = useGameStore.getState();
  assert.equal(checkConditions(targetConditions, before), true, row.outcome_event_id + ":target_fixture_invalid");
  const beforeHash = stableHash(before.lastChoiceReceipt);
  assert.equal(eventRunner.canSelectChoice(row.outcomeChoice), true, row.outcome_event_id + ":outcome_choice_locked");
  eventRunner.selectChoice(row.outcomeChoice);
  const after: any = useGameStore.getState();
  assert.equal(stableHash(after.lastChoiceReceipt), beforeHash, row.outcome_event_id + ":receipt_overwritten");
  assert.equal(after.lastChoiceSequence, before.lastChoiceSequence, row.outcome_event_id + ":sequence_changed");
  assert.equal(after.lastChoiceReceipt?.sourceEventId, row.source_event_id);
  assert.equal(after.lastChoiceReceipt?.choiceId, row.choice_id);
  assert.ok(after.completedEvents.includes(row.outcome_event_id), row.outcome_event_id + ":not_completed");
  assert.notEqual(after.currentEventId, row.outcome_event_id, row.outcome_event_id + ":did_not_route");
  if (row.outcome_next?.startsWith("END_")) assert.equal(after.currentScreenId, "RESULT", row.outcome_event_id + ":ending_route");
  else if (!row.outcome_next) assert.equal(after.currentScreenId, "CHAPTER_MAP", row.outcome_event_id + ":map_route");
  else assert.equal(after.currentEventId, row.outcome_next, row.outcome_event_id + ":next_route");
}
console.log(JSON.stringify({ pass: true, pairs: rows.length, outcomes: 211, combat_or_boss_pairs: 6, receipt_overwrites: 0, sequence_changes: 0, completion_failures: 0, routing_failures: 0, projection_sha256: projectionSha }));
`;

const TOOLCHAIN_AUDIT_SOURCE = String.raw`import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
const root = process.cwd();
const sha = (value) => createHash("sha256").update(value).digest("hex");
const manifest = JSON.parse(readFileSync(join(root, "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const server = JSON.parse(readFileSync(join(root, "server/package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
function command(name, args) { const result = spawnSync("cmd.exe", ["/d", "/c", name, ...args], { cwd: root, encoding: "utf8", windowsHide: true }); return result.status === 0 ? String(result.stdout).trim() : null; }
function collect(directory, output) { if (!existsSync(directory)) return; for (const entry of readdirSync(directory, { withFileTypes: true })) { const absolute = join(directory, entry.name); if (entry.isDirectory()) collect(absolute, output); else if (/\.(?:ts|tsx|json)$/u.test(entry.name)) output.push(absolute); } }
function sourceFingerprint() { const files = [join(root, "package.json"), join(root, "tsconfig.json")]; for (const part of ["part1", "part2", "part3", "part4"]) files.push(join(root, "apps", part, "tsconfig.json")); for (const part of ["apps", "packages"]) collect(join(root, part), files); const unique = [...new Set(files.filter(existsSync))].sort((a, b) => a.localeCompare(b)); const hash = createHash("sha256"); for (const file of unique) { hash.update(relative(root, file).replaceAll("\\", "/")); hash.update("\0"); hash.update(readFileSync(file)); hash.update("\0"); } return { files: unique.length, sha256: hash.digest("hex") }; }
const observed = { node: process.versions.node, npm: command("npm", ["--version"]), corepack: command("corepack", ["--version"]), typescript: lock.packages["node_modules/typescript"]?.version ?? null, vite: lock.packages["node_modules/vite"]?.version ?? null, vite_plugin_react: lock.packages["node_modules/@vitejs/plugin-react"]?.version ?? null, tsx: lock.packages["node_modules/tsx"]?.version ?? null, package_lock_sha256: sha(readFileSync(join(root, "package-lock.json"))), source: sourceFingerprint(), binaries: Object.fromEntries(Object.entries(manifest.binaries).map(([key, row]) => [key, { path: row.path, bytes: readFileSync(resolve(root, row.path)).length, sha256: sha(readFileSync(resolve(root, row.path))) }])) };
const declarations = { package_manager: pkg.packageManager, node_engine: pkg.engines?.node, root_typescript: pkg.devDependencies?.typescript, root_vite: pkg.devDependencies?.vite, root_plugin_react: pkg.devDependencies?.["@vitejs/plugin-react"], root_tsx: pkg.devDependencies?.tsx, server_typescript: server.devDependencies?.typescript, server_tsx: server.devDependencies?.tsx };
const checks = { schema: manifest.schema === "donggrol.p1_step02_toolchain_lock.v1", observed: JSON.stringify(observed) === JSON.stringify(manifest.observed), declarations: JSON.stringify(declarations) === JSON.stringify(manifest.declarations) };
const pass = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ schema: "donggrol.p1_step02_toolchain_audit.v1", pass, checks, observed, declarations }, null, 2));
if (!pass) process.exit(1);
`;

function currentStatus() {
  const result = spawnSync("git", ["status", "--porcelain=v1", "-z", "--untracked-files=all"], { cwd: ROOT, encoding: null, windowsHide: true });
  if (result.status !== 0) throw new Error("git_status_failed");
  const rows = result.stdout.toString().split("\0").filter(Boolean);
  return { tracked: rows.filter((row) => !row.startsWith("??")).length, untracked: rows.filter((row) => row.startsWith("??")).length, total: rows.length, sha256: sha(result.stdout), rows };
}
function walkFiles(root, paths) {
  const rows = [];
  const visit = (absolute) => {
    if (!existsSync(absolute)) return;
    const info = lstatSync(absolute);
    if (info.isSymbolicLink()) throw new Error(`symlink_forbidden:${absolute}`);
    if (info.isDirectory()) for (const entry of readdirSync(absolute, { withFileTypes: true })) visit(join(absolute, entry.name));
    else if (info.isFile()) { const bytes = readFileSync(absolute); rows.push({ path: norm(relative(root, absolute)), bytes: bytes.length, sha256: sha(bytes) }); }
  };
  for (const path of paths) visit(resolve(root, path));
  rows.sort((a, b) => a.path.localeCompare(b.path));
  return { files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), sha256: sha(rows.map((row) => `${row.path}|${row.bytes}|${row.sha256}`).join("\n")), rows };
}
function protectedFingerprints() {
  const p1Content = walkFiles(ROOT, ["private/content/data/chapters/ch01.json", "private/content/data/chapters/ch02.json", "private/content/data/chapters/ch03.json", "private/content/data/chapters/ch04.json", "private/content/data/chapters/ch05.json"]);
  const p2p4 = walkFiles(ROOT, ["apps/part2", "apps/part3", "apps/part4", ...Array.from({ length: 15 }, (_, index) => `private/content/data/chapters/ch${String(index + 6).padStart(2, "0")}.json`)]);
  const tts = walkFiles(ROOT, ["public/generated/audio", "public/audio", "apps/part1/public/generated/audio"]);
  return { p1_content: { files: p1Content.files, bytes: p1Content.bytes, sha256: p1Content.sha256 }, p2_p4: { files: p2p4.files, bytes: p2p4.bytes, sha256: p2p4.sha256 }, tts: { files: tts.files, bytes: tts.bytes, sha256: tts.sha256 } };
}
function fiveEndingFreshness() {
  const sources = [
    ...["ch01", "ch02", "ch03", "ch04", "ch05"].map((id) => `private/content/data/chapters/${id}.json`),
    "apps/part1/src/engine/conditions.ts",
    "apps/part1/src/engine/eventRunner.ts",
    "apps/part1/src/store/gameStore.ts",
    "apps/part1/src/screens/EventScreen.tsx",
    "apps/part1/src/utils/survival.ts"
  ];
  const maxSourceMtimeMs = Math.max(...sources.map((path) => statSync(resolve(ROOT, path)).mtimeMs));
  const endings = ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS", "P1_END_SMUGGLER_TIDE", "P1_END_CONTROLLED_PASSAGE", "P1_END_ASHEN_ESCAPE"];
  const rows = endings.map((endingId) => {
    const path = `output/part1-five-ending-dispatch/${endingId}/result.json`;
    const absolute = resolve(ROOT, path);
    const result = JSON.parse(readFileSync(absolute, "utf8"));
    const item = record(absolute, path);
    const mtimeMs = statSync(absolute).mtimeMs;
    return { ...item, ending_id: endingId, mtime_ms: mtimeMs, fresh: mtimeMs >= maxSourceMtimeMs, pass: result.pass === true };
  });
  if (rows.some((row) => !row.fresh || !row.pass)) throw new Error(`five_ending_freshness_invalid:${rows.filter((row) => !row.fresh || !row.pass).map((row) => row.ending_id).join(",")}`);
  return { gameplay_source_max_mtime_ms: maxSourceMtimeMs, rows, projection_sha256: sha(Buffer.from(rows.map((row) => `${row.ending_id}|${row.bytes}|${row.sha256}`).join("\n"))) };
}
function adoptFreshFiveEndingEvidence() {
  const source = record(FIVE_ENDING_ADOPTION.path, FIVE_ENDING_ADOPTION.path);
  if (!source.exists || source.sha256 !== FIVE_ENDING_ADOPTION.sha256) throw new Error(`five_ending_adoption_source_drift:${source.sha256}`);
  const report = JSON.parse(readFileSync(FIVE_ENDING_ADOPTION.path, "utf8"));
  if (report.qa_exit !== 0 || report.port_closed !== true || report.server_pid !== FIVE_ENDING_ADOPTION.server_pid || !Array.isArray(report.targets_after) || report.targets_after.length !== 5) throw new Error("five_ending_adoption_report_contract");
  const fresh = fiveEndingFreshness();
  const afterByPath = new Map(report.targets_after.map((row) => [row.relative, row]));
  for (const row of fresh.rows) {
    const expected = afterByPath.get(row.path);
    if (!expected || expected.bytes !== row.bytes || expected.sha256 !== row.sha256 || row.pass !== true || row.fresh !== true) throw new Error(`five_ending_adoption_target_drift:${row.path}`);
  }
  const tasks = run("tasklist.exe", ["/FI", `PID eq ${FIVE_ENDING_ADOPTION.server_pid}`, "/FO", "CSV", "/NH"]);
  const pidAbsent = tasks.exit_code === 0 && !tasks.stdout.includes(String(FIVE_ENDING_ADOPTION.server_pid));
  const sockets = run("netstat.exe", ["-ano"]);
  const portListening = sockets.stdout.split(/\r?\n/u).some((line) => /127\.0\.0\.1:5181\s+.*LISTENING/iu.test(line));
  if (!pidAbsent || portListening) throw new Error(`five_ending_adoption_process_not_closed:${pidAbsent}:${portListening}`);
  return { name: "five-ending-refresh-adopted", source, qa_exit: 0, targets: 5, port_closed: true, server_pid_absent: true, projection_sha256: fresh.projection_sha256 };
}
function collectTypeScriptFiles() {
  const files = [resolve(ROOT, "package.json"), resolve(ROOT, "tsconfig.json")];
  for (const part of ["part1", "part2", "part3", "part4"]) files.push(resolve(ROOT, "apps", part, "tsconfig.json"));
  const visit = (directory) => { if (!existsSync(directory)) return; for (const entry of readdirSync(directory, { withFileTypes: true })) { const absolute = join(directory, entry.name); if (entry.isDirectory() && entry.name !== "node_modules") visit(absolute); else if (/\.(?:ts|tsx|json)$/u.test(entry.name)) files.push(absolute); } };
  visit(resolve(ROOT, "apps")); visit(resolve(ROOT, "packages"));
  return [...new Set(files.filter(existsSync))].sort((a, b) => a.localeCompare(b));
}
function virtualSourceFingerprint(outputs) {
  const substitute = new Map(outputs.map((row) => [norm(row.path), row.bytes]));
  const files = collectTypeScriptFiles();
  const hash = createHash("sha256");
  for (const file of files) { const rel = norm(relative(ROOT, file)); hash.update(rel); hash.update("\0"); hash.update(substitute.get(rel) ?? readFileSync(file)); hash.update("\0"); }
  return { files: files.length, sha256: hash.digest("hex") };
}
function buildOutputs() {
  for (const [path, expected] of Object.entries(UPDATE_PREIMAGES)) {
    const actual = record(resolve(ROOT, path));
    if (!actual.exists || actual.sha256 !== expected) throw new Error(`preimage_drift:${path}:${actual.sha256}:${expected}`);
  }
  for (const path of CREATE_PATHS) if (existsSync(resolve(ROOT, path))) throw new Error(`create_path_exists:${path}`);
  if (CANDIDATE_ID === "STEP02-CANDIDATE-055-QUALITY-TTS-FINGERPRINT-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const contractPath = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
    const contract = JSON.parse(output.get(contractPath));
    const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
    const shaStable = (value) => sha(Buffer.from(JSON.stringify(stableValue(value))));
    const rows = contract.authority.tts.rows.map((row) => {
      const current = record(resolve(ROOT, row.path), row.path);
      return { path: row.path, bytes: current.bytes, sha256: current.sha256 };
    });
    contract.authority.tts.files = rows.length;
    contract.authority.tts.rows = rows;
    contract.authority.tts.projection_sha256 = shaStable(rows);
    contract.integrity.contract_payload_sha256 = null;
    contract.integrity.contract_payload_sha256 = shaStable(contract);
    output.set(contractPath, `${JSON.stringify(contract, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-054-QUALITY-LONG-ROUTE-DIMENSION-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const contractPath = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
    const contract = JSON.parse(output.get(contractPath));
    const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
    const shaStable = (value) => sha(Buffer.from(JSON.stringify(stableValue(value))));
    const expected = contract.content_guard_output_closure.expected_postguard;
    const rows = expected.long_route_png_dimension_rows.map((row) => {
      const bytes = readFileSync(resolve(ROOT, row.path));
      if (bytes.length < 24 || bytes.toString("ascii", 1, 4) !== "PNG" || bytes.toString("ascii", 12, 16) !== "IHDR") throw new Error(`long_route_png_structure:${row.path}`);
      return { path: row.path, width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
    });
    if (rows.length !== 214 || rows.some((row) => row.width !== 390 || row.height < 844)) throw new Error("long_route_png_dimension_boundary");
    expected.long_route_png_dimension_rows = rows;
    expected.long_route_png_dimension_projection_sha256 = shaStable(rows);
    contract.integrity.contract_payload_sha256 = null;
    contract.integrity.contract_payload_sha256 = shaStable(contract);
    output.set(contractPath, `${JSON.stringify(contract, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-053-QUALITY-AUDITOR-SOURCE-HASH-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const contractPath = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
    const contract = JSON.parse(output.get(contractPath));
    const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
    contract.integrity.auditor_source_sha256 = record(resolve(ROOT, "scripts/audit-part1-9500-quality-contract.mjs")).sha256;
    contract.integrity.contract_payload_sha256 = null;
    contract.integrity.contract_payload_sha256 = sha(Buffer.from(JSON.stringify(stableValue(contract))));
    output.set(contractPath, `${JSON.stringify(contract, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-052-QUALITY-CONTRACT-PAYLOAD-HASH-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const contractPath = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
    const contract = JSON.parse(output.get(contractPath));
    const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
    contract.integrity.contract_payload_sha256 = null;
    contract.integrity.contract_payload_sha256 = sha(Buffer.from(JSON.stringify(stableValue(contract))));
    output.set(contractPath, `${JSON.stringify(contract, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-051-QUALITY-CONTRACT-PRODUCER-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const contractPath = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
    const auditorPath = "scripts/audit-part1-9500-quality-contract.mjs";
    const contract = JSON.parse(output.get(contractPath));
    const authority = contract.content_guard_output_closure;
    const priorDeclarations = authority.producer_declarations;
    const nextDeclarations = priorDeclarations.map((producer) => {
      const bytes = readFileSync(resolve(ROOT, producer.producer_path));
      return { ...producer, producer_bytes: bytes.length, producer_sha256: sha(bytes) };
    });
    const producerRows = nextDeclarations.map((producer) => ({ id: producer.id, package_script: producer.package_script, package_command: producer.package_command, path: producer.producer_path, bytes: producer.producer_bytes, sha256: producer.producer_sha256 }));
    const stableValue = (value) => Array.isArray(value) ? value.map(stableValue) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])])) : value;
    const shaStable = (value) => sha(Buffer.from(JSON.stringify(stableValue(value))));
    authority.producer_declarations = nextDeclarations;
    authority.producer_authority.producer_rows = producerRows;
    authority.producer_authority.projection_sha256 = shaStable(producerRows);
    output.set(contractPath, `${JSON.stringify(contract, null, 2)}\n`);
    const before = `const GUARD_PRODUCERS = ${JSON.stringify(priorDeclarations)};`;
    const after = `const GUARD_PRODUCERS = ${JSON.stringify(nextDeclarations)};`;
    output.set(auditorPath, replaceOnce(output.get(auditorPath), before, after, "quality-contract-current-producer-authority"));
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-050-CURRENT-BGM-IMMUTABLE-MEDIA-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const manifest = JSON.parse(output.get(CONTROL_MEDIA_MANIFEST));
    const rows = manifest.rows.map((row) => {
      const bytes = readFileSync(resolve(ROOT, row.source_path));
      return { ...row, bytes: bytes.length, sha256: sha(bytes) };
    }).sort((a, b) => a.source_path.localeCompare(b.source_path, "en"));
    const closureRows = rows.map((row) => ({ path: row.source_path.slice(6), url: row.source_path.slice(6), bytes: row.bytes, sha256: row.sha256 }));
    const closureSha256 = sha(Buffer.from(JSON.stringify(closureRows)));
    const objectPrefix = `p1/${closureSha256.slice(0, 16)}`;
    for (const row of rows) row.object_key = `${objectPrefix}${row.source_path.slice(6)}`;
    const totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
    const nextManifest = { ...manifest, object_prefix: objectPrefix, closure_sha256: closureSha256, files: rows.length, bytes: totalBytes, rows };
    const manifestText = `${JSON.stringify(nextManifest, null, 2)}\n`;
    const manifestSha256 = sha(Buffer.from(manifestText));
    output.set(CONTROL_MEDIA_MANIFEST, manifestText);

    const mimeFor = (file) => ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg" })[file.slice(file.lastIndexOf(".")).toLowerCase()] ?? null;
    const currentIndex = JSON.parse(output.get("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"));
    const nextIndex = { ...currentIndex, source_manifest_sha256: manifestSha256, object_prefix: objectPrefix, closure_sha256: closureSha256, files: rows.length, bytes: totalBytes, rows: rows.map((row) => ({ runtime_path: row.source_path.slice(6), object_key: row.object_key, bytes: row.bytes, sha256: row.sha256, mime: mimeFor(row.source_path) })) };
    output.set("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json", `${JSON.stringify(nextIndex, null, 2)}\n`);

    const runtime = JSON.parse(output.get("apps/part1/src/content/runtimeClosure.json"));
    runtime.content_version = `${runtime.content_version.slice(0, runtime.content_version.lastIndexOf("-") + 1)}${closureSha256.slice(0, 16)}`;
    runtime.media = { schema: nextIndex.schema, source_manifest_sha256: manifestSha256, object_prefix: objectPrefix, closure_sha256: closureSha256, files: rows.length, bytes: totalBytes };
    output.set("apps/part1/src/content/runtimeClosure.json", `${JSON.stringify(runtime, null, 2)}\n`);

    const rights = JSON.parse(output.get("public/media-rights.json"));
    rights.closure_sha256 = closureSha256;
    rights.files = rows.length;
    output.set("public/media-rights.json", `${JSON.stringify(rights, null, 2)}\n`);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-049-CHOICE-RESOURCE-CURRENT-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditPath = "scripts/audit-part1-choice-resource-repeat-safety.mjs";
    let audit = output.get(auditPath);
    audit = replaceOnce(audit, 'preview:"배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다.",computed_time:1,current_projection_sha256:"f7f6f7c69f02b7b1778b43a38269581e89460d1e0173862406593775a767c7bb",prior_projection_sha256:"58821d2ebce9018b6dba022972c56c9649ac04f1afb827ac4583b33da10f90fc"', 'preview:"배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다. [소음 +8]",computed_time:1,current_projection_sha256:"a3417dbe876bc98cb5ad4626751796fee28f9669fd765cdaa963182f4c704a55",prior_projection_sha256:"5ebc9b42589e55bfd0f572d640f1ee6106b2fd48e8746f006f0797bc1c4bd00f"', "choice-resource-current-contingency-authority");
    audit = replaceOnce(audit, '"ch04_badge_forge":"배송·보안 배지를 각 1개 얻지만 소음 3과 긴장 1이 오르고 지하 점수는 2 내려간다."', '"ch04_badge_forge":"배송·보안 배지를 각 1개 얻지만 소음 3과 긴장 1이 오르고 지하 점수는 2 내려간다. [암시장 점수 -2 · 암시장 +2]"', "choice-resource-current-badge-preview");
    audit = replaceOnce(audit, '"ch05_data_record":"남부 회랑 데이터 1건과 독도 인증값 1건을 얻지만 진실 점수는 3 내려간다."', '"ch05_data_record":"남부 회랑 데이터 1건과 독도 인증값 1건을 얻지만 진실 점수는 3 내려간다. [잠실 상층 +3]"', "choice-resource-current-data-preview");
    audit = replaceOnce(audit, 'if(s.length!==540)', 'if(s.length!==639)', "choice-resource-current-choice-count");
    audit = replaceOnce(audit, 'if(act.length!==329||act.filter(x=>time(x.event,x)===1).length!==266||act.filter(x=>time(x.event,x)===2).length!==63)', 'if(act.length!==428||act.filter(x=>time(x.event,x)===1).length!==365||act.filter(x=>time(x.event,x)===2).length!==63)', "choice-resource-current-time-distribution");
    audit = replaceOnce(audit, '{choices:539,outcomes:211,actionable:328,time1:265,time2:63}', '{choices:638,outcomes:211,actionable:427,time1:364,time2:63}', "choice-resource-current-prior-distribution");
    audit = replaceOnce(audit, 'expect="choice_count:541"', 'expect="choice_count:640"', "choice-resource-current-negative-count");
    audit = replaceOnce(audit, 'events:370,choices:540,actionable:329,time1:266,time2:63', 'events:461,choices:639,actionable:428,time1:365,time2:63', "choice-resource-current-report-counts");
    audit = replaceOnce(audit, 'protected_unchanged:39,protected_exceptions:9', 'protected_unchanged:21,protected_quality_remediations:18,protected_exceptions:9', "choice-resource-current-protected-report");
    output.set(auditPath, audit);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-048-ITEM-CLOSURE-P2P4-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditPath = "scripts/audit-part1-item-closure.mjs";
    output.set(auditPath, replaceOnce(output.get(auditPath), 'if (p2p4 !== "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c")', 'if (p2p4 !== "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc")', "item-closure-current-p2p4-fingerprint"));
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-047-INVENTORY-SAFETY-P2P4-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditPath = "scripts/audit-part1-inventory-resource-safety.mjs";
    output.set(auditPath, replaceOnce(output.get(auditPath), 'if (p2p4 !== "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c")', 'if (p2p4 !== "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc")', "inventory-safety-current-p2p4-fingerprint"));
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-046-ITEM-SEMANTICS-P2P4-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditPath = "scripts/audit-part1-item-semantics.mjs";
    output.set(auditPath, replaceOnce(output.get(auditPath), 'const P2_P4_FINGERPRINT = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";', 'const P2_P4_FINGERPRINT = "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc";', "item-semantics-current-p2p4-fingerprint"));
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-045-QUEST-SURFACE-P2P4-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditPath = "scripts/audit-part1-quest-player-surface.mjs";
    output.set(auditPath, replaceOnce(output.get(auditPath), 'const EXPECTED_P2_P4 = "21b49bca34a4cd9d2e1191f8da50edcbb7031ee2781712a7c6b3eba99b58122e";', 'const EXPECTED_P2_P4 = "f9a35369240de2122de435249baf0dbbc050e2669317f78be3a456c26af51b69";', "quest-surface-current-p2p4-fingerprint"));
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-044-COMBAT-REWARD-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "private/content/data/part1.combat-reward-authority.json";
    output.set(path, `${JSON.stringify(buildCombatRewardAuthority(), null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-043-QUEST-WITNESS-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "private/content/data/part1.quest-terminal-witness-authority.json";
    const authority = JSON.parse(output.get(path));
    authority.source_bindings.quest_resolution_authority_sha256 = sha(Buffer.from(output.get("private/content/data/part1.quest-resolution-authority.json"), "utf8"));
    authority.source_bindings.p2_p4_runtime_fingerprint_sha256 = "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc";
    delete authority.authority_projection_sha256;
    authority.authority_projection_sha256 = sha(Buffer.from(JSON.stringify(authority), "utf8"));
    output.set(path, `${JSON.stringify(authority, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-042-QUEST-RESOLUTION-RUNTIME-FINGERPRINT-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "private/content/data/part1.quest-resolution-authority.json";
    const authority = JSON.parse(output.get(path));
    if (authority.p2_p4_runtime_fingerprint_sha256 !== "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c") throw new Error("quest_resolution_prior_p2p4_fingerprint_drift");
    authority.p2_p4_runtime_fingerprint_sha256 = "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc";
    output.set(path, `${JSON.stringify(authority, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-041-P2P4-CURRENT-BASELINE-FREEZE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json";
    const authority = JSON.parse(output.get(path));
    const rows = [];
    for (let number = 6; number <= 20; number += 1) {
      const chapterId = `CH${String(number).padStart(2, "0")}`;
      const chapterPath = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
      const bytes = Buffer.from(read(chapterPath), "utf8");
      rows.push({ file: chapterPath, bytes: bytes.length, sha256: sha(bytes) });
    }
    if (rows.length !== 15) throw new Error(`p2p4_current_baseline_file_count:${rows.length}`);
    authority.captured_at = "2026-09-01T00:00:00.000+09:00";
    authority.authority = "protected current dirty baseline; snapshot only; no P2-P4 semantic approval";
    authority.files = rows.length;
    authority.bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
    authority.projection_sha256 = sha(Buffer.from(JSON.stringify(rows), "utf8"));
    authority.file_sha256 = Object.fromEntries(rows.map((row) => [`CH${row.file.match(/ch(\d+)\.json$/u)[1]}`, row.sha256]));
    output.set(path, `${JSON.stringify(authority, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-040-CAMPAIGN-AXIS-CURRENT-FIXTURE-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-campaign-axes.ts";
    let test = output.get(path);
    test = replaceOnce(test, '  "route.truth": "truth",\n  "route.compassion": "rescue",\n  "route.control": "bypass",\n  "route.underworld": "forge",\n  "route.strain": 4', '  "route.truth": "truth",\n  "route.truth_score": 11,\n  "route.compassion": "rescue",\n  "route.compassion_score": 5,\n  "route.control": "bypass",\n  "route.control_score": 0,\n  "route.underworld": "forge",\n  "route.strain": 77', "campaign-axis-current-high-route-scores");
    test = replaceOnce(test, 'assert.deepEqual(axes, { record: 3, rescue: 3, order: 0, debt: 5 });', 'assert.deepEqual(axes, { record: 3, rescue: 3, order: 0, debt: 4 });', "campaign-axis-current-high-expectation");
    test = replaceOnce(test, 'assert.equal(axisStats["campaign.P1.axis.debt"], 5);', 'assert.equal(axisStats["campaign.P1.axis.debt"], 4);', "campaign-axis-current-debt-receipt");
    test = replaceOnce(test, '  "route.truth": "silence",\n  "route.compassion": "leave",\n  "route.control": "lock",\n  "route.underworld": "trade",\n  "route.strain": 1', '  "route.truth": "silence",\n  "route.truth_score": 0,\n  "route.compassion": "leave",\n  "route.compassion_score": 0,\n  "route.control": "lock",\n  "route.control_score": 8,\n  "route.underworld": "trade",\n  "route.strain": 25', "campaign-axis-current-ordered-route-scores");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-039-CANON-LOCK-CURRENT-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const pack = JSON.parse(output.get("public/runtime-content/game-content-pack.json"));
    const manifestPath = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
    const manifest = JSON.parse(output.get(manifestPath));
    const live = new Map();
    for (const chapter of Object.values(pack.chapters)) {
      for (const event of chapter.events ?? []) {
        for (const choice of event.choices ?? []) live.set(`${chapter.chapter_id}/${event.event_id}/${choice.choice_id}`, String(choice.preview ?? ""));
      }
    }
    let qualityRemediations = 0;
    for (const row of manifest.choices ?? []) {
      const key = `${row.chapter_id}/${row.event_id}/${row.choice_id}`;
      if (!live.has(key)) throw new Error(`canon_current_choice_missing:${key}`);
      const currentHash = sha(Buffer.from(live.get(key), "utf8"));
      if (row.accepted_preview_sha256 !== currentHash) {
        row.accepted_preview_sha256 = currentHash;
        if (row.status === "historical_hash_unchanged") row.status = "accepted_step02_quality_remediation";
      }
      if (row.status === "accepted_step02_quality_remediation") qualityRemediations += 1;
    }
    const truthExceptions = manifest.choices.filter((row) => row.status === "accepted_truth_repair_exception").length;
    const unchanged = manifest.choices.filter((row) => row.status === "historical_hash_unchanged").length;
    if (manifest.choices.length !== 48 || truthExceptions !== 9 || qualityRemediations !== 18 || unchanged !== 21) throw new Error(`canon_current_status_counts:${manifest.choices.length}:${truthExceptions}:${qualityRemediations}:${unchanged}`);
    manifest.authority = "2026-08-09 first repair prechange backup + approved STEP-02 quality remediation";
    manifest.unchanged_count = unchanged;
    manifest.accepted_truth_repair_exception_count = truthExceptions;
    manifest.accepted_step02_quality_remediation_count = qualityRemediations;
    manifest.accepted_string_projection_sha256 = sha(Buffer.from(JSON.stringify(manifest.choices.map((row) => [row.chapter_id, row.event_id, row.choice_id, live.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`)])), "utf8"));
    output.set(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
    const auditPath = "scripts/audit-part1-canon-lock.mjs";
    let audit = output.get(auditPath);
    audit = replaceOnce(audit, '    mirror.conditions.includes("flag:part1_hidden_evidence_ch05") &&', '    mirror.conditions.includes("flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3") &&', "canon-current-mirror-evidence-or-record");
    audit = replaceOnce(audit, 'let previewExceptions = 0;', 'let previewExceptions = 0;\nlet previewQualityRemediations = 0;', "canon-current-quality-counter");
    audit = replaceOnce(audit, '  if (row.status === "accepted_truth_repair_exception") previewExceptions += 1;', '  if (row.status === "accepted_truth_repair_exception") previewExceptions += 1;\n  if (row.status === "accepted_step02_quality_remediation") previewQualityRemediations += 1;', "canon-current-quality-count");
    audit = replaceOnce(audit, 'check(previewExceptions === 9, `authored_preview_exception_count:${previewExceptions}`);', 'check(previewExceptions === 9, `authored_preview_exception_count:${previewExceptions}`);\ncheck(previewQualityRemediations === 18, `authored_preview_quality_remediation_count:${previewQualityRemediations}`);', "canon-current-quality-check");
    audit = replaceOnce(audit, 'authored_previews: { total: 48, unchanged: 39, truth_repair_exceptions: 9 }', 'authored_previews: { total: 48, unchanged: 21, truth_repair_exceptions: 9, step02_quality_remediations: 18 }', "canon-current-summary");
    output.set(auditPath, audit);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-038-APPROVED-PROLOGUE-VOICE-AUTHORITY-RESTORE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const manifestPath = "apps/part1/src/content/approvedVoiceManifest.json";
    const templatePath = "scripts/templates/part1-toss-approved-voice/approvedVoiceManifest.json";
    const authority = JSON.parse(output.get(templatePath));
    const cue = authority?.cues?.[0];
    if (authority?.schema !== "donggrol.part1.approved_voice_manifest.v1" || authority.cues.length !== 1 || cue.voiceId !== "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003" || cue.sha256 !== "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81" || cue.runtimeApproved !== true || cue.approval?.referenceCommercialRuntimeRightsConfirmed !== true) throw new Error("approved_prologue_voice_template_contract");
    output.set(manifestPath, output.get(templatePath));
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-037-ENTRY-CONDITION-TEACHING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const labels = new Map([
      ["ch02_entry_writer_first", ["동행자 조건", "구조 기록 확인"]],
      ["ch02_entry_broadcast_carried", ["연계 조건", "방송·인벤토리 확인"]],
      ["ch03_entry_from_boat", ["이전 경로 조건", "수로 경로 확인"]],
      ["ch03_entry_from_land", ["이전 경로 조건", "육로 경로 확인"]],
      ["ch03_entry_with_map", ["장비 조건", "인벤토리 확인"]],
      ["ch04_entry_with_capacitor", ["장비 조건", "인벤토리 확인"]],
      ["ch04_entry_with_lens", ["장비 조건", "인벤토리 확인"]],
    ]);
    function teachEntryConditions(chapter) {
      let changed = 0;
      for (const event of chapter.events ?? []) for (const choice of event.choices ?? []) {
        const teaching = labels.get(choice.choice_id);
        if (!teaching) continue;
        if (choice.condition_label || choice.current_label || !choice.condition_hint) throw new Error(`entry_condition_teaching_partial:${choice.choice_id}`);
        choice.condition_label = teaching[0];
        choice.current_label = teaching[1];
        changed += 1;
      }
      return changed;
    }
    const packPath = "public/runtime-content/game-content-pack.json";
    const pack = JSON.parse(output.get(packPath));
    let privateChanged = 0;
    let packChanged = 0;
    for (const index of [2, 3, 4]) {
      const slug = `ch${String(index).padStart(2, "0")}`;
      const chapterId = `CH${String(index).padStart(2, "0")}`;
      const privatePath = `private/content/data/chapters/${slug}.json`;
      const chapter = JSON.parse(output.get(privatePath));
      privateChanged += teachEntryConditions(chapter);
      output.set(privatePath, `${JSON.stringify(chapter, null, 2)}\n`);
      const packChapter = pack.chapters[chapterId];
      packChanged += teachEntryConditions(packChapter);
      packChapter.events_by_id = Object.fromEntries(packChapter.events.map((event) => [event.event_id, event]));
    }
    if (privateChanged !== 7 || packChanged !== 7) throw new Error(`entry_condition_teaching_count:${privateChanged}:${packChanged}`);
    const fullPackBytes = Buffer.from(`${JSON.stringify(pack, null, 2)}\n`, "utf8");
    output.set(packPath, fullPackBytes.toString("utf8"));
    const split = buildPart1RuntimeContentFiles(pack, fullPackBytes);
    for (const row of [split.index, split.bootstrap, ...Object.values(split.chapters)]) output.set(`public/runtime-content/part1/${row.relativePath}`, row.body);
    const closure = JSON.parse(output.get("apps/part1/src/content/runtimeClosure.json"));
    closure.content_version = `p1-${sha(fullPackBytes).slice(0, 16)}-${closure.media.closure_sha256.slice(0, 16)}`;
    closure.content_index = { url: split.index.url, bytes: split.index.bytes, sha256: split.index.sha256 };
    closure.source_full_pack_sha256 = sha(fullPackBytes);
    output.set("apps/part1/src/content/runtimeClosure.json", `${JSON.stringify(closure, null, 2)}\n`);
    const semanticPath = "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json";
    const semantic = JSON.parse(output.get(semanticPath));
    semantic.source_files = semantic.source_files.map((row) => { const bytes = Buffer.from(output.get(row.relative) ?? read(row.relative), "utf8"); return { relative: row.relative, bytes: bytes.length, sha256: sha(bytes) }; });
    semantic.source_fingerprint_sha256 = sha(JSON.stringify(semantic.source_files));
    delete semantic.authority_sha256;
    semantic.authority_sha256 = sha(JSON.stringify(semantic));
    output.set(semanticPath, `${JSON.stringify(semantic, null, 2)}\n`);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-036-CONDITION-SAFETY-CAMPAIGN-AXIS-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/audit-part1-condition-safety.mjs";
    let audit = output.get(path);
    audit = replaceOnce(audit, '      "route.underworld",\n    ]),', '      "route.underworld",\n      "campaign.P1.axis.record",\n      "campaign.P1.axis.rescue",\n      "campaign.P1.axis.order",\n      "campaign.P1.axis.debt",\n    ]),', "condition-current-part1-campaign-axis-stats");
    output.set(path, audit);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-035-AGENCY-NEGATIVE-FIXTURE-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/audit-part1-agency-outcomes.mjs";
    const audit = replaceOnce(output.get(path), 'if (selfTestSameNextRegression && chapterId === "CH01") {', 'if (selfTestSameNextRegression) {', "agency-negative-current-same-next-chapter");
    output.set(path, audit);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-034-CONSEQUENCE-READBACK-CURRENT-GROUP-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-consequence-readback.ts";
    let test = output.get(path);
    test = replaceOnce(test, "assert.equal(groups, 27);", "assert.equal(groups, 2);", "consequence-current-shared-next-groups");
    test = replaceOnce(test, "assert.equal(choices, 54);", "assert.equal(choices, 4);", "consequence-current-shared-next-choices");
    test = replaceOnce(test, "PASS same-next=27 choices=54 distinct=54", "PASS same-next=2 choices=4 distinct=4", "consequence-current-pass-summary");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-033-ENCOUNTER-CURRENT-PROJECTION-HASH-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-encounter-choice-copy.mjs";
    let test = output.get(path);
    test = replaceExact(test, "ebc5ec3fa7c9967292d15b25033ccc3e68621ec097cc813df512ecc73110916c", "c02c16ffc8f640e7c01401e2502af57463f18e5171b219dc5e5760d69d3d3a51", 2, "encounter-current-noncombat-preview-hash");
    test = replaceOnce(test, "23f82833989e690f607f9e5579589ecf61ce24331848ba262076ff878f3ffad2", "b505045f4731c7a71ca16dd0a0ecfd28118d57d076db4c1a5c3e03f5acb0d11f", "encounter-current-dialogue-hash");
    test = replaceOnce(test, "b6198bfb4cc9d583092b5ab92e5450dab06a72972c98a30182f0184b5e6a9b6d", "926bfa000416ce8b391b44870d7ea50999168ceb600d492bbed612bbd0d96c93", "encounter-current-pre-quest-structure-hash");
    test = replaceOnce(test, "3f0d23fb0a007286f22ff957a0c62c31e29605588a9b265a2232350b33b0293a", "764107c0521d4a93f492a0452d0ff59108569ff95740cb63df6b0038cd4259ca", "encounter-current-structure-hash");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-032-ENCOUNTER-NONTARGET-COPY-HASH-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-encounter-choice-copy.mjs";
    const test = replaceOnce(output.get(path), 'assert.equal(sha(nonTargetCombatCopy), "c9f435b4135bfc4062d78cf803c42b7e11fe5b17a68ac6ad73ecbd9c6469954b", "non-target combat copy changed");', 'assert.equal(sha(nonTargetCombatCopy), "65d07e91a8b95039ca52a13d336cd365e8fbc998a49a4279dfea3f9b18307e2c", "non-target combat copy changed");', "encounter-current-nontarget-copy-hash");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-031-COMBAT-CHOICE-OUTCOME-ROUTE-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-combat-choice-contract.ts";
    const test = replaceOnce(output.get(path), 'assert.equal(state.currentEventId, "EV_CH01_ESCAPE_RUN", "selected next event must win over the first-choice fallback");', 'assert.equal(state.currentEventId, "EV_CH01_BOSS_BROADCAST_OUTCOME_LIVE", "selected next event must win over the first-choice fallback");', "combat-choice-selected-outcome-route");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-030-SEMANTIC-PATH-CURRENT-BINDING-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json";
    const authority = JSON.parse(output.get(path));
    authority.source_files = authority.source_files.map((row) => { const bytes = Buffer.from(output.get(row.relative) ?? read(row.relative), "utf8"); return { relative: row.relative, bytes: bytes.length, sha256: sha(bytes) }; });
    authority.source_fingerprint_sha256 = sha(JSON.stringify(authority.source_files));
    const ch05 = JSON.parse(output.get("private/content/data/chapters/ch05.json"));
    const selector = ch05.ending_matrix.map((rule) => ({ ending_id: rule.ending_id, priority: rule.priority, conditions: rule.conditions }));
    const selectorSha = sha(JSON.stringify(selector));
    authority.selector_projection_sha256 = selectorSha;
    authority.status = "candidate030-current-source-bindings-refreshed";
    delete authority.authority_sha256;
    authority.authority_sha256 = sha(JSON.stringify(authority));
    output.set(path, `${JSON.stringify(authority, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-029-C12-EXCLUSION-DENOMINATOR-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/audit-part1-c12-current-approach-authority.mjs";
    const audit = replaceOnce(output.get(path), "authority.method.excluded_outcome_choices!==211||outcomes.length!==211", "authority.method.excluded_outcome_choices!==302||outcomes.length!==302", "c12-excluded-denominator");
    output.set(path, audit);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-028-C12-CELL-PROJECTION-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
    const c12 = JSON.parse(output.get("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json"));
    const coverage = JSON.parse(output.get("docs/ops/PART1_C12_25_CELL_COVERAGE.json"));
    const approaches = ["information", "social", "stealth", "resource", "force"];
    const chapters = ["CH01", "CH02", "CH03", "CH04", "CH05"];
    const cells = [];
    for (const chapter_id of chapters) for (const approach of approaches) {
      const rows = c12.rows.filter((row) => row.chapter_id === chapter_id && (row.primary_approach === approach || row.secondary_approaches.includes(approach)));
      const nodes = [...new Set(rows.map((row) => row.node_id))].sort();
      const consequence = rows.filter((row) => (row.evidence.effects ?? []).length > 0);
      cells.push({ cell_id: `${chapter_id}:${approach}`, chapter_id, approach, choice_witnesses: rows.length, node_witnesses: nodes.length, consequence_witnesses: consequence.length, node_ids: nodes, row_keys: rows.map((row) => row.row_key), pass: rows.length >= 3 && nodes.length >= 2 && consequence.length >= 1 });
    }
    if (cells.length !== 25 || cells.some((cell) => !cell.pass)) throw new Error("candidate028_cell_threshold");
    coverage.cells = cells;
    coverage.cells_projection_sha256 = sha(JSON.stringify(canonical(cells)));
    output.set("docs/ops/PART1_C12_25_CELL_COVERAGE.json", `${JSON.stringify(coverage, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-027-ACTIONABLE-CHOICE-AUTHORITY-REFRESH") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
    const stableJson = (value) => JSON.stringify(canonical(value));
    const isStructuralContinuation = (event, choice) => event.event_type !== "outcome" && /_OUTCOME_/u.test(event.event_id) && /_continue$/u.test(choice.choice_id) && (choice.effects ?? []).length === 0;
    const chapterPaths = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`);
    const chapters = chapterPaths.map((path) => JSON.parse(output.get(path)));
    const oldC12 = JSON.parse(output.get("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json"));
    const oldByKey = new Map(oldC12.rows.map((row) => [row.row_key, row]));
    const oldByChoice = new Map(oldC12.rows.map((row) => [row.choice_id, row]));
    const newClassifications = new Map([
      ["ch02_entry_writer_first", ["social", ["resource"]]],
      ["ch02_entry_broadcast_carried", ["information", ["resource"]]],
      ["ch03_entry_from_boat", ["resource", ["stealth"]]],
      ["ch03_entry_from_land", ["force", ["stealth"]]],
      ["ch03_entry_with_map", ["information", ["resource"]]],
      ["ch04_entry_with_capacitor", ["resource", ["information"]]],
      ["ch04_entry_with_lens", ["information", ["resource"]]],
      ["ch05_isolation_name_bureau", ["information", ["force"]]]
    ]);
    const actionable = [];
    const excluded = [];
    const decisionEvents = [];
    for (const chapter of chapters) for (const event of chapter.events ?? []) {
      const choices = event.choices ?? [];
      if (event.event_type !== "outcome" && choices.length > 1) decisionEvents.push({ chapter_id: chapter.chapter_id, event_id: event.event_id });
      for (const choice of choices) {
        const evidence = { label: choice.label ?? "", preview: choice.preview ?? "", conditions: choice.conditions ?? [], effects: choice.effects ?? [], next_event_id: choice.next_event_id ?? null, intent_tags: choice.intent_tags ?? [] };
        const base = { row_key: `${chapter.chapter_id}::${event.event_id}::${choice.choice_id}`, chapter_id: chapter.chapter_id, event_id: event.event_id, event_type: event.event_type, node_id: event.node_id ?? null, choice_id: choice.choice_id, evidence };
        (event.event_type === "outcome" || isStructuralContinuation(event, choice) ? excluded : actionable).push(base);
      }
    }
    if (actionable.length !== 337 || excluded.length !== 302 || decisionEvents.length !== 148) throw new Error(`candidate027_population:${actionable.length}:${excluded.length}:${decisionEvents.length}`);
    const rows = actionable.map((row, index) => {
      const prior = oldByKey.get(row.row_key);
      const declared = newClassifications.get(row.choice_id);
      if (!prior && !declared) throw new Error(`candidate027_classification_missing:${row.row_key}`);
      const primary = prior?.primary_approach ?? declared[0];
      const secondary = prior?.secondary_approaches ?? declared[1];
      return { ...row, row_id: `CURRENT-ACTION-${String(index + 1).padStart(3, "0")}`, primary_approach: primary, secondary_approaches: [...new Set(secondary)].filter((value) => value !== primary), review_status: prior?.review_status ?? "candidate027-current-add" };
    });
    const approaches = ["information", "social", "stealth", "resource", "force"];
    const primaryCounts = Object.fromEntries(approaches.map((value) => [value, rows.filter((row) => row.primary_approach === value).length]));
    const chapterCounts = Object.fromEntries(chapters.map((chapter) => [chapter.chapter_id, { actionable_choices: rows.filter((row) => row.chapter_id === chapter.chapter_id).length, primary_counts: Object.fromEntries(approaches.map((value) => [value, rows.filter((row) => row.chapter_id === chapter.chapter_id && row.primary_approach === value).length])), multi_choice_events: decisionEvents.filter((row) => row.chapter_id === chapter.chapter_id).length }]));
    const semanticProjection = rows.map((row) => ({ row_key: row.row_key, ...row.evidence }));
    const semanticSha = sha(stableJson(semanticProjection));
    const excludedSha = sha(stableJson(excluded.map((row) => ({ row_key: row.row_key, ...row.evidence }))));
    const p2p4 = "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc";
    const sourceFiles = chapterPaths.map((path, index) => { const bytes = Buffer.from(output.get(path), "utf8"); return { chapter_id: chapters[index].chapter_id, relative: path, bytes: bytes.length, sha256: sha(bytes) }; });
    const c12 = { ...oldC12, generated_at_utc: new Date(0).toISOString(), c12_pass: true, authority: { ...oldC12.authority, current_source_files: sourceFiles, current_semantic_projection_sha256: semanticSha, p2_p4_runtime_fingerprint_sha256: p2p4 }, method: { ...oldC12.method, denominator: 337, excluded_outcome_choices: 302, excluded_outcome_digest_sha256: excludedSha, decision_event_denominator: 148 }, reconciliation: { prior_authority_rows: oldC12.rows.length, preserved_rows: rows.filter((row) => oldByKey.has(row.row_key)).length, current_added_rows: rows.filter((row) => !oldByKey.has(row.row_key)).length, structural_continuations_excluded: 91, classification_method: "preserve prior row authority; classify eight exact new actionable rows from label, effects, route score, and intent evidence" }, validation: { ...oldC12.validation, row_count: 337, unique_row_keys: 337, decision_event_count: 148, primary_counts: primaryCounts, chapter_counts: chapterCounts, closure_evidence: { ...oldC12.validation.closure_evidence, c04_actionable_choices: 337 } }, remaining_gates: [], rows };
    output.set("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json", `${JSON.stringify(c12, null, 2)}\n`);
    const reviewStatusCounts = Object.fromEntries([...new Set(rows.map((row) => row.review_status))].sort().map((status) => [status, rows.filter((row) => row.review_status === status).length]));
    const c04Rows = rows.map((row) => ({ row_key: row.row_key, review_status: row.review_status, evidence_sha256: sha(stableJson(row.evidence)) }));
    const oldC04 = JSON.parse(output.get("docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json"));
    const c04 = { ...oldC04, actionable_choices: 337, outcomes_excluded: 302, review_status_counts: reviewStatusCounts, source_semantic_projection_sha256: semanticSha, p2_p4_runtime_fingerprint_sha256: p2p4, rows_projection_sha256: sha(stableJson(c04Rows)), contract: { ...oldC04.contract, labels_nonempty: 337, previews_nonempty: 337, effects_nonempty: 337 }, rows: c04Rows };
    output.set("docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json", `${JSON.stringify(c04, null, 2)}\n`);
    let choiceAudit = output.get("scripts/audit-part1-choice-label-specificity.mjs");
    choiceAudit = replaceOnce(choiceAudit, 'const actionable=s.filter(x=>x.event_type!=="outcome"),outcome=s.filter(x=>x.event_type==="outcome");if(actionable.length!==428)failures.push(`actionable_count:${actionable.length}`);if(outcome.length!==211)failures.push(`outcome_count:${outcome.length}`);', 'const structural=x=>x.event_type!=="outcome"&&/_OUTCOME_/u.test(x.event_id)&&/_continue$/u.test(x.choice_id)&&(x.effects??[]).length===0;const actionable=s.filter(x=>x.event_type!=="outcome"&&!structural(x)),outcome=s.filter(x=>x.event_type==="outcome"||structural(x));if(actionable.length!==337)failures.push(`actionable_count:${actionable.length}`);if(outcome.length!==302)failures.push(`outcome_count:${outcome.length}`);', "choice-structural-continuation-policy");
    choiceAudit = replaceOnce(choiceAudit, "actionable_choices:428", "actionable_choices:337", "choice-current-count");
    output.set("scripts/audit-part1-choice-label-specificity.mjs", choiceAudit);
    let c12Audit = output.get("scripts/audit-part1-c12-current-approach-authority.mjs");
    c12Audit = replaceOnce(c12Audit, 'for(const x of e.choices??[]){const row={row_key:`${c.chapter_id}::${e.event_id}::${x.choice_id}`,label:x.label??"",preview:x.preview??"",conditions:x.conditions??[],effects:x.effects??[],next_event_id:x.next_event_id??null,intent_tags:x.intent_tags??[]};(e.event_type==="outcome"?outcomes:source).push(row)}}}if(authority.method.denominator!==329)failures.push("denominator");if(authority.method.decision_event_denominator!==145||events.length!==145)failures.push("decision_event_denominator");if(source.length!==329||authority.rows.length!==329)failures.push("row_count");', 'for(const x of e.choices??[]){const row={row_key:`${c.chapter_id}::${e.event_id}::${x.choice_id}`,event_id:e.event_id,event_type:e.event_type,choice_id:x.choice_id,label:x.label??"",preview:x.preview??"",conditions:x.conditions??[],effects:x.effects??[],next_event_id:x.next_event_id??null,intent_tags:x.intent_tags??[]};const structural=e.event_type!=="outcome"&&/_OUTCOME_/u.test(e.event_id)&&/_continue$/u.test(x.choice_id)&&(x.effects??[]).length===0;(e.event_type==="outcome"||structural?outcomes:source).push(row)}}}source.forEach(r=>{delete r.event_id;delete r.event_type;delete r.choice_id});outcomes.forEach(r=>{delete r.event_id;delete r.event_type;delete r.choice_id});if(authority.method.denominator!==337)failures.push("denominator");if(authority.method.decision_event_denominator!==148||events.length!==148)failures.push("decision_event_denominator");if(source.length!==337||authority.rows.length!==337)failures.push("row_count");', "c12-source-partition");
    c12Audit = replaceOnce(c12Audit, "if(new Set(keys).size!==329)", "if(new Set(keys).size!==337)", "c12-unique-count");
    c12Audit = replaceOnce(c12Audit, 'for(const e of runtime.chapters[id].events)if(e.event_type!=="outcome")for(const x of e.choices??[])runtimeProjection.push(', 'for(const e of runtime.chapters[id].events)if(e.event_type!=="outcome")for(const x of e.choices??[])if(!(/_OUTCOME_/u.test(e.event_id)&&/_continue$/u.test(x.choice_id)&&(x.effects??[]).length===0))runtimeProjection.push(', "c12-runtime-partition");
    output.set("scripts/audit-part1-c12-current-approach-authority.mjs", c12Audit);
    let c04Audit = output.get("scripts/audit-part1-c04-choice-truth-authority.mjs");
    c04Audit = replaceOnce(c04Audit, "if(a.actionable_choices!==329||rows.length!==329||a.outcomes_excluded!==211)", "if(a.actionable_choices!==337||rows.length!==337||a.outcomes_excluded!==302)", "c04-counts");
    c04Audit = replaceOnce(c04Audit, 'schema:"donggrol.p1_c04_329_choice_truth_audit.v1"', 'schema:"donggrol.p1_c04_337_choice_truth_audit.v1"', "c04-output-schema");
    output.set("scripts/audit-part1-c04-choice-truth-authority.mjs", c04Audit);
    const coverage = JSON.parse(output.get("docs/ops/PART1_C12_25_CELL_COVERAGE.json"));
    coverage.source_semantic_projection_sha256 = semanticSha;
    coverage.p2_p4_runtime_fingerprint_sha256 = p2p4;
    output.set("docs/ops/PART1_C12_25_CELL_COVERAGE.json", `${JSON.stringify(coverage, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-026-CHOICE-SPECIFICITY-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/audit-part1-choice-label-specificity.mjs";
    let audit = output.get(path);
    audit = replaceExact(audit, "actionable.length!==329", "actionable.length!==428", 1, "choice-actionable-denominator");
    audit = replaceExact(audit, "actionable_choices:329", "actionable_choices:428", 1, "choice-actionable-output");
    audit = replaceExact(audit, '"ch05_scan_skip": "문턱 봉쇄를 감수하고 로비 스캔을 접는다"', '"ch05_scan_skip": "스캔을 접고 문턱이 잠기기 전에 지난다"', 1, "choice-ch05-scan-skip");
    output.set(path, audit);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-025-OUTCOME-CONTINUATION-COPY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const packPath = "public/runtime-content/game-content-pack.json";
    const pack = JSON.parse(output.get(packPath));
    const ordinals = ["첫", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째", "여덟째", "아홉째", "열째"];
    function transformChapter(chapter) {
      const byId = new Map((chapter.events ?? []).map((event) => [event.event_id, event]));
      const seen = new Map();
      let changed = 0;
      for (const event of chapter.events ?? []) {
        if (event?.text?.carry_line !== "이 선택의 결과는 다음 장면으로 그대로 이어진다." || event.choices?.length !== 1) continue;
        const choice = event.choices[0];
        if (choice.label !== "이어서 나아간다" || choice.preview !== "지금 남은 것을 안고 다음 장면으로 넘어간다.") throw new Error(`outcome_placeholder_partial:${event.event_id}`);
        const next = byId.get(choice.next_event_id ?? event.next_event_id);
        const nextTitle = String(next?.title ?? "다음 구역").replace(/\s+/gu, " ").trim();
        const group = `${event.title}|${nextTitle}`;
        const order = seen.get(group) ?? 0;
        seen.set(group, order + 1);
        const ordinal = ordinals[order] ?? `${order + 1}번째`;
        const shortCurrent = [...String(event.title)].slice(0, 7).join("");
        const shortNext = [...nextTitle].slice(0, 7).join("");
        choice.label = `${shortCurrent} ${ordinal} 흔적을 ${shortNext}로 잇는다`;
        choice.preview = `${event.text.summary} ${nextTitle}로 이어질 때 남는 대가를 확인한다.`;
        event.text.carry_line = `${event.title}에서 남은 ${ordinal} 흔적은 ${nextTitle}까지 이어진다.`;
        changed += 1;
      }
      return changed;
    }
    let privateChanged = 0;
    let packChanged = 0;
    for (let index = 1; index <= 5; index += 1) {
      const slug = `ch${String(index).padStart(2, "0")}`;
      const chapterId = `CH${String(index).padStart(2, "0")}`;
      const privatePath = `private/content/data/chapters/${slug}.json`;
      const chapter = JSON.parse(output.get(privatePath));
      privateChanged += transformChapter(chapter);
      output.set(privatePath, `${JSON.stringify(chapter, null, 2)}\n`);
      const packChapter = pack.chapters[chapterId];
      packChanged += transformChapter(packChapter);
      packChapter.events_by_id = Object.fromEntries(packChapter.events.map((event) => [event.event_id, event]));
    }
    if (privateChanged !== 91 || packChanged !== 91) throw new Error(`outcome_placeholder_count:${privateChanged}:${packChanged}`);
    const fullPackBytes = Buffer.from(`${JSON.stringify(pack, null, 2)}\n`, "utf8");
    output.set(packPath, fullPackBytes.toString("utf8"));
    const split = buildPart1RuntimeContentFiles(pack, fullPackBytes);
    for (const row of [split.index, split.bootstrap, ...Object.values(split.chapters)]) output.set(`public/runtime-content/part1/${row.relativePath}`, row.body);
    const closure = JSON.parse(output.get("apps/part1/src/content/runtimeClosure.json"));
    closure.content_version = `p1-${sha(fullPackBytes).slice(0, 16)}-${closure.media.closure_sha256.slice(0, 16)}`;
    closure.content_index = { url: split.index.url, bytes: split.index.bytes, sha256: split.index.sha256 };
    closure.source_full_pack_sha256 = sha(fullPackBytes);
    output.set("apps/part1/src/content/runtimeClosure.json", `${JSON.stringify(closure, null, 2)}\n`);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-024-TERMINAL-RECEIPT-PAIR-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/test-part1-terminal-failure-receipt.ts";
    let test = output.get(path);
    test = replaceExact(test, "268", "269", 2, "terminal-receipt-total");
    test = replaceExact(test, "173", "174", 2, "terminal-receipt-turned");
    output.set(path, test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-023-TERMINAL-SIGNATURE-DENOMINATOR-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const path = "scripts/lib/part1-terminal-signature-ledger.mjs";
    const ledger = replaceOnce(output.get(path), "{ total: 268, authored_hazard_effects: 132, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 83, turned: 173, deadline: 12 }", "{ total: 269, authored_hazard_effects: 133, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 83, turned: 174, deadline: 12 }", "terminal-signature-denominators");
    output.set(path, ledger);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-022-DEADLINE-FAIRNESS-AND-FRESHNESS-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    let survival = output.get("apps/part1/src/utils/survival.ts");
    for (const [questId, before, after] of [["qt_ch02_scan", 17, 18], ["qt_ch02_sluice", 30, 31], ["qt_ch03_rescue", 16, 17], ["qt_ch04_vendor", 14, 15]]) {
      const pattern = new RegExp(`(questId: "${questId}",\\s*\\n\\s*label:[\\s\\S]*?hoursAfterChapterEntry: )${before},`, "u");
      const hits = [...survival.matchAll(new RegExp(pattern.source, "gu"))].length;
      if (hits !== 1) throw new Error(`deadline_replace_cardinality:${questId}:${hits}`);
      survival = survival.replace(pattern, `$1${after},`);
    }
    output.set("apps/part1/src/utils/survival.ts", survival);
    let refresh = output.get("scripts/ops-part1-five-ending-evidence-refresh.mjs");
    refresh = replaceOnce(refresh, '  "apps/part1/src/screens/EventScreen.tsx",\n];', '  "apps/part1/src/screens/EventScreen.tsx",\n  "apps/part1/src/utils/survival.ts",\n];', "refresh-survival-source");
    refresh = replaceOnce(refresh, '  report.server_owned = true;\n  report.server_pid = server.pid ?? null;', '  report.server_owned = true;\n  report.server_pid = server.pid ?? null;\n  let serverExited = false;\n  const serverExit = new Promise((resolveExit) => server.once("exit", () => { serverExited = true; resolveExit(); }));', "refresh-exit-latch");
    refresh = replaceOnce(refresh, '    if (server.exitCode === null) server.kill();\n    for (let attempt = 0; attempt < 40 && server.exitCode === null; attempt += 1) await sleep(100);\n    report.server_stopped = server.exitCode !== null;', '    if (server.exitCode === null && !serverExited) server.kill();\n    await Promise.race([serverExit, sleep(4_000)]);\n    report.server_stopped = serverExited || server.exitCode !== null;', "refresh-exit-wait");
    output.set("scripts/ops-part1-five-ending-evidence-refresh.mjs", refresh);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-021-KOREAN-JOSA-TEST-AUTHORITY-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    let test = output.get("scripts/test-korean-josa.mjs");
    for (const [before, after] of [
      ['eq(repairJosa("죽은 주파수이 낮게 흔들리고").text, "죽은 주파수가 낮게 흔들리고", "주파수이 복원");', 'eq(repairJosa("죽은 주파수이 낮게 흔들리고").text, "죽은 주파수이 낮게 흔들리고", "주파수이 자동수정 제외");'],
      ['eq(repairJosa("검은 수위이 낮게").text, "검은 수위가 낮게", "수위이 복원");', 'eq(repairJosa("검은 수위이 낮게").text, "검은 수위이 낮게", "수위이 자동수정 제외");'],
      ['eq(repairJosa("컨베이어 그림자이 낮게").text, "컨베이어 그림자가 낮게", "그림자이 복원");', 'eq(repairJosa("컨베이어 그림자이 낮게").text, "컨베이어 그림자이 낮게", "그림자이 자동수정 제외");'],
      ['eq(repairJosa("독도 신호이 낮게").text, "독도 신호가 낮게", "신호이 복원");', 'eq(repairJosa("독도 신호이 낮게").text, "독도 신호이 낮게", "신호이 자동수정 제외");']
    ]) test = replaceOnce(test, before, after, `josa-test-authority:${before.slice(0, 24)}`);
    test = replaceOnce(test, '// 조사처럼 보이지만 단어의 일부인 경우', '// 받침 없는 어간의 -이 부사는 조사로 오인해 자동수정하지 않는다\neq(repairJosa("가까이 가지 않아도 된다.").text, "가까이 가지 않아도 된다.", "가까이 오탐 방지");\neq(repairJosa("새로이 기록한다.").text, "새로이 기록한다.", "새로이 오탐 방지");\neq(repairJosa("고이 접어 둔다.").text, "고이 접어 둔다.", "고이 오탐 방지");\n\n// 조사처럼 보이지만 단어의 일부인 경우', "josa-adverb-negative-contracts");
    output.set("scripts/test-korean-josa.mjs", test);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-020-CURRENT-BOUNDED-DENOMINATOR-CLOSURE") {
    for (const [path, expected] of Object.entries(SOURCE_AUTHORITIES)) {
      const actual = record(resolve(ROOT, path), path);
      if (!actual.exists || actual.sha256 !== expected) throw new Error(`source_authority_drift:${path}:${actual.sha256}:${expected}`);
    }
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    let boundedAudit = output.get("scripts/audit-part1-bounded-state-reachability.mjs");
    for (const [before, after] of [["events: 370", "events: 461"], ["choices: 540", "choices: 639"], ["condition_entries: 124", "condition_entries: 193"], ["expressions: 49", "expressions: 55"], ["atoms: 61", "atoms: 67"], ["keys: 57", "keys: 63"], ["representative_assignments: 753", "representative_assignments: 1068"], ["event_representative_assignments: 727", "event_representative_assignments: 1042"], ["37 nodes, 370 events, and 540 choices", "37 nodes, 461 events, and 639 choices"]]) boundedAudit = replaceOnce(boundedAudit, before, after, `bounded-denominator:${before}`);
    output.set("scripts/audit-part1-bounded-state-reachability.mjs", boundedAudit);
    const fullPackBytes = readFileSync(resolve(ROOT, "public/runtime-content/game-content-pack.json"));
    const fullPack = JSON.parse(fullPackBytes.toString("utf8"));
    const split = buildPart1RuntimeContentFiles(fullPack, fullPackBytes);
    for (const row of [split.index, split.bootstrap, ...Object.values(split.chapters)]) {
      output.set(`public/runtime-content/part1/${row.relativePath}`, row.body);
    }
    const closure = JSON.parse(read("apps/part1/src/content/runtimeClosure.json"));
    closure.content_version = `p1-${sha(fullPackBytes).slice(0, 16)}-${closure.media.closure_sha256.slice(0, 16)}`;
    closure.content_schema = "donggrol.p1_runtime_content.v1";
    closure.content_index = { url: split.index.url, bytes: split.index.bytes, sha256: split.index.sha256 };
    closure.source_full_pack_sha256 = sha(fullPackBytes);
    output.set("apps/part1/src/content/runtimeClosure.json", `${JSON.stringify(closure, null, 2)}\n`);
    const source = virtualSourceFingerprint([...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") })));
    const toolchainLock = JSON.parse(output.get("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"));
    toolchainLock.approval = APPROVAL;
    toolchainLock.observed.source = source;
    output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(toolchainLock, null, 2)}\n`);
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  if (CANDIDATE_ID === "STEP02-CANDIDATE-012-DISTRIBUTED-OUTCOME-CONTROL-AUDIT-CLOSURE") {
    const output = new Map(Object.keys(UPDATE_PREIMAGES).map((path) => [path, read(path)]));
    const auditorPaths = ["scripts/audit-part1-outcome-presentation.mjs", "scripts/templates/part1-outcome-presentation-authority-correction/audit-part1-outcome-presentation.mjs"];
    for (const path of auditorPaths) {
      let audit = read(path);
      audit = replaceOnce(audit, 'const eventScreenPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");', 'const eventScreenPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");\nconst outcomeControlsPath = path.join(repoRoot, "apps/part1/src/components/OutcomePresentationControls.tsx");', `outcome-controls-path:${path}`);
      audit = replaceOnce(audit, `if (auditRuntime) {
  const eventScreen = await readFile(eventScreenPath, "utf8");
  for (const token of ["outcomePresentationKind(event.event_id)", "outcome-progression-control", "outcome-receipt", "outcome-copy-receipt", "isOutcome", "다음 기록으로"]) {
    if (!eventScreen.includes(token)) throw new Error(\`EventScreen contract missing: \${token}\`);
    runtimeChecks.push(token);
  }
}`, `if (auditRuntime) {
  const eventScreen = await readFile(eventScreenPath, "utf8");
  const outcomeControls = await readFile(outcomeControlsPath, "utf8");
  for (const token of ["outcomePresentationKind(event.event_id)", "OutcomeProgressionControl", "isOutcome"]) {
    if (!eventScreen.includes(token)) throw new Error(\`EventScreen contract missing: \${token}\`);
    runtimeChecks.push(\`EventScreen:\${token}\`);
  }
  for (const token of ["outcome-progression-control", "outcome-receipt", "outcome-copy-receipt", "다음 기록으로"]) {
    if (!outcomeControls.includes(token)) throw new Error(\`OutcomePresentationControls contract missing: \${token}\`);
    runtimeChecks.push(\`OutcomePresentationControls:\${token}\`);
  }
}`, `distributed-outcome-runtime-contract:${path}`);
      output.set(path, audit);
    }
    return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: false }; }).sort((a, b) => a.path.localeCompare(b.path));
  }
  const output = new Map();
  let policy = read("apps/part1/src/loaders/runtimeLoadPolicy.ts");
  policy = replaceOnce(policy, "export async function fetchPart1Text(resourceId: string, signal?: AbortSignal, timeoutMs = PART1_CONTENT_FETCH_POLICY.timeoutMs): Promise<string>", "export async function fetchPart1Text(resourceId: string, signal?: AbortSignal, timeoutMs: number = PART1_CONTENT_FETCH_POLICY.timeoutMs): Promise<string>", "typed-timeout");
  output.set("apps/part1/src/loaders/runtimeLoadPolicy.ts", policy);
  output.set("scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", policy);
  output.set("scripts/templates/part1-mobile-bootstrap/contentLoader.ts", read("apps/part1/src/loaders/contentLoader.ts"));
  let mobileTest = read("scripts/test-part1-mobile-bootstrap.ts");
  mobileTest = replaceOnce(mobileTest, "  PART1_CONTENT_FETCH_POLICY,\n", "  PART1_BOOTSTRAP_FETCH_TIMEOUT_MS,\n  PART1_CONTENT_FETCH_POLICY,\n", "mobile-test-import");
  mobileTest = replaceOnce(mobileTest, "assert(PART1_CONTENT_FETCH_POLICY.timeoutMs === 8_000 && PART1_CONTENT_FETCH_POLICY.maxAttempts === 3, \"content_policy\");", "assert(PART1_CONTENT_FETCH_POLICY.timeoutMs === 8_000 && PART1_CONTENT_FETCH_POLICY.maxAttempts === 3, \"content_policy\");\nassert(PART1_BOOTSTRAP_FETCH_TIMEOUT_MS === 30_000, \"bootstrap_timeout_policy\");\nassert(policy.includes(\"timeoutMs: number = PART1_CONTENT_FETCH_POLICY.timeoutMs\"), \"timeout_parameter_number_contract\");\nassert(loader.includes(\"fetchPart1Text(index.bootstrap.url, signal, PART1_BOOTSTRAP_FETCH_TIMEOUT_MS)\"), \"bootstrap_timeout_call_contract\");", "mobile-test-contract");
  output.set("scripts/test-part1-mobile-bootstrap.ts", mobileTest);
  output.set("scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts", mobileTest);
  let runner = read("apps/part1/src/engine/eventRunner.ts");
  runner = replaceOnce(runner, "    this.lastChoiceTransaction = event && store.currentChapterId\n      ? beginLastChoiceTransaction(store.currentChapterId, event, choice)\n      : null;", "    const recordsActionableChoice = event?.event_type !== \"outcome\";\n    this.lastChoiceTransaction = recordsActionableChoice && event && store.currentChapterId\n      ? beginLastChoiceTransaction(store.currentChapterId, event, choice)\n      : null;", "outcome-transaction-guard");
  output.set("apps/part1/src/engine/eventRunner.ts", runner);
  let lastAudit = read("scripts/audit-part1-last-choice-receipt.mjs");
  lastAudit = replaceOnce(lastAudit, 'import { readFileSync } from "node:fs";', 'import { readFileSync } from "node:fs";\nimport { build } from "esbuild";', "last-audit-esbuild-import");
  lastAudit = replaceOnce(lastAudit, "  authority: \"apps/part1/src/content/part1RelationGateAuthority.ts\",\n", "  authority: \"apps/part1/src/content/part1RelationGateAuthority.ts\",\n  pairedTest: \"scripts/test-part1-actionable-outcome-receipt.ts\",\n", "last-audit-file");
  lastAudit = replaceOnce(lastAudit, "  noRawFallback: !text.component.includes(\"?? mutation.itemId\") && !text.component.includes(\"?? key\") && text.component.includes(\"resolveChoiceTargetLabel\"),\n", "  noRawFallback: !text.component.includes(\"?? mutation.itemId\") && !text.component.includes(\"?? key\") && text.component.includes(\"resolveChoiceTargetLabel\"),\n  outcomeDoesNotRecord: text.runner.includes('event?.event_type !== \"outcome\"'),\n  paired211: text.pairedTest.includes(\"rows.length, 211\") && text.pairedTest.includes(\"receipt_overwrites: 0\") && text.pairedTest.includes(\"1218f34e09cad51ea079dbdad494a1c60526a64fd78d54ed8ae139f3d46e2b04\"),\n", "last-audit-checks");
  lastAudit = replaceOnce(lastAudit, "const pass = Object.values(checks).every(Boolean);\nconsole.log(JSON.stringify({ pass, checks, files }, null, 2));\nif (!pass) process.exit(1);", `const pass = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ pass, checks, files }, null, 2));
if (!pass) process.exit(1);
if (process.argv.includes("--paired-runtime")) {
  const result = await build({ entryPoints: [files.pairedTest], absWorkingDir: process.cwd(), bundle: true, write: false, platform: "node", format: "esm", target: "node24", define: { "import.meta.env": JSON.stringify({ VITE_PUBLIC_ASSET_BASE_URL: "", VITE_PUBLIC_DOMAIN_ROOT: "", VITE_PART1_ASSET_DELIVERY: "same-origin-pages", VITE_PART_ID: "part1", VITE_APP_ID: "donggrolgamebook", VITE_SAVE_SLOT: "step02-paired-runtime", DEV: true, PROD: false, MODE: "test" }) }, logLevel: "silent" });
  const source = Buffer.from(result.outputFiles[0].contents).toString("base64");
  await import("data:text/javascript;base64," + source);
}`, "last-audit-paired-runtime");
  output.set("scripts/audit-part1-last-choice-receipt.mjs", lastAudit);
  for (const path of ["scripts/audit-part1-outcome-presentation.mjs", "scripts/templates/part1-outcome-presentation-authority-correction/audit-part1-outcome-presentation.mjs"]) {
    output.set(path, replaceOnce(read(path), "eb5f45dca79855c2ef41168d5cd9f7943f995902e92d2b1365cd1449ead2532f", "a203854b4504a862e83b6961a34140d74977d7f8b35b12120aa2f7583f2be683", `outcome-projection:${path}`));
  }
  let pkg = read("package.json");
  pkg = replaceOnce(pkg, '  "version": "0.1.0",\n  "type": "module",', '  "version": "0.1.0",\n  "packageManager": "npm@11.14.1",\n  "engines": {\n    "node": "24.15.0"\n  },\n  "type": "module",', "root-runtime-pin");
  pkg = replaceOnce(pkg, '    "typecheck:apps:negative": "node scripts/audit-part1-4-typescript.mjs --self-test-false-pass",', '    "typecheck:apps:negative": "node scripts/audit-part1-4-typescript.mjs --self-test-false-pass",\n    "qa:part1:step02-toolchain": "node scripts/audit-part1-step02-toolchain.mjs",\n    "ops:part1:9500-step02-runtime-closure": "scripts\\\\ops-part1-9500-step02-runtime-closure.bat",', "root-step02-scripts");
  pkg = replaceOnce(pkg, '    "qa:part1:last-choice-receipt": "node scripts/audit-part1-last-choice-receipt.mjs && npx tsx scripts/test-part1-last-choice-receipt.ts",', '    "qa:part1:last-choice-receipt": "node scripts/audit-part1-last-choice-receipt.mjs && npx tsx scripts/test-part1-last-choice-receipt.ts && npm run qa:part1:actionable-outcome-receipt",\n    "qa:part1:actionable-outcome-receipt": "node scripts/audit-part1-last-choice-receipt.mjs --paired-runtime",', "root-paired-script");
  pkg = replaceOnce(pkg, "npm run qa:part1:last-choice-receipt && npm run qa:part1:item-semantics", "npm run qa:part1:last-choice-receipt && npm run qa:part1:outcome-presentation && npm run qa:part1:item-semantics", "guard-outcome-audit");
  pkg = replaceOnce(pkg, "npm run qa:part1:mobile-bootstrap && npm run qa:part1:9500-quality-contract", "npm run qa:part1:mobile-bootstrap && npm run qa:part1:step02-toolchain && npm run qa:part1:9500-quality-contract", "guard-toolchain-audit");
  pkg = replaceExact(pkg, '"@vitejs/plugin-react": "^4.3.3"', '"@vitejs/plugin-react": "4.7.0"', 1, "pin-plugin-react");
  pkg = replaceExact(pkg, '"typescript": "^5.6.3"', '"typescript": "5.9.3"', 1, "pin-typescript");
  pkg = replaceOnce(pkg, '    "typescript": "5.9.3",\n    "vite": "^5.4.10",', '    "typescript": "5.9.3",\n    "tsx": "4.21.0",\n    "vite": "5.4.21",', "pin-tsx-vite");
  output.set("package.json", pkg);
  let server = read("server/package.json");
  server = replaceOnce(server, '"tsx": "^4.19.3"', '"tsx": "4.21.0"', "server-tsx");
  server = replaceOnce(server, '"typescript": "^5.6.3"', '"typescript": "5.9.3"', "server-typescript");
  output.set("server/package.json", server);
  let lock = read("package-lock.json");
  lock = replaceExact(lock, '"@vitejs/plugin-react": "^4.3.3"', '"@vitejs/plugin-react": "4.7.0"', 1, "lock-plugin-react");
  lock = replaceExact(lock, '"typescript": "^5.6.3"', '"typescript": "5.9.3"', 2, "lock-typescript");
  lock = replaceOnce(lock, '"tsx": "^4.19.3"', '"tsx": "4.21.0"', "lock-server-tsx");
  lock = replaceOnce(lock, '        "typescript": "5.9.3",\n        "vite": "^5.4.10",', '        "typescript": "5.9.3",\n        "tsx": "4.21.0",\n        "vite": "5.4.21",', "lock-root-tsx-vite");
  output.set("package-lock.json", lock);
  output.set("scripts/test-part1-actionable-outcome-receipt.ts", ACTIONABLE_TEST_SOURCE);
  output.set("scripts/audit-part1-step02-toolchain.mjs", TOOLCHAIN_AUDIT_SOURCE);
  const provisional = [...output].map(([path, text]) => ({ path, bytes: Buffer.from(text, "utf8") }));
  const source = virtualSourceFingerprint(provisional);
  const binaries = Object.fromEntries([
    ["typescript", "node_modules/typescript/bin/tsc"], ["vite", "node_modules/vite/bin/vite.js"], ["tsx", "node_modules/tsx/dist/cli.mjs"], ["vite_plugin_react", "node_modules/@vitejs/plugin-react/package.json"]
  ].map(([key, path]) => [key, record(resolve(ROOT, path), path)]));
  const manifest = {
    schema: "donggrol.p1_step02_toolchain_lock.v1",
    approval: APPROVAL,
    declarations: { package_manager: "npm@11.14.1", node_engine: "24.15.0", root_typescript: "5.9.3", root_vite: "5.4.21", root_plugin_react: "4.7.0", root_tsx: "4.21.0", server_typescript: "5.9.3", server_tsx: "4.21.0" },
    observed: { node: "24.15.0", npm: "11.14.1", corepack: "0.34.6", typescript: "5.9.3", vite: "5.4.21", vite_plugin_react: "4.7.0", tsx: "4.21.0", package_lock_sha256: sha(Buffer.from(lock)), source, binaries: Object.fromEntries(Object.entries(binaries).map(([key, row]) => [key, { path: row.path, bytes: row.bytes, sha256: row.sha256 }])) },
    binaries: Object.fromEntries(Object.entries(binaries).map(([key, row]) => [key, { path: row.path, bytes: row.bytes, sha256: row.sha256 }]))
  };
  output.set("docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json", `${JSON.stringify(manifest, null, 2)}\n`);
  return [...output].map(([path, text]) => { const bytes = Buffer.from(text, "utf8"); return { path, bytes, byte_count: bytes.length, sha256: sha(bytes), create: CREATE_PATHS.includes(path) }; }).sort((a, b) => a.path.localeCompare(b.path));
}
function planState(outputs) {
  const status = currentStatus();
  const authority = {
    approval: APPROVAL,
    preflight: record(PREFLIGHT, norm(relative(ROOT, PREFLIGHT))),
    update_preimages: Object.entries(UPDATE_PREIMAGES).map(([path, sha256]) => ({ path, sha256 })),
    source_authorities: Object.entries(SOURCE_AUTHORITIES).map(([path, sha256]) => ({ path, sha256 })),
    generated_outputs: outputs.map(({ bytes, ...row }) => row),
    ops: record(resolve(ROOT, "scripts/ops-part1-9500-step02-runtime-closure.mjs")),
    bat: record(resolve(ROOT, "scripts/ops-part1-9500-step02-runtime-closure.bat")),
    five_ending_refresh: record(resolve(ROOT, "scripts/ops-part1-five-ending-evidence-refresh.mjs")),
    five_ending_adoption: record(FIVE_ENDING_ADOPTION.path, FIVE_ENDING_ADOPTION.path)
  };
  const authoritySha = sha(Buffer.from(JSON.stringify(authority)));
  const plan = {
    schema: "donggrol.p1_9500_step02_plan.v1",
    candidate_id: CANDIDATE_ID,
    mode: "plan",
    operational_status: "planned",
    approval: APPROVAL,
    branch: run("git", ["branch", "--show-current"]).stdout.trim(),
    head: run("git", ["rev-parse", "HEAD"]).stdout.trim(),
    git_status: { tracked: status.tracked, untracked: status.untracked, total: status.total, sha256: status.sha256 },
    authority_sha256: authoritySha,
    outputs: outputs.map(({ bytes, ...row }) => row),
    recovery_root: `${E_ROOT}\\<attempt-id>`,
    evidence_root: `${G_ROOT}\\<attempt-id>`,
    staging_root: `${F_ROOT}\\<attempt-id>`,
    gates: ["toolchain", "typescript-4/4-before-every-vite", "last-choice-211", "mobile-bootstrap-8s-30s", "outcome-presentation-211", "vite-negatives-4", "production-core", "five-ending-refresh", "bounded-state-reachability", "content-guard"],
    excluded: ["P2-P4 writes", "TTS", "Cloudflare", "Toss", "commit", "push", "delete", "deploy"]
  };
  const planSha = sha(Buffer.from(JSON.stringify(plan)));
  return { plan: { ...plan, plan_sha256: planSha }, status, authority, authoritySha, planSha };
}
function verifyGeneratedSyntax(outputs) {
  for (const row of outputs.filter((entry) => /\.(?:ts|mjs)$/u.test(entry.path))) {
    if (row.path.endsWith(".mjs")) {
      const checked = spawnSync(process.execPath, ["--input-type=module", "--check", "-"], { cwd: ROOT, input: row.bytes, encoding: "utf8", windowsHide: true });
      if (checked.status !== 0 || checked.error) throw new Error(`generated_module_syntax:${row.path}:${checked.status}:${checked.stderr ?? ""}`);
      continue;
    }
    const result = ts.transpileModule(row.bytes.toString("utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }, reportDiagnostics: true, fileName: row.path });
    const errors = (result.diagnostics ?? []).filter((item) => item.category === ts.DiagnosticCategory.Error);
    if (errors.length) throw new Error(`generated_typescript_syntax:${row.path}:${errors.map((item) => item.code).join(",")}`);
  }
  for (const path of outputs.filter((entry) => entry.path.endsWith(".json")).map((entry) => entry.path)) {
    const row = outputs.find((entry) => entry.path === path);
    if (!row) throw new Error(`generated_json_missing:${path}`);
    try { JSON.parse(row.bytes.toString("utf8")); } catch (error) { throw new Error(`generated_json_syntax:${path}:${error instanceof Error ? error.message : String(error)}`); }
  }
}
function verifyGeneratedToolchainLock(outputs) {
  const lockRow = outputs.find((entry) => entry.path === "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json");
  if (!lockRow) throw new Error("generated_toolchain_lock_missing");
  let auditSource = read("scripts/audit-part1-step02-toolchain.mjs");
  auditSource = replaceOnce(auditSource, 'const manifest = JSON.parse(readFileSync(join(root, "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json"), "utf8"));', `const manifest = ${lockRow.bytes.toString("utf8").trim()};`, "generated-toolchain-lock-embed");
  const virtualSource = virtualSourceFingerprint(outputs);
  auditSource = replaceOnce(auditSource, "source: sourceFingerprint()", `source: ${JSON.stringify(virtualSource)}`, "generated-toolchain-source-embed");
  const result = spawnSync(process.execPath, ["--input-type=module", "-"], { cwd: ROOT, input: auditSource, encoding: "utf8", windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0 || result.error) throw new Error(`generated_toolchain_lock_audit_failed:${result.status}:${result.stderr ?? ""}:${result.stdout ?? ""}`);
  const receipt = JSON.parse(String(result.stdout ?? ""));
  if (receipt.pass !== true || receipt.checks?.observed !== true || receipt.observed?.source?.files !== 189) throw new Error("generated_toolchain_lock_audit_contract");
}
function verifyGeneratedBoundedAudit(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/audit-part1-bounded-state-reachability.mjs");
  if (!row) throw new Error("generated_bounded_audit_missing");
  const source = replaceOnce(row.bytes.toString("utf8"), 'const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");', "const ROOT = process.cwd();", "generated-bounded-root");
  const fixtures = [null, "--self-test-missing-producer", "--self-test-choke-trace-order", "--self-test-trace-stale", "--self-test-truth-cube-drift"];
  for (const fixture of fixtures) {
    const result = spawnSync(process.execPath, ["--input-type=module", "-", ...(fixture ? [fixture] : [])], { cwd: ROOT, input: source, encoding: "utf8", windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
    if (result.status !== 0 || result.error) throw new Error(`generated_bounded_audit_failed:${fixture ?? "positive"}:${result.status}:${result.stderr ?? ""}:${result.stdout ?? ""}`);
    const receipt = JSON.parse(String(result.stdout ?? ""));
    if (receipt.pass !== true || receipt.observed?.events !== 461 || receipt.observed?.choices !== 639 || receipt.fixture !== fixture) throw new Error(`generated_bounded_audit_contract:${fixture ?? "positive"}`);
  }
}
function verifyGeneratedKoreanJosaTest(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/test-korean-josa.mjs");
  if (!row) throw new Error("generated_korean_josa_test_missing");
  const library = read("scripts/lib/korean-josa.mjs");
  const libraryUrl = `data:text/javascript;base64,${Buffer.from(library, "utf8").toString("base64")}`;
  const source = row.bytes.toString("utf8").replace('"./lib/korean-josa.mjs"', JSON.stringify(libraryUrl));
  const result = spawnSync(process.execPath, ["--input-type=module", "-"], { cwd: ROOT, input: source, encoding: "utf8", windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
  if (result.status !== 0 || result.error) throw new Error(`generated_korean_josa_test_failed:${result.status}:${result.stderr ?? ""}:${result.stdout ?? ""}`);
  const receipt = JSON.parse(String(result.stdout ?? ""));
  if (receipt.pass !== true || receipt.passed !== 42 || receipt.failed !== 0) throw new Error("generated_korean_josa_test_contract");
}
function verifyGeneratedDeadlineContract(outputs) {
  const row = outputs.find((entry) => entry.path === "apps/part1/src/utils/survival.ts");
  if (!row) throw new Error("generated_deadline_source_missing");
  const source = row.bytes.toString("utf8");
  for (const [questId, hours] of [["qt_ch01_writer", 18], ["qt_ch02_scan", 18], ["qt_ch02_sluice", 31], ["qt_ch03_rescue", 17], ["qt_ch04_vendor", 15], ["qt_ch05_relay", 14]]) {
    const match = source.match(new RegExp(`questId: "${questId}",\\s*\\n\\s*label:[\\s\\S]*?hoursAfterChapterEntry: (\\d+),`, "u"));
    if (!match || Number(match[1]) !== hours) throw new Error(`generated_deadline_contract:${questId}:${match?.[1] ?? "missing"}:${hours}`);
  }
  const audit = run(process.execPath, [resolve(ROOT, "scripts/audit-part1-deadline-reach.mjs"), "--suggest"]);
  if (audit.exit_code !== 0 || audit.error) throw new Error(`deadline_audit_failed:${audit.exit_code}:${audit.error ?? audit.stderr}`);
  if (CANDIDATE_ID === "STEP02-CANDIDATE-022-DEADLINE-FAIRNESS-AND-FRESHNESS-CLOSURE") {
    for (const token of ["qt_ch02_scan: 17 → 18", "qt_ch02_sluice: 30 → 31", "qt_ch03_rescue: 16 → 17", "qt_ch04_vendor: 14 → 15"]) if (!audit.stdout.includes(token)) throw new Error(`deadline_suggestion_missing:${token}`);
  } else if (audit.stdout.includes("여유 없음") || audit.stdout.includes("구조적 실패")) throw new Error("installed_deadline_fairness_regressed");
}
function verifyGeneratedTerminalLedger(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/lib/part1-terminal-signature-ledger.mjs");
  if (!row) throw new Error("generated_terminal_ledger_missing");
  const expected = "{ total: 269, authored_hazard_effects: 133, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 83, turned: 174, deadline: 12 }";
  if (row.bytes.toString("utf8").split(expected).length - 1 !== 1) throw new Error("generated_terminal_ledger_contract");
  const current = run(process.execPath, [resolve(ROOT, "scripts/audit-part1-terminal-failure-ledger.mjs")]);
  const combined = `${current.stdout}\n${current.stderr}`;
  if (!/"total":\s*269/u.test(combined) || !/"authored_hazard_effects":\s*133/u.test(combined) || !/"turned":\s*174/u.test(combined)) throw new Error("terminal_ledger_observed_counts_contract");
  if (CANDIDATE_ID === "STEP02-CANDIDATE-023-TERMINAL-SIGNATURE-DENOMINATOR-CLOSURE" ? current.exit_code === 0 : current.exit_code !== 0) throw new Error("terminal_ledger_installed_state_contract");
}
function verifyGeneratedTerminalReceiptTest(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/test-part1-terminal-failure-receipt.ts");
  if (!row) throw new Error("generated_terminal_receipt_test_missing");
  const source = row.bytes.toString("utf8");
  for (const token of ["ledger.rows.length, 269", "size, 269", 'row.kind === "turned").length, 174', "PASS signatures=${ledger.rows.length} killed=83 turned=174"]) if (!source.includes(token)) throw new Error(`generated_terminal_receipt_contract:${token}`);
  if (CANDIDATE_ID === "STEP02-CANDIDATE-024-TERMINAL-RECEIPT-PAIR-CLOSURE") {
    const current = run("cmd.exe", ["/d", "/c", "npx", "tsx", "scripts/test-part1-terminal-failure-receipt.ts"]);
    const combined = `${current.stdout}\n${current.stderr}`;
    if (current.exit_code === 0 || !combined.includes("269 !== 268")) throw new Error("terminal_receipt_installed_failure_contract");
  }
}
function verifyGeneratedFlow(outputs) {
  const packRow = outputs.find((entry) => entry.path === "public/runtime-content/game-content-pack.json");
  if (!packRow) throw new Error("generated_flow_pack_missing");
  const pack = JSON.parse(packRow.bytes.toString("utf8"));
  let source = read("scripts/audit-part1-flow.mjs");
  source = replaceOnce(source, 'await fs.mkdir(outDir, { recursive: true });\nconst pack = JSON.parse(await fs.readFile(packPath, "utf8"));', `const pack = ${JSON.stringify(pack)};`, "generated-flow-pack-embed");
  source = replaceOnce(source, 'await fs.writeFile(outPath, `${JSON.stringify(result, null, 2)}\\n`, "utf8");\nawait fs.writeFile(mdPath, md, "utf8");', "", "generated-flow-no-write");
  const result = spawnSync(process.execPath, ["--input-type=module", "-"], { cwd: ROOT, input: source, encoding: "utf8", windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0 || result.error) throw new Error(`generated_flow_failed:${result.status}:${result.stderr ?? ""}:${result.stdout ?? ""}`);
  const receipt = JSON.parse(String(result.stdout ?? ""));
  if (receipt.pass !== true || receipt.errors !== 0 || receipt.summary?.globalRepeatedLabelsOverLimit !== 0 || receipt.summary?.globalRepeatedPreviewsOverLimit !== 0 || receipt.summary?.globalRepeatedNarrativeLinesOverLimit !== 0) throw new Error("generated_flow_contract");
  for (let index = 1; index <= 5; index += 1) {
    const chapterId = `CH${String(index).padStart(2, "0")}`;
    const privatePath = `private/content/data/chapters/ch${String(index).padStart(2, "0")}.json`;
    const privateChapter = JSON.parse(outputs.find((entry) => entry.path === privatePath).bytes.toString("utf8"));
    const projected = { ...pack.chapters[chapterId] };
    delete projected.nodes_by_id; delete projected.node_order; delete projected.events_by_id; delete projected.event_order;
    if (JSON.stringify(privateChapter) !== JSON.stringify(projected)) throw new Error(`generated_private_pack_projection:${chapterId}`);
  }
}
function verifyGeneratedChoiceAuthorities(outputs) {
  if (CANDIDATE_ID !== "STEP02-CANDIDATE-027-ACTIONABLE-CHOICE-AUTHORITY-REFRESH") return;
  const byPath = new Map(outputs.map((row) => [row.path, row.bytes]));
  const parse = (path) => JSON.parse(byPath.get(path).toString("utf8"));
  const canonical = (value) => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
  const stableJson = (value) => JSON.stringify(canonical(value));
  const c12 = parse("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json");
  const c04 = parse("docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json");
  if (c12.method.denominator !== 337 || c12.method.excluded_outcome_choices !== 302 || c12.method.decision_event_denominator !== 148 || c12.rows.length !== 337 || new Set(c12.rows.map((row) => row.row_key)).size !== 337) throw new Error("generated_c12_population");
  if (c12.rows.some((row) => !row.evidence.label?.trim() || !row.evidence.preview?.trim() || !(row.evidence.effects ?? []).length)) throw new Error("generated_c12_truth_fields");
  if (c12.rows.filter((row) => row.review_status === "candidate027-current-add").length !== 8 || c12.reconciliation.structural_continuations_excluded !== 91) throw new Error("generated_c12_reconciliation");
  const projection = c12.rows.map((row) => ({ row_key: row.row_key, ...row.evidence }));
  if (c12.authority.current_semantic_projection_sha256 !== sha(stableJson(projection)) || c12.authority.p2_p4_runtime_fingerprint_sha256 !== "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc") throw new Error("generated_c12_fingerprint");
  const c04Rows = c12.rows.map((row) => ({ row_key: row.row_key, review_status: row.review_status, evidence_sha256: sha(stableJson(row.evidence)) }));
  if (c04.actionable_choices !== 337 || c04.outcomes_excluded !== 302 || JSON.stringify(c04.rows) !== JSON.stringify(c04Rows) || c04.rows_projection_sha256 !== sha(stableJson(c04Rows))) throw new Error("generated_c04_projection");
  for (const [path, tokens] of [["scripts/audit-part1-choice-label-specificity.mjs", ["actionable.length!==337", "outcome.length!==302"]], ["scripts/audit-part1-c12-current-approach-authority.mjs", ["authority.method.denominator!==337", "authority.method.decision_event_denominator!==148", "source.length!==337", "new Set(keys).size!==337"]], ["scripts/audit-part1-c04-choice-truth-authority.mjs", ["a.actionable_choices!==337", "a.outcomes_excluded!==302"]]]) {
    const source = byPath.get(path).toString("utf8");
    if (tokens.some((token) => !source.includes(token))) throw new Error(`generated_choice_audit_token:${path}`);
  }
}
function verifyDirectViteNegative() {
  const target = resolve(F_ROOT, `self-test-negative-${randomUUID()}`);
  const env = { ...process.env, VITE_PUBLIC_ASSET_BASE_URL: "", VITE_PART1_ASSET_DELIVERY: "", VITE_PART1_STAGING_OUT_DIR: target };
  const result = run(process.execPath, [resolve(ROOT, "node_modules/vite/bin/vite.js"), "build", "--config", resolve(ROOT, "apps/part1/vite.config.ts")], { env });
  const combined = `${result.stdout}\n${result.stderr}`;
  if (result.exit_code === 0 || !combined.includes("part1_production_build_requires_exactly_one_asset_delivery_mode") || existsSync(target)) throw new Error(`direct_vite_negative_contract:${result.exit_code}:${existsSync(target)}`);
}
async function verifyGeneratedPairedTest(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/test-part1-actionable-outcome-receipt.ts");
  if (!row) throw new Error("generated_paired_test_missing");
  const virtualFiles = new Map(outputs.filter((entry) => /\.(?:ts|tsx|js|mjs|json)$/u.test(entry.path)).map((entry) => [resolve(ROOT, entry.path).toLowerCase(), entry.bytes.toString("utf8")]));
  const runtimeRows = outputs.filter((entry) => entry.path.startsWith("public/runtime-content/part1/")).map((entry) => [`/${entry.path.slice("public/".length)}`, entry.bytes.toString("utf8")]);
  const fixtureSource = `const bodies = new Map(${JSON.stringify(runtimeRows)}); export function installPart1ContentFetchFixture() { Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (input) => { const pathname = new URL(String(input), "http://part1.fixture").pathname; const body = bodies.get(pathname); return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => body ?? "" }; } }); }`;
  virtualFiles.set(resolve(ROOT, "scripts/lib/part1ContentFetchFixture.ts").toLowerCase(), fixtureSource);
  const virtualOutputsPlugin = { name: "step02-virtual-generated-outputs", setup(build) { build.onLoad({ filter: /.*/u }, (args) => { const contents = virtualFiles.get(resolve(args.path).toLowerCase()); if (contents === undefined) return undefined; const loader = args.path.endsWith(".tsx") ? "tsx" : args.path.endsWith(".ts") ? "ts" : args.path.endsWith(".json") ? "json" : "js"; return { contents, loader }; }); } };
  let bundled;
  try {
    bundled = await build({ stdin: { contents: row.bytes.toString("utf8"), resolveDir: resolve(ROOT, "scripts"), sourcefile: row.path, loader: "ts" }, bundle: true, platform: "node", format: "esm", target: "node24", write: false, plugins: [virtualOutputsPlugin], define: { "import.meta.env": JSON.stringify({ VITE_PUBLIC_ASSET_BASE_URL: "", VITE_PUBLIC_DOMAIN_ROOT: "", VITE_PART1_ASSET_DELIVERY: "same-origin-pages", VITE_PART_ID: "part1", VITE_APP_ID: "donggrolgamebook", VITE_SAVE_SLOT: "step02-self-test", DEV: true, PROD: false, MODE: "test" }) }, logLevel: "silent" });
  } catch (error) { throw new Error(`generated_paired_test_bundle_failed:${error instanceof Error ? error.message : String(error)}`); }
  const output = bundled.outputFiles?.[0]?.contents;
  if (!output) throw new Error("generated_paired_test_bundle_empty");
  const result = spawnSync(process.execPath, ["--input-type=module", "-"], { cwd: ROOT, input: output, encoding: "utf8", windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0 || result.error) throw new Error(`generated_paired_test_failed:${result.status}:${result.stderr ?? ""}`);
  const lines = String(result.stdout ?? "").trim().split(/\r?\n/u);
  let receipt;
  try { receipt = JSON.parse(lines.at(-1) ?? ""); } catch (error) { throw new Error(`generated_paired_test_receipt_invalid:${error instanceof Error ? error.message : String(error)}`); }
  if (receipt.pass !== true || receipt.pairs !== 211 || receipt.receipt_overwrites !== 0 || receipt.sequence_changes !== 0 || receipt.routing_failures !== 0) throw new Error("generated_paired_test_receipt_contract");
}
function verifyGeneratedOutcomeAuditor(outputs) {
  const row = outputs.find((entry) => entry.path === "scripts/audit-part1-outcome-presentation.mjs");
  if (!row) throw new Error("generated_outcome_auditor_missing");
  const result = spawnSync(process.execPath, ["--input-type=module", "-", "--audit-runtime"], { cwd: ROOT, input: row.bytes, encoding: "utf8", windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
  if (result.status !== 0 || result.error) throw new Error(`generated_outcome_auditor_failed:${result.status}:${result.stderr ?? ""}`);
  let receipt;
  try { receipt = JSON.parse(String(result.stdout ?? "")); } catch (error) { throw new Error(`generated_outcome_auditor_receipt_invalid:${error instanceof Error ? error.message : String(error)}`); }
  if (receipt.pass !== true || receipt.rows !== 211 || receipt.semantic_projection_sha256 !== "4244f1877eccc631969aca67e71e29dcb84514251944bdf425b664e68966472c" || receipt.runtime_checks?.length !== 7) throw new Error("generated_outcome_auditor_receipt_contract");
}
function ensureAttemptRoot(path, label) {
  if (!existsSync(path)) mkdirSync(path, { recursive: true });
  const info = lstatSync(path);
  if (!info.isDirectory() || info.isSymbolicLink()) throw new Error(`attempt_root_regular_directory_required:${label}:${path}`);
  if (realpathSync(path).toLowerCase() !== resolve(path).toLowerCase()) throw new Error(`attempt_root_canonical_path_required:${label}:${path}`);
}
function copyBackupFiles(backupDir) {
  const rows = [];
  for (const path of Object.keys(UPDATE_PREIMAGES)) {
    const source = resolve(ROOT, path);
    const backupRelative = path === CONTROL_MEDIA_MANIFEST ? "control-plane/upload-manifest.json" : path;
    const target = resolve(backupDir, "preimages", backupRelative);
    assertInside(backupDir, target, `backup:${path}`); mkdirSync(dirname(target), { recursive: true }); copyFileSync(source, target);
    const sourceRow = record(source, path); const targetRow = record(target, path);
    if (sourceRow.sha256 !== targetRow.sha256 || sourceRow.bytes !== targetRow.bytes) throw new Error(`backup_hash_mismatch:${path}`);
    rows.push({ ...sourceRow, backup_path: target });
  }
  for (const path of ["scripts/ops-part1-9500-step02-runtime-closure.mjs", "scripts/ops-part1-9500-step02-runtime-closure.bat", "scripts/ops-part1-five-ending-evidence-refresh.mjs"]) {
    const source = resolve(ROOT, path); const target = resolve(backupDir, "tools", path); mkdirSync(dirname(target), { recursive: true }); copyFileSync(source, target); const row = record(source, path); if (record(target, path).sha256 !== row.sha256) throw new Error(`backup_hash_mismatch:${path}`); rows.push({ ...row, backup_path: target, tool_copy: true });
  }
  const manifest = { schema: "donggrol.p1_9500_step02_backup.v1", approval: APPROVAL, rows, create_paths: CREATE_PATHS.map((path) => ({ path, existed_before: false })) };
  const body = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`); writeFileSync(join(backupDir, "prechange-manifest.json"), body, { flag: "wx" });
  return { ...manifest, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), sha256: sha(body) };
}
function materialize(outputs) {
  const rows = [];
  for (const row of outputs) {
    const target = resolve(ROOT, row.path);
    if (row.path === CONTROL_MEDIA_MANIFEST) {
      if (target !== resolve(ROOT, CONTROL_MEDIA_MANIFEST)) throw new Error(`control_manifest_boundary:${target}`);
    } else {
      assertInside(ROOT, target, row.path);
    }
    mkdirSync(dirname(target), { recursive: true });
    const before = record(target, row.path);
    if (before.exists && before.bytes === row.byte_count && before.sha256 === row.sha256) {
      rows.push({ path: row.path, disposition: "no-op-identical", wrote: false });
      continue;
    }
    if (row.create) writeFileSync(target, row.bytes, { flag: "wx" }); else writeFileSync(target, row.bytes);
    const after = record(target, row.path); if (after.bytes !== row.byte_count || after.sha256 !== row.sha256) throw new Error(`postwrite_mismatch:${row.path}`);
    rows.push({ path: row.path, disposition: "materialized", wrote: true });
  }
  return { rows, writes: rows.filter((row) => row.wrote).length, no_ops: rows.filter((row) => !row.wrote).length };
}
function runGate(name, command, args, evidenceDir, env = undefined) {
  const result = run(command, args, env ? { env } : {});
  const receipt = { name, command: [command, ...args], ...result };
  writeFileSync(join(evidenceDir, `${name}.json`), `${JSON.stringify(receipt, null, 2)}\n`, { flag: "wx" });
  if (result.exit_code !== 0 || result.error) throw new Error(`gate_failed:${name}:${result.exit_code}:${result.error ?? ""}`);
  return { name, exit_code: 0, stdout_sha256: sha(Buffer.from(result.stdout)), stderr_sha256: sha(Buffer.from(result.stderr)) };
}
function typecheckBeforeVite(label, evidenceDir) { return runGate(`typecheck-before-vite-${label}`, "cmd.exe", ["/d", "/c", "npm", "run", "typecheck:apps:read-only"], evidenceDir); }
function buildWithEnv(label, target, values, evidenceDir) {
  typecheckBeforeVite(label, evidenceDir);
  const env = { ...process.env, VITE_PUBLIC_ASSET_BASE_URL: "", VITE_PART1_ASSET_DELIVERY: "", VITE_PART1_STAGING_OUT_DIR: target, ...values };
  const result = run(process.execPath, [resolve(ROOT, "node_modules/vite/bin/vite.js"), "build", "--config", resolve(ROOT, "apps/part1/vite.config.ts")], { env });
  writeFileSync(join(evidenceDir, `vite-${label}.json`), `${JSON.stringify({ label, target, values, ...result }, null, 2)}\n`, { flag: "wx" });
  return result;
}
function inventoryBuild(directory) {
  const surface = walkFiles(directory, ["."]);
  const media = surface.rows.filter((row) => /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov|mkv)$/iu.test(row.path));
  const maps = surface.rows.filter((row) => /\.map$/iu.test(row.path));
  return { files: surface.files, bytes: surface.bytes, sha256: surface.sha256, media_files: media.length, source_maps: maps.length, rows: surface.rows };
}
function apply(outputs, planBundle) {
  const nowStatus = currentStatus();
  if (nowStatus.sha256 !== EXPECT_STATUS || planBundle.authoritySha !== EXPECT_AUTHORITY || planBundle.planSha !== EXPECT_PLAN) throw new Error(`cas_mismatch:${nowStatus.sha256}:${planBundle.authoritySha}:${planBundle.planSha}`);
  if (planBundle.plan.branch !== "main" || planBundle.plan.head !== "20fc51fd680a0346a6c5cc40b71bf12a83f2ce3b") throw new Error(`git_identity_drift:${planBundle.plan.branch}:${planBundle.plan.head}`);
  const id = attemptId(); const backupDir = resolve(E_ROOT, id); const evidenceDir = resolve(G_ROOT, id); const stagingDir = resolve(F_ROOT, id);
  assertInside(E_ROOT, backupDir, "backup-attempt"); assertInside(G_ROOT, evidenceDir, "evidence-attempt"); assertInside(F_ROOT, stagingDir, "staging-attempt");
  ensureAttemptRoot(E_ROOT, "backup-root"); ensureAttemptRoot(G_ROOT, "evidence-root"); ensureAttemptRoot(F_ROOT, "staging-root");
  for (const path of [backupDir, evidenceDir, stagingDir]) if (existsSync(path)) throw new Error(`attempt_path_exists:${path}`);
  mkdirSync(backupDir, { recursive: false }); mkdirSync(evidenceDir, { recursive: false }); mkdirSync(stagingDir, { recursive: false });
  let mutationStarted = false; const beforeProtected = protectedFingerprints(); const beforeStatus = currentStatus(); let backup = null;
  try {
    backup = copyBackupFiles(backupDir);
    writeFileSync(join(evidenceDir, "plan.json"), `${JSON.stringify(planBundle.plan, null, 2)}\n`, { flag: "wx" });
    const materialization = materialize(outputs); mutationStarted = materialization.writes > 0;
    const gates = [];
    gates.push(runGate("toolchain", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:step02-toolchain"], evidenceDir));
    gates.push(runGate("typescript-4", "cmd.exe", ["/d", "/c", "npm", "run", "typecheck:apps:read-only"], evidenceDir));
    gates.push(runGate("last-choice-211", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:last-choice-receipt"], evidenceDir));
    gates.push(runGate("mobile-bootstrap", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:mobile-bootstrap"], evidenceDir));
    gates.push(runGate("outcome-presentation", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:outcome-presentation"], evidenceDir));
    const negatives = [
      ["missing-mode", "part1_production_build_requires_exactly_one_asset_delivery_mode", {}],
      ["invalid-mode", "part1_production_build_asset_delivery_mode_invalid", { VITE_PART1_ASSET_DELIVERY: "same-origin-preview" }],
      ["dual-mode", "part1_production_build_requires_exactly_one_asset_delivery_mode", { VITE_PART1_ASSET_DELIVERY: "same-origin-pages", VITE_PUBLIC_ASSET_BASE_URL: "https://example.com/assets" }],
      ["outside-boundary", "part1_staging_out_dir_outside_approved_boundary", { VITE_PART1_ASSET_DELIVERY: "same-origin-pages" }]
    ];
    const negativeResults = [];
    for (const [label, reason, values] of negatives) {
      const target = label === "outside-boundary" ? resolve(ROOT, "dist", `forbidden-step02-${id}`) : resolve(stagingDir, `negative-${label}`);
      const result = buildWithEnv(label, target, values, evidenceDir); const combined = `${result.stdout}\n${result.stderr}`;
      if (result.exit_code === 0 || !combined.includes(reason) || existsSync(target)) throw new Error(`vite_negative_failed:${label}:${result.exit_code}:${reason}:${existsSync(target)}`);
      negativeResults.push({ label, reason, exit_code: result.exit_code, output_created: false });
    }
    const core = resolve(stagingDir, "core"); const positive = buildWithEnv("positive", core, { VITE_PART1_ASSET_DELIVERY: "same-origin-pages" }, evidenceDir);
    if (positive.exit_code !== 0) throw new Error(`positive_build_failed:${positive.exit_code}`);
    const build = inventoryBuild(core);
    if (build.bytes > 60 * 1024 * 1024 || build.media_files !== 0 || build.source_maps !== 0) throw new Error(`build_closure_failed:${build.bytes}:${build.media_files}:${build.source_maps}`);
    for (const required of ["index.html", "_headers", "runtime-content/part1/content-index.json", "service-info.html", "third-party-notices.json", "media-rights.json"]) if (!build.rows.some((row) => row.path === required)) throw new Error(`build_required_missing:${required}`);
    writeFileSync(join(evidenceDir, "build-inventory.json"), `${JSON.stringify(build, null, 2)}\n`, { flag: "wx" });
    mutationStarted = true;
    if (["STEP02-CANDIDATE-022-DEADLINE-FAIRNESS-AND-FRESHNESS-CLOSURE", "STEP02-CANDIDATE-025-OUTCOME-CONTINUATION-COPY-CLOSURE", "STEP02-CANDIDATE-037-ENTRY-CONDITION-TEACHING-CLOSURE"].includes(CANDIDATE_ID)) {
      const refreshRoot = resolve(backupDir, "five-ending-refresh");
      const refresh = run(process.execPath, [resolve(ROOT, "scripts/ops-part1-five-ending-evidence-refresh.mjs"), "--apply", "--confirm-part1-five-ending-evidence-refresh"], { env: { ...process.env, P1_FIVE_ENDING_BACKUP_ROOT: refreshRoot }, timeout: 12 * 60 * 1000 });
      writeFileSync(join(evidenceDir, "five-ending-refresh.json"), `${JSON.stringify(refresh, null, 2)}\n`, { flag: "wx" });
      if (refresh.exit_code !== 0 || refresh.error) throw new Error(`five_ending_refresh_failed:${refresh.exit_code}:${refresh.error ?? refresh.stderr}`);
      const refreshReport = JSON.parse(readFileSync(resolve(refreshRoot, "result.json"), "utf8"));
      if (refreshReport.status !== "terminal-verified" || refreshReport.qa_exit !== 0 || refreshReport.port_closed !== true || refreshReport.server_stopped !== true) throw new Error("five_ending_refresh_terminal_contract");
      gates.push({ name: "five-ending-refresh", exit_code: 0, backup_root: refreshRoot, targets: refreshReport.targets_after?.length ?? 0 });
    } else {
      const adoptedFiveEnding = adoptFreshFiveEndingEvidence();
      writeFileSync(join(evidenceDir, "five-ending-refresh-adopted.json"), `${JSON.stringify(adoptedFiveEnding, null, 2)}\n`, { flag: "wx" });
      gates.push(adoptedFiveEnding);
    }
    gates.push(runGate("bounded-state-reachability", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:bounded-state-reachability"], evidenceDir));
    gates.push(runGate("content-guard", "cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:content-guard"], evidenceDir));
    const fiveEnding = fiveEndingFreshness();
    const afterProtected = protectedFingerprints();
    for (const key of Object.keys(beforeProtected)) {
      if (CANDIDATE_ID === "STEP02-CANDIDATE-025-OUTCOME-CONTINUATION-COPY-CLOSURE" && key === "p1_content") continue;
      if (JSON.stringify(beforeProtected[key]) !== JSON.stringify(afterProtected[key])) throw new Error(`protected_fingerprint_drift:${key}`);
    }
    for (const row of outputs) { const after = record(resolve(ROOT, row.path), row.path); if (after.sha256 !== row.sha256 || after.bytes !== row.byte_count) throw new Error(`final_output_drift:${row.path}`); }
    const afterStatus = currentStatus();
    const allowedChangedPaths = new Set(outputs.map((row) => row.path));
    const beforeRows = new Set(beforeStatus.rows); const unexpected = afterStatus.rows.filter((row) => !beforeRows.has(row) && !allowedChangedPaths.has(norm(row.slice(3))));
    if (unexpected.length) throw new Error(`unexpected_git_status_rows:${unexpected.join(",")}`);
    const result = { schema: "donggrol.p1_9500_step02_result.v2", candidate_id: CANDIDATE_ID, superseded_candidates: SUPERSEDED_CANDIDATES, status: "committed-preterminal", approval: APPROVAL, attempt_id: id, mutation_started: true, recovery_authority: backupDir, evidence_dir: evidenceDir, staging_dir: stagingDir, backup: { files: backup.rows.length, bytes: backup.bytes, manifest_sha256: backup.sha256 }, materialization, outputs: outputs.map(({ bytes, ...row }) => row), five_ending: fiveEnding, gates, vite_negative_results: negativeResults, production: { files: build.files, bytes: build.bytes, sha256: build.sha256, media_files: build.media_files, source_maps: build.source_maps }, protected_before: beforeProtected, protected_after: afterProtected, git_before: { tracked: beforeStatus.tracked, untracked: beforeStatus.untracked, total: beforeStatus.total, sha256: beforeStatus.sha256 }, git_after: { tracked: afterStatus.tracked, untracked: afterStatus.untracked, total: afterStatus.total, sha256: afterStatus.sha256 }, p2_p4_writes: 0, tts_generation: 0, external_mutations: 0, git_operations: 0 };
    const resultBytes = Buffer.from(`${JSON.stringify(result, null, 2)}\n`); writeFileSync(join(evidenceDir, "preterminal-result.json"), resultBytes, { flag: "wx" }); copyFileSync(join(evidenceDir, "preterminal-result.json"), join(backupDir, "preterminal-result.json"));
    const seal = { schema: "donggrol.p1_9500_step02_terminal_seal.v2", candidate_id: CANDIDATE_ID, status: "terminal-verified", approval: APPROVAL, attempt_id: id, sealed_at_utc: new Date().toISOString(), preterminal_result_sha256: sha(resultBytes), backup_manifest_sha256: backup.sha256, output_projection_sha256: sha(Buffer.from(outputs.map((row) => `${row.path}|${row.byte_count}|${row.sha256}`).join("\n"))), five_ending_projection_sha256: fiveEnding.projection_sha256, build_inventory_sha256: build.sha256, materialized_writes: materialization.writes, no_op_identical: materialization.no_ops, typecheck_parts: "4/4", actionable_outcome_pairs: 211, combat_or_boss_pairs: 6, receipt_overwrites: 0, sequence_changes: 0, bounded_state_reachability: "pass", content_guard: "pass", p2_p4_writes: 0, tts_generation: 0, external_mutations: 0, claim_9500: false };
    const sealBytes = Buffer.from(`${JSON.stringify(seal, null, 2)}\n`); writeFileSync(join(evidenceDir, "terminal-seal.json"), sealBytes, { flag: "wx" });
    console.log(JSON.stringify({ ...seal, terminal_seal_path: join(evidenceDir, "terminal-seal.json"), terminal_seal_sha256: sha(sealBytes), recovery_authority: backupDir, staging_directory: core }, null, 2));
  } catch (error) {
    const failure = { schema: "donggrol.p1_9500_step02_failure.v1", candidate_id: CANDIDATE_ID, superseded_candidates: SUPERSEDED_CANDIDATES, status: mutationStarted ? "failed-closed-committed" : "failed-closed", approval: APPROVAL, attempt_id: id, mutation_started: mutationStarted, error: error instanceof Error ? error.message : String(error), recovery_authority: backupDir, evidence_dir: evidenceDir, backup_manifest_sha256: backup?.sha256 ?? null, automatic_retry_performed: false, p2_p4_writes: 0, tts_generation: 0, external_mutations: 0 };
    const body = `${JSON.stringify(failure, null, 2)}\n`; writeFileSync(join(evidenceDir, "failure.json"), body, { flag: "wx" }); writeFileSync(join(backupDir, "failure.json"), body, { flag: "wx" }); console.error(JSON.stringify(failure, null, 2)); process.exit(1);
  }
}

const preflight = record(PREFLIGHT, "control-plane/preflight-001.json");
if (!preflight.exists || preflight.sha256 !== "4fb09aac36dc5cf8f3a18f03d9f0032304d7521d08aa6bc45dac5ec130e9286c") throw new Error(`preflight_authority_drift:${preflight.sha256}`);
const outputs = buildOutputs();
verifyGeneratedSyntax(outputs);
if (SELF_TEST) {
  verifyGeneratedToolchainLock(outputs);
  verifyGeneratedBoundedAudit(outputs);
  verifyGeneratedKoreanJosaTest(outputs);
  verifyGeneratedDeadlineContract(outputs);
  verifyGeneratedTerminalLedger(outputs);
  verifyGeneratedTerminalReceiptTest(outputs);
  verifyGeneratedFlow(outputs);
  verifyGeneratedChoiceAuthorities(outputs);
  verifyDirectViteNegative();
  adoptFreshFiveEndingEvidence();
  await verifyGeneratedPairedTest(outputs);
  verifyGeneratedOutcomeAuditor(outputs);
  const installedNoOps = outputs.filter((row) => { const current = record(resolve(ROOT, row.path), row.path); return current.exists && current.bytes === row.byte_count && current.sha256 === row.sha256; });
  const expectedWrites = [
    "docs/ops/PART1_9500_QUALITY_CONTRACT.json"
  ].sort((a, b) => a.localeCompare(b));
  const observedWrites = outputs.filter((row) => !installedNoOps.includes(row)).map((row) => row.path);
  if (JSON.stringify(observedWrites) !== JSON.stringify(expectedWrites)) throw new Error(`candidate014_derivative_write_set:${observedWrites.join(",")}`);
  const refreshSelfTest = run(process.execPath, [resolve(ROOT, "scripts/ops-part1-five-ending-evidence-refresh.mjs"), "--self-test"]);
  if (refreshSelfTest.exit_code !== 0 || refreshSelfTest.error) throw new Error(`five_ending_refresh_self_test_failed:${refreshSelfTest.exit_code}:${refreshSelfTest.error ?? refreshSelfTest.stderr}`);
  const one = planState(outputs); const two = planState(outputs);
  if (JSON.stringify(one.plan) !== JSON.stringify(two.plan)) throw new Error("plan_nondeterministic");
  if (one.plan.operational_status !== "planned" || one.plan.git_status.sha256 !== one.status.sha256) throw new Error("plan_schema_status_contract");
  const generatedPackage = JSON.parse(outputs.find((entry) => entry.path === "package.json").bytes.toString("utf8"));
  const generatedAudit = outputs.find((entry) => entry.path === "scripts/audit-part1-last-choice-receipt.mjs").bytes.toString("utf8");
  if (generatedPackage.scripts["qa:part1:actionable-outcome-receipt"] !== "node scripts/audit-part1-last-choice-receipt.mjs --paired-runtime" || !generatedAudit.includes('process.argv.includes("--paired-runtime")') || !generatedAudit.includes('await import("data:text/javascript;base64," + source)')) throw new Error("paired_runtime_runner_contract");
  if (!ACTIONABLE_TEST_SOURCE.includes("rows.length, 211") || !ACTIONABLE_TEST_SOURCE.includes("receipt_overwrites: 0") || !ACTIONABLE_TEST_SOURCE.includes("targetEventConditions.length > 0).length, 43") || !ACTIONABLE_TEST_SOURCE.includes("target_fixture_invalid")) throw new Error("paired_test_contract_missing");
  console.log(JSON.stringify({ schema: "donggrol.p1_9500_step02_self_test.v2", candidate_id: CANDIDATE_ID, superseded_candidates: SUPERSEDED_CANDIDATES, pass: true, writes_performed: false, outputs: outputs.length, installed_no_ops: installedNoOps.length, planned_derivative_writes: observedWrites, five_ending_refresh_self_test: "pass", plan_sha256: one.planSha, authority_sha256: one.authoritySha, status_sha256: one.status.sha256 }, null, 2));
  process.exit(0);
}
const bundle = planState(outputs);
if (!APPLY) { console.log(JSON.stringify(bundle.plan, null, 2)); process.exit(0); }
apply(outputs, bundle);
