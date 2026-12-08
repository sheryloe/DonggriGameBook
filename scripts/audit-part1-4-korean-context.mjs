import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");
const UI_DIR = path.join(ROOT, "private", "content", "ui");
const INDEX_PATH = path.join(ROOT, "private", "content", "data", "chapters.index.json");
const RUNTIME_PACK_PATH = path.join(ROOT, "public", "runtime-content", "game-content-pack.json");
const OUT_JSON = path.join(ROOT, "docs", "ops", "PART1_4_KOREAN_CONTEXT_AUDIT.json");
const OUT_MD = path.join(ROOT, "docs", "ops", "PART1_4_KOREAN_CONTEXT_AUDIT.md");

const HANGUL_RE = /[\uAC00-\uD7A3]/u;
const SUSPICIOUS_RE = /[\uFFFD\u00C0-\u00FF\u3130-\u318F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]|[?]{2,}/u;

const GENERIC_LABELS = new Set([
  "분기판으로 간다",
  "계속한다",
  "다음으로 간다",
  "지도에서 확인한다",
  "노선 보드로 간다"
]);

const WEAK_PREVIEW_PATTERNS = [
  { id: "route-board-move", pattern: /노선 보드로 이동한다/u },
  { id: "generic-branch-board", pattern: /분기판/u },
  { id: "thin-opening", pattern: /초입이 열렸다/u },
  { id: "pressure-template", pattern: /압박이 한꺼번에 몰려든다/u },
  { id: "left-behind-template", pattern: /누군가를 살리는 방식이 바로 누군가를 남기는 방식/u },
  { id: "survivor-seat-template", pattern: /시선은 살아남은 사람보다 남겨질 사람의 자리에 먼저 머물렀다/u }
];

const PARTICLE_CONTEXT_PATTERNS = [
  { id: "place-topic-neun-before-more", pattern: /([가-힣][가-힣 ]*[가-힣])는 더 이상/u },
  { id: "double-possessive-route-board", pattern: /([가-힣][가-힣 ]*[가-힣])의 노선 보드로/u }
];

const ID_KEY_RE = /(^|_)(id|ids)$|event_id|choice_id|node_id|npc_id|speaker_id|enemy_id|item_id|loot_table_id|art_key|music_key|screen_id|route\.|flag:/iu;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function walkStrings(value, pointer, out) {
  if (typeof value === "string") {
    if (value.trim()) {
      out.push({ pointer, value });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkStrings(item, `${pointer}[${index}]`, out));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      walkStrings(item, pointer ? `${pointer}.${key}` : key, out);
    }
  }
}

function hasFinalConsonant(text) {
  const chars = [...text.trim()].filter((char) => /[가-힣]/u.test(char));
  const last = chars.at(-1);
  if (!last) {
    return false;
  }
  const code = last.charCodeAt(0) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

function isPlayerFacingString(entry) {
  if (!HANGUL_RE.test(entry.value)) {
    return false;
  }
  if (ID_KEY_RE.test(entry.pointer) && entry.value.length < 30) {
    return false;
  }
  return true;
}

function partForChapter(chapterId) {
  const number = Number(String(chapterId).replace(/^CH/iu, ""));
  if (number <= 5) return "P1";
  if (number <= 10) return "P2";
  if (number <= 15) return "P3";
  return "P4";
}

function makeIssue(kind, severity, file, pointer, value, detail) {
  return {
    kind,
    severity,
    file: path.relative(ROOT, file).replaceAll(path.sep, "/"),
    pointer,
    detail,
    value
  };
}

function repetitionFieldForPointer(pointer) {
  if (/\.condition_hint$/u.test(pointer)) return "condition_hint";
  if (/\.current_label$/u.test(pointer)) return "current_label";
  if (/\.text\.summary$/u.test(pointer)) return "summary";
  if (/\.text\.carry_line$/u.test(pointer)) return "carry_line";
  if (/\.emphasis$/u.test(pointer)) return "emphasis";
  if (/\.choices\[\d+\]\.preview$/u.test(pointer)) return "choice_preview";
  if (/\.choices\[\d+\]\.label$/u.test(pointer)) return "choice_label";
  if (/\.text\.body\[\d+\]$/u.test(pointer)) return "body";
  if (/\.text\.scene_blocks\[\d+\]\.lines\[\d+\]$/u.test(pointer)) return "scene_line";
  if (/^quest_tracks\[\d+\]\.summary$/u.test(pointer)) return "quest_summary";
  if (/^objectives\[\d+\]\.text$/u.test(pointer)) return "objective";
  return "other";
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
  match = /^events\[(\d+)\]\./u.exec(pointer);
  if (match) {
    return `events[${match[1]}].event`;
  }
  return pointer.replace(/\[\d+\]/gu, "[*]");
}

function classifyRepetition(fields) {
  const fieldSet = new Set(fields);
  if ([...fieldSet].every((field) => field === "condition_hint" || field === "current_label")) {
    return "functional_hint";
  }
  if (fieldSet.has("emphasis")) {
    return "emphasis_template";
  }
  if (fieldSet.has("choice_label")) {
    return "choice_label_template";
  }
  if (fieldSet.has("choice_preview") || fieldSet.has("summary") || fieldSet.has("quest_summary")) {
    return "meta_overlap";
  }
  return "narrative_repeat";
}

function analyzeFile(filePath, chapterId = null) {
  const data = readJson(filePath);
  const strings = [];
  walkStrings(data, "", strings);

  const issues = [];
  for (const entry of strings) {
    if (SUSPICIOUS_RE.test(entry.value)) {
      issues.push(makeIssue("mojibake_or_suspicious_codepoint", "critical", filePath, entry.pointer, entry.value, "깨진 한글 또는 의심 코드포인트"));
    }

    if (!isPlayerFacingString(entry)) {
      continue;
    }

    if (GENERIC_LABELS.has(entry.value.trim())) {
      issues.push(makeIssue("generic_label", "major", filePath, entry.pointer, entry.value, "행동/위험/보상이 없는 기능형 선택지 라벨"));
    }

    for (const check of WEAK_PREVIEW_PATTERNS) {
      if (check.pattern.test(entry.value)) {
        issues.push(makeIssue("weak_or_template_copy", "major", filePath, entry.pointer, entry.value, check.id));
      }
    }

    for (const check of PARTICLE_CONTEXT_PATTERNS) {
      const match = check.pattern.exec(entry.value);
      if (!match) {
        continue;
      }
      if (check.id === "place-topic-neun-before-more" && !hasFinalConsonant(match[1])) {
        continue;
      }
      issues.push(makeIssue("awkward_particle_context", "major", filePath, entry.pointer, entry.value, check.id));
    }
  }

  const playerFacing = strings.filter(isPlayerFacingString);
  const exactCounts = new Map();
  for (const entry of playerFacing) {
    const normalized = entry.value.trim().replace(/\s+/gu, " ");
    if (normalized.length < 12) {
      continue;
    }
    const occurrences = exactCounts.get(normalized) ?? [];
    occurrences.push(entry);
    exactCounts.set(normalized, occurrences);
  }
  for (const [value, occurrences] of exactCounts.entries()) {
    if (occurrences.length >= 3) {
      const fields = [...new Set(occurrences.map((entry) => repetitionFieldForPointer(entry.pointer)))].sort();
      const exposures = [...new Set(occurrences.map((entry) => exposureKeyForPointer(entry.pointer)))].sort();
      if (exposures.length < 3) {
        continue;
      }
      const issue = makeIssue(
        "exact_repetition",
        "minor",
        filePath,
        "(file)",
        value,
        `동일 문장 ${occurrences.length}회 반복, 노출 단위 ${exposures.length}회 / ${classifyRepetition(fields)}`
      );
      issue.count = occurrences.length;
      issue.fields = fields;
      issue.exposure_count = exposures.length;
      issue.sample_pointers = occurrences.slice(0, 8).map((entry) => entry.pointer);
      issues.push(issue);
    }
  }

  return {
    chapterId,
    part: chapterId ? partForChapter(chapterId) : null,
    file: path.relative(ROOT, filePath).replaceAll(path.sep, "/"),
    strings: strings.length,
    playerFacing: playerFacing.length,
    issues
  };
}

function analyzeRuntimeIntegrity(filePath) {
  if (!fs.existsSync(filePath)) {
    return {
      exists: false,
      file: path.relative(ROOT, filePath).replaceAll(path.sep, "/"),
      strings: 0,
      suspicious: 0,
      issues: []
    };
  }

  const data = readJson(filePath);
  const strings = [];
  walkStrings(data, "", strings);
  const issues = strings
    .filter((entry) => SUSPICIOUS_RE.test(entry.value))
    .map((entry) => makeIssue("runtime_mojibake_or_suspicious_codepoint", "critical", filePath, entry.pointer, entry.value, "런타임 팩 깨진 한글 또는 의심 코드포인트"));

  return {
    exists: true,
    file: path.relative(ROOT, filePath).replaceAll(path.sep, "/"),
    strings: strings.length,
    suspicious: issues.length,
    issues
  };
}

function summarizeByPart(results) {
  const parts = {};
  for (const result of results.filter((item) => item.part)) {
    const part = parts[result.part] ?? {
      files: 0,
      strings: 0,
      playerFacing: 0,
      critical: 0,
      major: 0,
      minor: 0,
      issues: 0
    };
    part.files += 1;
    part.strings += result.strings;
    part.playerFacing += result.playerFacing;
    for (const issue of result.issues) {
      part.issues += 1;
      part[issue.severity] += 1;
    }
    parts[result.part] = part;
  }
  return parts;
}

function makeMarkdown(report) {
  const lines = [
    "# Part 1-4 Korean Context Audit",
    "",
    `- Generated at: ${report.generated_at}`,
    `- Pass: ${report.pass ? "true" : "false"}`,
    `- Files checked: ${report.files_checked}`,
    `- Player-facing Korean strings: ${report.player_facing_strings}`,
    `- Issues: critical ${report.issue_counts.critical}, major ${report.issue_counts.major}, minor ${report.issue_counts.minor}`,
    "",
    "## Part Summary",
    "",
    "| Part | Files | Player-facing strings | Critical | Major | Minor |",
    "| --- | ---: | ---: | ---: | ---: | ---: |"
  ];

  for (const partId of ["P1", "P2", "P3", "P4"]) {
    const part = report.parts[partId] ?? { files: 0, playerFacing: 0, critical: 0, major: 0, minor: 0 };
    lines.push(`| ${partId} | ${part.files} | ${part.playerFacing} | ${part.critical} | ${part.major} | ${part.minor} |`);
  }

  lines.push("", "## Top Issues", "");
  for (const issue of report.top_issues) {
    lines.push(`- [${issue.severity}] ${issue.kind} / ${issue.file} / ${issue.pointer}: ${issue.detail}`);
    if (issue.fields) {
      lines.push(`  - fields: ${issue.fields.join(", ")} / exposures: ${issue.exposure_count}`);
    }
    if (issue.sample_pointers) {
      lines.push(`  - samples: ${issue.sample_pointers.join("; ")}`);
    }
    lines.push(`  - ${issue.value}`);
  }

  if (report.top_issues.length === 0) {
    lines.push("- No objective Korean context issues detected.");
  }

  lines.push("", "## Reading");
  lines.push("- Critical issues fail the audit because they can indicate broken Korean or unsafe source text.");
  lines.push("- Major/minor issues are a prose-quality backlog: they should be reduced by targeted copy edits without changing IDs or route logic.");

  return `${lines.join("\n")}\n`;
}

function main() {
  const results = [];
  results.push(analyzeFile(INDEX_PATH));

  for (let index = 1; index <= 20; index += 1) {
    const chapterId = `CH${String(index).padStart(2, "0")}`;
    results.push(analyzeFile(path.join(CHAPTER_DIR, `ch${String(index).padStart(2, "0")}.json`), chapterId));
    results.push(analyzeFile(path.join(UI_DIR, `ch${String(index).padStart(2, "0")}.ui_flow.json`), chapterId));
  }

  const runtime = analyzeRuntimeIntegrity(RUNTIME_PACK_PATH);
  const issues = [...results.flatMap((result) => result.issues), ...runtime.issues];
  const issueCounts = {
    critical: issues.filter((issue) => issue.severity === "critical").length,
    major: issues.filter((issue) => issue.severity === "major").length,
    minor: issues.filter((issue) => issue.severity === "minor").length
  };

  const report = {
    schema: "donggrol.part1_4.korean_context_audit.v1",
    generated_at: new Date().toISOString(),
    pass: issueCounts.critical === 0,
    files_checked: results.length,
    strings: results.reduce((sum, result) => sum + result.strings, 0),
    player_facing_strings: results.reduce((sum, result) => sum + result.playerFacing, 0),
    runtime,
    issue_counts: issueCounts,
    parts: summarizeByPart(results),
    top_issues: issues
      .sort((left, right) => {
        const score = { critical: 0, major: 1, minor: 2 };
        return score[left.severity] - score[right.severity] || left.file.localeCompare(right.file) || left.pointer.localeCompare(right.pointer);
      })
      .slice(0, 80),
    results
  };

  writeJson(OUT_JSON, report);
  fs.writeFileSync(OUT_MD, makeMarkdown(report), "utf8");

  console.log(JSON.stringify({
    pass: report.pass,
    files_checked: report.files_checked,
    player_facing_strings: report.player_facing_strings,
    issue_counts: report.issue_counts,
    json: path.relative(ROOT, OUT_JSON).replaceAll(path.sep, "/"),
    markdown: path.relative(ROOT, OUT_MD).replaceAll(path.sep, "/")
  }, null, 2));

  if (!report.pass) {
    process.exitCode = 1;
  }
}

main();
