import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";

const ROOT = resolve(import.meta.dirname, "..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sourceFiles = ["apps/part1/src/App.tsx", ...["screens", "components"].flatMap((dir) => readdirSync(resolve(ROOT, `apps/part1/src/${dir}`)).filter((name) => name.endsWith(".tsx")).map((name) => `apps/part1/src/${dir}/${name}`))];
const sources = sourceFiles.map((path) => ({ path, text: read(path) }));
const app = sources.find((entry) => entry.path.endsWith("App.tsx")).text;
const screens = [...app.matchAll(/case "([A-Z_]+)":\s*\n\s*return <([A-Za-z]+Screen)/gu)].map((match) => ({ id: match[1], component: match[2] }));
const transitions = sources.flatMap(({ path, text }) => [...text.matchAll(/setScreen\("([A-Z_]+)"\)/gu)].map((match) => ({ file: path, target: match[1] })));
const modals = sources.flatMap(({ path, text }) => [...text.matchAll(/role="dialog"/gu)].map((_, index) => ({ file: path, ordinal: index + 1, modal: /aria-modal="true"/u.test(text) })));
const controls = sources.map(({ path, text }) => ({ path, buttons: (text.match(/<button\b/gu) ?? []).length, inputs: (text.match(/<input\b/gu) ?? []).length, selects: (text.match(/<select\b/gu) ?? []).length, links: (text.match(/<a\b/gu) ?? []).length })).filter((row) => row.buttons + row.inputs + row.selects + row.links > 0);
const baseUrlArg = process.argv.find((value) => value.startsWith("--base-url="));
const baseUrl = baseUrlArg?.slice("--base-url=".length) ?? "http://127.0.0.1:5182";
const profiles = [
  { id: "360x800", width: 360, height: 800, zoom: 1 },
  { id: "390x844", width: 390, height: 844, zoom: 1 },
  { id: "430x932", width: 430, height: 932, zoom: 1 },
  { id: "844x390", width: 844, height: 390, zoom: 1 },
  { id: "390-zoom200", width: 390, height: 844, zoom: 2 },
  { id: "390-zoom400", width: 390, height: 844, zoom: 4 },
  { id: "390-text200", width: 390, height: 844, zoom: 1, textScale: 2 },
  { id: "390-reduced-motion", width: 390, height: 844, zoom: 1, reducedMotion: "reduce" },
  { id: "390-forced-colors", width: 390, height: 844, zoom: 1, forcedColors: "active" }
];
const matrix = [];
let browserAvailable = true;
let browserError = null;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport: { width: profile.width, height: profile.height }, reducedMotion: profile.reducedMotion, forcedColors: profile.forcedColors });
    const errors = []; page.on("pageerror", (error) => errors.push(error.message));
    try {
      const response = await page.goto(`${baseUrl}/?qaReset=1`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForSelector(".part1-app", { state: "visible", timeout: 15000 });
      if (profile.zoom !== 1) await page.evaluate((zoom) => { document.documentElement.style.zoom = String(zoom); }, profile.zoom);
      if (profile.textScale) await page.evaluate((scale) => { document.documentElement.style.fontSize = `${scale * 100}%`; }, profile.textScale);
      await page.waitForTimeout(100);
      const evidence = await page.evaluate(() => {
        const visible = (element) => { const rect = element.getBoundingClientRect(); const style = getComputedStyle(element); return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none"; };
        const interactive = [...document.querySelectorAll("button,input,select,a[href],[role='button']")].filter(visible);
        const targetFailures = interactive.map((element) => { const rect = element.getBoundingClientRect(); return { tag: element.tagName, text: (element.textContent ?? "").trim().slice(0, 40), width: rect.width, height: rect.height }; }).filter((row) => row.width < 44 || row.height < 44);
        const nameFailures = interactive.filter((element) => !((element.getAttribute("aria-label") ?? "").trim() || (element.textContent ?? "").trim() || (element.getAttribute("title") ?? "").trim() || (element.closest("label")?.textContent ?? "").trim())).map((element) => element.outerHTML.slice(0, 120));
        const headings = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(visible).map((element) => ({ level: Number(element.tagName.slice(1)), text: (element.textContent ?? "").trim().slice(0, 60) }));
        const headingSkips = headings.slice(1).filter((heading, index) => heading.level > headings[index].level + 1);
        const unavailableWithoutText = [...document.querySelectorAll("button:disabled,.is-unavailable")].filter(visible).filter((element) => !(element.textContent ?? "").trim()).length;
        const animations = document.getAnimations().map((animation) => ({ duration: Number(animation.effect?.getTiming().duration ?? 0), iterations: Number(animation.effect?.getTiming().iterations ?? 1), playState: animation.playState }));
        const flashCandidates = animations.filter((entry) => entry.playState === "running" && entry.iterations === Infinity && entry.duration > 0 && entry.duration < 334);
        const screenClasses = ["prologue", "briefing", "chapter-map", "event", "battle", "safehouse", "deadline-consequence", "result", "failure"];
        const visibleScreen = screenClasses.find((name) => document.querySelector(`.${name}-screen`));
        return { href: location.href, screen: visibleScreen?.replaceAll("-", "_").toUpperCase() ?? "UNKNOWN", interactive: interactive.length, targetFailures, nameFailures, headings, headingSkips, horizontalOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, unavailableWithoutText, flashCandidates, disclosures: document.querySelectorAll("[aria-expanded],details").length, reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches, forcedColors: matchMedia("(forced-colors: active)").matches };
      });
      const failures = [];
      if (!response?.ok()) failures.push(`http:${response?.status()}`);
      if (errors.length) failures.push(`page_errors:${errors.length}`);
      if (evidence.targetFailures.length) failures.push(`targets_under_44:${evidence.targetFailures.length}`);
      if (evidence.nameFailures.length) failures.push(`missing_names:${evidence.nameFailures.length}`);
      if (evidence.headingSkips.length) failures.push(`heading_skips:${evidence.headingSkips.length}`);
      if (evidence.horizontalOverflow) failures.push("horizontal_overflow");
      if (evidence.unavailableWithoutText) failures.push(`color_only_unavailable:${evidence.unavailableWithoutText}`);
      if (evidence.flashCandidates.length) failures.push(`flash_candidates:${evidence.flashCandidates.length}`);
      matrix.push({ profile: profile.id, status: profile.zoom > 1 || profile.textScale ? "HOLD" : failures.length ? "FAIL" : "PASS", failures, errors, evidence });
    } catch (error) {
      browserAvailable = false; browserError = String(error); matrix.push({ profile: profile.id, status: "VERIFY", failures: ["browser_unavailable"], error: String(error) });
      await page.close(); break;
    }
    await page.close();
  }
} finally { await browser?.close(); }
const coveredScreens = [...new Set(matrix.filter((row) => row.status !== "VERIFY").map((row) => row.evidence?.screen).filter(Boolean))];
const uncoveredScreens = screens.map((row) => row.id).filter((id) => !coveredScreens.includes(id));
const report = { schema: "donggrol.part1.mobile_a11y_audit.v1", mode: "audit-first", base_url: baseUrl, inventory: { screens, transitions, modals, controls, totals: { screens: screens.length, transitions: transitions.length, modals: modals.length, buttons: controls.reduce((sum, row) => sum + row.buttons, 0), inputs: controls.reduce((sum, row) => sum + row.inputs, 0), selects: controls.reduce((sum, row) => sum + row.selects, 0), links: controls.reduce((sum, row) => sum + row.links, 0) } }, browser: { available: browserAvailable, error: browserError, covered_screens: coveredScreens, uncovered_screens: uncoveredScreens }, matrix, broad_claims: { all_screen_reflow: uncoveredScreens.length ? "VERIFY" : "PASS", native_text_scale: "VERIFY", physical_high_contrast: "VERIFY", physical_native_back: "VERIFY", panel_disclosure_all_states: "VERIFY", ordinary_web_zoom: "HOLD_WEB_LATER", toss_css_zoom_methodology: "NOT_A_PRODUCT_GATE" } };
console.log(JSON.stringify(report, null, 2));
if (!browserAvailable || matrix.some((row) => row.status === "FAIL")) process.exitCode = 1;
