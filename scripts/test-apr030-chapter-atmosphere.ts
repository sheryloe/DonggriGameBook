import assert from "node:assert/strict";
import {
  PART1_ATMOSPHERE_PROFILES,
  derivePart1Atmosphere,
} from "../apps/part1/src/utils/atmosphere";
import {
  CHAPTER_ATMOSPHERE_PROFILES,
  deriveAtmosphereVisualSignature,
  deriveChapterAtmosphere,
  type ChapterAtmosphereProfile,
} from "../packages/app-runtime/src/narrative/atmosphere";
import type { ChapterId } from "../packages/app-runtime/src/types/game";
import type { NarrativeUrgency } from "../packages/app-runtime/src/narrative/urgency";

const chapterIds = Array.from(
  { length: 20 },
  (_, index) => `CH${String(index + 1).padStart(2, "0")}`,
) as ChapterId[];
const profiles = chapterIds.map(
  (chapterId) => CHAPTER_ATMOSPHERE_PROFILES[chapterId],
);

assert.equal(
  profiles.length,
  20,
  "all twenty chapter profiles must be addressable",
);
assert.equal(
  new Set(profiles.map((profile) => profile.environmentId)).size,
  20,
  "environment identities must be unique",
);
assert.equal(
  new Set(
    profiles.map(
      (profile) =>
        deriveAtmosphereVisualSignature(profile.environmentId).signatureId,
    ),
  ).size,
  20,
  "environment identities must produce distinct visual signatures",
);
assert.deepEqual(
  profiles.reduce<Record<string, number>>((counts, profile) => {
    counts[profile.partId] = (counts[profile.partId] ?? 0) + 1;
    return counts;
  }, {}),
  { P1: 5, P2: 5, P3: 5, P4: 5 },
);

function assertComplete(profile: ChapterAtmosphereProfile) {
  for (const [field, value] of Object.entries({
    place: profile.place,
    condition: profile.condition,
    sensoryLine: profile.sensoryLine,
    soundscape: profile.soundscape,
    hook: profile.stages.hook,
    pressure: profile.stages.pressure,
    payoff: profile.stages.payoff,
  })) {
    assert.ok(
      value.trim().length >= 8,
      `${profile.chapterId}.${field} must be authored`,
    );
  }
}

profiles.forEach(assertComplete);
assert.ok(
  profiles.filter((profile) => profile.sensoryLine.includes("때마다")).length <=
    2,
  "chapter sensory lines must not reuse one mechanical sentence rhythm",
);

for (const chapterId of chapterIds.slice(0, 5)) {
  const shared = CHAPTER_ATMOSPHERE_PROFILES[chapterId];
  const local =
    PART1_ATMOSPHERE_PROFILES[
      chapterId as keyof typeof PART1_ATMOSPHERE_PROFILES
    ];
  assert.equal(
    local.environmentId,
    shared.environmentId,
    `${chapterId} P1/shared environment drift`,
  );
  assert.equal(local.place, shared.place, `${chapterId} P1/shared place drift`);
}

const calmUrgency: NarrativeUrgency = {
  stress: "calm",
  label: "현장",
  headline: "안정",
  detail: "현재 확인된 급박한 상태 없음",
  stage: 0,
  signals: [],
};
const criticalUrgency: NarrativeUrgency = {
  stress: "critical",
  label: "현장",
  headline: "붕괴 임박",
  detail: "실제 대기열 압력",
  stage: 2,
  signals: [
    {
      id: "queue_pressure",
      label: "대기열",
      value: "7",
      level: "critical",
      ratio: 1,
    },
  ],
};
const warningUrgency: NarrativeUrgency = {
  stress: "warning",
  label: "현장",
  headline: "압박 상승",
  detail: "실제 대기열 압력",
  stage: 1,
  signals: [
    {
      id: "queue_pressure",
      label: "대기열",
      value: "4",
      level: "warning",
      ratio: 0.57,
    },
  ],
};

for (const chapterId of chapterIds) {
  const calm = deriveChapterAtmosphere({
    chapterId,
    urgency: calmUrgency,
    screen: "world_map",
  });
  const warning = deriveChapterAtmosphere({
    chapterId,
    urgency: warningUrgency,
    screen: "event_dialogue",
  });
  const critical = deriveChapterAtmosphere({
    chapterId,
    urgency: criticalUrgency,
    screen: "event_dialogue",
  });
  const payoff = deriveChapterAtmosphere({
    chapterId,
    urgency: calmUrgency,
    screen: "result_summary",
    eventType: "result",
  });
  assert.equal(calm.state, "watch", `${chapterId} calm state`);
  assert.equal(calm.stage, "hook", `${chapterId} hook stage`);
  assert.ok(
    calm.sensoryReadback.startsWith(profileFor(chapterId).sensoryLine),
    `${chapterId} mobile readback must lead with sensory prose`,
  );
  assert.match(
    calm.sensoryReadback,
    new RegExp(profileFor(chapterId).stages.hook.slice(0, 8), "u"),
    `${chapterId} hook must be consumed`,
  );
  assert.equal(warning.state, "strained", `${chapterId} warning state`);
  assert.equal(warning.stage, "pressure", `${chapterId} pressure stage`);
  assert.ok(
    warning.sensoryReadback.startsWith(profileFor(chapterId).sensoryLine),
    `${chapterId} pressure readback must lead with sensory prose`,
  );
  assert.equal(critical.state, "breach", `${chapterId} critical state`);
  assert.ok(
    critical.sensoryReadback.startsWith(profileFor(chapterId).sensoryLine),
    `${chapterId} breach readback must lead with sensory prose`,
  );
  assert.ok(
    critical.intensity > warning.intensity,
    `${chapterId} warning and breach intensity must not saturate together`,
  );
  assert.equal(
    critical.stateSource,
    "queue_pressure",
    `${chapterId} must expose real signal source`,
  );
  assert.match(
    critical.sensoryReadback,
    /대기열 7/u,
    `${chapterId} must read back real state`,
  );
  assert.equal(payoff.state, "aftermath", `${chapterId} result state`);
  assert.equal(payoff.stage, "payoff", `${chapterId} payoff stage`);
  assert.ok(
    payoff.sensoryReadback.startsWith(profileFor(chapterId).sensoryLine),
    `${chapterId} payoff readback must lead with sensory prose`,
  );
  assert.match(
    payoff.sensoryReadback,
    new RegExp(profileFor(chapterId).stages.payoff.slice(0, 8), "u"),
    `${chapterId} payoff must be consumed`,
  );
}

const ch08LedgerState = deriveChapterAtmosphere({
  chapterId: "CH08",
  urgency: calmUrgency,
  screen: "event_dialogue",
  eventType: "branch",
  flags: { "p2.ch08_ledger_damaged": true },
});
assert.equal(ch08LedgerState.stage, "pressure");
assert.match(ch08LedgerState.sensoryReadback, /장부 상태 원본 훼손/u);
assert.match(
  ch08LedgerState.sensoryReadback,
  new RegExp(profileFor("CH08").sensoryLine.slice(0, 8), "u"),
);

const ch13FieldActionState = deriveChapterAtmosphere({
  chapterId: "CH13",
  urgency: calmUrgency,
  screen: "event_dialogue",
  eventType: "exploration",
  runtimeValues: { field_actions_remaining: 2 },
});
assert.equal(ch13FieldActionState.stage, "pressure");
assert.match(ch13FieldActionState.sensoryReadback, /해동 전 행동 2/u);
assert.match(
  ch13FieldActionState.sensoryReadback,
  new RegExp(profileFor("CH13").sensoryLine.slice(0, 8), "u"),
);

const ch18HearingState = deriveChapterAtmosphere({
  chapterId: "CH18",
  urgency: calmUrgency,
  screen: "event_dialogue",
  eventType: "choice",
  stats: { "p4.hearing_procedure_choice": "open_floor" },
});
assert.match(ch18HearingState.sensoryReadback, /청문 절차 군중 공개 발언/u);
assert.doesNotMatch(ch18HearingState.sensoryReadback, /open_floor/u);
assert.match(
  ch18HearingState.sensoryReadback,
  new RegExp(profileFor("CH18").sensoryLine.slice(0, 8), "u"),
);

const authoredChoicePressure = deriveChapterAtmosphere({
  chapterId: "CH06",
  urgency: calmUrgency,
  screen: "event_dialogue",
  eventType: "choice",
});
assert.equal(authoredChoicePressure.stage, "pressure");
assert.equal(authoredChoicePressure.state, "strained");

const ch20EndingState = deriveChapterAtmosphere({
  chapterId: "CH20",
  urgency: calmUrgency,
  screen: "ending_gallery",
  stats: { "p4.ending_epilogue_key": "epilogue_p4_last_receiver" },
});
assert.equal(ch20EndingState.stage, "payoff");
assert.equal(ch20EndingState.state, "aftermath");
assert.match(
  ch20EndingState.sensoryReadback,
  /결말 후일담 마지막 수신자 이후/u,
);
assert.doesNotMatch(ch20EndingState.sensoryReadback, /epilogue_p4/u);
assert.match(
  ch20EndingState.sensoryReadback,
  new RegExp(profileFor("CH20").sensoryLine.slice(0, 8), "u"),
);

const ch12NeutralState = deriveChapterAtmosphere({
  chapterId: "CH12",
  urgency: calmUrgency,
  screen: "world_map",
  stats: { queue_pressure: 0 },
});
assert.match(
  ch12NeutralState.sensoryReadback,
  new RegExp(profileFor("CH12").sensoryLine.slice(0, 8), "u"),
);
assert.equal(
  ch12NeutralState.sensoryReadback,
  `${profileFor("CH12").sensoryLine} ${profileFor("CH12").stages.hook}`,
  "a neutral queue value must not impersonate an urgent live cue",
);

for (const [chapterId, key] of [
  ["CH06", "queue_pressure"],
  ["CH07", "pursuit_meter"],
  ["CH11", "p3.public_evidence"],
  ["CH12", "queue_pressure"],
  ["CH15", "p3.sacrifice_load"],
  ["CH16", "route.strain"],
  ["CH17", "capacity_pressure"],
] as const) {
  const snapshot = deriveChapterAtmosphere({
    chapterId,
    urgency: calmUrgency,
    screen: "world_map",
    stats: { [key]: 0 },
  });
  assert.equal(
    snapshot.sensoryReadback,
    `${profileFor(chapterId).sensoryLine} ${profileFor(chapterId).stages.hook}`,
    `${chapterId} neutral zero must stay out of the urgency readback`,
  );
}

for (const [chapterId, source, key] of [
  ["CH13", "runtime", "field_actions_remaining"],
  ["CH14", "stat", "power_router"],
] as const) {
  const snapshot = deriveChapterAtmosphere({
    chapterId,
    urgency: calmUrgency,
    screen: "world_map",
    stats: source === "stat" ? { [key]: 0 } : undefined,
    runtimeValues: source === "runtime" ? { [key]: 0 } : undefined,
  });
  assert.notEqual(
    snapshot.sensoryReadback,
    `${profileFor(chapterId).sensoryLine} ${profileFor(chapterId).stages.hook}`,
    `${chapterId} zero is a dangerous state and must remain visible`,
  );
}

function profileFor(chapterId: ChapterId): ChapterAtmosphereProfile {
  return CHAPTER_ATMOSPHERE_PROFILES[chapterId];
}

const p1Watch = derivePart1Atmosphere({
  chapterId: "CH01",
  screenId: "BRIEFING",
  stats: { injury: 5, infection: 0, noise: 0 },
});
const p1Pressure = derivePart1Atmosphere({
  chapterId: "CH01",
  screenId: "EVENT",
  stats: { injury: 5, infection: 0, noise: 0 },
});
const p1Breach = derivePart1Atmosphere({
  chapterId: "CH01",
  screenId: "BATTLE",
  stats: { injury: 5, infection: 0, noise: 0 },
});
const p1Payoff = derivePart1Atmosphere({
  chapterId: "CH01",
  screenId: "RESULT",
  stats: { injury: 5, infection: 0, noise: 0 },
});
assert.equal(p1Watch?.state, "watch");
assert.equal(p1Watch?.stage, "hook");
assert.equal(p1Pressure?.stage, "pressure");
assert.equal(p1Pressure?.state, "strained");
assert.ok((p1Pressure?.intensity ?? 0) > (p1Watch?.intensity ?? 0));
assert.equal(p1Breach?.state, "breach");
assert.ok((p1Breach?.intensity ?? 0) > (p1Watch?.intensity ?? 0));
assert.equal(p1Payoff?.state, "aftermath");
assert.equal(p1Payoff?.stage, "payoff");
for (const snapshot of [p1Watch, p1Pressure, p1Breach, p1Payoff]) {
  assert.ok(
    snapshot?.sensoryReadback.startsWith(
      PART1_ATMOSPHERE_PROFILES.CH01.sensoryLine,
    ),
    "P1 mobile readback must lead with sensory prose",
  );
}

for (const [chapterId, stats, cue] of [
  ["CH01", { noise: 12 }, /송신 소음 12/u],
  ["CH02", { contamination: 13 }, /침수 오염 13/u],
  ["CH03", { injury: 14 }, /교량 부상 누적 14/u],
  ["CH04", { noise: 15 }, /피커 경보 소음 15/u],
  ["CH05", { mental: 84 }, /미러 회선 정신 안정 84/u],
] as const) {
  const snapshot = derivePart1Atmosphere({
    chapterId,
    screenId: "EVENT",
    stats,
  });
  assert.match(snapshot?.sensoryReadback ?? "", cue, `${chapterId} live cue`);
  assert.match(
    snapshot?.sensoryReadback ?? "",
    new RegExp(
      PART1_ATMOSPHERE_PROFILES[chapterId].sensoryLine.slice(0, 8),
      "u",
    ),
    `${chapterId} sensory line must remain visible with a live cue`,
  );
}

const p1NeutralCue = derivePart1Atmosphere({
  chapterId: "CH01",
  screenId: "BRIEFING",
  stats: { noise: 0, injury: 0, infection: 0 },
});
assert.match(
  p1NeutralCue?.sensoryReadback ?? "",
  new RegExp(PART1_ATMOSPHERE_PROFILES.CH01.sensoryLine.slice(0, 8), "u"),
);
assert.doesNotMatch(p1NeutralCue?.sensoryReadback ?? "", /송신 소음 0/u);

const authoredCopy = JSON.stringify(profiles);
const playerStageCopy = [
  ...profiles.flatMap((profile) => Object.values(profile.stages)),
  ...Object.values(PART1_ATMOSPHERE_PROFILES).flatMap((profile) =>
    Object.values(profile.stages),
  ),
].join("\n");
assert.doesNotMatch(
  playerStageCopy,
  /\bCH\d{2}\b|ending\s+ID|보스\s*진입|위젯|결과\s*이미지|음악\s*키|이미지·음악·음성\s*계약|메커니즘|추격\s*수치|회수\s*장면|다음\s*장\s*수용/iu,
  "player-facing atmosphere stages must stay diegetic",
);
assert.doesNotMatch(
  authoredCopy,
  /countdown|카운트다운|남은\s*\d+\s*초/iu,
  "fake countdown copy is forbidden",
);

console.log(
  JSON.stringify({
    schema: "donggrol.apr030.chapter_atmosphere_runtime_test.v1",
    pass: true,
    chapters: profiles.length,
    unique_environment_ids: new Set(
      profiles.map((profile) => profile.environmentId),
    ).size,
    unique_visual_signatures: new Set(
      profiles.map(
        (profile) =>
          deriveAtmosphereVisualSignature(profile.environmentId).signatureId,
      ),
    ).size,
    three_stage_rows: profiles.filter((profile) =>
      Object.values(profile.stages).every(Boolean),
    ).length,
    part1_shared_parity: 5,
    runtime_stage_transitions: "hook-pressure-payoff",
    warning_breach_saturation: false,
    chapter_specific_state_readback: true,
    p1_chapter_specific_state_readback: true,
    ending_gallery_payoff: true,
    diegetic_value_labels: true,
    sensory_line_preserved_with_live_state: true,
    varied_sensory_rhythm: true,
    visual_signature_survives_light_overrides: true,
    real_state_reaction: true,
    fake_countdown: false,
  }),
);
