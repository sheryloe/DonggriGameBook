// r218: coda fold behaviour — closed on arrival (1 paragraph, no timer), open → paragraph 2 + controls, 「다음 문단」, auto-advance (15s) only while open, pause, close stops the timer, 「후일담·최종 기록 전체 보기」 opens all four, aria-live only for hand steps.
// Usage: node probe_coda_fold_r218.mjs <url> <endingSave.json> <w> <h> <out.json> [auto=true]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import { openPage, sleep } from "./_c16.mjs";
const [url, saveFile, w, h, outFile, auto = "true"] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const settings = { textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: auto === "true", narrationVoice: false };
const { page, errors } = await openPage(browser, url, { w, h, save: saveFile, settings });
for (let i = 0; i < 40; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; await sleep(500); }
await sleep(800);
const st = () => page.evaluate(() => { const c = document.querySelector('[data-testid="part1-ending-coda"]'); const f = c?.querySelector("details.ending-coda-fold"); const body = f?.querySelectorAll(".ending-coda-fold__beats p").length ?? 0; return { open: f?.open ?? null, beatsMain: c ? c.querySelectorAll(":scope > div")[1]?.querySelectorAll("p").length : null, beatsFold: body, summary: f?.querySelector("summary")?.innerText?.trim(), next: !!c?.querySelector("[data-part1-coda-next]"), pause: !!c?.querySelector("[data-part1-coda-pause]"), note: c?.querySelector("[data-part1-coda-auto-off]")?.textContent ?? null, live: (c?.querySelector('[data-testid="part1-ending-coda-announce"]')?.textContent || "").slice(0, 40), camera: c?.querySelector(".ending-coda-frame")?.getAttribute("data-coda-camera-beat"), ng: Math.round((document.querySelector('[data-testid="part1-new-game-from-ending"]')?.getBoundingClientRect().top ?? 0) + scrollY) }; });
const out = { w, h, auto, steps: [] };
await page.evaluate(() => document.querySelector('[data-testid="part1-ending-coda"]')?.scrollIntoView({ block: "center" }));
await sleep(1000); out.steps.push({ at: "arrive", ...(await st()) });
await sleep(17000); out.steps.push({ at: "arrive+17s (closed: must stay 1)", ...(await st()) });
await page.locator("details.ending-coda-fold > summary").first().click(); await sleep(700); out.steps.push({ at: "opened", ...(await st()) });
if (auto === "true") { await sleep(16000); out.steps.push({ at: "opened+16s (auto: +1)", ...(await st()) }); }
const nx = page.locator("[data-part1-coda-next]").first(); if (await nx.count()) { await nx.click(); await sleep(500); out.steps.push({ at: "next pressed", ...(await st()) }); }
await page.locator("details.ending-coda-fold > summary").first().click(); await sleep(600); const closed = await st(); const b0 = closed.beatsFold; await sleep(17000); const closed2 = await st(); out.steps.push({ at: "closed again, +17s", beforeBeats: b0, ...closed2 });
await page.getByRole("button", { name: /후일담.*전체 보기/ }).first().click().catch(() => {}); await sleep(800); out.steps.push({ at: "reveal-all button", ...(await st()) });
out.errors = errors; fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const s of out.steps) console.log(JSON.stringify(s));
await browser.close();
