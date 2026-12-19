// Is the picture the player sees the picture that exists on disk?
//
//   node scripts/story/verify-art-binding.mjs
//   node scripts/story/verify-art-binding.mjs --list
//
// In this repo an image reaches the screen only when three layers agree: the chapter
// asks for an art_key, a file exists, and an override maps one to the other. The
// donggrol-asset skill's first line is the whole problem - "Generated images that
// nobody bound are invisible."
//
// The failure this catches is the opposite and worse: an override that points at a
// PLACEHOLDER .svg while the finished raster sits in the same directory under the
// same name. The art was made, delivered, and never seen. Twenty such bindings were
// live across CH01-CH05 - every P1 chapter background was showing a placeholder.
//
// TWO OVERRIDE FILES, and that is the part that hides it:
//
//   packages/app-runtime/src/assets/runtimeArtOverrides.json        P2-P4
//   packages/app-runtime/src/assets/part1RuntimeArtOverrides.json   P1
//
// apps/part1 resolves through the second one (part1RuntimeAssetUrls.ts:1). The skill's
// own audit reads only the first, so it reported rebind-only 0 while ten P1 bindings
// were still pointing at placeholders. Same shape as every other miss in this repo:
// the set being checked was chosen by a list rather than by what actually runs.
//
// Read-only.

import fs from 'node:fs';
import path from 'node:path';

const LIST = process.argv.includes('--list');
const IMAGES = 'public/generated/images';
const OVERRIDES = [
  'packages/app-runtime/src/assets/runtimeArtOverrides.json',
  'packages/app-runtime/src/assets/part1RuntimeArtOverrides.json'
];
const RASTER = ['webp', 'png', 'jpg', 'jpeg'];

const have = new Set(fs.existsSync(IMAGES) ? fs.readdirSync(IMAGES) : []);
const shadowed = [];
const broken = [];
let mappings = 0;

for (const file of OVERRIDES) {
  if (!fs.existsSync(file)) continue;
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const m of doc.mappings ?? []) {
    mappings += 1;
    const src = String(m.src ?? '');
    const name = src.split('/').pop();
    if (!name) continue;
    if (!have.has(name)) {
      broken.push({ file, chapter: m.chapter_id, keys: m.runtime_art_keys ?? [], src });
      continue;
    }
    if (!name.endsWith('.svg')) continue;
    const base = name.replace(/\.svg$/, '');
    const raster = RASTER.map((e) => `${base}.${e}`).find((n) => have.has(n));
    if (raster) shadowed.push({ file, chapter: m.chapter_id, keys: m.runtime_art_keys ?? [], src, raster });
  }
}

// 술어가 실제로 발화하는지 확인한다. 잡을 것이 없는 검사는 0 을 찍고도 아무 말을 안 한다.
const selfTest = [];
{
  const probe = 'bg_ch01_yeouido_ash_primary';
  const rasterExists = RASTER.some((e) => have.has(`${probe}.${e}`));
  const svgExists = have.has(`${probe}.svg`);
  if (!rasterExists || !svgExists) {
    selfTest.push(`${probe} 의 svg/raster 쌍이 없어 자체검사를 할 수 없다 - 이 검사기가 무엇을 잡는지 증명되지 않았다`);
  }
}

if (LIST) {
  shadowed.forEach((s) => console.log(`  SHADOWED ${path.basename(s.file)} ${s.chapter} ${s.keys.join(',')}\n      ${s.src}\n   -> ${s.raster}`));
  broken.forEach((b) => console.log(`  BROKEN   ${path.basename(b.file)} ${b.chapter} ${b.keys.join(',')}  ${b.src}`));
} else {
  shadowed.slice(0, 8).forEach((s) => console.log(`  SHADOWED ${s.chapter} ${s.keys.join(',')}  ${s.src} -> ${s.raster}`));
  broken.slice(0, 8).forEach((b) => console.log(`  BROKEN   ${b.chapter} ${b.keys.join(',')}  ${b.src}`));
}

console.log(`오버라이드 매핑 ${mappings} · 이미지 파일 ${have.size}`);
console.log(`술어 자체검사 실패                : ${selfTest.length}   (gate: must be 0)`);
selfTest.forEach((s) => console.log(`    ${s}`));
console.log(`완성본이 있는데 자리표시자에 묶임  : ${shadowed.length}   (gate: must be 0)`);
console.log(`파일이 없는 곳을 가리키는 바인딩   : ${broken.length}   (gate: must be 0)`);
process.exit(selfTest.length + shadowed.length + broken.length > 0 ? 1 : 0);
