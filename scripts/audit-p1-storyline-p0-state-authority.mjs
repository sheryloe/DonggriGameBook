import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const chapterPath = (id) => path.join(ROOT, "private", "content", "data", "chapters", `${id}.json`);
const readChapter = (id) => JSON.parse(fs.readFileSync(chapterPath(id), "utf8"));
const clone = (value) => structuredClone(value);

function event(chapter, id) {
  const found = chapter.events.find((item) => item.event_id === id);
  if (!found) throw new Error(`missing event: ${id}`);
  return found;
}

function choice(chapter, id) {
  for (const item of chapter.events) {
    const found = (item.choices ?? []).find((candidate) => candidate.choice_id === id);
    if (found) return found;
  }
  throw new Error(`missing choice: ${id}`);
}

function hasEffect(item, op, target, value) {
  return (item.effects ?? []).some((effect) =>
    effect.op === op && effect.target === target && (value === undefined || effect.value === value));
}

function block(chapter, eventId, blockId) {
  const found = (event(chapter, eventId).text?.scene_blocks ?? [])
    .find((item) => item.block_id === blockId);
  if (!found) throw new Error(`missing block: ${eventId}/${blockId}`);
  return found;
}

function hasCondition(item, condition) {
  return (item.conditions ?? []).includes(condition);
}

function firstEventByNode(chapter) {
  return new Map((chapter.nodes ?? [])
    .map((node) => [node.node_id, (node.event_ids ?? [])[0]])
    .filter(([, eventId]) => Boolean(eventId)));
}

function flowTargets(item, nodeEntries) {
  if (!item) return [];
  const direct = [item.next_event_id, item.fail_event_id, item.setback_event_id];
  const nodeIds = [item.next_node_id];
  if (item.combat) {
    direct.push(item.combat.next_event_id, item.combat.fail_event_id, item.combat.setback_event_id);
    nodeIds.push(item.combat.next_node_id);
  }
  for (const candidate of item.choices ?? []) {
    direct.push(candidate.next_event_id, candidate.fail_event_id, candidate.setback_event_id);
    nodeIds.push(candidate.next_node_id);
  }
  return [...direct, ...nodeIds.map((nodeId) => nodeEntries.get(nodeId))].filter(Boolean);
}

function reachableEvents(chapter, startId) {
  const byId = new Map(chapter.events.map((item) => [item.event_id, item]));
  const nodeEntries = firstEventByNode(chapter);
  const queue = [startId];
  const visited = new Set();
  while (queue.length > 0) {
    const id = queue.shift();
    if (!id || visited.has(id)) continue;
    visited.add(id);
    const current = byId.get(id);
    if (!current) continue;
    const nextIds = flowTargets(current, nodeEntries);
    for (const nextId of nextIds) if (nextId && byId.has(nextId)) queue.push(nextId);
  }
  return [...visited].map((id) => byId.get(id)).filter(Boolean);
}

function audit(ch01, ch02, ch05) {
  const errors = [];
  const require = (condition, message) => { if (!condition) errors.push(message); };

  const rescue = choice(ch01, "ch01_writer_rescue");
  const leave = choice(ch01, "ch01_writer_leave");
  require(hasEffect(rescue, "set_flag", "flag:rescued_writer", true), "writer rescue producer missing");
  require(hasEffect(rescue, "clear_flag", "flag:left_writer"), "writer rescue does not clear left state");
  require(hasEffect(leave, "set_flag", "flag:left_writer", true), "writer left producer missing");
  require(hasEffect(leave, "clear_flag", "flag:rescued_writer"), "writer left does not clear rescued state");
  require(hasCondition(block(ch02, "EV_CH02_ENTRY", "EV_CH02_ENTRY_writer_rescued_receipt"), "flag:rescued_writer"), "rescued receipt is not conditional");
  require(hasCondition(block(ch02, "EV_CH02_ENTRY", "EV_CH02_ENTRY_writer_left_receipt"), "flag:left_writer"), "left receipt is not conditional");
  for (const item of ch02.events) {
    const eventRescued = hasCondition(item, "flag:rescued_writer");
    if (/강민재/.test((item.text?.body ?? []).join(" ")) && !eventRescued) {
      errors.push(`unconditional writer body: ${item.event_id}`);
    }
    for (const sceneBlock of item.text?.scene_blocks ?? []) {
      const projectsWriter = sceneBlock.speaker_id === "npc_kang_minjae"
        || /강민재/.test((sceneBlock.lines ?? []).join(" "));
      if (projectsWriter && !eventRescued && !hasCondition(sceneBlock, "flag:rescued_writer")
        && !hasCondition(sceneBlock, "flag:left_writer")) {
        errors.push(`unconditional writer scene block: ${item.event_id}/${sceneBlock.block_id}`);
      }
    }
  }

  const detain = choice(ch02, "ch02_ledger_take");
  const expel = choice(ch02, "ch02_ledger_skip");
  require(hasEffect(detain, "set_flag", "flag:baek_dohyeong_detained", true), "Baek detained producer missing");
  require(hasEffect(detain, "clear_flag", "flag:baek_dohyeong_expelled"), "Baek detained path does not clear expelled");
  require(hasEffect(expel, "set_flag", "flag:baek_dohyeong_expelled", true), "Baek expelled producer missing");
  require(hasEffect(expel, "clear_flag", "flag:baek_dohyeong_detained"), "Baek expelled path does not clear detained");
  const detainedReceipt = JSON.stringify(event(ch02, "EV_CH02_BLACKMARKET_LEDGER_OUTCOME_CH02_LEDGER_TAKE").text);
  const expelledReceipt = JSON.stringify(event(ch02, "EV_CH02_BLACKMARKET_LEDGER_OUTCOME_CH02_LEDGER_SKIP").text);
  require(/구금/.test(detainedReceipt) && /열쇠|권한/.test(detainedReceipt), "Baek detained visible receipt missing");
  require(/축출/.test(expelledReceipt) && /재진입|출입표/.test(expelledReceipt), "Baek expelled visible receipt missing");
  const pier = event(ch02, "EV_CH02_PIER_BARGAIN");
  require((pier.on_enter_effects ?? []).some((effect) => effect.op === "clear_flag" && effect.target === "flag:baek_dohyeong_detained"), "Baek fallback does not preserve XOR");
  require(hasCondition(block(ch02, "EV_CH02_PIER_BARGAIN", "EV_CH02_PIER_BARGAIN_baek_fallback_receipt"), "flag:baek_dohyeong_expelled"), "Baek fallback verdict is not player-visible");

  const wait = choice(ch05, "ch05_ara_wait");
  require(!hasEffect(wait, "set_flag", "flag:ch05_kim_ara_alive", true), "Kim Ara wait path auto-rescues");
  require(hasCondition(block(ch05, "EV_CH05_DATA_ACCESS", "EV_CH05_DATA_ACCESS_kim_reply"), "flag:ch05_kim_ara_alive"), "Kim Ara data reply leaks into lost path");
  require(hasCondition(block(ch05, "EV_CH05_DATA_ACCESS", "EV_CH05_DATA_ACCESS_kim_absence"), "!flag:ch05_kim_ara_alive"), "Kim Ara data absence receipt missing");
  require(hasCondition(block(ch05, "EV_CH05_EXTRACTION", "EV_CH05_EXTRACTION_kim_reaction"), "flag:ch05_kim_ara_alive"), "Kim Ara extraction reaction leaks into lost path");
  require(hasCondition(block(ch05, "EV_CH05_EXTRACTION", "EV_CH05_EXTRACTION_kim_close"), "flag:ch05_kim_ara_alive"), "Kim Ara extraction close leaks into lost path");
  require(hasCondition(block(ch05, "EV_CH05_EXTRACTION", "EV_CH05_EXTRACTION_kim_lost_receipt"), "!flag:ch05_kim_ara_alive"), "Kim Ara lost receipt missing");
  for (const item of reachableEvents(ch05, "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT")) {
    const eventAlive = hasCondition(item, "flag:ch05_kim_ara_alive");
    const eventLost = hasCondition(item, "!flag:ch05_kim_ara_alive");
    if (item.event_id !== "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT"
      && /김아라/.test((item.text?.body ?? []).join(" ")) && !eventAlive && !eventLost) {
      errors.push(`Kim Ara unconditional body after wait: ${item.event_id}`);
    }
    for (const sceneBlock of item.text?.scene_blocks ?? []) {
      const namesKim = /김아라/.test((sceneBlock.lines ?? []).join(" "));
      const kimSpeaks = sceneBlock.speaker_id === "npc_kim_ara";
      const blockAlive = hasCondition(sceneBlock, "flag:ch05_kim_ara_alive");
      const blockLost = hasCondition(sceneBlock, "!flag:ch05_kim_ara_alive");
      if (kimSpeaks && !eventAlive && !blockAlive) {
        errors.push(`Kim Ara unconditional speaker after wait: ${item.event_id}/${sceneBlock.block_id}`);
      } else if (namesKim && !eventAlive && !blockAlive && !eventLost && !blockLost) {
        errors.push(`Kim Ara unconditional scene action after wait: ${item.event_id}/${sceneBlock.block_id}`);
      }
    }
  }
  return errors;
}

const baseline = { ch01: readChapter("ch01"), ch02: readChapter("ch02"), ch05: readChapter("ch05") };

if (process.argv.includes("--self-test-negative")) {
  const fixtures = [
    ["writer-xor", (data) => { choice(data.ch01, "ch01_writer_rescue").effects = choice(data.ch01, "ch01_writer_rescue").effects.filter((effect) => effect.op !== "clear_flag"); }],
    ["writer-leak", (data) => { event(data.ch02, "EV_CH02_CHANNEL_CLEAR_OUTCOME_CH02_CHANNEL_CLEAR").text.body.push("강민재가 문을 연다."); }],
    ["writer-entry-body-leak", (data) => { event(data.ch02, "EV_CH02_ENTRY").text.body.push("강민재가 검문표를 건넨다."); }],
    ["writer-event-gate-removed", (data) => { event(data.ch02, "EV_CH02_ENTRY_OUTCOME_WRITER").conditions = []; }],
    ["baek-double-true", (data) => { choice(data.ch02, "ch02_ledger_take").effects = choice(data.ch02, "ch02_ledger_take").effects.filter((effect) => effect.target !== "flag:baek_dohyeong_expelled"); }],
    ["baek-hidden", (data) => { event(data.ch02, "EV_CH02_BLACKMARKET_LEDGER_OUTCOME_CH02_LEDGER_TAKE").text.body = ["판결했다."]; }],
    ["ara-auto-rescue", (data) => { choice(data.ch05, "ch05_ara_wait").effects.push({ op: "set_flag", target: "flag:ch05_kim_ara_alive", value: true }); }],
    ["ara-speaker-leak", (data) => { block(data.ch05, "EV_CH05_EXTRACTION", "EV_CH05_EXTRACTION_kim_reaction").conditions = []; }],
    ["ara-body-leak", (data) => { event(data.ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED").text.body.push("김아라가 송신한다."); }],
    ["ara-speakerless-scene-leak", (data) => { event(data.ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED").text.scene_blocks ??= []; event(data.ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED").text.scene_blocks.push({ block_id: "fixture_ara_action", kind: "narration", lines: ["김아라가 송신기를 켠다."] }); }],
    ["ara-next-node-leak", (data) => {
      const source = event(data.ch05, "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT");
      source.next_event_id = null;
      source.choices = [{ choice_id: "fixture_next_node", label: "다음 구역", conditions: [], effects: [], next_event_id: null, next_node_id: "FIXTURE-NODE" }];
      data.ch05.nodes.push({ node_id: "FIXTURE-NODE", event_ids: ["EV_FIXTURE_ARA_NODE_ENTRY"] });
      data.ch05.events.push({ event_id: "EV_FIXTURE_ARA_NODE_ENTRY", conditions: [], text: { body: ["김아라가 문을 연다."], scene_blocks: [] }, choices: [] });
    }]
  ];
  for (const [name, mutate] of fixtures) {
    const data = clone(baseline);
    mutate(data);
    if (audit(data.ch01, data.ch02, data.ch05).length === 0) throw new Error(`negative fixture escaped: ${name}`);
  }
  console.log(JSON.stringify({ status: "PASS", mode: "negative", fixtures: fixtures.map(([name]) => name) }, null, 2));
} else {
  const errors = audit(baseline.ch01, baseline.ch02, baseline.ch05);
  if (errors.length > 0) {
    console.error(JSON.stringify({ status: "FAIL", errors }, null, 2));
    process.exit(1);
  }
  console.log(JSON.stringify({ status: "PASS", mode: "positive", contracts: ["kim-ara-alive-lost", "minjae-rescued-left", "baek-detained-expelled"] }, null, 2));
}
