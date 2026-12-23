import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function replaceOnce(relativePath, before, after) {
  const filePath = path.join(root, relativePath);
  const source = fs.readFileSync(filePath, "utf8");
  const first = source.indexOf(before);
  const second = first < 0 ? -1 : source.indexOf(before, first + before.length);
  if (first < 0 || second >= 0) throw new Error(`${relativePath}: marker mismatch first=${first} second=${second}`);
  const output = `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
  if (apply) fs.writeFileSync(filePath, output, "utf8");
  return relativePath;
}

const touched = [];
const patch = (file, before, after) => touched.push(replaceOnce(file, before, after));
const contract = "apps/toss/runtime-media-subset-contract.mjs";

patch(contract,
`  "donggrol.toss_part_runtime_media_subset.v1";`,
`  "donggrol.toss_part_runtime_media_subset.v2";`);
patch(contract,
`  "donggrol.runtime.part2_4_audio_manifest.v2";`,
`  "donggrol.runtime.part2_4_audio_manifest.v3";`);
patch(contract,
`const CHANNELS = Object.freeze(["bgm", "sfx", "voice"]);
const CHANNEL_FOLDERS = Object.freeze({ bgm: "bgm", sfx: "sfx", voice: "tts" });`,
`const CHANNELS = Object.freeze(["bgm", "sfx", "voice", "scene_voice"]);
const CHANNEL_FOLDERS = Object.freeze({ bgm: "bgm", sfx: "sfx", voice: "tts", scene_voice: "tts" });`);
patch(contract,
`function voice(key, chapterId) {
  return { key, chapter_id: chapterId };
}`,
`function voice(key, chapterId) {
  return { key, chapter_id: chapterId };
}

function sceneVoice(key, chapterId) {
  return { key, chapter_id: chapterId };
}`);
patch(contract,
`      voice("tts_w11_033_do_jaeyoon_official", "CH06")
    ]
  },`,
`      voice("tts_w11_033_do_jaeyoon_official", "CH06")
    ],
    scene_voice: [
      sceneVoice("tts_apr028_p2_ch06_decision", "CH06"),
      sceneVoice("tts_apr028_p2_ch06_payoff", "CH06"),
      sceneVoice("tts_apr028_p2_ch07_hook", "CH07"),
      sceneVoice("tts_apr028_p2_ch07_decision", "CH07"),
      sceneVoice("tts_apr028_p2_ch07_payoff", "CH07"),
      sceneVoice("tts_apr028_p2_ch08_hook", "CH08"),
      sceneVoice("tts_apr028_p2_ch08_decision", "CH08"),
      sceneVoice("tts_apr028_p2_ch08_payoff", "CH08"),
      sceneVoice("tts_apr028_p2_ch09_hook", "CH09"),
      sceneVoice("tts_apr028_p2_ch09_decision", "CH09"),
      sceneVoice("tts_apr028_p2_ch09_payoff", "CH09"),
      sceneVoice("tts_apr028_p2_ch10_payoff", "CH10")
    ]
  },`);
patch(contract,
`      voice("tts_w12_043_nam_suryeon_ch15_result", "CH15")
    ]
  },`,
`      voice("tts_w12_043_nam_suryeon_ch15_result", "CH15")
    ],
    scene_voice: []
  },`);
patch(contract,
`      voice("voice_p4_end_last_receiver", "CH20")
    ]
  }
});`,
`      voice("voice_p4_end_last_receiver", "CH20")
    ],
    scene_voice: []
  }
});`);
patch(contract,
`function rowKey(channel, row) {
  return channel === "voice" ? row.anchor_id : row.asset_id;
}`,
`function rowKey(channel, row) {
  if (channel === "voice") return row.anchor_id;
  if (channel === "scene_voice") return row.cue_id;
  return row.asset_id;
}`);
patch(contract,
"    if (channel === \"voice\") {\n      if (row.asset_id !== key || row.loop !== false || row.casting_approved !== false) {\n        fail(\"toss_runtime_media_subset_voice_contract_invalid\", `${contract.part_id}:${key}`);\n      }\n      assertVoiceSelection(row, contract.part_id, key);\n    } else {",

`    if (channel === "voice" || channel === "scene_voice") {
      if (row.asset_id !== key || row.loop !== false || row.casting_approved !== false) {
        fail("toss_runtime_media_subset_voice_contract_invalid", contract.part_id + ":" + key);
      }
      if (channel === "scene_voice"
        && (row.anchor_id !== key
          || row.source_kind !== "supplemental_scene_line"
          || row.asset_source !== "supplemental_scene_line"
          || typeof row.source_block_id !== "string"
          || !/^[a-f0-9]{64}$/u.test(String(row.source_text_sha256 ?? "")))) {
        fail("toss_runtime_media_subset_scene_voice_contract_invalid", contract.part_id + ":" + key);
      }
      assertVoiceSelection(row, contract.part_id, key);
    } else {`);
patch(contract,
`    sfx: selectedRows.sfx,
    voice: selectedRows.voice
  };`,
`    sfx: selectedRows.sfx,
    voice: selectedRows.voice,
    scene_voice: selectedRows.scene_voice
  };`);

const test = "apps/toss/src/runtime-media-subset.test.mjs";
patch(test,
`  P2: { bgm: 7, sfx: 4, voice: 12 },
  P3: { bgm: 5, sfx: 4, voice: 11 },
  P4: { bgm: 12, sfx: 10, voice: 17 }`,
`  P2: { bgm: 7, sfx: 4, voice: 12, scene_voice: 12 },
  P3: { bgm: 5, sfx: 4, voice: 11, scene_voice: 0 },
  P4: { bgm: 12, sfx: 10, voice: 17, scene_voice: 0 }`);
patch(test,
`const channels = ["bgm", "sfx", "voice"];`,
`const channels = ["bgm", "sfx", "voice", "scene_voice"];`);
patch(test,
`function mediaKey(channel, row) {
  return channel === "voice" ? row.anchor_id : row.asset_id;
}`,
`function mediaKey(channel, row) {
  if (channel === "voice") return row.anchor_id;
  if (channel === "scene_voice") return row.cue_id;
  return row.asset_id;
}`);
patch(test,
`test("part-scoped validation does not require the shared global 24/18/40 totals", () => {
  assert.deepEqual(
    { bgm: sourceManifest.bgm.length, sfx: sourceManifest.sfx.length, voice: sourceManifest.voice.length },
    { bgm: 24, sfx: 18, voice: 40 }
  );`,
`test("part-scoped validation does not require the shared global 24/18/40/12 totals", () => {
  assert.deepEqual(
    { bgm: sourceManifest.bgm.length, sfx: sourceManifest.sfx.length, voice: sourceManifest.voice.length, scene_voice: sourceManifest.scene_voice.length },
    { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 }
  );`);
patch(test,
`    for (const channel of channels) {
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      subset[channel].pop();`,
`    for (const channel of channels) {
      if (expectedCounts[partId][channel] === 0) continue;
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      subset[channel].pop();`);
patch(test,
`    for (const channel of channels) {
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      const foreignSubset = createPartScopedRuntimeMediaSubset(sourceManifest, foreignPartId);`,
`    for (const channel of channels) {
      if (expectedCounts[partId][channel] === 0 || expectedCounts[foreignPartId][channel] === 0) continue;
      const subset = createPartScopedRuntimeMediaSubset(sourceManifest, partId);
      const foreignSubset = createPartScopedRuntimeMediaSubset(sourceManifest, foreignPartId);`);
patch(test,
`      if (channel === "voice") {
        foreign.anchor_id = target.anchor_id;
        foreign.asset_id = target.asset_id;
      } else {`,
`      if (channel === "voice") {
        foreign.anchor_id = target.anchor_id;
        foreign.asset_id = target.asset_id;
      } else if (channel === "scene_voice") {
        foreign.cue_id = target.cue_id;
        foreign.anchor_id = target.anchor_id;
        foreign.asset_id = target.asset_id;
      } else {`);
patch(test,
`test("P1, unknown Parts, and non-v2 source manifests stay outside this contract", () => {`,
`test("P1, unknown Parts, and non-v3 source manifests stay outside this contract", () => {`);

console.log(JSON.stringify({
  schema: "donggrol.apr028.toss_runtime_media_v3_patch.v1",
  apply,
  patch_count: touched.length,
  files: [...new Set(touched)]
}, null, 2));
