// Row 98 (r185): while the cinematic prologue plays (ready -> playing, one sample a second -> mission card), the early audio shell (설정·오디오) is visible and covers no text or button of the sequence.
//   node probe_prologue_shell.mjs <base_url> <width> <height> [<width> <height> ...]
// For each state sample: the shell's toggle box, its share of the viewport, and every visible text node / button of the prologue it overlaps (by more than 1px each way).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [base, ...dims] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SAMPLE = () => {
  const shell = document.querySelector(".audio-mixer-shell--early");
  const toggles = [...(shell?.querySelectorAll(".audio-mixer-toggle") ?? [])].filter((e) => e.getBoundingClientRect().width > 0);
  if (!toggles.length) return { state: document.querySelector("[data-prologue-state]")?.getAttribute("data-prologue-state"), toggles: 0 };
  const tb = toggles.map((e) => e.getBoundingClientRect());
  const box = { l: Math.min(...tb.map((r) => r.left)), t: Math.min(...tb.map((r) => r.top)), r: Math.max(...tb.map((r) => r.right)), b: Math.max(...tb.map((r) => r.bottom)) };
  const hits = [];
  const walker = document.createTreeWalker(document.querySelector(".prologue-screen"), NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const el = n.parentElement; const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) < 0.05 || el.closest("[aria-hidden='true']")) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    for (const q of range.getClientRects()) {
      if (q.width <= 0 || q.height <= 0) continue;
      if (Math.min(box.r, q.right) - Math.max(box.l, q.left) > 1 && Math.min(box.b, q.bottom) - Math.max(box.t, q.top) > 1) hits.push(t.slice(0, 16));
    }
  }
  // The full-screen tap-to-advance surface lies under the shell by design; the check is that the toggles are the topmost element at their centres.
  let covered = 0;
  for (const e of toggles) { const q = e.getBoundingClientRect(); const top = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); if (!(top === e || e.contains(top))) covered++; }
  for (const e of document.querySelectorAll(".prologue-screen button, .prologue-screen a")) {
    if (e.className.includes("advance-surface")) continue;
    const q = e.getBoundingClientRect(); if (q.width <= 0) continue;
    if (Math.min(box.r, q.right) - Math.max(box.l, q.left) > 1 && Math.min(box.b, q.bottom) - Math.max(box.t, q.top) > 1) hits.push("[" + (e.className.split(" ")[0] || e.tagName) + "]");
  }
  const vw = innerWidth, vh = innerHeight;
  return { state: document.querySelector("[data-prologue-state]").getAttribute("data-prologue-state"), toggles: toggles.length, box: [Math.round(box.l), Math.round(box.t), Math.round(box.r), Math.round(box.b)], share: +(((box.r - box.l) * (box.b - box.t)) / (vw * vh) * 100).toFixed(2), inView: box.l >= 0 && box.t >= 0 && box.r <= vw && box.b <= vh, covered, hits: [...new Set(hits)] };
};
for (let i = 0; i < dims.length; i += 2) {
  const w = Number(dims[i]), h = Number(dims[i + 1]);
  const b = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => { localStorage.setItem("donggri-part1-onboarding-v1", "seen"); });
  const p = await ctx.newPage();
  await p.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const rows = [{ t: "ready", ...(await p.evaluate(SAMPLE)) }];
  await p.getByRole("button", { name: /기록 재생/ }).first().click();
  for (let s = 1; s <= 24; s++) { await sleep(1000); const r = await p.evaluate(SAMPLE); rows.push({ t: s, ...r }); if (r.state === "mission") break; }
  if (!rows.some((r) => r.state === "mission")) { const sk = p.getByRole("button", { name: /건너뛰기/ }).first(); if (await sk.count()) { await sk.click(); await sleep(1500); rows.push({ t: "mission", ...(await p.evaluate(SAMPLE)) }); } }
  const states = [...new Set(rows.map((r) => r.state))];
  const bad = rows.filter((r) => r.toggles === 0 || (r.hits && r.hits.length) || r.inView === false || r.covered > 0);
  console.log(JSON.stringify({ w, h, samples: rows.length, states, hidden: rows.filter((r) => r.toggles === 0).length, overlapSamples: rows.filter((r) => r.hits?.length).length, notInView: rows.filter((r) => r.inView === false).length, toggleCovered: rows.filter((r) => r.covered > 0).length, maxShare: Math.max(...rows.map((r) => r.share ?? 0)), box: rows.find((r) => r.state === "playing")?.box, bad: bad.slice(0, 6) }));
  await p.screenshot({ path: `F:/temp/r185/prologue_shell_${w}x${h}.png` });
  await b.close();
}
