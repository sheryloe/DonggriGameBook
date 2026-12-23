import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), "utf8");
const parse = (...segments) => JSON.parse(read(...segments));

const sharedTypes = read("packages", "app-runtime", "src", "types", "game.ts");
const part1Types = read("apps", "part1", "src", "types", "game.ts");
const schema = parse("schemas", "chapter_event.schema.json");
const runtimePack = parse("public", "runtime-content", "game-content-pack.json");

const sharedStringDeclarations = sharedTypes.match(/demo_route\?: string;/gu) ?? [];
const sharedArrayDeclarations = sharedTypes.match(/demo_route\?: EventId\[\];/gu) ?? [];
const privateFailures = [];
const runtimeFailures = [];

for (let chapterNumber = 1; chapterNumber <= 20; chapterNumber += 1) {
  const lowerId = `ch${String(chapterNumber).padStart(2, "0")}`;
  const upperId = lowerId.toUpperCase();
  const privateChapter = parse("private", "content", "data", "chapters", `${lowerId}.json`);
  const runtimeChapter = runtimePack.chapters?.[upperId];

  if (typeof privateChapter.demo_route !== "string") {
    privateFailures.push(`${lowerId}:${typeof privateChapter.demo_route}`);
  }
  if (typeof runtimeChapter?.demo_route !== "string") {
    runtimeFailures.push(`${upperId}:${typeof runtimeChapter?.demo_route}`);
  }
}

const checks = [
  {
    id: "S04-001",
    pass: sharedStringDeclarations.length === 2 && sharedArrayDeclarations.length === 0,
    detail: `shared string=${sharedStringDeclarations.length} array=${sharedArrayDeclarations.length}`
  },
  {
    id: "S04-002",
    pass: schema.properties?.demo_route?.type === "string",
    detail: `schema=${schema.properties?.demo_route?.type ?? "missing"}`
  },
  {
    id: "S04-003",
    pass: /demo_route: string;/u.test(part1Types),
    detail: "P1 type declares demo_route as string"
  },
  {
    id: "S04-004",
    pass: privateFailures.length === 0,
    detail: `private=${20 - privateFailures.length}/20${privateFailures.length ? ` failures=${privateFailures.join("|")}` : ""}`
  },
  {
    id: "S04-005",
    pass: runtimeFailures.length === 0,
    detail: `runtime=${20 - runtimeFailures.length}/20${runtimeFailures.length ? ` failures=${runtimeFailures.join("|")}` : ""}`
  }
];

for (const check of checks) {
  console.log(`[${check.pass ? "PASS" : "FAIL"}] ${check.id} ${check.detail}`);
}

process.exit(checks.every((check) => check.pass) ? 0 : 1);
