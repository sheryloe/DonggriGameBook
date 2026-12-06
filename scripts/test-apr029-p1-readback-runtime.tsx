import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RouteSummaryReceipt, resolveRouteSummary } from "../apps/part1/src/components/RouteSummaryReceipt";
import { effectMetaConditions, shouldApplyEffect } from "../apps/part1/src/engine/effectConditions";
import type { Effect, GameEvent, GameState } from "../apps/part1/src/types/game";

const root = process.cwd();

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
    clear: () => memory.clear(),
    key: (index: number) => [...memory.keys()][index] ?? null,
    get length() { return memory.size; },
  },
});

const runtimeContent = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const runtimeAssets = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
Object.defineProperty(globalThis, "fetch", {
  configurable: true,
  value: async (input: string | URL | Request) => {
    const url = String(input);
    const body = url.includes("runtime-asset-manifest") ? runtimeAssets : runtimeContent;
    return { ok: true, json: async () => body } as Response;
  },
});

const emptyState = {
  stats: {},
  flags: {},
  inventory: [],
} as Pick<GameState, "stats" | "flags" | "inventory">;
const conditional: Effect = {
  op: "set_flag",
  target: "flag:readback",
  value: true,
  meta: { if: "flag:previous_choice" },
};
assert.deepEqual(effectMetaConditions(conditional), ["flag:previous_choice"]);
assert.equal(shouldApplyEffect(conditional, emptyState), false);
assert.equal(shouldApplyEffect(conditional, { ...emptyState, flags: { previous_choice: true } }), true);
assert.equal(shouldApplyEffect({ ...conditional, meta: { if: "flag:a|flag:b" } }, { ...emptyState, flags: { b: true } }), true);
assert.equal(shouldApplyEffect({ ...conditional, meta: { if: "flag:a&!flag:b" } }, { ...emptyState, flags: { a: true } }), true);
assert.equal(shouldApplyEffect({ ...conditional, meta: { if: { malformed: true } } }, emptyState), false);

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();

const baseStats = { ...useGameStore.getState().stats };
function runCh02Entry(sourceFlag: "ch01_exit_salvage" | "ch01_exit_immediate") {
  useGameStore.setState({
    currentChapterId: "CH02",
    currentNodeId: null,
    currentEventId: null,
    currentScreenId: "CHAPTER_MAP",
    stats: { ...baseStats },
    flags: { [sourceFlag]: true },
    inventory: [],
    visitedNodes: [],
    completedEvents: [],
    failureState: null,
  });
  eventRunner.triggerEvent("EV_CH02_ENTRY");
  return useGameStore.getState();
}

const chapter = contentLoader.getChapter("CH02");
assert.ok(chapter, "CH02 must exist in exported runtime content");
const entry = chapter.events.find((event) => event.event_id === "EV_CH02_ENTRY");
assert.ok(entry, "EV_CH02_ENTRY must exist in exported runtime content");

const salvage = runCh02Entry("ch01_exit_salvage");
assert.equal(salvage.flags.ch01_exit_readback_salvage, true);
assert.notEqual(salvage.flags.ch01_exit_readback_immediate, true);
assert.match(String(salvage.stats["widget_state.route_summary"]), /잔존 물자/u);
const salvageMarkup = renderToStaticMarkup(<RouteSummaryReceipt event={entry} stats={salvage.stats} />);
assert.match(salvageMarkup, /data-testid="p1-route-summary"/u);
assert.match(salvageMarkup, /이전 선택의 후폭풍/u);
assert.match(salvageMarkup, /되돌릴 수 없음/u);
assert.match(salvageMarkup, /잔존 물자/u);

const immediate = runCh02Entry("ch01_exit_immediate");
assert.equal(immediate.flags.ch01_exit_readback_immediate, true);
assert.notEqual(immediate.flags.ch01_exit_readback_salvage, true);
assert.match(String(immediate.stats["widget_state.route_summary"]), /소음 \+1/u);
const immediateMarkup = renderToStaticMarkup(<RouteSummaryReceipt event={entry} stats={immediate.stats} />);
assert.match(immediateMarkup, /소음 \+1/u);
assert.notEqual(salvageMarkup, immediateMarkup);

const noWidgetEvent = { ...entry, presentation: { ...entry.presentation, widget_overrides: [] } } as GameEvent;
assert.equal(resolveRouteSummary(noWidgetEvent, salvage.stats), null);
assert.equal(renderToStaticMarkup(<RouteSummaryReceipt event={noWidgetEvent} stats={salvage.stats} />), "");

const eventRunnerSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts"), "utf8");
const eventScreenSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "screens", "EventScreen.tsx"), "utf8");
assert.match(eventRunnerSource, /shouldApplyEffect\(effect, store\)/u);
assert.match(eventScreenSource, /<RouteSummaryReceipt event=\{event\} stats=\{stats\} \/>/u);

console.log("[apr029-p1-readback-runtime] PASS conditional=6/6 runtime-branches=2/2 dom=2/2 integration=2/2 false-overwrite=0");
