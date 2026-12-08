// Row 58 probe: does a .glitch-text ghost (::before/::after = attr(data-text)) cover any text that is not its own?
// Mounts the exact markup of the glitch labels from the screens into the live page (deployed CSS), waits for the
// 2-iteration animation to end, then (1) measures the ghost line boxes with a clone that copies the pseudo's box and
// intersects them with every other text rect, (2) pixel-diffs a screenshot with and without the pseudo elements.
// Usage: node probe_glitch_overlap.mjs <url> <outDir>
import { chromium } from "playwright";
import fs from "node:fs";
const [url, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const CASES = [
  ["deadline-eyebrow", `<section class="screen-container"><p class="eyebrow glitch-text" data-text="기한 실패 수신">기한 실패 수신 / 제3장 / 유리정원 구조 대기</p><h1>빈 의자</h1><p>상층 대기실에는 체온만 흐릿하게 남았다.</p></section>`],
  ["failure-eyebrow+h1", `<section class="screen-container"><p class="eyebrow glitch-text" data-text="생존 기록 손실">생존 기록 손실 / 제3장</p><h1 class="glitch-text" data-text="감염이 판단을 덮었다">감염이 판단을 덮었다</h1><p>다시 시작할 지점을 고른다.</p></section>`],
  ["notfound", `<section class="screen-container"><p class="eyebrow glitch-text" data-text="오류 코드: 404">오류 코드: 404</p><h1 class="glitch-text" data-text="구역을 찾을 수 없습니다" style="font-family:var(--heading-font);font-size:3rem;color:var(--primary-color)">구역을 찾을 수 없습니다</h1></section>`],
  ["battle-placeholder", `<section class="screen-container"><div class="battle-placeholder glitch-text" data-text="시각 자료 연결 실패">시각 자료 연결 실패</div><p>위협 기록 / 제3장</p></section>`],
  ["briefing-loading", `<section class="screen-container"><p class="muted-copy glitch-text" data-text="작전 기록을 불러오는 중입니다.">작전 기록을 불러오는 중입니다.</p><p>다음 줄</p></section>`],
];
const browser = await chromium.launch();
const rows = [];
for (const w of [375, 1280]) {
  const page = await browser.newPage({ viewport: { width: w, height: 812 } });
  await page.goto(url, { waitUntil: "networkidle" });
  for (const [name, html] of CASES) {
    await page.evaluate((h) => { document.body.innerHTML = `<div id="probe-root" style="padding:16px;background:#0b0d10">${h}</div>`; document.getElementById("probe-root").querySelectorAll(".glitch-text").forEach((el) => { el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }); }, html);
    await page.waitForTimeout(1500);
    const geo = await page.evaluate(() => {
      const root = document.getElementById("probe-root");
      const lineRects = (node) => { const r = document.createRange(); r.selectNodeContents(node); return [...r.getClientRects()].filter((x) => x.width > 0 && x.height > 0).map((x) => ({ x: x.left, y: x.top, w: x.width, h: x.height })); };
      const out = [];
      for (const el of root.querySelectorAll(".glitch-text")) {
        const cs = getComputedStyle(el, "::before"); const ca = getComputedStyle(el, "::after");
        const box = el.getBoundingClientRect();
        const ghost = document.createElement("span"); ghost.textContent = el.dataset.text;
        Object.assign(ghost.style, { position: "absolute", left: box.left + "px", top: box.top + scrollY + "px", width: box.width + "px", font: getComputedStyle(el).font, letterSpacing: getComputedStyle(el).letterSpacing, lineHeight: getComputedStyle(el).lineHeight, display: "block", visibility: "hidden", whiteSpace: getComputedStyle(el).whiteSpace, wordBreak: getComputedStyle(el).wordBreak, textTransform: getComputedStyle(el).textTransform });
        document.body.appendChild(ghost);
        const g = lineRects(ghost.firstChild); ghost.remove();
        const own = lineRects(el.firstChild);
        let other = 0; let ownCover = 0;
        const others = [...root.querySelectorAll("*")].filter((n) => n !== el && !n.contains(el) && !el.contains(n)).flatMap((n) => [...n.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim()).flatMap(lineRects));
        const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
        for (const a of g) { for (const b of others) other += inter(a, b); for (const b of own) ownCover += inter(a, b); }
        const ghostArea = g.reduce((s, a) => s + a.w * a.h, 0);
        out.push({ text: el.dataset.text, ghostLines: g.length, ownLines: own.length, ghostArea: Math.round(ghostArea), overlapOtherPx2: Math.round(other), ghostOutsideOwnPx2: Math.round(ghostArea - ownCover), beforeTransform: cs.transform, afterTransform: ca.transform, beforeOpacity: cs.opacity, beforeContent: cs.content.slice(0, 30) });
      }
      return out;
    });
    const a = await page.screenshot({ fullPage: false });
    await page.addStyleTag({ content: ".glitch-text::before,.glitch-text::after{display:none!important}" });
    await page.waitForTimeout(100);
    const b = await page.screenshot({ fullPage: false });
    fs.writeFileSync(`${outDir}/${w}_${name}_on.png`, a); fs.writeFileSync(`${outDir}/${w}_${name}_off.png`, b);
    rows.push({ w, name, geo });
    console.log(w, name, JSON.stringify(geo.map((x) => ({ t: x.text, other: x.overlapOtherPx2, outside: x.ghostOutsideOwnPx2, tr: x.beforeTransform }))));
  }
  await page.close();
}
await browser.close();
fs.writeFileSync(`${outDir}/glitch_overlap.json`, JSON.stringify(rows, null, 1));
