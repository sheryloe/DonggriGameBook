// Blind listening page for the human judge: shuffled clips with only a number, answer key in a separate file.
//   node build_blind_page.mjs <judge-items.json> <out.html> <answer-key.json> [title]
import fs from "node:fs";
const [itemsPath, outHtml, keyPath, title = "블라인드 청취"] = process.argv.slice(2);
const items = JSON.parse(fs.readFileSync(itemsPath, "utf8"));
// group by line so the same sentence's variants sit together (still unlabeled, order shuffled inside the group)
const byLine = {};
for (const it of items) { const [, line] = it.id.includes("|") ? it.id.split("|") : ["", it.id]; (byLine[line] ??= []).push(it); }
const key = []; let n = 0;
const groups = Object.entries(byLine).map(([line, xs], gi) => {
  xs.sort(() => Math.random() - 0.5);
  const rows = xs.map((x) => { n += 1; key.push({ number: n, id: x.id, file: x.file }); return `<div class="clip"><b>${n}</b><audio controls preload="none" src="file:///${x.file.split(String.fromCharCode(92)).join("/")}"></audio><label>점수 <select data-n="${n}"><option value="">-</option>${[1,2,3,4,5,6,7,8,9,10].map((v) => `<option>${v}</option>`).join("")}</select></label></div>`; }).join("");
  return `<section><h3>${gi + 1}. ${xs[0].text}</h3>${rows}</section>`;
}).join("");
fs.writeFileSync(outHtml, `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>${title}</title><style>body{font:15px/1.6 "Malgun Gothic",sans-serif;max-width:900px;margin:auto;padding:24px;background:#111;color:#eee}section{border-top:1px solid #333;padding:12px 0}.clip{display:flex;gap:12px;align-items:center;margin:6px 0}audio{width:420px}select{font-size:14px}textarea{width:100%;height:120px;background:#000;color:#9f9}</style></head><body><h1>${title}</h1><p>같은 문장의 변형들이 번호만 달고 섞여 있습니다. 듣고 1~10점을 고르세요(10=성우, 5=합성음 티 나지만 쓸 만함). 아래 「결과 복사」를 눌러 나온 텍스트를 저에게 붙여 주세요.</p>${groups}<p><button onclick="const o=[...document.querySelectorAll('select')].filter(s=>s.value).map(s=>s.dataset.n+'='+s.value).join(' ');document.getElementById('r').value=o;navigator.clipboard&&navigator.clipboard.writeText(o)">결과 복사</button></p><textarea id="r" readonly></textarea></body></html>`);
fs.writeFileSync(keyPath, JSON.stringify(key, null, 1));
console.log(`[BLIND] ${n} clips in ${Object.keys(byLine).length} groups -> ${outHtml}`);
