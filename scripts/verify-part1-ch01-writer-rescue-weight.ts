// WI-130 실측: 1부 앱(apps/part1) 엔진에서 ch01_writer_rescue 의 add_stat carry_weight 2 가 실제로 남는지.
// (공유 런타임 packages/app-runtime 은 rewards.ts:569 에서 재계산해 덮어쓰지만, 1부는 자체 store 를 쓴다.)
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k), clear: () => memory.clear(), key: () => null, length: 0 } });
installPart1ContentFetchFixture();
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
Object.defineProperty(globalThis, "window", { configurable: true, value: { setTimeout: (...a: any[]) => (globalThis as any).setTimeout(...a), clearTimeout: (...a: any[]) => (globalThis as any).clearTimeout(...a), dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined } });
Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: true, visibilityState: "hidden", addEventListener: () => undefined, removeEventListener: () => undefined } });
const chapter: any = contentLoader.getChapter("CH01");
const ev = chapter.events.find((e: any) => e.event_id === "EV_CH01_WRITER_RESCUE");
const S = () => useGameStore.getState() as any;
useGameStore.setState({ currentChapterId: "CH01", currentNodeId: ev.node_id } as any);
const before = Number(S().stats["carry_weight"] ?? 0);
eventRunner.triggerEvent("EV_CH01_WRITER_RESCUE");
if (S().currentEventId !== "EV_CH01_WRITER_RESCUE") throw new Error(`not_opened:${S().currentEventId}`);
const choice = ev.choices.find((c: any) => c.choice_id === "ch01_writer_rescue");
eventRunner.selectChoice(choice);
const after = Number(S().stats["carry_weight"] ?? 0);
// 다음 선택(아무 효과나)을 거쳐도 유지되는지
const consumers = ["apps/part1/src/store/gameStore.ts", "apps/part1/src/engine/eventRunner.ts", "apps/part1/src/utils/survival.ts", "apps/part1/src/components/HUD.tsx", "apps/part1/src/components/InventoryModal.tsx", "apps/part1/src/components/StatsModal.tsx", "apps/part1/src/screens/ResultScreen.tsx"];
const fs = await import("node:fs");
const reads = consumers.filter((f) => /carry_weight/u.test(fs.readFileSync(f, "utf8")));
console.log(JSON.stringify({ before, after, persisted: after === before + 2, stat_key_present: "carry_weight" in S().stats, p1_files_reading_carry_weight: reads }, null, 2));
