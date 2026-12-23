import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const targets = [
  {
    relative: "private/content/data/chapters/ch02.json",
    sha256: "f86035b7f9115f0b6fd66cfa0388bd8f1a30504cf6757532ca019d5723162e2a",
    replacements: [[
      "CH01 철수 회수 · 잔존 물자 확보 → 수로 진입 보급은 늘었지만 늦은 철수의 빚이 남음",
      "CH01 철수 회수 · 잔존 물자 확보 → 수로 진입 보급 묶음 증가 / 즉시 이탈 포기 기록 유지",
    ]],
  },
  {
    relative: "private/content/data/chapters/ch04.json",
    sha256: "43ba2dd0fd2395f79f214471d9569e119a9da31daa1d24f50c2514c0204092d4",
    replacements: [[
      "CH03 철수 회수 · 연막 이탈 → 진입 소음 -1, 냉장 상자 접근 여유 확보",
      "CH03 철수 회수 · 연막 이탈 → 진입 소음 -1 / 정면 압박 대신 은폐 철수 기록 유지",
    ]],
  },
  {
    relative: "private/content/data/chapters/ch05.json",
    sha256: "e8239cbd346074d7d644b7c5435e7ea5f425d60390794a588b6b0b9515909faa",
    replacements: [
      [
        "CH04 대피 회수 · 의료 상자 우선 → 회복 물자·예비 통로 확보 / 뒤칸 생존자와 한소명 신뢰의 빚",
        "CH04 대피 회수 · 의료 상자 우선 → 회복 물자·예비 통로 +1 / 경로 부담 +1·한소명 신뢰 -1",
      ],
      [
        "CH04 대피 회수 · 생존자 명단 우선 → 대피 인원·한소명 신뢰 확보 / 의료 상자 파손과 예비 통로 감소",
        "CH04 대피 회수 · 생존자 명단 우선 → 연민 +1·한소명 신뢰 +1 / 소음 +1·예비 통로 -1",
      ],
    ],
  },
];

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const results = [];
for (const target of targets) {
  const absolute = path.join(process.cwd(), ...target.relative.split("/"));
  const raw = fs.readFileSync(absolute, "utf8");
  const sourceSha256 = hash(raw);
  if (sourceSha256 !== target.sha256) {
    throw new Error(`${target.relative}: source SHA drift expected ${target.sha256}, received ${sourceSha256}`);
  }
  let output = raw;
  for (const [before, after] of target.replacements) {
    const count = output.split(before).length - 1;
    if (count !== 1) throw new Error(`${target.relative}: expected one copy match, received ${count}`);
    output = output.replace(before, after);
  }
  JSON.parse(output.replace(/^\uFEFF/u, ""));
  if (apply) fs.writeFileSync(absolute, output, "utf8");
  results.push({ target: target.relative, replacements: target.replacements.length, source_sha256: sourceSha256, output_sha256: hash(output), applied: apply });
}

console.log(JSON.stringify({ schema: "donggrol.apr029.guarded_transform.v1", results }, null, 2));
