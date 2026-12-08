import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (file) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const [prologue, serviceInfo, noticesText, rightsText, indexText, viteConfig] = await Promise.all([
  read("apps/part1/src/screens/PrologueScreen.tsx"),
  read("public/service-info.html"),
  read("public/third-party-notices.json"),
  read("public/media-rights.json"),
  read("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"),
  read("apps/shared/createGameViteConfig.ts"),
]);
const notices = JSON.parse(noticesText);
const rights = JSON.parse(rightsText);
const index = JSON.parse(indexText);

for (const token of [
  "무료·무광고",
  "계정, 로그인, 결제 기능이 없습니다",
  "로컬 저장소에만 보관",
  "개인 식별 정보를 서버로 전송하거나 분석하지 않습니다",
  "콘텐츠 경고",
  "제3자 소프트웨어/SBOM",
  '<a href="/media-rights.json">미디어 권리 선언</a>',
]) assert.ok(serviceInfo.includes(token), token);
assert.equal(/<form\b|analytics|googletag|doubleclick|advertis/iu.test(serviceInfo), false);
assert.ok(prologue.includes('href="/service-info.html"'));
assert.equal(notices.schema, "donggrol.p1_public_oss_sbom.v1");
assert.equal(notices.packages, notices.rows.length);
assert.ok(notices.packages > 0);
assert.equal(rights.schema, "donggrol.p1_public_media_rights.v1");
assert.equal(rights.closure_sha256, index.closure_sha256);
assert.equal(rights.files, index.files);
assert.equal(rights.counts.video, 0);
for (const file of ["service-info.html", "third-party-notices.json", "media-rights.json"]) {
  assert.ok(viteConfig.includes(`"${file}"`), `${file}:copy`);
  assert.ok(viteConfig.includes(`"/${file}"`), `${file}:serve`);
}
console.log(JSON.stringify({
  pass: true,
  public_pages: 3,
  sbom_packages: notices.packages,
  media_files: rights.files,
  media_closure_sha256: rights.closure_sha256,
  analytics: 0,
  forms: 0,
  vite_copy_and_serve: true,
}, null, 2));
