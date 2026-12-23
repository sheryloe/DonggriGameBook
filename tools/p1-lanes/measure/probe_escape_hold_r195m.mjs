// r195m row 47 (탈출 보류/재클릭): 로그 문장에만 있는 규칙이 있는지 정적+DOM 으로 대조한다. 앱 소스를 고치지 않는다.
// DEV 서버(전역 window.__part1Store / __part1EventRunner)가 필요하다. 시나리오마다 새 브라우저 컨텍스트(저장 격리).
//   X: 출구 바로 앞 노드에서 출구를 누른다(탈출 보류 로그 L167 경로) → 지속 표면(도움말·칩·버튼 라벨·다음 행동) + 알림 + 로그 꼬리 → 재클릭(손실 탈출 or 남은 사건)
//   T: 이동 목표가 걸린 채 목표가 아닌 이웃 노드를 누른다(L140 경로) → 알림/로그 → 같은 노드 재클릭(L144 경로)
// Usage: node probe_escape_hold_r195m.mjs <baseUrl> <outJson> [width=375]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [base, outFile = "escape_hold_r195m.json", width = "375"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const results = [];

const SNAP = () => {
  const t = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : null);
  const s = window.__part1Store.getState();
  const open = document.querySelector("[data-map-open-current]");
  return {
    screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? s.currentScreenId,
    currentNode: s.currentNodeId,
    help: t(document.querySelector("#map-route-help")),
    nextTitle: t(document.querySelector(".map-primary-action strong")),
    nextDetail: t(document.querySelector("[data-map-next-detail]")),
    exitChip: document.querySelector("[data-exit-state]") ? { state: document.querySelector("[data-exit-state]").getAttribute("data-exit-state"), text: t(document.querySelector("[data-exit-state]")) } : null,
    openBtn: open ? { text: t(open), disabled: open.disabled, state: open.getAttribute("data-map-open-current-state"), title: open.getAttribute("title"), cls: open.className } : null,
    travelChip: t(document.querySelector("[data-travel-objective]")),
    deferBtn: t(document.querySelector("[data-testid='defer-optional-travel']")),
    notice: t(document.querySelector("[data-map-action-notice]")),
    nodeStates: [...document.querySelectorAll(".map-node-state")].map(t),
    chipTitles: [...document.querySelectorAll(".map-primary-action-chips [title]")].map((e) => ({ text: t(e), title: e.getAttribute("title") })),
    lockedRows: [...document.querySelectorAll(".map-locked-key-row")].map(t),
    log: s.survivalLog.slice(-4),
  };
};

async function fresh(chapterId) {
  const ctx = await browser.newContext({ viewport: { width: Number(width), height: 812 } });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__part1Store && window.__part1EventRunner, null, { timeout: 30000 });
  await page.evaluate(async (ch) => {
    await window.__part1EventRunner.enterChapter(ch);
    const st = window.__part1Store.getState();
    st.setScreen("CHAPTER_MAP");
  }, chapterId);
  await page.waitForSelector(".map-canvas .map-node", { timeout: 30000 });
  return { ctx, page };
}

const chapterInfo = {};
{
  const { ctx, page } = await fresh("CH01");
  await ctx.close();
}
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const { ctx, page } = await fresh(ch);
  const info = await page.evaluate((chapterId) => {
    const c = window.__part1Store.getState();
    // 챕터 데이터는 content loader 가 들고 있다: 지도에 그려진 노드 버튼과 DEV 전역에서 읽는다.
    return { entry: document.querySelector("[data-map-auto-focus-node]")?.getAttribute("data-map-auto-focus-node") ?? null, nodes: [...document.querySelectorAll("[data-map-node-id]")].map((n) => n.dataset.mapNodeId), chapterId };
  }, ch);
  chapterInfo[ch] = info;
  await ctx.close();
}
// 챕터 JSON(읽기 전용)에서 시나리오 대상을 고른다.
const chapters = {};
for (const ch of Object.keys(chapterInfo)) chapters[ch] = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${ch.toLowerCase()}.json`, "utf8"));

for (const ch of Object.keys(chapters)) {
  const chap = chapters[ch];
  const nodes = new Map(chap.nodes.map((n) => [n.node_id, n]));
  // ---- X: 출구 상태 3가지 (탈출 보류-사건 남음 / 탈출 보류-사건 없음 / 정산 가능) ----
  const isKey = (e) => ["boss", "extraction"].includes(String(e.event_type ?? "").toLowerCase()) || Number(e.priority ?? 0) >= 70;
  for (const exitId of chap.exit_node_ids ?? []) {
    const pred = chap.nodes.find((n) => n.connections.some((c) => c.to === exitId));
    const atExit = chap.events.filter((e) => e.node_id === exitId);
    const nonKey = atExit.filter((e) => !isKey(e)).map((e) => e.event_id);
    const key = atExit.filter(isKey).map((e) => e.event_id);
    const variants = [
      { name: "X1-held-with-open-events", complete: [], arrive: false },
      { name: "X2-held-nothing-else-to-open", complete: nonKey, arrive: true },
      { name: "X3-settled-key-events-done", complete: [...nonKey, ...key], arrive: false },
    ];
    for (const v of variants) {
      const { ctx, page } = await fresh(ch);
      const row = { chapter: ch, scenario: v.name, exit: exitId, from: pred?.node_id ?? null, nonKeyEvents: nonKey, keyEvents: key, steps: [] };
      await page.evaluate(({ ids, exitId, predId, arrive }) => {
        const s = window.__part1Store.getState();
        for (const id of ids) s.completeEvent(id);
        if (arrive && predId) { s.setNode(predId); s.markNodeVisited(predId); } else { s.setNode(exitId); s.markNodeVisited(exitId); }
      }, { ids: v.complete, exitId, predId: pred?.node_id, arrive: v.arrive });
      await sleep(500);
      row.steps.push({ step: "before", ...(await page.evaluate(SNAP)) });
      if (v.arrive) {
        // 지도 카드를 누른다. 카드가 잠겨 있으면(연결 조건) eventRunner.enterNode 를 직접 부른다(같은 코드 경로, 카드만 우회).
        const card = page.locator(`[data-map-node-id="${exitId}"]`);
        row.arriveVia = (await card.count()) && (await card.isEnabled()) ? "card-click" : "runner.enterNode";
        if (row.arriveVia === "card-click") await card.click({ force: true });
        else await page.evaluate((id) => window.__part1EventRunner.enterNode(id), exitId);
        await sleep(900);
        row.steps.push({ step: "after-arrival-at-exit", ...(await page.evaluate(SNAP)) });
      }
      const open = page.locator("[data-map-open-current]");
      if ((await open.count()) && (await open.isEnabled())) {
        await open.click(); await sleep(900);
        row.steps.push({ step: "after-open-current-press", ...(await page.evaluate(SNAP)) });
      }
      results.push(row);
      await ctx.close();
    }
  }
  // ---- T: 이동 목표가 걸린 채 경유 노드를 누른다 ----
  const entry = chap.entry_node_id;
  const entryNode = nodes.get(entry);
  const targetEvent = chap.events.find((e) => e.node_id && e.node_id !== entry && !(entryNode.connections ?? []).some((c) => c.to === e.node_id) && (e.priority ?? 0) >= 40) ?? chap.events.find((e) => e.node_id && e.node_id !== entry && !(entryNode.connections ?? []).some((c) => c.to === e.node_id));
  const detour = (entryNode.connections ?? []).find((c) => c.to !== targetEvent?.node_id && !(c.requires?.length));
  if (targetEvent && detour) {
    const { ctx, page } = await fresh(ch);
    const row = { chapter: ch, scenario: "T-travel-detour", entry, target: targetEvent.node_id, targetEvent: targetEvent.event_id, detour: detour.to, steps: [] };
    await page.evaluate(({ chapterId, eventId, targetNodeId, entryId }) => { const s = window.__part1Store.getState(); s.setNode(entryId); s.markNodeVisited(entryId); s.setPendingTravel({ chapterId, eventId, targetNodeId, sourceEventId: null }); }, { chapterId: ch, eventId: targetEvent.event_id, targetNodeId: targetEvent.node_id, entryId: entry });
    await sleep(400);
    row.steps.push({ step: "travel-pending-at-entry", ...(await page.evaluate(SNAP)) });
    const card = page.locator(`[data-map-node-id="${detour.to}"]`);
    if ((await card.count()) && (await card.isEnabled())) {
      await card.click({ force: true }); await sleep(900);
      row.steps.push({ step: "after-click-detour-node", ...(await page.evaluate(SNAP)) });
      const open = page.locator("[data-map-open-current]");
      if ((await open.count()) && (await open.isEnabled()) && row.steps.at(-1).screen === "CHAPTER_MAP") {
        await open.click(); await sleep(900);
        row.steps.push({ step: "after-reclick-detour-node", ...(await page.evaluate(SNAP)) });
      }
    }
    results.push(row);
    await ctx.close();
  }
}
// ---- D: 선택(비핵심) 이동 목표가 걸린 채 다른 길을 누르면 자동 보류(L616) ----
for (const ch of Object.keys(chapters)) {
  const chap = chapters[ch];
  const entry = chap.entry_node_id; const entryNode = chap.nodes.find((n) => n.node_id === entry);
  const mainIds = new Set((chap.quest_tracks ?? []).filter((q) => q.kind === "main").flatMap((q) => [q.entry_event_id, q.completion_event_id].filter(Boolean)));
  const optional = chap.events.find((e) => e.node_id && e.node_id !== entry && Number(e.priority ?? 0) < 70 && !["boss", "extraction"].includes(String(e.event_type ?? "").toLowerCase()) && !mainIds.has(e.event_id) && e.event_type !== "outcome");
  if (!optional) { results.push({ chapter: ch, scenario: "D-implicit-defer", note: "선택 목표 후보 없음", steps: [] }); continue; }
  let done = false;
  for (const conn of (entryNode.connections ?? []).filter((c) => c.to !== optional.node_id && !(c.requires?.length))) {
    const { ctx, page } = await fresh(ch);
    const row = { chapter: ch, scenario: "D-implicit-defer", entry, target: optional.node_id, targetEvent: optional.event_id, detour: conn.to, steps: [] };
    await page.evaluate(({ chapterId, eventId, targetNodeId, entryId }) => { const s = window.__part1Store.getState(); s.setNode(entryId); s.markNodeVisited(entryId); s.setPendingTravel({ chapterId, eventId, targetNodeId, sourceEventId: null }); }, { chapterId: ch, eventId: optional.event_id, targetNodeId: optional.node_id, entryId: entry });
    await sleep(400);
    row.steps.push({ step: "optional-target-pending", ...(await page.evaluate(SNAP)) });
    const card = page.locator(`[data-map-node-id="${conn.to}"]`);
    if ((await card.count()) && (await card.isEnabled())) {
      await card.click({ force: true }); await sleep(900);
      row.steps.push({ step: "after-click-other-road", ...(await page.evaluate(SNAP)) });
      row.deferLogged = (await page.evaluate(() => window.__part1Store.getState().survivalLog)).some((l) => l.startsWith("선택 탐색 보류"));
    }
    results.push(row); await ctx.close();
    if (row.deferLogged) { done = true; break; }
  }
}
fs.writeFileSync(outFile, JSON.stringify({ width: Number(width), base, results }, null, 1));
for (const r of results) {
  console.log(`\n## ${r.chapter} ${r.scenario} ${JSON.stringify({ exit: r.exit, from: r.from, entry: r.entry, target: r.target, detour: r.detour, arriveVia: r.arriveVia })}`);
  for (const s of r.steps) console.log(`  [${s.step}] screen=${s.screen} node=${s.currentNode} open="${s.openBtn?.text}"(${s.openBtn?.state}) exitChip=${s.exitChip?.text ?? "-"} notice=${s.notice ?? "-"} next="${s.nextTitle}" log=${JSON.stringify(s.log.slice(-2))}`);
}
await browser.close();
