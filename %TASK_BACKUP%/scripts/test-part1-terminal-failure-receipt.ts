import assert from "node:assert/strict";
import path from "node:path";
import { buildPart1TerminalSignatureLedger } from "./lib/part1-terminal-signature-ledger.mjs";

const root = path.resolve(import.meta.dirname, "..");
const ledger = buildPart1TerminalSignatureLedger(root);
assert.equal(ledger.rows.length, 269);
assert.equal(new Set(ledger.rows.map((row) => row.signature_id)).size, 269);
assert.equal(ledger.rows.filter((row) => row.kind === "killed").length, 83);
assert.equal(ledger.rows.filter((row) => row.kind === "turned").length, 174);
assert.equal(ledger.rows.filter((row) => row.kind === "deadline").length, 12);
assert.equal(ledger.rows.some((row) => row.kind === "collapsed"), false);

const { buildTerminalFailureReceipt } = await import("../apps/part1/src/utils/terminalFailure");
const state = {
  currentChapterId: "CH03", currentNodeId: "JS-03", currentEventId: "EV_CH03_STAIR_AMBUSH", currentScreenId: "EVENT", prologueSeen: true,
  stats: { injury: 96, maxInjury: 100, infection: 12, maxInfection: 100, "trust.yoon_haein": 2 }, flags: { major_choice: true }, inventory: [{ item_id: "itm_fixture", quantity: 2 }], inventoryQuarantineDiagnostics: [], itemRuntimeReceipts: [], evidenceArchive: { itm_evidence: { itemId: "itm_evidence" } },
  day: 1, timeBlock: "오전", elapsedHours: 8, chapterEnteredAt: { CH03: 7 }, deadlineFlags: {}, failedQuestIds: [], missedQuestIds: [], questTerminalStates: {}, questResolutionReceipts: { qt: { outcome: "successful", choiceId: "choice", eventId: "event", chapterId: "CH03", elapsedHours: 8 } }, questReceiptSchemaVersion: 3, lastChoiceReceipt: null, lastChoiceSequence: 0, lastCombatRewardReceipt: null, combatRewardSequence: 0, restCount: 0, survivalLog: [], pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null,
  visitedNodes: ["JS-03"], completedEvents: ["EV_PRIOR"], chapterProgress: 1, fieldActionBudget: 1, safehouseRestBudgets: {}, battleState: null, failureState: null, saveSlots: {}, isInventoryOpen: false, isStatsOpen: false,
} as any;
const source = { sourceType: "choice_effect", riskSignal: "부상 +6", chapterId: "CH03", nodeId: "JS-03", eventId: "EV_CH03_STAIR_AMBUSH", choiceId: "ch03_fixture", effectPath: "choice.effects", effectIndex: 0 } as const;
const receipt = buildTerminalFailureReceipt(state, source, "injury", 96, 6, 100);
assert.equal(receipt.kind, "killed");
assert.deepEqual(receipt.exactCause, { axis: "injury", before: 96, delta: 6, after: 100, limit: 100 });
assert.equal(receipt.restartPoint.acknowledgementRequired, true);
assert.equal(receipt.lostState.completedEventCount, 1);
assert.equal(receipt.lostState.inventoryCount, 2);
assert.throws(() => buildTerminalFailureReceipt(state, undefined, "injury", 99, 1, 100), /critical_failure_source_missing/u);
const sourceFile = await import("node:fs").then((fs) => fs.readFileSync(path.join(root, "apps", "part1", "src", "screens", "FailureScreen.tsx"), "utf8"));
assert.match(sourceFile, /손실 내용을 확인했습니다/u);
assert.match(sourceFile, /모든 진행을 지우고 새 기록 시작/u);
assert.doesNotMatch(sourceFile, /회복되었습니다|되살아났|아이템을 복구/u);
console.log(`[part1-terminal-failure-receipt] PASS signatures=${ledger.rows.length} killed=83 turned=174 deadline=12 collapsed=0 fictional-recovery=0 silent-rollback=0`);
