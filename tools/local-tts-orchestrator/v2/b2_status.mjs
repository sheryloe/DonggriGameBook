// Per-folder progress table of the B2 voice job (called by b2_status.ps1; can be run alone: node b2_status.mjs).
import fs from "node:fs";
const R = "F:/DonggriPlatform_Asset/runtime/DonggrolGameBook/tts-orchestrator";
const rd = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const nWav = (d) => { try { return fs.readdirSync(d).filter((f) => f.endsWith(".wav")).length; } catch { return 0; } };
const judged = (X, p) => new Set((rd(`${X}/judge-pass${p}.json`) ?? []).map((r) => r.line)).size;
const pad = (s, n) => String(s).padEnd(n);
let active = null;
console.log(`${pad("폴더", 15)}${pad("줄", 5)}${pad("녹음", 6)}${pad("변환", 6)}${pad("agy1", 6)}${pad("agy2", 6)}판정 현황`);
for (const d of ["pilot-b2-ch01", "b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]) {
  const X = `${R}/${d}`, lines = rd(`${X}/lines.json`);
  if (!lines) continue;
  const s = rd(`${X}/summary.json`);
  const done = fs.existsSync(`${X}/CHAPTER_DONE`);
  if (!done && !active) active = d;
  const counts = s ? Object.entries(s.counts).map(([k, v]) => `${k}=${v}`).join(" ") + ` (재녹음 ${s.completed_rounds}회 끝)` : "-";
  const rounds = ["r1", "r2", "r3", "r4", "r5", "r6"].filter((r) => fs.existsSync(`${X}/${r}/lines.json`)).map((r) => `${r}:${rd(`${X}/${r}/lines.json`).length}줄`).join(" ");
  console.log(`${pad(d, 15)}${pad(lines.length, 5)}${pad(nWav(`${X}/qwen`), 6)}${pad(nWav(`${X}/B`), 6)}${pad(judged(X, 1), 6)}${pad(judged(X, 2), 6)}${done ? "완료 " : ""}${counts}${rounds ? " | " + rounds : ""}`);
}
console.log(active ? `\n지금 처리 중인 폴더: ${active}` : "\n모든 폴더 완료");
try { console.log("러너 상태:", fs.readFileSync(`${R}/b2-state.txt`, "utf8").trim().slice(0, 160)); } catch {}
const ag = rd(`${R}/agy-status.json`);
if (ag) { const age = Math.round((Date.now() - ag.checked_ms) / 60000); console.log(age > 40 ? `agy: 마지막 확인이 ${age}분 전이라 현재 상태는 모름 (당시: ${ag.state})` : `agy: ${ag.state === "ok" ? "사용 가능" : ag.state === "quota" ? "한도 걸림(20분마다 다시 확인)" : "응답 없음"} · ${age}분 전 확인`); }
const pend = [];
for (const d of ["b2-CH01", "b2-CH02", "b2-CH03", "b2-CH04", "b2-CH05"]) { const s = rd(`${R}/${d}/summary.json`); if (s) pend.push(`${d}: agy 대기 ${s.counts.unjudged ?? 0}, 재녹음 대기 ${s.counts.retake ?? 0}`); }
if (pend.length) console.log("판정/재녹음 대기:", pend.join(" | "));
