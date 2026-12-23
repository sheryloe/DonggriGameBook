import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const apply = process.argv.includes("--apply");
const root = process.cwd();

const specs = [
  {
    relative: "apps/toss/toss-build-contract.mjs",
    sha256: "cbc4b5787d22f92a1732df1b00c42f8c083cc3cdcef4576aa5de8b336ac06d79",
    replacements: [
      [
        `export function tossPartEntryPlugin(partId) {`,
        `const TOSS_GENERIC_ENTRY = "/src/main.tsx";
const TOSS_PART1_ENTRY = "/src/part1-main.tsx";

export function transformTossPartEntryHtml(html, partId) {
  if (partId !== "P1") return html;
  const sourceEntryCount = html.split(TOSS_GENERIC_ENTRY).length - 1;
  if (sourceEntryCount !== 1) {
    throw new Error(\`toss_part_entry_source_count_invalid:\${sourceEntryCount}\`);
  }
  return html.replace(TOSS_GENERIC_ENTRY, TOSS_PART1_ENTRY);
}

export function transformTossDevIndexHtml(html, originalUrl = "") {
  return /(?:\\?|&)part=P1(?:&|$)/u.test(originalUrl)
    ? transformTossPartEntryHtml(html, "P1")
    : html;
}

export function tossPartEntryPlugin(partId) {`
      ],
      [
        `        if (partId !== "P1") return html;
        return html.replace("/src/part-main.tsx", "/src/part1-main.tsx");`,
        `        return transformTossPartEntryHtml(html, partId);`
      ]
    ]
  },
  {
    relative: "apps/toss/vite.config.ts",
    sha256: "ceb1dd0c55958255d60bdc32522832d0438a97f1b6ed5a07871b81a54a26e5a5",
    replacements: [
      [
        `import { resolveTossBuildContract } from "./toss-build-contract.mjs";`,
        `import {
  resolveTossBuildContract,
  transformTossDevIndexHtml
} from "./toss-build-contract.mjs";`
      ],
      [
        `          const originalUrl = context.originalUrl ?? "";
          return /(?:\\?|&)part=P1(?:&|$)/u.test(originalUrl)
            ? html.replace("/src/part-main.tsx", "/src/part1-main.tsx")
            : html;`,
        `          return transformTossDevIndexHtml(html, context.originalUrl ?? "");`
      ]
    ]
  },
  {
    relative: "apps/toss/src/toss-shell.test.mjs",
    sha256: "77a724426da03bbcea7228237e802ff36e479a22fe632a2be81c10f787f50c0c",
    replacements: [
      [
        `  resolveTossBuildContract,
  resolveTossTechnicalOutRoot,
  validateTossTechnicalBundleAuthority,`,
        `  resolveTossBuildContract,
  resolveTossTechnicalOutRoot,
  transformTossDevIndexHtml,
  validateTossTechnicalBundleAuthority,`
      ],
      [
        `test("P1 build entry replaces only the Part runtime script", () => {
  const html = '<script type="module" src="/src/part-main.tsx"></script>';
  assert.match(tossPartEntryPlugin("P1").transformIndexHtml.handler(html), /part1-main\\.tsx/u);
  assert.equal(tossPartEntryPlugin("P2").transformIndexHtml.handler(html), html);
});`,
        `test("P1 build and dev entries replace the actual index runtime script", async () => {
  const html = await readFile(resolve(workspaceRoot, "apps/toss/index.html"), "utf8");
  const buildHtml = tossPartEntryPlugin("P1").transformIndexHtml.handler(html);
  const devHtml = transformTossDevIndexHtml(html, "/?part=P1");
  assert.match(buildHtml, /src\\/part1-main\\.tsx/u);
  assert.doesNotMatch(buildHtml, /src\\/main\\.tsx/u);
  assert.equal(devHtml, buildHtml);
  assert.equal(transformTossDevIndexHtml(html, "/?part=P2"), html);
  assert.equal(tossPartEntryPlugin("P2").transformIndexHtml.handler(html), html);
  assert.throws(
    () => tossPartEntryPlugin("P1").transformIndexHtml.handler("<main>missing entry</main>"),
    /toss_part_entry_source_count_invalid:0/u
  );
});`
      ]
    ]
  }
];

function sha256(bytes) {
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
  const actual = sha256(bytes);
  if (actual !== spec.sha256) {
    throw new Error(`sha256_drift:${spec.relative}:expected=${spec.sha256}:actual=${actual}`);
  }
  let output = bytes.toString("utf8");
  for (const [before, after] of spec.replacements) {
    output = replaceOnce(output, before, after, spec.relative);
  }
  return { ...spec, absolute, output, afterSha256: sha256(Buffer.from(output, "utf8")) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.absolute, item.output, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_toss_entry_source_fix.v1",
  mode: apply ? "apply" : "dry-run",
  files: prepared.map(({ relative, sha256: beforeSha256, afterSha256 }) => ({
    relative,
    before_sha256: beforeSha256,
    after_sha256: afterSha256
  }))
}, null, 2));
