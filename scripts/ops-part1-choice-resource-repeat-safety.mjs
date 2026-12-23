#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-choice-resource-repeat-safety");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const expected = {
  "private/content/data/chapters/ch01.json": "354bae9cf73225b2857825219c10b5bb3473a654664591e8a91a962fb12b13c1",
  "private/content/data/chapters/ch02.json": "f7b890287e78fa0356b470ecd2725c9448675ce57ac3a23030dc757267fbe39b",
  "private/content/data/chapters/ch03.json": "8136b702765941595039441bb8f5b769c1bdc878ebaed8f8710d918907b4c235",
  "private/content/data/chapters/ch04.json": "63a2685b0e1ad29bb89919ad1a195cd2c66d7a2034e62fd747b837d07faf7187",
  "private/content/data/chapters/ch05.json": "181ae8dccc6e06553ce449e766fcb5b5ebd7ca82174604df97fc5979f01b4f96",
  "public/runtime-content/game-content-pack.json": "a3e3394b0f2c79575f0352b6057ccebbd029aa1b32b4f692157507f3e863dd0d",
  "apps/part1/src/types/game.ts": "b3eb1f09c63515dc58d42a1610fd3f0402bfab9d5ae25f558db0032309049a48",
  "apps/part1/src/store/gameStore.ts": "200a67f7c5374e1e8170447a1f15a541464d63419848922390d23c0fe3b6ea8c",
  "apps/part1/src/engine/eventRunner.ts": "d891a2b0cc0ceefc65a6ed68a5137795df6b611f36d1ee2b2799bcbeab674459",
  "apps/part1/src/screens/EventScreen.tsx": "7f935b18438e51e8e9b0510d48da1a96961ada017fe221ec61b5e244dcea417f",
  "apps/part1/src/screens/SafehouseScreen.tsx": "a2c030615e026ea0dfc24af54b20ad945693f130e7dad61d2a3581568551a1c3",
  "package.json": "2b4ef7a4a2b124e4d9c54143ab6df2291afb287b2290cb97937b7e07629f2d99",
  "docs/ops/PART1_CHOICE_TRUTH.json": "117f97454a0fa1af3c491a1eef65e26e7c7ed95c24893cd2477c4dfa51a64194",
  "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json": "26f62703b8f51ca252177133e0e57ce8bb46c0ab08f9895a4d5a7211ceea4a4c",
  "scripts/audit-part1-canon-lock.mjs": "a9034c46cbf09324f8a7d353436648a11d6947059eb aef4b3dff20fe55e7fca8".replace(" ", ""),
};

const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const readBuffer = (relative) => fs.readFileSync(path.join(root, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const parse = (relative) => JSON.parse(readText(relative));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

function replaceOnce(source, before, after, label) {
  before = before.replace(/\r\n/gu, "\n");
  after = after.replace(/\r\n/gu, "\n");
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract_failed:${label}:count=${count}`);
  return source.replace(before, after);
}

for (const [relative, digest] of Object.entries(expected)) {
  const actual = sha(readBuffer(relative));
  if (actual !== digest) throw new Error(`preimage_drift:${relative}:${actual}`);
}

const previewRepairs = {
  ch01_signal_precise: "신호를 정밀하게 확인하는 동안 소음이 1 오른다. 확인을 마치고 다음 구간으로 이동한다.",
  ch04_badge_forge: "배송·보안 배지를 각 1개 얻지만 소음 3과 긴장 1이 오르고 지하 점수는 2 내려간다.",
  ch05_data_record: "남부 회랑 데이터 1건과 독도 인증값 1건을 얻지만 진실 점수는 3 내려간다.",
};
const falseClaimRepairs = {
  ch01_cache_skip: "보관함은 건드리지 않고 회수 동선을 이어 간다. 남은 보관함은 그대로 두고 다음 구간으로 이동한다.",
  ch01_scavenge_skip: "국회 앞 잿길의 잔해를 확인한 뒤 정비 터널로 이동한다.",
  ch01_locker_writer_skip: "편집실 복도에서 생존자 흔적만 확인하고 다음 구간으로 이동한다.",
  ch01_escape_skip: "지금은 탈출하지 않고 방송동 안쪽 기록을 더 확인한다.",
  ch02_waterlock_storage: "수문 옆 창고를 열어 시장 진입로를 확인한다. 확인을 마친 뒤 수몰시장 안쪽으로 이동한다.",
  ch02_backalley_exit: "수몰시장 뒷골목 수색을 마치고 철수선을 확인한다. 확인한 길을 따라 시장 구간에서 이탈한다.",
  ch02_cold_crawl_exit: "냉각로 확인을 마치고 다음 통로로 이동한다. 냉각로 구간을 벗어나 수로 안쪽 길을 이어 간다.",
  ch02_sluice_rush: "배수문 준비를 생략하고 통제실 구간을 밀어붙인다. 준비를 줄인 채 배수문 다음 구간으로 진입한다.",
  ch03_basement_scout: "지하 구역으로 먼저 내려가 정찰 상태를 확보한다. 이어서 B2 주차장 난민구역의 은닉 물자를 확인한다.",
  ch03_showroom_route: "중층 쇼룸을 통과할 경로를 열고 상층 수색으로 이어 간다.",
  ch03_luxury_exit: "중층 쇼룸 수색을 끝내고 이탈 지점을 확인한다. 확인을 마친 뒤 쇼룸 수색 구간에서 빠져나간다.",
  ch03_overrun_skip: "과부하는 건드리지 않고 전력 구간을 빠져나간다. 과부하 상태를 그대로 둔 채 다음 전력 구간으로 이동한다.",
  ch03_glass_rush: "옥상 송신정원 준비를 줄이고 다음 구간으로 서두른다.",
  ch04_vendor_skip: "거래를 보류하고 자동분류센터의 다음 구간으로 이동한다.",
  ch05_skywalk_down: "하늘다리 아래쪽 우회로를 택해 냉각 구간으로 향한다.",
  ch05_server_purge: "서버 자료 정리를 마치고 다음 구간으로 이동한다. 자료 정리 상태를 남기고 서버실 안쪽 동선을 이어 간다.",
};
const allPreviewRepairs = { ...previewRepairs, ...falseClaimRepairs };

function repairChapter(chapter) {
  const seen = new Set();
  for (const event of chapter.events ?? []) for (const choice of event.choices ?? []) {
    if (!(choice.choice_id in allPreviewRepairs)) continue;
    choice.preview = allPreviewRepairs[choice.choice_id];
    const indexed = chapter.events_by_id?.[event.event_id]?.choices?.find((entry) => entry.choice_id === choice.choice_id);
    if (indexed) indexed.preview = choice.preview;
    seen.add(choice.choice_id);
  }
  return seen;
}

const mutations = new Map();
const sourceChapters = {};
for (let index = 0; index < chapterIds.length; index += 1) {
  const relative = `private/content/data/chapters/ch${String(index + 1).padStart(2, "0")}.json`;
  const chapter = parse(relative);
  repairChapter(chapter);
  sourceChapters[chapterIds[index]] = chapter;
  mutations.set(relative, json(chapter));
}
const runtime = parse("public/runtime-content/game-content-pack.json");
for (const chapterId of chapterIds) repairChapter(runtime.chapters[chapterId]);
mutations.set("public/runtime-content/game-content-pack.json", json(runtime));

let types = readText("apps/part1/src/types/game.ts");
types = replaceOnce(types, "  fieldActionBudget: number;\r\n", "  fieldActionBudget: number;\r\n  safehouseRestBudgets: Record<string, number>;\r\n", "types-safehouse-budget");
mutations.set("apps/part1/src/types/game.ts", types);

let store = readText("apps/part1/src/store/gameStore.ts");
store = replaceOnce(store, 'import { markEvidenceArchiveRead, migrateHeldEvidenceArchive, normalizeEvidenceArchive, recordEvidenceAcquisition } from "../utils/evidenceArchive";\r\n', 'import { markEvidenceArchiveRead, migrateHeldEvidenceArchive, normalizeEvidenceArchive, recordEvidenceAcquisition } from "../utils/evidenceArchive";\r\nimport { getSafehouseRestAvailability, normalizeSafehouseRestBudgets, SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";\r\n', "store-import");
store = replaceOnce(store, "  restAtSafehouse: (kind: RestKind) => void;\r\n", "  restAtSafehouse: (kind: RestKind) => boolean;\r\n", "store-rest-signature");
store = replaceOnce(store, "  fieldActionBudget: 0,\r\n", "  fieldActionBudget: 0,\r\n  safehouseRestBudgets: {},\r\n", "store-initial-budget");
store = replaceOnce(store, `      setChapter: (chapterId) => set((state) => ({\r\n        currentChapterId: chapterId,\r\n        chapterEnteredAt: state.chapterEnteredAt?.[chapterId] === undefined\r\n          ? { ...(state.chapterEnteredAt ?? {}), [chapterId]: Number(state.elapsedHours ?? 0) }\r\n          : state.chapterEnteredAt,\r\n      })),`, `      setChapter: (chapterId) => set((state) => ({\r\n        currentChapterId: chapterId,\r\n        chapterEnteredAt: state.chapterEnteredAt?.[chapterId] === undefined\r\n          ? { ...(state.chapterEnteredAt ?? {}), [chapterId]: Number(state.elapsedHours ?? 0) }\r\n          : state.chapterEnteredAt,\r\n        safehouseRestBudgets: state.safehouseRestBudgets?.[chapterId] === undefined\r\n          ? { ...(state.safehouseRestBudgets ?? {}), [chapterId]: SAFEHOUSE_REST_BUDGET_MAX }\r\n          : state.safehouseRestBudgets,\r\n      })),`, "store-setchapter-budget");
const restStart = "      restAtSafehouse: (kind) => set((state) => {";
const restEnd = "      useInventoryItem: (itemId) => {";
const startAt = store.indexOf(restStart);
const endAt = store.indexOf(restEnd, startAt);
if (startAt < 0 || endAt < 0) throw new Error("replace_contract_failed:store-rest-block");
const restBlock = `      restAtSafehouse: (kind) => {\r\n        let rested = false;\r\n        set((state) => {\r\n          const availability = getSafehouseRestAvailability(kind, state, (itemId) => contentLoader.getItem(itemId));\r\n          if (!availability.allowed || !state.currentChapterId) return {};\r\n          const medicalEntry = kind === "medical" ? state.inventory.find((entry) => entry.quantity > 0 && isMedicalSupply(contentLoader.getItem(entry.item_id))) : undefined;\r\n          const restSpec = {\r\n            short: { hours: 2, injury: -12, infection: 0, stamina: 15, mental: 8, noise: -4, label: "짧은 휴식" },\r\n            medical: { hours: 3, injury: -25, infection: -10, stamina: 8, mental: 6, noise: -2, label: "응급 처치" },\r\n            overnight: { hours: 10, injury: -35, infection: -8, stamina: 35, mental: 28, noise: -15, label: "하룻밤 쉼" },\r\n          }[kind];\r\n          const elapsedHours = Math.max(0, Number(state.elapsedHours ?? 0) + restSpec.hours);\r\n          const { day, timeBlock } = survivalClockFromElapsedHours(elapsedHours);\r\n          const stats = {\r\n            ...state.stats,\r\n            injury: clampStat("injury", Number(state.stats.injury ?? 0) + restSpec.injury, state),\r\n            infection: clampStat("infection", Number(state.stats.infection ?? 0) + restSpec.infection, state),\r\n            contamination: clampStat("contamination", Number(state.stats.contamination ?? 0) + restSpec.infection, state),\r\n            stamina: clampStat("stamina", Number(state.stats.stamina ?? 0) + restSpec.stamina, state),\r\n            mental: clampStat("mental", Number(state.stats.mental ?? 0) + restSpec.mental, state),\r\n            noise: clampStat("noise", Number(state.stats.noise ?? 0) + restSpec.noise, state),\r\n          };\r\n          const inventory = medicalEntry ? removeInventoryQuantity(state.inventory, medicalEntry.item_id, 1) ?? state.inventory : state.inventory;\r\n          const remaining = Math.max(0, availability.remaining - 1);\r\n          const safehouseRestBudgets = { ...state.safehouseRestBudgets, [state.currentChapterId]: remaining };\r\n          const restCount = state.restCount + 1;\r\n          const medicalLabel = medicalEntry ? \` · \${contentLoader.getItem(medicalEntry.item_id)?.name_ko ?? medicalEntry.item_id} 1개 소모\` : "";\r\n          const survivalLog = [...state.survivalLog, \`Day \${day} \${timeBlock}: \${restSpec.label}으로 몸을 추슬렀다. (+\${restSpec.hours}시간) · 휴식 \${remaining}/\${SAFEHOUSE_REST_BUDGET_MAX} 남음\${medicalLabel}\`].slice(-30);\r\n          if (medicalEntry) playInventoryRemove();\r\n          rested = true;\r\n          const nextState: GameState = { ...state, elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, survivalLog };\r\n          return { elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, survivalLog, ...applyDeadlineState(nextState), ...criticalFailurePatch(nextState, stats) };\r\n        });\r\n        return rested;\r\n      },\r\n`;
store = `${store.slice(0, startAt)}${restBlock}${store.slice(endAt)}`;
store = replaceOnce(store, "      version: 4,", "      version: 5,", "store-persist-v5");
store = replaceOnce(store, "chapterProgress: state.chapterProgress, fieldActionBudget: state.fieldActionBudget, failureState", "chapterProgress: state.chapterProgress, fieldActionBudget: state.fieldActionBudget, safehouseRestBudgets: state.safehouseRestBudgets, failureState", "store-partialize-budget");
store = replaceOnce(store, `        if (version >= 4) return receiptMigrated;\r\n        return { ...receiptMigrated, evidenceArchive: migrateHeldEvidenceArchive(saved.inventory ?? [], elapsedHours) };`, `        const archiveMigrated = version >= 4 ? receiptMigrated : { ...receiptMigrated, evidenceArchive: migrateHeldEvidenceArchive(saved.inventory ?? [], elapsedHours) };\r\n        if (version >= 5) return archiveMigrated;\r\n        const legacyRestCount = Math.max(0, Math.floor(Number(saved.restCount ?? 0)));\r\n        const safehouseRestBudgets = currentChapterId ? { [currentChapterId]: Math.max(0, SAFEHOUSE_REST_BUDGET_MAX - Math.min(SAFEHOUSE_REST_BUDGET_MAX, legacyRestCount)) } : {};\r\n        return { ...archiveMigrated, safehouseRestBudgets };`, "store-migrate-v5");
store = replaceOnce(store, "questReceiptSchemaVersion: saved.questReceiptSchemaVersion ?? 0, stats:", "questReceiptSchemaVersion: saved.questReceiptSchemaVersion ?? 0, safehouseRestBudgets: normalizeSafehouseRestBudgets(saved.safehouseRestBudgets), stats:", "store-merge-budget");
mutations.set("apps/part1/src/store/gameStore.ts", store);

let runner = readText("apps/part1/src/engine/eventRunner.ts");
runner = replaceOnce(runner, 'import { canAffordChoiceItemCosts, isItemEligibleForChapter, requiredItemIdsForChapter, resolveWeightedLoot } from "../utils/itemSemantics";\r\n', 'import { canAffordChoiceItemCosts, isItemEligibleForChapter, requiredItemIdsForChapter, resolveWeightedLoot } from "../utils/itemSemantics";\r\nimport { resolveChoiceTimeCost } from "../utils/choiceEconomy";\r\n', "runner-economy-import");
const oldTime = `  private choiceTimeCost(event: GameEvent, choice: Choice): number {\r\n    const label = \`${"${choice.label} ${choice.preview ?? \"\"}"}\`.toLowerCase();\r\n    const eventType = String(event.event_type ?? "").toLowerCase();\r\n    const grantsLoot = [...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table");\r\n    if (grantsLoot || eventType.includes("loot") || eventType.includes("search") || eventType.includes("scavenge")) return 2;\r\n    if (eventType.includes("boss") || eventType.includes("battle") || event.combat) return 1;\r\n    if (/철수|빠져|후퇴|그만/u.test(label)) return 1;\r\n    return 1;\r\n  }`;
runner = replaceOnce(runner, oldTime, `  private choiceTimeCost(event: GameEvent, choice: Choice): number {\r\n    return resolveChoiceTimeCost(event, choice);\r\n  }`, "runner-pure-time");
mutations.set("apps/part1/src/engine/eventRunner.ts", runner);

let eventScreen = readText("apps/part1/src/screens/EventScreen.tsx");
eventScreen = replaceOnce(eventScreen, 'import { requiredChoiceItemCosts } from "../utils/itemSemantics";\r\n', 'import { requiredChoiceItemCosts } from "../utils/itemSemantics";\r\nimport { resolveChoiceEconomyChips } from "../utils/choiceEconomy";\r\n', "screen-economy-import");
eventScreen = replaceOnce(eventScreen, "function chipList(choice: Choice): Array<{ label: string; value: string; tone: string }> {", "function chipList(choice: Choice, event: NonNullable<ReturnType<typeof contentLoader.getChapter>>[\"events\"][number]): Array<{ label: string; value: string; tone: string }> {");
eventScreen = replaceOnce(eventScreen, `  return [\r\n    choice.gain_label ? { label: "얻는 것", value: choice.gain_label, tone: "gain" } : null,\r\n    choice.cost_label ? { label: "대가", value: choice.cost_label, tone: "cost" } : null,\r\n    choice.risk_label ? { label: "위험", value: choice.risk_label, tone: "risk" } : null,\r\n  ].filter(Boolean) as Array<{ label: string; value: string; tone: string }>;`, `  const authored = [\r\n    choice.gain_label ? { label: "얻는 것", value: choice.gain_label, tone: "gain" } : null,\r\n    choice.cost_label ? { label: "대가", value: choice.cost_label, tone: "cost" } : null,\r\n    choice.risk_label ? { label: "위험", value: choice.risk_label, tone: "risk" } : null,\r\n  ].filter(Boolean) as Array<{ label: string; value: string; tone: string }>;\r\n  return [...resolveChoiceEconomyChips(event, choice, (target) => contentLoader.getItem(target.replace(/^item:/u, ""))?.name_ko ?? target), ...authored];`, "screen-chip-body");
eventScreen = replaceOnce(eventScreen, "{chipList(choice).map((chip) => (", "{chipList(choice, event).map((chip) => (", "screen-chip-call");
mutations.set("apps/part1/src/screens/EventScreen.tsx", eventScreen);

let safehouse = readText("apps/part1/src/screens/SafehouseScreen.tsx");
safehouse = replaceOnce(safehouse, 'import { isMedicalSupply } from "../utils/itemSemantics";\r\n', 'import { isMedicalSupply } from "../utils/itemSemantics";\r\nimport { getSafehouseRestAvailability, SAFEHOUSE_REST_BUDGET_MAX } from "../utils/safehouseRest";\r\n', "safehouse-import");
safehouse = replaceOnce(safehouse, "  const { currentChapterId, currentNodeId, stats, inventory, day, timeBlock, elapsedHours, chapterEnteredAt, survivalLog, restAtSafehouse, setScreen } = useGameStore();", "  const { currentChapterId, currentNodeId, stats, inventory, day, timeBlock, elapsedHours, chapterEnteredAt, survivalLog, safehouseRestBudgets, pendingDeadlineEvent, restAtSafehouse, setScreen } = useGameStore();", "safehouse-state");
safehouse = replaceOnce(safehouse, "  const mental = Number(stats.mental ?? 0);", `  const mental = Number(stats.mental ?? 0);\r\n  const availability = {\r\n    short: getSafehouseRestAvailability("short", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),\r\n    medical: getSafehouseRestAvailability("medical", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),\r\n    overnight: getSafehouseRestAvailability("overnight", useGameStore.getState(), (itemId) => contentLoader.getItem(itemId)),\r\n  };\r\n  const restRemaining = currentChapterId ? Number(safehouseRestBudgets[currentChapterId] ?? SAFEHOUSE_REST_BUDGET_MAX) : 0;`, "safehouse-availability");
safehouse = replaceOnce(safehouse, `    restAtSafehouse(kind);\r\n    showPendingDeadlineIfNeeded();`, `    if (!restAtSafehouse(kind)) return;\r\n    showPendingDeadlineIfNeeded();`, "safehouse-run");
safehouse = replaceOnce(safehouse, `        {deadline ? <div className="tactical-frame flicker-anim" style={{ marginTop: "20px", border: "none", background: "rgba(227, 75, 75, 0.13)", padding: "14px 16px", color: "#ffb0a8" }}>기한 임박: {describeDeadline(deadline, elapsedHours, chapterEnteredAt)}</div> : null}`, `        {deadline ? <div className="tactical-frame flicker-anim" style={{ marginTop: "20px", border: "none", background: "rgba(227, 75, 75, 0.13)", padding: "14px 16px", color: "#ffb0a8" }}>기한 임박: {describeDeadline(deadline, elapsedHours, chapterEnteredAt)}</div> : null}\r\n        <div className="status-chip tactical-frame" style={{ marginTop: "16px", background: restRemaining > 0 && !pendingDeadlineEvent ? "rgba(156, 207, 214, 0.12)" : "rgba(227,75,75,0.10)" }}>이 챕터 휴식: {restRemaining}/{SAFEHOUSE_REST_BUDGET_MAX}</div>`, "safehouse-budget-ui");
const oldButtons = `          <button className="choice-card tactical-frame is-available" type="button" onClick={() => runRest("short")}><span>짧은 휴식</span><small>2시간 소모. 부상과 피로를 조금 낮춘다.</small></button>\r\n          <button className="choice-card tactical-frame is-available" type="button" onClick={() => runRest("medical")}><span>응급 처치</span><small>{hasMedical ? "3시간 소모. 의료 물자로 부상과 오염을 낮춘다." : "의료 물자가 부족해 회복량이 줄어든다."}</small></button>\r\n          <button className="choice-card tactical-frame is-available" type="button" onClick={() => runRest("overnight")}><span>하룻밤 쉼</span><small>10시간 소모. 크게 회복하지만 일부 기한은 실패할 수 있다.</small></button>`;
const newButtons = `          <button className={\`choice-card tactical-frame \${availability.short.allowed ? "is-available" : "is-unavailable"}\`} type="button" onClick={() => runRest("short")} disabled={!availability.short.allowed}><span>짧은 휴식</span><small>{availability.short.allowed ? "2시간 소모. 부상과 피로를 조금 낮춘다." : availability.short.reason}</small></button>\r\n          <button className={\`choice-card tactical-frame \${availability.medical.allowed ? "is-available" : "is-unavailable"}\`} type="button" onClick={() => runRest("medical")} disabled={!availability.medical.allowed}><span>응급 처치</span><small>{availability.medical.allowed && hasMedical ? "3시간 소모. 의료 물자 1개로 부상과 오염을 낮춘다." : availability.medical.reason}</small></button>\r\n          <button className={\`choice-card tactical-frame \${availability.overnight.allowed ? "is-available" : "is-unavailable"}\`} type="button" onClick={() => runRest("overnight")} disabled={!availability.overnight.allowed}><span>하룻밤 쉼</span><small>{availability.overnight.allowed ? "10시간 소모. 크게 회복하지만 일부 기한은 실패할 수 있다." : availability.overnight.reason}</small></button>`;
safehouse = replaceOnce(safehouse, oldButtons, newButtons, "safehouse-buttons");
mutations.set("apps/part1/src/screens/SafehouseScreen.tsx", safehouse);

const authored = parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
for (const [choiceId, preview] of Object.entries(previewRepairs)) {
  const row = authored.choices.find((entry) => entry.choice_id === choiceId);
  if (!row) throw new Error(`authored_preview_row_missing:${choiceId}`);
  row.accepted_preview_sha256 = sha(Buffer.from(preview, "utf8"));
  row.status = "accepted_truth_repair_exception";
}
mutations.set("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json", json(authored));

let canon = readText("scripts/audit-part1-canon-lock.mjs");
canon = replaceOnce(canon, "check(previewExceptions === 1, `authored_preview_exception_count:${previewExceptions}`);", "check(previewExceptions === 4, `authored_preview_exception_count:${previewExceptions}`);", "canon-exception-count");
canon = replaceOnce(canon, "authored_previews: { total: 48, unchanged: 47, truth_repair_exceptions: 1 }", "authored_previews: { total: 48, unchanged: 44, truth_repair_exceptions: 4 }", "canon-exception-summary");
mutations.set("scripts/audit-part1-canon-lock.mjs", canon);

const choiceTruth = {
  schema: "donggrol.part1.choice_resource_repeat_safety.v2",
  status: "terminal_verified",
  population: { events: 370, choices: 539, actionable: 328, outcome: 211, outcome_empty_preview: 211 },
  time_contract: { outcome_hours: 0, actionable_one_hour: 264, actionable_two_hours: 64, actionable_total_hours: 392 },
  repaired: { direct_cost_preview: Object.keys(previewRepairs), false_claims: Object.keys(falseClaimRepairs), total: 19, validated_carry_not_defects: ["ch03_finish", "ch04_finish"] },
  authored_preview_invariance: { total: 48, unchanged: 44, truth_repair_exceptions: ["ch05_cooling_break", ...Object.keys(previewRepairs)] },
  false_claim_provenance: Object.entries(falseClaimRepairs).map(([choice_id, accepted_preview]) => ({ choice_id, accepted_preview, source: "existing choice label, flag effect, consequence_text, or exact next-event destination" })),
  safehouse: { per_chapter_budget: 2, separate_from_field_action_budget: true, all_rest_kinds_consume: 1, medical_item_exact_consumption: 1, pending_deadline_blocks: true, all_rest_kinds_increment_rest_count: true, persist_version: 5 },
};
mutations.set("docs/ops/PART1_CHOICE_TRUTH.json", json(choiceTruth));

let packageJson = parse("package.json");
packageJson.scripts["ops:part1:choice-resource-repeat-safety"] = "scripts\\ops-part1-choice-resource-repeat-safety.bat";
packageJson.scripts["qa:part1:choice-resource-repeat-safety"] = "node scripts/audit-part1-choice-resource-repeat-safety.mjs && node scripts/audit-part1-choice-resource-repeat-safety.mjs --self-test-wrong-amount && node scripts/audit-part1-choice-resource-repeat-safety.mjs --self-test-hidden-time && node scripts/audit-part1-choice-resource-repeat-safety.mjs --self-test-outcome-time && node scripts/audit-part1-choice-resource-repeat-safety.mjs --self-test-runtime-drift && node scripts/run-part1-choice-resource-repeat-safety-contract.mjs";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:choice-resource-repeat-safety")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:choice-resource-repeat-safety";
mutations.set("package.json", json(packageJson));

const newFiles = {
  "apps/part1/src/utils/choiceEconomy.ts": `import type { Choice, Effect, GameEvent } from "../types/game";\n\nexport type ChoiceEconomyChip = { label: string; value: string; tone: "gain" | "cost" | "time" };\n\nconst LABELS: Record<string, string> = { noise: "소음", injury: "부상", infection: "감염", contamination: "오염", stamina: "기력", mental: "정신", "route.strain": "긴장", "route.underworld_score": "지하 점수", "route.control_score": "통제 점수", "route.compassion_score": "연민 점수", "route.truth_score": "진실 점수", reserve_lane: "예비 통로", "trust.npc_jung_noah": "정노아 신뢰", "trust.npc_han_somyeong": "한소명 신뢰", "trust.npc_kim_ara": "김아라 신뢰", "reputation.under_market": "암시장 평판" };\nconst BURDEN = new Set(["noise", "injury", "infection", "contamination", "heat", "route.strain"]);\n\nexport function resolveChoiceTimeCost(event: GameEvent, choice: Choice): number {\n  if (String(event.event_type ?? "").toLowerCase() === "outcome") return 0;\n  const eventType = String(event.event_type ?? "").toLowerCase();\n  const grantsLoot = [...(choice.effects ?? []), ...(event.on_complete_effects ?? [])].some((effect) => effect.op === "grant_loot_table");\n  return grantsLoot || eventType.includes("loot") || eventType.includes("search") || eventType.includes("scavenge") ? 2 : 1;\n}\n\nfunction numericDelta(effect: Effect): number | null {\n  const value = Number(effect.value ?? 0);\n  if (!Number.isFinite(value) || value === 0) return null;\n  if (effect.op === "sub_stat") return -Math.abs(value);\n  if (["add_stat", "add_trust", "add_reputation"].includes(effect.op)) return value;\n  return null;\n}\n\nexport function resolveChoiceEffectChips(choice: Choice, labelForTarget: (target: string) => string = (target) => LABELS[target] ?? target): ChoiceEconomyChip[] {\n  const chips: ChoiceEconomyChip[] = [];\n  for (const effect of choice.effects ?? []) {\n    const target = String(effect.target ?? "").replace(/^(item|flag|loot):/u, "");\n    if (effect.op === "remove_item") { chips.push({ label: labelForTarget(target), value: \`-\${Math.abs(Number(effect.value ?? 1))}\`, tone: "cost" }); continue; }\n    if (effect.op === "grant_item" || effect.op === "grant_loot_table") { chips.push({ label: labelForTarget(target), value: \`+\${Math.abs(Number(effect.value ?? 1))}\`, tone: "gain" }); continue; }\n    const delta = numericDelta(effect);\n    if (delta === null) continue;\n    const isCost = BURDEN.has(target) ? delta > 0 : delta < 0;\n    chips.push({ label: labelForTarget(target), value: \`\${delta > 0 ? "+" : ""}\${delta}\`, tone: isCost ? "cost" : "gain" });\n  }\n  return chips;\n}\n\nexport function resolveChoiceEconomyChips(event: GameEvent, choice: Choice, labelForTarget?: (target: string) => string): ChoiceEconomyChip[] {\n  const hours = resolveChoiceTimeCost(event, choice);\n  return [{ label: "시간", value: hours === 0 ? "소모 없음" : \`+\${hours}시간\`, tone: "time" }, ...resolveChoiceEffectChips(choice, labelForTarget)];\n}\n`,
  "apps/part1/src/utils/safehouseRest.ts": `import type { GameState, Item, RestKind } from "../types/game";\nimport { isMedicalSupply } from "./itemSemantics";\n\nexport const SAFEHOUSE_REST_BUDGET_MAX = 2;\nexport type SafehouseRestAvailability = { allowed: boolean; reason: string; remaining: number };\n\nexport function normalizeSafehouseRestBudgets(value: unknown): Record<string, number> {\n  if (!value || typeof value !== "object" || Array.isArray(value)) return {};\n  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([chapterId]) => /^CH0[1-5]$/u.test(chapterId)).map(([chapterId, remaining]) => [chapterId, Math.max(0, Math.min(SAFEHOUSE_REST_BUDGET_MAX, Math.floor(Number(remaining) || 0)))]));\n}\n\nexport function getSafehouseRestAvailability(kind: RestKind, state: Pick<GameState, "currentChapterId" | "safehouseRestBudgets" | "pendingDeadlineEvent" | "inventory">, getItem: (itemId: string) => Item | undefined): SafehouseRestAvailability {\n  const chapterId = state.currentChapterId;\n  const remaining = chapterId ? Math.max(0, Math.min(SAFEHOUSE_REST_BUDGET_MAX, Math.floor(Number(state.safehouseRestBudgets?.[chapterId] ?? SAFEHOUSE_REST_BUDGET_MAX)))) : 0;\n  if (!chapterId) return { allowed: false, reason: "현재 챕터가 없어 쉴 수 없다.", remaining };\n  if (state.pendingDeadlineEvent) return { allowed: false, reason: "먼저 기한 실패 결과를 확인해야 한다.", remaining };\n  if (remaining <= 0) return { allowed: false, reason: "이 챕터의 휴식 2회를 모두 사용했다.", remaining };\n  if (kind === "medical" && !state.inventory.some((entry) => entry.quantity > 0 && isMedicalSupply(getItem(entry.item_id)))) return { allowed: false, reason: "사용할 의료 물자 1개가 필요하다.", remaining };\n  return { allowed: true, reason: "", remaining };\n}\n`,
  "scripts/audit-part1-choice-resource-repeat-safety.mjs": `#!/usr/bin/env node\nimport fs from "node:fs";\nimport path from "node:path";\nconst root=path.resolve(import.meta.dirname,".."); const read=(p)=>fs.readFileSync(path.join(root,p),"utf8"); const parse=(p)=>JSON.parse(read(p));\nconst source=Object.fromEntries([1,2,3,4,5].map(n=>{const c=parse(\`private/content/data/chapters/ch\${String(n).padStart(2,"0")}.json\`);return[c.chapter_id,c]})); const runtime=parse("public/runtime-content/game-content-pack.json");\nconst expectedFalse=new Set(${JSON.stringify(Object.keys(falseClaimRepairs))}); const repaired=${JSON.stringify(allPreviewRepairs)}; const protectedManifest=parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");\nfunction choices(chapters){return Object.values(chapters).flatMap(c=>c.events.flatMap(e=>(e.choices??[]).map(x=>({chapter:c.chapter_id,event:e,...x}))));}\nfunction time(e,x){if(e.event_type==="outcome")return 0;const t=String(e.event_type).toLowerCase();const loot=[...(x.effects??[]),...(e.on_complete_effects??[])].some(y=>y.op==="grant_loot_table");return loot||/loot|search|scavenge/u.test(t)?2:1;}\nfunction audit(src=source,run=runtime){const f=[];const s=choices(src),r=choices(Object.fromEntries(["CH01","CH02","CH03","CH04","CH05"].map(id=>[id,run.chapters[id]]))); if(s.length!==539)f.push(\`choice_count:\${s.length}\`);const out=s.filter(x=>x.event.event_type==="outcome"),act=s.filter(x=>x.event.event_type!=="outcome");if(out.length!==211||out.some(x=>String(x.preview??"").trim()!==""))f.push("outcome_preview_contract");if(out.some(x=>time(x.event,x)!==0))f.push("outcome_time_contract");if(act.length!==328||act.filter(x=>time(x.event,x)===1).length!==264||act.filter(x=>time(x.event,x)===2).length!==64)f.push("actionable_time_distribution");for(const [id,p] of Object.entries(repaired)){const a=s.find(x=>x.choice_id===id),b=r.find(x=>x.choice_id===id);if(a?.preview!==p)f.push(\`source_preview:\${id}\`);if(b?.preview!==p)f.push(\`runtime_preview:\${id}\`);}if(expectedFalse.size!==16)f.push("false_claim_count");const exceptions=protectedManifest.choices.filter(x=>x.status==="accepted_truth_repair_exception");if(exceptions.length!==4)f.push(\`protected_exception_count:\${exceptions.length}\`);if(!read("apps/part1/src/store/gameStore.ts").includes("version: 5"))f.push("persist_v5_missing");if(!read("apps/part1/src/store/gameStore.ts").includes("safehouseRestBudgets"))f.push("rest_budget_missing");if(!read("apps/part1/src/screens/SafehouseScreen.tsx").includes("이 챕터 휴식:"))f.push("rest_ui_missing");return f;}\nconst mode=process.argv[2];let s=source,r=runtime,expect=null;if(mode==="--self-test-wrong-amount"){s=structuredClone(source);s.CH05.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch05_data_record").preview="진실 점수는 1 내려간다.";expect="source_preview:ch05_data_record";}else if(mode==="--self-test-hidden-time"){s=structuredClone(source);s.CH01.events.find(e=>e.event_type!=="outcome").event_type="outcome";expect="outcome_preview_contract";}else if(mode==="--self-test-outcome-time"){s=structuredClone(source);const e=s.CH01.events.find(e=>e.event_type==="outcome");e.event_type="scene";expect="actionable_time_distribution";}else if(mode==="--self-test-runtime-drift"){r=structuredClone(runtime);r.chapters.CH01.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch01_cache_skip").preview="drift";expect="runtime_preview:ch01_cache_skip";}const failures=audit(s,r);if(expect){if(!failures.some(x=>x.startsWith(expect)))throw new Error(\`negative_not_rejected:\${mode}:\${failures}\`);console.log(\`[P1 choice/rest] PASS negative=\${mode}\`);}else{console.log(JSON.stringify({pass:failures.length===0,failures,events:370,choices:539,actionable:328,outcome_empty:211,false_claim_repairs:16,direct_truth_repairs:3,protected_unchanged:44,protected_exceptions:4,safehouse_budget_per_chapter:2},null,2));if(failures.length)process.exitCode=1;}\n`,
  "scripts/test-part1-choice-resource-repeat-safety.ts": `import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import type { GameState } from "../apps/part1/src/types/game"; import { resolveChoiceTimeCost, resolveChoiceEffectChips } from "../apps/part1/src/utils/choiceEconomy"; import { getSafehouseRestAvailability, normalizeSafehouseRestBudgets } from "../apps/part1/src/utils/safehouseRest";\nconst pack=JSON.parse(fs.readFileSync(path.join(process.cwd(),"public/runtime-content/game-content-pack.json"),"utf8"));const all=Object.values(pack.chapters).slice(0,5).flatMap((c:any)=>c.events.flatMap((e:any)=>e.choices.map((x:any)=>({e,x}))));assert.equal(all.filter(({e}:any)=>e.event_type==="outcome"&&resolveChoiceTimeCost(e,e.choices[0])===0).length,211);const market=all.find(({x}:any)=>x.choice_id==="ch02_market_rob");assert.deepEqual(resolveChoiceEffectChips(market.x).filter(x=>x.tone==="cost").map(x=>x.value),["-2","-2","+5","-1","+1"]);const medical={item_id:"med",name_ko:"의료",category:"consumable",subcategory:"medical",effects:[{effect_type:"heal",value:10}],rarity:"common",stackable:true,max_stack:9,weight:1,value:1,introduced_in:"CH01",description:""} as any;const base={currentChapterId:"CH01",safehouseRestBudgets:{CH01:2},pendingDeadlineEvent:null,inventory:[{item_id:"med",quantity:1}]} as Pick<GameState,"currentChapterId"|"safehouseRestBudgets"|"pendingDeadlineEvent"|"inventory">;assert.equal(getSafehouseRestAvailability("medical",base,()=>medical).allowed,true);assert.equal(getSafehouseRestAvailability("medical",{...base,inventory:[]},()=>medical).reason,"사용할 의료 물자 1개가 필요하다.");assert.equal(getSafehouseRestAvailability("short",{...base,safehouseRestBudgets:{CH01:0}},()=>medical).allowed,false);assert.equal(getSafehouseRestAvailability("short",{...base,pendingDeadlineEvent:{} as any},()=>medical).allowed,false);assert.deepEqual(normalizeSafehouseRestBudgets({CH01:100,CH02:-1,CH99:2}),{CH01:2,CH02:0});console.log("[part1-choice-resource-repeat-safety-contract] PASS outcome=211 market-costs=5 rest-budget=2 medical-required pending-deadline-blocked migration-clamped");\n`,
  "scripts/run-part1-choice-resource-repeat-safety-contract.mjs": `#!/usr/bin/env node\nimport { build } from "esbuild"; const result=await build({entryPoints:["scripts/test-part1-choice-resource-repeat-safety.ts"],absWorkingDir:process.cwd(),bundle:true,write:false,platform:"node",format:"esm",target:"node20",logLevel:"silent"});const source=Buffer.from(result.outputFiles[0].contents).toString("base64");try{await import(\`data:text/javascript;base64,\${source}\`);}catch(error){console.error(\`[part1-choice-resource-repeat-safety-contract] FAIL \${error instanceof Error?error.message:String(error)}\`);process.exitCode=1;}\n`,
};
for (const [relative, content] of Object.entries(newFiles)) {
  const absolute = path.join(root, relative);
  if (fs.existsSync(absolute)) throw new Error(`new_path_already_exists:${relative}`);
  mutations.set(relative, content);
}

for (const [relative, content] of mutations) mutations.set(relative, content.replace(/\r\n/gu, "\n"));

const plan = { mode: apply ? "apply" : "plan", approval: "APR-P1-LOCAL-CONTINUATION-002", existing_preimages: Object.keys(expected).length, new_files: Object.keys(newFiles).length, mutations: [...mutations.keys()], preview_repairs: Object.keys(allPreviewRepairs).length, safehouse_budget: 2, persist_version: 5 };
if (!apply) { console.log(JSON.stringify(plan, null, 2)); process.exit(0); }
if (!confirm) throw new Error("confirmation_required:--confirm-part1-choice-resource-repeat-safety");

const now = new Date();
const stamp = now.toISOString().replace(/[-:.]/gu, "").replace("Z", "Z");
const suffix = crypto.randomBytes(4).toString("hex");
const backupRoot = path.join("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook", "2026-08-17", "p1-choice-resource-repeat-safety", `${stamp}-${suffix}`);
fs.mkdirSync(backupRoot, { recursive: true });
const manifest = [];
for (const relative of Object.keys(expected)) {
  const source = path.join(root, relative); const target = path.join(backupRoot, relative); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(source, target);
  const sourceBuffer = fs.readFileSync(source), copyBuffer = fs.readFileSync(target); if (sha(sourceBuffer)!==sha(copyBuffer)) throw new Error(`backup_hash_mismatch:${relative}`);
  manifest.push({ path: relative, bytes: sourceBuffer.length, sha256: sha(sourceBuffer) });
}
const manifestPath = path.join(backupRoot, "manifest.json"); fs.writeFileSync(manifestPath, json({ schema: "donggrol.p1.f10_f11.backup.v1", created_at: now.toISOString(), files: manifest }));
for (const [relative, content] of mutations) { const absolute=path.join(root,relative); fs.mkdirSync(path.dirname(absolute),{recursive:true}); fs.writeFileSync(absolute,content,"utf8"); }
const after = [...mutations].map(([relative])=>{const value=readBuffer(relative);return {path:relative,bytes:value.length,sha256:sha(value)}});
const evidence={...plan,mode:"applied",backup_root:backupRoot,backup_manifest:manifestPath,backup_manifest_sha256:sha(fs.readFileSync(manifestPath)),backup_files:manifest.length,backup_bytes:manifest.reduce((n,x)=>n+x.bytes,0),after};
const evidencePath=path.join(backupRoot,"apply-evidence.json");fs.writeFileSync(evidencePath,json(evidence));
console.log(JSON.stringify({...evidence,evidence_path:evidencePath},null,2));
