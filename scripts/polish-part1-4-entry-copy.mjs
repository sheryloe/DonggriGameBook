import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");

const PATCHES = {
  CH06: {
    summary: "붕괴한 남부 관문 아래로 흙탕물이 쏟아지고, 검문 줄은 사람보다 빠르게 무너진다. 질서를 세울지, 배수관을 뚫을지, 목격 기록을 남길지 지금 정해야 한다.",
    body: [
      "남부 관문 아래 철제 난간이 물살에 휘고, 젖은 신분표들이 발밑에서 서로 들러붙었다.",
      "도재윤: 줄을 세우면 늦은 사람은 잠긴다. 배수관을 열면 검문 기록이 찢긴다. 오늘 결정은 살아남은 사람의 얼굴에 바로 남을 거야.",
      "도재윤은 호루라기를 입에 물고도 불지 못했다. 물소리가 이미 모든 명령을 삼키고 있었다."
    ],
    carryLine: "하강 관문의 물살과 검문 줄이 동시에 열린다.",
    choice: {
      label: "물살 속 검문 줄을 붙잡는다",
      preview: "질서, 우회, 목격 기록 중 어느 줄을 먼저 살릴지 현장에서 결정한다.",
      intent_tags: ["질서", "우회", "목격", "침수"],
      gain_label: "첫 분기 기준 확보",
      cost_label: "늦은 대기열 지연",
      risk_label: "침수와 군중 밀림"
    }
  },
  CH07: {
    summary: "적색 비상등 아래 호송대가 흔들리고 명단 보관함이 바닥을 긁는다. 누구를 먼저 통과시킬지 정하는 순간, 회랑의 뒤쪽 줄이 끊어진다.",
    body: [
      "붉은 경광등이 회랑 벽을 핥을 때마다 호송 표식과 명단 봉투가 서로 다른 방향으로 흔들렸다.",
      "정노아: 명단만 붙들면 사람을 놓치고, 호송선만 열면 기록이 사라져. 마지막 증언 줄까지 챙기려면 회랑을 더 오래 버텨야 해.",
      "유민하는 바닥에 떨어진 명단을 밟지 않으려 발끝을 세웠다. 뒤쪽에서는 이미 누군가 문을 두드리고 있었다."
    ],
    carryLine: "적색 회랑의 호송 줄이 흔들리며 열린다.",
    choice: {
      label: "붉은 호송 줄에 들어선다",
      preview: "명단, 호송선, 증언 줄 중 어느 것을 먼저 지킬지 정한다.",
      intent_tags: ["호송", "명단", "증언", "추격"],
      gain_label: "호송 기준 확보",
      cost_label: "대기열 압박 증가",
      risk_label: "추격과 명단 손실"
    }
  },
  CH08: {
    summary: "봉쇄선 안쪽 행정실에서 장부 서랍과 위조 패스, 증언 사본이 동시에 열린다. 손을 뻗는 순서가 곧 다음 통행권의 가격이 된다.",
    body: [
      "죽은 행정실의 서랍은 반쯤 열린 채 멈춰 있었고, 종이 냄새와 젖은 잉크가 봉쇄선의 공기를 눌렀다.",
      "한소명: 장부를 먼저 잡으면 배신자가 보이고, 패스를 넓히면 가짜 줄이 늘어. 증언 사본을 남기면 네 이름도 같이 묶인다.",
      "한소명은 책상 모서리에 손가락을 얹었다. 누가 살았는지보다 누가 지워졌는지가 먼저 보이는 방이었다."
    ],
    carryLine: "봉쇄선 안쪽의 장부와 위조 패스가 동시에 손을 부른다.",
    choice: {
      label: "죽은 행정실의 서랍을 연다",
      preview: "장부, 위조 패스, 증언 사본 중 다음 통행권을 바꿀 증거를 먼저 잡는다.",
      intent_tags: ["장부", "위조", "증언", "봉쇄"],
      gain_label: "통행권 단서 확보",
      cost_label: "위조 흔적 노출",
      risk_label: "배신자 추적"
    }
  },
  CH09: {
    summary: "계류장 저장고에는 연기와 물비린내가 낮게 깔렸다. 승선 공간, 필수 보급, 목격 기록 중 하나를 잡는 동안 나머지는 젖은 바닥으로 밀려난다.",
    body: [
      "연기 저장고의 낮은 천장 아래에서 물방울이 박스 위로 떨어졌고, 승선 표식은 젖은 손마다 번졌다.",
      "한소명: 공간을 확보하면 보급이 밀리고, 보급을 지키면 증언자가 뒤로 빠져. 여기서는 빈칸 하나도 누군가의 숨이야.",
      "한소명은 젖은 밧줄을 걷어 올렸다. 손끝에 묻은 검은 물이 누구의 차례였는지 지워 버렸다."
    ],
    carryLine: "연기 저장고의 승선 표식과 보급 상자가 흔들린다.",
    choice: {
      label: "연기 속 승선 표식을 붙잡는다",
      preview: "승선 공간, 보급, 목격 기록 중 무엇을 먼저 배에 싣게 할지 정한다.",
      intent_tags: ["승선", "보급", "목격", "연기"],
      gain_label: "승선 우선권 확보",
      cost_label: "보급 배분 손실",
      risk_label: "기록 누락과 질식"
    }
  },
  CH11: {
    summary: "천 개의 차선 위로 표식과 전선이 엉켜 들고, 중계 루프는 어느 길이 실제 구조선인지 숨긴다. 감사 차선, 증거 함, 예비 퇴로 중 하나를 먼저 고정해야 한다.",
    body: [
      "중계 루프 위의 차선 표시는 비에 번졌고, 끊어진 전선은 발목 높이에서 불꽃을 튀겼다.",
      "박이삭: 감사 차선을 세우면 느려지고, 증거 함을 넘기면 퇴로가 비어. 예비 퇴로를 살리면 누가 빠졌는지 끝까지 설명해야 해.",
      "박이삭은 젖은 차선표를 접지 못했다. 접는 순간 사라질 이름들이 아직 잉크 위에 남아 있었다."
    ],
    carryLine: "천 개의 차선이 서로 다른 구조 약속을 비춘다.",
    choice: {
      label: "젖은 차선표 위에 기준을 긋는다",
      preview: "감사 차선, 증거 함, 예비 퇴로 중 이번 루프의 기준을 먼저 고정한다.",
      intent_tags: ["감사", "증거", "퇴로", "중계"],
      gain_label: "중계 기준 확보",
      cost_label: "퇴로 여유 감소",
      risk_label: "전선 누전과 기록 손실"
    }
  },
  CH12: {
    summary: "편향 기지의 책상 위에 감사표와 호출부호, 정리 바인더가 겹친다. 잘못 복구한 한 줄은 다음 구조 요청 전체를 비뚤게 만든다.",
    body: [
      "편향 기지 허브의 형광등은 깜빡였고, 호출부호 목록은 젖은 손자국을 따라 흐려졌다.",
      "남수련: 감사선을 되살리면 누락자가 드러나고, 장부를 공개하면 줄이 갈라져. 호출부호를 살리려면 잘못 붙은 이름부터 떼야 해.",
      "남수련은 바인더를 덮지 않았다. 덮는 순간 틀린 이름도 정답처럼 굳을 것을 알고 있었다."
    ],
    carryLine: "편향 기지의 호출부호와 감사선이 다시 맞물린다.",
    choice: {
      label: "틀어진 호출부호를 대조한다",
      preview: "감사선, 장부 공개, 호출부호 복구 중 다음 구조 신호의 기준을 정한다.",
      intent_tags: ["감사", "호출부호", "장부", "편향"],
      gain_label: "호출 기준 정정",
      cost_label: "누락자 공개 부담",
      risk_label: "잘못된 구조 신호"
    }
  },
  CH13: {
    summary: "백색 기록 냉동실에서 약품 상자와 보관 슬롯, 생존 흔적이 서리처럼 겹친다. 어느 선반을 여느냐에 따라 치료와 증거의 온도가 달라진다.",
    body: [
      "냉동 보관실 문이 열리자 흰 서리가 발목까지 밀려왔고, 약품 상자의 라벨은 반쯤 얼어 있었다.",
      "오경태: 선반을 지키면 지금 필요한 약이 늦고, 슬롯을 바꾸면 기록이 뒤섞여. 생존 흔적을 먼저 쓰면 냉기가 사람을 먼저 가져갈 수 있어.",
      "오경태의 숨이 마스크 안쪽에서 얼었다. 숫자로 적힌 슬롯마다 아직 체온이 남아 있는 듯했다."
    ],
    carryLine: "백색 기록의 냉동 선반이 낮은 소리로 열린다.",
    choice: {
      label: "서리 낀 보관 슬롯을 확인한다",
      preview: "약품, 보관 슬롯, 생존 흔적 중 무엇을 먼저 살릴지 냉동실 안에서 정한다.",
      intent_tags: ["약품", "기록", "생존", "냉동"],
      gain_label: "치료/기록 단서 확보",
      cost_label: "보관 질서 흔들림",
      risk_label: "저체온과 약품 손상"
    }
  },
  CH14: {
    summary: "해무 변전소의 차단기들이 젖은 금속음으로 떨린다. 전력 라인, 차단 순서, 희생 구간을 정하는 동안 어둠은 한 구역씩 내려앉는다.",
    body: [
      "해무가 변전소 바닥을 기어 다녔고, 절연 장갑 안쪽까지 축축한 냄새가 배어 있었다.",
      "안보경: 전력을 나누면 어느 구역은 버텨. 차단 순서를 바꾸면 다른 구역이 꺼져. 희생 구간을 적으면 그 이름을 네가 불러야 해.",
      "안보경은 차단기 손잡이에서 손을 떼지 않았다. 멀리서 꺼지는 불빛이 대답처럼 하나씩 줄었다."
    ],
    carryLine: "해무 변전소의 차단기와 희생 구간 표시등이 켜진다.",
    choice: {
      label: "젖은 차단기 앞에 선다",
      preview: "전력 배분, 차단 순서, 희생 구간 중 어느 어둠을 먼저 감당할지 정한다.",
      intent_tags: ["전력", "차단", "희생", "해무"],
      gain_label: "전력 기준 확보",
      cost_label: "꺼지는 구역 발생",
      risk_label: "감전과 구조 지연"
    }
  },
  CH15: {
    summary: "봉인 중계선 끝에서 인수표와 잔류 배지, 대피 순번판이 바람에 떨린다. 마지막 중계선을 누구에게 남길지 결정해야 대피가 시작된다.",
    body: [
      "봉인된 중계선의 테이프가 바람에 찢기고, 대피 순번판은 젖은 못 하나에 겨우 매달려 있었다.",
      "남수련: 순번을 고정하면 늦은 사람은 남아. 잔류 인수를 맡으면 네가 그 이름을 들고 가야 해. 중계선을 남기면 돌아올 길은 짧아진다.",
      "남수련은 배지 하나를 손바닥에 눌렀다. 금속의 차가움이 아직 떠나지 못한 사람의 체온처럼 남았다."
    ],
    carryLine: "봉인 중계선의 대피 순번과 잔류 배지가 마지막으로 흔들린다.",
    choice: {
      label: "봉인 테이프 아래 순번판을 붙든다",
      preview: "대피 순번, 잔류 인수, 마지막 중계선 중 엔딩으로 이어질 기준을 고정한다.",
      intent_tags: ["대피", "잔류", "중계", "봉인"],
      gain_label: "최종 대피 기준 확보",
      cost_label: "잔류 책임 증가",
      risk_label: "중계선 단절"
    }
  },
  CH16: {
    summary: "균열 항만 가장자리에서 질서표와 구조 사다리, 증언 부표가 파도에 동시에 흔들린다. 잘못 자른 줄 하나가 외해로 사람을 밀어낸다.",
    body: [
      "갈라진 부두 틈으로 검은 물이 치솟았고, 구조 사다리는 파도에 맞춰 짧게 비명을 냈다.",
      "서진서: 질서표를 다시 자르면 줄은 빨라져. 증언 부표를 남기면 파도가 증거를 가져갈 수 있어. 사다리를 열면 군중이 한꺼번에 몰린다.",
      "서진서는 부표 끈을 손목에 감았다. 끈이 당길 때마다 물 아래에서 누군가 이름을 부르는 것 같았다."
    ],
    carryLine: "균열 항만의 질서표와 구조 사다리가 파도 속에서 열린다.",
    choice: {
      label: "균열 부두의 구조 줄을 잡는다",
      preview: "질서표, 증언 부표, 군중 사다리 중 외해로 잃지 않을 것을 먼저 정한다.",
      intent_tags: ["질서", "증언", "연대", "외해"],
      gain_label: "외해 구조 기준 확보",
      cost_label: "대기열 불안 증가",
      risk_label: "파도와 군중 붕괴"
    }
  },
  CH17: {
    summary: "파편 수문 틈에서 부식 문서와 우회 표식, 남은 밧줄이 엉킨다. 수문 하나를 지키는 동안 다른 입구는 먼저 무너질 수 있다.",
    body: [
      "부식된 수문 틈으로 녹물이 흘렀고, 남은 밧줄은 오래 잡힌 손자국처럼 검게 닳아 있었다.",
      "신도겸: 수문을 우선하면 우회 인원이 밀려. 부식 기록을 공개하면 책임자가 도망칠 거야. 밧줄을 더 걸면 문이 먼저 찢길 수도 있어.",
      "신도겸은 녹슨 문살을 두드렸다. 돌아온 소리는 금속보다 얇고, 사람의 숨보다 짧았다."
    ],
    carryLine: "파편 수문의 우회 표식과 부식 기록이 드러난다.",
    choice: {
      label: "녹슨 수문 틈을 벌린다",
      preview: "수문 우선순위, 부식 기록, 우회 인원 중 무너질 순서를 바꿀 선택을 한다.",
      intent_tags: ["수문", "부식", "우회", "구조"],
      gain_label: "우회 구조 단서 확보",
      cost_label: "책임 기록 노출",
      risk_label: "수문 붕괴"
    }
  },
  CH18: {
    summary: "소금 정거장 청문홀에서 대기열 밴드와 카메라, 증언석이 동시에 켜진다. 이제 선택은 구조가 아니라 공개된 판결로 돌아온다.",
    body: [
      "청문홀 바닥에는 마른 소금이 얇게 갈렸고, 카메라 렌즈마다 대기열의 얼굴이 작게 맺혔다.",
      "윤해인: 질서를 붙들면 증언이 늦고, 화면을 끝까지 켜면 누군가의 거짓말도 같이 남아. 대기열을 끌어올리면 판결은 더 이상 우리 손에만 있지 않아.",
      "윤해인은 마이크를 켜기 전 숨을 골랐다. 스피커의 잡음조차 방 안의 사람들을 심문하는 것 같았다."
    ],
    carryLine: "소금 정거장의 청문 카메라와 대기열 밴드가 함께 켜진다.",
    choice: {
      label: "청문 카메라 앞에 선다",
      preview: "질서, 증언 화면, 대기열 참여 중 어떤 판결을 공개할지 정한다.",
      intent_tags: ["청문", "증언", "공개", "판결"],
      gain_label: "공개 판결 기준 확보",
      cost_label: "통제권 일부 상실",
      risk_label: "여론 폭주와 증언 오염"
    }
  },
  CH19: {
    summary: "외해 전초 끝자락에서 검역 밴드와 방송 릴, 잔존 선실 목록이 한 테이블에 모인다. 닫힌 문을 지킬수록 바깥의 목소리는 더 커진다.",
    body: [
      "외해 전초의 창문은 소금기와 먼지로 흐렸고, 방송 릴은 끊어진 부분마다 짧은 숨을 냈다.",
      "차문식: 검역을 닫으면 안전해 보이겠지. 기록을 공개하면 안전하다는 말이 깨질 거야. 선실을 나눠 열면 남은 사람들의 순서가 다시 흔들린다.",
      "차문식은 검역 밴드를 손가락으로 튕겼다. 얇은 고무 소리가 전초 안을 지나 바다 쪽으로 사라졌다."
    ],
    carryLine: "외해 전초의 검역 밴드와 방송 릴이 마지막 선택을 기다린다.",
    choice: {
      label: "검역 밴드와 방송 릴을 대조한다",
      preview: "검역 질서, 외해 기록, 잔존 선실 중 마지막 공개 전 기준을 정한다.",
      intent_tags: ["검역", "방송", "선실", "외해"],
      gain_label: "최종 공개 기준 확보",
      cost_label: "안전 서사 균열",
      risk_label: "검역 불신과 선실 혼란"
    }
  },
  CH20: {
    summary: "독도 게이트 코어 앞 브리지에서 최종 명단과 검역 키, 방송 코어가 한 화면으로 겹친다. 문을 여는 방식이 곧 이 세계가 기억할 판결이 된다.",
    body: [
      "브리지의 유리 아래로 검은 바다가 눌려 있었고, 방송 코어는 마지막 문장을 기다리듯 낮게 떨렸다.",
      "차문식: 질서 선별을 유지하면 문은 좁아져. 기록을 재설계하면 누가 빠졌는지 끝까지 남아. 함께 열면 더 이상 되돌릴 문이 없어.",
      "차문식은 검역 키를 화면 위에 올려두었다. 작게 번지는 빛이 명단의 마지막 이름을 비췄다."
    ],
    carryLine: "독도의 문 앞에서 최종 명단과 방송 코어가 같은 화면에 겹친다.",
    choice: {
      label: "게이트 코어의 마지막 기준을 건다",
      preview: "질서 선별, 기록 재설계, 공동 개방 중 세계가 기억할 엔딩의 방향을 정한다.",
      intent_tags: ["최종", "검역", "방송", "판결"],
      gain_label: "엔딩 기준 확정",
      cost_label: "되돌릴 수 없는 공개",
      risk_label: "게이트 붕괴와 기록 왜곡"
    }
  }
};

const ROUTE_PATCHES = {
  CH07: {
    nodeName: "적색 호송 갈림길",
    nodeDescription: "호송 줄, 명단 보관함, 증언 줄이 한 화면에서 충돌하는 회랑 구간이다.",
    routeTitle: "적색 호송 기준 선택",
    routeBody: "적색 호송 갈림길 앞에서 호송선 문, 명단 봉투, 증언 줄이 서로 다른 방향으로 당겨졌다.",
    approachTitle: "회랑 압박선 정리",
    approachBody: "갈림길을 지나자 선택지는 말이 아니라 발밑의 줄과 문손잡이로 다가왔다."
  },
  CH11: {
    nodeName: "중계 차선 교차점",
    nodeDescription: "감사 차선, 증거 함, 예비 퇴로가 서로의 신호를 방해하는 중계 구간이다.",
    routeTitle: "중계 차선 기준 선택",
    routeBody: "중계 차선 교차점에서는 감사 표식과 증거 함, 예비 퇴로 신호가 서로를 밀어냈다.",
    approachTitle: "차선 압박선 정리",
    approachBody: "교차점을 지나자 지도 위의 선은 발목에 걸리는 전선과 젖은 표식으로 바뀌었다."
  },
  CH16: {
    nodeName: "균열 부두 갈림목",
    nodeDescription: "질서표, 증언 부표, 구조 사다리가 파도와 함께 흔들리는 외해 진입 구간이다.",
    routeTitle: "외해 구조 기준 선택",
    routeBody: "균열 부두 갈림목 앞에서 질서표는 찢어지고, 증언 부표와 구조 사다리는 서로 다른 물살을 탔다.",
    approachTitle: "부두 압박선 정리",
    approachBody: "갈림목을 지나자 선택은 선언이 아니라 파도에 젖은 밧줄의 장력으로 먼저 다가왔다."
  },
  CH17: {
    nodeName: "부식 수문 갈림목",
    nodeDescription: "수문 우선순위, 부식 기록, 우회 인원이 같은 문틈에 몰리는 구조 구간이다.",
    routeTitle: "수문 우회 기준 선택",
    routeBody: "부식 수문 갈림목에서는 녹슨 문살과 우회 표식, 남은 밧줄이 같은 손을 요구했다.",
    approachTitle: "수문 압박선 정리",
    approachBody: "갈림목을 지나자 선택은 회의가 아니라 삐걱거리는 문살과 젖은 밧줄로 몸을 당겼다."
  },
  CH18: {
    nodeName: "청문 대기열 교차점",
    nodeDescription: "청문 질서, 증언 화면, 대기열 참여가 공개 판결 앞에서 충돌하는 구간이다.",
    routeTitle: "공개 청문 기준 선택",
    routeBody: "청문 대기열 교차점 앞에서 카메라 불빛과 증언석, 대기열 밴드가 동시에 켜졌다.",
    approachTitle: "청문 압박선 정리",
    approachBody: "교차점을 지나자 선택은 내부 명령이 아니라 카메라 앞에서 되돌아올 공개 판결이 되었다."
  },
  CH19: {
    nodeName: "검역 방송 교차점",
    nodeDescription: "검역 질서, 외해 기록, 잔존 선실 목록이 마지막 공개 전 서로 충돌하는 전초 구간이다.",
    routeTitle: "외해 공개 기준 선택",
    routeBody: "검역 방송 교차점 앞에서 검역 밴드와 방송 릴, 잔존 선실 목록이 같은 테이블을 차지했다.",
    approachTitle: "전초 압박선 정리",
    approachBody: "교차점을 지나자 선택은 보고서가 아니라 문틈 너머에서 기다리는 선실의 숨소리로 다가왔다."
  }
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function applyTextPatch(event, patch) {
  event.text.summary = patch.summary;
  event.text.body = [...patch.body];
  event.text.carry_line = patch.carryLine;

  const blocks = event.text.scene_blocks ?? [];
  const narrationBlocks = blocks.filter((block) => block.kind === "narration");
  const dialogueBlock = blocks.find((block) => block.kind === "dialogue");

  if (narrationBlocks[0]) {
    narrationBlocks[0].lines = [patch.body[0]];
  }
  if (dialogueBlock) {
    dialogueBlock.lines = [patch.body[1].replace(/^[^:]+:\s*/u, "")];
  }
  if (narrationBlocks[1]) {
    narrationBlocks[1].lines = [patch.body[2]];
  }
}

function setFirstNarrationLine(event, value) {
  if (!event.text) {
    event.text = {};
  }
  event.text.body = Array.isArray(event.text.body) ? event.text.body : [];
  event.text.body[0] = value;
  const block = (event.text.scene_blocks ?? []).find((item) => item.kind === "narration");
  if (block) {
    block.lines = [value];
  }
}

function main() {
  const changed = [];

  for (const [chapterId, patch] of Object.entries(PATCHES)) {
    const chapterPath = path.join(CHAPTER_DIR, `${chapterId.toLowerCase()}.json`);
    const chapter = readJson(chapterPath);
    const event = chapter.events?.[0];
    if (!event) {
      throw new Error(`${chapterId} has no first event`);
    }

    const choice = event.choices?.[0];
    if (!choice) {
      throw new Error(`${chapterId} first event has no first choice`);
    }

    applyTextPatch(event, patch);
    Object.assign(choice, patch.choice);

    const routePatch = ROUTE_PATCHES[chapterId];
    if (routePatch) {
      const routeNode = chapter.nodes?.[1];
      if (routeNode) {
        routeNode.name = routePatch.nodeName;
        routeNode.description = routePatch.nodeDescription;
      }

      const routeEvent = chapter.events?.find((item) => item.event_id === `EV_${chapterId}_ROUTE`);
      if (routeEvent) {
        routeEvent.title = routePatch.routeTitle;
        setFirstNarrationLine(routeEvent, routePatch.routeBody);
      }

      const approachEvent = chapter.events?.find((item) => item.event_id === `EV_${chapterId}_APPROACH`);
      if (approachEvent) {
        approachEvent.title = routePatch.approachTitle;
        setFirstNarrationLine(approachEvent, routePatch.approachBody);
      }
    }

    writeJson(chapterPath, chapter);
    changed.push(chapterId);
  }

  console.log(JSON.stringify({
    changed,
    count: changed.length
  }, null, 2));
}

main();
