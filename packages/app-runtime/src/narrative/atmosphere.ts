import type { ChapterId } from "../types/game";
import type { NarrativeUrgency } from "./urgency";

export type AtmosphereMotion =
  | "ash"
  | "rain"
  | "shards"
  | "sparks"
  | "scan"
  | "smoke"
  | "tide"
  | "fog"
  | "snow"
  | "arc"
  | "crowd"
  | "static";

export type AtmosphereLight =
  | "dead-signal"
  | "flood-red"
  | "glass-cold"
  | "sodium"
  | "terminal"
  | "harbor"
  | "whiteout"
  | "blackout"
  | "tribunal"
  | "afterglow";

export type AtmosphereStage = "hook" | "pressure" | "payoff";
export type AtmosphereState = "watch" | "strained" | "breach" | "aftermath";

export type AtmosphereVisualSignature = {
  hueShift: number;
  signalAngle: number;
  grainSize: number;
  hotspotX: number;
  hotspotY: number;
  signatureId: string;
};

export type ChapterAtmosphereProfile = {
  chapterId: ChapterId;
  partId: "P1" | "P2" | "P3" | "P4";
  environmentId: string;
  place: string;
  condition: string;
  sensoryLine: string;
  soundscape: string;
  motion: AtmosphereMotion;
  light: AtmosphereLight;
  baseIntensity: 1 | 2 | 3;
  stages: {
    hook: string;
    pressure: string;
    payoff: string;
  };
};

export type AtmosphereSnapshot = ChapterAtmosphereProfile & {
  intensity: 1 | 2 | 3 | 4;
  state: AtmosphereState;
  stage: AtmosphereStage;
  stageLine: string;
  stateSource: string;
  sensoryReadback: string;
  visualSignature: AtmosphereVisualSignature;
};

export const CHAPTER_ATMOSPHERE_PROFILES: Record<
  ChapterId,
  ChapterAtmosphereProfile
> = {
  CH01: {
    chapterId: "CH01",
    partId: "P1",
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
      pressure: "재와 소음이 선택 지연의 흔적을 남긴다.",
      payoff: "건져 온 기록과 남겨 둔 사람이 다음 검문선의 첫 문장이 된다.",
    },
  },
  CH02: {
    chapterId: "CH02",
    partId: "P1",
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
      pressure: "수위와 소음이 안전한 되돌림을 지운다.",
      payoff: "먼저 건진 대상이 이후 거래의 도덕적 가격이 된다.",
    },
  },
  CH03: {
    chapterId: "CH03",
    partId: "P1",
    environmentId: "glass-canyon-crossing",
    place: "유리 파편의 한강 교량",
    condition: "강풍에 뒤집힌 차량과 갈라진 방음벽",
    sensoryLine:
      "난간의 유리 조각이 바람 방향을 먼저 알려 주고, 강 아래는 아무 소리도 돌려주지 않는다.",
    soundscape: "교량 풍절음 · 유리 떨림 · 차체 뒤틀림",
    motion: "shards",
    light: "glass-cold",
    baseIntensity: 2,
    stages: {
      hook: "탁 트인 교량이 오히려 가장 긴 매복지가 된다.",
      pressure: "노출과 부상 누적이 이동 방식을 좁힌다.",
      payoff: "건넌 방식이 뒤따르는 생존자의 신뢰와 추격 흔적을 남긴다.",
    },
  },
  CH04: {
    chapterId: "CH04",
    partId: "P1",
    environmentId: "cold-chain-carcass",
    place: "멎어 버린 냉장 물류창고",
    condition: "해동수와 간헐적으로 튀는 전기 불꽃",
    sensoryLine:
      "비닐 커튼 뒤에서 녹은 물이 흐르고, 죽은 냉각기가 갑자기 숨을 토한다.",
    soundscape: "냉각기 잔진동 · 누전 스파크 · 비닐 마찰",
    motion: "sparks",
    light: "sodium",
    baseIntensity: 2,
    stages: {
      hook: "보존 시설이 가장 빠르게 썩는 장소로 뒤집힌다.",
      pressure: "전력과 오염이 탐색 시간을 실제 비용으로 바꾼다.",
      payoff: "살린 보급품과 포기한 구역이 안전가옥의 여유를 결정한다.",
    },
  },
  CH05: {
    chapterId: "CH05",
    partId: "P1",
    environmentId: "silent-tech-lobby",
    place: "정지한 판교 관제 로비",
    condition: "깨끗한 바닥 위로 흐르는 실패한 인증광",
    sensoryLine:
      "무인 게이트의 녹색 선이 사람 없이 반복되고, 천장 스피커는 이름 대신 오류음만 부른다.",
    soundscape: "인증 실패음 · 서버 팬 잔향 · 먼 자동문",
    motion: "scan",
    light: "terminal",
    baseIntensity: 2,
    stages: {
      hook: "완벽히 정돈된 로비가 사람을 데이터 오류로 취급한다.",
      pressure: "인증과 추적 흔적이 정면 돌파와 우회를 갈라놓는다.",
      payoff: "남긴 접근 기록이 다음 파트의 검문 명부로 되돌아온다.",
    },
  },
  CH06: {
    chapterId: "CH06",
    partId: "P2",
    environmentId: "checkpoint-boiling-line",
    place: "끓어오르는 서부 검문선",
    condition: "디젤 연기와 젖은 손목띠가 뒤엉킨 대기열",
    sensoryLine:
      "발전기 매연이 낮게 깔린다. 확성기가 새 번호를 뱉으면 줄 전체가 반 걸음씩 주저앉는다.",
    soundscape: "발전기 저음 · 확성기 왜곡 · 철책 압력",
    motion: "smoke",
    light: "sodium",
    baseIntensity: 2,
    stages: {
      hook: "통과 절차가 사람을 구하는 규칙인지 골라내는 규칙인지 묻는다.",
      pressure: "대기·침수·추격의 실제 합이 게이트 안정도를 바꾼다.",
      payoff: "질서·증언·중개 선택이 이후 모든 통행 협상의 기준이 된다.",
    },
  },
  CH07: {
    chapterId: "CH07",
    partId: "P2",
    environmentId: "red-corridor-pursuit",
    place: "붉은 비상 회랑",
    condition: "닫히는 방화문과 점점 가까워지는 추적등",
    sensoryLine:
      "경광등이 끊기는 순간 발소리가 한 칸 가까워진다. 벽의 이름들은 도주 방향과 반대로 흘러간다.",
    soundscape: "방화문 충격 · 젖은 발소리 · 회전 경광등",
    motion: "scan",
    light: "flood-red",
    baseIntensity: 3,
    stages: {
      hook: "회랑의 반복 구조가 추격자의 거리를 감춘다.",
      pressure:
        "뒤쫓는 발소리가 가까워질수록 붉은 경광등이 빨라지고, 다음 방화문은 눈앞에서 닫히기 시작한다.",
      payoff: "도망친 경로와 벽에서 읽은 이름이 결산 대사의 어조를 바꾼다.",
    },
  },
  CH08: {
    chapterId: "CH08",
    partId: "P2",
    environmentId: "ledger-office-grave",
    place: "침묵한 행정 사무실",
    condition: "젖은 장부와 멈춘 인장기 사이의 종이 먼지",
    sensoryLine:
      "서류 모서리가 환풍기 잔풍에 들리고, 인장기는 전원 없이도 마지막 압력을 품고 있다.",
    soundscape: "종이 마찰 · 인장기 복귀음 · 형광등 험",
    motion: "static",
    light: "terminal",
    baseIntensity: 2,
    stages: {
      hook: "죽은 사무실의 장부가 살아 있는 사람의 자격을 결정한다.",
      pressure: "훼손·위조·보존이 되돌릴 수 없는 조사 상태를 만든다.",
      payoff:
        "찢긴 장부와 불탄 위조 통행증의 흔적은 부두에서 누구의 명단이 살아남을지를 미리 갈라놓는다.",
    },
  },
  CH09: {
    chapterId: "CH09",
    partId: "P2",
    environmentId: "smoke-hold-valves",
    place: "연기로 잠긴 적재 갑판",
    condition: "열린 밸브와 미끄러지는 화물 사이의 회색 숨",
    sensoryLine:
      "보이지 않는 천장의 쇠사슬이 흔들린다. 밸브 한 바퀴에 연기의 결이 돌연 방향을 튼다.",
    soundscape: "증기 누출 · 체인 흔들림 · 선체 저주파",
    motion: "smoke",
    light: "harbor",
    baseIntensity: 3,
    stages: {
      hook: "연기가 공간의 크기와 사람의 위치를 동시에 지운다.",
      pressure: "대사·밸브·적재 결과가 같은 호흡으로 이어진다.",
      payoff: "누구를 싣고 무엇을 버렸는지가 침하 항만의 얼굴로 남는다.",
    },
  },
  CH10: {
    chapterId: "CH10",
    partId: "P2",
    environmentId: "sunken-contract-pier",
    place: "가라앉는 계약 부두",
    condition: "밀려드는 조수와 세 갈래로 찢긴 명단",
    sensoryLine:
      "부두 판자가 물 아래서부터 울리고, 서로 다른 명단의 잉크가 같은 빗물에 번진다.",
    soundscape: "조수 충격 · 계류줄 신음 · 젖은 종이",
    motion: "tide",
    light: "harbor",
    baseIntensity: 3,
    stages: {
      hook: "한 척의 배가 앞선 네 장의 선택을 모두 다시 계산한다.",
      pressure:
        "질서·중개·증언으로 남긴 선택이 누가 배에 오르고 누구를 되찾을지를 바꾼다.",
      payoff:
        "세 갈래 선택은 서로 다른 얼굴과 무전, 남겨진 사람들의 후일담으로 갈라져 부두에 남는다.",
    },
  },
  CH11: {
    chapterId: "CH11",
    partId: "P3",
    environmentId: "fog-relay-inquest",
    place: "안개 속 중계 검문소",
    condition: "서리 낀 단말과 지워지는 조사 로그",
    sensoryLine:
      "안개가 철로를 삼키자 단말의 한 줄이 덮어써진다. 차가운 릴레이만 끝까지 같은 박자를 지킨다.",
    soundscape: "릴레이 진동 · 로그 프린터 · 안개 경적",
    motion: "fog",
    light: "glass-cold",
    baseIntensity: 2,
    stages: {
      hook: "덮어쓴 로그가 누군가 조사 순서를 조작했음을 드러낸다.",
      pressure: "세 조사 방식이 전력·증거·희생의 첫 균형을 만든다.",
      payoff: "확보한 앵커 증거가 이후 사건 무결성의 바닥값이 된다.",
    },
  },
  CH12: {
    chapterId: "CH12",
    partId: "P3",
    environmentId: "bias-queue-freezer",
    place: "편향 판정 기지",
    condition: "푸른 대기열과 조작된 점수판의 냉기",
    sensoryLine:
      "호출 번호 하나가 바뀌자 사람들의 줄이 즉시 재배열된다. 점수판의 푸른 빛만 태연하게 맑다.",
    soundscape: "번호 호출음 · 냉각 팬 · 카드 리더",
    motion: "scan",
    light: "glass-cold",
    baseIntensity: 2,
    stages: {
      hook: "중립적인 점수판이 특정 사람을 뒤로 밀어낸 흔적을 보인다.",
      pressure:
        "대기열과 조작된 점수가 한 칸씩 사람을 밀어내며, 구할 이름과 버릴 증거의 값을 동시에 올린다.",
      payoff:
        "드러난 편향의 흔적은 마지막 중계실에서 누가 구조받고 누가 지워질지를 뒤집는다.",
    },
  },
  CH13: {
    chapterId: "CH13",
    partId: "P3",
    environmentId: "white-archive-thaw",
    place: "해동 중인 백색 기록고",
    condition: "서리 낀 보관 슬롯과 오르는 냉매 온도",
    sensoryLine:
      "얼음막 아래 이름표가 하나씩 드러나고, 해동수 방울 사이로 냉각 경고가 짧아진다.",
    soundscape: "냉매 경고 · 얼음 균열 · 물방울",
    motion: "snow",
    light: "whiteout",
    baseIntensity: 3,
    stages: {
      hook: "보관된 이름과 살아 있는 약품이 같은 전력을 요구한다.",
      pressure: "해동·온도·증거 보존의 실제 제한이 비가역 선택을 만든다.",
      payoff: "살린 기록 또는 구조 자원이 최종 사건의 증명 가능성을 바꾼다.",
    },
  },
  CH14: {
    chapterId: "CH14",
    partId: "P3",
    environmentId: "cascading-grid-switchyard",
    place: "연쇄 정전 스위치야드",
    condition: "끊기는 전력망과 비어 가는 구조 구역",
    sensoryLine:
      "차단기 하나가 넘어가고, 먼 건물의 창이 한 줄씩 죽는다. 남은 전류는 젖은 철제 난간에서 푸르게 샌다.",
    soundscape: "차단기 폭음 · 전기 아크 · 원거리 정전",
    motion: "arc",
    light: "blackout",
    baseIntensity: 3,
    stages: {
      hook: "한 스위치가 보이지 않는 여러 구역의 생존을 연결한다.",
      pressure:
        "전력을 돌릴 때마다 한 구역의 불이 살아나고 다른 창문들이 즉시 암흑 속으로 꺼진다.",
      payoff:
        "꺼진 구역과 살아난 구역의 이름은 마지막 중계실의 빚과 희생으로 되돌아온다.",
    },
  },
  CH15: {
    chapterId: "CH15",
    partId: "P3",
    environmentId: "sealed-relay-reckoning",
    place: "봉인되는 북상 릴레이",
    condition: "마지막 램프와 축적된 사건 기록의 잔광",
    sensoryLine:
      "릴레이 램프가 증거 묶음마다 다른 속도로 깜빡이고, 스위치 옆 빈 의자에는 누구도 앉지 않는다.",
    soundscape: "릴레이 클릭 · 봉인 장치 · 멀어지는 경적",
    motion: "static",
    light: "afterglow",
    baseIntensity: 3,
    stages: {
      hook: "네 장의 조사·전력·희생 기록이 하나의 봉인 판단을 요구한다.",
      pressure:
        "사건 무결성과 전력 여유가 결말 선택의 실제 가능 범위를 만든다.",
      payoff: "증거·전력·희생이 고유 결말과 후일담에 누적 회수된다.",
    },
  },
  CH16: {
    chapterId: "CH16",
    partId: "P4",
    environmentId: "fracture-harbor-succession",
    place: "균열 난 외해 항만",
    condition: "해무 속 후계 신호와 찢어진 선착장",
    sensoryLine:
      "해무 사이로 서로 다른 후계 깃발이 차례로 떠오른다. 금 간 방파제는 다음 파도 앞에서 더 낮게 운다.",
    soundscape: "방파제 충격 · 선박 무전 · 케이블 장력",
    motion: "fog",
    light: "harbor",
    baseIntensity: 2,
    stages: {
      hook: "누가 다음 명령을 잇는지가 구조보다 먼저 항만의 방향을 가른다.",
      pressure:
        "승계 선택이 후계자별 명령과 다음 관문에서 누구를 받아들일지의 원칙으로 이어진다.",
      payoff:
        "승계 신호는 다음 관문의 책임과 이어질 청문에서 누구의 목소리가 먼저 잘릴지를 결정한다.",
    },
  },
  CH17: {
    chapterId: "CH17",
    partId: "P4",
    environmentId: "capacity-gate-crush",
    place: "폐쇄 직전 외해 게이트",
    condition: "서치라이트와 밀려드는 군중 사이의 수용 한계",
    sensoryLine:
      "철문이 한 칸 더 닫히자 군중의 숨이 같은 박자로 밀린다. 명부 숫자는 실제 얼굴을 끝내 따라잡지 못한다.",
    soundscape: "철문 모터 · 군중 호흡 · 명부 호출",
    motion: "crowd",
    light: "tribunal",
    baseIntensity: 3,
    stages: {
      hook: "게이트 수용량과 눈앞의 사람이 서로 다른 답을 요구한다.",
      pressure: "수용·폐쇄·명부 불일치가 실제 상태와 책임 충돌을 만든다.",
      payoff:
        "문을 연 방식은 이어질 자백과 판결 초안에 지워지지 않는 책임으로 남는다.",
    },
  },
  CH18: {
    chapterId: "CH18",
    partId: "P4",
    environmentId: "storm-hearing-chamber",
    place: "폭풍 속 임시 청문장",
    condition: "잘리는 마이크와 천막 벽을 때리는 비",
    sensoryLine:
      "마이크가 끊기자 빗소리가 증언을 덮친다. 천막 밖 군중의 대답은 늘 한 문장 늦다.",
    soundscape: "천막 폭우 · 마이크 피드백 · 군중 웅성",
    motion: "rain",
    light: "tribunal",
    baseIntensity: 3,
    stages: {
      hook: "자백이 시작되지만 말할 권한과 들을 권한이 동시에 흔들린다.",
      pressure: "자백·마이크 차단·군중 개입이 판결 씨앗을 실제로 남긴다.",
      payoff:
        "청문의 선택은 곧 반론의 칼날과 되돌릴 수 없는 판결 잠금으로 굳어지기 시작한다.",
    },
  },
  CH19: {
    chapterId: "CH19",
    partId: "P4",
    environmentId: "outpost-verdict-draft",
    place: "정전된 전초 판결실",
    condition: "짧아지는 무전과 봉인 직전의 세 초안",
    sensoryLine:
      "비상 전원이 번쩍이는 찰나 반론자의 얼굴만 떠오른다. 열린 봉인 장치는 낮고 긴 울음으로 결정을 재촉한다.",
    soundscape: "무전 절단음 · 봉인 모터 · 낮은 반론",
    motion: "static",
    light: "blackout",
    baseIntensity: 3,
    stages: {
      hook: "세 판결 초안이 같은 사건을 서로 다른 책임으로 번역한다.",
      pressure: "반론과 잠금 예고가 선택의 비가역성을 미리 드러낸다.",
      payoff:
        "집행 예고가 울리자 마지막 수신기는 누구의 결말을 송출할지 선택을 기다린다.",
    },
  },
  CH20: {
    chapterId: "CH20",
    partId: "P4",
    environmentId: "last-receiver-afterglow",
    place: "마지막 수신기의 관문",
    condition: "새벽 잔광과 다섯 결말의 서로 다른 무전",
    sensoryLine:
      "관문 너머 빛은 같은 색이 아니고, 마지막 수신기는 선택한 결말의 목소리만 한 번 되돌려준다.",
    soundscape: "장거리 무전 · 느린 관문 · 새벽 바람",
    motion: "tide",
    light: "afterglow",
    baseIntensity: 3,
    stages: {
      hook: "지금까지의 책임 계보가 다섯 결말 중 하나를 호출한다.",
      pressure:
        "다섯 갈래 판결이 같은 관문 앞에서 서로 다른 생존자와 부재자의 이름을 요구한다.",
      payoff:
        "선택된 결말마다 다른 목소리와 음악, 살아남은 이들의 후일담이 마지막 수신기를 채운다.",
    },
  },
};

type ChapterStateCue = {
  source: "stat" | "flag" | "runtime";
  key: string;
  label: string;
  trueValue?: string;
  valueLabels?: Readonly<Record<string, string>>;
  neutralValues?: readonly unknown[];
};

const CHAPTER_STATE_CUES: Record<ChapterId, ChapterStateCue[]> = {
  CH01: [{ source: "stat", key: "noise", label: "송신 소음" }],
  CH02: [{ source: "stat", key: "contamination", label: "침수 오염" }],
  CH03: [{ source: "stat", key: "hp", label: "교량 생존력" }],
  CH04: [{ source: "stat", key: "power_router", label: "냉각 전력" }],
  CH05: [
    {
      source: "flag",
      key: "part1_evidence_bundle_complete",
      label: "관제 증거",
      trueValue: "묶음 완료",
    },
  ],
  CH06: [
    {
      source: "stat",
      key: "queue_pressure",
      label: "검문 대기열",
      neutralValues: [0],
    },
  ],
  CH07: [
    {
      source: "stat",
      key: "pursuit_meter",
      label: "추격 거리",
      neutralValues: [0],
    },
  ],
  CH08: [
    {
      source: "flag",
      key: "p2.ch08_ledger_damaged",
      label: "장부 상태",
      trueValue: "원본 훼손",
    },
    {
      source: "flag",
      key: "p2.ch08_ledger_preserved",
      label: "장부 상태",
      trueValue: "원본 봉인",
    },
  ],
  CH09: [{ source: "stat", key: "smoke_density", label: "창고 연기" }],
  CH10: [
    {
      source: "stat",
      key: "route.current",
      label: "항만 계보",
      valueLabels: {
        official_lane: "공식 배급선",
        broker_lane: "브로커 우회선",
        witness_chain: "증인 연쇄선",
      },
    },
  ],
  CH11: [
    {
      source: "stat",
      key: "p3.public_evidence",
      label: "공개 증거",
      neutralValues: [0],
    },
  ],
  CH12: [
    {
      source: "stat",
      key: "queue_pressure",
      label: "편향 대기열",
      neutralValues: [0],
    },
  ],
  CH13: [
    {
      source: "runtime",
      key: "field_actions_remaining",
      label: "해동 전 행동",
    },
    {
      source: "flag",
      key: "p3.ch13_archive_preserved",
      label: "냉동 기록",
      trueValue: "원본 보존",
    },
  ],
  CH14: [{ source: "stat", key: "power_router", label: "연쇄 전력" }],
  CH15: [
    {
      source: "stat",
      key: "p3.sacrifice_load",
      label: "누적 희생",
      neutralValues: [0],
    },
  ],
  CH16: [
    {
      source: "stat",
      key: "route.strain",
      label: "승계 노선 균열",
      neutralValues: [0],
    },
  ],
  CH17: [
    {
      source: "stat",
      key: "capacity_pressure",
      label: "게이트 수용 압박",
      neutralValues: [0],
    },
  ],
  CH18: [
    {
      source: "stat",
      key: "p4.hearing_procedure_choice",
      label: "청문 절차",
      valueLabels: {
        ordered_questions: "질서 질문제",
        open_floor: "군중 공개 발언",
      },
    },
  ],
  CH19: [
    {
      source: "stat",
      key: "p4.locked_verdict_key",
      label: "잠긴 판결",
      valueLabels: {
        locked_verdict_order: "질서 우선 집행",
        locked_verdict_witness: "증언 우선 집행",
        locked_verdict_solidarity: "연대 우선 집행",
      },
    },
  ],
  CH20: [
    {
      source: "stat",
      key: "p4.ending_epilogue_key",
      label: "결말 후일담",
      valueLabels: {
        epilogue_p4_ordered_selection: "질서 있는 선별 이후",
        epilogue_p4_gate_broken: "무너진 관문 이후",
        epilogue_p4_witnessed_redesign: "증언으로 다시 세운 관문",
        epilogue_p4_archive_of_absence: "부재를 기록한 보관소",
        epilogue_p4_last_receiver: "마지막 수신자 이후",
      },
    },
  ],
};

function deriveChapterStateCue(input: {
  chapterId: ChapterId;
  stats?: Record<string, unknown>;
  flags?: Record<string, unknown>;
  runtimeValues?: Record<string, unknown>;
}): { id: string; label: string; value: string } | null {
  for (const cue of CHAPTER_STATE_CUES[input.chapterId]) {
    const value =
      cue.source === "flag"
        ? input.flags?.[cue.key]
        : cue.source === "runtime"
          ? input.runtimeValues?.[cue.key]
          : input.stats?.[cue.key];
    if (cue.source === "flag") {
      if (value !== true) continue;
      return {
        id: `chapter_flag:${cue.key}`,
        label: cue.label,
        value: cue.trueValue ?? "확정",
      };
    }
    if (value === undefined || value === null || value === "") continue;
    if (cue.neutralValues?.some((neutral) => Object.is(neutral, value))) {
      continue;
    }
    return {
      id: `chapter_${cue.source}:${cue.key}`,
      label: cue.label,
      value: cue.valueLabels?.[String(value)] ?? String(value),
    };
  }
  return null;
}

function clampIntensity(value: number): 1 | 2 | 3 | 4 {
  return Math.max(1, Math.min(4, Math.round(value))) as 1 | 2 | 3 | 4;
}

export function deriveAtmosphereVisualSignature(
  environmentId: string,
): AtmosphereVisualSignature {
  let hash = 2166136261;
  for (const character of environmentId) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  const seed = hash >>> 0;
  const hueShift = (seed % 25) - 12;
  const signalAngle = 72 + ((seed >>> 5) % 49);
  const grainSize = 76 + ((seed >>> 11) % 73);
  const hotspotX = 20 + ((seed >>> 18) % 61);
  const hotspotY = 12 + ((seed >>> 24) % 69);
  return {
    hueShift,
    signalAngle,
    grainSize,
    hotspotX,
    hotspotY,
    signatureId: `${hueShift}:${signalAngle}:${grainSize}:${hotspotX}:${hotspotY}`,
  };
}

export function deriveChapterAtmosphere(input: {
  chapterId: ChapterId;
  urgency: NarrativeUrgency;
  screen?: string | null;
  eventType?: string | null;
  stats?: Record<string, unknown>;
  flags?: Record<string, unknown>;
  runtimeValues?: Record<string, unknown>;
}): AtmosphereSnapshot {
  const profile = CHAPTER_ATMOSPHERE_PROFILES[input.chapterId];
  const combat =
    input.eventType === "combat" ||
    input.eventType === "boss" ||
    input.screen === "combat_arena";
  const payoff =
    input.eventType === "result" ||
    input.screen === "result_summary" ||
    input.screen === "ending_gallery";
  const authoredPressure =
    input.screen === "event_dialogue" ||
    input.eventType === "choice" ||
    input.eventType === "dialogue" ||
    input.eventType === "exploration" ||
    input.eventType === "scene" ||
    input.eventType === "danger" ||
    input.eventType === "extraction" ||
    input.eventType === "branch" ||
    input.eventType === "combat" ||
    input.eventType === "boss";
  const breach =
    input.urgency.stress === "critical" ||
    input.urgency.stress === "combat" ||
    combat;
  const strained =
    breach || input.urgency.stress === "warning" || authoredPressure;
  const stage: AtmosphereStage = payoff
    ? "payoff"
    : strained
      ? "pressure"
      : "hook";
  const intensity = payoff
    ? clampIntensity(Math.max(2, profile.baseIntensity))
    : breach
      ? 4
      : strained
        ? clampIntensity(Math.min(3, profile.baseIntensity + 1))
        : profile.baseIntensity;
  const primarySignal = input.urgency.signals[0];
  const chapterStateCue = deriveChapterStateCue(input);
  const stateSource = payoff
    ? "authored_result"
    : (primarySignal?.id ??
      chapterStateCue?.id ??
      (combat
        ? "authored_combat"
        : `chapter_profile:${profile.environmentId}:${stage}`));
  const liveStateReadback = [
    chapterStateCue
      ? `${chapterStateCue.label} ${chapterStateCue.value}`
      : null,
    primarySignal ? `${primarySignal.label} ${primarySignal.value}` : null,
  ]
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
    state: payoff
      ? "aftermath"
      : breach
        ? "breach"
        : strained
          ? "strained"
          : "watch",
    stage,
    stageLine,
    stateSource,
    sensoryReadback: `${liveReadback} ${stageLine}`,
    visualSignature: deriveAtmosphereVisualSignature(profile.environmentId),
  };
}
