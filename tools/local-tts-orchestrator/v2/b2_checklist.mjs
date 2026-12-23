// Implementation checklist of the B2 voice re-record as a Markdown table, built from the live files (progress numbers) plus the
// fixed milestones below. Used by the 20-minute report:  node b2_checklist.mjs
// Edit STATIC when a milestone changes state. Symbols: ✅ done  ⏳ running  ⬜ not started  ⚠️ open problem.
import fs from "node:fs";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const rd = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const nWav = (d) => { try { return fs.readdirSync(d).filter((f) => f.endsWith(".wav")).length; } catch { return 0; } };
const exists = (f) => fs.existsSync(f);

const STATIC = {
  A: [
    ["방식 결정", "✅", "Qwen이 연기 → CosyVoice가 인물 목소리로 변환 (B 방식)"],
    ["시험 50줄 녹음·검증", "✅", "내레이션 B 평균 분위기 7.0 대 현행 5.1"],
    ["평가 기준 v2 작성", "✅", "분위기·목소리 0~3단계, 결함 7종, 점수는 코드가 계산 (VOICE_RUBRIC_V2.md)"],
    ["등급 검증 (low·medium·high)", "✅", "큰 차이는 일관됨, 비슷한 녹음끼리의 순위는 우연 수준"],
    ["합격 방식 결정", "✅", "안전망: 기계 검사 + agy는 두 번 모두 불량인 것만 거부 (사용자 선택)"],
    ["판정 코드 (거부권, 2회차 선별, 이전 기록 보관)", "✅", "decide_b2.mjs, agy_mood_judge.mjs"],
  ],
  B: [
    ["러너 (녹음 → 검사 → 판정 → 재녹음, 한 번에 하나, 낮은 우선순위)", "✅", "b2_run.sh"],
    ["시작·정지·상태 스크립트", "✅", "b2_start / b2_stop / b2_status"],
    ["앱이 닫혀도 러너가 살아남기", "⚠️", "앱에서 띄우면 앱과 함께 종료됨. 사용자 PowerShell 창에서 b2_start.ps1을 실행하면 해결 (스케줄러 등록은 허락 전까지 안 함)"],
    ["조립 → 승격 → 봉인 → 미리보기 배포 스크립트", "⏳", "assemble_b2.sh는 임시 폴더에 시험 조립 성공(10/18, 승격 계획 1~3장 통과). b2_finalize.sh의 봉인·빌드·배포는 첫 실행"],
  ],
  D: [
    ["청취 확인 (샘플 24줄 먼저)", "⬜", "output/b2-sample/index.html, 장별 전체는 output/b2-CH0N/index.html. Chrome에서 열기"],
    ["대사 167줄 처리 결정", "⬜", "내레이션만 새 녹음(추천) / 인물별 / 전부. assemble_b2.sh --current-dialogue 등으로 바로 실행"],
    ["점수표 → 사용자 승인", "⬜", "b2_scorecard.mjs. 승인은 사용자 말이 있을 때만"],
    ["조립 → 승격 → 봉인 → 검사 → 빌드 → 미리보기", "⬜", "b2_finalize.sh"],
    ["다섯 엔딩 확인 → production → 재채점", "⬜", "production 배포가 막히면 사용자가 실행"],
  ],
};

const FOLDERS = [["pilot-b2-ch01", "시험 50줄", 2], ["b2-CH01", "1장 나머지", 3], ["b2-CH02", "2장", 3], ["b2-CH03", "3장", 3], ["b2-CH04", "4장", 3], ["b2-CH05", "5장", 3]];
const rows = [];
let remGenTakes = 0, remJudgeLines = 0, remCheck = 0;
for (const [d, label, takes] of FOLDERS) {
  const X = `${R}/${d}`, lines = rd(`${X}/lines.json`, []); const n = lines.length;
  const q = nWav(`${X}/qwen`), b = nWav(`${X}/B`), want = n * takes;
  const items = rd(`${X}/b-items.json`, []).length, met = rd(`${X}/b-metrics.json`, []).length, san = rd(`${X}/b-sanity.json`, []).length;
  const mok = rd(`${X}/machine-ok.json`, {});
  const okLines = new Set(Object.keys(mok).filter((k) => k.startsWith("root|") && mok[k].length).map((k) => k.slice(5)));
  const j = (p) => new Set((rd(`${X}/judge-pass${p}.json`, []) ?? []).filter((r) => r.rubric === "v2").map((r) => r.line));
  const j1 = j(1), j2 = j(2);
  const sum = rd(`${X}/summary.json`);
  const done = exists(`${X}/CHAPTER_DONE`);
  const rounds = ["r1", "r2", "r3", "r4", "r5", "r6"].filter((r) => exists(`${X}/${r}/lines.json`)).length;
  // progress
  const genOk = d === "pilot-b2-ch01" ? true : q >= want * 0.99 && b >= q * 0.98;
  const checkOk = met >= items && items > 0 && san >= items && exists(`${X}/machine-ok.json`);
  const unj = sum?.counts?.unjudged ?? n, ret = sum?.counts?.retake ?? 0;
  if (!genOk && d !== "pilot-b2-ch01") remGenTakes += Math.max(0, want - q);
  if (!checkOk) remCheck += 1;
  const need1 = Math.max(0, okLines.size - [...okLines].filter((l) => j1.has(l)).length);
  if (!done) remJudgeLines += okLines.size ? need1 : n;
  const counts = sum ? Object.entries(sum.counts).map(([k, v]) => `${{ accepted: "채택", unjudged: "판정대기", retake: "재녹음대기", keep_current: "현행유지", fallback_not_worse: "차선채택", accepted_unjudged: "판정없이채택", current_better: "현행우선" }[k] ?? k} ${v}`).join(" · ") : "-";
  rows.push({ d, label, n, genOk, q, want, b, checkOk, met, items, j1: j1.size, j2: j2.size, okLines: okLines.size, counts, done, rounds, unj, ret });
}
const sym = (ok, run) => (ok ? "✅" : run ? "⏳" : "⬜");
const stateTxt = (() => { try { return fs.readFileSync(`${R}/b2-state.txt`, "utf8").trim(); } catch { return ""; } })();
const activeFolder = (stateTxt.match(/(pilot-b2-ch01|b2-CH0[1-5])/) ?? [])[1];
const prog = [];
for (const r of rows) {
  const isActive = r.d === activeFolder;
  const gen = r.d === "pilot-b2-ch01" ? "✅ 녹음·변환 끝 (100개)" : `${sym(r.genOk, isActive && /gen/.test(stateTxt))} 녹음 ${r.q}/${r.want}, 변환 ${r.b}`;
  const chk = `${sym(r.checkOk, isActive && /check/.test(stateTxt))} 기계 검사 ${r.checkOk ? "끝" : `${r.met}/${r.items || "?"}`}`;
  const jd = `${sym(r.okLines > 0 && r.j1 >= r.okLines, isActive && r.checkOk)} 판정 1회차 ${r.j1}/${r.okLines || "?"}줄 · 2회차 ${r.j2}줄`;
  prog.push([`${r.label} (${r.n}줄)`, r.done ? "✅" : isActive ? "⏳" : r.genOk ? "⬜" : "⬜", `${gen} · ${chk} · ${jd} · 재녹음 ${r.rounds}회 · ${r.counts}${r.done ? " · 완료" : ""}`]);
}
// time left (rough, measured 10/15-16): recording ~0.95 min per take, machine checks ~35 min per folder, judging ~1.3 min per line measured 10/17 (retries after content-filter blocks included, +20% second pass), 10% extra for retakes
const hours = (remGenTakes * 0.95 * 1.1 + remCheck * 35 + remJudgeLines * 1.3 * 1.2) / 60;
const table = (title, items) => `**${title}**\n\n| 항목 | 상태 | 내용 |\n|---|---|---|\n${items.map((r) => `| ${r[0]} | ${r[1]} | ${r[2]} |`).join("\n")}\n`;
const now = new Date();
console.log(`### 구현 체크리스트 (${now.getMonth() + 1}월 ${now.getDate()}일 ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")})\n`);
console.log(table("A. 방식과 기준", STATIC.A));
console.log(table("B. 도구와 안정성", STATIC.B));
console.log(table("C. 녹음과 판정 진행 (폴더별)", prog));
console.log(table("D. 사용자 확인과 배포", STATIC.D));
console.log(`러너 상태: ${stateTxt ? stateTxt.slice(0, 100) : "-"}`);
console.log(`남은 시간 (대략): 녹음 ${remGenTakes}개, 기계 검사 ${remCheck}곳, 판정 ${remJudgeLines}줄 → 약 ${hours.toFixed(1)}시간 (재녹음 포함, 판정 한도에 걸리면 더 걸림)`);
