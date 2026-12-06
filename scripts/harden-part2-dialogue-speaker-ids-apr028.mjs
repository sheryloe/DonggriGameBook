import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const write = process.argv.includes("--write");
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;

const contracts = [
  {
    file: "private/content/data/chapters/ch06.json",
    speaker_id: "npc_do_jaeyoon",
    speaker_label: "도재윤",
    block_ids: ["b_e4rulc", "b_swkehj", "b_34hy2e", "b_lgkflt", "b_brmspr", "b_d6ibdw", "b_x539b3", "b_6n5pew"]
  },
  {
    file: "private/content/data/chapters/ch08.json",
    speaker_id: "npc_han_somyeong",
    speaker_label: "한소명",
    block_ids: ["b_30vsma", "b_d5yiq5", "b_exf71y", "b_03fn64", "b_qi1u3m", "b_aikehu", "b_tiy8z4"]
  },
  {
    file: "private/content/data/chapters/ch10.json",
    speaker_id: "npc_seo_jinseo",
    speaker_label: "서진서",
    block_ids: [
      "ev_ch10_route_d1", "ev_ch10_route_official_d1", "ev_ch10_route_broker_d1", "ev_ch10_route_witness_d1",
      "b_983tt5", "b_l0w63b", "b_11ba13", "ev_ch10_action_a_d1", "ev_ch10_action_b_d1", "b_i2iv8f",
      "b_sltq46", "ev_ch10_boss_d1"
    ]
  }
];

function walk(value, visit) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
    return;
  }
  if (!value || typeof value !== "object") return;
  visit(value);
  for (const child of Object.values(value)) walk(child, visit);
}

function runContract(contract, mutation = null) {
  const filePath = path.join(root, contract.file);
  const source = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, "");
  const chapter = JSON.parse(source);
  const byId = new Map();
  walk(chapter, (value) => {
    if (typeof value.block_id === "string") {
      if (byId.has(value.block_id)) throw new Error(`duplicate block_id ${value.block_id} in ${contract.file}`);
      byId.set(value.block_id, value);
    }
  });

  const touched = [];
  for (const blockId of contract.block_ids) {
    const block = byId.get(blockId);
    if (!block) throw new Error(`missing approved block ${blockId} in ${contract.file}`);
    if (block.kind !== "dialogue" || block.speaker_label !== contract.speaker_label) {
      throw new Error(`speaker label/kind drift for ${blockId}`);
    }
    if (block.speaker_id !== "" && block.speaker_id !== contract.speaker_id) {
      throw new Error(`refusing non-empty conflicting speaker for ${blockId}: ${block.speaker_id}`);
    }
    block.speaker_id = contract.speaker_id;
    touched.push(blockId);
  }

  if (mutation === "--self-test-wrong-label") byId.get(contract.block_ids[0]).speaker_label = "오류 화자";
  if (mutation === "--self-test-unknown-speaker") byId.get(contract.block_ids[0]).speaker_id = "npc_unknown";
  if (mutation === "--self-test-missing-block") touched.pop();

  const errors = [];
  for (const blockId of contract.block_ids) {
    const block = byId.get(blockId);
    if (!block || block.kind !== "dialogue") errors.push(`${blockId}:missing-dialogue`);
    else if (block.speaker_label !== contract.speaker_label) errors.push(`${blockId}:label-drift`);
    else if (block.speaker_id !== contract.speaker_id) errors.push(`${blockId}:speaker-drift`);
  }
  if (touched.length !== contract.block_ids.length) errors.push(`${contract.file}:count-drift`);
  return { filePath, chapter, touched, errors };
}

const results = contracts.map((contract, index) => runContract(contract, index === 0 ? selfTest : null));
const errors = results.flatMap((result) => result.errors);

if (selfTest) {
  if (errors.length === 0) throw new Error(`${selfTest} escaped validation`);
  console.log(`[part2-speakers] negative mutation detected: ${selfTest} -> ${errors.join("; ")}`);
  process.exit(0);
}

if (errors.length > 0) throw new Error(errors.join("\n"));
if (write) {
  for (const result of results) fs.writeFileSync(result.filePath, `${JSON.stringify(result.chapter, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.apr028.part2_dialogue_speaker_hardener.v1",
  write,
  files: results.map((result) => path.relative(root, result.filePath).replaceAll(path.sep, "/")),
  approved_block_count: results.reduce((sum, result) => sum + result.touched.length, 0),
  speakers: contracts.map(({ speaker_id, speaker_label, block_ids }) => ({ speaker_id, speaker_label, block_count: block_ids.length }))
}, null, 2));
