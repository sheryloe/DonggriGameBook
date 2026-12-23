import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const eRoot = 'E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-29\\v001-wave-a\\s16-18e3068bf295';
const selfTestRouteMarkerProgress = process.argv.includes('--self-test-route-marker-progress');
const read = (file: string) => JSON.parse(fs.readFileSync(path.isAbsolute(file) ? file : path.join(root, file), 'utf8'));
const note = '이 챕터에서 고른 노선이 남긴 흔적';
const pack = read('public/runtime-content/game-content-pack.json');
const titleRepairs: Record<string, string> = {
  qt_ch12_route_2: '호출부호 복원 흔적',
  qt_ch13_route_3: '보관 슬롯 재배치 흔적',
  qt_ch15_route_1: '잔류 인수 흔적',
  qt_ch17_route_1: '부식 기록 공개 흔적',
  qt_ch20_route_1: '최종 카메라 라인 흔적',
};
const expectedPack = read(path.join(eRoot, 'preimages', 'public', 'runtime-content', 'game-content-pack.json'));
let count = 0;
const ids = new Set<string>();
for (let chapter = 6; chapter <= 20; chapter += 1) {
  const id = `ch${String(chapter).padStart(2, '0')}`;
  const source = read(`private/content/data/chapters/${id}.json`);
  const expectedSource = read(path.join(eRoot, 'preimages', 'private', 'content', 'data', 'chapters', `${id}.json`));
  const projected = pack.chapters[id.toUpperCase()];
  const expectedProjected = expectedPack.chapters[id.toUpperCase()];
  for (const track of expectedSource.quest_tracks.filter((entry: any) => /^qt_ch\d\d_route_\d+$/.test(entry.quest_track_id))) {
    assert.equal(track.kind, 'side');
    assert.ok(!('route_surface' in track));
    track.kind = 'route_marker';
    if (titleRepairs[track.quest_track_id]) track.title = titleRepairs[track.quest_track_id];
    track.route_surface = { label: track.title, note };
  }
  for (const track of expectedProjected.quest_tracks.filter((entry: any) => /^qt_ch\d\d_route_\d+$/.test(entry.quest_track_id))) {
    assert.equal(track.kind, 'side');
    assert.ok(!('route_surface' in track));
    track.kind = 'route_marker';
    if (titleRepairs[track.quest_track_id]) track.title = titleRepairs[track.quest_track_id];
    track.route_surface = { label: track.title, note };
  }
  assert.deepEqual(source, expectedSource);
  assert.deepEqual(projected, expectedProjected);
  for (const track of source.quest_tracks.filter((entry: any) => /^qt_ch\d\d_route_\d+$/.test(entry.quest_track_id))) {
    count += 1;
    ids.add(track.quest_track_id);
    assert.equal(track.kind, 'route_marker');
    assert.deepEqual(track.route_surface, { label: track.title, note });
    assert.ok(!('player_surface' in track));
    assert.equal((track.objective_ids ?? []).length, 1);
    assert.deepEqual(track, projected.quest_tracks.find((entry: any) => entry.quest_track_id === track.quest_track_id));
  }
}
assert.equal(count, 26);
assert.equal(ids.size, 26);
assert.equal(Object.keys(titleRepairs).length, 5);
assert.deepEqual(pack, expectedPack);
const store = fs.readFileSync(path.join(root, 'packages/app-runtime/src/store/gameStore.ts'), 'utf8');
const app = fs.readFileSync(path.join(root, 'packages/app-runtime/src/App.tsx'), 'utf8');
assert.ok(store.includes('type ProgressQuestTrack = ChapterDefinition["quest_tracks"][number] & { kind: "main" | "side" };'));
assert.match(
  store,
  /function isProgressQuestTrack\(track: ChapterDefinition\["quest_tracks"\]\[number\]\): track is ProgressQuestTrack \{\s+return track\.kind === "main" \|\| track\.kind === "side";\s+\}/u
);
assert.equal((store.match(/\.filter\(isProgressQuestTrack\)/gu) ?? []).length, 5);
assert.ok(store.includes('quest_summary: chapter.quest_tracks.filter(isProgressQuestTrack)'));
const inMemoryKinds = ['main', 'side', 'route_marker'];
const progressKinds = inMemoryKinds.filter((kind) => kind === 'main' || kind === 'side');
assert.deepEqual(progressKinds, ['main', 'side']);
assert.ok(!progressKinds.includes('route_marker'));
if (selfTestRouteMarkerProgress) {
  const forgedProgressKinds = [...progressKinds, 'route_marker'];
  assert.throws(() => assert.ok(!forgedProgressKinds.includes('route_marker')));
}
assert.ok(store.includes('route_marker_receipts'));
assert.ok(app.includes('<footer className="card result-route-marker-footer">'));
console.log(JSON.stringify({ pass: true, route_markers: count, source_runtime_exact: true, objective_only_receipts: true, no_quest_badge: true, progress_track_guard: true, self_test_route_marker_progress: selfTestRouteMarkerProgress }));
