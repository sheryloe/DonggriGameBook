import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import {
  isSurfaceAdEligible,
  isBannerRailVisible,
  isTossSurfaceStateDetail,
  parseReleasedPartIds,
  resolveTossAdConfig,
  TOSS_AD_TEST_BANNER_ID
} from "./tossContracts.ts";
import {
  createReleasedGameContentPack,
  createReleasedRuntimeAssetManifest,
  describeP1RuntimeAssetClosure,
  describeRuntimeAssetClosure,
  expectedTossEvidenceSourceFingerprint,
  expectedTossTechnicalOutRoot,
  resolveTossBuildContract,
  resolveTossTechnicalOutRoot,
  transformTossDevIndexHtml,
  validateTossTechnicalBundleAuthority,
  tossPartEntryPlugin
} from "../toss-build-contract.mjs";

const workspaceRoot = resolve(fileURLToPath(new URL("../../../", import.meta.url)));

function validSurface(overrides = {}) {
  return {
    schema: "donggrol.toss_surface_state.v1",
    part_id: "P1",
    chapter_id: "CH01",
    screen: "world_map",
    phase: "navigation",
    checkpoint_id: "CH01:world_map:root",
    is_loading: false,
    is_cutscene: false,
    is_combat_critical: false,
    is_ad_blackout: false,
    has_blocking_modal: false,
    ad_eligible: true,
    ...overrides
  };
}

test("surface state is exact and fails closed outside stable screens", () => {
  assert.equal(isTossSurfaceStateDetail(validSurface()), true);
  assert.equal(isSurfaceAdEligible(validSurface(), "P1"), true);
  assert.equal(isSurfaceAdEligible(validSurface({ screen: "event_dialogue" }), "P1"), false);
  assert.equal(isSurfaceAdEligible(validSurface({ is_loading: true }), "P1"), false);
  assert.equal(isSurfaceAdEligible(validSurface({ is_ad_blackout: true }), "P1"), false);
  assert.equal(isSurfaceAdEligible(validSurface({ ad_eligible: false }), "P1"), false);
  assert.equal(isSurfaceAdEligible(validSurface(), "P2"), false);
  assert.equal(isTossSurfaceStateDetail({ ...validSurface(), forged_score: 50 }), false);
});

test("ad configuration never crosses test and production IDs", () => {
  assert.deepEqual(resolveTossAdConfig("test", "ignored"), {
    mode: "test",
    enabled: true,
    adGroupId: TOSS_AD_TEST_BANNER_ID,
    error: null
  });
  assert.equal(resolveTossAdConfig("production", "").error, "production_id_missing");
  assert.equal(
    resolveTossAdConfig("production", TOSS_AD_TEST_BANNER_ID).error,
    "production_id_is_test"
  );
  assert.equal(resolveTossAdConfig("production", "prod-banner-123").enabled, true);
  assert.equal(resolveTossAdConfig("unknown", "prod-banner-123").enabled, false);
});

test("catalog exit prefers the native Toss closeView bridge", async () => {
  const sdkSource = await readFile(resolve(workspaceRoot, "apps/toss/src/tossSdk.ts"), "utf8");
  const shellSource = await readFile(
    resolve(workspaceRoot, "apps/toss/src/TossCampaignShell.tsx"),
    "utf8"
  );
  assert.match(sdkSource, /await sdk\.closeView\(\)/u);
  assert.match(sdkSource, /window\.history\.back\(\)/u);
  assert.match(shellSource, /flushCampaignSaveV2\("pagehide", null\)/u);
  assert.match(shellSource, /void closeTossView\(\)/u);
});

test("banner rail opens only after the SDK render callback", () => {
  assert.equal(isBannerRailVisible("idle"), false);
  assert.equal(isBannerRailVisible("initializing"), false);
  assert.equal(isBannerRailVisible("ready"), false);
  assert.equal(isBannerRailVisible("attached"), true);
  assert.equal(isBannerRailVisible("no_fill"), false);
  assert.equal(isBannerRailVisible("failed"), false);
});

test("collapsed banner rail stays hidden from assistive technology", async () => {
  const frameSource = await readFile(
    resolve(workspaceRoot, "apps/toss/src/TossPageFrame.tsx"),
    "utf8"
  );
  assert.match(frameSource, /aria-hidden=\{railVisible \? undefined : true\}/u);
});

test("release access is empty without an explicit cumulative Part list", () => {
  assert.deepEqual([...parseReleasedPartIds(undefined)], []);
  assert.deepEqual([...parseReleasedPartIds("P1")], ["P1"]);
  assert.deepEqual([...parseReleasedPartIds("P1,P2,P3")], ["P1", "P2", "P3"]);
  assert.deepEqual([...parseReleasedPartIds("P1,P3")], ["P1"]);
  assert.deepEqual([...parseReleasedPartIds("P2")], []);
});

test("technical build contract is explicit and production stays T111-gated", () => {
  const technical = resolveTossBuildContract({ TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1" });
  assert.equal(technical.schema, "donggrol.toss_technical_build_manifest.v1");
  assert.deepEqual(technical.releasedParts, ["P1"]);
  assert.equal(technical.adGroupId, TOSS_AD_TEST_BANNER_ID);
  assert.equal(technical.requiresReleaseManifest, false);

  assert.throws(
    () => resolveTossBuildContract({ TOSS_AD_MODE: "production" }),
    /toss_production_ad_group_id_missing/u
  );
  const production = resolveTossBuildContract({
    TOSS_AD_MODE: "production",
    TOSS_BANNER_AD_GROUP_ID: "prod-banner-123",
    TOSS_RELEASE_PARTS: "P1"
  });
  assert.equal(production.requiresReleaseManifest, true);
  assert.throws(
    () => resolveTossBuildContract({ TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1,P3" }),
    /toss_release_parts_not_cumulative/u
  );
});

test("pre-seal evidence build is test-ad-only, source-bound, and never release eligible", () => {
  const contract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: "P1,P2"
  });
  assert.equal(contract.evidenceOnly, true);
  assert.equal(contract.adGroupId, TOSS_AD_TEST_BANNER_ID);
  assert.equal(contract.requiresReleaseManifest, false);
  assert.throws(
    () => resolveTossBuildContract({ TOSS_BUILD_PURPOSE: "evidence_only", TOSS_AD_MODE: "disabled", TOSS_RELEASE_PARTS: "P1" }),
    /toss_evidence_build_requires_test_ad/u
  );
  assert.throws(
    () => resolveTossBuildContract({ TOSS_BUILD_PURPOSE: "evidence_only", TOSS_AD_MODE: "production", TOSS_BANNER_AD_GROUP_ID: "prod", TOSS_RELEASE_PARTS: "P1" }),
    /toss_evidence_build_requires_test_ad/u
  );

  const seal = (partId, suffix) => ({
    part_id: partId,
    seal_state: "draft",
    go_status: "NO_GO",
    source_fingerprint: { sha256: suffix.repeat(64) },
    manifest_hashes: { content: "1".repeat(64), image: "2".repeat(64), voice: "3".repeat(64), bgm: "4".repeat(64) },
    automatic_qa_hash: "5".repeat(64),
    bundle_path: null,
    bundle_hash: null,
    bundle_bytes: 0,
    blockers: ["human_evidence_pending"]
  });
  const registry = {
    schema: "donggrol.part_completion_seal_registry.v1",
    bundle_generation_allowed_parts: [],
    seals: [seal("P1", "a"), seal("P2", "b")]
  };
  const fingerprint = expectedTossEvidenceSourceFingerprint(registry, contract);
  assert.match(expectedTossTechnicalOutRoot(contract, fingerprint), /evidence-builds[\\/]P2[\\/][a-f0-9]{64}[\\/]toss-web$/u);
  assert.equal(validateTossTechnicalBundleAuthority(registry, contract, fingerprint).part_id, "P2");
  assert.throws(
    () => validateTossTechnicalBundleAuthority(registry, contract, "f".repeat(64)),
    /toss_evidence_source_fingerprint_mismatch/u
  );
});

test("generic runtime asset closure supports cumulative P1-P2 inspection but complete audio stays fail-closed", async () => {
  const closure = await describeRuntimeAssetClosure(workspaceRoot, ["P1", "P2"], { requireCompleteAudio: false });
  assert.equal(closure.schema, "donggrol.toss_runtime_asset_closure.v2");
  assert.deepEqual(closure.allowed_parts, ["P1", "P2"]);
  assert.ok(closure.files > 0);
  await assert.rejects(
    describeRuntimeAssetClosure(workspaceRoot, ["P1", "P2"], { requireCompleteAudio: true }),
    /toss_release_audio_incomplete/u
  );
});

test("technical build output is a fresh fingerprinted F staging path only", () => {
  const contract = resolveTossBuildContract({ TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1" });
  const fingerprint = "a".repeat(64);
  const expected = expectedTossTechnicalOutRoot(contract, fingerprint);
  assert.throws(
    () => resolveTossTechnicalOutRoot(contract, {}, () => false),
    /toss_build_fingerprint_missing_or_invalid:TOSS_SEAL_SOURCE_FINGERPRINT/u
  );
  assert.throws(
    () => resolveTossTechnicalOutRoot(contract, {
      TOSS_SEAL_SOURCE_FINGERPRINT: fingerprint,
      TOSS_TECHNICAL_OUT_DIR: resolve(workspaceRoot, "dist/toss")
    }, () => false),
    /toss_technical_out_dir_outside_fresh_staging_contract/u
  );
  assert.equal(resolveTossTechnicalOutRoot(contract, {
    TOSS_SEAL_SOURCE_FINGERPRINT: fingerprint,
    TOSS_TECHNICAL_OUT_DIR: expected
  }, () => false), expected);
  assert.throws(
    () => resolveTossTechnicalOutRoot(contract, {
      TOSS_SEAL_SOURCE_FINGERPRINT: fingerprint,
      TOSS_TECHNICAL_OUT_DIR: expected
    }, () => true),
    /toss_technical_out_dir_must_not_exist/u
  );
  assert.throws(
    () => resolveTossTechnicalOutRoot(contract, {
      TOSS_SOURCE_FINGERPRINT: fingerprint,
      TOSS_TECHNICAL_OUT_DIR: expected
    }, () => false),
    /TOSS_SEAL_SOURCE_FINGERPRINT/u
  );
});

test("technical build requires the exact bundle-eligible Part seal state", () => {
  const contract = resolveTossBuildContract({ TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1" });
  const fingerprint = "b".repeat(64);
  const eligibleSeal = {
    part_id: "P1",
    seal_state: "bundle_eligible",
    go_status: "NO_GO",
    source_fingerprint: { sha256: fingerprint },
    bundle_path: null,
    bundle_hash: null,
    bundle_bytes: 0,
    blockers: ["web_qa_bundle_pending"]
  };
  const registry = {
    schema: "donggrol.part_completion_seal_registry.v1",
    bundle_generation_allowed_parts: ["P1"],
    seals: [eligibleSeal]
  };
  assert.equal(
    validateTossTechnicalBundleAuthority(registry, contract, fingerprint),
    eligibleSeal
  );
  assert.throws(
    () => validateTossTechnicalBundleAuthority({
      ...registry,
      bundle_generation_allowed_parts: [],
      seals: [{ ...eligibleSeal, seal_state: "draft", blockers: ["human_evidence_pending"] }]
    }, contract, fingerprint),
    /toss_completion_seal_not_bundle_eligible/u
  );
});

test("P1 build and dev entries replace the actual index runtime script", async () => {
  const html = await readFile(resolve(workspaceRoot, "apps/toss/index.html"), "utf8");
  const buildHtml = tossPartEntryPlugin("P1").transformIndexHtml.handler(html);
  const devHtml = transformTossDevIndexHtml(html, "/?part=P1");
  assert.match(buildHtml, /src\/part1-main\.tsx/u);
  assert.doesNotMatch(buildHtml, /src\/main\.tsx/u);
  assert.equal(devHtml, buildHtml);
  const partHtml = await readFile(resolve(workspaceRoot, "apps/toss/part.html"), "utf8");
  const devPartHtml = transformTossDevIndexHtml(partHtml, "/part.html?part=P1");
  assert.match(devPartHtml, /src\/part1-main\.tsx/u);
  assert.doesNotMatch(devPartHtml, /src\/part-main\.tsx/u);
  assert.equal(transformTossDevIndexHtml(partHtml, "http://127.0.0.1:5173/part.html?part=P1&debug=1"), devPartHtml);
  assert.throws(
    () => transformTossDevIndexHtml("<main>missing part entry</main>", "/part.html?part=P1"),
    /toss_dev_part_entry_source_count_invalid:0/u
  );
  assert.throws(
    () => transformTossDevIndexHtml(partHtml.replace("</body>", '<script type="module" src="/src/part-main.tsx"></script></body>'), "/part.html?part=P1"),
    /toss_dev_part_entry_source_count_invalid:2/u
  );
  assert.throws(
    () => transformTossDevIndexHtml(html, "/part.html?part=P1"),
    /toss_dev_part_entry_source_count_invalid:0/u
  );
  assert.equal(transformTossDevIndexHtml(html, "/?part=P2"), html);
  assert.equal(tossPartEntryPlugin("P2").transformIndexHtml.handler(html), html);
  assert.throws(
    () => tossPartEntryPlugin("P1").transformIndexHtml.handler("<main>missing entry</main>"),
    /toss_part_entry_source_count_invalid:0/u
  );
});

test("P1 prologue starts when WebView audio never settles without skipping briefing", async () => {
  const source = await readFile(
    resolve(workspaceRoot, "apps/part1/src/screens/PrologueScreen.tsx"),
    "utf8"
  );
  const timeoutMatch = source.match(/INITIAL_AUDIO_GATE_TIMEOUT_MS\s*=\s*(\d+)/u);
  assert.ok(timeoutMatch);
  assert.ok(Number(timeoutMatch[1]) > 0 && Number(timeoutMatch[1]) <= 800);
  assert.ok(source.indexOf("primeAudioForInitialUserGesture") < source.indexOf("startPart1Bgm"));

  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true
    },
    fileName: "PrologueScreen.tsx"
  }).outputText;
  const stateUpdates = [];
  const requestedTimeouts = [];
  let briefingTransitions = 0;
  let survivalLogs = 0;
  let bgmStarts = 0;
  let prologueVoiceStarts = 0;
  const react = {
    useState(initial) {
      return [typeof initial === "function" ? initial() : initial, (value) => stateUpdates.push(value)];
    },
    useEffect() {},
    useRef(initial) { return { current: initial }; },
    useCallback(callback) { return callback; },
    createElement(type, props, ...children) {
      return {
        type,
        props: {
          ...(props ?? {}),
          children: children.length <= 1 ? children[0] : children
        }
      };
    }
  };
  const module = { exports: {} };
  const sandbox = {
    module,
    exports: module.exports,
    Promise,
    console,
    require(specifier) {
      if (specifier === "react") return { __esModule: true, default: react };
      if (specifier === "../store/gameStore") {
        return {
          useGameStore: () => ({
            markPrologueSeen: () => { briefingTransitions += 1; },
            appendSurvivalLog: () => { survivalLogs += 1; }
          })
        };
      }
      if (specifier === "../loaders/contentLoader") {
        return {
          contentLoader: {
            getChapter: () => ({ title: "폐방송동 진입", objectives: [] }),
            resolveImageUrl: () => null
          }
        };
      }
      if (specifier === "../utils/audio") {
        return {
          pauseAudioForPageLifecycle: () => undefined,
          playFrameCue: () => undefined,
          playSignalBurst: () => undefined,
          primeAudioForInitialUserGesture: () => new Promise(() => undefined),
          resumeAudioAfterUserGesture: async () => undefined,
          startEmergencyHum: async () => undefined,
          stopActiveVoiceLine: () => undefined
        };
      }
      if (specifier === "../utils/bgm") {
        return { startPart1Bgm: async () => { bgmStarts += 1; } };
      }
      if (specifier === "../utils/prologueVoice") {
        return { playCh01PrologueVoice: () => { prologueVoiceStarts += 1; } };
      }
      if (specifier === "../content/approvedVoiceManifest") {
        return { approvedVoiceCueForPrologueBeat: () => null };
      }
      if (specifier === "../content/prologueSequence") {
        const beats = Array.from({ length: 4 }, (_, index) => ({
          id: ["city", "call", "line", "cost"][index], indexLabel: `기록 0${index + 1}`, signalLabel: "시험 신호",
          title: `시험 기록 ${index + 1}`, body: "오디오 대기와 무관하게 재생 상태로 진입한다.", artKey: "test", fallback: "/test.webp",
          durationMs: index === 0 ? 6600 : 5000, revealMs: 1000, tone: "ash", desktopPosition: "50% 50%", mobilePosition: "50% 50%",
          motionPreset: "hold", videoSlot: { id: `TEST_${index + 1}`, src: null }
        }));
        return { PROLOGUE_BEATS: beats, PROLOGUE_TOTAL_DURATION_MS: 21600 };
      }
      throw new Error(`unexpected_prologue_test_import:${specifier}`);
    },
    window: {
      setTimeout(callback, milliseconds) {
        requestedTimeouts.push(milliseconds);
        return setTimeout(callback, 1);
      },
      clearTimeout(timer) {
        clearTimeout(timer);
      }
    }
  };
  vm.runInNewContext(compiled, sandbox, { filename: "PrologueScreen.compiled.cjs" });
  const tree = module.exports.PrologueScreen();
  const findNode = (node, predicate) => {
    if (!node || typeof node !== "object") return null;
    if (predicate(node)) return node;
    const children = Array.isArray(node.props?.children) ? node.props.children : [node.props?.children];
    for (const child of children) {
      const match = findNode(child, predicate);
      if (match) return match;
    }
    return null;
  };
  const startButton = findNode(
    tree,
    (node) => node.type === "button" && node.props?.["data-part1-initial-audio-gate"] === "true"
  );
  assert.ok(startButton);
  startButton.props.onClick();
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 25));

  assert.deepEqual(requestedTimeouts, [Number(timeoutMatch[1])]);
  assert.equal(stateUpdates.includes("playing"), true);
  assert.equal(briefingTransitions, 0);
  assert.equal(survivalLogs, 0);
  assert.equal(bgmStarts, 0);
  assert.equal(prologueVoiceStarts, 1);
});

test("P1 reachable asset closure exists without copying the whole image library", async () => {
  const closure = await describeP1RuntimeAssetClosure(workspaceRoot);
  const paths = new Set(closure.rows.map((row) => row.path));
  assert.ok(closure.files > 30);
  assert.ok(closure.files < 140);
  assert.equal(closure.rows.filter((row) => row.path.includes("/bust_npc_")).length, 10);
  assert.equal(closure.rows.filter((row) => row.path.includes("/portrait_npc_")).length, 20);
  assert.ok(paths.has("/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3"));
  assert.ok(paths.has("/generated/audio/sfx/P1/CH01/P1_CH01_TEXT_TICK.mp3"));
  assert.ok(paths.has("/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3"));
  assert.ok(paths.has("/generated/images/bg_ch01_yeouido_ash_primary.webp"));
  assert.ok(paths.has("/generated/images/p1_ch01_archive_stacks_deep.jpg"));
  assert.ok(!paths.has("/generated/images/p1_ch01_archive_stacks_deep.png"));
  assert.ok(!paths.has("/generated/images/p4_wave11_ch17_gate_capacity_roster_v01.png"));
});

test("runtime content closure includes only the selected cumulative Part prefix", async () => {
  const contentPack = JSON.parse(
    await readFile(resolve(workspaceRoot, "public/runtime-content/game-content-pack.json"), "utf8")
  );
  const assetManifest = JSON.parse(
    await readFile(resolve(workspaceRoot, "public/runtime-content/runtime-asset-manifest.json"), "utf8")
  );
  const filteredPack = createReleasedGameContentPack(contentPack, ["P1"]);
  const filteredAssets = createReleasedRuntimeAssetManifest(assetManifest, ["P1"]);

  assert.deepEqual(filteredPack.chapter_order, ["CH01", "CH02", "CH03", "CH04", "CH05"]);
  assert.deepEqual(Object.keys(filteredPack.chapters), filteredPack.chapter_order);
  assert.equal(filteredPack.chapters.CH06, undefined);
  assert.equal(filteredPack.ui_flows.CH06, undefined);
  assert.deepEqual(filteredPack.docs, {});
  assert.deepEqual(filteredPack.asset_generation_queue, []);
  assert.equal(filteredPack.npcs.npc_lee_soran, undefined);
  assert.ok(filteredAssets.mappings.every((mapping) => /^CH0[1-5]$/u.test(mapping.chapter_id)));
  assert.ok(filteredAssets.tasks.every((task) =>
    task.part_id === "P1" || /^CH0[1-5]$/u.test(task.chapter_id)
  ));
  const p2Pack = createReleasedGameContentPack(contentPack, ["P1", "P2"]);
  assert.deepEqual(p2Pack.chapter_order, ["CH01", "CH02", "CH03", "CH04", "CH05", "CH06", "CH07", "CH08", "CH09", "CH10"]);
  assert.ok(p2Pack.chapters.CH10);
  assert.equal(p2Pack.chapters.CH11, undefined);
});

test("guarded build never targets legacy dist or AIT inputs", async () => {
  const buildSource = await readFile(resolve(workspaceRoot, "apps/toss/build.mjs"), "utf8");
  const viteSource = await readFile(resolve(workspaceRoot, "apps/toss/vite.config.ts"), "utf8");
  assert.doesNotMatch(buildSource, /dist[\\/]toss/u);
  assert.doesNotMatch(viteSource, /dist[\\/]toss/u);
  assert.doesNotMatch(buildSource, /donggrolgamebook\.ait/u);
  assert.doesNotMatch(buildSource, /cp\([^)]*public\/runtime-content/su);
  assert.match(viteSource, /toss_vite_config_is_dev_only_use_guarded_build_mjs/u);
});

test("successful and failed lifecycle save sync both emit technical diagnostics", async () => {
  const lifecycleSource = await readFile(
    resolve(workspaceRoot, "apps/toss/src/tossLifecycle.ts"),
    "utf8"
  );
  assert.doesNotMatch(lifecycleSource, /if \(saveSync === "failed"\) \{/u);
  assert.match(lifecycleSource, /window\.dispatchEvent\([\s\S]*TOSS_LIFECYCLE_DIAGNOSTIC_EVENT/u);
});

test("Part routes have one vertical scroll owner", async () => {
  const css = await readFile(resolve(workspaceRoot, "apps/toss/src/styles.css"), "utf8");
  assert.match(css, /\.toss-page-content--part\s*\{[^}]*overflow:\s*hidden/su);
  assert.match(css, /\.toss-runtime-mount\s*\{[^}]*overflow-y:\s*hidden/su);
  assert.match(
    css,
    /data-toss-part-id="P1"[^}]*\.toss-runtime-mount\s*\{[^}]*overflow-y:\s*auto/su
  );
  assert.match(
    css,
    /\.toss-runtime-mount button\s*\{[^}]*min-height:\s*44px\s*!important/su
  );
});
