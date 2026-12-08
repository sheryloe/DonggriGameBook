// Measures the chapter-result screens (CH01~CH05) and the final ending screen for every one of the five endings at one viewport.
// It runs scripts/qa-part1-five-ending-dispatch.mjs (read-only) with a measuring block spliced in, so it needs the DEV hooks:
//   run from the repo root with `npm run dev:part1` (5173) or the QA server up:
//   node tools/p1-lanes/measure/probe_ending_screens.mjs <baseUrl> <width> <height> <outDir> [--ending=P1_END_...]
// Per sample: document height, horizontal overflow, small touch targets (<44px), clipped text, visible buttons, open/closed details, and a full-page PNG.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const [baseUrl = "http://127.0.0.1:5173/", width = "375", height = "812", outDir = "F:/temp/rescore-r167/endings"] = process.argv.slice(2);
const only = process.argv.find((a) => a.startsWith("--ending=")) ?? "";
fs.mkdirSync(outDir, { recursive: true });
let src = fs.readFileSync("scripts/qa-part1-five-ending-dispatch.mjs", "utf8");

const measure = `
const __OUT = ${JSON.stringify(outDir)};
const __samples = [];
async function __measure(page, kind, endingId, chapterId) {
  await page.waitForTimeout(kind === "ending" ? 1800 : 1000);
  const m = await page.evaluate(() => {
    const de = document.documentElement;
    const vw = innerWidth;
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !el.closest("details:not([open]) > :not(summary)"); };
    const label = (el) => (el.innerText || el.textContent || el.getAttribute("aria-label") || "").replace(/\\s+/g, " ").trim().slice(0, 70);
    const inter = [...document.querySelectorAll("button,a[href],[role=button],summary,input,select")].filter(vis);
    const small = inter.map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.height < 43.5 || r.width < 43.5).map(({ el, r }) => ({ t: label(el), w: Math.round(r.width), h: Math.round(r.height) }));
    const clipped = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const text = (el.innerText || "").trim();
      if (!text) continue;
      if (r.right > vw + 1 || r.left < -1) { if (!el.closest("[aria-hidden=true]")) clipped.push({ k: "offscreen", t: label(el), x: Math.round(r.left), r: Math.round(r.right) }); continue; }
      const hidX = cs.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 2;
      const hidY = cs.overflowY !== "visible" && cs.overflowY !== "auto" && cs.overflowY !== "scroll" && el.scrollHeight > el.clientHeight + 3;
      if ((hidX && (cs.textOverflow === "ellipsis" || cs.overflowX === "hidden")) || hidY) clipped.push({ k: hidX ? (cs.textOverflow === "ellipsis" ? "ellipsis" : "x") : "y", t: label(el), sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
    }
    const buttons = inter.filter((e) => e.tagName === "BUTTON" || e.tagName === "A").map((el) => ({ t: label(el), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height), top: Math.round(el.getBoundingClientRect().top + scrollY) }));
    const details = [...document.querySelectorAll("details")].filter(vis).map((d) => ({ s: label(d.querySelector("summary") || d).slice(0, 50), open: d.open }));
    const gallery = [...document.querySelectorAll("[data-testid*=gallery],[data-testid*=replay-discovery]")].map((e) => (e.innerText || "").replace(/\\s+/g, " ").slice(0, 900));
    const h1 = document.querySelector("h1")?.innerText?.trim() ?? "";
    return { vw, docH: Math.max(de.scrollHeight, document.body.scrollHeight), overflowX: de.scrollWidth > vw + 1, small, clipped, buttons, details, gallery, h1 };
  });
  const file = path.join(__OUT, kind + "_" + (endingId.replace("P1_END_", "")) + (chapterId ? "_" + chapterId : "") + ".png");
  try { await page.screenshot({ path: file, fullPage: true, timeout: 15000 }); } catch (e) { m.shotError = String(e).slice(0, 100); }
  if (kind === "ending") {
    m.galleryOpen = await page.evaluate(() => [...document.querySelectorAll("details")].filter((d) => /갤러리/u.test(d.querySelector("summary")?.innerText || "")).map((d) => { const was = d.open; d.open = true; return { was, text: (d.innerText || "").replace(/\\s+/g, " ").slice(0, 1500) }; }));
    m.docHGalleryOpen = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight));
  }
  __samples.push({ kind, endingId, chapterId, file, ...m });
  await fs.writeFile(path.join(__OUT, "samples.json"), JSON.stringify(__samples, null, 1));
}
`;
src = src.replace('const baseUrl = process.argv[2]', measure + '\nconst baseUrl = process.argv[2]');
src = src.replace('    await finishChapter(page, chapterId, endingId, trace);\n', '    await finishChapter(page, chapterId, endingId, trace);\n    await __measure(page, "result", endingId, chapterId);\n');
src = src.replace('  const replayArchive = await page.evaluate((key) =>', '  await __measure(page, "ending", endingId, null);\n  const replayArchive = await page.evaluate((key) =>');
src = src.replace('const context = await browser.newContext({ viewport: { width: 390, height: 844 } });', `const context = await browser.newContext({ viewport: { width: ${Number(width)}, height: ${Number(height)} } });`);
if (!src.includes('__measure(page, "result"') || !src.includes('__measure(page, "ending"')) throw new Error("patch_points_not_found");
const r = spawnSync(process.execPath, ["--input-type=module", "-", baseUrl, only].filter(Boolean), {
  input: src, cwd: process.cwd(), encoding: "utf8", env: { ...process.env, P1_QA_OUT_DIR: path.join(outDir, "dispatch"), NODE_PATH: "" }, maxBuffer: 1 << 28, timeout: 40 * 60 * 1000,
});
fs.writeFileSync(path.join(outDir, "run.stdout.json"), r.stdout ?? "");
fs.writeFileSync(path.join(outDir, "run.stderr.txt"), (r.stderr ?? "").slice(-4000));
console.log("exit", r.status, r.error ? String(r.error) : "", "samples", fs.existsSync(path.join(outDir, "samples.json")) ? JSON.parse(fs.readFileSync(path.join(outDir, "samples.json"), "utf8")).length : 0);
