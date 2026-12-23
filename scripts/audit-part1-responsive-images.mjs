import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
const root=process.cwd(); const sha=(b)=>createHash("sha256").update(b).digest("hex");
const registry=JSON.parse(readFileSync(path.join(root,"packages/app-runtime/src/assets/part1ResponsiveImageManifest.json"),"utf8"));
assert.equal(registry.schema,"donggrol.p1_responsive_image_manifest.v1"); assert.equal(registry.sources,13); assert.equal(registry.candidates,39);
for(const row of registry.rows){ assert.match(row.source_runtime_path,/\.jpg$/u); assert.equal(row.candidates.length,3); assert.equal(new Set(row.candidates.map(c=>c.width)).size,3); for(const c of row.candidates){ const f=path.join(root,"public",c.runtime_path.slice(1)); const b=readFileSync(f); const m=await sharp(b).metadata(); assert.equal(m.format,"webp"); assert.equal(m.width,c.width); assert.equal(m.height,c.height); assert.equal(statSync(f).size,c.bytes); assert.equal(sha(b),c.sha256); assert.ok(c.width<=row.source_width); }}
const runtime=readFileSync(path.join(root,"packages/app-runtime/src/assets/runtimeMedia.tsx"),"utf8"); assert.match(runtime,/srcSet/u); assert.match(runtime,/sizes: RESPONSIVE_IMAGE_SIZES/u); assert.match(runtime,/decoding="async"/u); assert.match(runtime,/resolveRuntimeAssetUrl\(candidate\.runtime_path\)/u);
console.log(JSON.stringify({pass:true,sources:registry.sources,candidates:registry.candidates,no_upscale:true},null,2));
