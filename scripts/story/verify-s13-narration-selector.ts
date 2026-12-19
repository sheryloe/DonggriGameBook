import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

type SceneBlock = { kind?: string; lines?: unknown[] };
type Selection = { kind: 'dialogue' | 'narration' | 'body' | 'empty'; text: string };

const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), 'utf8');
const readJson = (relativePath: string) => JSON.parse(read(relativePath));
const hasLine = (block: SceneBlock) => (block.lines ?? []).some((line) => String(line).trim());
const textOf = (block: SceneBlock) => (block.lines ?? []).join(' ');

function selectCurrent(event: any): Selection {
  const blocks: SceneBlock[] = event.text?.scene_blocks ?? [];
  const dialogue = blocks.find((block) => block.kind === 'dialogue' && hasLine(block));
  if (dialogue) return { kind: 'dialogue', text: textOf(dialogue) };
  const narration = blocks.find((block) => block.kind === 'narration' && hasLine(block));
  if (narration) return { kind: 'narration', text: textOf(narration) };
  const body = (event.text?.body ?? []).join(' ');
  return body.trim() ? { kind: 'body', text: body } : { kind: 'empty', text: body };
}

function selectLegacy(event: any): Selection {
  const blocks: SceneBlock[] = event.text?.scene_blocks ?? [];
  const dialogue = blocks.find((block) => block.kind === 'dialogue' && hasLine(block));
  if (dialogue) return { kind: 'dialogue', text: textOf(dialogue) };
  const system = blocks.find((block) => block.kind === 'system' && hasLine(block));
  if (system) return { kind: 'system' as Selection['kind'], text: textOf(system) };
  const firstBlock = blocks.find(hasLine);
  if (firstBlock) return { kind: 'narration', text: textOf(firstBlock) };
  const body = (event.text?.body ?? []).join(' ');
  return body.trim() ? { kind: 'body', text: body } : { kind: 'empty', text: body };
}

const runtime = readJson('public/runtime-content/game-content-pack.json');
const counts = { total: 0, dialogue: 0, narration: 0, body: 0, empty: 0, legacySystemToNarration: 0 };
const mismatches: string[] = [];
const conversionIds: string[] = [];

for (let number = 1; number <= 20; number += 1) {
  const lower = `ch${String(number).padStart(2, '0')}`;
  const upper = lower.toUpperCase();
  const source = readJson(`private/content/data/chapters/${lower}.json`);
  const projected = runtime.chapters?.[upper];
  const sourceEvents = source.events ?? [];
  const runtimeEvents = projected?.events ?? [];
  if (JSON.stringify(sourceEvents) !== JSON.stringify(runtimeEvents)) mismatches.push(`${upper}:event-projection`);
  for (const event of sourceEvents) {
    const selected = selectCurrent(event);
    const legacy = selectLegacy(event);
    counts.total += 1;
    counts[selected.kind] += 1;
    if (legacy.kind === ('system' as Selection['kind']) && selected.kind === 'narration') {
      counts.legacySystemToNarration += 1;
      conversionIds.push(`${upper}/${event.event_id}`);
    }
  }
}

const narrationSource = read('apps/part1/src/utils/narration.ts');
const documentSource = read('scripts/story/verify-v001-document-contracts.mjs');
const eventScreenSource = read('apps/part1/src/screens/EventScreen.tsx');
const dialogueAt = narrationSource.indexOf('const dialogue = blocks.find');
const narrationAt = narrationSource.indexOf('const narration = blocks.find');
const bodyAt = narrationSource.indexOf('return { text: body.join(" "), mood: "narration" };');
const staticOrder = dialogueAt >= 0 && narrationAt > dialogueAt && bodyAt > narrationAt
  && !narrationSource.includes('const system = blocks.find')
  && !narrationSource.includes('const firstBlock = blocks.find');
const documentContract = documentSource.includes("'VOICE-4-SELECTOR'")
  && documentSource.includes('systemFallbackCandidates === 75')
  && documentSource.includes('!narrationSelector.includes(\'const system = blocks.find\')');
const transcriptPrecedence = eventScreenSource.includes('voiceCue?.transcript ?? narration.text');
const pass = counts.total === 1063
  && counts.dialogue === 330
  && counts.narration === 522
  && counts.body === 211
  && counts.empty === 0
  && counts.legacySystemToNarration === 75
  && mismatches.length === 0
  && staticOrder
  && documentContract
  && transcriptPrecedence;

console.log(JSON.stringify({
  stage: 'S13R',
  result: pass ? 'PASS' : 'FAIL',
  counts,
  sourceRuntimeExact: mismatches.length === 0,
  staticOrder,
  documentContract,
  transcriptPrecedence,
  conversionIds,
  mismatches,
}, null, 2));
process.exit(pass ? 0 : 1);
