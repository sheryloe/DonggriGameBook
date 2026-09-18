// 5단계 CH01 상태 검증 (APR-DGB-QUEST-003) — 실제 part1 store 와 eventRunner 를 구동한다
// (test-part1-actionable-outcome-receipt.ts 와 같은 부트: fetch 픽스처 + localStorage 스텁).
// 검증 항목: 소모 1회 · 재방문 중복 없음 · 거절 후 진행 가능 · 두 교환의 상호 독립 · 할인 가드의 실제 동작 · 확정 지급.
//
//   npx tsx scripts/verify-part1-ch01-exchange-state.ts [<out.json>]
import fs from "node:fs";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";

const OUT = process.argv[2];
// remove_item 은 store 에서 인벤토리 효과음(audio.ts:798, window.setTimeout)을 울린다 — 브라우저 전역만 흉내 낸다.
// 주의: window 스텁은 loadAll() **뒤에** 건다. runtimeLoadPolicy.ts 는 window 가 있으면 navigator.onLine 을 보고
// Node 에서는 그 값이 없어 "online" 이벤트를 영원히 기다린다(top-level await 미해결).
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k), clear: () => memory.clear(), key: () => null, length: 0 } });
installPart1ContentFetchFixture();
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
// remove_item 은 store 에서 인벤토리 효과음(audio.ts:798, window.setTimeout)을 울린다 — 브라우저 전역만 흉내 낸다.
Object.defineProperty(globalThis, "window", { configurable: true, value: { setTimeout: (...a: any[]) => (globalThis as any).setTimeout(...a), clearTimeout: (...a: any[]) => (globalThis as any).clearTimeout(...a), dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined } });
// audio.ts:694 playOneShot 은 document.hidden 이면 바로 돌아가고, AudioContext 가 없으면 playTone 도 돌아간다(audio.ts:303-308).
Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: true, visibilityState: "hidden", addEventListener: () => undefined, removeEventListener: () => undefined } });

const chapter: any = contentLoader.getChapter("CH01");
const event = (id: string): any => chapter.events.find((e: any) => e.event_id === id);
const choice = (eventId: string, choiceId: string): any => event(eventId).choices.find((c: any) => c.choice_id === choiceId);
const S = () => useGameStore.getState() as any;
const qty = (id: string) => Number(S().inventory.find((e: any) => e.item_id === id)?.quantity ?? 0);
const stat = (k: string) => Number(S().stats[k] ?? 0);
const flag = (k: string) => S().flags[k] === true;
const snapshot = () => structuredClone(Object.fromEntries(Object.entries(S()).filter(([, v]) => typeof v !== "function")));
const baseline = snapshot();
const fresh = () => { useGameStore.setState(structuredClone(baseline) as any); if (S().currentChapterId !== "CH01") useGameStore.setState({ currentChapterId: "CH01" } as any); };
const rows: any[] = [];
const check = (name: string, ok: boolean, detail: any) => { rows.push({ name, ok, detail }); if (!ok) console.error("FAIL", name, JSON.stringify(detail)); };
// triggerEvent 는 event.node_id !== currentNodeId 이면 이동 예약만 하고 열지 않는다(eventRunner.ts:128). 노드를 맞추고,
// 이벤트 조건(옥상: relay 플래그)을 채운 뒤, 실제로 현재 이벤트가 됐는지 확인한다 — 그래야 completeEvent 가 돈다.
const open = (eventId: string) => {
  const e = event(eventId);
  useGameStore.setState({ currentNodeId: e.node_id } as any);
  if (eventId === "EV_CH01_ROOFTOP_SIGNAL") S().setFlag("ch01_relay_repaired", true);
  eventRunner.triggerEvent(eventId);
  if (S().currentEventId !== eventId) throw new Error(`event_not_opened:${eventId}:${S().currentEventId}:${S().currentScreenId}`);
};

// S1 옥상 유인 — 배터리 1개 보유
fresh(); S().addInventoryItem("itm_battery_pack", 1);
open("EV_CH01_ROOFTOP_SIGNAL");
const lure = choice("EV_CH01_ROOFTOP_SIGNAL", "ch01_signal_rooftop_lure");
check("S1.lure_selectable_with_battery", eventRunner.canSelectChoice(lure) === true, { battery: qty("itm_battery_pack") });
const truthBefore = stat("route.truth_score"), ampBefore = qty("itm_shortwave_amplifier");
eventRunner.selectChoice(lure);
check("S1.battery_consumed_once", qty("itm_battery_pack") === 0, { battery: qty("itm_battery_pack") });
check("S1.lure_flag_set", flag("ch01_rooftop_lure_set"), {});
check("S1.route_effects_like_cut", stat("route.truth_score") === truthBefore - 1 && qty("itm_shortwave_amplifier") === ampBefore + 1 && flag("ch01_broadcast_cut") && S().stats["route.truth"] === "silence", { truth: stat("route.truth_score"), amp: qty("itm_shortwave_amplifier"), route: S().stats["route.truth"] });
check("S1.rooftop_event_not_reopenable", eventRunner.canOpenEvent("EV_CH01_ROOFTOP_SIGNAL") === false, { visited: S().visitedEvents?.CH01?.EV_CH01_ROOFTOP_SIGNAL ?? S().visitedEvents?.EV_CH01_ROOFTOP_SIGNAL ?? null });
// S2 유인 상태에서 탈출 돌파 — 소음 +2 가 적용되지 않아야 한다
const noiseBefore = stat("noise");
open("EV_CH01_ESCAPE_RUN");
eventRunner.selectChoice(choice("EV_CH01_ESCAPE_RUN", "ch01_escape_fast"));
check("S2.escape_fast_no_noise_with_lure", stat("noise") === noiseBefore && flag("ch01_escape_route_ready"), { before: noiseBefore, after: stat("noise") });

// S3 유인 없이 탈출 돌파 — 소음 +2
fresh();
const n3 = stat("noise");
open("EV_CH01_ESCAPE_RUN");
eventRunner.selectChoice(choice("EV_CH01_ESCAPE_RUN", "ch01_escape_fast"));
check("S3.escape_fast_plus2_without_lure", stat("noise") === n3 + 2, { before: n3, after: stat("noise") });

// S4 정노아 동행 — 식량바 1개 보유
fresh(); S().addInventoryItem("itm_ration_bar", 1);
open("EV_CH01_EXIT_CHECK");
const escort = choice("EV_CH01_EXIT_CHECK", "ch01_exit_escort");
check("S4.escort_selectable_with_ration", eventRunner.canSelectChoice(escort) === true, { ration: qty("itm_ration_bar") });
const trustBefore = stat("trust.npc_jung_noah"), n4 = stat("noise");
eventRunner.selectChoice(escort);
check("S4.ration_consumed_once", qty("itm_ration_bar") === 0, { ration: qty("itm_ration_bar") });
check("S4.escort_flag_and_trust", flag("ch01_noah_escort") && stat("trust.npc_jung_noah") === trustBefore + 1, { trust: stat("trust.npc_jung_noah"), before: trustBefore });
check("S4.escort_noise_minus2", stat("noise") === Math.max(0, n4 - 2) || stat("noise") === n4 - 2, { before: n4, after: stat("noise") }); // 보정(APR-DGB-QUEST-004): 정노아가 조용한 길을 고른다
check("S4.exit_event_not_reopenable", eventRunner.canOpenEvent("EV_CH01_EXIT_CHECK") === false, {});

// S5 거절 경로 — 물자 0: 유료 잠김, 무료 형제 열림
fresh();
open("EV_CH01_ROOFTOP_SIGNAL");
check("S5.lure_locked_without_battery", eventRunner.canSelectChoice(lure) === false, { battery: qty("itm_battery_pack") });
check("S5.free_broadcast_choices_open", eventRunner.canSelectChoice(choice("EV_CH01_ROOFTOP_SIGNAL", "ch01_signal_keep_broadcast")) && eventRunner.canSelectChoice(choice("EV_CH01_ROOFTOP_SIGNAL", "ch01_signal_cut_broadcast")), {});
fresh();
open("EV_CH01_EXIT_CHECK");
check("S5.escort_locked_without_ration", eventRunner.canSelectChoice(escort) === false, { ration: qty("itm_ration_bar") });
check("S5.free_exit_choices_open", eventRunner.canSelectChoice(choice("EV_CH01_EXIT_CHECK", "ch01_exit_check")) && eventRunner.canSelectChoice(choice("EV_CH01_EXIT_CHECK", "ch01_exit_skip")), {});

// S6 상호 독립 — 유인 플래그는 동행 자격에, 동행 플래그는 탈출 가드에 영향이 없다
fresh(); S().setFlag("ch01_rooftop_lure_set", true);
open("EV_CH01_EXIT_CHECK");
check("S6.lure_flag_does_not_unlock_escort", eventRunner.canSelectChoice(escort) === false, {});
fresh(); S().setFlag("ch01_noah_escort", true);
const n6 = stat("noise");
open("EV_CH01_ESCAPE_RUN");
eventRunner.selectChoice(choice("EV_CH01_ESCAPE_RUN", "ch01_escape_fast"));
check("S6.escort_flag_does_not_discount_escape", stat("noise") === n6 + 2, { before: n6, after: stat("noise") });
fresh(); S().addInventoryItem("itm_ration_bar", 1); S().addInventoryItem("itm_battery_pack", 1);
open("EV_CH01_ROOFTOP_SIGNAL"); eventRunner.selectChoice(lure);
check("S6.lure_does_not_touch_ration", qty("itm_ration_bar") === 1 && qty("itm_battery_pack") === 0, { ration: qty("itm_ration_bar"), battery: qty("itm_battery_pack") });
open("EV_CH01_EXIT_CHECK"); eventRunner.selectChoice(escort);
check("S6.both_exchanges_in_one_run", flag("ch01_rooftop_lure_set") && flag("ch01_noah_escort") && qty("itm_ration_bar") === 0, {});

// S7 확정 지급 — 수색 선택지가 물자를 실제로 준다
fresh();
open("EV_CH01_CONCOURSE_SCAVENGE"); eventRunner.selectChoice(choice("EV_CH01_CONCOURSE_SCAVENGE", "ch01_scavenge_open"));
check("S7.scavenge_grants_battery", qty("itm_battery_pack") >= 1, { battery: qty("itm_battery_pack") });
fresh();
open("EV_CH01_EXTRACTION_PREP"); eventRunner.selectChoice(choice("EV_CH01_EXTRACTION_PREP", "ch01_extract_salvage"));
check("S7.salvage_grants_ration", qty("itm_ration_bar") >= 1, { ration: qty("itm_ration_bar") });

const pass = rows.every((r) => r.ok);
const report = { schema: "donggrol.p1_ch01_exchange_step5_verify.v1", pass, checks: rows.length, failed: rows.filter((r) => !r.ok).length, rows, engine: "apps/part1 store+eventRunner via scripts/lib/part1ContentFetchFixture", content_source: "public/runtime-content/part1/*" };
if (OUT) fs.writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ pass, checks: rows.length, failed: report.failed, failures: rows.filter((r) => !r.ok).map((r) => r.name) }, null, 2));
process.exit(pass ? 0 : 1);
