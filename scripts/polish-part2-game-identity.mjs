import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");
const REPORT_PATH = path.join(ROOT, "docs", "ops", "PART2_GAME_IDENTITY_POLISH.json");

const CHAPTER_VOICE = {
  CH06: {
    approachSummary: "검문 줄과 배수관 사이에서 선택한 노선을 실제 구조 동선으로 바꾸는 구간이다.",
    approachCarry: "물살이 검문선을 삼키기 전에 남부 관문의 첫 동선을 고정해야 한다.",
    approachA: "호루라기보다 먼저 물길을 읽어. 줄을 세울지 배수판을 열지 지금 몸으로 증명해야 해.",
    approachB: "젖은 신분표 하나를 건질 때마다 난간 바깥의 사람이 한 칸씩 늦어진다.",
    anchorA: "휘어진 난간을 놓치면 검문 줄 전체가 물살을 탄다.",
    anchorB: "도장을 고정하는 손과 사람을 끌어올리는 손을 동시에 쓸 수는 없어.",
    hubSummary: "남은 두 번의 현장 행동으로 검문 스탬프, 배수판, 보급 상자, 최종 대비 중 무엇을 살릴지 정한다.",
    hubCarry: "침수 수위가 오르기 전에 남은 현장 행동을 배분해야 한다.",
    hubA: "물은 기다려 주지 않아. 두 번 움직이고 나면 나머지 줄은 잠긴다.",
    hubB: "살릴 절차와 살릴 사람을 같은 칸에 적을 수 없다는 게 이 관문의 규칙이야.",
    scavengeNarration: "젖은 보급 상자에서는 탄약보다 방수포와 응급 끈이 먼저 손에 걸렸다.",
    scavengeCarry: "물에 뜬 보급품을 건져 검문 갈림길로 돌아간다.",
    scavengeA: "총알은 물길을 막지 못해. 난간을 묶을 끈과 체온을 지킬 포부터 챙겨.",
    scavengeB: "상자 하나를 여는 동안 대기열은 또 한 걸음 물속으로 밀린다.",
    prepSummary: "최종 충돌 전에 검문 기록과 구조 동선 중 끝까지 남길 기준을 확정한다.",
    prepCarry: "남부 관문의 마지막 배수판과 검문표가 동시에 잠긴다.",
    prepA: "마지막 물살은 예고 없이 오지 않아. 난간의 떨림이 이미 시간을 세고 있어.",
    prepB: "여기서 묶은 줄 하나가 보스 뒤에 남을 생존자 명단을 결정한다."
  },
  CH07: {
    approachSummary: "적색 비상등 아래에서 공식 회랑과 밀수 통로 중 선택한 노선을 발걸음으로 증명한다.",
    approachCarry: "격벽이 닫히기 전에 붉은 회랑의 통과 순서를 고정해야 한다.",
    approachA: "경보등이 세 번 돌면 다음 격벽이 닫혀. 어느 줄을 먼저 통과시킬지 발로 답해.",
    approachB: "빠른 통로를 열수록 벽에 남은 이름은 더 오래 지워지지 않는다.",
    anchorA: "비상 레버를 놓치면 앞줄과 뒤줄이 서로 다른 방에 갇힌다.",
    anchorB: "문 하나를 붙들 때마다 반대편 손목띠가 경보색으로 바뀐다.",
    hubSummary: "남은 행동으로 격벽 전원, 우회 통로, 폐기 사물함, 추격 대비 중 무엇을 먼저 처리할지 정한다.",
    hubCarry: "경보 주기가 끝나기 전에 두 개의 회랑 작업만 선택해야 한다.",
    hubA: "적색 회랑은 세 번째 기회를 주지 않아. 두 문을 고르면 나머지는 자동으로 잠겨.",
    hubB: "어느 벽을 열었는지보다 누구 앞에서 닫았는지가 다음 기록에 남는다.",
    scavengeNarration: "폐기 사물함 안에는 무기보다 필터와 손목띠 절단기가 온전하게 남아 있었다.",
    scavengeCarry: "회랑 사물함을 비우고 경보등 아래 갈림길로 돌아간다.",
    scavengeA: "여기서는 칼보다 필터가 오래 버텨. 연기와 잠금띠를 먼저 상대해야 해.",
    scavengeB: "사물함 문을 여는 소리도 추격 계기판에는 한 칸으로 기록된다.",
    prepSummary: "최종 추격 전에 열어 둘 격벽과 폐쇄할 통로를 확정한다.",
    prepCarry: "적색 회랑의 마지막 격벽이 선택한 순서대로 내려오기 시작한다.",
    prepA: "끝은 경보음보다 먼저 온다. 비상등이 멈추는 순간 달릴 길도 하나만 남아.",
    prepB: "지금 열어 둔 문이 보스 뒤에서 누구의 퇴로가 될지까지 계산해야 한다."
  },
  CH08: {
    approachSummary: "봉쇄 행정실에서 인장 기록과 뒷문 증언 중 선택한 기준을 실제 통과 절차로 바꾼다.",
    approachCarry: "죽은 인장기가 다시 찍히기 전에 봉쇄선의 통과 근거를 정해야 한다.",
    approachA: "서류는 사람보다 빨리 통과하지만, 잘못 찍힌 인장은 사람보다 오래 살아남아.",
    approachB: "뒷문을 열면 숨은 살지만 기록이 죽고, 기록을 살리면 복도 끝의 숨이 늦어진다.",
    anchorA: "인장기 전원을 놓치면 모든 손목띠가 같은 폐기 번호로 묶인다.",
    anchorB: "승인 도장을 고정할수록 문밖에서 기다리는 얼굴도 한 줄로 굳는다.",
    hubSummary: "남은 행동으로 인장 원본, 환기 덕트, 압수 보관함, 봉쇄 심사 대비 중 무엇을 확보할지 정한다.",
    hubCarry: "감사 타이머가 끝나기 전에 두 개의 행정실 작업만 마칠 수 있다.",
    hubA: "서류 한 장을 복구하는 동안 환기 덕트의 숨은 더 짧아져.",
    hubB: "무엇을 증거로 남길지 정하면, 남기지 못한 사람도 자동으로 결정된다.",
    scavengeNarration: "압수 보관함에는 총기보다 마스크 필터와 위조 인장 리본이 더 쓸모 있게 남아 있었다.",
    scavengeCarry: "압수품을 추려 죽은 인장기 앞 갈림길로 돌아간다.",
    scavengeA: "봉쇄실에서는 탄창보다 필터와 리본이 사람을 통과시켜.",
    scavengeB: "압수품 번호를 지우는 순간 또 다른 이름이 감사 목록 맨 아래로 밀린다.",
    prepSummary: "최종 봉쇄 심사 전에 공개할 인장 기록과 숨길 우회 경로를 확정한다.",
    prepCarry: "죽은 인장기가 마지막 승인 번호를 토해 내기 시작한다.",
    prepA: "마지막 심사는 갑자기 시작되지 않아. 복도 스피커가 이미 폐기 번호를 읽고 있어.",
    prepB: "지금 남긴 인장 하나가 보스 뒤에서 사람인지 화물인지 가르는 문장이 된다."
  },
  CH09: {
    approachSummary: "연기 저장고에서 좌석 명단과 환기 우회 중 선택한 노선을 실제 적재 순서로 바꾼다.",
    approachCarry: "연기가 하부 갑판을 덮기 전에 보호자와 화물의 이동선을 고정해야 한다.",
    approachA: "연기는 번호표를 읽지 않아. 숨이 짧은 사람부터 옮길지, 문 가까운 화물부터 뺄지 정해.",
    approachB: "통로 하나를 비우면 좌석은 늘지만, 그 통로에 기대던 사람은 설 곳을 잃는다.",
    anchorA: "환기 손잡이를 놓치면 저장고의 앞칸과 뒤칸이 같은 연기를 마신다.",
    anchorB: "밸브를 한쪽으로 돌릴수록 반대편 아이의 기침이 더 선명해진다.",
    hubSummary: "남은 행동으로 환기 밸브, 보호자 명단, 적재 상자, 최종 출항 대비 중 무엇을 먼저 처리할지 정한다.",
    hubCarry: "산소 계기판이 바닥나기 전에 두 개의 저장고 작업만 고를 수 있다.",
    hubA: "한 번 더 머뭇거리면 연기가 선택을 대신해. 두 곳만 살리고 나와야 해.",
    hubB: "좌석을 확보하는 일과 보호자를 남기는 일이 같은 장부 칸에서 벌어진다.",
    scavengeNarration: "그을린 적재함에서는 무기보다 산소 캔과 젖은 보호 담요가 먼저 살아남았다.",
    scavengeCarry: "연기 속 보급품을 챙겨 적재 갈림길로 돌아간다.",
    scavengeA: "탄약은 기침을 멈추지 못해. 산소 캔과 아이를 감쌀 담요부터 잡아.",
    scavengeB: "적재함 하나를 비울 때마다 출항 계기판의 여유도 같이 줄어든다.",
    prepSummary: "최종 출항 전에 좌석, 환기, 보호자 명단 중 끝까지 지킬 기준을 확정한다.",
    prepCarry: "저장고 문이 닫히고 마지막 좌석 번호가 점등된다.",
    prepA: "끝은 뱃고동에서 시작되지 않아. 산소 계기판이 먼저 마지막 칸을 비운다.",
    prepB: "지금 비워 둔 좌석 하나가 보스 뒤에서 누구를 태우지 못했는지 증언한다."
  },
  CH10: {
    approachSummary: "침하 항만에서 통제 승선과 증언 페리 중 선택한 노선을 실제 접안 계획으로 바꾼다.",
    approachCarry: "부두가 더 기울기 전에 마지막 승선선과 증거선을 고정해야 한다.",
    approachA: "부두는 명단보다 빨리 가라앉아. 어느 배를 먼저 묶을지 지금 정해야 해.",
    approachB: "통제선을 살리면 뒤줄이 끊기고, 증언선을 살리면 항만 전체가 추격 표적이 된다.",
    anchorA: "계류 고리를 놓치면 승선선과 증거선이 서로 다른 파도에 찢긴다.",
    anchorB: "밧줄 하나를 당길 때마다 반대편 명단에서 이름 하나가 물에 번진다.",
    hubSummary: "남은 행동으로 계류 장치, 침수 명단, 부두 창고, 최종 출항 대비 중 무엇을 확보할지 정한다.",
    hubCarry: "침하 경보가 끝나기 전에 두 개의 항만 작업만 마쳐야 한다.",
    hubA: "부두는 세 번째 선택까지 버티지 못해. 두 곳을 묶고 나머지는 파도에 맡겨야 해.",
    hubB: "어느 배를 살렸는지가 아니라 누구를 그 배에 못 태웠는지가 북상 기록이 된다.",
    scavengeNarration: "반쯤 잠긴 창고에서는 탄약보다 부력 조끼와 방수 명단통이 먼저 떠올랐다.",
    scavengeCarry: "침수 창고의 보급품을 건져 접안 갈림길로 돌아간다.",
    scavengeA: "총은 가라앉고 조끼는 떠. 지금 필요한 건 싸울 장비보다 물 위에 남을 장비야.",
    scavengeB: "창고를 뒤지는 동안 계류 밧줄의 장력은 한계에 더 가까워진다.",
    prepSummary: "Part 2 최종 출항 전에 통제, 증언, 구조 중 북상 작전에 남길 원칙을 확정한다.",
    prepCarry: "침하 항만의 마지막 두 선박이 서로 다른 북쪽 항로를 비춘다.",
    prepA: "마지막 파도는 이미 방파제를 넘었어. 이제는 배가 아니라 원칙을 묶어야 해.",
    prepB: "여기서 고정한 명단이 Part 3의 첫 검역 차선에서 누구를 믿을지 결정한다."
  }
};

const EXACT_REPLACEMENTS = {
  "정한 노선을 실제 접근 방식으로 바꾸는 구간이다.": "approachSummary",
  "앵커 지점으로 밀고 들어가야 한다.": "approachCarry",
  "이제는 말이 아니라 접근 방식이 사람을 갈라.": "approachA",
  "어느 줄을 먼저 손대느냐가 다음 장면의 죄값이 돼.": "approachB",
  "앵커를 놓치면 다음 선택은 전부 떠다닌다.": "anchorA",
  "한 번 고정하면 남겨질 사람도 같이 고정돼.": "anchorB",
  "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "hubSummary",
  "남은 행동 횟수 안에서 무엇을 챙길지 정해야 한다.": "hubCarry",
  "한 번에 다 할 수는 없어.": "hubA",
  "남길 흔적을 고르고 나머지는 대가로 받아들여야 해.": "hubB",
  "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "scavengeNarration",
  "수색을 마치고 다시 갈림길로 돌아간다.": "scavengeCarry",
  "이럴 땐 무기보다 보호 장비가 더 오래 가.": "scavengeA",
  "남길 수 있는 회복물과 표식부터 챙겨.": "scavengeB",
  "마지막 충돌 전에 무엇을 우선순위로 남길지 정리한다.": "prepSummary",
  "마지막 충돌로 넘어갈 준비가 끝났다.": "prepCarry",
  "끝은 갑자기 오지 않아.": "prepA",
  "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "prepB",
  "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "prepB"
};

function transformString(value, voice) {
  let next = value;
  for (const [source, key] of Object.entries(EXACT_REPLACEMENTS)) {
    next = next.replaceAll(source, voice[key]);
  }
  return next;
}

function transform(value, voice) {
  if (typeof value === "string") return transformString(value, voice);
  if (Array.isArray(value)) return value.map((item) => transform(item, voice));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, transform(item, voice)]));
  }
  return value;
}

const changed = [];
for (const [chapterId, voice] of Object.entries(CHAPTER_VOICE)) {
  const file = path.join(CHAPTER_DIR, `${chapterId.toLowerCase()}.json`);
  const before = fs.readFileSync(file, "utf8");
  const data = JSON.parse(before.replace(/^\uFEFF/u, ""));
  const polished = transform(data, voice);
  const after = `${JSON.stringify(polished, null, 2)}\n`;
  if (after !== before) {
    fs.writeFileSync(file, after, "utf8");
    changed.push(path.relative(ROOT, file).replaceAll(path.sep, "/"));
  }
}

const report = {
  schema: "donggrol.part2.game_identity_polish.v1",
  generated_at: new Date().toISOString(),
  chapters: Object.keys(CHAPTER_VOICE),
  changed_files: changed,
  preserved_contract: ["chapter IDs", "event IDs", "choice IDs", "conditions", "effects", "next_event_id", "chapter order"]
};
fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
fs.writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`[part2-game-identity-polish] changed=${changed.length}`);

