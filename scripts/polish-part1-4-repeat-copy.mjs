import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");
const OUT_JSON = path.join(ROOT, "docs", "ops", "PART1_4_REPEAT_COPY_POLISH.json");
const OUT_MD = path.join(ROOT, "docs", "ops", "PART1_4_REPEAT_COPY_POLISH.md");

const COMMON_CONDITION_HINTS = new Set([
  "현재 루트와 상태가 맞아야 열린다.",
  "오염이 기준을 넘으면 안전하게 시도할 수 없다.",
  "부상이 누적되면 이 동작을 버티기 어렵다.",
  "앞선 장면에서 남긴 단서나 약속이 필요하다."
]);

const GENERIC_EMPHASIS = [
  "선택의 대가가 바로 보이는 장면",
  "선택의 대가가 이름 있는 얼굴로 남는 장면",
  "선택의 대가가 얼굴로 남는 장면",
  "선택의 대가가 얼굴로 드러나는 장면",
  "선택의 대가가 물건과 얼굴로 남는 장면",
  "선택의 대가가 구조보다 얼굴로 남는 장면"
];

const CHOICE_LABEL_REPLACEMENTS = new Map([
  ["다음 구간으로 밀고 간다", "확정한다"],
  ["다음 기록으로 넘긴다", "기록을 넘긴다"],
  ["판결을 집행한다", "판결을 집행한다"]
]);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function compactText(value, maxLength = 18) {
  const normalized = String(value ?? "")
    .replace(/\s+/gu, " ")
    .replace(/[“”"']/gu, "")
    .trim();
  const chars = [...normalized];
  return chars.length > maxLength ? `${chars.slice(0, maxLength).join("")}...` : normalized;
}

function hasFinalConsonant(value) {
  const hangulChars = [...String(value ?? "").trim()].filter((char) => /[가-힣]/u.test(char));
  const last = hangulChars.at(-1);
  if (!last) {
    return false;
  }
  const code = last.charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

function objectParticle(value) {
  return hasFinalConsonant(value) ? "을" : "를";
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function collapseRepeatedPrefixes(value) {
  let next = value;
  for (let index = 0; index < 6; index += 1) {
    next = next.replace(/^([^:]{2,28}):\s+\1:\s+/u, "$1: ");
  }
  return next;
}

function stripExistingContext(value, eventTitle) {
  const title = compactText(eventTitle, 14);
  const pattern = new RegExp(`^(?:${escapeRegExp(title)}(?:\\s+(?:결과|선택|여운))?:\\s*)+`, "u");
  return collapseRepeatedPrefixes(value).replace(pattern, "").trim();
}

function replaceAwkwardParticles(value) {
  return collapseRepeatedPrefixes(value)
    .replaceAll("도재윤는", "도재윤은")
    .replaceAll("도재윤가", "도재윤이")
    .replaceAll("한소명는", "한소명은")
    .replaceAll("박이삭는", "박이삭은")
    .replaceAll("신도겸는", "신도겸은")
    .replaceAll("남수련는", "남수련은")
    .replaceAll("가족들였다", "가족들이었다")
    .replaceAll("대기열였다", "대기열이었다")
    .replaceAll("밧줄였다", "밧줄이었다")
    .replaceAll("손자국였다", "손자국이었다")
    .replaceAll("인원였다", "인원이었다")
    .replaceAll("잔류자들였다", "잔류자들이었다")
    .replaceAll("침상들였다", "침상들이었다")
    .replaceAll("표식였다", "표식이었다");
}

function makeEmphasis(value, eventTitle) {
  const title = compactText(eventTitle, 16);
  if (value.includes("이름 있는 얼굴")) {
    return `${title}: 얼굴로 남는 대가`;
  }
  if (value.includes("구조보다 얼굴")) {
    return `${title}: 구조보다 먼저 남은 얼굴`;
  }
  if (value.includes("물건과 얼굴")) {
    return `${title}: 물건보다 먼저 비친 얼굴`;
  }
  if (value.includes("얼굴로 남는")) {
    return `${title}: 얼굴로 돌아오는 선택`;
  }
  return `${title}: 대가가 드러나는 순간`;
}

function makeRepeatedEmphasis(value, eventTitle) {
  const title = compactText(eventTitle, 16);
  const core = stripExistingContext(value, eventTitle);
  if (core.includes("기록을 살리면")) {
    return `${title}: 기록과 구조가 갈라지는 순간`;
  }
  if (core.includes("데려갈 이름")) {
    return `${title}: 이름 하나가 시간을 늦춘다`;
  }
  if (core.includes("신호를 키우면")) {
    return `${title}: 길과 소음이 함께 열린다`;
  }
  if (core.includes("빨리 나오면")) {
    return `${title}: 빠른 탈출 뒤에 남는 밤`;
  }
  if (core.includes("탄을 아껴도")) {
    return `${title}: 조용한 개방과 몸의 한계`;
  }
  if (core.includes("전원을 살릴수록")) {
    return `${title}: 열린 문 뒤에서 경보가 깨어난다`;
  }
  if (core.includes("선택의 대가")) {
    return makeEmphasis(core, eventTitle);
  }

  const clipped = compactText(core, 26);
  return `${title}: ${clipped}`;
}

function makeChoiceLabel(value, eventTitle) {
  const suffix = CHOICE_LABEL_REPLACEMENTS.get(value);
  if (!suffix) {
    return value;
  }
  const title = compactText(eventTitle, 14);
  if (suffix === "확정한다") {
    return `${title}${objectParticle(title)} 확정한다`;
  }
  if (suffix === "기록을 넘긴다") {
    return `${title}의 기록을 넘긴다`;
  }
  return `${title}의 판결을 집행한다`;
}

function makeConditionHint(choice, eventTitle) {
  const title = compactText(eventTitle, 14);
  const conditionText = `${choice.condition_label ?? ""} ${(choice.conditions ?? []).join("|")}`;

  if (/infection|contamination|오염|감염/iu.test(conditionText)) {
    return `${title}: 호흡과 필터가 버틸 때만 시도할 수 있다.`;
  }
  if (/injury|부상/iu.test(conditionText)) {
    return `${title}: 몸이 더 무너지면 버티지 못한다.`;
  }
  if (/noise|소음/iu.test(conditionText)) {
    return `${title}: 소리가 더 커지기 전에만 열린다.`;
  }
  if (/mental|판단|정신/iu.test(conditionText)) {
    return `${title}: 판단력이 남아 있어야 끝까지 볼 수 있다.`;
  }
  return `${title}: 앞선 선택의 근거가 맞아야 열린다.`;
}

function walkStringRefs(value, pointer, out, setValue) {
  if (typeof value === "string") {
    if (value.trim()) {
      out.push({ pointer, value, setValue });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      walkStringRefs(item, `${pointer}[${index}]`, out, (next) => {
        value[index] = next;
      });
    });
    return;
  }
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) {
      walkStringRefs(value[key], pointer ? `${pointer}.${key}` : key, out, (next) => {
        value[key] = next;
      });
    }
  }
}

function eventIndexForPointer(pointer) {
  const match = /^events\[(\d+)\]/u.exec(pointer);
  return match ? Number(match[1]) : null;
}

function repeatedMetaField(pointer) {
  if (/^events\[\d+\]\.text\.summary$/u.test(pointer)) return "summary";
  if (/^events\[\d+\]\.text\.carry_line$/u.test(pointer)) return "carry_line";
  if (/^events\[\d+\]\.choices\[\d+\]\.preview$/u.test(pointer)) return "choice_preview";
  if (/^quest_tracks\[\d+\]\.summary$/u.test(pointer)) return "quest_summary";
  if (/^events\[\d+\]\.text\.body\[\d+\]$/u.test(pointer)) return "body";
  if (/^events\[\d+\]\.text\.scene_blocks\[\d+\]\.lines\[\d+\]$/u.test(pointer)) return "scene_line";
  return null;
}

function repeatedNarrativeField(pointer) {
  if (/^events\[\d+\]\.text\.body\[\d+\]$/u.test(pointer)) return "body";
  if (/^events\[\d+\]\.text\.scene_blocks\[\d+\]\.lines\[\d+\]$/u.test(pointer)) return "scene_line";
  if (/^events\[\d+\]\.text\.carry_line$/u.test(pointer)) return "carry_line";
  return null;
}

function exposureKeyForPointer(pointer) {
  let match = /^events\[(\d+)\]\.text\.(?:body\[\d+\]|scene_blocks\[\d+\]\.lines\[\d+\])$/u.exec(pointer);
  if (match) {
    return `events[${match[1]}].text.narrative`;
  }
  match = /^events\[(\d+)\]\.text\./u.exec(pointer);
  if (match) {
    return `events[${match[1]}].text.meta`;
  }
  match = /^events\[(\d+)\]\.choices\[(\d+)\]\./u.exec(pointer);
  if (match) {
    return `events[${match[1]}].choices[${match[2]}]`;
  }
  return pointer.replace(/\[\d+\]/gu, "[*]");
}

function polishRepeatedMeta(data, changes) {
  const refs = [];
  walkStringRefs(data, "", refs, () => {});

  const byValue = new Map();
  for (const ref of refs) {
    if (!repeatedMetaField(ref.pointer)) {
      continue;
    }
    const normalized = ref.value.trim().replace(/\s+/gu, " ");
    if (normalized.length < 12) {
      continue;
    }
    const group = byValue.get(normalized) ?? [];
    group.push(ref);
    byValue.set(normalized, group);
  }

  for (const [value, group] of byValue.entries()) {
    if (group.length < 3) {
      continue;
    }

    for (const ref of group) {
      const eventIndex = eventIndexForPointer(ref.pointer);
      if (!Number.isInteger(eventIndex)) {
        continue;
      }
      const event = data.events[eventIndex];
      const title = compactText(event?.title ?? data.title, 14);
      const field = repeatedMetaField(ref.pointer);
      if (field === "body" || field === "scene_line" || field === "quest_summary") {
        continue;
      }
      const role = field === "summary" ? "결과" : field === "choice_preview" ? "선택" : "여운";
      const core = stripExistingContext(value, title);
      const next = `${title} ${role}: ${core}`;
      if (next !== ref.value) {
        ref.setValue(next);
        changes.push({
          kind: "meta_overlap_context",
          pointer: ref.pointer,
          before: ref.value,
          after: next
        });
      }
    }
  }
}

function polishRepeatedNarrative(data, changes) {
  const refs = [];
  walkStringRefs(data, "", refs, () => {});

  const byValue = new Map();
  for (const ref of refs) {
    if (!repeatedNarrativeField(ref.pointer)) {
      continue;
    }
    const normalized = ref.value.trim().replace(/\s+/gu, " ");
    if (normalized.length < 12) {
      continue;
    }
    const group = byValue.get(normalized) ?? [];
    group.push(ref);
    byValue.set(normalized, group);
  }

  for (const [value, group] of byValue.entries()) {
    const exposures = new Set(group.map((ref) => exposureKeyForPointer(ref.pointer)));
    if (exposures.size < 3) {
      continue;
    }

    for (const ref of group) {
      const eventIndex = eventIndexForPointer(ref.pointer);
      if (!Number.isInteger(eventIndex)) {
        continue;
      }
      const event = data.events[eventIndex];
      const title = compactText(event?.title ?? data.title, 14);
      const core = stripExistingContext(value, title);
      const next = `${title}: ${core}`;
      if (next !== ref.value) {
        ref.setValue(next);
        changes.push({
          kind: "narrative_repeat_context",
          pointer: ref.pointer,
          before: ref.value,
          after: next
        });
      }
    }
  }
}

function polishRepeatedEmphasis(data, changes) {
  const refs = [];
  walkStringRefs(data, "", refs, () => {});

  const byValue = new Map();
  for (const ref of refs) {
    const normalized = ref.value.trim().replace(/\s+/gu, " ");
    if (normalized.length < 12) {
      continue;
    }
    const group = byValue.get(normalized) ?? [];
    group.push(ref);
    byValue.set(normalized, group);
  }

  for (const [value, group] of byValue.entries()) {
    if (group.length < 3) {
      continue;
    }
    for (const ref of group) {
      if (!/^events\[\d+\]\.text\.scene_blocks\[\d+\]\.emphasis$/u.test(ref.pointer)) {
        continue;
      }
      const eventIndex = eventIndexForPointer(ref.pointer);
      const event = Number.isInteger(eventIndex) ? data.events[eventIndex] : null;
      const next = makeRepeatedEmphasis(value, event?.title ?? data.title);
      if (next !== ref.value) {
        ref.setValue(next);
        changes.push({
          kind: "emphasis_repeat_context",
          pointer: ref.pointer,
          before: ref.value,
          after: next
        });
      }
    }
  }
}

function polishChapter(filePath) {
  const data = readJson(filePath);
  const changes = [];

  const refs = [];
  walkStringRefs(data, "", refs, () => {});
  for (const ref of refs) {
    const next = replaceAwkwardParticles(ref.value);
    if (next !== ref.value) {
      ref.setValue(next);
      changes.push({
        kind: "awkward_particle",
        pointer: ref.pointer,
        before: ref.value,
        after: next
      });
    }
  }

  for (const [eventIndex, event] of (data.events ?? []).entries()) {
    for (const [blockIndex, block] of (event.text?.scene_blocks ?? []).entries()) {
      if (typeof block.emphasis === "string" && GENERIC_EMPHASIS.includes(block.emphasis)) {
        const next = makeEmphasis(block.emphasis, event.title);
        changes.push({
          kind: "emphasis_context",
          pointer: `events[${eventIndex}].text.scene_blocks[${blockIndex}].emphasis`,
          before: block.emphasis,
          after: next
        });
        block.emphasis = next;
      }
    }

    for (const [choiceIndex, choice] of (event.choices ?? []).entries()) {
      if (CHOICE_LABEL_REPLACEMENTS.has(choice.label)) {
        const next = makeChoiceLabel(choice.label, event.title);
        changes.push({
          kind: "choice_label_context",
          pointer: `events[${eventIndex}].choices[${choiceIndex}].label`,
          before: choice.label,
          after: next
        });
        choice.label = next;
      }

      const eventTitle = compactText(event.title, 14);
      const fixedLabel = (() => {
        if (choice.label === `${eventTitle} 확정한다`) {
          return `${eventTitle}${objectParticle(eventTitle)} 확정한다`;
        }
        if (choice.label === `${eventTitle} 기록을 넘긴다`) {
          return `${eventTitle}의 기록을 넘긴다`;
        }
        if (choice.label === `${eventTitle} 판결을 집행한다`) {
          return `${eventTitle}의 판결을 집행한다`;
        }
        return choice.label;
      })();
      if (fixedLabel !== choice.label) {
        changes.push({
          kind: "choice_label_particle",
          pointer: `events[${eventIndex}].choices[${choiceIndex}].label`,
          before: choice.label,
          after: fixedLabel
        });
        choice.label = fixedLabel;
      }

      if (COMMON_CONDITION_HINTS.has(choice.condition_hint)) {
        const next = makeConditionHint(choice, event.title);
        changes.push({
          kind: "condition_hint_context",
          pointer: `events[${eventIndex}].choices[${choiceIndex}].condition_hint`,
          before: choice.condition_hint,
          after: next
        });
        choice.condition_hint = next;
      }

      if (choice.condition_hint === `${compactText(event.title, 14)}: 앞선 선택의 근거가 맞아야 열린다.`) {
        const next = `${compactText(event.title, 14)} 선택 ${choiceIndex + 1}: 앞선 근거가 맞아야 열린다.`;
        changes.push({
          kind: "condition_hint_choice_context",
          pointer: `events[${eventIndex}].choices[${choiceIndex}].condition_hint`,
          before: choice.condition_hint,
          after: next
        });
        choice.condition_hint = next;
      }

      if (/\.{3}: 앞선 근거가 맞아야 열린다\.$/u.test(choice.condition_hint ?? "")) {
        const next = `${compactText(event.title, 14)} 선택 ${choiceIndex + 1}: 앞선 근거가 맞아야 열린다.`;
        changes.push({
          kind: "condition_hint_choice_context",
          pointer: `events[${eventIndex}].choices[${choiceIndex}].condition_hint`,
          before: choice.condition_hint,
          after: next
        });
        choice.condition_hint = next;
      }
    }
  }

  polishRepeatedMeta(data, changes);
  polishRepeatedEmphasis(data, changes);
  polishRepeatedNarrative(data, changes);

  if (changes.length > 0) {
    writeJson(filePath, data);
  }

  return {
    file: path.relative(ROOT, filePath).replaceAll(path.sep, "/"),
    chapter_id: data.chapter_id,
    title: data.title,
    changes
  };
}

function makeMarkdown(report) {
  const lines = [
    "# Part 1-4 Repeat Copy Polish",
    "",
    `- Generated at: ${report.generated_at}`,
    `- Chapters changed: ${report.chapters_changed}`,
    `- Total changes: ${report.total_changes}`,
    "",
    "## Change Summary",
    "",
    "| Kind | Count |",
    "| --- | ---: |"
  ];

  for (const [kind, count] of Object.entries(report.counts_by_kind)) {
    lines.push(`| ${kind} | ${count} |`);
  }

  lines.push("", "## Chapter Summary", "", "| Chapter | Title | Changes |", "| --- | --- | ---: |");
  for (const chapter of report.chapters) {
    lines.push(`| ${chapter.chapter_id} | ${chapter.title} | ${chapter.changes.length} |`);
  }

  lines.push("", "## Samples", "");
  const samples = report.chapters.flatMap((chapter) =>
    chapter.changes.slice(0, 4).map((change) => ({ chapter: chapter.chapter_id, ...change }))
  );
  for (const sample of samples.slice(0, 60)) {
    lines.push(`- ${sample.chapter} / ${sample.kind} / ${sample.pointer}`);
    lines.push(`  - before: ${sample.before}`);
    lines.push(`  - after: ${sample.after}`);
  }

  return `${lines.join("\n")}\n`;
}

function main() {
  const chapters = [];
  for (let index = 1; index <= 20; index += 1) {
    const number = String(index).padStart(2, "0");
    chapters.push(polishChapter(path.join(CHAPTER_DIR, `ch${number}.json`)));
  }

  const countsByKind = {};
  for (const change of chapters.flatMap((chapter) => chapter.changes)) {
    countsByKind[change.kind] = (countsByKind[change.kind] ?? 0) + 1;
  }

  const report = {
    schema: "donggrol.part1_4.repeat_copy_polish.v1",
    generated_at: new Date().toISOString(),
    chapters_changed: chapters.filter((chapter) => chapter.changes.length > 0).length,
    total_changes: chapters.reduce((sum, chapter) => sum + chapter.changes.length, 0),
    counts_by_kind: countsByKind,
    chapters
  };

  fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
  fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(OUT_MD, makeMarkdown(report), "utf8");

  console.log(JSON.stringify({
    chapters_changed: report.chapters_changed,
    total_changes: report.total_changes,
    counts_by_kind: report.counts_by_kind,
    json: path.relative(ROOT, OUT_JSON).replaceAll(path.sep, "/"),
    markdown: path.relative(ROOT, OUT_MD).replaceAll(path.sep, "/")
  }, null, 2));
}

main();
