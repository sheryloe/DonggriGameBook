import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const baseUrl = "http://127.0.0.1:5191/";
const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
const outputPath = path.join("output", "part1-step14-first-decision", "latest.json");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ready() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {}
    await wait(100);
  }
  throw new Error("step14_dev_server_not_ready");
}

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--config", "apps/part1/vite.config.ts", "--host", "127.0.0.1", "--port", "5191", "--strictPort"], {
  cwd: process.cwd(),
  windowsHide: true,
  stdio: ["ignore", "pipe", "pipe"],
});
let stderr = "";
server.stderr.on("data", (chunk) => { stderr += String(chunk); });

const browser = await chromium.launch({ headless: true });
try {
  await ready();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.evaluate(() => {
    localStorage.removeItem("donggri-part1-survival-save-v1");
    localStorage.removeItem("donggri-part1-survival-save-v1:last-valid");
  });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.getByRole("button", { name: "기록 재생", exact: true }).click();
  await page.getByRole("button", { name: "건너뛰기", exact: true }).click();
  await page.getByRole("button", { name: "여의도 기록선에 진입", exact: true }).click();
  await page.getByRole("button", { name: "작전 지역 진입", exact: true }).click();
  await page.locator(".choice-card").first().waitFor({ state: "attached", timeout: 10_000 }).catch(async (error) => {
    const diagnostic = await page.evaluate(() => ({
      title: document.querySelector("h1")?.textContent?.trim() ?? null,
      body: document.body.innerText.slice(0, 1200),
      screen: window.__part1Store?.getState?.().currentScreenId ?? null,
      chapter: window.__part1Store?.getState?.().currentChapterId ?? null,
      event: window.__part1Store?.getState?.().currentEventId ?? null,
    }));
    throw new Error(`first_decision_choice_not_attached:${JSON.stringify(diagnostic)}:${error}`);
  });
  const geometry = await page.evaluate(() => {
    const choice = document.querySelector(".choice-card");
    const summary = document.querySelector(".event-copy header");
    const launcher = [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("선택지 열기"));
    const rect = choice?.getBoundingClientRect();
    const summaryRect = summary?.getBoundingClientRect();
    const overflow = Math.max(0, Number(rect?.bottom ?? Infinity) - window.innerHeight);
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      choice: rect ? { top: rect.top, bottom: rect.bottom, height: rect.height } : null,
      summary_bottom: summaryRect?.bottom ?? null,
      ordinary_swipes_required: Math.ceil(overflow / (window.innerHeight * 0.8)),
      launcher_visible: Boolean(launcher && launcher.getBoundingClientRect().height > 0),
    };
  });
  if (fixture === "two-swipes") geometry.ordinary_swipes_required = 2;
  const pass = geometry.ordinary_swipes_required <= 1 && geometry.launcher_visible === false;
  const receipt = {
    schema: "donggrol.part1.step14.first-decision-geometry.v1",
    surface: "natural-visible-dom",
    viewport: "390x844",
    geometry,
    first_decision_le_one_swipe: pass,
  };
  if (fixture) {
    if (pass) throw new Error(`negative_fixture_not_rejected:${fixture}`);
    console.log(JSON.stringify({ fixture, expected_rejected: true, receipt }, null, 2));
  } else {
    if (!pass) throw new Error(`first_decision_geometry_failed:${JSON.stringify(receipt)}`);
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(receipt, null, 2));
  }
  await page.close();
} finally {
  await browser.close();
  server.kill("SIGTERM");
  await Promise.race([new Promise((resolve) => server.once("exit", resolve)), wait(3000)]);
  if (server.exitCode && server.exitCode !== 0 && !server.killed) throw new Error(`step14_dev_server_failed:${server.exitCode}:${stderr}`);
}
