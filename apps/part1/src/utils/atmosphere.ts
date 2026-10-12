export type Part1AtmosphereProfile = {
  chapterId: "CH01" | "CH02" | "CH03" | "CH04" | "CH05";
  environmentId: string;
  place: string;
  condition: string;
  sensoryLine: string;
  soundscape: string;
  motion: "ash" | "rain" | "glass" | "spark" | "data";
  light: "dead-signal" | "flood-red" | "glass-cold" | "sodium" | "terminal";
  baseIntensity: 1 | 2;
  stages: { hook: string; pressure: string; payoff: string };
};

export type Part1AtmosphereSnapshot = Part1AtmosphereProfile & {
  intensity: 1 | 2 | 3 | 4;
  state: "watch" | "strained" | "breach" | "aftermath";
  stage: "hook" | "pressure" | "payoff";
  stageLine: string;
  sensoryReadback: string;
  visualSignature: {
    hueShift: number;
    signalAngle: number;
    grainSize: number;
    signatureId: string;
  };
};

export const PART1_ATMOSPHERE_PROFILES: Record<
  Part1AtmosphereProfile["chapterId"],
  Part1AtmosphereProfile
> = {
  CH01: {
    chapterId: "CH01",
    environmentId: "dead-broadcast-district",
    place: "송신이 끊긴 여의도",
    condition: "재가 쌓인 방송가와 죽은 안테나",
    sensoryLine:
      "바람이 안테나를 긁고 지나간 뒤, 끊긴 주파수가 한 박자 늦게 되돌아온다.",
    soundscape: "송신 잡음 · 케이블 마찰 · 먼 화재",
    motion: "ash",
    light: "dead-signal",
    baseIntensity: 1,
    stages: {
      hook: "죽은 방송 신호가 구조 요청처럼 되살아난다.",
      // r124 review 14 (2026-10-03): was 「재와 소음이 선택 지연의 흔적을 남긴다.」 — system talk in the scene-sense strip.
      pressure: "머뭇거린 만큼 재가 쌓이고, 낸 소리는 멀리 퍼진다.",
      payoff: "건져 온 기록과 두고 온 사람 이름을 수로 첫 검문에서 내밀게 된다.",
    },
  },
  CH02: {
    chapterId: "CH02",
    environmentId: "flooded-market-veins",
    place: "침수된 노량진 수로",
    condition: "붉은 비상등 아래 불어나는 검은 물",
    sensoryLine:
      "천막 밑 물결이 발목을 두드리고, 잠긴 셔터 너머에서 금속이 한 번씩 운다.",
    soundscape: "빗물 낙하 · 배수관 공명 · 셔터 진동",
    motion: "rain",
    light: "flood-red",
    baseIntensity: 2,
    stages: {
      hook: "시장 통로가 수로가 되어 사람과 물자를 같은 줄에 세운다.",
      pressure: "물이 불어나고 소리가 퍼질수록 되돌아갈 길이 줄어든다.",
      payoff: "누구와 거래했는지는 다음 시장까지 따라온다.",
    },
  },
  CH03: {
    chapterId: "CH03",
    environmentId: "glass-canyon-crossing",
    place: "유리 파편의 한강 교량",
    condition: "강풍에 뒤집힌 차량과 갈라진 방음벽",
    sensoryLine:
      "난간의 유리 조각이 바람 방향을 먼저 알려 주고, 강 아래는 아무 소리도 돌려주지 않는다.",
    soundscape: "교량 풍절음 · 유리 떨림 · 차체 뒤틀림",
    motion: "glass",
    light: "glass-cold",
    baseIntensity: 2,
    stages: {
      hook: "탁 트인 교량 위에서는 몸을 숨길 데가 없다.",
      pressure: "노출과 부상 누적이 이동 방식을 좁힌다.",
      payoff: "어떻게 건넜는지를 뒤따르는 생존자도, 추격하는 것들도 알아본다.",
    },
  },
  CH04: {
    chapterId: "CH04",
    environmentId: "cold-chain-carcass",
    place: "멎어 버린 냉장 물류창고",
    condition: "해동수와 간헐적으로 튀는 전기 불꽃",
    sensoryLine:
      "비닐 커튼 뒤에서 녹은 물이 흐르고, 죽은 냉각기가 갑자기 숨을 토한다.",
    soundscape: "냉각기 잔진동 · 누전 스파크 · 비닐 마찰",
    motion: "spark",
    light: "sodium",
    baseIntensity: 2,
    stages: {
      hook: "전기가 끊긴 냉장 창고에서 물자가 먼저 상한다.",
      pressure: "오래 뒤질수록 전기는 줄고 오염은 번진다.",
      payoff: "살린 보급품과 포기한 구역이 안전가옥의 여유를 결정한다.",
    },
  },
  CH05: {
    chapterId: "CH05",
    environmentId: "silent-tech-lobby",
    place: "정지한 판교 관제 로비",
    condition: "깨끗한 바닥 위로 흐르는 실패한 인증광",
    sensoryLine:
      "무인 게이트의 녹색 선이 사람 없이 반복되고, 천장 스피커는 이름 대신 오류음만 부른다.",
    soundscape: "인증 실패음 · 서버 팬 잔향 · 먼 자동문",
    motion: "data",
    light: "terminal",
    baseIntensity: 2,
    stages: {
      hook: "깨끗한 로비 판독기는 칸이 하나라도 비면 사람을 들이지 않는다.",
      pressure: "인증과 추적 흔적이 정면 돌파와 우회를 갈라놓는다.",
      payoff: "여기서 남긴 접근 기록은 하강 관문에서 다시 읽힌다.",
    },
  },
};

type Part1ChapterStateCue = {
  keys: readonly string[];
  label: string;
  neutralValues: readonly unknown[];
};

const PART1_THREE_STAGE_EVENT_IDS: Record<
  Part1AtmosphereProfile["chapterId"],
  { hook: string; pressure: string; payoff: string }
> = {
  CH01: { hook: "EV_CH01_APPROACH", pressure: "EV_CH01_ARCHIVE_DECISION", payoff: "EV_CH01_EXTRACTION" },
  CH02: { hook: "EV_CH02_MARKET_SWEEP", pressure: "EV_CH02_BLACKMARKET", payoff: "EV_CH02_EXTRACTION" },
  CH03: { hook: "EV_CH03_BASEMENT_MEET", pressure: "EV_CH03_POWER_ROUTING", payoff: "EV_CH03_EXTRACTION" },
  CH04: { hook: "EV_CH04_COLD_ALLOC", pressure: "EV_CH04_LINE_DECISION", payoff: "EV_CH04_EXTRACTION" },
  CH05: { hook: "EV_CH05_LOBBY_MAPPING", pressure: "EV_CH05_DATA_ACCESS", payoff: "EV_CH05_EXTRACTION" },
};

function explicitEventStage(
  chapterId: Part1AtmosphereProfile["chapterId"],
  eventId: string | null | undefined,
): "hook" | "pressure" | "payoff" | null {
  if (!eventId) return null;
  const stages = PART1_THREE_STAGE_EVENT_IDS[chapterId];
  if (eventId === stages.hook) return "hook";
  if (eventId === stages.pressure) return "pressure";
  if (eventId === stages.payoff) return "payoff";
  return null;
}

const PART1_CHAPTER_STATE_CUES: Record<
  Part1AtmosphereProfile["chapterId"],
  Part1ChapterStateCue
> = {
  CH01: { keys: ["noise"], label: "송신 소음", neutralValues: [0] },
  CH02: {
    keys: ["contamination", "infection"],
    label: "침수 오염",
    neutralValues: [0],
  },
  CH03: { keys: ["injury"], label: "교량 부상 누적", neutralValues: [0] },
  CH04: { keys: ["noise"], label: "피커 경보 소음", neutralValues: [0] },
  CH05: {
    keys: ["mental"],
    label: "미러 회선 정신 안정",
    neutralValues: [100],
  },
};

function normalizeChapterId(
  chapterId: string | null | undefined,
): Part1AtmosphereProfile["chapterId"] | null {
  return chapterId && chapterId in PART1_ATMOSPHERE_PROFILES
    ? (chapterId as Part1AtmosphereProfile["chapterId"])
    : null;
}

function deriveVisualSignature(environmentId: string) {
  let hash = 2166136261;
  for (const character of environmentId) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const seed = hash >>> 0;
  const hueShift = (seed % 25) - 12;
  const signalAngle = 72 + ((seed >>> 5) % 49);
  const grainSize = 76 + ((seed >>> 11) % 73);
  return {
    hueShift,
    signalAngle,
    grainSize,
    signatureId: `${hueShift}:${signalAngle}:${grainSize}`,
  };
}

function derivePart1ChapterStateCue(
  chapterId: Part1AtmosphereProfile["chapterId"],
  stats: Record<string, unknown>,
): string | null {
  const cue = PART1_CHAPTER_STATE_CUES[chapterId];
  for (const key of cue.keys) {
    const value = stats[key];
    if (value === undefined || value === null || value === "") continue;
    if (cue.neutralValues.includes(value)) continue;
    return `${cue.label} ${String(value)}`;
  }
  return null;
}

export function derivePart1Atmosphere(input: {
  chapterId: string | null | undefined;
  screenId: string | null | undefined;
  currentEventId?: string | null;
  stats: Record<string, unknown>;
}): Part1AtmosphereSnapshot | null {
  const chapterId = normalizeChapterId(input.chapterId);
  if (!chapterId) return null;

  const profile = PART1_ATMOSPHERE_PROFILES[chapterId];
  const injury = Number(input.stats.injury ?? 0);
  const infection = Number(
    input.stats.infection ?? input.stats.contamination ?? 0,
  );
  const noise = Number(input.stats.noise ?? 0);
  const danger = Math.max(injury, infection, noise);
  const eventStage = explicitEventStage(chapterId, input.currentEventId);
  const combat = input.screenId === "BATTLE" || input.screenId === "FAILURE";
  const hardCriticalScreen =
    input.screenId === "BATTLE" ||
    input.screenId === "DEADLINE_CONSEQUENCE" ||
    input.screenId === "FAILURE";
  const resultPayoff = input.screenId === "RESULT";
  const eventPayoff = input.screenId === "EVENT" && eventStage === "payoff";
  const payoff = resultPayoff || (!hardCriticalScreen && eventPayoff);
  const hook = input.screenId === "EVENT" && eventStage === "hook";
  const authoredPressure =
    (input.screenId === "EVENT" && !hook && !payoff) ||
    hardCriticalScreen;
  const strained = authoredPressure || combat || danger >= 70;
  const breach = combat || danger >= 90;
  const stage = resultPayoff
    ? "payoff"
    : hardCriticalScreen
      ? "pressure"
      : eventPayoff
        ? "payoff"
        : hook
      ? "hook"
      : authoredPressure || strained
      ? "pressure"
      : "hook";
  const intensity = (
    payoff
      ? Math.max(2, profile.baseIntensity)
      : breach
        ? 4
        : strained
          ? Math.min(3, profile.baseIntensity + 1)
          : profile.baseIntensity
  ) as 1 | 2 | 3 | 4;
  const state = payoff
    ? "aftermath"
    : breach
      ? "breach"
      : strained
        ? "strained"
        : "watch";
  const chapterStateCue = derivePart1ChapterStateCue(chapterId, input.stats);
  const survivalWarning =
    danger >= 70 ? `실제 생존 부담 ${Math.round(danger)}` : null;
  const liveStateReadback = [chapterStateCue, survivalWarning]
    .filter(Boolean)
    .join(" · ");
  const liveReadback = [
    profile.sensoryLine,
    liveStateReadback ? `현재 계기: ${liveStateReadback}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const stageLine = profile.stages[stage];

  return {
    ...profile,
    intensity,
    state,
    stage,
    stageLine,
    sensoryReadback: `${liveReadback} ${stageLine}`,
    visualSignature: deriveVisualSignature(profile.environmentId),
  };
}
