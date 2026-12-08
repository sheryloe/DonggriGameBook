// r195m row 23 (결과문의 선택 반영): 결과 첫 문장이 선택한 라벨의 동사·사물을 지명하는 비율. 읽기 전용(장 JSON·앱 소스를 읽기만 한다).
// scripts/audit-part1-outcome-presentation.mjs 는 결정 213개와 투영 해시만 검증하고 지명률은 재지 않는다(그래서 이 프로브가 있다).
// 쌍 = (결과 이벤트, 그 결과로 들어오는 선택). 첫 문장 정의 3가지를 모두 잰다:
//   S = 화면에서 가장 먼저 나오는 요약(summary)의 첫 문장 (OutcomeCopyReceipt 는 summary 를 굵게 먼저 그린다)
//   B = body[0] (본문 첫 줄)
//   SB = S 또는 B 중 하나라도
// 어휘 일치 두 단계: strict = 라벨의 명사 토큰(조사 뗀 2자 이상) 전체나 동사 어간이 문장에 그대로 있다 / loose = 명사 토큰의 2자 부분문자열이라도 있다.
// Usage: node probe_outcome_naming_r195m.mjs <outJson>
import fs from "node:fs";
import path from "node:path";

const repo = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const outFile = process.argv[2] ?? "outcome_naming_r195m.json";
const manifest = fs.readFileSync(path.join(repo, "apps/part1/src/content/outcomePresentationManifest.ts"), "utf8");
const decision = new Map([...manifest.matchAll(/"(EV_[^"]+)": "(unique-emotional-beat|numeric-only-receipt|merge-safe)"/g)].map((m) => [m[1], m[2]]));

const firstSentence = (text) => {
  const t = String(text ?? "").trim();
  const m = t.match(/^.*?[.!?。](?=\s|$)/su);
  return (m ? m[0] : t).trim();
};
const PARTICLE = /(으로서|으로|에서|에게|까지|부터|처럼|보다|을|를|은|는|이|가|에|의|로|와|과|도|만|랑)$/u;
const hangul = (ch) => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 } : null; };
const compose = (cho, jung, jong) => String.fromCharCode(0xac00 + cho * 588 + jung * 28 + jong);
function verbStem(word) {
  // 「훑는다」→훑, 「지운다」→지우, 「챙긴다」→챙기, 「한다」→하(제외 대상), 「나선다」→나서
  let w = word.replace(/[「」"'.,]/g, "");
  if (!w.endsWith("다")) return null;
  w = w.slice(0, -1);
  if (w.endsWith("는")) return w.slice(0, -1) || null;
  const last = w[w.length - 1];
  const h = last && hangul(last);
  if (h && h.jong === 4) return w.slice(0, -1) + compose(h.cho, h.jung, 0); // ㄴ받침 → 어간 모음
  if (h && h.jong === 8) return w.slice(0, -1) + compose(h.cho, h.jung, 0); // ㄹ받침(한다형 아님) 보수적 처리
  return w || null;
}
const GENERIC_STEMS = new Set(["하", "되", "이", "있", "없", "받", "얻", "쓰"]);
function tokensOf(label) {
  const words = String(label).replace(/[「」"']/g, "").split(/\s+/).filter(Boolean);
  const verbWord = words[words.length - 1];
  const stem = verbStem(verbWord);
  const nouns = words.slice(0, -1).map((w) => w.replace(PARTICLE, "")).filter((w) => w.length >= 2);
  return { nouns, stem: stem && !GENERIC_STEMS.has(stem) ? stem : null, rawStem: stem };
}
function hit(sentence, label) {
  const { nouns, stem, rawStem } = tokensOf(label);
  const strictNoun = nouns.filter((n) => sentence.includes(n));
  const strictVerb = stem && sentence.includes(stem) ? stem : (stem && stem.length >= 2 && sentence.includes(stem.slice(0, -1)) ? stem.slice(0, -1) : null);
  const looseNoun = nouns.flatMap((n) => { const out = []; for (let i = 0; i + 2 <= n.length; i += 1) { const g = n.slice(i, i + 2); if (sentence.includes(g)) out.push(g); } return out; });
  return { nouns, stem: rawStem, strict: strictNoun.length > 0 || Boolean(strictVerb), loose: looseNoun.length > 0, strictNoun, strictVerb, looseNoun: [...new Set(looseNoun)] };
}
// 템플릿 오답: 요약이 「소음 감소/낮춤」인데 선택 효과가 소음 +, 또는 그 반대.
function directionMismatch(summary, effects) {
  const out = [];
  for (const stat of ["소음", "오염", "감염", "부상", "상처"]) {
    const key = { 소음: "noise", 오염: "contamination", 감염: "infection", 부상: "injury", 상처: "injury" }[stat];
    const eff = (effects ?? []).filter((e) => (e.op === "add_stat" || e.op === "update_stat") && e.target === key).reduce((s, e) => s + Number(e.value ?? 0), 0);
    const sentences = String(summary).split(/(?<=[.!?])\s+/u).filter((s) => s.includes(stat));
    for (const s of sentences) {
      const down = /(낮|줄|감소|죽였|가라앉|덜)/u.test(s); const up = /(올랐|오른|커졌|커진|늘|깨웠|높아)/u.test(s);
      if (down && !up && eff > 0) out.push({ stat, eff, sentence: s });
      if (up && !down && eff < 0) out.push({ stat, eff, sentence: s });
    }
  }
  return out;
}

const pairs = [];
const outcomes = [];
for (let i = 1; i <= 5; i += 1) {
  const chapterId = `CH0${i}`;
  const chapter = JSON.parse(fs.readFileSync(path.join(repo, `private/content/data/chapters/ch0${i}.json`), "utf8"));
  for (const o of chapter.events.filter((e) => e.event_type === "outcome")) {
    const summary = o.text?.summary ?? "";
    const body0 = (o.text?.body ?? [])[0] ?? "";
    const blocksCond = (o.text?.scene_blocks ?? []).some((b) => (b.conditions?.length ?? 0) > 0);
    const incoming = [];
    for (const e of chapter.events) for (const ch of e.choices ?? []) if (ch.next_event_id === o.event_id) incoming.push({ src: e.event_id, choice_id: ch.choice_id, label: ch.label, effects: ch.effects ?? [] });
    const S = firstSentence(summary); const B = firstSentence(body0);
    const rows = incoming.map((c) => {
      const hs = hit(S, c.label); const hb = hit(B, c.label); const hsb = hit(`${S} ${B}`, c.label);
      return {
        chapter: chapterId, outcome: o.event_id, decision: decision.get(o.event_id) ?? null, src: c.src, choice_id: c.choice_id, label: c.label,
        S, B, hS: hs, hB: hb,
        strictS: hs.strict, looseS: hs.strict || hs.loose, strictB: hb.strict, looseB: hb.strict || hb.loose, strictSB: hsb.strict, looseSB: hsb.strict || hsb.loose,
        directionMismatch: directionMismatch(summary, c.effects),
      };
    });
    outcomes.push({ chapter: chapterId, outcome: o.event_id, decision: decision.get(o.event_id) ?? null, incoming: incoming.length, sceneBlocksConditional: blocksCond, S, B });
    pairs.push(...rows);
  }
}
const rate = (rows, k) => rows.length ? +(rows.filter((r) => r[k]).length / rows.length * 100).toFixed(1) : null;
const keys = ["strictS", "looseS", "strictB", "looseB", "strictSB", "looseSB"];
const agg = (rows) => Object.fromEntries([["pairs", rows.length], ...keys.map((k) => [k, `${rows.filter((r) => r[k]).length}/${rows.length} = ${rate(rows, k)}%`])]);
// 결과 단위: 모든 들어오는 선택이 통과해야 통과(엄격) / 하나라도 통과(관대)
const byOutcome = new Map();
for (const p of pairs) { if (!byOutcome.has(p.outcome)) byOutcome.set(p.outcome, []); byOutcome.get(p.outcome).push(p); }
const outcomeAgg = (k, mode) => { const arr = [...byOutcome.values()]; const pass = arr.filter((rs) => mode === "all" ? rs.every((r) => r[k]) : rs.some((r) => r[k])).length; return `${pass}/${arr.length} = ${(pass / arr.length * 100).toFixed(1)}%`; };
const summary = {
  outcomes: outcomes.length, noIncoming: outcomes.filter((o) => o.incoming === 0).map((o) => o.outcome), multiIncoming: outcomes.filter((o) => o.incoming > 1).length,
  conditionalSceneBlockOutcomes: outcomes.filter((o) => o.sceneBlocksConditional).map((o) => o.outcome),
  decisionCounts: Object.fromEntries(["unique-emotional-beat", "numeric-only-receipt", "merge-safe"].map((d) => [d, outcomes.filter((o) => o.decision === d).length])),
  pairsAll: agg(pairs),
  pairsByDecision: Object.fromEntries(["unique-emotional-beat", "numeric-only-receipt", "merge-safe"].map((d) => [d, agg(pairs.filter((p) => p.decision === d))])),
  perChapter: Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((c) => [c, agg(pairs.filter((p) => p.chapter === c))])),
  perOutcomeAll: Object.fromEntries(keys.map((k) => [k, outcomeAgg(k, "all")])),
  perOutcomeAny: Object.fromEntries(keys.map((k) => [k, outcomeAgg(k, "any")])),
  directionMismatchCount: pairs.filter((p) => p.directionMismatch.length).length,
};
fs.writeFileSync(outFile, JSON.stringify({ summary, directionMismatches: pairs.filter((p) => p.directionMismatch.length), verbOnlyHitsS: pairs.filter((p) => p.strictS && p.hS.strictNoun.length === 0).map((p) => ({ outcome: p.outcome, label: p.label, S: p.S, stem: p.hS.stem, matchedVerb: p.hS.strictVerb })), nounHitsS: pairs.filter((p) => p.strictS && p.hS.strictNoun.length > 0).map((p) => ({ outcome: p.outcome, label: p.label, S: p.S, matched: p.hS.strictNoun })), missesStrictS: pairs.filter((p) => !p.strictS).map(({ hS, hB, ...r }) => ({ ...r, nouns: hS.nouns, stem: hS.stem })), pairs: pairs.map(({ hS, hB, ...r }) => r) }, null, 1));
console.log(JSON.stringify(summary, null, 1));
