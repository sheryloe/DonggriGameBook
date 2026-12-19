#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildPart1TerminalSignatureLedger } from "./lib/part1-terminal-signature-ledger.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-terminal-failure-ledger");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-terminal-failure-ledger";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const readLf = (relative) => readText(relative).replaceAll("\r\n", "\n");
const textBuffer = (relative, body) => Buffer.from(existsSync(path.resolve(ROOT, relative)) && readText(relative).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

function buildMutations() {
  const outputs = new Map();
  outputs.set("apps/part1/src/utils/terminalFailure.ts", readBuffer("scripts/templates/p1-terminal-failure-ledger/terminalFailure.ts"));
  outputs.set("apps/part1/src/screens/FailureScreen.tsx", readBuffer("scripts/templates/p1-terminal-failure-ledger/FailureScreen.tsx"));
  outputs.set("docs/ops/PART1_TERMINAL_FAILURE_LEDGER.json", Buffer.from(jsonText(buildPart1TerminalSignatureLedger(ROOT))));

  let types = readLf("apps/part1/src/types/game.ts");
  types = replaceOnce(types, "export interface FailureState {\n  kind: \"turned\" | \"killed\" | \"collapsed\";", `export type CriticalFailureSourceType =
  | "choice_effect"
  | "event_on_enter"
  | "event_on_complete"
  | "combat_victory_effect"
  | "combat_defeat_effect"
  | "combat_exposure"
  | "travel_contamination"
  | "combat_defeat_postcheck";

export interface CriticalFailureSource {
  sourceType: CriticalFailureSourceType;
  riskSignal: string;
  chapterId: string | null;
  nodeId: string | null;
  eventId: string | null;
  choiceId: string | null;
  effectPath?: string;
  effectIndex?: number;
  patternId?: string;
  connectionTo?: string;
}

export interface TerminalFailureReceipt {
  schemaVersion: 1;
  receiptId: string;
  kind: "turned" | "killed";
  source: CriticalFailureSource;
  exactCause: { axis: "injury" | "infection"; before: number; delta: number; after: number; limit: number };
  lostState: { stateHash: string; majorChoiceHash: string; completedEventCount: number; resolvedQuestCount: number; terminalQuestCount: number; relationshipHash: string; inventoryHash: string; inventoryCount: number; evidenceArchiveHash: string; evidenceCount: number };
  restartPoint: { mode: "fresh_run"; chapterId: "CH01"; screenId: "BRIEFING"; acknowledgementRequired: true };
}

export interface FailureState {
  kind: "turned" | "killed" | "collapsed";`, "failure-types");
  types = replaceOnce(types, "  nodeId: string | null;\n}\n\nexport interface BattleState", "  nodeId: string | null;\n  receipt?: TerminalFailureReceipt | null;\n}\n\nexport interface BattleState", "failure-receipt");
  outputs.set("apps/part1/src/types/game.ts", textBuffer("apps/part1/src/types/game.ts", types));

  let store = readLf("apps/part1/src/store/gameStore.ts");
  store = replaceOnce(store, "BattleState, Chapter, Choice, CombatRewardReceipt, EvidenceArchiveSource, GameEvent, GameState, LastChoiceReceipt, RestKind", "BattleState, Chapter, Choice, CombatRewardReceipt, CriticalFailureSource, EvidenceArchiveSource, GameEvent, GameState, LastChoiceReceipt, RestKind", "store-type-import");
  store = replaceOnce(store, 'import { createPart1SafeStateStorage } from "./part1SafeStorage";', 'import { createPart1SafeStateStorage } from "./part1SafeStorage";\nimport { buildTerminalFailureReceipt } from "../utils/terminalFailure";', "store-receipt-import");
  store = replaceOnce(store, "  updateStat: (key: string, delta: number) => void;", "  updateStat: (key: string, delta: number, source?: CriticalFailureSource) => void;", "update-stat-type");
  store = replaceOnce(store, "function criticalFailurePatch(state: GameState, stats: GameState[\"stats\"]): Partial<GameState> {\n  const lifecycle = () => failCurrentMainQuest(contentLoader.getChapter(state.currentChapterId ?? \"\"), { ...state, stats });", `function criticalFailurePatch(state: GameState, stats: GameState["stats"], source: CriticalFailureSource | undefined): Partial<GameState> {
  const lifecycle = () => failCurrentMainQuest(contentLoader.getChapter(state.currentChapterId ?? ""), { ...state, stats });` , "critical-function");
  store = replaceOnce(store, "        nodeId: state.currentNodeId,\n      },\n    };\n  }\n  if (Number(stats.injury", "        nodeId: state.currentNodeId,\n        receipt: buildTerminalFailureReceipt(state, source, \"infection\", Number(state.stats.infection ?? 0), Number(stats.infection ?? 0) - Number(state.stats.infection ?? 0), Number(stats.infection ?? 0)),\n      },\n    };\n  }\n  if (Number(stats.injury", "infection-receipt");
  store = replaceOnce(store, "        nodeId: state.currentNodeId,\n      },\n    };\n  }\n  return {};", "        nodeId: state.currentNodeId,\n        receipt: buildTerminalFailureReceipt(state, source, \"injury\", Number(state.stats.injury ?? 0), Number(stats.injury ?? 0) - Number(state.stats.injury ?? 0), Number(stats.injury ?? 0)),\n      },\n    };\n  }\n  return {};", "injury-receipt");
  store = replaceOnce(store, "      updateStat: (key, delta) => set((state) => {\n        const current = Number(state.stats[key] ?? 0);\n        const stats = { ...state.stats, [key]: clampStat(key, current + delta, state) };\n        return { stats, ...criticalFailurePatch(state, stats) };\n      }),", "      updateStat: (key, delta, source) => set((state) => {\n        const current = Number(state.stats[key] ?? 0);\n        const stats = { ...state.stats, [key]: clampStat(key, current + delta, state) };\n        return { stats, ...criticalFailurePatch(state, stats, source) };\n      }),", "update-stat-runtime");
  outputs.set("apps/part1/src/store/gameStore.ts", textBuffer("apps/part1/src/store/gameStore.ts", store));

  let runner = readLf("apps/part1/src/engine/eventRunner.ts");
  runner = replaceOnce(runner, "BattleState, Choice, Effect, EvidenceArchiveSource, GameEvent", "BattleState, Choice, CriticalFailureSource, Effect, EvidenceArchiveSource, GameEvent", "runner-type-import");
  runner = replaceOnce(runner, '        store.updateStat("infection", Math.ceil(Number(travelCost.contamination) * 0.25));', `        store.updateStat("infection", Math.ceil(Number(travelCost.contamination) * 0.25), {
          sourceType: "travel_contamination", riskSignal: ` + "`이동 오염 ${Number(travelCost.contamination)}`" + `,
          chapterId: chapter.chapter_id, nodeId: previousNode?.node_id ?? null, eventId: null, choiceId: null, connectionTo: nodeId,
        });`, "travel-source");
  runner = replaceOnce(runner, "    if (!this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt)) return;", "    if (!this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt, undefined, \"combat.defeat_effects\")) return;", "defeat-source-path");
  runner = replaceOnce(runner, "  private applyEffectsUntilFailure(effects: Effect[], suppressRelationship = false, sourcePath?: LastChoiceMutationSource[\"path\"]): boolean {", "  private applyEffectsUntilFailure(effects: Effect[], suppressRelationship = false, sourcePath?: LastChoiceMutationSource[\"path\"], failurePath?: string): boolean {", "apply-effects-signature");
  runner = replaceOnce(runner, "      this.applyEffect(effect, suppressRelationship, sourcePath ? mutationSource(sourcePath, index, effect) : undefined);", `      const state = useGameStore.getState();
      const path = failurePath ?? sourcePath ?? "event.on_enter_effects";
      const sourceType: CriticalFailureSource["sourceType"] = path === "choice.effects" ? "choice_effect" : path === "combat.defeat_effects" ? "combat_defeat_effect" : path === "combat.victory_effects" ? "combat_victory_effect" : path === "event.on_complete_effects" ? "event_on_complete" : "event_on_enter";
      const failureSource: CriticalFailureSource = { sourceType, riskSignal: ` + "`${effect.target} ${Number(effect.value ?? 1) >= 0 ? \"+\" : \"\"}${Number(effect.value ?? 1)}`" + `, chapterId: state.currentChapterId, nodeId: state.currentNodeId, eventId: state.currentEventId, choiceId: this.lastChoiceTransaction?.choiceId ?? state.battleState?.pendingChoiceId ?? null, effectPath: path, effectIndex: index };
      this.applyEffect(effect, suppressRelationship, sourcePath ? mutationSource(sourcePath, index, effect) : undefined, failureSource);`, "effect-source-build");
  runner = replaceOnce(runner, "  private applyEffect(effect: Effect, suppressRelationship = false, source?: LastChoiceMutationSource) {", "  private applyEffect(effect: Effect, suppressRelationship = false, source?: LastChoiceMutationSource, failureSource?: CriticalFailureSource) {", "apply-effect-signature");
  runner = runner.replaceAll('store.updateStat("injury", -amount)', 'store.updateStat("injury", -amount, failureSource)').replaceAll('store.updateStat("contamination", amount)', 'store.updateStat("contamination", amount, failureSource)').replaceAll('store.updateStat("infection", Math.ceil(amount * 0.25))', 'store.updateStat("infection", Math.ceil(amount * 0.25), failureSource)').replaceAll('store.updateStat(target, amount)', 'store.updateStat(target, amount, failureSource)').replaceAll('store.updateStat("injury", Math.ceil(amount * 0.65))', 'store.updateStat("injury", Math.ceil(amount * 0.65), failureSource)');
  outputs.set("apps/part1/src/engine/eventRunner.ts", textBuffer("apps/part1/src/engine/eventRunner.ts", runner));

  let battle = readLf("apps/part1/src/screens/BattleScreen.tsx");
  battle = replaceOnce(battle, '      updateStat("injury", injuryDelta);', '      updateStat("injury", injuryDelta, { sourceType: "combat_exposure", riskSignal: `패턴 실패 부상 +${injuryDelta}`, chapterId: currentChapterId, nodeId: currentNodeId, eventId: currentEventId, choiceId: battleState.pendingChoiceId ?? null, patternId: pattern.id });', "battle-injury-source");
  battle = replaceOnce(battle, '      updateStat("infection", infectionDelta);', '      updateStat("infection", infectionDelta, { sourceType: "combat_exposure", riskSignal: `패턴 실패 오염 +${infectionDelta}`, chapterId: currentChapterId, nodeId: currentNodeId, eventId: currentEventId, choiceId: battleState.pendingChoiceId ?? null, patternId: pattern.id });', "battle-infection-source");
  outputs.set("apps/part1/src/screens/BattleScreen.tsx", textBuffer("apps/part1/src/screens/BattleScreen.tsx", battle));

  let map = readLf("apps/part1/src/screens/ChapterMapScreen.tsx");
  map = replaceOnce(map, "            const nodeType = getNodeType(node.node_id);", `            const nodeType = getNodeType(node.node_id);
            const moveCost = connectionByTarget.get(node.node_id)?.cost;
            const moveRisk = moveCost ? ` + "`이동 ${moveCost.time}시간 · 소리 ${moveCost.noise >= 0 ? \"+\" : \"\"}${moveCost.noise} · 오염 ${moveCost.contamination >= 0 ? \"+\" : \"\"}${moveCost.contamination}`" + ` : null;`, "map-cost");
  map = replaceOnce(map, "aria-label={blockedReason ? `${node.name}, 잠긴 경로, 필요 조건: ${blockedReason}` : node.name}", "aria-label={blockedReason ? `${node.name}, 잠긴 경로, 필요 조건: ${blockedReason}` : moveRisk ? `${node.name}, ${moveRisk}` : node.name}", "map-cost-aria");
  map = replaceOnce(map, "                {nodeType === \"safehouse\" ? <small style={{ display: \"block\", opacity: 0.7 }}>은신처</small> : null}", "                {nodeType === \"safehouse\" ? <small style={{ display: \"block\", opacity: 0.7 }}>은신처</small> : null}\n                {isReachable && moveRisk ? <small style={{ display: \"block\", opacity: 0.78, fontSize: \"0.52rem\", lineHeight: 1.15, marginTop: \"2px\" }}>{moveRisk}</small> : null}", "map-cost-visible");
  outputs.set("apps/part1/src/screens/ChapterMapScreen.tsx", textBuffer("apps/part1/src/screens/ChapterMapScreen.tsx", map));
  return outputs;
}

function attemptId() { return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`; }
const outputs = buildMutations();
const rows = [...outputs].map(([relative, after]) => { const absolute = path.resolve(ROOT, relative); const existed = existsSync(absolute); const before = existed ? readBuffer(relative) : Buffer.alloc(0); return { relative, existed, before, after, before_bytes: before.length, before_sha256: existed ? sha256(before) : null, after_bytes: after.length, after_sha256: sha256(after), changed: !existed || !before.equals(after) }; });
const report = { schema: "donggrol.p1_terminal_failure_ledger_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", required_apply_flags: ["--apply", "--confirm-part1-terminal-failure-ledger"], signature_count: 266, targets: rows.map(({ before, after, ...row }) => row), excluded: ["package.json", "SDD", "P2-P4", "TTS", "git", "delete", "deploy"], writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-terminal-failure-ledger");
  const id = attemptId(); const backupDir = path.join(BACKUP_ROOT, id); if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`); mkdirSync(BACKUP_ROOT, { recursive: true }); mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) { if (row.existed) { const destination = path.join(backupDir, "files", row.relative); mkdirSync(path.dirname(destination), { recursive: true }); copyFileSync(path.resolve(ROOT, row.relative), destination); const copied = readFileSync(destination); if (sha256(copied) !== row.before_sha256 || copied.length !== row.before_bytes) throw new Error(`backup_readback:${row.relative}`); } manifestRows.push({ relative: row.relative, existed: row.existed, bytes: row.before_bytes, sha256: row.before_sha256 }); }
  const manifest = jsonText({ schema: "donggrol.p1_terminal_failure_ledger_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows }); writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) { mkdirSync(path.dirname(path.resolve(ROOT, row.relative)), { recursive: true }); writeFileSync(path.resolve(ROOT, row.relative), row.after); }
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) }; writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}
console.log(JSON.stringify(report, null, 2));
