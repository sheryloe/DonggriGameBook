// r218: 「후일담·최종 기록 전체 보기」 (shown after the final record is kept) opens the coda fold and shows all four paragraphs. Usage: node probe_coda_reveal_r218.mjs <url> <endingSave.json> <w> <h> <out.json>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import { openPage, sleep } from "./_c16.mjs";
const [url, saveFile, w, h, outFile] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const settings = { textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false };
const { page, errors } = await openPage(browser, url, { w, h, save: saveFile, settings });
for (let i = 0; i < 40; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; await sleep(500); }
await sleep(800);
const st = () => page.evaluate(() => { const c = document.querySelector('[data-testid="part1-ending-coda"]'); const f = c?.querySelector("details.ending-coda-fold"); return { open: f?.open ?? null, flag: f?.getAttribute("data-part1-coda-fold"), main: c?.querySelectorAll(":scope > div")[1]?.querySelectorAll("p").length, fold: f?.querySelectorAll(".ending-coda-fold__beats p").length ?? 0, nextBtn: !!c?.querySelector("[data-part1-coda-next]"), viewBtn: !!document.querySelector("[data-part1-final-record-view]") }; });
const out = { w, h, steps: [{ at: "arrive", ...(await st()) }] };
const adv = page.locator(".result-cta-row button.primary-action:not([data-testid])").first();
out.advanceFound = await adv.count();
if (out.advanceFound) { await adv.click(); await sleep(1500); }
out.steps.push({ at: "advanced", ...(await st()) });
const view = page.locator("[data-part1-final-record-view]").first();
if (await view.count()) { await view.click(); await sleep(1500); }
out.steps.push({ at: "reveal-all pressed", ...(await st()) });
out.errors = errors; fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await browser.close();
