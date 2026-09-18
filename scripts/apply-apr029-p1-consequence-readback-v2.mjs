import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function freezeIdentity(data) {
  return JSON.stringify({
    chapter_id: data.chapter_id,
    event_ids: data.events.map((event) => event.event_id),
    choice_ids: data.events.map((event) => ({ event_id: event.event_id, choice_ids: (event.choices ?? []).map((choice) => choice.choice_id) }))
  });
}

function eventById(data, eventId) {
  const event = data.events.find((row) => row.event_id === eventId);
  if (!event) throw new Error(`${data.chapter_id}: missing ${eventId}`);
  return event;
}

function addChoiceFlag(data, eventId, choiceId, flag) {
  const choice = eventById(data, eventId).choices.find((row) => row.choice_id === choiceId);
  if (!choice) throw new Error(`${data.chapter_id}: missing ${choiceId}`);
  if (choice.effects.some((effect) => effect.target === flag)) throw new Error(`${choiceId}: flag already exists`);
  choice.effects.push({ op: "set_flag", target: flag, value: true });
}

function addEntryReadbacks(data, eventId, genericBody, genericConsequence, rows) {
  const event = eventById(data, eventId);
  if (!event.presentation.widget_overrides.includes("route_summary")) event.presentation.widget_overrides.push("route_summary");
  event.text.body.push(genericBody);
  const systemBlock = event.text.scene_blocks.find((block) => block.kind === "system");
  if (systemBlock) systemBlock.lines.push(genericConsequence);
  else event.text.scene_blocks.push({ block_id: `${eventId}_readback_notice`, kind: "system", lines: [genericConsequence] });
  for (const row of rows) {
    event.on_enter_effects.push(
      { op: "set_flag", target: row.readbackFlag, value: true, meta: { if: row.sourceFlag } },
      { op: "set_value", target: "widget_state.route_summary", value: row.summary, meta: { if: row.sourceFlag } }
    );
  }
}

const plans = [
  {
    path: "private/content/data/chapters/ch01.json",
    sha: "0a32a6304be0a005dafc6062d799b9186a6ed4caea02e8b5cd307f3229329d38",
    mutate(data) {
      addChoiceFlag(data, "EV_CH01_EXTRACTION_PREP", "ch01_extract_salvage", "flag:ch01_exit_salvage");
      addChoiceFlag(data, "EV_CH01_EXTRACTION_PREP", "ch01_extract_immediate", "flag:ch01_exit_immediate");
    }
  },
  {
    path: "private/content/data/chapters/ch02.json",
    sha: "ed12e9d5cbfad4843b9e25f845339c50e2430b0966c717c5314a3e4a43f41a5a",
    mutate(data) {
      addEntryReadbacks(
        data,
        "EV_CH02_ENTRY",
        "방송동의 마지막 철수 방식과 기록·증폭기가 노선 요약에서 이번 통행 근거로 함께 읽힌다.",
        "CH01 철수 영수증을 확인한 뒤에야 진입 전투와 첫 두 갈래 선택이 열린다.",
        [
          { sourceFlag: "flag:ch01_exit_salvage", readbackFlag: "flag:ch01_exit_readback_salvage", summary: "CH01 철수 회수 · 잔존 물자 확보 → 수로 진입 보급은 늘었지만 늦은 철수의 빚이 남음" },
          { sourceFlag: "flag:ch01_exit_immediate", readbackFlag: "flag:ch01_exit_readback_immediate", summary: "CH01 철수 회수 · 즉시 이탈 → 보급을 두고 왔고 소음 +1이 검문선에 기록됨" }
        ]
      );
      addChoiceFlag(data, "EV_CH02_EXTRACTION_PREP", "ch02_extract_sort", "flag:ch02_exit_supplies_sorted");
      addChoiceFlag(data, "EV_CH02_EXTRACTION_PREP", "ch02_extract_run", "flag:ch02_exit_signal_first");
    }
  },
  {
    path: "private/content/data/chapters/ch03.json",
    sha: "b02e5136738ffad82368223848617f11fa8013da2a94bede9d32eac3e80cd0a9",
    mutate(data) {
      addEntryReadbacks(
        data,
        "EV_CH03_ENTRY",
        "수로의 마지막 철수 방식이 노선 요약에 남고, 그 대가를 안은 채 어느 대피소 규칙을 먼저 인정할지 정한다.",
        "CH02 철수 영수증을 확인한 뒤 EV_CH03_BASEMENT_MEET의 첫 신뢰 선택이 열린다.",
        [
          { sourceFlag: "flag:ch02_exit_supplies_sorted", readbackFlag: "flag:ch02_exit_readback_supplies", summary: "CH02 철수 회수 · 수몰시장 보급 묶음 확보 → 유리정원 진입 가방에 물자가 남음" },
          { sourceFlag: "flag:ch02_exit_signal_first", readbackFlag: "flag:ch02_exit_readback_signal", summary: "CH02 철수 회수 · 구조 신호 우선 → 보급 대신 소음 +1을 안고 유리정원에 도착" }
        ]
      );
      addChoiceFlag(data, "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_smoke", "flag:ch03_exit_smoke");
      addChoiceFlag(data, "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_push", "flag:ch03_exit_push");
    }
  },
  {
    path: "private/content/data/chapters/ch04.json",
    sha: "bc5d2ee455b40843be97800e96956b39e0e388706e208896e113e87507e69bc6",
    mutate(data) {
      addEntryReadbacks(
        data,
        "EV_CH04_ENTRY",
        "유리정원 이탈 방식의 소음 -1 또는 부상 +4가 노선 요약에 남고 냉장 약품 운반 여유에 반영된다.",
        "CH03 철수 영수증을 확인한 뒤 EV_CH04_COLD_ALLOC의 첫 배분이 열린다.",
        [
          { sourceFlag: "flag:ch03_exit_smoke", readbackFlag: "flag:ch03_exit_readback_smoke", summary: "CH03 철수 회수 · 연막 이탈 → 진입 소음 -1, 냉장 상자 접근 여유 확보" },
          { sourceFlag: "flag:ch03_exit_push", readbackFlag: "flag:ch03_exit_readback_push", summary: "CH03 철수 회수 · 정면 압박 → 부상 +4, 명단 카트를 밀 수 있는 여유 감소" }
        ]
      );
    }
  },
  {
    path: "private/content/data/chapters/ch05.json",
    sha: "9ce1d36780c4c40732c0bd9a18f09e30ecc8cbdf7a82b8748e14d50bed2f5277",
    mutate(data) {
      addEntryReadbacks(
        data,
        "EV_CH05_ENTRY",
        "배지와 진입권뿐 아니라 의료 상자와 생존자 명단 중 먼저 보낸 것이 노선 요약에 함께 판독된다.",
        "CH04 대피 영수증을 확인한 뒤 진입 전투와 EV_CH05_LOBBY_MAPPING이 열린다.",
        [
          { sourceFlag: "flag:ch04_medical_crates_first", readbackFlag: "flag:ch04_exit_readback_medical", summary: "CH04 대피 회수 · 의료 상자 우선 → 회복 물자·예비 통로 확보 / 뒤칸 생존자와 한소명 신뢰의 빚" },
          { sourceFlag: "flag:ch04_survivors_first", readbackFlag: "flag:ch04_exit_readback_survivors", summary: "CH04 대피 회수 · 생존자 명단 우선 → 대피 인원·한소명 신뢰 확보 / 의료 상자 파손과 예비 통로 감소" }
        ]
      );
    }
  }
];

const prepared = plans.map((plan) => {
  const absolutePath = path.join(root, ...plan.path.split("/"));
  const beforeBytes = fs.readFileSync(absolutePath);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== plan.sha) throw new Error(`${plan.path}: frozen SHA drift ${beforeSha256}`);
  const source = beforeBytes.toString("utf8");
  const data = JSON.parse(source);
  const identity = freezeIdentity(data);
  if (`${JSON.stringify(data, null, 2)}\n` !== source) throw new Error(`${plan.path}: noncanonical JSON`);
  plan.mutate(data);
  if (freezeIdentity(data) !== identity) throw new Error(`${plan.path}: event or choice ID/order drift`);
  const afterBytes = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, "utf8");
  return { absolutePath, plan, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) for (const item of prepared) fs.writeFileSync(item.absolutePath, item.afterBytes);
console.log(JSON.stringify({
  schema: "donggrol.apr029.p1_consequence_readback.v2",
  mode: apply ? "apply" : "check",
  applied: apply,
  choice_flags_added: 6,
  guarded_widget_readbacks_added: 8,
  destination_stat_reapplication: 0,
  event_id_order_preserved: true,
  choice_id_order_preserved: true,
  targets: prepared.map((item) => ({ path: item.plan.path, before_bytes: item.beforeBytes.byteLength, before_sha256: item.beforeSha256, after_bytes: item.afterBytes.byteLength, after_sha256: item.afterSha256 }))
}, null, 2));
