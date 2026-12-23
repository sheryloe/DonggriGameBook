import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "scripts", "qa-apr029-p1-toss-readback-mobile.mjs");
const expectedSourceSha256 = "e14ca4c1c21cb04d651febd0f0c98c85550668e97e3ef60b6ff24daab6854641";
const apply = process.argv.includes("--apply");
const before = 'await waitForHttp(baseUrl, (html) => html.includes("/src/part-main.tsx"));';
const after = 'await waitForHttp(baseUrl, (html) => html.includes("/src/part1-main.tsx"));';
const raw = fs.readFileSync(target, "utf8");
const sourceSha256 = crypto.createHash("sha256").update(raw).digest("hex");
if (sourceSha256 !== expectedSourceSha256) throw new Error(`source SHA drift: ${sourceSha256}`);
if (raw.split(before).length - 1 !== 1) throw new Error("expected one P1 transformed entry predicate");
const output = raw.replace(before, after);
const outputSha256 = crypto.createHash("sha256").update(output).digest("hex");
if (apply) fs.writeFileSync(target, output, "utf8");
console.log(JSON.stringify({ schema: "donggrol.apr029.cdp_identity_fix.v1", source_sha256: sourceSha256, output_sha256: outputSha256, applied: apply }, null, 2));
