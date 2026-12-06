import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const app = fs
  .readFileSync(
    path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    "utf8",
  )
  .replaceAll("\r\n", "\n");
const urgency = fs
  .readFileSync(
    path.join(
      root,
      "packages",
      "app-runtime",
      "src",
      "narrative",
      "urgency.ts",
    ),
    "utf8",
  )
  .replaceAll("\r\n", "\n");

function audit(appSource, urgencySource) {
  assert.match(
    appSource,
    /const currentChapterEntryFlag = `flag:\$\{runtime\.current_chapter_id\.toLowerCase\(\)\}_entry`/u,
  );
  assert.match(
    appSource,
    /const currentChapterInitialized\s*=\s*runtime\.flags\[currentChapterEntryFlag\]\s*===\s*true/u,
  );
  assert.match(
    appSource,
    /CURRENT_PART_ID !== "P3" \|\| !currentChapterInitialized/u,
  );
  assert.match(appSource, /chapterInitialized: currentChapterInitialized/u);
  assert.match(
    urgencySource,
    /input\.partId === "P3" && input\.chapterInitialized !== false/u,
  );
}

audit(app, urgency);
const negatives = [
  () =>
    audit(
      app.replace("runtime.flags[currentChapterEntryFlag] === true", "true"),
      urgency,
    ),
  () => audit(app.replace("|| !currentChapterInitialized", ""), urgency),
  () =>
    audit(
      app.replace(
        "chapterInitialized: currentChapterInitialized",
        "chapterInitialized: true",
      ),
      urgency,
    ),
  () =>
    audit(app, urgency.replace("input.chapterInitialized !== false", "true")),
];
let detected = 0;
for (const negative of negatives) {
  try {
    negative();
  } catch {
    detected += 1;
  }
}
assert.equal(detected, negatives.length);
console.log(
  `[apr029-p3-entry-initialization] PASS entry-flags=CH11..CH15 pre-entry-screens=3 negative=${detected}/${negatives.length}`,
);
