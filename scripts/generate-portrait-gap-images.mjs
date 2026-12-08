// Fills the portrait holes measured by portrait-gap-manifest, using the same
// gpt-image-2 path as generate-openai-part1-images.mjs.
//
//   node scripts/story/portrait-gap-manifest.mjs          # 먼저 공백을 잰다
//   node scripts/generate-portrait-gap-images.mjs --list   # 무엇을 만들지 본다
//   node scripts/generate-portrait-gap-images.mjs --dry-run
//   node scripts/generate-portrait-gap-images.mjs --id portrait_npc_cha_munsik_ch19_anchor
//   node scripts/generate-portrait-gap-images.mjs --limit 3
//
// 그 40개짜리 배치와 다른 점은 목록이 하드코딩이 아니라는 것이다. 대상은 발화하는
// (인물 x 챕터) 쌍 중 초상이 없는 것이고, 그 집합은 데이터에서 나온다 - WI-85 가
// 유령 17건을 캐스트에서 내리기 전까지 이 분모는 64였고 그중 상당수는 한 마디도
// 하지 않는 사람이었다. 말하지 않는 사람의 얼굴을 발주하지 않는다.
//
// 외형은 V1_CHARACTER_BIBLE 3-3 발주 시트에서만 가져온다. 행이 없으면 기존 초상·흉상의
// 챕터 변형으로 돌리고, 둘 다 없으면 만들지 않고 멈춘다. 없는 설정을 지어내면 그 인물은
// 두 얼굴을 갖게 된다.
//
// 바인딩까지 해야 화면에 닿는다. 이 저장소에서 이미지는 세 층이 일치할 때만 보인다 -
// 요구(챕터 art_key) · 공급(파일) · 바인딩(runtimeArtOverrides). 첫 판은 파일만 쓰고
// 끝냈는데 그러면 아무도 그 그림을 못 본다. donggrol-asset 스킬의 첫 문장이 그 말이다:
// 「Generated images that nobody bound are invisible.」
// P1 은 오버라이드 파일이 따로 있다(part1RuntimeArtOverrides.json). 둘 다 쓴다.
//
// 차문식 조항: canon 은 그의 얼굴을 CH19 전까지 어떤 자산에도 넣지 않는다
// (APR-P1-CANON-LOCK-002 §11). 이 스크립트는 ch19/ch20 만 만들며 그 이전 챕터의
// 차문식 항목은 목록에 있어도 거부한다.

import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST = path.join(ROOT, "docs", "story", "portrait-gap-manifest.json");
const IMAGES = path.join(ROOT, "public", "generated", "images");
const BACKUP = path.join(ROOT, "private", "generated", "backups", "portrait-gap");
const PROMPT_OUT = path.join(ROOT, "private", "prompts", "openai-image-batch", "portrait-gap");

const MODEL = "gpt-image-2";
const SIZE = "1024x1024";
const QUALITY = "medium";
const COMPRESSION = 82;

const WORLD = "Post-disaster South Korea, wet concrete and ash, fluorescent and emergency light. "
  + "Cinematic realistic, muted palette, film grain. Half-body front portrait, plain dark background. "
  + "No readable text, no logos, no watermark.";

function parseArgs(argv) {
  const a = { dryRun: false, list: false, id: "", limit: 0 };
  for (let i = 0; i < argv.length; i += 1) {
    const v = argv[i];
    if (v === "--dry-run") a.dryRun = true;
    else if (v === "--list") a.list = true;
    else if (v === "--id") a.id = argv[++i] ?? "";
    else if (v === "--limit") a.limit = Number(argv[++i] ?? 0);
    else throw new Error(`Unknown argument: ${v}`);
  }
  return a;
}

// 바이블의 「얼굴 인상」 칸에는 묘사와 함께 지시문이 섞여 있다 - 차문식 칸은
// 「얼굴을 CH19 전까지 그리지 않는다」 로 시작한다. 그건 발주 규칙이지 얼굴이 아니고,
// 그대로 넣으면 생성기에게 얼굴을 그리지 말라고 말하는 프롬프트가 된다.
const DIRECTIVE = /그리지 않는다|재생성|폐기|발주|금지|대상이다/;
const describeOnly = (cell) => String(cell)
  .split('**').join('')
  .split('。').join('. ')
  .split('. ')
  .filter((s) => s.trim() && !DIRECTIVE.test(s))
  .join('. ')
  .trim();

function buildPrompt(row) {
  const a = row.appearance;
  if (a) {
    return [
      `${row.name}, ${a.age} Korean.`,
      `Face: ${describeOnly(a.face)}`,
      `Wearing: ${describeOnly(a.outfit)}`,
      `Carrying: ${describeOnly(a.prop)}`,
      `Single accent colour: ${describeOnly(a.accent)}`,
      WORLD
    ].join(" ");
  }
  if (row.prior_art) {
    return [
      `${row.name}, Korean. Same face, hair, clothing and props as the existing portrait`,
      `${row.prior_art} - this is that character in a later chapter, not a new person.`,
      `Change only the lighting and mood to match ${row.chapter.toUpperCase()}.`,
      WORLD
    ].join(" ");
  }
  return null;
}

const OVERRIDES = [
  'packages/app-runtime/src/assets/runtimeArtOverrides.json',
  'packages/app-runtime/src/assets/part1RuntimeArtOverrides.json'
];

async function bind(asset, chapterId, isP1) {
  const files = isP1 ? OVERRIDES : [OVERRIDES[0]];
  const src = `/generated/images/${asset}.webp`;
  for (const file of files) {
    const raw = await fs.readFile(file, 'utf8');
    const doc = JSON.parse(raw);
    const CH = chapterId.toUpperCase();
    const hit = doc.mappings.find((x) => x.chapter_id === CH && (x.runtime_art_keys ?? []).includes(asset));
    if (hit) { if (hit.src === src) continue; hit.src = src; }
    else doc.mappings.push({ chapter_id: CH, runtime_art_keys: [asset], src });
    const CRLF = String.fromCharCode(13) + String.fromCharCode(10);
    const LF = String.fromCharCode(10);
    const nl = raw.includes(CRLF) ? CRLF : LF;
    await fs.writeFile(file, JSON.stringify(doc, null, 2).split(LF).join(nl) + nl, 'utf8');
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  let manifest;
  try {
    manifest = JSON.parse(await fs.readFile(MANIFEST, "utf8"));
  } catch {
    throw new Error("docs/story/portrait-gap-manifest.json 이 없다. 먼저 node scripts/story/portrait-gap-manifest.mjs 를 돌린다.");
  }

  let rows = manifest.rows ?? [];
  // canon 잠금: 차문식의 얼굴은 CH19 전에 존재하지 않는다.
  const blocked = rows.filter((r) => r.npc === "npc_cha_munsik" && Number(r.chapter.slice(2)) < 19);
  if (blocked.length) {
    for (const b of blocked) console.error(`거부: ${b.asset} - canon 이 CH19 전 차문식 얼굴을 금지한다`);
    rows = rows.filter((r) => !blocked.includes(r));
  }

  const withPrompt = rows.map((r) => ({ ...r, prompt: buildPrompt(r) }));
  const unusable = withPrompt.filter((r) => !r.prompt);
  let tasks = withPrompt.filter((r) => r.prompt);

  if (args.id) {
    const want = new Set(args.id.split(",").map((s) => s.trim()).filter(Boolean));
    tasks = tasks.filter((t) => want.has(t.asset));
  }
  if (args.limit > 0) tasks = tasks.slice(0, args.limit);

  await fs.mkdir(PROMPT_OUT, { recursive: true });
  await fs.writeFile(path.join(PROMPT_OUT, "manifest.generated.json"), JSON.stringify({
    generated_at: new Date().toISOString(),
    model: MODEL, size: SIZE, quality: QUALITY,
    source: "docs/story/portrait-gap-manifest.json",
    appearance_source: "V1_CHARACTER_BIBLE 3-3",
    count: tasks.length,
    refused_by_canon: blocked.map((b) => b.asset),
    no_appearance_basis: unusable.map((u) => u.asset),
    tasks: tasks.map((t) => ({ asset: t.asset, name: t.name, chapter: t.chapter, lines: t.lines, prompt: t.prompt }))
  }, null, 2) + String.fromCharCode(10), "utf8");

  if (args.list || args.dryRun) {
    console.log(`대상 ${tasks.length}건 (발화 줄 수 순)`);
    for (const t of tasks) {
      console.log(`\n[${t.asset}]  ${t.name} · ${t.chapter.toUpperCase()} · ${t.lines}줄`);
      console.log(`  ${t.prompt.slice(0, 170)}${t.prompt.length > 170 ? "..." : ""}`);
    }
    if (unusable.length) console.log(`\n외형 근거 없어 제외: ${unusable.map((u) => u.asset).join(", ")}`);
    console.log(`\n-> ${path.relative(ROOT, PROMPT_OUT)}/manifest.generated.json`);
    if (args.dryRun) console.log("DRY RUN - API 를 호출하지 않았다.");
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("OPENAI_API_KEY 가 없다. 현재 PowerShell 세션에 설정한다 - 파일에 두지 않는다.");
    console.error("발주 문안은 이미 아래에 있으므로 키만 있으면 바로 돌아간다:");
    console.error(`  ${path.relative(ROOT, PROMPT_OUT)}/manifest.generated.json`);
    process.exit(2);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const t of tasks) {
    const body = {
      model: MODEL, prompt: t.prompt, n: 1, size: SIZE, quality: QUALITY,
      output_format: "webp", output_compression: COMPRESSION
    };
    const res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const text = await res.text();
    let payload;
    try { payload = JSON.parse(text); } catch { throw new Error(`non-JSON (${res.status}): ${text.slice(0, 300)}`); }
    if (!res.ok) throw new Error(`OpenAI ${res.status} for ${t.asset}: ${payload?.error?.message ?? ""}`);
    const first = payload?.data?.[0];
    let bytes;
    if (first?.b64_json) bytes = Buffer.from(first.b64_json, "base64");
    else if (first?.url) bytes = Buffer.from(await (await fetch(first.url)).arrayBuffer());
    else throw new Error(`no image payload for ${t.asset}`);

    const target = path.join(IMAGES, `${t.asset}.webp`);
    try {
      await fs.access(target);
      const dest = path.join(BACKUP, stamp, `${t.asset}.webp`);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.copyFile(target, dest);
    } catch { /* 없던 파일이면 백업할 것도 없다 */ }
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, bytes);
    await bind(t.asset, t.chapter, Number(t.chapter.slice(2)) <= 5);
    console.log(`  ${t.asset}.webp  ${(bytes.length / 1024).toFixed(0)} KB  · 바인딩 완료`);
  }
  console.log(`
${tasks.length}건 생성·바인딩. 확인: node scripts/story/portrait-gap-manifest.mjs 그리고 donggrol-asset 감사`);
}

main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; });
