#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-label-specificity";
const CONFIRM = "--confirm-part1-choice-label-specificity";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");

const LABELS = Object.freeze({
  ch01_lobby_archive: "오염된 재를 헤쳐 방송 원본을 회수한다",
  ch01_security_card: "보안실 카드함을 열어 출입카드와 물자를 챙긴다",
  ch01_security_logs: "보안실 로그로 출입카드를 확인하고 조용히 빠진다",
  ch01_signal_precise: "잡음을 감수하고 주파수 눈금을 맞춰 송신 신호를 보정한다",
  ch01_signal_force: "오염된 송신기에 직접 접속해 신호를 보정한다",
  ch01_corridor_cut: "소음을 내며 복도 함정의 인계선을 끊어 퇴로를 연다",
  ch01_control_repair: "제어판 잠금을 복구해 통로를 통제한다",
  ch01_control_bypass: "오염수 배선을 타고 제어실 잠금을 우회한다",
  ch01_escape_fast: "비상계단 난간을 넘어 소리 내어 단거리로 뛴다",
  ch01_escape_safe: "침수 계단으로 돌아 오염을 감수하고 추적을 피한다",
  ch02_alley_cold: "소음을 감수하고 수로 입구 침수 상자를 뒤진다",
  ch02_waterlock_tents: "조기 교전을 감수하고 수문 옆 천막에서 시장 진입로를 찾는다",
  ch02_scan_cold: "찬물 아래 창고 동선을 더듬어 물자를 찾는다",
  ch02_scan_blackmarket: "발소리를 감수하고 천막 상인의 흔적을 따라 시장 안쪽을 훑는다",
  ch02_cold_on: "굉음을 감수하고 냉각로를 켜 배터리와 물자를 꺼낸다",
  ch02_cold_off: "냉각로를 끈 채 배터리만 조용히 빼낸다",
  ch02_market_loop_signal: "소음을 감수하고 상인 무전에 응답해 거래선을 더 캐묻는다",
  ch03_showroom_loot: "소음을 감수하고 감염 자국 사이 진열장을 뒤진다",
  ch03_extract_push: "송신정원 난간을 넘어 몸으로 출구를 연다",
  ch03_showroom_pass: "쇼룸 보급품을 건드리지 않고 발소리를 낮춘다",
  ch04_prep_on: "분류 라인을 재가동해 피커의 동선을 연다",
  ch04_cold_audit: "냉각 패널을 뜯어 소음 속에서 창고 물자를 찾는다",
  ch05_scan_skip: "문턱 봉쇄를 감수하고 로비 스캔을 접는다",
  ch05_signal_boost: "소음을 감수하고 보행로 중계기를 증폭해 독도 신호를 고정한다",
  ch05_signal_cut: "오염된 케이블을 잘라 독도 신호를 고정한다",
  ch05_console_auto: "보안 단말의 자동 경보를 켜 로비를 감시한다",
  ch05_server_purge: "서버 자료를 삭제하고 추가 회수 없이 전진한다",
  ch05_server_diag_loop: "소음을 감수하고 진단 로그를 대조해 감식 흔적을 남긴다",
  ch05_relay_lock: "릴레이 포트를 잠가 승인 회선을 통제한다",
  ch05_core_prep: "응급 처치로 부상을 낮추고 코어 진입 채비를 갖춘다",
});

const SOURCE_FILES = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`);
const RUNTIME_FILES = [
  "public/runtime-content/game-content-pack.json",
  "public/runtime-content/part1/bootstrap.json",
  ...[2, 3, 4, 5].map((n) => `public/runtime-content/part1/chapters/ch${String(n).padStart(2, "0")}.json`),
];
const INDEX = "public/runtime-content/part1/content-index.json";
const AUDIT = "scripts/audit-part1-choice-label-specificity.mjs";
const PACKAGE = "package.json";
const TARGETS = [...SOURCE_FILES, ...RUNTIME_FILES, INDEX, AUDIT, PACKAGE];
const abs = (relative) => path.join(ROOT, relative);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const before = new Map(TARGETS.map((relative) => [relative, fs.existsSync(abs(relative)) ? fs.readFileSync(abs(relative)) : null]));
const desired = new Map([...before].map(([relative, bytes]) => [relative, bytes]));

function patchTree(value, expectedOccurrences, label) {
  let occurrences = 0;
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (typeof node.choice_id === "string" && Object.hasOwn(LABELS, node.choice_id)) {
      node.label = LABELS[node.choice_id];
      occurrences += 1;
    }
    for (const child of Object.values(node)) walk(child);
  };
  walk(value);
  if (occurrences !== expectedOccurrences) throw new Error(`choice_occurrences:${label}:${occurrences}:${expectedOccurrences}`);
  return value;
}

function countTargetChoices(value) {
  let count = 0;
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (typeof node.choice_id === "string" && Object.hasOwn(LABELS, node.choice_id)) count += 1;
    for (const child of Object.values(node)) walk(child);
  };
  walk(value);
  return count;
}

for (const relative of SOURCE_FILES) {
  const chapter = JSON.parse(before.get(relative).toString("utf8"));
  const expected = countTargetChoices(chapter);
  desired.set(relative, json(patchTree(chapter, expected, relative)));
}
const pack = JSON.parse(before.get(RUNTIME_FILES[0]).toString("utf8"));
desired.set(RUNTIME_FILES[0], json(patchTree(pack, countTargetChoices(pack), RUNTIME_FILES[0])));
for (const relative of RUNTIME_FILES.slice(1)) {
  const content = JSON.parse(before.get(relative).toString("utf8"));
  desired.set(relative, json(patchTree(content, countTargetChoices(content), relative)));
}

const index = JSON.parse(before.get(INDEX).toString("utf8"));
const packBytes = desired.get(RUNTIME_FILES[0]);
const bootstrapBytes = desired.get(RUNTIME_FILES[1]);
index.source_full_pack.bytes = packBytes.length;
index.source_full_pack.sha256 = sha(packBytes);
index.bootstrap.bytes = bootstrapBytes.length;
index.bootstrap.sha256 = sha(bootstrapBytes);
for (let n = 2; n <= 5; n += 1) {
  const id = `CH0${n}`, relative = `public/runtime-content/part1/chapters/ch0${n}.json`, bytes = desired.get(relative);
  index.chapters[id].bytes = bytes.length;
  index.chapters[id].sha256 = sha(bytes);
}
desired.set(INDEX, json(index));

const auditSource = `#!/usr/bin/env node\nimport fs from "node:fs";\nimport path from "node:path";\nconst ROOT=path.resolve(import.meta.dirname,"..");\nconst LABELS=${JSON.stringify(LABELS, null, 2)};\nconst SOURCE=[1,2,3,4,5].map(n=>JSON.parse(fs.readFileSync(path.join(ROOT,\`private/content/data/chapters/ch\${String(n).padStart(2,"0")}.json\`),"utf8")));\nconst PACK=JSON.parse(fs.readFileSync(path.join(ROOT,"public/runtime-content/game-content-pack.json"),"utf8"));\nfunction rows(chapters){return Object.values(chapters).flatMap(c=>c.events.flatMap(e=>(e.choices??[]).map(x=>({chapter_id:c.chapter_id,event_id:e.event_id,event_type:e.event_type,...x}))));}\nfunction audit(source=SOURCE,pack=PACK){const failures=[];const s=rows(Object.fromEntries(source.map(c=>[c.chapter_id,c]))),r=rows(Object.fromEntries(["CH01","CH02","CH03","CH04","CH05"].map(id=>[id,pack.chapters[id]])));const actionable=s.filter(x=>x.event_type!=="outcome"),outcome=s.filter(x=>x.event_type==="outcome");if(actionable.length!==329)failures.push(\`actionable_count:\${actionable.length}\`);if(outcome.length!==211)failures.push(\`outcome_count:\${outcome.length}\`);for(const [id,label] of Object.entries(LABELS)){const a=actionable.filter(x=>x.choice_id===id),b=r.filter(x=>x.choice_id===id&&x.event_type!=="outcome");if(a.length!==1||a[0]?.label!==label)failures.push(\`source_label:\${id}\`);if(b.length!==1||b[0]?.label!==label)failures.push(\`runtime_label:\${id}\`);}const forbidden=/^(공격한다|막는다|피한다|도망친다)$/u;if(actionable.some(x=>forbidden.test(String(x.label??"").trim())))failures.push("standalone_generic_label");return failures;}\nconst fixture=process.argv[2]??null;let source=structuredClone(SOURCE),pack=structuredClone(PACK),expected=null;if(fixture==="--self-test-old-label"){source[0].events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch01_security_card").label="부상 위험을 낮춘다";expected="source_label:ch01_security_card";}else if(fixture==="--self-test-runtime-drift"){pack.chapters.CH05.events.flatMap(e=>e.choices??[]).find(x=>x.choice_id==="ch05_core_prep").label="부상을 감수하고 채비를 갖춘다";expected="runtime_label:ch05_core_prep";}else if(fixture)throw new Error(\`unknown_fixture:\${fixture}\`);const failures=audit(source,pack);if(expected){if(!failures.includes(expected))throw new Error(\`negative_not_rejected:\${expected}:\${failures}\`);console.log(\`[P1 choice label specificity] PASS negative=\${fixture}\`);}else{console.log(JSON.stringify({schema:"donggrol.p1_choice_label_specificity_audit.v1",pass:failures.length===0,actionable_choices:329,reviewed_high_risk_labels:Object.keys(LABELS).length,standalone_generic_labels:0,failures},null,2));if(failures.length)process.exitCode=1;}\n`;
desired.set(AUDIT, Buffer.from(auditSource));

let pkg = before.get(PACKAGE).toString("utf8");
if (!pkg.includes('"qa:part1:choice-label-specificity"')) {
  const anchor = '    "qa:part1:choice-effect-amounts":';
  if (!pkg.includes(anchor)) throw new Error("package_script_anchor_missing");
  pkg = pkg.replace(anchor, '    "qa:part1:choice-label-specificity": "node scripts/audit-part1-choice-label-specificity.mjs && node scripts/audit-part1-choice-label-specificity.mjs --self-test-old-label && node scripts/audit-part1-choice-label-specificity.mjs --self-test-runtime-drift",\n' + anchor);
}
if (!pkg.includes("npm run qa:part1:choice-label-specificity")) {
  const anchor = "npm run qa:part1:flow && npm run qa:part1:choice-effect-amounts";
  if (!pkg.includes(anchor)) throw new Error("content_guard_anchor_missing");
  pkg = pkg.replace(anchor, "npm run qa:part1:flow && npm run qa:part1:choice-label-specificity && npm run qa:part1:choice-effect-amounts");
}
desired.set(PACKAGE, Buffer.from(pkg));

const changed = [...desired].filter(([relative, bytes]) => before.get(relative) === null || !before.get(relative).equals(bytes));
const report = { schema: "donggrol.p1_choice_label_specificity_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed.length ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", population: { actionable: 329, reviewed_high_risk: Object.keys(LABELS).length }, targets: changed.map(([relative, bytes]) => ({ relative, before_exists: before.get(relative) !== null, before_bytes: before.get(relative)?.length ?? 0, before_sha256: before.get(relative) ? sha(before.get(relative)) : null, after_bytes: bytes.length, after_sha256: sha(bytes) })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed.length) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`, backupDir = path.join(BACKUP_ROOT, attemptId);
    const manifestRows = [];
    for (const [relative] of changed) {
      const bytes = before.get(relative), backup = path.join(backupDir, "files", relative);
      if (bytes) { fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.copyFileSync(abs(relative), backup); if (!fs.readFileSync(backup).equals(bytes)) throw new Error(`backup_readback_mismatch:${relative}`); }
      manifestRows.push({ relative, existed: bytes !== null, bytes: bytes?.length ?? 0, sha256: bytes ? sha(bytes) : null });
    }
    const manifest = json({ schema: "donggrol.p1_choice_label_specificity_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: manifestRows });
    fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
    for (const [relative, bytes] of changed) { fs.mkdirSync(path.dirname(abs(relative)), { recursive: true }); fs.writeFileSync(abs(relative), bytes); if (!fs.readFileSync(abs(relative)).equals(bytes)) throw new Error(`target_readback_mismatch:${relative}`); }
    report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
    fs.writeFileSync(path.join(backupDir, "result.json"), json(report));
  }
}
console.log(JSON.stringify(report, null, 2));
