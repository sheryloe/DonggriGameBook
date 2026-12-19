import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const args = new Set(process.argv.slice(2));
const selfTest =
  [...args]
    .find((arg) => arg.startsWith("--self-test-"))
    ?.slice("--self-test-".length) ?? null;
const noWrite = args.has("--no-write") || Boolean(selfTest);

const paths = {
  contract: path.join(
    root,
    "packages",
    "app-runtime",
    "src",
    "toss",
    "surfaceState.ts",
  ),
  app: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
  css: path.join(root, "packages", "app-runtime", "src", "styles", "index.css"),
  sound: path.join(
    root,
    "packages",
    "app-runtime",
    "src",
    "engine",
    "soundManager.ts",
  ),
  json: path.join(root, "docs", "ops", "TOSS_FIRST_RUNTIME_SURFACE_AUDIT.json"),
  markdown: path.join(
    root,
    "docs",
    "ops",
    "TOSS_FIRST_RUNTIME_SURFACE_AUDIT.md",
  ),
};

function read(filePath) {
  return fs
    .readFileSync(filePath, "utf8")
    .replace(/^\uFEFF/u, "")
    .replace(/\r\n/gu, "\n");
}

let contract = read(paths.contract);
let app = read(paths.app);
let css = read(paths.css);
let sound = read(paths.sound);

if (selfTest === "ad-during-combat") {
  contract = contract.replace(
    '  "ending_gallery"\n]);',
    '  "ending_gallery",\n  "combat_arena"\n]);',
  );
} else if (selfTest === "loading-ad") {
  contract = contract.replace("    !isLoading &&\n", "");
} else if (selfTest === "event-blackout-ad") {
  contract = contract.replace("    !isAdBlackout &&\n", "");
} else if (selfTest === "authored-blackout-source") {
  app = app.replace(
    /currentEventForReveal\?\.presentation\?\.widget_overrides\?\.includes\(\s*"toss_ad_blackout"\s*,?\s*\)/u,
    "false",
  );
} else if (selfTest === "missing-publish") {
  app = app.replace("    publishTossSurfaceState(tossSurfaceState);", "");
} else if (selfTest === "viewport-overflow") {
  css = css.replace("  overflow-y: auto;", "  overflow-y: hidden;");
} else if (selfTest === "small-audio-target") {
  const source = css;
  css = css.replace(
    /(\.runtime-audio-toggle,\s*\.runtime-audio-mixer-toggle\s*\{[^}]*?min-height:\s*)44px;/u,
    (_match, prefix) => `${prefix}40px;`,
  );
  if (css === source) {
    throw new Error("small-audio-target mutation did not apply");
  }
} else if (selfTest === "ending-playback-ad") {
  const source = app;
  app = app
    .replace(/^\s*mediaPlaybackActive\s*\|\|\s*$/mu, "")
    .replace(" && endingVoiceSensitive))", "))");
  if (app === source) {
    throw new Error("ending-playback-ad mutation did not apply");
  }
} else if (selfTest) {
  throw new Error(`Unknown self-test: ${selfTest}`);
}

const eligibleBlock =
  contract.match(/const AD_ELIGIBLE_SCREENS[\s\S]*?\n\]\);/u)?.[0] ?? "";
const eligibleScreens = [...eligibleBlock.matchAll(/"([a-z_]+)"/gu)].map(
  (match) => match[1],
);
const expectedEligibleScreens = [
  "world_map",
  "safehouse",
  "loot_resolution",
  "result_summary",
  "ending_gallery",
];

const checks = [
  {
    id: "schema_and_event_are_versioned",
    pass:
      contract.includes(
        'TOSS_SURFACE_STATE_SCHEMA = "donggrol.toss_surface_state.v1"',
      ) &&
      contract.includes(
        'TOSS_SURFACE_STATE_EVENT = "donggrol:toss-surface-state"',
      ),
    detail: "The runtime publishes a versioned, stable Toss surface event.",
  },
  {
    id: "eligible_screens_are_bounded",
    pass:
      JSON.stringify(eligibleScreens) ===
      JSON.stringify(expectedEligibleScreens),
    detail: `Only stable screens may request a banner: ${expectedEligibleScreens.join(", ")}.`,
  },
  {
    id: "unsafe_states_fail_closed",
    pass:
      contract.includes('screen !== "boot"') &&
      contract.includes("!isLoading") &&
      contract.includes("!isCutscene") &&
      contract.includes("!isCombatCritical") &&
      contract.includes("!isAdBlackout") &&
      contract.includes("!hasBlockingModal"),
    detail:
      "Boot, loading, cutscene, combat-critical, event-blackout, and blocking-modal states cannot be ad eligible.",
  },
  {
    id: "combat_is_explicitly_classified",
    pass:
      contract.includes(
        'screen === "boss_intro" || screen === "combat_arena"',
      ) &&
      !eligibleScreens.includes("boss_intro") &&
      !eligibleScreens.includes("combat_arena"),
    detail: "Boss introduction and combat remain ad-free critical gameplay.",
  },
  {
    id: "app_publishes_runtime_transitions",
    pass:
      app.includes("deriveTossSurfaceState") &&
      app.includes("publishTossSurfaceState(tossSurfaceState)") &&
      app.includes("runtime?.current_chapter_id") &&
      app.includes("runtime?.current_event_id") &&
      /currentEventForReveal\?\.presentation\?\.widget_overrides\?\.includes\(\s*"toss_ad_blackout"\s*,?\s*\)/u.test(
        app,
      ) &&
      app.includes("isAdBlackout: isTossAdBlackout") &&
      app.includes("narrativeRevealComplete"),
    detail:
      "Chapter, event, screen, narrative reveal, and authored blackout changes update the Toss shell.",
  },
  {
    id: "ending_playback_blocks_banner",
    pass:
      app.includes("mediaPlaybackActive ||") &&
      app.includes("endingVoiceSensitive") &&
      app.includes("onPlayCapture") &&
      app.includes("onPauseCapture") &&
      app.includes("onEndedCapture"),
    detail:
      "Ending video or voice-sensitive playback makes result/gallery surfaces ad-ineligible.",
  },
  {
    id: "bounded_game_scroll_region",
    pass:
      css.includes(
        ".runtime-shell {\n  position: relative;\n  height: 100%;\n  min-height: 0;",
      ) &&
      css.includes(
        ".runtime-overlay {\n  min-height: 0;\n  overflow-x: hidden;\n  overflow-y: auto;",
      ) &&
      css.includes("min-height: 100dvh"),
    detail:
      "The game owns one bounded scroll region between Toss chrome and the bottom rail.",
  },
  {
    id: "audio_controls_meet_touch_floor",
    pass: /\.runtime-audio-toggle,\s*\.runtime-audio-mixer-toggle\s*\{[^}]*?min-height:\s*44px;/u.test(
      css,
    ),
    detail: "Shared audio controls meet the 44px minimum touch target.",
  },
  {
    id: "audio_lifecycle_is_guarded",
    pass:
      sound.includes(
        'document.addEventListener("visibilitychange", visibility)',
      ) &&
      sound.includes('window.addEventListener("pagehide", pause)') &&
      sound.includes('window.addEventListener("pageshow", pageShow)'),
    detail:
      "Backgrounding pauses audio and foregrounding requires the existing lifecycle path.",
  },
  {
    id: "surface_contract_never_scores_ads",
    pass: !/(impression|click|revenue|reward|score)/iu.test(contract),
    detail: "Ad state is isolated from scoring and gameplay rewards.",
  },
];

const failed = checks.filter((check) => !check.pass);
const report = {
  schema: "donggrol.toss_first.runtime_surface_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  checks: checks.length,
  passed: checks.length - failed.length,
  failed: failed.length,
  eligible_screens: eligibleScreens,
  results: checks,
};

if (selfTest) {
  if (report.pass) {
    console.error(
      `[toss-first-runtime] negative mutation escaped: ${selfTest}`,
    );
    process.exit(1);
  }
  console.log(
    `[toss-first-runtime] negative mutation detected: ${selfTest} -> ${failed.map((row) => row.id).join(",")}`,
  );
  process.exit(0);
}

if (!noWrite) {
  fs.mkdirSync(path.dirname(paths.json), { recursive: true });
  fs.writeFileSync(paths.json, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const lines = [
    "# Toss-First Runtime Surface Audit",
    "",
    `- Pass: ${report.pass}`,
    `- Checks: ${report.passed}/${report.checks}`,
    `- Ad-eligible screens: ${eligibleScreens.join(", ")}`,
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...checks.map(
      (check) => `| ${check.id} | ${check.pass} | ${check.detail} |`,
    ),
    "",
    "광고 상태는 게임 점수·보상·완료 판정과 분리되며, 불명확한 화면 상태는 광고 비허용으로 처리합니다.",
    "",
  ];
  fs.writeFileSync(paths.markdown, lines.join("\n"), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: `${report.passed}/${report.checks}`,
      failed: failed.map((row) => row.id),
    },
    null,
    2,
  ),
);
if (!report.pass) process.exitCode = 1;
