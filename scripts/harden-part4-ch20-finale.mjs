import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterPath = path.join(root, "private", "content", "data", "chapters", "ch20.json");
const chapter = JSON.parse(fs.readFileSync(chapterPath, "utf8").replace(/^\uFEFF/u, ""));
const routes = ["order", "witness", "solidarity"];

for (const route of routes) {
  for (const stage of ["ROUTE", "RESULT"]) {
    const eventId = `EV_CH20_${stage}_${route.toUpperCase()}`;
    const event = chapter.events.find((entry) => entry.event_id === eventId);
    if (!event) throw new Error(`Missing ${eventId}`);
    const key = `ch20_${stage.toLowerCase()}_${route}`;
    event.presentation ??= {};
    event.presentation.art_key = key;
    event.presentation.music_key = key;
  }
}

fs.writeFileSync(chapterPath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
console.log("[part4-ch20-finale] split route/result art and music keys for order, witness, and solidarity");
