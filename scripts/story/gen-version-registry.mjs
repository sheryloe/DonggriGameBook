// Generates docs/story/VERSION_REGISTRY.csv for DonggrolGameBook.
// Run from repo root. Read-only except for the CSV it writes.
import fs from 'node:fs';
import crypto from 'node:crypto';

// SUPERSEDED 2026-08-25 - do not run.
// docs/story/VERSION_REGISTRY.csv was merged into
// private/story/world/story-bible/CANON_VERSION_REGISTRY.csv (81 rows, the single line).
// Running this recreates a competing registry. Use verify-canon-registry.mjs instead.
// Kept, not deleted, per CANON_VERSION_POLICY.md deletion ban.
if (!process.argv.includes("--force-legacy")) {
  console.error("SUPERSEDED: use scripts/story/verify-canon-registry.mjs. Pass --force-legacy to override.");
  process.exit(2);
}


const DATE = '260825';
const OWNER = '20260825-donggrolgamebook-p1-p4-storyline-integrity-v1';

const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex').slice(0, 16);
const mtime = (p) => fs.statSync(p).mtime.toISOString().slice(0, 10);

const rows = [];
function add(id, p, category, title, status, note) {
  if (!fs.existsSync(p)) { console.error('MISSING: ' + p); return; }
  rows.push({
    doc_id: id,
    version: 'V001',
    date: DATE,
    version_label: 'V001 - ' + DATE,
    path: p.split('\\').join('/'),
    category,
    title,
    status,
    owner_spec: OWNER,
    source_mtime: mtime(p),
    bytes: fs.statSync(p).size,
    sha256_16: sha(p),
    supersedes: '',
    note,
  });
}

// --- 0. 거버넌스 / 대장 ---
add('GOV-001', 'docs/story/DOC_GOVERNANCE.md', 'governance', '문서 거버넌스 — 스토리·설계 문서 버전 관리 규약', 'active', '대장 규약 정의');
add('REG-001', 'docs/story/DEFECT_REGISTER.csv', 'register', '결함·작업 대장 (Open/Close)', 'active', 'WI-00~WI-30 / D-01~D-07');

// --- 1. 신규 감사 산출물 / 방향 문서 ---
add('AUD-001', 'docs/ops/P1_P4_STORYLINE_CROSS_AUDIT.md', 'audit', 'P1-P4 스토리라인 5렌즈 교차 감사', 'active', '결함 31건 (치명7/높음11/중간8/낮음5)');
add('AUD-002', 'docs/ops/P1_P4_STORY_BIBLE.md', 'bible-draft', 'P1-P4 스토리 바이블 역추출 초안', 'active', '게임 데이터 역추출본. canon 아님');
add('AUD-003', 'docs/ops/STORY_STRUCTURE_REVIEW.md', 'audit', 'P1-P4 구조 점검과 재정립 계획', 'superseded-partial', '5개 주장이 교차 감사로 무효화');
add('DIR-001', 'docs/ops/APR031_P2_P4_POST_P1_DIRECTION.md', 'direction', 'APR-031 P2-P4 Post-P1 Direction Freeze', 'frozen', 'P4 엔딩 5종 ID·순서 동결. 보존 대상');

// --- 2. canon 스토리 바이블 코퍼스 ---
const SB = 'private/story/world/story-bible';
const canon = {
  'README.md':                          ['CAN-000', 'index',     'Story Bible Pack README'],
  'WRITERS_ROOM_20_STEP_LOCK.md':       ['CAN-001', 'lock',      '20챕터 메인/사이드/관계/이미지 잠금'],
  'WRITERS_ROOM_20_STEP_LOCK.json':     ['CAN-002', 'lock',      '20챕터 잠금 JSON'],
  'ARC_MASTER_01_20.md':                ['CAN-003', 'arc',       '전체 미스터리·상태모델·엔딩 구조'],
  'PART_BIBLE_P1.md':                   ['CAN-004', 'part',      'P1 파트 바이블'],
  'PART_BIBLE_P2.md':                   ['CAN-005', 'part',      'P2 파트 바이블'],
  'PART_BIBLE_P3.md':                   ['CAN-006', 'part',      'P3 파트 바이블'],
  'PART_BIBLE_P4.md':                   ['CAN-007', 'part',      'P4 파트 바이블'],
  'CHARACTER_NETWORK_01_20.md':         ['CAN-008', 'character', '인물 재등장 규칙'],
  'HUB_AND_SETTLEMENT_BIBLE.md':        ['CAN-009', 'world',     '거점·정착지 바이블'],
  'INFECTED_BIBLE_01_20.md':            ['CAN-010', 'world',     '감염체 바이블'],
  'PROMPT_PACK_IMAGE_VIDEO.md':         ['CAN-011', 'asset',     '이미지·영상 프롬프트 팩'],
  'CHAPTER_IMPLEMENTATION_CONTRACT.md': ['CAN-012', 'contract',  '챕터 구현 계약'],
  'REGISTRY_APPENDIX_01_20.md':         ['CAN-013', 'contract',  'npc_id·enemy_id 레지스트리 부록'],
  'ASSET_CONTRACT_01_20.md':            ['CAN-014', 'contract',  'art_key 및 파일명 계약'],
  'CANON_APPENDIX_01_20.md':            ['CAN-015', 'arc',       '정사 연속성 부록'],
  'NOVEL_WORLD_CANON_FOR_200P.md':      ['CAN-016', 'world',     '200P 세계관 정사'],
};
for (const [f, [id, cat, title]] of Object.entries(canon)) {
  add(id, SB + '/' + f, 'canon-' + cat, title, 'canon-unverified', '바이블 정본. 게임 데이터와 대조 미검증');
}

// --- 3. 챕터 블루프린트 20종 ---
for (let i = 1; i <= 20; i += 1) {
  const ch = 'CH' + String(i).padStart(2, '0');
  add('CAN-BP' + String(i).padStart(2, '0'), SB + '/chapters/CHAPTER_BLUEPRINT_' + ch + '.md',
      'canon-blueprint', ch + ' 챕터 블루프린트', 'canon-unverified', '챕터 설계 정본');
}

// --- 4. 산문 원고 (참조용) ---
let n = 0;
for (const f of fs.readdirSync(SB).sort()) {
  if (/^(FULL_)?NOVEL_PART|^STORYBOOK_/.test(f)) {
    n += 1;
    add('CAN-N' + String(n).padStart(2, '0'), SB + '/' + f, 'canon-prose',
        f.replace(/\.md$/, ''), 'canon-reference', '참조용 산문 원고');
  }
}

const cols = Object.keys(rows[0]);
const esc = (v) => (/[",\n]/.test(String(v)) ? '"' + String(v).split('"').join('""') + '"' : String(v));
const csv = cols.join(',') + '\n' + rows.map((r) => cols.map((c) => esc(r[c])).join(',')).join('\n') + '\n';
fs.writeFileSync('docs/story/VERSION_REGISTRY.csv', csv, 'utf8');

console.log('rows: ' + rows.length);
const byStatus = {};
rows.forEach((r) => { byStatus[r.status] = (byStatus[r.status] || 0) + 1; });
console.log(JSON.stringify(byStatus));
