#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildPart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-closing-scenes");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-closing-scenes";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const readLf = (relative) => readText(relative).replaceAll("\r\n", "\n");
const textBuffer = (relative, body) => Buffer.from(readText(relative).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

const closingScenes = {
  P1_END_MIRROR_WITNESS: {
    human_cost: "숨은 기록과 증거를 끝까지 들고 나온 대가로, 우회 회선에 남은 흔적은 일행의 위치와 증언자들의 안전을 함께 위협하게 됐다.",
    surviving_relationship: [
      "김아라는 자신을 구한 서지훈 곁에서 더는 설계자의 언어 뒤에 숨지 않고, 회수된 이름들이 실제 사람에게 돌아가도록 증언하겠다고 약속한다.",
      "두 사람 사이에는 구조자와 구조 대상이 아니라, 같은 기록에 책임을 지는 불편한 동맹이 남았다.",
    ],
    carry_question: "하항에서 이 증언을 누구에게 맡겨야 기록이 다시 선별 명단으로 변하지 않고, 그 이름들을 끝까지 지킬 수 있을까?",
  },
  P1_END_SIGNAL_KEEPERS: {
    human_cost: "기록과 사람을 함께 살렸지만, 선별 회선을 잠근 순간 회선 밖의 구조 요청에는 즉시 답할 수 없다는 대가도 떠안았다.",
    surviving_relationship: [
      "김아라는 보존한 신호를 품고 서지훈 일행과 남하하며, 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 말한다.",
      "살아남은 관계는 완전한 신뢰가 아니라, 회선의 열쇠를 서로 감시하며 나누어 드는 공동 책임에 가깝다.",
    ],
    carry_question: "하항의 제한된 통로 앞에서 누가 이 열쇠를 맡고, 언제 잠금을 풀어야 더 적은 이름이 지워질까?",
  },
  P1_END_SMUGGLER_TIDE: {
    human_cost: "위조와 우회는 일행을 살렸지만, 공적인 증거 사슬과 공동체의 신뢰에는 되돌리기 어려운 흠집을 남겼다.",
    surviving_relationship: [
      "정노아의 우회망과 맺은 관계는 호의가 아니라 서로의 약점과 빚을 기억하는 거래 동맹으로 이어진다.",
      "서지훈은 공식 명단 밖에서도 사람이 살아남을 수 있음을 확인했지만, 그 길이 또 다른 선별권이 될 수 있다는 불안을 떨치지 못한다.",
    ],
    carry_question: "하항에서 위조 통행권의 빚을 누구에게 갚고, 비공식 통로가 닫히기 전에 거래를 증언 가능한 약속으로 바꿀 수 있을까?",
  },
  P1_END_CONTROLLED_PASSAGE: {
    human_cost: "잠긴 회선과 정리된 명단은 대열을 살렸지만, 명단 밖에서 기다리던 사람들의 사정은 질서라는 말 아래 다시 밀려났다.",
    surviving_relationship: [
      "살아남은 동행들은 서지훈의 판단 덕분에 통로를 건넜으면서도, 다음에는 자신이 명단 밖에 설 수 있다는 사실을 알고 있다.",
      "그들 사이에는 질서에 대한 안도와 선별 기준에 대한 불신이 동시에 남았다.",
    ],
    carry_question: "하항에서도 통제를 유지해야 한다면, 누가 명단의 기준을 검증하고 누락된 이름에 책임질 것인가?",
  },
  P1_END_ASHEN_ESCAPE: {
    human_cost: "급한 탈출 속에서 기록과 구조는 같은 무게로 지켜지지 못했고, 누가 남았으며 무엇을 놓쳤는지 확인할 시간조차 사라졌다.",
    surviving_relationship: [
      "남은 동행들은 서로의 이름과 마지막으로 들은 호출을 기억나는 순서대로 적으며, 적어도 서로를 잃어버린 숫자로 만들지는 않기로 한다.",
      "서지훈과 생존자들 사이에는 승리의 결속 대신, 확인하지 못한 사람들을 함께 기억해야 한다는 무거운 약속이 남았다.",
    ],
    carry_question: "하항에서 이 탈출의 공백과 상처를 어떻게 증언해야 소문으로 버려지지 않고 다시 구조의 근거가 될 수 있을까?",
  },
};

function buildMutations() {
  const outputs = new Map();
  const privateChapter = JSON.parse(readText("private/content/data/chapters/ch05.json"));
  privateChapter.ending_matrix = privateChapter.ending_matrix.map((rule) => ({
    ending_id: rule.ending_id,
    title: rule.title,
    summary: rule.summary,
    closing_scene: closingScenes[rule.ending_id],
    priority: rule.priority,
    hint: rule.hint,
    conditions: rule.conditions,
  }));
  if (privateChapter.ending_matrix.some((rule) => !rule.closing_scene)) throw new Error("unknown_ending_id");
  outputs.set("private/content/data/chapters/ch05.json", textBuffer("private/content/data/chapters/ch05.json", jsonText(privateChapter)));

  const runtimePack = JSON.parse(readText("public/runtime-content/game-content-pack.json"));
  const p2p4Before = sha256(JSON.stringify(Object.keys(runtimePack.chapters).filter((id) => !["CH01", "CH02", "CH03", "CH04", "CH05"].includes(id)).sort().map((id) => [id, runtimePack.chapters[id]])));
  runtimePack.chapters.CH05.ending_matrix = structuredClone(privateChapter.ending_matrix);
  const packBody = textBuffer("public/runtime-content/game-content-pack.json", jsonText(runtimePack));
  outputs.set("public/runtime-content/game-content-pack.json", packBody);
  const split = buildPart1RuntimeContentFiles(runtimePack, packBody);
  for (const [relative, body] of [
    ["public/runtime-content/part1/bootstrap.json", split.bootstrap.body],
    ["public/runtime-content/part1/chapters/ch02.json", split.chapters.CH02.body],
    ["public/runtime-content/part1/chapters/ch03.json", split.chapters.CH03.body],
    ["public/runtime-content/part1/chapters/ch04.json", split.chapters.CH04.body],
  ]) {
    if (!readBuffer(relative).equals(Buffer.from(body))) throw new Error(`protected_split_drift:${relative}`);
  }
  outputs.set("public/runtime-content/part1/content-index.json", textBuffer("public/runtime-content/part1/content-index.json", split.index.body));
  outputs.set("public/runtime-content/part1/chapters/ch05.json", textBuffer("public/runtime-content/part1/chapters/ch05.json", split.chapters.CH05.body));

  const closure = JSON.parse(readText("apps/part1/src/content/runtimeClosure.json"));
  closure.content_version = `p1-${sha256(packBody).slice(0, 16)}-${String(closure.media.closure_sha256).slice(0, 16)}`;
  const indexBody = textBuffer("public/runtime-content/part1/content-index.json", split.index.body);
  closure.content_index = {
    url: "/runtime-content/part1/content-index.json",
    bytes: indexBody.length,
    sha256: sha256(indexBody),
  };
  closure.source_full_pack_sha256 = sha256(packBody);
  outputs.set("apps/part1/src/content/runtimeClosure.json", textBuffer("apps/part1/src/content/runtimeClosure.json", jsonText(closure)));

  let schema = readLf("schemas/chapter_event.schema.json");
  const endingRuleOffset = schema.indexOf('"endingRule"');
  if (endingRuleOffset < 0) throw new Error("ending_rule_schema_missing");
  const schemaHead = schema.slice(0, endingRuleOffset);
  let schemaTail = schema.slice(endingRuleOffset);
  schemaTail = replaceOnce(schemaTail,
    '        "summary": {\n          "type": "string"\n        },\n        "priority": {',
    '        "summary": {\n          "type": "string"\n        },\n        "closing_scene": {\n          "type": "object",\n          "additionalProperties": false,\n          "required": [\n            "human_cost",\n            "surviving_relationship",\n            "carry_question"\n          ],\n          "properties": {\n            "human_cost": {\n              "type": "string",\n              "minLength": 1\n            },\n            "surviving_relationship": {\n              "type": "array",\n              "minItems": 1,\n              "maxItems": 3,\n              "items": {\n                "type": "string",\n                "minLength": 1\n              }\n            },\n            "carry_question": {\n              "type": "string",\n              "minLength": 1\n            }\n          }\n        },\n        "priority": {',
    "ending-rule-schema-field");
  outputs.set("schemas/chapter_event.schema.json", textBuffer("schemas/chapter_event.schema.json", schemaHead + schemaTail));

  let types = readLf("packages/app-runtime/src/types/game.ts");
  types = replaceOnce(types,
    "export interface EndingMatrixRule {\n  ending_id: EndingId;\n  title: string;\n  summary: string;",
    "export interface EndingClosingScene {\n  human_cost: string;\n  surviving_relationship: string[];\n  carry_question: string;\n}\n\nexport interface EndingMatrixRule {\n  ending_id: EndingId;\n  title: string;\n  summary: string;\n  closing_scene?: EndingClosingScene;",
    "ending-closing-scene-type");
  outputs.set("packages/app-runtime/src/types/game.ts", textBuffer("packages/app-runtime/src/types/game.ts", types));

  let survival = readLf("apps/part1/src/utils/survival.ts");
  survival = replaceOnce(survival, "  summary: string;\n  reasons: string[];", "  summary: string;\n  closingScene: string[];\n  reasons: string[];", "verdict-field");
  survival = replaceOnce(survival, "    summary: rule.summary,\n    reasons: [", "    summary: rule.summary,\n    closingScene: rule.closing_scene\n      ? [rule.closing_scene.human_cost, ...rule.closing_scene.surviving_relationship, rule.closing_scene.carry_question]\n      : [],\n    reasons: [", "verdict-return");
  outputs.set("apps/part1/src/utils/survival.ts", textBuffer("apps/part1/src/utils/survival.ts", survival));

  let appTypes = readLf("apps/part1/src/types/game.ts");
  appTypes = replaceOnce(appTypes, "// --- Common Types ---", 'import type { EndingMatrixRule } from "@donggrol/app-runtime";\n\n// --- Common Types ---', "app-ending-type-import");
  appTypes = replaceOnce(appTypes, "  ending_matrix?: any[]; // endingRule in schema", "  ending_matrix?: EndingMatrixRule[];", "app-ending-matrix-type");
  outputs.set("apps/part1/src/types/game.ts", textBuffer("apps/part1/src/types/game.ts", appTypes));

  let resultScreen = readLf("apps/part1/src/screens/ResultScreen.tsx");
  resultScreen = replaceOnce(resultScreen,
    "        {phase >= 1 ? (\n          <div className=\"result-stats fx-result-stats\"",
    "        {ending && phase >= 1 ? (\n          <section\n            className=\"objective-panel tactical-frame fx-result-loot\"\n            data-testid=\"part1-ending-closing-scene\"\n            aria-labelledby=\"part1-ending-closing-scene-title\"\n            style={{ background: \"rgba(0,0,0,0.48)\", border: \"1px solid rgba(255,176,110,0.28)\", marginBottom: \"20px\" }}\n          >\n            <p id=\"part1-ending-closing-scene-title\" className=\"panel-label\">그 뒤, 남은 것</p>\n            <div style={{ display: \"grid\", gap: \"12px\", marginTop: \"10px\", lineHeight: 1.75 }}>\n              {ending.closingScene.map((line, index) => (\n                <p key={`${ending.endingId}-closing-${index}`} style={{ margin: 0, color: index === ending.closingScene.length - 1 ? \"#ffd29d\" : \"var(--text-color)\" }}>\n                  {line}\n                </p>\n              ))}\n            </div>\n          </section>\n        ) : null}\n\n        {phase >= 1 ? (\n          <div className=\"result-stats fx-result-stats\"",
    "result-screen-section");
  outputs.set("apps/part1/src/screens/ResultScreen.tsx", textBuffer("apps/part1/src/screens/ResultScreen.tsx", resultScreen));

  let runtimeEndings = readLf("packages/app-runtime/src/content/runtimeEndings.ts");
  runtimeEndings = replaceOnce(runtimeEndings, "import type { EndingId, GameContentPack }", "import type { EndingClosingScene, EndingId, GameContentPack }", "runtime-ending-import");
  runtimeEndings = replaceOnce(runtimeEndings, "  summary: string;\n  hint: string;", "  summary: string;\n  closing_scene?: EndingClosingScene;\n  hint: string;", "runtime-card-field");
  runtimeEndings = runtimeEndings.replaceAll("      summary: rule.summary,\n      hint: rule.hint,", "      summary: rule.summary,\n      closing_scene: rule.closing_scene,\n      hint: rule.hint,");
  runtimeEndings = runtimeEndings.replaceAll("      summary: matchedRule.summary ||", "      summary: matchedRule.summary ||");
  runtimeEndings = replaceOnce(runtimeEndings, "      summary: matchedRule.summary || `${humanizeEndingId(endingId)} 寃쎈줈??寃곕쭚?대떎.`,\n      hint:", "      summary: matchedRule.summary || `${humanizeEndingId(endingId)} 寃쎈줈??寃곕쭚?대떎.`,\n      closing_scene: matchedRule.closing_scene,\n      hint:", "runtime-nonp1-card");
  runtimeEndings = replaceOnce(runtimeEndings, "        summary: rule.summary || `${humanizeEndingId(rule.ending_id)} ?붾뵫???꾨떖?덈떎.`,\n        hint:", "        summary: rule.summary || `${humanizeEndingId(rule.ending_id)} ?붾뵫???꾨떖?덈떎.`,\n        closing_scene: rule.closing_scene,\n        hint:", "runtime-gallery-card");
  outputs.set("packages/app-runtime/src/content/runtimeEndings.ts", textBuffer("packages/app-runtime/src/content/runtimeEndings.ts", runtimeEndings));

  let endingTest = readLf("scripts/test-part1-endings.ts");
  endingTest = replaceOnce(endingTest, "verdict.title === authored?.title && verdict.summary === authored?.summary", "verdict.title === authored?.title && verdict.summary === authored?.summary && verdict.closingScene.join(\"\\n\") === [authored?.closing_scene.human_cost, ...(authored?.closing_scene.surviving_relationship ?? []), authored?.closing_scene.carry_question].join(\"\\n\")", "ending-test-authority");
  outputs.set("scripts/test-part1-endings.ts", textBuffer("scripts/test-part1-endings.ts", endingTest));

  let authorityTest = readLf("scripts/test-part1-ending-authority-consolidation.ts");
  authorityTest = replaceOnce(authorityTest, "assert.equal(card.summary,rule.summary);assert.equal(card.hint", "assert.equal(card.summary,rule.summary);assert.deepEqual(card.closing_scene,rule.closing_scene);assert.equal(card.hint", "catalog-test-closing-scene");
  outputs.set("scripts/test-part1-ending-authority-consolidation.ts", textBuffer("scripts/test-part1-ending-authority-consolidation.ts", authorityTest));

  const packageJson = JSON.parse(readText("package.json"));
  packageJson.scripts["qa:part1:ending-closing-scenes"] = "node scripts/audit-part1-ending-closing-scenes.mjs && node scripts/audit-part1-ending-closing-scenes.mjs --self-test-missing-axis && node scripts/audit-part1-ending-closing-scenes.mjs --self-test-duplicate-scene && node scripts/audit-part1-ending-closing-scenes.mjs --self-test-villain-reveal && node scripts/audit-part1-ending-closing-scenes.mjs --self-test-ashen-survival-assumption";
  packageJson.scripts["ops:part1:ending-closing-scenes"] = "scripts\\ops-part1-ending-closing-scenes.bat";
  packageJson.scripts["qa:part1:content-guard"] = replaceOnce(packageJson.scripts["qa:part1:content-guard"], "npm run qa:part1:endings &&", "npm run qa:part1:endings && npm run qa:part1:ending-closing-scenes &&", "content-guard-registration");
  outputs.set("package.json", textBuffer("package.json", jsonText(packageJson)));
  return { outputs, p2p4Before };
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

const { outputs, p2p4Before } = buildMutations();
const rows = [...outputs].map(([relative, after]) => {
  const before = readBuffer(relative);
  return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) };
});
const report = {
  schema: "donggrol.p1_ending_closing_scene_ops.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  targets: rows.map(({ before, after, ...row }) => row),
  p2_p4_runtime_fingerprint_before: p2p4Before,
  required_apply_flags: ["--apply", "--confirm-part1-ending-closing-scenes"],
  excluded: ["P2-P4 mutation", "TTS", "media", "Toss Console", "Cloudflare", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ending-closing-scenes");
  const id = attemptId();
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) {
    const destination = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.resolve(ROOT, row.relative), destination);
    const copied = readFileSync(destination);
    if (sha256(copied) !== row.before_sha256 || copied.length !== row.before_bytes) throw new Error(`backup_readback:${row.relative}`);
    manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = jsonText({ schema: "donggrol.p1_ending_closing_scene_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  const runtimePack = JSON.parse(readText("public/runtime-content/game-content-pack.json"));
  const p2p4After = sha256(JSON.stringify(Object.keys(runtimePack.chapters).filter((chapterId) => !["CH01", "CH02", "CH03", "CH04", "CH05"].includes(chapterId)).sort().map((chapterId) => [chapterId, runtimePack.chapters[chapterId]])));
  if (p2p4After !== p2p4Before) throw new Error(`p2_p4_runtime_drift:${p2p4Before}:${p2p4After}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.p2_p4_runtime_fingerprint_after = p2p4After;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
