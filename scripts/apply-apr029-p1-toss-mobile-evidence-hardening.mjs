import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const apply = process.argv.includes("--apply");
const root = process.cwd();

const specs = [
  {
    relative: "scripts/qa-apr029-p1-toss-readback-mobile.mjs",
    sha256: "deccfd5e069c819e15e671f879ea1da2d9bebffa2f67d092e024a4aef9ba02c6",
    replacements: [
      [
        `import assert from "node:assert/strict";
import fs from "node:fs";
import fsp from "node:fs/promises";
import net from "node:net";
import path from "node:path";`,
        `import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";`
      ],
      [
        `const outputDir = path.join(root, "output", "apr029-p1-toss-readback-mobile");
const chromePath = process.env.APR029_CHROME_PATH ?? "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe";`,
        `const outputRoot = path.join(root, "output", "apr029-p1-toss-readback-mobile");
const attemptId = process.env.APR029_ATTEMPT_ID
  ?? new Date().toISOString().replace(/[:.]/gu, "-");
const outputDir = path.join(outputRoot, attemptId);
const chromePath = process.env.APR029_CHROME_PATH ?? "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe";`
      ],
      [
        `let viteChild = null;
let chromeChild = null;`,
        `let viteChild = null;
let chromeChild = null;
let profileDir = null;`
      ],
      [
        `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));`,
        `const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");`
      ],
      [
        `function cleanup() {
  stopTree(chromeChild);
  stopTree(viteChild);
  chromeChild = null;
  viteChild = null;
}`,
        `function cleanup() {
  stopTree(chromeChild);
  stopTree(viteChild);
  chromeChild = null;
  viteChild = null;
  if (profileDir) {
    const resolvedProfile = path.resolve(profileDir);
    const safeParent = path.resolve(os.tmpdir());
    const safeName = path.basename(resolvedProfile).startsWith("donggrol-apr029-p1-toss-");
    if (path.dirname(resolvedProfile) === safeParent && safeName) {
      fs.rmSync(resolvedProfile, { recursive: true, force: true });
    }
    profileDir = null;
  }
}`
      ],
      [
        `const profileDir = path.join(outputDir, \`chrome-profile-\${debugPort}\`);
await fsp.mkdir(profileDir, { recursive: true });`,
        `profileDir = await fsp.mkdtemp(path.join(os.tmpdir(), "donggrol-apr029-p1-toss-"));`
      ],
      [
        `  const screenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, fromSurface: true });
  const screenshotName = \`p1-toss-readback-salvage-\${width}x\${viewportHeight}.png\`;
  await fsp.writeFile(path.join(outputDir, screenshotName), Buffer.from(screenshot.data, "base64"));
  metrics.screenshot = screenshotName;`,
        `  const screenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, fromSurface: true });
  const screenshotName = \`p1-toss-readback-salvage-\${width}x\${viewportHeight}.png\`;
  const screenshotBytes = Buffer.from(screenshot.data, "base64");
  await fsp.writeFile(path.join(outputDir, screenshotName), screenshotBytes);
  metrics.screenshot = screenshotName;
  metrics.screenshot_bytes = screenshotBytes.length;
  metrics.screenshot_sha256 = sha256(screenshotBytes);`
      ],
      [
        `const immediateScreenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, fromSurface: true });
immediateMetrics.screenshot = \`p1-toss-readback-immediate-390x\${viewportHeight}.png\`;
await fsp.writeFile(path.join(outputDir, immediateMetrics.screenshot), Buffer.from(immediateScreenshot.data, "base64"));`,
        `const immediateScreenshot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, fromSurface: true });
immediateMetrics.screenshot = \`p1-toss-readback-immediate-390x\${viewportHeight}.png\`;
const immediateScreenshotBytes = Buffer.from(immediateScreenshot.data, "base64");
await fsp.writeFile(path.join(outputDir, immediateMetrics.screenshot), immediateScreenshotBytes);
immediateMetrics.screenshot_bytes = immediateScreenshotBytes.length;
immediateMetrics.screenshot_sha256 = sha256(immediateScreenshotBytes);`
      ],
      [
        `  schema: "donggrol.apr029.p1_toss_readback_mobile_qa.v1",
  generated_at: new Date().toISOString(),`,
        `  schema: "donggrol.apr029.p1_toss_readback_mobile_qa.v1",
  attempt_id: attemptId,
  attempt_dir: path.relative(root, outputDir).replaceAll("\\\\", "/"),
  generated_at: new Date().toISOString(),`
      ],
      [
        `console.log(\`[apr029-p1-toss-readback-mobile] pass=\${report.pass} samples=\${samples.filter((sample) => sample.pass).length}/\${samples.length} viewports=\${viewports.join(",")} physical=false human=false production-ad=false\`);`,
        `console.log(\`[apr029-p1-toss-readback-mobile] pass=\${report.pass} samples=\${samples.filter((sample) => sample.pass).length}/\${samples.length} viewports=\${viewports.join(",")} attempt=\${attemptId} physical=false human=false production-ad=false\`);`
      ]
    ]
  },
  {
    relative: "package.json",
    sha256: "ef30a16f9caab13434934d14ffd1b3cf07267307160a21c8be7e37d135c2a36b",
    replacements: [
      [
        `    "qa:apr029:p1-consequence-readback": "node scripts/audit-apr029-p1-consequence-readback-v2.mjs && node scripts/audit-apr029-p1-extraction-outcome-copy-v4.mjs && npx tsx scripts/test-apr029-p1-readback-runtime.tsx",
    "qa:apr029:ch20-ending-audio":`,
        `    "qa:apr029:p1-consequence-readback": "node scripts/audit-apr029-p1-consequence-readback-v2.mjs && node scripts/audit-apr029-p1-extraction-outcome-copy-v4.mjs && npx tsx scripts/test-apr029-p1-readback-runtime.tsx",
    "qa:apr029:p1-toss-readback-mobile": "node scripts/qa-apr029-p1-toss-readback-mobile.mjs",
    "qa:apr029:p1-toss-readback-mobile-negative": "node scripts/qa-apr029-p1-toss-readback-mobile.mjs --self-test",
    "qa:apr029:ch20-ending-audio":`
      ]
    ]
  }
];

function hash(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, relative) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`replacement_contract_failed:${relative}`);
  }
  return source.slice(0, first) + after + source.slice(first + before.length);
}

const prepared = specs.map((spec) => {
  const absolute = path.join(root, spec.relative);
  const bytes = fs.readFileSync(absolute);
  const actual = hash(bytes);
  if (actual !== spec.sha256) {
    throw new Error(`sha256_drift:${spec.relative}:expected=${spec.sha256}:actual=${actual}`);
  }
  let output = bytes.toString("utf8");
  for (const [before, after] of spec.replacements) {
    output = replaceOnce(output, before, after, spec.relative);
  }
  return { ...spec, absolute, output, afterSha256: hash(Buffer.from(output, "utf8")) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.absolute, item.output, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_p1_toss_mobile_evidence_hardening.v1",
  mode: apply ? "apply" : "dry-run",
  files: prepared.map(({ relative, sha256: beforeSha256, afterSha256 }) => ({
    relative,
    before_sha256: beforeSha256,
    after_sha256: afterSha256
  }))
}, null, 2));
