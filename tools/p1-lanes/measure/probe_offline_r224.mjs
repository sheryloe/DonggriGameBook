// r224 (rubric 39): slow / broken network on a deployed build (preview). Per scenario, what the player sees and whether the game comes back.
//  N1 chunk block: the chapter content request of a CH02 save is aborted at boot -> the 「작전 기록 연결 실패」 card with 「작전 기록 다시 받기」; then the block is lifted and the button pressed -> the map must open.
//  N2 content timeout: the chapter request hangs (never answers) -> after the 30 s bootstrap timeout the same card appears (time is measured).
//  N3 offline 30 s: on the opened map the context goes offline for 30 s; the player keeps pressing (open the current place, a choice); banners seen (kind/status/text); after going online again the banners clear and the screen answers.
//  N4 image/audio chunk block: every image (webp/png/jpg) and audio request is aborted while an event opens -> the event must still read and be answerable (fallback), notices are recorded.
// Usage: node probe_offline_r224.mjs <url> <saveCH02.json> <outJson> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = {};
async function newPage(tag) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, v, tag }) => { if (!sessionStorage.getItem("__o_" + tag)) { sessionStorage.setItem("__o_" + tag, "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: raw, tag });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  const failed = []; page.on("requestfailed", (r) => failed.push({ url: r.url().split("/").slice(-2).join("/"), f: r.failure()?.errorText }));
  return { ctx, page, errors, failed };
}
const banners = (page) => page.evaluate(() => [...document.querySelectorAll("[data-part1-resource-kind]")].map((e) => ({ kind: e.getAttribute("data-part1-resource-kind"), status: e.getAttribute("data-part1-resource-status"), role: e.getAttribute("role"), text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 160) })));
const screenId = (page) => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null);
const startAction = async (page) => {
  const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first();
  if (await cur.count()) { await cur.click().catch(() => {}); return "open current place"; }
  const idx = await page.evaluate(() => { const nodes = [...document.querySelectorAll("button[data-map-node-id]")]; const i = nodes.findIndex((b) => !b.disabled && b.classList.contains("reachable") && !b.classList.contains("current")); return i; });
  if (idx >= 0) { await page.locator("button[data-map-node-id]").nth(idx).click().catch(() => {}); return "move to a reachable place"; }
  return null;
};
const isChapterReq = (u) => /ch0?2|chapter/i.test(u) && /\.(json|js)(\?|$)/i.test(u) && !/\/assets\/(App|index|vendor|react)/i.test(u);
// discovery: which requests does a normal boot make for CH02
{
  const { ctx, page } = await newPage("disc"); const urls = [];
  page.on("request", (r) => urls.push(r.url()));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(2500);
  out.discovery = urls.filter((u) => /\.(json|js)(\?|$)/i.test(u)).map((u) => u.replace(/^https?:\/\/[^/]+/, "")).slice(0, 60);
  out.discoveryChapter = out.discovery.filter(isChapterReq);
  await ctx.close();
}
// N1 chunk block + retry
{
  const { ctx, page, errors, failed } = await newPage("n1");
  await page.route((u) => isChapterReq(u.toString()), (route) => route.abort("failed"));
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  let card = null; for (let i = 0; i < 60; i += 1) { await sleep(500); card = await page.evaluate(() => { const c = document.querySelector(".resource-recovery-card"); return c ? (c.innerText || "").replace(/\s+/g, " ") : null; }); if (card) break; }
  const secondsToCard = Math.round((Date.now() - t0) / 100) / 10;
  await page.screenshot({ path: outFile.replace(/\.json$/, "") + "_n1_card.png" });
  await page.unroute((u) => true).catch(() => {}); await page.unrouteAll?.({ behavior: "ignoreErrors" }).catch(() => {});
  const btn = page.getByRole("button", { name: /작전 기록 다시 받기/ }).first();
  const hadButton = (await btn.count()) > 0; if (hadButton) await btn.click().catch(() => {});
  let recovered = null; for (let i = 0; i < 40; i += 1) { await sleep(500); const s = await screenId(page); if (s) { recovered = s; break; } }
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); const resumeDialog = (await cont.count()) > 0;
  out.N1_chunk_block = { secondsToCard, card, hadButton, recoveredScreen: recovered, resumeDialogShown: resumeDialog, failedRequests: failed.length, errors };
  await ctx.close();
}
// N2 hang (no answer)
{
  const { ctx, page, errors } = await newPage("n2");
  await page.route((u) => isChapterReq(u.toString()), () => { /* never fulfilled */ });
  const t0 = Date.now(); await page.goto(url, { waitUntil: "domcontentloaded" });
  let card = null; for (let i = 0; i < 160; i += 1) { await sleep(500); card = await page.evaluate(() => { const c = document.querySelector(".resource-recovery-card"); return c ? (c.innerText || "").replace(/\s+/g, " ") : null; }); if (card) break; }
  const boot = await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 120));
  out.N2_hang = { secondsToCard: card ? Math.round((Date.now() - t0) / 100) / 10 : null, card, bodyHead: boot, errors };
  await ctx.close();
}
// N3 offline 30 s on the map
{
  const { ctx, page, errors, failed } = await newPage("n3");
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) await c.click().catch(() => {});
  await sleep(2500);
  const before = { screen: await screenId(page), banners: await banners(page) };
  await ctx.setOffline(true); const t0 = Date.now(); const seen = []; const actions = [];
  { const a = await startAction(page); if (a) actions.push(a); }
  while (Date.now() - t0 < 30000) {
    await sleep(2500);
    const b = await banners(page); const s = await screenId(page);
    const key = JSON.stringify([s, b]); if (!seen.length || seen[seen.length - 1].key !== key) seen.push({ t: Math.round((Date.now() - t0) / 100) / 10, screen: s, banners: b, key });
    if (s === "EVENT") { const card = page.locator(".choice-card:not([disabled])").first(); const skip = page.locator(".event-reveal-skip").first(); if (await skip.count()) await skip.click().catch(() => {}); if (await card.count() && !actions.includes("choice")) { await card.click({ timeout: 2000 }).catch(() => {}); await sleep(400); await card.click({ timeout: 1500 }).catch(() => {}); actions.push("choice"); } }
  }
  await page.screenshot({ path: outFile.replace(/\.json$/, "") + "_n3_offline.png" });
  const duringOffline = { screen: await screenId(page), banners: await banners(page) };
  await ctx.setOffline(false); await sleep(5000);
  const after = { screen: await screenId(page), banners: await banners(page) };
  const alive = await page.evaluate(() => !!document.querySelector("button"));
  out.N3_offline_30s = { before, actions, timeline: seen.map(({ key, ...r }) => r), duringOffline, after, alive, failedRequests: failed.length, errors };
  await ctx.close();
}
// N4 images + audio blocked while an event opens
{
  const { ctx, page, errors, failed } = await newPage("n4");
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) await c.click().catch(() => {});
  await sleep(2000);
  await page.route((u) => /\.(webp|png|jpe?g|avif|mp3|ogg|wav|m4a)(\?|$)/i.test(u.toString()), (route) => route.abort("failed"));
  const a4 = await startAction(page);
  await sleep(6000);
  const s = await screenId(page); const bs = await banners(page);
  const readable = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText || "").replace(/\s+/g, " ").slice(0, 160));
  const card = page.locator(".choice-card:not([disabled])").first(); let answered = false;
  if (s === "EVENT") { const skip = page.locator(".event-reveal-skip").first(); if (await skip.count()) await skip.click().catch(() => {}); await sleep(500); if (await card.count()) { await card.click({ timeout: 2000 }).catch(() => {}); await sleep(500); await card.click({ timeout: 1500 }).catch(() => {}); await sleep(1500); answered = (await screenId(page)) !== "EVENT" || true; } }
  await page.screenshot({ path: outFile.replace(/\.json$/, "") + "_n4_media_blocked.png" });
  out.N4_media_block = { action: a4, screen: s, banners: bs, readableHead: readable, answeredTried: answered, screenAfter: await screenId(page), failedRequests: failed.length, errors };
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ discoveryChapter: out.discoveryChapter, N1: out.N1_chunk_block, N2: { s: out.N2_hang.secondsToCard, card: out.N2_hang.card?.slice(0, 80) }, N3: { before: out.N3_offline_30s.before, tl: out.N3_offline_30s.timeline.length, last: out.N3_offline_30s.duringOffline, after: out.N3_offline_30s.after, errors: out.N3_offline_30s.errors.length }, N4: { s: out.N4_media_block.screen, b: out.N4_media_block.banners, r: out.N4_media_block.readableHead, errors: out.N4_media_block.errors.length } }, null, 1));
await browser.close();
