import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

throw new Error("retired_fail_closed:requirement_61_forbids_template_or_synonym_substitution;use_manual_scene_specific_editorial");

const ROOT = process.cwd();
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-p1-step13-editorial");
if (APPLY) throw new Error("automatic_synonym_substitution_forbidden:requirement_61_scene_specific_human_editorial_only");
const CHAPTER_PATHS = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const EXPECTED = {
  "private/content/data/chapters/ch01.json": "843921902d6815dd5ed650f62f8edcabbd041fbb1f80252264ca1dcfbc5b6e9f",
  "private/content/data/chapters/ch02.json": "c8c26d8396c6e9fb157a7631efb4fbce3dcbd035a7f38627922802440d1ec07a",
  "private/content/data/chapters/ch03.json": "9aa4990f1803f54fe8b7228f06367f6c31d6dd170e1ffdfc1009877c3513fe03",
  "private/content/data/chapters/ch04.json": "7f6acf9958c2cc3b395f91e24774e28349191ba9216d1a6d21290e199898ac73",
  "private/content/data/chapters/ch05.json": "8107835fb4c1de67358573626342762915fbcd04c6f451791ce2a9d714859809",
};
const RECOVERY = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-01\p1-9500-step13-editorial\20260901T141500KST-step13`;
const PROJECTION_PATH = "docs/ops/PART1_TTS_TEXT_PROJECTION_STEP13_V1.json";
const REPORT_PATH = "docs/ops/PART1_STEP13_EDITORIAL_REPORT.json";

const settings = {
  CH01: { place: "폐방송동", tail: "꺼진 스피커 아래로 젖은 전선 냄새가 남았다" },
  CH02: { place: "수몰시장", tail: "검은 물이 천막 기둥을 한 번 더 흔들었다" },
  CH03: { place: "유리정원", tail: "깨진 유리벽이 뒤늦게 얼굴을 돌려보냈다" },
  CH04: { place: "물류벨트", tail: "멈춘 컨베이어 아래에서 금속음이 짧게 울렸다" },
  CH05: { place: "미러센터", tail: "냉각음 사이로 서버랙의 흰 불빛이 떨렸다" },
};

const sha = (value) => createHash("sha256").update(value).digest("hex");
const read = (relative) => readFileSync(resolve(ROOT, relative));
const readJson = (relative) => JSON.parse(read(relative).toString("utf8").replace(/^\uFEFF/u, ""));
const stable = (value) => {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  return value;
};
const digestIndex = (value, modulo) => Number.parseInt(sha(value).slice(0, 8), 16) % modulo;

function hasBatchim(value) {
  const chars = [...String(value ?? "")].filter((char) => /[가-힣]/u.test(char));
  const last = chars.at(-1);
  if (!last) return false;
  return (last.charCodeAt(0) - 0xac00) % 28 !== 0;
}

const topic = (value) => `${value}${hasBatchim(value) ? "은" : "는"}`;
const object = (value) => `${value}${hasBatchim(value) ? "을" : "를"}`;
const subject = (value) => `${value}${hasBatchim(value) ? "이" : "가"}`;
const copula = (value) => `${value}${hasBatchim(value) ? "이었다" : "였다"}`;

function sceneName(event, chapterId) {
  const title = String(event.title ?? "").replace(/\s*결과$/u, "").trim();
  return title && !/^(잿빛 개장|검은 수로|유리정원|상자들의 도시|미러센터)$/u.test(title)
    ? title
    : settings[chapterId].place;
}

function variants(kind, data) {
  const { scene, gain, cost, risk, tail } = data;
  const sceneSlot = `${scene} 구간`;
  if (kind === "gain") return [
    `${object(sceneSlot)} 지나며 ${object(gain)} 놓치지 않았다.`,
    `${sceneSlot} 뒤로 물러설 때 손에 남은 건 ${copula(gain)}.`,
    `${object(gain)} 챙긴 뒤에야 ${sceneSlot}의 다음 문이 열렸다.`,
    `${object(gain)} 확보했다. ${tail}.`,
  ];
  if (kind === "costRisk") return [
    `대가로 ${topic(cost)} 남았다. ${topic(risk)} 아직 끝나지 않았다.`,
    `${object(cost)} 감수했다. ${topic(risk)} 다음 구역까지 따라왔다.`,
    `${object(sceneSlot)} 벗어났지만 ${topic(cost)} 피하지 못했다. ${topic(risk)} 그대로였다.`,
    `${topic(cost)} 치러야 했다. 뒤에는 ${subject(risk)} 남았다.`,
  ];
  if (kind === "gainCost") return [
    `${object(gain)} 건졌지만 ${object(cost)} 내줬다.`,
    `${topic(gain)} 남았고, 그 대가로 ${object(cost)} 감수했다.`,
    `${sceneSlot}에서 ${object(gain)} 챙기는 동안 ${topic(cost)} 피하지 못했다.`,
    `${object(gain)} 붙잡았다. 대신 ${topic(cost)} 고스란히 남았다.`,
  ];
  if (kind === "gainOnly") return variants("gain", data);
  if (kind === "carryGain") return [
    `${object(gain)} 손에 쥔 채 ${object(sceneSlot)} 빠져나왔다.`,
    `${object(sceneSlot)} 떠날 때까지 ${object(gain)} 놓지 않았다.`,
    `${topic(gain)} 다음 구역으로 가져갈 몫이 됐다.`,
    `${object(sceneSlot)} 등지고 ${object(gain)} 챙겼다. ${tail}.`,
  ];
  return [];
}

function rewriteLine(line, event, chapterId, pointer) {
  const text = String(line ?? "").trim();
  const scene = sceneName(event, chapterId);
  const tail = settings[chapterId].tail;
  let match;
  let kind = null;
  let gain = null;
  let cost = null;
  let risk = null;

  if ((match = /^이번 선택으로 (.+?)(?:을|를) 얻었다\.$/u.exec(text))) {
    kind = "gain"; gain = match[1];
  } else if ((match = /^얻은 것은 (.+?)(?:이고|고), 치른 것은 (.+?)(?:이다|다)\.$/u.exec(text))) {
    kind = "gainCost"; gain = match[1]; cost = match[2];
  } else if ((match = /^치른 값은 (.+?)(?:이다|다)\. 남은 위험은 (.+?)(?:이다|다)\.$/u.exec(text))) {
    kind = "costRisk"; cost = match[1]; risk = match[2];
  } else if ((match = /^(.+?)(?:을|를) 가져가는 값으로 (.+?)(?:을|를) 치렀다\.$/u.exec(text))) {
    kind = "gainCost"; gain = match[1]; cost = match[2];
  } else if ((match = /^(.+?)(?:을|를) 챙기고 자리를 떴다\.$/u.exec(text))) {
    kind = "carryGain"; gain = match[1];
  } else if ((match = /^(?:확보한|손에 남은) 것은 (.+?)(?:이다|다)\.$/u.exec(text))) {
    kind = "gainOnly"; gain = match[1];
  } else if ((match = /^(.+?)(?:을|를) 값으로 치렀다\. 뒤에는 (.+?)(?:이|가) 남는다\.$/u.exec(text))) {
    kind = "costRisk"; cost = match[1]; risk = match[2];
  }

  if (!kind) return null;
  const options = variants(kind, { scene, gain, cost, risk, tail });
  return options[digestIndex(`${chapterId}/${event.event_id}/${pointer}/${text}`, options.length)];
}

function trimOverlongSummary(value) {
  const text = String(value ?? "").trim();
  if (text.length <= 100) return null;
  const sentences = text.split(/(?<=[.!?。])\s+/u).filter(Boolean);
  if (sentences.length < 2) return null;
  const next = sentences.slice(0, 2).join(" ");
  return next.length <= 100 ? next : sentences[0];
}

function polishChapter(chapter) {
  const changes = [];
  for (const event of chapter.events ?? []) {
    const refs = [];
    if (typeof event.text?.summary === "string") refs.push(["text.summary", () => event.text.summary, (v) => { event.text.summary = v; }]);
    for (const [index] of (event.text?.body ?? []).entries()) refs.push([`text.body[${index}]`, () => event.text.body[index], (v) => { event.text.body[index] = v; }]);
    if (typeof event.text?.carry_line === "string") refs.push(["text.carry_line", () => event.text.carry_line, (v) => { event.text.carry_line = v; }]);
    for (const [blockIndex, block] of (event.text?.scene_blocks ?? []).entries()) {
      for (const [lineIndex] of (block.lines ?? []).entries()) refs.push([`text.scene_blocks[${blockIndex}].lines[${lineIndex}]`, () => block.lines[lineIndex], (v) => { block.lines[lineIndex] = v; }]);
      if (typeof block.emphasis === "string") refs.push([`text.scene_blocks[${blockIndex}].emphasis`, () => block.emphasis, (v) => { block.emphasis = v; }]);
    }
    for (const [pointer, get, set] of refs) {
      const before = get();
      const replacement = rewriteLine(before, event, chapter.chapter_id, pointer)
        ?? (pointer === "text.summary" ? trimOverlongSummary(before) : null);
      if (replacement && replacement !== before) {
        set(replacement);
        changes.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, pointer, before, after: replacement });
      }
    }
  }
  return changes;
}

function speakableText(event) {
  const normalize = (value) => String(value ?? "").replace(/\s+/gu, " ").trim();
  const lines = [];
  for (const block of event.text?.scene_blocks ?? []) {
    for (const line of block.lines ?? []) if (normalize(line)) lines.push(normalize(line));
    if (normalize(block.emphasis)) lines.push(normalize(block.emphasis));
  }
  for (const line of event.text?.body ?? []) if (normalize(line)) lines.push(normalize(line));
  if (lines.length === 0) {
    const fallback = normalize(event.text?.summary ?? event.title);
    if (fallback) lines.push(fallback);
  }
  return lines.join(" ");
}

for (const relative of CHAPTER_PATHS) {
  const actual = sha(read(relative));
  if (actual !== EXPECTED[relative]) throw new Error(`preimage_drift:${relative}:${actual}:${EXPECTED[relative]}`);
}
if (APPLY && !CONFIRM) throw new Error("missing_confirmation:--confirm-p1-step13-editorial");

const previewAuthority = readJson("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
const beforePreviewHashes = new Map(previewAuthority.choices.map((row) => [row.choice_id, row.accepted_preview_sha256]));
const chapters = CHAPTER_PATHS.map((relative) => ({ relative, chapter: readJson(relative) }));
const beforeIds = chapters.flatMap(({ chapter }) => (chapter.events ?? []).map((event) => event.event_id));
const beforeOrderSha = sha(JSON.stringify(beforeIds));
const changes = chapters.flatMap(({ chapter }) => polishChapter(chapter));

const currentChoices = new Map(chapters.flatMap(({ chapter }) => (chapter.events ?? []).flatMap((event) => (event.choices ?? []).map((choice) => [choice.choice_id, choice]))));
for (const [choiceId, expected] of beforePreviewHashes) {
  const choice = currentChoices.get(choiceId);
  if (!choice || sha(String(choice.preview ?? "")) !== expected) throw new Error(`protected_preview_drift:${choiceId}`);
}
const outcomes = chapters.flatMap(({ chapter }) => (chapter.events ?? []).filter((event) => event.event_type === "outcome"));
if (outcomes.length !== 211 || outcomes.some((event) => (event.choices ?? []).some((choice) => String(choice.preview ?? "") !== "" || (choice.effects ?? []).length !== 0))) {
  throw new Error("outcome_preview_or_effect_contract_drift");
}
const afterIds = chapters.flatMap(({ chapter }) => (chapter.events ?? []).map((event) => event.event_id));
if (sha(JSON.stringify(afterIds)) !== beforeOrderSha) throw new Error("event_id_order_drift");

const entries = chapters.flatMap(({ chapter }) => (chapter.events ?? []).map((event) => {
  const text = speakableText(event);
  return { chapter_id: chapter.chapter_id, event_id: event.event_id, event_type: event.event_type, title: event.title, chars: text.length, sha256: sha(text), text };
}).filter((row) => row.text));
const combined = entries.map((entry) => `${entry.chapter_id}/${entry.event_id}:${entry.sha256}`).join("\n");
const sourceRows = chapters.map(({ relative, chapter }) => {
  const bytes = Buffer.from(`${JSON.stringify(chapter, null, 2)}\n`, "utf8");
  return { path: relative, bytes: bytes.length, sha256: sha(bytes) };
});
const projection = {
  schema: "donggrol.part1.tts_text_projection.step13.v1",
  version: "step13-v1",
  historical_lock: { path: "docs/ops/PART1_TTS_TEXT_LOCK.json", content_sha256: "8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6", overwritten: false },
  approved_audio_regenerated: false,
  source_rows: sourceRows,
  event_count: entries.length,
  total_chars: entries.reduce((sum, entry) => sum + entry.chars, 0),
  content_sha256: sha(combined),
  entries,
};
const report = {
  schema: "donggrol.part1.step13_editorial_apply.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  recovery_authority: RECOVERY,
  changes: changes.length,
  chapter_change_counts: Object.fromEntries(chapters.map(({ chapter }) => [chapter.chapter_id, changes.filter((row) => row.chapter_id === chapter.chapter_id).length])),
  protected_authored_previews: beforePreviewHashes.size,
  empty_outcome_previews: outcomes.length,
  event_id_order_sha256: beforeOrderSha,
  historical_tts_lock_overwritten: false,
  audio_regenerated: false,
  projection_content_sha256: projection.content_sha256,
  source_rows: sourceRows,
  changed_rows: changes,
};

if (APPLY) {
  for (const { relative, chapter } of chapters) writeFileSync(resolve(ROOT, relative), `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
  writeFileSync(resolve(ROOT, PROJECTION_PATH), `${JSON.stringify(projection, null, 2)}\n`, "utf8");
  writeFileSync(resolve(ROOT, REPORT_PATH), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({ ...report, changed_rows: undefined, samples: changes.slice(0, 24) }, null, 2));
