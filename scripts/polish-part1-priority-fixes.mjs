import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const reportPath = path.join(outDir, "PART1_PRIORITY_TEXT_POLISH.json");
const mdPath = path.join(outDir, "PART1_PRIORITY_TEXT_POLISH.md");

const chapters = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const phraseAlternatives = new Map([
  [
    "보급품과 탈출선이 같은 손에 오래 머물 수 없다",
    [
      "손에 남길 짐과 등에 업을 사람을 같은 저울에 올릴 수 없다",
      "상자 하나를 더 붙잡는 동안 배는 한 칸씩 멀어진다",
      "살릴 물자와 살릴 사람은 같은 손아귀에 오래 들어오지 않는다",
      "수로가 닫히기 전에 버릴 것과 데려갈 것을 나눠야 한다",
      "남길 짐을 고르는 동안 출구의 물소리가 조금씩 낮아진다",
      "챙긴 상자의 무게만큼 뒤따르는 발소리도 가까워진다",
      "탈출선의 자리는 넓지 않고, 망설임은 언제나 제 몫을 요구한다",
      "물자 냄새가 짙어질수록 숨어 있던 시선도 한 걸음 다가온다",
      "살아 나갈 길은 짐칸보다 좁고, 선택은 그보다 더 좁다",
      "손끝의 보급품은 따뜻하지만 물 아래의 길은 오래 기다리지 않는다",
      "배에 실을 것과 등에 남길 것을 지금 나눠야 한다",
      "가져갈 것의 이름을 부르는 순간, 두고 갈 것의 얼굴도 떠오른다",
      "젖은 상자 하나가 목숨 하나의 자리를 밀어낼 수 있다",
      "검은 물길은 친절하지 않아, 늦은 결정을 다시 태워 주지 않는다",
      "남은 칸을 세는 동안 수문 안쪽의 숨도 함께 줄어든다",
      "보급을 더듬는 손이 길어질수록 철수선의 그림자는 짧아진다",
      "수몰시장은 필요한 것을 내주지만, 대신 시간을 받아 간다",
      "한 손은 사람을 붙잡고, 다른 손은 젖은 상자를 놓아야 한다",
      "배수문의 물살은 누구를 기다릴지 고르게 해 주지 않는다",
      "가벼운 몸으로 나갈지, 무거운 후회로 남을지 정해야 한다",
      "젖은 골목은 챙긴 것보다 놓친 것을 더 오래 기억한다",
      "표식 하나를 더 확인하는 동안 물밑의 울림은 이름을 배운다",
      "탈출선의 금속 난간은 필요한 만큼만 손을 받아 준다",
      "짐을 덜수록 길은 좁아지고, 짐을 늘릴수록 숨은 짧아진다",
      "수로의 끝은 한 번만 열린다. 그 전에 손을 비워야 한다",
      "살아남을 몫은 넓지 않다. 남길 것부터 정해야 한다",
      "젖은 바닥은 결정을 미루는 발자국을 가장 또렷하게 남긴다",
      "상자를 안은 팔이 굳을수록 배를 잡을 손은 늦어진다",
    ],
  ],
  [
    "챙긴 만큼 버틸 수 있지만, 오래 머문 만큼 들킨다",
    [
      "챙긴 만큼 숨은 길어지지만, 머문 자리는 유리 위에 남는다",
      "물자는 등을 받쳐 주지만, 지체한 시간은 빛을 불러온다",
      "손에 넣은 것은 다음 문을 버티게 하고, 늦어진 발은 반사면에 걸린다",
      "가져간 만큼 버틸 수 있어도, 남은 시간은 더는 숨겨 주지 않는다",
      "보급품은 숨을 늘리지만, 쇼룸의 유리는 머문 자리를 외운다",
      "가방이 무거워질수록 발소리는 유리벽에 더 오래 남는다",
      "필요한 것을 접어 넣는 동안 반사체의 고개가 조금씩 돌아온다",
      "챙긴 물건은 뒤를 받치지만, 늦은 걸음은 먼저 들킨다",
      "유리 아래의 보급은 도움이 되지만, 빛은 기다린 시간을 세어 둔다",
      "손이 바빠질수록 빠져나갈 각도는 한 뼘씩 줄어든다",
      "보급을 더하면 버틸 수 있고, 시간을 더 쓰면 표적이 된다",
      "진열대가 내준 물건마다 반사체가 네 위치를 한 번 더 배운다",
      "남은 물자를 챙길수록 다음 출구까지의 침묵은 짧아진다",
      "가진 것은 늘지만, 유리정원이 허락한 여백은 줄어든다",
      "주머니가 찰수록 몸을 접을 틈은 얇아진다",
      "전력반 하나가 길을 밝히는 대신, 빛은 네 손의 위치를 기억한다",
    ],
  ],
]);

const directReplacements = new Map([
  ["물방울 박자이", "물방울 박자가"],
  ["시야은", "시야는"],
  ["목소리이", "목소리가"],
  ["감염체은", "감염체는"],
  ["서버 정리이", "서버 정리가"],
]);

function rotatePhrase(text, counters) {
  let output = text;
  for (const [phrase, alternatives] of phraseAlternatives.entries()) {
    while (output.includes(phrase)) {
      const index = counters.get(phrase) ?? 0;
      counters.set(phrase, index + 1);
      output = output.replace(phrase, alternatives[index % alternatives.length]);
    }
  }
  for (const [from, to] of directReplacements.entries()) {
    output = output.replaceAll(from, to);
  }
  output = output.replaceAll("쇼룸 보급품 쇼룸 보급품", "쇼룸 보급품");
  output = output.replaceAll("상층 반복 상층 반복", "상층 반복");
  output = output.replaceAll("동작 접근선 동작 접근선", "동작 접근선");
  output = output.replaceAll("하늘다리 접근 하늘다리 접근을", "하늘다리 접근의");
  output = output.replaceAll("유리 위를 걷다이", "유리 위를 걷는 길이");
  output = output.replaceAll("깨진 쇼윈도 뒤편로", "깨진 쇼윈도 뒤편으로");
  output = output.replaceAll("멈춘 컨베이어 옆는", "멈춘 컨베이어 옆은");
  output = output.replaceAll("멈춘 컨베이어 옆로", "멈춘 컨베이어 옆으로");
  output = output.replaceAll("서버 랙 아래 어둠로", "서버 랙 아래 어둠으로");
  output = output.replaceAll("라인 전원 복구을", "라인 전원 복구를");
  output = output.replaceAll("남하 결정을 비켜", "남하 결정선을 비켜");
  output = output.replaceAll("수로 정리 물방울 박자가", "수로의 물방울 박자가");
  output = output.replaceAll("침수 매복 물방울 박자가", "침수 매복의 물방울 박자가");
  output = output.replaceAll("수몰시장 뒤편 물방울 박자가", "수몰시장 뒤편의 물방울 박자가");
  output = output.replace(/([^.!?\n"]{2,42}?)의 공기 속에서 같은 문장은 다른 무게로 돌아와/gu, "$1의 공기가 무거워지며");
  output = output.replace(/([^.!?\n"]{2,42}?)의 공기 속에서 같은 문장은 다른 무게로 돌아왔다/gu, "$1의 공기는 조금 더 무거워졌다");
  output = output.replace(/([^.!?\n"]{2,42}?)의 선택지는 같은 방향을 가리키지 않았다/gu, "$1 앞의 길은 둘로 갈라졌다");
  output = output.replace(/([가-힣A-Za-z0-9]+(?: [가-힣A-Za-z0-9]+){0,3}) \1(?=(?:의|을|를|이|가|은|는|와|과| 움직임| 흔들림| 붙잡| 느린| 깨어| 짧| 돌아| 깊| 옆문| 긴| 길))/gu, "$1");
  return output;
}

function visit(value, counters, stats) {
  if (typeof value === "string") {
    const next = rotatePhrase(value, counters);
    if (next !== value) stats.changedStrings += 1;
    return next;
  }
  if (Array.isArray(value)) return value.map((item) => visit(item, counters, stats));
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = visit(value[key], counters, stats);
  }
  return value;
}

await fs.mkdir(outDir, { recursive: true });

const report = {
  generated_at: new Date().toISOString(),
  files: [],
  phrase_counts: {},
  direct_replacements: [...directReplacements.keys()],
};

for (const chapter of chapters) {
  const filePath = path.join(chapterDir, `${chapter}.json`);
  const original = await fs.readFile(filePath, "utf8");
  const data = JSON.parse(original);
  const counters = new Map();
  const stats = { changedStrings: 0 };
  visit(data, counters, stats);
  const next = `${JSON.stringify(data, null, 2)}\n`;
  if (next !== original) await fs.writeFile(filePath, next, "utf8");
  report.files.push({
    file: path.relative(rootDir, filePath),
    changed_strings: stats.changedStrings,
    changed: next !== original,
  });
  for (const [phrase, count] of counters.entries()) {
    report.phrase_counts[phrase] = (report.phrase_counts[phrase] ?? 0) + count;
  }
}

const md = [
  "# Part 1 Priority Text Polish",
  "",
  `- generated_at: ${report.generated_at}`,
  `- changed_files: ${report.files.filter((file) => file.changed).length}`,
  "",
  "## Phrase Rotation",
  "",
  ...Object.entries(report.phrase_counts).map(([phrase, count]) => `- ${phrase}: ${count}`),
  "",
  "## Files",
  "",
  ...report.files.map((file) => `- ${file.file}: ${file.changed ? "changed" : "unchanged"} (${file.changed_strings} strings)`),
  "",
].join("\n");

await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdPath, md, "utf8");

console.log(JSON.stringify({
  changed_files: report.files.filter((file) => file.changed).length,
  phrase_counts: report.phrase_counts,
  output: path.relative(rootDir, reportPath),
}, null, 2));
