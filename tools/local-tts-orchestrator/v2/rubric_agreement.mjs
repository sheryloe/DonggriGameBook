// Agreement between judge runs under rubric v2:  node rubric_agreement.mjs <calib_dir>
// Compares judge-v2-<tier>-<a|b>.json files on the same clips: test-retest of one tier (a vs b) against agreement between tiers.
// Per pair: exact agreement of the mood level, quadratic weighted kappa on mood and voice levels, rank correlation of the computed
// natural score, mean shift of the computed scores, and how often both runs pick the same best take of a line.
// "The tier does not matter" is claimed only when agreement between tiers is not worse than a tier's own test-retest.
import fs from "node:fs";
import path from "node:path";
const dir = path.resolve(process.argv[2]);
const rd = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const lines = rd(`${dir}/lines.json`);
const norm = (s) => String(s ?? "").replace(/[^가-힣0-9]/g, "");
const ed = (a, b) => { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const cer = (h, r) => ed(norm(h), norm(r)) / Math.max(1, norm(r).length);
const files = fs.readdirSync(dir).filter((f) => /^judge-v2-(low|medium|high)-[ab]\.json$/.test(f)).sort();
const runs = {};
for (const f of files) {
  const rows = rd(`${dir}/${f}`) ?? []; const name = f.replace(/^judge-v2-|\.json$/g, "");
  const valid = new Map(); let tot = 0, ok = 0; const dec = [];
  for (const l of lines) {
    const rs = rows.filter((x) => x.line === l.id); if (!rs.length) continue; tot++;
    const d = rs.find((x) => x.variant === "DECOY"); if (d) dec.push(d.voice_level);
    if (!d || d.voice_level > 1 || cer(d.transcript, l.text) <= 0.5) continue; ok++;
    for (const x of rs) if (x.variant !== "DECOY" && cer(x.transcript, l.text) <= 0.15) valid.set(`${l.id}|${x.variant}`, x);
  }
  runs[name] = { valid, tot, ok, dec };
}
const names = Object.keys(runs);
console.log("run".padEnd(10), "lines".padEnd(6), "valid-lines".padEnd(12), "valid-clips".padEnd(12), "decoy voice levels");
for (const n of names) console.log(n.padEnd(10), String(runs[n].tot).padEnd(6), String(runs[n].ok).padEnd(12), String(runs[n].valid.size).padEnd(12), runs[n].dec.join(","));
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const kappaQ = (x, y, k = 4) => {
  const n = x.length, O = Array.from({ length: k }, () => Array(k).fill(0)); x.forEach((v, i) => O[v][y[i]]++);
  const rx = O.map((r) => r.reduce((s, v) => s + v, 0)), cy = Array.from({ length: k }, (_, j) => O.reduce((s, r) => s + r[j], 0));
  let num = 0, den = 0;
  for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const w = ((i - j) ** 2) / ((k - 1) ** 2); num += w * O[i][j]; den += w * rx[i] * cy[j] / n; }
  return den === 0 ? NaN : 1 - num / den;
};
const rank = (a) => { const idx = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = Array(a.length); let i = 0; while (i < idx.length) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const av = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k][1]] = av; i = j + 1; } return r; };
const pearson = (x, y) => { const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : NaN; };
const bestOf = (run, id) => {
  const c = [...run.valid.entries()].filter(([k]) => k.startsWith(id + "|")).map(([, x]) => x);
  if (c.length < 2) return null;
  return c.sort((p, q) => (q.mood + q.voice + q.natural) - (p.mood + p.voice + p.natural) || p.rank - q.rank)[0].variant;
};
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : "-");
function pair(a, b) {
  const ks = [...runs[a].valid.keys()].filter((k) => runs[b].valid.has(k)); if (ks.length < 6) return null;
  const A = ks.map((k) => runs[a].valid.get(k)), B = ks.map((k) => runs[b].valid.get(k));
  const top = lines.map((l) => [bestOf(runs[a], l.id), bestOf(runs[b], l.id)]).filter(([p, q]) => p && q);
  return { n: ks.length, exactMood: A.filter((x, i) => x.mood_level === B[i].mood_level).length / ks.length, within1Mood: A.filter((x, i) => Math.abs(x.mood_level - B[i].mood_level) <= 1).length / ks.length,
    kMood: kappaQ(A.map((x) => x.mood_level), B.map((x) => x.mood_level)), kVoice: kappaQ(A.map((x) => x.voice_level), B.map((x) => x.voice_level)), sNat: pearson(rank(A.map((x) => x.natural)), rank(B.map((x) => x.natural))),
    dMood: mean(A.map((x, i) => x.mood - B[i].mood)), dNat: mean(A.map((x, i) => x.natural - B[i].natural)), top1: top.length ? top.filter(([p, q]) => p === q).length / top.length : NaN, topN: top.length };
}
console.log("\n" + "pair".padEnd(18), "clips".padEnd(6), "mood-exact".padEnd(11), "mood+-1".padEnd(8), "k-mood".padEnd(8), "k-voice".padEnd(9), "rho-nat".padEnd(9), "shift mood/nat".padEnd(16), "same-best-take");
const out = [];
for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
  const p = pair(names[i], names[j]); if (!p) continue;
  const kind = names[i].split("-")[0] === names[j].split("-")[0] ? "retest" : "tier";
  out.push({ a: names[i], b: names[j], kind, ...p });
  console.log(`${names[i]} ~ ${names[j]}`.padEnd(18), String(p.n).padEnd(6), `${(100 * p.exactMood).toFixed(0)}%`.padEnd(11), `${(100 * p.within1Mood).toFixed(0)}%`.padEnd(8), f2(p.kMood).padEnd(8), f2(p.kVoice).padEnd(9), f2(p.sNat).padEnd(9), `${f2(p.dMood)} / ${f2(p.dNat)}`.padEnd(16), `${(100 * p.top1).toFixed(0)}% (${p.topN} lines) [${kind}]`);
}
const avg = (k, key) => { const s = out.filter((o) => o.kind === k && Number.isFinite(o[key])); return s.length ? mean(s.map((o) => o[key])) : NaN; };
console.log(`\nmean over pairs   retest: k-mood ${f2(avg("retest", "kMood"))}, same-best ${f2(avg("retest", "top1"))}   |   between tiers: k-mood ${f2(avg("tier", "kMood"))}, same-best ${f2(avg("tier", "top1"))}`);
for (const n of names) {
  const v = [...runs[n].valid.values()];
  console.log(`${n.padEnd(10)} mood mean ${f2(mean(v.map((x) => x.mood)))}  voice mean ${f2(mean(v.map((x) => x.voice)))}  natural mean ${f2(mean(v.map((x) => x.natural)))}  mood>=9 share ${(100 * v.filter((x) => x.mood >= 9).length / Math.max(1, v.length)).toFixed(0)}%`);
}
fs.writeFileSync(`${dir}/rubric-agreement.json`, JSON.stringify({ runs: names.map((n) => ({ run: n, lines: runs[n].tot, valid_lines: runs[n].ok, valid_clips: runs[n].valid.size })), pairs: out }, null, 1));
