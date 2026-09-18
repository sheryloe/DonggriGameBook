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
      "미러센터 뒤편의 비상등이 하나씩 꺼지는 동안, 서지훈 일행은 회수한 기록을 방수포 위에 펼쳤다.",
      "김아라는 자신을 구한 사람들의 얼굴과 명단 속 이름을 번갈아 보며, 이번에는 숫자로 줄이지 않겠다고 말했다.",
      "우회 회선에 남은 흔적은 추적자가 따라올 길이었지만, 동시에 증언이 바깥으로 빠져나간 유일한 길이기도 했다.",
      "하항의 불빛이 보이기 시작하자 서지훈은 기록을 접지 않았다. 누구에게 맡길지 정할 때까지 모두가 같은 페이지를 들었다.",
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
      "구조 신호는 짧게 살아났다가 다시 침묵했지만, 이번 침묵은 고장이 아니라 누군가가 지키고 있다는 표시였다.",
      "김아라는 회선 열쇠를 혼자 쥐지 않았다. 서지훈과 생존자들이 보는 앞에서 다음 개방 조건을 함께 적었다.",
      "잠금 밖의 호출에는 답하지 못했다는 죄책감이 남았고, 사람들은 들은 호출부호를 잊지 않으려 교대로 반복했다.",
      "하항으로 향하는 대열 끝에서 작은 수신등이 다시 깜박였다. 열지 말지 결정할 책임은 이제 한 사람의 것이 아니었다.",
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
      "서지훈은 명단 밖의 길이 사람을 살리는 것을 보면서도, 그 길을 가진 자가 새 명단을 만들 수 있음을 알아차렸다.",
      "하항의 물 냄새가 가까워질수록 빚의 숫자는 선명해졌다. 살아남은 이들은 거래를 증언 가능한 약속으로 바꿀 방법을 찾기 시작했다.",
    ],
  },
  P1_END_CONTROLLED_PASSAGE: {
    endingId: "P1_END_CONTROLLED_PASSAGE",
    visualSlot: "ending_p1_controlled_passage",
    audioSlot: "ending_coda_p1_controlled_passage",
    slotState: "selected-local-visual-audio-bound",
    durationSeconds: 60,
    namedHumanReaction: "한소명은 닫힌 문 앞에 남은 이름을 따로 적고, 다음 통로에서는 그 명단부터 대조하겠다고 말한다.",
    beats: [
      "잠긴 회선과 정리된 대열 덕분에 통로 안쪽은 조용했다. 그 질서가 누구를 바깥에 남겼는지는 문이 닫힌 뒤에야 보였다.",
      "한소명은 통과 명단과 자신이 따로 적은 이름을 나란히 놓았다. 두 목록은 같은 밤을 기록하면서도 전혀 다른 사람들을 담고 있었다.",
      "생존자들은 통제 덕분에 살았다고 말하면서도, 다음에는 자신이 명단 밖에 설 수 있다는 사실 때문에 쉽게 안도하지 못했다.",
      "하항 검문등이 켜지자 서지훈은 코어와 기록을 동시에 내놓지 않았다. 먼저 누가 누락된 이름에 책임지는지 물었다.",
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
      "서지훈은 놓친 기록과 미룬 구조를 승리처럼 포장하지 않았다. 비어 있는 줄마다 다시 확인해야 할 장소를 남겼다.",
      "하항으로 내려가는 길에서 누구도 환호하지 않았다. 대신 이름을 한 번씩 읽었고, 잊지 않은 것이 다음 구조의 첫 근거가 됐다.",
    ],
  },
};

export function getPart1EndingCoda(endingId: string): Part1EndingCoda | null {
  return PART1_ENDING_CODAS[endingId as Part1EndingId] ?? null;
}
