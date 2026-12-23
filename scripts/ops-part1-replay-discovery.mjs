#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-replay-discovery");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-replay-discovery";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(path.join(ROOT, relative), "utf8");
const replaceOnce = (source, before, after, label) => {
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  const exactBefore = eol === "\r\n" ? before.replace(/\n/gu, "\r\n") : before;
  const exactAfter = eol === "\r\n" ? after.replace(/\n/gu, "\r\n") : after;
  const first = source.indexOf(exactBefore);
  if (first < 0 || source.indexOf(exactBefore, first + exactBefore.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + exactAfter + source.slice(first + exactBefore.length);
};

const newFiles = {
  "apps/part1/src/utils/replayDiscovery.ts": `export const PART1_REPLAY_DISCOVERY_STORAGE_KEY = "donggri-part1-replay-discovery-v1";

const PART1_ENDING_IDS = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
] as const;

export type Part1EndingId = (typeof PART1_ENDING_IDS)[number];

export interface Part1ReplayDiscovery {
  endingId: Part1EndingId;
  title: string;
  clue: string;
  receiptFingerprint: string | null;
}

type ReplayStorage = Pick<Storage, "getItem" | "setItem">;
const allowed = new Set<string>(PART1_ENDING_IDS);

function defaultStorage(): ReplayStorage | null {
  return typeof window === "undefined" ? null : window.localStorage;
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/\\s+/gu, " ");
  return cleaned && cleaned.length <= max ? cleaned : null;
}

function normalize(value: unknown): Part1ReplayDiscovery | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Part1ReplayDiscovery>;
  if (!allowed.has(String(row.endingId ?? ""))) return null;
  const title = cleanText(row.title, 80);
  const clue = cleanText(row.clue, 240);
  const receiptFingerprint = row.receiptFingerprint === null ? null : cleanText(row.receiptFingerprint, 96);
  if (!title || !clue || row.receiptFingerprint !== null && !receiptFingerprint) return null;
  return { endingId: row.endingId as Part1EndingId, title, clue, receiptFingerprint };
}

export function readPart1ReplayDiscoveries(storage: ReplayStorage | null = defaultStorage()): Part1ReplayDiscovery[] {
  if (!storage) return [];
  try {
    const parsed = JSON.parse(storage.getItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const byId = new Map<Part1EndingId, Part1ReplayDiscovery>();
    for (const value of parsed) {
      const row = normalize(value);
      if (row) byId.set(row.endingId, row);
    }
    return PART1_ENDING_IDS.flatMap((endingId) => byId.has(endingId) ? [byId.get(endingId)!] : []);
  } catch {
    return [];
  }
}

export function recordPart1ReplayDiscovery(input: Part1ReplayDiscovery, storage: ReplayStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  const row = normalize(input);
  if (!row) return false;
  try {
    const current = readPart1ReplayDiscoveries(storage);
    const next = [...current.filter((entry) => entry.endingId !== row.endingId), row];
    const ordered = PART1_ENDING_IDS.flatMap((endingId) => next.filter((entry) => entry.endingId === endingId));
    storage.setItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY, JSON.stringify(ordered));
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("part1-replay-discovery"));
    return true;
  } catch {
    return false;
  }
}
`,
  "apps/part1/src/components/ReplayDiscoveryArchive.tsx": `import React from "react";
import { readPart1ReplayDiscoveries } from "../utils/replayDiscovery";

export const ReplayDiscoveryArchive: React.FC = () => {
  const [entries, setEntries] = React.useState(() => readPart1ReplayDiscoveries());

  React.useEffect(() => {
    const update = () => setEntries(readPart1ReplayDiscoveries());
    window.addEventListener("part1-replay-discovery", update);
    window.addEventListener("storage", update);
    return () => {
      window.removeEventListener("part1-replay-discovery", update);
      window.removeEventListener("storage", update);
    };
  }, []);

  return (
    <section className="objective-panel tactical-frame" data-testid="part1-replay-discovery-archive" data-discovered-count={entries.length} style={{ background: "rgba(0,0,0,0.38)", border: "1px solid rgba(156,207,214,0.28)", marginTop: "16px" }}>
      <p className="panel-label">다회차 발견 기록 · {entries.length}/5</p>
      {entries.length ? (
        <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "10px" }}>
          {entries.map((entry) => (
            <li key={entry.endingId} data-ending-id={entry.endingId}>
              <strong style={{ display: "block", color: "#ffd29d" }}>{entry.title}</strong>
              <span style={{ color: "var(--text-muted)" }}>{entry.clue}</span>
            </li>
          ))}
        </ol>
      ) : <p>아직 확인한 결말이 없습니다. 미발견 결말의 조건은 공개하지 않습니다.</p>}
    </section>
  );
};
`,
  "scripts/test-part1-replay-discovery.ts": `import assert from "node:assert/strict";
import { PART1_REPLAY_DISCOVERY_STORAGE_KEY, readPart1ReplayDiscoveries, recordPart1ReplayDiscovery } from "../apps/part1/src/utils/replayDiscovery";

class MemoryStorage {
  value = new Map<string, string>();
  getItem(key: string) { return this.value.get(key) ?? null; }
  setItem(key: string, value: string) { this.value.set(key, value); }
}

const storage = new MemoryStorage();
assert.deepEqual(readPart1ReplayDiscoveries(storage), []);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_MIRROR_WITNESS", title: "거울의 증언", clue: "누가 우회 회선의 값을 치를 것인가.", receiptFingerprint: "fnv1a32:mirror" }, storage), true);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_MIRROR_WITNESS", title: "거울의 증언", clue: "바뀐 단서 한 줄만 남긴다.", receiptFingerprint: "fnv1a32:mirror2" }, storage), true);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_SIGNAL_KEEPERS", title: "신호 수호자", clue: "선별 권한은 누구에게 남는가.", receiptFingerprint: "fnv1a32:signal" }, storage), true);
const rows = readPart1ReplayDiscoveries(storage);
assert.equal(rows.length, 2);
assert.deepEqual(rows.map((row) => row.endingId), ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS"]);
assert.equal(rows[0].clue, "바뀐 단서 한 줄만 남긴다.");
assert.equal(Object.keys(rows[0]).some((key) => /condition|require|priority/iu.test(key)), false);
storage.setItem(PART1_REPLAY_DISCOVERY_STORAGE_KEY, "{broken");
assert.deepEqual(readPart1ReplayDiscoveries(storage), []);
assert.equal(recordPart1ReplayDiscovery({ endingId: "P1_END_UNKNOWN" as never, title: "숨김", clue: "숨김", receiptFingerprint: null }, storage), false);
console.log(JSON.stringify({ pass: true, discovered: 2, duplicate_idempotent: true, undiscovered_conditions_exposed: 0, malformed_fail_closed: true }));
`,
};

for (const relative of Object.keys(newFiles)) if (existsSync(path.join(ROOT, relative))) throw new Error(`new_file_exists:${relative}`);

const existing = ["apps/part1/src/screens/ResultScreen.tsx", "scripts/qa-part1-five-ending-dispatch.mjs", "package.json"];
const before = Object.fromEntries(existing.map((relative) => [relative, Buffer.from(read(relative))]));
const after = {};

let result = before[existing[0]].toString("utf8");
result = replaceOnce(result,
  'import { EvidenceArchive } from "../components/EvidenceArchive";',
  'import { EvidenceArchive } from "../components/EvidenceArchive";\nimport { ReplayDiscoveryArchive } from "../components/ReplayDiscoveryArchive";\nimport { recordPart1ReplayDiscovery } from "../utils/replayDiscovery";',
  "result-imports");
result = replaceOnce(result,
  '  const endingReceipt = ending ? tryBuildPart1EndingReceipt(store, ending.endingId) : null;\n  const advance = () => {',
  '  const endingReceipt = ending ? tryBuildPart1EndingReceipt(store, ending.endingId) : null;\n\n  useEffect(() => {\n    if (!ending) return;\n    const clue = ending.closingScene[ending.closingScene.length - 1];\n    if (!clue) return;\n    recordPart1ReplayDiscovery({\n      endingId: ending.endingId as Parameters<typeof recordPart1ReplayDiscovery>[0]["endingId"],\n      title: ending.title,\n      clue,\n      receiptFingerprint: endingReceipt?.receiptFingerprint ?? null,\n    });\n  }, [ending?.endingId, ending?.title, endingReceipt?.receiptFingerprint]);\n\n  const startNewGame = () => {\n    playChoiceSelect();\n    useGameStore.getState().resetRun();\n    void eventRunner.enterChapter("CH01").finally(() => useGameStore.getState().setScreen("PROLOGUE"));\n  };\n\n  const advance = () => {',
  "result-record-effect");
result = replaceOnce(result,
  '        {ending ? (\n          <div className="objective-panel tactical-frame" style={{ background: "rgba(0,0,0,0.32)", border: "none", marginTop: "16px" }}>',
  '        {ending ? <ReplayDiscoveryArchive /> : null}\n\n        {ending ? (\n          <div className="objective-panel tactical-frame" style={{ background: "rgba(0,0,0,0.32)", border: "none", marginTop: "16px" }}>',
  "result-archive");
result = replaceOnce(result,
  '            <button\n              className="primary-action tactical-frame"\n              type="button"\n              onClick={advance}\n            >\n              {advanceLabel}\n            </button>',
  '            {ending ? (\n              <button\n                className="secondary-action tactical-frame"\n                type="button"\n                data-testid="part1-new-game-from-ending"\n                onClick={startNewGame}\n              >\n                다른 선택으로 새 게임\n              </button>\n            ) : null}\n            <button\n              className="primary-action tactical-frame"\n              type="button"\n              onClick={advance}\n            >\n              {advanceLabel}\n            </button>',
  "result-new-game");
after[existing[0]] = Buffer.from(result);

let browser = before[existing[1]].toString("utf8");
browser = replaceOnce(browser,
  'const onlyEnding = process.argv.find((arg) => arg.startsWith("--ending="))?.split("=")[1] ?? null;',
  'const onlyEnding = process.argv.find((arg) => arg.startsWith("--ending="))?.split("=")[1] ?? null;\nconst replayPair = process.argv.includes("--replay-pair");\nconst replayStorageKey = "donggri-part1-replay-discovery-v1";',
  "browser-args");
browser = replaceOnce(browser,
  'async function runEnding(browser, endingId) {',
  'async function runEnding(browser, endingId, expectedDiscoveryCount, verifyNewGameReset) {',
  "browser-run-signature");
browser = replaceOnce(browser,
  '  const visibleEndingReceipt = await readEndingReceipt(page);\n  if (!visibleEndingReceipt) throw new Error(`ending_receipt_missing:${endingId}`);',
  '  const visibleEndingReceipt = await readEndingReceipt(page);\n  if (!visibleEndingReceipt) throw new Error(`ending_receipt_missing:${endingId}`);\n  await page.waitForFunction((count) => Number(document.querySelector(\'[data-testid="part1-replay-discovery-archive"]\')?.getAttribute("data-discovered-count")) === count, expectedDiscoveryCount, { timeout: 5000 });\n  const replayArchive = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "[]"), replayStorageKey);\n  const discoveredIds = replayArchive.map((entry) => entry.endingId);\n  const spoilerKeys = replayArchive.flatMap((entry) => Object.keys(entry)).filter((key) => /condition|require|priority/iu.test(key));',
  "browser-archive-read");
browser = replaceOnce(browser,
  '    ending_receipt_all_rows_referenced: [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0),',
  '    ending_receipt_all_rows_referenced: [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0),\n    replay_archive_discovered_ids: discoveredIds,\n    replay_archive_spoiler_keys: spoilerKeys,\n    replay_archive_expected_count: expectedDiscoveryCount,',
  "browser-result-fields");
browser = replaceOnce(browser,
  '    pass: actualEndingId === endingId && finalBefore.screen === "RESULT" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene) && visibleEndingReceipt.decisive.length === 3 && [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0) && sha(visibleEndingReceipt) === sha(hydratedEndingReceipt)\n  };',
  '    pass: actualEndingId === endingId && finalBefore.screen === "RESULT" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene) && visibleEndingReceipt.decisive.length === 3 && [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0) && sha(visibleEndingReceipt) === sha(hydratedEndingReceipt) && discoveredIds.length === expectedDiscoveryCount && discoveredIds.includes(endingId) && spoilerKeys.length === 0\n  };\n  if (verifyNewGameReset) {\n    await page.getByTestId("part1-new-game-from-ending").click();\n    await page.waitForFunction(() => window.__part1Store.getState().currentScreenId === "PROLOGUE");\n    const reset = await page.evaluate((key) => {\n      const current = window.__part1Store.getState();\n      return {\n        chapter: current.currentChapterId, screen: current.currentScreenId, completed: current.completedEvents.length, flags: Object.keys(current.flags).length, inventory: current.inventory.length, failed: current.failedQuestIds.length, missed: current.missedQuestIds.length, terminal: Object.keys(current.questTerminalStates).length, archive: JSON.parse(localStorage.getItem(key) ?? "[]").length, audio_preserved: localStorage.getItem("part1-audio-mix-v1") !== null,\n      };\n    }, replayStorageKey);\n    result.new_game_reset = reset;\n    result.new_game_reset_pass = reset.chapter === "CH01" && reset.screen === "PROLOGUE" && reset.completed === 0 && reset.flags === 0 && reset.inventory === 0 && reset.failed === 0 && reset.missed === 0 && reset.terminal === 0 && reset.archive === expectedDiscoveryCount;\n    result.pass = result.pass && result.new_game_reset_pass;\n  }',
  "browser-reset-witness");
browser = replaceOnce(browser,
  'const selected = Object.keys(plans).filter((endingId) => !onlyEnding || endingId === onlyEnding);\nif (selected.length === 0) throw new Error(`unknown_ending:${onlyEnding}`);\nconst browser = await chromium.launch({ headless: true });\nconst results = [];\ntry {\n  for (const endingId of selected) results.push(await runEnding(browser, endingId));',
  'const selected = replayPair ? ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS"] : Object.keys(plans).filter((endingId) => !onlyEnding || endingId === onlyEnding);\nif (selected.length === 0) throw new Error(`unknown_ending:${onlyEnding}`);\nconst browser = await chromium.launch({ headless: true });\nconst results = [];\ntry {\n  const setup = await browser.newPage();\n  await setup.goto(baseUrl, { waitUntil: "networkidle", timeout: 60000 });\n  await setup.evaluate((key) => localStorage.removeItem(key), replayStorageKey);\n  await setup.close();\n  for (let index = 0; index < selected.length; index += 1) results.push(await runEnding(browser, selected[index], index + 1, replayPair && index === 0));',
  "browser-selected");
browser = replaceOnce(browser,
  'const report = { schema: "donggrol.p1_five_ending_dispatch_browser.v1", base_url: baseUrl, results, pass: results.every((result) => result.pass) };',
  'const report = { schema: replayPair ? "donggrol.p1_replay_discovery_browser.v1" : "donggrol.p1_five_ending_dispatch_browser.v1", base_url: baseUrl, replay_pair: replayPair, results, pass: results.every((result) => result.pass) };',
  "browser-report");
after[existing[1]] = Buffer.from(browser);

let pkg = before[existing[2]].toString("utf8");
pkg = replaceOnce(pkg,
  '    "qa:part1:five-ending-dispatch": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/",',
  '    "qa:part1:five-ending-dispatch": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/",\n    "qa:part1:replay-discovery-browser": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/ --replay-pair",',
  "package-browser");
pkg = replaceOnce(pkg,
  '    "qa:part1:ending-state-receipts": "tsx scripts/test-part1-ending-state-receipts.ts",',
  '    "qa:part1:ending-state-receipts": "tsx scripts/test-part1-ending-state-receipts.ts",\n    "qa:part1:replay-discovery": "tsx scripts/test-part1-replay-discovery.ts",\n    "ops:part1:replay-discovery": "scripts\\\\ops-part1-replay-discovery.bat",',
  "package-contract");
pkg = replaceOnce(pkg,
  'npm run qa:part1:ending-state-receipts && npm run qa:part1:ending-authority-consolidation',
  'npm run qa:part1:ending-state-receipts && npm run qa:part1:replay-discovery && npm run qa:part1:ending-authority-consolidation',
  "package-content-guard");
after[existing[2]] = Buffer.from(pkg);

const rows = [
  ...existing.map((relative) => ({ relative, before: before[relative], after: after[relative], existed: true })),
  ...Object.entries(newFiles).map(([relative, text]) => ({ relative, before: Buffer.alloc(0), after: Buffer.from(text), existed: false })),
].map((row) => ({ ...row, before_sha256: sha256(row.before), after_sha256: sha256(row.after), changed: !row.before.equals(row.after) }));

const report = { schema: "donggrol.p1_replay_discovery_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", writes_performed: false, targets: rows.map(({ before: _b, after: _a, ...row }) => row), required_apply_flags: ["--apply", "--confirm-part1-replay-discovery"], recovery: null };

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  for (const row of rows.filter((entry) => entry.existed)) if (sha256(readFileSync(path.join(ROOT, row.relative))) !== row.before_sha256) throw new Error(`preimage_drift:${row.relative}`);
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files"), { recursive: true });
  for (const row of rows.filter((entry) => entry.existed)) {
    const destination = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.join(ROOT, row.relative), destination);
    if (sha256(readFileSync(destination)) !== row.before_sha256) throw new Error(`backup_readback:${row.relative}`);
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_replay_discovery_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: rows.map((row) => ({ relative: row.relative, existed: row.existed, bytes: row.before.length, sha256: row.before_sha256 })) }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) {
    const target = path.join(ROOT, row.relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, row.after);
    if (sha256(readFileSync(target)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  }
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
