// r193 defect 4a: 1280 SAFEHOUSE (CH02, node NR-05) 「기한 의뢰」 wide button 「선착장의 거래」 scrolled 1024px in a 1010px box. Reports every leaf element whose scrollWidth exceeds its box (driver_r188 rule) and, for the
// button, the pseudo-elements that stick out. DEV hooks needed.
//   node probe_safehouse_clip_r193.mjs <baseUrl> <save_CH02.json> <width> [nodeId]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url = "http://127.0.0.1:5181/", savePath, widthArg = "1280", nodeId = "NR-05"] = process.argv.slice(2);
const w = Number(widthArg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = fs.readFileSync(savePath, "utf8");
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 800 } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" });
const resume = page.getByRole("button", { name: /작전 계속/ }).first();
if (await resume.count()) { await resume.click(); await sleep(2500); }
await page.evaluate(({ nodeId }) => { const st = window.__part1Store; st.setState({ currentChapterId: "CH02", currentNodeId: nodeId }); st.getState().setScreen("SAFEHOUSE"); }, { nodeId });
await sleep(2500);
const res = await page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const key = (el) => (el.className && el.className.toString ? el.className.toString().split(" ").slice(0, 3).join(".") : el.tagName) + "|" + (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 36);
  const clipped = [];
  for (const el of document.querySelectorAll("*")) {
    if (!el.children.length && el.textContent && el.textContent.trim()) {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden" || el.classList.contains("sr-only") || el.clientWidth <= 2) continue;
      if (el.scrollWidth > el.clientWidth + 1 && (s.textOverflow === "ellipsis" || s.overflow === "hidden" || s.overflowX === "hidden")) clipped.push({ k: key(el), sw: el.scrollWidth, cw: el.clientWidth, ov: s.overflow, pos: s.position });
    }
  }
  const pseudo = [];
  for (const b of document.querySelectorAll(".safehouse-deadline-action > button, .primary-action")) {
    for (const p of ["::before", "::after"]) { const cs = getComputedStyle(b, p); if (cs.content !== "none" && cs.content !== "normal") pseudo.push({ b: key(b), p, content: cs.content, pos: cs.position, left: cs.left, right: cs.right, w: cs.width, tr: cs.transform, anim: cs.animationName }); }
  }
  const btn = document.querySelector(".safehouse-deadline-action > button");
  const bs = btn && getComputedStyle(btn);
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), clipped, btn: btn && { t: btn.innerText, sw: btn.scrollWidth, cw: btn.clientWidth, ov: bs.overflow, pos: bs.position, cls: btn.className }, pseudo: pseudo.slice(0, 12) };
});
console.log(JSON.stringify(res, null, 1));
// mouse over the wide button: the hover sweep (::before left -100% -> 100%, 0.5s) is what the driver caught mid-transition
const target = page.locator(".safehouse-deadline-action > button").first();
if (await target.count()) {
  await target.hover();
  const samples = [];
  for (const ms of [60, 120, 200, 300, 450, 700]) {
    await sleep(ms === 60 ? 60 : 60);
    samples.push(await page.evaluate(() => { const b = document.querySelector(".safehouse-deadline-action > button"); return { sw: b.scrollWidth, cw: b.clientWidth, docSW: document.documentElement.scrollWidth }; }));
  }
  console.log("hover samples", JSON.stringify(samples));
}
await browser.close();
