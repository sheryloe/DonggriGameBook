import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const PACK_PATH = path.join(ROOT, "public", "runtime-content", "game-content-pack.json");
const P1_SCORECARD_PATH = path.join(OPS, "PART1_950_SCORECARD_AUDIT.json");
const KOREAN_AUDIT_PATH = path.join(OPS, "PART1_4_KOREAN_CONTEXT_AUDIT.json");
const CURRENT_PRODUCT_PATH = path.join(OPS, "PART2_4_CURRENT_PRODUCT_SCORE_AUDIT.json");
const OUT_JSON = path.join(OPS, "PART1_4_950_SCORECARD_AUDIT.json");
const OUT_MD = path.join(OPS, "PART1_4_950_SCORECARD_AUDIT.md");
const SELF_TEST = process.argv.find((arg) => arg.startsWith("--self-test-"))?.slice("--self-test-".length) ?? null;

const ITEM_TITLES = [
  "First 30-second hook", "First 3-minute retention", "Choice clarity", "Felt agency",
  "Fairness and trust parity", "Chapter variety", "Boss and climax freshness", "Horror atmosphere",
  "NPC voice and text cadence", "Replay motivation", "BGM fit", "BGM variety and distribution",
  "SFX weight and responsiveness", "TTS human listening readiness", "Audio controls", "Mobile layout",
  "Toss/WebView back behavior", "Background lifecycle", "Saved-session resume",
  "Release evidence and no-false-GO boundary"
];

const PRODUCT_RANGES = {
  P1: { min: 954, max: 954 },
  P2: { min: 700, max: 730 },
  P3: { min: 690, max: 725 },
  P4: { min: 700, max: 725 }
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function countFiles(dir, predicate = () => true) {
  if (!fs.existsSync(dir)) return 0;
  let count = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) count += countFiles(full, predicate);
    else if (entry.isFile() && predicate(full)) count += 1;
  }
  return count;
}

function chapterIds(partNumber) {
  const first = (partNumber - 1) * 5 + 1;
  return Array.from({ length: 5 }, (_, index) => `CH${String(first + index).padStart(2, "0")}`);
}

function imageCountForPart(partNumber) {
  const ids = chapterIds(partNumber).map((id) => id.toLowerCase());
  const imageDir = path.join(ROOT, "public", "generated", "images");
  if (!fs.existsSync(imageDir)) return 0;
  return fs.readdirSync(imageDir, { withFileTypes: true }).filter((entry) => {
    if (!entry.isFile() || /_v01\./iu.test(entry.name)) return false;
    const lower = entry.name.toLowerCase();
    return ids.some((id) => lower.includes(id));
  }).length;
}

function audioCounts(partId) {
  const base = path.join(ROOT, "public", "generated", "audio");
  return {
    bgm: countFiles(path.join(base, "bgm", partId), (file) => /\.(mp3|wav|ogg)$/iu.test(file)),
    sfx: countFiles(path.join(base, "sfx", partId), (file) => /\.(mp3|wav|ogg)$/iu.test(file)),
    tts: countFiles(path.join(base, "tts", partId), (file) => /\.(mp3|wav|ogg)$/iu.test(file))
  };
}

function collectFacts(pack, koreanAudit, partNumber) {
  const partId = `P${partNumber}`;
  const ids = chapterIds(partNumber);
  const chapters = ids.map((id) => pack.chapters?.[id]).filter(Boolean);
  const events = chapters.flatMap((chapter) => chapter.events ?? []);
  const choices = events.flatMap((event) => event.choices ?? []);
  return {
    part_id: partId,
    chapter_range: [ids[0], ids.at(-1)],
    chapters: chapters.length,
    events: events.length,
    choices: choices.length,
    bosses: chapters.filter((chapter) => Boolean(chapter.boss_event_id)).length,
    endings: chapters.reduce((sum, chapter) => sum + (chapter.ending_matrix?.length ?? 0), 0),
    images: imageCountForPart(partNumber),
    audio: audioCounts(partId),
    production_build_present: fs.existsSync(path.join(ROOT, "dist", `part${partNumber}`, "index.html")),
    korean_integrity_pass: koreanAudit.pass === true && (koreanAudit.parts?.[partId]?.issues ?? 1) === 0,
    dedicated_ops_artifacts: fs.existsSync(OPS)
      ? fs.readdirSync(OPS).filter((name) => name.startsWith(`PART${partNumber}_`) && !name.startsWith("PART1_4_")).length
      : 0
  };
}

function p1Report(p1, facts) {
  const items = (p1.items ?? []).map((item) => ({ ...item, max_score: 50 }));
  const releaseScore = p1.release_evidence_score ?? p1.score_semantics?.release_evidence_score ?? 0;
  return {
    part_id: "P1",
    chapter_range: ["CH01", "CH05"],
    score_source: "official_part1_scorecard",
    product_score_range: PRODUCT_RANGES.P1,
    candidate_product_score: p1.conservative_total,
    provisional_evidence_score: releaseScore,
    release_evidence_score: releaseScore,
    release_gap_to_950: Math.max(0, 950 - releaseScore),
    item_count: items.length,
    items_floor_proven: items.filter((item) => item.floor_proven === true).length,
    pending_item_ids: items.filter((item) => item.floor_proven !== true).map((item) => item.id),
    all_items_48_plus_proven: p1.all_items_48_plus_proven === true,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    facts,
    items
  };
}

function currentCandidateReport(partId, facts, currentPart, currentProductSha256) {
  const items = (currentPart.items ?? []).map((item, index) => ({
    ...item,
    id: `950-${String(index + 1).padStart(2, "0")}`,
    title: ITEM_TITLES[index],
    max_score: 50,
    floor_proven: false,
    human_evidence_proven: false,
    physical_device_proven: false,
    release_score_contribution: 0
  }));
  const candidate = items.reduce((sum, item) => sum + item.score, 0);
  return {
    part_id: partId,
    chapter_range: facts.chapter_range,
    score_source: "implementation_backed_candidate_v1",
    candidate_source: "docs/ops/PART2_4_CURRENT_PRODUCT_SCORE_AUDIT.json",
    candidate_source_sha256: currentProductSha256,
    product_score_range: PRODUCT_RANGES[partId],
    candidate_product_score: candidate,
    implementation_candidate_score: candidate,
    provisional_evidence_score: candidate,
    candidate_gap_to_950: Math.max(0, 950 - candidate),
    release_evidence_score: 0,
    release_gap_to_950: 950,
    proven_release_gap_to_950: 950,
    item_count: items.length,
    items_floor_proven: 0,
    pending_item_ids: items.map((item) => item.id),
    all_items_48_plus_proven: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    facts,
    items
  };
}

function validate(report) {
  const errors = [];
  if (report.parts.length !== 4) errors.push("exactly four Parts are required");
  for (const part of report.parts) {
    if (part.item_count !== 20 || part.items.length !== 20) errors.push(`${part.part_id}: scorecard must contain 20 items`);
    if (part.items.some((item) => item.max_score !== 50 || item.score < 0 || item.score > 50)) errors.push(`${part.part_id}: invalid item score`);
    const canGo = part.release_evidence_score >= 950 && part.all_items_48_plus_proven && part.pending_item_ids.length === 0;
    if ((part.public_go_allowed || part.app_go_allowed || part.release_go_allowed) && !canGo) errors.push(`${part.part_id}: false GO detected`);
    if (part.part_id !== "P1" && part.facts.production_build_present && part.release_go_allowed) errors.push(`${part.part_id}: build-only GO detected`);
    if (part.part_id !== "P1") {
      if (part.candidate_source_sha256 !== currentProductSha256) errors.push(`${part.part_id}: current-product source drift detected`);
      if (part.release_evidence_score !== 0 || part.items.some((item) => item.floor_proven || item.release_score_contribution !== 0)) errors.push(`${part.part_id}: protected release evidence changed`);
      for (const itemId of ["950-11", "950-12"]) {
        const item = part.items.find((entry) => entry.id === itemId);
        if (part.facts.audio.bgm === 0 && (!item || item.score !== 0 || item.floor_proven)) errors.push(`${part.part_id}: missing BGM must remain zero and unproven for ${itemId}`);
      }
      const sfxItem = part.items.find((entry) => entry.id === "950-13");
      const ttsItem = part.items.find((entry) => entry.id === "950-14");
      if (part.facts.audio.sfx === 0 && sfxItem?.score !== 0) errors.push(`${part.part_id}: missing SFX must remain zero`);
      if (part.facts.audio.tts === 0 && ttsItem?.score !== 0) errors.push(`${part.part_id}: missing TTS must remain zero`);
      if ((sfxItem?.score ?? 0) >= 48 || (ttsItem?.score ?? 0) >= 48) errors.push(`${part.part_id}: unlistened SFX/TTS cannot reach the candidate floor`);
    }
  }
  return errors;
}

function markdown(report) {
  const lines = ["# Part 1-4 950 Scorecard Audit", "", `- generated_at: ${report.generated_at}`, `- pass: ${report.pass}`, `- status: ${report.status}`, "", "| Part | Candidate product | Candidate gap | Proven release | Release gap | Floor proven | GO |", "| --- | ---: | ---: | ---: | ---: | ---: | --- |"]; 
  for (const part of report.parts) lines.push(`| ${part.part_id} | ${part.candidate_product_score} | ${part.candidate_gap_to_950 ?? Math.max(0, 950 - part.candidate_product_score)} | ${part.release_evidence_score} | ${part.release_gap_to_950} | ${part.items_floor_proven}/20 | NO-GO |`);
  lines.push("", "Candidate scores are freshness-bound implementation estimates, not release evidence. Build success never proves audio quality, mobile/Toss behavior, lifecycle behavior, or release readiness.", "");
  return lines.join("\n");
}

const pack = readJson(PACK_PATH);
const p1 = readJson(P1_SCORECARD_PATH);
const koreanAudit = readJson(KOREAN_AUDIT_PATH);
const currentProductRaw = fs.readFileSync(CURRENT_PRODUCT_PATH, "utf8").replace(/^\uFEFF/u, "");
const currentProduct = JSON.parse(currentProductRaw);
const currentProductSha256 = crypto.createHash("sha256").update(currentProductRaw).digest("hex");
if (currentProduct.pass !== true || currentProduct.release_go_allowed !== false) throw new Error("Current-product score audit must pass and remain NO-GO");
const currentParts = new Map((currentProduct.parts ?? []).map((part) => [part.part_id, part]));
let parts = [1, 2, 3, 4].map((number) => collectFacts(pack, koreanAudit, number));
let reportParts = [p1Report(p1, parts[0]), ...parts.slice(1).map((facts) => currentCandidateReport(facts.part_id, facts, currentParts.get(facts.part_id), currentProductSha256))];

if (SELF_TEST === "false-go") reportParts[1].release_go_allowed = true;
if (SELF_TEST === "build-only-go") {
  reportParts[2].release_evidence_score = 950;
  reportParts[2].release_go_allowed = true;
}
if (SELF_TEST === "missing-part") reportParts = reportParts.slice(0, 3);
if (SELF_TEST === "candidate-source-drift") reportParts[1].candidate_source_sha256 = "0".repeat(64);
if (SELF_TEST === "release-contribution") reportParts[2].items[2].release_score_contribution = 48;

const report = {
  schema: "donggrol.part1_4.scorecard_950_audit.v1",
  generated_at: new Date().toISOString(),
  status: "release_blocked_evidence_incomplete",
  pass: false,
  score_semantics: {
    candidate_product_score: "freshness-bound implementation estimate only",
    provisional_evidence_score: "compatibility alias for the implementation candidate, not release proof",
    release_evidence_score: "only floor-proven item contributions",
    go_rule: "20/20 items floor-proven at 48+ and release evidence score >= 950"
  },
  parts: reportParts,
  errors: []
};
report.errors = validate(report);
report.pass = report.errors.length === 0;

if (SELF_TEST) {
  if (report.errors.length === 0) {
    console.error(`[part1-4-scorecards] self-test ${SELF_TEST} was not detected`);
    process.exit(1);
  }
  console.log(`[part1-4-scorecards] self-test ${SELF_TEST} detected: ${report.errors.join("; ")}`);
} else {
  writeJson(OUT_JSON, report);
  fs.writeFileSync(OUT_MD, `${markdown(report)}\n`, "utf8");
  console.log(`[part1-4-scorecards] pass=${report.pass} ${report.parts.map((part) => `${part.part_id}:${part.candidate_product_score}/${part.release_evidence_score}`).join(" ")}`);
  if (!report.pass) process.exit(1);
}
