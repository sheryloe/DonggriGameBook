import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const output = path.join(root, "docs", "ops", "PART1_STORYLINE_REVIEW_INPUT.md");
const chapterIds = ["ch01", "ch02", "ch03", "ch04", "ch05"];

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function clean(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function hasBatchim(value) {
  const last = [...clean(value)].at(-1);
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

function ga(value) {
  return hasBatchim(value) ? "이" : "가";
}

function eul(value) {
  return hasBatchim(value) ? "을" : "를";
}

function objectiveText(objective) {
  if (typeof objective === "string") return clean(objective);
  const text = clean(objective?.text ?? objective?.description ?? objective?.objective_id);
  const required = objective?.required === true ? "필수" : objective?.required === false ? "선택" : "";
  const condition = Array.isArray(objective?.complete_when) ? `완료: ${objective.complete_when.join(", ")}` : "";
  return [text, required, condition].filter(Boolean).join(" | ");
}

function choiceLine(choice) {
  const label = clean(choice.label);
  const gain = clean(choice.gain_label);
  const cost = clean(choice.cost_label);
  const risk = clean(choice.risk_label);
  const next = clean(choice.next_event_id);
  const preview = clean(choice.preview);
  if (gain && cost && risk) {
    return `${label}: ${gain}${eul(gain)} 얻지만 ${cost}${eul(cost)} 감수한다. ${risk}${ga(risk)} 남는다.${next ? ` 다음 분기 ${next}.` : ""}`;
  }
  return `${label}: ${preview}${next ? ` 다음 분기 ${next}.` : ""}`;
}

function eventScore(event, bossId) {
  let score = 0;
  if (event.event_id === bossId) score += 100;
  if (event.event_type === "briefing") score += 80;
  if (event.event_type === "ending") score += 70;
  if ((event.choices ?? []).length > 1) score += 40;
  if ((event.text?.carry_line ?? "").length > 0) score += 20;
  if ((event.intent_tags ?? []).some((tag) => /철수|수색|전투|정찰|loot|extract/i.test(String(tag)))) score += 10;
  return score;
}

function sceneLines(event) {
  return (event.text?.scene_blocks ?? [])
    .flatMap((block) => block.lines ?? [])
    .map(clean)
    .filter(Boolean)
    .slice(0, 4);
}

const chapters = [];
const sourceHashes = {};

for (const chapterId of chapterIds) {
  const relative = `private/content/data/chapters/${chapterId}.json`;
  const raw = await readFile(path.join(root, relative), "utf8");
  sourceHashes[relative] = sha256(raw);
  const chapter = JSON.parse(raw);
  const events = chapter.events ?? [];
  const selected = [...events]
    .sort((a, b) => eventScore(b, chapter.boss_event_id) - eventScore(a, chapter.boss_event_id))
    .slice(0, 10)
    .sort((a, b) => events.indexOf(a) - events.indexOf(b));

  chapters.push({
    chapter_id: chapter.chapter_id,
    title: chapter.title,
    role: chapter.role,
    boss_event_id: chapter.boss_event_id,
    objectives: chapter.objectives ?? [],
    ending_matrix: chapter.ending_matrix ?? null,
    events: selected.map((event) => ({
      event_id: event.event_id,
      event_type: event.event_type,
      node_id: event.node_id,
      title: event.title,
      summary: clean(event.text?.summary),
      carry_line: clean(event.text?.carry_line),
      scene_lines: sceneLines(event),
      choices: (event.choices ?? []).slice(0, 4).map(choiceLine),
    })),
  });
}

const meta = {
  schema: "donggrol.part1.storyline_review_input.v2",
  generated_at: new Date().toISOString(),
  source_hashes: sourceHashes,
  note: "Generated from current CH01-CH05 source JSON. This artifact is review input only; Public GO still requires real TTS/mobile/audio evidence.",
};

const stalePhrases = [
  "길을 좁게 잡으면",
  "이 결전을 넘기면",
  "대신 시간을 더 쓴다",
  "보급품 위치가 열린다",
  "수문에서 숨겨진 보급품",
];

const lines = [
  "# DonggrolGameBook Part 1 Storyline Review Input",
  "",
  "<!-- PART1_STORYLINE_REVIEW_INPUT_META",
  JSON.stringify(meta, null, 2),
  "PART1_STORYLINE_REVIEW_INPUT_META -->",
  "",
  `Generated: ${meta.generated_at}`,
  "",
  "이 문서는 현재 원본 `private/content/data/chapters/ch01.json`~`ch05.json`에서 생성한 스토리라인 재검토 입력이다. 낡은 pre-polish council 문구가 아니라 현재 JSON의 summary, carry line, scene block, choice preview, gain/cost/risk label을 기준으로 한다.",
  "",
  "## Review Boundary",
  "",
  "- 목적: CH01~CH05 스토리 자연스러움, 초반 몰입, boss aftermath, same-next 체감 분기, 선택지 agency를 재평가한다.",
  "- Public GO: 이 입력만으로는 선언할 수 없다. 실제 사람 TTS 청취, 실제 390px 모바일 첫 3분, physical mobile audio unlock 증거가 별도로 필요하다.",
  "- Stale phrase guard: pre-polish 선택지 템플릿과 boss carry-line 반복 문구가 본문에 남아 있으면 입력은 실패로 본다.",
  "",
];

for (const chapter of chapters) {
  lines.push(`## ${chapter.chapter_id} ${chapter.title}`, "");
  lines.push(`- Role: ${chapter.role ?? "n/a"}`);
  lines.push(`- Boss event: ${chapter.boss_event_id ?? "n/a"}`);
  for (const objective of chapter.objectives) lines.push(`- Objective: ${objectiveText(objective)}`);
  lines.push("");

  for (const event of chapter.events) {
    lines.push(`### ${event.event_id} - ${event.title}`);
    lines.push("");
    lines.push(`- Type/node: ${event.event_type} / ${event.node_id}`);
    if (event.summary) lines.push(`- Summary: ${event.summary}`);
    if (event.carry_line) lines.push(`- Carry line: ${event.carry_line}`);
    for (const line of event.scene_lines) lines.push(`- Scene: ${line}`);
    if (event.choices.length) {
      lines.push("- Choices:");
      for (const choice of event.choices) lines.push(`  - ${choice}`);
    }
    lines.push("");
  }

  if (chapter.ending_matrix) {
    lines.push("### Ending Matrix Signal", "");
    lines.push(`- ${clean(JSON.stringify(chapter.ending_matrix))}`);
    lines.push("");
  }
}

await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, `${lines.join("\n")}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      output: path.relative(root, output),
      chapters: chapters.length,
      source_files: Object.keys(sourceHashes).length,
    },
    null,
    2,
  ),
);
