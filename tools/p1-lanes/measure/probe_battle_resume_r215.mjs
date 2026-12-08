// r215 (gap #3): resume in the middle of a fight. Opens a combat event that carries an on-enter stat effect, presses one card, reloads the page, resumes,
// and records what the record holds (stats, inventory, screen, event) at each step; then opens the event again from the map and records whether the on-enter effect was applied a second time.
// Usage: node probe_battle_resume_r215.mjs <url> <saveFile> <outDir> <tag> <eventId> [w=375] [h=812]
// Needs a DEV server (window.__part1Store / window.__part1EventRunner).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, eventId, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "-1"); } }, JSON.stringify(raw));
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
const snap = (label) => page.evaluate((label) => {
  const st = window.__part1Store.getState();
  const inv = Object.fromEntries((st.inventory ?? []).map((i) => [i.item_id, i.quantity]));
  return { label, screen: st.currentScreenId, eventId: st.currentEventId, nodeId: st.currentNodeId, injury: st.stats.injury, infection: st.stats.infection, contamination: st.stats.contamination, noise: st.stats.noise, stamina: st.stats.stamina, elapsedHours: st.elapsedHours, completed: st.completedEvents.length, battle: st.battleState ? { threat: st.battleState.threatPressure, max: st.battleState.maxThreatPressure, logLines: st.battleState.log.length } : null, inventory: inv };
}, label);
const steps = [];
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(900);
// a chapter-start save opens on the briefing: enter, then play to the first map
for (let i = 0; i < 8; i += 1) { const s = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")); if (s === "CHAPTER_MAP") break; await page.locator("button.primary-action:not([disabled])").first().click().catch(() => {}); await sleep(800); }
steps.push(await snap("map_before"));
await page.evaluate(([id, node]) => { if (node) window.__part1Store.setState({ currentNodeId: node }); window.__part1EventRunner.triggerEvent(id); }, [eventId, process.env.NODE_ID ?? null]); await sleep(1500);
steps.push(await snap("battle_opened"));
const card = page.locator(".bp-card:not([disabled])").first(); if (await card.count()) { await card.click().catch(() => {}); await sleep(1800); }
steps.push(await snap("after_one_card"));
await page.screenshot({ path: path.join(outDir, `resume_${tag}_1_mid_battle.png`) });
// reload in the middle of the fight
await page.reload({ waitUntil: "networkidle" }); await sleep(1500);
steps.push(await snap("reloaded_gate"));
await page.screenshot({ path: path.join(outDir, `resume_${tag}_2_gate.png`) });
const d2 = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d2.count()) await d2.click().catch(() => {});
await sleep(1500);
steps.push(await snap("resumed"));
await page.screenshot({ path: path.join(outDir, `resume_${tag}_3_resumed.png`) });
// what the player is offered now
const offered = await page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), notice: [...document.querySelectorAll("[data-part1-battle-resume-note],[role=note],[role=status]")].map((e) => (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 160)).filter(Boolean).slice(0, 6), buttons: [...document.querySelectorAll("button:not([disabled])")].map((b) => (b.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40)).filter(Boolean).slice(0, 14) }));
const openCurrent = page.locator('button[data-map-open-current="true"]:not([disabled])').first();
const nodeCurrent = page.locator('button[data-map-node-id].current:not([disabled]), button[data-map-node-id][aria-current="true"]:not([disabled])').first();
const primary = page.locator("button.primary-action:not([disabled])").first();
const tried = [];
for (const [name, loc] of [["open-current", openCurrent], ["node-current", nodeCurrent], ["primary", primary]]) {
  if (!(await loc.count())) { tried.push(name + ":none"); continue; }
  tried.push(name + ":" + ((await loc.innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 40));
  await loc.click().catch(() => {}); await sleep(1800);
  const scr = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  if (scr !== "CHAPTER_MAP") break;
}
offered.tried = tried;
steps.push(await snap("reopened"));
await page.screenshot({ path: path.join(outDir, `resume_${tag}_4_reopened.png`) });
const note = await page.evaluate(() => [...document.querySelectorAll("[data-part1-battle-resume-note]")].map((e) => (e.innerText || "").trim()));
offered.mapText = await page.evaluate(() => (document.querySelector('.map-screen')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400));
const res = { tag, eventId, steps, offered, resumeNote: note, errors };
fs.writeFileSync(path.join(outDir, `resume_${tag}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(steps.map((s) => ({ l: s.label, scr: s.screen, ev: s.eventId, noise: s.noise, cont: s.contamination, inj: s.injury, sta: s.stamina, battle: s.battle })), null, 0), JSON.stringify(offered).slice(0, 400));
await browser.close();
