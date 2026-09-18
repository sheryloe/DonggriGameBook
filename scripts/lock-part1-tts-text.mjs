import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const outPath = path.join(outDir, "PART1_TTS_TEXT_LOCK.json");
const mdPath = path.join(outDir, "PART1_TTS_TEXT_LOCK.md");
const chapterFiles = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function speakableText(event) {
  const blocks = event.text?.scene_blocks ?? [];
  const lines = [];
  for (const block of blocks) {
    for (const line of block.lines ?? []) {
      const text = normalizeText(line);
      if (text) lines.push(text);
    }
    const emphasis = normalizeText(block.emphasis);
    if (emphasis) lines.push(emphasis);
  }
  for (const line of event.text?.body ?? []) {
    const text = normalizeText(line);
    if (text) lines.push(text);
  }
  if (lines.length === 0) {
    const fallback = normalizeText(event.text?.summary ?? event.title);
    if (fallback) lines.push(fallback);
  }
  return lines.join(" ");
}

await fs.mkdir(outDir, { recursive: true });

const entries = [];
for (const file of chapterFiles) {
  const chapter = JSON.parse(await fs.readFile(path.join(chapterDir, file), "utf8"));
  for (const event of chapter.events ?? []) {
    const text = speakableText(event);
    if (!text) continue;
    entries.push({
      chapter_id: chapter.chapter_id,
      event_id: event.event_id,
      event_type: event.event_type,
      title: event.title,
      chars: text.length,
      sha256: crypto.createHash("sha256").update(text).digest("hex"),
      text,
    });
  }
}

const combined = entries.map((entry) => `${entry.chapter_id}/${entry.event_id}:${entry.sha256}`).join("\n");
const report = {
  generated_at: new Date().toISOString(),
  part_id: "P1",
  source: "private/content/data/chapters/ch01~ch05.json",
  event_count: entries.length,
  total_chars: entries.reduce((sum, entry) => sum + entry.chars, 0),
  content_sha256: crypto.createHash("sha256").update(combined).digest("hex"),
  policy: {
    local_roots: [
      "F:\\DonggriPlatform_Asset\\tools\\voice\\ChatterboxLocal",
      "F:\\DonggriPlatform_Asset\\tools\\voice\\VibeVoiceLocal",
    ],
    queue_refresh: "npm run chatterbox:queue:part1 -- --force",
    sample_probe: "npm run chatterbox:generate:part1 -- --chapter=CH01 --limit=1 --allow-missing-reference",
  },
  entries,
};

const md = [
  "# Part 1 TTS Text Lock",
  "",
  `- generated_at: ${report.generated_at}`,
  `- event_count: ${report.event_count}`,
  `- total_chars: ${report.total_chars}`,
  `- content_sha256: ${report.content_sha256}`,
  "- local_root: `F:\\DonggriPlatform_Asset\\tools\\voice\\ChatterboxLocal`",
  "- queue_refresh: `npm run chatterbox:queue:part1 -- --force`",
  "",
  "## Chapters",
  "",
  ...chapterFiles.map((file) => {
    const chapterId = file.replace(".json", "").toUpperCase();
    const count = entries.filter((entry) => entry.chapter_id === chapterId).length;
    return `- ${chapterId}: ${count} events`;
  }),
  "",
].join("\n");

await fs.writeFile(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdPath, md, "utf8");

console.log(JSON.stringify({
  event_count: report.event_count,
  total_chars: report.total_chars,
  content_sha256: report.content_sha256,
  output: path.relative(rootDir, outPath),
}, null, 2));
