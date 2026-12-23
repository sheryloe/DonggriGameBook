import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-canon-authority");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-canon-authority`;
const FILES = {
  canonical: "packages/app-runtime/src/content/canonical.ts",
  relation: "apps/part1/src/utils/relationshipLedger.ts",
  bible: "private/story/concept_arc_01_05/NPC_BIBLE_01_05.md",
};
const EXPECTED = {
  canonical: "a7d432e604dd2d45724e7bbad1bf4af6ff30bfe846848152403f689efd9b1e44",
  relation: "7f0851a13682e2cc1397e6886b65c3d1fbaf7ed036674f157931fd05ffd145d2",
  bible: "b8a46c0e869fd56baf0587b92ffd9ed84dfdbddb3be663890bc0c67b80ba14a9",
};

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-canon-authority");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const index = value.indexOf(before);
  if (index < 0 || value.indexOf(before, index + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, index)}${after}${value.slice(index + before.length)}`;
}

function replaceOnceEolAware(value, before, after, label) {
  const eol = value.includes("\r\n") ? "\r\n" : "\n";
  return replaceOnce(value, before.replaceAll("\n", eol), after.replaceAll("\n", eol), label);
}

const paths = Object.fromEntries(Object.entries(FILES).map(([key, value]) => [key, resolve(ROOT, value)]));
for (const [key, value] of Object.entries(paths)) assertInside(ROOT, value, key);
const before = Object.fromEntries(Object.entries(paths).map(([key, value]) => [key, readFileSync(value, "utf8")]));
for (const key of Object.keys(FILES)) {
  const observed = sha256(Buffer.from(before[key]));
  if (observed !== EXPECTED[key]) throw new Error(`preimage_drift:${key}:${observed}`);
}

let canonical = replaceOnceEolAware(
  before.canonical,
  `  {
    kind: "npc",
    source_name: "한예지",
    canonical_id: "npc_support_writer",
    display_name: "한예지",
    note: "CH01 문서의 고립 생존자. runtime은 generic support writer 아트 키만 갖고 있다."
  },`,
  `  {
    kind: "npc",
    source_name: "한예지",
    canonical_id: "npc_han_yeji",
    display_name: "한예지",
    note: "CH01 고립 생존자. npc_han_yeji registry와 runtime authority를 사용한다."
  },
  {
    kind: "npc",
    source_name: "강민재",
    canonical_id: "npc_support_writer",
    display_name: "강민재",
    note: "CH01 구조 또는 현장 잔류 선택을 남기는 지원 작가다."
  },`,
  "han-yeji-kang-minjae-separation",
);
canonical = replaceOnceEolAware(
  canonical,
  `  {
    kind: "npc",
    source_name: "오태식",
    canonical_id: "text_only_oh_taesik",
    display_name: "오태식",
    note: "CH01 문서에만 있는 기록국 경비 노장이다. 현재 runtime NPC registry에는 없다."
  },`,
  `  {
    kind: "npc",
    source_name: "오태식",
    canonical_id: "npc_oh_taesik",
    display_name: "오태식",
    note: "CH01 기록국 경비 노장. npc_oh_taesik registry와 runtime authority를 사용한다."
  },`,
  "oh-taesik-runtime-authority",
);

const relation = replaceOnce(
  before.relation,
  `{ key: "trust.npc_ryu_seon", kind: "trust", label: "류선", affiliation: "잠실 상층", introducedIn: "CH03" }`,
  `{ key: "trust.npc_ryu_seon", kind: "trust", label: "류세온", affiliation: "잠실 상층", introducedIn: "CH03" }`,
  "ryu-seon-display-name",
);

const bible = replaceOnce(
  before.bible,
  `- **플레이어와의 관계:** 반복적으로 도망치는 소형 빌런`,
  `- **플레이어와의 관계:** CH02에서 구금 또는 추방으로 물리적 역할이 끝나며, 이후에는 압수 장부·패스·피해자 기록만 남는 초기 빌런`,
  "baek-physical-closure",
);

const bodies = { canonical, relation, bible };
const outputs = Object.keys(FILES).map((key) => ({
  key,
  relative: FILES[key],
  bytes: Buffer.byteLength(bodies[key]),
  sha256: sha256(Buffer.from(bodies[key])),
}));
const report = {
  schema: "donggrol.p1_canon_authority.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  source_preimages: EXPECTED,
  outputs,
  corrections: ["han_yeji_kang_minjae_separated", "oh_taesik_runtime_id", "ryu_seon_display_name", "baek_ch02_physical_closure"],
  quest_contract_changed: false,
  p2_p4_changed: false,
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "backup");
  if (existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const manifest = { schema: "donggrol.p1_canon_authority_backup.v1", generated_at: new Date().toISOString(), files: [] };
  for (const key of Object.keys(FILES)) {
    const backup = join(backupDir, `${key}-${FILES[key].split("/").at(-1)}`);
    copyFileSync(paths[key], backup);
    if (sha256(readFileSync(backup)) !== EXPECTED[key]) throw new Error(`backup_verification_failed:${key}`);
    manifest.files.push({ key, source: paths[key], backup, sha256: EXPECTED[key] });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const key of Object.keys(FILES)) writeFileSync(paths[key], bodies[key], "utf8");
  for (const output of outputs) {
    const current = readFileSync(paths[output.key]);
    if (current.byteLength !== output.bytes || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.key}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
