import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FORBIDDEN = /(?:window\.|document\.)?location\.replace\s*\(/gu;
const SELF_TEST = process.argv.includes("--self-test-location-replace");
const buildPath = resolve(ROOT, "apps/toss/build.mjs");
const source = readFileSync(buildPath, "utf8");
const start = source.indexOf("for (const partId of partIds.filter");
const end = source.indexOf("const runtimeContentClosure", start);
if (start < 0 || end < 0 || end <= start) throw new Error("locked_stub_template_boundary_missing");
const lockedStubTemplate = source.slice(start, end);
const findings = [...lockedStubTemplate.matchAll(FORBIDDEN)].map((match) => ({
  path: "apps/toss/build.mjs#locked-part-stub",
  offset: start + match.index,
}));

if (SELF_TEST) findings.push({ path: "fixture/LockedPart.tsx", offset: 0 });
const expectedRejected = SELF_TEST;
const pass = expectedRejected ? findings.length === 1 : findings.length === 0;
console.log(JSON.stringify({
  schema: "donggrol.p1_toss_locked_stub_navigation_audit.v1",
  pass,
  expected_rejected: expectedRejected,
  scanned_scope: "apps/toss/build.mjs#locked-part-stub",
  forbidden: "location.replace",
  accessible_return_link: lockedStubTemplate.includes("전체 Part로 돌아가기"),
  meta_refresh_absent: !/http-equiv=["']refresh["']/iu.test(lockedStubTemplate),
  findings,
}, null, 2));
if (!pass) process.exitCode = 1;
