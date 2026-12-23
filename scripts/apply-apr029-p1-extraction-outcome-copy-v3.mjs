import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const freezeIdentity = (data) => JSON.stringify(data.events.map((event) => ({ event_id: event.event_id, choice_ids: (event.choices ?? []).map((choice) => choice.choice_id) })));

const rewrites = {
  CH01: {
    EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_SALVAGE: {
      summary: "송출표와 비상 보급을 가방에 밀어 넣는 동안 철수선이 한 번 더 닫혔다.",
      body: [
        "서지훈이 마지막 상자를 끌어올리자 계단 아래 철문이 비명을 질렀다. 물자는 남았지만 늦어진 발걸음이 수로의 빚이 됐다.",
        "안보경은 남은 불빛을 끄며 말했다. 챙긴 만큼 다음 문 앞에서 늦어져. 이제 이 무게까지 데리고 뛰어."
      ],
      carry_line: "CH01 철수 회수 · 잔존 물자 확보 / 늦어진 철수의 빚",
      choice: { label: "보급을 짊어지고 수로로 내려간다", preview: "잔존 물자를 확보했다. 다음 수로에서는 무게와 늦어진 철수 시간을 함께 감당한다.", gain_label: "잔존 물자 확보", cost_label: "철수 지연", risk_label: "다음 관문 압박" }
    },
    EV_CH01_AGENCY_OUTCOME_CH01_EXTRACT_IMMEDIATE: {
      summary: "가방을 버린 덕에 철문은 통과했지만, 뒤편 금속음이 수로까지 따라왔다.",
      body: [
        "서지훈은 보급 상자를 놓고 몸부터 계단 틈으로 밀어 넣었다. 문은 닫혔고, 버린 물자가 바닥을 치는 소리가 한 번 더 울렸다.",
        "빈손이라 먼저 도착했다. 대신 소음 +1과 두고 온 보급이 다음 검문선 기록에 남는다."
      ],
      carry_line: "CH01 철수 회수 · 즉시 이탈 / 보급 포기 / 소음 +1",
      choice: { label: "빈손으로 수로 검문선까지 달린다", preview: "즉시 이탈에 성공했다. 보급을 두고 왔고 소음 +1이 다음 장에 이월된다.", gain_label: "즉시 이탈", cost_label: "보급 포기", risk_label: "소음 +1" }
    }
  },
  CH02: {
    EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_SORT: {
      summary: "물자를 분류하는 사이 수위 표식 한 칸이 더 잠겼다. 가방은 채웠지만 탈출 순서는 늦어졌다.",
      body: [
        "윤해인이 젖은 포대를 용도별로 묶는 동안 검은 물이 발목 위로 올라왔다. 챙긴 물자는 다음 정전에서 버틸 몫이 된다.",
        "배수문이 다시 울리기 전에 움직여야 한다. 보급을 얻은 대신 늦어진 철수 시간이 뒤에서 밀려온다."
      ],
      carry_line: "CH02 철수 회수 · 수몰시장 보급 묶음 확보 / 늦어진 탈출 순서",
      choice: { label: "분류한 보급을 들고 배수문을 넘는다", preview: "수몰시장 보급 묶음을 확보했다. 늘어난 짐과 늦어진 순서를 안고 유리정원으로 간다.", gain_label: "보급 묶음 확보", cost_label: "철수 순서 지연", risk_label: "수위 상승 전 이동" }
    },
    EV_CH02_EXTRACTION_PREP_OUTCOME_CH02_EXTRACT_RUN: {
      summary: "분류를 포기하고 구조 신호를 따라 뛰었다. 물자는 남았고 금속 발판의 소음 +1이 항로에 찍혔다.",
      body: [
        "서지훈이 마지막 포대를 놓는 순간 구조 신호가 한 번 더 끊겼다. 그는 빈 통로를 골라 사람 쪽으로 달렸다.",
        "보급 대신 시간을 택했다. 발판에서 튄 소음 +1이 유리정원 반사판까지 따라온다."
      ],
      carry_line: "CH02 철수 회수 · 구조 신호 우선 / 보급 포기 / 소음 +1",
      choice: { label: "구조 신호를 따라 빈손으로 이탈한다", preview: "보급을 포기하고 구조 신호를 우선했다. 소음 +1을 안고 유리정원에 도착한다.", gain_label: "구조 신호 우선", cost_label: "보급 포기", risk_label: "소음 +1" }
    }
  },
  CH03: {
    EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_SMOKE: {
      summary: "연막이 반사판의 시야를 끊으며 소음 수치가 1 내려갔다. 출구는 열렸지만 방향 표식도 함께 흐려졌다.",
      body: [
        "안보경이 연막통을 굴리자 추적 신호가 회색 벽 속에서 한 박자 늦어졌다. 서지훈은 그 틈으로 엘리베이터 문을 통과했다.",
        "소음 -1이 기록된다. 낮아진 흔적만큼 CH04에서 의료 상자와 생존자 명단을 고를 시간이 생긴다."
      ],
      carry_line: "CH03 철수 회수 · 연막 이탈 / 소음 -1 / 냉장 상자 접근 여유",
      choice: { label: "연막 뒤로 냉장창고 통로에 진입한다", preview: "연막 이탈로 소음 -1을 확보했다. 흐려진 표식을 다시 읽으며 CH04 배분선으로 이동한다.", gain_label: "소음 -1", cost_label: "방향 표식 흐림", risk_label: "다음 배분 판단 지연" }
    },
    EV_CH03_EXTRACTION_PRESSURE_OUTCOME_CH03_EXTRACT_PUSH: {
      summary: "정면으로 문을 밀어 출구를 열었다. 짧아진 탈출 시간 대신 부상 +4가 팔과 어깨에 남았다.",
      body: [
        "서지훈은 멈춘 문 사이에 어깨를 넣고 끝까지 밀었다. 금속이 열리는 동안 팔의 감각이 먼저 끊겼다.",
        "부상 +4가 기록된다. CH04에서 명단 카트와 의료 상자를 동시에 붙들 수 있는 여유가 줄어든다."
      ],
      carry_line: "CH03 철수 회수 · 정면 압박 / 부상 +4 / CH04 운반 여유 감소",
      choice: { label: "부상한 팔을 고정하고 냉장창고로 간다", preview: "정면 압박으로 즉시 이탈했다. 부상 +4를 안고 CH04의 의료 상자와 생존자 배분에 들어간다.", gain_label: "즉시 이탈", cost_label: "부상 +4", risk_label: "운반 여유 감소" }
    }
  }
};

const plans = [
  ["CH01", "private/content/data/chapters/ch01.json", "3aad281e4947ccbc0b19b997940b3e9c6bb528a01dbb8a063b51d2b182f949e3"],
  ["CH02", "private/content/data/chapters/ch02.json", "7f4d8f11393f15602459b5148a4fe99455c25fa2023e7c6f6c8b97bb25b399a9"],
  ["CH03", "private/content/data/chapters/ch03.json", "d6a8705089504784d0db14e9bf68d7470032b35c6889b57229822172de774eab"]
];

const prepared = plans.map(([chapterId, relativePath, expectedSha]) => {
  const absolutePath = path.join(root, ...relativePath.split("/"));
  const beforeBytes = fs.readFileSync(absolutePath);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== expectedSha) throw new Error(`${relativePath}: frozen SHA drift ${beforeSha256}`);
  const source = beforeBytes.toString("utf8");
  const data = JSON.parse(source);
  if (`${JSON.stringify(data, null, 2)}\n` !== source) throw new Error(`${relativePath}: noncanonical JSON`);
  const identity = freezeIdentity(data);
  for (const [eventId, copy] of Object.entries(rewrites[chapterId])) {
    const event = data.events.find((row) => row.event_id === eventId);
    if (!event || event.choices.length !== 1) throw new Error(`${eventId}: expected one continuation choice`);
    event.text.summary = copy.summary;
    event.text.body = copy.body;
    event.text.carry_line = copy.carry_line;
    Object.assign(event.choices[0], copy.choice);
  }
  if (freezeIdentity(data) !== identity) throw new Error(`${relativePath}: event or choice identity drift`);
  const afterBytes = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, "utf8");
  return { chapterId, relativePath, absolutePath, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});
if (apply) for (const item of prepared) fs.writeFileSync(item.absolutePath, item.afterBytes);
console.log(JSON.stringify({
  schema: "donggrol.apr029.p1_extraction_outcome_copy.v3",
  mode: apply ? "apply" : "check",
  applied: apply,
  rewritten_outcomes: 6,
  synthetic_chapter_number_copy: 0,
  event_choice_identity_preserved: true,
  targets: prepared.map((item) => ({ path: item.relativePath, before_bytes: item.beforeBytes.byteLength, before_sha256: item.beforeSha256, after_bytes: item.afterBytes.byteLength, after_sha256: item.afterSha256 }))
}, null, 2));
