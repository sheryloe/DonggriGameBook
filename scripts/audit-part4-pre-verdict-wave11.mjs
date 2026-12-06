import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["CH16", "CH17", "CH18", "CH19", "CH20"];
const chapterFiles = Object.fromEntries(
  chapterIds.map((chapterId) => [
    chapterId,
    path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`)
  ])
);
const chapters = Object.fromEntries(
  chapterIds.map((chapterId) => [chapterId, JSON.parse(fs.readFileSync(chapterFiles[chapterId], "utf8"))])
);
const npcRegistry = JSON.parse(
  fs.readFileSync(path.join(root, "private", "content", "data", "npc.registry.json"), "utf8")
);
const registeredNpcIds = new Set((npcRegistry.npcs ?? []).map((npc) => npc.npc_id));
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

const expectedEventIds = {
  CH16: [
    "EV_CH16_ENTRY", "EV_CH16_ROUTE", "EV_CH16_ROUTE_ORDER", "EV_CH16_ROUTE_WITNESS",
    "EV_CH16_ROUTE_SOLIDARITY", "EV_CH16_APPROACH", "EV_CH16_ANCHOR", "EV_CH16_FIELD_HUB",
    "EV_CH16_ACTION_A", "EV_CH16_ACTION_B", "EV_CH16_SCAVENGE", "EV_CH16_PREP",
    "EV_CH16_BOSS", "EV_CH16_RESULT", "EV_CH16_RESULT_ORDER", "EV_CH16_RESULT_WITNESS",
    "EV_CH16_RESULT_SOLIDARITY"
  ],
  CH17: [
    "EV_CH17_ENTRY", "EV_CH17_ROUTE", "EV_CH17_ROUTE_ORDER", "EV_CH17_ROUTE_WITNESS",
    "EV_CH17_ROUTE_SOLIDARITY", "EV_CH17_APPROACH", "EV_CH17_ANCHOR", "EV_CH17_FIELD_HUB",
    "EV_CH17_ACTION_A", "EV_CH17_ACTION_B", "EV_CH17_SCAVENGE", "EV_CH17_PREP",
    "EV_CH17_BOSS", "EV_CH17_RESULT", "EV_CH17_RESULT_ORDER", "EV_CH17_RESULT_WITNESS",
    "EV_CH17_RESULT_SOLIDARITY"
  ],
  CH18: [
    "EV_CH18_ENTRY", "EV_CH18_ROUTE", "EV_CH18_ROUTE_ORDER", "EV_CH18_ROUTE_WITNESS",
    "EV_CH18_ROUTE_SOLIDARITY", "EV_CH18_APPROACH", "EV_CH18_ANCHOR", "EV_CH18_FIELD_HUB",
    "EV_CH18_ACTION_A", "EV_CH18_ACTION_B", "EV_CH18_SCAVENGE", "EV_CH18_PREP",
    "EV_CH18_HEARING", "EV_CH18_VOTE", "EV_CH18_BOSS", "EV_CH18_RESULT",
    "EV_CH18_RESULT_ORDER", "EV_CH18_RESULT_WITNESS", "EV_CH18_RESULT_SOLIDARITY"
  ],
  CH19: [
    "EV_CH19_ENTRY", "EV_CH19_ROUTE", "EV_CH19_ROUTE_ORDER", "EV_CH19_ROUTE_WITNESS",
    "EV_CH19_ROUTE_SOLIDARITY", "EV_CH19_APPROACH", "EV_CH19_ANCHOR", "EV_CH19_FIELD_HUB",
    "EV_CH19_ACTION_A", "EV_CH19_ACTION_B", "EV_CH19_SCAVENGE", "EV_CH19_PREP",
    "EV_CH19_VERDICT_DRAFT", "EV_CH19_BOSS", "EV_CH19_RESULT", "EV_CH19_RESULT_ORDER",
    "EV_CH19_RESULT_WITNESS", "EV_CH19_RESULT_SOLIDARITY"
  ],
  CH20: [
    "EV_CH20_ENTRY", "EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3",
    "EV_CH20_ROUTE", "EV_CH20_ROUTE_ORDER", "EV_CH20_ROUTE_WITNESS",
    "EV_CH20_ROUTE_SOLIDARITY", "EV_CH20_APPROACH", "EV_CH20_ANCHOR", "EV_CH20_FIELD_HUB",
    "EV_CH20_ACTION_A", "EV_CH20_ACTION_B", "EV_CH20_SCAVENGE", "EV_CH20_PREP",
    "EV_CH20_BOSS", "EV_CH20_RESULT", "EV_CH20_RESULT_ORDER", "EV_CH20_RESULT_WITNESS",
    "EV_CH20_RESULT_SOLIDARITY", "EV_CH20_VERDICT"
  ]
};

const expectedEndingIds = [
  "P4_END_ORDERED_SELECTION",
  "P4_END_GATE_BROKEN",
  "P4_END_WITNESSED_REDESIGN",
  "P4_END_ARCHIVE_OF_ABSENCE",
  "P4_END_LAST_RECEIVER"
];

function event(chapterId, eventId) {
  return chapters[chapterId].events.find((entry) => entry.event_id === eventId);
}

function eventText(target) {
  return [
    target?.text?.summary ?? "",
    ...(target?.text?.body ?? []),
    target?.text?.carry_line ?? "",
    ...(target?.text?.scene_blocks ?? []).flatMap((block) => [
      block.speaker_label ?? "",
      ...(block.lines ?? [])
    ])
  ].join("\n");
}

function chapterText(chapterId) {
  const chapter = chapters[chapterId];
  return [
    chapter.title,
    chapter.role,
    ...(chapter.objectives ?? []).map((objective) => objective.text),
    ...(chapter.quest_tracks ?? []).flatMap((track) => [track.title, track.summary]),
    ...(chapter.nodes ?? []).flatMap((node) => [node.name, node.description]),
    ...(chapter.events ?? []).flatMap((entry) => [
      entry.title,
      eventText(entry),
      ...(entry.choices ?? []).flatMap((choice) => [
        choice.label,
        choice.preview,
        choice.gain_label,
        choice.cost_label,
        choice.risk_label
      ])
    ]),
    ...(chapter.ending_matrix ?? []).flatMap((ending) => [ending.title, ending.summary, ending.hint]),
    ...(chapter.chapter_cinematic?.beats ?? []).flatMap((beat) => [beat.title, beat.summary])
  ].filter(Boolean).join("\n");
}

function dialogueBlocks(target) {
  return (target?.text?.scene_blocks ?? []).filter((block) => block.kind === "dialogue");
}

function setFlags(target) {
  return new Set(
    [
      ...(target?.on_enter_effects ?? []),
      ...(target?.on_complete_effects ?? []),
      ...(target?.choices ?? []).flatMap((choice) => choice.effects ?? [])
    ]
      .filter((effect) => effect.op === "set_flag" && effect.value === true)
      .map((effect) => effect.target)
  );
}

function equalOrder(actual, expected) {
  return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

const criticalSpeakerEvents = {
  CH16: ["EV_CH16_ENTRY", "EV_CH16_ROUTE"],
  CH17: ["EV_CH17_ENTRY", "EV_CH17_ROUTE", "EV_CH17_FIELD_HUB", "EV_CH17_ACTION_A", "EV_CH17_ACTION_B"],
  CH18: ["EV_CH18_ENTRY", "EV_CH18_HEARING", "EV_CH18_VOTE", "EV_CH18_BOSS"],
  CH19: ["EV_CH19_ENTRY", "EV_CH19_ROUTE", "EV_CH19_VERDICT_DRAFT", "EV_CH19_BOSS"],
  CH20: ["EV_CH20_ENTRY", "EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3", "EV_CH20_ROUTE", "EV_CH20_VERDICT"]
};

if (selfTest === "--self-test-drop-event") chapters.CH18.events.splice(12, 1);
if (selfTest === "--self-test-role-succession") {
  const route = event("CH16", "EV_CH16_ROUTE");
  route.choices[0].effects = route.choices[0].effects.filter(
    (effect) => effect.target !== "flag:p4.successor_order"
  );
}
if (selfTest === "--self-test-gate-manifest") {
  const route = event("CH17", "EV_CH17_ROUTE");
  route.choices[1].effects = route.choices[1].effects.filter(
    (effect) => effect.target !== "flag:p4.gate_manifest_witness"
  );
}
if (selfTest === "--self-test-hearing-speaker") {
  dialogueBlocks(event("CH18", "EV_CH18_HEARING"))[0].speaker_id = "";
}
if (selfTest === "--self-test-political-lock") {
  event("CH19", "EV_CH19_ROUTE").on_enter_effects = [];
}
if (selfTest === "--self-test-last-receiver") {
  const receiver = event("CH20", "EV_CH20_VERDICT").choices.find(
    (choice) => choice.choice_id === "ch20_verdict_receiver"
  );
  receiver.effects = receiver.effects.filter(
    (effect) => effect.target !== "flag:p4.last_receiver_transmission"
  );
}
if (selfTest === "--self-test-unknown-speaker") {
  dialogueBlocks(event("CH19", "EV_CH19_ROUTE"))[0].speaker_id = "npc_unknown_wave11";
}

const orderedIdsPass = chapterIds.every((chapterId) =>
  equalOrder(chapters[chapterId].events.map((entry) => entry.event_id), expectedEventIds[chapterId])
);

const graphErrors = [];
for (const chapterId of chapterIds) {
  const chapter = chapters[chapterId];
  const eventIds = new Set(chapter.events.map((entry) => entry.event_id));
  const nodeIds = new Set((chapter.nodes ?? []).map((node) => node.node_id));
  for (const target of chapter.events) {
    if (!nodeIds.has(target.node_id)) graphErrors.push(`${chapterId}:${target.event_id}:unknown_node:${target.node_id}`);
    for (const choice of target.choices ?? []) {
      const nextEventId = choice.next_event_id;
      if (nextEventId && !nextEventId.startsWith("END_") && !eventIds.has(nextEventId)) {
        graphErrors.push(`${chapterId}:${target.event_id}:${choice.choice_id}:unknown_next:${nextEventId}`);
      }
      if (choice.next_node_id && !nodeIds.has(choice.next_node_id)) {
        graphErrors.push(`${chapterId}:${target.event_id}:${choice.choice_id}:unknown_next_node:${choice.next_node_id}`);
      }
    }
  }
}

const criticalSpeakerRows = Object.entries(criticalSpeakerEvents).flatMap(([chapterId, eventIds]) =>
  eventIds.flatMap((eventId) =>
    dialogueBlocks(event(chapterId, eventId)).map((block) => ({
      chapter_id: chapterId,
      event_id: eventId,
      speaker_id: block.speaker_id,
      registered: registeredNpcIds.has(block.speaker_id),
      attached_to_event: event(chapterId, eventId)?.npc_ids?.includes(block.speaker_id) === true
    }))
  )
);
const allDialogueRows = chapterIds.flatMap((chapterId) =>
  chapters[chapterId].events.flatMap((target) =>
    dialogueBlocks(target).map((block) => ({
      chapter_id: chapterId,
      event_id: target.event_id,
      speaker_id: block.speaker_id
    }))
  )
);

const successorFlags = setFlags(event("CH16", "EV_CH16_ROUTE"));
const roleSuccessionPass = [
  "flag:p4.successor_order",
  "flag:p4.successor_witness",
  "flag:p4.successor_solidarity"
].every((flag) => successorFlags.has(flag))
  && ["완장", "인계", "권한"].every((token) => chapterText("CH16").includes(token));

const manifestFlags = setFlags(event("CH17", "EV_CH17_ROUTE"));
const gateManifestPass = [
  "flag:p4.gate_manifest_order",
  "flag:p4.gate_manifest_witness",
  "flag:p4.gate_manifest_solidarity"
].every((flag) => manifestFlags.has(flag))
  && ["수문", "군중", "통행 명단", "실인원"].every((token) => chapterText("CH17").includes(token));

const hearingSpeakerIds = [
  "EV_CH18_HEARING",
  "EV_CH18_VOTE",
  "EV_CH18_BOSS"
].flatMap((eventId) => dialogueBlocks(event("CH18", eventId)).map((block) => block.speaker_id));
const hearingFlags = setFlags(event("CH18", "EV_CH18_HEARING"));
const hearingPass = new Set(hearingSpeakerIds).size === 3
  && hearingSpeakerIds.every((speakerId) => registeredNpcIds.has(speakerId))
  && ["신도겸", "모은재", "윤해인", "남수련"].every((name) => chapterText("CH18").includes(name))
  && hearingFlags.has("flag:p4.hearing_procedure_kept")
  && hearingFlags.has("flag:p4.hearing_floor_opened");

const confrontationSpeakers = [
  ["EV_CH19_ENTRY", "npc_cha_munsik"],
  ["EV_CH19_ROUTE", "npc_yoon_haein"],
  ["EV_CH19_VERDICT_DRAFT", "npc_kim_ara"]
];
const draftFlags = setFlags(event("CH19", "EV_CH19_VERDICT_DRAFT"));
const politicalLockPass = confrontationSpeakers.every(([eventId, speakerId]) =>
  dialogueBlocks(event("CH19", eventId)).some((block) => block.speaker_id === speakerId)
) && setFlags(event("CH19", "EV_CH19_ROUTE")).has("flag:p4.political_confrontation_opened")
  && ["flag:p4.execution_lock_order", "flag:p4.execution_lock_witness", "flag:p4.execution_lock_solidarity"]
    .every((flag) => draftFlags.has(flag))
  && ["통치", "공개 책임", "잠근"].every((token) => chapterText("CH19").includes(token));

const endingIds = (chapters.CH20.ending_matrix ?? []).map((ending) => ending.ending_id);
const receiverChoice = event("CH20", "EV_CH20_VERDICT").choices.find(
  (choice) => choice.choice_id === "ch20_verdict_receiver"
);
const receiverFlags = setFlags({ choices: [receiverChoice] });
const lastReceiverPass = equalOrder(endingIds, expectedEndingIds)
  && receiverFlags.has("flag:p4.last_receiver_transmission")
  && ["마지막 수신자", "회신음", "에필로그", "누락 명단"].every((token) => chapterText("CH20").includes(token));

const checks = [
  {
    id: "P4-W11-001",
    pass: orderedIdsPass && chapters.CH20.ending_matrix.length === 5,
    detail: "CH16-CH20 event order and five canonical P4 endings are unchanged"
  },
  {
    id: "P4-W11-002",
    pass: graphErrors.length === 0,
    detail: `event/node graph reference errors=${graphErrors.length}`
  },
  {
    id: "P4-W11-003",
    pass: criticalSpeakerRows.length === 21
      && criticalSpeakerRows.every((row) => row.speaker_id && row.registered && row.attached_to_event),
    detail: `critical registered speaker bindings=${criticalSpeakerRows.filter((row) => row.speaker_id && row.registered && row.attached_to_event).length}/${criticalSpeakerRows.length}`
  },
  {
    id: "P4-W11-004",
    pass: roleSuccessionPass,
    detail: "CH16 exposes three role-succession callbacks and makes transferred authority readable"
  },
  {
    id: "P4-W11-005",
    pass: gateManifestPass,
    detail: "CH17 binds gate, crowd, actual headcount, and manifest responsibility"
  },
  {
    id: "P4-W11-006",
    pass: hearingPass,
    detail: `CH18 hearing chain uses ${new Set(hearingSpeakerIds).size} registered speakers plus four named positions`
  },
  {
    id: "P4-W11-007",
    pass: politicalLockPass,
    detail: "CH19 stages Cha/Yoon confrontation, Kim lock, and three irreversible execution callbacks"
  },
  {
    id: "P4-W11-008",
    pass: lastReceiverPass,
    detail: "CH20 preserves five endings and gives Last Receiver an explicit transmission/epilogue callback"
  }
];

const pass = checks.every((check) => check.pass);
if (selfTest) {
  if (pass) {
    console.error(`[part4-pre-verdict-wave11] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part4-pre-verdict-wave11] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

console.log(JSON.stringify({
  schema: "donggrol.part4.pre_verdict_wave11_audit.v1",
  pass,
  status: pass ? "automatic_p4_immersion_contract_passed_human_play_pending" : "p4_immersion_contract_failed",
  checks,
  event_counts: Object.fromEntries(chapterIds.map((chapterId) => [chapterId, chapters[chapterId].events.length])),
  ending_ids: endingIds,
  critical_speaker_bindings: criticalSpeakerRows.length,
  empty_dialogue_blocks_outside_critical_scope: allDialogueRows.filter((row) => !row.speaker_id).length,
  human_immersion_proven: false,
  release_go_allowed: false
}, null, 2));
if (!pass) process.exit(1);
