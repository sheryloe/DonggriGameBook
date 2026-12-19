import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const bridgePath = path.join(root, "apps", "toss", "src", "Part1TossSurfaceBridge.tsx");
const policyPath = path.join(root, "apps", "toss", "src", "part1TossAdPolicy.ts");
const framePath = path.join(root, "apps", "toss", "src", "TossPageFrame.tsx");
const contractsPath = path.join(root, "apps", "toss", "src", "tossContracts.ts");
const audioPath = path.join(root, "apps", "part1", "src", "utils", "audio.ts");
const cssPath = path.join(root, "apps", "toss", "src", "styles.css");
const reportJsonPath = path.join(root, "docs", "ops", "APR031_P1_TOSS_BLACKOUT_AUDIT.json");
const reportMdPath = path.join(root, "docs", "ops", "APR031_P1_TOSS_BLACKOUT_AUDIT.md");

let bridge = fs.readFileSync(bridgePath, "utf8");
let policy = fs.readFileSync(policyPath, "utf8");
let frame = fs.readFileSync(framePath, "utf8");
let contracts = fs.readFileSync(contractsPath, "utf8");
let audio = fs.readFileSync(audioPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");
const negativeIndex = process.argv.indexOf("--negative");
const negative = negativeIndex >= 0 ? process.argv[negativeIndex + 1] : null;

if (negative === "fixed-false") bridge = bridge.replace("is_ad_blackout: policy.isAdBlackout", "is_ad_blackout: false");
else if (negative === "voice-bypass") policy = policy.replace(" || input.authoredVoicePlaying", "");
else if (negative === "critical-bypass") policy = policy.replace("const hardBlackout = !input.runtimeMounted || !stableAdSurface;", "const hardBlackout = false;");
else if (negative === "eligible-bypass") policy = policy.replace("    !dynamicBlackout &&", "    true &&");
else if (negative === "destroy-bypass") frame = frame.replace("      active = false;\n      destroy();", "      active = false;");
else if (negative === "voice-event-bypass") audio = audio.replace('kind: "voice-playback-started"', 'kind: "voice-start-removed"');
else if (negative !== null) throw new Error(`Unknown negative case: ${negative}`);

const checks = [
  {
    id: "stable-surfaces-only",
    pass: policy.includes('const stableAdSurface = input.screen === "CHAPTER_MAP" || input.screen === "SAFEHOUSE";')
      && policy.includes("stableAdSurface &&")
      && !policy.includes('input.screen === "RESULT" || input.screen === "FAILURE"'),
  },
  {
    id: "critical-screen-blackout",
    pass: policy.includes("const hardBlackout = !input.runtimeMounted || !stableAdSurface;")
      && policy.includes("const isAdBlackout = hardBlackout || dynamicBlackout;"),
  },
  {
    id: "authored-voice-blackout",
    pass: bridge.includes("authoredVoicePlaying")
      && policy.includes("|| input.authoredVoicePlaying")
      && bridge.includes('detail?.kind === "voice-playback-started"')
      && audio.includes('kind: "voice-playback-started"')
      && audio.includes('kind: "voice-playback-stopped"'),
  },
  {
    id: "video-cutscene-blackout",
    pass: policy.includes('const isCutscene = input.screen === "PROLOGUE" || input.screen === "BRIEFING" || input.videoPlaying;')
      && policy.includes("|| input.videoPlaying;"),
  },
  {
    id: "eligibility-consumes-blackout",
    pass: policy.includes("!dynamicBlackout &&") && bridge.includes("is_ad_blackout: policy.isAdBlackout"),
  },
  {
    id: "shell-fails-closed-on-blackout",
    pass: contracts.includes("!value.is_ad_blackout") && contracts.includes("value.ad_eligible"),
  },
  {
    id: "attached-banner-destroyed-on-transition",
    pass: frame.includes("[config, eligible, partId]")
      && frame.includes("active = false;\n      destroy();")
      && frame.includes("attachment?.destroy();"),
  },
  {
    id: "rail-only-after-rendered",
    pass: contracts.includes('return state === "attached";')
      && frame.includes('onAdRendered: () =>')
      && frame.includes('setState("attached")'),
  },
  {
    id: "rail-collapses-with-zero-height",
    pass: frame.includes('"--toss-ad-rail-height": railVisible ? "96px" : "0px"')
      && css.includes("height: var(--toss-ad-rail-height)"),
  },
];

const pass = checks.every((check) => check.pass);
if (negative !== null) {
  const rejected = !pass;
  console.log(JSON.stringify({ pass: rejected, case: negative, mutation_rejected: rejected, failing_checks: checks.filter((check) => !check.pass) }, null, 2));
  process.exit(rejected ? 0 : 1);
}

const report = {
  schema: "donggrol.apr031.p1_toss_blackout_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  stable_ad_surfaces: ["CHAPTER_MAP", "SAFEHOUSE"],
  blackout_surfaces: ["PROLOGUE", "BRIEFING", "EVENT", "BATTLE", "DEADLINE_CONSEQUENCE", "RESULT", "FAILURE"],
  dynamic_blackouts: ["blocking_modal", "video_playback", "authored_voice_playback"],
  physical_toss_webview_proven: false,
  release_go_allowed: false,
  checks_passed: checks.filter((check) => check.pass).length,
  checks_total: checks.length,
  checks,
};
const markdown = [
  "# APR-031 P1 Toss Ad Blackout Audit",
  "",
  `- result: **${pass ? "PASS" : "FAIL"}**`,
  `- checks: ${report.checks_passed}/${report.checks_total}`,
  "- stable ad surfaces: CHAPTER_MAP, SAFEHOUSE",
  "- critical/voice/video/modal blackout: explicit",
  "- physical Toss WebView proof: pending",
  "- release GO: false",
  "",
  ...checks.map((check) => `- ${check.pass ? "PASS" : "FAIL"}: ${check.id}`),
  "",
].join("\n");
fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(reportMdPath, markdown, "utf8");
console.log(JSON.stringify(report, null, 2));
process.exit(pass ? 0 : 1);
