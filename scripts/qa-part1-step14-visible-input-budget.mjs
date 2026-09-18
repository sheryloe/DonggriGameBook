import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = "http://127.0.0.1:5192/";
const outputPath = path.join("output", "part1-step14-visible-input-budget", "latest.json");
const errorPath = path.join("output", "part1-step14-visible-input-budget", "error.json");
const checkpointPath = path.join("output", "part1-step14-visible-input-budget", "checkpoint-pressure74-rest60-oneclick-v2.json");
const strategies = ["first", "middle", "last", "first", "middle", "last", "first", "last"];
const routeSeeds = [324508639, 610839776, 1592639710, 2135587861, 270544960, 1432778632, 253635900, 1264216440];
const requestedRuns = Number(process.argv.find((arg) => arg.startsWith("--runs="))?.split("=")[1] ?? strategies.length);
const viewports = [[360, 800], [390, 844], [430, 932], [1440, 900]];
const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
const resume = process.argv.includes("--resume");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const chapters = {};
for (const chapterId of chapterIds) chapters[chapterId] = JSON.parse(await fs.readFile(`private/content/data/chapters/${chapterId.toLowerCase()}.json`, "utf8"));
const eventById = new Map(Object.values(chapters).flatMap((chapter) => chapter.events).map((event) => [event.event_id, event]));
const continuationMemo = new Map();
function continuationCost(eventId, seen = new Set()) {
  if (!eventId || eventId.startsWith("END_") || seen.has(eventId)) return 0;
  if (continuationMemo.has(eventId)) return continuationMemo.get(eventId);
  const event = eventById.get(eventId);
  if (!event) return 0;
  continuationMemo.set(eventId, 0);
  const nextSeen = new Set(seen).add(eventId);
  const cost = !event.choices?.length
    ? (event.combat ? 3 : 0) + continuationCost(event.next_event_id, nextSeen)
    : 1 + Math.min(...event.choices.map((choice) => (event.combat && choice.resolution_mode !== "bypass" ? 3 : 0) + continuationCost(choice.next_event_id ?? event.next_event_id, nextSeen)));
  continuationMemo.set(eventId, cost);
  return cost;
}
const nodeTargets = {
  CH01: ["YD-01", "YD-05", "YD-07", "YD-06", "YD-08"],
  CH02: ["NR-01", "NR-04", "NR-05", "NR-06", "NR-07"],
  CH03: ["JS-01", "JS-05", "JS-06", "JS-08"],
  CH04: ["MJ-01", "MJ-03", "MJ-04", "MJ-05", "MJ-06", "MJ-07"],
  CH05: ["PG-01", "PG-05", "PG-06", "PG-07"],
};
const requiredProbeLimits = new Map();
const routeChoices = {};
process.on("uncaughtException", async (error) => {
  await fs.mkdir(path.dirname(errorPath), { recursive: true });
  await fs.writeFile(errorPath, `${JSON.stringify({ message: String(error), stack: error?.stack ?? null }, null, 2)}\n`, "utf8");
  process.exit(1);
});
process.on("unhandledRejection", async (error) => {
  await fs.mkdir(path.dirname(errorPath), { recursive: true });
  await fs.writeFile(errorPath, `${JSON.stringify({ message: String(error), stack: error?.stack ?? null }, null, 2)}\n`, "utf8");
  process.exit(1);
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * fraction) - 1];
const median = (values) => percentile(values, 0.5);

async function ready() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { if ((await fetch(baseUrl)).ok) return; } catch {}
    await wait(100);
  }
  throw new Error("step14_input_server_not_ready");
}

function nodeIdFromButtonText(chapter, text) {
  const normalized = text.replace(/은신처|이동 .*$/gmu, "").trim();
  return chapter.nodes.find((node) => normalized.startsWith(node.name))?.node_id ?? null;
}

function distanceToTarget(chapter, start, target) {
  const queue = [[start, 0]];
  const seen = new Set([start]);
  while (queue.length) {
    const [nodeId, distance] = queue.shift();
    if (nodeId === target) return distance;
    const node = chapter.nodes.find((candidate) => candidate.node_id === nodeId);
    for (const connection of node?.connections ?? []) {
      if (seen.has(connection.to)) continue;
      seen.add(connection.to);
      queue.push([connection.to, distance + 1]);
    }
  }
  return 999;
}

async function clickCounted(locator, row, kind) {
  const isDesktopMapInput = Number(String(row.viewport).split("x")[0]) >= 500
    && (kind.startsWith("map_") || kind === "optional_travel_defer_move");
  if (isDesktopMapInput) {
    await locator.evaluate((element) => element.scrollIntoView({ block: "center", inline: "center" }));
    await locator.focus();
    await locator.page().waitForTimeout(20);
  }
  if (kind === "map_move" && isDesktopMapInput) {
    row.last_map_hit_test = await locator.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { x, y, width: rect.width, height: rect.height, within_viewport: x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight, hit_tag: hit?.tagName ?? null, hit_class: hit?.getAttribute("class") ?? null, target_class: element.getAttribute("class"), hit_within_target: Boolean(hit && (hit === element || element.contains(hit))) };
    }).catch(() => null);
    if (row.last_map_hit_test?.within_viewport && !row.last_map_hit_test.hit_within_target) throw new Error(`map_hit_target_blocked:${JSON.stringify(row.last_map_hit_test)}`);
  }
  try {
    if (isDesktopMapInput) {
      await locator.page().keyboard.press("Enter");
    } else await locator.click();
  } catch (error) {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(path.join(path.dirname(outputPath), "hit-test-error.json"), `${JSON.stringify({ kind, last_map_hit_test: row.last_map_hit_test ?? null, row }, null, 2)}\n`, "utf8");
    throw error;
  }
  row.visible_input_count += 1;
  if (["choice", "combat", "map_current_probe", "map_move", "rest"].includes(kind)) row.primary_input_count += 1;
  row.inputs[kind] = (row.inputs[kind] ?? 0) + 1;
}

async function playRoute(browser, ordinal, strategy) {
  const [width, height] = viewports[(ordinal - 1) % viewports.length];
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500 });
  const seed = routeSeeds[(ordinal - 1) % routeSeeds.length];
  await context.addInitScript(({ initialSeed }) => {
    const nativeSetTimeout = window.setTimeout.bind(window);
    window.setTimeout = (handler, delay = 0, ...args) => nativeSetTimeout(handler, Math.min(Number(delay) || 0, 120), ...args);
    let state = initialSeed >>> 0;
    Math.random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x1_0000_0000;
    };
  }, { initialSeed: seed });
  const page = await context.newPage();
  page.setDefaultTimeout(10_000);
  const row = { ordinal, route_id: `step14-visible-${ordinal}`, strategy, viewport: `${width}x${height}`, seed, primary_input_count: 0, visible_input_count: 0, inputs: {}, transitions: 0, outcome_auto_waits: 0, decision_trace: [], map_trace: [], final_title: null, pass: false };
  const exhaustedCurrentNodes = new Set();
  const currentProbeCounts = new Map();
  const restedSafehouses = new Set();
  const targetIndexes = Object.fromEntries(chapterIds.map((chapterId) => [chapterId, 0]));
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.addStyleTag({ content: "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;scroll-behavior:auto!important}" });
  await clickCounted(page.getByRole("button", { name: "기록 재생", exact: true }), row, "startup");
  await clickCounted(page.getByRole("button", { name: "건너뛰기", exact: true }), row, "startup");
  await clickCounted(page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }), row, "startup");

  for (let guard = 0; guard < 900; guard += 1) {
    row.transitions += 1;
    if (row.transitions % 10 === 0) {
      const visible = await page.evaluate(() => ({
        main_class: document.querySelector("main")?.className ?? null,
        title: document.querySelector("h1")?.textContent?.trim() ?? null,
        event_id: document.querySelector(".event-screen")?.getAttribute("data-event-id") ?? null,
        current_node: document.querySelector(".map-node.current")?.textContent?.trim() ?? null,
      }));
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(path.join(path.dirname(outputPath), "progress.json"), `${JSON.stringify({ row, visible }, null, 2)}\n`, "utf8");
    }
    if (await page.locator(".failure-screen").count()) {
      const failureText = (await page.locator("body").innerText()).replace(/\s+/gu, " ").slice(0, 1600);
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(path.join(path.dirname(outputPath), "route-failure.json"), `${JSON.stringify({ row, failure_text: failureText }, null, 2)}\n`, "utf8");
      throw new Error(`visible_route_failure:${ordinal}:${failureText}`);
    }

    if (await page.locator(".briefing-screen").count()) {
      await clickCounted(page.getByRole("button", { name: "작전 지역 진입", exact: true }), row, "briefing");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".event-screen").count()) {
      const eventState = await page.locator(".event-screen").evaluate((element) => ({
        presentation: element.getAttribute("data-outcome-presentation"),
        singlePathAuto: element.getAttribute("data-single-path-auto"),
        eventId: element.getAttribute("data-event-id"),
      })).catch(() => null);
      if (!eventState) continue;
      const { presentation, singlePathAuto } = eventState;
      if (singlePathAuto === "true") {
        row.outcome_auto_waits += 1;
        await page.waitForFunction((prior) => document.querySelector(".event-screen")?.getAttribute("data-event-id") !== prior, eventState.eventId, { timeout: 12_000 }).catch(async () => {
          await page.waitForFunction(() => !document.querySelector(".event-screen"), null, { timeout: 12_000 });
        });
        continue;
      }
      if (presentation && presentation !== "unique-emotional-beat") {
        row.outcome_auto_waits += 1;
        await page.waitForFunction((prior) => document.querySelector(".event-screen")?.getAttribute("data-outcome-presentation") !== prior, presentation, { timeout: 12_000 }).catch(async () => {
          await page.waitForFunction(() => !document.querySelector(".event-screen"), null, { timeout: 12_000 });
        });
        continue;
      }
      if (presentation === "unique-emotional-beat") {
        const progression = page.getByTestId("outcome-progression-control");
        await progression.waitFor({ state: "visible", timeout: 15_000 });
        await clickCounted(progression, row, "unique_outcome");
        await page.waitForTimeout(160);
        continue;
      }
      const choices = page.locator(".choice-card:not([disabled])");
      await choices.first().waitFor({ state: "visible", timeout: 15_000 });
      const count = await choices.count();
      const eventId = await page.locator(".event-screen").getAttribute("data-event-id");
      const plannedChoiceId = routeChoices[eventId];
      const planned = plannedChoiceId ? page.locator(`.choice-card[data-choice-id="${plannedChoiceId}"]:not([disabled])`) : null;
      let target;
      if (planned && await planned.count()) {
        target = planned;
      } else {
        const enabledIds = await choices.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-choice-id")));
        const event = eventById.get(eventId);
        const ranked = enabledIds.map((choiceId, index) => {
          const choice = event?.choices?.find((candidate) => candidate.choice_id === choiceId);
          const score = choice ? (event?.combat && choice.resolution_mode !== "bypass" ? 3 : 0) + continuationCost(choice.next_event_id ?? event?.next_event_id) : 999;
          return { index, score };
        }).sort((left, right) => left.score - right.score || left.index - right.index);
        const bestScore = ranked[0]?.score ?? 999;
        const best = ranked.filter((entry) => entry.score === bestScore);
        const tieIndex = strategy === "last" ? best.length - 1 : strategy === "middle" ? Math.floor((best.length - 1) / 2) : 0;
        target = choices.nth(best[tieIndex]?.index ?? 0);
      }
      row.decision_trace.push({ event_id: eventId, choice_id: await target.getAttribute("data-choice-id") });
      await clickCounted(target, row, "choice");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".battle-screen").count()) {
      const actions = page.locator('.encounter-action-card:not([disabled]):not([data-part1-bounded-recovery="true"])');
      await actions.first().waitFor({ state: "visible", timeout: 10_000 });
      const count = await actions.count();
      let bestIndex = 0;
      let bestRelief = -1;
      for (let index = 0; index < count; index += 1) {
        const text = (await actions.nth(index).innerText()).replace(/\s+/gu, " ");
        const chance = Number(text.match(/성공\s*(\d+)%/u)?.[1] ?? 0) / 100;
        const ranges = [...text.matchAll(/거리\s*(\d+)(?:-(\d+))?/gu)].map((match) => {
          const low = Number(match[1]);
          return (low + Number(match[2] ?? match[1])) / 2;
        });
        const relief = ranges.length >= 3
          ? chance * ranges[0] + (1 - chance) * 0.72 * ranges[1] + (1 - chance) * 0.28 * ranges[2]
          : Math.max(...ranges, 0);
        if (relief > bestRelief) { bestRelief = relief; bestIndex = index; }
      }
      await clickCounted(actions.nth(bestIndex), row, "combat");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".deadline-screen, .deadline-consequence-screen").count()) {
      const action = page.locator(".deadline-screen button:not([disabled]), .deadline-consequence-screen button:not([disabled])").first();
      await action.waitFor({ state: "visible", timeout: 10_000 });
      await clickCounted(action, row, "deadline");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".safehouse-screen").count()) {
      const safehouseName = (await page.locator(".safehouse-screen h1").innerText()).trim();
      const safehouseText = (await page.locator(".safehouse-screen").innerText()).replace(/\s+/gu, " ");
      const injury = Number(safehouseText.match(/부상 누적\s*(\d+)%/u)?.[1] ?? 0);
      const infection = Number(safehouseText.match(/감염 위험\s*(\d+)%/u)?.[1] ?? 0);
      const stamina = Number(safehouseText.match(/기력 여분\s*(\d+)%/u)?.[1] ?? 100);
      const needsRest = injury >= 60 || infection >= 60 || stamina <= 15;
      if (needsRest && !restedSafehouses.has(safehouseName)) {
        const medical = page.locator('.safehouse-screen .choice-card:not([disabled])').filter({ hasText: "응급 처치" });
        const short = page.locator('.safehouse-screen .choice-card:not([disabled])').filter({ hasText: "짧은 휴식" });
        const available = await medical.count() ? medical : short;
        if (await available.count()) {
          await clickCounted(available.first(), row, "rest");
          restedSafehouses.add(safehouseName);
          await page.waitForTimeout(160);
          continue;
        }
      }
      restedSafehouses.add(safehouseName);
      const action = page.getByRole("button", { name: "지도로 나가기", exact: true });
      await clickCounted(action, row, "safehouse");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".map-screen").count()) {
      const canOneClickDeferOptionalTravel = await page.getByTestId("defer-optional-travel").count() > 0;
      const travelObjectiveId = await page.locator("[data-travel-objective]").getAttribute("data-travel-objective").catch(() => null);
      const travelTargetButton = page.locator('.map-node[data-travel-target="true"]').first();
      const currentButton = page.locator(".map-node.current:not([disabled])").first();
      const currentText = (await currentButton.innerText()).trim();
      const chapter = Object.values(chapters).find((candidate) => candidate.nodes.some((node) => currentText.startsWith(node.name)));
      if (!chapter) throw new Error(`visible_route_chapter_unknown:${currentText}`);
      const travelTargetId = !canOneClickDeferOptionalTravel && await travelTargetButton.count()
        ? nodeIdFromButtonText(chapter, (await travelTargetButton.innerText()).trim())
        : null;
      const currentId = nodeIdFromButtonText(chapter, currentText);
      const currentKey = `${chapter.chapter_id}:${currentId}`;
      const probeCount = currentProbeCounts.get(currentKey) ?? 0;
      const isExit = chapter.exit_node_ids.includes(currentId);
      const isEntry = currentId === chapter.entry_node_id;
      const needsRequiredProbe = probeCount < (requiredProbeLimits.get(currentKey) ?? 0);
      if ((isEntry && !exhaustedCurrentNodes.has(currentKey) && probeCount < 1) || needsRequiredProbe || (isExit && probeCount < 3)) {
        await clickCounted(currentButton, row, "map_current_probe");
        currentProbeCounts.set(currentKey, probeCount + 1);
        await page.waitForTimeout(160);
        if (await page.locator(".map-screen").count()) exhaustedCurrentNodes.add(currentKey);
        continue;
      }
      if (isExit && !travelTargetId && !canOneClickDeferOptionalTravel) {
        const objectiveText = (await page.locator("body").innerText()).replace(/\s+/gu, " ").slice(0, 1200);
        await fs.mkdir(path.dirname(outputPath), { recursive: true });
        await fs.writeFile(path.join(path.dirname(outputPath), "progress.json"), `${JSON.stringify({ row, visible: { current_node: currentText, objective_text: objectiveText } }, null, 2)}\n`, "utf8");
        throw new Error(`visible_route_exit_not_ready:${chapter.chapter_id}:${currentId}:${objectiveText}`);
      }
      const targets = nodeTargets[chapter.chapter_id];
      if (!travelTargetId) while (targetIndexes[chapter.chapter_id] < targets.length - 1 && targets[targetIndexes[chapter.chapter_id]] === currentId) targetIndexes[chapter.chapter_id] += 1;
      const targetId = travelTargetId ?? targets[targetIndexes[chapter.chapter_id]];
      const candidates = page.locator(".map-node.reachable:not(.current):not([disabled])");
      const count = await candidates.count();
      if (count === 0) throw new Error(`visible_route_no_reachable_node:${chapter.chapter_id}:${currentId}`);
      let best = null;
      for (let index = 0; index < count; index += 1) {
        const text = (await candidates.nth(index).innerText()).trim();
        const nodeId = nodeIdFromButtonText(chapter, text);
        const score = nodeId ? distanceToTarget(chapter, nodeId, targetId) : 999;
        if (!best || score < best.score) best = { index, score };
      }
      const selectedText = (await candidates.nth(best.index).innerText()).trim();
      row.map_trace.push({ chapter_id: chapter.chapter_id, from: currentId, target: targetId, selected: nodeIdFromButtonText(chapter, selectedText), travel_objective: travelObjectiveId });
      await clickCounted(candidates.nth(best.index), row, canOneClickDeferOptionalTravel ? "optional_travel_defer_move" : "map_move");
      await page.waitForTimeout(160);
      continue;
    }

    if (await page.locator(".result-screen").count()) {
      const ending = page.locator('[data-testid="part1-ending-closing-scene"]');
      if (await ending.count()) {
        row.final_title = (await page.locator("h1").first().innerText()).trim();
        row.pass = true;
        break;
      }
      const advance = page.locator(".result-cta-row .primary-action:not([disabled])").last();
      await advance.waitFor({ state: "visible", timeout: 15_000 });
      await clickCounted(advance, row, "chapter_advance");
      await page.waitForTimeout(160);
      continue;
    }

    await page.waitForTimeout(100);
  }
  await context.close();
  if (!row.pass) throw new Error(`visible_route_guard_exhausted:${ordinal}:${JSON.stringify(row)}`);
  return row;
}

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--config", "apps/part1/vite.config.ts", "--host", "127.0.0.1", "--port", "5192", "--strictPort"], { cwd: process.cwd(), windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
let stderr = "";
server.stderr.on("data", (chunk) => { stderr += String(chunk); });
const browser = await chromium.launch({ headless: true });
try {
  await ready();
  const rows = resume
    ? JSON.parse(await fs.readFile(checkpointPath, "utf8")).runs
    : [];
  const runCount = Math.min(strategies.length, requestedRuns);
  for (let index = rows.length; index < runCount; index += 1) {
    rows.push(await playRoute(browser, index + 1, strategies[index]));
    if (!fixture) {
      await fs.mkdir(path.dirname(checkpointPath), { recursive: true });
      await fs.writeFile(checkpointPath, `${JSON.stringify({ schema: "donggrol.part1.step14.visible-input-checkpoint.v1", runs: rows }, null, 2)}\n`, "utf8");
    }
  }
  const values = rows.map((row) => row.primary_input_count);
  const result = { schema: "donggrol.part1.step14.visible-input-budget.v1", protocol: "natural-visible-dom-actions-fast-measurement", artificial_fast_forward: true, runs: rows, primary_input_median: median(values), primary_input_p95: percentile(values, 0.95), pass: median(values) <= 125 && percentile(values, 0.95) <= 145 };
  if (fixture === "over-budget") { result.primary_input_median = 126; result.pass = false; }
  if (fixture) {
    if (result.pass) throw new Error(`negative_fixture_not_rejected:${fixture}`);
    console.log(JSON.stringify({ fixture, expected_rejected: true, result }, null, 2));
  } else {
    if (!result.pass) throw new Error(`visible_input_budget_failed:${JSON.stringify(result)}`);
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(result, null, 2));
  }
} finally {
  await browser.close();
  server.kill("SIGTERM");
  await Promise.race([new Promise((resolve) => server.once("exit", resolve)), wait(3000)]);
  if (server.exitCode && server.exitCode !== 0 && !server.killed) throw new Error(`step14_input_server_failed:${server.exitCode}:${stderr}`);
}
