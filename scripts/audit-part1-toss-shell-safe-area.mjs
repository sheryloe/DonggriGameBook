import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const webIndex = read("index.html");
const tossIndex = read("apps/toss/index.html");
const tossPart = read("apps/toss/part.html");
const styles = read("apps/toss/src/styles.css");
const frame = read("apps/toss/src/TossPageFrame.tsx");

const failures = [];
const expect = (condition, code) => { if (!condition) failures.push(code); };
expect(sha256(webIndex) === "6ef3057b395e4c35fc7a1c34f4acb59799e1a7f6bf878c334161c1bd76f82412", "ordinary_web_index_bytes_drift");
expect(!/maximum-scale|user-scalable/iu.test(webIndex), "ordinary_web_zoom_restricted");
for (const [name, html] of [["index", tossIndex], ["part", tossPart]]) {
  expect(/maximum-scale=1/iu.test(html) && /user-scalable=no/iu.test(html), `toss_${name}_viewport_not_restricted`);
}
expect(frame.includes('"--toss-decision-rail-height": decisionCueVisible ? "60px" : "0px"'), "decision_height_not_dynamic");
expect((frame.match(/"--toss-decision-rail-height"/gu) ?? []).length === 1, "decision_height_property_not_unique");
expect(!frame.includes('"--toss-fixed-bottom-clearance":'), "fixed_bottom_inline_property_forbidden");
expect(styles.includes("--toss-bottom-rails-height: calc(var(--toss-decision-rail-height) + var(--toss-ad-rail-height) + var(--toss-safe-bottom))"), "combined_bottom_variable_missing");
expect(styles.includes("--toss-fixed-bottom-clearance: 12px"), "fixed_bottom_variable_missing");
expect(styles.includes(".toss-page-frame--part .toss-part-heading strong"), "duplicate_heading_rule_missing");
expect(styles.includes(".toss-page-frame--part .audio-mixer-shell"), "mixer_clearance_rule_missing");

const viewports = [
  { name: "portrait-360", width: 360, height: 800 },
  { name: "portrait-390", width: 390, height: 844 },
  { name: "portrait-430", width: 430, height: 932 },
  { name: "short-landscape", width: 844, height: 390 }
];
const browser = await chromium.launch({ headless: true });
const layout = [];
try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport });
    await page.setContent(`<!doctype html><style>${styles}\n.audio-mixer-shell{position:fixed;right:12px;width:100px;height:44px}</style><div class="toss-page-frame toss-page-frame--part" style="--toss-safe-top:24px;--toss-safe-bottom:20px;--toss-decision-rail-height:60px;--toss-ad-rail-height:96px"><div class="toss-safe-top"></div><header class="toss-page-header"><button class="toss-back-button">← 전체 Part</button><div class="toss-part-heading"><strong>중복 Part 제목</strong><span>CH01–CH05</span></div></header><div class="toss-page-content toss-page-content--part"><div class="toss-runtime-mount"><div style="height:900px"></div><button id="last-control">마지막 선택</button></div><div class="audio-mixer-shell"><button class="audio-mixer-toggle">음향</button></div></div><section class="toss-decision-rail" data-toss-decision-visible="true"><div class="toss-decision-copy"><strong>결정 시점</strong></div><button class="toss-decision-button">선택 위치</button></section><aside class="toss-ad-rail" data-toss-ad-visible="true"><div class="toss-ad-slot"></div></aside><div class="toss-safe-bottom"></div></div>`);
    const result = await page.evaluate(() => {
      const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      const heading = getComputedStyle(document.querySelector(".toss-part-heading strong"));
      const mixer = box(".audio-mixer-shell");
      const decision = box(".toss-decision-rail");
      const ad = box(".toss-ad-rail");
      const content = box(".toss-page-content--part");
      return {
        headingDisplay: heading.display,
        mixerBottom: mixer?.bottom,
        decisionTop: decision?.top,
        contentBottom: content?.bottom,
        adTop: ad?.top,
        mixerInsideContent: Boolean(mixer && content && mixer.top >= content.top - 0.5 && mixer.bottom <= content.bottom + 0.5),
        noMixerDecisionOverlap: Boolean(mixer && decision && mixer.bottom <= decision.top + 0.5),
        noContentDecisionOverlap: Boolean(content && decision && content.bottom <= decision.top + 0.5),
        orderedRails: Boolean(decision && ad && decision.bottom <= ad.top + 0.5)
      };
    });
    layout.push({ ...viewport, ...result });
    expect(result.headingDisplay === "none", `${viewport.name}:duplicate_heading_visible`);
    expect(result.mixerInsideContent, `${viewport.name}:mixer_outside_content`);
    expect(result.noMixerDecisionOverlap, `${viewport.name}:mixer_decision_overlap`);
    expect(result.noContentDecisionOverlap, `${viewport.name}:content_decision_overlap`);
    expect(result.orderedRails, `${viewport.name}:rail_order_invalid`);
    await page.close();
  }
} finally {
  await browser.close();
}

const report = {
  schema: "donggrol.part1.toss_shell_safe_area_audit.v1",
  pass: failures.length === 0,
  failures,
  ordinary_web: { sha256: sha256(webIndex), zoom_restricted: /maximum-scale|user-scalable/iu.test(webIndex) },
  layout,
  evidence_boundary: { synthetic_layout: failures.length === 0 ? "PASS" : "FAIL", integrated_toss_shell: "VERIFY", native_safe_area_and_ime: "VERIFY" }
};
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
