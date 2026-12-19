import fs from "node:fs";

const load = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const registry = load("private/content/data/npc.registry.json");
const authority = load("private/content/data/npc.arc-authority.json");
const chapters = Object.fromEntries(
  Array.from({ length: 20 }, (_, index) => {
    const id = `CH${String(index + 1).padStart(2, "0")}`;
    return [id, load(`private/content/data/chapters/${id.toLowerCase()}.json`)];
  })
);

const failures = [];
const registryIds = registry.npcs.map((row) => row.npc_id).sort();
const arcIds = authority.npc_arcs.map((row) => row.npc_id).sort();
if (JSON.stringify(registryIds) !== JSON.stringify(arcIds)) failures.push("registry_arc_exact_set");

const npcById = new Map(registry.npcs.map((row) => [row.npc_id, row]));
const degree = new Map(registryIds.map((id) => [id, 0]));
for (const edge of authority.relationship_edges) {
  if (!npcById.has(edge.from) || !npcById.has(edge.to)) failures.push(`unknown_edge:${edge.from}->${edge.to}`);
  degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
  degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
}
for (const [id, count] of degree) if (count < 1) failures.push(`isolated_npc:${id}`);

function resolvePointer(pointer) {
  const [chapterId, eventId] = String(pointer).split("/");
  const event = chapters[chapterId]?.events?.find((candidate) => candidate.event_id === eventId);
  return { chapterId, eventId, event };
}

function withoutCast(value) {
  if (Array.isArray(value)) return value.map(withoutCast);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "npc_ids").map(([key, entry]) => [key, withoutCast(entry)]));
}

function eventShowsNpc(event, npc) {
  const text = JSON.stringify(withoutCast(event));
  return text.includes(`\"speaker_id\":\"${npc.npc_id}\"`) || text.includes(npc.name_ko);
}

for (const arc of authority.npc_arcs) {
  const npc = npcById.get(arc.npc_id);
  if (!npc) continue;
  if (!["direct", "conditional", "radio", "artifact", "local"].includes(arc.closure_mode)) failures.push(`closure_mode:${arc.npc_id}`);
  const seed = resolvePointer(arc.seed);
  const payoff = resolvePointer(arc.payoff);
  if (!seed.event) failures.push(`missing_seed_pointer:${arc.npc_id}:${arc.seed}`);
  if (!payoff.event) failures.push(`missing_payoff_pointer:${arc.npc_id}:${arc.payoff}`);
  if (seed.event && !eventShowsNpc(seed.event, npc)) failures.push(`seed_not_visible:${arc.npc_id}:${arc.seed}`);
  if (payoff.event && !eventShowsNpc(payoff.event, npc)) failures.push(`payoff_not_visible:${arc.npc_id}:${arc.payoff}`);
  const firstVisibleChapter = Object.entries(chapters)
    .filter(([, chapter]) => chapter.events?.some((event) => eventShowsNpc(event, npc)))
    .map(([chapterId]) => chapterId)
    .sort()[0];
  if (firstVisibleChapter && firstVisibleChapter !== npc.first_chapter) {
    failures.push(`first_chapter_drift:${arc.npc_id}:registry=${npc.first_chapter}:visible=${firstVisibleChapter}`);
  }
  if (seed.chapterId > payoff.chapterId) failures.push(`temporal_inversion:${arc.npc_id}`);
}

console.log(JSON.stringify({
  schema: "donggrol.npc_arc_lineage_audit.v1",
  pass: failures.length === 0,
  npc_count: registryIds.length,
  relationship_edges: authority.relationship_edges.length,
  failures
}, null, 2));
process.exit(failures.length ? 1 : 0);
