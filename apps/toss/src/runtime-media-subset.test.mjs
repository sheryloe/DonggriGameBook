import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import {
  PART_RUNTIME_MEDIA_SUBSET_CONTRACTS,
  RUNTIME_AUDIO_SOURCE_SCHEMA,
  RUNTIME_MEDIA_PART_IDS,
  TOSS_PART_RUNTIME_MEDIA_SUBSET_SCHEMA,
  assertPartScopedRuntimeMediaSubset,
  createPartScopedRuntimeMediaSubset,
  readPartScopedRuntimeMediaSubset
} from "../runtime-media-subset-contract.mjs";

const workspaceRoot = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const sourceManifestPath = resolve(
  workspaceRoot,
  "public/runtime-content/part2-4-audio-manifest.json"
);
const sourceManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));
const expectedCounts = {
  P2: { bgm: 7, sfx: 4, voice: 12, scene_voice: 12 },
  P3: { bgm: 5, sfx: 4, voice: 11, scene_voice: 0 },
  P4: { bgm: 12, sfx: 10, voice: 17, scene_voice: 0 }
};
const expectedChapters = {
  P2: ["CH06", "CH07", "CH08", "CH09", "CH10"],
  P3: ["CH11", "CH12", "CH13", "CH14", "CH15"],
  P4: ["CH16", "CH17", "CH18", "CH19", "CH20"]
};
const channels = ["bgm", "sfx", "voice", "scene_voice"];

function clone(value) {
  return structuredClone(value);
}

function mediaKey(channel, row) {
  if (channel === "voice") return row.anchor_id;
  if (channel === "scene_voice") return row.cue_id;
  return row.asset_id;
}

function nextPart(partId) {
  return RUNTIME_MEDIA_PART_IDS[(RUNTIME_MEDIA_PART_IDS.indexOf(partId) + 1) % RUNTIME_MEDIA_PART_IDS.length];
}

for (const partId of RUNTIME_MEDIA_PART_IDS) {
  test(`${partId} contract freezes its five chapters and channel key counts`, () => {
    const contract = PART_RUNTIME_MEDIA_SUBSET_CONTRACTS[partId];
    assert.equal(Object.isFrozen(contract), true);
    assert.equal(Object.isFrozen(contract.chapter_ids), true);
    assert.deepEqual(contract.chapter_ids, expectedChapters[partId]);
    assert.deepEqual(
      Object.fromEntries(channels.map((channel) => [channel, contract[channel].length])),
      expectedCounts[partId]
    );
    for (const channel of channels) {
      assert.equal(new Set(contract[channel].map((row) => row.key)).size, contract[channel].length);
      assert.ok(contract[channel].every((row) => contract.chapter_ids.includes(row.chapter_id)));
    }
  });
}

for (const partId of RUNTIME_MEDIA_PART_IDS) {
  test(`${partId} reads a valid isolated subset from the full P2-P4 source manifest`, async () => {
    const subset = await readPartScopedRuntimeMediaSubset(sourceManifestPath, partId);
    assert.equal(subset.schema, TOSS_PART_RUNTIME_MEDIA_SUBSET_SCHEMA);
    assert.equal(subset.source_schema, RUNTIME_AUDIO_SOURCE_SCHEMA);
    assert.equal(subset.part_id, partId);
    assert.deepEqual(subset.chapter_ids, expectedChapters[partId]);
    assert.deepEqual(subset.counts, expectedCounts[partId]);
    assert.equal(assertPartScopedRuntimeMediaSubset(subset, partId), subset);
    assert.equal(subset.human_listening_approved, false);
    assert.equal(subset.voice_casting_approved, false);
    assert.equal(subset.release_go_allowed, false);
    for (const channel of channels) {
      assert.ok(subset[channel].every((row) => row.part_id === partId));
      assert.ok(subset[channel].every((row) => subset.chapter_ids.includes(row.chapter_id)));
      assert.equal(
        new Set(subset[channel].map((row) => mediaKey(channel, row))).size,
        expectedCounts[partId][channel]
      );
    }
  });
}

test("part-scoped validation does not require the shared global 24/18/40/12 totals", () => {
  assert.deepEqual(
    { bgm: sourceManifest.bgm.length, sfx: sourceManifest.sfx.length, voice: sourceManifest.voice.length, scene_voice: sourceManifest.scene_voice.length },
    { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 }
  );
  for (const partId of RUNTIME_MEDIA_PART_IDS) {
    const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
    assert.deepEqual(subset.counts, expectedCounts[partId]);
    assert.equal("by_part" in subset.counts, false);
  }
});

test("every Part fails closed when any BGM, SFX, or Voice key is missing", () => {
  for (const partId of RUNTIME_MEDIA_PART_IDS) {
    for (const channel of channels) {
      if (expectedCounts[partId][channel] === 0) continue;
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      subset[channel].pop();
      assert.throws(
        () => assertPartScopedRuntimeMediaSubset(subset, partId),
        new RegExp(`toss_runtime_media_subset_key_missing:${partId}:${channel}`, "u")
      );
    }
  }
});

test("every Part rejects a foreign Part row before it can enter any media channel", () => {
  for (const partId of RUNTIME_MEDIA_PART_IDS) {
    const foreignPartId = nextPart(partId);
    for (const channel of channels) {
      if (expectedCounts[partId][channel] === 0 || expectedCounts[foreignPartId][channel] === 0) continue;
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      const foreignSubset = createPartScopedRuntimeMediaSubset(sourceManifest, foreignPartId);
      const target = subset[channel][0];
      const foreign = clone(foreignSubset[channel][0]);
      if (channel === "voice") {
        foreign.anchor_id = target.anchor_id;
        foreign.asset_id = target.asset_id;
      } else if (channel === "scene_voice") {
        foreign.cue_id = target.cue_id;
        foreign.anchor_id = target.anchor_id;
        foreign.asset_id = target.asset_id;
      } else {
        foreign.asset_id = target.asset_id;
        foreign.cue_id = target.cue_id;
      }
      subset[channel][0] = foreign;
      assert.throws(
        () => assertPartScopedRuntimeMediaSubset(subset, partId),
        new RegExp(`toss_runtime_media_subset_part_leak:${partId}:${channel}`, "u")
      );
    }
  }
});

test("chapter, fallback, event, and runtime path references cannot cross Part boundaries", () => {
  const chapterLeak = createPartScopedRuntimeMediaSubset(sourceManifest, "P3");
  chapterLeak.bgm[0].chapter_id = "CH06";
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(chapterLeak, "P3"),
    /toss_runtime_media_subset_chapter_leak:P3:bgm/u
  );

  const fallbackLeak = createPartScopedRuntimeMediaSubset(sourceManifest, "P3");
  fallbackLeak.bgm[0].chapter_fallback_ids.push("CH20");
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(fallbackLeak, "P3"),
    /toss_runtime_media_subset_fallback_chapter_leak:P3/u
  );

  const eventLeak = createPartScopedRuntimeMediaSubset(sourceManifest, "P3");
  eventLeak.sfx[0].event_id = "EV_CH20_BOSS";
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(eventLeak, "P3"),
    /toss_runtime_media_subset_event_chapter_leak:P3:sfx/u
  );

  const pathLeak = createPartScopedRuntimeMediaSubset(sourceManifest, "P3");
  pathLeak.voice[0].runtime_path = pathLeak.voice[0].runtime_path.replace("/P3/", "/P4/");
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(pathLeak, "P3"),
    /toss_runtime_media_subset_path_part_leak:P3:voice/u
  );
});

test("unknown and duplicate channel keys fail closed", () => {
  const unknown = createPartScopedRuntimeMediaSubset(sourceManifest, "P2");
  unknown.bgm[0].asset_id = "bgm_p2_unknown";
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(unknown, "P2"),
    /toss_runtime_media_subset_key_unexpected:P2:bgm/u
  );

  const duplicate = createPartScopedRuntimeMediaSubset(sourceManifest, "P4");
  duplicate.voice[1] = clone(duplicate.voice[0]);
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(duplicate, "P4"),
    /toss_runtime_media_subset_key_duplicate:P4:voice/u
  );
});

test("technical subsets cannot convert pending human, casting, or release evidence", () => {
  const forgedGeneration = createPartScopedRuntimeMediaSubset(sourceManifest, "P2");
  forgedGeneration.generation_complete = true;
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(forgedGeneration, "P2"),
    /toss_runtime_media_subset_generation_state_mismatch:P2:true\/false/u
  );

  const rootApproval = createPartScopedRuntimeMediaSubset(sourceManifest, "P2");
  rootApproval.human_listening_approved = true;
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(rootApproval, "P2"),
    /toss_runtime_media_subset_evidence_boundary_invalid:P2/u
  );

  const rowApproval = createPartScopedRuntimeMediaSubset(sourceManifest, "P3");
  rowApproval.bgm[0].release_approved = true;
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(rowApproval, "P3"),
    /toss_runtime_media_subset_row_evidence_not_pending:P3:bgm/u
  );

  const castingApproval = createPartScopedRuntimeMediaSubset(sourceManifest, "P4");
  castingApproval.voice[0].casting_approved = true;
  assert.throws(
    () => assertPartScopedRuntimeMediaSubset(castingApproval, "P4"),
    /toss_runtime_media_subset_voice_contract_invalid:P4/u
  );
});

test("P1, unknown Parts, and non-v3 source manifests stay outside this contract", () => {
  assert.throws(
    () => createPartScopedRuntimeMediaSubset(sourceManifest, "P1"),
    /toss_runtime_media_subset_part_unsupported:P1/u
  );
  assert.throws(
    () => createPartScopedRuntimeMediaSubset({ ...sourceManifest, schema: "legacy" }, "P2"),
    /toss_runtime_media_subset_source_manifest_invalid:P2/u
  );
});
