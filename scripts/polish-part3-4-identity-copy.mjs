import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterRoot = path.join(root, "private", "content", "data", "chapters");
const replacements = {
  CH12: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "감사 차선을 고르면 기록은 선명해지지만 구조 속도와 의료 여유를 함께 잃는다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 편향 로그, 호출 부호, 수색, 최종 대비 중 무엇을 살릴지 정한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "편향국 수색은 영웅담이 아니라 삭제 전 로그와 절연 장비를 몇 초 안에 건지는 작업이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 묶은 편향 로그가 마지막 방송의 신뢰도를 결정한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "어떤 호출 부호를 공개했는지가 마지막 감사 결과를 먼저 써 둔다.",
    "다만 어떤 대가를 기록으로 남길지는 네가 정할 수 있다.": "대신 누가 편향의 피해를 떠안았는지는 네 기록에 남겨야 한다.",
    "최종 충돌이 끝나면 어떤 판정을 남길지 직접 선택해야 한다.": "공명 사제가 멎은 뒤에는 어떤 증거를 공개할지 네가 직접 판정한다."
  },
  CH13: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "냉동 기록을 열면 증거는 늘지만 의료 예비와 전력은 같은 속도로 줄어든다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 냉동고, 보존 슬롯, 수색, 최종 대비의 우선순위를 정한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "백색 보관소 수색은 얼어붙은 장비보다 아직 읽을 수 있는 이름표를 먼저 회수하는 일이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 살린 보존 슬롯이 마지막 장면에서 누구의 이름을 발음할지 정한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "어느 냉동고를 포기했는지가 최종 판결의 빈칸을 미리 만든다.",
    "다만 어떤 대가를 기록으로 남길지는 네가 정할 수 있다.": "보관하지 못한 이름까지 기록할지는 네 몫으로 남는다.",
    "최종 충돌이 끝나면 어떤 판정을 남길지 직접 선택해야 한다.": "냉각 군체가 멈추면 보존과 공개 중 어느 판정을 남길지 직접 골라야 한다."
  },
  CH14: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "전력을 남기는 선택은 다른 구역의 어둠과 희생 부하를 동시에 키운다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 차단기, 전력선, 수색, 최종 대비에 전류를 배분한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "분전소 수색은 전리품이 아니라 다음 정전에서 한 사람을 더 꺼낼 퓨즈를 찾는 일이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 남긴 전력 여유가 마지막 충돌의 선택 시간을 결정한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "어느 회로를 끊었는지가 최종 판결의 희생 명단을 미리 만든다."
  },
  CH15: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "인계 문장을 고르면 다른 차선의 증거와 희생도 최종 봉인에 함께 따라온다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 대피선, 인계 기록, 수색, 최종 대비를 마감한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "최종 중계소 수색은 장비를 챙기는 일이 아니라 다음 파트로 넘길 증거의 누락을 확인하는 일이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 확정한 인계 문장이 P4의 첫 장면에 그대로 도착한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "무엇을 봉인하고 무엇을 송신했는지가 마지막 판결의 방향을 미리 잠근다.",
    "다만 어떤 대가를 기록으로 남길지는 네가 정할 수 있다.": "끝내 넘기지 못한 대가를 인계서에 적을지는 네가 정한다.",
    "최종 충돌이 끝나면 어떤 판정을 남길지 직접 선택해야 한다.": "최종 중계가 끝나면 어떤 기록을 P4로 보낼지 직접 선택해야 한다."
  },
  CH17: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "격리선을 택하면 앞줄의 안전과 뒤줄의 노출을 동시에 책임져야 한다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 격리 표식, 통행 명단, 수색, 청문 준비를 배분한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "격리 부두 수색은 물자를 줍는 일이 아니라 누락된 가족 표식을 다시 줄에 연결하는 작업이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 고정한 격리선이 청문에서 누구를 먼저 부를지 결정한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "통행 명단에서 지운 이름이 마지막 판결문의 첫 빈칸이 된다."
  },
  CH18: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "배급 기준을 고르면 소금 창고의 처리량과 굶은 뒤줄의 분노를 같이 떠안는다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 배급표, 공개 방송, 수색, 현장 청문을 배분한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "염정 정거장 수색은 보급품보다 조작된 배급표 원본을 먼저 건지는 일이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 고정한 배급 기준이 현장 청문의 첫 증언이 된다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "누구에게 마지막 배급권을 줬는지가 판결문의 책임자를 미리 정한다."
  },
  CH19: {
    "어느 문장을 고르든 다른 둘의 비용도 같이 떠안게 된다.": "집행 초안을 고르는 순간 나머지 두 기준의 희생도 같은 서명 아래 묶인다.",
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 외해 차단벽, 판결 초안, 수색, 최종 봉인을 배분한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "외해 초소 수색은 장비 회수보다 파도에 지워지기 전의 증언 원본을 건지는 일이었다."
  },
  CH20: {
    "두 개의 현장 작업과 수색, 최종 준비 중 무엇을 먼저 할지 정하는 구간이다.": "남은 두 번의 현장 행동으로 관문 코어, 최종 방송, 수색, 판결 집행의 순서를 확정한다.",
    "수색은 영웅적 선택이 아니라 다음 장면에서 버틸 장비를 주워 담는 일에 가까웠다.": "독도 관문 수색은 전리품이 아니라 마지막 송신 전에 누락 명단을 대조하는 일이었다.",
    "준비 단계에서 묶은 기준이 마지막 장면의 문장으로 남는다.": "준비 단계에서 잠근 관문 기준이 다섯 결말 중 열릴 문을 결정한다.",
    "준비 단계에서 무엇을 남겼는지가 마지막 판결을 미리 만든다.": "무엇을 방송하고 누구를 남겼는지가 최종 판결문의 결말을 먼저 고정한다."
  }
};

function replaceStrings(value, chapterReplacements, counts) {
  if (typeof value === "string") {
    let next = value;
    for (const [before, after] of Object.entries(chapterReplacements)) {
      if (next.includes(before)) {
        next = next.replaceAll(before, after);
        counts[before] = (counts[before] ?? 0) + 1;
      }
    }
    return next;
  }
  if (Array.isArray(value)) return value.map((item) => replaceStrings(item, chapterReplacements, counts));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceStrings(item, chapterReplacements, counts)]));
  }
  return value;
}

const chapters = [];
for (const [chapterId, chapterReplacements] of Object.entries(replacements)) {
  const file = path.join(chapterRoot, `${chapterId.toLowerCase()}.json`);
  const source = JSON.parse(fs.readFileSync(file, "utf8"));
  const counts = {};
  const output = replaceStrings(source, chapterReplacements, counts);
  const replacementCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  if (replacementCount > 0) fs.writeFileSync(file, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  chapters.push({
    chapter_id: chapterId,
    status: replacementCount > 0 ? "polished" : "already_polished",
    replacement_count: replacementCount,
    phrase_count: Object.keys(counts).length
  });
}

const report = {
  schema: "donggrol.part3_4.identity_copy_polish.v1",
  generated_at: new Date().toISOString(),
  chapters,
  total_replacements: chapters.reduce((sum, chapter) => sum + chapter.replacement_count, 0)
};
const reportPath = path.join(root, "docs", "ops", "PART3_4_IDENTITY_COPY_POLISH.json");
if (report.total_replacements > 0 || !fs.existsSync(reportPath)) {
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(`[part3-4-copy] chapters=${chapters.length} replacements=${report.total_replacements}`);
