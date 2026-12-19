// r212 (E9 ②): on screen, a 「ready」 for another chapter's file must not clear the stale-release notice; a 「ready」 for the same address clears it.
// Dispatches the same CustomEvent the loader emits ("part1-resource-state") into the running app and reads the notice text after each step.
// Usage: node probe_notice_r212.mjs <url> <outDir> <saveFile>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, saveFile] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
const saveText = fs.readFileSync(saveFile, "utf8");
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, saveText);
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const resume = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await resume.count()) { await resume.click().catch(() => {}); await sleep(1500); }
const notice = () => page.evaluate(() => [...document.querySelectorAll("[data-part1-resource-kind]")].map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()).filter(Boolean));
const emit = (detail) => page.evaluate((d) => window.dispatchEvent(new CustomEvent("part1-resource-state", { detail: d })), detail);
const A = "/runtime-content/part1/chapters/ch03.json", B = "/runtime-content/part1/chapters/ch04.json";
const out = { url, steps: [] };
out.steps.push({ step: "start", notice: await notice() });
await emit({ kind: "content", status: "error", resourceId: A, attempt: 0, maxAttempts: 0, message: `part1_content_sha256_mismatch:${A}` }); await sleep(500);
const raised = await notice(); out.steps.push({ step: "stale error for ch03 raised", notice: raised });
await page.screenshot({ path: path.join(outDir, "notice_1_raised.png") });
await emit({ kind: "content", status: "ready", resourceId: B, attempt: 1, maxAttempts: 3, message: "" }); await sleep(500);
const afterOther = await notice(); out.steps.push({ step: "ready for ch04 (another address)", notice: afterOther });
await emit({ kind: "content", status: "ready", resourceId: A, attempt: 1, maxAttempts: 3, message: "" }); await sleep(500);
const afterSame = await notice(); out.steps.push({ step: "ready for ch03 (same address)", notice: afterSame });
await page.screenshot({ path: path.join(outDir, "notice_2_cleared.png") });
out.pass = raised.length > 0 && JSON.stringify(afterOther) === JSON.stringify(raised) && afterSame.length < raised.length;
fs.writeFileSync(path.join(outDir, "notice.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
