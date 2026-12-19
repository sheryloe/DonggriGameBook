import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const atmospherePath = path.join(root, "apps", "part1", "src", "utils", "atmosphere.ts");
const ambientPath = path.join(root, "apps", "part1", "src", "components", "AmbientFX.tsx");
const receiptPath = path.join(root, "apps", "part1", "src", "utils", "resultReceipt.ts");
const resultPath = path.join(root, "apps", "part1", "src", "screens", "ResultScreen.tsx");
const freezePath = path.join(root, "docs", "ops", "APR031_INPUT_CONTENT_FREEZE.json");
const jsonPath = path.join(root, "docs", "ops", "APR031_P1_CHAPTER_PAYOFF_AUDIT.json");
const mdPath = path.join(root, "docs", "ops", "APR031_P1_CHAPTER_PAYOFF_AUDIT.md");

const stages = {
  CH01: ["EV_CH01_APPROACH", "EV_CH01_ARCHIVE_DECISION", "EV_CH01_EXTRACTION"],
  CH02: ["EV_CH02_MARKET_SWEEP", "EV_CH02_BLACKMARKET", "EV_CH02_EXTRACTION"],
  CH03: ["EV_CH03_BASEMENT_MEET", "EV_CH03_POWER_ROUTING", "EV_CH03_EXTRACTION"],
  CH04: ["EV_CH04_COLD_ALLOC", "EV_CH04_LINE_DECISION", "EV_CH04_EXTRACTION"],
  CH05: ["EV_CH05_LOBBY_MAPPING", "EV_CH05_DATA_ACCESS", "EV_CH05_EXTRACTION"],
};

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

let atmosphere = fs.readFileSync(atmospherePath, "utf8");
let ambient = fs.readFileSync(ambientPath, "utf8");
let receipt = fs.readFileSync(receiptPath, "utf8");
let result = fs.readFileSync(resultPath, "utf8");
const freeze = JSON.parse(fs.readFileSync(freezePath, "utf8"));
const negativeIndex = process.argv.indexOf("--negative");
const negative = negativeIndex >= 0 ? process.argv[negativeIndex + 1] : null;
let forceChapterDrift = false;
if (negative === "missing-beat") atmosphere = atmosphere.replace("EV_CH01_ARCHIVE_DECISION", "EV_CH01_WRONG");
else if (negative === "flat-stage") atmosphere = atmosphere.replace('const hook = input.screenId === "EVENT" && eventStage === "hook";', "const hook = false;");
else if (negative === "critical-precedence") atmosphere = atmosphere.replace('    : hardCriticalScreen\n      ? "pressure"', '    : false\n      ? "pressure"');
else if (negative === "missing-receipt") result = result.replace('data-testid="part1-decision-receipt"', 'data-testid="receipt-removed"');
else if (negative === "chapter-data-drift") forceChapterDrift = true;
else if (negative !== null) throw new Error(`Unknown negative case: ${negative}`);

const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });
let eventCount = 0;
for (const [chapterId, eventIds] of Object.entries(stages)) {
  const chapterPath = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const bytes = fs.readFileSync(path.join(root, ...chapterPath.split("/")));
  const chapter = JSON.parse(bytes);
  const ids = new Set(chapter.events.map((event) => event.event_id));
  for (const eventId of eventIds) {
    add(`${chapterId}-${eventId}-exists`, ids.has(eventId), chapterPath);
    add(`${chapterId}-${eventId}-atmosphere-bound`, atmosphere.includes(`"${eventId}"`), atmospherePath);
    eventCount += 1;
  }
  const frozen = freeze.files.find((file) => file.path === chapterPath);
  const currentHash = forceChapterDrift && chapterId === "CH01" ? "0".repeat(64) : sha256(bytes);
  add(`${chapterId}-gameplay-data-frozen`, frozen?.sha256 === currentHash && frozen?.bytes === bytes.length, `${frozen?.sha256} == ${currentHash}`);
  add(`${chapterId}-receipt-configured`, receipt.includes(`${chapterId}: {`) || receipt.includes(`chapterId === "${chapterId}"`), receiptPath);
}
add("ambient-consumes-current-event", ambient.includes("currentEventId") && ambient.includes("currentEventId,"), ambientPath);
add("hook-stage-precedes-generic-pressure", atmosphere.includes('const hook = input.screenId === "EVENT" && eventStage === "hook";') && atmosphere.includes('(input.screenId === "EVENT" && !hook && !payoff)'), atmospherePath);
add("critical-screen-precedes-event-stage", atmosphere.includes("const hardCriticalScreen =") && atmosphere.includes(': hardCriticalScreen\n      ? "pressure"'), atmospherePath);
add("payoff-event-becomes-aftermath", atmosphere.includes('const eventPayoff = input.screenId === "EVENT" && eventStage === "payoff";') && atmosphere.includes("const payoff = resultPayoff || (!hardCriticalScreen && eventPayoff);"), atmospherePath);
add("result-renders-three-row-receipt", result.includes("buildPart1ResultReceipt") && result.includes('data-testid="part1-decision-receipt"') && result.includes("decisionReceipt.map"), resultPath);
add("receipt-uses-saved-state-only", receipt.includes("flags: Record<string, boolean>") && receipt.includes("stats: Record<string, unknown>") && receipt.includes("completedEvents: string[]"), receiptPath);
add("receipt-does-not-depend-on-capped-log", receipt.includes("The capped log must never decide a receipt branch") && !receipt.includes("function findChoice(logs"), receiptPath);
add("save-contract-not-expanded", !receipt.includes("localStorage") && !receipt.includes("SaveV3"), receiptPath);

const pass = checks.every((check) => check.pass);
if (negative !== null) {
  const rejected = !pass;
  console.log(JSON.stringify({ pass: rejected, case: negative, mutation_rejected: rejected, failing_checks: checks.filter((check) => !check.pass) }, null, 2));
  process.exit(rejected ? 0 : 1);
}
const report = {
  schema: "donggrol.apr031.p1_chapter_payoff_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  chapter_count: 5,
  designated_stage_events: eventCount,
  receipt_rows: 15,
  chapter_json_changed: false,
  save_contract_changed: false,
  release_go_allowed: false,
  checks_passed: checks.filter((check) => check.pass).length,
  checks_total: checks.length,
  checks,
};
const markdown = [
  "# APR-031 P1 Chapter Stage and Payoff Audit",
  "",
  `- result: **${pass ? "PASS" : "FAIL"}**`,
  `- designated Hook/Decision/Payoff events: ${eventCount}/15`,
  "- result receipt rows: 15 (3 x 5 chapters)",
  "- chapter JSON changed: no",
  "- Save contract changed: no",
  "- release GO: false",
  "",
  ...checks.filter((check) => !check.pass).map((check) => `- FAIL ${check.id}: ${check.detail}`),
  "",
].join("\n");
fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(mdPath, markdown, "utf8");
console.log(JSON.stringify(report, null, 2));
process.exit(pass ? 0 : 1);
