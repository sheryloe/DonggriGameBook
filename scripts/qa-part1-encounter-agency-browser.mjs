#!/usr/bin/env node

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (error) {
  throw new Error("real_chromium_required_no_data_fallback:" + String(error));
}

const root = process.cwd();
const outputRoot = path.join(root, "output", "part1-encounter-agency-browser");
const attemptId = new Date().toISOString().replace(/[-:.]/gu, "");
const outputDir = path.join(outputRoot, attemptId);
const saveKey = "donggri-part1-survival-save-v1";
const surfaces = [
  { id: "web", config: "apps/part1/vite.config.ts", port: 5181, url: "http://127.0.0.1:5181/" },
  { id: "toss", config: "apps/toss/vite.config.ts", port: 5187, url: "http://127.0.0.1:5187/?part=P1" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isIgnoredExternal = (url) => /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//u.test(url);
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function reachable(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}

async function startServer(surface) {
  if (await reachable(surface.url)) throw new Error("bounded_port_already_in_use:" + surface.port);
  const child = spawn(process.execPath, [
    "node_modules/vite/bin/vite.js",
    "--config", surface.config,
    "--host", "127.0.0.1",
    "--port", String(surface.port),
    "--strictPort",
  ], { cwd: root, windowsHide: true, stdio: "ignore" });
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (await reachable(surface.url)) return child;
    if (child.exitCode !== null) throw new Error("vite_server_exited:" + surface.id + ":" + child.exitCode);
    await sleep(250);
  }
  child.kill();
  throw new Error("vite_server_timeout:" + surface.id);
}

function issueLedger(page) {
  const issues = { consoleErrors: [], pageErrors: [], badResponses: [], failedRequests: [] };
  page.on("console", (message) => {
    if (message.type() === "error" && !isIgnoredExternal(message.location().url ?? "")) issues.consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => issues.pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && !isIgnoredExternal(response.url())) issues.badResponses.push({ status: response.status(), url: response.url() });
  });
  page.on("requestfailed", (request) => {
    if (!isIgnoredExternal(request.url())) issues.failedRequests.push({ url: request.url(), error: request.failure()?.errorText ?? null });
  });
  return issues;
}

async function openFreshPage(browser, surface) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const issues = issueLedger(page);
  await page.goto(surface.url, { waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });
  await page.evaluate((key) => {
    localStorage.removeItem(key);
    window.__part1Store.getState().resetRun();
  }, saveKey);
  await page.reload({ waitUntil: "networkidle", timeout: 60000 });
  await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });
  if (surface.id === "toss") {
    await page.waitForSelector('.toss-page-frame[data-toss-part-id="P1"]', { timeout: 15000 });
  }
  return { context, page, issues };
}

async function prepareEvent(page, chapterId, eventId) {
  await page.evaluate(async ({ chapterId: chapter, eventId: event }) => {
    window.__part1Store.getState().markPrologueSeen();
    await window.__part1EventRunner.enterChapter(chapter);
    window.__part1EventRunner.triggerEvent(event);
  }, { chapterId, eventId });
  await page.waitForFunction((eventId) => {
    const state = window.__part1Store?.getState();
    return state?.currentScreenId === "EVENT" && state?.currentEventId === eventId;
  }, eventId, { timeout: 15000 });
}

async function clickChoice(page, labelFragment) {
  const choice = page.locator("button.choice-card", { hasText: labelFragment }).first();
  if (!await choice.isVisible()) {
    const launcher = page.locator(".ch01-decision-launcher");
    if (await launcher.isVisible()) {
      await page.waitForFunction(() => {
        const button = document.querySelector(".ch01-decision-launcher");
        return button instanceof HTMLButtonElement && !button.disabled;
      }, null, { timeout: 15000 });
      await launcher.click();
    }
  }
  await choice.waitFor({ state: "visible", timeout: 15000 });
  await page.waitForFunction((fragment) => [...document.querySelectorAll("button.choice-card")].some((node) => node.textContent?.includes(fragment) && !node.disabled), labelFragment, { timeout: 15000 });
  await choice.click();
  await page.waitForTimeout(500);
}

async function state(page) {
  return page.evaluate(() => {
    const current = window.__part1Store.getState();
    return {
      screen: current.currentScreenId,
      chapter: current.currentChapterId,
      event: current.currentEventId,
      stats: current.stats,
      flags: current.flags,
      completed: current.completedEvents,
      battle: current.battleState,
      inventory: current.inventory,
      equippedItems: current.equippedItems,
      survivalLog: current.survivalLog,
    };
  });
}

async function capture(page, surfaceId, scenarioId) {
  const file = surfaceId + "-" + scenarioId + ".png";
  const bytes = await page.screenshot({ path: path.join(outputDir, file), fullPage: true });
  return { file, bytes: bytes.length, sha256: digest(bytes) };
}

async function recordScenario(surfaceReport, page, id, assertions) {
  const screenshot = await capture(page, surfaceReport.surface, id);
  surfaceReport.scenarios.push({ id, pass: true, assertions, screenshot });
}

async function runSurface(browser, surface) {
  const server = await startServer(surface);
  const report = { surface: surface.id, url: surface.url, scenarios: [], issues: [] };
  try {
    {
      const { context, page, issues } = await openFreshPage(browser, surface);
      await prepareEvent(page, "CH03", "EV_CH03_STAIR_AMBUSH");
      await clickChoice(page, "전시장 탐색을 건너뛰고");
      await page.waitForFunction(() => window.__part1Store.getState().currentEventId === "EV_CH03_POWER_ROUTING", null, { timeout: 15000 });
      const bypass = await state(page);
      assert.equal(bypass.screen, "EVENT");
      assert.equal(bypass.event, "EV_CH03_POWER_ROUTING");
      assert.equal(bypass.stats["route.strain"], 1);
      assert.equal(bypass.stats.noise, 2);
      assert.equal(bypass.battle, null);
      assert.equal(bypass.completed.includes("EV_CH03_STAIR_AMBUSH"), true);
      await recordScenario(report, page, "ch03-bypass", {
        next_event: bypass.event,
        route_strain: bypass.stats["route.strain"],
        noise: bypass.stats.noise,
        battle_started: false,
      });

      await page.reload({ waitUntil: "networkidle", timeout: 60000 });
      await page.waitForFunction(() => Boolean(window.__part1Store && window.__part1EventRunner), null, { timeout: 60000 });
      await page.waitForSelector('[data-part1-resume-gate="true"]', { timeout: 15000 });
      await page.locator(".resume-operation-actions button.primary-action").click();
      await page.waitForSelector('[data-part1-resume-gate="true"]', { state: "detached", timeout: 15000 });
      const reloaded = await state(page);
      assert.equal(reloaded.screen, "EVENT");
      assert.equal(reloaded.event, "EV_CH03_POWER_ROUTING");
      assert.equal(reloaded.stats["route.strain"], 1);
      assert.equal(reloaded.stats.noise, 2);
      assert.equal(reloaded.battle, null);
      await recordScenario(report, page, "reload-retry", {
        restored_screen: reloaded.screen,
        restored_event: reloaded.event,
        pending_battle_restored: false,
      });
      report.issues.push(issues);
      await context.close();
    }

    for (const variant of [
      { id: "ch05-preserve", label: "하강 코어를 보존한다", pending: "ch05_core_preserve", flag: "ch05_core_preserved", outcome: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE", strain: 0 },
      { id: "ch05-break", label: "숨은 증거를 꺼낸다", pending: "ch05_core_break", flag: "ch05_core_damaged", outcome: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK", strain: 2 },
    ]) {
      const { context, page, issues } = await openFreshPage(browser, surface);
      await prepareEvent(page, "CH05", "EV_CH05_BOSS_LINES");
      await clickChoice(page, variant.label);
      await page.waitForFunction((choiceId) => window.__part1Store.getState().battleState?.pendingChoiceId === choiceId, variant.pending, { timeout: 15000 });
      await page.evaluate(() => window.__part1EventRunner.finishBattle(true));
      await page.waitForFunction((eventId) => window.__part1Store.getState().currentEventId === eventId, variant.outcome, { timeout: 15000 });
      const result = await state(page);
      assert.equal(result.flags[variant.flag], true);
      assert.equal(result.flags.chapter_05_escape_ready, true);
      assert.equal(result.flags.ch05_boss_down, true);
      assert.equal(result.event, variant.outcome);
      assert.equal(result.stats["route.strain"] ?? 0, variant.strain);
      assert.equal(result.battle, null);
      await recordScenario(report, page, variant.id, {
        pending_choice: variant.pending,
        outcome_event: result.event,
        route_strain: result.stats["route.strain"] ?? 0,
        victory_applied: true,
      });
      report.issues.push(issues);
      await context.close();
    }

    {
      const { context, page, issues } = await openFreshPage(browser, surface);
      await prepareEvent(page, "CH01", "EV_CH01_BOSS_BROADCAST");
      await clickChoice(page, "스피커를 끊고");
      await page.waitForSelector('.encounter-action-card[data-affordable="true"]:not([disabled])', { timeout: 15000 });
      const action = page.locator('.encounter-action-card[data-affordable="true"]:not([disabled])').first();
      const preview = await action.evaluate((button) => {
        const chips = [...button.querySelectorAll(".encounter-action-chip")].map((node) => node.textContent?.trim() ?? "");
        const success = chips.find((text) => text.startsWith("성공")) ?? "";
        const stamina = chips.find((text) => text.startsWith("소모")) ?? "";
        const relief = /거리\s+(\d+)(?:-(\d+))?/u.exec(success);
        const cost = /기력\s+(\d+)/u.exec(stamina);
        return { label: button.querySelector(":scope > span")?.textContent?.trim() ?? "", chips, reliefMin: Number(relief?.[1] ?? NaN), staminaCost: Number(cost?.[1] ?? NaN) };
      });
      assert.ok(Number.isFinite(preview.reliefMin) && preview.reliefMin > 0, "success relief must be visible");
      assert.ok(Number.isFinite(preview.staminaCost) && preview.staminaCost >= 0, "stamina cost must be visible");
      assert.ok(preview.chips.some((text) => text.startsWith("부분") && text.includes("거리")), "partial cost must be visible");
      assert.ok(preview.chips.some((text) => text.startsWith("실패") && text.includes("보스 반영")), "boss failure cost must be visible");
      const before = await state(page);
      await page.evaluate(() => {
        const rolls = [0, 0, 0.999999];
        Math.random = () => rolls.shift() ?? 0.5;
      });
      await action.click();
      await page.waitForFunction((pressure) => window.__part1Store.getState().battleState?.threatPressure !== pressure, before.battle.threatPressure, { timeout: 15000 });
      const after = await state(page);
      assert.equal(after.battle.threatPressure, before.battle.threatPressure - preview.reliefMin);
      assert.equal(after.stats.stamina, before.stats.stamina - preview.staminaCost);
      await recordScenario(report, page, "battle-preview-applied", {
        action: preview.label,
        displayed_relief: preview.reliefMin,
        applied_relief: before.battle.threatPressure - after.battle.threatPressure,
        displayed_stamina: preview.staminaCost,
        applied_stamina: before.stats.stamina - after.stats.stamina,
        partial_cost_visible: true,
        boss_cost_visible: true,
      });
      report.issues.push(issues);
      await context.close();
    }

    {
      const { context, page, issues } = await openFreshPage(browser, surface);
      await prepareEvent(page, "CH01", "EV_CH01_BOSS_BROADCAST");
      await page.evaluate(() => window.__part1Store.setState((current) => ({
        inventory: [
          { item_id: "itm_salvage_apron_kevlar", quantity: 1 },
          { item_id: "itm_firstaid_kit_small", quantity: 1 },
        ],
        stats: { ...current.stats, injury: 20, stamina: 100 },
      })));
      await page.getByRole("button", { name: "보관함" }).click();
      const armorCard = page.locator("article.inventory-item-card", { hasText: "회수용 케블라 앞치마" });
      const equipButton = armorCard.locator('[data-part1-equipment-action="equip"]');
      await equipButton.waitFor({ state: "visible", timeout: 15000 });
      await equipButton.click();
      await page.waitForFunction(() => window.__part1Store.getState().equippedItems?.body === "itm_salvage_apron_kevlar", null, { timeout: 15000 });
      assert.equal(await armorCard.locator('[data-part1-equipment-action="unequip"]').getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "닫기" }).click();
      await clickChoice(page, "스피커를 끊고");
      await page.waitForSelector(".encounter-actions", { timeout: 15000 });
      const tags = await page.locator(".encounter-tags").innerText();
      assert.ok(tags.includes("방호 회수용 케블라 앞치마"));
      assert.ok(tags.includes("응급 소형 구급 키트"));
      await page.evaluate(() => window.__part1Store.setState((current) => ({ stats: { ...current.stats, stamina: 0 } })));
      await page.waitForSelector('.encounter-action-card[data-affordable="true"]:not([disabled])', { timeout: 15000 });
      const fallback = page.locator('.encounter-action-card[data-affordable="true"]:not([disabled])', { hasText: "소리 방향을 다시 듣는다" });
      await fallback.waitFor({ state: "visible", timeout: 15000 });
      const beforeRecovery = await state(page);
      const recovery = page.locator('[data-part1-bounded-recovery="true"]');
      await recovery.click();
      await page.waitForFunction(() => window.__part1Store.getState().stats.stamina === 15, null, { timeout: 15000 });
      const afterRecovery = await state(page);
      assert.equal(afterRecovery.stats.stamina, 15);
      assert.equal(afterRecovery.battle.threatPressure, beforeRecovery.battle.threatPressure + 6);
      assert.equal(await recovery.isDisabled(), true);
      await recordScenario(report, page, "equipment-medical-softlock", {
        equipped_body: afterRecovery.equippedItems.body,
        armor_visible: true,
        medical_visible: true,
        zero_stamina_retreat_visible: true,
        bounded_recovery_gain: 15,
        recovery_repeat_disabled: true,
      });
      report.issues.push(issues);
      await context.close();
    }

    {
      const { context, page, issues } = await openFreshPage(browser, surface);
      await prepareEvent(page, "CH01", "EV_CH01_BOSS_BROADCAST");
      await clickChoice(page, "스피커를 끊고");
      await page.waitForFunction(() => window.__part1Store.getState().battleState?.pendingChoiceId === "ch01_boss_fight", null, { timeout: 15000 });
      await page.evaluate(() => window.__part1EventRunner.finishBattle(false));
      await page.waitForFunction(() => window.__part1Store.getState().currentScreenId !== "BATTLE", null, { timeout: 15000 });
      const defeated = await state(page);
      assert.equal(defeated.flags.chapter_01_escape_ready, undefined);
      assert.equal(defeated.flags.ch01_boss_route_direct, undefined);
      assert.equal(defeated.flags.ch01_boss_down, undefined);
      assert.equal(defeated.stats.injury, 23);
      assert.equal(defeated.stats.contamination, 15);
      assert.equal(defeated.completed.includes("EV_CH01_BOSS_BROADCAST"), true);
      assert.equal(defeated.battle, null);
      await recordScenario(report, page, "combat-defeat", {
        injury: defeated.stats.injury,
        contamination: defeated.stats.contamination,
        pending_choice_effect_applied: false,
        victory_effect_applied: false,
      });
      report.issues.push(issues);
      await context.close();
    }
  } finally {
    server.kill();
  }
  const totals = report.issues.reduce((acc, item) => {
    for (const key of Object.keys(acc)) acc[key] += item[key].length;
    return acc;
  }, { consoleErrors: 0, pageErrors: 0, badResponses: 0, failedRequests: 0 });
  report.issue_totals = totals;
  report.pass = report.scenarios.length === 7 && Object.values(totals).every((value) => value === 0);
  return report;
}

await fs.mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const reports = [];
try {
  for (const surface of surfaces) reports.push(await runSurface(browser, surface));
} finally {
  await browser.close();
}

const summary = {
  schema: "donggrol.p1_encounter_agency_browser.v1",
  attempt_id: attemptId,
  attempt_dir: path.relative(root, outputDir).replaceAll("\\", "/"),
  generated_at: new Date().toISOString(),
  browser: "playwright-chromium",
  actual_browser_runtime: true,
  data_fallback_used: false,
  surfaces: reports,
  scenario_count: reports.reduce((sum, report) => sum + report.scenarios.length, 0),
  pass: reports.length === 2 && reports.every((report) => report.pass),
};
await fs.writeFile(path.join(outputDir, "summary.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
await fs.mkdir(outputRoot, { recursive: true });
await fs.writeFile(path.join(outputRoot, "latest.json"), JSON.stringify(summary, null, 2) + "\n", "utf8");
console.log(JSON.stringify({
  pass: summary.pass,
  browser: summary.browser,
  data_fallback_used: summary.data_fallback_used,
  surfaces: reports.map((report) => ({ surface: report.surface, scenarios: report.scenarios.length, issue_totals: report.issue_totals, pass: report.pass })),
  attempt_dir: summary.attempt_dir,
}, null, 2));
if (!summary.pass) process.exitCode = 1;
