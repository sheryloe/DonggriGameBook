// r220 (item 8): every real save the lanes hold goes through the store's own migrate() with the new contentRevision fill, and through the shape check.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_save_revision_r220.ts > <out.json>
import fs from "node:fs";
import path from "node:path";
async function main() {
  const mem: Record<string, string> = {};
  (globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; }, key: (i: number) => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; }, clear: () => {} };
  const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
  const { useGameStore, PART1_CONTENT_REVISION } = await import(`${R}/apps/part1/src/store/gameStore`);
  const { part1SaveShapeProblem } = await import(`${R}/apps/part1/src/store/part1SafeStorage`);
  const options = (useGameStore as any).persist.getOptions();
  const files: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 6) return; let ents: fs.Dirent[]; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of ents) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name.endsWith(".json")) files.push(p); } };
  walk("F:/temp/eval-r214", 0); walk("F:/temp/r215/saves", 0);
  let envelopes = 0; const problems: string[] = []; const byVersion: Record<string, number> = {}; let filled = 0;
  for (const f of files) {
    let j: any; try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    const st = j?.state; if (!st || typeof st !== "object" || !("completedEvents" in st) || !("stats" in st)) continue;
    envelopes += 1; byVersion[String(j.version)] = (byVersion[String(j.version)] ?? 0) + 1;
    try {
      const migrated: any = options.migrate(JSON.parse(JSON.stringify(st)), Number(j.version ?? 0));
      if (!("contentRevision" in migrated) || !("interruptedFightEventId" in migrated)) problems.push(`${f} -> fields missing`);
      if (migrated.contentRevision === null) filled += 1;
      if (migrated.completedEvents.length !== st.completedEvents.length) problems.push(`${f} -> completedEvents changed`);
      const p = part1SaveShapeProblem(migrated); if (p) problems.push(`${f} -> ${p}`);
      // a second pass is a no-op
      const again: any = options.migrate(JSON.parse(JSON.stringify(migrated)), 8);
      if (JSON.stringify(again.stats) !== JSON.stringify(migrated.stats)) problems.push(`${f} -> not idempotent`);
    } catch (e) { problems.push(`${f} -> throws ${String(e).slice(0, 80)}`); }
  }
  console.log(JSON.stringify({ build_revision: PART1_CONTENT_REVISION, envelopes, byVersion, null_revision_filled: filled, problems }, null, 1));
}
main();
