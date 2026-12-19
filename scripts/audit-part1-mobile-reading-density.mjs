import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CSS_PATH = resolve(ROOT, "apps/part1/src/index.css");
const EVIDENCE_ROOT = "F:/DonggriPlatform_Asset/evidence/DonggrolGameBook/2026-08-17/p1-mobile-reading-density";
const css = readFileSync(CSS_PATH, "utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const viewports = [
  { id: "portrait-360", width: 360, height: 800 },
  { id: "portrait-390", width: 390, height: 844 },
  { id: "portrait-430", width: 430, height: 932 },
  { id: "short-landscape", width: 844, height: 390 },
];

const fixture = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<main class="part1-app">
  <section class="event-screen" data-frame-kind="story"><div class="event-layout novel-event-layout"><article class="event-copy">
    <div class="scene-stack novel-scene-stack">${Array.from({ length: 8 }, (_, i) => `<div class="scene-block"><p>생존자는 ${i + 1}번째 기록을 따라 폐방송국 통로를 확인한다. 이 문장은 모바일 본문 크기와 단일 스크롤 소유자를 검증한다.</p></div>`).join("")}</div>
    <div class="choice-list"><button class="choice-card novel-choice-card"><span class="choice-intent">신호를 역추적한다</span><strong>끊긴 호출의 발신지를 좁혀 이동한다</strong><small>통로의 소음과 남은 시간을 함께 살핀다.</small><span class="choice-chip-row"><span class="choice-chip"><em>비용</em>소음 +1</span><span class="choice-chip"><em>의도</em>구조</span></span></button></div>
  </article></div></section>
  <section class="prologue-screen prologue-screen--sequence is-mission"><div class="prologue-sequence__mission"><div class="prologue-sequence__mission-scroll"><h1>첫 임무</h1><dl>${Array.from({ length: 7 }, (_, i) => `<div><dt>목표 ${i + 1}</dt><dd>통신 기록과 현장 단서를 대조해 안전한 진입선을 확정한다.</dd></div>`).join("")}</dl><blockquote>누구를 믿었는지가 다음 장의 생존선을 바꾼다.</blockquote></div></div></section>
</main></body></html>`;

const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
    await page.setContent(fixture, { waitUntil: "load" });
    const metrics = await page.evaluate(() => {
      const px = (selector) => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
      const novel = document.querySelector(".novel-scene-stack");
      const mission = document.querySelector(".prologue-sequence__mission-scroll");
      return {
        main_px: px(".novel-choice-card strong"),
        scene_px: px(".scene-block p"),
        support_px: px(".novel-choice-card small"),
        intent_px: px(".choice-intent"),
        chip_px: px(".choice-chip"),
        chip_label_px: px(".choice-chip em"),
        mission_main_px: px(".prologue-sequence__mission dd"),
        body_overflow_y: getComputedStyle(document.body).overflowY,
        novel_overflow_y: getComputedStyle(novel).overflowY,
        novel_max_height: getComputedStyle(novel).maxHeight,
        mission_overflow_y: getComputedStyle(mission).overflowY,
        document_scrollable: document.documentElement.scrollHeight > window.innerHeight,
      };
    });
    const failures = [];
    for (const key of ["main_px", "scene_px", "mission_main_px"]) if (metrics[key] < 16) failures.push(`${key}:${metrics[key]}`);
    for (const key of ["support_px", "intent_px", "chip_px", "chip_label_px"]) if (metrics[key] < 13) failures.push(`${key}:${metrics[key]}`);
    if (metrics.novel_overflow_y !== "visible" || metrics.novel_max_height !== "none") failures.push(`novel_scroll_owner:${metrics.novel_overflow_y}:${metrics.novel_max_height}`);
    if (metrics.mission_overflow_y !== "visible") failures.push(`mission_scroll_owner:${metrics.mission_overflow_y}`);
    if (!metrics.document_scrollable) failures.push("body_not_scrollable_fixture");
    const screenshot = resolve(EVIDENCE_ROOT, `${viewport.id}.png`);
    mkdirSync(dirname(screenshot), { recursive: true });
    await page.screenshot({ path: screenshot, fullPage: true });
    results.push({ ...viewport, pass: failures.length === 0, failures, metrics, screenshot });
    await page.close();
  }
} finally {
  await browser.close();
}

const failures = results.flatMap((entry) => entry.failures.map((failure) => `${entry.id}:${failure}`));
const report = { schema: "donggrol.part1.mobile_reading_density_audit.v1", pass: failures.length === 0, css_sha256: sha256(css), viewports: results, failures };
console.log(JSON.stringify(report, null, 2));
if (!report.pass) process.exitCode = 1;
