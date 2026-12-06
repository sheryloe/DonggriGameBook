// WI-39 gate: does a prompt put a chapter in the wrong place?
//
//   node scripts/story/verify-prompt-geography.mjs
//
// CH18 (소금 정거장) and CH19 (동해 전초기지) both carried a story_hook saying the
// scene was "서울의 마지막 선별 구역". Neither is in Seoul - P4 runs along the Dokdo
// approach. It arrived by template: the two hooks were byte-identical, and CH20
// carried the same template with the right geography, so the correct wording
// already existed one chapter over.
//
// Templates are why this needs a gate rather than a one-time fix. Three hooks are
// shared across ten manifests (4 + 4 + 2). Re-stamping any of them can put the
// wrong region back, and a prompt is not something a player ever sees fail - it
// silently generates the wrong picture.
//
// The rule is narrow on purpose: only P4 chapters, only the word Seoul. Seoul is
// correct all over P1 (Yeouido, the southward corridor) and this must not flag it.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = 'private/prompts/antigravity/chapters';
const FORBIDDEN = [
  { region: /^CH(1[6-9]|20)_/, word: '서울', why: 'P4 runs along the Dokdo approach, not Seoul' }
];

const walk = (dir) => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
};

let offences = 0;
let scanned = 0;
for (const d of fs.readdirSync(ROOT)) {
  const full = path.join(ROOT, d);
  if (!fs.statSync(full).isDirectory()) continue;
  for (const rule of FORBIDDEN) {
    if (!rule.region.test(d)) continue;
    for (const f of walk(full)) {
      scanned += 1;
      const raw = fs.readFileSync(f, 'utf8');
      if (!raw.includes(rule.word)) continue;
      offences += 1;
      console.log(`  ${f.split(path.sep).join('/')}`);
      console.log(`      says "${rule.word}" - ${rule.why}`);
    }
  }
}

// Templates are the delivery mechanism, so report how concentrated they are.
//
// Counted over CANONICAL directories only. Twelve chapters carry a second, stale
// prompt directory (docs/story/prompt-dir-duplicates.json); including those would
// inflate the sharing count with folders nothing generates from.
//
// Fixing the geography of a shared hook only peels one layer. The original defect
// was "two chapters say the same sentence" - CH18 and CH19 both became "the LAST
// screening zone on the Dokdo approach", and only one of them can be the last.
// Uniqueness is therefore reported separately from correctness.
let stale = new Set();
try {
  const dupes = JSON.parse(fs.readFileSync('docs/story/prompt-dir-duplicates.json', 'utf8'));
  stale = new Set(dupes.rows.flatMap((r) => r.candidates.filter((c) => c.packaged_assets_matching_slug === 0).map((c) => c.dir)));
} catch { /* inventory not built yet - count everything */ }

const hooks = new Map();
for (const d of fs.readdirSync(ROOT)) {
  if (stale.has(d)) continue;
  const f = path.join(ROOT, d, 'chapter_manifest.json');
  if (!fs.existsSync(f)) continue;
  const h = String(JSON.parse(fs.readFileSync(f, 'utf8')).story_hook ?? '');
  if (!hooks.has(h)) hooks.set(h, []);
  hooks.get(h).push(d);
}
const shared = [...hooks.values()].filter((v) => v.length > 1);

// A chapter title lives in THREE places: the chapter JSON, chapters.index.json,
// and the prompt manifest. WI-27 fixed the first two and left the third, so five
// chapters kept a stale title where the art gets generated from.
//
// CH14 is the one to remember: its canonical directory is CH14_medical_substation
// while canon calls the chapter 해무 변전소 - and the STALE directory is
// CH14_sea_fog_grid. Picking the canonical folder by which name reads right would
// have chosen the dead one. Only the packaged-asset match gets it right.
let titleMismatch = 0;
for (const d of fs.readdirSync(ROOT)) {
  if (stale.has(d)) continue;
  const f = path.join(ROOT, d, 'chapter_manifest.json');
  if (!fs.existsSync(f)) continue;
  const m = JSON.parse(fs.readFileSync(f, 'utf8'));
  const cid = 'ch' + (d.match(/^CH(\d\d)/) ?? [])[1];
  const dataPath = `private/content/data/chapters/${cid}.json`;
  if (!fs.existsSync(dataPath)) continue;
  const dataTitle = JSON.parse(fs.readFileSync(dataPath, 'utf8')).title;
  const promptTitle = m.chapter_title ?? m.title ?? m.name_ko ?? null;
  if (promptTitle && promptTitle !== dataTitle) {
    titleMismatch += 1;
    console.log(`  ${d}  prompt says "${promptTitle}", chapter data says "${dataTitle}"`);
  }
}

console.log(`P4 prompt files scanned : ${scanned}`);
console.log(`prompt/data title mismatches: ${titleMismatch}   (gate: must be 0)`);
console.log(`wrong-region mentions   : ${offences}   (gate: must be 0)`);
console.log(`canonical chapters               : ${[...hooks.values()].reduce((a, v) => a + v.length, 0)}`);
console.log(`story_hooks shared by more than one: ${shared.length} templates covering ${shared.reduce((a, v) => a + v.length, 0)} chapters   (not a failure - see header)`);
shared.forEach((v) => console.log(`    ${v.join(', ')}`));

process.exit(offences + titleMismatch > 0 ? 1 : 0);
