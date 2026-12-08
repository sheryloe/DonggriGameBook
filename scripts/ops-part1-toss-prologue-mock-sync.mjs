import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = "apps/toss/src/toss-shell.test.mjs";
const CONFIRM = "--confirm-part1-toss-prologue-mock-sync";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-toss-prologue-mock-sync";
const EXPECTED_TARGET_SHA256 = "42acfb4a03de6f5a2baaa0d632e3af9e6679aa6c6a187e2c5ae8eff109a9e163";
const FIRST_APPLY_TARGET_SHA256 = "86e4065a1b24295391c316056d19191ade2fb479cb7dc5201db068e0c95c9b4f";
const SECOND_APPLY_TARGET_SHA256 = "e197ecb35da610f35d386e5cf3bec1ce8a2805ab07d233074d7bc46cf624b2da";
const PROTECTED = {
  "apps/part1/src/screens/PrologueScreen.tsx": "571e41edc4c1ae7597e8c6c76d7765fc13aa184a26d101383418f201b3449ecb",
  "apps/part1/src/content/prologueSequence.ts": "08b4515cf8d846c7873afe5ee57630474069d9bae3ec2ee066b63defbf4dd95f",
  "apps/part1/src/utils/prologueVoice.ts": "2fc75f01e23003568346f155cb034c4e2f95430adf7fe50aa90f26c90ef3e039",
};

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const hashFile = (path) => sha256(readFileSync(resolve(ROOT, path)));
const replaceExact = (source, before, after, label) => {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_cardinality:${label}:${count}`);
  return source.replace(before, after);
};

function desiredSource(current) {
  if (current.includes("let prologueVoiceStarts = 0;")) {
    let next = current.includes('getChapter: () => ({ title: "폐방송동 진입", objectives: [] })')
      ? current
      : replaceExact(current,
        'getChapter: () => ({ title: "폐방송동 진입" })',
        'getChapter: () => ({ title: "폐방송동 진입", objectives: [] })',
        "chapter_objectives_mock");
    if (next.includes("  assert.equal(bgmStarts, 1);")) {
      next = replaceExact(next, "  assert.equal(bgmStarts, 1);", "  assert.equal(bgmStarts, 0);", "pending_audio_bgm_truth");
    }
    return next;
  }
  let next = replaceExact(current,
    'test("P1 prologue enters briefing when WebView audio never settles", async () => {',
    'test("P1 prologue starts when WebView audio never settles without skipping briefing", async () => {',
    "test_title");
  next = replaceExact(next,
    "  let bgmStarts = 0;\n  const react = {\n    useState(initial) {",
    "  let bgmStarts = 0;\n  let prologueVoiceStarts = 0;\n  const react = {\n    useState(initial) {",
    "voice_counter");
  next = replaceExact(next,
    "    useState(initial) {\n      return [typeof initial === \"function\" ? initial() : initial, (value) => stateUpdates.push(value)];\n    },\n    createElement(type, props, ...children) {",
    "    useState(initial) {\n      return [typeof initial === \"function\" ? initial() : initial, (value) => stateUpdates.push(value)];\n    },\n    useEffect() {},\n    useRef(initial) { return { current: initial }; },\n    useCallback(callback) { return callback; },\n    createElement(type, props, ...children) {",
    "react_hooks");
  next = replaceExact(next,
    '      if (specifier === "../utils/audio") {\n        return { primeAudioForInitialUserGesture: () => new Promise(() => undefined) };\n      }',
    '      if (specifier === "../utils/audio") {\n        return {\n          pauseAudioForPageLifecycle: () => undefined,\n          playFrameCue: () => undefined,\n          playSignalBurst: () => undefined,\n          primeAudioForInitialUserGesture: () => new Promise(() => undefined),\n          resumeAudioAfterUserGesture: async () => undefined,\n          startEmergencyHum: async () => undefined,\n          stopActiveVoiceLine: () => undefined\n        };\n      }',
    "audio_mock");
  next = replaceExact(next,
    '      if (specifier === "../utils/bgm") {\n        return { startPart1Bgm: async () => { bgmStarts += 1; } };\n      }\n      throw new Error(`unexpected_prologue_test_import:${specifier}`);',
    '      if (specifier === "../utils/bgm") {\n        return { startPart1Bgm: async () => { bgmStarts += 1; } };\n      }\n      if (specifier === "../utils/prologueVoice") {\n        return { playCh01PrologueVoice: () => { prologueVoiceStarts += 1; } };\n      }\n      if (specifier === "../content/approvedVoiceManifest") {\n        return { approvedVoiceCueForPrologueBeat: () => null };\n      }\n      if (specifier === "../content/prologueSequence") {\n        const beats = Array.from({ length: 4 }, (_, index) => ({\n          id: ["city", "call", "line", "cost"][index], indexLabel: `기록 0${index + 1}`, signalLabel: "시험 신호",\n          title: `시험 기록 ${index + 1}`, body: "오디오 대기와 무관하게 재생 상태로 진입한다.", artKey: "test", fallback: "/test.webp",\n          durationMs: index === 0 ? 6600 : 5000, revealMs: 1000, tone: "ash", desktopPosition: "50% 50%", mobilePosition: "50% 50%",\n          motionPreset: "hold", videoSlot: { id: `TEST_${index + 1}`, src: null }\n        }));\n        return { PROLOGUE_BEATS: beats, PROLOGUE_TOTAL_DURATION_MS: 21600 };\n      }\n      throw new Error(`unexpected_prologue_test_import:${specifier}`);',
    "current_import_mocks");
  next = replaceExact(next,
    "  assert.equal(stateUpdates.includes(true), true);\n  assert.equal(briefingTransitions, 1);\n  assert.equal(survivalLogs, 1);\n  assert.equal(bgmStarts, 0);",
    '  assert.equal(stateUpdates.includes("playing"), true);\n  assert.equal(briefingTransitions, 0);\n  assert.equal(survivalLogs, 0);\n  assert.equal(bgmStarts, 1);\n  assert.equal(prologueVoiceStarts, 1);',
    "truthful_assertions");
  return next;
}

for (const [path, expected] of Object.entries(PROTECTED)) {
  const actual = hashFile(path);
  if (actual !== expected) throw new Error(`protected_hash_drift:${path}:${expected}:${actual}`);
}
const before = read(TARGET);
const after = desiredSource(before);
if (![EXPECTED_TARGET_SHA256, FIRST_APPLY_TARGET_SHA256, SECOND_APPLY_TARGET_SHA256].includes(hashFile(TARGET)) && before !== after) throw new Error(`target_hash_drift:${hashFile(TARGET)}`);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  const backupPath = resolve(attemptDir, TARGET);
  mkdirSync(dirname(backupPath), { recursive: true });
  copyFileSync(resolve(ROOT, TARGET), backupPath);
  if (sha256(readFileSync(backupPath)) !== hashFile(TARGET)) throw new Error("backup_hash_mismatch");
  const manifest = { schema: "donggrol.part1.toss_prologue_mock_sync_backup.v1", attempt_id: attemptId, target: TARGET, bytes: statSync(resolve(ROOT, TARGET)).size, sha256: hashFile(TARGET), protected: PROTECTED };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  writeFileSync(resolve(ROOT, TARGET), after, "utf8");
  for (const [path, expected] of Object.entries(PROTECTED)) if (hashFile(path) !== expected) throw new Error(`protected_postwrite_drift:${path}`);
  recovery = { path: attemptDir, manifest_sha256: sha256(manifestText), files: 1, bytes: manifest.bytes };
}
console.log(JSON.stringify({ schema: "donggrol.part1.toss_prologue_mock_sync_ops.v1", mode: apply ? "apply" : "plan", pass: true, changed: before !== after, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(after), protected: PROTECTED, recovery }, null, 2));
