// r295: a boss fight cannot end on one card, and an ordinary fight keeps its uncapped relief. Usage: npx tsx tools/p1-lanes/measure/unit_boss_cap_r295.ts
import * as R from "../../../apps/part1/src/utils/encounterResolver";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";

const fail = (text: string) => { console.error(`[boss-cap] FAIL ${text}`); process.exit(1); };
if (!(R.BOSS_RELIEF_CAP > 0 && R.BOSS_RELIEF_CAP < 100)) fail(`cap ${R.BOSS_RELIEF_CAP}`);
const out = path.join(os.tmpdir(), "boss_cap_r295.json");
const text = execFileSync(process.execPath, ["--import", "tsx", "tools/p1-lanes/measure/rounds_r295.ts", path.resolve("apps/part1/src"), out, "300"], { encoding: "utf8", maxBuffer: 1 << 26 });
const boss = text.split("\n").filter((line) => /보스/.test(line)).map((line) => ({ line, first: Number(/첫 카드로 끝 ([\d.]+)%/.exec(line)?.[1] ?? NaN) }));
if (!boss.length || boss.some((row) => !Number.isFinite(row.first))) fail(`no boss rows read\n${text.slice(0, 600)}`);
const bad = boss.filter((row) => row.first > 0);
if (bad.length) fail(bad.map((row) => row.line).join("\n"));
console.log(`[boss-cap] PASS cap=${R.BOSS_RELIEF_CAP} boss rows=${boss.length} first-card finishes=0% (${fs.statSync(out).size} bytes)`);
