import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const read = (file) => readFileSync(resolve(ROOT, file), "utf8");
const css = read("apps/part1/src/index.css");
const frameFx = read("apps/part1/src/utils/frameFx.ts");
const ambientFx = read("apps/part1/src/components/AmbientFX.tsx");
const battle = read("apps/part1/src/screens/BattleScreen.tsx");
const hud = read("apps/part1/src/components/HUD.tsx");
const map = read("apps/part1/src/screens/ChapterMapScreen.tsx");
const safehouse = read("apps/part1/src/screens/SafehouseScreen.tsx");
const baseUrlArg = process.argv.find((value) => value.startsWith("--base-url="));
const baseUrl = baseUrlArg?.slice("--base-url=".length) ?? null;

const animationClass = {
  "boot-line": ["ambient", 0, "width reveal; no opposing luminance pair"],
  "choice-threat-breathe": ["ambient", 0.56, "one low-alpha shadow swell per 1.8 s"],
  "damage-pop": ["hit", 1.25, "small text popup; one appearance pair in 0.8 s"],
  "encounter-stage-impact": ["hit", 1, "finite transform and low-alpha inset shadow"],
  fadeIn: ["ambient", 1, "finite entrance opacity, not a repeating flash"],
  flicker: ["glitch", 2.78, "caret is spatially small; authored status delta is <=0.10 opacity"],
  "fx-block-reveal": ["ambient", 1, "finite content entrance"],
  "fx-card-shimmer": ["ambient", 1, "finite low-alpha sweep"],
  "fx-choice-enter": ["ambient", 1, "finite choice entrance"],
  "fx-logistics-whip": ["ambient", 1, "finite transform entrance"],
  "fx-result-panel": ["ambient", 1, "finite result entrance"],
  "fx-server-reveal": ["ambient", 1, "finite reveal"],
  "glitch-anim": ["glitch", 0, "transform-only duplicate text layers"],
  "hf-briefing-boot": ["glitch", 2, "finite two-peak low-alpha overlay"],
  "hf-choice-cut": ["glitch", 1, "finite low-alpha overlay"],
  "hf-critical-glitch": ["glitch", 1, "finite one-peak low-alpha overlay"],
  "hf-encounter-hit": ["hit", 1, "finite one-peak low-alpha overlay"],
  "hf-encounter-open": ["hit", 1, "finite decay"],
  "hf-frame-resolve": ["ambient", 1, "finite one-peak resolve"],
  "hf-frame-scan": ["ambient", 1, "finite scan"],
  "hf-map-ripple": ["ambient", 1, "finite spatial ripple"],
  "hf-result-reveal": ["ambient", 1, "finite one-peak reveal"],
  "part1-atmosphere-sweep": ["ambient", 0.11, "one low-alpha sweep per 9 s"],
  "particle-fall": ["ambient", 0.13, "one particle traversal in >=3 s; spatially tiny"],
  "prologue-archive-open": ["ambient", 1.39, "finite archive entrance"],
  "prologue-caret": ["ambient", 2.78, "small caret; 720 ms on/off cycle"],
  "prologue-exit": ["ambient", 1, "finite exit"],
  "prologue-mission-enter": ["ambient", 1, "finite entrance"],
  "prologue-record-drift": ["ambient", 0.14, "slow finite image drift"],
  "prologue-title-reveal": ["ambient", 1.92, "finite title reveal"],
  "pulse-red": ["ambient", 0.5, "one low-alpha inset-shadow pulse per 2 s"],
  "signal-cut": ["glitch", 1, "finite filter/transform cut"],
  "signal-noise": ["glitch", 1, "finite low-alpha noise peak"],
  "survival-critical-vignette": ["ambient", 0.71, "one low-alpha vignette pulse per 1.4 s"],
  // Added by later lanes without an inventory row (r81 audit: 9 missing). Each is measured from its keyframes.
  "autosave-in": ["ambient", 1.43, "finite 1.4 s badge: one fade-in and one fade-out; spatially small"],
  "axis-toast": ["ambient", 0.77, "finite 2.6 s toast: one fade-in and one fade-out"],
  "encounter-impact-failure": ["hit", 0, "transform-only shake, 0.42 s; no luminance change"],
  "encounter-impact-partial": ["hit", 0, "transform-only nudge, 0.42 s; no luminance change"],
  "encounter-stamp-fade": ["ambient", 0.83, "reduced-motion stamp: one opacity fade over 1.2 s"],
  "encounter-stamp-in": ["hit", 1.67, "finite 1.2 s stamp: one appearance and one fade"],
  "recovery-pulse": ["ambient", 0.71, "one low-alpha glow swell per 1.4 s on one card"],
  "settlement-rise": ["ambient", 1, "finite 0.4 s entrance"],
  "single-path-timer": ["ambient", 0, "transform-only progress bar shrink; no luminance change"],
};

const declaredAnimations = [...new Set([...css.matchAll(/animation:\s*([\w-]+)/gu)].map((match) => match[1]).filter((name) => name !== "none"))].sort();
const missingCoverage = declaredAnimations.filter((name) => !animationClass[name]);
const staleCoverage = Object.keys(animationClass).filter((name) => !declaredAnimations.includes(name));
const flashRows = declaredAnimations.map((name) => ({
  animation: name,
  category: animationClass[name]?.[0] ?? "missing",
  max_opposing_changes_per_second: animationClass[name]?.[1] ?? null,
  basis: animationClass[name]?.[2] ?? "missing coverage",
}));
const overThree = flashRows.filter((row) => Number(row.max_opposing_changes_per_second) > 3);

const staticContracts = {
  reduced_motion_media: css.includes("@media (prefers-reduced-motion: reduce)"),
  reduced_motion_global_cap: css.includes("animation-duration: 0.01ms !important") && css.includes("animation-iteration-count: 1 !important"),
  reduced_motion_effect_suppression: [".flicker-anim", ".glitch-text::before", ".warning-pulse", ".damage-number", ".ambient-container .particle", "body.hf-cue-encounter-impact::before", "body.hf-cue-critical-glitch::before", ".part1-app.survival-critical::before"].every((token) => css.includes(token)),
  reduced_motion_runtime_cue_guard: frameFx.includes("if (prefersReducedMotion())") && frameFx.includes("delete document.body.dataset.frameCue"),
  reduced_motion_particle_guard: ambientFx.includes("if (prefersReducedMotion()) return 0"),
  forced_colors_contract: css.includes("@media (forced-colors: active)") && css.includes("forced-color-adjust: auto") && css.includes("border-color: CanvasText !important") && css.includes("outline-color: Highlight !important"),
  // The noise cue was renamed 소리/소음도 → 소음 when the vocabulary was made consistent across HUD, map and combat.
  // The contract is unchanged — every effect still arrives with a text cue, not colour alone — only the pinned wording follows the game.
  hit_has_text_cue: ["부상 +", "감염 +", "소음 +", "비틀린 거리", "상처 안정", "물자 -1", "탄약 -1"].every((token) => battle.includes(token)),
  status_has_text_cue: ["소음", "감염 위험"].every((token) => hud.includes(token)) && map.includes("기한 임박") && safehouse.includes("기한 임박"),
  blackout_is_story_state_not_flash: read("private/content/data/chapters/ch03.json").includes("EV_CH03_BLACKOUT_REPAIR") && !declaredAnimations.some((name) => /blackout/iu.test(name)),
};

let browserEvidence = { status: baseUrl ? "VERIFY" : "NOT_RUN", reason: baseUrl ? "not_started" : "missing_base_url" };
if (baseUrl) {
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const rows = [];
    for (const profile of [
      { id: "normal", reducedMotion: "no-preference", forcedColors: "none" },
      { id: "reduced-motion", reducedMotion: "reduce", forcedColors: "none" },
      { id: "forced-colors", reducedMotion: "no-preference", forcedColors: "active" },
    ]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: profile.reducedMotion, forcedColors: profile.forcedColors });
      const response = await page.goto(`${baseUrl}/part.html?part=P1&qaReset=1`, { waitUntil: "networkidle", timeout: 20_000 });
      const evidence = await page.evaluate(async () => {
        const fixture = document.createElement("section");
        fixture.id = "effect-a11y-fixture";
        fixture.innerHTML = '<button class="choice-card is-available">선택 가능 · 다음 구간</button><div class="tactical-frame flicker-anim">소음도 높음</div><div class="glitch-text" data-text="신호 손상">신호 손상</div><div class="damage-number risk">부상 +8</div><aside class="part1-atmosphere-readout" data-state="breach"><span>현장 감각 · 압박</span><strong>위험 구역</strong><p>경보가 가까워진다.</p></aside>';
        document.body.append(fixture);
        document.body.classList.add("signal-transition", "hf-cue-encounter-impact", "hf-cue-critical-glitch");
        await new Promise((resolveWait) => setTimeout(resolveWait, 40));
        const running = document.getAnimations().filter((animation) => animation.playState === "running").map((animation) => ({ name: animation.animationName, duration: Number(animation.effect?.getTiming().duration ?? 0), iterations: Number(animation.effect?.getTiming().iterations ?? 1) }));
        const choice = fixture.querySelector("button");
        choice.focus();
        const choiceStyle = getComputedStyle(choice);
        const damageText = fixture.querySelector(".damage-number")?.textContent ?? "";
        const statusText = fixture.querySelector(".flicker-anim")?.textContent ?? "";
        const result = {
          reduced_motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          forced_colors: matchMedia("(forced-colors: active)").matches,
          running,
          ambient_particles: document.querySelectorAll(".ambient-container .particle").length,
          choice_border_style: choiceStyle.borderStyle,
          choice_border_width: choiceStyle.borderWidth,
          choice_outline_style: choiceStyle.outlineStyle,
          choice_outline_width: choiceStyle.outlineWidth,
          damage_text: damageText,
          status_text: statusText,
        };
        fixture.remove();
        document.body.classList.remove("signal-transition", "hf-cue-encounter-impact", "hf-cue-critical-glitch");
        return result;
      });
      const failures = [];
      if (!response?.ok()) failures.push(`http_${response?.status()}`);
      if (profile.id === "reduced-motion" && evidence.running.some((animation) => animation.duration > 0.01 || animation.iterations > 1)) failures.push("motion_not_suppressed");
      if (profile.id === "reduced-motion" && evidence.ambient_particles !== 0) failures.push("particles_not_suppressed");
      if (profile.id === "forced-colors" && (!evidence.forced_colors || evidence.choice_border_style === "none" || evidence.choice_outline_style === "none")) failures.push("forced_color_boundary_or_focus_missing");
      if (!evidence.damage_text.includes("부상") || !evidence.status_text.includes("소음도")) failures.push("non_color_text_cue_missing");
      rows.push({ profile: profile.id, pass: failures.length === 0, failures, evidence });
      await page.close();
    }
    browserEvidence = { status: rows.every((row) => row.pass) ? "PASS" : "FAIL", rows };
  } catch (error) {
    browserEvidence = { status: "FAIL", reason: String(error) };
  } finally {
    await browser?.close();
  }
}

const staticFailures = Object.entries(staticContracts).filter(([, value]) => !value).map(([name]) => name);
const pass = missingCoverage.length === 0 && staleCoverage.length === 0 && overThree.length === 0 && staticFailures.length === 0 && browserEvidence.status === "PASS";
const report = {
  schema: "donggrol.part1.effect_accessibility.v1",
  pass,
  standard: { criterion: "WCAG 2.2 SC 2.3.1", contract: "no more than three flashes in any one-second period or below threshold" },
  inventory: { declared_count: declaredAnimations.length, rows: flashRows, missing_coverage: missingCoverage, stale_coverage: staleCoverage, over_three: overThree },
  static_contracts: staticContracts,
  static_failures: staticFailures,
  browser: browserEvidence,
  boundaries: { i09b: pass ? "PASS" : "FAIL", i09_forced_colors_non_color_local: browserEvidence.status === "PASS" && staticContracts.forced_colors_contract && staticContracts.hit_has_text_cue && staticContracts.status_has_text_cue ? "PASS" : "FAIL", i09a_exhaustive_non_text_contrast: "VERIFY", ordinary_web_zoom: "HOLD_WEB_LATER", physical_os_text_scale: "VERIFY", physical_high_contrast: "VERIFY" },
};
console.log(JSON.stringify(report, null, 2));
if (!pass) process.exitCode = 1;
