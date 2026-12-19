import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pack = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const audioManifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"), "utf8"));
const audioPack = JSON.parse(fs.readFileSync(path.join(root, "docs", "ops", "PART2_4_AUDIO_PRODUCTION_PACK.json"), "utf8"));
const assetReport = JSON.parse(fs.readFileSync(path.join(root, "docs", "ops", "PART4_CH20_FINALE_ASSETS.json"), "utf8"));
const overrides = JSON.parse(fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"), "utf8"));
let appSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "App.tsx"), "utf8");
const ch16 = pack.chapters.CH16;
const ch19 = pack.chapters.CH19;
const ch20 = pack.chapters.CH20;
const routes = ["order", "witness", "solidarity"];
const routeValue = { order: "order_score", witness: "witness_score", solidarity: "solidarity_score" };
const expectedEvents = routes.flatMap((route) => [`EV_CH20_ROUTE_${route.toUpperCase()}`, `EV_CH20_RESULT_${route.toUpperCase()}`]);
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function chapterEvent(eventId) {
  return ch20.events.find((event) => event.event_id === eventId);
}

function eventFrom(chapter, eventId) {
  return chapter.events.find((event) => event.event_id === eventId);
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

if (selfTest === "--self-test-shared-art") {
  for (const eventId of expectedEvents) chapterEvent(eventId).presentation.art_key = eventId.includes("_ROUTE_") ? "ch20_route" : "ch20_result";
}
if (selfTest === "--self-test-missing-audio") {
  audioManifest.cues = audioManifest.cues.filter((cue) => cue.event_id !== "EV_CH20_RESULT_WITNESS");
}
if (selfTest === "--self-test-false-go") assetReport.release_go_allowed = true;
if (selfTest === "--self-test-drop-ending") ch20.ending_matrix = ch20.ending_matrix.slice(0, 4);
if (selfTest === "--self-test-verdict-lock-widget") {
  chapterEvent("EV_CH20_VERDICT").presentation.widget_overrides = chapterEvent("EV_CH20_VERDICT").presentation.widget_overrides.filter((widget) => widget !== "verdict_lock");
}

const presentations = expectedEvents.map((eventId) => ({ eventId, event: chapterEvent(eventId) }));
const expectedKeys = new Set(routes.flatMap((route) => [`ch20_route_${route}`, `ch20_result_${route}`]));
const artKeys = presentations.map(({ event }) => event?.presentation?.art_key);
const musicKeys = presentations.map(({ event }) => event?.presentation?.music_key);
const assetById = new Map(assetReport.assets.map((asset) => [asset.asset_id, asset]));
const overrideByKey = new Map(overrides.mappings.flatMap((mapping) => mapping.runtime_art_keys.map((key) => [key, mapping])));

const sourceAndBuildAssets = [...expectedKeys].map((key) => {
  const source = path.join(root, "public", "generated", "images", `${key}.svg`);
  const built = path.join(root, "dist", "part4", "generated", "images", `${key}.svg`);
  const report = assetById.get(key);
  const mapping = overrideByKey.get(key);
  const sourceExists = fs.existsSync(source);
  const builtExists = fs.existsSync(built);
  const sourceText = sourceExists ? fs.readFileSync(source, "utf8") : "";
  return {
    key,
    pass: sourceExists
      && builtExists
      && !/<text\b/iu.test(sourceText)
      && Number(report?.shape_nodes ?? 0) >= 45
      && report?.sha256 === sha256(source)
      && sha256(source) === sha256(built)
      && mapping?.src === `/generated/images/${key}.svg`
  };
});

const finaleCues = audioManifest.cues.filter((cue) => expectedEvents.includes(cue.event_id));
const finalePromptEvents = new Set(audioPack.bgm_tracks.filter((track) => expectedEvents.includes(track.event_id)).map((track) => track.event_id));
const audioBindingsReady = finaleCues.length === 6
  && new Set(finaleCues.map((cue) => cue.event_id)).size === 6
  && ["bgm", "sfx", "voice"].every((channel) => new Set(finaleCues.map((cue) => cue.assets[channel].runtime_path)).size === 6)
  && finaleCues.every((cue) => cue.assets.sfx.technical_file.state === "present_unreviewed" && cue.assets.voice.technical_file.state === "present_unreviewed")
  && expectedEvents.every((eventId) => finalePromptEvents.has(eventId));

const routeGate = chapterEvent("EV_CH20_ROUTE");
const resultGate = chapterEvent("EV_CH20_RESULT");
const consequenceFlow = routes.every((route) => {
  const upper = route.toUpperCase();
  const routeChoice = routeGate.choices.find((choice) => choice.choice_id === `ch20_route_${route}`);
  const resultChoice = resultGate.choices.find((choice) => choice.choice_id === `ch20_result_${route}`);
  return routeChoice?.conditions?.includes(`flag:p4.execution_lock_${route}`)
    && routeChoice?.effects?.some((effect) => effect.op === "set_route" && effect.target === "route.current" && effect.value === routeValue[route])
    && routeChoice?.next_event_id === `EV_CH20_ROUTE_${upper}`
    && resultChoice?.conditions?.includes(`route.current=${routeValue[route]}`)
    && resultChoice?.next_event_id === `EV_CH20_RESULT_${upper}`;
});

const endingChoices = chapterEvent("EV_CH20_VERDICT").choices;
const endingIntegrity = ch20.ending_matrix.length === 5
  && endingChoices.length === 5
  && ["order", "witness", "solidarity"].every((route) => endingChoices.some((choice) => choice.conditions.includes(`flag:p4.execution_lock_${route}`)))
  && endingChoices.some((choice) => choice.choice_id === "ch20_verdict_archive")
  && endingChoices.some((choice) => choice.choice_id === "ch20_verdict_receiver");
const verdictLockEvents = [
  eventFrom(ch16, "EV_CH16_ENTRY"),
  eventFrom(ch19, "EV_CH19_VERDICT_DRAFT"),
  chapterEvent("EV_CH20_VERDICT")
];
const verdictLockPresentation = verdictLockEvents.every((target) => target?.presentation?.widget_overrides?.includes("verdict_lock"))
  && [ch16, pack.chapters.CH17, pack.chapters.CH18, ch19, ch20].every((chapter) => chapter.ui_profile.special_widgets.includes("verdict_lock"))
  && appSource.includes('verdict_lock: "판결 잠금"')
  && appSource.includes('case "verdict_lock"')
  && ["p4.execution_lock_order", "p4.execution_lock_witness", "p4.execution_lock_solidarity", "p4.verdict_seed_order", "p4.verdict_seed_witness", "p4.verdict_seed_solidarity"].every((token) => appSource.includes(token));

const checks = [
  { id: "P4-FINALE-001", pass: presentations.every(({ event }) => Boolean(event)) && new Set(artKeys).size === 6 && new Set(musicKeys).size === 6 && artKeys.every((key) => expectedKeys.has(key)) && musicKeys.every((key) => expectedKeys.has(key)), detail: "six CH20 route/result states have exact distinct art and music keys" },
  { id: "P4-FINALE-002", pass: new Set(presentations.map(({ event }) => event.text.summary)).size === 6, detail: "route/result consequence summaries remain distinct" },
  { id: "P4-FINALE-003", pass: sourceAndBuildAssets.every((asset) => asset.pass), detail: `source/build SVG hash parity ${sourceAndBuildAssets.filter((asset) => asset.pass).length}/6` },
  { id: "P4-FINALE-004", pass: audioBindingsReady, detail: "six event-specific BGM prompts, SFX WAVs, and TTS prototype bindings resolve" },
  { id: "P4-FINALE-005", pass: consequenceFlow, detail: "CH19 execution lock selects matching CH20 route, state, and result" },
  { id: "P4-FINALE-006", pass: endingIntegrity, detail: "five explicit verdict choices and five ending definitions remain intact" },
  { id: "P4-FINALE-007", pass: assetReport.human_visual_quality_proven === false && assetReport.release_go_allowed === false && audioManifest.human_listening_required === true && audioManifest.release_go_allowed === false, detail: "generated assets and prototypes cannot fabricate human approval or release GO" },
  { id: "P4-FINALE-008", pass: verdictLockPresentation, detail: "CH16 horizon, CH19 draft, and CH20 verdict render a dynamic seed/execution-lock widget instead of a static ending count" }
];
const pass = checks.every((check) => check.pass);

if (selfTest) {
  if (pass) {
    console.error(`[part4-ch20-finale] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part4-ch20-finale] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part4.ch20_finale_audit.v2",
  generated_at: new Date().toISOString(),
  pass,
  status: pass ? "automatic_finale_distinction_passed_human_review_pending" : "finale_distinction_failure",
  checks,
  source_and_build_assets: sourceAndBuildAssets,
  finale_audio_cue_count: finaleCues.length,
  human_visual_quality_proven: false,
  human_listening_proven: false,
  release_go_allowed: false
};
fs.writeFileSync(path.join(root, "docs", "ops", "PART4_CH20_FINALE_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART4_CH20_FINALE_AUDIT.md"), [
  "# P4 CH20 Finale Audit",
  "",
  `- pass: ${pass}`,
  `- status: ${report.status}`,
  "- human visual/listening proof: pending",
  "- release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
].join("\n"), "utf8");
console.log(`[part4-ch20-finale] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length}`);
if (!pass) process.exit(1);
