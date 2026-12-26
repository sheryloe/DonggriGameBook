// r287: the scene blocks that have no recording, named one by one (docs/ops/PART1_UNRECORDED_SCENE_BLOCKS.json; unrecorded lines approved by the user 2026-12-23).
// The voice line locks leave out exactly these blocks. A block with no recording that is not in the list still fails the lock, and so does a listed block whose text changed.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const UNRECORDED_LIST = "docs/ops/PART1_UNRECORDED_SCENE_BLOCKS.json";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export function readUnrecordedBlocks(root = process.cwd()) {
  const list = JSON.parse(readFileSync(resolve(root, UNRECORDED_LIST), "utf8"));
  const byId = new Map(list.blocks.map((row) => [row.block_id, row]));
  if (list.schema !== "donggrol.p1_unrecorded_scene_blocks.v1" || byId.size !== list.blocks.length) throw new Error("unrecorded_list_invalid");
  return byId;
}

/** True when this exact block (event, id, kind and every line) is on the list. */
export function isUnrecordedBlock(byId, eventId, block) {
  const row = byId.get(block.block_id);
  return Boolean(row) && row.event_id === eventId && row.kind === block.kind && JSON.stringify(row.line_sha256) === JSON.stringify((block.lines ?? []).map((line) => sha256(String(line))));
}

/** Listed blocks that are not in the chapters with that text. */
export function staleUnrecordedBlocks(byId, chapters) {
  const left = new Set(byId.keys());
  for (const chapter of chapters) for (const event of chapter.events ?? []) for (const block of event.text?.scene_blocks ?? []) if (isUnrecordedBlock(byId, event.event_id, block)) left.delete(block.block_id);
  return [...left];
}
