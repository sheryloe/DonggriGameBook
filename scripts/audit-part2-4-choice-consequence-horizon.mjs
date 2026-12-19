import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const packPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const outJson = path.join(root, "docs", "ops", "PART2_4_CHOICE_CONSEQUENCE_HORIZON.json");
const outMd = path.join(root, "docs", "ops", "PART2_4_CHOICE_CONSEQUENCE_HORIZON.md");
const appPath = path.join(root, "packages", "app-runtime", "src", "App.tsx");
const storePath = path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts");
const typesPath = path.join(root, "packages", "app-runtime", "src", "types", "game.ts");
const stylesPath = path.join(root, "packages", "app-runtime", "src", "styles", "index.css");

const selfTestHideLabels = process.argv.includes("--self-test-hide-labels");
const selfTestDuplicateConsequence = process.argv.includes("--self-test-duplicate-consequence");
const selfTestRemoveP3Hook = process.argv.includes("--self-test-remove-p3-hook");
const selfTestMissingReceipt = process.argv.includes("--self-test-missing-receipt");
const selfTestMissingLedger = process.argv.includes("--self-test-missing-ledger");
const selfTestForcedLedgerInflation = process.argv.includes("--self-test-forced-ledger-inflation");
const selfTestMissingResultLedger = process.argv.includes("--self-test-missing-result-ledger");
const selfTestRepeatP3RouteGain = process.argv.includes("--self-test-repeat-p3-route-gain");
const selfTestP2DominatedEthics = process.argv.includes("--self-test-p2-dominated-ethics");
const selfTest =
  selfTestHideLabels ||
  selfTestDuplicateConsequence ||
  selfTestRemoveP3Hook ||
  selfTestMissingReceipt ||
  selfTestMissingLedger ||
  selfTestForcedLedgerInflation ||
  selfTestMissingResultLedger ||
  selfTestRepeatP3RouteGain ||
  selfTestP2DominatedEthics;

const pack = JSON.parse(fs.readFileSync(packPath, "utf8").replace(/^\uFEFF/u, ""));
let appSource = fs.readFileSync(appPath, "utf8");
let storeSource = fs.readFileSync(storePath, "utf8");
let typesSource = fs.readFileSync(typesPath, "utf8");
let stylesSource = fs.readFileSync(stylesPath, "utf8");

const partRanges = {
  P2: [6, 10],
  P3: [11, 15],
  P4: [16, 20]
};

function chapters(from, to) {
  return Array.from(
    { length: to - from + 1 },
    (_, index) => pack.chapters[`CH${String(from + index).padStart(2, "0")}`]
  );
}

function collectStrings(value, output) {
  if (typeof value === "string") {
    output.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) collectStrings(entry, output);
    return;
  }
  if (value && typeof value === "object") {
    for (const entry of Object.values(value)) collectStrings(entry, output);
  }
}

function collectConditionStrings(value, output) {
  if (Array.isArray(value)) {
    for (const entry of value) collectConditionStrings(entry, output);
    return;
  }
  if (!value || typeof value !== "object") return;

  for (const [key, entry] of Object.entries(value)) {
    if (key === "conditions" || key === "complete_when" || key === "requires") {
      collectStrings(entry, output);
    } else {
      collectConditionStrings(entry, output);
    }
  }
}

function normalizeFlagName(value) {
  return String(value ?? "").trim().replace(/^!?flag:/u, "");
}

const conditionStrings = [];
for (const [from, to] of Object.values(partRanges)) {
  for (const chapter of chapters(from, to)) collectConditionStrings(chapter, conditionStrings);
}
const referencedFlags = new Set();
for (const condition of conditionStrings) {
  for (const match of String(condition).matchAll(/!?flag:([A-Za-z0-9_.-]+)/gu)) {
    referencedFlags.add(match[1]);
  }
}

function includeEffectInSignature(effect) {
  if (effect.op !== "set_flag" && effect.op !== "clear_flag") return true;
  return referencedFlags.has(normalizeFlagName(effect.target));
}

function effectSignature(effects) {
  return JSON.stringify(
    (effects ?? [])
      .filter(includeEffectInSignature)
      .map((effect) => [effect.op, effect.target ?? "", effect.value ?? null])
      .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
  );
}

function traceChoice(chapter, choice, maxDepth = 4) {
  const events = new Map((chapter.events ?? []).map((event) => [event.event_id, event]));
  const cumulativeEffects = [...(choice.effects ?? [])];
  const visited = [];
  let destination = choice.next_event_id;
  let stopReason = destination ? "depth_limit" : "null_destination";

  for (let depth = 0; depth < maxDepth && destination; depth += 1) {
    if (String(destination).startsWith("END_")) {
      stopReason = "terminal";
      break;
    }
    const event = events.get(destination);
    if (!event) {
      stopReason = "external_or_missing";
      break;
    }
    visited.push(event.event_id);
    cumulativeEffects.push(...(event.on_enter_effects ?? []));
    if ((event.choices ?? []).length !== 1) {
      stopReason = "next_decision";
      break;
    }
    const continuation = event.choices[0];
    cumulativeEffects.push(...(continuation.effects ?? []), ...(event.on_complete_effects ?? []));
    destination = continuation.next_event_id ?? event.next_event_id ?? null;
    stopReason = destination ? "depth_limit" : "null_destination";
  }

  return {
    destination,
    visited,
    stop_reason: stopReason,
    bounded_state_signature: effectSignature(cumulativeEffects)
  };
}

function duplicateNumericEffectKeys(choice) {
  const counts = new Map();
  for (const effect of choice.effects ?? []) {
    if (effect.op !== "add_stat" && effect.op !== "sub_stat") continue;
    if (!Number.isFinite(Number(effect.value))) continue;
    const key = `${effect.op}|${effect.target}`;
    counts.set(key, Number(counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, count]) => count > 1).map(([key, count]) => ({ key, count }));
}

if (selfTestHideLabels) {
  const target = pack.chapters.CH06.events.find((event) => (event.choices ?? []).length > 1).choices[0];
  delete target.risk_label;
}

if (selfTestDuplicateConsequence) {
  const event = pack.chapters.CH06.events.find(
    (candidate) =>
      (candidate.choices ?? []).length > 1 && new Set(candidate.choices.map((choice) => choice.next_event_id)).size === 1
  );
  event.choices[1].effects = structuredClone(event.choices[0].effects);
  event.choices[1].next_event_id = event.choices[0].next_event_id;
}

if (selfTestRemoveP3Hook) {
  const ch11 = pack.chapters.CH11;
  const entry = ch11.events.find((event) => event.event_id === "EV_CH11_ENTRY");
  const route = ch11.events.find((event) => event.event_id === "EV_CH11_ROUTE");
  entry.text.summary = "차선으로 진입한다.";
  route.choices.find((choice) => choice.choice_id === "ch11_route_audit").effects = route.choices
    .find((choice) => choice.choice_id === "ch11_route_audit")
    .effects.filter((effect) => effect.target !== "power_router" && effect.target !== "p3.power_margin");
}

if (selfTestMissingReceipt) {
  appSource = appSource.replaceAll("ChoiceReceiptPanel", "ReceiptPanelRemoved");
  storeSource = storeSource.replace("nextRuntime.last_choice_receipt = receipt", "nextRuntime.receipt_removed = receipt");
  typesSource = typesSource.replace("export interface ChoiceReceipt", "interface ReceiptRemoved");
  stylesSource = stylesSource.replaceAll(".choice-receipt", ".receipt-removed");
}

if (selfTestMissingLedger) {
  appSource = appSource.replaceAll("DecisionLedgerPanel", "DecisionLedgerRemoved");
  storeSource = storeSource.replaceAll("choice_receipt_history", "receipt_history_removed");
  typesSource = typesSource.replaceAll("choice_receipt_history", "receipt_history_removed");
  stylesSource = stylesSource.replaceAll(".decision-ledger", ".decision-ledger-removed");
}

if (selfTestForcedLedgerInflation) {
  storeSource = storeSource.replace(
    "availableDecisionChoiceCount > 1",
    "availableDecisionChoiceCount >= 1"
  );
}

if (selfTestMissingResultLedger) {
  const ledgerRenderToken = "<DecisionLedgerPanel receipts={visibleDecisionLedger} />";
  const firstLedgerIndex = appSource.indexOf(ledgerRenderToken);
  const resultLedgerIndex = appSource.indexOf(ledgerRenderToken, firstLedgerIndex + ledgerRenderToken.length);
  if (resultLedgerIndex >= 0) {
    appSource =
      appSource.slice(0, resultLedgerIndex) +
      "<DecisionLedgerResultRemoved />" +
      appSource.slice(resultLedgerIndex + ledgerRenderToken.length);
  }
}

if (selfTestRepeatP3RouteGain) {
  const route = pack.chapters.CH12.events.find((event) => event.event_id === "EV_CH12_ROUTE");
  const audit = route.choices.find((choice) => choice.choice_id === "ch12_route_audit");
  const continuation = pack.chapters.CH12.events.find((event) => event.event_id === audit.next_event_id).choices[0];
  continuation.effects.push({ op: "add_stat", target: "audit_lane", value: 1 });
}

if (selfTestP2DominatedEthics) {
  const stamp = pack.chapters.CH06.events.find((event) => event.event_id === "EV_CH06_ACTION_A");
  const childFirst = stamp.choices.find((choice) => choice.choice_id === "ch06_stamp_2");
  childFirst.effects = childFirst.effects.filter((effect) => effect.target !== "capacity_ethics");
}

const partReports = [];
const weakStateFindings = [];
const missingLabelFindings = [];
const duplicateEffectFindings = [];

for (const [partId, [from, to]] of Object.entries(partRanges)) {
  const partChapters = chapters(from, to);
  const decisions = [];
  for (const chapter of partChapters) {
    for (const event of chapter.events ?? []) {
      if ((event.choices ?? []).length < 2) continue;
      const rows = event.choices.map((choice) => {
        const labels = [choice.gain_label, choice.cost_label, choice.risk_label].map((value) =>
          String(value ?? "").trim()
        );
        const trace = traceChoice(chapter, choice);
        const duplicateNumericEffects = duplicateNumericEffectKeys(choice);
        if (duplicateNumericEffects.length > 0) {
          duplicateEffectFindings.push({
            part_id: partId,
            chapter_id: chapter.chapter_id,
            event_id: event.event_id,
            choice_id: choice.choice_id,
            duplicate_numeric_effects: duplicateNumericEffects
          });
        }
        return {
          choice_id: choice.choice_id,
          next_event_id: choice.next_event_id,
          labels,
          labels_complete: labels.every(Boolean),
          immediate_state_signature: effectSignature(choice.effects),
          bounded_state_signature: trace.bounded_state_signature,
          bounded_destination: trace.destination,
          trace
        };
      });

      const immediateKeys = rows.map((row) => `${row.next_event_id}|${row.immediate_state_signature}`);
      const boundedKeys = rows.map((row) => `${row.bounded_destination}|${row.bounded_state_signature}`);
      const visibleKeys = rows.map((row) => row.labels.join("|"));
      const conditionalResolution =
        /_RECALL_/u.test(event.event_id) &&
        event.choices.every((choice) => Array.isArray(choice.conditions) && choice.conditions.length > 0);
      const finding = {
        part_id: partId,
        chapter_id: chapter.chapter_id,
        event_id: event.event_id,
        choices: rows.length,
        event_role: conditionalResolution ? "conditional_lineage_resolution" : "player_decision",
        immediate_destinations: new Set(rows.map((row) => row.next_event_id)).size,
        authored_immediate_branch: new Set(rows.map((row) => row.next_event_id)).size > 1,
        immediate_state_signatures_distinct: new Set(immediateKeys).size === rows.length,
        bounded_state_signatures_distinct: new Set(boundedKeys).size === rows.length,
        visible_consequences_distinct: new Set(visibleKeys).size === rows.length,
        labels_complete: rows.every((row) => row.labels_complete),
        rows
      };
      decisions.push(finding);
      if (
        finding.event_role === "player_decision" &&
        (!finding.immediate_state_signatures_distinct || !finding.bounded_state_signatures_distinct)
      ) {
        weakStateFindings.push(finding);
      }
      if (!finding.labels_complete || !finding.visible_consequences_distinct) missingLabelFindings.push(finding);
    }
  }

  const choiceCount = decisions.reduce((sum, event) => sum + event.choices, 0);
  const playerDecisions = decisions.filter((event) => event.event_role === "player_decision");
  const conditionalResolutions = decisions.filter((event) => event.event_role === "conditional_lineage_resolution");
  const sameNextCount = playerDecisions.filter((event) => event.immediate_destinations === 1).length;
  const immediateBranchCount = playerDecisions.length - sameNextCount;
  partReports.push({
    part_id: partId,
    chapters: partChapters.length,
    multi_choice_events: decisions.length,
    decision_events: playerDecisions.length,
    conditional_resolution_events: conditionalResolutions.length,
    decision_choices: choiceCount,
    same_next_events: sameNextCount,
    same_next_ratio: playerDecisions.length ? sameNextCount / playerDecisions.length : 0,
    authored_immediate_branch_events: immediateBranchCount,
    complete_label_choices: decisions.reduce(
      (sum, event) => sum + event.rows.filter((row) => row.labels_complete).length,
      0
    ),
    state_distinct_events: playerDecisions.filter(
      (event) => event.immediate_state_signatures_distinct && event.bounded_state_signatures_distinct
    ).length,
    decisions
  });
}

const ch06Entry = pack.chapters.CH06.events.find((event) => event.event_id === "EV_CH06_ENTRY");
const ch06Stamp = pack.chapters.CH06.events.find((event) => event.event_id === "EV_CH06_ACTION_A");
const ch06ChildFirst = ch06Stamp.choices.find((choice) => choice.choice_id === "ch06_stamp_2");
const ch11Entry = pack.chapters.CH11.events.find((event) => event.event_id === "EV_CH11_ENTRY");
const ch11Route = pack.chapters.CH11.events.find((event) => event.event_id === "EV_CH11_ROUTE");
const ch11Audit = ch11Route.choices.find((choice) => choice.choice_id === "ch11_route_audit");
const ch11Evidence = ch11Route.choices.find((choice) => choice.choice_id === "ch11_route_evidence");
const ch11Reserve = ch11Route.choices.find((choice) => choice.choice_id === "ch11_route_reserve");

const consequenceUiContractPass =
  ["choice.gain_label", "choice.cost_label", "choice.risk_label", "ChoiceConsequenceSummary"].every((token) =>
    appSource.includes(token)
  ) &&
  ["gain_label?: string", "cost_label?: string", "risk_label?: string"].every((token) =>
    typesSource.includes(token)
  ) &&
  [".choice-consequences", ".choice-consequence-gain", ".choice-consequence-cost", ".choice-consequence-risk"].every(
    (token) => stylesSource.includes(token)
  );

const receiptContractPass =
  ["ChoiceReceiptPanel", "runtime.last_choice_receipt", "receipt.gain_label", "receipt.cost_label", "receipt.risk_label"].every(
    (token) => appSource.includes(token)
  ) &&
  ["export interface ChoiceReceipt", "last_choice_receipt?: ChoiceReceipt | null"].every((token) =>
    typesSource.includes(token)
  ) &&
  [
    "last_choice_receipt: null",
    "nextRuntime.last_choice_receipt ??= null",
    "const shouldUpdateChoiceReceipt =",
    "event.choices.length > 1",
    "if (shouldUpdateChoiceReceipt)",
    "const receipt: ChoiceReceipt = {",
    "nextRuntime.last_choice_receipt = receipt"
  ].every((token) => storeSource.includes(token)) &&
  [".choice-receipt", ".choice-receipt-heading"].every((token) => stylesSource.includes(token));

const ledgerRenderCount = appSource.split("<DecisionLedgerPanel receipts={visibleDecisionLedger} />").length - 1;
const decisionLedgerContractPass =
  ["function DecisionLedgerPanel", "runtime.choice_receipt_history", "const visibleDecisionLedger ="].every((token) =>
    appSource.includes(token)
  ) &&
  ledgerRenderCount >= 2 &&
  typesSource.includes("choice_receipt_history?: ChoiceReceipt[]") &&
  [
    "choice_receipt_history: []",
    "nextRuntime.choice_receipt_history = (",
    "availableDecisionChoiceCount",
    "canSelectChoice(event.event_id, candidate.choice_id, runtime, content, [])",
    "availableDecisionChoiceCount > 1",
    "entry.source_event_id !== event.event_id",
    "nextRuntime.choice_receipt_history = [...priorReceipts, receipt].slice(-4)",
    "nextRuntime.choice_receipt_history = []"
  ].every((token) => storeSource.includes(token)) &&
  [".decision-ledger", ".decision-ledger-heading", ".decision-ledger-copy"].every((token) =>
    stylesSource.includes(token)
  );

const p3HookPass =
  String(ch11Entry.text.summary).includes("현장 전력") &&
  String(ch11Entry.text.summary).includes("희생") &&
  (ch11Entry.on_enter_effects ?? []).some(
    (effect) => effect.op === "set_value" && effect.target === "power_router" && Number(effect.value) === 3
  ) &&
  (ch11Audit.effects ?? []).some((effect) => effect.op === "sub_stat" && effect.target === "power_router") &&
  (ch11Audit.effects ?? []).some((effect) => effect.target === "p3.power_margin") &&
  (ch11Evidence.effects ?? []).some((effect) => effect.target === "p3.public_evidence") &&
  (ch11Evidence.effects ?? []).some((effect) => effect.target === "p3.sacrifice_load") &&
  (ch11Reserve.effects ?? []).some((effect) => effect.target === "p3.medical_reserve");

const p2HookPass =
  String(ch06Entry.text.summary).includes("남부 관문") &&
  String(ch06Entry.text.summary).includes("미등록") &&
  String(ch06Entry.text.carry_line).includes("뒤줄");

const p2EthicalTradePass =
  (ch06ChildFirst.effects ?? []).some(
    (effect) => effect.op === "add_stat" && effect.target === "capacity_ethics" && Number(effect.value) === 1
  ) &&
  (ch06ChildFirst.effects ?? []).some(
    (effect) => effect.op === "add_stat" && effect.target === "queue_pressure" && Number(effect.value) === 1
  ) &&
  String(ch06ChildFirst.gain_label).includes("수용 윤리") &&
  String(ch06ChildFirst.cost_label).includes("대기열 압력");

const p3ForcedContinuationFindings = [];
for (const chapter of chapters(11, 15)) {
  const route = chapter.events.find((event) => event.event_id === `EV_${chapter.chapter_id}_ROUTE`);
  for (const choice of route.choices ?? []) {
    const continuation = chapter.events.find((event) => event.event_id === choice.next_event_id);
    if (!continuation || (continuation.choices ?? []).length !== 1) continue;
    const numericEffects = (continuation.choices[0].effects ?? []).filter(
      (effect) => (effect.op === "add_stat" || effect.op === "sub_stat") && Number.isFinite(Number(effect.value))
    );
    if (numericEffects.length > 0) {
      p3ForcedContinuationFindings.push({
        chapter_id: chapter.chapter_id,
        route_choice_id: choice.choice_id,
        continuation_event_id: continuation.event_id,
        continuation_choice_id: continuation.choices[0].choice_id,
        hidden_numeric_effects: numericEffects
      });
    }
  }
}

const totalDecisionChoices = partReports.reduce((sum, part) => sum + part.decision_choices, 0);
const checks = [
  {
    id: "CHOICE-HORIZON-001",
    pass: consequenceUiContractPass,
    detail: "shared UI and types render gain/cost/risk labels"
  },
  {
    id: "CHOICE-HORIZON-002",
    pass: receiptContractPass,
    detail: "actual selected choice is persisted and rendered as the next-scene receipt"
  },
  {
    id: "CHOICE-HORIZON-003",
    pass: missingLabelFindings.length === 0,
    detail: `complete and distinct visible labels across ${totalDecisionChoices} decision choices`
  },
  {
    id: "CHOICE-HORIZON-004",
    pass: weakStateFindings.length === 0,
    detail: `player-decision state-signature duplicates=${weakStateFindings.length}; unreferenced flags and conditional lineage resolutions cannot fabricate agency`
  },
  {
    id: "CHOICE-HORIZON-005",
    pass: duplicateEffectFindings.length === 0,
    detail: `duplicated numeric op/target effects=${duplicateEffectFindings.length}`
  },
  {
    id: "CHOICE-HORIZON-006",
    pass: p2HookPass,
    detail: "CH06 opens on an immediate flood/checkpoint exclusion conflict"
  },
  {
    id: "CHOICE-HORIZON-007",
    pass: p3HookPass,
    detail: "CH11 first route exposes power, evidence, and sacrifice tradeoffs"
  },
  {
    id: "CHOICE-HORIZON-008",
    pass: partReports.every((part) => part.decision_events > 0 && part.complete_label_choices === part.decision_choices),
    detail: partReports.map((part) => `${part.part_id}:${part.complete_label_choices}/${part.decision_choices}`).join(" ")
  },
  {
    id: "CHOICE-HORIZON-009",
    pass: partReports.every((part) => part.state_distinct_events === part.decision_events),
    detail: partReports.map((part) => `${part.part_id}:${part.state_distinct_events}/${part.decision_events}`).join(" ")
  },
  {
    id: "CHOICE-HORIZON-010",
    pass: p3ForcedContinuationFindings.length === 0,
    detail: `P3 forced route confirmations with hidden numeric effects=${p3ForcedContinuationFindings.length}`
  },
  {
    id: "CHOICE-HORIZON-011",
    pass: p2EthicalTradePass,
    detail: "CH06 child-first stamp trades capacity ethics +1 for queue pressure +1 instead of being strictly inferior"
  },
  {
    id: "CHOICE-HORIZON-012",
    pass: decisionLedgerContractPass,
    detail: "latest four actually available player decisions persist and render at boss and result without forced/conditional inflation"
  }
];

const pass = checks.every((check) => check.pass);
const report = {
  schema: "donggrol.part2_4.choice_consequence_horizon.v3",
  generated_at: new Date().toISOString(),
  pass,
  status: pass
    ? "automatic_state_feedback_contract_passed_human_playtest_pending"
    : "choice_state_feedback_hardening_required",
  checks,
  referenced_condition_flags: [...referencedFlags].sort(),
  parts: partReports,
  weak_state_findings: weakStateFindings,
  visible_label_findings: missingLabelFindings,
  duplicate_effect_findings: duplicateEffectFindings,
  p3_forced_continuation_findings: p3ForcedContinuationFindings,
  automatic_choice_contract_proven: pass,
  visible_choice_receipt_proven: receiptContractPass,
  visible_decision_ledger_proven: decisionLedgerContractPass,
  bounded_state_signature_persistence_proven: weakStateFindings.length === 0,
  authored_immediate_branch_events: partReports.reduce(
    (sum, part) => sum + part.authored_immediate_branch_events,
    0
  ),
  felt_agency_proven: false,
  fairness_proven: false,
  narrative_branching_proven: false,
  known_p2_dominated_ethics_choice_resolved: p2EthicalTradePass,
  p3_route_consequences_authored_at_decision_boundary: p3ForcedContinuationFindings.length === 0,
  release_go_allowed: false
};

if (selfTest) {
  const targetedFailure =
    (selfTestHideLabels && !checks.find((check) => check.id === "CHOICE-HORIZON-003").pass) ||
    (selfTestDuplicateConsequence && !checks.find((check) => check.id === "CHOICE-HORIZON-004").pass) ||
    (selfTestRemoveP3Hook && !checks.find((check) => check.id === "CHOICE-HORIZON-007").pass) ||
    (selfTestMissingReceipt && !checks.find((check) => check.id === "CHOICE-HORIZON-002").pass) ||
    (selfTestMissingLedger && !checks.find((check) => check.id === "CHOICE-HORIZON-012").pass) ||
    (selfTestForcedLedgerInflation && !checks.find((check) => check.id === "CHOICE-HORIZON-012").pass) ||
    (selfTestMissingResultLedger && !checks.find((check) => check.id === "CHOICE-HORIZON-012").pass) ||
    (selfTestRepeatP3RouteGain && !checks.find((check) => check.id === "CHOICE-HORIZON-010").pass) ||
    (selfTestP2DominatedEthics && !checks.find((check) => check.id === "CHOICE-HORIZON-011").pass);
  if (!targetedFailure || pass) process.exit(1);
  console.log("[choice-horizon] negative mutation detected");
  process.exit(0);
}

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = [
  "# P2-P4 Choice State And Feedback Audit",
  "",
  `- pass: ${pass}`,
  `- status: ${report.status}`,
  `- visible choice receipt proven: ${report.visible_choice_receipt_proven}`,
  `- visible decision ledger proven: ${report.visible_decision_ledger_proven}`,
  `- bounded state signature persistence proven: ${report.bounded_state_signature_persistence_proven}`,
  `- authored immediate branch events: ${report.authored_immediate_branch_events}`,
  `- narrative branching proven: ${report.narrative_branching_proven}`,
  `- felt agency proven: ${report.felt_agency_proven}`,
  `- fairness proven: ${report.fairness_proven}`,
  `- release GO: ${report.release_go_allowed}`,
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  "",
  "| Part | Player decisions | Conditional resolutions | Choices | Same-next | Same-next ratio | Immediate branches | Complete labels | State distinction |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ...partReports.map(
    (part) =>
      `| ${part.part_id} | ${part.decision_events} | ${part.conditional_resolution_events} | ${part.decision_choices} | ${part.same_next_events} | ${(
        part.same_next_ratio * 100
      ).toFixed(1)}% | ${part.authored_immediate_branch_events} | ${part.complete_label_choices}/${part.decision_choices} | ${part.state_distinct_events}/${part.decision_events} |`
  ),
  "",
  "Conditional lineage resolutions expose exactly one history-matched option and are reported separately from player decisions.",
  "Bounded state signatures prove that distinct state survives to the next decision boundary; they do not prove authored downstream narrative branching.",
  "The selected-choice receipt provides immediate visible feedback for same-next events. The four-row decision ledger recalls real available decisions at boss and result screens.",
  "Blind human play is still required for agency, replay intent, and fairness."
];
fs.writeFileSync(outMd, `${lines.join("\n")}\n`, "utf8");
console.log(
  `[choice-horizon] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} decisions=${partReports.reduce(
    (sum, part) => sum + part.decision_events,
    0
  )}`
);
if (!pass) process.exit(1);
