import type { Part1EndingId } from "../utils/replayDiscovery";

export interface Part1EndingCoda {
  endingId: Part1EndingId;
  visualSlot: string;
  audioSlot: string;
  slotState: "selected-local-visual-audio-bound";
  durationSeconds: 60;
  namedHumanReaction: string;
  beats: readonly [string, string, string, string];
}

export const PART1_ENDING_CODAS: Record<Part1EndingId, Part1EndingCoda> = {
  P1_END_MIRROR_WITNESS: {
    endingId: "P1_END_MIRROR_WITNESS",
    visualSlot: "ending_p1_mirror_witness",
    audioSlot: "ending_coda_p1_mirror_witness",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "김아라는 젖은 명단을 두 손으로 펴고, 지워진 이름부터 다시 읽기 시작한다.",
    beats: [
      "미러센터 뒤편의 비상등이 하나씩 꺼지는 동안, 서지훈 일행은 챙겨 나온 것들을 방수포 위에 펼쳤다.",
      "김아라는 자신을 구한 사람들의 얼굴과 명단 속 이름을 번갈아 보며, 이번에는 숫자로 줄이지 않겠다고 말했다.",
      "우회 회선에 남은 흔적을 따라 추적자가 올 수 있다. 증언을 바깥으로 내보낸 것도 그 회선이었다.",
      "새벽 첫 버스의 전조등이 방수포 가장자리를 훑고 지나갈 때도 서지훈은 젖은 명단을 접지 않았다. 누구에게 맡길지 정할 때까지 모두가 같은 페이지를 들었다.",
    ],
  },
  P1_END_SIGNAL_KEEPERS: {
    endingId: "P1_END_SIGNAL_KEEPERS",
    visualSlot: "ending_p1_signal_keepers",
    audioSlot: "ending_coda_p1_signal_keepers",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "김아라는 잠긴 회선의 열쇠를 서지훈에게 넘기지 않고, 둘 사이 바닥에 내려놓는다.",
    beats: [
      "구조 신호는 계속 들렸다. 잠긴 회선 밖에서 온 호출 하나가 답을 받지 못한 채 잦아들었다.",
      "김아라는 회선 열쇠를 혼자 쥐지 않았다. 서지훈과 생존자들이 보는 앞에서 다음 개방 조건을 함께 적었다.",
      "잠금 밖의 호출에는 답하지 못했다는 죄책감이 남았고, 사람들은 들은 호출부호를 잊지 않으려 교대로 반복했다.",
      "대열 끝에서 작은 수신등이 다시 깜박였다. 열지 말지는 열쇠 옆에 모인 사람들이 함께 정하기로 했다.",
    ],
  },
  P1_END_SMUGGLER_TIDE: {
    endingId: "P1_END_SMUGGLER_TIDE",
    visualSlot: "ending_p1_smuggler_tide",
    audioSlot: "ending_coda_p1_smuggler_tide",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "무전 너머의 정노아는 위조 배지 번호를 하나씩 불러 확인하고, 다음 검문선에서는 이 빚의 주인이 달라질 거라고 경고한다.",
    beats: [
      "공식 통로가 닫힌 뒤에도 뒷길은 움직였다. 정노아의 표식이 붙은 우회 차선의 트럭들이 잿빛 새벽길을 따라 일행을 실어 날랐다.",
      "무전 너머의 정노아는 구조를 호의라고 부르지 않았다. 위조 배지와 우회 회선의 값을 사람마다 다른 장부에 적었다.",
      "서지훈은 명단 밖의 길로 사람들이 살아 나가는 걸 봤다. 그 길을 쥔 정노아가 언제든 새 명단을 만들 수 있다는 것도 알았다.",
      "트럭 짐칸에 밴 물 냄새가 짙어졌다. 살아남은 이들은 정노아와의 거래를 다른 사람들 앞에서 약속으로 받아 둘 방법을 찾기 시작했다.",
    ],
  },
  P1_END_CONTROLLED_PASSAGE: {
    endingId: "P1_END_CONTROLLED_PASSAGE",
    visualSlot: "ending_p1_controlled_passage",
    audioSlot: "ending_coda_p1_controlled_passage",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "서지훈은 뒤따라오는 사람들에게 손을 들어 보인다. “잠깐만요. 문 쪽에서 무슨 소리가 나요.”",
    beats: [
      "잠긴 회선은 조용했다. 대열이 멈추자 철문 바깥에서 누군가 문을 세 번 두드렸다.",
      // r266 (review S8): this beat used to end on the same knock as the first one (「철문을 세 번 두드렸다」 twice in a row).
      "대열 맨 뒤에 서 있던 사람이 빈 물통을 내려놓고 문틈에 손전등을 비췄다. 문 아래로 젖은 장화 두 켤레가 보였다.",
      "앞줄에서 누군가 돌아서자 좁은 통로에 어깨가 맞물렸다. 사람들은 하나둘 벽에 등을 붙여 가운데 길을 냈다.",
      "검문등이 켜지자 서지훈은 가진 것을 한꺼번에 내놓지 않았다. 먼저 누가 누락된 이름에 책임지는지 물었다.",
    ],
  },
  P1_END_ASHEN_ESCAPE: {
    endingId: "P1_END_ASHEN_ESCAPE",
    visualSlot: "ending_p1_ashen_escape",
    audioSlot: "ending_coda_p1_ashen_escape",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "윤해인은 마지막으로 들은 호출부호를 적으며, 확인하지 못한 사람을 사망자로 단정하지 말자고 못 박는다.",
    beats: [
      "미러센터의 불빛이 무너진 뒤 일행에게 남은 것은 젖은 장비와 서로 다르게 기억하는 마지막 호출뿐이었다.",
      "윤해인은 누가 살았는지 추측하지 말고, 직접 본 것과 듣기만 한 것을 나누어 적자고 했다.",
      "서지훈은 이 탈출을 승리처럼 포장하지 않았다. 비어 있는 줄마다 다시 확인해야 할 장소를 남겼다.",
      "무너진 계단을 내려가는 동안 누구도 환호하지 않았다. 대신 적어 둔 이름을 한 번씩 소리 내어 읽었다.",
    ],
  },
};

/**
 * r222 (rubric 7): the mirror coda says the testimony went out over the bypass line. A record that was given this ending as the closest one without disclosing the truth
 * (`truthUndisclosed`) reads a third beat that does not say so; nothing else changes.
 */
const MIRROR_TRUTH_UNDISCLOSED_BEAT = "우회 회선에 남은 흔적을 따라 추적자가 올 수 있다. 바깥에 알리지 못한 일을 아는 사람은 이제 일행뿐이었다.";

/** r252: the controlled passage over a record whose CH05 relay failed unchosen (`ch05RelayMissed`): the first beat drops the locked line. */
const CONTROLLED_RELAY_MISSED_BEAT = "중계 기록을 남길 기한은 지났다. 대열이 멈추자 철문 바깥에서 누군가 문을 세 번 두드렸다.";
/** r266 (review M3): the same, over a record that left CH05 before the relay clock ran out (`ch05RelayDeadlineState(...).reached === false`). No deadline had passed. */
const CONTROLLED_RELAY_LEFT_EARLY_BEAT = "중계 기록은 남기지 않고 서버홀을 나왔다. 대열이 멈추자 철문 바깥에서 누군가 문을 세 번 두드렸다.";
const CONTROLLED_ARA_RESCUED = "김아라는 자신을 구해 준 서지훈의 소매를 잡는다. “잠깐만. 나도 격리문 안에서 저렇게 두드렸어.”";

/**
 * r253: the signal keepers over a record whose CH05 relay failed unchosen (`ch05RelayMissed`): the reaction line and all four beats said the line was locked
 * (a locked line, its key, a call outside the lock). They name the failed relay and the open question of the line instead; the signal and Kim Ara stay.
 */
const SIGNAL_RELAY_MISSED_REACTION = "김아라는 수신기를 서지훈과 자기 사이에 내려놓는다. 두 사람은 스피커에 귀를 기울인다.";
const SIGNAL_RELAY_MISSED_BEATS = [
  "구조 신호는 계속 들렸다. 다만 중계 기록이 닫혀, 누가 그 신호를 받았는지는 확인할 수 없었다.",
  "김아라는 앞으로 회선을 어떻게 다룰지 혼자 정하지 않았다. 서지훈과 생존자들이 보는 앞에서 정할 조건을 함께 적었다.",
  "끝내지 못한 중계 때문에 놓친 호출이 있을지 모른다는 죄책감이 남았고, 사람들은 들은 호출부호를 잊지 않으려 교대로 반복했다.",
  "대열 끝에서 작은 수신등이 다시 깜박였다. 회선을 어떻게 할지는 그 불빛 옆에 모인 사람들이 함께 정하기로 했다.",
] as const;

/** r277: the relay was settled the other way round from the route axis this ending asks for (see endingReceipt.endingScreenText). */
const MIRROR_RELAY_LOCKED_BEAT = "통제를 피해 온 길에 남은 흔적을 따라 추적자가 올 수 있다. 증언은 이미 바깥으로 나갔다.";
const MIRROR_RELAY_LOCKED_UNDISCLOSED_BEAT = "통제를 피해 온 길에 남은 흔적을 따라 추적자가 올 수 있다. 바깥에 알리지 못한 일을 아는 사람은 이제 일행뿐이었다.";
const SMUGGLER_RELAY_LOCKED_BEAT = "무전 너머의 정노아는 구조를 호의라고 부르지 않았다. 위조 배지와 트럭 자리의 값을 사람마다 다른 장부에 적었다.";
const CONTROLLED_RELAY_BYPASSED_BEAT = "우회 회선에서는 잡음만 들렸다. 대열이 멈추자 철문 바깥에서 누군가 문을 세 번 두드렸다.";
const SIGNAL_RELAY_BYPASSED_BEATS = [
  "구조 신호는 계속 들렸다. 우회 회선으로 들어온 호출 하나가 답을 받지 못한 채 잦아들었다.",
  "김아라는 우회 회선의 접속 번호를 혼자 쥐지 않았다. 서지훈과 생존자들이 보는 앞에서 회선을 닫을 조건을 함께 적었다.",
  "그 호출에 답하지 못했다는 죄책감이 남았고, 사람들은 들은 호출부호를 잊지 않으려 교대로 반복했다.",
  "대열 끝에서 작은 수신등이 다시 깜박였다. 회선을 닫을지 말지는 그 불빛 옆에 모인 사람들이 함께 정하기로 했다.",
] as const;

export function getPart1EndingCoda(endingId: string, options: { truthUndisclosed?: boolean; relayMissed?: boolean; relayAct?: "lock" | "bypass" | "missed" | null; relayClosedEarly?: boolean; kimAraAlive?: boolean } = {}): Part1EndingCoda | null {
  const coda = PART1_ENDING_CODAS[endingId as Part1EndingId] ?? null;
  if (coda && options.relayMissed && coda.endingId === "P1_END_MIRROR_WITNESS") {
    const beat = options.truthUndisclosed
      ? "바깥에 알리지 못한 이름들이 남았다. 김아라는 중계 기록이 비어 있는 자리에 직접 찾아갈 집부터 적었다."
      : "증언은 바깥으로 나갔지만 중계 기록은 비어 있었다. 김아라는 대답이 오지 않은 이름에 연필로 동그라미를 쳤다.";
    return { ...coda, beats: [coda.beats[0], coda.beats[1], beat, coda.beats[3]] };
  }
  if (coda && options.relayMissed && coda.endingId === "P1_END_SMUGGLER_TIDE") {
    const beat = "정노아는 무전으로 트럭에 탄 사람들의 이름을 하나씩 물었다. 중계 기록이 비어 있으니 자기 장부에라도 남겨야 한다고 했다.";
    return { ...coda, beats: [coda.beats[0], beat, coda.beats[2], coda.beats[3]] };
  }
  if (coda && options.relayAct === "lock" && coda.endingId === "P1_END_MIRROR_WITNESS") {
    return { ...coda, beats: [coda.beats[0], coda.beats[1], options.truthUndisclosed ? MIRROR_RELAY_LOCKED_UNDISCLOSED_BEAT : MIRROR_RELAY_LOCKED_BEAT, coda.beats[3]] };
  }
  if (coda && options.relayAct === "lock" && coda.endingId === "P1_END_SMUGGLER_TIDE") {
    return { ...coda, beats: [coda.beats[0], SMUGGLER_RELAY_LOCKED_BEAT, coda.beats[2], coda.beats[3]] };
  }
  if (coda && options.relayAct === "bypass" && coda.endingId === "P1_END_SIGNAL_KEEPERS") {
    return { ...coda, namedHumanReaction: SIGNAL_RELAY_MISSED_REACTION, beats: SIGNAL_RELAY_BYPASSED_BEATS };
  }
  if (coda && options.truthUndisclosed && coda.endingId === "P1_END_MIRROR_WITNESS") {
    return { ...coda, beats: [coda.beats[0], coda.beats[1], MIRROR_TRUTH_UNDISCLOSED_BEAT, coda.beats[3]] };
  }
  if (coda?.endingId === "P1_END_CONTROLLED_PASSAGE" && (options.relayMissed || options.kimAraAlive || options.relayAct === "bypass")) {
    return {
      ...coda,
      namedHumanReaction: options.kimAraAlive ? CONTROLLED_ARA_RESCUED : coda.namedHumanReaction,
      beats: options.relayMissed ? [options.relayClosedEarly ? CONTROLLED_RELAY_LEFT_EARLY_BEAT : CONTROLLED_RELAY_MISSED_BEAT, coda.beats[1], coda.beats[2], coda.beats[3]] : options.relayAct === "bypass" ? [CONTROLLED_RELAY_BYPASSED_BEAT, coda.beats[1], coda.beats[2], coda.beats[3]] : coda.beats,
    };
  }
  if (coda && options.relayMissed && coda.endingId === "P1_END_SIGNAL_KEEPERS") {
    return { ...coda, namedHumanReaction: SIGNAL_RELAY_MISSED_REACTION, beats: SIGNAL_RELAY_MISSED_BEATS };
  }
  return coda;
}
