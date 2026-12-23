// r222 (rubric 42): an old-revision save with an unknown chapter-owned flag and an unknown event id. Opening it must (1) drop both, (2) keep flags set in another chapter's JSON (e.g. ch01_exit_readback_salvage lives in ch02.json) and flags without a chapter prefix, (3) say so once, (4) carry the new revision.
// Usage: node probe_revision_r222.mjs <url> <saveFile> <outJson>   (DEV or preview: reads the persisted save back from localStorage, no store hook needed)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outJson] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = raw.state ?? raw;
st.contentRevision = process.env.REV ?? "p1-old-r221-revision";
st.flags = { ...st.flags, ch03_removed_flag_x: true, ch03_removed_flag_y: false, ch05_never_existed_flag: true, part1_custom_engine_flag: true };
st.completedEvents = [...(st.completedEvents ?? []), "EV_CH03_REMOVED_EVENT_X"];
const known = Object.keys(st.flags).filter((n) => !/removed|never_existed|custom/u.test(n));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(raw) });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(3000);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
await sleep(1500);
const after = await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k) || "{}"); const x = s.state ?? s; return { contentRevision: x.contentRevision, flags: Object.keys(x.flags ?? {}), completed: (x.completedEvents ?? []).filter((e) => /REMOVED/.test(e)), log: (x.survivalLog ?? []).filter((l) => /새 버전/.test(String(l))), bodyNotice: (document.body.innerText.match(/새 버전으로 열면서[^\n]*/) ?? [null])[0] }; }, KEY);
const result = { before: { revision: st.contentRevision, injectedFlags: ["ch03_removed_flag_x", "ch03_removed_flag_y", "ch05_never_existed_flag", "part1_custom_engine_flag"], injectedEvent: "EV_CH03_REMOVED_EVENT_X", knownFlagsKept: known.length }, after, droppedUnknownFlags: !after.flags.includes("ch03_removed_flag_x") && !after.flags.includes("ch03_removed_flag_y"), droppedOtherChapterUnknown: !after.flags.includes("ch05_never_existed_flag"), keptEngineFlag: after.flags.includes("part1_custom_engine_flag"), keptKnownFlags: known.every((n) => after.flags.includes(n)), droppedEvent: after.completed.length === 0 };
console.log(JSON.stringify(result));
fs.writeFileSync(outJson, JSON.stringify(result, null, 1));
await page.screenshot({ path: outJson.replace(/\.json$/, ".png") });
await browser.close();
