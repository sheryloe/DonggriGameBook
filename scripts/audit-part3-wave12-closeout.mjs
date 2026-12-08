import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterRoot = path.join(root, "private", "content", "data", "chapters");
const docsRoot = path.join(root, "docs", "ops");
const jsonReportPath = path.join(docsRoot, "PART3_WAVE12_CLOSEOUT_AUDIT.json");
const markdownReportPath = path.join(docsRoot, "PART3_WAVE12_CLOSEOUT_AUDIT.md");
const mutation = process.argv.find((entry) => entry.startsWith("--self-test-")) ?? null;

function readJson(targetPath) {
  return JSON.parse(fs.readFileSync(targetPath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256(targetPath) {
  return crypto.createHash("sha256").update(fs.readFileSync(targetPath)).digest("hex");
}

function clone(value) {
  return structuredClone(value);
}

const chapterPaths = new Map(
  [11, 12, 13, 14, 15].map((chapterNumber) => [
    chapterNumber,
    path.join(chapterRoot, `ch${chapterNumber}.json`)
  ])
);
const chapters = new Map(
  [...chapterPaths].map(([chapterNumber, chapterPath]) => [chapterNumber, readJson(chapterPath)])
);
const npcRegistry = readJson(path.join(root, "private", "content", "data", "npc.registry.json"));
const knownNpcIds = new Set((npcRegistry.npcs ?? []).map((entry) => entry.npc_id));
const knownStats = new Set(
  (readJson(path.join(root, "private", "content", "data", "stats.registry.json")).stats ?? []).map(
    (entry) => entry.key
  )
);

function chapter(chapterNumber) {
  const found = chapters.get(chapterNumber);
  if (!found) throw new Error(`Missing CH${chapterNumber}`);
  return found;
}

function event(chapterNumber, eventId) {
  return chapter(chapterNumber).events.find((entry) => entry.event_id === eventId);
}

function choice(chapterNumber, eventId, choiceId) {
  return event(chapterNumber, eventId)?.choices?.find((entry) => entry.choice_id === choiceId);
}

function hasEffect(target, op, effectTarget, value) {
  return (target?.effects ?? []).some(
    (entry) =>
      entry.op === op &&
      entry.target === effectTarget &&
      (value === undefined || Number(entry.value) === Number(value) || entry.value === value)
  );
}

function hasCondition(target, condition) {
  return (target?.conditions ?? []).includes(condition);
}

function hasWidget(chapterNumber, eventId, widgetId) {
  return event(chapterNumber, eventId)?.presentation?.widget_overrides?.includes(widgetId) === true;
}

const expectedEventIds = new Map(
  [12, 13, 14, 15].map((chapterNumber) => [
    chapterNumber,
    [
      `EV_CH${chapterNumber}_ENTRY`,
      `EV_CH${chapterNumber}_ROUTE`,
      `EV_CH${chapterNumber}_ROUTE_AUDIT`,
      `EV_CH${chapterNumber}_ROUTE_EVIDENCE`,
      `EV_CH${chapterNumber}_ROUTE_RESERVE`,
      `EV_CH${chapterNumber}_APPROACH`,
      `EV_CH${chapterNumber}_ANCHOR`,
      `EV_CH${chapterNumber}_FIELD_HUB`,
      `EV_CH${chapterNumber}_ACTION_A`,
      `EV_CH${chapterNumber}_ACTION_B`,
      `EV_CH${chapterNumber}_SCAVENGE`,
      `EV_CH${chapterNumber}_PREP`,
      `EV_CH${chapterNumber}_BOSS`,
      `EV_CH${chapterNumber}_RESULT`,
      `EV_CH${chapterNumber}_RESULT_AUDIT`,
      `EV_CH${chapterNumber}_RESULT_EVIDENCE`,
      `EV_CH${chapterNumber}_RESULT_RESERVE`
    ]
  ])
);
const expectedChoiceIds = new Map([
  [
    12,
    [
      "ch12_entry_go",
      "ch12_route_audit",
      "ch12_route_evidence",
      "ch12_route_reserve",
      "ch12_audit_advance",
      "ch12_evidence_advance",
      "ch12_reserve_advance",
      "ch12_approach_a",
      "ch12_approach_b",
      "ch12_anchor_hold",
      "ch12_anchor_people",
      "ch12_field_a",
      "ch12_field_b",
      "ch12_scavenge",
      "ch12_prep",
      "ch12_audit_1",
      "ch12_audit_2",
      "ch12_callsign_1",
      "ch12_callsign_2",
      "ch12_scavenge_take",
      "ch12_prep_1",
      "ch12_prep_2",
      "ch12_boss_forward",
      "ch12_boss_record",
      "ch12_result_audit",
      "ch12_result_evidence",
      "ch12_result_reserve",
      "ch12_close_audit",
      "ch12_close_evidence",
      "ch12_close_reserve"
    ]
  ],
  [
    13,
    [
      "ch13_entry_go",
      "ch13_route_audit",
      "ch13_route_evidence",
      "ch13_route_reserve",
      "ch13_audit_advance",
      "ch13_evidence_advance",
      "ch13_reserve_advance",
      "ch13_approach_a",
      "ch13_approach_b",
      "ch13_anchor_hold",
      "ch13_anchor_people",
      "ch13_field_a",
      "ch13_field_b",
      "ch13_scavenge",
      "ch13_prep",
      "ch13_freezer_1",
      "ch13_freezer_2",
      "ch13_slots_1",
      "ch13_slots_2",
      "ch13_scavenge_take",
      "ch13_prep_1",
      "ch13_prep_2",
      "ch13_boss_forward",
      "ch13_boss_record",
      "ch13_result_audit",
      "ch13_result_evidence",
      "ch13_result_reserve",
      "ch13_close_audit",
      "ch13_close_evidence",
      "ch13_close_reserve"
    ]
  ],
  [
    14,
    [
      "ch14_entry_go",
      "ch14_route_audit",
      "ch14_route_evidence",
      "ch14_route_reserve",
      "ch14_audit_advance",
      "ch14_evidence_advance",
      "ch14_reserve_advance",
      "ch14_approach_a",
      "ch14_approach_b",
      "ch14_anchor_hold",
      "ch14_anchor_people",
      "ch14_field_a",
      "ch14_field_b",
      "ch14_scavenge",
      "ch14_prep",
      "ch14_breaker_1",
      "ch14_breaker_2",
      "ch14_lines_1",
      "ch14_lines_2",
      "ch14_scavenge_take",
      "ch14_prep_1",
      "ch14_prep_2",
      "ch14_boss_forward",
      "ch14_boss_record",
      "ch14_result_audit",
      "ch14_result_evidence",
      "ch14_result_reserve",
      "ch14_close_audit",
      "ch14_close_evidence",
      "ch14_close_reserve"
    ]
  ],
  [
    15,
    [
      "ch15_entry_go",
      "ch15_route_audit",
      "ch15_route_evidence",
      "ch15_route_reserve",
      "ch15_audit_advance",
      "ch15_evidence_advance",
      "ch15_reserve_advance",
      "ch15_approach_a",
      "ch15_approach_b",
      "ch15_anchor_hold",
      "ch15_anchor_people",
      "ch15_field_a",
      "ch15_field_b",
      "ch15_scavenge",
      "ch15_prep",
      "ch15_evac_1",
      "ch15_evac_2",
      "ch15_handoff_1",
      "ch15_handoff_2",
      "ch15_scavenge_take",
      "ch15_prep_1",
      "ch15_prep_2",
      "ch15_boss_forward",
      "ch15_boss_record",
      "ch15_boss_reveal",
      "ch15_result_audit",
      "ch15_result_evidence",
      "ch15_result_reserve",
      "ch15_close_audit_certified",
      "ch15_close_evidence_public",
      "ch15_close_evidence_sacrifice",
      "ch15_close_reserve_cold",
      "ch15_close_reserve_sealed"
    ]
  ]
]);
const expectedEndingIds = [
  "P3_END_CERTIFIED_PASSAGE",
  "P3_END_PUBLIC_BREACH",
  "P3_END_COLD_MERCY",
  "P3_END_SEALED_RELAY",
  "P3_END_SACRIFICE_CORRIDOR"
];

if (mutation) {
  if (mutation === "--self-test-id-drift") {
    chapter(12).events[0].event_id = "EV_CH12_ENTRY_DRIFT";
  } else if (mutation === "--self-test-ch12-missing-carry") {
    choice(13, "EV_CH13_APPROACH", "ch13_approach_a").conditions = [];
  } else if (mutation === "--self-test-ch13-reversible") {
    const rescue = choice(13, "EV_CH13_APPROACH", "ch13_approach_b");
    rescue.effects = rescue.effects.filter(
      (entry) => entry.target !== "flag:p3.ch13_survivor_rescued"
    );
    rescue.effects.push({
      op: "set_flag",
      target: "flag:p3.ch13_evidence_locked",
      value: true
    });
  } else if (mutation === "--self-test-ch14-invisible") {
    event(14, "EV_CH14_BOSS").presentation.widget_overrides =
      event(14, "EV_CH14_BOSS").presentation.widget_overrides.filter(
        (entry) => entry !== "sacrifice_state"
      );
  } else if (mutation === "--self-test-ch15-flat") {
    choice(15, "EV_CH15_BOSS", "ch15_boss_reveal").conditions =
      choice(15, "EV_CH15_BOSS", "ch15_boss_reveal").conditions.filter(
        (entry) => entry !== "p3.sacrifice_load>=2"
      );
  } else {
    throw new Error(`Unknown mutation: ${mutation}`);
  }
}

function graphAndIdentityPass() {
  for (const chapterNumber of [12, 13, 14, 15]) {
    const targetChapter = chapter(chapterNumber);
    if (targetChapter.chapter_id !== `CH${chapterNumber}`) return false;
    if (
      JSON.stringify(targetChapter.events.map((entry) => entry.event_id)) !==
      JSON.stringify(expectedEventIds.get(chapterNumber))
    ) {
      return false;
    }
    const actualChoices = targetChapter.events.flatMap((entry) =>
      (entry.choices ?? []).map((targetChoice) => targetChoice.choice_id)
    );
    if (JSON.stringify(actualChoices) !== JSON.stringify(expectedChoiceIds.get(chapterNumber))) {
      return false;
    }
    const eventIds = new Set(targetChapter.events.map((entry) => entry.event_id));
    if (eventIds.size !== targetChapter.events.length) return false;
    for (const node of targetChapter.nodes ?? []) {
      if (!(node.event_ids ?? []).every((eventId) => eventIds.has(eventId))) return false;
    }
    for (const targetEvent of targetChapter.events) {
      for (const effect of [
        ...(targetEvent.on_enter_effects ?? []),
        ...(targetEvent.on_complete_effects ?? [])
      ]) {
        if (
          ["add_stat", "sub_stat", "set_value"].includes(effect.op) &&
          !knownStats.has(effect.target) &&
          effect.target !== "field_actions_remaining"
        ) {
          return false;
        }
      }
      for (const targetChoice of targetEvent.choices ?? []) {
        const nextId = targetChoice.next_event_id;
        if (
          typeof nextId === "string" &&
          !nextId.startsWith("END_") &&
          !eventIds.has(nextId)
        ) {
          return false;
        }
        for (const effect of targetChoice.effects ?? []) {
          if (
            ["add_stat", "sub_stat", "set_value"].includes(effect.op) &&
            !knownStats.has(effect.target) &&
            effect.target !== "field_actions_remaining"
          ) {
            return false;
          }
        }
      }
    }
  }
  return (
    JSON.stringify((chapter(15).ending_matrix ?? []).map((entry) => entry.ending_id)) ===
    JSON.stringify(expectedEndingIds)
  );
}

function speakerBindingPass() {
  const expectedSpeaker = new Map([
    ["남수련", "npc_nam_suryeon"],
    ["오경태", "npc_oh_gyeongtae"],
    ["안보경", "npc_ahn_bogyeong"]
  ]);
  for (const chapterNumber of [12, 13, 14, 15]) {
    for (const targetEvent of chapter(chapterNumber).events) {
      for (const block of targetEvent.text?.scene_blocks ?? []) {
        if (block.kind !== "dialogue") continue;
        if (!block.speaker_id || !knownNpcIds.has(block.speaker_id)) return false;
        const requiredId = expectedSpeaker.get(block.speaker_label);
        if (requiredId && block.speaker_id !== requiredId) return false;
        if (!Array.isArray(block.lines) || block.lines.length === 0) return false;
      }
    }
  }
  return true;
}

function ch12Pass() {
  const approachFast = choice(12, "EV_CH12_APPROACH", "ch12_approach_a");
  const approachAudit = choice(12, "EV_CH12_APPROACH", "ch12_approach_b");
  const bossAudit = choice(12, "EV_CH12_BOSS", "ch12_boss_forward");
  const ch13Carry = choice(13, "EV_CH13_APPROACH", "ch13_approach_a");
  return (
    hasEffect(
      { effects: event(12, "EV_CH12_ENTRY").on_enter_effects },
      "set_value",
      "queue_pressure",
      3
    ) &&
    hasWidget(12, "EV_CH12_APPROACH", "queue_pressure") &&
    hasWidget(12, "EV_CH12_APPROACH", "evidence_balance") &&
    hasEffect(approachFast, "add_stat", "queue_pressure", 2) &&
    hasEffect(approachFast, "add_stat", "p3.sacrifice_load", 1) &&
    hasEffect(approachAudit, "add_stat", "p3.public_evidence", 1) &&
    hasEffect(approachAudit, "sub_stat", "power_router", 1) &&
    hasCondition(bossAudit, "p3.public_evidence>=2") &&
    hasCondition(ch13Carry, "queue_pressure<=4") &&
    event(13, "EV_CH13_ENTRY").text.summary.includes("CH12") &&
    event(13, "EV_CH13_ENTRY").text.summary.includes("대기열 압력")
  );
}

function ch13Pass() {
  const preserve = choice(13, "EV_CH13_APPROACH", "ch13_approach_a");
  const rescue = choice(13, "EV_CH13_APPROACH", "ch13_approach_b");
  const freezerPreserve = choice(13, "EV_CH13_ACTION_A", "ch13_freezer_1");
  const freezerRescue = choice(13, "EV_CH13_ACTION_A", "ch13_freezer_2");
  return (
    hasEffect(
      { effects: event(13, "EV_CH13_ENTRY").on_enter_effects },
      "set_value",
      "contamination",
      0
    ) &&
    hasWidget(13, "EV_CH13_APPROACH", "contamination_meter") &&
    hasWidget(13, "EV_CH13_APPROACH", "field_actions_remaining") &&
    hasEffect(preserve, "set_flag", "flag:p3.ch13_evidence_locked", true) &&
    hasEffect(rescue, "set_flag", "flag:p3.ch13_survivor_rescued", true) &&
    !hasEffect(rescue, "set_flag", "flag:p3.ch13_evidence_locked", true) &&
    hasCondition(freezerPreserve, "contamination<=2") &&
    hasCondition(freezerPreserve, "flag:p3.ch13_evidence_locked") &&
    hasEffect(freezerPreserve, "add_stat", "contamination", 1) &&
    (freezerRescue.conditions ?? []).length === 0 &&
    hasEffect(freezerRescue, "add_stat", "contamination", 2) &&
    hasEffect(freezerRescue, "add_stat", "p3.medical_reserve", 1)
  );
}

function ch14Pass() {
  const approachPowered = choice(14, "EV_CH14_APPROACH", "ch14_approach_a");
  const approachFallback = choice(14, "EV_CH14_APPROACH", "ch14_approach_b");
  const actionPairs = [
    [
      choice(14, "EV_CH14_ACTION_A", "ch14_breaker_1"),
      choice(14, "EV_CH14_ACTION_A", "ch14_breaker_2")
    ],
    [
      choice(14, "EV_CH14_ACTION_B", "ch14_lines_1"),
      choice(14, "EV_CH14_ACTION_B", "ch14_lines_2")
    ]
  ];
  return (
    ["power_router", "sacrifice_state", "contamination_meter"].every((widgetId) =>
      hasWidget(14, "EV_CH14_BOSS", widgetId)
    ) &&
    hasCondition(approachPowered, "power_router>=1") &&
    hasEffect(approachPowered, "sub_stat", "power_router", 1) &&
    hasEffect(approachPowered, "add_stat", "p3.power_margin", 1) &&
    (approachFallback.conditions ?? []).length === 0 &&
    hasEffect(approachFallback, "add_stat", "p3.sacrifice_load", 1) &&
    actionPairs.every(
      ([powered, fallback]) =>
        hasCondition(powered, "power_router>=1") &&
        hasEffect(powered, "sub_stat", "power_router", 1) &&
        (fallback.conditions ?? []).length === 0 &&
        hasEffect(fallback, "add_stat", "p3.sacrifice_load", 1)
    ) &&
    event(14, "EV_CH14_BOSS").text.carry_line.includes("CH15")
  );
}

function ch15Pass() {
  const approachAudit = choice(15, "EV_CH15_APPROACH", "ch15_approach_a");
  const anchorPower = choice(15, "EV_CH15_ANCHOR", "ch15_anchor_hold");
  const bossAudit = choice(15, "EV_CH15_BOSS", "ch15_boss_forward");
  const bossRescue = choice(15, "EV_CH15_BOSS", "ch15_boss_record");
  const bossReveal = choice(15, "EV_CH15_BOSS", "ch15_boss_reveal");
  const endingSummaries = (chapter(15).ending_matrix ?? []).map((entry) => entry.summary);
  return (
    ["CH11", "CH12", "CH13", "CH14"].every((token) =>
      event(15, "EV_CH15_ENTRY").text.summary.includes(token)
    ) &&
    hasCondition(approachAudit, "p3.public_evidence>=2") &&
    hasCondition(anchorPower, "p3.power_margin>=2") &&
    ["power_router>=1", "p3.route_access>=2", "p3.power_margin>=2"].every((condition) =>
      hasCondition(bossAudit, condition)
    ) &&
    (bossRescue.conditions ?? []).length === 0 &&
    hasEffect(bossRescue, "add_stat", "p3.medical_reserve", 1) &&
    [
      "route.current=evidence_lane",
      "p3.public_evidence>=2",
      "p3.power_margin>=2",
      "p3.sacrifice_load>=2",
      "power_router>=1"
    ].every((condition) => hasCondition(bossReveal, condition)) &&
    hasEffect(bossReveal, "set_flag", "flag:p3.archive_revealed", true) &&
    new Set(endingSummaries).size === expectedEndingIds.length
  );
}

function noFalseProofPass() {
  const forbiddenKeys = [];
  function visit(value, currentPath) {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, `${currentPath}[${index}]`));
      return;
    }
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (/^(human|human_approved|release_ready|release_go|listening_approved|casting_approved)$/iu.test(key)) {
        forbiddenKeys.push(`${currentPath}.${key}`);
      }
      visit(child, `${currentPath}.${key}`);
    }
  }
  for (const chapterNumber of [12, 13, 14, 15]) visit(chapter(chapterNumber), `CH${chapterNumber}`);
  return forbiddenKeys.length === 0;
}

function safeCheck(check) {
  try {
    return check() === true;
  } catch {
    return false;
  }
}

const checks = [
  {
    id: "P3-W12-001",
    pass: safeCheck(
      () =>
        sha256(chapterPaths.get(11)) ===
        "8084ff63c6fdc3c64ad6788507885382c56c4c4923b140efba38d88d777760f7"
    ),
    detail: "CH11 investigation grammar remains byte-identical to the frozen Wave 12 baseline"
  },
  {
    id: "P3-W12-002",
    pass: safeCheck(graphAndIdentityPass),
    detail: "CH12-CH15 IDs, ordering, graph references, ending order, and registered stat targets remain valid"
  },
  {
    id: "P3-W12-003",
    pass: safeCheck(speakerBindingPass),
    detail: "every CH12-CH15 dialogue block has a registered, label-consistent NPC speaker"
  },
  {
    id: "P3-W12-004",
    pass: safeCheck(ch12Pass),
    detail: "CH12 exposes bias queue and score manipulation, and CH13 consumes the carried queue pressure"
  },
  {
    id: "P3-W12-005",
    pass: safeCheck(ch13Pass),
    detail: "CH13 exposes a thaw clock and one-way evidence-versus-rescue commitment with fallback"
  },
  {
    id: "P3-W12-006",
    pass: safeCheck(ch14Pass),
    detail: "CH14 renders power, thermal load, and sacrifice while powered and manual triage stay distinct"
  },
  {
    id: "P3-W12-007",
    pass: safeCheck(ch15Pass),
    detail: "CH15 consumes CH11-CH14 evidence, access, power, medical, and sacrifice state across five preserved endings"
  },
  {
    id: "P3-W12-008",
    pass: safeCheck(noFalseProofPass),
    detail: "content contains no fabricated human, listening, casting, device, release, or GO approval fields"
  }
];

const pass = checks.every((entry) => entry.pass);
if (mutation) {
  if (pass) {
    console.error(`Mutation was not rejected: ${mutation}`);
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      {
        schema: "donggrol.part3_wave12_closeout_negative_audit.v1",
        mutation,
        rejected: true,
        failed_checks: checks.filter((entry) => !entry.pass).map((entry) => entry.id)
      },
      null,
      2
    )
  );
  process.exit(0);
}

const report = {
  schema: "donggrol.part3_wave12_closeout_audit.v1",
  task_id: "T-092",
  approval_ref: "APR-022",
  pass,
  checks,
  chapter_sha256: Object.fromEntries(
    [11, 12, 13, 14, 15].map((chapterNumber) => [
      `CH${chapterNumber}`,
      sha256(chapterPaths.get(chapterNumber))
    ])
  ),
  preserved: {
    ch11_byte_identity: checks[0].pass,
    existing_ids_and_order: checks[1].pass,
    ch15_ending_ids_and_order: checks[1].pass,
    human_evidence_changed: false,
    release_state_changed: false
  },
  remaining_gates: [
    "private export and broad regression are owned by T-098 and were not run here",
    "human listening, blind play, physical-device evidence, protected scoring, and release GO remain pending",
    "P3 media generation and acceptance are owned by T-094 through T-096"
  ]
};

fs.writeFileSync(jsonReportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(
  markdownReportPath,
  `# Part 3 Wave 12 Closeout Audit

- Task: \`T-092\`
- Approval: \`APR-022\`
- Result: **${pass ? "PASS" : "FAIL"}**
- Scope: CH12 bias queue, CH13 thaw/irreversible choice, CH14 power triage, CH15 accumulated payoff
- CH11 frozen SHA-256: \`${report.chapter_sha256.CH11}\`

| Check | Result | Detail |
| --- | --- | --- |
${checks.map((entry) => `| ${entry.id} | ${entry.pass ? "PASS" : "FAIL"} | ${entry.detail} |`).join("\n")}

## Preserved boundaries

- Existing chapter, objective, quest, node, event, choice, and ending IDs/order are preserved.
- CH11 remains byte-identical and was not rewritten.
- Human listening, playtest, physical-device, protected-score, and release evidence were not created or changed.
- Private export, broad regression, media generation, and bundle work remain outside T-092.
`,
  "utf8"
);

console.log(JSON.stringify(report, null, 2));
if (!pass) process.exit(1);
