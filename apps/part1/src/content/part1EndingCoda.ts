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

/** r289: what an earlier choice of this run left behind, seen after the ending. A row is read only from the flag its card set, so a choice the run never met says nothing. */
interface ReturningRow { flag: string; also?: string; not?: string; label: string; text: string }
const RETURNING: Record<string, { chapter: number; rows: readonly ReturningRow[] }> = {
  kang: { chapter: 1, rows: [
    { flag: "rescued_writer", also: "chapter_02_completed", label: "강민재", text: "강민재는 여의도 기록국에 있다. 누락 명단의 이름 옆에 무전으로 확인한 날짜를 적는다." },
    { flag: "left_writer", label: "강민재의 원고", text: "강민재의 대조 원고는 서지훈의 가방 밑에 접혀 있다. 여의도 편집실에서는 소식이 없다." },
  ] },
  broadcast: { chapter: 1, rows: [
    { flag: "ch01_broadcast_kept", label: "여의도 방송", text: "노량진 천막의 라디오에서 여의도 구조 방송이 아직 나온다. 노인이 옆 사람에게 소리를 키워 준다." },
    { flag: "ch01_rooftop_lure_set", label: "옥상 스피커", text: "여의도 옥상 스피커는 배터리가 닳아 멎었다. 빗물 고인 난간에 배선만 늘어져 있다." },
    { flag: "ch01_broadcast_cut", label: "꺼진 라디오", text: "노량진 천막의 라디오는 꺼져 있다. 노인은 그 위에 물컵을 올려 둔다." },
  ] },
  archive: { chapter: 1, rows: [
    { flag: "ch01_archive_opened", label: "방송 로그", text: "윤해인은 여의도 자료실에서 건진 방송 로그를 펴 말린다. 읽히는 줄만 수첩에 옮긴다." },
    { flag: "ch01_archive_skipped", label: "빈 칸", text: "윤해인의 수첩에는 여의도 송출 시각 칸이 비어 있다. 윤해인은 그 쪽 모서리를 접어 둔다." },
  ] },
  noah: { chapter: 1, rows: [
    { flag: "ch01_noah_escort", label: "정노아", text: "정노아의 외상 장부에는 식량바 한 개와 우리 이름이 적혀 있다. 정노아는 그 줄을 지우지 않았다." },
  ] },
  gate: { chapter: 2, rows: [
    { flag: "ch02_gate_opened", label: "노량진 천막", text: "노량진 천막은 물이 빠진 자리에 다시 섰다. 사람들이 말뚝의 흙물 자국 위에 새 줄을 묶는다." },
    { flag: "ch02_gate_closed", label: "잠긴 수문", text: "노량진 수문 안쪽에는 두드린 자국이 남았다. 문 뒤에 있던 사람들은 윗길로 돌아 천막을 옮겼다." },
  ] },
  baek: { chapter: 2, rows: [
    { flag: "ch02_ledger_taken", label: "백도형", text: "백도형은 노량진 정비 컨테이너에 갇혀 있다. 열쇠와 장부는 정노아가 가지고 있다." },
    { flag: "baek_dohyeong_expelled", not: "ch02_ledger_taken", label: "백도형의 출입표", text: "노량진 철문에는 백도형의 출입표가 두 조각으로 찢겨 걸려 있다. 경비가 그 밑에 새 자물쇠를 채운다." },
  ] },
  route: { chapter: 2, rows: [
    { flag: "ch02_boat_route", label: "서진서의 보트", text: "서진서는 장부에서 연료 한 통을 지우고 보트를 뒤집어 말린다." },
    { flag: "ch02_land_route", label: "검은 솔기", text: "서지훈은 방호복 솔기에 밴 노량진의 검은 물을 칼끝으로 긁어 낸다." },
  ] },
  rescue: { chapter: 3, rows: [
    { flag: "ch03_rescue_complete", label: "난간에서 구한 사람", text: "캐슬원 난간에서 구한 사람은 문정 로비를 나와 번호표를 떼었다. 젖은 가방은 아직 손에 들고 있다." },
    { flag: "ch03_rescue_marked", label: "난간의 표식", text: "캐슬원 난간의 표식은 바람에 해졌다. 지나가는 사람이 한 번씩 고쳐 묶는다." },
  ] },
  garden: { chapter: 3, rows: [
    { flag: "ch03_boss_route_people", label: "안보경", text: "유리정원에서 끌어낸 사람들은 안보경의 배급표에 이름을 올렸다. 안보경이 물통을 하나 더 꺼낸다." },
    { flag: "ch03_boss_route_lens", label: "안보경", text: "안보경은 유리정원 바닥에 남은 사람을 아직 찾는다. 중계 렌즈에는 그 정원의 마른 덩굴이 붙어 있다." },
  ] },
  picker: { chapter: 4, rows: [
    { flag: "ch04_boss_route_stop", label: "멈춘 피커", text: "문정의 피커는 멈춰 있다. 한소명은 사람들의 팔찌에서 번호를 잘라 낸다." },
    { flag: "ch04_boss_route_keep_line", label: "벨트에 쓸린 손", text: "피커 벨트에 쓸린 서지훈의 손등에는 한소명이 묶은 붕대가 감겨 있다." },
  ] },
  crates: { chapter: 4, rows: [
    { flag: "ch04_medical_crates_first", label: "한소명", text: "한소명은 냉장 상자 송장 뒤에 문정에서 뒤로 밀린 사람들의 이름을 적는다. 자리가 모자라 봉투를 뜯는다." },
    { flag: "ch04_survivors_first", label: "한소명", text: "한소명은 문정에서 먼저 보낸 명단을 한 줄씩 맞춰 본다. 깨진 약 상자는 거기 두고 왔다." },
  ] },
  badges: { chapter: 4, rows: [
    { flag: "ch04_badges_original", label: "원본 배지", text: "한소명은 문정 금고에서 꺼낸 원본 배지 뒷면에 돌려줄 사람의 이름을 적는다." },
    { flag: "ch04_badges_forged", label: "위조 배지", text: "위조 배지의 홀로그램은 하루 만에 벗겨졌다. 윤해인이 남은 조각을 손톱으로 떼어 낸다." },
  ] },
};
/** Which earlier choices an ending looks back on first. */
const RETURNING_ORDER: Record<Part1EndingId, readonly string[]> = {
  P1_END_MIRROR_WITNESS: ["archive", "kang", "gate", "garden", "crates", "rescue", "broadcast", "route", "picker"],
  P1_END_SIGNAL_KEEPERS: ["broadcast", "rescue", "gate", "crates", "garden", "kang", "picker", "route", "archive"],
  P1_END_SMUGGLER_TIDE: ["baek", "badges", "noah", "route", "rescue", "kang", "gate", "picker", "garden"],
  P1_END_CONTROLLED_PASSAGE: ["gate", "crates", "rescue", "broadcast", "picker", "garden", "kang", "baek", "archive"],
  P1_END_ASHEN_ESCAPE: ["kang", "garden", "picker", "route", "archive", "gate", "rescue", "broadcast", "crates"],
};

/** Three things this run really chose in chapters 1 to 4: one per chapter first, then whatever is left in the ending's own order. */
export function part1ReturningChoices(endingId: string, flags: Record<string, unknown>, count = 3): { key: string; chapter: number; label: string; text: string }[] {
  const order = RETURNING_ORDER[endingId as Part1EndingId] ?? RETURNING_ORDER.P1_END_ASHEN_ESCAPE;
  const on = (flag: string) => flags[flag] === true;
  const found = order.flatMap((key) => {
    const row = RETURNING[key].rows.find((entry) => on(entry.flag) && (!entry.also || on(entry.also)) && !(entry.not && on(entry.not)));
    return row ? [{ key, chapter: RETURNING[key].chapter, label: row.label, text: row.text }] : [];
  });
  const first = found.filter((row, index) => found.findIndex((other) => other.chapter === row.chapter) === index);
  return [...first, ...found.filter((row) => !first.includes(row))].slice(0, count).sort((left, right) => left.chapter - right.chapter);
}
