import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`${label}: expected exactly one source anchor`);
  }
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

function freezeIdentity(data) {
  return JSON.stringify({
    chapter_id: data.chapter_id,
    event_ids: data.events.map((event) => event.event_id),
    choice_ids: data.events.map((event) => ({
      event_id: event.event_id,
      choice_ids: (event.choices ?? []).map((choice) => choice.choice_id)
    }))
  });
}

const chapterPlans = [
  {
    path: "private/content/data/chapters/ch01.json",
    sha: "0a32a6304be0a005dafc6062d799b9186a6ed4caea02e8b5cd307f3229329d38",
    mutate(data) {
      const event = data.events.find((row) => row.event_id === "EV_CH01_EXTRACTION_PREP");
      const flags = {
        ch01_extract_salvage: "flag:ch01_extraction_salvage_first",
        ch01_extract_immediate: "flag:ch01_extraction_immediate"
      };
      for (const choice of event.choices) {
        const target = flags[choice.choice_id];
        if (!target) throw new Error(`CH01 unexpected extraction choice ${choice.choice_id}`);
        choice.effects.push({ op: "set_flag", target, value: true });
      }
    }
  },
  {
    path: "private/content/data/chapters/ch02.json",
    sha: "ed12e9d5cbfad4843b9e25f845339c50e2430b0966c717c5314a3e4a43f41a5a",
    mutate(data) {
      const entry = data.events.find((row) => row.event_id === "EV_CH02_ENTRY");
      entry.text.scene_blocks.push(
        {
          block_id: "EV_CH02_ENTRY_readback_ch01_salvage",
          kind: "system",
          lines: ["이전 선택 회수 · CH01: 철수 직전 챙긴 보급 상자가 수로 이동을 늦춘다. 대신 첫 보급 손실은 피했다."],
          conditions: ["flag:ch01_extraction_salvage_first"]
        },
        {
          block_id: "EV_CH02_ENTRY_readback_ch01_immediate",
          kind: "system",
          lines: ["이전 선택 회수 · CH01: 빈손으로 먼저 도착했지만, 뒤에 둔 보급 때문에 이번 수로에서 버릴 수 있는 여유가 줄었다."],
          conditions: ["flag:ch01_extraction_immediate"]
        }
      );
      const extraction = data.events.find((row) => row.event_id === "EV_CH02_EXTRACTION_PREP");
      const flags = {
        ch02_extract_sort: "flag:ch02_extraction_sorted",
        ch02_extract_run: "flag:ch02_extraction_rushed"
      };
      for (const choice of extraction.choices) {
        const target = flags[choice.choice_id];
        if (!target) throw new Error(`CH02 unexpected extraction choice ${choice.choice_id}`);
        choice.effects.push({ op: "set_flag", target, value: true });
      }
    }
  },
  {
    path: "private/content/data/chapters/ch03.json",
    sha: "b02e5136738ffad82368223848617f11fa8013da2a94bede9d32eac3e80cd0a9",
    mutate(data) {
      const entry = data.events.find((row) => row.event_id === "EV_CH03_ENTRY");
      entry.text.scene_blocks.push(
        {
          block_id: "EV_CH03_ENTRY_readback_ch02_sorted",
          kind: "system",
          lines: ["이전 선택 회수 · CH02: 분류해 온 물자는 손에 남았다. 이번 정전에서 버릴 수 있는 것은 줄었고, 들고 갈 무게는 늘었다."],
          conditions: ["flag:ch02_extraction_sorted"]
        },
        {
          block_id: "EV_CH03_ENTRY_readback_ch02_rushed",
          kind: "system",
          lines: ["이전 선택 회수 · CH02: 서두른 탈출의 소음 +1이 아직 기록에 남아 있다. 옥상 반사판이 그 흔적을 다시 주워 올린다."],
          conditions: ["flag:ch02_extraction_rushed"]
        }
      );
      const extraction = data.events.find((row) => row.event_id === "EV_CH03_EXTRACTION_PRESSURE");
      const flags = {
        ch03_extract_smoke: "flag:ch03_extraction_signal_masked",
        ch03_extract_push: "flag:ch03_extraction_body_forced"
      };
      for (const choice of extraction.choices) {
        const target = flags[choice.choice_id];
        if (!target) throw new Error(`CH03 unexpected extraction choice ${choice.choice_id}`);
        choice.effects.push({ op: "set_flag", target, value: true });
      }
    }
  },
  {
    path: "private/content/data/chapters/ch04.json",
    sha: "bc5d2ee455b40843be97800e96956b39e0e388706e208896e113e87507e69bc6",
    mutate(data) {
      const entry = data.events.find((row) => row.event_id === "EV_CH04_ENTRY");
      entry.text.scene_blocks.push(
        {
          block_id: "EV_CH04_ENTRY_readback_ch03_masked",
          kind: "system",
          lines: ["이전 선택 회수 · CH03: 연기로 신호를 숨긴 선택이 소음 -1을 남겼다. 낮아진 흔적만큼 누구를 먼저 보낼지 결정할 시간이 생겼다."],
          conditions: ["flag:ch03_extraction_signal_masked"]
        },
        {
          block_id: "EV_CH04_ENTRY_readback_ch03_forced",
          kind: "system",
          lines: ["이전 선택 회수 · CH03: 몸으로 밀어붙인 대가로 부상 +4가 남았다. 의료 상자와 생존자 명단을 같은 손으로 붙들 수 없다."],
          conditions: ["flag:ch03_extraction_body_forced"]
        }
      );
    }
  },
  {
    path: "private/content/data/chapters/ch05.json",
    sha: "9ce1d36780c4c40732c0bd9a18f09e30ecc8cbdf7a82b8748e14d50bed2f5277",
    mutate(data) {
      const entry = data.events.find((row) => row.event_id === "EV_CH05_ENTRY");
      entry.text.scene_blocks.push(
        {
          block_id: "EV_CH05_ENTRY_readback_ch04_medical",
          kind: "system",
          lines: ["이전 선택 회수 · CH04: 의료 상자를 먼저 보낸 기록이 판교 입구에 찍힌다. 예비선 +1, 경로 부담 +1, 한소명 신뢰 -1."],
          conditions: ["flag:ch04_medical_crates_first"]
        },
        {
          block_id: "EV_CH05_ENTRY_readback_ch04_survivors",
          kind: "system",
          lines: ["이전 선택 회수 · CH04: 생존자 명단을 먼저 보낸 기록이 판교 입구에 뜬다. 소음 +1, 연민 경로 +1, 예비선 -1, 한소명 신뢰 +1."],
          conditions: ["flag:ch04_survivors_first"]
        }
      );
    }
  }
];

const targets = chapterPlans.map((plan) => ({
  path: path.join(root, ...plan.path.split("/")),
  beforeSha256: plan.sha,
  transform(source) {
    const data = JSON.parse(source);
    const identity = freezeIdentity(data);
    const canonicalBefore = `${JSON.stringify(data, null, 2)}\n`;
    if (canonicalBefore !== source) throw new Error(`${plan.path}: source is not canonical two-space JSON`);
    plan.mutate(data);
    if (freezeIdentity(data) !== identity) throw new Error(`${plan.path}: event or choice ID/order drift`);
    return `${JSON.stringify(data, null, 2)}\n`;
  }
}));

targets.push(
  {
    path: path.join(root, "packages", "app-runtime", "src", "types", "game.ts"),
    beforeSha256: "64439aa62e57d42dde3f5645a23b1e3c6175159d5e0441228ddb3ef0693be69f",
    transform(source) {
      return replaceOnce(source, "  emphasis?: string;\n}", "  emphasis?: string;\n  conditions?: string[];\n}", "scene_block_conditions_type");
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    beforeSha256: "5b151dd13f3284976d312674d610fff407c5a2fe2cf15da9024063a5633a0850",
    transform(source) {
      let next = replaceOnce(
        source,
        `import { canSelectChoice } from "./engine/requirements";`,
        `import { canSelectChoice, evaluateCondition } from "./engine/requirements";`,
        "condition_import"
      );
      next = replaceOnce(
        next,
        `function getNarrativeBlocks(event: EventDefinition | null): EventSceneBlock[] {`,
        `function getNarrativeBlocks(event: EventDefinition | null, runtime?: RuntimeSnapshot): EventSceneBlock[] {`,
        "narrative_block_signature"
      );
      next = replaceOnce(
        next,
        `  const blocks = (event.text.scene_blocks ?? []).filter((block) => block.lines.length > 0);`,
        `  const blocks = (event.text.scene_blocks ?? []).filter(\n    (block) =>\n      block.lines.length > 0 &&\n      (block.conditions ?? []).every((condition) =>\n        runtime ? evaluateCondition(condition, runtime, [], \`scene-block:\${block.block_id}\`) : false\n      )\n  );`,
        "condition_filter"
      );
      next = replaceOnce(
        next,
        `function getPortraitRailItems(event: EventDefinition | null): Array<{ key: string; label: string; artKey?: string }> {`,
        `function getPortraitRailItems(event: EventDefinition | null, runtime?: RuntimeSnapshot): Array<{ key: string; label: string; artKey?: string }> {`,
        "portrait_signature"
      );
      next = replaceOnce(next, "  for (const block of getNarrativeBlocks(event)) {", "  for (const block of getNarrativeBlocks(event, runtime)) {", "portrait_filtered_blocks");
      next = replaceOnce(next, "  const currentNarrativeBlocks = getNarrativeBlocks(currentEvent);", "  const currentNarrativeBlocks = getNarrativeBlocks(currentEvent, runtime);", "current_blocks");
      next = replaceOnce(next, "  const portraitRailItems = getPortraitRailItems(currentEvent);", "  const portraitRailItems = getPortraitRailItems(currentEvent, runtime);", "current_portraits");
      return next;
    }
  }
);

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) throw new Error(`${target.path}: frozen SHA drift ${beforeSha256}`);
  const afterBytes = Buffer.from(target.transform(beforeBytes.toString("utf8")), "utf8");
  return { ...target, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);

console.log(JSON.stringify({
  schema: "donggrol.apr029.p1_consequence_readback.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  chapters: ["CH01", "CH02", "CH03", "CH04", "CH05"],
  authored_setters: 6,
  guarded_readbacks: 8,
  event_id_order_preserved: true,
  choice_id_order_preserved: true,
  targets: prepared.map((item) => ({
    path: path.relative(root, item.path).replaceAll(path.sep, "/"),
    before_bytes: item.beforeBytes.byteLength,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
